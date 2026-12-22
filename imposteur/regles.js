/* L'imposteur : toute la règle du jeu, sans écran ni réseau (testée par tests/regles.test.js).

   Une manche : donne → parole (chacun son tour) → débat → vote secret (→ départage) → projecteur → rattrapage → vérité.
   La bande a le même mot. L'imposteur a un mot voisin et NE LE SAIT PAS. La Mouette n'a pas de mot : elle picore les indices des autres.

   Le secret : l'état E contient les mots et les rôles, et ne sort jamais d'ici. L'écran n'est dessiné qu'à partir de publique(E),
   chaque téléphone qu'à partir de vuePour(E, cle). Les tests vérifient que ces deux fonctions ne laissent rien filer avant la vérité. */
import { PAIRES, THEME, memeMot, contient } from "./mots.js";

export const POINTS = { vote: 2, coupDeFilet: 1, echappe: 2, mouette: 1, rattrapage: 2, bravo: 1 };
export const MAX_INDICE = 24;
/* combien d'intrus pour n joueurs : assez peu pour que la bande reste nettement majoritaire */
export const nbIntrus = (n) => (n <= 5 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4);
/* à peu de joueurs, un seul indice ne suffit pas pour se faire une idée */
export const nbTours = (n) => (n <= 6 ? 2 : 1);

export function melanger(l, alea = Math.random) { const t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; }
/* un texte tapé par un joueur : une seule ligne, sans caractère invisible ni sens d'écriture retourné, accents empilés limités, jamais coupé au milieu d'un emoji */
export const propre = (t, max) => Array.from(String(t == null ? "" : t).replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/\s+/g, " ").trim()).filter((c) => !/^[\ud800-\udfff]$/.test(c)).slice(0, max).join("").trim();
const compter = (l) => { const n = {}; l.forEach((x) => { n[x] = (n[x] || 0) + 1; }); return n; };
const STATS = { debuts: 0, rangs: 0, intrus: 0, justes: 0, echappes: 0, pris: 0, trouves: 0, soupcons: 0, bravos: 0 };

export function creerPartie(joueurs, options = {}, reprise) {
  const o = Object.assign({ manches: 3, indices: "voix", intrus: "surprise", debat: 60 }, options), r = reprise || {};
  const E = { joueurs: joueurs.slice(), options: o, manche: r.manche || 0, total: o.manches, points: {}, stats: {}, utilises: (r.utilises || []).slice(), phase: "regles", M: null, prets: {}, n: 0 };
  for (const c of joueurs) { E.points[c] = (r.points || {})[c] || 0; E.stats[c] = Object.assign({}, STATS, (r.stats || {})[c]); }
  if (E.manche) E.phase = E.manche >= E.total ? "fin" : "reprise";
  return E;
}
/* ce que la télé garde pour reprendre après un rechargement : ni mot ni rôle de la manche en cours */
export const memoire = (E) => { const enCours = E.M && E.phase !== "verite" && E.phase !== "fin"; return { manche: E.manche - (enCours ? 1 : 0), points: enCours ? E.M.avant.points : E.points, stats: enCours ? E.M.avant.stats : E.stats, utilises: enCours ? E.utilises.slice(0, -1) : E.utilises }; };

/* ---------- la donne ---------- */
function tirerRoles(E, alea) {
  const k = nbIntrus(E.joueurs.length), roles = {}; E.joueurs.forEach((c) => { roles[c] = "bande"; });
  // tirage pondéré : on est un peu moins souvent intrus après l'avoir été, sans que ce soit jamais impossible à soupçonner
  const reste = E.joueurs.slice(), choisis = [];
  while (choisis.length < k) { const p = reste.map((c) => 1 / (1 + 1.5 * E.stats[c].intrus)); let x = alea() * p.reduce((a, b) => a + b, 0), i = 0; while (i < reste.length - 1 && (x -= p[i]) > 0) i++; choisis.push(reste.splice(i, 1)[0]); }
  let mouettes = 0; if (E.options.intrus === "mouette") mouettes = k; else if (E.options.intrus === "surprise") mouettes = k === 1 ? (alea() < 0.35 ? 1 : 0) : (alea() < 0.65 ? 1 : 0) + (k === 4 && alea() < 0.4 ? 1 : 0);
  choisis.forEach((c, i) => { roles[c] = i < mouettes ? "mouette" : "imposteur"; });
  return roles;
}
/* La Mouette n'ouvre jamais ; parmi les autres, c'est le plus souvent celui qui a le moins ouvert. Pas toujours : sinon, voir passer le tour de
   quelqu'un qui n'a jamais ouvert le dénoncerait comme Mouette. Ensuite, ceux qui ont surtout parlé tôt passent plus tard. */
