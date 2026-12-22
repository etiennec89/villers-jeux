import test from "node:test"; import assert from "node:assert/strict";
import { sonie, gainPour, enveloppe, choisirDebut, crete, CIBLE } from "../sonie.js";
const sinus = (f, a, s, fr) => Float32Array.from({ length: s * fr }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / fr));
test("volume perçu : sinus de référence à -3 LUFS, linéaire, stéréo +3 dB, silence", () => {
  const r = sinus(997, 1, 3, 48000); assert.ok(Math.abs(sonie([r], 48000) + 3.01) < 0.1, String(sonie([r], 48000))); assert.ok(Math.abs(sonie([sinus(997, 0.1, 3, 48000)], 48000) + 23.01) < 0.1); assert.ok(Math.abs(sonie([r, r], 48000)) < 0.1); assert.equal(sonie([new Float32Array(48000)], 48000), -Infinity);
  assert.ok(Math.abs(sonie([sinus(400, 0.5, 3, 8000)], 8000) - sonie([sinus(400, 0.5, 3, 48000)], 48000)) < 0.7, "à 8 kHz aussi");
  const trou = new Float32Array(48000 * 6); trou.set(sinus(997, 0.1, 3, 48000)); assert.ok(Math.abs(sonie([trou], 48000) + 23) < 0.5, "les silences ne comptent pas");
});
test("gain : même volume pour tous, sans saturer", () => { const a = sinus(997, 0.9, 2, 48000), b = sinus(997, 0.02, 2, 48000); for (const x of [a, b]) { const g = gainPour(sonie([x], 48000), crete([x])), l = sonie([x.map((v) => v * g)], 48000); assert.ok(l < CIBLE + 0.2 && l > CIBLE - 0.7 || g === 8, String(l)); assert.ok(crete([x]) * g <= 0.951); } assert.equal(gainPour(-Infinity, 0), 1); });
test("début d'extrait : jamais dans un silence, laisse assez de musique", () => {
  const env = new Float32Array(480).fill(0.2); env.fill(0, 0, 60); env.fill(0.001, 200, 260); env.fill(0.001, 460, 480); // 240 s, silence au début, au milieu, à la fin
  const vus = new Set(); for (let k = 0; k < 400; k++) { const d = choisirDebut(env, 0.5, 40, Math.random); vus.add(Math.round(d)); assert.ok(d >= 30 && d <= 200, String(d)); const i = d / 0.5; for (let j = 0; j < 12; j++) assert.ok(env[i + j] > 0.1, d + " s"); } assert.ok(vus.size > 40, "varié");
  assert.equal(choisirDebut(Float32Array.from([0, 0, 0.2, 0.2]), 0.5, 40), 1); assert.ok(Number.isFinite(choisirDebut(new Float32Array(400), 0.5, 40))); assert.equal(enveloppe([sinus(100, 1, 2, 8000)], 8000).length, 4);
});
