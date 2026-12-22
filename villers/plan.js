// Le plan de Villers : côte, rues, places, lieux, bâtiments, mobilier. Données pures (sans DOM ni 3D), testables sous node.
//
// Repère (ARCHITECTURE.md) : origine = l'église, x vers l'est, z vers le sud, 1 unité = 1 mètre du jeu, mer au nord-ouest.
// Les tracés réels viennent d'osm.js (© les contributeurs d'OpenStreetMap, ODbL). Le reste porte « invente: true » :
// le nom de la rue existe, son tracé ici est plausible mais n'est pas relevé.
// Coordonnées de bord de mer : s = distance le long de la côte (d'ouest en est), d = distance au bord de la digue (positif vers la mer).
import { RUES_OSM, LIEUX_OSM } from "./osm.js";

export const lisse = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const melange = (a, b, t) => a + (b - a) * t;
/** Tirage reproductible : la ville est la même partout et à chaque ouverture. */
export function tirage(graine) { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- monde
export const MONDE = { x0: -372, x1: 420, z0: -392, z1: 192 };          // zone où l'on marche (le paysage continue au-delà)

// ---------------------------------------------------------------- côte
// Bord extérieur de la digue, d'ouest en est ; les deux bouts filent vers l'horizon.
export const COTE = [[-2400, 860], [-900, 235], [-420, 20], [-330, -22], [-240, -62], [-170, -90], [-110, -114], [-50, -138], [10, -161], [70, -185], [130, -211], [190, -238], [250, -263], [310, -287], [370, -314], [450, -350], [900, -545], [2400, -1200]];
const SEG = []; { let s = 0; for (let i = 0; i + 1 < COTE.length; i++) { const [ax, az] = COTE[i], [bx, bz] = COTE[i + 1], l = Math.hypot(bx - ax, bz - az); SEG.push({ ax, az, tx: (bx - ax) / l, tz: (bz - az) / l, l, s }); s += l; } }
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
  const v = u < 12 ? SEG[i - 1] : g.l - u < 12 ? SEG[i + 1] : null; if (v) { const k = (1 - Math.min(u, g.l - u) / 12) / 2; nx += (v.tz - nx) * k; nz += (-v.tx - nz) * k; const l = Math.hypot(nx, nz); nx /= l; nz /= l; }
  return { x: g.ax + g.tx * u + nx * d, z: g.az + g.tz * u + nz * d, ry: Math.atan2(nx, nz), nx, nz, tx: -nz, tz: nx };
}
/** Abscisse de la côte pour un x donné. */
export function sDe(x) { for (const g of SEG) if (x >= g.ax && x <= g.ax + g.tx * g.l) return g.s + (x - g.ax) / g.tx; return 0; }

export const DIGUE = { h: 3.24, large: 12.5, s0: sDe(-150), s1: sDe(322), muret: 0.5 };
/** Descentes vers le sable : abscisse, demi-largeur, longueur. */
export const RAMPES = [-128, -72, -14, 44, 104, 160, 214, 272].map((x) => ({ s: sDe(x), l: x === 44 || x === 160 ? 4 : 2.6, long: 9 }));
export const FALAISES = { s0: sDe(-392), s1: sDe(-166) };
export const PLATEAU = 14.8;   // hauteur ajoutée au-dessus des falaises

// ---------------------------------------------------------------- rues   (l = demi-chaussée, t = demi-largeur avec trottoirs)
const osm = (id) => RUES_OSM.find((r) => r.osm === id).points;
const decale = (x0, x1, d, pas = 20) => { const r = [], a = sDe(x0), b = sDe(x1), n = Math.round((b - a) / pas); for (let i = 0; i <= n; i++) { const p = bord(a + (b - a) * i / n, d); r.push([p.x, p.z]); } return r; };
const T = 1.9;
const R = (nom, l, style, points, invente = false) => ({ nom, l, t: l + T, style, points: points.map(([x, z]) => [+(+x).toFixed(1), +(+z).toFixed(1)]), invente });
export const RUES = [
  R("Rue du Général de Gaulle", 3.2, "commerce", osm(330548469)),
  R("Rue du Général de Gaulle", 3.2, "centre", osm(124926446)),
  R("Rue du Général de Gaulle", 3.2, "centre", [[-34.8, 100.5], [-58, 122], [-78, 150], [-84, 172]], true),
  R("Rue du Général de Gaulle", 3.2, "place", [[0.5, 55.1], [17, 37], [29, 21], [34.3, 6.8]], true),
  R("Rue du Général de Gaulle", 3.2, "commerce", [[47.6, -62.6], [50, -82], [50, -101]], true),
  R("Rue du Maréchal Foch", 3, "commerce", osm(367285611)),
  R("Rue du Maréchal Foch", 3, "place", [[-48.6, -36.1], [-53, -16], [-53.5, 8], [-46, 29], [-30, 42], [-10, 45.5], [9, 45.5]], true),
  R("Rue Boulard", 2.7, "centre", osm(111107956)),
  R("Rue Boulard", 2.7, "residence", [[72.5, 8.1], [70.5, 38], [66.5, 68.6]], true),
  R("Rue Boulard", 2.7, "residence", osm(330547063)),
  R("Rue Boulard", 2.7, "centre", [[79.2, -56.3], [83, -78], [86, -100]], true),
  R("Avenue de la République", 3.2, "centre", [...osm(230265951)].reverse()),
  R("Avenue de la République", 3.2, "centre", [[254.2, -222.2], [282, -232], [306, -244]], true),
  R("Rue Alfred Feine", 3, "commerce", [[50, -101], [86, -100], [116, -114], [140, -138], [152, -158]], true),
  R("Rue du Docteur Sicard", 2.7, "centre", [[34.6, 2], [54, 4.5], [72.5, 8.1]], true),
  R("Rue Pasteur", 2.7, "centre", [[47.6, -62.6], [79.8, -60], [112, -62], [142, -76], [166, -96]], true),
  R("Avenue Jean Moulin", 2.9, "residence", [[72.5, 8.1], [108, 0], [142, -24], [164, -58], [170, -100], [170, -146]], true),
  R("Rue de Strasbourg", 2.7, "centre", [[-14.3, -76.2], [-31, -92], [-42, -107]], true),
  R("Rue des Falaises", 2.7, "residence", [[-48.6, -36.1], [-86, -40], [-126, -44], [-168, -46], [-208, -38], [-246, -24]], true),
  R("Boulevard Pitre-Chevalier", 3, "centre", [...decale(-140, 140, -34)], true),
  R("Boulevard Pitre-Chevalier", 3, "residence", [decale(-140, 140, -34)[0], [-134, -60], [-126, -44]], true),
  R("Avenue de la Brigade Piron", 3, "residence", [[254.2, -222.2], [290, -204], [326, -180], [348, -146], [352, -90], [346, -20], [338, 60], [334, 122]], true),
  R("Rue Michel d'Ornano", 2.8, "residence", [[66.5, 68.6], [116, 78], [176, 98], [236, 116], [290, 124], [334, 122]], true)
];

