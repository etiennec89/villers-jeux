// Où peut-on marcher ? Grille de cases de 50 cm calculée une fois depuis le plan ; aucune dépendance à la 3D.
//   libre(x, z, r)                  un joueur de rayon r tient-il ici ?
//   deplacer(p, dx, dz, r)          avance p = { x, z } en glissant le long des murs ; renvoie true s'il a bougé
//   chemin(depart, arrivee)         plus court chemin à pied [{ x, z }…] ou null (guides, passants, tests)
//   ajouterObstacle / retirerObstacle   obstacles ajoutés par un jeu (calèche, coffre…)
import { MONDE, BATIMENTS, OBJETS, DIGUE, RAMPES, FALAISES, MARES, VACHES, cote, bord, coins } from "./plan.js";
import { sol, terrain } from "./terrain.js";

export const CASE = 0.5, MARCHE = 0.42;   // taille d'une case, hauteur de marche franchissable
const W = Math.round((MONDE.x1 - MONDE.x0) / CASE), H = Math.round((MONDE.z1 - MONDE.z0) / CASE);
const plein = new Uint8Array(W * H);
const col = (x) => Math.floor((x - MONDE.x0) / CASE), lig = (z) => Math.floor((z - MONDE.z0) / CASE), cx = (i) => MONDE.x0 + (i + 0.5) * CASE, cz = (j) => MONDE.z0 + (j + 0.5) * CASE;
const pour = (x0, z0, x1, z1, f) => { for (let j = Math.max(0, lig(z0)); j <= Math.min(H - 1, lig(z1)); j++) for (let i = Math.max(0, col(x0)); i <= Math.min(W - 1, col(x1)); i++) f(j * W + i, cx(i), cz(j)); };
function boite(b, v = 1) { const c = Math.cos(b.ry), s = Math.sin(b.ry), p = coins(b), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); pour(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (k, x, z) => { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * s) <= b.l / 2 + 0.1 && Math.abs(dx * s + dz * c) <= b.p / 2 + 0.1) plein[k] = v; }); }
function disque(x, z, r, v = 1) { pour(x - r, z - r, x + r, z + r, (k, a, b) => { if (Math.hypot(a - x, b - z) <= Math.max(r, 0.3)) plein[k] = v; }); }

// mer trop profonde, bords du monde
{ const pas = 4; for (let j = 0; j < H; j += pas) for (let i = 0; i < W; i += pas) { const x = MONDE.x0 + (i + pas / 2) * CASE, z = MONDE.z0 + (j + pas / 2) * CASE, dur = terrain(x, z) < -0.75 || i < 8 || j < 8 || i > W - 9 || j > H - 9; if (dur) for (let b = 0; b < pas; b++) for (let a = 0; a < pas; a++) if (i + a < W && j + b < H) plein[(j + b) * W + i + a] = 1; } }
for (const m of MARES) disque(m.x, m.z, m.r * 0.92);
for (const b of BATIMENTS) { if (b.formes) for (const f of b.formes) { const c = Math.cos(b.ry), s = Math.sin(b.ry); boite({ x: b.x + f.dx * c + f.dz * s, z: b.z - f.dx * s + f.dz * c, ry: b.ry, l: f.l, p: f.p }, 2); } else if (b.id === "belvedere_meridien") disque(b.x, b.z, 5.7); else boite(b, 2); }
for (const o of OBJETS) { if (o.epi) boite({ x: o.x, z: o.z, ry: o.ry, l: 6, p: 0.5 }); else if (o.filet) boite({ x: o.x, z: o.z, ry: o.ry, l: 8.6, p: 0.3 }); else if (o.falaise) boite({ x: o.x, z: o.z, ry: o.ry, l: 25, p: 15 }); else if (o.voiture) boite({ x: o.x, z: o.z, ry: o.ry, l: 1.7, p: 4 }); else if (o.r > 0) disque(o.x, o.z, o.r); }
for (const v of VACHES) disque(v.x, v.z, v.r);
// muret de la digue, ouvert aux descentes ; joues des descentes ; bout de la digue
const trou = (s) => RAMPES.some((r) => Math.abs(s - r.s) < r.l);
for (let s = DIGUE.s0; s <= DIGUE.s1; s += 0.25) if (!trou(s)) { const p = bord(s, -0.25); disque(p.x, p.z, 0.3); }
for (const e of [DIGUE.s0, DIGUE.s1]) for (let d = 0; d < 9; d += 0.25) { const p = bord(e, -d); disque(p.x, p.z, 0.3); }
// corniche : on ne tombe pas des falaises
for (let s = FALAISES.s0 - 20; s < FALAISES.s1 + 8; s += 0.4) { const p = bord(s, -17); disque(p.x, p.z, 0.5); }

