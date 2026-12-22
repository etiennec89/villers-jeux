/* Le Dico des menteurs : règles pures (sans DOM, testables avec node --test).
   L'état d'une partie est un objet simple (JSON) : la télé le mémorise et peut reprendre après un rechargement.

   Un tour : écrire → voter → révéler → applaudir → scores.
   - écrire    : chacun propose une fausse réponse ; trop proche de la vraie = refusée (l'auteur en propose une autre),
                 presque la même qu'un ami = l'auteur choisit de changer ou de partager le mensonge
   - voter     : toutes les réponses mélangées, présentées de la même façon ; on ne peut pas voter pour la sienne
   - révéler   : +100 si on a trouvé la vraie, +50 par ami piégé (les co-auteurs d'un même mensonge touchent chacun les points)
   - applaudir : 5 bravos à répartir ; le plus applaudi gagne le prix du plus beau mensonge (+50)
   Le dernier tour compte double. */
import { AMORCES } from "./amorces.js";
export const POINTS = { vraie: 100, piege: 50, prix: 50 };
export const MAX_TEXTE = 80, BRAVOS = 5, MIN_OPTIONS = 5;

/* ================= textes ================= */
export const sansAccents = (s) => String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const VIDES = new Set("un une des le la les l de du d au aux a en et ou qui que qu quand on se s sa son ses il elle est sont c ce ca cela etre pour par dans sur avec tres dit fait faire chose y".split(" "));
export const decouper = (s) => sansAccents(s).split(/[^a-z0-9]+/).filter(Boolean);
/* racine grossière : pluriels et féminins ; suffisant pour repérer deux réponses qui disent la même chose avec les mêmes mots */
const racine = (m) => (m.length > 4 ? m.replace(/(es|s|x|e)$/, "") : m.length > 3 ? m.replace(/[sx]$/, "") : m);
export const motsForts = (s) => { const t = decouper(s), f = t.filter((m) => !VIDES.has(m)); return [...new Set((f.length ? f : t).map(racine))]; };
/* une seule faute de frappe : lettre changée, ajoutée, oubliée, ou deux lettres inversées */
function uneFaute(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
const memeMot = (a, b) => a === b || (a.length > 4 && b.length > 4 && a[0] === b[0] && !/\d/.test(a + b) && uneFaute(a, b)); // poisson et boisson restent différents
const communs = (A, B) => A.filter((a) => B.some((b) => memeMot(a, b))).length;
/* deux réponses qui disent la même chose avec presque les mêmes mots */
export function proches(a, b) {
  const A = motsForts(a), B = motsForts(b); if (!A.length || !B.length) return false;
  return (2 * communs(A, B)) / (A.length + B.length) >= 0.8;
}
/* « cles » : idées de la vraie réponse. "pluie/averse fin/petit" = (pluie ou averse) ET (fin… ou petit…) ; plusieurs
   formulations séparées par « | ». Une clé de 5 lettres ou plus, ou finissant par *, est un début de mot ; une clé plus
   courte est un mot entier (au pluriel ou au féminin près) : « or » ne doit pas reconnaître « oreiller ». */
const cleDans = (c, t) => (c.endsWith("*") || c.length > 4 ? t.some((m) => m.startsWith(c.replace("*", ""))) : t.some((m) => m.startsWith(c) && /^(?:e?s|x|e)?$/.test(m.slice(c.length))));
export function clesPresentes(texte, cles) {
  if (!cles) return false; const t = decouper(texte);
  return cles.split("|").some((f) => f.trim().split(/\s+/).every((g) => g.split("/").some((c) => cleDans(c, t))));
}
export function tropProche(texte, e) {
  if (proches(texte, e.vraie) || clesPresentes(texte, e.cles)) return true;
  const T = motsForts(texte), V = motsForts(e.vraie), n = communs(V, T);
  return n === V.length || (T.length > 1 && communs(T, V) === T.length && T.length >= V.length * 0.6);
}

/* Ce qu'un joueur a tapé, sans ce qui casserait l'affichage : caractères invisibles ou de sens d'écriture, emojis, espaces
   en trop. L'affichage passe ensuite par des nœuds texte (el() du kit), jamais par du HTML. */
export function nettoyer(texte) {
  if (typeof texte !== "string") return "";
  const t = texte.slice(0, 600).normalize("NFC").replace(/[\t\n\r]/g, " ").replace(/\p{Extended_Pictographic}|[\p{C}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u20E3]/gu, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/\s+/g, " ").trim();
  const c = Array.from(t); if (c.length <= MAX_TEXTE) return t;
  const court = c.slice(0, MAX_TEXTE).join(""), mot = court.lastIndexOf(" "); return (c[MAX_TEXTE] !== " " && mot > MAX_TEXTE * 0.6 ? court.slice(0, mot) : court).trim(); // coupé entre deux mots
}
/* Même habit pour tout le monde, vraie réponse comprise : on ne doit rien deviner à la forme. */
export function habiller(texte, definition) {
  let t = nettoyer(texte).replace(/(?:\s*[:;=]-?[()]+)+$/, "").replace(/^[\s"«“'’(\-–—*.,:;!?…]+|[\s"»”(\-–—*.,:;!?…]+$/gu, "");
  const lettres = t.replace(/[^\p{L}]/gu, ""); if (lettres.length > 3 && lettres.replace(/[^\p{Lu}]/gu, "").length > lettres.length * 0.6) t = t.toLowerCase();
  t = t.replace(/[’`´]/g, "'").replace(/^(?:(?:je (?:crois|pense) que )?(?:c'est|ca veut dire|ça veut dire|cela veut dire|se dit)(?: quand on)?|définition) *:? +/iu, "");
  if (definition) t = t.replace(/^(?:(?:une?|des|les?|la) |l')(?=\p{L}{2})/iu, "");
  t = t.replace(/ *([,.;:!?])\1* */g, (x, p) => (p === "," || p === "." ? p + " " : " " + p + " ")).replace(/(\d)([,.]) (\d)/g, "$1$2$3").replace(/'/g, "’").replace(/\s+/g, " ").trim();
  for (const [a, b, fin] of [["«", "»", " »"], ["(", ")", ")"], ["“", "”", "”"]]) if (t.split(a).length > t.split(b).length) t += fin; // le nettoyage du bout a pu emporter la fermeture
  return t ? t[0].toUpperCase() + t.slice(1) + "." : "";
}
/* phrase restée en l'air : un début de « Panne d'idée ? » jamais complété, ou un petit mot qui attend la suite */
const DEBUTS = new Set(Object.values(AMORCES).flat().map((a) => decouper(a).join(" ")));
export const enSuspens = (texte) => { const t = nettoyer(texte); return DEBUTS.has(decouper(t).join(" ")) || /(?:^|[\s'’])(?:de|du|des|à|au|aux|que|et|[ldn]['’])$/iu.test(t); };
export const valable = (texte) => (nettoyer(texte).match(/[\p{L}\d]/gu) || []).length >= 2;

/* ================= tirage ================= */
export function melanger(l, alea = Math.random) { const t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; }
/* « n » entrées, thèmes en alternance, les jamais vues d'abord */
export function tirer(entrees, n, { theme = "tout", vus = [], alea = Math.random } = {}) {
  const deja = new Map(vus.map((id, i) => [id, i])), cats = melanger([...new Set(entrees.map((e) => e.cat))], alea).filter((c) => theme === "tout" || c === theme);
  const piles = cats.map((c) => melanger(entrees.filter((e) => e.cat === c), alea).sort((a, b) => (deja.has(a.id) ? 1 + deja.get(a.id) : 0) - (deja.has(b.id) ? 1 + deja.get(b.id) : 0)));
  const r = []; for (let i = 0; r.length < n && piles.some((p) => p.length); i++) { const e = piles[i % piles.length].shift(); if (e) r.push(e); }
  return r;
}

/* ================= partie ================= */
export function creerPartie(cles, entrees) {
  const p = { joueurs: cles.slice(), tours: entrees.map((e) => e.id), i: 0, phase: "annonce", scores: {}, stats: {} };
  for (const c of cles) { p.scores[c] = 0; p.stats[c] = { vraies: 0, pieges: 0, pieds: 0, bravos: 0, prix: 0 }; } // pieds : fois où il a mis les pieds dans un piège
  viderTour(p); return p;
}
function viderTour(p) { p.textes = {}; p.brouillons = {}; p.options = []; p.votes = {}; p.bravos = {}; p.gains = {}; p.laureats = []; }
export const dernier = (p) => p.i === p.tours.length - 1;
export const facteur = (p) => (dernier(p) && p.tours.length > 1 ? 2 : 1);
const estDefinition = (e) => !e.trou;

/* réponse envoyée : "ok" | "vide" | "suspens" (phrase pas finie) | "proche" (de la vraie : refusée) | "doublon" (presque comme un ami : à garder ou à changer) */
export function proposer(p, e, cle, texte, garder = false) {
  if (p.phase !== "ecrire" || !p.joueurs.includes(cle)) return null;
  delete p.textes[cle]; const t = nettoyer(texte); p.brouillons[cle] = t;
  if (!valable(t) || !habiller(t, estDefinition(e))) return "vide";
  if (enSuspens(t)) return "suspens";
  if (tropProche(t, e)) { p.brouillons[cle] = ""; return "proche"; }
  if (!garder && Object.keys(p.textes).some((c) => proches(p.textes[c], t))) return "doublon";
  p.textes[cle] = t; return "ok";
}
export function brouillon(p, cle, texte) { if (p.phase === "ecrire" && p.joueurs.includes(cle) && !p.textes[cle]) p.brouillons[cle] = nettoyer(texte); }
export function modifier(p, cle) { if (p.phase !== "ecrire" || !p.textes[cle]) return false; p.brouillons[cle] = p.textes[cle]; delete p.textes[cle]; return true; }
export const aEcrit = (p, cle) => !!p.textes[cle];

/* fin de l'écriture : brouillons récupérés, doublons fusionnés, leurres ajoutés pour les petits groupes, le tout mélangé */
export function preparerVote(p, e, alea = Math.random) {
  for (const c of p.joueurs) if (!p.textes[c] && valable(p.brouillons[c] || "") && !enSuspens(p.brouillons[c]) && habiller(p.brouillons[c], estDefinition(e)) && !tropProche(p.brouillons[c], e)) p.textes[c] = p.brouillons[c];
  const o = []; const option = (genre, texte, auteurs) => ({ genre, texte: habiller(texte, estDefinition(e)), auteurs, votes: [], bravos: 0 });
  for (const c of p.joueurs) { if (!p.textes[c]) continue; const x = o.find((y) => proches(y.texte, p.textes[c])); if (x) x.auteurs.push(c); else o.push(option("mensonge", p.textes[c], [c])); }
  for (const l of melanger(e.leurres, alea)) if (o.length + 1 < MIN_OPTIONS && !o.some((y) => proches(y.texte, l))) o.push(option("leurre", l, []));
  o.push(option("vraie", e.vraie, []));
  p.options = melanger(o, alea); p.phase = "voter"; return p.options;
}
/* ce qu'un téléphone peut voir pendant le vote : jamais le genre ni l'auteur, et sans sa propre réponse */
export const choixPour = (p, cle) => p.options.map((o, i) => ({ i, texte: o.texte, mien: o.auteurs.includes(cle) })).filter((o) => !o.mien).map(({ i, texte }) => ({ i, texte }));
export function voter(p, cle, i) {
  if (p.phase !== "voter" || !p.joueurs.includes(cle) || !Number.isInteger(i) || !p.options[i] || p.options[i].auteurs.includes(cle)) return false;
  p.votes[cle] = i; return true;
}

/* dépouillement : points du tour et ordre de la révélation */
export function depouiller(p) {
  const f = facteur(p); p.phase = "reveler"; p.gains = Object.fromEntries(p.joueurs.map((c) => [c, 0]));
  p.options.forEach((o, i) => { o.votes = p.joueurs.filter((c) => p.votes[c] === i); });
  const gagner = (c, n) => { p.gains[c] += n * f; p.scores[c] += n * f; };
  for (const o of p.options) {
    if (o.genre === "vraie") for (const c of o.votes) { gagner(c, POINTS.vraie); p.stats[c].vraies++; }
    else { for (const c of o.votes) p.stats[c].pieds++; for (const a of o.auteurs) { gagner(a, POINTS.piege * o.votes.length); p.stats[a].pieges += o.votes.length; } }
  }
  return etapes(p);
}
/* étapes de la révélation : les ratés ensemble, les pièges du plus petit au plus gros (au plus « max » un par un), la vraie à la fin */
export function etapes(p, max = 5) {
  const l = p.options.map((o, i) => ({ i, n: o.votes.length, vraie: o.genre === "vraie" })), faux = l.filter((x) => !x.vraie), r = [];
  const rates = faux.filter((x) => !x.n).map((x) => x.i), pieges = faux.filter((x) => x.n).sort((a, b) => a.n - b.n || a.i - b.i).map((x) => x.i);
  if (rates.length) r.push({ type: "rates", l: rates });
  const petits = pieges.splice(0, Math.max(0, pieges.length - max)); if (petits.length) r.push({ type: "petits", l: petits });
  for (const i of pieges) r.push({ type: "piege", l: [i] });
  r.push({ type: "vraie", l: l.filter((x) => x.vraie).map((x) => x.i) }); return r;
}

/* ================= applaudissements ================= */
export const mensonges = (p) => p.options.map((o, i) => ({ ...o, i })).filter((o) => o.genre === "mensonge");
export const bravosRestants = (p, cle) => BRAVOS - Object.values(p.bravos[cle] || {}).reduce((a, b) => a + b, 0);
export const peutApplaudir = (p, cle) => mensonges(p).some((o) => !o.auteurs.includes(cle));
export function applaudir(p, cle, i) {
  const o = Number.isInteger(i) && p.options[i];
  if (p.phase !== "applaudir" || !p.joueurs.includes(cle) || !o || o.genre !== "mensonge" || o.auteurs.includes(cle) || bravosRestants(p, cle) <= 0) return false;
  const b = p.bravos[cle] || (p.bravos[cle] = {}); b[i] = (b[i] || 0) + 1; o.bravos++; for (const a of o.auteurs) p.stats[a].bravos++; return true;
}
/* prix du plus beau mensonge : le plus applaudi ; à égalité, le prix est partagé (points entiers pour chacun) */
export function remettrePrix(p) {
  const l = mensonges(p), m = Math.max(0, ...l.map((o) => o.bravos)); p.laureats = m ? l.filter((o) => o.bravos === m).map((o) => o.i) : [];
  for (const i of p.laureats) for (const a of p.options[i].auteurs) { const n = POINTS.prix * facteur(p); p.gains[a] += n; p.scores[a] += n; p.stats[a].prix++; }
  p.phase = "prix"; return p.laureats;
}

/* ce que dit Maître Bobard au tableau des scores : jamais « X mène » si personne n'a de points ou s'ils sont plusieurs en tête */
export function meneurs(p) { const m = Math.max(0, ...p.joueurs.map((c) => p.scores[c])); return m ? p.joueurs.filter((c) => p.scores[c] === m) : []; }

/* tour suivant ; false si la partie est finie */
export function suivant(p) { if (dernier(p)) { p.phase = "fin"; return false; } p.i++; viderTour(p); p.phase = "annonce"; return true; }

/* ================= fin ================= */
export const classement = (p) => p.joueurs.slice().sort((a, b) => p.scores[b] - p.scores[a] || p.stats[b].prix - p.stats[a].prix || p.stats[b].pieges - p.stats[a].pieges);
/* un titre pour chacun : d'abord les records (partagés en cas d'égalité), puis une mention sympathique */
const RECORDS = [
  ["pieges", (n) => "Fabrique à bobards : " + n + (n > 1 ? " amis piégés" : " ami piégé")],
  ["vraies", (n) => "Détecteur de mensonges : " + n + (n > 1 ? " vérités trouvées" : " vérité trouvée")],
  ["bravos", (n) => "Chouchou du public : " + n + (n > 1 ? " bravos" : " bravo")],
  ["pieds", (n) => "Cœur confiant : " + n + (n > 1 ? " bobards gobés" : " bobard gobé") + " avec le sourire"]
];
const MENTIONS = ["Bluff en apprentissage", "Baratin de compagnie", "Trop honnête pour ce jeu", "Légende du dimanche", "Bluff tout en discrétion", "Poète de la définition", "Agent double du dictionnaire", "Réserve d’histoires de marins", "Témoin peu fiable", "Académie de comptoir", "Spécialiste de l’à-peu-près", "Philosophe des Planches", "Fabrique de vocabulaire", "Moustache d’honneur du Dico", "Amour secret de la vérité", "Virgule de haute précision"]; // valables pour une femme comme pour un homme
export function titres(p) {
  const t = {}, libre = () => p.joueurs.filter((c) => !t[c]);
  for (const [k, f] of RECORDS) { const l = libre(), m = Math.max(0, ...p.joueurs.map((c) => p.stats[c][k])); if (m) for (const c of l) if (p.stats[c][k] === m) t[c] = f(m); }
  libre().forEach((c, i) => { t[c] = MENTIONS[i % MENTIONS.length]; }); return t;
}
export function titreFinal(p, nom) {
  const l = classement(p), m = l.length ? p.scores[l[0]] : 0, g = l.filter((c) => p.scores[c] === m).map(nom);
  if (!m) return "Que des gens honnêtes !";
  return g.length <= 3 ? (g.length > 1 ? g.slice(0, -1).join(", ") + " et " : "") + g[g.length - 1] + ", as du mensonge !" : "Bande de menteurs !";
}