/** Distance d'un point au bord de chaussée le plus proche (négatif = sur la chaussée) ; sauf = rue à ignorer. */
export function rueProche(x, z, sauf = null) {
  let m = 1e9, rue = null, dir = null;
  for (const r of RUES) { if (r === sauf) continue; const p = r.points; for (let i = 0; i + 1 < p.length; i++) {
    const ax = p[i][0], az = p[i][1], vx = p[i + 1][0] - ax, vz = p[i + 1][1] - az, l2 = vx * vx + vz * vz, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / l2)), q = Math.hypot(x - ax - vx * u, z - az - vz * u) - r.l;
    if (q < m) { m = q; rue = r; dir = [vx / Math.sqrt(l2), vz / Math.sqrt(l2)]; } } }
  return { d: m, rue, dir };
}

// ---------------------------------------------------------------- places et passages piétons (polygones pavés)
const bande = (s0, s1, d0, d1) => { const n = Math.max(1, Math.round((s1 - s0) / 25)), a = [], b = []; for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, p = bord(s, d0), q = bord(s, d1); a.push([p.x, p.z]); b.unshift([q.x, q.z]); } return [...a, ...b]; };
const sC = cote(...LIEUX_OSM.casino).s;
export const PLACES = [
  { nom: "Place de l'Église", points: [[-48, -23], [28, -23], [31, 6], [26, 18], [14, 33], [2, 41], [-26, 38], [-42, 25], [-49, 8]] },
  { nom: "Place Jean Mermoz", points: [[33, -134], [58, -146], [70, -138], [68, -106], [30, -106], [24, -117]] },
  { nom: "Place du Lieutenant Fanneau", points: bande(sC - 27, sC + 36, -11, -74) },
  { nom: "Parvis de la mairie", points: [[44, -46], [66, -46], [66, -25], [41, -25]] },
  { nom: "Parvis du Paléospace", points: [[347, -196], [366, -206], [392, -214], [398, -178], [372, -166], [350, -160]] },
  { nom: "Place de la Gare", points: [[322, 116], [362, 116], [362, 136], [322, 136]] },
  ...[-104, -44, -14, 104].map((x) => ({ nom: "Passage de la plage", passage: true, points: bande(sDe(x) - 3, sDe(x) + 3, -11, -31) })),
  { nom: "Esplanade de la plage", passage: true, points: bande(sDe(44) - 9, sDe(44) + 9, -11, -31) }
];
export function dansPolygone(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
export function distPolygone(x, z, p) { let m = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[j][0], az = p[j][1], vx = p[i][0] - ax, vz = p[i][1] - az, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); m = Math.min(m, Math.hypot(x - ax - vx * u, z - az - vz * u)); } return dansPolygone(x, z, p) ? -m : m; }

/** Zones aplanies sous les grands bâtiments : { x, z, r (plat), f (fondu) }. */
const pF = bord(sC + 6, -53);
export const PLATS = [{ x: pF.x, z: pF.z, r: 24, f: 13 }, { x: 45, z: -118, r: 13, f: 12 }, { x: -6, z: 4, r: 46, f: 40 }, { x: 55, z: -36, r: 12, f: 14 }, { x: 374, z: -188, r: 24, f: 18 }, { x: 342, z: 134, r: 24, f: 24 }];
export const MARES = [{ x: 292, z: -150, r: 19 }, { x: 306, z: -108, r: 15 }, { x: 392, z: -120, r: 21 }, { x: 384, z: -62, r: 15 }, { x: 296, z: -58, r: 14 }];
export const NIVEAU_MARES = 2.05;

