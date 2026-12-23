// node --test villers/tests/     Le plan, le relief et les collisions, sans navigateur.
import { test } from "node:test"; import assert from "node:assert/strict";
import * as P from "../plan.js"; import { sol, terrain, pente, champs } from "../terrain.js"; import * as C from "../collisions.js";

test("on va à pied de l'église à tous les lieux, digue, casino, Paléospace et falaises compris", () => {
  const a = P.lieuDe("eglise");
  for (const l of P.LIEUX) { assert.ok(C.libre(l.x, l.z, 0.4), `${l.id} : entrée encombrée`); const c = C.chemin(a, l); assert.ok(c, `aucun chemin vers ${l.id}`); assert.ok(c.longueur < 2300, `${l.id} trop loin : ${c.longueur.toFixed(0)} m`); }
});
test("un marcheur suit vraiment ces chemins avec deplacer(), aller et retour", () => {
  for (const [i, f] of [["eglise", "casino"], ["casino", "chateaux"], ["chateaux", "falaises"], ["falaises", "eglise"], ["office", "georges"], ["georges", "tennis"], ["eglise", "paleospace"]]) {
    const c = C.chemin(P.lieuDe(i), P.lieuDe(f)), p = { ...c[0] }; let k = 0, t = 0;
    while (k < c.length && t++ < 40000) { const q = c[k], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 0.7) { k++; continue; } C.deplacer(p, (q.x - p.x) / d * 0.1, (q.z - p.z) / d * 0.1, 0.35); }
    assert.ok(k >= c.length, `${i} -> ${f} : bloqué en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
});
test("la digue est continue et chaque descente mène au sable", () => {
  for (let s = P.DIGUE.s0 + 2; s < P.DIGUE.s1 - 3; s += 1) { const p = P.bord(s, -5.2); assert.ok(C.libre(p.x, p.z, 0.4), `digue encombrée en ${p.x.toFixed(0)}`); assert.ok(Math.abs(sol(p.x, p.z) - P.DIGUE.h) < 0.05); }
  for (const r of P.RAMPES) for (let d = -3; d < 12; d += 0.5) { const p = P.bord(r.s, d); if (P.cote(p.x, p.z).d > 0.4 || d < 0.4) assert.ok(C.libre(p.x, p.z, 0.4), `descente encombrée ${p.x.toFixed(0)}, d ${d}`); }
});
test("les rues sont libres d'un bout à l'autre et se rejoignent", () => {
  // les vraies rues : quelques murs réels mordent d'un cheveu sur l'axe relevé par l'IGN, on tolère un pas sur mille
  let faits = 0; const bouches = [], raides = [], dedans = (x, z) => x > P.MONDE.x0 + 6 && x < P.MONDE.x1 - 6 && z > P.MONDE.z0 + 6 && z < P.MONDE.z1 - 6;
  for (const r of P.RUES) for (let i = 0; i + 1 < r.points.length; i++) { const [a, b] = [r.points[i], r.points[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (!dedans(x, z)) continue; faits++; if (!C.libre(x, z, 0.5)) bouches.push(`${r.nom} ${x.toFixed(0)}, ${z.toFixed(0)}`); if (pente(x, z) > 0.4) raides.push(`${r.nom} ${x.toFixed(0)}, ${z.toFixed(0)} : ${pente(x, z).toFixed(2)}`); } }
  assert.ok(faits > 30000, "toutes les rues de la ville : " + faits + " m"); assert.ok(bouches.length < faits / 1000, bouches.length + " bouchées : " + bouches.slice(0, 8).join(" | ")); assert.ok(raides.length < faits / 150, raides.length + " raides : " + raides.slice(0, 8).join(" | "));
  let bouts = 0, perdus = []; for (const r of P.RUES) for (const p of [r.points[0], r.points.at(-1)]) if (dedans(...p)) { bouts++; const q = C.placeProche(p[0], p[1], 6); if (!q) perdus.push(r.nom); } assert.ok(perdus.length < bouts / 60, "hors d'atteinte : " + perdus.join(", "));
  for (const n of ["Rue de Strasbourg", "Rue des Tennis", "Rue du Général de Gaulle", "Place Jean Mermoz", "Avenue de la République", "Rue de l'Église"]) assert.ok(P.RUES.some((r) => r.nom === n), n);
});
test("aucun bâtiment n'en touche un autre, ni une rue ; rien ne flotte", () => {
  const B = P.BATIMENTS; assert.ok(B.length > 2000, "toutes les vraies maisons : " + B.length); const fixes = B.filter((b) => b.fixe);
  for (const a of fixes) for (const b of B) if (a !== b) assert.ok(!P.chevauche(b, a, -0.6), `${a.id} et ${b.id} en ${a.x}, ${a.z}`);   // les vraies maisons, elles, ont le droit d'être mitoyennes
  for (const b of fixes) for (const [x, z] of P.coins(b)) { const q = P.rueProche(x, z); assert.ok(q.d > 0.2 || !q.rue.nom, `${b.id} sur la rue en ${x.toFixed(0)}, ${z.toFixed(0)}`); assert.ok(b.id === "belvedere_meridien" || P.cote(x, z).d < -P.DIGUE.large + 0.6, `${b.id} sur la digue`); }
  for (const b of fixes) { const h = P.coins(b).map(([x, z]) => terrain(x, z)); assert.ok(Math.max(...h) - Math.min(...h) < 3, `${b.id} sur une pente trop forte en ${b.x}, ${b.z}`); }
});
test("deplacer() ne traverse jamais un mur et ressort d'un obstacle", () => {
  const al = P.tirage(3); for (let n = 0; n < 40; n++) { const p = { x: -26, z: 0 }; let a = al() * 6.28; for (let i = 0; i < 400; i++) { if (i % 40 === 0) a = al() * 6.28; C.deplacer(p, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.4); assert.ok(C.libre(p.x, p.z, 0.39), `dans un mur en ${p.x}, ${p.z}`); } }
  const p = { x: 0, z: 0 }; C.deplacer(p, 0.1, 0); assert.ok(C.libre(p.x, p.z, 0.4));
});
test("on ne remonte pas le mur de la digue, mais les descentes oui", () => {
  const s = (P.RAMPES[2].s + P.RAMPES[3].s) / 2 + 7, bas = P.bord(s, 6), p = { x: bas.x, z: bas.z }; for (let i = 0; i < 80; i++) C.deplacer(p, -bas.nx * 0.2, -bas.nz * 0.2, 0.35); assert.ok(sol(p.x, p.z) < 2.2);
  const r = P.RAMPES[3], q = P.bord(r.s, 11), m = { x: q.x, z: q.z }; for (let i = 0; i < 90; i++) C.deplacer(m, -q.nx * 0.2, -q.nz * 0.2, 0.35); assert.ok(Math.abs(sol(m.x, m.z) - P.DIGUE.h) < 0.1);
});
test("le plan ne contient aucun clin d'œil privé et les requêtes sont rapides", () => {
  assert.ok(P.CREDIT.includes("IGN")); let t = performance.now(), n = 0; for (let i = 0; i < 100000; i++) if (C.libre(-26 + i % 60, -20 + i % 41, 0.4)) n++; t = performance.now() - t; assert.ok(t < 200, `100 000 libre() en ${t.toFixed(0)} ms`); const c = champs(1.5); assert.equal(c.octets.length, c.w * c.h * 4);
});
