/* Villers Boum ! — décors des six lieux (CONCEPTION.md §7), construits par code : sol en damier discret, piliers, murs du
   pourtour (bas devant, pour ne cacher personne), trois sortes de blocs destructibles et fond. Quelques modèles du catalogue
   commun (commun/modeles/) sont posés autour de l'arène ; s'ils manquent, le jeu continue sans eux.
   Tout est en InstancedMesh à couleurs de sommets (une seule matière) ; seuls les objets fixes projettent une ombre.
   Règles de lisibilité : sols calmes et clairs (sombre au casino), piliers peu saturés, pour que les joueurs ressortent ;
   le rouge vif reste réservé au danger.
   API : const d = construireDecor(etat, calque) → { groupe, maj(t, dt), blocs: [3 InstancedMesh], chutes, debris[variante],
         poussiere, lumiere, cloche, dispose() } */
import * as THREE from "../kart/vendor/three.module.min.js";
import { mergeGeometries } from "../kart/vendor/BufferGeometryUtils.js";
import { MUR } from "./arenes.js";

export function canvasTex(w, h, dessin, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; dessin(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
function grain(g, w, h, couleurs, n, taille = 3) {
  for (let i = 0; i < n; i++) { g.fillStyle = couleurs[i % couleurs.length]; g.globalAlpha = 0.15 + Math.random() * 0.35; const s = 1 + Math.random() * taille; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 1;
}
const hache = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* ---------- pièces à couleurs de sommets, fusionnées en un seul maillage ---------- */
const finir = (g) => { if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
/* couleur par triangle : f(cx, cy, cz, ny) → couleur */
export function peindre(geo, f) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, n = P.count, a = new Float32Array(n * 3), c = new THREE.Color();
  if (!g.attributes.normal) g.computeVertexNormals();
  for (let t = 0; t < n; t += 3) {
    const m = [0, 0, 0]; for (let k = 0; k < 3; k++) { m[0] += P.getX(t + k) / 3; m[1] += P.getY(t + k) / 3; m[2] += P.getZ(t + k) / 3; }
    c.set(typeof f === "function" ? f(m[0], m[1], m[2], g.attributes.normal.getY(t)) : f);
    for (let k = 0; k < 3; k++) a.set([c.r, c.g, c.b], (t + k) * 3);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(a, 3)); return finir(g);
}
export const fusion = (l) => mergeGeometries(l, false);
/* boîte, boîte à dessus biseauté, cylindre, boule ; y = hauteur de la base */
const boite = (l, h, p, c, x = 0, y = 0, z = 0) => peindre(new THREE.BoxGeometry(l, h, p), c).translate(x, y + h / 2, z);
function pave(l, h, p, c, x = 0, y = 0, z = 0, b = 0.06, dessus = c) {
  const r = Math.SQRT1_2, haut = new THREE.CylinderGeometry(r, r, 1, 4, 1).rotateY(Math.PI / 4), P = haut.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = P.getY(i) > 0; P.setXYZ(i, P.getX(i) * (t ? l - 2 * b : l), t ? b : 0, P.getZ(i) * (t ? p - 2 * b : p)); }
  const hb = haut.toNonIndexed(); hb.computeVertexNormals();
  return fusion([boite(l, h - b, p, c), peindre(hb, dessus).translate(0, h - b, 0)]).translate(x, y, z);
}
const cyl = (r1, r2, h, n, c, x = 0, y = 0, z = 0) => peindre(new THREE.CylinderGeometry(r1, r2, h, n), c).translate(x, y + h / 2, z);
const boule = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, n = 8) => peindre(new THREE.SphereGeometry(r, n, Math.max(4, n - 2)).scale(sx, sy, sz), c).translate(x, y, z);
/* rocher à facettes ; dessus : couleur des faces tournées vers le ciel */
function rocher(r, graine, cote, dessus, sy = 0.8, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const cle = Math.round(P.getX(i) * 40) * 73856093 ^ Math.round(P.getY(i) * 40) * 19349663 ^ Math.round(P.getZ(i) * 40) * 83492791 ^ graine * 7919, k = 0.82 + 0.34 * hache(cle);
    P.setXYZ(i, Math.max(-0.47, Math.min(0.47, P.getX(i) * k)), Math.max(-r * 0.55, P.getY(i) * k) * sy, Math.max(-0.47, Math.min(0.47, P.getZ(i) * k)));
  }
  g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0);
  return peindre(g, (x, y, z, ny) => new THREE.Color(ny > 0.45 ? dessus : cote).multiplyScalar(0.9 + 0.2 * hache(Math.round((x * 31 + y * 17 + z * 13) * 50))));
}
function geoToit(l, p, h) { // toit à deux pans (faîte selon x)
  const v = [-l / 2, 0, -p / 2, l / 2, 0, -p / 2, l / 2, h, 0, -l / 2, h, 0, -l / 2, 0, p / 2, -l / 2, h, 0, l / 2, h, 0, l / 2, 0, p / 2, -l / 2, 0, -p / 2, -l / 2, h, 0, -l / 2, 0, p / 2, l / 2, 0, -p / 2, l / 2, 0, p / 2, l / 2, h, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 11, 13, 12]); const r = g.toNonIndexed(); r.computeVertexNormals(); return r;
}
/* toile rayée en pente (auvent, faîte derrière) */
function auvent(l, p, h, y, c1, c2, n = 6) {
  const lames = [];
  for (let k = 0; k < n; k++) lames.push(peindre(new THREE.BoxGeometry(l / n, 0.03, p), k % 2 ? c2 : c1).translate(-l / 2 + (k + 0.5) * l / n, 0, 0), peindre(new THREE.BoxGeometry(l / n, 0.1, 0.02), k % 2 ? c2 : c1).translate(-l / 2 + (k + 0.5) * l / n, -0.05, p / 2));
  return fusion(lames).rotateX(Math.atan2(h, p)).translate(0, y, 0.02);
}

