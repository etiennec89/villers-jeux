// Balade à Villers — l'écran. Les amis marchent en ville avec leur téléphone, l'écran se partage quand ils s'éloignent (vues.js),
// les lieux ouvrent les jeux après un vote (vote.js), et l'on y joue la chasse au trésor (chasse.js) et la collection d'ammonites.
// Adresse : ?perso= inutile ici (visite.html pour la visite en solo) ; ?parcours=1 à 12 ; ?heure=0 à 24 ; ?meteo=brume|nuages ;
//   ?qualite=0 à 3 (fixe) ; ?date=AAAA-MM-JJ (commun/mariage.js) ; ?ammonites=0 remet la collection à zéro ;
//   ?chasse=perso (depuis l'atelier de chasse, editeur.html) règle la salle sur la chasse faite maison.
// Clavier (joueur « + clavier ») : flèches, Espace sauter, Maj droite agir ou voter oui ; V vélo, C saluer, X danser, N voter non.
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerSalle, AMIS, el, portrait } from "../commun/partie.js";
import { creerVille } from "./monde.js";
import { creerMarcheurs } from "./marcheurs.js";
import { creerRobot } from "./robots.js";
import { creerTresors } from "./tresors.js";
import { creerFete } from "./fete.js";
import { creerCarte, epingle, CADRE } from "./carte.js";
import { bruits } from "./sons.js";
import { grouper, cadres, plusProche } from "./vues.js";
import { creerVote, voter, etatVote, compter } from "./vote.js";
import { JEUX, icone, nomJeu } from "./jeux.js";
import * as CH from "./chasse.js";
import * as AM from "./ammonites.js";
import { LIEUX, OBJETS, CREDIT, lieuDe, cote, rueProche, lisse, DIGUE } from "./plan.js";
import { sol } from "./terrain.js";
import { atteignable, placeProche } from "./collisions.js";
import { suivre } from "./suivi.js";

const Q = new URLSearchParams(location.search), nombre = (k) => (Q.has(k) && !isNaN(+Q.get(k)) ? +Q.get(k) : null), $ = (s) => document.querySelector(s), borne = (v, a, b) => Math.min(b, Math.max(a, v));
const CHIEN = OBJETS.find((o) => o.id === "chien");
const ANECDOTES = { mairie: "Ici, on dit oui sous le drapeau.", manege: "Les chevaux n'ont jamais gagné une course, mais ils ne perdent jamais non plus.", meridien: "Le méridien de Greenwich passe à Villers : un pied à l'est, un pied à l'ouest.", durenne: "La plus élégante villa de la digue. On s'essuie les pieds.", georges: "Villa Georges, 9 rue de Strasbourg. La plus belle grille de la rue.", paleospace: "Le musée des dinosaures et du marais. Ne pas nourrir les os.", gare: "Le prochain train est toujours celui d'après.", falaises: "Les Vaches Noires : des blocs tombés de la falaise, couverts d'algues, et pleins de fossiles.", belvedere: "D'ici, on voit toute la baie. Et tout le monde te voit.", marche: "Poireaux, crevettes et potins frais du jour.", eglise: "L'église Saint-Martin. Le portail grince un peu." };

const salle = creerSalle({
  jeu: "villers", titre: "Balade à Villers", accroche: "Toute la ville est à vous. Flânez, cherchez le trésor, poussez les portes.", min: 1, max: 16, bots: true, enCours: true,
  options: [
    { id: "programme", nom: "Au programme", valeurs: [{ v: "balade", nom: "Balade" }, { v: "ensemble", nom: "Chasse ensemble" }, { v: "equipes", nom: "En équipes" }], defaut: Q.get("chasse") === "perso" ? "ensemble" : "balade" },
    { id: "tresor", nom: "Trésor", valeurs: [{ v: "court", nom: "Court" }, { v: "moyen", nom: "Moyen" }, { v: "long", nom: "Long" }, { v: "perso", nom: "Le mien" }], defaut: Q.get("chasse") === "perso" ? "perso" : "court" },
    { id: "ciel", nom: "Ciel", valeurs: [{ v: 8.6, nom: "Matin" }, { v: 13, nom: "Midi" }, { v: 20.2, nom: "Soir" }, { v: 23, nom: "Nuit" }], defaut: 13 }
  ],
  sur: { lancer: (l, o) => commencer(l, o, null), reprendre: (l, o, s) => commencer(l, o, s), message, entree, arrivee, depart, retour }
});

/* ================= la ville (chargée dès la salle d'attente) ================= */
let ville = null, M = null, tresors = null, fete = null, G = null;
const opts = { reperes: true, heure: 13, meteo: Q.get("meteo") || "beau", avance: (n, t) => { $("#jauge i").style.width = 100 * n / t + "%"; } }; if (nombre("qualite") != null) { opts.qualite = nombre("qualite"); opts.auto = false; }
const prete = creerVille($("#ville"), opts).then((v) => { ville = v; M = creerMarcheurs(v, 16); tresors = creerTresors(v.scene); fete = creerFete(v); atteignable(0, 0); chargerCollection(); v.dessiner(); $("#charge").hidden = true; requestAnimationFrame(image); }).catch((e) => { console.error(e); salle.annonce("La ville n'a pas pu s'ouvrir. Recharge la page.", 20000); });

/* ================= collection ================= */
if (Q.get("ammonites") === "0") AM.ecrire({ tour: 0, vues: [], qui: {} });
let collection = AM.lire(), fossiles = [];
function chargerCollection() { fossiles = AM.cachettes(collection.tour); tresors.ammonites(fossiles, collection.vues); }

