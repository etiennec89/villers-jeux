// Le plan de Villers : côte, rues, places, lieux, bâtiments, mobilier. Données pures (sans DOM ni 3D), testables sous node.
//
// C'est le VRAI plan, à l'échelle 1 : 1 unité = 1 mètre. Origine = l'église Saint-Martin, x vers l'est, z vers le sud, mer au nord-ouest.
// Maisons, rues, clôtures, arbres et relief viennent de donnees.js (© IGN, licence ouverte), écrit par outils/reel.mjs.
// Ici : la côte, les lieux des jeux, les modèles qui remplacent quelques maisons, le mobilier et la plage.
// Coordonnées de bord de mer : s = distance le long de la côte (d'ouest en est), d = distance au bord de la digue (positif vers la mer).
import { BOITE, RUES_IGN, ALLEES_IGN, SPORTS, EAUX, RAILS, RELIEF, MAISONS_IGN, CLOTURES_IGN, ARBRES_IGN } from "./donnees.js";
export { EAUX, SPORTS, RAILS, BOITE };

export const lisse = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const melange = (a, b, t) => a + (b - a) * t;
/** Tirage reproductible : la ville est la même partout et à chaque ouverture. */
export function tirage(graine) { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PI = Math.PI, r1 = (v) => +v.toFixed(1);
const lire16 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Int16Array(a.buffer); };

// ---------------------------------------------------------------- monde
export const MONDE = { x0: -744, x1: 1488, z0: -1300, z1: 604 };          // zone où l'on marche (le paysage continue au-delà)
export const NGF = 2.8;                                                  // hauteur du jeu = altitude vraie - NGF

/** Range des éléments dans des cases de « pas » mètres : retrouver les voisins sans tout parcourir. */
function casier(pas) { const m = new Map(), cle = (i, j) => (i + 500) * 4096 + j + 500; return {
  mettre(v, x0, z0, x1, z1) { for (let i = Math.floor(x0 / pas); i <= Math.floor(x1 / pas); i++) for (let j = Math.floor(z0 / pas); j <= Math.floor(z1 / pas); j++) { const k = cle(i, j), l = m.get(k); l ? l.push(v) : m.set(k, [v]); } },
  en(x, z) { return m.get(cle(Math.floor(x / pas), Math.floor(z / pas))) || VIDE; } }; }
const VIDE = [];

// ---------------------------------------------------------------- côte
// Bord extérieur de la digue, d'ouest en est ; les deux bouts filent vers l'horizon.
export const COTE = [[-3600, 1420], [-1400, 330], [-825, 64], [-677, -5], [-546, -66], [-417, -128], [-394, -129], [-327, -159], [-262, -189], [-152, -239.5], [-82, -271], [-46, -289], [-33, -304], [9, -323], [58, -347], [96, -361], [150, -388], [240, -434], [328, -481], [372, -505], [456, -553.5], [493, -586.5], [530, -611], [588, -649], [612, -664], [660, -696], [741, -751], [819, -803], [858, -840], [908, -867], [946, -893], [1040, -960], [1145, -1034], [1218, -1086], [1290, -1140], [1346, -1187], [1372, -1206], [1428, -1249], [1472, -1286], [2300, -1960], [4600, -3700]];
const SEG = []; { let s = 0; for (let i = 0; i + 1 < COTE.length; i++) { const [ax, az] = COTE[i], [bx, bz] = COTE[i + 1], l = Math.hypot(bx - ax, bz - az); SEG.push({ ax, az, tx: (bx - ax) / l, tz: (bz - az) / l, l, s }); s += l; } }
export const LONGUEUR_COTE = SEG.at(-1).s + SEG.at(-1).l;
/** Position par rapport à la côte : { d (positif = côté mer), s }. */
export function cote(x, z) {
  let m = 1e18, r = null;
  for (const g of SEG) { const px = x - g.ax, pz = z - g.az, u = Math.min(g.l, Math.max(0, px * g.tx + pz * g.tz)), ex = px - g.tx * u, ez = pz - g.tz * u, q = ex * ex + ez * ez; if (q < m) { m = q; r = { d: Math.sqrt(q) * (px * g.tz - pz * g.tx >= 0 ? 1 : -1), s: g.s + u }; } }
  return r;
}
/** Point { x, z, ry } à l'abscisse s et à la distance d ; ry = rotation d'un modèle qui regarde la mer. */
export function bord(s, d = 0) {
  let g = SEG[0]; for (const h of SEG) if (h.s <= s) g = h;
  // normale adoucie près des angles, pour que la digue tourne en douceur
  const i = SEG.indexOf(g), u = s - g.s; let nx = g.tz, nz = -g.tx;
  const v = u < 7 ? SEG[i - 1] : g.l - u < 7 ? SEG[i + 1] : null; if (v) { const k = (1 - Math.min(u, g.l - u) / 7) / 2; nx += (v.tz - nx) * k; nz += (-v.tx - nz) * k; const l = Math.hypot(nx, nz); nx /= l; nz /= l; }
  return { x: g.ax + g.tx * u + nx * d, z: g.az + g.tz * u + nz * d, ry: Math.atan2(nx, nz), nx, nz, tx: -nz, tz: nx };
}
/** Abscisse de la côte pour un x donné. */
export function sDe(x) { for (const g of SEG) if (x >= g.ax && x <= g.ax + g.tx * g.l) return g.s + (x - g.ax) / g.tx; return 0; }

export const DIGUE = { h: 3.24, large: 8, s0: sDe(-392), s1: sDe(462), muret: 0.86, a: sDe(-640), b: sDe(1486) };   // s0 à s1 : la Promenade de l'Europe ; a à b : tout le mur de mer (jardins des villas compris)
/** Descentes vers le sable : abscisse, demi-largeur, longueur. */
export const RAMPES = [-600, -470, -376, -250, -120, -62, 30, 134, 235, 318, 440, 604, 740, 1010, 1240].map((x) => ({ s: sDe(x), l: x === 30 || x === 134 ? 4 : 2.8, long: 9 }));
export const FALAISES = { s0: sDe(-1010), s1: sDe(-668) };

