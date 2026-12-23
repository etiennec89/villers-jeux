/* Le Grand Tour de Villers : la vraie ville, à l'échelle, du 9 rue de Strasbourg à la plage. Quatre tours d'une minute, du lever au coucher du soleil ;
   au domaine, le mariage avance d'un acte par tour (grandtour-fete.js). Les rues, les maisons, les arbres et les clôtures viennent des relevés de
   l'IGN (grandtour-ville.js, fabriqué par outils/ville/extraire.mjs) ; le tracé est dans grandtour-trace.js.

   Repère : W(x, z) passe du plan réel (mètres, 0 = l'église) à la piste (× ECHELLE, recentrée). */
import * as THREE from "../vendor/three.module.min.js";
import { eau } from "../rendu.js";
import { colline, cheval } from "../formes.js";
import { TUNNELS } from "../galeries.js";
import { pierre, ganivelle, haie, lisse } from "../villers.js";
import { POINTS, LARGEUR, ECHELLE as S, enPiste } from "./grandtour-trace.js";
import { GENRES, MAISONS, OBJETS, CLOTURES, MONUMENTS, ETANGS } from "./grandtour-ville.js";
import { Bloc, batir, cloture, caractere } from "../../villers/batir.js";
import { matiereMaison } from "../../villers/facades.js";
import { journee, creerFete } from "./grandtour-fete.js";
export { journee };

const doux = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
TUNNELS.domaine = { name: "RACCOURCI DU DOMAINE", wall: "#e9d8b4", dark: "#bfa477", lamp: "#ffd98a", deco: "pierres", face: ["#7dbb52", "#69a744"], sign: ["#7a2f45", "#fff3e0"] };
/* le vrai trait de côte (le mur de la digue), d'ouest en est */
const COTE = [[-1400, 330], [-825, 64], [-677, -5], [-546, -66], [-417, -128], [-394, -129], [-327, -159], [-262, -189], [-152, -239.5], [-82, -271], [-46, -289], [-33, -304], [9, -323], [58, -347], [96, -361], [150, -388], [240, -434], [328, -481], [372, -505], [456, -553.5], [900, -800]];
const BORDC = COTE.slice(0, -1).map(([ax, az], i) => { const [bx, bz] = COTE[i + 1], l = Math.hypot(bx - ax, bz - az); return { ax, az, tx: (bx - ax) / l, tz: (bz - az) / l, l }; });
/* distance au mur de la digue, en mètres réels : positive côté mer */
const large = (x, z) => { let m = 1e9, s = 1; for (const q of BORDC) { const a = (x - q.ax) * q.tx + (z - q.az) * q.tz, b = (x - q.ax) * q.tz - (z - q.az) * q.tx, c = Math.max(0, Math.min(q.l, a)), d = Math.hypot(a - c, b); if (d < m) { m = d; s = b >= 0 ? 1 : -1; } } return m * s; };
const MER = -0.35, DIGUE = 3.24; // altitudes réelles
const sable = (d) => 1.15 - 0.018 * Math.min(120, d);
const NAPPE = 2.75, EAUX = ETANGS.map((p) => { const l = []; for (let i = 0; i < p.length; i += 2) l.push([p[i] / 10, p[i + 1] / 10]); return l; });
/* distance au bord d'un étang, négative dans l'eau */
const etang = (x, z) => { let r = 1e9; for (const p of EAUX) { let m = 1e9, d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[i], [bx, bz] = p[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d; const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } r = Math.min(r, d ? -m : m); } return r; };
/* les maisons, relues de la suite d'entiers */
function lireMaisons() {
  const l = [], M = MAISONS; let i = 0; while (i < M.length) { const [np, nt, forme, goutte, faite, teinte, mur, dr, genre, n, rue] = M.slice(i, (i += 11)), poly = []; for (let k = 0; k < np; k++) poly.push([M[i++] / 10, M[i++] / 10]); const murs = M.slice(i, (i += np)), toits = []; for (let k = 0; k < nt; k++, i += 6) toits.push({ x: M[i] / 10, z: M[i + 1] / 10, l: M[i + 2] / 10, p: M[i + 3] / 10, a: M[i + 4] / 1000, h: M[i + 5] / 10 });
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, t = toits[0]; l.push({ n, poly, murs, toits, forme, goutte: goutte / 10, faite: faite / 10, teinte, mur, ardoise: !!(dr & 1), annexe: !!(dr & 2), boutique: !!(dr & 4), genre: GENRES[genre], rue: rue / 10, x, z, l: t ? t.l : Math.max(...xs) - Math.min(...xs), p: t ? t.p : Math.max(...zs) - Math.min(...zs), r: Math.max(...poly.map((p) => Math.hypot(p[0] - x, p[1] - z))) }); }
  return l;
}
/* une maison simple pour le domaine : rectangle l × p, style voulu (0 enduit, 1 brique, 2 pierre, 3 colombages) */
const TEINTE = (r, g, b) => (r >> 3 << 10) | (g >> 3 << 5) | b >> 3;
function batisse(x, z, l, p, goutte, faite, forme, ardoise, style, porte = 2) {
  const poly = [[x - l / 2, z - p / 2], [x + l / 2, z - p / 2], [x + l / 2, z + p / 2], [x - l / 2, z + p / 2]], long = l >= p, b = { poly, murs: [1, 1, 1, 1], toits: [{ x, z, l: long ? l : p, p: long ? p : l, a: long ? 0 : Math.PI / 2, h: faite }], forme, goutte, faite, teinte: ardoise ? TEINTE(88, 96, 108) : TEINTE(168, 92, 62), mur: style === 3 ? 0 : [3, 4, 1][style], ardoise, annexe: false, boutique: false, genre: "", rue: 9, x, z, l, p, r: Math.hypot(l, p) / 2 };
  b.murs[porte] = 2; for (b.n = 5; b.n < 900; b.n++) if (caractere(b).style === style) break; return b;
}
const DOM = { x: 178, z: 13 }; // milieu de la pelouse, sur le plan
const VILLE = [[0, 9], [15, 24]], enVille = (k) => k <= 9 || k >= 15;

