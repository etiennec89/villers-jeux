/* Coup de feu à la crêperie — logique pure (ni DOM ni 3D), à pas fixe, rejouable avec la même graine.
   Repère : 1 case = 1 m ; case (i, j) centrée en (i + 0,5 ; j + 0,5) ; x vers la droite, z vers le bas de l'écran.
   Chaîne d'une crêpe : louche de pâte → billig (cuisson) → garnitures → assiette → planche (pliage) → comptoir → vaisselle.
   API : creerEtat({ niveau, chefs: [{ cle, equipe? }], graine }) ; entree(e, cle, { x, y, a, b }) ; avancer(e, DT) ; e.ev = événements du pas
         etoiles(e) ; seuils(niveau, n) ; creerDuel / avancerDuel ; primes(e) = un titre pour chacun. Le bot est dans bot.js. */
import { NIVEAUX } from "./niveaux.js";

export const DT = 1 / 60, DUREE = 150;
export const INGREDIENTS = {
  sucre: { nom: "sucre" }, citron: { nom: "citron" }, caramel: { nom: "caramel" }, chocolat: { nom: "chocolat" },
  pomme: { nom: "pomme", couper: true }, fraise: { nom: "fraise", couper: true },
  jambon: { nom: "jambon" }, fromage: { nom: "fromage" }, oeuf: { nom: "œuf" }
};
export const R = {
  vitesse: 4.5, rayon: 0.3, portee: 0.95, porteeChef: 1.35, glisse: 9.5, tGlisse: 0.17, repos: 0.7,
  cuisson: 6.5, brule: 12, alerteBrule: 7.5,                       // cuite à 6,5 s ; reste bonne 12 s ; fume les 4,5 dernières
  plier: 1.3, couper: 1.2, laver: 1.5, rallumer: 0.9, retourAssiette: 4,
  lancer: 4.2, porteeVise: 6.5, vol: 10,
  mouetteArrive: 3.2, mouettePicore: 4, porteeOuste: 1.7
};
const DEBIT = [0, 1, 1.75, 2.4, 2.95, 3.4, 3.8, 4.15, 4.45];       // commandes selon le nombre de cuistots
export const debit = (n) => DEBIT[Math.max(1, Math.min(8, n))];
const PATIENCE = [0, 1.15, 1.08, 1, 1, 0.95, 0.95, 0.9, 0.9];
const borne = (v, a, b) => (v < a ? a : v > b ? b : v);

export function hasardGraine(g) { let a = g >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- plan de la cuisine ---------- */
const TYPES = { "#": "plan", P: "pate", B: "billig", K: "planche", V: "evier", A: "pile", S: "service", R: "retour", T: "poubelle" };
export const COUPURE = "~^=";                                       // sols qui disparaissent (marée, deuxième marée, camion séparé)
export function lirePlan(niveau, n) {
  const L = niveau.plan.length, W = Math.max(...niveau.plan.map((l) => l.length)), sol = [], postes = [];
  for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
    let c = niveau.plan[j][i] || " ";
    if (c === "b") c = n >= 3 ? "B" : "#"; if (c === "k") c = n >= 3 ? "K" : "#"; if (c === "v") c = n >= 5 ? "V" : "#"; // postes en plus quand on est nombreux
    if (c === "o") c = n >= 4 ? "." : "#";
    sol.push(c === "." || COUPURE.includes(c) ? c : c === " " ? " " : "X");
    const ing = /[1-9]/.test(c) ? niveau.ingredients[+c - 1] : null, type = ing ? "bac" : TYPES[c];
    if (type) postes.push({ id: postes.length, type, i, j, x: i + 0.5, z: j + 0.5, ing, objet: null, prog: 0, allume: type === "billig", n: 0, sales: 0, propres: 0 });
  }
  return { W, L, sol, postes };
}
const caseDe = (e, i, j) => (i < 0 || j < 0 || i >= e.W || j >= e.L ? " " : e.sol[j * e.W + i]);
export const coupee = (e, c) => { const k = e.coupures[c]; return !!k && k.coupe; };
export function marchable(e, i, j) { const c = caseDe(e, i, j); return c === "." || (COUPURE.includes(c) && c !== " " && !coupee(e, c)); }

