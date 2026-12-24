// Où peut-on marcher ? Grille de cases de 50 cm calculée une fois depuis le plan ; aucune dépendance à la 3D.
//   libre(x, z, r)                  un joueur de rayon r tient-il ici ?
//   deplacer(p, dx, dz, r)          avance p = { x, z } en glissant le long des murs ; renvoie true s'il a bougé
//   chemin(depart, arrivee)         plus court chemin à pied [{ x, z }…] ou null (guides, passants, tests)
//   toit(x, y, z)                 un bâtiment occupe-t-il ce point de l'air ? (caméra : elle passe par-dessus les toits, pas dedans)
//   ajouterObstacle / retirerObstacle   obstacles ajoutés par un jeu (calèche, coffre…)
import { MONDE, BATIMENTS, OBJETS, DIGUE, RAMPES, FALAISES, EAUX, CLOTURES, JARDIN, VACHES, bord, coins, sDe } from "./plan.js";
import { sol, terrain } from "./terrain.js";
import { EMPREINTES, PAS_EMPREINTE as PE } from "./empreintes.js";

export const CASE = 0.5, MARCHE = 0.42;   // taille d'une case, hauteur de marche franchissable
const W = Math.round((MONDE.x1 - MONDE.x0) / CASE), H = Math.round((MONDE.z1 - MONDE.z0) / CASE);
const plein = new Uint8Array(W * H);
const col = (x) => Math.floor((x - MONDE.x0) / CASE), lig = (z) => Math.floor((z - MONDE.z0) / CASE), cx = (i) => MONDE.x0 + (i + 0.5) * CASE, cz = (j) => MONDE.z0 + (j + 0.5) * CASE;
const pour = (x0, z0, x1, z1, f) => { for (let j = Math.max(0, lig(z0)); j <= Math.min(H - 1, lig(z1)); j++) for (let i = Math.max(0, col(x0)); i <= Math.min(W - 1, col(x1)); i++) f(j * W + i, cx(i), cz(j)); };
function surBoite(b, f) { const c = Math.cos(b.ry), s = Math.sin(b.ry), p = coins(b), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); pour(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (k, x, z) => { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c - dz * s) <= b.l / 2 + 0.1 && Math.abs(dx * s + dz * c) <= b.p / 2 + 0.1) f(k); }); }
const boite = (b, v = 1) => surBoite(b, (k) => { plein[k] = v; });
function disque(x, z, r, v = 1) { pour(x - r, z - r, x + r, z + r, (k, a, b) => { if (Math.hypot(a - x, b - z) <= Math.max(r, 0.3)) plein[k] = v; }); }

/** Remplit un polygone, puis épaissit son bord d'un quart de mètre : un mur de travers reste étanche. */
function polygone(p, f) {
  let z0 = 1e9, z1 = -1e9; for (const q of p) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  for (let j = Math.max(0, lig(z0)); j <= Math.min(H - 1, lig(z1)); j++) { const z = cz(j), X = []; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if ((p[a][1] > z) !== (p[b][1] > z)) X.push(p[a][0] + (p[b][0] - p[a][0]) * (z - p[a][1]) / (p[b][1] - p[a][1])); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, col(X[k])); i <= Math.min(W - 1, col(X[k + 1])); i++) f(j * W + i); }
}
function ligne(x0, z0, x1, z1, f, pas = 0.24) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / pas)); for (let k = 0; k <= n; k++) { const i = col(x0 + (x1 - x0) * k / n), j = lig(z0 + (z1 - z0) * k / n); if (i >= 0 && j >= 0 && i < W && j < H) f(j * W + i); } }

// Place exacte d'un modèle (empreintes.js) : ni mur invisible dans le creux d'une villa, ni terrasse que l'on traverse.
function empreinte(o, v = 1) {
  const [n, m, t] = EMPREINTES[o.id], L = t.split(","), W0 = 2 * n + 1, e = o.e || 1, c = Math.cos(o.ry), s = Math.sin(o.ry), R = Math.hypot(n, m) * PE * e, q = CASE * 0.25;
  const la = (x, z) => { const dx = (x - o.x) / e, dz = (z - o.z) / e, i = Math.round((dx * c - dz * s) / PE) + n, j = Math.round((dx * s + dz * c) / PE) + m; return i >= 0 && j >= 0 && i < W0 && j < L.length && (parseInt(L[j][i >> 2] || "0", 16) >> (i & 3) & 1) === 1; };
  pour(o.x - R, o.z - R, o.x + R, o.z + R, (k, x, z) => { if (la(x - q, z - q) || la(x + q, z - q) || la(x - q, z + q) || la(x + q, z + q)) plein[k] = v; });
}