export function creer(K) {
  const { n, px, py, pz, tx, tz, nx, nz, ry, HB, HB0, segs, SPACING, cx, cz } = K, J = (i) => ((i % n) + n) % n, W = (x, z) => [x * S - cx, z * S - cz], RX = (x) => (x + cx) / S, RZ = (z) => (z + cz) / S, mil = (k, u = 0.5) => Math.round(segs[k][0] + (segs[k][1] - segs[k][0]) * u);
  const seg = new Int8Array(n); segs.forEach(([a, b], k) => { for (let i = a; i < b; i++) seg[J(i)] = k; });
  const REP = []; for (let i = 0; i < n; i += 5) { const k = seg[i]; if (k >= 21 && k <= 23 && large(RX(px[i]), RZ(pz[i])) > -4) continue; REP.push([px[i], pz[i], py[i]]); }
  const HD = DIGUE * S;
  function hauteur(x, z, i, d) {
    let a = 0, b = 0; for (const q of REP) { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2 + 40, w = 1 / (e * e); a += w * q[2]; b += w; }
    const X = RX(x), Z = RZ(z), du = large(X, Z), hl = Math.hypot(K.rx[i], K.rz[i]) || 1, cote = Math.sign((x - px[i]) * nx[i] + (z - pz[i]) * nz[i]) || 1, bord = py[i] + ry[i] / hl * cote * Math.min(d, HB0[i]) - 0.35;
    let terre = a / b - 0.35; if (du > -40) terre += (HD - 0.25 - terre) * doux(-40, -14, du);
    const e = etang(X, Z); if (e < 26) terre += (NAPPE * S + 0.5 - terre) * doux(26, 5, e) * (terre > NAPPE * S ? 1 : 0.6);
    let h = terre; if (du > -7) h += (sable(Math.max(0, du)) * S - h) * doux(-6, -1, du); // le mur de la digue cache la marche
    if (du > 78) h -= (du - 78) * 0.03;
    h = bord + (h - bord) * doux(HB0[i] + 1, HB0[i] + (du > -8 ? 7 : 16), d);
    if (e < 3) h -= 2.4 * doux(3, -3, e);
    return h;
  }
  const pres = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < n; i += 4) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < m) { m = d; k = i; } } return [k, Math.sqrt(m)]; };
  const COUL = Object.fromEntries(Object.entries({ sable: "#f4deaa", mouille: "#cdb283", pave: "#e9ddc6", herbe: "#8fc25e", herbe2: "#7db350", pre: "#a5cf68", marais: "#a9c069", vase: "#93895a", gravier: "#efcfb6" }).map(([k, v]) => [k, new THREE.Color(v)]));
  function teinter(x, z, h, pente, c) {
    const [i, d] = pres(x, z), X = RX(x), Z = RZ(z), du = large(X, Z), k = seg[i], tache = 0.5 + 0.5 * Math.sin(x * 0.06) * Math.cos(z * 0.052); c.copy(COUL.herbe).lerp(COUL.herbe2, tache);
    if (k === 13 || k === 12) c.lerp(COUL.pre, 0.6 * tache);
    if (k === 14 || etang(X, Z) < 18) c.lerp(COUL.marais, 0.7).lerp(COUL.vase, doux(6, 0, etang(X, Z)));
    if (enVille(k) && k < 21) c.lerp(COUL.pave, doux(HB0[i] + 9, HB0[i] + 3, d) * 0.9);
    const lx = X - DOM.x, lz = Z - DOM.z; if (k >= 11 && k <= 13) { const al = Math.max(doux(4.4, 3, Math.abs(lz + 9.6)) * (Math.abs(lx) < 38 ? 1 : 0), doux(3.6, 2.4, Math.abs(Math.abs(lx) - 36)) * (lz > -14 && lz < 20 ? 1 : 0)); c.lerp(COUL.gravier, al); }
    if (du > -9) c.lerp(COUL.sable, doux(-7, -2, du)).lerp(COUL.mouille, doux(58, 80, du)); return c;
  }
  const maisons = lireMaisons(), dom = [batisse(3, -19, 22, 13, 5.6, 11.5, 1, false, 3), batisse(-10.5, -19, 6, 16, 5.2, 10.6, 1, false, 3), batisse(0, -39, 26, 9, 3.4, 7.8, 1, false, 3), batisse(-42, -31, 7, 20, 3, 7, 1, false, 3, 1), batisse(41, -28, 7, 20, 3, 7, 1, false, 3, 3), batisse(4, 60, 34, 14, 4.8, 11, 1, true, 1, 0), batisse(-62, 52, 40, 8, 3, 6.8, 1, true, 1, 0)];
  dom.forEach((b) => { b.poly.forEach((q) => { q[0] += DOM.x; q[1] += DOM.z; }); b.x += DOM.x; b.z += DOM.z; b.toits.forEach((t) => { t.x += DOM.x; t.z += DOM.z; }); }); maisons.push(...dom);
  const chezEux = (x, z, m) => { const X = RX(x), Z = RZ(z); for (const b of maisons) { if (Math.hypot(b.x - X, b.z - Z) > b.r + m) continue; for (let i = 0, j = b.poly.length - 1; i < b.poly.length; j = i++) { const [ax, az] = b.poly[i], ux = b.poly[j][0] - ax, uz = b.poly[j][1] - az, t = Math.max(0, Math.min(1, ((X - ax) * ux + (Z - az) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(X - ax - ux * t, Z - az - uz * t) < m) return true; } } return false; };
  const domaine = (x, z) => { const a = RX(x) - DOM.x, b = RZ(z) - DOM.z; return Math.abs(a) < 52 && b > -48 && b < 17; };
  const aLeau = (x, z) => { const X = RX(x), Z = RZ(z); return Math.hypot(X + 8, Z) < 30 || large(X, Z) > -3 || etang(X, Z) < 2 || domaine(x, z) || chezEux(x, z, 1.5); };
  const coteMer = nz[J(mil(22))] < 0 ? 1 : -1;

  function decorer(D) {
    const { group, anim, at, R } = D, brut = D.terrainH, L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), V = new THREE.Vector3();
    const lot = (geo, mat, l, ou = group) => { if (!l.length) return null; const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((q, k) => { E.set(q.rx || 0, q.ry || 0, q.rz || 0); Q.setFromEuler(E); M.compose(P.set(q.x, q.y, q.z), Q, V.set(q.sx || 1, q.sy || q.sx || 1, q.sz || q.sx || 1)); im.setMatrixAt(k, M); }); ou.add(im); return im; };
    const toile = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    const bande = (l, mat, long) => { const p = [], u = [], ix = []; l.forEach((q, k) => { const o = p.length / 3; if (!q) return; p.push(...q[0], ...q[1]); u.push(0, k * (long || 1), 1, k * (long || 1)); if (l[k + 1]) ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }); if (!ix.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); group.add(m); return m; };
    /* ----- les vraies maisons, construites en mètres réels puis agrandies, par blocs de 90 m ----- */
    const sR = (x, z) => brut(...W(x, z)) / S, mat = matiereMaison(), blocs = new Map(), bloc = (x, z) => { const k = Math.floor(x / 72) + "," + Math.floor(z / 72); if (!blocs.has(k)) blocs.set(k, Bloc()); return blocs.get(k); }, morceaux = [];
    for (const b of maisons) { const h = b.poly.map(([x, z]) => sR(x, z)); b.y = Math.max(sR(b.x, b.z), h.reduce((a, q) => a + q, 0) / h.length); b.bas = Math.min(...h) - 1.2; batir(bloc(b.x, b.z), b); }
    for (let i = 0, k = 0; i < CLOTURES.length; i += 5, k++) { const q = CLOTURES.slice(i, i + 4).map((v) => v / 10); cloture(bloc((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), [...q, CLOTURES[i + 4]], k, sR); }
    for (const [a, b, c, d, k] of [[-52, -47, 52, -47, 4], [-52, -47, -52, 1, 4], [52, -47, 52, 14, 4], [-27, -13, -14, -13, 2], [15, -13, 37, -13, 2]]) cloture(bloc(DOM.x + (a + c) / 2, DOM.z + (b + d) / 2), [a + DOM.x, b + DOM.z, c + DOM.x, d + DOM.z, k], 7, sR);
    for (const B of blocs.values()) { if (B.vide) continue; const g = B.finir(), m = new THREE.Mesh(g, mat); m.scale.setScalar(S); m.position.set(-cx, 0, -cz); m.userData.garder = true; group.add(m); const s = g.boundingSphere; morceaux.push({ m, c: s.center.clone().multiplyScalar(S).add(m.position), r: s.radius * S }); }
    /* ----- trottoirs le long des rues ----- */
    const dalles = toile(256, 128, (g) => { g.fillStyle = "#d8cfbf"; g.fillRect(0, 0, 256, 128); for (let y = 0; y < 2; y++) for (let x = -1; x < 5; x++) { g.fillStyle = (x + y) % 3 ? "#e6ddcc" : "#d9cfbb"; g.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); } }), mD = L("#ffffff", { map: dalles, side: THREE.DoubleSide }), pas = SPACING / 5;
    for (const sd of [-1, 1]) for (const [a, b] of [[segs[15][0] - 2, segs[20][1] - 4], [segs[24][0], segs[9][1] - 2 + n]]) { const l = []; for (let i = a; i <= b; i++) { const j = J(i); l.push([at(j, sd * (HB[j] + 0.25), -0.06), at(j, sd * (HB[j] + 2.9), -0.06)]); } bande(l, mD, pas); }
    /* ----- la digue : promenade, mur de pierre, garde-corps ----- */
    const pierres = toile(128, 256, (g) => { g.fillStyle = "#a3967f"; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { g.fillStyle = ["#cbbd9f", "#bfb092", "#d6c9ad"][(x * 2 + y + 3) % 3]; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }), deck = [], mur = [], lisseH = [], pot = [];
    for (const q of BORDC) { if (q.ax < -160 || q.ax > 500) continue; const nb = Math.ceil(q.l * S / 4); for (let k = 0; k < nb; k++) { const a = q.l * k / nb, X = q.ax + q.tx * a, Z = q.az + q.tz * a, pt = (d) => W(X + q.tz * d, Z - q.tx * d), libre = (d) => { const [x, z] = pt(d), [i, m] = pres(x, z); return m > HB0[i] + 1.4; };
      if (!libre(4) || !libre(2)) { deck.push(null); mur.push(null); lisseH.push(null); continue; } let d0 = 1; while (d0 > -9 && libre(d0 - 1)) d0--; const A = pt(d0), B = pt(4), C2 = pt(4.4), G = pt(3.7), y = HD; deck.push([[A[0], y, A[1]], [B[0], y, B[1]]]); mur.push([[B[0], y + 0.3, B[1]], [C2[0], 0.2, C2[1]]]); lisseH.push([[G[0], y + 1.25, G[1]], [G[0], y + 1.05, G[1]]]); if (k % 1 === 0) pot.push({ x: G[0], y: y + 0.6, z: G[1] }); } }
    bande(deck, mD, 0.8); bande(mur, L("#ffffff", { map: pierres, side: THREE.DoubleSide }), 0.8); bande(lisseH, L("#ffffff", { side: THREE.DoubleSide })); bande(lisseH.map((q) => q && q.map((v) => [v[0], v[1] - 0.45, v[2]])), L("#ffffff", { side: THREE.DoubleSide })); lot(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 5), L("#ffffff"), pot);
    /* ----- la mer, les bateaux, les étangs ----- */
    const an = Math.atan2(-206, 398), [mx, mz] = W(214 + Math.sin(-an) * -40, -458), mer = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2600).rotateX(-Math.PI / 2).translate(0, 0, -1300), eau("#2a9cc2", { ecume: 0.6, opacite: 0.88 })); mer.position.set(mx, MER * S, mz); mer.rotation.y = -an; mer.userData.garder = true; group.add(mer); anim.push((t) => { mer.position.y = MER * S + Math.sin(t * 0.7) * 0.12; });
    const large2 = (a, d) => W(214 + 0.888 * a - 0.46 * d, -420 - 0.46 * a - 0.888 * d), bx = Array.from({ length: 13 }, (_, k) => { const [x, z] = large2(-260 + k * 48 + R() * 22, 130 + (k * 53 % 120)); return { x, z, ry: R() * 6 }; }); lot(new THREE.BoxGeometry(8, 1.6, 2.8), L("#ffffff"), bx.map((q) => ({ ...q, y: 0.2 }))); lot(new THREE.CylinderGeometry(0.14, 0.14, 11, 4), L("#7a5232"), bx.map((q) => ({ ...q, y: 5.6 }))); ["#ffffff", "#ff6b4a", "#ffcf3d"].forEach((c, r) => lot(new THREE.ConeGeometry(3, 9, 3), L(c), bx.filter((_, k) => k % 3 === r).map((q) => ({ ...q, y: 6, sz: 0.2, sx: 1, sy: 1 }))));
    for (const p of EAUX) { const f = new THREE.Shape(p.map(([x, z]) => { const w = W(x, z); return new THREE.Vector2(w[0], -w[1]); })), m = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), eau("#4f9fa6", { echelle: 2.2, vague: 0.5, ecume: 0.1, opacite: 0.92 })); m.position.y = NAPPE * S - 0.2; m.userData.garder = true; group.add(m); }
    /* ----- l'arrière-pays ----- */
    const col = []; for (let k = 0; k < 19; k++) { const a = -0.25 + (Math.PI + 0.35) * k / 18, r = 500 + R() * 80, t = 44 + R() * 34; col.push({ x: Math.cos(a) * r, y: K.groundY - 10, z: Math.sin(a) * r, sx: t * 2, sy: t * 0.85, sz: t * 1.7, ry: k }); } lot(colline(), L("#7fae5b"), col);
    /* ----- rue des Tennis : un court de chaque côté ----- */
    for (const [X, Z, a] of [[297.5, -207, 0.16], [336.5, -217, 0.16]]) { const [x, z] = W(X, Z), y = brut(x, z) + 0.45, g = new THREE.Group(), c = toile(256, 512, (q, w, h) => { q.fillStyle = "#4f9a63"; q.fillRect(0, 0, w, h); q.fillStyle = "#c8643e"; q.fillRect(34, 60, w - 68, h - 120); q.strokeStyle = "#fff"; q.lineWidth = 4; q.strokeRect(50, 76, w - 100, h - 152); q.strokeRect(72, 76, w - 144, h - 152); q.strokeRect(72, 170, w - 144, h - 340); q.beginPath(); q.moveTo(w / 2, 170); q.lineTo(w / 2, h - 170); q.stroke(); });
      const solT = new THREE.Mesh(new THREE.BoxGeometry(16 * S, 0.9, 33 * S), [0, 0, 1, 0, 0, 0].map((k) => k ? L("#ffffff", { map: c }) : L("#4f9a63"))), filet = new THREE.Mesh(new THREE.BoxGeometry(12 * S, 1.2, 0.08), L("#f4f1ea", { transparent: true, opacity: 0.75 })); solT.position.y = -0.35; filet.position.y = 0.7; g.add(solT, filet); g.position.set(x, y, z); g.rotation.y = a; group.add(g);
      const G = [], cs = Math.cos(a), sn = Math.sin(a), co = [[-8.6, -17], [8.6, -17], [8.6, 17], [-8.6, 17]].map(([u, v]) => [u * S * cs + v * S * sn + x, -u * S * sn + v * S * cs + z]); co.forEach(([ax, az], i) => { const [bx2, bz2] = co[(i + 1) % 4], nb = Math.ceil(Math.hypot(bx2 - ax, bz2 - az) / 3.4); for (let k = 0; k < nb; k++) G.push([ax + (bx2 - ax) * k / nb, az + (bz2 - az) * k / nb, Math.atan2(-(bz2 - az), bx2 - ax), Math.hypot(bx2 - ax, bz2 - az) / nb]); });
      const ok = G.filter(([u, v]) => { const [i, d] = pres(u, v); return d > HB0[i] + 1.2; }); lot(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 5), L("#2f6b4a"), ok.map(([u, v]) => ({ x: u, y: y + 1.6, z: v }))); const gr = toile(64, 64, (q) => { q.clearRect(0, 0, 64, 64); q.strokeStyle = "rgba(47,107,74,0.85)"; q.lineWidth = 3; for (let k = -64; k < 128; k += 16) { q.beginPath(); q.moveTo(k, 0); q.lineTo(k + 64, 64); q.moveTo(k + 64, 0); q.lineTo(k, 64); q.stroke(); } }); const pl = new THREE.PlaneGeometry(1, 1), mg = L("#ffffff", { map: gr, transparent: true, side: THREE.DoubleSide, depthWrite: false }); ok.forEach(([u, v, r, l]) => { const m = new THREE.Mesh(pl, mg); m.scale.set(l, 3.3, 1); m.position.set(u + Math.cos(r) * l / 2, y + 1.7, v - Math.sin(r) * l / 2); m.rotation.y = r; group.add(m); }); }
    /* ----- les plaques de lieux ----- */
    const plaque = (texte, k, u, sd, fond = "#1f4f9a") => { const i = J(mil(k, u)), q = at(i, sd * (HB[i] + 1.5), 0), y = brut(q[0], q[2]), t = toile(512, 112, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 512, 112); g.fillStyle = fond; g.fillRect(7, 7, 498, 98); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 56px Arial, sans-serif"; g.fillText(texte, 256, 60, 470); }), g = new THREE.Group(), f = L("#ffffff", { map: t }), m = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.2, 0.1), [0, 0, 0, 0, 1, 0].map((v) => v ? f : L("#ffffff"))); m.position.y = 3.3; g.add(m); [-2.2, 2.2].forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.9, 6), L("#f4f1ea")); p.position.set(x, 1.9, -0.06); g.add(p); }); g.position.set(q[0], y, q[2]); g.rotation.y = Math.atan2(-tx[i], -tz[i]) - sd * 0.25; group.add(g); };
    const VM = globalThis.VILLERS_MARIAGE, lieu = VM && VM.actif && VM.lieu ? VM.lieu.toUpperCase() : "LE MANOIR";
    [["RUE DE STRASBOURG", 0, 0.12, 1], ["OFFICE DE TOURISME", 1, 0.55, 1], ["RUE DU MAL LECLERC", 3, 0.1, 1], ["MAIRIE", 4, 0.7, -1], ["RUE DE L'ÉGLISE", 6, 0.6, 1], ["PLACE DE L'ÉGLISE", 8, 0.35, -1], [lieu, 11, 0.25, -1, "#7a2f45"], ["LE MARAIS", 13, 0.85, 1, "#3f7a4a"], ["RUE DES TENNIS", 14, 0.85, 1], ["CASINO", 17, 0.7, -1], ["LA DIGUE", 19, 0.8, -1], ["LA PLAGE", 21, 0.15, -1], ["RUE DE STRASBOURG", 24, 0.15, 1]].forEach((q) => plaque(...q));
    /* ----- le domaine : allée, prés et chevaux ----- */
    const LD = (x, z) => W(DOM.x + x, DOM.z + z); [["#7b4a26", -20, 34], ["#3b2414", -30, 38], ["#a8683a", 40, 40], ["#efe6d6", 50, 46], ["#7b4a26", 66, 6], ["#3b2414", 76, 0]].forEach(([c, x, z], k) => { const [a, b] = LD(x, z), [i, d] = pres(a, b); if (d < HB0[i] + 3) return; const m = new THREE.Mesh(cheval(c), L("#ffffff", { vertexColors: true })); m.position.set(a, brut(a, b), b); m.rotation.y = k * 1.3; m.scale.setScalar(0.95); group.add(m); });
    const F = creerFete({ group, anim, sol: brut, at, HB, S, LD, monde: W, parvis: [-24, 0], route: [mil(8, 0.1), segs[10][0] - 2], route2: [mil(8, 0.3), mil(12, 0.25)], plageI: mil(22, 0.45), mer: coteMer, tx, tz, nx, nz, px, py, pz, n, SPACING, segs });
    /* ----- objets et monuments, fondus par abords.js ----- */
    const monuments = []; for (const [id, x, z, a, e] of MONUMENTS) { const [u, v] = W(x, z); monuments.push({ id, x: u, y: brut(u, v) - 0.05, z: v, a, e: e * S }); }
    for (const id in OBJETS) { const q = OBJETS[id]; for (let i = 0; i < q.length; i += 4) { const [x, z] = W(q[i] / 10, q[i + 1] / 10); if (domaine(x, z)) continue; monuments.push({ id, x, y: brut(x, z) - 0.05, z, a: q[i + 2] / 100, e: q[i + 3] / 100 * S }); } }
    // un rideau d'arbres autour du domaine et au bord du raccourci
    for (const [id, x, z, e] of [["arbre_rond", -58, -30, 1.5], ["arbre_rond", -57, -12, 1.4], ["arbre_pin", -60, -45, 1.6], ["arbre_rond", 58, -38, 1.5], ["arbre_pommier", 60, -20, 1.4], ["arbre_rond", -22, -52, 1.6], ["arbre_rond", 4, -55, 1.7], ["arbre_rond", 30, -53, 1.5], ["arbre_pommier", 30, 44, 1.4], ["arbre_pommier", 44, 56, 1.4], ["arbre_pommier", 60, 50, 1.4], ["arbre_pommier", 76, 44, 1.4], ["arbre_rond", 90, 60, 1.6], ["arbre_rond", -36, 60, 1.6], ["arbre_pin", 98, 38, 1.6], ["arbre_rond", -90, 66, 1.5], ["massif", -20, 15, 1.3], ["massif", 20, 15, 1.3], ["massif", -9, -11, 1.2], ["massif", 12, -11, 1.2], ["saule", 92, -44, 1.6], ["saule", 60, -62, 1.5], ["roseaux", 100, -70, 1.6], ["roseaux", 98, -90, 1.6], ["saule", 104, -110, 1.5]]) { const [a, b] = LD(x, z), [i, d] = pres(a, b); if (d < HB0[i] + 4 && id !== "massif" || d < HB0[i] + 1.5) continue; monuments.push({ id, x: a, y: brut(a, b) - 0.05, z: b, a: x, e: e * S * 0.9 }); }
    // les lampes des réverbères, allumées quand le jour baisse
    return { monuments, reserves: maisons.map((b) => { const [x, z] = W(b.x, b.z); return [x, z, b.r * S * 0.8]; }), obstacles: F.obstacles, morceaux, tour: F.tour };
  }
  let D0 = null; const garnir = (D) => (D0 = decorer(D));
  return { hauteur, teinter, aLeau, decorer: garnir, journee, tour: (k, t) => D0 && D0.tour(k, t), sansTribune: (i, sd) => { const k = seg[J(i)]; if (k === 22) return sd === coteMer ? false : true; if (k >= 10 && k <= 11 || k >= 20) return true; const q = K.at(J(i), sd * (HB[J(i)] + 7), 0); return chezEux(q[0], q[2], 7) || domaine(q[0], q[2]) || etang(RX(q[0]), RZ(q[2])) < 9; }, sansFanion: () => true, sansPanneau: (x, z) => chezEux(x, z, 2.2) };
}

