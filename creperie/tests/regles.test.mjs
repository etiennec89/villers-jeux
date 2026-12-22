import test from "node:test"; import assert from "node:assert/strict";
import { creerEtat, entree, avancer, DT, R, INGREDIENTS, lirePlan, marchable, garnissable, creerDuel, avancerDuel, primes, contribution, seuils, scoreDuel, appelerMouette, COUPURE, travailDe, crepeDe, debit } from "../regles.js";
import { NIVEAUX, DUELS } from "../niveaux.js";
const TOUS = [...NIVEAUX, ...DUELS];
/* petite cuisine de test : une ligne de postes en haut, sans évènement */
const LABO = { id: "labo", nom: "Labo", ingredients: ["sucre", "fraise", "chocolat"], recettes: [["sucre"], ["chocolat", "fraise"]], cadence: 9999, patience: 60, repere: [100, 200, 300, 400], plan: ["PB1K2A3#SVRT#", "#...........#", "#...........#", "#############"] };
const labo = (n = 1, plus = {}) => { const e = creerEtat({ niveau: { ...LABO, ...plus }, chefs: Array.from({ length: n }, (_, k) => ({ cle: "c" + k })), graine: 3 }); e.prochaine = 9999; return e; };
const poste = (e, t, k = 0) => e.postes.filter((p) => p.type === t)[k];
const devant = (e, c, p) => { c.x = p.x; c.z = 1.35; c.dx = 0; c.dz = -1; };
const faire = (e, c, p, m = { a: 1 }) => { devant(e, c, p); entree(e, c.cle, { x: 0, y: 0, a: 0, b: 0, ...m }); avancer(e); };
const passer = (e, s) => { for (let k = 0; k < s / DT; k++) avancer(e); };
const demander = (e, garn, patience = 60) => e.commandes.push({ id: e.ids++, garn, patience, reste: patience, points: 25, car: false });

test("plans : rectangulaires, complets, tout est accessible pour chaque nombre de cuistots", () => {
  for (const N of TOUS) for (const n of [1, 3, 4, 5, 8]) {
    const e = creerEtat({ niveau: N, chefs: Array.from({ length: n }, (_, k) => ({ cle: "c" + k })) });
    assert.ok(N.plan.every((l) => l.length === e.W), N.id + " : lignes de même longueur"); assert.ok(e.W <= 15 && e.L <= 8, N.id + " : lisible à la télé");
    for (const t of ["pate", "billig", "planche", "pile", "service", "retour", "evier", "poubelle"]) assert.ok(poste(e, t), N.id + " : " + t);
    for (const r of N.recettes) for (const g of r) { assert.ok(INGREDIENTS[g], g); assert.ok(e.postes.some((p) => p.ing === g), N.id + " : bac de " + g); }
    // parcours depuis le premier cuistot, marée basse
    const vu = new Set(), f = [[Math.floor(e.chefs[0].x), Math.floor(e.chefs[0].z)]]; while (f.length) { const [i, j] = f.pop(), k = i + "," + j; if (vu.has(k) || !marchable(e, i, j)) continue; vu.add(k); f.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    for (const p of e.postes) if (p.type !== "plan") assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => vu.has((p.i + a) + "," + (p.j + b))), `${N.id} n=${n} : ${p.type} (${p.i}, ${p.j}) accessible`);
    for (const c of e.chefs) assert.ok(vu.has(Math.floor(c.x) + "," + Math.floor(c.z)), N.id + " : départ au sec");
    // pas de fuite : on ne sort jamais de la cuisine
    for (const k of vu) { const [i, j] = k.split(",").map(Number); assert.ok(i > 0 && j > 0 && i < e.W - 1 && j < e.L - 1, N.id + " : fermée"); }
  }
});

