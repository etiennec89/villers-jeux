import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../regles.js"; import { hasard } from "./reseau-simule.js";

const soiree = (vus, duree, niveau, graine) => { const h = hasard(graine), t = R.creerTirage({ vus, niveau, hasard: h }), l = []; for (const m of R.programme(duree, h)) for (let i = 0; i < m.nb; i++) l.push(t.tirer(R.MANCHES[m.id].type)); return { l, vus: t.memoire() }; };

test("tirage : jamais deux fois la même question, des soirées entières sans répétition", () => {
  let vus = [], tout = new Set(), soirees = 0; for (let g = 1; g <= 30; g++) { const s = soiree(vus, "normale", "melange", g); assert.ok(s.l.every(Boolean)); assert.equal(new Set(s.l.map((q) => q.id)).size, s.l.length); if (s.l.some((q) => tout.has(q.id))) break; s.l.forEach((q) => tout.add(q.id)); vus = s.vus; soirees++; }
  console.log(`  parties « normales » sans aucune répétition : ${soirees}`); assert.ok(soirees >= 9);
});
test("tirage : quand tout a été vu, on reprend ce qui date le plus", () => {
  const tous = R.QUESTIONS.filter((q) => q.type === "ordre").map((q) => q.id), t = R.creerTirage({ vus: tous, hasard: hasard(3) }), l = Array.from({ length: 6 }, () => t.tirer("ordre").id); assert.deepEqual(new Set(l), new Set(tous.slice(0, 6))); assert.deepEqual(new Set(t.memoire().slice(-6)), new Set(l)); assert.equal(t.memoire().length, tous.length);
});
test("tirage : les niveaux suivent le réglage, les thèmes tournent", () => {
  for (const [niveau, interdit] of [["doux", "c"], ["corse", "f"]]) { const { l } = soiree([], "normale", niveau, 5); assert.ok(l.filter((q) => q.niveau === interdit).length <= 1, niveau); }
  const { l } = soiree([], "normale", "melange", 6), n = {}; l.forEach((q) => { n[q.theme] = (n[q.theme] || 0) + 1; }); assert.equal(Object.keys(n).length, 10); assert.ok(Math.max(...Object.values(n)) <= 7, JSON.stringify(n));
});
test("poser : la bonne réponse suit le mélange, l'ordre proposé n'est jamais déjà bon", () => {
  const h = hasard(7), places = [0, 0, 0, 0]; for (const q of R.QUESTIONS) { const p = R.poser(q, h); if (q.fausses) { assert.equal(p.choix[p.bonne], q.bonne); places[p.bonne]++; } if (q.type === "ordre") { assert.notDeepEqual(p.choix, q.suite); assert.deepEqual(p.bonOrdre.map((i) => p.choix[i]), q.suite); } }
  assert.ok(Math.min(...places) > 40, places.join());
});
test("programme : commence par les cabines, finit par la finale, jamais deux manches identiques de suite", () => {
  for (const d of ["courte", "normale", "longue"]) for (let g = 1; g < 40; g++) { const p = R.programme(d, hasard(g)); assert.equal(p[0].id, "cabines"); assert.equal(p.at(-1).id, "finale"); assert.ok(p.every((m, i) => !i || m.id !== p[i - 1].id), d); }
});
test("points : la rapidité compte un peu, jamais plus que la justesse", () => {
  assert.equal(R.pointsChoix(false, 100, 16), 0); assert.equal(R.pointsChoix(true, 1000, 16), 150); assert.equal(R.pointsChoix(true, 16000, 16), 100); assert.equal(R.pointsChoix(true, null, 16), 100); assert.ok(R.pointsChoix(true, 4000, 16) > R.pointsChoix(true, 8000, 16));
  assert.deepEqual([1, 2, 5, 9].map((s) => R.pointsVraiFaux(true, s)), [40, 50, 80, 80]); assert.equal(R.pointsVraiFaux(false, 0), 0); assert.equal(R.ajouter(30, -50), 0);
});
test("estimation : le plus proche gagne, égalités partagées, réponses vides ignorées", () => {
  const l = R.pointsEstimation(new Map([["a", 95], ["b", 105], ["c", 140], ["d", NaN], ["e", 300]]), 100); assert.deepEqual(l.map((x) => [x.j, x.rang]), [["a", 1], ["b", 1], ["c", 3], ["e", 4]]); assert.equal(l[0].points, 150); assert.equal(l[1].points, 150); assert.ok(l[2].points > l[3].points && l[3].points > 0);
  assert.equal(R.pointsEstimation(new Map([["a", 12]]), 12)[0].points, 200); assert.deepEqual(R.pointsEstimation(new Map(), 5), []);
});
test("ordre : sans-faute, presque, à l'envers, triche", () => {
  assert.equal(R.pointsOrdre([2, 0, 3, 1], [2, 0, 3, 1], 1000, 26).points, 150); assert.equal(R.pointsOrdre([0, 2, 3, 1], [2, 0, 3, 1], 1000, 26).points, 75); assert.equal(R.pointsOrdre([1, 3, 0, 2], [2, 0, 3, 1], 1000, 26).points, 0);
  for (const t of [null, [0, 0, 1, 2], [0, 1], [0, 1, 2, 9], "0123"]) assert.equal(R.pointsOrdre(t, [2, 0, 3, 1], 0, 26).points, 0);
});
test("criée : bourse plafonnée, crédit aux plus pauvres, miser rien rapporte peu", () => {
  assert.equal(R.bourse(0), 100); assert.equal(R.bourse(5000), 400); assert.equal(R.montantMise(1000, 3), 400); assert.equal(R.montantMise(210, 1), 50); assert.equal(R.montantMise(210, 99), 50); assert.deepEqual([R.gainCriee(0, true), R.gainCriee(0, false), R.gainCriee(200, true), R.gainCriee(200, false)], [20, 0, 200, -200]);
});
test("finale : départ selon les points, + 2, le plus rapide + 1, bouée", () => {
  assert.deepEqual(R.marchesDepart([1000, 500, 0]), [5, 3, 0]); assert.deepEqual(R.marchesDepart([0, 0]), [0, 0]); assert.deepEqual(R.marchesDepart([300, 300]), [5, 5]);
  const c = (marche, ...l) => ({ marche, reponses: l.map(([juste, reaction]) => ({ juste, reaction })) });
  assert.deepEqual(R.monter([c(5, [true, 3000]), c(3, [true, 2000]), c(0, [false, 100]), c(1, [true, 5000])], 2).map((x) => x.gain), [2, 3, 0, 3]);
  assert.deepEqual(R.monter([c(4, [true, 3000], [false, 10]), c(4, [true, 4000], [true, 5000])], 0).map((x) => x.gain), [2, 2]); assert.deepEqual(R.monter([c(0), c(0, [false, 1])], 0).map((x) => x.gain), [0, 0]);
});
test("finale : du suspense, mais le début compte (20 000 soirées simulées)", () => {
  const h = hasard(12), N = 20000, bilan = {}; for (const n of [4, 8, 16]) {
    let tete = 0, dernier = 0; for (let k = 0; k < N / 4; k++) {
      const force = Array.from({ length: n }, () => 0.45 + h() * 0.3), scores = force.map((f) => { let s = 0; for (let i = 0; i < 24; i++) if (h() < f) s += 100 + h() * 50; return s; }), m = R.marchesDepart(scores), meneur = scores.indexOf(Math.max(...scores)), queue = scores.indexOf(Math.min(...scores));
      for (let q = 0; q < 6; q++) { const g = R.monter(m.map((marche, i) => ({ marche, reponses: [{ juste: h() < force[i], reaction: 1000 + h() * 9000 }] })), R.niveauMer(q)); g.forEach((x, i) => { m[i] += x.gain; }); }
      const max = Math.max(...m), v = m.map((x, i) => (x === max ? i : -1)).filter((i) => i >= 0), g = v[Math.floor(h() * v.length)]; if (g === meneur) tete++; if (g === queue) dernier++; }
    bilan[n] = [tete / (N / 4), dernier / (N / 4)]; }
  for (const n in bilan) console.log(`  ${n} joueurs : le meneur avant la finale gagne ${(100 * bilan[n][0]).toFixed(0)} % des soirées (hasard pur : ${(100 / n).toFixed(0)} %), le dernier ${(100 * bilan[n][1]).toFixed(1)} %`);
  for (const n in bilan) { assert.ok(bilan[n][0] > 1.5 / n && bilan[n][0] < 0.7); assert.ok(bilan[n][1] > 0.002); }
});
test("égalité en tête : estimation, puis rapidité, puis victoire partagée", () => {
  assert.deepEqual(R.departager([{ j: "a", ecart: 5, reaction: 900 }, { j: "b", ecart: 3, reaction: 9000 }]), ["b"]); assert.deepEqual(R.departager([{ j: "a", ecart: 3, reaction: 900 }, { j: "b", ecart: 3, reaction: 800 }]), ["b"]); assert.deepEqual(R.departager([{ j: "a", ecart: Infinity, reaction: Infinity }, { j: "b", ecart: Infinity, reaction: Infinity }]), ["a", "b"]);
  assert.deepEqual(R.classer([{ cle: "a", points: 5 }, { cle: "b", points: 9 }, { cle: "c", points: 5 }, { cle: "d", points: 1 }]).map((x) => x.rang), [1, 2, 2, 4]);
});
test("équipes : tailles égales à un près, moyenne équitable", () => {
  for (const [n, nb] of [[7, 2], [24, 4], [2, 4], [11, 3]]) { const m = R.repartir(Array.from({ length: n }, (_, i) => i), nb, hasard(n)), t = {}; m.forEach((e) => { t[e] = (t[e] || 0) + 1; }); const v = Object.values(t); assert.equal(v.length, Math.min(n, nb)); assert.ok(Math.max(...v) - Math.min(...v) <= 1); }
  assert.equal(R.scoreEquipe([100, 200]), 150); assert.equal(R.scoreEquipe([]), 0);
});