/* ---------- état ---------- */
/* niveau = numéro (0 à 7) ou plan complet (duel) */
export const niveauDe = (niveau) => (typeof niveau === "object" ? niveau : NIVEAUX[niveau]);
export function creerEtat({ niveau = 0, chefs, graine = 1, duree = DUREE }) {
  const N = niveauDe(niveau), num = typeof niveau === "object" ? 50 : niveau, n = chefs.length, p = lirePlan(N, n);
  const e = {
    N, n, t: 0, duree, fini: false, W: p.W, L: p.L, sol: p.sol, postes: p.postes, rnd: hasardGraine(graine * 7919 + num * 131 + 17),
    chefs: [], sols: [], vols: [], commandes: [], ev: [], ids: 1, score: 0, serie: 0, meilleureSerie: 0, servies: 0, ratees: 0, volees: 0, brulees: 0, demandees: 0,
    sales: [], coupures: {}, vent: { etat: "calme", t: 0 }, virage: 0, mouette: { etat: "loin", t: 0, x: 0, z: 0, cible: -1 }, mouettes: 0, prochaine: 1.2, file: [], agenda: []
  };
  const pile = e.postes.filter((q) => q.type === "pile"); const total = 3 + Math.ceil(n / 2);
  for (let k = 0; k < total; k++) pile[k % pile.length].n++;
  for (const c in N.coupures || {}) { const k = N.coupures[c], doux = n === 1 ? 0.5 : n === 2 ? 0.8 : 1; e.coupures[c] = { ...k, haut: k.haut * doux, bas: k.bas + (k.haut * (1 - doux)), coupe: false, alerte: false, depuis: 0 }; } // seul, on ne reste pas coincé longtemps
  for (const t of N.vents || []) e.agenda.push({ t, quoi: "vent" });
  for (const t of N.mouettes || []) e.agenda.push({ t, quoi: "mouette" });
  for (const t of N.cars || []) e.agenda.push({ t, quoi: "car" });
  for (const t of N.virages || []) e.agenda.push({ t, quoi: "virage" });
  e.agenda.sort((a, b) => a.t - b.t);
  const libres = []; for (let j = 0; j < e.L; j++) for (let i = 0; i < e.W; i++) if (caseDe(e, i, j) === ".") libres.push([i + 0.5, j + 0.5]);
  chefs.forEach((c, k) => { const [x, z] = libres[Math.floor((k + 0.5) * libres.length / n)]; e.chefs.push(nouveauChef(c.cle, x, z)); });
  return e;
}
function nouveauChef(cle, x, z) {
  return { cle, x, z, px: x, pz: z, vx: 0, vz: 0, dx: 0, dz: 1, ex: 0, ey: 0, a: 0, b: 0, main: null, travail: -1, glisse: 0, repos: 0, emporte: 0, cibleA: null, cibleB: null, inactif: 0, geste: null, tGeste: 9,
    stats: { pate: 0, garnir: 0, couper: 0, plier: 0, servir: 0, laver: 0, chasser: 0, lancer: 0, rattraper: 0, rallumer: 0, passer: 0, points: 0 } };
}
const objet = (e, t, plus) => ({ id: e.ids++, t, ...plus });
const dire = (e, n, plus) => e.ev.push({ n, ...plus });
/* e = { x, y, a, b } : x, y dans [-1, 1] ; a, b = nombre d'appuis nouveaux */
export function entree(e, cle, m) {
  const c = e.chefs.find((q) => q.cle === cle); if (!c) return;
  const x = +m.x || 0, y = +m.y || 0, l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1;
  c.ex = x * k; c.ey = y * k; c.a = Math.min(3, c.a + (m.a | 0)); c.b = Math.min(3, c.b + (m.b | 0));
}

/* ---------- crêpes et recettes ---------- */
export const crepeDe = (o) => (!o ? null : o.t === "crepe" ? o : o.t === "assiette" ? o.crepe : null);
export const cuite = (c) => c.cuit >= R.cuisson;
export const brulee = (c) => c.cuit >= R.cuisson + R.brule;
export const memes = (a, b) => a.length === b.length && a.every((g) => b.includes(g));
const inclus = (a, b) => a.every((g) => b.includes(g));
export const recettes = (e) => e.N.recettes;
export function garnissable(e, c, o) { // o = ingrédient prêt : la garniture mène-t-elle à une recette de la carte ?
  if (!c || c.pliee || brulee(c) || !o || o.t !== "ing" || c.garn.includes(o.k) || (INGREDIENTS[o.k].couper && !o.coupe)) return false;
  const g = [...c.garn, o.k]; return recettes(e).some((r) => inclus(g, r));
}
export const commandePour = (e, c) => e.commandes.filter((q) => memes(q.garn, c.garn)).sort((a, b) => a.reste - b.reste)[0] || null;
const pliable = (c) => !!c && !c.pliee && cuite(c) && !brulee(c) && c.garn.length > 0;

/* ---------- gestes ----------
   agir(e, c, cible, faire) : le geste du bouton A sur la cible ; renvoie son nom (ou null). faire = false : simple question. */
