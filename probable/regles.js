/* Le plus probable : les règles, sans écran ni réseau (testées par tests/regles.test.js).
   Une partie P est un objet JSON simple : elle est mémorisée telle quelle, et reprise si la télé est rechargée.
   P.votes et P.paris sont secrets jusqu'au dépouillement : jeu.js ne les envoie à personne d'autre que leur auteur. */
import { QUESTIONS, POUR_LES_MARIES, DUEL_DES_MARIES } from "./questions.js";

export const POINTS = { majorite: 100, partage: 50, unanime: 50, pari: 50, presque: 25 };
export const MAX_IDEE = 90, MAX_IDEES = 5, GRANDE_SALLE = 8; // à partir de 8 votants, se tromper d'une voix rapporte encore un peu

/* ---------- textes ---------- */
const H_ASPIRE = /^(haï|hach|hal(?!l)|hant|happ|harangu|harc|harpon|hack|hard|hasard|hât|hauss|hél|hériss|heurt|hiss|hoch|hoqu|huer|hulul|humer|hurl)/i; // « de hurler », mais « d’habiter »
export const elider = (t) => (/^(?!y[aeiou])[aeiouyàâäéèêëîïôöûüœæ]/i.test(t) || (/^h/i.test(t) && !H_ASPIRE.test(t)));
/* « de » ou « d’ » devant le texte */
export const de = (t) => (elider(t) ? "d’" : "de ") + t;
export const phrase = (q) => (q.duel ? "Qui des deux est le plus susceptible " : "Qui est le plus susceptible ") + de(q.texte) + " ?";

const plat = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/* une question écrite sur un téléphone : on accepte la phrase entière comme la fin seule ; "" si elle est inutilisable */
export function nettoyerIdee(t) {
  let x = String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/\s+/g, " ").trim().replace(/'/g, "’"); // ni caractères invisibles, ni piles d'accents qui débordent
  x = x.replace(/^qui\s+(des deux\s+)?(est|serait|sera)\s+(la |le )?plus\s+(susceptible|capable|probable)\s*/i, "").replace(/^(…|\.\.\.)\s*/, "").replace(/^(de\s+|d’\s*)/i, "").replace(/[\s?!.…]+$/, "").trim();
  if (Array.from(x).length > MAX_IDEE) x = Array.from(x).slice(0, MAX_IDEE).join("").trim();
  return /\p{L}.*\p{L}.*\p{L}/u.test(x) ? x[0].toLowerCase() + x.slice(1) : "";
}

