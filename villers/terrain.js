// Le relief de Villers : hauteur du sol, distances aux rues et aux places. Pur calcul, testable sous node.
// sol(x, z) lit la même grille que le maillage affiché : personne ne flotte ni ne s'enfonce.
import { BATIMENTS, coins, MONDE, COTE, DIGUE, RAMPES, FALAISES, PLATEAU, RUES, PLACES, PLATS, MARES, NIVEAU_MARES, LAMPES, CHEMINS, cote, sDe, lisse, melange, tirage } from "./plan.js";

export const PAS = 4;
export const MER_BASSE = -0.75, MER_HAUTE = 0.85;
const dansDigue = (s, m = 0) => s > DIGUE.s0 - m && s < DIGUE.s1 + m;
// bosses douces, sans tirage : somme de sinus
const bosse = (x, z) => Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.026 - 0.7) + 0.5 * Math.sin(x * 0.047 - z * 0.039);

/** Forme « idéale » du relief, avant la mise en grille. */
export function relief(x, z) {
  const { d, s } = cote(x, z), t = -d, falaise = 1 - lisse(FALAISES.s1 - 4, FALAISES.s1 + 16, s);
  if (d >= 0) return (d < 74 ? 1.7 - 0.042 * d : Math.max(-7, -1.41 - 0.07 * (d - 74))) + 0.07 * Math.sin(x * 0.19 + z * 0.07) * lisse(2, 12, d);
  let h = 3.2 + 4.3 * lisse(18, 150, t) + 7 * lisse(150, 420, t) + bosse(x, z) * 1.1 * lisse(150, 300, t);
  // colline de l'ouest : le haut des Vaches Noires
  const ouest = 1 - lisse(-236, -92, x); h += PLATEAU * ouest * melange(lisse(18, 46, t), lisse(3, 17, t), falaise);
  // marais de l'est, tout plat
  const est = lisse(232, 290, x) * lisse(24, 60, t) * (1 - lisse(20, 110, z)); h = melange(h, 2.75, est);
  if (t < 14) { // du sable à la terre ; derrière la digue, tout est à son niveau
    const dune = 1 - lisse(FALAISES.s1 + 14, FALAISES.s1 + 20, s) ; const bas = melange(1.7, h, lisse(0, dune ? 15 : 13, t)); h = dansDigue(s, 1) ? (t < 8 ? 1.65 : h) : falaise > 0.5 ? h : bas; }
  if (s > DIGUE.s1 + 6 && t < 34) h += 1.5 * lisse(DIGUE.s1 + 6, DIGUE.s1 + 26, s) * Math.max(0, Math.sin(t / 34 * Math.PI)) * (0.75 + 0.25 * Math.sin(s * 0.21));
  for (const m of MARES) { const q = Math.hypot(x - m.x, z - m.z) / m.r; if (q < 1.25) h = Math.min(h, melange(NIVEAU_MARES - 0.9, 2.75, lisse(0.55, 1.2, q))); }
  return h;
}
const hPlats = PLATS.map((p) => relief(p.x, p.z));
export function hauteur(x, z) { let h = relief(x, z); PLATS.forEach((p, i) => { const q = Math.hypot(x - p.x, z - p.z); if (q < p.r + p.f) h = melange(hPlats[i], h, lisse(p.r, p.r + p.f, q)); }); return h; }

// ---- grille : régulière dans le monde, de plus en plus large au-delà
function axe(a, b) { const v = []; for (let x = a; x <= b + 0.01; x += PAS) v.push(x); let p = 8, g = a, d = v.at(-1); for (let i = 0; i < 12; i++) { g -= p; d += p; v.unshift(g); v.push(d); p *= 1.42; } return v; }
export const BORD = 12;                                     // rangées ajoutées de chaque côté
export const XS = axe(MONDE.x0 - 12, MONDE.x1 + 12), ZS = axe(MONDE.z0 - 12, MONDE.z1 + 12);
const NX = XS.length, X0 = XS[BORD], Z0 = ZS[BORD], X1 = XS[NX - 1 - BORD], Z1 = ZS[ZS.length - 1 - BORD];
export const GRILLE = new Float32Array(NX * ZS.length); for (let j = 0; j < ZS.length; j++) for (let i = 0; i < NX; i++) GRILLE[j * NX + i] = hauteur(XS[i], ZS[j]);