// ---------------------------------------------------------------- relief vrai (LiDAR HD, une mesure tous les 10 m)
const ALT = lire16(RELIEF.cm);
export function altitude(x, z) { const u = Math.min(RELIEF.l - 1.001, Math.max(0, (x - BOITE.x0) / RELIEF.pas)), v = Math.min(RELIEF.h - 1.001, Math.max(0, (z - BOITE.z0) / RELIEF.pas)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * RELIEF.l + i; return ((ALT[k] * (1 - a) + ALT[k + 1] * a) * (1 - b) + (ALT[k + RELIEF.l] * (1 - a) + ALT[k + RELIEF.l + 1] * a) * b) / 100 - NGF; }

// ---------------------------------------------------------------- rues   (l = demi-chaussée, t = demi-largeur avec trottoirs)
export const T = 1.7;
export const RUES = RUES_IGN.map(([nom, l, points, sens]) => ({ nom, l, t: l + T, points, sens }));
/** Allées, sentiers et passages : segments [x0, z0, x1, z1, demi-largeur]. */
export const CHEMINS = ALLEES_IGN.flatMap(([l, p]) => p.slice(1).map((b, i) => [...p[i], ...b, l]));
const cRues = casier(24); for (const r of RUES) for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], m = 26; cRues.mettre([r, ax, az, bx, bz], Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m); }
/** Distance d'un point au bord de chaussée le plus proche (négatif = sur la chaussée ; 99 = rien à moins de 25 m) ; sauf = rue à ignorer. */
export function rueProche(x, z, sauf = null) {
  let m = 99, rue = null, dir = null;
  for (const [r, ax, az, bx, bz] of cRues.en(x, z)) { if (r === sauf) continue; const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / l2)), q = Math.hypot(x - ax - vx * u, z - az - vz * u) - r.l; if (q < m) { m = q; rue = r; dir = [vx / Math.sqrt(l2), vz / Math.sqrt(l2)]; } }
  return { d: m, rue, dir };
}

// ---------------------------------------------------------------- places (polygones pavés)
export const PLACES = [
  { nom: "Place de l'Église", points: [[-27, -21], [31, -20], [31, 4], [24, 21], [16, 24], [-26.5, 23.5], [-26.5, 4]] },
  { nom: "Jardins Mermoz", points: [[50, -290], [58, -299], [76, -297], [74, -264], [56, -262], [47, -276]] },
  { nom: "Place du Lieutenant Fanneau", points: [[360, -466], [370, -464], [381, -420], [382, -403], [363, -399], [359, -430]] },
  { nom: "Place de la Gare", points: [[1140, 536], [1166, 500], [1174, 500], [1158, 528], [1142, 550]] },
  { nom: "Parvis du Paléospace", points: [[1396, -790], [1409, -792], [1409, -768], [1396, -768]] }
];
export function dansPolygone(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
export function distPolygone(x, z, p) { let m = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[j][0], az = p[j][1], vx = p[i][0] - ax, vz = p[i][1] - az, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); m = Math.min(m, Math.hypot(x - ax - vx * u, z - az - vz * u)); } return dansPolygone(x, z, p) ? -m : m; }

/** Zones aplanies sous les grands bâtiments : { x, z, r (plat), f (fondu) }. */
export const PLATS = [{ x: 0, z: 2, r: 27, f: 14 }, { x: 2.5, z: 43, r: 9.5, f: 6 }, { x: 366, z: -428, r: 9, f: 8 }, { x: 727, z: -591, r: 24, f: 8 }, { x: 1169, z: 536, r: 13, f: 8 }, { x: 60, z: -74, r: 9, f: 8 }];
/** Niveau de l'eau de chaque étang : juste sous sa rive la plus basse. */
export const NIVEAUX = EAUX.map((p) => { const h = p.map(([x, z]) => altitude(x, z)).sort((a, b) => a - b); return +(h[Math.floor(h.length * 0.2)] - 0.12).toFixed(2); });
export const marePres = (x, z, m = 0) => EAUX.some((p) => distPolygone(x, z, p) < m);

// ---------------------------------------------------------------- bâtiments
// dimensions (l, p) reprises du catalogue ; on ne l'importe pas ici, il charge la 3D
const D = { eglise: [25.94, 39.99], casino: [25.4, 14.92], mairie: [15, 11.88], office_tourisme: [10.12, 7.9], paleospace: [27.19, 17.25], gare: [16.6, 10.48], marche_couvert: [17.4, 12.03], villa_durenne: [12.94, 11.01], belvedere_meridien: [11.96, 11.4],
  boulangerie: [6.42, 7.91], cafe: [7.67, 9.53], creperie: [5.77, 8.31], fleuriste: [5.42, 7.99], librairie: [6.04, 7.5], poissonnerie: [6.02, 8.07], maison_brique: [7.88, 7.02], maison_chaumiere: [8.86, 6.87], maison_pecheur: [7.22, 6.25], maison_plage: [6.65, 8.52],
  villa_beffroi: [10.26, 7.95], villa_castel: [11.37, 10.48], villa_chalet: [10.3, 9.67], villa_clocheton: [11.11, 8.18], villa_colombages: [10.09, 8.98], villa_loggia: [8.03, 8.97], villa_manoir: [11.03, 10.03], villa_tourelle: [10.34, 8.67], garage: [11, 7] };
