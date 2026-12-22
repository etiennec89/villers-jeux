import test from "node:test"; import assert from "node:assert/strict";
import { QUESTIONS, THEMES, TYPES } from "../regles.js";
const norme = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9&]+/g, " ").trim();

test("420 questions, 42 par thème, 14 par niveau dans chaque thème", () => {
  assert.equal(QUESTIONS.length, 420); assert.equal(THEMES.length, 10);
  for (const T of THEMES) { const l = QUESTIONS.filter((q) => q.theme === T.id); assert.deepEqual(TYPES.map((t) => l.filter((q) => q.type === t).length), [20, 9, 4, 4, 5], T.id); for (const n of ["f", "m", "c"]) assert.equal(l.filter((q) => q.niveau === n).length, 14, T.id + " " + n); }
});
test("aucun doublon : identifiants et textes", () => {
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 420);
  const vus = new Map(); for (const q of QUESTIONS) { const k = norme(q.texte) + (q.suite ? norme(q.suite.join()) : "") + (q.fausses && q.texte.length < 30 ? norme(q.bonne) : ""); assert.ok(!vus.has(k), q.texte); vus.set(k, 1); }
});
test("réponses bien formées : quatre propositions différentes, explication, longueurs lisibles", () => {
  for (const q of QUESTIONS) {
    const ou = q.theme + " : " + q.texte; assert.ok(["f", "m", "c"].includes(q.niveau), ou); assert.ok(q.texte.length >= 12 && q.texte.length <= 95, q.texte.length + " " + ou); assert.ok(q.info.length >= 15 && q.info.length <= 115, q.info.length + " " + ou);
    assert.match(q.info, /[.!?]$/, ou); if (q.type === "choix" || q.type === "intrus") { const l = [q.bonne, ...q.fausses]; assert.equal(new Set(l.map(norme)).size, 4, ou); l.forEach((x) => assert.ok(x.length <= 46, x)); assert.match(q.texte, /[?…»]$/, ou); }
    if (q.type === "vraifaux") assert.equal(typeof q.vrai, "boolean", ou);
    if (q.type === "estimation") assert.ok(q.min < q.valeur && q.valeur < q.max && Number.isInteger(q.valeur) && typeof q.unite === "string", ou);
    if (q.type === "ordre") { assert.equal(q.suite.length, 4, ou); assert.equal(new Set(q.suite).size, 4, ou); q.suite.forEach((x) => assert.ok(x.length <= 30, x)); }
  }
});
test("la bonne réponse ne se devine pas : ni par sa longueur, ni parce qu'elle est dans la question", () => {
  const l = QUESTIONS.filter((q) => q.type === "choix"), longue = l.filter((q) => q.fausses.every((f) => q.bonne.length > f.length + 2)).length;
  assert.ok(longue / l.length < 0.3, `bonne réponse nettement plus longue : ${longue}/${l.length}`); console.log(`  bonne réponse nettement plus longue que les autres : ${longue}/${l.length}`);
  for (const q of l) { const m = norme(q.bonne).split(" ").filter((x) => x.length > 4 && !q.fausses.some((f) => norme(f).includes(x))); assert.ok(!m.some((x) => (" " + norme(q.texte) + " ").includes(" " + x + " ")), q.texte + " → " + q.bonne); }
});
test("vrai ou faux : équilibre global et par thème", () => {
  const l = QUESTIONS.filter((q) => q.type === "vraifaux"), v = l.filter((q) => q.vrai).length; console.log(`  vrais : ${v}/${l.length}`); assert.ok(v >= 40 && v <= 52);
  for (const T of THEMES) { const n = l.filter((q) => q.theme === T.id && q.vrai).length; assert.ok(n >= 3 && n <= 6, T.id + " " + n); }
});
test("rien qui change avec le temps", () => { for (const q of QUESTIONS) assert.ok(!/actuel(le)? (champion|président|record|titulaire)|record du monde|à ce jour|en ce moment/i.test(q.texte + q.info), q.texte); });
test("estimation : le réglage part du minimum, qui n'est jamais une bonne approximation de la réponse", () => {
  const l = QUESTIONS.filter((q) => q.type === "estimation"), milieu = l.filter((q) => Math.abs((q.min + q.max) / 2 - q.valeur) < 0.05 * (q.max - q.min)).length; console.log(`  réponses proches du milieu de la règle (l'ancien départ) : ${milieu}/${l.length}`);
  for (const q of l) assert.ok(q.valeur - q.min >= 0.05 * (q.max - q.min), q.texte);
});
test("défauts d'exactitude corrigés : ils ne reviennent pas", () => {
  const tout = QUESTIONS.map((q) => [q.texte, q.bonne, ...(q.fausses || []), q.info].join(" | ")).join("\n");
  for (const faux of [/terminé ce roman en exil/, /nom vient de Charles Martel/, /Le guidon/, /nœud en huit/, /« verbe », en latin/, /toucher deux de ses poils/, /mine de crayon sont faits/, /ne se prononce comme dans l'alphabet/]) assert.doesNotMatch(tout, faux);
});