/* ================= départ, retour ================= */
const DEPART = { x: -26, z: 0 };
async function commencer(joueurs, o, suite) {
  $("#charge").hidden = !!ville; await prete; if (!ville || salle.phase !== "jeu") return;
  G = { t: 0, o, vues: { groupes: [], dehors: [] }, cams: new Map(), vote: null, repos: {}, chasses: [], ici: new Map(), dernier: {}, plans: new Set(), fin: 0, depart: 0, info: new Map(), robots: new Map(), saufA: 0 };
  ville.heure(nombre("heure") ?? (suite ? suite.heure : +o.ciel), opts.meteo); ville.redimensionner(); construireHud(); $("#hud").hidden = false;
  joueurs.forEach((j, i) => entrer(j, suite && suite.ou && suite.ou[j.cle], i, joueurs.length));
  if (suite && suite.chasses && suite.chasses.length) { const d = G.t - suite.t; G.chasses = suite.chasses.map((e) => ({ ...e, c: { ...e.c, t0: e.c.t0 + d, etapeA: e.c.etapeA + d } })); poserTresors(); G.unique = suite.unique; }
  else if (!suite && o.programme !== "balade") lancerChasse(o.programme, o.tresor, true);
  regrouper(); toutDire(); if (joueurs.some((j) => j.type === "clavier")) dire("Flèches : marcher · Espace : sauter · Maj droite : agir · V : vélo · C : saluer · X : danser", 12);
}
function entrer(j, ou, i = 0, n = 1) {
  if (M.de(j.cle)) return; const a = i / Math.max(1, n) * 6.283, r = n > 1 ? 1.6 + n * 0.16 : 0, amis = humains(), pres = !ou && G.t > 3 && amis[0], p = ou ? { x: ou[0], z: ou[1] } : pres ? { x: pres.x + 1.5, z: pres.z + 1 } : { x: DEPART.x + Math.cos(a) * r, z: DEPART.z + Math.sin(a) * r };
  let char = j.char; if (!char && j.type === "clavier") { const pris = new Set([...salle.joueurs.map((x) => x.char), ...M.liste.map((m) => m.char)]), l = AMIS.filter((x) => !pris.has(x.id) && x.id !== "calvin"); char = l.length ? l[Math.floor(Math.random() * l.length)].id : null; }
  const m = M.ajouter({ cle: j.cle, char, nom: j.type === "clavier" && char ? AMIS.find((x) => x.id === char).nom : j.nom, couleur: j.couleur, robot: j.type === "bot" }, { ...p, ry: 0 }); m.type = j.type; m.present = j.connecte; if (j.type === "bot") G.robots.set(j.cle, creerRobot()); else salle.vue(j, { type: "marche", couleur: j.couleur });
}
function retour() { bruits.silence(); if (M) [...M.liste].forEach((m) => M.retirer(m.cle)); if (tresors) tresors.viderChasse(); $("#hud").hidden = true; $("#hud").replaceChildren(); $("#charge").hidden = true; G = null; }
const humains = () => M.liste.filter((m) => m.type !== "bot" && m.present);
function arrivee(j) { if (!G) return; const m = M.de(j.cle); if (m) { m.present = true; m.dort = false; } else { entrer(j); const p = G.chasses.filter(Boolean).sort((a, b) => a.cles.length - b.cles.length)[0]; if (p) p.cles.push(j.cle); dire(j.nom + " arrive en ville !"); } delete G.dernier[j.cle]; regrouper(); toutDire(); }
function depart(j) { if (!G) return; const m = M.de(j.cle); if (m) { m.present = false; m.dort = true; m.ix = m.iy = 0; } G.plans.delete(j.cle); const e = m && equipeDe(m); if (e && e.cles.some((c) => { const q = M.de(c); return q && q.present; }) && sansTelephone(e)) { poserTresors(); toutDire(); } }

/* ================= ce que font les téléphones ================= */
function entree(j, e) { const m = G && M.de(j.cle); if (!m) return; m.ix = e.x; m.iy = e.y; if (e.a && M.sauter(m)) bruits.saut(m.n % 5); if (e.b) { if (G.vote && !(m.cle in G.vote.voix)) repondre(m, true); else if (!agir(m)) geste(m, "sonnette"); } }
function message(j, d) {
  const m = G && M.de(j.cle); if (!m) return;
  if (d.t === "geste") geste(m, d.g); else if (d.t === "action") agir(m); else if (d.t === "vote") repondre(m, !!d.oui); else if (d.t === "rejoindre") rejoindre(m);
  else if (d.t === "aller") partirVers(m, lieuDe(d.id));
  else if (d.t === "indice") { const e = equipeDe(m); if (e && CH.demanderIndice(e.c, G.t)) { salle.son("surprise"); e.cles.forEach((c) => salle.vibrer(c, 40)); toutDire(); } }
  else if (d.t === "mot") { const e = equipeDe(m); if (e && e.c.phase === "mot") { if (CH.essayerMot(e.c, d.mot)) { salle.son("bien"); e.cles.forEach((c) => salle.vibrer(c, [40, 40, 90])); dire(e.nom + " : le mot est " + e.c.p.mot + ". En route vers le coffre !", 7); poserTresors(); } else { salle.son("rate"); salle.envoyer(j, { t: "faux" }); } toutDire(); } }
  else if (d.t === "plan") { d.ouvert ? G.plans.add(m.cle) : G.plans.delete(m.cle); if (d.ouvert) direPosition(m); }
  else if (d.t === "pret") { delete G.dernier[m.cle]; direA(m); }
}
function geste(m, g) { if (g === "velo") { M.velo(m); G.dernier[m.cle] = null; } else if (g === "salut") M.saluer(m); else if (g === "danse") M.danser(m); else { M.sonner(m); m.velo ? bruits.sonnette(m.n % 6) : bruits.trompe(m.n % 6); } }
addEventListener("keydown", (e) => { const m = G && M && M.de("clavier0"); if (!m || e.repeat) return; if (e.code === "KeyV") geste(m, "velo"); else if (e.code === "KeyC") geste(m, "salut"); else if (e.code === "KeyX") geste(m, "danse"); else if (e.code === "KeyN" && G.vote) repondre(m, false); });
/** Depuis le plan du téléphone : la ville est à l'échelle 1, on peut sauter d'un quartier à l'autre. */
function partirVers(m, l) { if (!l || G.depart) return; const p = placeProche(l.x + (Math.random() - 0.5) * 2, l.z + (Math.random() - 0.5) * 2, 6) || placeProche(l.x, l.z, 8); if (!p) return; Object.assign(m, p); m.vx = m.vz = 0; m.danse = 0; m.y = sol(m.x, m.z) + 2.4; M.bulle(m, icone(l), 2.4); salle.son("arrivee"); salle.vibrer(m.cle, 30); regrouper(); toutDire(); }
function rejoindre(m) { const g = G.vues.groupes.find((x) => !x.cles.includes(m.cle)); if (!g) return; const a = M.de(g.cles[0]); if (!a) return; Object.assign(m, placeProche(a.x + 1, a.z + 0.6, 6) || { x: a.x, z: a.z }); m.vx = m.vz = 0; M.de(m.cle).y = sol(m.x, m.z) + 2.4; M.bulle(m, "✨"); regrouper(); }