const BITUME = { base: "#a7a2a0", motif: "bitume", rive: "#ffffff", axe: "#ffffff", fleche: "#c9c4c0" }, muretVille = { h: 0.42, e: 0.5, dessus: "#efe2c8", dessin: pierre, long: 6 };
const RIEN = { suites: [[["rien", 0, 40]]], grands: [] };
export default { id: "grandtour", name: "Le Grand Tour de Villers", emoji: "🌅", music: "villers", mot: "La vraie ville, du lever au coucher du soleil", type: "closed", tours: 4, arrivee: 0.885, sous: "4 tours · du lever au coucher du soleil",
  sky: ["#5f86d0", "#ffcaa4"], fog: "#f8d2b4", fogFar: 560, ground: ["#8fc25e", "#7db350"], road: "#a7a2a0", curb: ["#17a9bf", "#fff6e4"], w: LARGEUR.w, elargi: LARGEUR.elargi, bas: LARGEUR.bas, points: enPiste(), lenK: 1.14, slopeK: 1, bank: 1, allure: 1.08, portique: ["#e8743b", "#ffd6a0"],
  penche: (r) => r * 0.3, piste: BITUME, loops: [], corks: [], ramps: [],
  sols: [[7, 9, { base: "#d2bfa0", motif: "paves", rive: "#17a9bf", axe: "#fffaf0", fleche: "#e6d9c4" }], [10, 10, { base: "#d9b896", motif: "dalles", rive: "#fff1d6", axe: "#fff1d6", fleche: "#f0dcc0" }], [11, 13, { base: "#e8c4a8", motif: "terre", rive: "#fffaf0", axe: "#fffaf0", fleche: "#f7e2cf" }], [14, 14, { base: "#b98650", motif: "planches", rive: "#f4e6c8", axe: "#fff3d6", fleche: "#d9ab74" }], [18, 20, { base: "#e2cfae", motif: "dalles", rive: "#17a9bf", axe: "#fffaf0", fleche: "#f6ead2" }], [21, 23, { base: "#e0bd82", motif: "terre", rive: "#fff3d6", axe: "#fffaf0", fleche: "#f3dcae" }]],
  cotes: [[7, 9, "#d9cdb4", "#cbbd9f"], [18, 20, "#e6dac0", "#d8c9aa"], [21, 23, "#edd6a0", "#dfc48a"]],
  bords: [[0, 9, muretVille], [10, 10, { h: 0.6, e: 0.6, dessus: "#efe2c8", dessin: pierre, long: 6 }], [11, 13, { h: 0.85, e: 0.3, c: "#ffffff", dessus: "#ffffff" }], [14, 14, { dessin: lisse, h: 0.9, e: 0.4, dessus: "#d6a468", long: 7 }], [15, 17, { dessin: haie, h: 0.75, e: 0.9, dessus: "#6fae4c", long: 6 }], [18, 20, { h: 0.4, e: 0.5, c: "#fff6e4", dessus: "#17a9bf" }], [21, 23, { dessin: ganivelle, h: 0.8, e: 0.35, dessus: "#d9b67e", long: 5 }], [24, 24, muretVille]],
  lumiere: { dir: [0.85, 0.13, -0.5], soleil: "#ffb27a", force: 2.3, ciel: "#d8d4f0", sol: "#c9a08a", fond: 1.35, nuages: 0.55, coulNuages: "#ffd0b8" }, horizon: [3, "#35a2c6", "#9ad3e8", 0.05], tunnel: ["domaine"], colline: ["#8fc25e", "#7db350"],
  abords: { suites: RIEN.suites, grands: [], guirlandes: ["#ffffff", "#17a9bf", "#ff8fb0", "#ffcf3d"], sansGuirlande: (u) => u > 0.3 && u < 0.72 || u > 0.85, aussi: [...new Set([...Object.keys(OBJETS), ...MONUMENTS.map((q) => q[0]), "saule", "roseaux", "massif", "arbre_rond", "arbre_pin", "arbre_pommier"])] },
  fixed: 0, hills: 0, obst: ["crabe", "mouton", "crabe"], mouettes: true, vignette: [0.79, 20, 9, 11], creer };
