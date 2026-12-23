// Le relief de Villers : hauteur du sol, distances aux rues et aux places. Pur calcul, testable sous node.
// sol(x, z) lit la même grille que le maillage affiché : personne ne flotte ni ne s'enfonce.
import { BATIMENTS, coins, MONDE, DIGUE, RAMPES, FALAISES, RUES, PLACES, PLATS, EAUX, NIVEAUX, LAMPES, CHEMINS, COTE, cote, altitude, distPolygone, lisse, melange } from "./plan.js";

export const PAS = 6;
export const MER_BASSE = -0.75, MER_HAUTE = 0.85;
export const QUAI = 20;   // derrière le mur de mer, une bande de 20 m est dessinée et calculée exactement (la grille est trop large pour elle)
export const mur = (s) => s > DIGUE.a && s < DIGUE.b;
const boites = EAUX.map((p) => { const x = p.map((q) => q[0]), z = p.map((q) => q[1]); return [Math.min(...x) - 9, Math.min(...z) - 9, Math.max(...x) + 9, Math.max(...z) + 9]; });

/** Hauteur de la bande derrière le mur de mer : plate sur la digue, puis elle rejoint le vrai relief. */
export const quai = (x, z, t) => melange(DIGUE.h - (t > DIGUE.large ? 0.03 : 0), altitude(x, z), lisse(DIGUE.large + 1, 52, t));
/** Forme « idéale » du relief, avant la mise en grille : altitudes vraies, plage et digue recalées. */
export function relief(x, z) {
  const { d, s } = cote(x, z), t = -d, falaise = 1 - lisse(FALAISES.s1 - 4, FALAISES.s1 + 16, s);
  if (d >= 0) return (d < 74 ? 1.7 - 0.042 * d : Math.max(-7, -1.41 - 0.07 * (d - 74))) + 0.07 * Math.sin(x * 0.19 + z * 0.07) * lisse(2, 12, d);
  let h = altitude(x, z);
  if (falaise > 0) h = melange(h, Math.max(h, melange(1.7, 13.5, lisse(3, 17, t))), falaise);
  if (t < 60 && mur(s)) h = t < 11 ? 1.65 : quai(x, z, t);
  else if (t < 14) h = melange(1.7, h, lisse(0, 14, t) * (1 - falaise) + falaise);
  for (let i = 0; i < EAUX.length; i++) { const b = boites[i]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; const q = distPolygone(x, z, EAUX[i]); if (q < 8) h = q < 0 ? melange(NIVEAUX[i] - 0.25, NIVEAUX[i] - 1.1, lisse(0, 9, -q)) : Math.max(melange(NIVEAUX[i] + 0.1, h, lisse(0, 8, q)), NIVEAUX[i] + 0.1); }
  return h;
}
const hPlats = PLATS.map((p) => relief(p.x, p.z));
export function hauteur(x, z) { let h = relief(x, z); PLATS.forEach((p, i) => { const q = Math.hypot(x - p.x, z - p.z); if (q < p.r + p.f) h = melange(hPlats[i], h, lisse(p.r, p.r + p.f, q)); }); return h; }

// ---- grille : régulière dans le monde, de plus en plus large au-delà
function axe(a, b) { const v = []; for (let x = a; x <= b + 0.01; x += PAS) v.push(x); let p = 12, g = a, d = v.at(-1); for (let i = 0; i < 12; i++) { g -= p; d += p; v.unshift(g); v.push(d); p *= 1.42; } return v; }
export const BORD = 12;                                     // rangées ajoutées de chaque côté
export const XS = axe(MONDE.x0 - 12, MONDE.x1 + 12), ZS = axe(MONDE.z0 - 12, MONDE.z1 + 12);
const NX = XS.length, X0 = XS[BORD], Z0 = ZS[BORD], X1 = XS[NX - 1 - BORD], Z1 = ZS[ZS.length - 1 - BORD];
/** Distance à la côte et abscisse de chaque point de la grille. */
export const BORDS = new Float32Array(NX * ZS.length * 2);
export const GRILLE = new Float32Array(NX * ZS.length); for (let j = 0; j < ZS.length; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = cote(XS[i], ZS[j]); GRILLE[k] = hauteur(XS[i], ZS[j]); BORDS[k * 2] = c.d; BORDS[k * 2 + 1] = c.s; }

/** Hauteur du terrain nu (sans la digue), interpolée comme les triangles du maillage. */
export function terrain(x, z) {
  x = Math.min(X1 - 0.01, Math.max(X0, x)); z = Math.min(Z1 - 0.01, Math.max(Z0, z));
  const u = (x - X0) / PAS, v = (z - Z0) / PAS, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j + BORD) * NX + i + BORD, h00 = GRILLE[k], h10 = GRILLE[k + 1], h01 = GRILLE[k + NX], h11 = GRILLE[k + NX + 1];
  return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
