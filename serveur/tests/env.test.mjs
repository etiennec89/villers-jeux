import test from "node:test"; import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { lireTexte, lireEnv } from "../env.mjs";

test("lit les valeurs, les guillemets, les apostrophes, les accents et ignore les commentaires", () => {
  assert.deepEqual(lireTexte("\uFEFF# note\r\nA=1\r\nLIEU=l'église de X\r\nB=\"deux mots\"\nC = a=b \nsans egal\n=vide\n"), { A: "1", LIEU: "l'église de X", B: "deux mots", C: "a=b" });
});
test("une clé qui n'est pas autorisée ne part jamais vers le navigateur", () => {
  const d = mkdtempSync(join(tmpdir(), "env-")), f = join(d, ".env");
  try {
    writeFileSync(f, "MARIAGE_DATE=2030-01-02\nJETON_SECRET=ne-pas-montrer\n");
    const r = lireEnv(f);
    assert.deepEqual(r.navigateur, { MARIAGE_DATE: "2030-01-02" }); assert.deepEqual(r.ignorees, ["JETON_SECRET"]);
    assert.ok(!JSON.stringify(r).includes("ne-pas-montrer"));
  } finally { rmSync(d, { recursive: true, force: true }); }
});
test("sans fichier : rien, et pas d'erreur", () => assert.deepEqual(lireEnv("/nulle/part/.env"), { present: false, navigateur: {}, ignorees: [] }));