// mer trop profonde, bords du monde
{ const pas = 4; for (let j = 0; j < H; j += pas) for (let i = 0; i < W; i += pas) { const x = MONDE.x0 + (i + pas / 2) * CASE, z = MONDE.z0 + (j + pas / 2) * CASE, dur = terrain(x, z) < -0.75 || i < 8 || j < 8 || i > W - 9 || j > H - 9; if (dur) for (let b = 0; b < pas; b++) for (let a = 0; a < pas; a++) if (i + a < W && j + b < H) plein[(j + b) * W + i + a] = 1; } }
for (const p of EAUX) polygone(p, (k) => { plein[k] = 1; });
// bâtiments : leur empreinte et leur soubassement arrêtent les marcheurs ; leur volume entier (toits et balcons compris) arrête la caméra
const quel = new Uint16Array(W * H), HALLE = 2.9;   // numéro du bâtiment + 1
const formes = (b) => (b.formes || [{ dx: 0, dz: 0, l: b.l, p: b.p }]).map((f) => { const c = Math.cos(b.ry), s = Math.sin(b.ry); return { x: b.x + f.dx * c + f.dz * s, z: b.z - f.dx * s + f.dz * c, ry: b.ry, l: f.l, p: f.p }; });
BATIMENTS.forEach((b, n) => {
  if (b.poly) { b.haut = b.y + b.faite; const f = (k) => { plein[k] = 1; quel[k] = n + 1; }; polygone(b.poly, f); b.poly.forEach((p, i) => { const q = b.poly[(i + 1) % b.poly.length]; ligne(p[0], p[1], q[0], q[1], f); }); return; }
  b.haut = b.y + (b.id === "garage" ? 5.1 : EMPREINTES[b.id][3] * (b.e || 1));
  if (b.id === "garage") boite(b); else empreinte(b); if (b.formes) formes(b).forEach((f) => boite(f)); /* église : ses portes sont des pièces mobiles, absentes de l'empreinte */ if (b.y - b.bas > 0.45 && b.id !== "belvedere_meridien") for (const f of formes(b)) boite({ ...f, l: f.l * (b.formes ? 1 : b.ouvert ? 0.98 : 0.86), p: f.p * (b.formes ? 1 : b.ouvert ? 0.96 : 0.8) });
  if (b.id !== "belvedere_meridien") for (const f of formes(b)) surBoite(f, (k) => { quel[k] = n + 1; });
});
for (const [x0, z0, x1, z1] of CLOTURES) ligne(x0, z0, x1, z1, (k) => { plein[k] = 1; });
for (const o of OBJETS) { if (o.arbre) disque(o.x, o.z, 0.35); else if (o.epi) boite({ x: o.x, z: o.z, ry: o.ry, l: 6, p: 0.5 }); else if (o.filet) boite({ x: o.x, z: o.z, ry: o.ry, l: 8.6, p: 0.3 }); else if (o.falaise) { boite({ x: o.x, z: o.z, ry: o.ry, l: 25, p: 15 }); empreinte(o); } else if (EMPREINTES[o.id]) empreinte(o); else if (o.voiture) boite({ x: o.x, z: o.z, ry: o.ry, l: 1.7, p: 4 }); else if (o.r > 0) disque(o.x, o.z, o.r); }
for (const v of VACHES) disque(v.x, v.z, v.r);
for (const [x, z, r] of JARDIN.troncs) disque(x, z, r);
// muret de la digue, ouvert aux descentes ; joues des descentes ; bout de la digue
const trou = (s) => RAMPES.some((r) => Math.abs(s - r.s) < r.l);
for (let s = DIGUE.a; s <= DIGUE.b; s += 0.25) if (!trou(s)) { const p = bord(s, -0.25); disque(p.x, p.z, 0.3); }
// corniche : on ne tombe pas des falaises
for (let s = sDe(MONDE.x0 - 8); s < FALAISES.s1 + 8; s += 0.4) { const p = bord(s, -17); disque(p.x, p.z, 0.5); }