// ---------------------------------------------------------------- bâtiments
// dimensions (l, p) reprises du catalogue ; on ne l'importe pas ici, il charge la 3D
const D = { eglise: [25.94, 39.99], casino: [25.4, 14.92], mairie: [15, 11.88], office_tourisme: [10.12, 7.9], paleospace: [27.19, 17.25], gare: [16.6, 10.48], marche_couvert: [17.4, 12.03], villa_durenne: [12.94, 11.01], belvedere_meridien: [11.96, 11.4],
  boulangerie: [6.42, 7.91], cafe: [7.67, 9.53], creperie: [5.77, 8.31], fleuriste: [5.42, 7.99], librairie: [6.04, 7.5], poissonnerie: [6.02, 8.07], maison_brique: [7.88, 7.02], maison_chaumiere: [8.86, 6.87], maison_pecheur: [7.22, 6.25], maison_plage: [6.65, 8.52],
  villa_beffroi: [10.26, 7.95], villa_castel: [11.37, 10.48], villa_chalet: [10.3, 9.67], villa_clocheton: [11.11, 8.18], villa_colombages: [10.09, 8.98], villa_loggia: [8.03, 8.97], villa_manoir: [11.03, 10.03], villa_tourelle: [10.34, 8.67], garage: [11, 7] };
export const dims = (id) => D[id];
const VILLAS = ["villa_beffroi", "villa_castel", "villa_chalet", "villa_clocheton", "villa_colombages", "villa_loggia", "villa_manoir", "villa_tourelle"];
const STYLES = {
  commerce: { choix: ["maison_brique", "villa_loggia", "boulangerie", "villa_colombages", "maison_pecheur", "cafe", "villa_beffroi", "fleuriste", "poissonnerie", "villa_tourelle"], recul: 0.5, ecart: [0.4, 1.4] },
  place: { choix: ["maison_brique", "librairie", "villa_colombages", "fleuriste", "villa_beffroi", "poissonnerie", "villa_loggia"], recul: 0.5, ecart: [0.4, 1] },
  centre: { choix: ["maison_brique", "maison_pecheur", "villa_colombages", "villa_loggia", "maison_brique", "villa_tourelle", "maison_chaumiere", "villa_clocheton"], recul: 1.6, ecart: [1, 5] },
  residence: { choix: ["maison_chaumiere", "villa_manoir", "maison_plage", "villa_castel", "maison_pecheur", "villa_chalet", "maison_brique", "villa_clocheton"], recul: 4, ecart: [5, 13] },
  mer: { choix: VILLAS, recul: 1.6, ecart: [1.4, 3.4] }
};
const PI = Math.PI;
const coins = (b, m = 0) => { const c = Math.cos(b.ry), s = Math.sin(b.ry), l = b.l / 2 + m, p = b.p / 2 + m; return [[-l, -p], [l, -p], [l, p], [-l, p]].map(([u, v]) => [b.x + u * c + v * s, b.z - u * s + v * c]); };
export { coins };
/** Deux rectangles tournés se touchent-ils ? (axes séparateurs) */
export function chevauche(a, b, marge = 0) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.l, a.p) + Math.hypot(b.l, b.p)) / 2 + marge) return false;
  const A = coins(a, marge / 2), B = coins(b, marge / 2);
  for (const r of [a.ry, a.ry + PI / 2, b.ry, b.ry + PI / 2]) { const ux = Math.cos(r), uz = -Math.sin(r), pa = A.map(([x, z]) => x * ux + z * uz), pb = B.map(([x, z]) => x * ux + z * uz); if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false; }
  return true;
}

export const BATIMENTS = [];
const poser = (id, x, z, ry, plus = {}) => { const [l, p] = D[id], b = { id, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(4), l, p, ...plus }; BATIMENTS.push(b); return b; };
const regarde = (x, z, vx, vz) => Math.atan2(vx - x, vz - z);
// --- repères de la ville (positions réelles, décalées de quelques mètres pour laisser passer la rue)
poser("eglise", 0, 0, -PI / 2, { fixe: true, formes: [{ dx: 0, dz: 15.3, l: 22.4, p: 8.2 }, { dx: 0, dz: 19.6, l: 7.9, p: 0.9 }, { dx: 0, dz: 4.9, l: 21.4, p: 13.2 }, { dx: 0, dz: -6.2, l: 26, p: 11 }, { dx: 0, dz: -12, l: 22.6, p: 3.8 }, { dx: 0, dz: -14.6, l: 16.6, p: 5.4 }, { dx: 0, dz: -18.4, l: 10.4, p: 3.2 }] });
poser("mairie", 55.6, -36, -PI / 2, { fixe: true });
poser("office_tourisme", 53, -128, 0, { fixe: true });
{ const p = bord(sC, -34); poser("casino", p.x, p.z, p.ry + PI, { fixe: true }); }
poser("paleospace", 378, -193, -1.25, { fixe: true });
poser("gare", LIEUX_OSM.gare[0], LIEUX_OSM.gare[1], PI, { fixe: true });
poser("marche_couvert", -14, 29.5, PI, { fixe: true, ouvert: true });
{ const p = bord(sDe(228), -22); poser("villa_durenne", p.x, p.z, p.ry, { fixe: true }); }
{ const p = bord(sDe(204), -20); poser("belvedere_meridien", p.x, p.z, p.ry, { fixe: true, ouvert: true }); }
// --- la place de l'Église : commerces face au clocher
const OUEST = [["creperie", -15.5], ["cafe", -7.6], ["boulangerie", 0.3], ["fleuriste", 7.2]];
for (const [id, z] of OUEST) poser(id, -63.6 + (id === "cafe" ? -0.6 : 0), z, PI / 2, { fixe: true });
poser("villa_loggia", -29, -29.8, 0, { fixe: true, atelier: true });
poser("garage", 58.5, 14.6, PI + 0.14, { fixe: true });   // construit par monde.js

