/* Le Grand Quiz de la Digue : règles et calculs, sans affichage (testés par quiz/tests/).
   Le déroulement (minuteurs, écrans) est dans jeu.js. */
import geographie from "./questions/geographie.js"; import histoire from "./questions/histoire.js"; import sciences from "./questions/sciences.js"; import cuisine from "./questions/cuisine.js"; import sport from "./questions/sport.js";
import arts from "./questions/arts.js"; import langue from "./questions/langue.js"; import mer from "./questions/mer.js"; import insolite from "./questions/insolite.js"; import enfants from "./questions/enfants.js";

export const THEMES = [geographie, histoire, sciences, cuisine, sport, arts, langue, mer, insolite, enfants];
export const NIVEAUX = { f: "facile", m: "moyen", c: "corsé" };
export const TYPES = ["choix", "vraifaux", "estimation", "ordre", "intrus"];

/* identifiant stable d'une question : une empreinte de son texte (l'ordre des fichiers peut changer) */
export function empreinte(t) { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); }

export const QUESTIONS = THEMES.flatMap((T) => TYPES.flatMap((type) => T[type].map((l) => {
  const q = { type, niveau: l[0], texte: l[1], theme: T.id, nomTheme: T.nom, icone: T.icone, info: l[l.length - 1] };
  if (type === "choix" || type === "intrus") { q.bonne = l[2]; q.fausses = l.slice(3, 6); }
  else if (type === "vraifaux") q.vrai = l[2];
  else if (type === "estimation") { q.valeur = l[2]; q.unite = l[3]; q.min = l[4]; q.max = l[5]; }
  else q.suite = l[2];
  q.id = empreinte(type + "|" + q.texte + "|" + (q.suite ? q.suite.join() : "")); return q;
})));