/* ---------- plage ---------- */
function geoCabine(couleur) {
  const corps = peindre(new THREE.BoxGeometry(0.84, 0.74, 0.84, 8, 1, 8), (x, y, z, ny) => (Math.abs(ny) > 0.5 ? "#f6f1e6" : Math.floor(((Math.abs(z) > 0.415 ? x : z) + 0.42) / 0.105) % 2 ? couleur : "#fbfaf5")).translate(0, 0.37, 0);
  const toit = new THREE.Color(couleur).lerp(new THREE.Color("#f4ead2"), 0.42);
  return fusion([corps, peindre(geoToit(0.98, 0.98, 0.3), (x, y, z) => (z > 0 ? toit : toit.clone().multiplyScalar(0.86))).translate(0, 0.74, 0), boite(0.98, 0.05, 0.07, "#fbfaf5", 0, 1.01, 0), boite(0.86, 0.09, 0.86, "#8a6a48")]);
}
function geoChateau() {
  const sable = "#d99f53", clair = "#efc67e", fonce = "#a86f30", l = [pave(0.84, 0.34, 0.84, sable, 0, 0, 0, 0.05, clair), cyl(0.25, 0.29, 0.38, 8, clair, 0, 0.32, 0)];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) l.push(cyl(0.11, 0.13, 0.58, 7, clair, x * 0.31, 0, z * 0.31), peindre(new THREE.ConeGeometry(0.15, 0.19, 7), fonce).translate(x * 0.31, 0.67, z * 0.31));
  const drapeau = new THREE.BufferGeometry(); drapeau.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.0, 0, 0.2, 0.95, 0, 0, 0.88, 0, 0, 1.0, 0, 0, 0.88, 0, 0.2, 0.95, 0], 3));
  l.push(cyl(0.012, 0.012, 0.32, 4, "#6b4b2a", 0, 0.7, 0), peindre(drapeau, "#2a7fd4"), boite(0.2, 0.2, 0.02, fonce, 0, 0, 0.42), boule(0.05, "#fff4e8", 0.3, 0.2, 0.43, 1, 1, 0.5, 6));
  return fusion(l);
}
function geoParasol(c1, c2) {
  const raye = (g) => peindre(g, (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 12) % 2 ? c1 : c2)), toile = raye(new THREE.ConeGeometry(0.56, 0.26, 12, 1, true)).translate(0, 0.95, 0), dessous = toile.clone().scale(0.98, 1, 0.98).translate(0, -0.012, 0);
  for (const nom of ["position", "color"]) { const a = dessous.attributes[nom].array; for (let t = 0; t < a.length; t += 9) for (let c = 0; c < 3; c++) { const x = a[t + 3 + c]; a[t + 3 + c] = a[t + 6 + c]; a[t + 6 + c] = x; } } // face vue de dessous
  dessous.computeVertexNormals();
  return fusion([cyl(0.028, 0.028, 0.98, 6, "#f5f0e6"), toile, dessous, boule(0.05, c1, 0, 1.1, 0, 1, 1, 1, 6), boite(0.42, 0.28, 0.3, "#f4f4f0", 0.12, 0, 0.14), boite(0.44, 0.06, 0.32, c1, 0.12, 0.28, 0.14), peindre(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8).rotateZ(Math.PI / 2), c2).translate(-0.12, 0.09, -0.2)]);
}
/* ---------- digue ---------- */
const geoHortensias = (c1, c2) => { const l = [pave(0.84, 0.46, 0.84, "#eef0ee", 0, 0, 0, 0.05, "#5d4a38"), boite(0.86, 0.07, 0.86, "#9fb4bf", 0, 0.1, 0)];
  for (let k = 0; k < 7; k++) { const a = k * 1.047, r = k === 6 ? 0 : 0.25; l.push(boule(0.18, k % 2 ? c1 : c2, Math.cos(a) * r, 0.58 + (k === 6 ? 0.12 : 0), Math.sin(a) * r, 1, 0.85, 1, 6), boule(0.17, "#4d8a52", Math.cos(a + 0.5) * 0.29, 0.47, Math.sin(a + 0.5) * 0.29, 1, 0.6, 1, 6)); }
  return fusion(l); };
const geoBitte = () => fusion([pave(0.86, 0.3, 0.86, "#c3c9cc", 0, 0, 0, 0.07, "#d9dedf"), cyl(0.2, 0.26, 0.42, 10, "#3c4a55", 0, 0.28, 0), cyl(0.31, 0.27, 0.16, 10, "#4b5b67", 0, 0.66, 0), peindre(new THREE.TorusGeometry(0.27, 0.06, 5, 12).rotateX(Math.PI / 2), "#e6d3a7").translate(0, 0.4, 0), peindre(new THREE.TorusGeometry(0.3, 0.06, 5, 12).rotateX(Math.PI / 2), "#d8c08c").translate(0.03, 0.34, 0)]);
const geoCasier = () => { const l = [boite(0.82, 0.08, 0.7, "#8b6137"), boite(0.72, 0.4, 0.6, "#4c7d86", 0, 0.08, 0)]; // casier à homards
  for (const x of [-0.36, 0, 0.36]) l.push(boite(0.08, 0.5, 0.72, "#b98a52", x, 0.04, 0)); for (const z of [-0.3, -0.1, 0.1, 0.3]) l.push(boite(0.82, 0.04, 0.05, "#d3a869", 0, 0.53, z));
  l.push(boule(0.12, "#ff9f45", 0.22, 0.64, 0.1, 1, 1, 1, 7), boite(0.26, 0.05, 0.05, "#f5f0e6", 0.22, 0.62, 0.1)); return fusion(l); };
const geoCaissePoisson = () => { const l = [boite(0.8, 0.36, 0.6, "#5fa8c9"), boite(0.84, 0.07, 0.64, "#86c5df", 0, 0.3, 0), boite(0.7, 0.04, 0.5, "#eef8fb", 0, 0.36, 0)];
  for (let k = 0; k < 4; k++) l.push(boule(0.1, k % 2 ? "#b9c6cf" : "#8fa6b5", -0.24 + k * 0.16, 0.44, k % 2 ? 0.05 : -0.05, 0.6, 0.5, 2.1, 6)); return fusion(l); };
