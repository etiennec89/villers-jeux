// Marcher et filmer partout, sans navigateur : node --test villers/tests/
import test from "node:test"; import assert from "node:assert/strict";
import * as P from "../plan.js"; import * as C from "../collisions.js"; import { sol, terrain } from "../terrain.js"; import { suivre, percee } from "../suivi.js"; import { EMPREINTES } from "../empreintes.js";
const autour = (al) => { for (;;) { const b = P.BATIMENTS[Math.floor(al() * P.BATIMENTS.length)], a = al() * 6.283, d = 5 + al() * 9, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (C.libre(x, z, 0.4) && C.atteignable(x, z)) return { x, z }; } };

test("la caméra d'un joueur ou d'un groupe ne finit jamais dans une maison", () => {
  const al = P.tirage(5); for (let n = 0; n < 500; n++) for (const petit of [true, false]) {
    const q = autour(al), c = { x: q.x, y: sol(q.x, q.z) + 1.25, z: q.z, lacet: al() * 6.283, tangage: 0.26, libre: 8 }; let p; for (let i = 0; i < 90; i++) p = suivre(c, 1 / 30, petit ? { d: 7.6, ta: 0.26, petit } : { d: 15, ta: 0.55, petit });
    const b = C.toit(p.x, p.y, p.z); assert.ok(!b || C.toit(c.x, c.y, c.z), `caméra dans ${b && b.id} (${petit ? "seul" : "groupe"}) en ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`); assert.ok(p.y > sol(p.x, p.z) + 0.5); }
});
test("dos au mur, la caméra tourne vers le côté dégagé au lieu de rester collée", () => {
  const al = P.tirage(8); let mur = 0, ouverts = 0; for (let n = 0; n < 400; n++) { const q = autour(al), c = { x: q.x, y: sol(q.x, q.z) + 1.25, z: q.z, lacet: al() * 6.283, tangage: 0.26, libre: 7.6 }; if (percee(c, c.lacet, 0.26, 8.3) > 4) continue; mur++; for (let i = 0; i < 120; i++) suivre(c, 1 / 30, { d: 7.6, ta: 0.26, petit: true }); if (c.libre > 4) ouverts++; }
  assert.ok(mur > 30); assert.ok(ouverts > mur * 0.95, `${ouverts} sur ${mur}`);
});
test("la halle du marché se traverse, sur sa dalle, entre les étals", () => {
  const b = P.BATIMENTS.find((q) => q.id === "marche_couvert"); assert.ok(C.libre(b.x, b.z, 0.4) && C.atteignable(b.x, b.z)); assert.ok(sol(b.x, b.z) > terrain(b.x, b.z)); assert.ok(Math.abs(sol(b.x, b.z) - b.y - 0.21) < 0.02);
  const c = C.chemin({ x: b.x, z: b.z - 9 }, { x: b.x, z: b.z + 9 }); assert.ok(c && c.longueur < 26, "on ne fait pas le tour : " + (c && c.longueur)); assert.ok(!C.toit(b.x, b.y + 2, b.z) && C.toit(b.x, b.y + 5, b.z), "l'air est libre sous le toit seulement");
});
test("la Villa Georges : on entre dans son jardin par l'allée, on bute sur les troncs", () => {
  const J = P.JARDIN, [x, z] = J.allee[4]; assert.ok(C.libre(x, z, 0.4) && C.atteignable(x, z), "le jardin est fermé"); const c = C.chemin({ x: 143, z: -289.3 }, { x, z }); assert.ok(c && c.longueur < 40, "on n'entre pas par l'allée : " + (c && c.longueur));
  for (const [a, b] of [...J.tetards, J.cerisier]) assert.ok(!C.libre(a, b, 0.3)); assert.ok(!P.OBJETS.some((o) => P.auJardin(o.x, o.z)), "un arbre relevé pousse encore au milieu");
});
test("empreintes : chaque bâtiment arrête bien le marcheur, sans murer ses renfoncements", () => {
  let creux = 0; for (const b of P.BATIMENTS) { if (b.poly) { if (b.l > 4 && b.p > 4 && P.dansPolygone(b.x, b.z, b.poly)) assert.ok(C.occupe(b.x, b.z), "maison ouverte en " + b.x + ", " + b.z); continue; } assert.ok(b.id === "garage" || EMPREINTES[b.id], b.id); if (!b.ouvert) assert.ok(C.occupe(b.x, b.z), b.id + " : on entre par le milieu"); if (b.id === "casino") for (let u = -b.l / 2 + 0.5; u < b.l / 2; u += 0.5) for (let v = -b.p / 2 + 0.5; v < b.p / 2; v += 0.5) if (!C.occupe(b.x + u * Math.cos(b.ry) + v * Math.sin(b.ry), b.z - u * Math.sin(b.ry) + v * Math.cos(b.ry))) creux++; } assert.ok(creux > 20, "le perron du casino reste ouvert : " + creux);
  const e = P.lieuDe("eglise"), p = { x: e.x, z: e.z }; for (let i = 0; i < 300; i++) C.deplacer(p, 0.1, 0, 0.35); assert.ok(Math.hypot(p.x - e.x, p.z - e.z) < 6, "on s'arrête au portail, on n'entre pas dans la nef : " + p.x.toFixed(1));
});
test("aucun piège : d'où que l'on arrive à pied, on peut toujours repartir", () => {
  const p = 0.5, W = Math.floor((P.MONDE.x1 - P.MONDE.x0) / p), H = Math.floor((P.MONDE.z1 - P.MONDE.z0) / p), h = new Float32Array(W * H).fill(NaN); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = P.MONDE.x0 + (i + 0.5) * p, z = P.MONDE.z0 + (j + 0.5) * p; if (C.libre(x, z, 0.35)) h[j * W + i] = sol(x, z); }
  const tour = (sens) => { const v = new Uint8Array(W * H), s = [Math.floor(-P.MONDE.z0 / p) * W + Math.floor((-26 - P.MONDE.x0) / p)]; v[s[0]] = 1; while (s.length) { const k = s.pop(); for (const m of [k - 1, k + 1, k - W, k + W]) if (!v[m] && sens * (h[m] - h[k]) < C.MARCHE) { v[m] = 1; s.push(m); } } return v; }, va = tour(1), revient = tour(-1); let n = 0; for (let k = 0; k < W * H; k++) if (va[k] && !revient[k]) n++; assert.equal(n, 0);
});
test("un joueur caché par un toit, un arbre ou une cabine est repéré ; à découvert, non", () => {
  const a = P.OBJETS.find((o) => o.id === "arbre_rond"), k = P.OBJETS.find((o) => o.id.startsWith("cabine")), b = P.BATIMENTS.find((q) => q.id === "mairie"); assert.ok(C.opaque(a.x, sol(a.x, a.z) + 3.4, a.z)); assert.ok(!C.opaque(a.x, sol(a.x, a.z) + 1, a.z)); assert.ok(C.opaque(k.x, sol(k.x, k.z) + 1, k.z)); assert.ok(C.opaque(b.x, b.y + 3, b.z)); assert.ok(!C.opaque(b.x, b.haut + 1, b.z)); assert.ok(!C.opaque(-26, sol(-26, 0) + 1, 0));
});