export const dims = (id) => D[id];
/** Les coins d'un rectangle tourné ; pour une vraie maison, le contour exact de ses murs. */
const coins = (b, m = 0) => { if (b.poly && !m) return b.poly; const c = Math.cos(b.ry), s = Math.sin(b.ry), l = b.l / 2 + m, p = b.p / 2 + m; return [[-l, -p], [l, -p], [l, p], [-l, p]].map(([u, v]) => [b.x + u * c + v * s, b.z - u * s + v * c]); };
export { coins };
/** Deux rectangles tournés se touchent-ils ? (axes séparateurs) */
export function chevauche(a, b, marge = 0) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.l, a.p) + Math.hypot(b.l, b.p)) / 2 + marge) return false;
  const boite = (q) => coins({ ...q, poly: null }, marge / 2), A = boite(a), B = boite(b);
  for (const r of [a.ry, a.ry + PI / 2, b.ry, b.ry + PI / 2]) { const ux = Math.cos(r), uz = -Math.sin(r), pa = A.map(([x, z]) => x * ux + z * uz), pb = B.map(([x, z]) => x * ux + z * uz); if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false; }
  return true;
}
// Les vraies maisons : contour des murs, toits lus dans le LiDAR. { poly, murs, toits, forme, goutte, faite, teinte, … }
export const MAISONS = (() => { const m = lire16(MAISONS_IGN), r = []; for (let i = 0; i < m.length;) {
  const np = m[i], nr = m[i + 1], b = { id: "maison", n: r.length, forme: m[i + 2], goutte: m[i + 3] / 10, faite: m[i + 4] / 10, teinte: m[i + 6], mur: m[i + 7], ardoise: !!(m[i + 8] & 1), commerce: !!(m[i + 8] & 2), annexe: !!(m[i + 8] & 4), rue: m[i + 9] / 10 }; i += 10;
  b.poly = Array.from({ length: np }, (_, k) => [m[i + k * 2] / 10, m[i + k * 2 + 1] / 10]); i += np * 2; b.murs = Array.from(m.subarray(i, i + np)); i += np;
  b.toits = Array.from({ length: nr }, (_, k) => { const q = m.subarray(i + k * 6, i + k * 6 + 6); return { x: q[0] / 10, z: q[1] / 10, l: q[2] / 10, p: q[3] / 10, a: q[4] / 5000, h: q[5] / 10 }; }); i += nr * 6;
  const t = b.toits[0]; b.ry = t ? -t.a : 0; const c = Math.cos(b.ry), s = Math.sin(b.ry), U = b.poly.map(([x, z]) => x * c - z * s), V = b.poly.map(([x, z]) => x * s + z * c), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V), u = (u0 + u1) / 2, v = (v0 + v1) / 2; b.l = u1 - u0; b.p = v1 - v0; b.x = u * c + v * s; b.z = -u * s + v * c; r.push(b); } return r; })();
const cMaisons = casier(20); const ranger = (b) => { const p = coins(b), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); cMaisons.mettre(b, Math.min(...xs) - 6, Math.min(...zs) - 6, Math.max(...xs) + 6, Math.max(...zs) + 6); };
MAISONS.forEach(ranger);
/** La vraie maison qui occupe ce point. */
export const maisonEn = (x, z) => cMaisons.en(x, z).find((b) => b.poly && !b.otee && dansPolygone(x, z, b.poly)) || null;
const marquer = (x, z, plus) => { const m = maisonEn(x, z); if (!m) throw new Error(`aucune maison en ${x}, ${z}`); return Object.assign(m, plus); };

export const BATIMENTS = [];
/** Pose un modèle et retire les vraies maisons qu'il remplace (points pris dans chacune). */
const poser = (id, x, z, ry, plus = {}, remplace = []) => { for (const [a, c] of remplace) { const m = maisonEn(a, c); if (m) m.otee = true; } const [l, p] = D[id], e = plus.e || 1, b = { id, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(4), l: l * e, p: p * e, fixe: true, ...plus }; BATIMENTS.push(b); ranger(b); return b; };
poser("eglise", 0, 0, -PI / 2, { formes: [{ dx: 0, dz: 15.3, l: 22.4, p: 8.2 }, { dx: 0, dz: 19.6, l: 7.9, p: 0.9 }, { dx: 0, dz: 4.9, l: 21.4, p: 13.2 }, { dx: 0, dz: -6.2, l: 26, p: 11 }, { dx: 0, dz: -12, l: 22.6, p: 3.8 }, { dx: 0, dz: -14.6, l: 16.6, p: 5.4 }, { dx: 0, dz: -18.4, l: 10.4, p: 3.2 }] }, [[0, 0]]);
poser("mairie", 60, -74.5, -1.816, {}, [[60, -74]]);
poser("office_tourisme", 52, -249.5, 2.69, { e: 1.4 }, [[50, -249], [52, -256.6]]);
poser("marche_couvert", 2.5, 43, PI, { ouvert: true });
// rue du Général de Gaulle : trois devantures en face de l'église
for (const [id, k] of [["cafe", 4.6], ["boulangerie", 12.2], ["fleuriste", 18.6]]) { const [, p] = D[id]; poser(id, 37.6 + 0.2447 * k + 0.9696 * (p / 2), -13.4 - 0.9696 * k + 0.2447 * (p / 2), -1.8175); }
for (const [x, z] of [[41, -16], [42, -20], [46, -25], [46, -30], [45, -35], [51, -25], [38, -10.5], [41, -10], [45, -9]]) { const m = maisonEn(x, z); if (m) m.otee = true; }
poser("librairie", -6.6, -67.4, 0.262, {}, [[-6, -67]]);
poser("villa_loggia", -20.2, -45.1, -PI / 2 - 0.24, { atelier: true }, [[-22, -46]]);
poser("garage", 30.8, 40.2, -PI / 2 + 0.25, {}, [[29, 35], [30, 44]]);   // construit par monde.js
poser("casino", 343, -445, 2.65, { e: 1.2 }, [[343, -450], [350, -433], [335, -428], [329, -430]]);
poser("gare", 1168.5, 536.5, -PI / 2 - 0.62, { e: 1.25 }, [[1168, 535]]);
poser("belvedere_meridien", 474.5, -565, 2.67, { ouvert: true, e: 0.85 }, [[468, -559]]);
poser("villa_durenne", 270.2, -424.9, 2.69, {}, [[272, -427]]);
// quelques vraies maisons ont leur style à elles
export const MERMOZ = marquer(22, -275, { nom: "Le Mermoz", genre: "mermoz" }); marquer(24, -286, { genre: "veranda" }); { const m = maisonEn(30.6, -275.5); if (m && !m.genre) m.genre = "mermoz"; } for (const b of MAISONS) if (b.genre === "mermoz") { b.murs = b.murs.map((v, i) => { const [ax, az] = b.poly[i], [bx, bz] = b.poly[(i + 1) % b.poly.length], l = Math.hypot(bx - ax, bz - az) || 1, q = maisonEn((ax + bx) / 2 + (bz - az) / l * 0.6, (az + bz) / 2 - (bx - ax) / l * 0.6); return q && q.genre !== "veranda" ? 0 : v || 1; }); b.goutte = 9.6; b.faite = 13.4; b.ardoise = true; }
export const GEORGES = marquer(152, -283, { nom: "Villa Georges", genre: "georges" });
export const PALEOSPACE = marquer(1420, -780, { nom: "Paléospace", genre: "paleospace" });
marquer(-8, 58, { nom: "Le Villare", genre: "villare" });
for (const b of MAISONS) if (!b.otee) { if (BATIMENTS.some((q) => q.fixe && chevauche(b, q, -0.6))) { b.otee = true; continue; } if (cote(b.x, b.z).d > -DIGUE.large / 2) { b.otee = true; continue; } if (b.x < MONDE.x0 + 12 || b.x > MONDE.x1 - 12 || b.z > MONDE.z1 - 12) b.otee = true; }
for (const b of MAISONS) if (!b.otee) BATIMENTS.push(b);

