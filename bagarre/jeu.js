/* La Bagarre des Cabines — l'écran de la télé : préparation (style de chacun, vote de la scène), match à pas fixe, affichage, podium.
   Règles et simulation : regles.js, sim.js, scenes.js ; dessin : rendu.js ; robots : bots.js. Accès console et tests : window.BAGARRE.
   Captures : ?bots=8 remplit la salle, &aller lance, &scene=falaise saute la préparation sur cette scène, &partie=v3, &equipes. */
import { creerSalle, el, portrait, encre } from "../commun/partie.js";
import { creerPartie, avancer, regleLatence, horsJeu } from "./sim.js";
import { creerBot } from "./bots.js";
import { creerRendu } from "./rendu.js";
import { sons } from "./sons.js";
import { DT, TICS, STYLES, STYLE, EQUIPES, OBJETS, allongement, repartir, couleursDistinctes, gouttes, etatTrempe, points, formerStick, separer, TENU_BOUCLIER, tableau } from "./regles.js";
import { SCENES, SCENE } from "./scenes.js";

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), racine = $("bagarre"), zNoms = $("noms"), zAth = $("ath");
const THEME = { digue: "plage", toits: "port", barques: "haras", clocher: "mont", falaise: "falaises" };
const PREPA = 25, DERNIERE = 9; // secondes ; quand tous les humains sauf un sont prêts, il reste au plus DERNIERE
const styles = new Map();       // cle → style choisi, gardé d'un match à l'autre
let rendu = null, G = null, boucle = 0, avant = 0, derniereScene = null, numero = 0;

const salle = creerSalle({
  jeu: "bagarre", titre: "La Bagarre des Cabines", accroche: "Frite, ballon et seau d'eau : trempe-les, puis pousse-les à la mer !",
  min: 2, max: 8, bots: true,
  options: [
    { id: "partie", nom: "Partie", valeurs: [{ v: "t120", nom: "2 min" }, { v: "t180", nom: "3 min" }, { v: "v3", nom: "3 vies" }, { v: "v5", nom: "5 vies" }], defaut: "t120" },
    { id: "equipes", nom: "Équipes", valeurs: [false, true], defaut: false },
    { id: "robots", nom: "Robots", valeurs: [{ v: "tranquille", nom: "Tranquilles" }, { v: "malin", nom: "Malins" }, { v: "redoutable", nom: "Redoutables" }], defaut: "malin" }
  ],
  sur: {
    lancer(joueurs, options) { ouvrir(joueurs, options); preparer(); },
    reprendre(joueurs, options, m) { ouvrir(joueurs, options); if (!m.E || m.E.F.some((f, i) => !joueurs[i] || f.cle !== joueurs[i].cle)) return preparer(); G.tenu = m.tenu || []; combattre(m.E); },
    message(j, m) { if (!G) return; if (G.prep) choisir(j, m); else if (m.t === "jauge") G.etats.delete(j.cle); }, // manette redessinée : elle redemande sa jauge
    entree, arrivee(j) { if (!G) return; salle.annonce(j.nom + " est de retour"); G.etats.delete(j.cle); }, depart(j) { if (!G) return; salle.annonce(j.nom + (G.prep ? " a perdu le réseau" : " a perdu le réseau : un robot tient sa frite")); if (G.prep) tousPrets(); }, // on n'attend pas un absent
    retour() { fermer(); }
  }
});

/* ================= ouverture, fermeture, boucle ================= */
function ouvrir(joueurs, options) {
  if (!rendu) rendu = creerRendu($("vue3d"));
  G = { joueurs, options, prep: null, E: null, acc: 0, prec: [], bots: [], tenu: [], etats: new Map(), lat: new Map(), seconde: 0, sauve: 0, finT: 0, conseil: false };
  G.equipes = options.equipes && joueurs.length >= 2 ? attribuer(joueurs) : null;
  const teintes = couleursDistinctes(joueurs.map((j) => j.couleur));
  G.infos = joueurs.map((j, i) => ({ cle: j.cle, char: j.char, nom: j.nom, numero: j.numero, couleur: G.equipes ? EQUIPES[G.equipes[i]].couleur : teintes[i], type: j.type }));
  joueurs.forEach((j) => { j.d.e = { x: 0, y: 0, s: 0, t: 0, a: 0, sh: false, ah: false, bh: false }; });
  racine.hidden = false; zAth.replaceChildren(); poserNoms(); avant = performance.now(); if (!boucle) boucle = requestAnimationFrame(image); window.dispatchEvent(new Event("resize"));
}
/* équipes mélangées à chaque match : sinon les mêmes amis jouent toujours ensemble */
function attribuer(joueurs) { const m = joueurs.slice().sort(() => Math.random() - 0.5), eq = repartir(m); return joueurs.map((j) => eq[m.indexOf(j)]); }
function fermer() { G = null; cancelAnimationFrame(boucle); boucle = 0; racine.hidden = true; zAth.replaceChildren(); zNoms.replaceChildren(); sons.stop(); if (rendu) rendu.vider(); }

