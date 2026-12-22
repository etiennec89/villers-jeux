import test from "node:test"; import assert from "node:assert/strict";
import { creer, avancer, piloter, resultat, DT, SAC, allure, rebonds, hauteurBanc, campDe } from "../epreuves.js";
import { EPREUVES } from "../regles.js";
const jouer = (id, n, graine, entree) => { const E = creer(id, { n, graine }), evts = {}; let pas = 0; while (!E.fini && pas++ < 90 / DT) { avancer(E, E.F.map((f, i) => (entree && entree(E, i, f)) || piloter(E, i))); E.evts.forEach((e) => { evts[e.t] = (evts[e.t] || 0) + 1; }); for (const f of E.F) assert.ok(Number.isFinite(f.x + f.y + f.z + f.dir + f.score), id + " : nombre invalide"); } return { E, evts, s: E.t }; };
for (const D of EPREUVES) {
  test(D.nom + " : se termine toute seule, tout le monde est classé, de 1 à 20 joueurs", () => {
    for (const n of [1, 2, 3, 8, 20]) { if (n < D.min) continue;
      const { E, s } = jouer(D.id, n, 7 * n + 1); assert.ok(E.fini, n + " joueurs : pas fini"); assert.ok(s <= D.duree + 6, n + " joueurs : " + s + " s"); if (n > 2) assert.ok(s > 12, n + " joueurs : trop court, " + s + " s");
      const r = resultat(E); assert.equal(r.length, n); assert.ok(r.some((x) => x.rang === 1)); assert.ok(r.every((x) => x.note)); for (const f of E.F) assert.ok(Math.abs(f.x) < 32 && Math.abs(f.z) < 32, "sorti du terrain"); }
  });
  test(D.nom + " : même graine, même partie", () => { const a = jouer(D.id, 6, 42), b = jouer(D.id, 6, 42), c = jouer(D.id, 6, 43); assert.equal(JSON.stringify(a.E.F), JSON.stringify(b.E.F)); assert.notEqual(JSON.stringify(a.E.F), JSON.stringify(c.E.F)); });
  test(D.nom + " : les robots ne sont pas tous égaux", () => { let differents = 0; for (let g = 1; g <= 6; g++) { const r = resultat(jouer(D.id, 6, g).E); if (new Set(r.map((x) => x.rang)).size > 1) differents++; } assert.ok(differents >= 4); });
}
test("marée : l'eau finit par gagner et un plongeon pousse l'adversaire", () => {
  const E = creer("maree", { n: 2, graine: 3 }), [a, b] = E.F; a.x = 0; b.x = 1.4; a.z = b.z = 0; const x0 = b.x; let choc = 0;
  for (let i = 0; i < 40; i++) { avancer(E, [{ x: 1, z: 0, a: i === 2 ? 1 : 0 }, null]); choc += E.evts.filter((e) => e.t === "choc" && e.i === 0).length; } assert.equal(choc, 1); assert.ok(b.x > x0 + 1);
  assert.ok(hauteurBanc(E.bancs, 0, 0) < 1.3); });
test("sac : le rythme bat le bon élève lent, qui bat le martèlement", () => {
  const temps = (f) => { const { E } = jouer("sac", 1, 5, f); return E.F[0].fin ?? 99 - E.F[0].p; };
  const rythme = temps((E, i, f) => ({ x: 0, z: 0, a: (f.air > SAC.T - 0.08 && !f.file) || (f.p === 0 && f.air < 0) ? 1 : 0 })), lent = temps((E, i, f) => ({ x: 0, z: 0, a: f.air < 0 && f.sol > 0.3 ? 1 : 0 })), brute = temps((E) => ({ x: 0, z: 0, a: Math.round(E.t * 60) % 9 === 0 ? 1 : 0 }));
  assert.ok(rythme < lent - 6, rythme + " / " + lent); assert.ok(lent < brute, lent + " / " + brute); assert.ok(rythme > 13 && rythme < 24, String(rythme)); });