const placeLibre = (b, marge, rue) => {
  if (BATIMENTS.some((o) => chevauche(b, o, marge))) return false;
  const pts = coins(b, 0.2); for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4]; for (let k = 0; k < 4; k++) { const x = ax + (bx - ax) * k / 4, z = az + (bz - az) * k / 4; const q = rueProche(x, z); if (q.d < T + 0.25) return false; if (PLACES.some((p) => distPolygone(x, z, p.points) < 0.3)) return false; } }
  const c = cote(b.x, b.z); if (c.d > -DIGUE.large - 1 - Math.min(b.l, b.p) / 2) return false;
  if (b.x < MONDE.x0 + 30 || b.x > MONDE.x1 - 14 || b.z > MONDE.z1 - 14) return false;
  if (c.s < FALAISES.s1 + 10 && c.d > -32 || b.x < -118 && c.d > -58) return false;   // pente trop forte au bord du plateau
  return !MARES.some((m) => Math.hypot(b.x - m.x, b.z - m.z) < m.r + 9);
};
/** Aligne des bâtiments le long d'une ligne ; cote = +1 (à droite en avançant) ou -1 ; fond = distance de la ligne à la façade. */
function aligner(points, cote_, fond, style, graine, { debut = 1, fin = 1 } = {}) {
  const st = STYLES[style], al = tirage(graine), segs = []; let L = 0, dernier = "", rang = Math.floor(al() * st.choix.length);
  for (let i = 0; i + 1 < points.length; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1], l = Math.hypot(bx - ax, bz - az); segs.push({ ax, az, tx: (bx - ax) / l, tz: (bz - az) / l, l, s: L }); L += l; }
  for (let s = debut; s < L - fin;) {
    let id = st.choix[rang++ % st.choix.length]; if (id === dernier) id = st.choix[rang++ % st.choix.length];
    const [l, p] = D[id], m = Math.min(L, s + l / 2), g = segs.filter((q) => q.s <= m).pop(), u = m - g.s, nx = -g.tz * cote_, nz = g.tx * cote_, ry = Math.atan2(-nx, -nz);
    const f = fond + st.recul * (0.8 + al() * 0.4), b = { id, x: g.ax + g.tx * u + nx * (f + p / 2), z: g.az + g.tz * u + nz * (f + p / 2), ry, l, p };
    if (placeLibre(b, 0.35)) { poser(id, b.x, b.z, ry, { style, recul: f - fond }); dernier = id; s += l + st.ecart[0] + al() * (st.ecart[1] - st.ecart[0]); } else s += 1.5;
  }
}
// façades au bord des places, puis front de mer, puis chaque rue
aligner([[-24, -23.6], [28, -23.6]], -1, 0, "place", 5);
aligner([[-4, 50.8], [-30, 47.5]].reverse(), 1, 0, "commerce", 9);
{ const a = DIGUE.s0 + 6, b = DIGUE.s1 - 4, pts = []; for (let s = a; s <= b; s += 15) { const p = bord(s, -DIGUE.large); pts.push([p.x, p.z]); } aligner(pts, 1, 0, "mer", 21); }
RUES.forEach((r, i) => { if (r.style !== "place" || true) for (const c of [-1, 1]) aligner(r.points, c, r.t, r.style === "place" ? "commerce" : r.style, 100 + i * 7 + c, { debut: 3, fin: 3 }); });

// ---------------------------------------------------------------- lieux
// (x, z) = le point où l'on se tient ; jeu = ce que le lieu ouvre (« chasse » : la chasse au trésor, sans changer de page) ; bat = bâtiment associé
const devant = (b, d = 2.6) => ({ x: +(b.x + Math.sin(b.ry) * (b.p / 2 + d)).toFixed(1), z: +(b.z + Math.cos(b.ry) * (b.p / 2 + d)).toFixed(1) });
const bat = (id) => BATIMENTS.find((b) => b.id === id && b.fixe);
const pt = (p, dx = 0) => ({ x: +(p.x + dx).toFixed(1), z: +p.z.toFixed(1) });
const lieu = (id, nom, p, plus = {}) => ({ id, nom, x: p.x, z: p.z, r: 2.6, ...plus, entree: { x: p.x, z: p.z } });
export const SCENE_PLAGE = { boum: sDe(84), volley: sDe(136), ring: sDe(22), boules: sDe(296) };
export const LIEUX = [
  lieu("eglise", "Église Saint-Martin", devant(bat("eglise"), 3.4), { jeu: "ceremonie", bat: "eglise" }),
  lieu("fleuriste", "Le fleuriste de la place", devant(bat("fleuriste"), 1.6), { jeu: "maries", bat: "fleuriste" }),
  lieu("cafe", "Le café de la place", devant(bat("cafe"), 1.6), { jeu: "probable", bat: "cafe" }),
  lieu("creperie", "La crêperie", devant(bat("creperie"), 1.6), { jeu: "creperie", bat: "creperie" }),
  lieu("atelier", "L'atelier de l'artiste", devant(bat("villa_loggia"), 2.4), { jeu: "atelier", bat: "villa_loggia" }),
  lieu("marche", "Le marché couvert", { x: -14, z: 21 }, { bat: "marche_couvert" }),
  lieu("mairie", "La mairie", { x: 46.6, z: -36 }, { jeu: "quiz", bat: "mairie" }),
  lieu("garage", "Le garage", devant(bat("garage"), 1.2), { jeu: "kart", bat: "garage" }),
  lieu("office", "L'office de tourisme", devant(bat("office_tourisme"), 2.4), { jeu: "chasse", bat: "office_tourisme" }),
  lieu("kiosque", "Le kiosque à musique", { x: 40.5, z: -109.6 }, { jeu: "musique" }),
  lieu("casino", "Le casino", devant(bat("casino"), 3), { jeu: "imposteur", bat: "casino" }),
  lieu("manege", "Le manège", pt(bord(sC + 25, -46))),
  lieu("meridien", "Le belvédère du méridien", pt(bord(sDe(204), -11))),
  lieu("durenne", "La villa Durenne", pt(bord(sDe(228), -13.6)), { bat: "villa_durenne" }),
  lieu("chateaux", "Les châteaux de sable", pt(bord(SCENE_PLAGE.boum, 13)), { jeu: "boum" }),
  lieu("volley", "Les jeux de la plage", pt(bord(SCENE_PLAGE.volley, 15)), { jeu: "plage" }),
  lieu("ponton", "L'estrade des cabines", pt(bord(SCENE_PLAGE.ring, 12)), { jeu: "bagarre" }),
  lieu("boulodrome", "Le boulodrome", { x: 0, z: 0 }, { jeu: "petanque" }),
  lieu("paleospace", "Le Paléospace", devant(bat("paleospace"), 3), { bat: "paleospace" }),
  lieu("gare", "La gare", devant(bat("gare"), 3), { bat: "gare" }),
  lieu("falaises", "Les Vaches Noires", pt(bord(sDe(-232), 14))),
  lieu("belvedere", "Le haut des falaises", { x: -252, z: -26 })
];
export const lieuDe = (id) => LIEUX.find((l) => l.id === id);
{ const b = BOULODROME(); const l = lieuDe("boulodrome"); l.x = l.entree.x = b.entree[0]; l.z = l.entree.z = b.entree[1]; }
export function BOULODROME() { const p = bord(sC + 13, -66); return { x: p.x, z: p.z, ry: p.ry + PI / 2, entree: [+(bord(sC + 13, -59.8).x).toFixed(1), +(bord(sC + 13, -59.8).z).toFixed(1)] }; }