/* ---------- le bouton du moment ---------- */
const lieuIci = (m) => LIEUX.find((l) => Math.hypot(l.x - m.x, l.z - m.z) < l.r + 0.9) || null;
function contexte(m) {
  const e = equipeDe(m), but = e && CH.cible(e.c); if (but && Math.hypot(but.x - m.x, but.z - m.z) < CH.RAYON) return { a: e.c.phase === "coffre" ? "coffre" : "cachette", txt: e.c.phase === "coffre" ? "Ouvrir le coffre" : "Prendre le médaillon", fort: true };
  if (G.vues.dehors.includes(m.cle)) return { a: "rejoindre", txt: "Rejoindre les autres", fort: true };
  if (G.vote || G.depart) return null; const l = lieuIci(m); if (l && l.jeu === "chasse" && G.chasses.length) return null; if (l && l.jeu) return { a: "lieu", txt: (l.jeu === "chasse" ? "" : "Ouvrir ") + nomJeu(l), ic: icone(l), l };
  if (l) return { a: "regarder", txt: "Regarder", ic: icone(l), l }; if (Math.hypot(CHIEN.x - m.x, CHIEN.z - m.z) < 2.2) return { a: "chien", txt: "Caresser le chien", ic: "🐶" }; return null;
}
/** Les lettres se remettent en ordre sur un téléphone ; s'il n'y en a plus dans l'équipe, le mot se trouve tout seul. */
const sansTelephone = (e) => e.c.phase === "mot" && !e.cles.some((c) => { const q = M.de(c); return q && q.type === "tel" && q.present; }) && CH.essayerMot(e.c, e.c.p.mot);
function agir(m) {
  const x = contexte(m); if (!x) return false; const e = equipeDe(m);
  if (x.a === "rejoindre") rejoindre(m); else if (x.a === "chien") { M.bulle(m, "❤️", 2); salle.son("point"); }
  else if (x.a === "regarder") { M.bulle(m, "👀", 2); dire(ANECDOTES[x.l.id] || x.l.nom, 6); if (x.l.id === "eglise") sonnerCloches(4); }
  else if (x.a === "lieu") proposer(m, x.l);
  else if (x.a === "cachette") { const r = CH.chercher(e.c, m, m.cle, G.t); if (r) { m.joie = 2; bruits.fossile(e.c.i); e.cles.forEach((c) => salle.vibrer(c, [30, 40, 60])); dire(`${m.nom} trouve ${r.lettre ? "la lettre " + r.lettre + " : " : ""}${r.nom}`, 6, e.couleur); sansTelephone(e); poserTresors(); toutDire(); } }
  else if (x.a === "coffre" && CH.ouvrir(e.c, m, m.cle, G.t)) gagner(e, m);
  return true;
}