export function ordreDeParole(joueurs, roles, stats, alea = Math.random) {
  const l = melanger(joueurs, alea), peuvent = l.filter((c) => roles[c] !== "mouette"), premier = alea() < 0.3 ? peuvent[0] : peuvent.sort((a, b) => stats[a].debuts - stats[b].debuts)[0];
  return [premier, ...l.filter((c) => c !== premier).sort((a, b) => stats[b].rangs - stats[a].rangs + (alea() - 0.5) * joueurs.length)];
}
export function donner(E, alea = Math.random, speciale) {
  const avant = JSON.parse(JSON.stringify({ points: E.points, stats: E.stats }));
  if (E.utilises.length >= PAIRES.length - 1) E.utilises = [];
  const themes = E.utilises.slice(-4).map((id) => id.replace(/\d+$/, "")), libres = PAIRES.filter((p) => !E.utilises.includes(p.id)), varies = libres.filter((p) => !themes.includes(p.theme)), choix = varies.length ? varies : libres;
  const p = speciale || choix[Math.floor(alea() * choix.length)], sens = alea() < 0.5; if (!speciale) E.utilises.push(p.id); else E.utilises.push("mariage-special");
  const roles = tirerRoles(E, alea), ordre = ordreDeParole(E.joueurs, roles, E.stats, alea);
  E.manche++; E.prets = {};
  E.M = { avant, mot: sens ? p.a : p.b, voisin: sens ? p.b : p.a, theme: p.theme, roles, nb: nbIntrus(E.joueurs.length), ordre, tours: nbTours(E.joueurs.length), tour: 0, i: 0, vus: {}, indices: {}, brouillons: {}, mimiques: {}, accuse: {}, votes: {}, voix: {}, candidats: null, places: 0, suspects: [], etape: 0, essais: {}, bravos: {}, gains: {}, detail: {} };
  ordre.forEach((c, i) => { E.stats[c].rangs += i / (ordre.length - 1); E.M.indices[c] = []; E.M.mimiques[c] = {}; if (roles[c] !== "bande") E.stats[c].intrus++; }); E.stats[ordre[0]].debuts++;
  phase(E, "donne");
}
const phase = (E, p) => { E.phase = p; E.prets = {}; E.n++; };
const estIntrus = (M, c) => M.roles[c] !== "bande";
export const parleur = (E) => (E.phase === "parole" ? E.M.ordre[E.M.i] : null);
const demasques = (M) => M.suspects.filter((c) => estIntrus(M, c));