const geoCordage = () => fusion([0, 1, 2].map((k) => peindre(new THREE.TorusGeometry(0.3 - k * 0.03, 0.1, 6, 14).rotateX(Math.PI / 2), k % 2 ? "#d8bd85" : "#c6a76b").translate(0, 0.1 + k * 0.16, 0)).concat(cyl(0.2, 0.2, 0.1, 10, "#8b6f42"), boule(0.17, "#f4f4f0", 0.05, 0.56, 0, 1, 1.1, 1, 8), cyl(0.172, 0.172, 0.07, 10, "#3f7fb0", 0.05, 0.53, 0)));
/* ---------- marché ---------- */
function geoEtal(c1, fruits) {
  const l = [boite(0.86, 0.36, 0.66, "#a57a4d", 0, 0, 0.08), boite(0.88, 0.05, 0.7, "#c79a66", 0, 0.36, 0.08), boite(0.05, 0.86, 0.05, "#efe6d6", -0.4, 0, -0.36), boite(0.05, 0.86, 0.05, "#efe6d6", 0.4, 0, -0.36), auvent(0.92, 0.62, 0.2, 0.92, c1, "#fbf6ea", 6).translate(0, 0, -0.14)];
  for (let k = 0; k < 6; k++) l.push(boule(0.085, fruits[k % fruits.length], -0.33 + k * 0.132, 0.46, 0.3, 1, 0.95, 1, 6));
  return fusion(l);
}
function geoCagette(fruits, bois = "#d0a263") {
  const l = [boite(0.78, 0.06, 0.62, "#a87a45"), boite(0.7, 0.26, 0.54, "#7a5a36", 0, 0.05, 0)];
  for (const y of [0.05, 0.2]) l.push(boite(0.8, 0.11, 0.05, bois, 0, y, 0.3), boite(0.8, 0.11, 0.05, bois, 0, y, -0.3), boite(0.05, 0.11, 0.6, bois, 0.38, y, 0), boite(0.05, 0.11, 0.6, bois, -0.38, y, 0));
  for (let k = 0; k < 9; k++) l.push(boule(0.13, fruits[k % fruits.length], -0.24 + (k % 3) * 0.24, 0.36 + 0.05 * hache(k), -0.18 + Math.floor(k / 3) * 0.18, 1, 0.95, 1, 6));
  return fusion(l);
}
const geoTonneau = () => fusion([cyl(0.36, 0.3, 0.38, 12, "#a56a35"), cyl(0.3, 0.36, 0.38, 12, "#b5773e", 0, 0.38, 0), cyl(0.375, 0.375, 0.06, 12, "#5d5f66", 0, 0.35, 0), cyl(0.325, 0.32, 0.05, 12, "#5d5f66", 0, 0.08, 0), cyl(0.32, 0.325, 0.05, 12, "#5d5f66", 0, 0.64, 0), cyl(0.27, 0.27, 0.02, 12, "#d29a5a", 0, 0.76, 0), boule(0.08, "#c0392b", 0.08, 0.83, 0.05, 1, 1, 1, 6)]);
/* ---------- falaises : gros blocs couverts d'algues sombres (piliers), craie claire et fossiles (blocs) ---------- */
const spirale = (c, r, x, y, z) => { const l = []; for (let k = 0; k < 13; k++) { const a = k * 0.62, d = r * (0.12 + 0.072 * k); l.push(boule(r * (0.12 + 0.017 * k), k % 2 ? c : new THREE.Color(c).multiplyScalar(0.72), x + Math.cos(a) * d, y, z + Math.sin(a) * d, 1, 0.7, 1, 5)); } return fusion(l); };
/* ---------- casino : dés, jetons, cartes ---------- */
function geoDe(fond = "#efe9dc", point = "#2b2140") {
  const l = [pave(0.84, 0.84, 0.84, fond, 0, 0, 0, 0.07)], p = (x, y, z, ax) => { const g = new THREE.CylinderGeometry(0.085, 0.085, 0.03, 10); if (ax === "z") g.rotateX(Math.PI / 2); if (ax === "x") g.rotateZ(Math.PI / 2); l.push(peindre(g, point).translate(x, y, z)); };
  for (const [a, b] of [[-0.21, -0.21], [0.21, 0.21], [0, 0], [-0.21, 0.21], [0.21, -0.21]]) p(a, 0.84, b, "y"); // 5 dessus
  for (const [a, b] of [[-0.22, 0.22], [0, 0], [0.22, -0.22]]) p(a, 0.4 + b, 0.42, "z"); // 3 devant
  for (const s of [-1, 1]) for (const [a, b] of [[-0.2, 0.2], [0.2, -0.2]]) p(s * 0.42, 0.4 + b, a, "x");
  return fusion(l);
}
const pileJetons = (c, n, x, z) => { const l = []; for (let k = 0; k < n; k++) l.push(cyl(0.2, 0.2, 0.085, 12, k % 2 ? "#f3ecdc" : c, x + 0.02 * (hache(k + n) - 0.5), k * 0.088, z)); l.push(cyl(0.12, 0.12, 0.012, 10, "#f3ecdc", x, n * 0.088, z)); return fusion(l); };
const geoJetons = () => fusion([pileJetons("#3f9c78", 7, -0.2, -0.17), pileJetons("#5a6fd0", 5, 0.22, -0.12), pileJetons("#c98a2c", 4, 0, 0.23)]);
const geoCartes = () => fusion([boite(0.62, 0.5, 0.42, "#7a4fa3", 0, 0, -0.05), boite(0.64, 0.06, 0.44, "#e4b94f", 0, 0.2, -0.05), boite(0.56, 0.03, 0.38, "#f7f3ea", 0, 0.5, -0.05)].concat([-0.35, 0, 0.35].map((a, k) => boite(0.3, 0.44, 0.025, "#fbf8f0").translate(0, 0.1, 0).rotateZ(-a).translate(a * 0.55, 0.42 + (k === 1 ? 0.05 : 0), 0.2))).concat(boite(0.1, 0.1, 0.02, "#2b2140").rotateZ(0.78).translate(0, 0.68, 0.225)));
const geoLingots = () => fusion([[-0.21, 0, 0], [0.21, 0, 0], [0, 0.23, 0]].map(([x, y]) => pave(0.38, 0.23, 0.74, "#d9a531", x, y, 0, 0.07, "#f6d06a")));
/* ---------- place de l'église ---------- */
const geoHaie = () => fusion([pave(0.86, 0.72, 0.86, "#5c8f5a", 0, 0.08, 0, 0.09, "#7cab70"), boite(0.8, 0.1, 0.8, "#7a5f44")].concat(Array.from({ length: 7 }, (_, k) => boule(0.065, k % 3 ? "#fdf6f2" : "#f6c9d3", -0.3 + 0.6 * hache(k * 5), 0.2 + 0.5 * hache(k * 9 + 1), 0.43, 1, 1, 0.6, 5)), Array.from({ length: 4 }, (_, k) => boule(0.07, k % 2 ? "#fdf6f2" : "#f6c9d3", -0.26 + 0.52 * hache(k * 3 + 40), 0.81, -0.26 + 0.52 * hache(k * 7 + 41), 1, 0.6, 1, 5))));
const geoVasque = () => fusion([pave(0.8, 0.16, 0.8, "#d8cfbd", 0, 0, 0, 0.04), cyl(0.18, 0.24, 0.3, 10, "#cbc1ad", 0, 0.14, 0), cyl(0.4, 0.2, 0.24, 12, "#e4dccb", 0, 0.4, 0)].concat(Array.from({ length: 9 }, (_, k) => boule(0.13, ["#fdf6f2", "#f6c9d3", "#fbe7b8"][k % 3], k === 8 ? 0 : Math.cos(k * 0.785) * 0.25, k === 8 ? 0.82 : 0.7, k === 8 ? 0 : Math.sin(k * 0.785) * 0.25, 1, 0.9, 1, 6))));
const geoCadeau = (c, ruban) => fusion([boite(0.7, 0.48, 0.7, c), pave(0.78, 0.16, 0.78, c, 0, 0.46, 0, 0.04), boite(0.13, 0.63, 0.795, ruban), boite(0.795, 0.63, 0.13, ruban), peindre(new THREE.TorusGeometry(0.11, 0.045, 5, 10), ruban).rotateY(0.5).translate(-0.12, 0.72, 0), peindre(new THREE.TorusGeometry(0.11, 0.045, 5, 10), ruban).rotateY(-0.5).translate(0.12, 0.72, 0)]);
const geoGateau = () => { const l = [cyl(0.42, 0.42, 0.05, 14, "#cfd6dc"), cyl(0.36, 0.36, 0.26, 14, "#fbf3e6", 0, 0.05, 0), cyl(0.26, 0.26, 0.24, 12, "#fdf8ef", 0, 0.31, 0), cyl(0.16, 0.16, 0.22, 10, "#fbf3e6", 0, 0.55, 0), boule(0.09, "#ef9fb4", 0, 0.82, 0, 1, 1, 1, 7)];
  for (let k = 0; k < 9; k++) l.push(boule(0.055, "#ef9fb4", Math.cos(k * 0.698) * 0.33, 0.33, Math.sin(k * 0.698) * 0.33, 1, 1, 1, 5)); return fusion(l); };