// ---------------------------------------------------------------- clôtures : [x0, z0, x1, z1, type] ; 1 barrière blanche, 2 muret et haie, 3 mur de brique, 4 haie, 5 panneaux de bois
const batPres = (x, z, m) => cMaisons.en(x, z).some((b) => !b.otee && (b.poly ? distPolygone(x, z, b.poly) < m : (() => { const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < b.l / 2 + m && Math.abs(dx * s + dz * c) < b.p / 2 + m; })()));
/** Le court de la rue des Tennis, à sa vraie place. */
export const TENNIS = { x: 727.6, z: -594, ry: 0.115, l: 17.4, p: 35 };
/** Zones laissées ouvertes : lieux publics posés sur une parcelle fermée au cadastre. [x, z, rayon] */
const OUVERT = [[2.5, 43, 15], [60, -282, 32], [61, -211, 9], [370, -430, 34], [727, -591, 27], [735, -575, 10], [1425, -780, 60], [1168, 536, 22], [474, -565, 15], [150, -285, 6], [-22, -46, 8], [30, 40, 11], [2, -51, 9], [-430, -104, 40], [-500, -80, 45], [339, -452, 24], [270, -428, 10], [-560, 0, 30], [52, -249, 16], [22, -278, 20], [60, -74, 14], [-6, -67, 7], [44, -24, 16]];
export const CLOTURES = (() => { const c = lire16(CLOTURES_IGN), r = []; for (let i = 0; i < c.length; i += 5) { const q = [c[i] / 10, c[i + 1] / 10, c[i + 2] / 10, c[i + 3] / 10, c[i + 4]], mx = (q[0] + q[2]) / 2, mz = (q[1] + q[3]) / 2, l = Math.hypot(q[2] - q[0], q[3] - q[1]); if (l < 1 || OUVERT.some((o) => Math.hypot(mx - o[0], mz - o[1]) < o[2] + l * 0.3)) continue; const ca = cote(q[0], q[1]), cb = cote(q[2], q[3]), a = ca.d, b = cb.d; if (Math.max(a, b) > -5 && RAMPES.some((r) => Math.min(ca.s, cb.s) < r.s + r.l + 0.6 && Math.max(ca.s, cb.s) > r.s - r.l - 0.6)) continue; if (Math.max(a, b) > -DIGUE.large - 0.4 && q[0] > -396 && q[0] < 462 || Math.max(a, b) > -0.6) continue; r.push(q); }
  const t = TENNIS, C = Math.cos(t.ry), S = Math.sin(t.ry), P = (u, v) => [t.x + u * C + v * S, t.z - u * S + v * C], mur = (a, b, k) => r.push([...P(...a), ...P(...b), k]), l = t.l / 2, p = t.p / 2; // grillage du court de tennis (6) et son filet (7)
  mur([-l, -p], [l, -p], 6); mur([l, p], [-l, p], 6); mur([-l, p], [-l, -p], 6); mur([l, -p], [l, -10], 6); mur([l, -7], [l, p], 6); mur([-5.9, 0], [5.9, 0], 7); return r; })();