/* ---------- le vote ---------- */
/* les « places » plus cités ; une égalité sur la dernière place laisse des ex æquo à départager */
export function depouiller(votes, places) {
  const voix = compter(Object.values(votes).flat()), l = Object.keys(voix).sort((a, b) => voix[b] - voix[a]);
  if (l.length <= places) return { voix, elus: l, exaequo: [], reste: 0 };
  const seuil = voix[l[places - 1]], elus = l.filter((c) => voix[c] > seuil), egaux = l.filter((c) => voix[c] === seuil), reste = places - elus.length;
  return egaux.length <= reste ? { voix, elus: elus.concat(egaux), exaequo: [], reste: 0 } : { voix, elus, exaequo: egaux, reste };
}
function finVote(E) {
  const M = E.M, d = depouiller(M.votes, M.nb); M.voix = d.voix; M.suspects = d.elus; M.premierVote = M.votes;
  if (d.exaequo.length) { M.candidats = d.exaequo; M.places = d.reste; M.votes = {}; return phase(E, "departage"); }
  return projecteur(E);
}
function finDepartage(E) { // toujours à égalité : le doute profite aux suspects, le projecteur ne s'allume pas pour eux
  const M = E.M, d = depouiller(M.votes, M.places); M.suspects = M.suspects.concat(d.elus); Object.keys(d.voix).forEach((c) => { M.voix[c] += d.voix[c]; }); return projecteur(E);
}
function projecteur(E) { E.M.suspects.sort((a, b) => E.M.voix[a] - E.M.voix[b]); E.M.etape = 0; phase(E, "projecteur"); }

/* ---------- les points ---------- */
function compterPoints(E) {
  const M = E.M, k = M.nb, intrus = E.joueurs.filter((c) => estIntrus(M, c)), tous = intrus.every((c) => M.suspects.includes(c));
  const gagner = (c, n, pourquoi) => { M.gains[c] = (M.gains[c] || 0) + n; (M.detail[c] = M.detail[c] || []).push(pourquoi); E.points[c] += n; };
  for (const c of E.joueurs) {
    const s = E.stats[c]; if (M.suspects.includes(c) && !estIntrus(M, c)) s.soupcons++;
    if (estIntrus(M, c)) {
      if (!M.suspects.includes(c)) { s.echappes++; gagner(c, POINTS.echappe + k + (M.roles[c] === "mouette" ? POINTS.mouette : 0), "passe entre les gouttes"); }
      else { s.pris++; if (M.essais[c] != null && memeMot(M.essais[c], M.mot)) { s.trouves++; gagner(c, POINTS.rattrapage, "trouve le mot"); } }
    } else {
      const j = (M.premierVote[c] || []).filter((x) => estIntrus(M, x)).length; s.justes += j;
      if (j) gagner(c, j * POINTS.vote, j > 1 ? j + " intrus repérés" : "intrus repéré");
      if (tous) gagner(c, POINTS.coupDeFilet, "coup de filet");
    }
  }
  const b = compter(Object.values(M.bravos)), max = Math.max(0, ...Object.values(b));
  if (max >= 2) for (const c in b) if (b[c] === max) { E.stats[c].bravos++; gagner(c, POINTS.bravo, "chouchou du public"); }
}