/* bloc de mort subite : un cube massif qui tombe */
const geoChute = (c, dessus, bande) => fusion([pave(0.92, 0.86, 0.92, c, 0, 0, 0, 0.09, dessus), boite(0.935, 0.12, 0.935, bande, 0, 0.32, 0)]);
const muret = (c, dessus, h, joint) => fusion([pave(1.0, h, 0.56, c, 0, 0, 0, 0.05, dessus), boite(0.03, h * 0.86, 0.575, joint, -0.25, 0, 0), boite(0.03, h * 0.86, 0.575, joint, 0.25, 0, 0)]);

/* ---------- sols : 2×2 cases, damier très doux pour lire la grille ---------- */
function damier(a, b, detail) {
  return canvasTex(512, 512, (g, w, h) => {
    const d = w / 2; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, d, d); g.fillRect(d, d, d, d);
    detail(g, w, h, d);
  });
}
const cadres = (g, d, c, l = 3) => { g.strokeStyle = c; g.lineWidth = l; for (let k = 0; k < 4; k++) g.strokeRect((k % 2) * d + l / 2, (k >> 1) * d + l / 2, d - l, d - l); };
const SOLS = {
  plage: () => damier("#f3dfb0", "#e8cd96", (g, w, h, d) => { grain(g, w, h, ["#d9bd85", "#fff3d6", "#cfae74"], 5200, 4); g.strokeStyle = "rgba(170,125,60,.12)"; g.lineWidth = 5; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(0, k * 60 + 10); for (let x = 0; x <= w; x += 32) g.lineTo(x, k * 60 + 10 + Math.sin(x / 81.5 + k) * 7); g.stroke(); } cadres(g, d, "rgba(160,120,60,.16)"); }),
  digue: () => damier("#d9c8ab", "#cbb795", (g, w, h, d) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "rgba(255,245,220,.10)" : "rgba(90,60,30,.07)"; g.fillRect(0, k * 64, w, 64); g.fillStyle = "rgba(80,55,30,.42)"; g.fillRect(0, k * 64, w, 4); g.fillStyle = "rgba(60,40,20,.35)"; for (const x of [k % 2 ? 20 : 276, k % 2 ? 236 : 492]) { g.fillRect(x, k * 64 + 14, 7, 7); g.fillRect(x, k * 64 + 42, 7, 7); } } grain(g, w, h, ["#a08862", "#f0e2c6"], 1800, 6); }),
  marche: () => damier("#cfc8bd", "#bfb7aa", (g, w, h, d) => { const c = 64; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = y % 2 ? 32 : 0; for (const X of o && x === 7 ? [x * c + o, x * c + o - w] : [x * c + o]) { g.fillStyle = `rgba(${hache(x * 9 + y * 71) < 0.5 ? "255,250,240" : "70,60,50"},${0.04 + 0.09 * hache(x + y * 13)})`; g.beginPath(); g.roundRect(X + 3, y * c + 3, c - 6, c - 6, 14); g.fill(); g.strokeStyle = "rgba(90,80,70,.30)"; g.lineWidth = 3; g.stroke(); } } cadres(g, d, "rgba(90,80,70,.18)"); }),
  falaises: () => damier("#c8bda6", "#b9ad95", (g, w, h, d) => { grain(g, w, h, ["#8f8570", "#e4dac4", "#a59a83"], 4200, 5); for (let k = 0; k < 46; k++) { const x = hache(k * 3) * w, y = hache(k * 5 + 1) * h, r = 5 + 9 * hache(k * 11); g.fillStyle = ["#a69c8a", "#d9d2c2", "#8d8474"][k % 3]; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y, r, r * 0.7, k, 0, 7); g.fill(); } g.globalAlpha = 1; cadres(g, d, "rgba(80,70,50,.15)"); }),
  casino: () => damier("#3b4d86", "#334273", (g, w, h, d) => { grain(g, w, h, ["#4a5f9f", "#28345e"], 3200, 3); for (let k = 0; k < 4; k++) { const x = (k % 2 + 0.5) * d, y = ((k >> 1) + 0.5) * d; g.strokeStyle = "rgba(240,200,110,.34)"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y - 62); g.lineTo(x + 62, y); g.lineTo(x, y + 62); g.lineTo(x - 62, y); g.closePath(); g.stroke(); g.fillStyle = "rgba(240,200,110,.30)"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); } cadres(g, d, "rgba(240,200,110,.20)", 4); }),
  eglise: () => damier("#e9e1d1", "#dbd1bd", (g, w, h, d) => { grain(g, w, h, ["#c4b89f", "#fbf6ea"], 2600, 4); g.strokeStyle = "rgba(140,122,92,.34)"; g.lineWidth = 4; for (let k = 0; k < 4; k++) { const x = (k % 2) * d, y = (k >> 1) * d; g.strokeRect(x + 2, y + 2, d - 4, d - 4); g.beginPath(); if ((k + (k >> 1)) % 2) { g.moveTo(x + d / 2, y); g.lineTo(x + d / 2, y + d); } else { g.moveTo(x, y + d / 2); g.lineTo(x + d, y + d / 2); } g.stroke(); } })
};