/* ---- défauts trouvés à la relecture ---- */
test("réglage « Faciles » : la finale et la dernière criée ne posent pas de question corsée ; « Corsées » n'en pose pas de facile", () => {
  for (const n of ["doux", "melange", "corse"]) assert.equal(R.NIVEAUX_FINALE[n].length, 6);
  assert.ok(!R.NIVEAUX_FINALE.doux.includes("c")); assert.ok(!R.NIVEAUX_FINALE.corse.includes("f")); assert.equal(R.niveauCriee("doux"), "m"); assert.equal(R.niveauCriee("corse"), "c"); assert.equal(R.niveauFinale("inconnu", 0), "f");
});
test("finale : le meilleur parcours possible tient dans l'escalier, départage compris", () => {
  for (const nb of [1, 5, 6]) { let m = [R.FINALE.avance, 0]; for (let q = 0; q < nb; q++) { const g = R.monter(m.map((marche, i) => ({ marche, reponses: [{ juste: true, reaction: i ? 2000 : 1000 }] })), R.niveauMer(q)); m = m.map((x, i) => x + g[i].gain); } assert.ok(Math.max(...m) + 1 <= R.nbMarches(nb) - 1, nb + " questions : marche " + Math.max(...m) + " sur " + R.nbMarches(nb)); }
});
test("podium : à marche égale, les points gagnés avant la finale passent devant l'ordre d'arrivée dans la salle", () => {
  const seul = (cle, marche, score) => ({ marche, points: score, membres: [{ cle, score }] }), l = R.classementFinal([seul("a", 5, 100), seul("b", 9, 0), seul("c", 5, 900), seul("d", 5, 400)]); assert.deepEqual(l.map((x) => x.j.cle), ["b", "c", "d", "a"]);
  const E = R.classementFinal([{ marche: 3, points: 50, membres: [{ cle: "x", score: 10 }, { cle: "y", score: 90 }] }, { marche: 3, points: 60, membres: [{ cle: "z", score: 60 }] }]); assert.deepEqual(E.map((x) => x.j.cle), ["z", "y", "x"]);
});
test("podium à plus de huit : le quatrième à égalité avec le troisième a la même écriture, donc le même rang ; la liste étroite reste toujours abrégée", () => {
  const courts = (marches) => { const l = R.classementFinal(marches.map((marche, i) => ({ marche, points: 100 - i, membres: [{ cle: "j" + i, score: 100 - i }] }))); return l.map((x, i) => (R.marcheCourte(l, i) ? "c" : "l")).join(""); };
  assert.equal(courts([9, 7, 5, 5, 5, 4, 4, 1, 0]), "ccccccccc"); assert.equal(courts([9, 7, 6, 5, 5, 4, 4, 1, 0]), "lllcccccc"); assert.equal(courts([9, 7, 5, 5, 5, 4, 4, 1]), "llllllll");
});
test("vrai ou faux : assez de temps pour lire la plus longue affirmation (15 caractères par seconde) et décider en 3 s", () => { const max = Math.max(...R.QUESTIONS.filter((q) => q.type === "vraifaux").map((q) => q.texte.length)); assert.ok(R.MANCHES.maree.temps >= max / 15 + 3, max + " caractères"); });