// ---------------------------------------------------------------- lieux
// (x, z) = le point où l'on se tient ; jeu = ce que le lieu ouvre (« chasse » : la chasse au trésor, sans changer de page) ; bat = bâtiment associé
const devant = (b, d = 2.6) => ({ x: r1(b.x + Math.sin(b.ry) * (b.p / 2 + d)), z: r1(b.z + Math.cos(b.ry) * (b.p / 2 + d)) });
const bat = (id) => BATIMENTS.find((b) => b.id === id && b.fixe);
const pt = (p) => ({ x: r1(p.x), z: r1(p.z) });
const lieu = (id, nom, p, plus = {}) => ({ id, nom, x: p.x, z: p.z, r: 2.6, ...plus, entree: { x: p.x, z: p.z } });
export const SCENE_PLAGE = { boum: sDe(96), volley: sDe(172), ring: sDe(-10), boules: sDe(296) };
export function BOULODROME() { return { x: 369, z: -424, ry: 0.27, entree: [364.2, -437.6] }; }
export const LIEUX = [
  lieu("eglise", "Église Saint-Martin", devant(bat("eglise"), 3.4), { jeu: "ceremonie", bat: "eglise" }),
  lieu("fleuriste", "Le fleuriste de la place", devant(bat("fleuriste"), 1.5), { jeu: "maries", bat: "fleuriste" }),
  lieu("cafe", "Le café de la place", devant(bat("cafe"), 1.5), { jeu: "probable", bat: "cafe" }),
  lieu("creperie", "Le Mermoz", { x: 25.4, z: -292.4 }, { jeu: "creperie" }),
  lieu("atelier", "L'atelier de l'artiste", devant(bat("villa_loggia"), 1.1), { jeu: "atelier", bat: "villa_loggia" }),
  lieu("marche", "Le marché couvert", { x: 2.5, z: 34.4 }, { bat: "marche_couvert" }),
  lieu("mairie", "La mairie", devant(bat("mairie"), 2.4), { jeu: "quiz", bat: "mairie" }),
  lieu("garage", "Le garage", devant(bat("garage"), 1.6), { jeu: "kart", bat: "garage" }),
  lieu("georges", "9, rue de Strasbourg", { x: 145.6, z: -285.6 }, { jeu: "kart", circuit: "villers" }),
  lieu("office", "L'office de tourisme", devant(bat("office_tourisme"), 2.2), { jeu: "chasse", bat: "office_tourisme" }),
  lieu("kiosque", "Le kiosque à musique", { x: 6.6, z: -44.5 }, { jeu: "musique" }),
  lieu("casino", "Le casino", devant(bat("casino"), 2.4), { jeu: "imposteur", bat: "casino" }),
  lieu("manege", "Le manège", { x: 65.4, z: -214.6 }),
  lieu("meridien", "Le méridien de Greenwich", pt(bord(sDe(456), -4))),
  lieu("durenne", "La villa Durenne", devant(bat("villa_durenne"), 2), { bat: "villa_durenne" }),
  lieu("chateaux", "Les châteaux de sable", pt(bord(SCENE_PLAGE.boum, 13)), { jeu: "boum" }),
  lieu("volley", "Les jeux de la plage", pt(bord(SCENE_PLAGE.volley, 15)), { jeu: "plage" }),
  lieu("ponton", "L'estrade des cabines", pt(bord(SCENE_PLAGE.ring, 12)), { jeu: "bagarre" }),
  lieu("boulodrome", "Le boulodrome", { x: BOULODROME().entree[0], z: BOULODROME().entree[1] }, { jeu: "petanque" }),
  lieu("tennis", "Le court de la rue des Tennis", { x: 738.2, z: -603.6 }, { jeu: "tennis" }),
  lieu("voile", "Le centre nautique", pt(bord(sDe(-470), 12)), { jeu: "regate" }),
  lieu("hobie", "Le Hobie Cat des pêcheurs", pt(bord(sDe(-436), 24)), { jeu: "peche" }),
  lieu("tremail", "Le trémail à marée basse", pt(bord(sDe(-215), 30)), { jeu: "tremail" }),
  lieu("paleospace", "Le Paléospace", { x: 1405.4, z: -779 }),
  lieu("gare", "La gare", devant(bat("gare"), 2.6), { bat: "gare" }),
  lieu("falaises", "Les Vaches Noires", pt(bord(sDe(-690), 14))),
  lieu("belvedere", "Le sentier des hauteurs", { x: -568, z: -24 }),
  lieu("librairie", "La librairie", devant(bat("librairie"), 1.8), { jeu: "menteurs", bat: "librairie" })
];
export const ROSACE = { x: 63, z: -286.5 };   // la rosace de pavés des jardins Mermoz
export const lieuDe = (id) => LIEUX.find((l) => l.id === id);

// ---------------------------------------------------------------- mobilier, végétation, plage
// { id, x, z, ry, e (échelle), r (rayon de collision, 0 = on passe), y (forcé) }
export const OBJETS = [];
export const LAMPES = [];
const al = tirage(77), cObjets = casier(12);
const objPres = (x, z, m) => cObjets.en(x, z).some((o) => Math.hypot(o.x - x, o.z - z) < m + (o.r || 0));
const lieuPres = (x, z, m) => LIEUX.some((l) => Math.hypot(l.x - x, l.z - z) < m + l.r);
const objet = (id, x, z, ry = 0, r = 0.4, plus = {}) => { const o = { id, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(3), r, ...plus }; if (o.r > 0 && !o.voiture && !o.falaise && !o.epi && rueProche(o.x, o.z).d < o.r + 0.12) return null; OBJETS.push(o); cObjets.mettre(o, x - 9, z - 9, x + 9, z + 9); return o; };   // rien de solide ne déborde sur une chaussée
const auBord = (id, s, d, ry = 0, r = 0.4, plus) => { const p = bord(s, d); return objet(id, p.x, p.z, p.ry + ry, r, plus); };
const lampe = (x, z, ry) => { if (batPres(x, z, 0.4) || lieuPres(x, z, 0.3)) return; if (objet("lampadaire", x, z, ry, 0.25)) LAMPES.push([r1(x), r1(z)]); };