test("chaîne complète : pâte, cuisson, garniture, assiette, pliage, service, vaisselle", () => {
  const e = labo(), c = e.chefs[0]; demander(e, ["sucre"]);
  faire(e, c, poste(e, "pate")); assert.equal(c.main.t, "pate");
  const b = poste(e, "billig"); faire(e, c, b); assert.equal(c.main, null); assert.equal(b.objet.t, "crepe");
  faire(e, c, b); assert.equal(c.main, null, "pas cuite : on ne peut pas la prendre");
  faire(e, c, poste(e, "bac", 0)); faire(e, c, b); assert.deepEqual(b.objet.garn, ["sucre"], "on garnit pendant la cuisson");
  passer(e, R.cuisson); faire(e, c, poste(e, "pile")); assert.equal(c.main.t, "assiette"); faire(e, c, b); assert.ok(c.main.crepe);
  const s = poste(e, "service"); faire(e, c, s); assert.equal(e.servies, 0, "pas pliée : refusée, mais gardée en main"); assert.ok(c.main.crepe);
  const k = poste(e, "planche"); faire(e, c, k); assert.equal(c.main, null); faire(e, c, k, { b: 1 }); passer(e, R.plier + 0.1); assert.ok(k.objet.crepe.pliee, "un seul appui sur B suffit");
  faire(e, c, k); faire(e, c, s); assert.equal(e.servies, 1); assert.ok(e.score >= 25); assert.equal(e.commandes.length, 0);
  passer(e, R.retourAssiette + 0.1); const r = poste(e, "retour"); assert.equal(r.n, 1); faire(e, c, r); assert.equal(c.main.t, "sales");
  const v = poste(e, "evier"); faire(e, c, v); faire(e, c, v, { b: 1 }); passer(e, R.laver + 0.1); assert.equal(v.propres, 1); faire(e, c, v); assert.equal(c.main.t, "assiette");
  assert.deepEqual([c.stats.pate, c.stats.garnir, c.stats.plier, c.stats.servir, c.stats.laver], [1, 1, 1, 1, 1]);
});

test("garniture : seulement ce qui mène à une recette, jamais deux fois, fruits coupés d'abord", () => {
  const e = labo(), cr = { cuit: 9, garn: [], pliee: false }, ing = (k, coupe) => ({ t: "ing", k, coupe });
  assert.ok(garnissable(e, cr, ing("sucre"))); assert.ok(!garnissable(e, cr, ing("fraise", false))); assert.ok(garnissable(e, cr, ing("fraise", true)));
  cr.garn = ["chocolat"]; assert.ok(!garnissable(e, cr, ing("sucre"))); assert.ok(!garnissable(e, cr, ing("chocolat"))); assert.ok(garnissable(e, cr, ing("fraise", true))); cr.pliee = true; assert.ok(!garnissable(e, cr, ing("fraise", true)));
  const c = e.chefs[0], k = poste(e, "planche"); faire(e, c, poste(e, "bac", 1)); faire(e, c, k); faire(e, c, k, { b: 1 }); passer(e, R.couper + 0.1); assert.ok(k.objet.coupe);
});

test("cuisson : bonne longtemps, puis brûlée et bonne pour la poubelle", () => {
  const e = labo(), c = e.chefs[0], b = poste(e, "billig"); faire(e, c, poste(e, "pate")); faire(e, c, b); c.x = 11.5; passer(e, R.cuisson + R.brule + 0.2); assert.equal(e.brulees, 1);
  faire(e, c, b); assert.equal(c.main.t, "crepe"); faire(e, c, poste(e, "plan", 0)); const p = poste(e, "plan", 0); assert.ok(p.objet); faire(e, c, p); faire(e, c, poste(e, "poubelle")); assert.equal(c.main, null);
});

test("passer de main en main et lancer : le copain aux mains vides attrape", () => {
  const e = labo(2), [a, b] = e.chefs; a.main = { id: 90, t: "ing", k: "sucre", coupe: false }; a.x = 4; a.z = 2.4; a.dx = 1; a.dz = 0; b.x = 5; b.z = 2.4; entree(e, "c0", { a: 1 }); avancer(e); assert.equal(b.main && b.main.k, "sucre"); assert.equal(a.main, null);
  a.main = b.main; b.main = null; b.x = 9; a.dx = 1; a.dz = 0; entree(e, "c0", { b: 1 }); avancer(e); assert.equal(e.vols.length, 1); passer(e, 1); assert.equal(b.main && b.main.k, "sucre", "rattrapé"); assert.equal(b.stats.rattraper, 1);
  // sans personne : ça tombe par terre et ça se ramasse
  b.x = 1.5; b.z = 1.5; b.main = null; a.main = { id: 91, t: "ing", k: "sucre", coupe: false }; a.x = 6; a.dx = 0.2; a.dz = 0.98; a.z = 1.4; entree(e, "c0", { b: 1 }); passer(e, 1); assert.equal(e.sols.length + e.postes.filter((p) => p.objet && p.objet.id === 91).length, 1, "rien ne disparaît");
});