// ---------------------------------------------------------------- mobilier, végétation, plage
// { id, x, z, ry, e (échelle), r (rayon de collision, 0 = on passe), y (forcé) }
export const OBJETS = [];
export const LAMPES = [];
const al = tirage(77);
const batPres = (x, z, m) => BATIMENTS.some((b) => { const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < b.l / 2 + m && Math.abs(dx * s + dz * c) < b.p / 2 + m; });
const objPres = (x, z, m) => OBJETS.some((o) => Math.hypot(o.x - x, o.z - z) < m + (o.r || 0));
const lieuPres = (x, z, m) => LIEUX.some((l) => Math.hypot(l.x - x, l.z - z) < m + l.r);
const objet = (id, x, z, ry = 0, r = 0.4, plus = {}) => { const o = { id, x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(3), r, ...plus }; OBJETS.push(o); return o; };
const auBord = (id, s, d, ry = 0, r = 0.4, plus) => { const p = bord(s, d); return objet(id, p.x, p.z, p.ry + ry, r, plus); };
const lampe = (x, z, ry) => { if (batPres(x, z, 0.5) || lieuPres(x, z, 0.6)) return; objet("lampadaire", x, z, ry, 0.25); LAMPES.push([+x.toFixed(1), +z.toFixed(1)]); };