/* ---------- tirage ---------- */
export const melanger = (l, h = Math.random) => { const r = l.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(h() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; } return r; };
/* des questions encore jamais vues d'abord, puis les plus anciennes ; en « mélange », les thèmes se relaient */
function choisir(n, theme, vus, h) {
  const age = new Map(vus.map((id, i) => [id, i + 1])), trier = (l) => melanger(l, h).sort((a, b) => (age.get(a.id) || 0) - (age.get(b.id) || 0));
  if (theme && theme !== "tout") return trier(QUESTIONS.filter((q) => q.cat === theme)).slice(0, n);
  const piles = melanger([...new Set(QUESTIONS.map((q) => q.cat))], h).map((c) => trier(QUESTIONS.filter((q) => q.cat === c))), r = [];
  for (let k = 0; r.length < n && piles.some((p) => p.length); k++) { const q = piles[k % piles.length].shift(); if (q) r.push(q); }
  return r;
}
/* o = { theme, duels: "jamais" | "parfois" | "toujours", vus, hasard, couple: "A et B" | "", maries: [cle, cle] | null } */
export function creerPartie(joueurs, n, o = {}) {
  const h = o.hasard || Math.random, tout = choisir(n + 8, o.theme, o.vus || [], h), manches = tout.slice(0, n).map((q) => ({ ...q, duel: null })), reserve = tout.slice(n);
  if (o.couple && (!o.theme || o.theme === "tout" || o.theme === "mariage")) { // un clin d'œil aux mariés, jamais en ouverture
    const l = melanger(POUR_LES_MARIES, h), nb = o.theme === "mariage" ? 2 : 1;
    for (let k = 0; k < nb && n > 2; k++) { const i = Math.min(n - 1, 1 + Math.floor(n * (k + 0.5) / nb)); manches[i] = { ...l[k], texte: l[k].texte.replaceAll("{couple}", o.couple), duel: null }; }
  }
  const S = Object.fromEntries(joueurs.map((c) => [c, 0])); let dernier = [];
  manches.forEach((m, i) => { // les duels tournent : on appelle d'abord ceux qui sont passés le moins souvent
    if (!(o.duels === "toujours" || (o.duels === "parfois" && i % 3 === 2)) || joueurs.length < 2) return;
    const l = melanger(joueurs, h).sort((a, b) => S[a] - S[b] || dernier.includes(a) - dernier.includes(b)); m.duel = dernier = l.slice(0, 2); m.duel.forEach((c) => S[c]++);
  });
  if (o.maries && o.maries.length === 2 && o.maries.every((c) => joueurs.includes(c)) && o.duels !== "jamais") {
    const i = manches.findLastIndex((m) => m.duel); if (i >= 0) manches[i] = { ...melanger(DUEL_DES_MARIES, h)[0], duel: o.maries.slice(), maries: true };
  }
  return { joueurs: joueurs.slice(), manches, reserve, i: 0, phase: "annonce", votes: {}, paris: {}, idees: [], textes: [], resultat: null,
    scores: Object.fromEntries(joueurs.map((c) => [c, 0])), stats: Object.fromEntries(joueurs.map((c) => [c, { voix: 0, majorite: 0, manches: 0, paris: 0, soi: 0, duels: 0, idees: 0, cibles: {}, elus: [] }])) };
}
export const question = (P) => P.manches[P.i];
export const derniere = (P) => P.i >= P.manches.length - 1;
export const candidats = (P) => question(P).duel || P.joueurs;

/* ---------- questions de la salle ---------- */
/* renvoie "ok", "vide", "deja" ou "trop" */
export function proposer(P, c, t) {
  const x = nettoyerIdee(t); if (!x) return "vide"; const s = P.stats[c]; if (!s) return "vide";
  const p = plat(x); if (P.textes.includes(p) || P.manches.some((m) => plat(m.texte) === p)) return "deja";
  if (s.idees >= MAX_IDEES) return "trop";
  s.idees++; P.textes.push(p); P.idees.push({ par: c, texte: x }); return "ok";
}
/* idées restées dans la boîte à la fin d'une partie : elles passent dans la suivante, si leur auteur joue encore */
export function reporterIdees(P, idees) { for (const x of idees || []) if (P.joueurs.includes(x.par)) proposer(P, x.par, x.texte); }
/* reprise après un rechargement de la télé : des joueurs ont pu être retirés de la salle entre-temps */
export function garderJoueurs(P, restent) {
  const ok = (c) => restent.includes(c); if (P.joueurs.every(ok)) return P;
  const duel = question(P).duel; if (P.resultat && [...P.resultat.tops, ...P.resultat.devins, ...P.resultat.majorite, ...(duel || [])].some((c) => !ok(c))) P.resultat = null; // points déjà donnés : on passe à la suite
  P.joueurs = P.joueurs.filter(ok); P.idees = P.idees.filter((x) => ok(x.par)); P.manches.forEach((m) => { if (m.duel && !m.duel.every(ok)) { m.duel = null; m.maries = false; } });
  if (duel && !question(P).duel) { P.votes = {}; P.paris = {}; } // le duel devient une question pour tout le monde
  P.votes = Object.fromEntries(Object.entries(P.votes).filter(([c, pour]) => ok(c) && ok(pour))); P.paris = Object.fromEntries(Object.entries(P.paris).filter(([c]) => ok(c)));
  return P;
}
/* une question de la salle passe devant les autres ; chacun son tour, et on ne dit pas qui l'a écrite */
export function ouvrirManche(P) {
  const m = question(P); P.votes = {}; P.paris = {}; P.resultat = null;
  if (P.idees.length && !m.maries && m.cat !== "maison") {
    const faites = {}; P.manches.slice(0, P.i).forEach((x) => { if (x.par) faites[x.par] = (faites[x.par] || 0) + 1; });
    const k = P.idees.reduce((b, x, i) => ((faites[x.par] || 0) < (faites[P.idees[b].par] || 0) ? i : b), 0), [idee] = P.idees.splice(k, 1);
    P.manches[P.i] = { id: "maison" + P.i, cat: "maison", texte: idee.texte, titre: "Prix spécial de la salle n° " + (P.manches.slice(0, P.i).filter((x) => x.cat === "maison").length + 1), par: idee.par, duel: m.duel };
  }
  return question(P);
}
/* la question ne plaît pas : on la remplace sans la compter */
export function passer(P) { const m = question(P), q = P.reserve.shift(); if (!q) return false; P.manches[P.i] = { ...q, duel: m.duel }; P.votes = {}; P.paris = {}; return true; }

