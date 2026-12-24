// La Villa Georges, 9 rue de Strasbourg : sa tourelle ronde en brique rayée, ses consoles blanches et ses ardoises, d'après les photos d'Etienne.
// Appelé par batir.js, donc la même maison dans la balade et dans le kart. Les petites formes (couronne, pave, boule, tige) servent aussi au jardin
// (jardin.js) et au haras du kart (kart/circuits/grandtour-haras.js) : elles s'ajoutent à un Bloc(), sans dessin de plus.
import * as THREE from "../kart/vendor/three.module.min.js";
import { rvb } from "./facades.js";

const UNI = 304, FEUILLE = 301, ARDOISE = 201, COTES = 20;
/** Anneau ou cône entre deux rayons et deux hauteurs ; y = le zéro des briques. */
export function couronne(B, x, z, r0, y0, r1, y1, c, code = UNI, { n = COTES, y = y0, H = 1, g = 0.35, volet = c, a0 = 0 } = {}) {
  const R = Math.max(r0, r1), dh = y1 - y0, dr = r0 - r1, L = 2 * Math.PI * R, P = (r, a, h) => [x + Math.cos(a) * r, h, z + Math.sin(a) * r];
  for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * Math.PI, b = a0 + (i + 1) / n * 2 * Math.PI, m = (a + b) / 2, u = L * i / n, v = L * (i + 1) / n, w = Math.hypot(dh, dr); const V = Math.abs(dh) < 0.02 ? [0, w] : code === ARDOISE ? [0, w] : [y0 - y, y1 - y];
    const F = r1 < 0.02 ? [P(r0, a, y0), P(r0, b, y0), P(0, m, y1)] : r0 < 0.02 ? [P(0, m, y0), P(r1, b, y1), P(r1, a, y1)] : [P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1)], N = n > 10 ? (r1 < 0.02 ? [a, b, m] : [a, b, b, a]).map((q) => { const l = Math.hypot(dh, dr) || 1; return [Math.cos(q) * dh / l, dr / l, Math.sin(q) * dh / l]; }) : null, U = r1 < 0.02 ? [[u, V[0]], [v, V[0]], [(u + v) / 2, V[1]]] : r0 < 0.02 ? [[u, V[0]], [v, V[1]], [u, V[1]]] : [[u, V[0]], [v, V[0]], [v, V[1]], [u, V[1]]];
    B.face(F, U, c, code, L, H, g, volet, [Math.cos(m) * dh, dr, Math.sin(m) * dh], r0 < 0.02 ? null : N); }
}
/** Pavé droit tourné : (ux, uz) = sa direction en longueur, l sa longueur, p son épaisseur. */
export function pave(B, x, z, ux, uz, l, p, y0, y1, c, code = UNI, g = 0.35) {
  const nx = -uz, nz = ux, Q = (s, t, h) => [x + ux * s * l / 2 + nx * t * p / 2, h, z + uz * s * l / 2 + nz * t * p / 2], h = y1 - y0, U = (w, v) => [[0, 0], [w, 0], [w, v], [0, v]];
  for (const s of [-1, 1]) { B.face([Q(-1, s, y0), Q(1, s, y0), Q(1, s, y1), Q(-1, s, y1)], U(l, h), c, code, l, h, g, c, [nx * s, 0, nz * s]); B.face([Q(s, -1, y0), Q(s, 1, y0), Q(s, 1, y1), Q(s, -1, y1)], U(p, h), c, code, p, h, g, c, [ux * s, 0, uz * s]); B.face([Q(-1, -1, s < 0 ? y0 : y1), Q(1, -1, s < 0 ? y0 : y1), Q(1, 1, s < 0 ? y0 : y1), Q(-1, 1, s < 0 ? y0 : y1)], U(l, p), c, code, l, p, g, c, [0, s, 0]); }
}
const SPHERES = [0, 1, 2].map((d) => { const P = new THREE.IcosahedronGeometry(1, d).attributes.position, l = []; for (let i = 0; i < P.count; i += 3) l.push([0, 1, 2].map((k) => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)])); return l; });
const bosse = (p, s) => { const v = Math.sin(p[0] * 12.99 + p[1] * 78.23 + p[2] * 37.72 + s * 5.17) * 43758.55; return 0.9 + 0.17 * (v - Math.floor(v)); };
/** Boule cabossée : feuillage, touffe, fleur. */
export function boule(B, x, y, z, rx, ry = rx, rz = rx, c, { code = FEUILLE, d = 2, s = 0, lisse = false, sol = y - ry } = {}) {
  for (const t of SPHERES[d]) { const F = t.map((p) => { const k = lisse ? 1 : bosse(p, s); return [x + p[0] * rx * k, y + p[1] * ry * k, z + p[2] * rz * k]; }), m = [0, 1, 2].map((k) => t[0][k] + t[1][k] + t[2][k]); B.face(F, F.map((p) => [p[0] + p[2] * 0.7, p[1] - sol]), c, code, 1, 1, (s * 0.137) % 1, c, m, d ? t.map((p) => { const n = [p[0] / rx, p[1] / ry, p[2] / rz], l = Math.hypot(...n); return n.map((v) => v / l); }) : null); }
}
/** Tige, branche ou tronc qui passe par des points [x, y, z], du rayon r0 au rayon r1. */
export function tige(B, P, r0, r1, c, n = 6) {
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], q = P.length - 1, ra = r0 + (r1 - r0) * i / q, rb = r0 + (r1 - r0) * (i + 1) / q; for (let k = 0; k < n; k++) { const u = k / n * 2 * Math.PI, v = (k + 1) / n * 2 * Math.PI, m = (u + v) / 2; B.face([[a[0] + Math.cos(u) * ra, a[1], a[2] + Math.sin(u) * ra], [a[0] + Math.cos(v) * ra, a[1], a[2] + Math.sin(v) * ra], [b[0] + Math.cos(v) * rb, b[1], b[2] + Math.sin(v) * rb], [b[0] + Math.cos(u) * rb, b[1], b[2] + Math.sin(u) * rb]], [[k, a[1]], [k + 1, a[1]], [k + 1, b[1]], [k, b[1]]], c, UNI, 1, 1, 0.4, c, [Math.cos(m), 0, Math.sin(m)]); } }
}