/* ================= préparation ================= */
function preparer() {
  const forcee = SCENE[Q.get("scene")] ? Q.get("scene") : null;
  const pris = new Set(); G.joueurs.forEach((j) => { if (j.type !== "bot" && styles.has(j.cle)) pris.add(styles.get(j.cle)); });
  G.joueurs.forEach((j, i) => { // chacun arrive avec un style ; les robots prennent ceux que les humains n'ont pas
    let s = styles.get(j.cle); if (!s || j.type === "bot") { const l = STYLES.filter((x) => !pris.has(x.id)); s = (l.length ? l : STYLES)[(Math.random() * (l.length || STYLES.length)) | 0].id; pris.add(s); }
    j.d.style = s; j.d.scene = null; j.d.pret = j.type === "bot"; styles.set(j.cle, s);
  });
  G.secours = SCENES.filter((s) => s.id !== derniereScene)[(Math.random() * 4) | 0].id; // sans vote : une scène différente de la précédente
  if (forcee) return combattre(null, forcee);
  G.prep = { scene: null, fini: false, minuteur: salle.minuteur(PREPA, { fin: () => finirPrep() }) };
  montrerScene(); dessinerPrep(); vuesPrep(); sons.musique("menu");
}
const votes = (id) => G.joueurs.filter((j) => j.d.scene === id);
/* à égalité de votes, la scène déjà en tête le reste : l'ordre de la liste ne donne pas d'avantage */
function meilleure() { const tete = G.prep && G.prep.scene; let b = G.secours, n = 0; for (const s of SCENES) { const v = votes(s.id).length; if (v > n || (v && v === n && s.id === tete)) { n = v; b = s.id; } } return b; }
function montrerScene() { // la scène en tête du vote s'affiche derrière, avec tout le monde dessus
  const id = meilleure(); if (G.prep.scene === id) return; G.prep.scene = id;
  G.vitrine = creerPartie({ joueurs: G.joueurs.map((j, i) => ({ cle: j.cle, style: j.d.style, equipe: G.equipes ? G.equipes[i] : 0 })), scene: id, equipes: !!G.equipes, objets: false, compte: 1e9 }); G.vitrine.vitrine = true; // la caméra laisse la place à la liste des scènes, à gauche
  rendu.preparer(G.vitrine, G.infos);
}
function vuesPrep() {
  salle.vueTous((j) => ({ type: "prepa", cle: "prepa" + numero, style: j.d.style, scene: j.d.scene, pret: !!j.d.pret, couleur: G.infos[G.joueurs.indexOf(j)].couleur, equipe: G.equipes ? G.equipes[G.joueurs.indexOf(j)] : null, votes: SCENES.map((s) => votes(s.id).length), fin: G.prep.minuteur.fin }));
}
function dessinerPrep() {
  const tete = meilleure(), huit = G.joueurs.length > 6 ? " huit" : "", aVote = G.joueurs.some((j) => j.d.scene);
  zAth.replaceChildren(el("div", { class: "b-prep" },
    el("div", { class: "tete" }, el("h1", { class: "v-titre" }, "Choisis ton style"), el("p", null, "Plus tu es trempé, plus tu voles loin. Tombé à l'eau : ", el("b", null, G.options.partie[0] === "v" ? "une vie en moins." : "un point en moins, et un point pour celui qui t'a poussé."))),
    el("div", { class: "b-scenes" }, SCENES.map((s) => el("div", { class: "b-scene" + (s.id === tete ? " oui" : "") }, el("span", null, s.nom), !aVote && s.id === tete ? el("span", null, "🎲") : null, votes(s.id).map((j) => portrait(j))))),
    el("div", { class: "b-choix" + huit }, G.joueurs.map((j, i) => { const s = STYLE[j.d.style]; return el("div", { class: "b-style" + (j.d.pret ? " pret" : ""), style: { "--c": G.infos[i].couleur } }, el("div", { class: "qui" }, portrait({ ...j, couleur: G.infos[i].couleur }), el("span", null, j.nom)), el("b", null, s.nom), el("p", null, j.type === "clavier" ? (j.cle === "clavier0" ? "← → choisir, Espace : prêt. Bouclier : Retour arrière" : "Q D choisir, E : prêt. Bouclier : C") : s.plus.charAt(0).toUpperCase() + s.plus.slice(1)), j.d.pret && j.type !== "bot" ? el("span", { class: "ok" }, "Prêt") : null); }))));
}
function choisir(j, m) {
  if (m.t === "style" && STYLE[m.style] && !j.d.pret) { j.d.style = m.style; styles.set(j.cle, m.style); salle.son("clic", j.numero); }
  else if (m.t === "scene" && SCENE[m.scene]) { j.d.scene = j.d.scene === m.scene ? null : m.scene; salle.son("clic", j.numero); montrerScene(); }
  else if (m.t === "pret") { j.d.pret = !!m.oui; if (m.oui) salle.son("arrivee", j.numero); }
  else return;
  dessinerPrep(); vuesPrep(); tousPrets();
}
function tousPrets() {
  const P = G.prep, h = G.joueurs.filter((j) => j.type !== "bot" && j.connecte), manque = h.filter((j) => !j.d.pret).length; if (P.fini || !h.length) return;
  if (!manque) { P.minuteur.arreter(); setTimeout(finirPrep, 500); }
  else if (manque === 1 && h.length > 2 && P.minuteur.reste() > DERNIERE) { P.minuteur.arreter(); P.minuteur = salle.minuteur(DERNIERE, { fin: () => finirPrep() }); vuesPrep(); }
}
function finirPrep() { if (!G || !G.prep || G.prep.fini) return; G.prep.fini = true; G.prep.minuteur.arreter(); const s = meilleure(); G.prep = null; combattre(null, s); }