// --- place de l'Église : parvis, bancs en arc, massifs, arbres taillés, panneau
for (const [x, z] of [[-24.6, -8.6], [-24.6, 8.6], [-41, -17], [-43, 16], [24, -14], [23, 13.5], [-6, -19], [-4, 18.4]]) lampe(x, z, x < -20 ? PI / 2 : 0);
for (const z of [-16.5, 17]) for (const x of [-34, -26]) objet("arbre_rond", x, z, x, 0.5, { e: 1.05 });
for (const [x, z] of [[-34, -8.4], [-34, 8.4]]) objet("massif", x, z, 0, 1.3);
for (const [x, z, ry] of [[-36.6, -4.6, PI / 2], [-36.6, 4.6, PI / 2], [-29, -18.6, 0], [-22, 19.5, PI], [8, -20.5, 0], [17, -20.5, 0]]) objet("banc", x, z, ry, 0.7);
for (const [x, z] of [[-24.4, -5.2], [-24.4, 5.2], [22.6, -6.4], [22.6, 6.4], [10, 17], [16, -15.4]]) objet("buisson_fleuri", x, z, x, 0.7);
for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 1) objet("potelet", -46.6 + Math.abs(i - 4) * 0.12, -16 + i * 4, 0, 0.16);
objet("panneau_direction", -42.5, 11.5, 0.9, 0.3); objet("boite_lettres", -47.4, -19.4, -PI / 2, 0.4);
objet("jardiniere", -59, -11.6, PI / 2, 0.6); objet("jardiniere", -59, 3.9, PI / 2, 0.6); objet("velo", -44.5, -20.4, 0.3, 0.5); objet("chien", -36, -1.8, 0.8, 0.3);
objet("saule", 24.6, 24, 0, 0.5); objet("arbre_rond", 8, 24.5, 1, 0.5); objet("arbre_rond", 15.5, 21, 2, 0.5, { e: 0.9 });
for (const [x, z, ry] of [[-2, -21.6, 0], [9, -21.6, 0], [20, -21.6, 0], [-52 + 5, -9.5, PI / 2], [-52 + 5, 1, PI / 2]]) objet("fanions", x, z, ry, 0);
// --- mairie, garage, office, kiosque
for (const z of [-43.6, -28]) objet("massif", 47, z, 0, 1.2); objet("banc", 48.6, -31, -PI / 2, 0.7);
objet("panneau_direction", 60, -57, 2.4, 0.3);
objet("kiosque", 40.5, -116.4, 0, 3.9); for (const [x, z] of [[60.5, -112], [63.5, -133], [32, -124]]) objet("arbre_rond", x, z, x, 0.5);
objet("banc", 48.5, -109, PI, 0.7); objet("banc", 32, -110, PI, 0.7); lampe(48, -120, 0); lampe(66, -118, 0); objet("massif", 63, -121, 0, 1.3);
// --- place Fanneau : manège, terrain de pétanque, marchand de glaces, bancs
{ const q = (ds, d) => bord(sC + ds, d);
  { const p = q(25, -52.5); objet("manege", p.x, p.z, p.ry, 3.8); }
  { const b = BOULODROME(); objet("petanque", b.x, b.z, b.ry, 0); }
  for (const [ds, d] of [[-22, -54], [-22, -66], [4, -56], [32, -62], [31, -40], [-20, -24]]) { const p = q(ds, d); objet("arbre_rond", p.x, p.z, ds, 0.5, { e: 1.05 }); }
  for (const [ds, d] of [[-14, -50], [14, -48], [-14, -70], [19, -24]]) { const p = q(ds, d); objet("massif", p.x, p.z, 0, 1.3); }
  for (const [ds, d] of [[-9, -53], [9, -53], [-20, -44], [22, -30]]) { const p = q(ds, d); lampe(p.x, p.z, p.ry); }
  for (const [ds, d, r] of [[-4.5, -57, PI], [6, -63.4, 0], [19, -63.4, 0], [18, -58, PI]]) { const p = q(ds, d); if (!lieuPres(p.x, p.z, 0.8)) objet("banc", p.x, p.z, p.ry + r, 0.7); }
}
// --- digue : lampadaires, bancs face à la mer, marchand de glaces, bouées, jardinières
const surRampe = (s, m = 1) => RAMPES.some((r) => Math.abs(r.s - s) < r.l + m), surPassage = (s) => [-104, -44, -14, 44, 104].some((x) => Math.abs(sDe(x) - s) < (x === 44 ? 10 : 4));
for (let s = DIGUE.s0 + 8, i = 0; s < DIGUE.s1 - 3; s += 9.5, i++) {
  if (i % 3 === 0) { if (!surRampe(s)) { const p = bord(s, -1.3); lampe(p.x, p.z, p.ry); } }
  else if (i % 3 === 1) { if (!surRampe(s, 2)) auBord("banc", s, -2.2, 0, 0.7); }
  else if (!surPassage(s) && !lieuPres(bord(s, -11.4).x, bord(s, -11.4).z, 1.5)) auBord(i % 2 ? "jardiniere" : "buisson_fleuri", s, -11.7, 0, 0.6);
}
auBord("marchand_glaces", sDe(56), -3, 0, 1.3); auBord("marchand_glaces", sDe(174), -3, 0, 1.3);
for (const x of [-100, 30, 122, 246]) auBord("bouee_sauvetage", sDe(x), -1.1, 0, 0.3);
for (const x of [-60, 60, 176]) auBord("velo", sDe(x), -10.6, 0.5, 0.5);
// --- plage : cabines au pied de la digue, parasols, jeux, épis en bois
const CABINES = ["cabine_bleue", "cabine_jaune", "cabine_rouge", "cabine_verte", "cabine_rose"];
let nCab = 0; for (const [a, b] of [[-62, -24], [54, 76], [168, 206], [222, 264]]) for (let s = sDe(a); s < sDe(b); s += 3.1) if (!surRampe(s, 2.2)) auBord(CABINES[nCab++ % 5], s, 2.2, 0, 1.3);
const scenes = Object.values(SCENE_PLAGE).slice(0, 3);
const EPIS = [-142, -92, -34, 62, 116, 186, 240, 292].map(sDe); export { EPIS };
for (const s of EPIS) for (let i = 0; i < 5; i++) auBord("brise_lames", s, 17 + i * 5.8, PI / 2, 0, { epi: true });
for (let i = 0; i < 46; i++) { const s = melange(DIGUE.s0 + 14, DIGUE.s1 - 10, al()), d = 8 + al() * 17, p = bord(s, d);
  if (surRampe(s, 2) && d < 14 || scenes.some((q) => Math.abs(q - s) < 9) || EPIS.some((q) => Math.abs(q - s) < 3.5) || objPres(p.x, p.z, 4.2)) continue;
  auBord(["parasol", "parasol_bleu", "parasol_jaune"][i % 3], s, d, al() * 6, 0.2); const k = i % 4;
  if (k < 2) { auBord(i % 2 ? "transat" : "transat_bleu", s - 1.2, d + 0.5, 0.2, 0.5); auBord(i % 2 ? "transat_bleu" : "transat", s + 1.2, d + 0.3, -0.2, 0.5); }
  else { auBord(k === 2 ? "serviette" : "serviette_corail", s - 1.3, d + 0.4, 0.3, 0); auBord(k === 2 ? "serviette_corail" : "serviette", s + 1.4, d + 0.8, -0.25, 0); } }