// --- place de l'Église : parvis, bancs, massifs, panneau, chien
for (const [x, z] of [[-24.8, -8.6], [-24.8, 8.8], [-23, 21], [22, 20], [24, -17], [-6, -18.5]]) lampe(x, z, x < -20 ? PI / 2 : 0);
for (const [x, z] of [[-14, 18.6], [-3, 18.8], [8, 18.6], [27, 9], [27, -9]]) objet("massif", x, z, 0, 1.3);
for (const [x, z, ry] of [[-9, 21, 0], [3, 21, 0], [-15, -18.5, PI], [8, -18.6, PI], [25.6, -2, PI / 2]]) objet("banc", x, z, ry, 0.7);
for (const [x, z] of [[-24.4, -5.2], [-24.4, 5.2], [23.4, -13], [23.6, 14]]) objet("buisson_fleuri", x, z, x, 0.7);
objet("panneau_direction", -25, 13.4, 0.9, 0.3); objet("boite_lettres", 36.4, -13.6, -PI / 2 - 0.25, 0.4); objet("velo", 26, 6, 1.3, 0.5); objet("chien", -23.6, 16.6, 0.8, 0.3);
for (const [x, z] of [[-19.5, 14.5], [19, 15.5]]) objet("arbre_rond", x, z, x, 0.5, { e: 0.9 });
for (const [x, z, ry] of [[-12, 26.5, PI], [14, 25.8, PI]]) objet("fanions", x, z, ry, 0);
// --- kiosque, mairie, jardins de l'office avec leurs dinosaures de verdure, manège
objet("kiosque", 1, -45.4, 0, 3.9); objet("massif", 9.5, -51.5, 0, 1.2); objet("banc", -10.5, -53.4, 0.26, 0.7); objet("arbre_rond", 14, -50, 1, 0.5);
objet("massif", 53.6, -82.6, 0, 1.2); objet("panneau_direction", 55.2, -86.2, 2.4, 0.3);
export const DINO = objet("dinosaure", 57.5, -271.5, 2.75, 5.6, { e: 0.92 });
for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; objet("buisson_fleuri", 57.5 + Math.cos(a) * 7.2, -271.5 + Math.sin(a) * 7.2, a, 0.6, { e: 0.75 }); }
for (const [x, z] of [[73.4, -292], [70, -268], [52.6, -291.6]]) objet("massif", x, z, 0, 1.3); for (const [x, z, ry] of [[64, -296, 0], [72.6, -285, -PI / 2], [52, -284.6, PI / 2]]) objet("banc", x, z, ry, 0.7);
lampe(69.5, -278, 0); lampe(54, -293, 0); objet("manege", 61.8, -210.6, 0.3, 3.8);
objet("panneau_direction", 72, -300, 0.4, 0.3);
// --- place Fanneau
{ const b = BOULODROME(); objet("petanque", b.x, b.z, b.ry, 0); for (const [x, z] of [[372, -444], [378.6, -411], [364, -409]]) objet("arbre_rond", x, z, x, 0.5, { e: 1.05 }); for (const [x, z, ry] of [[362.4, -422, PI / 2], [376.6, -432, -PI / 2]]) objet("banc", x, z, ry, 0.7); lampe(362.4, -446, 0); lampe(377.6, -421, 0); objet("massif", 367, -455, 0, 1.3); }
// --- digue : lampadaires, bancs face à la mer, marchands de glaces, bouées, jardinières
const surRampe = (s, m = 1) => RAMPES.some((r) => Math.abs(r.s - s) < r.l + m);
for (let s = DIGUE.s0 + 8, i = 0; s < DIGUE.s1 - 3; s += 9.5, i++) {
  if (i % 3 === 0) { if (!surRampe(s)) { const p = bord(s, -1.2); lampe(p.x, p.z, p.ry); } }
  else if (i % 3 === 1) { if (!surRampe(s, 2)) auBord("banc", s, -1.9, 0, 0.7); }
  else auBord(i % 2 ? "jardiniere" : "buisson_fleuri", s, -7.2, 0, 0.6);
}
auBord("marchand_glaces", sDe(44), -2.9, 0, 1.3); auBord("marchand_glaces", sDe(330), -2.9, 0, 1.3);
for (const x of [-300, -100, 60, 160, 260, 400]) auBord("bouee_sauvetage", sDe(x), -1.1, 0, 0.3);
for (const x of [-74, 88, 208]) auBord("velo", sDe(x), -6.8, 0.5, 0.5);
// --- plage : cabines au pied de la digue, parasols, jeux, épis en bois
const CABINES = ["cabine_bleue", "cabine_jaune", "cabine_rouge", "cabine_verte", "cabine_rose"];
let nCab = 0; for (const [a, b] of [[-50, -22], [104, 126], [142, 164], [182, 228], [242, 296]]) for (let s = sDe(a); s < sDe(b); s += 3.1) if (!surRampe(s, 2.2)) auBord(CABINES[nCab++ % 5], s, 2.2, 0, 1.3);
const scenes = Object.values(SCENE_PLAGE).slice(0, 3);
const EPIS = [-340, -150, -100, 62, 124, 200, 262, 372, 430].map(sDe); export { EPIS };
for (const s of EPIS) for (let i = 0; i < 5; i++) auBord("brise_lames", s, 17 + i * 5.8, PI / 2, 0, { epi: true });
// les quatre épis de rochers verts que l'on voit du ciel
export const ROCHES = [[-465, -225, -420, -140], [-290, -335, -240, -245], [0, -505, 60, -395], [320, -675, 370, -585]];
for (const [x0, z0, x1, z1] of ROCHES) for (let i = 0; i <= 13; i++) { const k = i / 13, e = 0.8 + al() * 0.5; objet("rochers", melange(x0, x1, k) + (al() - 0.5) * 5, melange(z0, z1, k) + (al() - 0.5) * 4, al() * 6, 1.6 * e, { e }); }
for (let i = 0; i < 84; i++) { const s = melange(sDe(-330), DIGUE.s1 - 10, al()), d = 8 + al() * 19, p = bord(s, d);
  if (surRampe(s, 2) && d < 14 || scenes.some((q) => Math.abs(q - s) < 9) || EPIS.some((q) => Math.abs(q - s) < 3.5) || objPres(p.x, p.z, 4.2) || lieuPres(p.x, p.z, 5)) continue;
  auBord(["parasol", "parasol_bleu", "parasol_jaune"][i % 3], s, d, al() * 6, 0.2); const k = i % 4;
  if (k < 2) { auBord(i % 2 ? "transat" : "transat_bleu", s - 1.2, d + 0.5, 0.2, 0.5); auBord(i % 2 ? "transat_bleu" : "transat", s + 1.2, d + 0.3, -0.2, 0.5); }
  else { auBord(k === 2 ? "serviette" : "serviette_corail", s - 1.3, d + 0.4, 0.3, 0); auBord(k === 2 ? "serviette_corail" : "serviette", s + 1.4, d + 0.8, -0.25, 0); } }