/** Hauteur du terrain nu (sans la digue), interpolée comme les triangles du maillage. */
export function terrain(x, z) {
  x = Math.min(X1 - 0.01, Math.max(X0, x)); z = Math.min(Z1 - 0.01, Math.max(Z0, z));
  const u = (x - X0) / PAS, v = (z - Z0) / PAS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j + BORD) * NX + i + BORD, h00 = GRILLE[k], h10 = GRILLE[k + 1], h01 = GRILLE[k + NX], h11 = GRILLE[k + NX + 1];
  return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
// seuil des bâtiments : au-dessus du terrain le plus haut sous la façade ; soubassement dessous
for (const b of BATIMENTS) { const h = coins(b).map(([x, z]) => terrain(x, z)); b.y = Math.max(...h) - 0.04; b.bas = Math.min(...h) - 0.4; }
const HALLE = BATIMENTS.find((b) => b.id === "marche_couvert");   // la dalle du marché couvert, posée droite (ry = π)
/** Hauteur où l'on pose les pieds : terrain, dalle du marché, digue et descentes vers le sable. */
export function sol(x, z) {
  const h = terrain(x, z); if (Math.abs(x - HALLE.x) < 8.7 && Math.abs(z - HALLE.z) < 5.9) return Math.max(h, HALLE.y + 0.21); if (x < -190 || x > 345 || z > -60) return h;
  const c = cote(x, z); if (c.d < -DIGUE.large || c.d > 10 || !dansDigue(c.s)) return h;
  if (c.d <= 0) return DIGUE.h;
  for (const r of RAMPES) if (Math.abs(c.s - r.s) < r.l && c.d < r.long) return Math.max(h, melange(DIGUE.h, 1.7 - 0.042 * r.long - 0.05, c.d / r.long));
  return h;
}
export const pente = (x, z) => { const e = 1.5; return Math.hypot(terrain(x + e, z) - terrain(x - e, z), terrain(x, z + e) - terrain(x, z - e)) / (2 * e); };

// ---- champs de distance pour peindre le sol (rues, places, allées, halos des lampadaires), utilisés par matieres.js
export function champs(pas = 0.75) {
  const w = Math.round((X1 - X0) / pas), h = Math.round((Z1 - Z0) / pas), n = w * h, rue = new Float32Array(n).fill(9), place = new Float32Array(n).fill(9), allee = new Float32Array(n).fill(9), lampe = new Float32Array(n);
  const zone = (x0, z0, x1, z1, m, f) => { const i0 = Math.max(0, Math.floor((x0 - m - X0) / pas)), i1 = Math.min(w - 1, Math.ceil((x1 + m - X0) / pas)), j0 = Math.max(0, Math.floor((z0 - m - Z0) / pas)), j1 = Math.min(h - 1, Math.ceil((z1 + m - Z0) / pas)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * w + i, X0 + (i + 0.5) * pas, Z0 + (j + 0.5) * pas); };
  const trait = (t, ax, az, bx, bz, l) => { const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz; zone(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), l + 9, (k, x, z) => { const u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / l2)), q = Math.hypot(x - ax - vx * u, z - az - vz * u) - l; if (q < t[k]) t[k] = q; }); };
  for (const r of RUES) for (let i = 0; i + 1 < r.points.length; i++) trait(rue, ...r.points[i], ...r.points[i + 1], r.l);
  for (const [a, b, c, d, l] of CHEMINS) trait(allee, a, b, c, d, l);
  for (const p of PLACES) { // signé : négatif dedans
    const P = p.points, xs = P.map((q) => q[0]), zs = P.map((q) => q[1]);
    zone(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), 6, (k, x, z) => { let m = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], az = P[j][1], vx = P[i][0] - ax, vz = P[i][1] - az, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); m = Math.min(m, Math.hypot(x - ax - vx * u, z - az - vz * u)); if ((P[i][1] > z) !== (az > z) && x < (ax - P[i][0]) * (z - P[i][1]) / (az - P[i][1]) + P[i][0]) c = !c; } const q = c ? -m : m; if (q < place[k]) place[k] = q; });
  }
  for (const [x, z] of LAMPES) zone(x, z, x, z, 11, (k, a, b) => { const q = Math.hypot(a - x, b - z) / 10; lampe[k] = Math.min(1.2, lampe[k] + Math.max(0, 1 - q) ** 2); });
  return { w, h, x0: X0, z0: Z0, lx: w * pas, lz: h * pas, rue, place, allee, lampe };
}