for (const [ds, d, e] of [[-3.4, 16.5, 1.15], [3.2, 17.5, 1], [0.4, 20.6, 1.3], [-6, 21, 0.8], [6, 22, 0.8]]) auBord("chateau_sable", SCENE_PLAGE.boum + ds, d, ds, 1.2 * e, { e });
auBord("filet_volley", SCENE_PLAGE.volley, 21, PI / 2, 0, { filet: true });
auBord("fanions", SCENE_PLAGE.ring, 21.6, 0, 0); for (const k of [-4.4, 4.4]) auBord("parasol_jaune", SCENE_PLAGE.ring + k, 13, 0, 0.2);
for (const [x, d] of [[-118, 24], [-84, 13], [-6, 27], [150, 26], [226, 24], [284, 14]]) auBord("barque", sDe(x), d, 0.5 + x, 1.2);
for (const [x, d] of [[196, 14], [199, 16], [202, 14.5], [205, 16.5], [208, 14]]) auBord("optimist", sDe(x), d, 0.7, 0.9);
for (const [x, d] of [[-56, 21], [96, 27], [164, 30], [256, 20]]) auBord("planche_voile", sDe(x), d, x, 0.6);
for (let i = 0; i < 9; i++) { const s = melange(DIGUE.s0, DIGUE.s1, al()), d = 26 + al() * 12; if (!EPIS.some((q) => Math.abs(q - s) < 2)) auBord("crabe", s, d, al() * 6, 0, { e: 0.55 }); }
auBord("phare", DIGUE.s1 - 4, -2.9, 0, 2);
// --- falaises des Vaches Noires et chaos de blocs à leur pied
for (let s = FALAISES.s0, i = 0; s <= FALAISES.s1; s += 23, i++) auBord("falaise_" + (i % 3 + 1), s, -8.5, 0, 0, { e: 1.3, falaise: true });
for (let i = 0; i < 34; i++) { const s = melange(FALAISES.s0, FALAISES.s1 + 6, al()), d = 3.5 + al() * al() * 34, p = bord(s, d); if (lieuPres(p.x, p.z, 4) || objPres(p.x, p.z, 3.4)) continue; const e = 0.45 + al() * 0.8; objet("rochers", p.x, p.z, al() * 6, 1.6 * e, { e }); }
{ const l = lieuDe("falaises"), c = cote(l.x, l.z); auBord("ammonite", c.s + 1, c.d - 7.5, 0, 1.4, { e: 1.15 }); }
// --- haut des falaises, Paléospace, gare
objet("banc", -254, -36, PI + 0.4, 0.7); objet("banc", -246, -39.4, PI + 0.4, 0.7); objet("panneau_direction", -243, -31, 0.4, 0.3);
{ const p = bat("paleospace"), c = Math.cos(p.ry), s = Math.sin(p.ry), q = (u, v) => [p.x + u * c + v * s, p.z - u * s + v * c]; const [x, z] = q(-4, 22); objet("dinosaure", 358, -218, 0.5, 6.5); objet("banc", ...q(9, 13), p.ry, 0.7); lampe(...q(-9, 13), p.ry); lampe(x + 6, z + 16, 0); objet("ammonite", ...q(8.4, 16.8), p.ry, 1.2, { e: 0.8 }); }
objet("voiture_berline", 326, 130, 0.3, 1.4); objet("banc", 350, 135, PI, 0.7); lampe(332, 133.4, PI); lampe(356, 133.4, PI); objet("velo", 353.4, 135.4, 0, 0.5);

// --- le long des rues : lampadaires, voitures garées, arbres
RUES.forEach((r, k) => { let reste = 7; const p = r.points; let sens = k % 2 ? 1 : -1, n = 0;
  for (let i = 0; i + 1 < p.length; i++) { const vx = p[i + 1][0] - p[i][0], vz = p[i + 1][1] - p[i][1], l = Math.hypot(vx, vz), tx = vx / l, tz = vz / l; let u = reste;
    for (; u < l; u += 14) { const c = n % 2 ? -sens : sens; n++; const cx = p[i][0] + tx * u, cz = p[i][1] + tz * u, nx = -tz * c, nz = tx * c;
      if (n % 2) { const x = cx + nx * (r.l + 0.45), z = cz + nz * (r.l + 0.45); if (rueProche(x, z, r).d > 0.4 && !objPres(x, z, 5)) { lampe(x, z, Math.atan2(-nx, -nz)); sens = -sens; } }
      else { const v = al(); const x = cx + nx * (r.l - 0.55), z = cz + nz * (r.l - 0.55), o = Math.min(...RUES.filter((q) => q !== r).flatMap((q) => q.points.map(([a, b]) => Math.hypot(a - x, b - z)))); if (v < 0.42 && o > 13 && !objPres(x, z, 3) && !lieuPres(x, z, 3) && rueProche(x, z, r).d > 4) objet(["voiture_berline", "voiture_cabriolet", "camionnette"][Math.floor(v * 7)], x, z, Math.atan2(tx, tz) + (c > 0 ? PI : 0), 1.7, { voiture: true }); } }
    reste = u - l; } });

// --- jardins : arbres et buissons autour des maisons, chemins de porte
export const CHEMINS = [];   // segments [x0, z0, x1, z1, demi-largeur] : allées de jardin et sentiers
for (const b of BATIMENTS) { if (b.fixe) continue; const c = Math.cos(b.ry), s = Math.sin(b.ry), q = (u, v) => [b.x + u * c + v * s, b.z - u * s + v * c];
  if (b.recul > 1.2) { const [x0, z0] = q(0, b.p / 2 - 0.5), [x1, z1] = q(0, b.p / 2 + b.recul + 0.4); CHEMINS.push([x0, z0, x1, z1, 0.8]); }
  for (const u of [-1, 1]) if (b.recul > 1.2 && al() < 0.75) { const [x, z] = q(u * (b.l / 2 - 1.4), b.p / 2 + Math.min(1.1, b.recul * 0.5)); if (rueProche(x, z).d > T + 0.6 && !batPres(x, z, 0.3)) objet("buisson_fleuri", x, z, al() * 6, 0.6, { e: 0.8 }); }
  for (let i = 0; i < 2; i++) { const [x, z] = q((al() - 0.5) * b.l * 1.5, -b.p / 2 - 2.4 - al() * 5); jardin(x, z); } }