export function agirPoste(e, c, p, faire) {
  const h = c.main, o = p.objet, garnir = (cr, ing, vider) => { if (faire) { cr.garn.push(ing.k); vider(); c.stats.garnir++; dire(e, "garnir", { x: p.x, z: p.z, k: ing.k, cle: c.cle }); } return "garnir"; };
  const prendre = (quoi) => { if (faire) { c.main = quoi; dire(e, "prendre", { x: p.x, z: p.z, cle: c.cle }); } return "prendre"; };
  const rendre = () => { if (faire) { c.main = null; dire(e, "poser", { x: p.x, z: p.z, cle: c.cle }); } return "poser"; };
  switch (p.type) {
    case "bac": if (!h) return prendre(faire && objet(e, "ing", { k: p.ing, coupe: false })); return h.t === "ing" && h.k === p.ing && !h.coupe ? rendre() : null;
    case "pate": if (!h) { if (faire) c.stats.pate++; return prendre(faire && objet(e, "pate")); } return h.t === "pate" ? rendre() : null;
    case "billig":
      if (!o) { if (!h || h.t !== "pate") return null; if (faire) { p.objet = objet(e, "crepe", { cuit: 0, garn: [], pliee: false }); c.main = null; dire(e, "verser", { x: p.x, z: p.z, cle: c.cle }); } return "verser"; }
      if (h && h.t === "ing") return garnissable(e, o, h) ? garnir(o, h, () => { c.main = null; }) : null;
      if (!cuite(o)) return null;
      if (!h) { const r = prendre(o); if (faire) p.objet = null; return r; }
      if (h.t === "assiette" && !h.crepe && !brulee(o)) { if (faire) { h.crepe = o; p.objet = null; dire(e, "prendre", { x: p.x, z: p.z, cle: c.cle }); } return "prendre"; }
      return null;
    case "plan": case "planche":
      if (!h) { if (!o) return null; const r = prendre(o); if (faire) { p.objet = null; p.prog = 0; } return r; }
      if (!o) { if (faire) p.prog = 0, p.objet = h; return rendre(); }
      { const co = crepeDe(o), ch = crepeDe(h);
        if (h.t === "ing" && co && garnissable(e, co, h)) return garnir(co, h, () => { c.main = null; });
        if (o.t === "ing" && ch && garnissable(e, ch, o)) return garnir(ch, o, () => { p.objet = null; });
        if (h.t === "assiette" && !h.crepe && o.t === "crepe" && !brulee(o)) { if (faire) { h.crepe = o; p.objet = null; p.prog = 0; dire(e, "prendre", { x: p.x, z: p.z, cle: c.cle }); } return "prendre"; }
        if (h.t === "crepe" && !brulee(h) && o.t === "assiette" && !o.crepe) { if (faire) o.crepe = h; return rendre(); }
        if (h.t === "sales" && o.t === "sales") { if (faire) o.n += h.n; return rendre(); } }
      return null;
    case "pile": case "evier": {
      const cle = p.type === "pile" ? "n" : "propres";
      if (h && h.t === "sales" && p.type === "evier") { if (faire) p.sales += h.n; return rendre(); }
      if (h && h.t === "assiette" && !h.crepe && p.type === "pile") { if (faire) p.n++; return rendre(); }
      if (!p[cle]) return null;
      if (!h) { if (faire) p[cle]--; return prendre(faire && objet(e, "assiette", { crepe: null })); }
      if (h.t === "crepe" && !brulee(h)) { if (faire) { p[cle]--; c.main = objet(e, "assiette", { crepe: h }); dire(e, "prendre", { x: p.x, z: p.z, cle: c.cle }); } return "prendre"; }
      return null; }
    case "retour":
      if (!p.n || (h && h.t !== "sales")) return null;
      if (faire) { if (h) h.n += p.n; else c.main = objet(e, "sales", { n: p.n }); p.n = 0; dire(e, "prendre", { x: p.x, z: p.z, cle: c.cle }); } return "prendre";
    case "poubelle": {
      if (!h || h.t === "sales" || (h.t === "assiette" && !h.crepe)) return null;
      if (faire) { if (h.t === "assiette") h.crepe = null; else c.main = null; dire(e, "jeter", { x: p.x, z: p.z, cle: c.cle }); } return "jeter"; }
    case "service": {
      const cr = h && h.t === "assiette" ? h.crepe : null; if (!cr && !(h && h.t === "crepe")) return null;
      const q = cr && cr.pliee && commandePour(e, cr);
      if (!q) { if (faire) dire(e, "refus", { x: p.x, z: p.z, cle: c.cle, pourquoi: !cr ? "assiette" : brulee(cr) ? "brulee" : !cr.pliee ? "plier" : "commande" }); return "servir"; }
      if (faire) servir(e, c, p, q); return "servir"; }
  }
  return null;
}
function servir(e, c, p, q) {
  e.serie++; e.meilleureSerie = Math.max(e.meilleureSerie, e.serie); e.servies++;
  const mult = Math.min(3, 1 + Math.floor(e.serie / 4)), pts = q.points + Math.round(10 * q.reste / q.patience) * mult;
  e.score += pts; c.stats.servir++; c.stats.points += pts; c.main = null; e.commandes.splice(e.commandes.indexOf(q), 1); e.sales.push(e.t + R.retourAssiette);
  if (e.commandes.length < 2) e.prochaine = Math.min(e.prochaine, 1.5); // les clients suivants arrivent quand la file se vide
  dire(e, "servir", { x: p.x, z: p.z, cle: c.cle, pts, mult, garn: q.garn, commande: q.id, serie: e.serie });
}
export function agirChef(e, c, d, faire) { // passer de main en main
  if (!c.main || d.emporte > 0) return null;
  if (!d.main) { if (faire) { d.main = c.main; c.main = null; c.stats.passer++; dire(e, "passer", { x: d.x, z: d.z, cle: c.cle, vers: d.cle }); } return "passer"; }
  const cr = crepeDe(d.main); if (c.main.t === "ing" && garnissable(e, cr, c.main)) { if (faire) { cr.garn.push(c.main.k); c.main = null; c.stats.garnir++; dire(e, "garnir", { x: d.x, z: d.z, cle: c.cle }); } return "garnir"; }
  return null;
}
/* travail du bouton B sur un poste : nom et durée, ou null */
export function travailDe(p) {
  if (p.type === "billig" && !p.allume) return { nom: "rallumer", duree: R.rallumer };
  if (p.type === "evier" && p.sales > 0) return { nom: "laver", duree: R.laver };
  if (p.type === "planche" && p.objet) {
    if (p.objet.t === "ing" && INGREDIENTS[p.objet.k].couper && !p.objet.coupe) return { nom: "couper", duree: R.couper };
    if (pliable(crepeDe(p.objet))) return { nom: "plier", duree: R.plier };
  }
  return null;
}
export function distPoste(c, p) { return Math.hypot(c.x - borne(c.x, p.i, p.i + 1), c.z - borne(c.z, p.j, p.j + 1)); }
const note = (c, x, z, d) => { const l = Math.hypot(x - c.x, z - c.z) || 1; return d + 0.55 * (1 - ((x - c.x) * c.dx + (z - c.z) * c.dz) / l); };
export function viser(e, c) { // la cible la plus évidente pour A et pour B : proche, devant soi, et utile
  let a = null, na = 9, b = null, nb = 9, face = null, nf = 9;
  for (const p of e.postes) {
    if (p.x - c.x > 1.6 || c.x - p.x > 1.6 || p.z - c.z > 1.6 || c.z - p.z > 1.6) continue;
    const d = distPoste(c, p); if (d > R.portee) continue; const s = note(c, p.x, p.z, d);
    if (s < nf) { nf = s; face = p; }
    if (s < na && agirPoste(e, c, p, false)) { na = s; a = { genre: "poste", id: p.id }; }
    if (s < nb && travailDe(p)) { nb = s; b = { genre: "poste", id: p.id }; }
  }
  if (!c.main && face && face.type === "billig" && face.objet && !cuite(face.objet)) a = null; // devant une crêpe qui cuit, A ne va pas chercher le bac d'à côté
  if (!c.main) for (const o of e.sols) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < 1.15 && d * 0.7 < na) { na = d * 0.7; a = { genre: "sol", id: o.id }; } }
  else for (const q of e.chefs) { if (q === c) continue; const d = Math.hypot(q.x - c.x, q.z - c.z); if (d > R.porteeChef) continue; const s = note(c, q.x, q.z, d * 0.6); if (s < na && s < 1.1 && agirChef(e, c, q, false)) { na = s; a = { genre: "chef", id: q.cle }; } }
  c.cibleA = a; c.cibleB = b;
}

