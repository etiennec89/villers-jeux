/* La régie : fenêtre de l'hôte, sur l'écran de l'ordinateur pendant que la télé affiche le jeu. Elle tient la liste des morceaux
   YouTube, les vérifie, et joue ce que la télé demande dans le lecteur officiel, toujours entièrement visible.
   Ne pas poser de règle « Referrer-Policy » sur cette page : YouTube refuserait la lecture (erreur 153). */
import { el, pluriel } from "../commun/kit/base.js"; import { creerLecteur } from "./lecteur.js"; import { coteRegie } from "./liaison.js";
import { lireLiens, lireTemps, devinerTitre, raison, mmss } from "./youtube.js";
const Q = new URLSearchParams(location.search), code = (Q.get("r") || "").toUpperCase(), loin = !Q.has("ici"), id = "regie" + Math.random().toString(36).slice(2, 9), racine = document.getElementById("regie");
const CLE = "villers_musique_youtube", FRAIS = 12 * 3600e3, MAX = 200;
let liste = [], rev = 1, tele = null, vueLe = 0, lecteur = null, suivi = { n: 0, etat: "repos" }, occupe = false, direct = null, sauveT = null;
try { liste = (JSON.parse(localStorage.getItem(CLE)) || []).filter((m) => /^[\w-]{11}$/.test(m.video)); } catch (e) { /* */ }
for (const m of liste) if (m.etat !== "ok" || Date.now() - (m.vu || 0) > FRAIS) m.etat = "attente"; // une vidéo peut disparaître d'une soirée à l'autre

function sauver() { rev++; clearTimeout(sauveT); sauveT = setTimeout(() => { try { localStorage.setItem(CLE, JSON.stringify(liste)); } catch (e) { /* */ } envoyerListe(); }, 150); }
const envoyerListe = () => liaison.envoyer({ t: "liste", id, rev, l: liste.map(({ video, t, titre, artiste, duree, volume, etat, code, par, parNom, joue }) => ({ video, t, titre, artiste, duree, volume, etat, raison: etat === "erreur" ? raison(code) : null, par, parNom, joue: !!joue })) });
const signe = () => liaison.envoyer({ t: "regie", id, rev, pret: !!lecteur, suivi });
const commande = (c, x) => { if (c === "commencer") envoyerListe(); liaison.envoyer({ t: "commande", id, c, ...x, k: Math.random().toString(36).slice(2) }); }; // la télé doit connaître les derniers morceaux vérifiés avant de lancer

/* ================= ce que dit la télé ================= */
const liaison = coteRegie(code, id, loin, (m) => {
  if (m.t === "liste?") return envoyerListe(); if (m.t !== "tele") return;
  const avant = tele; tele = m; vueLe = Date.now(); if (!lecteur) return;
  if (m.regie === id) { for (const p of m.props || []) proposer(p); suivre(m.ordre); if (m.etape === "attente" || m.etape === "prepa") verifier(); }
  if (!avant || JSON.stringify(avant) !== JSON.stringify(m)) dessinerDirect();
});
const vues = new Set();
function proposer(p) { if (vues.has(p.id)) return; vues.add(p.id); if (!liste.some((m) => m.video === p.video)) ajouter([{ video: p.video, t: p.t }], p); else { const m = liste.find((x) => x.video === p.video); if (!m.par) { m.par = p.par; m.parNom = p.nom; sauver(); dessinerListe(); } } }
/* l'ordre en cours de la télé : { n, act: "charger" | "jouer" | "pause" | "stop", video, depart, volume, debut, duree } */
let faitN = -1;
function suivre(o) {
  if (!o || o.n === faitN) return; const neuf = o.n > faitN || o.n < faitN - 50; if (!neuf) return; const rate = faitN < 0; faitN = o.n; suivi = { n: o.n, etat: "attend" };
  const m = liste.find((x) => x.video === o.video);
  if (o.act === "charger") { direct = o.video; lecteur.charger(o.video, o.depart, m ? m.volume : o.volume); }
  else if (o.act === "jouer") { if (direct !== o.video || rate) { direct = o.video; lecteur.charger(o.video, o.depart, m ? m.volume : o.volume); } if (m && !m.joue) { m.joue = Date.now(); sauver(); } lecteur.jouer({ debut: o.debut, duree: o.duree }); }
  else { lecteur.pause(); suivi.etat = "pause"; }
  signe(); marquer();
}
/* « delai » (trop de publicité) n'est pas une panne : le morceau reste dans la liste */
function surEtat(e, c) { suivi = { ...suivi, etat: e, code: c == null ? undefined : raison(c) }; if (e === "erreur") { const m = liste.find((x) => x.video === direct); if (m && c !== "delai") { m.etat = "erreur"; m.code = c; sauver(); dessinerListe(); } } signe(); dessinerEtat(); }