export const occupe = (x, z) => { const i = col(x), j = lig(z); return i < 0 || j < 0 || i >= W || j >= H || plein[j * W + i] > 0; };
/** Mur de bâtiment (la caméra ne le traverse pas ; elle passe au-dessus du reste). */
export const mur = (x, z) => { const i = col(x), j = lig(z); return i >= 0 && j >= 0 && i < W && j < H && plein[j * W + i] === 2; };
export function libre(x, z, r = 0.4) {
  const i0 = col(x - r), i1 = col(x + r), j0 = lig(z - r), j1 = lig(z + r); if (i0 < 0 || j0 < 0 || i1 >= W || j1 >= H) return false;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (plein[j * W + i]) { const qx = Math.max(Math.abs(cx(i) - x) - CASE / 2, 0), qz = Math.max(Math.abs(cz(j) - z) - CASE / 2, 0); if (qx * qx + qz * qz < r * r) return false; }
  return true;
}
const passe = (x0, z0, x, z, r) => libre(x, z, r) && sol(x, z) - sol(x0, z0) < MARCHE;   // on peut descendre une marche haute, pas la remonter
export function deplacer(p, dx, dz, r = 0.4) {
  const l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 0.2)), ax = p.x, az = p.z; dx /= n; dz /= n;
  if (!libre(p.x, p.z, r)) { degager(p, r); if (!libre(p.x, p.z, r)) return false; }
  for (let i = 0; i < n; i++) {
    if (passe(p.x, p.z, p.x + dx, p.z + dz, r)) { p.x += dx; p.z += dz; continue; }
    // glisser : on essaie des directions de plus en plus écartées
    let ok = false; for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), k = c, ux = (dx * c - dz * s) * k, uz = (dx * s + dz * c) * k; if (passe(p.x, p.z, p.x + ux, p.z + uz, r)) { p.x += ux; p.z += uz; ok = true; break; } }
    if (!ok) break;
  }
  return p.x !== ax || p.z !== az;
}
/** Sort un joueur d'un obstacle : point libre le plus proche. */
export function degager(p, r = 0.4) { for (let d = 0.25; d < 14; d += 0.25) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a * 0.3927) * d, z = p.z + Math.sin(a * 0.3927) * d; if (libre(x, z, r)) { p.x = x; p.z = z; return p; } } return p; }
export function ajouterObstacle(x, z, r) { disque(x, z, r); }
export function retirerObstacle(x, z, r) { disque(x, z, r, 0); }

// ---- recherche de chemin (A*) sur des cases de 1 m
const P = 1, PW = Math.floor((MONDE.x1 - MONDE.x0) / P), PH = Math.floor((MONDE.z1 - MONDE.z0) / P);
let ouvert = null, haut = null;
function preparer() { ouvert = new Uint8Array(PW * PH); haut = new Float32Array(PW * PH); for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const x = MONDE.x0 + (i + 0.5) * P, z = MONDE.z0 + (j + 0.5) * P; if (libre(x, z, 0.45)) { ouvert[j * PW + i] = 1; haut[j * PW + i] = sol(x, z); } } }
let atteint = null;
/** Peut-on venir ici à pied depuis l'église ? (remplissage fait une seule fois) */
export function atteignable(x, z) {
  if (!ouvert) preparer();
  if (!atteint) { atteint = new Uint8Array(PW * PH); const p = [Math.floor(-MONDE.z0 / P) * PW + Math.floor(-24 - MONDE.x0)]; atteint[p[0]] = 1; while (p.length) { const k = p.pop(), i = k % PW; for (const m of [i ? k - 1 : -1, i < PW - 1 ? k + 1 : -1, k - PW, k + PW]) if (m >= 0 && m < PW * PH && ouvert[m] && !atteint[m] && Math.abs(haut[m] - haut[k]) <= MARCHE) { atteint[m] = 1; p.push(m); } } }
  return atteint[Math.floor((z - MONDE.z0) / P) * PW + Math.floor((x - MONDE.x0) / P)] === 1;
}
const VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
/** Le point où l'on peut marcher le plus proche de (x, z), à d mètres au plus ; null s'il n'y en a pas. */
export function placeProche(x, z, d = 14) { const p = (a, b) => ({ x: +a.toFixed(1), z: +b.toFixed(1) }); for (let r = 0; r <= d; r += 0.5) for (let i = 0, n = r ? 16 : 1; i < n; i++) { const q = p(x + Math.cos(i * 0.3927) * r, z + Math.sin(i * 0.3927) * r); if (libre(q.x, q.z, 0.45) && atteignable(q.x, q.z)) return q; } return null; }
/** Chemin à pied. */
export function chemin(a, b) {
  if (!ouvert) preparer();
  const ca = (p) => { const q = degager({ x: p.x, z: p.z }, 0.6), i = Math.floor((q.x - MONDE.x0) / P), j = Math.floor((q.z - MONDE.z0) / P); for (let d = 0; d < 4; d++) for (let v = -d; v <= d; v++) for (let u = -d; u <= d; u++) if (ouvert[(j + v) * PW + i + u]) return (j + v) * PW + i + u; return -1; };
  const A = ca(a), B = ca(b); if (A < 0 || B < 0) return null;
  const g = new Float32Array(PW * PH).fill(1e9), de = new Int32Array(PW * PH).fill(-1), tas = [], bi = B % PW, bj = (B / PW) | 0;
  const h = (k) => Math.hypot((k % PW) - bi, ((k / PW) | 0) - bj);
  const pousser = (k, f) => { let i = tas.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
  const tirer = () => { const r = tas[0], d = tas.pop(); if (tas.length) { tas[0] = d; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < tas.length && tas[c][0] < tas[m][0]) m = c; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return r; };
  g[A] = 0; pousser(A, h(A));
  while (tas.length) { const [f, k] = tirer(); if (k === B) break; if (f > g[k] + h(k) + 1e-3) continue; const i = k % PW, j = (k / PW) | 0;
    for (const [u, v, c] of VOISINS) { const m = k + v * PW + u; if (i + u < 0 || i + u >= PW || j + v < 0 || j + v >= PH || !ouvert[m] || Math.abs(haut[m] - haut[k]) > MARCHE * c || (u && v && (!ouvert[k + u] || !ouvert[k + v * PW]))) continue; const n = g[k] + c; if (n < g[m] - 1e-6) { g[m] = n; de[m] = k; pousser(m, n + h(m)); } } }
  if (B !== A && de[B] < 0) return null;
  const r = []; for (let k = B; k >= 0; k = de[k]) { r.push({ x: MONDE.x0 + (k % PW + 0.5) * P, z: MONDE.z0 + (((k / PW) | 0) + 0.5) * P }); if (k === A) break; }
  r.reverse(); r.longueur = g[B]; return r;
}