/* ---------- lancer ---------- */
export const SOL_MAX = 24; // au-delà, la télé ramerait
const lancable = (o) => !!o && (o.t === "ing" || o.t === "pate" || o.t === "crepe");
export function viserLancer(e, c) { // aide à la visée : un copain aux mains vides, sinon un poste qui attend justement ça
  let mieux = null, n = 9;
  const voir = (x, z, bonus, cible) => { const vx = x - c.x, vz = z - c.z, l = Math.hypot(vx, vz); if (l < 1.4 || l > R.porteeVise) return; const cos = (vx * c.dx + vz * c.dz) / l; if (cos < 0.8) return; const s = (1 - cos) * 6 + l * 0.12 - bonus; if (s < n) { n = s; mieux = { x, z, ...cible }; } };
  for (const q of e.chefs) if (q !== c && !q.main) voir(q.x, q.z, 0.5, { chef: q.cle });
  for (const p of e.postes) { if (p.type === "billig" || ((p.type === "plan" || p.type === "planche") && p.objet)) { const g = agirPoste(e, c, p, false); if (g === "verser" || g === "garnir") voir(p.x, p.z, 0.35, { poste: p.id }); } else if (p.type === "plan" || p.type === "planche") voir(p.x, p.z, -0.35, { poste: p.id }); }
  return mieux;
}
function lancer(e, c) {
  const v = viserLancer(e, c), x = v ? v.x : c.x + c.dx * R.lancer, z = v ? v.z : c.z + c.dz * R.lancer, d = Math.hypot(x - c.x, z - c.z);
  e.vols.push({ id: c.main.id, objet: c.main, x0: c.x, z0: c.z, x1: borne(x, 0.5, e.W - 0.5), z1: borne(z, 0.5, e.L - 0.5), x: c.x, z: c.z, t: 0, d: Math.max(0.28, d / R.vol), de: c.cle, chef: v && v.chef, poste: v && v.poste != null ? v.poste : -1 });
  c.main = null; c.stats.lancer++; geste(c, "lancer"); dire(e, "lancer", { x: c.x, z: c.z, cle: c.cle });
}
function tomber(e, o, x, z) { // au sol, sur la case praticable la plus proche
  let mx = x, mz = z, md = 1e9; const c = caseDe(e, Math.floor(x), Math.floor(z));
  if (c !== ".") for (let j = 0; j < e.L; j++) for (let i = 0; i < e.W; i++) { if (caseDe(e, i, j) !== ".") continue; const nx = borne(x, i + 0.25, i + 0.75), nz = borne(z, j + 0.25, j + 0.75), d = Math.hypot(nx - x, nz - z); if (d < md) { md = d; mx = nx; mz = nz; } }
  e.sols.push({ id: o.id, objet: o, x: mx, z: mz, t: e.t }); if (e.sols.length > SOL_MAX) e.sols.shift(); // jamais d'assiette au sol : seul le plus vieil ingrédient disparaît
  dire(e, COUPURE.includes(c) && coupee(e, c) ? "plouf" : "tombe", { x: mx, z: mz });
}
function avancerVols(e, dt) {
  e.vols = e.vols.filter((v) => {
    v.t += dt; const vise = v.chef && e.chefs.find((q) => q.cle === v.chef); if (vise && !vise.main) { v.x1 = vise.x; v.z1 = vise.z; }
    const k = Math.min(1, v.t / v.d); v.x = v.x0 + (v.x1 - v.x0) * k; v.z = v.z0 + (v.z1 - v.z0) * k;
    if (v.t > 0.12) for (const q of e.chefs) if (q.cle !== v.de && !q.main && !(q.emporte > 0) && Math.hypot(q.x - v.x, q.z - v.z) < 0.62) { q.main = v.objet; q.stats.rattraper++; dire(e, "rattraper", { x: q.x, z: q.z, cle: q.cle }); return false; }
    if (k < 1) return true;
    const p = e.postes.find((q) => q.i === Math.floor(v.x1) && q.j === Math.floor(v.z1)), de = e.chefs.find((q) => q.cle === v.de);
    if (p && p.type !== "service") { const faux = { cle: v.de, main: v.objet, stats: (de || e.chefs[0]).stats }; const g = agirPoste(e, faux, p, false); if (g && g !== "prendre") { agirPoste(e, faux, p, true); if (!faux.main) return false; } }
    tomber(e, v.objet, v.x1, v.z1); return false;
  });
}
const geste = (c, nom) => { c.geste = nom; c.tGeste = 0; };