/* ================= la liste ================= */
function ajouter(liens, p) {
  let n = 0; for (const l of liens) { if (liste.length >= MAX || liste.some((m) => m.video === l.video)) continue; liste.push({ video: l.video, t: l.t ?? null, titre: "", artiste: "", duree: 0, volume: 40, etat: "attente", ...(p ? { par: p.par, parNom: p.nom } : null) }); n++; }
  if (n) { sauver(); dessinerListe(); verifier(); } return n;
}
async function coller() {
  const l = lireLiens(zColler.value); if (!l.length) { avis("Aucun lien YouTube là-dedans. Un lien ressemble à https://youtu.be/…"); return; } zColler.value = "";
  let n = ajouter(l.filter((x) => x.video));
  for (const x of l.filter((y) => y.liste)) { if (enJeu()) { avis("Une playlist se colle avant la partie."); continue; } avis("Lecture de la playlist…"); while (occupe) await new Promise((r) => setTimeout(r, 200)); occupe = true; const v = await lecteur.playlist(x.liste); occupe = false; if (!v.length) { avis("Playlist introuvable : elle doit être publique ou non répertoriée."); verifier(); return; } n += ajouter(v.map((video) => ({ video, t: null }))); }
  avis(n ? pluriel(n, "morceau ajouté", "morceaux ajoutés") : "Déjà dans la liste."); verifier();
}
const enJeu = () => !!tele && tele.etape === "jeu" && Date.now() - vueLe < 6000;
async function verifier() { // une par une, sans le son, jamais pendant la partie
  if (occupe || !lecteur || enJeu()) return; const m = liste.find((x) => x.etat === "attente"); if (!m) return;
  occupe = true; m.etat = "essai"; dessinerListe(); let r = null; try { r = await lecteur.verifier(m.video); } catch (e) { r = { ok: false, code: 5 }; } occupe = false;
  if (!r) m.etat = "attente"; else { const d = devinerTitre(r.nom, r.chaine); if (!m.titre) m.titre = r.nom ? d.titre : ""; if (!m.artiste) m.artiste = r.nom ? d.artiste : ""; m.duree = r.duree || 0; m.nom = r.nom; m.etat = r.ok ? "ok" : "erreur"; m.code = r.code; m.vu = Date.now(); }
  sauver(); dessinerListe(); if (r) verifier();
}