function jardin(x, z, e0 = 0.85) { const c = cote(x, z); if (rueProche(x, z).d < T + 1.4 || batPres(x, z, 1.7) || objPres(x, z, 2.8) || lieuPres(x, z, 2) || PLACES.some((p) => distPolygone(x, z, p.points) < 1) || c.d > -DIGUE.large - 2 || c.s < FALAISES.s1 && c.d > -26 || MARES.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + 2) || x < MONDE.x0 || x > MONDE.x1 || z > MONDE.z1) return false;
  const v = al(), id = x > 250 && z < 0 ? (v < 0.6 ? "saule" : "tamaris") : c.d > -60 ? (v < 0.45 ? "tamaris" : v < 0.75 ? "arbre_pin" : "arbre_rond") : v < 0.45 ? "arbre_rond" : v < 0.75 ? "arbre_pommier" : "arbre_pin"; objet(id, x, z, al() * 6, 0.45, { e: e0 + al() * 0.45 }); return true; }
for (let i = 0; i < 1500 && OBJETS.length < 1300; i++) jardin(melange(MONDE.x0, MONDE.x1, al()), melange(-250, MONDE.z1 + 0, al()), 0.95);
// --- marais : roseaux autour des mares
for (const m of MARES) for (let i = 0; i < 26; i++) { const a = al() * 6.283, r = m.r * (0.93 + al() * 0.22), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (rueProche(x, z).d > 2.5) objet("roseaux", x, z, a, 0, { e: 0.8 + al() * 0.6 }); }
// dunes à l'est de la digue
for (let i = 0; i < 26; i++) { const s = melange(DIGUE.s1 + 6, sDe(414), al()), d = -4 - al() * 22, p = bord(s, d); if (!objPres(p.x, p.z, 2) && rueProche(p.x, p.z).d > 3) objet(al() < 0.7 ? "roseaux" : "tamaris", p.x, p.z, al() * 6, 0, { e: 0.6 + al() * 0.4 }); }
// sentiers : vers la plage au bout de la digue, au pied des falaises, autour du marais
for (const [x0, z0, x1, z1, l] of [[306, -244, 322, -262, 1.5], [322, -262, 334, -300, 1.5], [350, -160, 352, -146, 3], [-246, -24, -251, -27, 1.4], [-140, -78, -153, -88, 1.5]]) CHEMINS.push([x0, z0, x1, z1, l]);

// dernier contrôle : rien de solide ne déborde sur une chaussée
for (let i = OBJETS.length - 1; i >= 0; i--) { const o = OBJETS[i]; if (o.r > 0 && !o.voiture && !o.falaise && rueProche(o.x, o.z).d < o.r + 0.15) { OBJETS.splice(i, 1); if (o.id === "lampadaire") LAMPES.splice(LAMPES.findIndex((l) => Math.hypot(l[0] - o.x, l[1] - o.z) < 0.2), 1); } }

// --- prés : vaches normandes (dessinées par vie.js) et bouts de haie
export const VACHES = []; for (let i = 0; i < 400 && VACHES.length < 16; i++) { const [x0, x1, z0, z1] = [[-330, -170, 20, 150], [100, 230, 0, 60], [200, 320, -90, 90], [-150, -90, 0, 120]][i % 4], x = melange(x0, x1, al()), z = melange(z0, z1, al()); if (rueProche(x, z).d < 9 || batPres(x, z, 4) || objPres(x, z, 2.5) || MARES.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + 3) || VACHES.some((v) => Math.hypot(v.x - x, v.z - z) < 5)) continue; VACHES.push({ x: +x.toFixed(1), z: +z.toFixed(1), ry: +(al() * 6).toFixed(2), r: 1 }); }
for (let i = 0; i < 60; i++) { const x = melange(-320, 330, al()), z = melange(-60, 170, al()), a = al() < 0.5 ? 0.25 : 1.82, n = 6 + Math.floor(al() * 9); for (let k = 0; k < n; k++) { const u = x + Math.cos(a) * k * 1.95, v = z - Math.sin(a) * k * 1.95; if (rueProche(u, v).d > 12 && !batPres(u, v, 7) && !PLACES.some((p) => distPolygone(u, v, p.points) < 8) && !objPres(u, v, 0.7) && !VACHES.some((q) => Math.hypot(q.x - u, q.z - v) < 3) && !MARES.some((m) => Math.hypot(u - m.x, v - m.z) < m.r + 4) && cote(u, v).d < -45 && u < MONDE.x1 && v < MONDE.z1) objet("haie", u, v, a, 0.75, { e: 1.15 }); } }

export const CREDIT = "Plan des rues : © les contributeurs d'OpenStreetMap (ODbL)";
// ajoutée après le tirage du mobilier, pour ne pas déplacer les arbres de toute la ville
{ const b = BATIMENTS.filter((q) => q.id === "librairie").sort((a, c) => Math.hypot(a.x, a.z) - Math.hypot(c.x, c.z))[0]; if (b) LIEUX.push(lieu("librairie", "La librairie", devant(b, 1.8), { jeu: "menteurs", bat: "librairie" })); }
