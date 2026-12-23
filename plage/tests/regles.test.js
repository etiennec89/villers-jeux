import test from "node:test"; import assert from "node:assert/strict";
import { EPREUVES, jouables, tirer, rangs, points, classer, adapter, EPREUVE } from "../regles.js";
test("chaque épreuve tient en une phrase courte", () => { for (const e of EPREUVES) { assert.ok(e.regle.length <= 90, e.id); assert.ok(e.duree >= 30 && e.duree <= 62, e.id); assert.ok(e.picto && e.a); } assert.ok(EPREUVES.length >= 6); });
test("le tirage est sans doublon, reproductible et adapté au nombre de joueurs", () => {
  for (let g = 1; g < 200; g++) { const L = tirer(5, 8, g); assert.equal(new Set(L).size, 5); assert.deepEqual(L, tirer(5, 8, g)); assert.ok(L.some((id) => EPREUVE[id].equipes)); assert.ok(!tirer(8, 1, g).includes("volley")); }
  assert.equal(tirer(8, 20, 3).length, 8); assert.ok(new Set(Array.from({ length: 60 }, (_, g) => tirer(5, 6, g).join())).size > 40);
});
test("rangs avec égalités", () => { assert.deepEqual(rangs([5, 9, 5, 1]), [2, 1, 2, 4]); });
test("points : barème, égalités, équipes, finale double", () => {
  assert.deepEqual(points([{ rang: 1 }, { rang: 2 }, { rang: 2 }, { rang: 12 }], false), [10, 8, 8, 1]);
  assert.deepEqual(points([{ rang: 1 }, { rang: 7 }], true), [20, 4]);
  assert.deepEqual(points([{ rang: 1, equipe: 0, pour: 5, contre: 2 }, { rang: 2, equipe: 1, pour: 2, contre: 5 }]), [8, 3]);
  assert.deepEqual(points([{ rang: 1, equipe: 0, pour: 2, contre: 2 }]), [5]);
});
test("classement général départagé par les victoires", () => { assert.deepEqual(classer([{ total: 12, victoires: 0 }, { total: 20, victoires: 1 }, { total: 12, victoires: 1 }]).map((x) => x.i), [1, 2, 0]); });
test("épreuves au choix : ordre gardé, sans doublon, la bulle géante passe son tour en solo", () => { assert.deepEqual(jouables(["volley", "sac", "sac", "rien", "maree"], 2), ["volley", "sac", "maree"]); assert.deepEqual(jouables(["volley", "sac"], 1), ["sac"]); assert.deepEqual(jouables(undefined, 4), []); });
test("reprise à moins de joueurs : l'épreuve injouable est remplacée, sans doublon", () => { assert.deepEqual(adapter(["sac", "volley", "chars"], 2), ["sac", "volley", "chars"]); const L = adapter(["sac", "volley", "chars"], 1); assert.equal(L.length, 3); assert.equal(L[0], "sac"); assert.ok(!L.includes("volley")); assert.equal(new Set(L).size, 3); });