// z de la côte pour chaque x : dit vite si un point est près du mur de mer
const RIVE = new Float32Array(Math.ceil((MONDE.x1 - MONDE.x0) / 4) + 8); for (let i = 0, k = 0; i < RIVE.length; i++) { const x = MONDE.x0 - 12 + i * 4; while (k + 2 < COTE.length && COTE[k + 1][0] < x) k++; const [ax, az] = COTE[k], [bx, bz] = COTE[k + 1]; RIVE[i] = az + (bz - az) * (x - ax) / (bx - ax); }
const HALLE = BATIMENTS.find((b) => b.id === "marche_couvert");   // la dalle du marché couvert, posée droite (ry = π)
/** Hauteur où l'on pose les pieds : terrain, dalle du marché, digue et descentes vers le sable. */
export function sol(x, z) {
  const r = z - RIVE[Math.max(0, Math.min(RIVE.length - 1, Math.round((x - MONDE.x0 + 12) / 4)))];
  if (r > 27 || r < -20) { const h = terrain(x, z); return Math.abs(x - HALLE.x) < 8.7 && Math.abs(z - HALLE.z) < 5.9 && HALLE.y !== undefined ? Math.max(h, HALLE.y + 0.21) : h; }
  const h = terrain(x, z), c = cote(x, z); if (c.d < -QUAI || c.d > 10 || !mur(c.s)) return h;
  if (c.d <= 0) return quai(x, z, -c.d);
  for (const q of RAMPES) if (Math.abs(c.s - q.s) < q.l && c.d < q.long) return Math.max(h, melange(DIGUE.h, 1.7 - 0.042 * q.long - 0.05, c.d / q.long));
  return h;
}
// seuil des bâtiments. Un modèle se pose au-dessus du terrain le plus haut sous sa façade ; une vraie maison a sa porte de plain-pied côté rue.
for (const b of BATIMENTS) { const p = coins(b), h = p.map(([x, z]) => sol(x, z)); b.bas = Math.min(...h) - 0.4;
  if (!b.poly) b.y = Math.max(...h) - 0.04; else { const k = Math.max(0, b.murs.indexOf(2)), [ax, az] = p[k], [bx, bz] = p[(k + 1) % p.length], l = Math.hypot(bx - ax, bz - az) || 1; b.y = Math.max(sol((ax + bx) / 2 + (bz - az) / l * 0.8, (az + bz) / 2 - (bx - ax) / l * 0.8), b.bas + 0.4) + 0.02; } }
export const pente = (x, z) => { const e = 1.5; return Math.hypot(sol(x + e, z) - sol(x - e, z), sol(x, z + e) - sol(x, z - e)) / (2 * e); };

// ---- champs de distance pour peindre le sol (rues, places, allées, halos des lampadaires), utilisés par matieres.js
/** Quatre octets par case : distance à la chaussée, à une place, à une allée (de -4 à 8,75 m), halo des lampadaires. */
export const lireChamp = (o) => o / 20 - 4;
export function champs(pas = 0.75) {
  const w = Math.round((X1 - X0) / pas), h = Math.round((Z1 - Z0) / pas), n = w * h, px = new Uint8Array(n * 4).fill(255); for (let k = 3; k < px.length; k += 4) px[k] = 0; const cde = (q) => Math.max(0, Math.min(255, Math.round((q + 4) * 20)));
  const zone = (x0, z0, x1, z1, m, f) => { const i0 = Math.max(0, Math.floor((x0 - m - X0) / pas)), i1 = Math.min(w - 1, Math.ceil((x1 + m - X0) / pas)), j0 = Math.max(0, Math.floor((z0 - m - Z0) / pas)), j1 = Math.min(h - 1, Math.ceil((z1 + m - Z0) / pas)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f((j * w + i) * 4, X0 + (i + 0.5) * pas, Z0 + (j + 0.5) * pas); };
  const trait = (c, ax, az, bx, bz, l, m) => { const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1; zone(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), l + m, (k, x, z) => { const u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / l2)), ex = x - ax - vx * u, ez = z - az - vz * u, q = cde(Math.sqrt(ex * ex + ez * ez) - l); if (q < px[k + c]) px[k + c] = q; }); };
  for (const r of RUES) for (let i = 0; i + 1 < r.points.length; i++) trait(0, ...r.points[i], ...r.points[i + 1], r.l, 4);
  for (const [a, b, c, d, l] of CHEMINS) trait(2, a, b, c, d, l, 1.5);
  for (const p of PLACES) { const xs = p.points.map((q) => q[0]), zs = p.points.map((q) => q[1]); zone(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), 4, (k, x, z) => { const q = cde(distPolygone(x, z, p.points)); if (q < px[k + 1]) px[k + 1] = q; }); }
  for (const [x, z] of LAMPES) zone(x, z, x, z, 11, (k, a, b) => { const q = Math.hypot(a - x, b - z) / 10; px[k + 3] = Math.min(255, px[k + 3] + Math.max(0, 1 - q) ** 2 * 212); });
  return { w, h, x0: X0, z0: Z0, lx: w * pas, lz: h * pas, octets: px };
}