/* ================= votes : les lieux ouvrent les jeux ================= */
const existe = new Map(); // un jeu pas encore livré ne doit pas mener à une page vide
const disponible = (jeu) => { if (jeu === "chasse") return Promise.resolve(true); if (!existe.has(jeu)) existe.set(jeu, fetch("../" + jeu + "/index.html", { cache: "no-store" }).then((r) => r.ok).catch(() => false).then((ok) => { if (!ok) existe.delete(jeu); return ok; })); return existe.get(jeu); }; // un raté du réseau ne ferme pas le lieu pour la soirée
async function proposer(m, l) {
  if (G.vote || G.depart || G.t < (G.repos[l.id] || 0)) { if (G.t < (G.repos[l.id] || 0)) salle.envoyer(m.cle, { t: "avis", txt: "On vient de dire non. Réessaie dans un instant." }); return; }
  if (!(await disponible(l.jeu))) { dire(l.nom + " : c'est encore fermé, ça ouvre bientôt.", 5); return; } if (!G || G.vote || G.depart || !M.de(m.cle)) return;
  G.vote = creerVote({ lieu: l.id, jeu: l.jeu, nom: nomJeu(l), par: m.cle, t: G.t }); M.bulle(m, icone(l), 3); salle.son("arrivee"); humains().forEach((h) => { if (h !== m) salle.vibrer(h.cle, [60, 50, 60]); }); majVote(); toutDire();
}
function repondre(m, oui) { if (!G.vote) return; voter(G.vote, m.cle, oui); M.bulle(m, oui ? "👍" : "👎", 2); salle.son("clic", oui ? 5 : 0); majVote(); toutDire(); }
function majVote() {
  if (!G.vote) return; const presents = humains().map((m) => m.cle), r = etatVote(G.vote, presents, G.t); if (!r) return dessinerVote(presents); const v = G.vote; G.vote = null; zVote.hidden = true;
  if (r === "non") { G.repos[v.lieu] = G.t + 12; dire("Pas maintenant, on continue la balade.", 4); toutDire(); return; }
  if (v.jeu === "chasse") { lancerChasse(humains().length > 3 ? "equipes" : "ensemble", salle.options.tresor, false); toutDire(); return; }
  G.depart = 1; salle.son("lancer"); sauver(); zVote.hidden = false; zVote.className = "b-vote part"; zVote.replaceChildren(el("span", { class: "ic" }, JEUX[v.jeu][2]), el("div", null, el("b", null, "En route !"), el("span", null, v.nom))); setTimeout(() => { sauver(); if (window.VILLERS_ESSAI) window.VILLERS_ESSAI(v.jeu, v.lieu); else window.VillersSalon.aller(v.jeu, "villers", (lieuDe(v.lieu) || {}).circuit); }, 1900);
}
function dessinerVote(presents) {
  const v = G.vote, { oui, non } = compter(v, presents), qui = M.de(v.par); zVote.hidden = false; zVote.className = "b-vote";
  zVote.replaceChildren(el("span", { class: "ic" }, JEUX[v.jeu][2]), el("div", null, el("b", null, JEUX[v.jeu][1]), el("span", null, (qui ? qui.nom : "Quelqu'un") + " propose " + v.nom), el("i", { class: "temps", style: { "--k": borne((v.fin - G.t) / 15, 0, 1) } })), el("div", { class: "voix" }, presents.map((c) => { const m = M.de(c); return el("span", { class: "voix-un " + (c in v.voix ? (v.voix[c] ? "oui" : "non") : "") }, portrait({ char: m.char, nom: m.nom, couleur: m.couleur })); })), el("div", { class: "compte" }, el("b", null, oui + " oui"), el("span", null, non + " non")));
}

/* ================= chasse au trésor ================= */
const equipeDe = (m) => G.chasses.find((e) => e.cles.includes(m.cle) && e.c.phase !== "fini") || null;
/** Chasse maison : une cachette posée dans un mur ou dans la mer glisse vers l'endroit le plus proche où l'on peut marcher. */
function aPortee(p) { for (const e of [...p.etapes, p.coffre]) Object.assign(e, placeProche(e.x, e.z, 90) || DEPART); }
function lancerChasse(mode, genre, unique) {
  let p = null; if (genre === "perso") { p = CH.maChasse(); if (p) aPortee(p); if (!p) { dire("Aucune chasse à toi dans ce navigateur : on prend un parcours tout prêt. Tu peux en écrire une dans l'atelier de chasse.", 9); genre = "moyen"; } }
  const n = nombre("parcours"); if (!p && n >= 1 && n <= 12) p = CH.PARCOURS[n - 1]; if (!p) { const l = CH.PARCOURS.filter((x) => x.genre === genre); let vu = -1; try { vu = +localStorage.getItem("villers_chasse_" + genre) || 0; localStorage.setItem("villers_chasse_" + genre, vu + 1); } catch (e) { vu = Math.floor(Math.random() * l.length); } p = l[vu % l.length]; }
  const cles = humains().map((m) => m.cle), eq = mode === "equipes" ? CH.repartir(cles) : [cles]; G.unique = unique; tresors.viderChasse();
  G.chasses = eq.map((c, i) => ({ id: "eq" + i, cles: c, nom: eq.length > 1 ? CH.EQUIPES[i].nom : "La bande", couleur: eq.length > 1 ? CH.EQUIPES[i].couleur : "#cf2f3b", c: CH.demarrer(p, G.t, Math.round(i * p.etapes.length / eq.length)) }));
  poserTresors(); salle.son("tambour"); dire((eq.length > 1 ? "Chasse en équipes : " : "Chasse au trésor : ") + "« " + p.titre + " »", 6); humains().forEach((m) => salle.vibrer(m.cle, [40, 40, 40, 40, 120]));
}
function poserTresors() { for (const e of G.chasses) { const p = CH.cible(e.c); if (!p) tresors.retirer(e.id); else if (e.c.phase === "coffre") tresors.coffre(e.id, p, e.couleur); else tresors.medaillon(e.id, p, e.c.lettres[e.c.i], e.couleur); } }
const visible = (cle, p) => { const e = G && G.chasses.find((x) => x.id === cle); return !!e && e.cles.some((c) => { const m = M.de(c); return m && Math.hypot(m.x - p.x, m.z - p.z) < 13; }); };
function gagner(e, m) {
  tresors.ouvrir(e.id); bruits.coffre(); fete.artifice(m.x, m.z, 9); e.cles.forEach((c) => { const q = M.de(c); if (q) q.joie = 7; salle.vibrer(c, [80, 60, 80, 60, 200]); });
  const s = Math.round(e.c.fin - e.c.t0); dire(`${e.nom} ouvre le coffre en ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} : ${e.c.points} points !${e.c.p.final ? " " + e.c.p.final : ""}`, 12, e.couleur); G.fin = G.t + 9; toutDire();
}
function finirChasse() {
  G.fin = 0; const l = G.chasses.flatMap((e) => e.cles.map((cle) => ({ cle, points: e.c.points + (e.c.phase === "fini" && G.chasses.length > 1 ? 50 : 0) + 20 * (e.c.par[cle] || 0), note: G.chasses.length > 1 ? e.nom : (e.c.par[cle] || 0) + ((e.c.par[cle] || 0) > 1 ? " trouvailles" : " trouvaille") }))).filter((x) => salle.joueur(x.cle)).sort((a, b) => b.points - a.points);
  if (G.unique && l.length) { const t = G.chasses.length > 1 ? G.chasses.find((e) => e.c.phase === "fini").nom + " gagnent !" : "Trésor trouvé !"; $("#hud").hidden = true; bruits.silence(); salle.resultats({ titre: t, classement: l }); return; }
  G.chasses = []; tresors.viderChasse(); toutDire();
}

