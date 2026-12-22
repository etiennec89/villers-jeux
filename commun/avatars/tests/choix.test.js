import test from "node:test"; import assert from "node:assert/strict";
const memoire = new Map();
globalThis.localStorage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, String(v)), removeItem: (k) => memoire.delete(k) };
const C = await import("../choix.js");
test("sans choix, on suit le réglage du dépôt", () => { C.oublier(); assert.equal(C.style("alix", ""), C.PAR_AMI.alix || C.PAR_DEFAUT); });
test("tout le monde, puis une exception, puis retour", () => {
  C.choisirTous("anciens"); assert.equal(C.style("alix", ""), "anciens");
  C.choisirAmi("alix", "nouveaux"); assert.equal(C.style("alix", ""), "nouveaux"); assert.equal(C.style("noa", ""), "anciens");
  C.choisirTous("nouveaux"); assert.equal(C.style("noa", ""), "nouveaux"); assert.deepEqual(C.lire().amis, {});
  C.oublier(); assert.equal(memoire.size, 0);
});
test("l'adresse l'emporte", () => { C.choisirTous("nouveaux"); assert.equal(C.style("noa", "?anciens=1"), "anciens"); assert.equal(C.style("noa", "?anciens"), "anciens"); C.choisirTous("anciens"); assert.equal(C.style("noa", "?anciens=0"), "nouveaux"); });
test("portrait 2D assorti", () => { C.oublier(); assert.match(C.portrait2D("noa", "?anciens=0"), /commun\/avatars\/portraits\/noa\.webp$/); assert.match(C.portrait2D("noa", "?anciens=1"), /kart\/persos\/noa\.webp$/); assert.match(C.portrait2D("calvin", "?anciens=0"), /kart\/persos\/calvin\.webp$/); });
test("valeurs abîmées ignorées", () => { for (const v of ["{", "null", "[]", '{"tous":"x","amis":{"noa":"y"}}', '{"amis":3}']) { memoire.set("villers_visages", v); assert.equal(C.style("noa", ""), C.PAR_AMI.noa || C.PAR_DEFAUT, v); } C.choisirAmi("noa", "x"); assert.deepEqual(C.lire().amis, {}); });