/* ================= le match ================= */
function combattre(E, scene) {
  numero++; const [genre, nb] = [G.options.partie[0], +G.options.partie.slice(1)], repris = !!E;
  G.E = E || creerPartie({ joueurs: G.joueurs.map((j, i) => ({ cle: j.cle, style: j.d.style, equipe: G.equipes ? G.equipes[i] : 0 })), scene, mode: genre === "v" ? "vies" : "temps", vies: nb, duree: genre === "v" ? 300 : nb, equipes: !!G.equipes, graine: (Math.random() * 1e9) | 0 });
  E = G.E; if (repris) { G.joueurs.forEach((j, i) => { j.d.style = E.F[i].style; styles.set(j.cle, E.F[i].style); }); if (E.equipes) { G.equipes = E.F.map((f) => f.eq); G.infos.forEach((n, i) => { n.couleur = EQUIPES[G.equipes[i]].couleur; }); poserNoms(); } if (E.phase === "combat") { E.phase = "compte"; E.compte = 180; } }
  derniereScene = E.scene; G.vitrine = null; G.acc = 0; G.finT = 0; G.bots = G.joueurs.map((j, i) => creerBot(j.type === "bot" ? G.options.robots : "malin", E.graine + i * 977)); G.prec = E.F.map((f) => [f.x, f.y]);
  G.joueurs.forEach((j) => { j.d.vu = performance.now(); Object.assign(j.d.e, { x: 0, y: 0, s: 0, t: 0, a: 0, sh: false, ah: false, bh: false }); });
  rendu.preparer(E, G.infos); dessinerAth(); mesurerLatence(); sons.musique(THEME[E.scene] || "plage"); sons.presse(false);
  salle.vueTous((j) => { const i = G.joueurs.indexOf(j); return { type: "bagarre", cle: "m" + numero, couleur: G.infos[i].couleur, style: E.F[i].style, scene: SCENE[E.scene].nom, vivant: SCENE[E.scene].vivant, mode: E.mode, vies: E.mode === "vies" ? nb : 0, equipe: E.equipes ? E.F[i].eq : null }; });
}
const enPause = () => !!document.querySelector(".v-voile");
/* les compteurs d'appuis s'accumulent jusqu'au tic suivant : rien n'est perdu entre deux images */
function entree(j, e) {
  if (!G) return; const d = j.d; if (!d.e) return;
  if (G.prep) return clavierPrep(j, e); d.vu = performance.now();
  if (enPause()) { d.e.x = d.e.y = 0; d.e.sh = d.e.ah = d.e.bh = false; return; } // les appuis faits pendant la pause ne partent pas tous d'un coup à la reprise
  const p = d.e, b = j.type === "tel" ? separer(e.b) : { t: e.b, a: 0 }; Object.assign(p, formerStick(e.x, e.y)); p.s += e.a; p.t += b.t; p.a += b.a; d.recus = (d.recus || 0) + e.a + b.t + b.a; p.sh = !!e.ta; if (j.type === "tel") { p.ah = !!e.tb; p.bh = !!(e.k & TENU_BOUCLIER); }
}
function clavierPrep(j, e) { // au clavier : gauche / droite = style, haut / bas = scène, bouton = prêt
  const d = j.d, h = Math.abs(e.x) > 0.5 ? Math.sign(e.x) : 0, v = Math.abs(e.y) > 0.5 ? Math.sign(e.y) : 0, tour = (l, id, s) => l[(l.findIndex((x) => x.id === id) + s + l.length) % l.length].id;
  if (h && h !== d.h) choisir(j, { t: "style", style: tour(STYLES, d.style, h) }); if (v && v !== d.v) choisir(j, { t: "scene", scene: tour(SCENES, d.scene || meilleure(), v) }); d.h = h; d.v = v; if (e.a || e.b) choisir(j, { t: "pret", oui: !d.pret });
}
/* au clavier. Action (roulade, objet) : Entrée côté flèches, F côté ZQSD. Bouclier : Retour arrière ou 0 du pavé, C côté ZQSD */
const TOUCHES = { Enter: "clavier0", NumpadEnter: "clavier0", KeyF: "clavier1", Backspace: "clavier0", Numpad0: "clavier0", KeyC: "clavier1" }, tenue = (code) => (/^(Backspace|Numpad0|KeyC)$/.test(code) ? "bh" : "ah");
addEventListener("keydown", (e) => { const j = G && G.E && salle.phase === "jeu" && !e.repeat && !e.defaultPrevented && TOUCHES[e.code] && G.joueurs.find((x) => x.cle === TOUCHES[e.code]); if (j && !enPause()) { e.preventDefault(); j.d.e.a++; j.d.e[tenue(e.code)] = true; } });
addEventListener("keyup", (e) => { const j = G && G.E && TOUCHES[e.code] && G.joueurs.find((x) => x.cle === TOUCHES[e.code]); if (j) j.d.e[tenue(e.code)] = false; });

