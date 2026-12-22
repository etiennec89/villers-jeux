// Chaque niveau se termine : le bot, qui ne passe que par le stick et les deux boutons, décroche les 3 étoiles à 1, 2, 4 et 8 cuistots.
import test from "node:test"; import assert from "node:assert/strict"; import { partie } from "./banc.mjs"; import { etoiles, seuils } from "../regles.js"; import { NIVEAUX, DUELS } from "../niveaux.js";
[...NIVEAUX, ...DUELS].forEach((N, k) => test(`${N.nom} : faisable à 1, 2, 4 et 8`, () => {
  for (const n of [1, 2, 4, 8]) { const essais = []; for (let g = 1; g <= 4; g++) { const e = partie(k < 8 ? k : N, n, g); essais.push(e); assert.ok(etoiles(e) >= 1, `${n} cuistot(s), graine ${g} : ${e.score}`); if (etoiles(e) === 3) break; }
    assert.ok(essais.some((e) => etoiles(e) === 3), `3 étoiles à ${n} : ${essais.map((e) => e.score)} pour ${seuils(N, n)}`); }
}));
test("un cuistot distrait (0,9 s d'hésitation à chaque geste) décroche au moins une étoile", () => { NIVEAUX.forEach((N, k) => { for (const n of [2, 5]) { const e = partie(k, n, 2, { delai: 0.9 }); assert.ok(etoiles(e) >= 1, `${N.id} à ${n} : ${e.score} pour ${seuils(N, n)}`); } }); });