export function melanger(l, hasard = Math.random) { const t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(hasard() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; }

/* ================= tirage : pas de répétition d'une soirée à l'autre =================
   vus = liste d'identifiants, du plus ancien au plus récent (gardée par la télé). On sert d'abord ce qui n'a jamais été vu ; quand
   tout l'a été, ce qui l'a été il y a le plus longtemps. Les thèmes tournent, les niveaux suivent la recette demandée. */
export const RECETTES = { doux: ["f", "f", "m"], melange: ["f", "m", "c"], corse: ["m", "c", "c"] };
export function creerTirage({ vus = [], niveau = "melange", hasard = Math.random, questions = QUESTIONS } = {}) {
  const rang = new Map(vus.map((id, i) => [id, i + 1])), recette = RECETTES[niveau] || RECETTES.melange, sortis = [], themes = new Map(); let n = 0;
  function tirer(type, niv) {
    const cherche = niv || recette[n++ % recette.length], pris = new Set(sortis.map((q) => q.id));
    const note = (q) => (rang.get(q.id) || 0) * 1000 + (q.niveau === cherche ? 0 : 300 * (recette.includes(q.niveau) ? 1 : 2)) + (themes.get(q.theme) || 0) * 20 + hasard() * 10;
    let mieux = null, m = Infinity; for (const q of questions) { if (q.type !== type || pris.has(q.id)) continue; const x = note(q); if (x < m) { m = x; mieux = q; } }
    if (!mieux) return null; sortis.push(mieux); themes.set(mieux.theme, (themes.get(mieux.theme) || 0) + 1); return mieux;
  }
  return { tirer, sortis, memoire: () => { const s = new Set(sortis.map((q) => q.id)); return vus.filter((id) => !s.has(id)).concat([...s]).slice(-questions.length); } };
}
/* la question telle qu'on la pose : réponses mélangées ; « bonne » est l'indice de la bonne réponse et ne doit pas partir aux téléphones */
export function poser(q, hasard = Math.random) {
  if (q.type === "ordre") { let m = melanger(q.suite, hasard); if (m.join() === q.suite.join()) m = [m[1], m[0], m[3], m[2]]; return { ...q, choix: m, bonOrdre: q.suite.map((x) => m.indexOf(x)) }; }
  if (!q.fausses) return { ...q }; const choix = melanger([q.bonne, ...q.fausses], hasard); return { ...q, choix, bonne: choix.indexOf(q.bonne) };
}

/* ================= programme d'une soirée ================= */
export const MANCHES = {
  cabines: { nom: "Les quatre cabines", type: "choix", temps: 16, icone: "🚪", regle: "Choisis la bonne cabine. Plus tu es rapide, plus ça rapporte un petit peu." },
  corne: { nom: "La corne de brume", type: "choix", temps: 14, icone: "📯", regle: "Dès que tu sais, buzze ! Les autres parient : va-t-il trouver ?" },
  maree: { nom: "La marée monte", type: "vraifaux", temps: 9, icone: "🌊", regle: "Vrai ou faux, à la chaîne. Enchaîne les bonnes réponses pour gagner plus." },
  phare: { nom: "Le coup de phare", type: "estimation", temps: 24, icone: "🔦", regle: "Donne un nombre. Le plus proche gagne, les autres marquent selon leur place." },
  train: { nom: "Le petit train", type: "ordre", temps: 26, icone: "🚂", regle: "Touche les wagons dans le bon ordre." },
  crabe: { nom: "Le crabe clandestin", type: "intrus", temps: 15, icone: "🦀", regle: "Trois vont ensemble. Le crabe se cache sous le quatrième : trouve l'intrus." },
  criee: { nom: "La criée", type: "choix", temps: 16, icone: "🔔", regle: "Mise avant de voir la question. Bonne réponse, tu gagnes ta mise. Sinon, tu la perds." },
  finale: { nom: "La grande marée", type: "choix", temps: 15, icone: "🏁", regle: "Bonne réponse, tu montes de 2 marches. Tes points donnent ton avance au départ." }
};
const PROGRAMMES = {
  courte: { debut: [["cabines", 4]], milieu: [["maree", 6], ["crabe", 2], ["corne", 3]], fin: [["criee", 1], ["finale", 5]] },
  normale: { debut: [["cabines", 5]], milieu: [["maree", 8], ["phare", 2], ["corne", 4], ["train", 2], ["crabe", 3]], fin: [["criee", 2], ["finale", 6]] },
  longue: { debut: [["cabines", 5]], milieu: [["maree", 8], ["phare", 3], ["corne", 5], ["train", 3], ["crabe", 4], ["cabines", 5], ["maree", 8]], fin: [["criee", 3], ["finale", 6]] }
};
export function programme(duree, hasard = Math.random) { // le milieu change d'ordre à chaque partie ; jamais deux fois la même manche à la suite
  const P = PROGRAMMES[duree] || PROGRAMMES.normale; let m, essais = 0;
  do m = melanger(P.milieu, hasard); while (++essais < 200 && [...P.debut, ...m].some((x, i, l) => i && l[i - 1][0] === x[0]));
  return [...P.debut, ...m, ...P.fin].map(([id, nb]) => ({ id, nb }));
}

/* ================= points ================= */
/* bonus de rapidité : tout le bonus pendant les 1,5 premières secondes, puis il fond jusqu'à zéro à la fin du temps (arrondi à 5) */
export const bonusRapide = (reaction, temps, max = 50) => (reaction == null ? 0 : Math.round(max * Math.min(1, Math.max(0, 1 - (reaction - 1500) / (temps * 1000 - 1500))) / 5) * 5);
export const pointsChoix = (juste, reaction, temps, base = 100) => (juste ? base + bonusRapide(reaction, temps) : 0);
export const pointsVraiFaux = (juste, serie) => (juste ? 40 + 10 * Math.min(4, Math.max(0, serie - 1)) : 0); // série : bonnes réponses d'affilée, celle-ci comprise
export const BUZZ = { juste: 150, faux: -50, pari: 40, repechage: 60 };

/* estimation : reponses = Map(joueur → nombre) ; rang partagé en cas d'égalité ; 150 points pour le plus proche, puis de 100 à 10 */
export function pointsEstimation(reponses, valeur) {
  const l = [...reponses].filter(([, v]) => Number.isFinite(v)).map(([j, v]) => ({ j, v, ecart: Math.abs(v - valeur) })).sort((a, b) => a.ecart - b.ecart), n = l.length;
  l.forEach((x, i) => { x.rang = i && l[i - 1].ecart === x.ecart ? l[i - 1].rang : i + 1; x.points = x.rang === 1 ? 150 : Math.max(10, Math.round((100 * (n - x.rang + 1)) / n / 10) * 10); if (x.ecart === 0) x.points += 50; }); return l;
}
/* ordre : une réponse est une liste d'indices ; 15 points par paire bien rangée (6 paires), 120 + rapidité pour un sans-faute */
export function pointsOrdre(rep, bon, reaction, temps) {
  if (!Array.isArray(rep) || rep.length !== bon.length || new Set(rep).size !== bon.length || rep.some((x) => !bon.includes(x))) return { paires: 0, parfait: false, points: 0 };
  let paires = 0; for (let a = 0; a < bon.length; a++) for (let b = a + 1; b < bon.length; b++) if (rep.indexOf(bon[a]) < rep.indexOf(bon[b])) paires++;
  const parfait = paires === 6; return { paires, parfait, points: parfait ? 120 + bonusRapide(reaction, temps, 30) : paires * 15 };
}

/* criée : on mise une part de sa bourse. La bourse est plafonnée (le premier ne s'envole pas) et le mareyeur fait crédit aux plus pauvres. */
export const MISES = [{ id: 0, nom: "Rien", part: 0 }, { id: 1, nom: "Un peu", part: 0.25 }, { id: 2, nom: "La moitié", part: 0.5 }, { id: 3, nom: "Le paquet", part: 1 }];
export const bourse = (score) => Math.min(400, Math.max(100, Math.floor(score / 20) * 20));
export const montantMise = (score, id) => Math.round((bourse(score) * (MISES[id] || MISES[1]).part) / 5) * 5;
export const gainCriee = (mise, juste) => (mise === 0 ? (juste ? 20 : 0) : juste ? mise : -mise);
export const ajouter = (score, gain) => Math.max(0, score + gain); // on ne descend jamais sous zéro

/* ================= finale : l'escalier de la digue =================
   Les points de la soirée donnent la marche de départ (0 à AVANCE) : le début compte, mais n'importe qui peut encore gagner.
   Bonne réponse : + 2. Le plus rapide des bons : + 1. Ceux que la mer a rattrapés gagnent + 1 de plus (la bouée).
   La mer monte d'une marche par question, à partir de la deuxième. */
export const FINALE = { avance: 5, bonne: 2, rapide: 1, bouee: 1 };
/* niveau de chaque question de la finale et de la dernière criée, selon le réglage de la soirée : « Faciles » reste facile jusqu'au bout */
export const NIVEAUX_FINALE = { doux: ["f", "f", "m", "f", "m", "m"], melange: ["f", "m", "m", "c", "m", "c"], corse: ["m", "c", "m", "c", "c", "c"] };
export const niveauFinale = (niveau, n) => (NIVEAUX_FINALE[niveau] || NIVEAUX_FINALE.melange)[n];
export const niveauCriee = (niveau) => (niveau === "doux" ? "m" : "c");
/* nombre de marches dessinées : le meilleur parcours possible, départage compris, doit tenir dans l'escalier */
export const nbMarches = (questions) => Math.max(18, FINALE.avance + (FINALE.bonne + FINALE.rapide) * questions + 2);
export function marchesDepart(scores) { const max = Math.max(0, ...scores), min = Math.min(...scores); return scores.map((s) => (max <= 0 ? 0 : max === min ? FINALE.avance : Math.round((FINALE.avance * s) / max))); }
export const niveauMer = (question) => Math.max(0, question - 1); // question : 0 pour la première
/* camps : [{ marche, reponses: [{ juste, reaction }] }] (un joueur seul = un camp d'un membre) → [{ gain, juste (0..1), rapide, bouee }] */
export function monter(camps, mer) {
  const r = camps.map((c) => { const bons = c.reponses.filter((x) => x.juste); return { juste: c.reponses.length ? bons.length / c.reponses.length : 0, temps: bons.length ? Math.min(...bons.map((x) => x.reaction ?? Infinity)) : Infinity }; });
  const mieux = Math.min(...r.map((x) => x.temps));
  return r.map((x, i) => { const rapide = x.juste > 0 && Number.isFinite(mieux) && x.temps === mieux, bouee = x.juste >= 0.5 && camps[i].marche < mer; return { juste: x.juste, rapide, bouee, gain: Math.round(FINALE.bonne * x.juste * 2) / 2 + (rapide ? FINALE.rapide : 0) + (bouee ? FINALE.bouee : 0) }; });
}
/* égalité en tête après la finale : une estimation départage ; à écart égal, le plus rapide ; sinon ils partagent la victoire */
export function departager(liste) { // [{ j, ecart, reaction }]
  const l = liste.slice().sort((a, b) => a.ecart - b.ecart || a.reaction - b.reaction); return l.filter((x) => x.ecart === l[0].ecart && x.reaction === l[0].reaction).map((x) => x.j);
}

/* classement du podium : la marche, puis les points gagnés avant la finale (jamais l'ordre d'arrivée dans la salle), puis les points de chacun dans son équipe.
   camps : [{ marche, points, membres: [{ score }] }] → [{ j, c }] */
export const classementFinal = (camps) => camps.slice().sort((a, b) => b.marche - a.marche || b.points - a.points).flatMap((c) => c.membres.slice().sort((a, b) => b.score - a.score).map((j) => ({ j, c })));
/* à plus de huit, la liste à droite du podium est étroite : marches abrégées. Si le quatrième est à égalité avec le troisième,
   le podium est abrégé aussi : le kit reconnaît un ex æquo à ses points écrits pareil */
export const marcheCourte = (classement, i) => classement.length > 8 && (i > 2 || classement[3].c.marche === classement[2].c.marche);

/* ================= équipes ================= */
export const EQUIPES = [{ id: 0, nom: "Les Mouettes", icone: "🕊️", couleur: "#1b6a97" }, { id: 1, nom: "Les Crabes", icone: "🦀", couleur: "#cf2f3b" }, { id: 2, nom: "Les Bulots", icone: "🐚", couleur: "#1f7d4d" }, { id: 3, nom: "Les Méduses", icone: "🪼", couleur: "#8a4b9c" }];
/* répartition au hasard, équipes de tailles égales à un joueur près ; au moins un joueur par équipe */
export function repartir(joueurs, nb, hasard = Math.random) { const n = Math.min(nb, joueurs.length); return new Map(melanger(joueurs, hasard).map((j, i) => [j, i % n])); }
/* score d'une équipe : la moyenne de ses membres, pour qu'une équipe plus nombreuse n'ait pas d'avantage */
export const scoreEquipe = (scores) => (scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0);

/* classement avec ex æquo : [{ cle, points }] → même ordre, rang partagé */
export function classer(l) { const t = l.slice().sort((a, b) => b.points - a.points); t.forEach((x, i) => { x.rang = i && t[i - 1].points === x.points ? t[i - 1].rang : i + 1; }); return t; }
export const pluriel = (n, mot, mots) => n.toLocaleString("fr-FR") + " " + (Math.abs(n) >= 2 ? mots || mot + "s" : mot);
/* un nombre avec son unité : les années s'écrivent sans espace */
export const ecrire = (v, q) => (q.unite ? v.toLocaleString("fr-FR") + (q.unite.startsWith("°") ? " " : " ") + q.unite : String(v));