/* ---------- le déroulé ---------- */
/* passe à l'étape suivante : temps écoulé, tout le monde a répondu, ou barre d'espace sur la télé */
export function suite(E, alea = Math.random, speciale) {
  const M = E.M;
  if (E.phase === "regles" || E.phase === "reprise") donner(E, alea, speciale);
  else if (E.phase === "donne") phase(E, "parole");
  else if (E.phase === "parole") {
    const c = M.ordre[M.i]; if (E.options.indices === "ecrit") { M.indices[c].push(M.brouillons[c] || ""); delete M.brouillons[c]; }
    if (++M.i >= M.ordre.length) { M.i = 0; if (++M.tour >= M.tours) return phase(E, "debat"); } phase(E, "parole");
  }
  else if (E.phase === "debat") { M.votes = {}; phase(E, "vote"); }
  else if (E.phase === "vote") finVote(E);
  else if (E.phase === "departage") finDepartage(E);
  else if (E.phase === "projecteur") {
    if (++M.etape < Math.max(1, M.suspects.length * 2)) { E.n++; return; }
    if (demasques(M).length) phase(E, "rattrapage"); else { compterPoints(E); phase(E, "verite"); }
  }
  else if (E.phase === "rattrapage") { compterPoints(E); phase(E, "verite"); }
  else if (E.phase === "verite") { if (E.manche >= E.total) phase(E, "fin"); else donner(E, alea, speciale); }
}
/* secondes accordées à l'étape */
export function duree(E) {
  const n = E.joueurs.length, ecrit = E.options.indices === "ecrit";
  switch (E.phase) {
    case "regles": return 16; case "reprise": return 8; case "donne": return 25; case "parole": return ecrit ? (E.M.tour ? 25 : 35) : 20; case "debat": return E.options.debat;
    case "vote": return 25 + 5 * nbIntrus(n); case "departage": return 18; case "projecteur": return !E.M.suspects.length ? 4.5 : E.M.etape % 2 ? 4 : 3.2;
    case "rattrapage": return 28; case "verite": return 18; default: return 0;
  }
}
/* tous ceux dont on attend une réponse ont répondu ; un téléphone absent ne bloque personne */
export function complet(E, present = () => true) {
  const M = E.M, ici = E.joueurs.filter(present), tous = (f) => ici.length > 0 && ici.every(f);
  switch (E.phase) {
    case "regles": case "reprise": case "verite": return tous((c) => E.prets[c]);
    case "donne": return tous((c) => M.vus[c]);
    case "parole": return E.options.indices === "ecrit" && !!M.brouillons[M.ordre[M.i]];
    case "debat": return ici.filter((c) => E.prets[c]).length > ici.length / 2;
    case "vote": return tous((c) => M.votes[c]);
    case "departage": return tous((c) => M.votes[c] || !M.candidats.some((x) => x !== c));
    case "rattrapage": { const d = demasques(M); return d.every((c) => M.essais[c] != null) && ici.every((c) => d.includes(c) || M.bravos[c]); }
    default: return false;
  }
}
/* combien de millisecondes attendre avant d'avancer sans la fin du minuteur, ou null s'il faut encore attendre quelqu'un ; ecoule = temps déjà passé sur l'étape.
   Réponses au complet : le temps de voir la dernière (à l'écrit, de lire l'indice précédent). Orateur sans réseau : on ne fait pas patienter tout son tour. */
export function patience(E, present = () => true, ecoule = 0) {
  if (complet(E, present)) return E.phase === "parole" ? Math.max(900, 3400 - ecoule) : 800;
  if (E.phase === "parole" && !present(parleur(E)) && E.joueurs.some(present)) return Math.max(900, (E.options.indices === "ecrit" ? 4000 : 8000) - ecoule);
  return null;
}
/* message d'un téléphone ; renvoie true si quelque chose a changé, "contient" si l'indice est refusé, "dit" si l'orateur a fini */
export function message(E, c, m) {
  if (!E.joueurs.includes(c) || !m || typeof m !== "object") return false; const M = E.M, connu = (x) => typeof x === "string" && E.joueurs.includes(x) && x !== c;
  if (m.t === "pret") { if (m.p !== E.phase || !["regles", "reprise", "debat", "verite"].includes(E.phase)) return false; const v = m.v !== false; if (!!E.prets[c] === v) return false; E.prets[c] = v; return true; }
  if (!M) return false;
  if (m.t === "vu") { if (E.phase !== "donne" || M.vus[c]) return false; return (M.vus[c] = true); }
  if (m.t === "dit") return E.phase === "parole" && E.options.indices !== "ecrit" && parleur(E) === c && m.n === M.tour ? "dit" : false;
  if (m.t === "indice") {
    if (E.options.indices !== "ecrit" || !["donne", "parole"].includes(E.phase) || M.indices[c].length !== m.n) return false;
    const t = propre(m.texte, MAX_INDICE);
    if (!t) { if (!M.brouillons[c]) return false; delete M.brouillons[c]; return true; }
    // comparé seulement à SON mot : refuser aussi l'autre mot apprendrait à l'imposteur que c'est le bon
    const sien = motDe(M, c); if (sien && contient(t, sien)) return "contient";
    M.brouillons[c] = t; return true;
  }
  if (m.t === "mimique") { const p = parleur(E); if (!p || p === c || m.pour !== p || !["colle", "louche"].includes(m.v) || M.mimiques[p][c] === m.v) return false; M.mimiques[p][c] = m.v; return true; }
  if (m.t === "accuse") { if (E.phase !== "debat") return false; if (m.pour === null) { delete M.accuse[c]; return true; } if (!connu(m.pour) || M.accuse[c] === m.pour) return false; M.accuse[c] = m.pour; return true; }
  if (m.t === "vote") {
    if (m.n !== E.n || !["vote", "departage"].includes(E.phase) || !Array.isArray(m.pour)) return false; const dep = E.phase === "departage", l = [...new Set(m.pour)];
    if (l.length !== (dep ? 1 : M.nb) || !l.every((x) => connu(x) && (!dep || M.candidats.includes(x)))) return false; M.votes[c] = l; return true;
  }
  if (E.phase === "rattrapage" && m.t === "texte") { if (!demasques(M).includes(c) || M.essais[c] != null || typeof m.texte !== "string") return false; const t = propre(m.texte, 30); if (!t) return false; M.essais[c] = t; return true; }
  if (E.phase === "rattrapage" && m.t === "choix") { if (demasques(M).includes(c) || !connu(m.choix)) return false; M.bravos[c] = m.choix; return true; }
  return false;
}