test("mouette : le parasol protège, le sable découvert non", () => {
  const essai = (abri) => { const E = creer("coquillages", { n: 1, graine: 9 }); let vol = 0, sauve = 0; for (let i = 0; i < 60 * 40; i++) { const f = E.F[0], p = E.parasols[0]; if (abri) { f.x = p.x; f.z = p.z; } else { f.x = f.z = 0; } f.score = 10; avancer(E, null); E.evts.forEach((e) => { vol += e.t === "vol"; sauve += e.t === "abri"; }); } return { vol, sauve }; };
  const a = essai(true), b = essai(false); assert.equal(a.vol, 0); assert.ok(a.sauve > 2); assert.ok(b.vol > 2); });
test("tour : au centre ça monte, au bord ça s'écroule", () => { const E = creer("chateau", { n: 1, graine: 1 }), f = E.F[0]; const poser = (phi) => { f.repos = 0; f.phi = phi; avancer(E, [{ a: 1 }]); };
  for (let i = 0; i < 4; i++) poser(0); assert.equal(f.tours.length, 5); poser(Math.PI / 2); assert.equal(f.tours.length, 3); });
test("voile : vent de travers rapide, vent de face lent", () => { assert.ok(allure(Math.PI / 2, 0) > allure(0, 0)); assert.ok(allure(0, 0) > allure(Math.PI, 0)); assert.ok(allure(Math.PI, 0) >= 0.5); });
test("bulle : personne ne bouge, le point est pour l'autre camp ; les équipes sont équilibrées", () => { const E = creer("volley", { n: 4, graine: 2 }); E.F.forEach((f) => { f.x = f.camp ? 9 : -9; f.z = 4.5; }); let camp = null; for (let i = 0; i < 400 && camp == null; i++) { avancer(E, null); const e = E.evts.find((x) => x.t === "point"); if (e) camp = e.camp; } assert.notEqual(camp, null); assert.equal(E.pts[camp], 1); assert.equal([0, 1, 2, 3].filter((i) => campDe(i)).length, 2); });
test("bulle : les robots font de vrais échanges", () => { const { evts } = jouer("volley", 8, 11); assert.ok(evts.frappe > 12, JSON.stringify(evts)); assert.ok(evts.point >= 3); });
test("ricochets : la zone verte donne le plus de rebonds", () => { assert.equal(rebonds(0.8), 8); assert.ok(rebonds(0.6) < rebonds(0.75)); assert.equal(rebonds(0), 0); });
test("serviettes : une seule personne par serviette", () => { const E = creer("serviettes", { n: 12, graine: 4 }); while (!E.fini) { avancer(E, E.F.map((_, i) => piloter(E, i))); const q = E.serv.map((s) => s.qui).filter((x) => x >= 0); assert.equal(new Set(q).size, q.length); } });
test("vingt joueurs : un pas de simulation coûte moins de 0,5 ms", () => { for (const D of EPREUVES) { const E = creer(D.id, { n: 20, graine: 1 }), t = performance.now(); let k = 0; while (k++ < 600 && !E.fini) avancer(E, E.F.map((_, i) => piloter(E, i))); assert.ok((performance.now() - t) / k < 0.5, D.id); } });
test("la place dans la liste n'avantage personne : foule sur les bancs, grille des chars", () => { for (const id of ["maree", "chars"]) { const n = 12, G = 24, R = Array(n).fill(0); for (let g = 1; g <= G; g++) resultat(jouer(id, n, g * 7919).E).forEach((x, i) => { R[i] += x.rang / G; }); const m = (L) => L.reduce((a, b) => a + b) / L.length, ecart = Math.abs(m(R.slice(0, 4)) - m(R.slice(-4))); assert.ok(ecart < 2, id + " : premiers et derniers de la liste, écart de " + ecart.toFixed(1) + " places"); } });
test("ricochets : plus de lancer une fois le temps écoulé", () => { const E = creer("ricochets", { n: 3, graine: 2 }); let tard = 0; while (!E.fini && E.t < 80) { avancer(E, E.F.map(() => ({ x: 0, z: 0, a: E.t > E.duree - 1 ? 1 : 0 }))); if (E.t > E.duree) tard += E.evts.filter((e) => e.t === "lance").length; } assert.equal(tard, 0); assert.ok(E.t < E.duree + 3.5, String(E.t)); });
test("serviettes, seul : on n'attend pas une fois assis", () => { const { s, E } = jouer("serviettes", 1, 8); assert.ok(E.F[0].eues >= 5); assert.ok(s < 52, String(s)); });