for (const [ds, d, e] of [[-3.4, 16.5, 1.15], [3.2, 17.5, 1], [0.4, 20.6, 1.3], [-6, 21, 0.8], [6, 22, 0.8]]) auBord("chateau_sable", SCENE_PLAGE.boum + ds, d, ds, 1.2 * e, { e });
auBord("filet_volley", SCENE_PLAGE.volley, 21, PI / 2, 0, { filet: true });
auBord("fanions", SCENE_PLAGE.ring, 21.6, 0, 0); for (const k of [-4.4, 4.4]) auBord("parasol_jaune", SCENE_PLAGE.ring + k, 13, 0, 0.2);
for (const [x, d] of [[-130, 24], [-84, 13], [-32, 27], [222, 26], [300, 24], [410, 14], [-222, 24]]) auBord("barque", sDe(x), d, 0.5 + x, 1.2);
for (const [x, d] of [[-505, 9], [-500, 12], [-494, 9], [-488, 12.5], [-482, 9], [-452, 9], [-446, 12], [-428, 9]]) auBord("optimist", sDe(x), d, 0.7, 0.9);
for (const [x, d] of [[-460, 21], [-56, 21], [220, 30], [350, 20]]) auBord("planche_voile", sDe(x), d, x, 0.6);
for (let i = 0; i < 16; i++) { const s = melange(sDe(-500), DIGUE.s1, al()), d = 26 + al() * 12; if (!EPIS.some((q) => Math.abs(q - s) < 2)) auBord("crabe", s, d, al() * 6, 0, { e: 0.55 }); }
// --- falaises des Vaches Noires et chaos de blocs à leur pied
for (let s = sDe(-760), i = 0; s <= FALAISES.s1; s += 23, i++) auBord("falaise_" + (i % 3 + 1), s, -9.5, 0, 0, { e: 1.3, falaise: true });
for (let i = 0; i < 46; i++) { const s = melange(sDe(-742), FALAISES.s1 + 6, al()), d = 3.5 + al() * al() * 34, p = bord(s, d); if (lieuPres(p.x, p.z, 4) || objPres(p.x, p.z, 3.4)) continue; const e = 0.45 + al() * 0.8; objet("rochers", p.x, p.z, al() * 6, 1.6 * e, { e }); }
{ const l = lieuDe("falaises"), c = cote(l.x, l.z); auBord("ammonite", c.s + 1, c.d - 7.5, 0, 1.4, { e: 1.15 }); }
// --- sentier des hauteurs, Paléospace, gare
objet("banc", -571.5, -27.5, PI + 0.4, 0.7); objet("panneau_direction", -564.5, -27, 0.4, 0.3);
objet("dinosaure", 1387, -802, 0.9, 6.5); for (const z of [-789, -769]) lampe(1399, z, PI / 2); objet("ammonite", 1401, -762, 0.8, 1.2, { e: 0.9 }); objet("banc", 1398, -773, PI / 2, 0.7); objet("arbre_rond", 1392, -765, 0, 0.5);
objet("banc", 1150, 524, 0.9, 0.7); objet("velo", 1153, 530, 0.5, 0.5); lampe(1146, 541, 0);
{ const c = Math.cos(TENNIS.ry), s = Math.sin(TENNIS.ry), q = (u, v) => [TENNIS.x + u * c + v * s, TENNIS.z - u * s + v * c]; objet("banc", ...q(7.6, -4), -PI / 2 + TENNIS.ry, 0.7); objet("banc", ...q(7.6, 4), -PI / 2 + TENNIS.ry, 0.7); objet("parasol", ...q(7.4, 1.2), 0, 0.2); }

// --- le long des rues : lampadaires et voitures garées
RUES.forEach((r, k) => { let reste = 9; const p = r.points; let sens = k % 2 ? 1 : -1, n = 0;
  for (let i = 0; i + 1 < p.length; i++) { const vx = p[i + 1][0] - p[i][0], vz = p[i + 1][1] - p[i][1], l = Math.hypot(vx, vz) || 1, tx = vx / l, tz = vz / l; let u = reste;
    for (; u < l; u += 14) { const c = n % 2 ? -sens : sens; n++; const cx = p[i][0] + tx * u, cz = p[i][1] + tz * u, nx = -tz * c, nz = tx * c; if (cx < MONDE.x0 + 6 || cx > MONDE.x1 - 6 || cz > MONDE.z1 - 6) continue;
      if (n % 2) { const x = cx + nx * (r.l + 0.4), z = cz + nz * (r.l + 0.4); if (rueProche(x, z, r).d > 0.4 && !objPres(x, z, 5)) { lampe(x, z, Math.atan2(-nx, -nz)); sens = -sens; } }
      else if (r.l > 2.8) { const v = al(), x = cx + nx * (r.l - 0.5), z = cz + nz * (r.l - 0.5); if (v < 0.4 && Math.min(u, l - u) > 7 && !objPres(x, z, 3) && !lieuPres(x, z, 3) && rueProche(x, z, r).d > 4 && !batPres(x, z, 1)) objet(["voiture_berline", "voiture_cabriolet", "camionnette"][Math.floor(v * 7.4)], x, z, Math.atan2(tx, tz) + (c > 0 ? PI : 0), 1.6, { voiture: true }); } }
    reste = u - l; } });