/* ---------- ce qui a le droit de sortir ---------- */
const motDe = (M, c) => (M.roles[c] === "bande" ? M.mot : M.roles[c] === "imposteur" ? M.voisin : null);
/* tout ce que la télé sait : aucun mot, aucun rôle avant qu'ils ne soient révélés */
export function publique(E) {
  const M = E.M, p = { phase: E.phase, n: E.n, manche: E.manche, total: E.total, ecrit: E.options.indices === "ecrit", points: Object.assign({}, E.points), prets: E.joueurs.filter((c) => E.prets[c]), nb: nbIntrus(E.joueurs.length) };
  if (!M) return Object.assign(p, { ordre: E.joueurs.slice() });
  Object.assign(p, { ordre: M.ordre.slice(), theme: M.theme, tour: M.tour, tours: M.tours, i: M.i, parleur: parleur(E), indices: M.indices, brouillons: Object.keys(M.brouillons),
    mimiques: Object.fromEntries(E.joueurs.map((c) => { const v = Object.values(M.mimiques[c]); return [c, { colle: v.filter((x) => x === "colle").length, louche: v.filter((x) => x === "louche").length }]; })) });
  if (E.phase === "donne") p.vus = Object.keys(M.vus);
  if (E.phase === "debat") p.accuse = M.accuse;
  if (E.phase === "vote" || E.phase === "departage") p.votants = Object.keys(M.votes);
  if (E.phase === "departage") p.candidats = M.candidats;
  if (E.phase === "projecteur") { const c = M.suspects[M.etape >> 1]; p.projecteur = c ? { cle: c, voix: M.voix[c], rang: M.etape >> 1, sur: M.suspects.length, role: M.etape % 2 ? M.roles[c] : null } : { cle: null }; }
  if (["projecteur", "rattrapage"].includes(E.phase)) p.connus = Object.fromEntries(M.suspects.slice(0, E.phase === "rattrapage" ? 99 : (M.etape + 1) >> 1).map((c) => [c, M.roles[c]]));
  if (E.phase === "rattrapage") Object.assign(p, { cherchent: demasques(M), ontRepondu: Object.keys(M.essais), bravos: Object.keys(M.bravos).length });
  if (E.phase === "verite" || E.phase === "fin") Object.assign(p, { mot: M.mot, voisin: M.voisin, roles: M.roles, connus: M.roles, suspects: M.suspects, essais: Object.fromEntries(Object.entries(M.essais).map(([c, t]) => [c, { texte: t, bon: memeMot(t, M.mot) }])), gains: M.gains, detail: M.detail, votes: M.premierVote });
  return p;
}
/* ce que reçoit UN téléphone : son mot à lui, et rien qui distingue l'imposteur de la bande (il ne sait pas qu'il l'est) */
export function vuePour(E, c, fin) {
  const M = E.M, theme = M && THEME[M.theme].nom, base = { cle: E.phase + E.n, fin }, secret = M && { mot: motDe(M, c), theme };
  switch (E.phase) {
    case "regles": case "reprise": return { type: "regles", ...base, p: E.phase, nb: nbIntrus(E.joueurs.length), pret: !!E.prets[c], ecrit: E.options.indices === "ecrit" };
    case "donne": return { type: "donne", ...base, cle: "donne" + E.manche, ...secret, vu: !!M.vus[c], nb: M.nb };
    case "parole": {
      const p = parleur(E), n = M.indices[c].length;
      return { type: "parole", ...base, cle: "parole" + E.manche + "-" + n, ...secret, aToi: p === c, parleur: p, dansCombien: M.ordre.indexOf(c) - M.i, ecrit: E.options.indices === "ecrit", tour: M.tour, tours: M.tours, n, fini: n > M.tour || M.ordre.indexOf(c) < M.i, prepare: M.brouillons[c] || "", mimique: p === c ? null : M.mimiques[p][c] || null };
    }
    case "debat": return { type: "debat", ...base, ...secret, accuse: M.accuse[c] || null, pret: !!E.prets[c], cles: M.ordre.filter((x) => x !== c) };
    case "vote": return { type: "vote", ...base, ...secret, n: E.n, nb: M.nb, cles: M.ordre.filter((x) => x !== c), choisis: M.votes[c] || null };
    case "departage": return { type: "vote", ...base, ...secret, n: E.n, nb: 1, departage: true, cles: M.candidats.filter((x) => x !== c), choisis: M.votes[c] || null };
    case "projecteur": return { type: "attente", cle: "proj" + E.manche, icone: "🔦", titre: "Regarde la télé", texte: "Le projecteur cherche les intrus…" };
    case "rattrapage": return demasques(M).includes(c)
      ? { type: "texte", ...base, mot: motDe(M, c), titre: M.roles[c] === "mouette" ? "La Mouette est repérée !" : "C'était toi, l'imposteur !", texte: (M.roles[c] === "mouette" ? "" : "Ton mot n'était pas celui de la bande. ") + "Devine le mot de la bande pour gagner " + POINTS.rattrapage + " points.", indication: "Le mot de la bande", max: 30, bouton: "Je tente !", unique: true, choisi: M.essais[c] }
      : { type: "bravo", ...base, cles: M.ordre.filter((x) => x !== c), choisi: M.bravos[c] || null };
    case "verite": return { type: "verite", ...base, role: M.roles[c], pris: M.suspects.includes(c), mot: M.mot, voisin: Object.values(M.roles).includes("imposteur") ? M.voisin : null, gain: M.gains[c] || 0, detail: M.detail[c] || [], total: E.points[c], pret: !!E.prets[c], derniere: E.manche >= E.total };
    default: return { type: "attente", titre: "Regarde la télé" };
  }
}

/* ---------- la fin : classement et titre de chacun ---------- */
export function classement(E) {
  const S = E.stats, best = (k) => Math.max(0, ...E.joueurs.map((c) => S[c][k]));
  const TITRES = [["echappes", "Insaisissable", (n) => "a filé " + n + " fois"], ["trouves", "Rattrapage de génie", (n) => n + (n > 1 ? " mots devinés" : " mot deviné")], ["justes", "Fin limier", (n) => n + (n > 1 ? " intrus repérés" : " intrus repéré")], ["bravos", "Chouchou du public", (n) => n + (n > 1 ? " bravos" : " bravo")], ["soupcons", "Tête de coupable", (n) => "accusé à tort " + n + " fois"], ["pris", "Grand cœur, petit bluff", (n) => "démasqué " + n + " fois"]];
  const note = (c) => { for (const [k, nom, f] of TITRES) if (S[c][k] > 0 && S[c][k] === best(k)) return nom + " : " + f(S[c][k]); return "Témoin tranquille"; };
  return E.joueurs.map((c) => ({ cle: c, points: E.points[c], note: note(c) })).sort((a, b) => b.points - a.points);
}