export const occupe = (x, z) => { const i = col(x), j = lig(z); return i < 0 || j < 0 || i >= W || j >= H || plein[j * W + i] > 0; };
/** Le point (x, y, z) est-il dans un bâtiment ? Renvoie le bâtiment, ou null. Sous la halle du marché, seuls les piliers et les étals comptent. */
export function toit(x, y, z) { const i = col(x), j = lig(z); if (i < 0 || j < 0 || i >= W || j >= H) return null; const n = quel[j * W + i]; if (!n) return null; const b = BATIMENTS[n - 1]; return y < b.haut && (!b.ouvert || y > b.y + HALLE || plein[j * W + i]) ? b : null; }
// ce qui cache un joueur sans être un bâtiment : [rayon, bas, haut] en mètres
const ECRANS = { arbre_rond: [2, 1.7, 5.1], arbre_pin: [2.1, 1.9, 5.5], arbre_pommier: [1.7, 1.2, 3.5], saule: [1.9, 0.6, 4.7], tamaris: [1.4, 0.5, 3.1], kiosque: [3.9, 0, 8.4], manege: [3.6, 0, 6.3], phare: [2, 0, 8.8], marchand_glaces: [1.3, 0, 4.6], dinosaure: [4.5, 0, 6.8], camionnette: [1.6, 0, 2.5], cabine: [1.4, 0, 3.6], parasol: [1.4, 1.7, 2.5], falaise: [10, 0, 14.5] };
const DW = Math.ceil(MONDE.x1 - MONDE.x0), DH = Math.ceil(MONDE.z1 - MONDE.z0), decor = new Uint16Array(DW * DH), ecrans = [];   // cases de 1 m
for (const o of OBJETS) { const g = ECRANS[o.id] || ECRANS[o.id.split("_")[0]]; if (!g) continue; const e = o.e || 1, y = sol(o.x, o.z), r = g[0] * e, n = ecrans.push([y + g[1] * e, y + g[2] * e]); for (let j = Math.max(0, Math.floor(o.z - r - MONDE.z0)); j <= Math.min(DH - 1, o.z + r - MONDE.z0); j++) for (let i = Math.max(0, Math.floor(o.x - r - MONDE.x0)); i <= Math.min(DW - 1, o.x + r - MONDE.x0); i++) if (Math.hypot(MONDE.x0 + i + 0.5 - o.x, MONDE.z0 + j + 0.5 - o.z) < r) decor[j * DW + i] = n; }
/** Quelque chose d'opaque en ce point : bâtiment, feuillage, cabine, manège… (le décor s'ouvre alors en rond devant le joueur). */
export function opaque(x, y, z) { if (toit(x, y, z)) return true; const i = Math.floor(x - MONDE.x0), j = Math.floor(z - MONDE.z0); if (i < 0 || j < 0 || i >= DW || j >= DH) return false; const n = decor[j * DW + i]; return n > 0 && y > ecrans[n - 1][0] && y < ecrans[n - 1][1]; }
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
// à 45 cm du centre d'une case de 1 m, seules les quatre cases de 50 cm qui la composent comptent
function preparer() { ouvert = new Uint8Array(PW * PH); haut = new Float32Array(PW * PH); for (let j = 1; j < PH - 1; j++) for (let i = 1; i < PW - 1; i++) { const k = j * 2 * W + i * 2; if (plein[k] || plein[k + 1] || plein[k + W] || plein[k + W + 1]) continue; ouvert[j * PW + i] = 1; haut[j * PW + i] = sol(MONDE.x0 + i + 0.5, MONDE.z0 + j + 0.5); } }
let atteint = null, memo = null;
/** Peut-on venir ici à pied depuis le parvis de l'église ? (remplissage fait une seule fois) */
export function atteignable(x, z) {
  if (!ouvert) preparer();
  if (!atteint) { atteint = new Uint8Array(PW * PH); const p = [Math.floor(18 - MONDE.z0) * PW + Math.floor(-24 - MONDE.x0)]; atteint[p[0]] = 1; while (p.length) { const k = p.pop(), i = k % PW; for (const m of [i ? k - 1 : -1, i < PW - 1 ? k + 1 : -1, k - PW, k + PW]) if (m >= 0 && m < PW * PH && ouvert[m] && !atteint[m] && Math.abs(haut[m] - haut[k]) <= MARCHE - 0.12) { atteint[m] = 1; p.push(m); } } }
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
  if (!memo) memo = { g: new Float32Array(PW * PH), de: new Int32Array(PW * PH), vu: new Uint32Array(PW * PH), n: 0 }; const tour = ++memo.n, { g, de, vu } = memo, G = (k) => (vu[k] === tour ? g[k] : 1e9), tas = [], bi = B % PW, bj = (B / PW) | 0;
  // de loin, on fonce un peu plus vers le but : un chemin presque aussi court, trouvé dix fois plus vite
  const poids = Math.hypot((A % PW) - bi, ((A / PW) | 0) - bj) > 120 ? 1.35 : 1, h = (k) => { const u = Math.abs((k % PW) - bi), v = Math.abs(((k / PW) | 0) - bj); return poids * (Math.max(u, v) + 0.414 * Math.min(u, v)); };
  const pousser = (k, f) => { let i = tas.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
  const tirer = () => { const r = tas[0], d = tas.pop(); if (tas.length) { tas[0] = d; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < tas.length && tas[c][0] < tas[m][0]) m = c; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return r; };
  g[A] = 0; de[A] = -1; vu[A] = tour; pousser(A, h(A));
  while (tas.length) { const [f, k] = tirer(); if (k === B) break; if (f > g[k] + h(k) + 1e-3) continue; const i = k % PW, j = (k / PW) | 0;
    for (const [u, v, c] of VOISINS) { const m = k + v * PW + u; if (i + u < 0 || i + u >= PW || j + v < 0 || j + v >= PH || !ouvert[m] || Math.abs(haut[m] - haut[k]) > MARCHE - 0.12 || (u && v && (!ouvert[k + u] || !ouvert[k + v * PW]))) continue; const n = g[k] + c; if (n < G(m) - 1e-6) { g[m] = n; vu[m] = tour; de[m] = k; pousser(m, n + h(m)); } } }
  if (B !== A && vu[B] !== tour) return null;
  const r = []; for (let k = B; k >= 0; k = de[k]) { r.push({ x: MONDE.x0 + (k % PW + 0.5) * P, z: MONDE.z0 + (((k / PW) | 0) + 0.5) * P }); if (k === A) break; }
  r.reverse(); r.longueur = g[B]; return r;
}
