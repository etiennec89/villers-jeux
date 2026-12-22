// Défauts trouvés à la relecture : des joueurs font n'importe quoi, puis les robots (ou les flèches d'aide) doivent s'en sortir. ~10 s
import test from "node:test"; import assert from "node:assert/strict";
import { creerEtat, entree, avancer, DT, SOL_MAX, primes } from "../regles.js"; import { NIVEAUX, DUELS } from "../niveaux.js"; import { creerBot, jouerBot, conseil, decider } from "../bot.js";
const chefs = (n) => Array.from({ length: n }, (_, k) => ({ cle: "c" + k })), hasard = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;
const LABO = { id: "labo", nom: "Labo", ingredients: ["sucre", "fraise", "chocolat"], recettes: [["sucre"], ["chocolat", "fraise"]], cadence: 9999, patience: 60, repere: [100, 200, 300, 400], plan: ["#PB1K2A3#SVRT#", "#............#", "#............#", "##############"] };
const labo = (n = 1) => { const e = creerEtat({ niveau: LABO, chefs: chefs(n), graine: 3 }); e.prochaine = 9999; return e; }, poste = (e, t, k = 0) => e.postes.filter((p) => p.type === t)[k];
const demander = (e, garn) => e.commandes.push({ id: e.ids++, garn, patience: 60, reste: 60, points: 25, car: false }), robots = (e, s) => { const b = new Map(e.chefs.map((c) => [c.cle, creerBot()])); for (let k = 0; k < s / DT; k++) { for (const c of e.chefs) entree(e, c.cle, jouerBot(e, c, b, DT)); avancer(e); } };

test("cuisine en désordre : quand les robots reprennent la main, plus personne ne reste planté", () => {
  for (const N of [...NIVEAUX, ...DUELS]) for (const n of [1, 2, 8]) for (const graine of [1, 2]) {
    const e = creerEtat({ niveau: N, chefs: chefs(n), graine, duree: 125 }), h = hasard(graine * 77 + 1);
    for (let q = 0; q < 60 * 60; q++) { if (q % 14 === 0) for (const c of e.chefs) { const a = h() * 7; entree(e, c.cle, { x: Math.cos(a), y: Math.sin(a), a: h() < 0.6 ? 1 : 0, b: h() < 0.3 ? 1 : 0 }); } avancer(e); }
    const bots = new Map(e.chefs.map((c) => [c.cle, creerBot({ delai: 0.4 })])); let avant = "", fige = 0;
    while (!e.fini) { for (const c of e.chefs) entree(e, c.cle, jouerBot(e, c, bots, DT)); avancer(e); const s = e.servies + e.chefs.map((c) => (c.main ? c.main.id : "") + "/" + c.travail).join() + e.postes.map((p) => (p.objet ? p.objet.id : "") + "/" + p.allume + p.sales + p.n).join(); fige = s === avant ? fige + DT : 0; avant = s; assert.ok(fige < 25, `${N.id}, ${n} cuistots, graine ${graine} : plus rien ne bouge à ${e.t.toFixed(0)} s`); }
  }
});
test("une louche de pâte oubliée sur un plan de travail est reprise", () => { const e = labo(); demander(e, ["sucre"]); for (const k of [0, 1]) poste(e, "plan", k).objet = { id: 80 + k, t: "pate" }; assert.ok(conseil(e, e.chefs[0], []), "la flèche d'aide propose quelque chose"); robots(e, 40); assert.ok(e.servies >= 1); });
test("la seule planche encombrée par du sucre est libérée", () => { const e = labo(); demander(e, ["chocolat", "fraise"]); poste(e, "planche").objet = { id: 80, t: "ing", k: "sucre", coupe: false }; robots(e, 55); assert.ok(e.servies >= 1); });
test("un objet par terre devant la jatte n'arrête pas le robot", () => { const e = labo(), p = poste(e, "pate"); demander(e, ["sucre"]); e.sols.push({ id: 80, objet: { id: 80, t: "ing", k: "chocolat", coupe: false }, x: p.x + 0.8, z: 1.4, t: 0 }); robots(e, 45); assert.ok(e.servies >= 1); });
test("toutes les assiettes prises, crêpe pliée sur la planche : le robot trouve quand même quoi faire", () => { const e = labo(); demander(e, ["sucre"]); demander(e, ["sucre"]); const cr = (pliee) => ({ id: e.ids++, t: "crepe", cuit: 8, garn: ["sucre"], pliee }); poste(e, "pile").n = 0; poste(e, "planche").objet = cr(true); poste(e, "plan").objet = { id: 81, t: "assiette", crepe: cr(false) }; assert.ok(decider(e, e.chefs[0], [])); robots(e, 45); assert.ok(e.servies >= 1); });
test("ingrédients jetés par terre sans fin : le sol reste limité", () => { const e = labo(), c = e.chefs[0]; for (let k = 0; k < 60; k++) { c.main = { id: e.ids++, t: "ing", k: "sucre", coupe: false }; Object.assign(c, { x: 6, z: 1.5, dx: 0.6, dz: 0.8 }); entree(e, c.cle, { b: 1 }); for (let q = 0; q < 40; q++) avancer(e); } assert.ok(e.sols.length > 5 && e.sols.length <= SOL_MAX, String(e.sols.length)); });
test("un mot d'aide quand le bouton ne peut rien faire", () => {
  const dit = (type, main, f = () => {}) => { const e = labo(), c = e.chefs[0], p = poste(e, type); f(p); poste(e, "planche").objet = { id: 90, t: "ing", k: "sucre", coupe: false }; Object.assign(c, { x: p.x, z: 1.35, dx: 0, dz: -1, main }); entree(e, c.cle, { a: 1 }); avancer(e); const v = e.ev.find((x) => x.n === "rien"); return v && v.pourquoi; };
  assert.equal(dit("bac", { t: "assiette", crepe: null }), "pleines"); assert.equal(dit("evier", null), "vaisselle"); assert.equal(dit("billig", null, (p) => { p.allume = false; p.objet = { t: "crepe", cuit: 1, garn: [], pliee: false }; }), "eteint", "éteint : ça ne cuit pas");
});
test("à plusieurs, les premières commandes arrivent vite : personne n'attend les bras croisés", () => { for (const [n, nb] of [[2, 2], [4, 3], [8, 4]]) { const e = creerEtat({ niveau: 0, chefs: chefs(n) }); for (let k = 0; k < 10 / DT; k++) avancer(e); assert.ok(e.demandees >= nb, n + " cuistots : " + e.demandees); } });
test("textes : aucun « bouton B » (les téléphones montrent un bouton rouge et un bleu) et huit titres différents même sans rien faire", () => {
  for (const N of [...NIVEAUX, ...DUELS]) assert.doesNotMatch(N.astuce, /\bavec [AB]\b/); const p = primes(chefs(8).map((c) => ({ ...c, stats: {} }))); assert.equal(new Set(Object.values(p).map((x) => x.titre)).size, 8);
});
test("demi-tour exact : au clavier, le cuistot se retourne (il restait dos au poste)", () => { for (const [x, y] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) { const e = labo(), c = e.chefs[0]; Object.assign(c, { x: 6, z: 2, dx: -x, dz: -y }); entree(e, c.cle, { x, y }); for (let k = 0; k < 0.3 / DT; k++) avancer(e); assert.ok(c.dx * x + c.dz * y > 0.9, `vers ${x}, ${y} : ${c.dx.toFixed(2)}, ${c.dz.toFixed(2)}`); } });
