import test from "node:test"; import assert from "node:assert/strict";
import { AIRS, CATEGORIES } from "../airs.js"; import { lire, harmoniser, arranger, accord, ARRANGEMENTS, arrangementsDuNiveau } from "../partition.js";

test("60 airs, identifiants et titres uniques, fiche complète", () => {
  assert.equal(AIRS.length, 60); assert.equal(new Set(AIRS.map((a) => a.id)).size, 60); assert.equal(new Set(AIRS.map((a) => a.titre)).size, 60);
  for (const a of AIRS) { assert.ok(a.auteur && a.date && CATEGORIES[a.cat] && a.dif >= 1 && a.dif <= 3 && a.bpm > 40 && a.bpm < 220, a.id); }
});
test("domaine public : anonyme ou traditionnel, sinon auteur mort depuis plus de 70 ans", () => {
  for (const a of AIRS) { if (a.mort) assert.ok(a.mort < 1950, a.id); else assert.match(a.auteur, /^(Traditionnel|Anonyme)/, a.id); }
});
test("chaque mesure a la bonne durée (sauf la levée et la dernière)", () => {
  for (const a of AIRS) { const p = lire(a); if (!a.m) continue;
    p.mesures.forEach((d, i) => { const bord = i === 0 || i === p.mesures.length - 1; assert.ok(bord ? d <= a.m + 1e-3 : Math.abs(d - a.m) < 1e-3, `${a.id}, mesure ${i + 1} : ${d} au lieu de ${a.m}`); }); }
});
test("des mélodies chantables : durée, étendue, nombre de notes", () => {
  for (const a of AIRS) { const p = lire(a), s = (p.duree * 60) / a.bpm, h = p.notes.map((n) => n.m);
    assert.ok(s > 7 && s < 48, `${a.id} dure ${s.toFixed(1)} s`); assert.ok(Math.max(...h) - Math.min(...h) <= (a.id === "toccata" ? 36 : 29), a.id + " : étendue"); assert.ok(p.notes.length >= 12, a.id);
    assert.ok(p.notes.every((n) => n.d > 0 && n.m > 36 && n.m < 97), a.id); }
});
test("notation : octaves, altérations, durées, liaisons, erreurs", () => {
  const f = (n) => lire({ id: "x", n, u: 1, m: 4 }).notes.map((x) => [x.t, x.d, x.m]);
  assert.deepEqual(f("C ^c, _B/ z2 c'"), [[0, 1, 60], [1, 1, 61], [2, 0.5, 70], [4.5, 1, 84]]);
  assert.deepEqual(f("E4-|E2 E2"), [[0, 6, 64], [6, 2, 64]]); assert.throws(() => f("C H"), /illisible/);
});
test("accompagnement : couvre l'air, finit au repos, colle à la mélodie", () => {
  assert.deepEqual(accord("Eb").sons, [3, 7, 10]); assert.deepEqual(accord("Am").sons, [9, 0, 4]);
  const lune = harmoniser(AIRS.find((a) => a.id === "auclair")); assert.equal(lune[0].nom, "C"); assert.equal(lune.at(-1).nom, "C");
  let bon = 0, total = 0;
  for (const a of AIRS) { const p = lire(a), h = harmoniser(a, p); if (a.acc === "-" || !a.m) { assert.equal(h.length, 0); continue; }
    assert.ok(Math.abs(h.at(-1).t + h.at(-1).d - p.duree) < 1e-6, a.id);
    for (const n of p.notes) { const c = h.find((x) => n.t >= x.t - 1e-6 && n.t < x.t + x.d - 1e-6); if (!c) continue; total += n.d; if (c.sons.includes(n.m % 12)) bon += n.d; } }
  assert.ok(bon / total > 0.68, "notes dans l'accord : " + (bon / total).toFixed(2));
});
test("arrangements : tous jouables, événements finis et triés, mélodie complète", () => {
  for (const a of AIRS) for (const s in ARRANGEMENTS) { const r = arranger(a, s); assert.equal(r.evts.filter((e) => e.melodie).length, lire(a).notes.length);
    assert.ok(r.evts.every((e, i) => Number.isFinite(e.t) && e.t >= 0 && e.d > 0 && e.m > 23 && e.m < 109 && e.v > 0 && (!i || e.t >= r.evts[i - 1].t)), a.id + " " + s); assert.ok(r.evts.length < 1200, a.id + " " + s + " " + r.evts.length); }
  for (const n of [1, 2, 3]) assert.ok(arrangementsDuNiveau(n).length >= 3); assert.ok(!arrangementsDuNiveau(1).includes("envers"));
});