/* ---------- les six lieux ---------- */
const V = "#fbfaf5";
/* p(id, x, z, ry, e) : modèles du catalogue posés autour ; G et D = bords gauche et droit (les distances partent du mur) */
const THEMES = {
  plage: {
    dehors: ["#f0d9a4", "#dcc08a", "#fff1d0"], mer: "fond", lumiere: { ciel: "#fff8ea", sol: "#c9a86c", force: 1.7, soleil: "#ffedc4", soleilF: 2.1 },
    piliers: () => ["#3d7fc4", "#d8665a", "#3c9c7c", "#e3b23c"].map(geoCabine),
    cote: () => fusion([boite(1.02, 0.6, 0.14, "#a37a52"), boite(1.02, 0.07, 0.2, "#c39a6c", 0, 0.6, 0), cyl(0.09, 0.1, 0.78, 7, "#7a5636", -0.5, 0, 0)].concat([-0.35, -0.1, 0.15, 0.4].map((x) => boite(0.02, 0.6, 0.16, "#6e4f31", x, 0, 0)))),
    devant: () => fusion([boule(0.5, "#ecd29b", 0, -0.02, 0, 1.25, 0.5, 1, 10)].concat([0, 1, 2].map((k) => peindre(new THREE.ConeGeometry(0.03, 0.34, 3).translate(0, 0.17, 0).rotateZ((k - 1) * 0.35), "#8aa545").translate(0.1 * k, 0.2, 0)))),
    blocs: () => [geoChateau(), geoParasol("#e07a5f", V), geoParasol("#3d7fc4", V)], debris: [["#e8c27e", "#f3d79c", "#c99a55"], ["#e07a5f", "#ffffff", "#f5f0e6"], ["#3d7fc4", "#ffffff", "#f5f0e6"]],
    chute: () => geoChute("#b0834a", "#caa066", "#94692f"), poussiere: "#e9d3a0",
    objets: (W, H) => [["parasol_jaune", -2.6, 2], ["transat_bleu", -2.2, 3.4, 0.5], ["serviette", -2.4, 5.6, 0.3], ["bouee_sauvetage", -2, H * 0.72, 0.6], ["parasol_bleu", W + 2.6, 2.4], ["transat", W + 2.4, 4.2, -0.6], ["serviette_corail", W + 2.3, 6.4, -0.2], ["barque", W + 2.6, H * 0.8, 0.5], ["optimist", W * 0.2, -4.4, 0.8], ["bouee", W * 0.82, -3.6]]
  },
  digue: {
    dehors: ["#cfc6b6", "#b9b0a0", "#e2dacb"], mer: "fond", lumiere: { ciel: "#f3fbff", sol: "#b5a78c", force: 1.7, soleil: "#fff4dc", soleilF: 2.0 },
    piliers: () => [geoHortensias("#8fa8dc", "#b7a3dd"), geoBitte(), geoHortensias("#e3a3bf", "#c9b3e6")],
    fond: () => fusion([boite(1.0, 0.16, 0.44, "#c3c9cc"), boite(1.0, 0.1, 0.32, V, 0, 0.62, 0)].concat([-0.36, -0.12, 0.12, 0.36].map((x) => cyl(0.05, 0.075, 0.48, 7, V, x, 0.15, 0)))),
    cote: () => fusion([boite(1.0, 0.16, 0.44, "#c3c9cc"), boite(1.0, 0.1, 0.32, V, 0, 0.6, 0)].concat([-0.36, -0.12, 0.12, 0.36].map((x) => cyl(0.05, 0.075, 0.46, 7, V, x, 0.15, 0)))),
    devant: () => fusion([pave(1.0, 0.2, 0.8, "#b9c0c4", 0, 0, 0, 0.05, "#d3d9db"), boite(0.03, 0.17, 0.82, "#949da2", 0.49, 0, 0)]),
    blocs: () => [geoCasier(), geoCaissePoisson(), geoCordage()], debris: [["#d3a869", "#8b6137", "#4c7d86"], ["#5fa8c9", "#eef8fb", "#b9c6cf"], ["#d8bd85", "#c6a76b", "#ffffff"]],
    chute: () => geoChute("#8e999f", "#b4bec3", "#6f7a80"), poussiere: "#efe6d2",
    objets: (W, H) => [["lampadaire", -2.4, 1.2, 0], ["banc", -2.4, 3.2, 1.57], ["velo", -2, 5.4, 0.3], ["marchand_glaces", -2.8, H * 0.72, 0.9, 0.8], ["lampadaire", W + 2.4, 1.2, 3.14], ["banc", W + 2.4, 3.6, -1.57], ["bouee_sauvetage", W + 1.9, 6, -0.5], ["planche_voile", W * 0.25, -4.6, 1.2, 0.7], ["optimist", W * 0.7, -4.2, -0.7]]
  },
  marche: {
    dehors: ["#b9b1a4", "#9f978a", "#cfc8bc"], lumiere: { ciel: "#fff7ea", sol: "#a39781", force: 1.65, soleil: "#ffe9c2", soleilF: 2.1 },
    piliers: () => [geoEtal("#cf6a57", ["#d9534f", "#e9803a"]), geoEtal("#4f9a77", ["#f0c84b", "#e9e06a"]), geoEtal("#dda63f", ["#7fb356", "#4f9a57"]), geoEtal("#5487bd", ["#8d5fb0", "#c86aa0"])],
    cote: () => fusion([boite(1.02, 0.08, 0.1, "#b98a55", 0, 0.52, 0), boite(1.02, 0.08, 0.1, "#b98a55", 0, 0.26, 0), boite(0.12, 0.68, 0.14, "#8d6538", -0.45, 0, 0), pave(0.5, 0.3, 0.42, "#dcb75c", 0.12, 0, 0.02, 0.05, "#ecd082")]),
    devant: () => fusion([pave(1.0, 0.16, 0.7, "#a89f91", 0, 0, 0, 0.05, "#c5bdb0")]),
    fondLoin: "maisons",
    blocs: () => [geoCagette(["#d9534f", "#c94340", "#8fb84e"]), geoCagette(["#f0a23c", "#f4c64e"], "#bf8f56"), geoTonneau()], debris: [["#d0a263", "#d9534f", "#a87a45"], ["#f0a23c", "#f4c64e", "#bf8f56"], ["#a56a35", "#d29a5a", "#5d5f66"]],
    chute: () => geoChute("#8f8577", "#b3a999", "#746b5f"), poussiere: "#ddd3c2",
    objets: (W, H) => [["camionnette", -3, 2.6, 0.5, 0.9], ["jardiniere", -2, 5.4, 1.57], ["velo", -2, H * 0.72, 0.2], ["arbre_rond", W + 3.4, 1.4, 0, 0.62], ["fanions", W + 3, 4.6, 0.3, 0.45], ["chien", W + 1.9, 6.6, -0.8], ["panneau_direction", W + 2.4, H * 0.78, -0.4, 0.8]]
  },
  falaises: {
    dehors: ["#bfb39b", "#a0957f", "#d9cfba"], mer: "devant", lumiere: { ciel: "#f6f2ea", sol: "#a08f74", force: 1.7, soleil: "#ffe6bd", soleilF: 2.2 },
    piliers: () => [rocher(0.56, 3, "#4d5559", "#6d8468", 1.0), rocher(0.57, 8, "#575f62", "#5f7a62", 0.9), rocher(0.55, 21, "#454d52", "#74886a", 1.05)],
    cote: () => fusion([rocher(0.5, 5, "#7d7565", "#a09882", 0.75), rocher(0.3, 9, "#8b8270", "#b0a78f", 0.8).translate(0.42, 0, 0.1)]),
    devant: () => fusion([rocher(0.34, 12, "#6b665a", "#8d8a72", 0.5).translate(-0.24, 0, 0), rocher(0.4, 15, "#5e6a63", "#7d8f74", 0.45).translate(0.22, 0, 0.08)]),
    fondLoin: "falaise",
    blocs: () => [rocher(0.5, 31, "#cfc6b0", "#efe8d6", 0.72), fusion([rocher(0.5, 37, "#c6b692", "#e6d9b8", 0.6), spirale("#a87f45", 0.32, 0, 0.5, 0.05)]), fusion([rocher(0.45, 44, "#b9b09c", "#ddd5c1", 0.75).translate(-0.06, 0, -0.08), cyl(0.08, 0.1, 0.86, 6, "#a4855f").translate(0, -0.43, 0).rotateZ(1.35).rotateY(0.6).translate(0.05, 0.3, 0.18), boule(0.1, "#39434c", 0.28, 0.08, 0.3, 1, 0.7, 1.5, 6)])],
    debris: [["#e9e0cc", "#cfc6b0", "#b5ab95"], ["#e6d9b8", "#a87f45", "#c6b692"], ["#a4855f", "#ddd5c1", "#39434c"]],
    chute: () => rocher(0.62, 51, "#3f474c", "#5b6a60", 1.05), poussiere: "#d5cab4",
    objets: (W, H) => [["ammonite", -2.8, 2.4, 0.5, 0.75], ["rochers", -3, 5.6, 0.4, 0.7], ["crabe", -1.8, H * 0.72, 0.6], ["rochers", W + 3, 2, 1.9, 0.75], ["barque", W + 2.8, 5.6, 0.6], ["roseaux", W + 2, H * 0.74, 0, 0.7]]
  },
  casino: {
    dehors: ["#1d2547", "#161c38", "#2b3765"], nuit: true, lumiere: { ciel: "#dfe4ff", sol: "#5a4a80", force: 1.75, soleil: "#ffd9a0", soleilF: 1.5 },
    piliers: () => [geoDe(), geoDe("#c9d3ea", "#33406e"), geoDe("#ead9b2", "#5b3a1e")],
    fond: () => fusion([pave(1.0, 0.66, 0.6, "#4d3f78", 0, 0, 0, 0.05, "#6a59a0"), boite(1.01, 0.06, 0.62, "#e4b94f", 0, 0.5, 0), boite(1.01, 0.05, 0.62, "#e4b94f", 0, 0.05, 0)]),
    cote: () => fusion([cyl(0.05, 0.05, 0.62, 8, "#e4b94f", -0.5, 0, 0), cyl(0.17, 0.19, 0.06, 10, "#c79a35", -0.5, 0, 0), boule(0.09, "#f6d06a", -0.5, 0.67, 0, 1, 1, 1, 8)].concat([-0.36, -0.18, 0, 0.18, 0.36].map((x) => boite(0.2, 0.09, 0.09, "#8f3f74", x, 0.34 + 1.1 * x * x, 0)))),
    devant: () => fusion([pave(1.0, 0.14, 0.7, "#4d3f78", 0, 0, 0, 0.04, "#6a59a0"), boite(1.01, 0.03, 0.72, "#e4b94f", 0, 0.05, 0)]),
    fondLoin: "facade",
    blocs: () => [geoJetons(), geoCartes(), geoLingots()], debris: [["#3f9c78", "#f3ecdc", "#5a6fd0"], ["#fbf8f0", "#7a4fa3", "#e4b94f"], ["#f6d06a", "#d9a531", "#fff3c4"]],
    chute: () => geoDe("#5b3b6e", "#e4b94f"), poussiere: "#a9b4e6",
    objets: (W, H) => [["lampadaire", -2.2, 1.6, 0], ["voiture_cabriolet", -3, 4.6, 0.4], ["jardiniere", -2, H * 0.72, 1.57], ["lampadaire", W + 2.2, 1.6, 3.14], ["buisson_fleuri", W + 2.4, 4, 0], ["banc", W + 2.3, 6.4, -1.57]]
  },
  eglise: {
    dehors: ["#a9c08a", "#94ad76", "#bdd09f"], lumiere: { ciel: "#fffaf2", sol: "#b3ab92", force: 1.7, soleil: "#fff0cf", soleilF: 2.0 },
    piliers: () => [geoHaie(), geoHaie(), geoVasque()],
    fond: () => muret("#cfc3aa", "#e6dcc6", 0.6, "#b3a68b"), cote: () => muret("#cfc3aa", "#e6dcc6", 0.56, "#b3a68b"),
    devant: () => fusion([pave(1.0, 0.16, 0.5, "#6d9c62", 0, 0, 0, 0.05, "#8bb67b")].concat([-0.35, -0.1, 0.16, 0.4].map((x, k) => boule(0.085, ["#fdf6f2", "#f6c9d3", "#fbe7b8"][k % 3], x, 0.2, 0.1 * (k % 2), 1, 0.8, 1, 6)))),
    fondLoin: "parvis",
    blocs: () => [geoCadeau("#bcd4e8", "#f7f2e7"), geoCadeau("#f1cdd6", "#d9a94a"), geoGateau()], debris: [["#bcd4e8", "#f7f2e7", "#ffffff"], ["#f1cdd6", "#d9a94a", "#ffffff"], ["#fbf3e6", "#ef9fb4", "#ffffff"]],
    chute: () => geoChute("#a89d85", "#c9bfa8", "#8d826b"), poussiere: "#efe7d6",
    objets: (W, H) => [["voiture_fleurie", -2.8, 3, 0.35], ["buisson_fleuri", -2.4, 6.4], ["banc", -2.3, H * 0.78, 1.57], ["arbre_pommier", W + 3.2, 1.6, 0, 0.75], ["banc", W + 2.3, 4.2, -1.57], ["buisson_fleuri", W + 2.4, 6.6], ["massif", W + 2.6, H * 0.8, 0, 0.8]]
  }
};
export const varianteBloc = (i, lieu) => { const h = hache(i * 7 + 3), a = lieu === "plage" || !lieu ? 0.84 : 0.55; return h < a ? 0 : h < a + (1 - a) / 2 ? 1 : 2; };