/* ---------- vote ---------- */
export function voter(P, c, pour) { if (!P.joueurs.includes(c) || !candidats(P).includes(pour)) return false; P.votes[c] = pour; return true; }
export function parier(P, c, n) { if (question(P).duel || !P.joueurs.includes(c) || !Number.isInteger(n) || n < 0 || n > P.joueurs.length) return false; P.paris[c] = n; return true; }
export const aFini = (P, c) => P.votes[c] !== undefined && (!!question(P).duel || P.paris[c] !== undefined);

/* ---------- dépouillement ---------- */
export function depouiller(P, h = Math.random) {
  const q = question(P), compte = Object.fromEntries(candidats(P).map((c) => [c, 0])), bulletins = Object.entries(P.votes);
  bulletins.forEach(([, pour]) => { compte[pour]++; });
  const total = bulletins.length, max = Math.max(0, ...Object.values(compte)), clair = max > 1 || total === 1; // une voix chacun : pas de majorité
  const tops = clair && max ? Object.keys(compte).filter((c) => compte[c] === max) : [], unanime = total >= 3 && max === total;
  const gains = Object.fromEntries(P.joueurs.map((c) => [c, 0])), majorite = [], devins = [], presque = [];
  bulletins.forEach(([c, pour]) => { if (!tops.includes(pour)) return; majorite.push(c); gains[c] += (tops.length > 1 ? POINTS.partage : POINTS.majorite) + (unanime ? POINTS.unanime : 0); });
  if (!q.duel && total) for (const [c, n] of Object.entries(P.paris)) { const e = Math.abs(n - (compte[c] || 0)); if (!e) { devins.push(c); gains[c] += POINTS.pari; } else if (e === 1 && total >= GRANDE_SALLE) { presque.push(c); gains[c] += POINTS.presque; } }
  for (const c of P.joueurs) {
    const s = P.stats[c], v = P.votes[c]; P.scores[c] += gains[c]; s.voix += compte[c] || 0; if (devins.includes(c)) s.paris++;
    if (v !== undefined) { s.manches++; if (majorite.includes(c)) s.majorite++; if (v === c) s.soi++; else if (!q.duel) s.cibles[v] = (s.cibles[v] || 0) + 1; }
    if (tops.length === 1 && tops[0] === c) { if (q.duel) s.duels++; s.elus.push({ titre: q.titre, texte: q.texte, voix: max, total }); }
  }
  /* ordre des galets : une voix à chacun, puis une deuxième… les piles montent ensemble et la plus haute se détache à la fin */
  const piles = {}; melanger(bulletins, h).forEach(([par, pour]) => { (piles[pour] = piles[pour] || []).push(par); });
  const ordre = []; for (let k = 0; k < max; k++) melanger(Object.keys(piles).filter((c) => piles[c].length > k), h).forEach((pour) => ordre.push({ par: piles[pour][k], pour }));
  return (P.resultat = { compte, total, max, tops, unanime, gains, majorite, devins, presque, ordre });
}
export function suivante(P) { if (derniere(P)) return false; P.i++; return true; }