function mesurerLatence() {
  const E = G.E, hub = window.VILLERS_SALLE.hub, l = [];
  G.joueurs.forEach((j, i) => { if (j.type !== "tel" || !j.connecte) return; const n = hub.info(j.cle), ms = G.simule != null ? G.simule : n && n.med != null ? n.med / 2 : null; if (ms == null) return; l.push(ms); regleLatence(E, i, ms); G.lat.set(j.cle, ms); j.d.lent = ms > 70 ? (j.d.lent || 0) + 1 : 0; });
  E.marge = allongement(l);
  const g = !G.conseil && G.joueurs.find((j) => (j.d.lent || 0) >= 4); if (g) { G.conseil = true; salle.annonce("La liaison de " + g.nom + " est lente : mets le téléphone sur le même Wi-Fi que la télé", 6000); }
}
function tic() {
  const E = G.E; E.F.forEach((f, i) => { G.prec[i][0] = f.x; G.prec[i][1] = f.y; });
  avancer(E, G.joueurs.map((j, i) => {
    /* un téléphone parle au moins 4 fois par seconde : muet depuis 0,8 s, on lâche son stick (il ne court pas à l'eau tout seul) ; depuis 3 s, un robot tient sa place */
    const muet = j.type === "tel" ? avant - (j.d.vu || avant) : 0, qui = j.type === "bot" || !j.connecte || muet > 3000 ? "robot" : muet > 800 ? "personne" : "joueur"; j.d.pilote = qui;
    if (qui === "robot") return G.bots[i].penser(E, i); if (qui === "personne") { Object.assign(j.d.e, { x: 0, y: 0, sh: false, ah: false, bh: false }); }
    const p = j.d.e, e = { bh: !!p.bh, x: p.x, y: p.y, s: p.s > 0 ? 1 : 0, t: p.t > 0 ? 1 : 0, a: p.a > 0 ? 1 : 0, sh: p.sh, ah: p.ah }; if (p.s) p.s--; if (p.t) p.t--; if (p.a) p.a--; return e;
  }));
  if (E.evts.length) { rendu.evenements(E); sons.evenements(E.evts); E.evts.forEach(raconter); }
}
function image(t) {
  if (!G) { boucle = 0; return; } boucle = requestAnimationFrame(image);
  const dt = Math.min(0.1, Math.max(0, (t - avant) / 1000)); avant = t; const E = G.E;
  if (!E) { if (G.vitrine) { rendu.dessiner(G.vitrine, null, 1, dt); placerNoms(G.vitrine); } return; }
  if (!enPause()) { G.acc += dt; let n = 0; while (G.acc >= DT && n++ < 7) { G.acc -= DT; tic(); if (!G || !G.E) return; } if (G.acc > DT) G.acc = 0; } // en pause derrière « Arrêter la partie ? »
  rendu.dessiner(E, G.prec, G.acc / DT, dt); placerNoms(E); majAth(E);
  if (t - G.seconde > 1000) { G.seconde = t; mesurerLatence(); if (E.phase !== "fini" && E.phase !== "compte") salle.memoriser({ E, tenu: G.tenu }); }
  if (E.phase === "fini" && E.finT > 170 && !G.fini) { G.fini = true; conclure(); }
}
function conclure() {
  const E = G.E, l = tableau(E, G.tenu), g = l.filter((r) => r.rang === 1); let titre = g.length > 1 ? "Égalité au sommet !" : G.joueurs[g[0].i].nom + " gagne la bagarre !";
  if (E.equipes) titre = g.length === E.F.length ? "Match nul !" : EQUIPES[E.F[g[0].i].eq].nom + " gagnent !";
  sons.stop(); salle.resultats({ titre, classement: l.map((r) => ({ cle: G.joueurs[r.i].cle, points: r.points, note: r.note })) }); cancelAnimationFrame(boucle); boucle = 0; racine.hidden = true;
}

