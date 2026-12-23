import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quaternion, produit, creerBras, creerGlisse, forceDe, apprendre, REF, BORNES } from '../geste.js';
const RAD = Math.PI / 180, autour = (axe, deg) => { const a = deg * RAD / 2, s = Math.sin(a); return [Math.cos(a), axe[0] * s, axe[1] * s, axe[2] * s]; };
/* un vrai balancement : le bras recule, puis part vers l'avant ; cap = direction du joueur, prise = façon de tenir le téléphone */
function balancer({ cap = 0, prise = quaternion(0, 0, 0), pic = 300, pas = 16, tremble = 0, bras = creerBras(), visee = 0 }) {
  bras.armer(); let t = 1000, angle = 0, inclinaison = 0, tour = 0, lancer = null, tLancer = 0; const droite = [Math.cos(cap * RAD), Math.sin(cap * RAD), 0];
  const dire = (dt) => { t += dt; const q = produit(autour([0, 0, 1], tour), produit(autour(droite, inclinaison + Math.sin(t / 37) * tremble), produit(autour([0, 0, 1], cap), prise))), r = bras.mesurer(t, q); angle += r.vise; if (r.lancer && !lancer) { lancer = r.lancer; tLancer = t; } };
  for (let i = 0; i < 40; i++) { tour -= visee / 40; dire(pas); }
  const calme = angle; for (let i = 0; i < 30; i++) dire(pas);
  for (let i = 0; i < 28; i++) { inclinaison -= Math.sin((i + .5) / 28 * Math.PI) * 130 * pas / 1000; dire(pas); }
  const T = 420; for (let x = 0; x < T; x += pas) { inclinaison += Math.sin((x + pas / 2) / T * Math.PI) * pic * pas / 1000; tour += pic / 900; dire(pas); }
  for (let i = 0; i < 20; i++) dire(pas);
  return { lancer, angle, calme, tLancer };
}
test('le bras : même élan mesuré quels que soient la direction et la façon de tenir le téléphone', () => {
  const prises = { 'à plat': quaternion(0, 0, 0), 'incliné': quaternion(0, 40, 0), 'debout': quaternion(0, 85, 0), 'sur la tranche': quaternion(0, 0, 80), 'paume vers le bas': quaternion(0, 0, 175) };
  for (const [nom, prise] of Object.entries(prises)) for (const cap of [0, 77, 180, 291]) { const r = balancer({ prise, cap }); assert.ok(r.lancer > 255 && r.lancer < 315, `${nom}, cap ${cap} : ${r.lancer}`); }
});
test('le bras : plus vif = plus rapide, à 60 comme à 30 mesures par seconde, et sans dérégler la visée', () => {
  let avant = 0; for (const pic of [180, 240, 320, 450, 700]) { const a = balancer({ pic }), b = balancer({ pic, pas: 33 }); assert.ok(a.lancer > avant); avant = a.lancer; assert.ok(Math.abs(a.lancer - b.lancer) < a.lancer * .2, `${pic} : ${a.lancer} / ${b.lancer}`); assert.ok(Math.abs(a.angle - a.calme) < .012, 'visée gardée : ' + (a.angle - a.calme)); }
});
test('le bras : tourner le téléphone vise, à droite positif ; trembler ou lever le téléphone ne lance rien', () => {
  assert.ok(balancer({ visee: 20 }).calme > .12); assert.ok(balancer({ visee: -20 }).calme < -.12);
  assert.equal(balancer({ pic: 95 }).lancer, null); assert.equal(balancer({ pic: 0, tremble: 1.5 }).lancer, null);
  const b = creerBras(); let l = 0; for (let i = 0; i < 90; i++) l += b.mesurer(i * 16, quaternion(0, Math.min(70, i), 0)).lancer; assert.equal(l, 0, 'lever le téléphone pour le regarder');
});
test('le bras : une coupure du capteur ou deux mesures au même instant ne lancent rien', () => {
  const b = creerBras(); assert.equal(b.mesurer(0, quaternion(0, 0, 0)).lancer, 0); assert.equal(b.mesurer(900, quaternion(0, 80, 0)).lancer, 0); assert.equal(b.mesurer(900, quaternion(0, 10, 0)).lancer, 0); assert.equal(b.mesurer(901, quaternion(0, 90, 0)).vitesse, 0);
});
test('le doigt : le coup sec lance, le glissement de côté vise, un doigt qui revient ou s’arrête ne lance pas', () => {
  const jouer = (pts, attente = 0) => { const g = creerGlisse(); g.baisse(...pts[0]); let x = 0; for (const p of pts.slice(1)) x += g.bouge(...p); return { x, r: g.leve(pts.at(-1)[0] + attente) }; }, ligne = (n, dx, dy, dt = 12) => Array.from({ length: n }, (_, i) => [i * dt, 200 + dx * i, 500 - dy * i]);
  const sec = jouer(ligne(12, 1, 20)); assert.ok(Math.abs(sec.r.vitesse - 20 / 12) < .05); assert.equal(sec.x, 0);
  const cote = jouer(ligne(20, 6, 1)); assert.equal(cote.r, null); assert.ok(Math.abs(cote.x - 114) < 7);
  assert.equal(jouer(ligne(12, 0, -20)).r, null); assert.equal(jouer(ligne(12, 1, 20), 400).r, null); assert.equal(jouer(ligne(3, 0, 8)).r, null); assert.equal(jouer([[0, 5, 5]]).r, null);
  const suite = ligne(20, 6, 0), l = suite.at(-1), tout = [...suite, ...Array.from({ length: 10 }, (_, i) => [l[0] + 12 * (i + 1), l[1] + i, l[2] - 24 * (i + 1)])]; assert.ok(jouer(tout).r.vitesse > 1.7, 'viser puis lancer sans lever le doigt');
});
test('la force : l’élan habituel arrive au but, plus vif va plus loin, et l’élan de chacun s’apprend', () => {
  for (const cible of [.2, .5, .9]) { const b = ((3 + 10 * cible) / 8) ** .6; assert.ok(Math.abs(forceDe(300 * b, 300, cible).force - cible) < 1e-9); assert.ok(forceDe(360 * b, 300, cible).force > cible); assert.ok(forceDe(240 * b, 300, cible).force < cible); }
  assert.ok(forceDe(1e6, 300, 1).force <= 1 && forceDe(1, 300, 0).force > 0);
  for (const mode of ['bras', 'glisser']) { let r = REF[mode]; r = apprendre(r, r * 1.6, .5, mode, true); for (let i = 0; i < 12; i++) r = apprendre(r, REF[mode] * 1.6, .5, mode); assert.ok(Math.abs(r / REF[mode] - 1.6) < .05); assert.ok(apprendre(r, 1e9, .5, mode) <= BORNES[mode][1] && apprendre(r, 1e-9, .5, mode) >= BORNES[mode][0]); }
});