/* ---------- mer et fonds ---------- */
function mer(groupe, ajoute, aDisposer, W, H, devant) {
  const tm = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#2b9dcb"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 3;
    for (let k = 0; k < 24; k++) { const x = Math.random() * w, y = Math.random() * h, l = 10 + Math.random() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5, x + l, y); g.stroke(); }
  }, [16, 8]);
  const te = canvasTex(256, 64, (g, w, h) => {
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * w, h * 0.35 + Math.random() * h * 0.4, 3 + Math.random() * 9, 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(0, h * 0.42, w, h * 0.16);
  }, [30, 1]);
  aDisposer.push(tm, te);
  const sens = devant ? 1 : -1, bord = devant ? H + 1.2 : -1.0;
  const plan = (l, p, mat, y, z) => { const m = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(l, p), mat)); m.rotation.x = -Math.PI / 2; m.position.set(W / 2, y, z); return m; };
  const mm = new THREE.MeshBasicMaterial({ map: tm }), mh = new THREE.MeshBasicMaterial({ color: devant ? "#a3977f" : "#cfae74" }), me = new THREE.MeshBasicMaterial({ map: te, transparent: true, depthWrite: false }); aDisposer.push(mm, mh, me);
  plan(160, 1.2, mh, -0.02, bord - sens * 0.5); plan(160, 80, mm, -0.03, bord + sens * 40);
  const ec = plan(160, 1.4, me, -0.01, bord);
  return (t) => { tm.offset.set(t * 0.01, t * 0.02); te.offset.x = t * 0.015; ec.position.z = bord + Math.sin(t * 0.8) * 0.2; };
}
const FONDS = {
  /* falaise à strates derrière l'arène */
  falaise(W) {
    const l = [];
    for (let x = -14; x < W + 14; x += 1.7) for (let k = 0; k < 3; k++) {
      const h = 1.1 + k * 0.75 + hache(x * 7 + k * 31 | 0) * 0.5, c = ["#b7a787", "#cdbf9f", "#a8926c"][k];
      l.push(peindre(new THREE.CylinderGeometry(0.9, 1.25, h, 6), (a, y, z, ny) => new THREE.Color(ny > 0.7 ? (k === 2 ? "#8ba064" : "#d9ccb0") : c).multiplyScalar(0.86 + 0.24 * hache(Math.round(y * 5) + k * 3))).rotateY(x).translate(x + hache(x * 3 | 0), h / 2, -2.2 - k * 1.1));
    }
    return { fixe: fusion(l) };
  },
  /* maisons basses et guirlande de fanions derrière les étals */
  maisons(W) {
    const l = [], murs = ["#e9dcc5", "#d9c3a5", "#efe6d6", "#cfd6d2"], toits = ["#8c6455", "#6f7478", "#9a7355"];
    for (let x = -12, k = 0; x < W + 12; k++) { const w = 3 + hache(k) * 1.6, h = 1.5 + hache(k + 9) * 0.5, m = murs[k % 4];
      l.push(boite(w - 0.05, h, 2, m, x + w / 2, 0, -3), peindre(geoToit(w + 0.1, 2.4, 0.9), toits[k % 3]).translate(x + w / 2, h, -3));
      for (let f = 0; f < 3; f++) l.push(boite(0.42, 0.62, 0.05, f === 1 ? "#6b7f8e" : "#7fa3b8", x + w * (0.22 + 0.28 * f), f === 1 ? 0.05 : 0.6, -1.99), boite(0.5, 0.07, 0.08, "#ffffff", x + w * (0.22 + 0.28 * f), f === 1 ? 0.68 : 0.53, -1.98));
      x += w; }
    const cou = ["#e8a13c", "#4f9a77", "#5487bd", "#e07a9a", "#f4e3b0"];
    for (let x = -4, k = 0; x < W + 4; x += 0.5, k++) l.push(peindre(new THREE.ConeGeometry(0.17, 0.34, 3).rotateX(Math.PI), cou[k % 5]).translate(x, 1.72 - 0.22 * Math.abs(Math.sin(x * 0.45)), -0.95));
    return { fixe: fusion(l), sansOmbre: true };
  },
  /* façade Art déco : pilastres dorés, ampoules qui courent */
  facade(W) {
    const l = [boite(W + 24, 1.7, 0.6, "#3a3264", W / 2, 0, -2), boite(W + 24, 0.12, 0.7, "#e4b94f", W / 2, 1.62, -2)], amp = [];
    for (let x = -10.5; x < W + 11; x += 3) { l.push(boite(0.36, 1.95, 0.8, "#54478a", x, 0, -1.9), boite(0.1, 1.95, 0.84, "#e4b94f", x, 0, -1.9), boite(1.5, 1.05, 0.62, "#251f45", x + 1.5, 0.2, -1.98), boite(1.3, 0.85, 0.64, "#f3c873", x + 1.5, 0.3, -1.98)); }
    for (let x = -8; x < W + 8; x += 0.5) amp.push([x, 1.5, -1.62]);
    return { fixe: fusion(l), ampoules: amp };
  },
  /* pan de mur de l'église et clocheton où la cloche se balance */
  parvis(W) {
    const c = W / 2, p = "#d8cdb6", s = "#bfb298", l = [boite(W * 0.62, 1.15, 0.8, p, c, 0, -2.1), boite(W * 0.62 + 0.2, 0.14, 0.95, "#e9e0cd", c, 1.1, -2.1)];
    for (let x = c - W * 0.29; x <= c + W * 0.29; x += 1.7) if (x - c > 1.6) l.push(boite(0.62, 0.72, 0.1, "#6d83a5", x, 0.22, -1.7), cyl(0.31, 0.31, 0.1, 12, "#8b9fc0").rotateX(Math.PI / 2).translate(x, 0.94, -1.65), boite(0.05, 0.9, 0.12, "#efe7d6", x, 0.22, -1.69));
    for (const q of [-1, 1]) l.push(boite(0.42, 1.72, 0.62, p, c + q * 0.95, 0, -1.15), boite(0.52, 0.12, 0.72, "#e9e0cd", c + q * 0.95, 1.36, -1.15));
    l.push(peindre(geoToit(0.95, 2.7, 0.5).rotateY(Math.PI / 2), "#7d8794").translate(c, 1.86, -1.15), boite(2.42, 0.2, 0.66, s, c, 1.7, -1.15));
    return { fixe: fusion(l), cloche: [c, 1.68, -1.1], banderole: [c - W * 0.15 - 0.6, 0.6, -1.55, Math.min(5, W * 0.3 - 1.3)] };
  }
};
function geoCloche() {
  const pr = [[0, 0], [0.1, 0], [0.17, -0.08], [0.21, -0.3], [0.27, -0.5], [0.4, -0.66], [0.42, -0.74]].map(([r, y]) => new THREE.Vector2(r, y));
  return fusion([peindre(new THREE.LatheGeometry(pr, 16), "#d9a531"), peindre(new THREE.TorusGeometry(0.4, 0.035, 5, 18).rotateX(Math.PI / 2), "#f6d06a").translate(0, -0.7, 0), boule(0.1, "#8d6a24", 0, -0.8, 0)]);
}