/** Ce qui fait la villa, ajouté aux murs et aux toits ordinaires. */
export function villa(B, b, k) {
  const y = b.y, P = b.poly, n = P.length, H = b.goutte, haut = y + H, BLANC = rvb("#fbf8ef"), PIERRE = rvb("#cbb795"), ROUGE = rvb("#8e3b34"), g = k.g;
  // consoles sculptées sous la corniche, tout le tour
  for (let i = 0; i < n; i++) { const [ax, az] = P[i], [cx, cz] = P[(i + 1) % n], L = Math.hypot(cx - ax, cz - az); if (L < 1.4 || !b.murs[i]) continue; const ux = (cx - ax) / L, uz = (cz - az) / L, nx = uz, nz = -ux, m = Math.max(2, Math.round(L / 1.25)); for (let e = 0; e < m; e++) { const u = L * (e + 0.5) / m; for (const [p, h0, h1] of [[0.3, 0.52, 0.28], [0.18, 0.78, 0.52]]) pave(B, ax + ux * u + nx * p / 2, az + uz * u + nz * p / 2, ux, uz, 0.17, p, haut - h0, haut - h1, BLANC); } }
  // la tourelle : sur l'avancée arrondie du côté du jardin (le mur le plus à l'est du contour)
  let t = 0; for (let i = 0; i < n; i++) if (P[i][0] + P[(i + 1) % n][0] > P[t][0] + P[(t + 1) % n][0]) t = i;
  const r = 1.72, x = (P[t][0] + P[(t + 1) % n][0]) / 2 - 0.95, z = (P[t][1] + P[(t + 1) % n][1]) / 2, HT = H + 0.75, top = y + HT, mur = k.mur, bas = { y, H: HT, g, volet: k.volet };
  couronne(B, x, z, r + 0.34, b.bas, r + 0.26, y + 0.5, ROUGE, 1, bas); couronne(B, x, z, r + 0.26, y + 0.5, r + 0.1, y + 1.75, ROUGE, 1, bas); // le pied évasé, brique rouge
  for (const [a, c, h0, h1] of [[r + 0.1, r + 0.26, 1.75, 1.83], [r + 0.26, r + 0.26, 1.83, 2], [r + 0.26, r, 2, 2.08]]) couronne(B, x, z, a, y + h0, c, y + h1, PIERRE, UNI); // la moulure
  couronne(B, x, z, r, y + 2.08, r, top, mur, 6, bas);
  for (const [a, c, h0, h1] of [[r, r + 0.14, 1.02, 0.96], [r + 0.14, r + 0.14, 0.96, 0.82], [r, r + 0.46, 0.3, 0.3], [r + 0.46, r + 0.46, 0.3, 0.06], [r + 0.46, r + 0.6, 0.06, 0]]) couronne(B, x, z, a, top - h0, c, top - h1, BLANC, UNI); // la corniche
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); for (const [p, h0, h1] of [[0.42, 0.52, 0.3], [0.26, 0.82, 0.52]]) pave(B, x + c * (r + p / 2 - 0.02), z + s * (r + p / 2 - 0.02), -s, c, 0.2, p, top - h0, top - h1, BLANC); }
  couronne(B, x, z, r + 0.62, top, r * 0.72, top + 1.5, k.toit, ARDOISE, { g }); couronne(B, x, z, r * 0.72, top + 1.5, 0.07, top + 5, k.toit, ARDOISE, { g }); // le toit en poivrière
  couronne(B, x, z, 0.16, top + 4.85, 0.1, top + 5.25, rvb("#8d98a0"), UNI, { n: 8 }); boule(B, x, top + 5.4, z, 0.17, 0.17, 0.17, rvb("#8d98a0"), { code: UNI, lisse: true }); couronne(B, x, z, 0.05, top + 5.5, 0, top + 6.2, rvb("#8d98a0"), UNI, { n: 6 });
  // ses fenêtres hautes et étroites, dans les étages, tournées vers le jardin
  const etage = H / Math.max(1, Math.floor(H / 2.9 + 0.35)); for (let e = 1; e * etage < H - 1.5; e++) for (const a of [-0.95, 0, 0.95]) { const c = Math.cos(a), s = Math.sin(a), d = r + 0.05, l = 0.92, h = 1.62, y0 = y + e * etage + 0.72, Q = (u, v, f = 0) => [x + c * (d + f) - s * u, y0 + v, z + s * (d + f) + c * u];
    for (const [u0, v0, u1, v1, f] of [[-0.62, -0.16, 0.62, 0.02, 0.1], [-0.62, h, 0.62, h + 0.2, 0.07]]) { B.face([Q(u0, v0, f), Q(u1, v0, f), Q(u1, v1, f), Q(u0, v1, f)], [[0, 0], [1, 0], [1, 1], [0, 1]], PIERRE, UNI, 1, 1, g, PIERRE, [c, 0, s]); B.face([Q(u0, v1, f), Q(u1, v1, f), Q(u1, v1, -0.3), Q(u0, v1, -0.3)], [[0, 0], [1, 0], [1, 1], [0, 1]], PIERRE, UNI, 1, 1, g, PIERRE, [0, 1, 0]); }
    B.face([Q(-l / 2, 0), Q(l / 2, 0), Q(l / 2, h), Q(-l / 2, h)], [[0, 0], [l, 0], [l, h], [0, h]], BLANC, 40, l, h, g, k.volet, [c, 0, s]); }
}