test("marée : elle coupe la cuisine, ramène les cuistots au sec avec leur plat, et repart", () => {
  const N = NIVEAUX.find((x) => x.id === "maree"), e = creerEtat({ niveau: N, chefs: [{ cle: "a" }, { cle: "b" }, { cle: "c" }, { cle: "d" }] }), c = e.chefs[0], K = e.coupures["~"];
  while (e.t < K.debut - 0.1) avancer(e); assert.ok(K.alerte, "annoncée"); c.x = 6.5; c.z = 2.5; c.main = { id: 1, t: "assiette", crepe: null };
  while (!K.coupe) avancer(e); assert.ok(!marchable(e, 6, 2)); passer(e, 1); assert.ok(marchable(e, Math.floor(c.x), Math.floor(c.z)), "au sec"); assert.ok(c.main, "il garde son plat"); assert.ok(c.x < 5 || c.x > 7.9 || c.z > 3);
  passer(e, K.haut); assert.ok(!K.coupe && marchable(e, 6, 2));
});

test("vent : éteint les billigs sauf si on se met devant ; B rallume", () => {
  const e = labo(1, { vents: [1] }), c = e.chefs[0], b = poste(e, "billig"); c.x = 9; passer(e, 5); assert.equal(b.allume, false); faire(e, c, b, { b: 1 }); passer(e, R.rallumer + 0.1); assert.ok(b.allume);
  const f = labo(1, { vents: [1] }), d = f.chefs[0], q = poste(f, "billig"); devant(f, d, q); while (f.vent.etat !== "souffle") { devant(f, d, q); avancer(f); } assert.ok(q.allume, "protégé par un cuistot");
});

test("mouette : elle vole la crêpe laissée seule, et s'enfuit si on approche", () => {
  const pose = (e) => { const p = poste(e, "plan", 0); p.objet = { id: 5, t: "crepe", cuit: 8, garn: ["sucre"], pliee: false }; appelerMouette(e); return p; };
  const e = labo(), p = pose(e); e.chefs[0].x = 1.5; passer(e, 12); assert.equal(e.volees, 1); assert.equal(p.objet, null);
  const f = labo(), q = pose(f), c = f.chefs[0]; c.x = 1.5; while (f.mouette.etat !== "picore") avancer(f); devant(f, c, q); avancer(f); assert.equal(c.stats.chasser, 1); assert.ok(q.objet); assert.equal(f.mouette.etat, "fuit");
});

test("commandes : elles expirent sans jamais mettre le score en négatif, et la série retombe", () => { const e = labo(); demander(e, ["sucre"], 1); e.serie = 5; passer(e, 1.2); assert.equal(e.ratees, 1); assert.equal(e.score, 0); assert.equal(e.serie, 0); });

test("murs : même en fonçant et en glissant, personne ne sort", () => {
  for (const N of NIVEAUX) { const e = creerEtat({ niveau: N, chefs: Array.from({ length: 8 }, (_, k) => ({ cle: "c" + k })), graine: 9 }); let g = 1; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 60 * 45; k++) { if (k % 20 === 0) for (const c of e.chefs) { const a = h() * 7; entree(e, c.cle, { x: Math.cos(a), y: Math.sin(a), a: h() < 0.3 ? 1 : 0, b: h() < 0.5 ? 1 : 0 }); } avancer(e); for (const c of e.chefs) if (!(c.emporte > 0)) assert.ok(marchable(e, Math.floor(c.x), Math.floor(c.z)), `${N.id} t=${e.t.toFixed(1)} (${c.x.toFixed(2)}, ${c.z.toFixed(2)})`); } }
});

