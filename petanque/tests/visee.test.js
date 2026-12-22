import { test } from 'node:test';
import assert from 'node:assert/strict';
import { depuisGeste, souffle, versPlan, versTerrain, propre, angleBorne, secondes, PAS_FIN } from '../visee.js';
test('glissement vers le haut, seuil, saturation et progression douce', () => {
  const f = (d) => depuisGeste({ x0: 20, y0: 220, x: 90, y: 220 - d, hauteur: 300 });
  assert.equal(f(-50), 0); assert.equal(f(23.99), 0); assert.equal(f(24), 0); assert.equal(f(186), 1); assert.equal(f(900), 1);
  let avant = 0; for (let d = 0; d < 220; d++) { const n = f(d); assert.ok(n >= avant && n <= 1); avant = n; }
  assert.equal(depuisGeste({ x0: 0, y0: 0, x: 0, y: -100, hauteur: NaN }), 0);
});
test('respiration à 0,35 Hz et fatigue progressive après quatre secondes', () => {
  const pic = 1 / (4 * 0.35);
  assert.ok(Math.abs(souffle(pic, 0) - 0.010) < 1e-10);
  assert.equal(souffle(pic, 4), souffle(pic, 0));
  assert.ok(Math.abs(souffle(pic, 8) - 0.022) < 1e-10);
  assert.ok(Math.abs(souffle(pic + 1 / 0.35, 8) - souffle(pic, 8)) < 1e-10);
  assert.equal(angleBorne(2), 0.32); assert.equal(angleBorne(-2), -0.32); assert.ok(PAS_FIN < 0.001);
});
test('mini-plan réversible, droite et lointain dans les deux sens', () => {
  for (const sens of [1, -1]) for (const [largeur, hauteur] of [[390, 240], [340, 310]]) {
    const cadre = { largeur, hauteur, sens }, origine = versPlan({ x: 0, z: 0 }, cadre);
    assert.ok(versPlan({ x: sens, z: 0 }, cadre).x > origine.x);
    assert.ok(versPlan({ x: 0, z: -sens }, cadre).y < origine.y);
    for (const p of [{ x: -1.7, z: 6.2 }, { x: 1.5, z: -5.3 }]) { const q = versTerrain(versPlan(p, cadre), cadre); assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 1e-12); }
  }
});
test('messages : nombres finis, types connus, tour entier, copie sans données étrangères', () => {
  const m = { t: 'tir', tour: 2, angle: 0.1, force: 0.6, type: 'demi', effet: -0.5 };
  assert.deepEqual(propre({ ...m, secret: 'non' }), m);
  for (const mod of [{ force: Infinity }, { angle: NaN }, { angle: 0.321 }, { effet: -2 }, { force: '0.5' }, { type: 'autre' }, { tour: 0 }, { tour: 1.2 }, { t: 'autre' }]) assert.equal(propre({ ...m, ...mod }), null);
  for (const x of [null, [], {}, 'tir']) assert.equal(propre(x), null);
  assert.deepEqual(propre({ t: 'pari', tour: 1, oui: false }), { t: 'pari', tour: 1, oui: false });
  assert.equal(propre({ t: 'pari', tour: 1, oui: 1 }), null);
  assert.ok(propre({ t: 'poser', tour: 1, x: 0, z: -3 })); assert.equal(propre({ t: 'poser', tour: 1, x: 3, z: 0 }), null);
  assert.ok(propre({ t: 'cri', tour: 1, cri: 3 })); assert.equal(propre({ t: 'cri', tour: 1, cri: 4 }), null);
});
test('compte à rebours juste même si le téléphone n’est pas à l’heure ; message « pret »', () => {
  assert.equal(secondes(50000, 0, 10000), 40);
  assert.equal(secondes(50000, 30000, 40000), 40); assert.equal(secondes(50000, -5000, 5000), 40);
  assert.equal(secondes(50000, null, 60000), 0);
  assert.deepEqual(propre({ t: 'pret', tour: 4, x: 1 }), { t: 'pret', tour: 4 });
});
