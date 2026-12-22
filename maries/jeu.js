/* Les Mariés : écran télé. Règles dans regles.js, questions dans questions.js, scène 3D dans scene.js, image souvenir dans livre.js ;
   salle, joueurs, reconnexion et podium viennent du kit commun/partie.js. Tout texte de joueur passe par el() : jamais du HTML.
   Les réponses des vedettes et les paris ne repartent que vers le téléphone de leur auteur, jusqu'à la révélation.
   Le duo vedette : les mariés du .env s'ils sont là (commun/mariage.js), ou deux têtes cliquées dans la salle d'attente, sinon choisi au téléphone.
   Tests et captures : ?rythme=0.3 accélère les scènes (pas les minuteurs) ; flèche droite = passer à la suite. */
import { creerSalle, el, portrait, pluriel } from "../commun/partie.js";
import * as R from "./regles.js"; import { GENRES } from "./questions.js"; import { creerScene } from "./scene.js"; import { dessinerLivre, enregistrer } from "./livre.js";

const zone = document.getElementById("jeu"), VUS = "maries_vus", RYTHME = Math.max(0.1, Math.min(2, +new URLSearchParams(location.search).get("rythme") || 1));
const lireVus = () => { try { const v = JSON.parse(localStorage.getItem(VUS)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const noterVu = (id) => { try { localStorage.setItem(VUS, JSON.stringify([...lireVus().filter((x) => x !== id), id].slice(-100))); } catch (e) { /* navigation privée */ } };
let P = null, D = null, options = {}, minuteur = null, suite = null, pas = [], ecran = {}, uid = "", scene = null, souvenir = null, elus = [], bouquet = null, brouillons = {}, sonnerie = null;
let zCanvas, zCarton, zCoeur, zScene, zBancs, zBulle; // calques

const salle = creerSalle({
  jeu: "maries", titre: "Les Mariés", accroche: "Deux vedettes, une question : vont-elles répondre pareil ?", min: 4, max: 24,
  options: [
    { id: "n", nom: "Questions", valeurs: [6, 9, 12], defaut: 9 },
    { id: "couple", nom: "Le duo", valeurs: [{ v: true, nom: "Un couple" }, { v: false, nom: "Des amis" }], defaut: true },
    { id: "livre", nom: "Livre d’or", valeurs: [true, false], defaut: true }
  ],
  sur: {
    lancer(joueurs, o) { options = o; P = null; demarrer(); const d = duoPropose(joueurs.map((j) => j.cle)); D = { l: d || [], qui: null }; d ? presenter() : choisirDuo(); },
    reprendre(joueurs, o, m) {
      options = o; demarrer(); if (!m || !m.P) { D = { l: (m && m.D && m.D.l) || [], qui: null }; return choisirDuo(); } P = m.P; D = { l: P.duo, qui: null }; uid = P.uid; scene && scene.vedettes(P.duo.map(J)); coeur(true);
      ({ annonce, repondre, jury, reveler: conclure, scores, album, mots, guirlande, lancerBouquet }[P.phase] || annonce)();
    },
    message: recevoir, arrivee(j) { if (!passerMain()) vueDe(j); bancs(); humeurs(); }, depart() { passerMain(); bancs(); humeurs(); verifier(); },
    retour() { arreter(); P = D = null; if (scene) scene.marche(false); zone.hidden = true; marquer(); }
  }
});

/* ================= outils ================= */
const J = (c) => salle.joueur(c) || { cle: c, nom: "?", couleur: "#888", connecte: false }, nom = (c) => J(c).nom, fiche = (c) => { const { cle, char, nom: n, couleur } = J(c); return { cle, char, nom: n, couleur }; };
const duo = () => nom(P.duo[0]) + " et " + nom(P.duo[1]), auHasard = (l) => l[Math.floor(Math.random() * l.length)], u = (x) => "calc(var(--u) * " + x + ")";
const vueDe = (j) => { if (ecran.vue) salle.vue(j, ecran.vue(j.cle)); }, vues = (f) => { ecran.vue = f; salle.vueTous((j) => f(j.cle)); };
const garder = () => salle.memoriser({ P, D: D && { l: D.l } }), phase = (p) => { P.phase = p; garder(); }, cle = () => uid + "-" + (P.phase === "mots" ? "mots" : P.i + "-" + R.question(P).id);
const avec = (t, c) => R.remplir(t, { s: nom(c) }); // « de {s} » → « d’Alix »
const regarde = (icone, titre, texte, ton, plus) => ({ type: "regarde", icone, titre, texte: texte || "", ton: ton || "", ...plus });
function arreter() { pas.forEach(clearTimeout); pas = []; suite = null; if (minuteur) { minuteur.arreter(); minuteur = null; } ecran = {}; }
const dans = (ms, f) => { pas.push(setTimeout(f, ms * RYTHME)); };
const etape = (f) => { let fait = false; return (suite = () => { if (fait) return; fait = true; arreter(); f(); }); };
const puis = (ms, f) => dans(ms, etape(f));
const chrono = (s, f = () => { if (suite) suite(); }) => { sonnerie = f; minuteur = salle.minuteur(s, { fin: f }); return minuteur.fin; };
const dire = (t) => { zBulle.replaceChildren(el("div", { class: "bulle v-entree" }, el("b", null, "Maître Pince"), R.insecable(t))); ajusterBulle(); if (scene) scene.parler(Math.min(2.6, 0.7 + t.length * 0.025)); };
const ajusterBulle = () => tenir(zBulle.firstChild, (e) => zBancs.firstChild && zBulle.offsetTop + e.offsetHeight > zBancs.offsetTop, 0.72); // ne descend jamais sur les têtes des invités
const humeur = (i, h) => { if (scene) scene.humeur(i, h); };
/* un texte trop long rapetisse jusqu'à tenir (la feuille de style multiplie sa taille par --k) */
function tenir(e, deborde = (x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1, min = 0.45) { if (!e) return; let k = 1; e.style.removeProperty("--k"); while (deborde(e) && k > min) e.style.setProperty("--k", (k *= 0.94).toFixed(3)); if (k < 1) e.style.setProperty("--k", (k * 0.96).toFixed(3)); }
/* qui a la main pour choisir : la personne qui a attrapé le dernier bouquet, sinon le premier téléphone */
const decideur = () => { const b = bouquet && salle.actifs().find((j) => j.cle === bouquet && j.connecte && j.type === "tel"); return b || salle.chef(); };
addEventListener("keydown", (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.repeat || document.querySelector(".v-voile")) return; if (e.code === "ArrowRight" && salle.phase === "jeu" && suite) { e.preventDefault(); suite(); } else if (e.code === "KeyI" && souvenir && document.querySelector(".image-livre")) garderImage(); });

/* tout le monde a répondu : on n'attend pas la fin du minuteur, mais on laisse une seconde pour changer d'avis */
const presents = () => P.joueurs.filter((c) => J(c).connecte);
function tousFinis() {
  if (P.phase === "repondre") return P.duo.every((c) => R.aFini(P, c)) && presents().every((c) => R.aFini(P, c));
  if (P.phase === "jury") { const l = presents().filter((c) => !R.vedette(P, c)); return l.length > 0 && l.every((c) => P.jury[c] !== undefined); }
  return P.phase === "mots" && presents().length > 0 && presents().every((c) => P.mots[c]);
}
function verifier() {
  if (!P || !suite || ecran.presque) return;
  if (tousFinis()) { const s = suite; ecran.presque = true; dans(1100, () => { if (P && tousFinis()) s(); else ecran.presque = false; }); return; }
  if (P.phase === "repondre" && !ecran.court && P.duo.every((c) => R.aFini(P, c)) && minuteur && minuteur.reste() > 12) { ecran.court = true; minuteur.arreter(); ecran.fin = chrono(12); vues(ecran.vue); dire("Le duo a répondu ! Derniers paris…"); } // on n'attend pas les distraits
}

/* ================= duo vedette ================= */
/* les mariés du .env d'abord, sinon les têtes cliquées dans la salle d'attente */
function duoPropose(cles) {
  if (elus.length === 2 && elus.every((c) => cles.includes(c))) return elus.slice();
  const M = window.VILLERS_MARIAGE, l = M && M.actif && M.ids.length === 2 && !elus.length ? M.ids.map((id) => cles.find((c) => J(c).char === id)) : []; return l.length === 2 && l.every(Boolean) ? l : null;
}
const vSalle = document.getElementById("v-salle"), zRuban = el("div", { class: "ruban-duo" }); vSalle.append(zRuban);
function marquer() { // salle d'attente : un cœur sur les deux vedettes, et le ruban
  const l = salle.joueurs.map((j) => j.cle); elus = elus.filter((c) => l.includes(c)); const d = duoPropose(l) || elus;
  vSalle.querySelectorAll(".v-joueur[data-cle]").forEach((e) => { e.classList.toggle("vedette", d.includes(e.dataset.cle)); e.title = "Cliquer : duo vedette"; });
  const t = "💍 Duo vedette : " + (d.length === 2 ? nom(d[0]) + " et " + nom(d[1]) : d.length ? nom(d[0]) + " et… ?" : "clique sur deux têtes"); if (zRuban.textContent !== t) zRuban.textContent = t; zRuban.hidden = l.length < 2;
}
vSalle.addEventListener("click", (e) => { const c = e.target.closest(".v-joueur[data-cle]"); if (!c || e.target.closest(".retirer")) return; const l = duoPropose(salle.joueurs.map((j) => j.cle)) || elus, x = c.dataset.cle; elus = l.includes(x) ? l.filter((y) => y !== x) : [...l, x].slice(-2); salle.son("clic", 4); marquer(); });
new MutationObserver(marquer).observe(vSalle.querySelector(".joueurs"), { childList: true, subtree: true }); document.addEventListener("villers-mariage", () => { if (salle.phase === "salle") marquer(); }); marquer();

function choisirDuo() {
  arreter(); D.phase = "choix"; uid = Math.random().toString(36).slice(2, 7); garder(); const q = decideur(); D.qui = q ? q.cle : null; zCarton.classList.add("cachee"); zBancs.replaceChildren(); zCoeur.hidden = true;
  dessinerChoix(); dire(bouquet && D.qui === bouquet ? "Le bouquet a parlé : " + nom(D.qui) + " choisit le prochain duo sur son téléphone." : "Il me faut deux vedettes ! " + (D.qui ? nom(D.qui) + ", à toi de choisir sur ton téléphone." : "Qui a un téléphone sous la main ?"));
  etape(() => { const l = salle.actifs().map((j) => j.cle), g = D.l.filter((c) => l.includes(c)); while (g.length < 2) { const [x] = R.duoAuHasard(l.filter((c) => !g.includes(c))); g.push(x); } D.l = g; presenter(); }); const fin = chrono(45), liste = salle.actifs().map((j) => fiche(j.cle));
  vues((c) => (c === D.qui ? { type: "duo", cle: uid + "-duo", liste, choisis: D.l, fin } : regarde("💍", "Le duo vedette", (D.qui ? nom(D.qui) + " choisit" : "On choisit") + " les deux vedettes de la partie."))); salle.son("arrivee");
}
/* la personne qui choisissait est partie : la main passe à quelqu'un de présent, la tête déjà choisie reste */
function passerMain() { if (P || !D || D.phase !== "choix" || J(D.qui).connecte || !decideur()) return false; choisirDuo(); return true; }
function dessinerChoix() {
  const cadre = (i) => { const c = D.l[i]; return el("div", { class: "cadre" + (c ? " plein" : "") }, c ? portrait(J(c), "v-saute") : el("span", { class: "vide" }, "?"), el("div", { class: "plaque" }, c ? nom(c) : "vedette " + (i + 1))); };
  zScene.replaceChildren(el("div", { class: "choix-duo" }, el("h2", { class: "v-titre" }, "Le duo vedette"), el("div", { class: "cadres" }, cadre(0), el("span", { class: "et" }, "&"), cadre(1))));
}
function presenter() {
  arreter(); D.phase = "presente"; uid = Math.random().toString(36).slice(2, 7); garder(); const [a, b] = D.l, q = decideur(); zCoeur.hidden = true; zCarton.classList.add("cachee"); if (scene) { scene.vedettes([J(a), J(b)]); scene.arrivee(); scene.humeurs("salut"); scene.petales(70); }
  zScene.replaceChildren(el("div", { class: "presente" }, el("p", { class: "v-entree" }, "Ce soir, sous l’arche :"), el("h2", { class: "v-titre v-entree" }, nom(a) + " & " + nom(b))), ...(scene ? [] : plats(D.l))); ajuster();
  zBancs.replaceChildren(el("ol", { class: "regles" }, ["Une question : les deux vedettes répondent en secret.", "Les invités parient : pareil ou pas pareil ?", "On retourne les cartes, et on apprend des choses !"].map((t, i) => el("li", { class: "v-entree", style: { animationDelay: 0.6 + i * 0.5 + "s" } }, el("b", null, i + 1), t))));
  dire("Approchez, approchez ! Je suis Maître Pince, et j’officie."); salle.son("podium"); vues((c) => regarde("💍", D.l.includes(c) ? "C’est toi, la vedette !" : "Voici le duo vedette", D.l.includes(c) ? "Réponds en secret, et sans te concerter !" : nom(a) + " et " + nom(b) + ". À toi de parier !", "joie", q && q.cle === c ? { changer: true, cle: uid + "-duo" } : null)); puis(10500, commencer);
}
function commencer() {
  const l = salle.actifs().map((j) => j.cle); if (D.l.some((c) => !l.includes(c))) return choisirDuo();
  P = R.creerPartie({ joueurs: l, duo: D.l, n: options.n, couple: options.couple, vus: lireVus() }); P.uid = uid; annonce();
}

/* ================= messages des téléphones ================= */
function recevoir(j, m) {
  const c = j.cle;
  if (!P) { // choix du duo
    if (m.cle !== uid + "-duo" || !D) return; const l = salle.actifs().map((x) => x.cle), bon = Array.isArray(m.l) ? [...new Set(m.l)].filter((x) => l.includes(x)).slice(0, 2) : [];
    if (D.phase === "presente") { if (m.t === "changer") choisirDuo(); else if (m.t === "passer" && suite) suite(); return; }
    if (c !== D.qui) return; if (m.t === "duo") { D.l = bon; salle.son("clic", bon.length * 4); dessinerChoix(); garder(); } else if (m.t === "valider" && bon.length === 2) { D.l = bon; elus = bon.slice(); presenter(); } else if (m.t === "hasard") { D.l = R.duoAuHasard(l); presenter(); } return;
  }
  if (m.cle !== cle()) return; const ph = P.phase, chef = salle.chef() === j;
  if (m.t === "brouillon") { if (typeof m.texte === "string") brouillons[c] = { texte: m.texte.slice(0, 200), t: Date.now() }; return; } // gardé ici, montré à personne
  if (ph === "repondre") {
    if (m.t === "passer" && chef) { if (R.passer(P)) { salle.annonce("On change de question !"); annonce(); } else if (suite) suite(); return; }
    const neuf = !R.aFini(P, c), ok = m.t === "choix" ? R.repondre(P, c, m.choix) : m.t === "texte" ? R.repondre(P, c, m.texte) : m.t === "pari" ? R.parier(P, c, m) : false; if (!ok) return;
    if (neuf && R.aFini(P, c)) salle.son("point", R.vedette(P, c) ? 9 : 2); humeurs();
  } else if (ph === "jury") { if (m.t === "passer" && chef && suite) return suite(); if (m.t !== "juge" || !R.juger(P, c, m.oui)) return; salle.son("point", 4); }
  else if (ph === "mots") { if (m.t === "passer" && chef && suite) return suite(); if (m.t !== "texte" || !R.ecrireMot(P, c, m.texte)) return; salle.son("point", Object.keys(P.mots).length % 9); } else return;
  garder(); vueDe(j); bancs(); verifier();
}

/* ================= décor permanent ================= */
function demarrer() {
  arreter(); if (souvenir) souvenir = null;
  if (!zCanvas) {
    zCanvas = el("canvas", { "aria-hidden": "true" }); zCarton = el("header", { class: "carton cachee" }); zCoeur = el("div", { class: "coeur" }); zScene = el("main", { class: "scene" }); zBancs = el("footer", { class: "bancs" }); zBulle = el("div", { class: "pince" });
    zone.append(el("div", { class: "ciel" }), zCanvas, zCoeur, zBulle, zBancs, zScene, zCarton); zone.hidden = false; scene = creerScene(zCanvas); if (!scene) zone.classList.add("sans3d");
  }
  zone.classList.remove("voile"); zone.hidden = false; zScene.replaceChildren(); zBancs.replaceChildren(); zBulle.replaceChildren(); zCoeur.hidden = true; if (scene) { scene.marche(true); scene.humeurs("calme"); }
}
/* sans 3D : les deux portraits à la place des personnages */
const plats = (l) => l.map((c, i) => el("div", { class: "plat p" + i }, portrait(J(c))));
function carton() {
  const q = R.question(P), g = GENRES[q.genre]; zCarton.classList.remove("cachee"); zCarton.replaceChildren(el("div", { class: "ligne" }, el("em", null, R.derniere(P) ? "Dernière question" : "Question " + (P.i + 1) + " / " + P.questions.length), el("span", null, g.icone + " " + g.nom), R.derniere(P) ? el("em", { class: "double" }, "points doublés") : null), el("div", { class: "texte" }, el("h2", { class: "v-titre" }, R.phrase(P, q, nom)))); ajuster();
}
function ajuster() {
  if (!zScene) return; zScene.querySelectorAll(".presente h2, .rep .qui").forEach((e) => tenir(e, () => e.scrollWidth > e.clientWidth + 1)); tenir(zScene.querySelector(".album ul"));
  zScene.querySelectorAll(".guirlande .carte p").forEach((e) => { const f = e.closest(".fil"), max = f.parentNode.clientHeight / f.parentNode.children.length - parseFloat(getComputedStyle(f).paddingTop) * 1.6; tenir(e, () => e.parentNode.offsetHeight > max); });
  ajusterCarton();
}
function ajusterCarton() { const b = zCarton && zCarton.querySelector(".texte"), h = b && b.firstChild; if (!h) return; h.style.fontSize = ""; let t = parseFloat(getComputedStyle(h).fontSize); const m = Math.min(innerWidth / 100, innerHeight / 56.25) * 1.7; while (b.scrollHeight > b.clientHeight + 1 && t > m) { t *= 0.95; h.style.fontSize = t + "px"; } }
const rajuster = () => { if (P || D) { ajuster(); if (zBulle && zBulle.firstChild) ajusterBulle(); } }; addEventListener("resize", rajuster); if (document.fonts) document.fonts.addEventListener("loadingdone", rajuster);
/* la jauge de complicité : un cœur qui se remplit */
function coeur(muet) {
  const x = P ? R.complicite(P) : null, h = 88 - (x || 0) * 0.8; zCoeur.hidden = false;
  if (!zCoeur.firstChild) { zCoeur.innerHTML = '<svg viewBox="0 0 100 92" aria-hidden="true"><defs><clipPath id="m-coeur"><path d="M50 88C18 62 4 46 4 28 4 13 15 4 27 4c10 0 18 5 23 14C55 9 63 4 73 4c12 0 23 9 23 24 0 18-14 34-46 60z"/></clipPath></defs><g clip-path="url(#m-coeur)"><rect width="100" height="92" fill="#fff6f0"/><g class="niveau"><path d="M-60 6q10-9 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V110H-60z" fill="#e35d78"/><path d="M-60 12q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V110H-60z" fill="#cf2f3b"/></g><ellipse cx="26" cy="22" rx="10" ry="6" fill="#fff" opacity=".55" transform="rotate(-32 26 22)"/></g><path d="M50 88C18 62 4 46 4 28 4 13 15 4 27 4c10 0 18 5 23 14C55 9 63 4 73 4c12 0 23 9 23 24 0 18-14 34-46 60z" fill="none" stroke="#8f1c27" stroke-width="4.5" stroke-linejoin="round"/></svg>'; zCoeur.append(el("b"), el("span", null, "complicité")); }
  zCoeur.querySelector(".niveau").style.transform = "translateY(" + h + "px)"; zCoeur.querySelector("b").textContent = x == null ? "?" : x + " %"; if (!muet) { zCoeur.classList.remove("bat"); void zCoeur.offsetWidth; zCoeur.classList.add("bat"); }
}
/* les invités sur leurs bancs : qui a parié, puis qui a gagné */
function bancs(gains) {
  if (P && P.phase === "mots") return dessinerMots();
  if (!P || !["annonce", "repondre", "jury", "reveler"].includes(P.phase) || (P.phase === "reveler" && !gains && zBancs.querySelector(".gagne, .fini"))) return; const l = R.invites(P), r = gains || null, n = l.length;
  zone.classList.toggle("plein", n > 14); zBancs.replaceChildren(el("div", { class: "rang" + (n > 14 ? " n15" : n > 9 ? " n10" : "") }, l.map((c) => { const j = J(c), ok = P.phase === "repondre" ? R.aFini(P, c) : P.phase === "jury" ? P.jury[c] !== undefined : false, g = r ? r[c] : 0;
    return el("div", { class: "invite" + (j.connecte ? "" : " absent") + (r ? (g ? " gagne" : " fini") : ""), "data-cle": c }, portrait(j), r ? (g ? el("span", { class: "gain" }, "+" + g) : null) : P.phase === "repondre" || P.phase === "jury" ? el("span", { class: "coche" + (ok ? " ok" : "") }, ok ? "✓" : j.connecte ? "…" : "⚡") : null, el("span", { class: "nom" }, j.nom)); })));
}
function humeurs() { if (!P || P.phase !== "repondre") return; P.duo.forEach((c, i) => { const ok = R.aFini(P, c), z = zScene.querySelector(".rep.p" + i); humeur(i, !J(c).connecte ? "dort" : ok ? "pret" : "pense"); if (z) { z.classList.toggle("ok", ok); const e = z.querySelector(".etat"); if (e) e.textContent = ok ? "a répondu ✓" : J(c).connecte ? "réfléchit…" : "revient vite…"; } }); }

/* ================= 1. annonce ================= */
const ANNONCES = { deux: ["Une question simple. Les réponses, moins.", "Pas de coups de coude, je vois tout : j’ai les yeux sur des tiges.", "Qui des deux ? Répondez en votre âme et conscience.", "Je sens que l’un va accuser l’autre."], choix: ["On va voir qui écoute quand l’autre parle.", "Quatre réponses, une seule est dans le cœur.", "C’est le moment de lire dans les pensées."], libre: ["À vos plumes ! Le même mot, s’il vous plaît.", "Écrivez. Le public dira si cela se ressemble."] };
function annonce() {
  arreter(); phase("annonce"); const q = R.question(P); noterVu(q.id); zScene.replaceChildren(...(scene ? [] : plats(P.duo))); carton(); coeur(true); bancs(); if (scene) { scene.vedettes(P.duo.map(J)); scene.humeurs("calme"); }
  dire(R.derniere(P) ? "Dernière question : pour les invités, elle compte double !" : auHasard(ANNONCES[q.genre])); salle.son(R.derniere(P) ? "surprise" : "arrivee"); vues((c) => regarde(GENRES[q.genre].icone, R.derniere(P) ? "Dernière question !" : GENRES[q.genre].nom, R.vedette(P, c) ? "Prépare-toi à répondre en secret." : "Prépare tes paris.")); puis(2600, repondre);
}

/* ================= 2. réponses et paris ================= */
const carteRep = (i, dedans, plus) => el("div", { class: "rep p" + i + (plus || "") }, el("div", { class: "qui" }, nom(P.duo[i])), dedans);
function repondre() {
  arreter(); phase("repondre"); brouillons = {}; carton(); coeur(true); const q = R.question(P), C = cle(), Q = R.phrase(P, q, nom), [a, b] = P.duo;
  zScene.replaceChildren(...P.duo.map((c, i) => carteRep(i, el("div", { class: "dos" }, el("i", null, "?"), el("span", { class: "etat" })))), ...(scene ? [] : plats(P.duo))); ajuster(); dire(q.genre === "choix" ? nom(q.sujet) + " répond pour de vrai, " + nom(q.sujet === a ? b : a) + " devine." : q.genre === "libre" ? "Les vedettes écrivent, les invités parient." : "Les vedettes répondent, les invités parient.");
  etape(() => { if (q.genre === "libre") P.duo.forEach((c) => { if (!R.aFini(P, c) && brouillons[c]) R.repondre(P, c, brouillons[c].texte); }); R.besoinJury(P) ? jury() : reveler(); }); ecran.fin = chrono(q.genre === "libre" ? 60 : 40); ecran.passer = "Changer de question";
  const parOption = q.genre === "deux" ? P.duo.map((c) => ({ id: c, portrait: fiche(c) })) : q.genre === "choix" ? q.choix.map((t, i) => ({ id: i, texte: t })) : null;
  vues((c) => { const base = { cle: C, fin: ecran.fin, passer: "Changer de question" }, r = P.reponses[c], p = P.paris[c] || {};
    if (!R.vedette(P, c)) return { type: "pari", ...base, question: Q, demande: q.genre === "choix" ? nom(q.sujet === a ? b : a) + " va deviner ?" : "Le duo va-t-il répondre pareil ?", ouiTexte: q.genre === "choix" ? "Oui, facile" : "Pareil", nonTexte: q.genre === "choix" ? "Non, raté" : "Pas pareil", demande2: q.genre === "choix" ? avec("Et la vraie réponse de {s} ?", q.sujet) : "Et quel nom va sortir ?", options: parOption, accord: p.accord ?? null, rep: p.rep ?? null };
    if (q.genre === "deux") return { type: "designe", ...base, question: Q, liste: P.duo.map(fiche), choisi: r ?? null };
    if (q.genre === "choix") return { type: "choix", ...base, titre: Q, texte: c === q.sujet ? "Réponds pour toi, en vrai." : avec("Devine ce que {s} va répondre.", q.sujet), choix: q.choix, choisi: r ?? null };
    return { type: "texte", ...base, titre: Q, texte: avec("En quelques mots : il faut la même réponse que {s}.", c === a ? b : a), max: R.MAX_REPONSE, indication: "Ta réponse", bouton: "Valider", choisi: r ?? null }; });
  bancs(); humeurs(); salle.son("lancer"); verifier(); // télé rechargée quand tout le monde avait déjà répondu
}

/* ================= 3. révélation ================= */
function contenu(i) { const q = R.question(P), r = P.reponses[P.duo[i]]; if (r === undefined) return el("div", { class: "face-c muet" }, "…"); return q.genre === "deux" ? el("div", { class: "face-c tete" }, portrait(J(r)), el("span", null, nom(r))) : el("div", { class: "face-c " + (q.genre === "libre" ? "ecrit" : "") }, q.genre === "libre" ? r : q.choix[r]); }
const retourner = (i, sec) => { const z = zScene.querySelector(".rep.p" + i); if (!z) return; const f = contenu(i), l = f.textContent.length; if (!f.classList.contains("tete")) f.style.fontSize = u(l > 30 ? 2.1 : l > 18 ? 2.6 : 3.3); z.classList.add("tourne"); z.classList.remove("ok"); z.replaceChildren(z.firstChild, f); if (!sec) salle.son("point", 5 + i * 4); };
/* la devinette d'abord, la vraie réponse ensuite */
const ordre = () => { const q = R.question(P); return q.sujet === P.duo[0] ? [1, 0] : [0, 1]; };
function preparerCartes() { carton(); zScene.replaceChildren(...[0, 1].map((i) => carteRep(i, el("div", { class: "dos" }, el("i", null, "?")))), ...(scene ? [] : plats(P.duo))); ajuster(); }
function jury() {
  arreter(); phase("jury"); preparerCartes(); bancs(); if (scene) scene.humeurs("surprise"); dans(300, () => retourner(0)); dans(1100, () => retourner(1)); dire("Hum… Est-ce la même chose ? Au public de juger !"); const q = R.question(P), Q = R.phrase(P, q, nom);
  dans(1500, () => { etape(reveler); const fin = chrono(20); ecran.fin = fin; vues((c) => (R.vedette(P, c) ? regarde("⚖️", "Le public délibère", "Défends ta réponse à voix haute !") : { type: "juge", cle: cle(), question: Q, mots: P.duo.map((x) => ({ nom: nom(x), texte: P.reponses[x] })), choisi: P.jury[c] ?? null, fin, passer: "Compter les voix" })); verifier(); });
  vues(() => regarde("⚖️", "Deux réponses…", "Regarde la télé."));
}
function reveler() {
  const jugee = P.phase === "jury", r = R.reveler(P); arreter(); P.phase = "reveler"; garder(); P.joueurs.forEach((c) => { const j = salle.joueur(c); if (j) j.score = P.scores[c]; });
  if (!r.complet) return conclure(); vues(() => regarde("🥁", "Roulement de tambour", "Regarde la télé."));
  if (jugee) { dire(r.jury.oui + r.jury.non ? r.jury.oui + " oui, " + r.jury.non + " non. Le public a parlé !" : "Le public ne dit rien ? Alors ce n’est pas pareil."); salle.son("tambour"); return puis(1700, conclure); }
  preparerCartes(); bancs(); const l = R.invites(P).filter((c) => P.paris[c] && P.paris[c].accord !== undefined), oui = l.filter((c) => P.paris[c].accord).length, [x, y] = ordre();
  dire(!l.length ? "Personne n’a parié ? Quelle prudence !" : oui === l.length ? "Tous les invités y croient. Pas de pression !" : !oui ? "Pas un seul invité n’y croit. Aïe." : pluriel(oui, "invité") + " y " + (oui > 1 ? "croient" : "croit") + ", " + (l.length - oui) + (l.length - oui > 1 ? " en doutent." : " en doute.")); salle.son("tambour");
  dans(1900, () => { retourner(x); humeur(x, "pret"); }); dans(3200, () => retourner(y)); etape(conclure); dans(4100, suite);
}
const MOTS = { oui: ["Même marée, même pensée !", "On dirait que c’est écrit dans le sable.", "J’en ai les pinces qui tremblent d’émotion.", "Voilà qui mérite des pétales."], non: ["Ah. Un petit désaccord, une grande discussion.", "Deux avis, deux fois plus de charme.", "Notez-le pour plus tard. Ou oubliez-le.", "La mer aussi change d’avis deux fois par jour."] };
function conclure() {
  arreter(); phase("reveler"); const r = P.resultat; if (!r) return repondre();
  if (!zScene.querySelector(".tourne")) preparerCartes(); [0, 1].forEach((i) => { if (!zScene.querySelector(".rep.p" + i + ".tourne")) retourner(i, true); });
  if (!r.complet) { dire(R.derniere(P) || P.manques < 2 ? "Une réponse manque : cette question ne compte pas." : "Toujours personne ? La mer est basse, le duo aussi."); if (scene) scene.humeurs("calme"); vues(() => regarde("🫧", "Question blanche", "Il manquait la réponse " + r.absents.map((c) => avec("de {s}", c)).join(" et ") + ".")); salle.son("rate"); return puis(4200, suivre); }
  zScene.append(el("div", { class: "tampon " + (r.accord ? "oui" : "non") }, r.accord ? (R.question(P).genre === "choix" ? "Bien vu !" : "Pareil !") : R.question(P).genre === "choix" ? "Raté !" : "Pas pareil !")); zScene.querySelectorAll(".rep").forEach((z) => z.classList.add(r.accord ? "juste" : "faux"));
  if (scene) { scene.humeurs(r.accord ? "joie" : "surprise"); if (r.accord) scene.petales(110); } salle.son(r.accord ? "podium" : "rate"); coeur(); bancs(r.gains); P.duo.forEach((c) => salle.vibrer(c, r.accord ? [40, 40, 40, 40, 90] : [120]));
  const s = R.souvenir(P, P.bilan[P.bilan.length - 1], nom); dire(auHasard(MOTS[r.accord ? "oui" : "non"])); dans(2200, () => dire(R.invites(P).length > 14 ? s[0].toUpperCase() + s.slice(1) : "On retient : " + s)); // salle pleine : moins de place
  vues((c) => { if (R.vedette(P, c)) return regarde(r.accord ? "💞" : "🙃", r.accord ? "Même réponse !" : "Pas la même réponse", "Complicité : " + R.complicite(P) + " %", r.accord ? "joie" : ""); const g = r.gains[c], j = r.justes.includes(c), t = r.trouve.includes(c); return regarde(g ? "🎉" : "🌊", g ? "+" + g + " points" : "Rien cette fois", [j ? "Bon pari !" : P.paris[c] && P.paris[c].accord !== undefined ? "Mauvais pari." : "Tu n’as pas parié.", t ? "Et tu avais la réponse." : "", P.stats[c].serie > 1 ? pluriel(P.stats[c].serie, "bon pari", "bons paris") + " de suite !" : ""].filter(Boolean).join(" "), g ? "bien" : ""); });
  puis(8000, suivre);
}
function suivre() { if (R.derniere(P) || P.manques >= R.MANQUES_MAX) return album(); if ((P.i + 1) % 3 === 0 && P.questions.length - P.i > 2) return scores(); avancer(); }
function avancer() { R.suivante(P); annonce(); }

/* ================= 4. scores des invités ================= */
function scores() {
  arreter(); phase("scores"); zCarton.classList.add("cachee"); zCoeur.hidden = true; zBancs.replaceChildren(); const l = R.classement(P), col = l.length > 14 ? 3 : l.length > 6 ? 2 : 1, rg = (c) => R.rang(P, c);
  zScene.replaceChildren(el("div", { class: "faire-part v-entree", style: { "--l": col === 1 ? 46 : col === 2 ? 66 : 84 } }, el("h2", { class: "v-titre" }, "Le banc des invités"), el("div", { class: "tableau", style: { "--col": col, "--lignes": Math.ceil(l.length / col) } }, l.map((c) => el("div", { class: "rangee" + (rg(c) === 1 && P.scores[c] ? " premier" : "") }, el("b", null, rg(c) + "."), portrait(J(c)), el("span", { class: "qui" }, nom(c)), el("span", null, P.scores[c].toLocaleString("fr-FR")))))));
  zBulle.replaceChildren(); if (scene) scene.humeurs("calme"); vues((c) => (R.vedette(P, c) ? regarde("🥂", "Petite pause", "Complicité : " + (R.complicite(P) ?? 0) + " %. Interdit de réviser !") : regarde(rg(c) === 1 && P.scores[c] ? "👑" : "💐", rg(c) + (rg(c) === 1 ? "er" : "e") + " avec " + pluriel(P.scores[c], "point"), "Encore " + pluriel(P.questions.length - P.i - 1, "question") + "."))); salle.son("vague"); puis(5500, avancer);
}

/* ================= 5. l'album ================= */
function album() {
  arreter(); phase("album"); zCarton.classList.add("cachee"); zBancs.replaceChildren(); zBulle.replaceChildren(); zCoeur.hidden = true; const l = R.album(P, nom), v = R.verdict(P), x = R.complicite(P), M = window.VILLERS_MARIAGE, compte = M && M.actif ? M.phrase() : "", dt = 1500;
  zScene.replaceChildren(el("div", { class: "album v-entree" }, el("div", { class: "page g" }, el("div", { class: "photo" }, el("div", { class: "deux-p" }, P.duo.map((c) => portrait(J(c)))), el("strong", null, duo())), el("div", { class: "sceau" }, el("b", null, x == null ? "?" : x + " %"), el("span", null, "de complicité")), el("h3", { class: "v-titre" }, v.titre), el("p", null, v.texte), compte ? el("p", { class: "compte" }, "💍 " + compte) : null),
    el("div", { class: "page d" }, el("h2", { class: "v-titre" }, "Ce soir, on a appris que…"), el("ul", { class: l.length > 4 ? "serre" : "" }, l.length ? l.map((s, i) => el("li", { class: "v-entree", style: { animationDelay: (0.8 + i * dt / 1000) * RYTHME + "s" } }, el("i", null, s.accord ? "💞" : "🙃"), s.texte)) : el("li", null, "le duo garde très bien ses secrets."))))); ajuster();
  l.forEach((_, i) => dans(900 + i * dt, () => salle.son("clic", i * 2))); if (scene) scene.petales(60); vues((c) => regarde("📖", "L’album de la soirée", R.vedette(P, c) ? v.titre + " : " + (x ?? 0) + " % de complicité" : "Tout ce qu’on a appris est sur la télé.", "joie")); salle.son("vague"); puis(5500 + l.length * dt + 2500, options.livre ? mots : lancerBouquet);
}

/* ================= 6. le livre d'or ================= */
function mots() {
  arreter(); phase("mots"); brouillons = {}; zCarton.classList.add("cachee"); zCoeur.hidden = true; zBulle.replaceChildren(); zBancs.replaceChildren(); etape(() => (Object.keys(P.mots).length ? guirlande() : lancerBouquet())); const C = cle(); let rab = 2; dessinerMots(); salle.son("arrivee");
  const sonner = () => { const l = P.joueurs.filter((c) => !P.mots[c] && J(c).connecte && brouillons[c] && brouillons[c].texte.trim() && Date.now() - brouillons[c].t < 25000); if (!l.length || !rab--) return suite && suite(); salle.annonce(nom(l[0]) + (l.length > 1 ? " et d’autres finissent" : " finit") + " d’écrire…"); ecran.fin = chrono(20, sonner); vues(ecran.vue); }; ecran.fin = chrono(90, sonner); // on ne coupe pas la plume de quelqu'un
  vues((c) => ({ type: "texte", cle: C, fin: ecran.fin, lignes: 4, max: R.MAX_MOT, titre: "Le livre d’or", texte: R.vedette(P, c) ? "Un petit mot pour tes invités." : "Un petit mot pour " + duo() + ".", indication: R.vedette(P, c) ? "Merci d’être là…" : "Un souvenir, un conseil, un vœu…", bouton: "Signer", choisi: P.mots[c] ?? null, passer: "Clore le livre d’or" })); verifier();
}
function dessinerMots() {
  const n = Object.keys(P.mots).length; zScene.replaceChildren(el("div", { class: "faire-part mots", style: { "--l": 74 } }, el("h2", { class: "v-titre" }, "Le livre d’or"), el("p", null, "Un petit mot sur ton téléphone, et il rejoint la guirlande."), el("div", { class: "signataires" + (P.joueurs.length > 14 ? " n15" : "") }, P.joueurs.map((c) => el("div", { class: "invite" + (J(c).connecte ? "" : " absent") }, portrait(J(c)), el("span", { class: "coche" + (P.mots[c] ? " ok" : "") }, P.mots[c] ? "✓" : "✍"), el("span", { class: "nom" }, nom(c))))), el("p", { class: "total" }, el("b", null, n), " sur " + P.joueurs.length + (n > 1 ? " ont signé" : " a signé"))));
}
const bouton = () => el("button", { class: "v-bouton rouge image-livre", onclick: garderImage }, "💌 Enregistrer l’image (I)");
async function garderImage() { if (!souvenir) return; const c = await dessinerLivre(souvenir), t = await enregistrer(c, "livre-d-or.png"); salle.annonce(t ? "Image enregistrée sur cet ordinateur : livre-d-or.png" : "L’image n’a pas pu être enregistrée"); return { l: c.width, h: c.height, octets: t }; }
const preparerSouvenir = () => { souvenir = { duo: nom(P.duo[0]) + " & " + nom(P.duo[1]), sousTitre: (R.complicite(P) ?? 0) + " % de complicité : " + R.verdict(P).titre.toLowerCase(), date: new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), album: R.album(P, nom).map((s) => s.texte), mots: P.joueurs.filter((c) => P.mots[c]).map((c) => ({ nom: nom(c), char: J(c).char, couleur: J(c).couleur, texte: P.mots[c] })) }; };
function guirlande(page = 0) {
  if (typeof page !== "number") page = 0; arreter(); phase("guirlande"); if (!page) preparerSouvenir(); zCarton.classList.add("cachee"); zCoeur.hidden = true; zBulle.replaceChildren(); const l = P.joueurs.filter((c) => P.mots[c]), par = 8, n = Math.ceil(l.length / par), ici = l.slice(page * par, (page + 1) * par), col = ici.length <= 3 ? ici.length : ici.length <= 6 ? 3 : 4, rangs = Math.ceil(ici.length / col);
  zScene.replaceChildren(el("h2", { class: "v-titre titre-haut" }, "Le livre d’or", n > 1 ? el("small", null, page + 1 + " / " + n) : null), el("div", { class: "guirlande r" + rangs + " c" + col }, Array.from({ length: rangs }, (_, k) => el("div", { class: "fil" }, ici.slice(k * col, (k + 1) * col).map((c, i) => el("div", { class: "carte", style: { "--r": ((i * 37 + k * 23) % 7 - 3) * 0.7 + "deg", "--fond": ["#fffdf6", "#fdeef0", "#eef6ec", "#fff5dc", "#eaf4f8"][(k * col + i) % 5], animationDelay: (k * col + i) * 0.35 * RYTHME + "s" } }, el("p", { class: P.mots[c].length > 90 ? "long" : "" }, P.mots[c]), el("div", { class: "signe" }, portrait(J(c)), el("span", null, nom(c))))))))); ajuster();
  zBancs.replaceChildren(bouton()); if (scene) { scene.humeurs("salut"); scene.petales(50); } ici.forEach((_, i) => dans(i * 350, () => salle.son("clic", i * 2))); if (!page) vues((c) => regarde("💌", "Merci !", R.vedette(P, c) ? "Lis bien la télé, c’est pour toi." : "Les mots sont sur la télé.", "joie")); else vues(() => regarde("💌", "Merci !", "La suite des mots est sur la télé.", "joie"));
  puis(5000 + ici.reduce((s, c) => s + 700 + P.mots[c].length * 28, 0), () => (page + 1 < n ? guirlande(page + 1) : lancerBouquet()));
}

/* ================= 7. le bouquet, puis le podium ================= */
function lancerBouquet() {
  arreter(); phase("lancerBouquet"); preparerSouvenir(); zCarton.classList.add("cachee"); zCoeur.hidden = true; zBancs.replaceChildren(); const c = R.classement(P)[0]; bouquet = c; elus = []; if (scene) { scene.vedettes(P.duo.map(J)); scene.humeurs("salut"); }
  zScene.replaceChildren(el("h2", { class: "v-titre titre-haut" }, "Le lancer du bouquet !")); dire("Tout le monde se rapproche… un, deux…"); salle.son("tambour"); vues((x) => regarde("💐", "Le bouquet s’envole", R.vedette(P, x) ? "Bien lancé !" : "Tends les bras…"));
  dans(1300, () => { if (scene) scene.bouquet(); salle.son("vague"); }); dans(3500, () => { zScene.append(el("div", { class: "attrape v-saute" }, portrait(J(c)), el("div", null, el("b", null, nom(c)), " attrape le bouquet !", el("small", null, "et choisira le prochain duo vedette")))); if (scene) { scene.humeurs("joie"); scene.petales(110); } dire("Attrapé ! Sans pincer personne, bravo."); salle.son("surprise"); salle.vibrer(c, [40, 40, 120]); vues((x) => (x === c ? regarde("💐", "Tu as le bouquet !", "Tu choisiras le prochain duo vedette.", "bien") : regarde("👏", nom(c) + " a le bouquet !", "Applaudissements.", ""))); }); puis(8200, podium);
}
function podium() {
  arreter(); const p = P, T = R.titres(p), v = R.verdict(p), x = R.complicite(p), d = duo(); P = D = null; zone.hidden = true; if (scene) scene.marche(false);
  salle.resultats({ titre: "Vive les invités !", texte: d + " : " + (x == null ? "complicité mystère" : x + " % de complicité") + ". " + v.titre + " !", classement: R.classement(p).map((c) => ({ cle: c, points: p.scores[c], note: T[c] })) });
  p.duo.forEach((c) => salle.vue(c, { type: "resultat", titre: v.titre, points: (x ?? 0) + " % de complicité", texte: "Merci d’avoir joué les vedettes !", ton: "bien" })); if (options.livre && souvenir && souvenir.mots.length) { const z = document.querySelector(".v-resultats .v-planches"); if (z) z.append(bouton()); }
}
window.MARIES = { get P() { return P; }, get D() { return D; }, get scene() { return scene; }, get souvenir() { return souvenir; }, set souvenir(s) { souvenir = s; }, passer: () => suite && suite(), sonner: () => { if (minuteur) { minuteur.arreter(); sonnerie(); } }, recevoir: (c, m) => recevoir(J(c), { cle: P ? cle() : uid + "-duo", ...m }), garderImage, dessinerLivre, R, aller: (n) => ({ album, mots, guirlande, scores, lancerBouquet, podium, annonce }[n])() }; // tests et captures