/* ---------- déplacement ---------- */
function deplacer(e, c, dt) {
  c.px = c.x; c.pz = c.z;
  if (c.emporte > 0) { c.emporte -= dt; const k = 1 - Math.exp(-dt * 7); c.x += (c.rx - c.x) * k; c.z += (c.rz - c.z) * k; if (c.emporte <= 0) { c.x = c.rx; c.z = c.rz; } c.vx = c.vz = 0; return; }
  const l = Math.hypot(c.ex, c.ey), marche = l > 0.16; c.repos -= dt;
  let tx = marche ? c.ex * R.vitesse : 0, tz = marche ? c.ey * R.vitesse : 0;
  if (marche) { const a = Math.atan2(c.dz, c.dx); let d = Math.atan2(c.ey, c.ex) - a; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; const n = a + d * (1 - Math.exp(-dt * 16)); c.dx = Math.cos(n); c.dz = Math.sin(n); c.inactif = 0; } // on tourne par l'angle : un demi-tour exact (clavier) tourne aussi
  else c.inactif += dt;
  if (c.glisse > 0) { c.glisse -= dt; tx = c.dx * R.glisse; tz = c.dz * R.glisse; c.vx = tx; c.vz = tz; } else { const k = 1 - Math.exp(-dt * 18); c.vx += (tx - c.vx) * k; c.vz += (tz - c.vz) * k; }
  let ax = c.vx, az = c.vz;
  if (e.vent.etat === "souffle") ax += (e.N.ventDir || 1) * 1.3; if (e.virage) ax += e.virage * 1.6;
  for (const q of e.chefs) { if (q === c || q.emporte > 0) continue; const dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz); if (d < 0.55) { const f = (0.55 - d) * 7; if (d > 0.01) { ax += dx / d * f; az += dz / d * f; } else ax += (c.cle < q.cle ? 1 : -1) * 2; } } // on se pousse doucement, on ne se bloque jamais
  c.x += ax * dt; c.z += az * dt; heurter(e, c);
}
function heurter(e, c) {
  for (let passe = 0; passe < 2; passe++) {
    const i0 = Math.floor(c.x), j0 = Math.floor(c.z);
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (marchable(e, i, j)) continue;
      const nx = borne(c.x, i, i + 1), nz = borne(c.z, j, j + 1), dx = c.x - nx, dz = c.z - nz, d = Math.hypot(dx, dz);
      if (d >= R.rayon) continue;
      if (d > 1e-6) { c.x = nx + dx / d * R.rayon; c.z = nz + dz / d * R.rayon; }
      else { const s = [[c.x - i + R.rayon, -1, 0], [i + 1 - c.x + R.rayon, 1, 0], [c.z - j + R.rayon, 0, -1], [j + 1 - c.z + R.rayon, 0, 1]].filter(([, a, b]) => marchable(e, i + a, j + b)).sort((a, b) => a[0] - b[0])[0]; if (s) { c.x += s[1] * s[0]; c.z += s[2] * s[0]; } }
    }
  }
}