/* ================= écran partagé et caméras ================= */
function regrouper() {
  const h = humains(), avant = G.vues; G.vues = h.length ? grouper(h, avant.groupes) : { groupes: [{ id: 0, cles: M.liste.slice(0, 1).map((m) => m.cle), x: DEPART.x, z: DEPART.z, r: 0 }], dehors: [] };
  for (const g of G.vues.groupes) if (!G.cams.has(g.id)) { // une nouvelle vue part de la caméra que ses joueurs avaient avant
    const o = avant.groupes.find((a) => a.cles.includes(g.cles[0])), c = o && G.cams.get(o.id), cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 4000); G.cams.set(g.id, c ? { ...c, cam } : { cam, lacet: -Math.PI / 2, tangage: 0.3, d: 14, libre: 14, x: g.x, y: sol(g.x, g.z), z: g.z }); }
  for (const id of [...G.cams.keys()]) if (!G.vues.groupes.some((g) => g.id === id)) G.cams.delete(id);
  const s = JSON.stringify(G.vues.groupes.map((g) => [g.id, g.cles.length > 0])) + JSON.stringify(cadres(G.vues.groupes)); if (s !== G.sigVues) { G.sigVues = s; dessinerCadres(); }
}
function lacetDe(m) { if (m.type === "bot") return 0; const g = G.vues.groupes.find((x) => x.cles.includes(m.cle)) || (plusProche(G.vues.groupes, m) || {}).g, c = g && G.cams.get(g.id); return c ? c.lacet : 0; }
function filmer(g, dt, aspect) {
  const c = G.cams.get(g.id), l = g.cles.map((k) => M.de(k)).filter(Boolean); if (!l.length) return c; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 0, u = 0, v = 0; for (const m of l) { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); z0 = Math.min(z0, m.z); z1 = Math.max(z1, m.z); y += m.y / l.length; u += m.ix / l.length; v = Math.max(v, m.vit || 0); }
  const seul = l.length === 1, r = Math.hypot(x1 - x0, z1 - z0) / 2, k = 1 - Math.exp(-dt * (seul ? 8 : 5)), t2 = Math.tan(c.cam.fov * Math.PI / 360) * Math.min(1.2, aspect), d = Math.max(seul ? 7.6 + v * 0.18 : 10.5, (r + 2.4) / t2), ta = seul ? 0.26 : 0.34 + 0.4 * borne(r / 17, 0, 1);
  const X = (x0 + x1) / 2, Z = (z0 + z1) / 2; if (Math.hypot(X - c.x, Z - c.z) > 30) { c.x = X; c.z = Z; c.y = y; c.d = c.libre = d; c.tangage = ta; } // téléporté : on coupe au lieu de traverser la ville
  c.x += (X - c.x) * k; c.z += (Z - c.z) * k; c.y += (y - c.y) * (1 - Math.exp(-dt * 5)); c.d += (d - c.d) * (1 - Math.exp(-dt * 2.2)); c.lacet -= u * dt * (seul ? 0.95 : 0.4);
  const by = c.y + 1.25, v3 = { x: c.x, y: by, z: c.z, lacet: c.lacet, tangage: c.tangage, libre: c.libre, sens: c.sens }, p = suivre(v3, dt, { d: c.d, ta, petit: r < 3 }); c.lacet = v3.lacet; c.tangage = v3.tangage; c.libre = v3.libre; c.sens = v3.sens; c.cam.position.set(p.x, p.y, p.z); c.cam.lookAt(c.x, by + 0.15, c.z); if (Math.abs(c.cam.aspect - aspect) > 0.001) { c.cam.aspect = aspect; c.cam.updateProjectionMatrix(); } c.cam.updateMatrixWorld(); return c;
}
function peindre(dt) {
  const W = innerWidth, H = innerHeight, C = cadres(G.vues.groupes); ville.partage = G.vues.groupes.length; ville.renderer.info.reset();
  for (const g of G.vues.groupes) { const f = C[g.id], l = Math.round(f.l * W), h = Math.round(f.h * H), c = filmer(g, dt, l / h), trous = [];
    for (const m of M.liste) { if (m.type === "bot" || !g.cles.includes(m.cle)) continue; const o = (m.trous ||= {}), vise = M.cache(m, c.cam.position) ? 1 : 0; o[g.id] = (o[g.id] || 0) + (vise - (o[g.id] || 0)) * Math.min(1, dt * 7); if (o[g.id] > 0.04) trous.push({ x: m.x, y: m.y + 0.95, z: m.z, k: o[g.id] }); }
    M.vue(c.cam, h, W / 100, g.cles, g.id); ville.dessiner(c.cam, { numero: g.id, x: Math.round(f.x * W), y: Math.round((1 - f.y - f.h) * H), l, h, cible: { x: c.x, z: c.z }, trous }); }
}

