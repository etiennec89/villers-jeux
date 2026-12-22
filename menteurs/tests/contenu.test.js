// Contenu du Dico : nombre, forme, leurres. node --test menteurs/tests/
import test from "node:test"; import assert from "node:assert/strict";
import { ENTREES, PAR_ID, THEMES } from "../contenu/index.js";
import { habiller, tropProche, proches, MAX_TEXTE, nettoyer } from "../regles.js";

test("au moins 200 entrées, identifiants uniques, chaque thème bien garni", () => {
  assert.ok(ENTREES.length >= 200, String(ENTREES.length)); assert.equal(Object.keys(PAR_ID).length, ENTREES.length);
  for (const c in THEMES) assert.ok(ENTREES.filter((e) => e.cat === c).length >= 40, c + " " + ENTREES.filter((e) => e.cat === c).length);
  const t = ENTREES.map((e) => e.titre); assert.equal(new Set(t).size, t.length);
});
test("forme : textes courts, un seul trou, deux leurres, rien qui trahisse la vraie réponse", () => {
  const pb = [];
  for (const e of ENTREES) {
    if (e.trou !== (e.titre.split("___").length === 2)) pb.push(e.id + " : trou"); if (!THEMES[e.cat] || !e.nature || e.leurres.length !== 2) pb.push(e.id + " : champs");
    if (e.titre.length > 150) pb.push(e.id + " : titre long " + e.titre.length); if (e.plus.length > 110) pb.push(e.id + " : note longue");
    for (const x of [e.vraie, ...e.leurres]) { if (!x || x.length > 62 || nettoyer(x) !== x || x[0] !== x[0].toUpperCase()) pb.push(e.id + " : " + x); if (!/^[\p{Lu}\d].*\.$/u.test(habiller(x, !e.trou))) pb.push(e.id + " habillé : " + habiller(x, !e.trou)); }
  }
  assert.deepEqual(pb, []);
});
test("la vraie réponse est reconnue par ses clés ; les leurres n'y ressemblent pas et diffèrent entre eux", () => {
  const pb = [];
  for (const e of ENTREES) {
    if (!tropProche(e.vraie, { ...e, vraie: "zzz" })) pb.push(e.id + " : clés « " + e.cles + " » ne reconnaissent pas « " + e.vraie + " »");
    for (const l of e.leurres) if (tropProche(l, e)) pb.push(e.id + " : leurre trop proche « " + l + " »");
    if (proches(...e.leurres)) pb.push(e.id + " : leurres jumeaux");
  }
  assert.deepEqual(pb, []);
});
test("les longueurs ne trahissent pas la vraie : sur l'ensemble, elle n'est ni la plus longue ni la plus courte à coup sûr", () => {
  let long = 0, court = 0; for (const e of ENTREES) { const l = e.leurres.map((x) => x.length); if (e.vraie.length > Math.max(...l)) long++; if (e.vraie.length < Math.min(...l)) court++; }
  assert.ok(long / ENTREES.length < 0.5, "la plus longue : " + long); assert.ok(court / ENTREES.length < 0.6, "la plus courte : " + court); assert.ok(MAX_TEXTE >= 60);
});