/* ---------- la cuisine vit avec Villers ---------- */
function coupures(e, dt) {
  for (const s in e.coupures) {
    const k = e.coupures[s], cycle = k.bas + k.haut, u = ((e.t - k.debut) % cycle + cycle) % cycle, avant = e.t < k.debut - 4, coupe = e.t >= k.debut && u < k.haut, alerte = !avant && !coupe && (u > cycle - 4 || (e.t < k.debut && e.t >= k.debut - 4));
    if (alerte && !k.alerte) dire(e, "alerte", { quoi: k.peau === "eau" ? "maree" : "separation", dans: 4 });
    k.alerte = alerte; k.depuis += dt;
    if (coupe === k.coupe) continue;
    k.coupe = coupe; k.depuis = 0; dire(e, coupe ? "coupe" : "relie", { peau: k.peau, s });
    if (!coupe) continue;
    for (const c of e.chefs) if (caseDe(e, Math.floor(c.x), Math.floor(c.z)) === s) { // la vague ramène au sec, sans rien faire perdre
      let md = 1e9; for (let j = 0; j < e.L; j++) for (let i = 0; i < e.W; i++) if (caseDe(e, i, j) === ".") { const d = Math.hypot(i + 0.5 - c.x, j + 0.5 - c.z); if (d < md) { md = d; c.rx = i + 0.5; c.rz = j + 0.5; } }
      c.emporte = 0.7; dire(e, "emporte", { x: c.x, z: c.z, cle: c.cle });
    }
    for (const o of e.sols.filter((q) => caseDe(e, Math.floor(q.x), Math.floor(q.z)) === s)) { e.sols.splice(e.sols.indexOf(o), 1); tomber(e, o.objet, o.x, o.z); }
  }
}
function vent(e, dt) {
  const v = e.vent; if (v.etat === "calme") return; v.t -= dt; if (v.t > 0) return;
  if (v.etat === "alerte") { v.etat = "souffle"; v.t = 2; let n = 0, garde = 0;
    for (const p of e.postes) { if (p.type !== "billig" || !p.allume) continue; const g = e.chefs.find((c) => distPoste(c, p) < 0.75); if (g) { garde++; g.stats.rallumer++; dire(e, "protege", { x: p.x, z: p.z, cle: g.cle }); } else { p.allume = false; p.prog = 0; n++; dire(e, "eteint", { x: p.x, z: p.z }); } } // rester devant son billig le protège
    dire(e, "vent", { eteints: n, gardes: garde });
  } else v.etat = "calme";
}
export function appelerMouette(e) { if (e.mouette.etat === "loin") { e.mouettes = Math.max(1, e.mouettes); e.mouette.t = 0; } else e.mouettes++; }
function mouette(e, dt) {
  const m = e.mouette; m.t += dt;
  if (m.etat === "loin") {
    if (!e.mouettes || m.t < 1.5) return;
    const proies = e.postes.filter((p) => (p.type === "plan" || p.type === "planche" || p.type === "billig") && crepeDe(p.objet) && cuite(crepeDe(p.objet)));
    if (!proies.length) { m.t = 1; return; }
    const p = proies[Math.floor(e.rnd() * proies.length)]; e.mouettes--; Object.assign(m, { etat: "arrive", t: 0, cible: p.id, x: p.x, z: p.z }); dire(e, "mouette", { x: p.x, z: p.z }); return;
  }
  const p = e.postes[m.cible], proie = p && crepeDe(p.objet);
  if (m.etat === "arrive" || m.etat === "picore") {
    const c = e.chefs.find((q) => distPoste(q, p) < R.porteeOuste - 0.5);
    if (c && (m.etat === "picore" || m.t > R.mouetteArrive * 0.6)) { c.stats.chasser++; c.stats.points += 5; e.score += 5; dire(e, "ouste", { x: p.x, z: p.z, cle: c.cle }); m.etat = "fuit"; m.t = 0; m.butin = false; return; }
    if (!proie) { if (m.t > 1) { m.etat = "fuit"; m.t = 0; m.butin = false; } return; }
    if (m.etat === "arrive" && m.t >= R.mouetteArrive) { m.etat = "picore"; m.t = 0; }
    else if (m.etat === "picore" && m.t >= R.mouettePicore) { if (p.objet.t === "assiette") p.objet.crepe = null; else p.objet = null; p.prog = 0; e.volees++; dire(e, "vol", { x: p.x, z: p.z }); m.etat = "fuit"; m.t = 0; m.butin = true; }
  } else if (m.etat === "fuit" && m.t > 1.6) { m.etat = "loin"; m.t = 0; }
}
function agenda(e) {
  while (e.agenda.length && e.agenda[0].t <= e.t) {
    const a = e.agenda.shift();
    if (a.quoi === "vent") { e.vent.etat = "alerte"; e.vent.t = 3.5; dire(e, "alerte", { quoi: "vent", dans: 3.5 }); }
    if (a.quoi === "mouette") { e.mouettes++; }
    if (a.quoi === "virage") { e.sensVirage = -(e.sensVirage || -1); e.tVirage = 2.6; dire(e, "virage", { sens: e.sensVirage }); }
    if (a.quoi === "car") { const r = recettes(e)[Math.floor(e.rnd() * recettes(e).length)], n = 1 + Math.ceil(e.n / 3); for (let k = 0; k < n; k++) commander(e, r, true); dire(e, "car", { nb: n }); }
  }
  e.virage = 0; if (e.tVirage > 0) { e.tVirage -= DT; e.virage = e.sensVirage * Math.sin(Math.PI * borne(1 - e.tVirage / 2.6, 0, 1)); }
}

