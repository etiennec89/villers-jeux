// Listes et dates communes. node --test commun/kit/tests/
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { AMIS, AMI, encre, couleurInvite } from "../../amis.js";
import { AMIS as BOUM } from "../../../boum/amis.js";
import "../../mariage.js";
const M = globalThis.VILLERS_MARIAGE;

test("amis : même liste et même ordre que Villers Boum !, portraits présents, couleurs uniques", () => {
  assert.deepEqual(AMIS.map((a) => [a.id, a.nom]), BOUM.map((a) => [a.id, a.nom]));
  assert.equal(new Set(AMIS.map((a) => a.couleur)).size, AMIS.length);
  for (const a of AMIS) { assert.match(a.couleur, /^#[0-9a-f]{6}$/); assert.ok(existsSync(fileURLToPath(a.img)), a.img); assert.equal(AMI[a.id], a); }
});
test("encre lisible sur toutes les couleurs (contraste ≥ 4,5 ou au moins 3 en gros caractères)", () => {
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  for (const c of [...AMIS.map((a) => a.couleur), ...Array.from({ length: 8 }, (_, i) => couleurInvite(i))]) { const a = lum(c), b = lum(encre(c)); assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 3, c); }
  assert.equal(couleurInvite(-1), couleurInvite(7));
});
// valeurs inventées : les vraies sont dans le .env, jamais dans le dépôt
const FAUX = { MARIAGE_PRENOMS: "Alix, Dominique", MARIAGE_PERSONNAGES: "alix,ranto", MARIAGE_DATE: "2031-06-14", MARIAGE_LIEU: "la mairie de Trifouillis" };
test("mariage : neutre sans informations", () => {
  M.definir({}); assert.equal(M.actif, false); assert.equal(M.phrase(), ""); assert.equal(M.jours(), null); assert.ok(!M.estLeJour() && !M.apres() && M.annees() === 0);
  for (const v of [{ ...FAUX, MARIAGE_DATE: "2031-02-31" }, { ...FAUX, MARIAGE_DATE: "14/06/2031" }, { ...FAUX, MARIAGE_PRENOMS: "Alix" }, null]) assert.equal(M.definir(v), false);
});
test("mariage : jours, jour J, après, pluriels", () => {
  assert.ok(M.definir(FAUX)); assert.deepEqual([M.prenoms, M.ids], [["Alix", "Dominique"], ["alix", "ranto"]]);
  assert.equal(M.jours(new Date(2031, 5, 13, 23, 59)), 1); assert.equal(M.jours(new Date(2031, 5, 14, 0, 1)), 0);
  assert.equal(M.phrase("2031-06-04"), "Plus que 10 jours avant le mariage d'Alix et Dominique");
  assert.match(M.phrase("2031-06-13"), /^C'est demain !/);
  assert.ok(M.estLeJour("2031-06-14") && !M.apres("2031-06-14")); assert.match(M.phrase("2031-06-14"), /aujourd'hui.*mairie de Trifouillis/);
  assert.ok(M.apres("2031-06-15") && !M.estLeJour("2031-06-15")); assert.match(M.phrase("2031-06-15"), /hier/);
  assert.match(M.phrase("2031-06-16"), /depuis 2 jours$/); assert.match(M.phrase("2032-06-14"), /depuis 1 an$/); assert.match(M.phrase("2034-01-01"), /depuis 2 ans$/);
});
test("mariage : changement d'heure sans décalage, ?date=, fichier importé", () => {
  assert.equal(M.jours(new Date(2031, 2, 29, 12)) - M.jours(new Date(2031, 2, 31, 12)), 2);
  globalThis.location = { search: "?date=2031-06-14" }; assert.ok(M.estLeJour()); delete globalThis.location;
  M.definir({}); assert.ok(M.importer("# note\r\nMARIAGE_PRENOMS=A,B\r\nMARIAGE_DATE=\"2031-06-14\"\r\nJETON=secret\r\n")); assert.equal(M.date, "2031-06-14"); assert.ok(!JSON.stringify(M).includes("secret"));
  M.definir({});
});
