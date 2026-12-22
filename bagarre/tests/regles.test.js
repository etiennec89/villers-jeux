// Entrées, couleurs, tableau final, fin de match. node --test bagarre/tests/
import test from "node:test"; import assert from "node:assert/strict";
import { creerPartie, avancer } from "../sim.js"; import { SCENE } from "../scenes.js"; import { STYLES, STYLE, PAR_ACTION, separer, formerStick, couleursDistinctes, ecartCouleur, tableau, points } from "../regles.js";
const J = (n, o = {}) => creerPartie({ joueurs: Array.from({ length: n }, (_, i) => ({ cle: "j" + i, style: STYLES[i % 6].id, equipe: i % 2 })), scene: "digue", compte: 0, objets: false, ...o });
/* le podium du kit donne le même rang à deux voisins qui ont les mêmes points */
const rangsKit = (l) => l.reduce((r, x, i) => [...r, i && x.points === l[i - 1].points ? r[i - 1] : i + 1], []);

test("trois boutons dans les deux compteurs du kit, même après des paquets perdus et un tour de compteur", () => {
  let b = 250, vu = 250, t = 0, a = 0; for (let k = 0; k < 400; k++) { const act = k % 5 === 0; b = (b + (act ? PAR_ACTION : 1)) & 255; if (k % 3 === 2 || k === 399) { const s = separer((b - vu) & 255); vu = b; t += s.t; a += s.a; } }
  assert.deepEqual([t, a], [320, 80]);
});
test("stick : zone morte, course à fond dès 80 %, haut de l'écran = y positif", () => { assert.deepEqual(formerStick(0.1, -0.05), { x: 0, y: 0 }); assert.equal(formerStick(0.8, 0).x, 1); assert.equal(formerStick(-1, 0).x, -1); assert.equal(formerStick(0, -1).y, 1); assert.ok(formerStick(0.4, 0).x < 0.6); });
test("couleurs : huit joueurs aux teintes voisines finissent tous bien distincts", () => {
  const c = couleursDistinctes(["#ffcc00", "#ffc933", "#e8c060", "#d9a520", "#ffd040", "#f0b000", "#ffbb11", "#eecc44"]); assert.equal(c[0], "#ffcc00");
  for (let i = 0; i < 8; i++) for (let k = 0; k < i; k++) assert.ok(ecartCouleur(c[i], c[k]) > 100, c[i] + " " + c[k]); assert.deepEqual(couleursDistinctes(["#cc0000", "#0044cc"]), ["#cc0000", "#0044cc"]);
});
test("tableau : les rangs du podium suivent toujours le classement du jeu", () => {
  const E = J(4, { mode: "vies", vies: 3 }); E.F[0].vies = 2; [[1, 3], [2, 1], [3, 2]].forEach(([i, s]) => { E.F[i].vies = 0; E.F[i].sorti = s; }); // deux sorties dans la même seconde
  const l = tableau(E, [0, 3000, 1210, 1200]); assert.deepEqual(l.map((r) => r.i), [0, 1, 3, 2]); assert.deepEqual(rangsKit(l), [1, 2, 3, 4]); assert.equal(l[0].points, "2 vies");
  const T = J(3); T.F[0].pousses = T.F[1].pousses = 2; T.F[0].bonus = 99; T.F[1].bonus = 1; const m = tableau(T); assert.deepEqual(rangsKit(m), [1, 2, 3]); assert.equal(m[0].points, points(T.F[0]) + 1); // point en or
  const Z = J(2); assert.deepEqual(rangsKit(tableau(Z)), [1, 1]);
  const Q = J(4, { equipes: true }); Q.F[1].pousses = 3; Q.F[0].chutes = 1; const q = tableau(Q); assert.deepEqual(q.map((r) => r.i % 2), [1, 1, 0, 0]); assert.deepEqual(rangsKit(q), [1, 1, 3, 3]); q.forEach((r) => assert.ok(r.note));
});
test("après le coup de sifflet : on retombe, plus aucun point ne bouge", () => {
  const E = J(3, { duree: 1 }); while (E.phase !== "fini") avancer(E, [{ x: 1, y: 0, s: 0, t: 0, a: 0 }]); const f = E.F[1]; f.y = 4; f.vy = 0; f.sol = -1; E.F[2].x = 15; E.F[2].sol = -1; const av = E.F.map(points);
  for (let i = 0; i < 170; i++) { avancer(E, E.F.map(() => ({ x: 1, y: 0, s: 1, t: 1, a: 1 }))); assert.ok(E.evts.every((e) => !["touche", "ploufGeant", "tir"].includes(e.t))); }
  assert.ok(f.sol >= 0); assert.equal(E.finT, 170); assert.deepEqual(E.F.map(points), av);
});
test("marteler un seul coup n'enferme personne : contrôle repris en 1,6 s au plus", () => {
  const D = { neutre: [0, 0], cote: [1, 0], haut: [0, 1], bas: [0, -1] };
  for (const style of STYLES.map((s) => s.id)) for (const k in D) { const E = J(2, { duree: 40, graine: 3 }); E.F[0].style = style; let c = 0, pire = 0;
    while (E.phase !== "fini") { const [f, v] = E.F, dx = v.x - f.x, s = Math.sign(dx) || 1, pres = Math.abs(dx) < 1.7 && Math.abs(v.y - f.y) < 2.2, t = E.tic % 4 === 0;
      avancer(E, [{ x: pres ? D[k][0] * s : s, y: pres ? D[k][1] : 0, s: !pres && v.y - f.y > 1.5 && t ? 1 : 0, t: pres && t ? 1 : 0, a: 0, sh: true }, { x: -s, y: 0, s: E.tic % 6 ? 0 : 1, t: 0, a: 0, sh: true }]); c = v.etat === "etourdi" || v.gel > 0 ? c + 1 : 0; pire = Math.max(pire, c); }
    assert.ok(pire <= 96, style + " " + k + " : " + (pire / 60).toFixed(2) + " s"); }
});
test("un style ou une scène bricolés par un téléphone sont refusés", () => { for (const m of ["constructor", "__proto__", "toString", "", undefined]) { assert.ok(!STYLE[m], String(m)); assert.ok(!SCENE[m], String(m)); } assert.equal(STYLE.rapide.id, "rapide"); assert.equal(SCENE.digue.id, "digue"); });
test("vies, temps limite atteint : à égalité de vies le plus sec gagne, et le podium le dit", () => {
  const E = J(3, { mode: "vies", vies: 3, duree: 1 }); E.F[0].trempe = 80; E.F[1].trempe = 20; E.F[2].vies = 1; while (E.phase !== "fini") avancer(E, []); const l = tableau(E);
  assert.deepEqual(l.map((r) => r.i), [1, 0, 2]); assert.deepEqual(l.map((r) => r.points), ["3 vies", "3 vies, plus trempé", "1 vie"]); assert.deepEqual(rangsKit(l), [1, 2, 3]);
  const N = J(2, { mode: "vies", vies: 1 }); N.F.forEach((f) => { f.vies = 0; f.sorti = 500; }); assert.deepEqual(rangsKit(tableau(N, [500, 500])), [1, 1]);
});