test("assiettes : aucune ne se perd, même dans le désordre", () => {
  const e = creerEtat({ niveau: 7, chefs: Array.from({ length: 6 }, (_, k) => ({ cle: "c" + k })), graine: 4 }), total = 3 + 3; let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const compte = () => { const o = (x) => (!x ? 0 : x.t === "assiette" ? 1 : x.t === "sales" ? x.n : 0); return e.sales.length + e.postes.reduce((s, p) => s + o(p.objet) + (p.type === "pile" || p.type === "retour" ? p.n : 0) + p.sales + p.propres, 0) + e.chefs.reduce((s, c) => s + o(c.main), 0); };
  for (let k = 0; k < 60 * 120; k++) { if (k % 15 === 0) for (const c of e.chefs) { const a = h() * 7; entree(e, c.cle, { x: Math.cos(a), y: Math.sin(a), a: h() < 0.6 ? 1 : 0, b: h() < 0.3 ? 1 : 0 }); } avancer(e); assert.equal(compte(), total); }
});

test("même graine, même partie ; étoiles croissantes avec le nombre de cuistots", () => {
  const f = () => { const e = creerEtat({ niveau: 2, chefs: [{ cle: "a" }, { cle: "b" }], graine: 12 }); passer(e, 60); return JSON.stringify([e.commandes, e.chefs, e.score]); }; assert.equal(f(), f());
  for (const N of TOUS) for (let n = 1; n <= 8; n++) { const s = seuils(N, n); assert.ok(s[0] < s[1] && s[1] < s[2], N.id + " " + n + " " + s); if (n > 1) assert.ok(s[2] >= seuils(N, n - 1)[2]); }
});

test("duel : mêmes commandes, la série envoie la mouette en face, score juste à effectifs inégaux", () => {
  const d = creerDuel({ niveau: DUELS[0], equipes: [[{ cle: "a" }], [{ cle: "b" }]], graine: 5 }); for (let k = 0; k < 60 * 20; k++) avancerDuel(d); assert.deepEqual(d.cuisines[0].commandes.map((q) => q.garn), d.cuisines[1].commandes.map((q) => q.garn));
  const [x, y] = d.cuisines; const c = x.chefs[0]; x.serie = 3; c.main = { id: 1, t: "assiette", crepe: { cuit: 8, garn: [...x.commandes[0].garn], pliee: true } }; const s = x.postes.find((p) => p.type === "service"); c.x = s.i - 0.4; c.z = s.z; c.dx = 1; c.dz = 0; entree(x, "a", { a: 1 }); avancerDuel(d); assert.equal(x.serie, 4); assert.equal(y.mouettes, 1); assert.ok(x.ev.some((v) => v.n === "envoi"));
  assert.equal(scoreDuel({ score: 100, n: 4 }), 100); assert.ok(scoreDuel({ score: 100, n: 3 }) > 100); assert.ok(debit(8) > debit(4));
});

test("primes : un titre différent pour chacun, même sans rien faire", () => {
  const vide = { pate: 0, garnir: 0, couper: 0, plier: 0, servir: 0, laver: 0, chasser: 0, lancer: 0, rattraper: 0, rallumer: 0, passer: 0 }, l = [{ cle: "a", stats: { ...vide, servir: 5, laver: 1 } }, { cle: "b", stats: { ...vide, laver: 6 } }, { cle: "c", stats: { ...vide, servir: 4, chasser: 1 } }, { cle: "d", stats: vide }], p = primes(l);
  assert.equal(new Set(Object.values(p).map((x) => x.titre)).size, 4); assert.match(p.b.detail, /6 assiettes lavées/); assert.match(p.c.detail, /1 mouette chassée/); assert.equal(contribution(vide), 0); assert.ok(contribution(l[0].stats) > contribution(l[2].stats));
});
test("travaux et cibles : rien à faire sur un poste vide", () => { const e = labo(); assert.equal(travailDe(poste(e, "planche")), null); assert.equal(crepeDe(null), null); assert.equal(lirePlan(LABO, 1).W, 13); assert.ok(COUPURE.includes("~")); });