/* ---------- commandes ---------- */
export const maxCommandes = (n) => (n <= 1 ? 3 : n <= 3 ? 4 : n <= 5 ? 5 : 6);
export function valeur(garn) { return 15 + 10 * garn.length + 5 * garn.filter((g) => INGREDIENTS[g].couper).length; }
function commander(e, garn, car) {
  const pat = Math.round(e.N.patience * PATIENCE[Math.min(8, e.n)] * (car ? 1.2 : 1));
  e.commandes.push({ id: e.ids++, garn: [...garn], patience: pat, reste: pat, points: valeur(garn), car: !!car }); e.demandees++; dire(e, "commande", { car: !!car });
}
function commandes(e, dt) {
  for (const q of [...e.commandes]) { q.reste -= dt; if (q.reste <= 0) { e.commandes.splice(e.commandes.indexOf(q), 1); e.ratees++; e.serie = 0; e.score = Math.max(0, e.score - 8); dire(e, "partie", { commande: q.id }); } }
  e.prochaine -= dt; if (e.prochaine > 0) return;
  if (e.commandes.filter((q) => !q.car).length >= maxCommandes(e.n)) { e.prochaine = 1; return; }
  if (!e.file.length) { e.file = recettes(e).map((_, k) => k); for (let k = e.file.length - 1; k > 0; k--) { const l = Math.floor(e.rnd() * (k + 1)); [e.file[k], e.file[l]] = [e.file[l], e.file[k]]; } } // chaque recette passe à son tour, dans le désordre
  commander(e, recettes(e)[e.file.pop()], false); e.prochaine = e.n > 1 && e.demandees < Math.min(4, 1 + Math.ceil(e.n / 2)) ? 2.5 : e.N.cadence / debit(e.n);
}

/* ---------- un pas ---------- */
export function avancer(e, dt = DT) {
  if (e.fini) return e; e.ev = []; e.t += dt;
  agenda(e); coupures(e, dt); vent(e, dt); mouette(e, dt);
  for (const c of e.chefs) {
    deplacer(e, c, dt); c.tGeste += dt; viser(e, c);
    while (c.a > 0) { c.a--; if (c.emporte > 0) continue; const g = c.cibleA; let ok = null;
      if (g) {
        if (g.genre === "poste") ok = agirPoste(e, c, e.postes[g.id], true);
        else if (g.genre === "chef") ok = agirChef(e, c, e.chefs.find((q) => q.cle === g.id), true);
        else { const k = e.sols.findIndex((o) => o.id === g.id); if (k >= 0) { c.main = e.sols[k].objet; e.sols.splice(k, 1); ok = "prendre"; dire(e, "prendre", { x: c.x, z: c.z, cle: c.cle }); } }
      }
      if (ok) { geste(c, ok); c.travail = -1; } else dire(e, "rien", { x: c.x, z: c.z, cle: c.cle, pourquoi: pourquoiRien(e, c) });
      viser(e, c);
    }
    while (c.b > 0) { c.b--; if (c.emporte > 0) continue;
      if (c.cibleB) c.travail = c.cibleB.id;
      else if (lancable(c.main)) { lancer(e, c); viser(e, c); }
      else if (c.repos <= 0) { c.glisse = R.tGlisse; c.repos = R.repos; dire(e, "glisse", { x: c.x, z: c.z, cle: c.cle }); }
    }
    if (c.travail >= 0) { // un appui suffit : le travail continue tant qu'on reste devant
      const p = e.postes[c.travail], w = travailDe(p); if (!w || distPoste(c, p) > R.portee + 0.1) { c.travail = -1; continue; }
      p.prog += dt / w.duree; p.nomTravail = w.nom;
      if (p.prog >= 1) { p.prog = 0; c.stats[w.nom]++;
        if (w.nom === "rallumer") p.allume = true; else if (w.nom === "laver") { p.sales--; p.propres++; } else if (w.nom === "couper") p.objet.coupe = true; else crepeDe(p.objet).pliee = true;
        dire(e, w.nom, { x: p.x, z: p.z, cle: c.cle }); if (!travailDe(p)) c.travail = -1; }
    }
  }
  for (const p of e.postes) if (p.type === "billig" && p.objet && p.allume) { const o = p.objet, av = o.cuit; o.cuit += dt; if (av < R.cuisson && o.cuit >= R.cuisson) dire(e, "cuite", { x: p.x, z: p.z }); if (av < R.cuisson + R.alerteBrule && o.cuit >= R.cuisson + R.alerteBrule) dire(e, "fume", { x: p.x, z: p.z }); if (!brulee({ cuit: av }) && brulee(o)) { e.brulees++; dire(e, "brulee", { x: p.x, z: p.z }); } }
  avancerVols(e, dt);
  while (e.sales.length && e.sales[0] <= e.t) { e.sales.shift(); const r = e.postes.filter((p) => p.type === "retour").sort((a, b) => a.n - b.n)[0]; r.n++; dire(e, "sale", { x: r.x, z: r.z }); }
  commandes(e, dt);
  if (e.t >= e.duree) { e.fini = true; dire(e, "fin", {}); }
  return e;
}
function pourquoiRien(e, c) { // un mot d'aide quand A ne fait rien
  const h = c.main, pres = e.postes.filter((p) => distPoste(c, p) <= R.portee).sort((a, b) => note(c, a.x, a.z, distPoste(c, a)) - note(c, b.x, b.z, distPoste(c, b)))[0]; if (!pres) return null;
  if (h && h.t === "ing" && INGREDIENTS[h.k].couper && !h.coupe && crepeDe(pres.objet)) return "couper";
  if (h && h.t === "ing" && crepeDe(pres.objet)) return "gout";
  if (pres.type === "billig" && !pres.allume && (!h || pres.objet)) return "eteint";
  if (h && (pres.type === "bac" || pres.type === "pate")) return "pleines";
  if (!h && (pres.type === "pile" || pres.type === "evier")) return "vaisselle";
  if (!h && pres.type === "billig" && pres.objet && !cuite(pres.objet)) return "cuit";
  if (h && pres.objet) return "occupe";
  return null;
}