// --- les vrais arbres (hauteur mesurée), les haies et buissons des jardins
const cChemins = casier(16); for (const q of CHEMINS) cChemins.mettre(q, Math.min(q[0], q[2]) - 3, Math.min(q[1], q[3]) - 3, Math.max(q[0], q[2]) + 3, Math.max(q[1], q[3]) + 3);
{ const a = lire16(ARBRES_IGN); for (let i = 0; i < a.length; i += 4) { const x = a[i] / 10, z = a[i + 1] / 10, h = a[i + 2] / 10; if (x < MONDE.x0 + 4 || x > MONDE.x1 - 4 || z > MONDE.z1 - 4 || cote(x, z).d > -DIGUE.large - 1.5 || batPres(x, z, 0.8) || objPres(x, z, 1) || lieuPres(x, z, 0.6) || PLACES.some((p) => distPolygone(x, z, p.points) < 0.5) || rueProche(x, z).d < 0.6 || OUVERT.some((o, k) => k === 4 && Math.hypot(x - o[0], z - o[1]) < 21) || CHEMINS_PRES(x, z)) continue;
  const v = al(), marais = x > 1330 && z > -800 && z < 0, id = marais ? (v < 0.55 ? "saule" : v < 0.8 ? "tamaris" : "arbre_rond") : v < 0.52 ? "arbre_rond" : v < 0.74 ? "arbre_pommier" : "arbre_pin", H = { arbre_rond: 5.1, arbre_pommier: 3.6, arbre_pin: 5.6, saule: 4.8, tamaris: 3.2 }[id]; objet(id, x, z, v * 60, 0.45, { e: Math.min(2.5, Math.max(0.6, h / H)), arbre: true }); } }
function CHEMINS_PRES(x, z) { return cChemins.en(x, z).some(([a, b, c, d, l]) => { const vx = c - a, vz = d - b, u = Math.min(1, Math.max(0, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(x - a - vx * u, z - b - vz * u) < l + 0.8; }); }
for (const b of BATIMENTS) { if (b.fixe || b.annexe || b.rue < 2.5) continue; const k = b.murs.indexOf(2); if (k < 0) continue; const [ax, az] = b.poly[k], [bx, bz] = b.poly[(k + 1) % b.poly.length], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l; for (const u of [0.18, 0.82]) if (al() < 0.55) { const x = ax + (bx - ax) * u + nx * 1.1, z = az + (bz - az) * u + nz * 1.1; if (rueProche(x, z).d > T + 0.4 && !batPres(x, z, 0.4) && !objPres(x, z, 0.8) && !lieuPres(x, z, 1)) objet("buisson_fleuri", x, z, al() * 6, 0.6, { e: 0.8 }); } }
// --- marais : roseaux autour des étangs
for (const p of EAUX) for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], l = Math.hypot(bx - ax, bz - az); for (let u = al() * 3; u < l; u += 2.2 + al() * 5) { const x = ax + (bx - ax) * u / l + (al() - 0.5) * 1.6, z = az + (bz - az) * u / l + (al() - 0.5) * 1.6; if (x < MONDE.x1 && rueProche(x, z).d > 2.5) objet("roseaux", x, z, al() * 6, 0, { e: 0.8 + al() * 0.6 }); } }

// --- prés : vaches normandes (dessinées par vie.js)
/** Le jardin de la Villa Georges, derrière la maison (jardin.js le dessine) : on y entre par l'allée, au nord de la maison. */
export const JARDIN = { x0: 158, x1: 171.6, z0: -295, z1: -276, mur: [[159.2, -294.75], [172.1, -293.7]], allee: [[148.9, -289.3], [151.5, -289.8], [155, -289.9], [158.6, -288.9], [160.9, -286.4], [161.2, -283.2], [159.8, -280], [158.3, -277.6]], tetards: [[161.3, -293.3], [163.6, -293.1], [166.8, -292.9], [169.6, -292.6]], cerisier: [167.7, -282.6], rosierRose: [164.6, -278.9], rosiers: [[162.6, -290.4], [164.6, -290.6], [160.1, -291.4]],
  arbustes: [[165.2, -292.9, 0.85, 3.3, "argent"], [168.3, -292.4, 0.95, 1.9, "laurier"], [170.3, -290.4, 0.9, 2.3, "rouge"], [170.6, -288.2, 1, 2.5, "laurier"], [170.4, -285.6, 0.9, 2.1, "fonce"], [170.2, -279.4, 0.9, 1.7, "jaune"], [170.4, -277.4, 0.8, 2, "laurier"], [167.6, -276.9, 0.8, 1.6, "fonce"], [161.6, -277, 0.7, 1.4, "laurier"], [159.7, -293.4, 0.7, 1.5, "jaune"]] };
JARDIN.troncs = [...JARDIN.tetards.map(([x, z]) => [x, z, 0.25]), [...JARDIN.cerisier, 0.25], [...JARDIN.rosierRose, 0.8], ...JARDIN.rosiers.map(([x, z]) => [x, z, 0.4]), ...JARDIN.arbustes.map(([x, z, r]) => [x, z, r * 0.7])];
export const auJardin = (x, z) => x > JARDIN.x0 && x < JARDIN.x1 && z > JARDIN.z0 && z < JARDIN.z1;
for (let i = OBJETS.length; i--;) if (auJardin(OBJETS[i].x, OBJETS[i].z)) OBJETS.splice(i, 1); // les arbres relevés laissent la place à ceux des photos
for (const q of CLOTURES) if (Math.hypot((q[0] + q[2]) / 2 - 166, (q[1] + q[3]) / 2 + 294.2) < 1) q.splice(0, 5, ...JARDIN.mur[0], ...JARDIN.mur[1], 8); /* le grand mur blanc */ else if (Math.hypot(q[0] - 147.4, q[1] + 289.5) < 0.3) q.splice(0, 2, 147.6, -291.1); // la haie de la rue laisse passer l'allée

export const VACHES = []; for (let i = 0; i < 900 && VACHES.length < 24; i++) { const [x0, x1, z0, z1] = [[1400, 1480, -640, -560], [-420, -300, 40, 130], [1380, 1480, -520, -300], [-640, -480, 120, 320]][i % 4], x = melange(x0, x1, al()), z = melange(z0, z1, al()); if (rueProche(x, z).d < 9 || batPres(x, z, 4) || objPres(x, z, 2) || marePres(x, z, 3) || VACHES.some((v) => Math.hypot(v.x - x, v.z - z) < 5)) continue; VACHES.push({ x: r1(x), z: r1(z), ry: +(al() * 6).toFixed(2), r: 1 }); }

export const CREDIT = "Ville réelle : © IGN (BD TOPO, cadastre, LiDAR HD, BD ORTHO), licence ouverte";