/* ================= boucle ================= */
let avant = performance.now(), tGroupe = 0, tHud = 0, tPlan = 0;
function sonnerCloches(n) { ville.sonner(n * 0.6 + 2); bruits.cloches(n); }
function pas(dt) {
  G.t += dt; const h = humains(); let libre = true;
  for (const [cle, pense] of G.robots) { const m = M.de(cle); if (!m) continue; const r = pense(m, dt, h, libre && G.t > 1); if (r.calcul) libre = false; m.ix = r.dx; m.iy = r.dz; if (r.geste) geste(m, r.geste); }
  M.maj(dt, lacetDe);
  for (const m of h) { const id = AM.ramasser(collection, fossiles, m, m.char); if (id >= 0) { AM.ecrire(collection); tresors.prendre(id); bruits.fossile(collection.vues.length); M.bulle(m, "🐚", 2.4); salle.vibrer(m.cle, [30, 30, 80]); const n = collection.vues.length; dire(n >= AM.NOMBRE ? "Les 30 ammonites ! Vous êtes les paléontologues officiels de Villers." : `${m.nom} trouve une ammonite : ${n} sur ${AM.NOMBRE}`, n >= AM.NOMBRE ? 12 : 4); if (n >= AM.NOMBRE) { fete.artifice(m.x, m.z, 14); bruits.coffre(); collection = AM.tourSuivant(collection); fossiles = []; AM.ecrire(collection); setTimeout(chargerCollection, 4000); } } }
  clinsDoeil(h, dt); if (G.vote && Math.floor(G.t * 4) !== Math.floor((G.t - dt) * 4)) majVote(); if (G.fin && G.t > G.fin) return finirChasse();
  tresors.maj(dt, visible, (a) => h.some((m) => Math.abs(m.x - a.x) < 80 && Math.abs(m.z - a.z) < 80)); { const c = G.cams.values().next().value; fete.maj(dt, c && { x: c.x, z: c.z, l: c.lacet }); } ville.maj(dt);
  if ((tGroupe += dt) > 0.25) { tGroupe = 0; regrouper(); toutDire(); } if ((tHud += dt) > 0.12) { tHud = 0; majHud(h); } if ((tPlan += dt) > 0.7) { tPlan = 0; G.plans.forEach((c) => { const m = M.de(c); if (m) direPosition(m); }); bruits.ressac(h.reduce((s, m) => Math.max(s, lisse(-95, 18, cote(m.x, m.z).d)), 0)); if (G.t - G.saufA > 3) sauver(); }
}
/** Devant l'église : à deux ou plus la cloche salue ; si ce sont les deux du .env, volée de cloches, pétales et cœurs. */
function clinsDoeil(h) {
  const e = fete.eglise, la = h.filter((m) => Math.hypot(m.x - e.x, m.z - e.z) < 9); ville.portail(la.length > 0); if (la.length < 2 || G.t < (G.cloche || 0)) return;
  const c = fete.couple(la); if (c && Math.hypot(c[0].x - c[1].x, c[0].z - c[1].z) < 6) { G.cloche = G.t + 45; G.petales = (G.petales || 0) + 1; sonnerCloches(16); fete.petales((c[0].x + c[1].x) / 2, (c[0].z + c[1].z) / 2, 11); c.forEach((m) => { M.bulle(m, "💛", 4); salle.vibrer(m.cle, [60, 80, 60, 80, 60]); }); }
  else if (!G.salut) { G.salut = 1; G.cloche = G.t + 8; sonnerCloches(3); }
}
function image(n) { requestAnimationFrame(image); const dt = Math.min(0.05, (n - avant) / 1000); avant = n; if (!G || salle.phase !== "jeu" || window.VILLERS_FIGE) return; pas(dt); if (G && salle.phase === "jeu") peindre(dt); }
function sauver() { if (!G || salle.phase !== "jeu") return; G.saufA = G.t; salle.memoriser({ t: G.t, heure: ville.heure(), unique: G.unique, ou: Object.fromEntries(M.liste.map((m) => [m.cle, [+m.x.toFixed(1), +m.z.toFixed(1)]])), chasses: G.chasses.filter((e) => e.c.phase !== "fini") }); }
addEventListener("pagehide", () => sauver());
// retour d'un jeu ouvert depuis la balade : on repart tout de suite de là où l'on était
if (Q.has("suite")) { history.replaceState(null, "", location.pathname + (Q.has("salle") ? "?salle=" + Q.get("salle") : "")); prete.then(() => setTimeout(() => { if (salle.phase === "salle") salle.reprendre(); }, 600)); }