export function construireDecor(s, calque = 0) {
  const { W, H } = s, lieu = THEMES[s.lieu] ? s.lieu : "plage", T = THEMES[lieu], groupe = new THREE.Group(), aDisposer = [], anims = [];
  const ajoute = (o) => { o.layers.set(calque); groupe.add(o); return o; };
  const matiere = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); aDisposer.push(matiere);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const fixe = (geo) => { const m = ajoute(new THREE.Mesh(geo, matiere)); m.receiveShadow = m.castShadow = true; return m; };

  /* sol de l'arène et alentours */
  const ts = SOLS[lieu](); ts.wrapS = ts.wrapT = THREE.RepeatWrapping; ts.repeat.set(W / 2, H / 2); aDisposer.push(ts);
  const ms = new THREE.MeshLambertMaterial({ map: ts }); aDisposer.push(ms);
  const sol = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(W, H), ms)); sol.rotation.x = -Math.PI / 2; sol.position.set(W / 2, 0, H / 2); sol.receiveShadow = true;
  const [c0, ...cg] = T.dehors, td = canvasTex(128, 128, (g, w, h) => { g.fillStyle = c0; g.fillRect(0, 0, w, h); grain(g, w, h, cg, 900, 3); }, [60, 60]), md = new THREE.MeshLambertMaterial({ map: td }); aDisposer.push(td, md);
  const dehors = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(180, 180), md)); dehors.rotation.x = -Math.PI / 2; dehors.position.set(W / 2, -0.05, H / 2); dehors.receiveShadow = true;
  if (T.mer) anims.push(mer(groupe, ajoute, aDisposer, W, H, T.mer === "devant"));

  /* murs : piliers à l'intérieur, mur du fond, côtés, bordure basse devant */
  const lots = new Map(), poser = (cle, geo, x, z, ry, e = 1, ey = e) => { if (!lots.has(cle)) lots.set(cle, { geo, l: [] }); lots.get(cle).l.push(m4.compose(v.set(x, 0, z), q.setFromAxisAngle(Y, ry), sc.set(e, ey, e)).clone()); };
  const piliers = T.piliers(), gFond = T.fond && T.fond(), gCote = T.cote(), gDevant = T.devant(), roche = lieu === "falaises", vasque = lieu === "casino" || roche;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, h = hache(i); if (s.cases[i] !== MUR) continue;
    if (y === H - 1) poser("devant", gDevant, x + 0.5, y + 0.5, roche ? h * 0.6 : 0);
    else if (y > 0 && (x === 0 || x === W - 1)) poser("cote", gCote, x + 0.5, y + 0.5, Math.PI / 2 * (x ? -1 : 1) + (roche ? h : 0));
    else if (y === 0 && gFond) poser("fond", gFond, x + 0.5, 0.5, 0);
    else { const k = Math.floor(hache(i * 3 + 1) * piliers.length); poser("pilier" + k, piliers[k], x + 0.5, y + 0.5, vasque ? Math.floor(h * 4) * Math.PI / 2 : 0, 1, roche ? 0.9 + 0.25 * h : 1); }
  }
  for (const { geo, l } of lots.values()) { const im = ajoute(new THREE.InstancedMesh(geo, matiere, l.length)); l.forEach((m, k) => im.setMatrixAt(k, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; }

  /* fond lointain, cloche, ampoules */
  let cloche = null;
  if (T.fondLoin) {
    const f = FONDS[T.fondLoin](W, H); fixe(f.fixe).castShadow = !f.sansOmbre;
    if (f.cloche) { cloche = new THREE.Group(); cloche.position.set(...f.cloche); const m = new THREE.Mesh(geoCloche(), matiere); m.layers.set(calque); cloche.add(m); groupe.add(cloche); }
    if (f.banderole) { // clin d'œil privé : les prénoms viennent du .env (commun/mariage.js) ; sans lui, un message neutre
      const [bx, by, bz, bl] = f.banderole, M = globalThis.VILLERS_MARIAGE, texte = M && M.actif ? "\u2665 " + M.couple() + " \u2665" : "\u2665 Vive la f\u00eate \u2665";
      const tb = canvasTex(1024, 160, (g, w, h) => { g.fillStyle = "#fffaf3"; g.beginPath(); g.roundRect(4, 14, w - 8, h - 28, 24); g.fill(); g.lineWidth = 8; g.strokeStyle = "#d9a94a"; g.stroke(); g.fillStyle = "#a8435f"; g.font = "900 88px Nunito, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(texte, w / 2, h / 2 + 4, w - 60); });
      const mb = new THREE.MeshBasicMaterial({ map: tb, transparent: true }), b = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(bl, bl * 0.156), mb)); aDisposer.push(tb, mb); b.position.set(bx, by, bz); b.rotation.x = -0.35;
    }
    if (f.ampoules) {
      const ma = new THREE.MeshBasicMaterial({ color: "#ffffff" }), im = ajoute(new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 8, 6), ma, f.ampoules.length)), ca = new THREE.Color(); aDisposer.push(ma);
      f.ampoules.forEach(([x, y, z], k) => { im.setMatrixAt(k, m4.makeTranslation(x, y, z)); im.setColorAt(k, ca.set("#ffd98a")); });
      anims.push((t) => { f.ampoules.forEach((_, k) => im.setColorAt(k, ca.set("#ffd98a").multiplyScalar((k + Math.floor(t * 6)) % 4 ? 0.45 : 1.25))); im.instanceColor.needsUpdate = true; });
    }
  }
  /* modèles du catalogue commun, chargés après coup */
  let libere = false;
  import("../commun/modeles/catalogue.js").then(async (cat) => {
    cat.allumer(T.nuit ? 1 : 0);
    for (const [id, x, z, ry = 0, e = 1] of T.objets(W, H)) {
      const o = await cat.cloner(id); if (libere) return;
      o.traverse((m) => { m.layers.set(calque); if (m.isMesh) { m.geometry.userData.partage = true; m.material.userData.partage = true; m.castShadow = false; } });
      o.position.set(x, T.mer === "fond" && z < -1 ? -0.12 : 0, z); o.rotation.y = ry; o.scale.setScalar(e); groupe.add(o);
      if (T.mer === "fond" && z < -1) anims.push((t) => { o.rotation.z = Math.sin(t * 1.3 + x) * 0.07; o.position.y = -0.14 + Math.sin(t * 1.7 + x) * 0.05; });
    }
  }).catch(() => { /* catalogue absent : l'arène suffit */ });

  /* blocs destructibles (une InstancedMesh par variante) et bloc de mort subite */
  const instances = (g) => { const im = ajoute(new THREE.InstancedMesh(g, matiere, W * H)); im.count = 0; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im; };
  const blocs = T.blocs().map(instances), chutes = instances(T.chute());

  return {
    groupe, blocs, chutes, cloche, debris: T.debris, poussiere: T.poussiere, lumiere: T.lumiere, nuit: !!T.nuit, lieu,
    maj(t) { for (const f of anims) f(t); },
    dispose() { libere = true; groupe.traverse((o) => { if (o.geometry && !o.geometry.userData.partage) o.geometry.dispose(); }); aDisposer.forEach((x) => x.dispose()); }
  };
}