/* ---------- classement et titres de fin ---------- */
export const classement = (P) => P.joueurs.slice().sort((a, b) => P.scores[b] - P.scores[a]);
export const rang = (P, c) => 1 + P.joueurs.filter((x) => P.scores[x] > P.scores[c]).length;
const SECOURS = [["Pilier de la terrasse", "Toujours là, toujours de bonne humeur"], ["Galet porte-bonheur", "Le groupe ne serait pas le même sans"], ["Croissant d’honneur", "Pour l’ensemble de son œuvre"], ["Rayon de soleil de la Manche", "Rare en mars, précieux toute l’année"],
  ["Phare du groupe", "Se repère de loin, même par temps de brume"], ["Coquillage de collection", "Pièce unique"], ["Vent du large", "Impossible à prévoir"], ["Ancre d’honneur", "Personne ne dérive avec une ancre pareille"], ["Bouée d’or", "Là quand il faut"], ["Marée haute d’honneur", "Finit toujours par revenir"],
  ["Parasol d’honneur", "Il y a toujours de la place dessous"], ["Sucre d’or du café", "Ginette a insisté"], ["Mouette d’honneur", "Titre très rare, remis par une mouette"], ["Cabine de première classe", "Vue sur mer et bonne compagnie"], ["Grand large d’honneur", "Voit toujours un peu plus loin"],
  ["Vague de compliments", "Et ce n’est pas fini"], ["Étoile de mer d’honneur", "Brille même par temps gris"], ["Tartine d’or", "Rassemble tout le monde le matin"], ["Lampion de la fête", "Sans quoi il ferait nuit"], ["Pavillon d’honneur", "Flotte bien haut, quel que soit le vent"]];
/* un titre pour chacun, tous différents : { cle: { titre, raison } }. En vote secret, rien ne trahit un bulletin. */
export function titres(P, { secret = false, nom = (c) => c } = {}) {
  const T = {}, S = P.stats, donner = (c, titre, raison) => { if (c && !T[c] && !Object.values(T).some((x) => x.titre === titre)) T[c] = { titre, raison }; };
  const meilleur = (f, mini = 1) => { const l = P.joueurs.filter((c) => !T[c]).map((c) => [c, f(c)]).filter((x) => x[1] >= mini).sort((a, b) => b[1] - a[1]); return l.length && (l.length === 1 || l[0][1] > l[1][1]) ? l[0][0] : null; }; // seulement s'il n'y a pas d'ex æquo
  const tete = [...P.joueurs].sort((a, b) => S[b].voix - S[a].voix); if (S[tete[0]].voix >= 3 && S[tete[0]].voix > S[tete[1]].voix) donner(tete[0], "Vedette de la soirée", S[tete[0]].voix + " voix à la ronde, record du soir");
  /* chaque élection donne son titre : la plus nette d'abord */
  P.joueurs.flatMap((c) => S[c].elus.map((e) => ({ c, ...e }))).sort((a, b) => b.voix / b.total - a.voix / a.total || b.voix - a.voix).forEach((e) => donner(e.c, e.titre, "Pour « " + e.texte + " »"));
  let c = meilleur((x) => S[x].paris, 2); if (c) donner(c, "Miroir d’or de la Manche", S[c].paris + " fois son nombre de voix deviné");
  c = meilleur((x) => S[x].idees, 2); if (c) donner(c, "Plume du café", S[c].idees + " questions proposées");
  if (!secret) {
    c = meilleur((x) => S[x].soi, 2); if (c) donner(c, "Candidature spontanée", S[c].soi + " votes pour soi, sans hésiter");
    for (const x of P.joueurs) { const [v, n] = Object.entries(S[x].cibles).sort((a, b) => b[1] - a[1])[0] || []; if (n >= 3 && n > S[x].manches / 2) donner(x, "Fan-club de " + nom(v), n + " votes pour la même tête"); }
  }
  c = meilleur((x) => (S[x].manches >= 3 ? S[x].majorite : 0), 2); if (c) donner(c, "Porte-voix du groupe", S[c].majorite + " fois du côté de la majorité");
  c = meilleur((x) => (S[x].manches >= 3 ? S[x].manches - S[x].majorite : 0), 2); if (c) donner(c, "Esprit libre", "Vote rarement comme tout le monde");
  c = meilleur((x) => (S[x].voix === 0 ? 1 : 0)); if (c) donner(c, "Médaille du mystère", "Aucune voix : personne n’a rien pu prouver");
  let k = 0; for (const x of P.joueurs) while (!T[x]) { const f = SECOURS[k % SECOURS.length], tour = Math.floor(k / SECOURS.length); donner(x, f[0] + (tour ? " n° " + (tour + 1) : ""), f[1]); k++; }
  return T;
}