/* ================= ce que voient les téléphones ================= */
function ath(m) {
  const e = equipeDe(m), v = G.vote, x = contexte(m), o = { t: "ath", velo: m.velo, am: collection.vues.length, ctx: x && { txt: x.txt, ic: x.ic || "", fort: !!x.fort }, vote: v && { ic: JEUX[v.jeu][2], titre: JEUX[v.jeu][1], nom: v.nom, qui: (M.de(v.par) || {}).nom, moi: m.cle in v.voix ? v.voix[m.cle] : null }, ch: null };
  if (e) { const c = e.c, a = CH.aides(c), s = CH.etape(c), w = CH.attente(c, G.t), but = CH.cible(c); o.ch = { titre: c.p.titre, eq: G.chasses.length > 1 ? e.nom : null, coul: e.couleur, phase: c.phase, i: c.i, n: c.ordre.length, enigme: s ? s.enigme : null, ind: a.textes, nInd: c.indices, attente: w == null ? null : w === 0 ? 0 : Math.ceil(w / 5) * 5, chaud: a.chaleur && s ? CH.temperature(Math.hypot(s.x - m.x, s.z - m.z)) : null, but: a.plan && but ? [but.x, but.z] : null, coffre: c.phase === "coffre" ? c.p.coffre.nom : null, lettres: c.lettres.slice(0, c.i), pts: c.points }; }
  return o;
}
function direA(m) { if (m.type !== "tel" || !m.present) return; const o = ath(m), s = JSON.stringify(o); if (G.dernier[m.cle] === s) return; G.dernier[m.cle] = s; salle.envoyer(m.cle, o); }
function toutDire() { if (G) M.liste.forEach(direA); }
function direPosition(m) { salle.envoyer(m.cle, { t: "pos", x: +m.x.toFixed(0), z: +m.z.toFixed(0), ry: +m.ry.toFixed(1), amis: humains().filter((q) => q !== m).map((q) => [+q.x.toFixed(0), +q.z.toFixed(0), q.couleur]) }); }

/* ================= habillage de l'écran ================= */
const FENETRE = 430;   // mètres de large montrés dans le plan de l'écran, qui suit les joueurs
let zVote, zDire, zChasse, zPlan, zAm, zCadres, zFleches, plan = null, diresT = 0;
function construireHud() {
  const L = Math.round(19 * Math.min(innerWidth / 100, innerHeight / 56.25)); plan = creerCarte({ l: Math.round(L * (CADRE.x1 - CADRE.x0) / FENETRE), densite: Math.min(1.5, devicePixelRatio || 1) }); plan.L = L; plan.H = Math.round(L * 0.72); plan.d = plan.toile.width / plan.l;
  zVote = el("div", { class: "b-vote", hidden: true, role: "status" }); zDire = el("div", { class: "b-dire", hidden: true, role: "status" }); zChasse = el("div", { class: "b-chasse", hidden: true }); zCadres = el("div"); zFleches = el("div"); zAm = el("div", { class: "b-am" });
  const c = el("canvas", { "aria-hidden": "true" }); c.width = Math.round(plan.L * plan.d); c.height = Math.round(plan.H * plan.d); c.style.width = plan.L + "px"; c.style.height = plan.H + "px"; zPlan = el("div", { class: "b-plan" }, c); const url = window.VillersSalon.urlPublique("villers/manette.html?r=" + salle.code), qr = el("div", { class: "b-qr" }, el("div", { class: "qr" }), el("b", null, salle.code)); qr.firstChild.innerHTML = window.VillersQR.svg(url, { marge: 2 });
  $("#hud").replaceChildren(zCadres, zFleches, zPlan, zAm, qr, zChasse, zDire, zVote, el("div", { class: "b-credit" }, CREDIT));
}
addEventListener("resize", () => { if (G) { const v = zVote.hidden; construireHud(); G.sigVues = ""; G.sigCh = ""; regrouper(); if (!v) majVote(); } });
function dessinerCadres() { const C = cadres(G.vues.groupes), n = G.vues.groupes.length; $("#hud").classList.toggle("partage", n > 1); zCadres.replaceChildren(...G.vues.groupes.map((g) => { const f = C[g.id]; return el("div", { class: "b-cadre" + (n > 1 && f.y + f.h > 0.99 ? (f.x < 0.1 ? " bg" : " bd") : ""), "data-vue": g.id, style: { left: f.x * 100 + "%", top: f.y * 100 + "%", width: f.l * 100 + "%", height: f.h * 100 + "%" } }, el("div", { class: "b-lieu", hidden: true })); })); G.ici.clear(); }
function endroit(g) { const m = M.de(g.cles[0]); if (!m) return ""; const l = LIEUX.find((x) => Math.hypot(x.x - m.x, x.z - m.z) < x.r + 4); if (l) return icone(l) + " " + l.nom; const c = cote(m.x, m.z); if (c.d > 1) return "🏖️ La plage"; if (c.d > -DIGUE.large && c.s > DIGUE.s0 && c.s < DIGUE.s1) return "🌊 La digue"; const r = rueProche(m.x, m.z); return r.d < 4 ? r.rue.nom : ""; }
function dire(txt, s = 5, couleur = "") { if (!zDire) return; zDire.textContent = txt; zDire.hidden = false; zDire.style.setProperty("--c", couleur || "var(--encre)"); zDire.classList.remove("entre"); void zDire.offsetWidth; zDire.classList.add("entre"); diresT = performance.now() + s * 1000; }
function majHud(h) {
  if (!zDire.hidden && performance.now() > diresT) zDire.hidden = true; const am = "🐚 " + collection.vues.length + " / " + AM.NOMBRE; if (zAm.textContent !== am) zAm.textContent = am;
  for (const g of G.vues.groupes) { const t = endroit(g); if (G.ici.get(g.id) !== t) { G.ici.set(g.id, t); const e = zCadres.querySelector(`[data-vue="${g.id}"] .b-lieu`); if (e) { e.hidden = !t; if (t) e.textContent = t; } } }
  // plan : joueurs, vues, cible connue
  const c = zPlan.firstChild.getContext("2d"), k = plan.d, gs = G.vues.groupes, mx = gs.reduce((s, g) => s + g.x, 0) / gs.length, mz = gs.reduce((s, g) => s + g.z, 0) / gs.length, un = gs.some((g) => Math.abs(g.x - mx) > FENETRE * 0.42 || Math.abs(g.z - mz) > FENETRE * 0.3) ? gs[0] : { x: mx, z: mz }, [ox, oy] = plan.px(un.x, un.z).map((v, i) => borne(v - (i ? plan.H : plan.L) / 2, 0, i ? plan.h - plan.H : plan.l - plan.L)); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(plan.toile, -ox * k, -oy * k); c.setTransform(k, 0, 0, k, -ox * k, -oy * k); const R = plan.L, dedans = ([x, y], b = 0) => [borne(x, ox + b, ox + plan.L - b), borne(y, oy + b, oy + plan.H - b)]; for (const e of G.chasses) if (G.chasses.length === 1 && CH.aides(e.c).plan && CH.cible(e.c)) { const p = CH.cible(e.c), [x, y] = dedans(plan.px(p.x, p.z), R * 0.04); epingle(c, x, y, R * 0.03 + Math.sin(G.t * 5) * 1.5, "#cf2f3b", "✕"); }
  for (const m of M.liste) { const [x, y] = dedans(plan.px(m.x, m.z), R * 0.02); epingle(c, x, y, R * (m.type === "bot" ? 0.013 : 0.024), m.couleur); }
  // flèche vers un joueur hors de l'écran, au bord de la vue la plus proche
  const C = cadres(G.vues.groupes); zFleches.replaceChildren(...G.vues.dehors.map((cle) => { const m = M.de(cle), pr = m && plusProche(G.vues.groupes, m); if (!pr) return null; const f = C[pr.g.id], cam = G.cams.get(pr.g.id), dx = m.x - cam.x, dz = m.z - cam.z, s = Math.sin(cam.lacet), q = Math.cos(cam.lacet), a = Math.atan2(dx * s + dz * q, dx * q - dz * s), X = f.x + f.l * (0.5 + 0.43 * Math.cos(a)), Y = f.y + f.h * (0.5 + 0.38 * Math.sin(a)); return el("div", { class: "b-fleche", style: { left: X * 100 + "%", top: Y * 100 + "%", "--a": a + "rad", "--c": m.couleur } }, el("i"), portrait({ char: m.char, nom: m.nom, couleur: m.couleur }), el("b", null, Math.round(pr.d) + " m")); }).filter(Boolean));
  dessinerChasse();
}
function dessinerChasse() {
  const l = G.chasses; if (!l.length) { zChasse.hidden = true; G.sigCh = ""; return; } const s = JSON.stringify(l.map((e) => [e.c.i, e.c.phase, e.c.indices, e.c.points, e.cles.length])); if (s === G.sigCh) return; G.sigCh = s; zChasse.hidden = false; zChasse.className = "b-chasse" + (l.length > 1 ? " equipes" : ""); const pastilles = (e) => el("div", { class: "lettres" }, e.c.ordre.map((_, i) => el("span", { class: i < e.c.i ? "ok" : i === e.c.i ? "ici" : "" }, i < e.c.i ? e.c.lettres[i] || "★" : i + 1)));
  if (l.length > 1) { zChasse.replaceChildren(...l.map((e) => el("div", { class: "eq", style: { "--c": e.couleur } }, el("b", null, e.nom), pastilles(e), el("span", { class: "pts" }, e.c.phase === "mot" ? "cherche le mot" : e.c.phase === "coffre" ? "court au coffre" : e.c.phase === "fini" ? "trésor !" : e.c.points + " pts")))); return; }
  const e = l[0], st = CH.etape(e.c), a = CH.aides(e.c); zChasse.replaceChildren(...[el("div", { class: "tete" }, el("b", null, e.c.p.titre), pastilles(e), el("span", { class: "pts" }, e.c.points + " pts")), el("p", null, st ? st.enigme : e.c.phase === "mot" ? "Vous avez toutes les lettres. Remettez-les en ordre sur vos téléphones !" : e.c.phase === "coffre" ? "Le coffre vous attend : " + e.c.p.coffre.nom + "." : "Le trésor est à vous !"), ...a.textes.map((t) => el("p", { class: "ind" }, "💡 " + t)), a.chaleur ? el("p", { class: "ind" }, a.plan ? "📍 La cachette est marquée sur le plan." : "🌡️ Vos téléphones disent si vous brûlez.") : null].filter(Boolean));
}