/* ================= affichage ================= */
let noms = [], A = null;
function poserNoms() { noms = G.infos.map((n, i) => { const e = el("div", { class: "b-nom", style: { "--c": n.couleur, "--ec": encre(n.couleur) } }, el("span", null, n.nom.length > 11 ? n.nom.slice(0, 10) + "…" : n.nom), el("div", { class: "bulle" }, portrait({ ...G.joueurs[i], couleur: n.couleur }))); return { e, x: -1, y: -1, loin: null, cache: null }; }); zNoms.replaceChildren(...noms.map((n) => n.e)); }
function placerNoms(E) {
  const L = racine.clientWidth, H = racine.clientHeight, haut = G.E ? 0.13 : 0.02;
  const poses = [];
  E.F.forEach((f, i) => {
    const n = noms[i], cache = f.etat === "mer" || !!E.F[i].elimine && f.etat === "mer"; if (n.cache !== cache) n.e.hidden = n.cache = cache; if (cache) return;
    const p = rendu.ecran(i, f.etat === "mouette" ? 1.1 : 2.36); if (!p) return; const loin = p.x < 0.01 || p.x > 0.99 || p.y < -0.02 || p.y > 1.02; if (n.loin !== loin) { n.e.classList.toggle("loin", loin); n.loin = loin; }
    let x = p.x, y = p.y; if (loin) { x = Math.max(0.04, Math.min(0.96, x)); y = Math.max(haut, Math.min(0.8, y)); n.e.style.setProperty("--a", Math.atan2((p.y - y) * H, (p.x - x) * L) * 180 / Math.PI + 45 + "deg"); } else { if (n.L !== L) { n.l = n.e.firstChild.offsetWidth / L; if (n.l) n.L = L; } const l = n.l || 0.06; y = Math.max(Math.abs(x - 0.5) < 0.2 + l / 2 ? haut + 0.02 : 0.035, y); for (let k = 0; k < 4; k++) for (const [a, b, m] of poses) if (Math.abs(a - x) < (l + m) / 2 + 0.004 && Math.abs(b - y) < 0.034) y = b + (b < haut + 0.06 ? 0.035 : -0.035); poses.push([x, y, l]); } // étiquettes empilées plutôt que superposées, jamais cachées derrière le chronomètre
    n.e.style.transform = `translate(${(x * L).toFixed(1)}px,${(y * H).toFixed(1)}px)`;
  });
}
function dessinerAth() {
  const E = G.E, huit = E.F.length > 5 ? " huit" : "";
  A = { temps: el("div", { class: "b-temps" }), journal: el("div", { class: "b-journal" }), eq: E.equipes ? EQUIPES.map((q) => el("div", { class: "b-equipe", style: { "--c": q.couleur } }, el("span", null, q.nom), el("b", null, "0"))) : null, vu: {} };
  A.cartes = E.F.map((f, i) => {
    const c = { g: Array.from({ length: 10 }, () => el("i")), etat: el("span"), score: E.mode === "vies" ? el("div", { class: "vies" }, huit ? [el("b"), el("i")] : Array.from({ length: +G.options.partie.slice(1) || 3 }, () => el("i"))) : el("div", { class: "score" }, "0"), vu: {} }; c.jauge = el("div", { class: "b-gouttes" }, c.g);
    c.e = el("div", { class: "b-carte" + (G.joueurs[i].type === "bot" ? " robot" : ""), style: { "--c": G.infos[i].couleur } }, portrait({ ...G.joueurs[i], couleur: G.infos[i].couleur }), el("div", { class: "corps" }, el("div", { class: "l1" }, el("div", { class: "nom" }, G.joueurs[i].nom), c.score), c.jauge, el("div", { class: "etat" }, c.etat, el("span", { class: "st" }, STYLE[f.style].nom)))); return c;
  });
  zAth.replaceChildren(el("div", { class: "b-haut" }, A.eq ? A.eq[0] : null, A.temps, A.eq ? A.eq[1] : null), A.journal, el("div", { class: "b-cartes" + huit }, A.cartes.map((c) => c.e)));
}
const signe = (n) => (n > 0 ? "+" + n : n < 0 ? "−" + -n : "0");
function majAth(E) {
  if (!A) return; const s = Math.ceil(E.reste / TICS), txt = E.mode === "vies" && s > 60 ? SCENE[E.scene].nom : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  if (A.vu.t !== txt) { A.vu.t = txt; A.temps.textContent = txt; } const pr = s <= 10 && E.phase !== "compte"; if (A.vu.pr !== pr) { A.vu.pr = pr; A.temps.classList.toggle("presse", pr); if (pr) sons.presse(true); }
  if (A.eq) [0, 1].forEach((q) => { const v = E.F.reduce((t, f) => t + (f.eq === q ? (E.mode === "vies" ? f.vies : points(f)) : 0), 0); if (A.vu["q" + q] !== v) { A.vu["q" + q] = v; A.eq[q].lastChild.textContent = E.mode === "vies" ? v : signe(v); } });
  E.F.forEach((f, i) => {
    const c = A.cartes[i], v = c.vu, g = gouttes(f.trempe), mou = f.etat === "mouette", mot = mou ? "mouette" : f.etat === "mer" ? "à l'eau !" : f.objet ? OBJETS[f.objet].nom.split(" ")[0] : etatTrempe(f.trempe), sc = E.mode === "vies" ? f.vies : points(f);
    if (v.g !== g) { v.g = g; c.jauge.dataset.n = g; c.g.forEach((x, k) => x.classList.toggle("on", k < g)); c.e.classList.toggle("eponge", g >= 9); }
    if (v.mot !== mot) { v.mot = mot; c.etat.textContent = mot; } if (v.mou !== mou) { v.mou = mou; c.e.classList.toggle("sorti", mou); }
    if (v.sc !== sc) { v.sc = sc; if (E.mode === "vies" && c.score.firstChild.tagName === "B") c.score.firstChild.textContent = sc; else if (E.mode === "vies") [...c.score.children].forEach((x, k) => x.classList.toggle("perdue", k >= sc)); else c.score.textContent = signe(sc); }
    const j = G.joueurs[i]; if (j.type === "tel" && j.connecte) { const h = [g, sc, f.objet || 0, mou ? 2 : horsJeu(f) ? 1 : 0].join(); if (G.etats.get(j.cle) !== h) { G.etats.set(j.cle, h); salle.envoyer(j, { t: "ath", g, sc, o: f.objet, e: mou ? "mouette" : f.etat === "mer" || f.etat === "bouee" ? "bouee" : "" }); } }
  });
}
function gros(texte, classe = "", ms = 900) { zAth.querySelectorAll(".b-gros").forEach((x) => x.remove()); const e = el("div", { class: "b-gros " + classe }, texte); zAth.append(e); setTimeout(() => e.remove(), ms); }
function alerte(texte, ms = 1900) { zAth.querySelectorAll(".b-alerte").forEach((x) => x.remove()); const e = el("div", { class: "b-alerte", role: "status" }, texte); zAth.append(e); setTimeout(() => e.remove(), ms); }
function fait(...contenu) { const e = el("div", { class: "b-fait" }, ...contenu); A.journal.append(e); while (A.journal.children.length > 3) A.journal.firstChild.remove(); setTimeout(() => e.remove(), 3400); }
/* clin d'œil privé (commun/mariage.js) : quand ces deux-là se tapent dessus, c'est un bisou. Sans .env, il ne se passe rien. */
const duo = (a, b) => { const M = window.VILLERS_MARIAGE; return !!M && M.actif && a !== b && M.ids.length === 2 && M.ids.includes(a.char) && M.ids.includes(b.char); };
const secouer = (i) => { const e = A.cartes[i].e; e.classList.remove("touche"); void e.offsetWidth; e.classList.add("touche"); };
function raconter(e) {
  const E = G.E, J = G.joueurs, p = (i) => portrait({ ...J[i], couleur: G.infos[i].couleur });
  switch (e.t) {
    case "compte": gros(String(e.n), "", 980); break;
    case "partez": gros("À l'eau !", "part", 820); break;
    case "tic": if (e.n <= 5) gros(String(e.n), "petit part", 800); break;
    case "annonce": alerte({ vague: e.cote > 0 ? "🌊 Grande vague par la gauche !" : "Grande vague par la droite ! 🌊", cabine: "Une cabine va descendre !", houle: "🌊 Grosse houle !", cloche: "🔔 La cloche va sonner !", ammonite: "Une ammonite géante arrive !" }[e.quoi]); break;
    case "touche": if (e.a >= 0 && e.force > 9 && duo(J[e.a], J[e.v])) rendu.mot("SMACK !", e.x, e.y + 2.1, "#ff7ac0", 3); secouer(e.v); salle.vibrer(J[e.v], Math.round(20 + Math.min(70, e.force * 2.4))); if (e.a >= 0 && e.force > 14) salle.vibrer(J[e.a], 14); break;
    case "bam": salle.vibrer(J[e.v], [140, 50, 220]); if (e.a >= 0) salle.vibrer(J[e.a], [30, 40, 60]); fait(...(e.a >= 0 ? [p(e.a), "BAM !", p(e.v)] : ["BAM !", p(e.v)])); { const o = rendu.ecran(e.v, 1) || { x: 0.5, y: 0.5 }, x = el("div", { class: "b-eclair", style: { "--x": o.x * 100 + "%", "--y": o.y * 100 + "%" } }); zAth.prepend(x); setTimeout(() => x.remove(), 620); } break;
    case "garde": if (e.i != null && e.parfaite) salle.vibrer(J[e.i], [15, 25, 15]); break;
    case "ploufGeant": salle.vibrer(J[e.i], [70, 40, 130]); e.par >= 0 ? fait(p(e.par), "met à l'eau", p(e.i)) : fait(p(e.i), J[e.i].nom + " plonge en solo"); break;
    case "elimine": G.tenu[e.i] = E.tic; alerte(J[e.i].nom + " devient mouette : ses gouttes tombent encore !", 2600); break;
    case "prolongation": gros(["Prolongation !", el("small", null, E.equipes ? "La première baignade fait perdre l'équipe" : "Le dernier au sec gagne")], "petit", 2200); sons.presse(true); break;
    case "fin": { const g = tableau(E, G.tenu).filter((r) => r.rang === 1); gros("Terminé !", "petit", 2700); rendu.celebrer(g.map((r) => r.i)); sons.presse(false); break; }
  }
}

window.BAGARRE = { get G() { return G; }, get rendu() { return rendu; }, SCENES, STYLES };

/* captures et essais */
if (Q.has("bots")) while (salle.joueurs.length < Math.min(8, +Q.get("bots"))) window.VILLERS_SALLE.ajouterBot();
if (Q.get("partie")) salle.options.partie = Q.get("partie"); if (Q.has("equipes")) salle.options.equipes = true;
if (Q.has("aller")) setTimeout(salle.lancer, 300);
