/* Les Mariés : les règles, sans écran ni réseau (testées par tests/regles.test.js).
   Une partie P est un objet JSON simple, mémorisé tel quel et repris si la télé est rechargée.
   P.reponses (les vedettes) et P.paris (les invités) sont secrets jusqu'à la révélation : jeu.js ne les renvoie qu'à leur auteur.

   Une manche : les deux vedettes répondent en secret pendant que les invités parient (d'accord ou pas, et quelle réponse).
     deux   « Qui de vous deux… ? »  d'accord si les deux désignent la même personne
     choix  question sur une vedette : elle répond pour elle, l'autre devine ; la « vérité » est la réponse de la vedette concernée
     libre  les deux écrivent ; identique au mot près = d'accord, sinon le public juge
   La dernière question compte double pour les invités. */
import { QUESTIONS } from "./questions.js";

export const POINTS = { accord: 100, deux: 50, choix: 100, jury: 50, serie: 25 };
export const MAX_REPONSE = 40, MAX_MOT = 140, MANQUES_MAX = 3;

/* ---------- textes ---------- */
const voyelle = (t) => /^([aeiouàâäéèêëîïôöûüœæh]|y(?![aeiouéèê]))/i.test(t); // « d’Yves », mais « de Yann »
/* {s}, {a}, {b} deviennent des prénoms ; « de {s} » → « d’Alix », « que {s} » → « qu’Alix » */
export const remplir = (texte, noms) => texte.replace(/(?:\b(de|que) )?\{(\w)\}/g, (_, m, k) => (!m ? "" : voyelle(noms[k]) ? (m === "de" ? "d’" : "qu’") : m + " ") + noms[k]); // en une passe : un prénom « {b} » reste tel quel
/* espaces insécables : ni « seul en fin de ligne, ni ? tout seul au début de la suivante */
export const insecable = (t) => t.replace(/« /g, "«\u00a0").replace(/ ([»?!:;%])/g, "\u00a0$1");
const maj = (t) => t[0].toUpperCase() + t.slice(1);
const nomsDe = (P, q, nom) => ({ a: nom(P.duo[0]), b: nom(P.duo[1]), s: nom(q.sujet || P.duo[0]) });
export const phrase = (P, q, nom) => insecable((q.genre === "deux" ? "Qui de vous deux " + q.texte : maj(remplir(q.texte, nomsDe(P, q, nom)))) + " ?");
/* texte écrit sur un téléphone : une ligne, sans caractères invisibles ni accents empilés à l'infini */
export const nettoyer = (t, max) => Array.from(String(t == null ? "" : t).normalize("NFC").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\u3164\ufeff]/g, " ").replace(/\s+/g, " ").trim()).slice(0, max).join("").trim();
const VIDES = new Set(["le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "a", "au", "aux", "en", "son", "sa", "ses", "mon", "ma", "mes", "notre", "nos", "c", "est"]);
/* « La tarte aux pommes ! » et « tarte pommes » : la même réponse (accents, articles, pluriels et ponctuation ignorés) */
export const plat = (t) => { const l = String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").split(/[^a-z0-9]+/).filter(Boolean), u = l.filter((x) => !VIDES.has(x)); return (u.length ? u : l).map((x) => (x.length > 3 ? x.replace(/[sx]$/, "") : x)).join(" ") || String(t).trim(); };

/* ---------- tirage ---------- */
export const melanger = (l, h = Math.random) => { const r = l.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(h() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };
const CYCLE = ["deux", "choix", "deux", "libre", "choix", "deux"];
/* o = { joueurs, duo: [cle, cle], n, couple: true | false, vus: [ids], hasard } */
export function creerPartie(o) {
  const h = o.hasard || Math.random, age = new Map((o.vus || []).map((id, i) => [id, i + 1]));
  const piles = {}; for (const g of ["deux", "choix", "libre"]) piles[g] = melanger(QUESTIONS.filter((q) => q.genre === g && (o.couple || !q.couple)), h).sort((x, y) => (age.get(x.id) || 0) - (age.get(y.id) || 0)); // jamais vues d'abord
  let s = h() < 0.5 ? 0 : 1; const tirer = (g) => { const q = { ...piles[g].shift() }; if (g !== "deux") { q.sujet = o.duo[s]; s = 1 - s; } return q; }; // on parle des deux vedettes à tour de rôle
  const questions = Array.from({ length: o.n }, (_, i) => tirer(i === o.n - 1 ? "deux" : CYCLE[i % CYCLE.length])), reserve = Array.from({ length: 6 }, (_, i) => tirer(CYCLE[i % CYCLE.length]));
  return { joueurs: o.joueurs.slice(), duo: o.duo.slice(), couple: !!o.couple, questions, reserve, i: 0, phase: "annonce", reponses: {}, paris: {}, jury: {}, resultat: null, bilan: [], manques: 0, mots: {},
    scores: Object.fromEntries(o.joueurs.map((c) => [c, 0])), stats: Object.fromEntries(o.joueurs.map((c) => [c, { justes: 0, paris: 0, oui: 0, trouve: 0, serie: 0, record: 0, seul: 0 }])) };
}
export const question = (P) => P.questions[P.i];
export const derniere = (P) => P.i >= P.questions.length - 1;
export const vedette = (P, c) => P.duo.includes(c);
export const invites = (P) => P.joueurs.filter((c) => !vedette(P, c));
export function passer(P) { const q = P.reserve.shift(); if (!q) return false; P.questions[P.i] = q; vider(P); return true; }
export function suivante(P) { P.i++; vider(P); }
function vider(P) { P.reponses = {}; P.paris = {}; P.jury = {}; P.resultat = null; }
/* deux vedettes tirées au sort */
export const duoAuHasard = (cles, h = Math.random) => melanger(cles, h).slice(0, 2);

/* ---------- réponses et paris ---------- */
export const reponseValable = (P, r) => { const q = question(P); return q.genre === "deux" ? P.duo.includes(r) : q.genre === "choix" ? Number.isInteger(r) && r >= 0 && r < q.choix.length : typeof r === "string" && !!nettoyer(r, MAX_REPONSE); };
export function repondre(P, c, r) { if (!vedette(P, c) || !reponseValable(P, r)) return false; P.reponses[c] = question(P).genre === "libre" ? nettoyer(r, MAX_REPONSE) : r; return true; }
/* p = { accord: true | false } et / ou { rep } */
export function parier(P, c, p) {
  if (vedette(P, c) || !P.joueurs.includes(c) || !p) return false; const x = P.paris[c] || {}; let ok = false;
  if (typeof p.accord === "boolean") { x.accord = p.accord; ok = true; }
  if (question(P).genre !== "libre" && p.rep !== undefined && reponseValable(P, p.rep)) { x.rep = p.rep; ok = true; }
  if (ok) P.paris[c] = x; return ok;
}
export const aFini = (P, c) => (vedette(P, c) ? P.reponses[c] !== undefined : !!P.paris[c] && P.paris[c].accord !== undefined && (question(P).genre === "libre" || P.paris[c].rep !== undefined));
const lesDeux = (P) => P.duo.every((c) => P.reponses[c] !== undefined);
const pareil = (P) => { const [x, y] = P.duo.map((c) => P.reponses[c]); return question(P).genre === "libre" ? plat(x) === plat(y) : x === y; };
/* réponses libres différentes à la lettre : c'est au public de dire si elles se valent */
export const besoinJury = (P) => question(P).genre === "libre" && lesDeux(P) && !pareil(P);
export function juger(P, c, oui) { if (vedette(P, c) || !P.joueurs.includes(c) || typeof oui !== "boolean") return false; P.jury[c] = oui; return true; }

/* ---------- révélation ---------- */
export function reveler(P) {
  const q = question(P), complet = lesDeux(P), double = derniere(P) ? 2 : 1, gains = Object.fromEntries(P.joueurs.map((c) => [c, 0])), justes = [], trouve = [];
  if (!complet) { // une vedette n'a pas répondu : question blanche, rien n'est compté
    P.manques++; return (P.resultat = { complet, accord: null, gains, justes, trouve, absents: P.duo.filter((c) => P.reponses[c] === undefined) });
  }
  P.manques = 0; const voix = Object.values(P.jury), oui = voix.filter(Boolean).length, jury = besoinJury(P) ? { oui, non: voix.length - oui } : null;
  const accord = jury ? voix.length > 0 && jury.oui >= jury.non : pareil(P); // égalité du public : on fait plaisir au duo
  const verite = q.genre === "choix" ? P.reponses[q.sujet] : q.genre === "deux" && accord ? P.reponses[P.duo[0]] : null;
  for (const c of invites(P)) {
    const p = P.paris[c], s = P.stats[c]; let g = 0;
    if (p && p.accord !== undefined) { s.paris++; if (p.accord) s.oui++; if (p.accord === accord) { justes.push(c); s.justes++; s.serie++; s.record = Math.max(s.record, s.serie); g += POINTS.accord + POINTS.serie * Math.min(3, s.serie - 1); } else s.serie = 0; }
    if (p && verite !== null && p.rep === verite) { trouve.push(c); s.trouve++; g += POINTS[q.genre]; }
    if (jury && P.jury[c] === accord) g += POINTS.jury;
    gains[c] = g * double; P.scores[c] += gains[c];
  }
  if (justes.length === 1 && invites(P).length > 2) P.stats[justes[0]].seul++;
  P.bilan.push({ q, reponses: P.duo.map((c) => P.reponses[c]), accord });
  return (P.resultat = { complet, accord, verite, jury, gains, justes, trouve, double: double > 1 });
}

/* ---------- complicité ---------- */
/* de 0 à 100 ; null tant que rien n'est joué */
export const complicite = (P) => (P.bilan.length ? Math.round(100 * P.bilan.filter((b) => b.accord).length / P.bilan.length) : null);
export function verdict(P) {
  const x = complicite(P); if (x == null) return { titre: "Duo mystère", texte: "Aucune réponse : le secret reste entier." };
  return x >= 85 ? { titre: "Une seule tête pour deux", texte: "L’un commence la phrase, l’autre la termine." } : x >= 60 ? { titre: "Duo très complice", texte: "Un regard, et tout est dit. Ou presque." } :
    x >= 35 ? { titre: "Duo complémentaire", texte: "Deux avis valent mieux qu’un." } : { titre: "Duo plein de surprises", texte: "Encore mille choses à se raconter : quelle chance !" };
}

/* ---------- album : « ce soir, on a appris que… » ---------- */
export const souvenir = (P, b, nom) => insecable(raconter(P, b, nom));
function raconter(P, b, nom) {
  const q = b.q, [x, y] = b.reponses, [a, z] = P.duo;
  if (q.genre === "deux") return b.accord ? "c’est " + nom(x) + " qui " + q.texte + "." : (x === a && y === z ? "tout le monde veut le titre : " : x === z && y === a ? "chacun montre l’autre du doigt : " : "le mystère reste entier : ") + "qui " + q.texte + " ?";
  const debut = remplir(q.texte, nomsDe(P, q, nom)), autre = q.sujet === a ? z : a;
  if (q.genre === "choix") return debut + ", c’est « " + sansGuillemets(q.choix[b.reponses[P.duo.indexOf(q.sujet)]]) + " »" + (b.accord ? ", et " + nom(autre) + " le savait." : ", et " + nom(autre) + " l’apprend ce soir.");
  return debut + ", c’est « " + x + " »" + (!b.accord ? " ou « " + y + " », selon la personne à qui on demande." : plat(x) === plat(y) ? "." : ", alias « " + y + " » : le public a tranché.");
}
const sansGuillemets = (t) => (/«/.test(t) ? t.replace(/[«»]/g, "").replace(/ ,/g, ",").replace(/\s+/g, " ").trim() : t[0].toLowerCase() + t.slice(1));
/* les meilleurs moments, dans l'ordre de la soirée : on garde de la variété (accords et désaccords) */
export function album(P, nom, max = 6) {
  const note = (b, i) => (b.accord ? 1 : 0) + (b.q.genre === "deux" ? 0 : 1.2) + i * 0.01, garde = P.bilan.map((b, i) => ({ b, i, n: note(b, i) })).sort((x, y) => y.n - x.n), pris = [], reste = [];
  for (const x of garde) (pris.filter((p) => p.b.accord === x.b.accord).length < Math.ceil(max / 2) ? pris : reste).push(x);
  return [...pris, ...reste].slice(0, max).sort((x, y) => x.i - y.i).map(({ b }) => ({ texte: souvenir(P, b, nom), accord: b.accord, genre: b.q.genre }));
}

/* ---------- classement des invités, titres, bouquet ---------- */
export const classement = (P) => invites(P).sort((x, y) => P.scores[y] - P.scores[x] || P.stats[y].justes - P.stats[x].justes || P.joueurs.indexOf(x) - P.joueurs.indexOf(y));
export const rang = (P, c) => 1 + invites(P).filter((x) => P.scores[x] > P.scores[c]).length;
const TITRES = [
  ["Témoin en or", (s) => s.justes, 2], ["Lit dans les pensées", (s) => s.trouve, 2], ["Flair en série", (s) => s.record, 2], ["Seul contre tous", (s) => s.seul, 1],
  ["Cœur optimiste", (s) => s.oui, 2], ["Esprit prudent", (s) => s.paris - s.oui, 2]
];
const AUTRES = ["Première place au buffet", "Riz lancé avec grâce", "Applaudissements d’honneur", "Garde officielle des alliances", "Meilleure place du banc", "Mouchoir toujours prêt", "Pas de danse inoubliable", "Photo de groupe réussie",
  "Lancer de pétales élégant", "Tête de la chenille", "Voix d’or du refrain", "Garde des dragées", "Spécialiste du dernier rang", "Discours en réserve", "Double part de dessert", "Bouquet attrapé en rêve", "Rire le plus communicatif", "Meilleur soutien moral", "Pilier de la terrasse", "Regard très perspicace", "Amitié des mouettes", "Danse sous la pluie", "Cloche de bronze", "Ruban bien noué"];
/* un titre différent pour chacun tant que la liste suffit */
export function titres(P) {
  const l = classement(P), T = {};
  for (const [t, f, min] of TITRES) { const c = l.filter((x) => !T[x] && f(P.stats[x]) >= min).sort((x, y) => f(P.stats[y]) - f(P.stats[x]))[0]; if (c) T[c] = t; }
  let k = 0; l.forEach((c) => { if (!T[c]) T[c] = AUTRES[k++ % AUTRES.length]; }); return T;
}

/* ---------- livre d'or ---------- */
export function ecrireMot(P, c, t) { const x = nettoyer(t, MAX_MOT); if (!P.joueurs.includes(c) || !x) return false; P.mots[c] = x; return true; }