/* ================= affichage ================= */
let zColler, zListe, zCompte, zJauge, zAvis, zDirect, zEtat, zLien, avisT = null;
function avis(t) { zAvis.textContent = t; clearTimeout(avisT); avisT = setTimeout(() => { zAvis.textContent = ""; }, 6000); }
const ICONES = { attente: "⏳", essai: "🔎", ok: "✅", erreur: "⛔" }, lignes = new Map();
function ligne(m) {
  const champ = (k, nom) => el("input", { value: m[k], placeholder: nom, "aria-label": nom, maxlength: 80, "data-k": k, onchange: (e) => { m[k] = e.target.value.replace(/\s+/g, " ").trim(); sauver(); } });
  const t = el("input", { value: m.t == null ? "" : mmss(m.t), placeholder: "hasard", title: "Départ de l'extrait (1:20), vide = au hasard", "aria-label": "Départ", onchange: (e) => { const s = e.target.value.trim(), r = /^(\d+):(\d{1,2})$/.exec(s); m.t = !s ? null : r ? +r[1] * 60 + +r[2] : lireTemps(s); e.target.value = m.t == null ? "" : mmss(m.t); sauver(); } });
  const v = el("input", { type: "range", min: 5, max: 100, step: 5, value: m.volume, title: "Volume", "aria-label": "Volume", oninput: (e) => { m.volume = +e.target.value; if (direct === m.video) lecteur.volume(m.volume); }, onchange: sauver });
  const e = el("li", { "data-video": m.video }, el("span", { class: "et" }), champ("titre", "Titre"), champ("artiste", "Artiste"), t, v, el("button", { title: "Écouter", "aria-label": "Écouter", onclick: () => ecouter(m) }, "▶"), el("button", { title: "Retirer", "aria-label": "Retirer", onclick: () => { liste = liste.filter((x) => x !== m); sauver(); dessinerListe(); } }, "✕"), el("div", { class: "bas" })); return e;
}
function ecouter(m) { if (enJeu() || occupe) { avis("Pas pendant la partie ou une vérification."); return; } if (lecteur.mode === "musique" && direct === m.video) return lecteur.pause(); direct = m.video; lecteur.charger(m.video, m.t != null ? m.t : Math.round(m.duree * 0.3), m.volume); lecteur.jouer(); marquer(); }
const marquer = () => zListe.querySelectorAll("li").forEach((e) => e.classList.toggle("sur", e.dataset.video === direct));
function dessinerListe() {
  if (!zListe) return; const ok = liste.filter((m) => m.etat === "ok").length, mal = liste.filter((m) => m.etat === "erreur").length, reste = liste.length - ok - mal;
  zCompte.textContent = liste.length ? pluriel(ok, "morceau prêt", "morceaux prêts") + (reste ? ", " + reste + " à vérifier" : "") + (mal ? ", " + mal + " illisible" + (mal > 1 ? "s" : "") : "") : "Aucun morceau"; zJauge.style.width = liste.length ? (100 * (ok + mal)) / liste.length + "%" : "0";
  for (const [k, e] of lignes) if (!liste.some((m) => m.video === k)) { e.remove(); lignes.delete(k); }
  zListe.querySelector(".vide")?.remove(); if (!liste.length) zListe.append(el("li", { class: "vide", style: { display: "block" } }, "Colle des liens au-dessus, ou laisse les téléphones en proposer."));
  for (const m of liste) {
    let e = lignes.get(m.video); if (!e) { lignes.set(m.video, (e = ligne(m))); zListe.append(e); }
    e.querySelector(".et").textContent = ICONES[m.etat]; for (const k of ["titre", "artiste"]) { const c = e.querySelector(`[data-k=${k}]`); if (c !== document.activeElement && c.value !== m[k]) c.value = m[k]; }
    const b = e.querySelector(".bas"); b.classList.toggle("mal", m.etat === "erreur"); b.textContent = m.etat === "erreur" ? "Sera passé : " + raison(m.code) : [m.parNom ? "proposé par " + m.parNom : "", m.nom || "", mmss(m.duree || null), m.joue ? "déjà joué" : ""].filter(Boolean).join("  ·  ");
  }
  marquer(); dessinerDirect();
}
const ETATS = { repos: "", attend: "La musique arrive… le chrono attend (publicité ou chargement).", joue: "En lecture", pause: "En pause" };
function dessinerEtat() { if (zEtat) zEtat.textContent = enJeu() ? (suivi.etat === "erreur" ? "Lecture impossible : " + suivi.code + ". On passe au suivant." : ETATS[suivi.etat] || "") : ""; }
let dernierDirect = "";
function dessinerDirect() {
  if (!zDirect) return; const la = tele && Date.now() - vueLe < 6000, autre = la && tele.regie && tele.regie !== id; zLien.className = "lien" + (la && !autre ? " ok" : ""); zLien.textContent = autre ? "Une autre régie est déjà ouverte" : la ? "Reliée à la télé, salle " + code : "La télé ne répond pas (salle " + code + ")";
  const p = (la && !autre && tele.p) || null, ok = liste.filter((m) => m.etat === "ok").length, sig = JSON.stringify([la, autre, tele && tele.etape, p, ok]); if (sig === dernierDirect) return; dernierDirect = sig;
  const b = (c, t, classe, x) => el("button", { class: "v-bouton " + (classe || "blanc"), "data-c": c, onclick: () => commande(c, x) }, t);
  if (!p) { zDirect.replaceChildren(el("h2", null, la && tele.etape === "prepa" ? "Relis les titres, puis lance" : "Avant la partie"), el("p", { class: "note" }, la && tele.etape === "prepa" ? "Les titres et artistes sont devinés d'après le nom de la vidéo : corrige-les, ce sont eux qui servent de réponse. Personne ne les voit sur la télé." : "Colle tes liens et relis les titres. Sur la télé, lance la partie puis choisis YouTube."),
    el("div", { class: "boutons" }, la && tele.etape === "prepa" ? el("button", { class: "v-bouton grand rouge", id: "commencer", disabled: ok < 1, onclick: () => commande("commencer") }, "C'est parti") : null)); return; }
  const buzz = p.phase === "parole" || p.phase === "vote";
  zDirect.replaceChildren(el("div", { class: "qui" }, "Manche " + (p.i + 1) + " sur " + p.nb + " · " + p.epreuve), el("div", { class: "titre" }, p.titre || ""), el("div", { class: "qui" }, [p.artiste, p.parNom ? "proposé par " + p.parNom : ""].filter(Boolean).join(" · ")), zEtat,
    buzz ? el("div", { class: "avert" }, p.buzz + " a buzzé. " + (p.juge ? p.juge + " juge, ou bien toi :" : "Tu peux trancher :")) : "",
    el("div", { class: "boutons" }, ...(buzz ? [b("juge", "Bonne réponse", "vert", { ok: true }), b("juge", "Raté", "rouge", { ok: false })] : []), p.phase === "ecoute" ? b("rejouer", "Rejouer l'extrait") : null, ["revele", "scores"].includes(p.phase) ? b("suite", "Suite", "jaune") : b("passer", "Passer ce morceau"))); dessinerEtat();
}
function installer() {
  zColler = el("textarea", { placeholder: "https://youtu.be/…\nhttps://www.youtube.com/playlist?list=…", "aria-label": "Liens YouTube", id: "coller" }); zListe = el("ul", { class: "liste" }); zCompte = el("h2", { id: "compte" }); zJauge = el("i"); zAvis = el("p", { class: "note", role: "status", id: "avis" }); zDirect = el("div", { class: "bloc direct" }); zEtat = el("div", { class: "etat", id: "etat" }); zLien = el("span", { class: "lien" }); const zVideo = el("div", { class: "lecteur" });
  racine.replaceChildren(el("header", { class: "barre" }, el("h1", null, "Régie du blind test"), zLien), el("div", { class: "table" }, el("section", null, zVideo, zDirect, el("p", { class: "avert" }, "Laisse cette fenêtre ouverte et visible, sur l'écran de l'ordinateur. Elle montre les réponses : les joueurs ne doivent pas la voir.")),
    el("section", { class: "droite" }, el("div", { class: "bloc" }, el("h2", null, "Ajouter des morceaux"), zColler, el("div", { class: "boutons" }, el("button", { class: "v-bouton", id: "ajouter", onclick: coller }, "Ajouter")), el("p", { class: "note" }, "Un lien par ligne, ou une playlist publique ou non répertoriée. Un lien avec un temps (t=80) commence là."), zAvis),
      el("div", { class: "bloc" }, el("div", { class: "compte" }, zCompte, el("button", { class: "v-bouton petit blanc", onclick: () => { if (liste.length && confirm("Vider toute la liste ?")) { liste = []; sauver(); dessinerListe(); } } }, "Tout vider")), el("div", { class: "jauge" }, zJauge), zListe))));
  return zVideo;
}
/* le navigateur n'accepte le son qu'après un clic dans cette fenêtre */
const bOuvrir = el("button", { class: "v-bouton grand rouge", id: "ouvrir", onclick: ouvrir }, "Ouvrir la régie"), zPorte = el("p", { role: "status" });
async function ouvrir() {
  bOuvrir.disabled = true; zPorte.textContent = "Ouverture du lecteur YouTube…"; const porte = racine.firstChild, zone = installer(); racine.prepend(porte); racine.lastChild.style.visibility = "hidden";
  try { lecteur = await creerLecteur(zone, { surEtat }); porte.remove(); racine.lastChild.style.visibility = ""; dessinerListe(); if (code) signe(); verifier(); }
  catch (e) { racine.replaceChildren(porte); bOuvrir.disabled = false; zPorte.textContent = e.message + ". Vérifie la connexion Internet, puis réessaie."; }
}
racine.append(el("section", { class: "v-panneau porte" }, el("h1", null, "La régie"), el("p", null, "Ici se trouvent la musique et les réponses. Cette fenêtre reste sur l'écran de l'ordinateur" + (loin ? " ou de la tablette, et le son sort de cet appareil : branche-le sur l'enceinte." : ", la télé affiche le jeu.")), bOuvrir, zPorte));
setInterval(() => { if (lecteur) { signe(); dessinerDirect(); } }, 1000);
window.REGIE = { get liste() { return liste; }, get lecteur() { return lecteur; }, get suivi() { return suivi; }, get tele() { return tele; } };