/* ---------- étoiles et primes ---------- */
export function seuils(niveau, n) { // points pour 1, 2 et 3 étoiles : une part de ce que réussit le bot (« repere », pour 1, 2, 4 et 8 cuistots)
  const T = niveauDe(niveau).repere, i = [1, 2, 4, 8], k = n >= 8 ? 2 : i.findIndex((v, q) => n >= v && n < i[q + 1]), u = Math.min(1, (n - i[k]) / (i[k + 1] - i[k])), tot = T[k] + (T[k + 1] - T[k]) * u;
  return [0.22, 0.46, 0.72].map((f) => Math.max(20, Math.round(tot * f / 10) * 10));
}
export const etoiles = (e) => seuils(e.N, e.n).filter((s) => e.score >= s).length;
const PRIMES = [["servir", "Meilleur sourire au comptoir", "crêpe servie", "crêpes servies"], ["plier", "Reine ou roi du pliage", "pliage", "pliages"], ["laver", "Mains de bulles", "assiette lavée", "assiettes lavées"], ["garnir", "Main légère sur la garniture", "garniture", "garnitures"], ["pate", "Maître de la louche", "louche", "louches"],
  ["lancer", "Lanceur olympique", "lancer", "lancers"], ["chasser", "Terreur des mouettes", "mouette chassée", "mouettes chassées"], ["couper", "Fine lame", "découpe", "découpes"], ["rallumer", "Gardien de la flamme", "billig sauvé", "billigs sauvés"], ["rattraper", "Gants d'or", "rattrapage", "rattrapages"], ["passer", "Esprit d'équipe", "passage de main", "passages de main"]];
const MORAL = [["Moral des troupes", "toujours de bonne humeur"], ["Goûteur en chef", "il faut bien vérifier"], ["Ambiance en salle", "les clients adorent"], ["Œil de la marée", "surveille l'horizon"], ["Repos du guerrier", "se réserve pour la suite"], ["Garde du tablier", "pas une tache"], ["Conseil avisé", "tout est dans le regard"], ["Porte-bonheur", "ça marche à chaque fois"]].map(([titre, detail]) => ({ titre, detail }));
const POIDS = { servir: 3, plier: 2, laver: 2, garnir: 1.5, pate: 1.5, lancer: 1, chasser: 4, couper: 2, rallumer: 3, rattraper: 2, passer: 2 };
export const contribution = (s) => Math.round(Object.entries(POIDS).reduce((t, [k, w]) => t + w * (s[k] || 0), 0));
export function primes(liste) { // liste = [{ cle, stats }] ; un titre différent pour chacun, là où il a le plus compté par rapport aux autres
  const pris = new Set(), out = {}, max = Object.fromEntries(PRIMES.map(([k]) => [k, Math.max(1, ...liste.map((c) => c.stats[k] || 0))])), couples = [];
  for (const c of liste) for (const [k] of PRIMES) if (c.stats[k]) couples.push([c.stats[k] / max[k] + c.stats[k] * POIDS[k] / 1000, c.cle, k]);
  couples.sort((a, b) => b[0] - a[0]);
  for (const [, cle, k] of couples) if (!out[cle] && !pris.has(k)) { pris.add(k); const P = PRIMES.find((p) => p[0] === k), n = liste.find((c) => c.cle === cle).stats[k]; out[cle] = { titre: P[1], detail: n + " " + (n > 1 ? P[3] : P[2]) }; }
  let m = 0; for (const c of liste) if (!out[c.cle]) out[c.cle] = MORAL[m++ % MORAL.length];
  return out;
}

/* ---------- duel : deux cuisines, mêmes commandes ; quatre services d'affilée envoient la mouette en face ---------- */
export function creerDuel({ niveau, equipes, graine, duree }) {
  return { duel: true, cuisines: equipes.map((chefs) => creerEtat({ niveau, chefs, graine, duree })) };
}
export function avancerDuel(d, dt = DT) {
  d.cuisines.forEach((e) => avancer(e, dt));
  d.cuisines.forEach((e, k) => { for (const v of e.ev) if (v.n === "servir" && v.serie % 4 === 0) { appelerMouette(d.cuisines[1 - k]); e.ev.push({ n: "envoi", x: v.x, z: v.z }); } });
  return d;
}
/* score ramené au débit de l'équipe : une équipe de 3 contre 4 reste juste */
export const scoreDuel = (e) => Math.round(e.score / debit(e.n) * debit(4));