// crochets de test : VB.G, VB.M, VB.salle, VB.sim(secondes) avance sans attendre, VB.aller(cle, x, z) déplace, VB.voir() repeint une image
window.VB = { get G() { return G; }, get M() { return M; }, get ville() { return ville; }, get fete() { return fete; }, get collection() { return collection; }, get fossiles() { return fossiles; }, salle, CH, prete, regrouper: () => regrouper(), toutDire, poser: () => poserTresors(), agir: (cle) => agir(M.de(cle)), dire, proposer: (cle, id) => proposer(M.de(cle), lieuDe(id)), sim(s, p = 1 / 30) { for (let t = 0; t < s && G && salle.phase === "jeu"; t += p) pas(p); }, aller(cle, x, z) { const m = M.de(cle); m.x = x; m.z = z; m.y = sol(x, z); m.vx = m.vz = 0; }, voir() { peindre(1 / 60); return ville.infos(); },
  /** avance les caméras seules, sans dessiner */ filmer(s = 1 / 30, p = 1 / 30) { const C = cadres(G.vues.groupes); for (let t = 0; t < s; t += p) for (const g of G.vues.groupes) { const f = C[g.id]; filmer(g, p, f.l * innerWidth / (f.h * innerHeight)); } return [...G.cams.values()].map((c) => ({ x: c.cam.position.x, y: c.cam.position.y, z: c.cam.position.z, lacet: c.lacet, libre: c.libre, d: c.d })); } };
