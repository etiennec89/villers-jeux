/* Villers Boum ! — écran télé : salle d'attente, boucle de jeu à pas fixe, manettes, bots, clavier, interface.
   La simulation (sim.js) fait autorité ; ce fichier ne fait que lui passer les entrées et afficher. */
import { R } from "./regles.js";
import { creerPartie, step, ajouterJoueur, pointsManche } from "./sim.js";
import { creerBot, penserBot } from "./bots.js";
import { creerRendu } from "./rendu.js";
import { AMIS, AMI } from "./amis.js";
import { sons } from "./sons.js";

const $ = (s) => document.querySelector(s);
const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs || {}) { if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] != null) e.setAttribute(k, attrs[k]); } kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
/* sons d'interface (ui, count, finish…) : tout passe par sons.js, qui garde window.Sound en secours pour les autres noms */
const SFX = (n, o) => { try { sons.ui(n, o); } catch (e) { /* */ } };

/* ================= salle ================= */
const salle = (new URLSearchParams(location.search).get("salle") || "").toUpperCase() || (window.VillersSalon && window.VillersSalon.code()) || sessionStorage.getItem("vb_room") || Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join("");
sessionStorage.setItem("vb_room", salle);
const urlManette = () => location.href.replace(/[^/]*([?#].*)?$/, "") + "manette.html?r=" + salle;

/* J : tous les joueurs de la soirée. type "tel" (téléphone), "clavier" ou "bot" */
const J = [];
let numeroSuivant = 1;
/* manche : compteur global (graine, musique) ; mancheDePartie : numéro dans la partie en cours (0 = pas de partie) ;
   podium : la partie est finie, le podium final est (ou va être) affiché */
const S = { phase: "salle", etat: null, part: [], prec: [], manche: 0, mancheDePartie: 0, podium: false, minuteur: null, bots: 0, niveauBots: 1, finT: 0, dernierChiffre: null };
function identite(j) {
  j.numero = numeroSuivant++;
  const k = j.numero - 1;
  j.couleur = R.COULEURS[R.ORDRE_COULEURS[k % 8]];
  j.forme = R.FORMES[Math.floor(k / 8) % R.FORMES.length];
  j.score = 0; j.tuesTotal = 0; j.entree = { dir: 0, bombes: 0 };
}
const charsPris = () => J.filter((j) => j.char).map((j) => j.char);

/* ================= réseau ================= */
/* Test de latence « toucher → télé » : activé depuis F3 (touche T) ou avec ?test=latence. Un appui sur le téléphone
   allume un carré blanc sur la manette ET un carré sur la télé à la réception : on filme les deux écrans au ralenti. */
let testLat = new URLSearchParams(location.search).get("test") === "latence";
const hub = window.Net2Hub(salle, {
  onStatus: (st) => { $("#statut").textContent = (hub && hub.kind === "local" ? "Mode local (sans Supabase) · " : "") + (st === "SUBSCRIBED" ? "Salle " + salle + " prête" : "Connexion… " + st); },
  onJoin: (pid, nouvelle) => {
    const j = J.find((x) => x.pid === pid), chefAvant = chef();
    if (!j) { hub.send(pid, { t: "moi", nouveau: true, phase: S.phase, pris: charsPris() }, true); if (testLat) hub.send(pid, { t: "test", on: true }, true); return; } // inconnu (écran rechargé ?) : la manette se réinscrit
    if (nouvelle) { j.lastQ = null; j.lastB = null; j.entree.dir = 0; } // les compteurs de la manette repartent de zéro
    j.connecte = true; envoyerMoi(j);
    if (testLat) hub.send(pid, { t: "test", on: true }, true);
    if (chef() !== chefAvant) diffuserSalle(); // un autre téléphone est devenu chef
    majSalle();
  },
  onLeave: (pid) => { const j = J.find((x) => x.pid === pid); if (j) { j.connecte = false; j.entree.dir = 0; majSalle(); diffuserSalle(); } }, // la place (numéro, couleur, score) est gardée : le même pid revient au même joueur
  onLink: (pid, l) => { const j = J.find((x) => x.pid === pid); if (j) { j.lien = l; majSalle(); } },
  onMsg: (pid, m) => recevoir(pid, m)
}, { prefix: "villersboum-" });
window.VBHub = hub; // accès console pour les tests réseau

function recevoir(pid, m) {
  if (!m || typeof m !== "object") return;
  let j = J.find((x) => x.pid === pid);
  if (m.t === "in") {
    if (!j) { inconnu(pid); return; }
    const st = j.stats || (j.stats = { recus: 0, perdus: 0 });
    if (j.lastQ != null) {
      const dq = (m.q - j.lastQ) & 255;
      if (dq === 0 || dq > 127) return; // paquet en retard ou en double : ignoré
      if (dq > 1) st.perdus += dq - 1;
    }
    st.recus++; j.lastQ = m.q;
    const dir = m.h | 0; j.entree.dir = dir >= 0 && dir <= 4 ? dir : 0;
    if (j.lastB == null) j.lastB = m.b;
    const db = (m.b - j.lastB) & 255;
    if (db >= 1 && db <= 127) j.entree.bombes += db;
    j.lastB = m.b;
    return;
  }
  if (m.t === "tap") { testToucher(pid, m, j); return; } // test de latence : fonctionne même sans joueur inscrit
  if (m.t === "join") {
    if (m.char && !AMI[m.char]) m.char = null;
    const autre = m.char && J.find((x) => x.char === m.char && x.pid !== pid);
    if (autre) { // un fantôme (téléphone parti et non revenu, en salle d'attente) libère son personnage
      if (autre.type === "tel" && !autre.connecte && S.phase === "salle") J.splice(J.indexOf(autre), 1);
      else { hub.send(pid, { t: "pris", char: m.char, pris: charsPris() }, true); return; }
    }
    if (!j) { j = { type: "tel", pid, cle: pid }; identite(j); J.push(j); }
    j.char = m.char || null; j.nom = (m.char ? AMI[m.char].nom : String(m.nom || "Invité").slice(0, 14)); j.connecte = true; j.lien = hub.direct(pid) ? "direct" : "relais";
    envoyerMoi(j); majSalle(); diffuserSalle(); SFX("ui");
    return;
  }
  if (!j) { inconnu(pid); return; }
  if (m.t === "quitter") { j.char = null; diffuserSalle(); majSalle(); return; }
  if (m.t === "ou") { const i = S.part.indexOf(j); if (i >= 0) rendu.ouSuisJe(i, 1.2); return; }
  if (m.t === "go" && j === chef()) { if (S.phase === "salle" || S.phase === "finManche") demarrerManche(); return; }
}
const dernierInconnu = {};
function inconnu(pid) { // un téléphone que cet écran ne connaît pas (écran rechargé) : on le lui dit, au plus une fois par seconde
  const now = Date.now(); if (now - (dernierInconnu[pid] || 0) < 1000) return; dernierInconnu[pid] = now;
  hub.send(pid, { t: "moi", nouveau: true, phase: S.phase, pris: charsPris() }, true);
}
const chef = () => J.find((x) => x.type === "tel" && x.connecte);
const nb = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
function moiDe(j) { // ce que la manette doit savoir ; lit l'état de façon défensive (le jeu évolue en parallèle)
  const i = S.part.indexOf(j), p = S.etat && i >= 0 ? S.etat.joueurs[i] : null, c = p && p.crabe ? p.crabe : null;
  const pouv = {}; if (p && p.pouvoirs && typeof p.pouvoirs === "object") for (const k in p.pouvoirs) if (p.pouvoirs[k]) pouv[k] = p.pouvoirs[k];
  const vit = p ? nb(p.vitesse, null) : null;
  return { t: "moi", numero: j.numero, couleur: j.couleur, forme: j.forme, nom: j.nom, char: j.char, phase: S.phase, enJeu: !!p, vivant: p ? p.vivant : null, chef: chef() === j, score: j.score, pris: charsPris(),
    crabe: !!c, recharge: c ? Math.max(0, nb(c.recharge, 0)) : 0,
    portee: p ? nb(p.portee, null) : null, bombesMax: p ? nb(p.bombesMax, null) : null, vitesse: vit, vitesseNiv: vit != null ? Math.max(0, Math.round((vit - R.VITESSE_BASE) / R.VITESSE_BONUS)) : null, pouvoirs: pouv };
}
const lastMoi = {}; // pid -> { sig, fin } : dernier état envoyé, pour ne renvoyer que ce qui change
function envoyerMoi(j) {
  if (j.type !== "tel") return;
  const m = moiDe(j);
  lastMoi[j.pid] = { sig: sigMoi(m), fin: m.recharge > 0 ? Date.now() + m.recharge * 1000 : 0 };
  hub.send(j.pid, m, true);
}
const sigMoi = (m) => JSON.stringify([m.numero, m.phase, m.enJeu, m.vivant, m.chef, m.score, m.crabe, m.recharge > 0, m.portee, m.bombesMax, m.vitesse, m.pouvoirs, m.pris]);
function diffuserSalle() { J.forEach((j) => { if (j.type === "tel" && j.connecte) envoyerMoi(j); }); }
const buzz = (j, motif) => { if (j && j.type === "tel" && j.connecte) hub.send(j.pid, { t: "buzz", p: motif }, false); };
/* Les bonus, le mode crabe et la jauge de recharge changent pendant la manche sans événement dédié : on compare
   l'état toutes les 250 ms (4 mises à jour par seconde au plus et par joueur, sur le canal fiable). */
setInterval(() => {
  if (!S.etat || S.phase === "salle") return;
  for (const j of S.part) {
    if (j.type !== "tel" || !j.connecte) continue;
    const m = moiDe(j), l = lastMoi[j.pid], fin = m.recharge > 0 ? Date.now() + m.recharge * 1000 : 0;
    if (!l || l.sig !== sigMoi(m) || Math.abs(fin - l.fin) > 400) { lastMoi[j.pid] = { sig: sigMoi(m), fin }; hub.send(j.pid, m, true); }
  }
}, 250);

/* ---- test de latence : carré blanc sur la télé à chaque appui reçu ---- */
function basculerTest(on) {
  testLat = on == null ? !testLat : on;
  hub.sendAll({ t: "test", on: testLat }, true);
  const c = document.getElementById("carreTest"); if (c) c.style.display = "none";
}
function testToucher(pid, m, j) {
  hub.send(pid, { t: "tapack", n: m.n }, false); // accusé immédiat : la manette mesure toucher → télé → manette
  let c = document.getElementById("carreTest");
  if (!c) { c = el("div", { id: "carreTest", style: "position:fixed;top:12px;left:12px;width:22vh;height:22vh;background:#fff;color:#000;z-index:30;display:none;font:900 6vh system-ui;align-items:center;justify-content:center" }); document.body.append(c); }
  const inf = j || J.find((x) => x.pid === pid);
  c.textContent = inf ? inf.numero : "?"; c.style.display = "flex"; c.dataset.vus = +(c.dataset.vus || 0) + 1;
  clearTimeout(c._t); c._t = setTimeout(() => (c.style.display = "none"), 250);
}

/* ================= clavier ================= */
const CLAV = [
  { dirs: { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 3, ArrowRight: 4 }, bombe: "Space", nom: "Clavier ← ↑ → ↓ + Espace" },
  { dirs: { KeyW: 1, KeyS: 2, KeyA: 3, KeyD: 4 }, bombe: "KeyE", nom: "Clavier Z Q S D + E" }
];
const tenues = [[], []];
addEventListener("keydown", (e) => {
  if (e.code === "F3") { e.preventDefault(); $("#f3").hidden = !$("#f3").hidden; return; }
  if (e.code === "Enter" && (S.phase === "salle" || S.phase === "finManche")) { demarrerManche(); return; }
  if (e.code === "Escape" && S.phase !== "salle") { retourSalle(); return; }
  CLAV.forEach((c, k) => {
    const j = J.find((x) => x.type === "clavier" && x.k === k); if (!j) return;
    if (c.dirs[e.code]) { e.preventDefault(); if (!tenues[k].includes(c.dirs[e.code])) tenues[k].push(c.dirs[e.code]); }
    if (e.code === c.bombe && !e.repeat) { e.preventDefault(); j.entree.bombes++; }
  });
});
addEventListener("keyup", (e) => CLAV.forEach((c, k) => { if (c.dirs[e.code]) tenues[k] = tenues[k].filter((d) => d !== c.dirs[e.code]); }));

/* ================= salle d'attente ================= */
function ajouter(type, extra) { const j = Object.assign({ type, cle: type + Math.random().toString(36).slice(2, 7), connecte: true }, extra); identite(j); J.push(j); majSalle(); return j; }
function majSalle() {
  if (S.phase !== "salle") { majHud(); return; }
  const L = $("#joueurs"); L.innerHTML = "";
  J.forEach((j) => L.append(carte(j, true)));
  $("#nb").textContent = J.length + " joueur" + (J.length > 1 ? "s" : "");
  $("#go").disabled = J.length < 1;
}
function carte(j, salleAttente) {
  if (j.char && rendu && rendu.precharger) rendu.precharger(j.char); // modèles 3D préchargés dès la salle d'attente
  const img = j.char ? el("img", { src: AMI[j.char].img }) : el("span", { class: "init" }, j.type === "bot" ? "🤖" : j.type === "clavier" ? "⌨️" : (j.nom || "?")[0]);
  const c = el("div", { class: "carte" + (j.connecte ? "" : " off"), style: "--c:" + j.couleur },
    el("div", { class: "num forme-" + j.forme }, String(j.numero)), img, el("div", { class: "nom" }, j.nom || "…"),
    el("div", { class: "stats" }),
    j.type === "tel" ? el("div", { class: "lien" }, j.lien === "direct" ? "⚡" : "📶") : null);
  if (salleAttente && j.type !== "tel") c.append(el("button", { class: "x", onclick: () => { J.splice(J.indexOf(j), 1); majSalle(); } }, "✕"));
  return c;
}
function construireSalle() {
  $("#qr").src = "https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=6&data=" + encodeURIComponent(urlManette());
  $("#code").textContent = salle; $("#url").textContent = urlManette();
  $("#plusBot").onclick = () => { const a = AMIS.filter((x) => !charsPris().includes(x.id)); const c = a.length ? a[Math.floor(Math.random() * a.length)] : null; ajouter("bot", { char: c ? c.id : null, nom: c ? c.nom + " (bot)" : "Bot " + numeroSuivant, mem: null }); };
  $("#plus5").onclick = () => { for (let k = 0; k < 5; k++) $("#plusBot").onclick(); };
  $("#niveau").onchange = (e) => { S.niveauBots = +e.target.value; };
  $("#clav").onclick = () => { const k = [0, 1].find((k) => !J.some((x) => x.type === "clavier" && x.k === k)); if (k == null) return; ajouter("clavier", { k, nom: "Clavier " + (k + 1) }); };
  $("#go").onclick = () => demarrerManche();
  majSalle();
}

/* ================= manches ================= */
let rendu = null;
function demarrerManche() {
  try { sons.debloquer(); } catch (e) { /* */ }
  if (S.podium) { // partie finie : « suivant » montre le podium, puis ramène à la salle d'attente
    if ($("#podium").hidden) { clearTimeout(S.minuteur); afficherPodium(); } else retourSalle();
    return;
  }
  const part = J.filter((j) => j.connecte || j.type !== "tel").slice(0, R.MAX_JOUEURS);
  if (!part.length) return;
  if (S.mancheDePartie === 0) J.forEach((j) => { j.score = 0; j.tuesTotal = 0; }); // nouvelle partie
  S.part = part; S.manche++; S.mancheDePartie++;
  S.etat = creerPartie(part.map((j) => ({ id: j.cle })), (Date.now() & 0xffffff) + S.manche);
  S.prec = S.etat.joueurs.map((p) => [p.x, p.y]);
  part.forEach((j) => { j.entree = { dir: 0, bombes: 0 }; if (j.type === "bot") j.mem = creerBot(S.niveauBots); });
  tenues[0] = []; tenues[1] = [];
  rendu.nouvelleManche(S.etat, part.map((j) => ({ nom: j.nom, couleur: j.couleur, forme: j.forme, numero: j.numero, char: j.char })));
  S.phase = "jeu"; S.dernierChiffre = null;
  $("#salle").hidden = true; $("#fin").hidden = true; $("#podium").hidden = true; $("#hud").hidden = false;
  construireHud(); diffuserSalle();
  // repérage : chacun voit où il est pendant le compte à rebours
  part.forEach((j, i) => rendu.ouSuisJe(i, R.COMPTE_A_REBOURS));
  try { sons.nouvelleManche(S.manche); } catch (e) { /* */ }
}
function retourSalle() {
  S.phase = "salle"; S.etat = null; S.mancheDePartie = 0; S.podium = false; clearTimeout(S.minuteur);
  $("#hud").hidden = true; $("#fin").hidden = true; $("#podium").hidden = true; $("#salle").hidden = false;
  try { sons.musiqueSalle(); } catch (e) { /* */ } majSalle(); diffuserSalle();
}

/* fin de manche : points (place + éliminations, voir pointsManche dans sim.js), puis podium après la dernière manche */
function finManche(gagnant) {
  const s = S.etat, pts = pointsManche(s);
  s.joueurs.forEach((p, i) => { const j = S.part[i]; j.score += pts[i]; j.tuesTotal += p.tues; j.gain = pts[i]; });
  S.phase = "finManche"; S.finT = 0;
  S.podium = S.mancheDePartie >= R.MANCHES_PAR_PARTIE;
  const g = gagnant >= 0 ? S.part[gagnant] : null;
  // mise en page : vainqueur (et son gros plan 3D à gauche), podium du classement de la partie, puis tous les autres
  $("#finTitre").textContent = g ? g.nom + " gagne la manche !" : "Manche nulle !";
  $("#finPhoto").innerHTML = ""; if (g) $("#finPhoto").append(el("div", { class: "couronne" }, "👑"), carte(g));
  $("#finManche").textContent = `Manche ${S.mancheDePartie}/${R.MANCHES_PAR_PARTIE}`;
  const tri = scoresPartie();
  const portraitDe = (j) => (j.char ? el("img", { src: AMI[j.char].img }) : el("span", { class: "init" }, (j.nom || "?")[0]));
  const gain = (j) => (S.part.includes(j) && j.gain > 0 ? el("i", null, "+" + j.gain) : null);
  const po = $("#finPodium"); po.innerHTML = "";
  [1, 0, 2].forEach((r) => { const j = tri[r]; if (!j) return;
    po.append(el("div", { class: "fm m" + (r + 1), style: "--c:" + j.couleur }, el("div", { class: "pp" }, portraitDe(j), el("div", { class: "num forme-" + j.forme }, String(j.numero))),
      el("div", { class: "pn" }, j.nom), el("div", { class: "pts" }, j.score + " pts ", gain(j)), el("div", { class: "socle F" }, String(r + 1)))); });
  const cl = $("#classement"); cl.innerHTML = ""; cl.classList.toggle("serre", tri.length > 15);
  tri.slice(3).forEach((j, k) => cl.append(el("div", { class: "ligne", style: "--c:" + j.couleur }, el("b", null, (k + 4) + "."), portraitDe(j), el("span", null, j.nom), el("b", null, j.score + " pts"), gain(j))));
  setTimeout(() => { if (S.phase === "finManche") $("#fin").hidden = false; }, 1200);
  if (S.podium) S.minuteur = setTimeout(() => { if (S.phase === "finManche" && S.podium) afficherPodium(); }, 5000);
  SFX("finish"); diffuserSalle();
}

/* classement de la partie : points, puis éliminations */
const scoresPartie = () => [...J].sort((a, b) => b.score - a.score || b.tuesTotal - a.tuesTotal);

/* podium final de la partie, puis retour automatique à la salle d'attente */
function afficherPodium() {
  const tri = scoresPartie();
  $("#fin").hidden = true; $("#podium").hidden = false;
  const m = $("#podiumMarches"); m.innerHTML = "";
  tri.slice(0, 3).forEach((j, k) => m.append(el("div", { class: "marche marche" + (k + 1), style: "order:" + [2, 1, 3][k] },el("div", { class: "rang F" }, ["1er", "2e", "3e"][k]), carte(j), el("div", { class: "pts F" }, j.score + " pts"))));
  const l = $("#podiumListe"); l.innerHTML = "";
  tri.slice(3, 15).forEach((j, k) => l.append(el("div", { class: "ligne", style: "--c:" + j.couleur }, el("b", null, (k + 4) + "."), el("span", null, j.nom), el("b", null, j.score + " pts"))));
  S.minuteur = setTimeout(() => { if (S.podium) retourSalle(); }, R.DUREE_PODIUM * 1000);
  SFX("cheer");
}

/* ================= interface en jeu ================= */
/* deux colonnes de portraits qui tiennent jusqu'à 32 joueurs : grandes cartes jusqu'à 12, lignes compactes au-delà */
function construireHud() {
  const g = $("#colG"), d = $("#colD"); g.innerHTML = ""; d.innerHTML = "";
  // bandes en haut : une rangée jusqu'à 5 joueurs par côté (10 en tout), sinon deux rangées
  const n = S.part.length, parCote = Math.max(1, Math.ceil(n / 2)), rangees = parCote <= 5 ? 1 : 2, parRang = Math.max(3, Math.ceil(parCote / rangees));
  [g, d].forEach((c) => { c.classList.toggle("deux-rangs", rangees === 2); c.style.setProperty("--par-rang", parRang); });
  S.part.forEach((j, i) => (i % 2 ? d : g).append(Object.assign(carte(j), { id: "hud" + i })));
  recadrer();
}
/* l'arène occupe tout l'espace que l'interface laisse libre : sous les bandes de cartes et le chrono, au-dessus de la ligne d'infos */
function recadrer() {
  if (!rendu || !rendu.cadrage) return;
  const W = innerWidth, H = innerHeight, bord = (sel, f) => { let v = 0; document.querySelectorAll(sel).forEach((e) => { const r = e.getBoundingClientRect(); if (r.height) v = Math.max(v, f(r)); }); return v; };
  rendu.cadrage({ g: 0, d: 0, h: bord("#colG .carte, #colD .carte, #chrono", (r) => r.bottom) + 4, b: bord("#fil", (r) => H - r.top) });
}
addEventListener("resize", () => { if (S.etat) recadrer(); });
let hudT = 0;
function majHud() {
  if (!S.etat) return;
  S.etat.joueurs.forEach((p, i) => {
    const c = document.getElementById("hud" + i); if (!c) return;
    c.classList.toggle("mort", !p.vivant); c.classList.toggle("crabe", !p.vivant && !!p.crabe);
    c.dataset.tues = p.tues ? "💥" + p.tues : "";
    const st = c.querySelector(".stats"); if (st) { const txt = p.vivant ? `🔥${p.portee} 💣${p.bombesMax} ⚡${Math.round((p.vitesse - R.VITESSE_BASE) / R.VITESSE_BONUS)}` : p.crabe ? "🦀" : ""; if (st.textContent !== txt) st.textContent = txt; }
  });
  const s = S.etat, ch = s.phase === "decompte" ? "" : Math.max(0, Math.ceil(s.chrono));
  $("#chrono").textContent = ch === "" ? "" : Math.floor(ch / 60) + ":" + String(ch % 60).padStart(2, "0");
  $("#chrono").classList.toggle("urgent", ch !== "" && ch <= 30);
}
/* bandeau d'information : les noms des joueurs deviennent des puces portrait + nom à leur couleur ("X a soufflé Y") */
function bandeau(txt) {
  let morceaux = [txt];
  const joueurs = J.filter((j) => j.nom).sort((a, b) => b.nom.length - a.nom.length);
  for (const j of joueurs) morceaux = morceaux.flatMap((m) => (typeof m !== "string" ? [m] : m.split(j.nom).flatMap((x, k, l) => (k < l.length - 1 ? [x, j] : [x]))));
  const b = el("div", { class: "info" }, ...morceaux.filter((m) => m !== "").map((m) => (typeof m === "string" ? m :
    el("span", { class: "puce", style: "--c:" + m.couleur }, m.char ? el("img", { src: AMI[m.char].img }) : el("span", { class: "init" }, String(m.numero)), m.nom))));
  $("#fil").prepend(b); setTimeout(() => b.remove(), 3800); while ($("#fil").children.length > 3) $("#fil").lastChild.remove();
}
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function majF3() {
  const P = $("#f3"); if (P.hidden) return;
  if (!P._init) { P._init = true; P.addEventListener("click", (e) => { if (e.target.id === "f3test") basculerTest(); }); }
  const ms = (v) => (v != null ? Math.round(v) + " ms" : "…");
  const lignes = J.filter((j) => j.type === "tel").map((j) => { const inf = hub.info(j.pid) || {}; const st = j.stats || { recus: 0, perdus: 0 };
    const relais = inf.lien === "relais" || !inf.lien;
    return `<tr${j.connecte ? "" : ' style="opacity:.5"'}><td>${j.numero}</td><td>${esc(j.nom)}</td><td style="color:${relais ? "#ff8a80" : "#8affb0"}">${inf.lien === "direct" ? "⚡ direct" : j.connecte ? "📶 RELAIS" : "absent"}</td><td>${esc(inf.cand || "")}</td><td>${ms(inf.med)}</td><td>${ms(inf.p95)}</td><td>${inf.n ? (100 * inf.perte).toFixed(0) + " %" : ""}</td><td>${st.recus ? (100 * st.perdus / (st.recus + st.perdus)).toFixed(1) + " %" : ""}</td></tr>`; });
  P.innerHTML = `<b>Latence (F3)</b> <button id="f3test" style="font:inherit;padding:2px 10px">Test toucher → télé : ${testLat ? "ACTIF" : "inactif"} (T)</button><table><tr><th>#</th><th>Joueur</th><th>Lien</th><th>Chemin</th><th>A/R médian</th><th>A/R p95</th><th>Ping perdus</th><th>Entrées perdues</th></tr>${lignes.join("")}</table><div>Image : ${fps.toFixed(0)} i/s · pas de simulation : ${simMs.toFixed(2)} ms · A/R = aller-retour manette ↔ télé sur les 30 dernières mesures</div>`;
}
addEventListener("keydown", (e) => { if (e.code === "KeyT" && !$("#f3").hidden) basculerTest(); });
if (testLat) setTimeout(() => ($("#f3").hidden = false), 0);

/* ================= événements de la simulation ================= */
function traiter(evts) {
  rendu.evenements(evts);
  try { sons.evenements(evts, { W: S.etat.W, etat: S.etat }); } catch (e) { /* un son raté ne doit jamais arrêter le jeu */ }
  for (const e of evts) {
    const j = (k) => S.part[k];
    if (e.type === "partez") diffuserSalle();
    else if (e.type === "pose") buzz(j(e.par), 15);
    else if (e.type === "bonus") buzz(j(e.qui), [20, 40, 20]);
    else if (e.type === "mort") {
      buzz(j(e.qui), [80, 60, 200]);
      const v = j(e.qui), t = e.par >= 0 ? j(e.par) : null;
      bandeau(t && t !== v ? `💥 ${t.nom} a soufflé ${v.nom}` : `💥 ${v.nom} s'est fait sauter`);
      envoyerMoi(v);
    }
    else if (e.type === "fin") finManche(e.gagnant);
  }
}

/* ================= boucle : simulation à 60 Hz, affichage interpolé ================= */
let acc = 0, dernier = performance.now(), fps = 60, simMs = 0, f3T = 0;
/* arrivées et départs pendant une manche : un téléphone qui rejoint entre dans l'arène (ou en crabe, voir
   ajouterJoueur) ; une manette déconnectée endort son personnage (p.absent), qui devient crabe au bout de 10 s */
function synchroniserJoueurs() {
  const s = S.etat;
  if (!s || S.phase !== "jeu" || s.phase === "fin") return;
  S.part.forEach((j, i) => { if (s.joueurs[i]) s.joueurs[i].absent = j.type === "tel" && !j.connecte; });
  for (const j of J) if (!S.part.includes(j) && j.connecte && S.part.length < R.MAX_JOUEURS) arriveeEnManche(j);
}
function arriveeEnManche(j) {
  const evts = ajouterJoueur(S.etat, { id: j.cle });
  S.part.push(j);
  j.entree = { dir: 0, bombes: 0 }; if (j.type === "bot") j.mem = creerBot(S.niveauBots);
  const infos = S.part.map((x) => ({ nom: x.nom, couleur: x.couleur, forme: x.forme, numero: x.numero, char: x.char }));
  if (rendu.ajouterJoueur) rendu.ajouterJoueur(S.part.length - 1, infos[infos.length - 1]);
  else rendu.nouvelleManche(S.etat, infos); // le rendu de base n'a pas d'ajout : on reconstruit la scène
  construireHud(); envoyerMoi(j); traiter(evts);
}

function entrees() {
  synchroniserJoueurs();
  const e = {};
  S.part.forEach((j, i) => {
    if (j.type === "bot") e[j.cle] = penserBot(S.etat, S.etat.joueurs[i], j.mem);
    else if (j.type === "clavier") { const t = tenues[j.k]; e[j.cle] = { dir: t.length ? t[t.length - 1] : 0, bombes: j.entree.bombes }; j.entree.bombes = 0; }
    else { e[j.cle] = { dir: j.connecte ? j.entree.dir : 0, bombes: j.entree.bombes }; j.entree.bombes = 0; }
  });
  return e;
}
function boucle(now) {
  const dt = Math.min(0.1, (now - dernier) / 1000); dernier = now; fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  if (S.etat && (S.phase === "jeu" || S.phase === "finManche")) {
    if (!(rendu.gel && rendu.gel(dt))) acc += dt; // arrêt sur image (effets.js) : la simulation est gelée, pas l'affichage
    while (acc >= R.TICK) {
      const t0 = performance.now();
      S.prec = S.etat.joueurs.map((p) => [p.x, p.y]);
      traiter(step(S.etat, entrees()));
      simMs += (performance.now() - t0 - simMs) * 0.05;
      acc -= R.TICK;
      if (S.etat.phase === "decompte") { const c = Math.ceil(S.etat.chrono); if (c !== S.dernierChiffre) { S.dernierChiffre = c; $("#decompte").textContent = c; $("#decompte").hidden = false; SFX("count"); } }
      else if (S.dernierChiffre != null && S.dernierChiffre !== "go") { S.dernierChiffre = "go"; $("#decompte").textContent = "BOUM !"; setTimeout(() => ($("#decompte").hidden = true), 700); }
    }
    rendu.dessiner(S.etat, S.prec, acc / R.TICK, dt);
    if ((hudT += dt) > 0.2) { hudT = 0; majHud(); }
  }
  if ((f3T += dt) > 0.5) { f3T = 0; majF3(); }
  requestAnimationFrame(boucle);
}

/* ================= démarrage ================= */
rendu = creerRendu($("#gl"));
construireSalle();
try { sons.demarrer(); sons.musiqueSalle(); } catch (e) { /* */ } // écoute le premier geste ; la musique de salle démarre dès que le son est débloqué
setInterval(() => { if (S.phase === "salle") majSalle(); }, 1000);
requestAnimationFrame(boucle);
/* mode démo / test : index.html?demo=12 lance directement une manche avec 12 bots (?niveau=0..2) */
const Q = new URLSearchParams(location.search);
if (Q.has("demo")) {
  S.niveauBots = +(Q.get("niveau") ?? 1);
  for (let k = 0; k < Math.min(R.MAX_JOUEURS, +Q.get("demo") || 8); k++) $("#plusBot").onclick();
  setTimeout(demarrerManche, 300);
}
window.VB = { S, J, R, sons, demarrer: () => demarrerManche() }; // accès console pour le débogage
