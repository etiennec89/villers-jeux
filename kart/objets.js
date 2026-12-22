/* Objets de course en 3D : tout vient de la plage et de la table normandes. Chaque objet est fondu en une ou deux géométries
   gardées en mémoire (une matière commune à couleurs de sommets) : un appel de dessin par objet, rien à recréer pendant la course.
     objMesh(type)            un exemplaire (Group), origine au sol
     geoSeau(), geoGarniture(), geoCoquillage()   pour les lots dessinés en une fois (jeu.js : lots)
     voile(couleur)           la voile du char à voile, posée sur le kart pendant le pilote automatique */
import * as THREE from "./vendor/three.module.min.js";
import { assembler } from "./fusion.js";

const M4 = THREE.Matrix4, V3 = THREE.Vector3, Q = new THREE.Quaternion(), E = new THREE.Euler(), PI = Math.PI;
const pose = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new M4().compose(new V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)).clone(), new V3(sx, sy, sz));
const cyl = (a, b, h, n = 14, o = false) => new THREE.CylinderGeometry(a, b, h, n, 1, o), boule = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), bloc = (x, y, z) => new THREE.BoxGeometry(x, y, z), tore = (r, t, a = 6, b = 16, arc = PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
let MAT = null;
const garde = (m) => { m.userData.keep = true; return m; };
const mats = () => MAT || (MAT = {
  mat: garde(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color("#2a2620") })),
  deux: garde(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: new THREE.Color("#3a3a3a") })),
  onde: garde(new THREE.MeshBasicMaterial({ color: "#d9f3ff", transparent: true, opacity: 0.8, depthWrite: false })),
  boum: garde(new THREE.MeshBasicMaterial({ color: "#ffb45c", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })),
});
/* surface définie par une fonction (u, v) → [x, y, z, couleur], en grille */
function surface(nu, nv, f) {
  const p = [], c = [], ix = [], C = new THREE.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [x, y, z, k] = f(i / nu, j / nv); p.push(x, y, z); C.set(k); c.push(C.r, C.g, C.b); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const mele = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t))).getHexString();
const pomme = (r, y, c) => [[boule(r, 12, 9), pose(0, y, 0, 0, 0, 0, 1, 0.92, 1), c], [cyl(0.05 * r, 0.07 * r, 0.5 * r, 5), pose(0, y + r * 1.05, 0, 0, 0, 0.25), "#5a3a1c"], [boule(0.3 * r, 6, 4), pose(0.3 * r, y + r * 1.08, 0, 0, 0, 0.4, 1.3, 0.3, 0.7), "#5fae3f"]];
const FAIRE = {
  camembert: () => { const L = [[boule(1.25, 14, 6), pose(0.15, 0.03, 0, 0, 0, 0, 1.15, 0.09, 1), "#ffd968"], [boule(0.55, 10, 5), pose(1.35, 0.03, 0.6, 0, 0, 0, 1, 0.12, 0.8), "#ffd968"], [boule(0.4, 8, 5), pose(1.1, 0.03, -0.9, 0, 0, 0, 1, 0.14, 1), "#ffd968"]];
    L.push([new THREE.CylinderGeometry(1, 1.02, 0.62, 22, 1, false, 0.95, PI * 2 - 1.05), pose(0, 0.36, 0), "#fff4d6"]); // le tour, avec une part en moins
    [0.95, -0.1].forEach((a) => L.push([bloc(0.03, 0.54, 0.98), pose(Math.sin(a) * 0.49, 0.36, Math.cos(a) * 0.49, 0, a, 0), "#ffdf7a"])); for (let i = 0; i < 5; i++) L.push([boule(0.1, 6, 4), pose(Math.cos(i * 1.7 + 2) * 0.6, 0.68, Math.sin(i * 1.7 + 2) * 0.6, 0, 0, 0, 1.6, 0.25, 1.2), "#dccb98"]); return L; },
  petanque: () => { const L = [[boule(0.85, 18, 12), pose(0, 0.85, 0), "#c3cfda"]]; [0, 0.42, -0.42].forEach((x) => L.push([tore(Math.sqrt(0.7225 - x * x) + 0.005, 0.035, 5, 22), pose(0, 0.85, x), "#6d7f90"])); [0.5, -0.5].forEach((a) => L.push([tore(0.855, 0.03, 5, 22), pose(0, 0.85, 0, 0, PI / 2 + a, 0), "#6d7f90"])); return L; },
  mouette: () => [[boule(0.6, 12, 9), pose(0, 0.9, 0, 0, 0, 0.1, 1.45, 0.85, 0.85), "#ffffff"], [boule(0.38, 10, 8), pose(0.85, 1.25, 0), "#ffffff"], [new THREE.ConeGeometry(0.13, 0.5, 7), pose(1.4, 1.2, 0, 0, 0, -PI / 2 - 0.1), "#ffb01f"], [boule(0.08, 6, 5), pose(1.1, 1.36, 0.26), "#17324f"], [boule(0.08, 6, 5), pose(1.1, 1.36, -0.26), "#17324f"], [bloc(0.6, 0.07, 0.5), pose(-1, 0.95, 0, 0, 0, 0.15), "#c8d4df"], [bloc(0.3, 0.06, 0.52), pose(-1.3, 0.92, 0, 0, 0, 0.15), "#2b3a4a"]],
  aile: () => [[boule(1, 8, 5), pose(0, 0, 0.75, 0, 0, 0, 0.42, 0.06, 0.85), "#c3d0dc"], [boule(1, 6, 4), pose(-0.12, 0, 1.55, 0, 0.25, 0, 0.24, 0.05, 0.36), "#2b3a4a"]],
  mascaret: () => { // une vague qui déferle vers l'avant, avec son écume
    const prof = [[-3.6, 0], [-2.6, 0.45], [-1.6, 1.3], [-0.7, 2.35], [0.35, 2.95], [1.25, 2.75], [1.6, 2.15], [1.2, 1.85], [0.6, 1.9], [0.35, 1.35], [0.6, 0.6], [1.3, 0]];
    const L = [[surface(11, 10, (u, v) => { const [x, y] = prof[Math.round(u * 11)], w = v * 2 - 1, h = 1 - 0.55 * w * w * w * w; return [x * (0.7 + 0.3 * h) + 0.25 * Math.sin(v * 9), y * h, w * 3.4, u > 0.42 && u < 0.68 ? "#f4fcff" : mele("#1f7fc0", "#8fe0f4", y / 3)]; }), null, "#ffffff"]];
    for (let i = 0; i < 9; i++) { const w = i / 4 - 1; L.push([boule(0.42 + 0.14 * (i % 3), 7, 5), pose(1.35 - 0.6 * w * w, 2.5 - 1.1 * w * w * w * w, w * 3.1), "#ffffff"], [boule(0.34, 6, 4), pose(1.5, 0.12, w * 3.1 + 0.3, 0, 0, 0, 1.5, 0.6, 1), "#eafaff"]); } return L; },
  cocotte: () => [[cyl(1, 0.92, 1.1, 20), pose(0, 0.62, 0), "#e8472f"], [cyl(1.05, 1.05, 0.14, 20), pose(0, 1.2, 0), "#f3f6f9"], [new THREE.SphereGeometry(1, 18, 5, 0, PI * 2, 0, PI / 2), pose(0, 1.25, 0, 0, 0, 0, 1, 0.38, 1), "#d5dee7"], [cyl(0.15, 0.15, 0.28, 8), pose(0, 1.74, 0), "#22303f"], [cyl(0.24, 0.24, 0.09, 10), pose(0, 1.88, 0), "#22303f"], ...[-1, 1].flatMap((s) => [[bloc(0.34, 0.16, 0.6), pose(0, 1.02, s * 1.2), "#22303f"], [cyl(0.05, 0.05, 0.5, 6), pose(0, 1.42, s * 0.98), "#8a97a5"]])],
  cerfvolant: () => { const d = [[1.35, 0], [0, 1], [-1.6, 0], [0, -1]], L = []; const g = new THREE.BufferGeometry(), p = [], c = [], col = ["#ffd23f", "#2fb5c9", "#ffd23f", "#2fb5c9"]; for (let i = 0; i < 4; i++) { const a = d[i], b = d[(i + 1) % 4], k = new THREE.Color(col[i]); p.push(0, 1.22, 0, a[0], 1, a[1], b[0], 1, b[1]); for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); L.push([g, null, "#ffffff"], [bloc(2.9, 0.05, 0.05), pose(-0.1, 1.05, 0), "#8a5425"], [bloc(0.05, 0.05, 2), pose(0, 1.05, 0), "#8a5425"]);
    for (let i = 0; i < 4; i++) L.push([bloc(0.3, 0.04, 0.42), pose(-1.95 - i * 0.45, 1 - 0.05 * i, Math.sin(i * 1.6) * 0.25, 0, i, 0), i % 2 ? "#ffffff" : "#e8472f"]); return L; },
  panier: () => pomme(0.78, 0.78, "#7cc04a"), pomme: () => pomme(0.85, 0.85, "#d8372b"),
  onde: () => [[tore(1, 0.16, 5, 40), pose(0, 0, 0, PI / 2), "#ffffff"], [tore(0.8, 0.07, 4, 40), pose(0, 0, 0, PI / 2), "#ffffff"]],
  boom: () => [[boule(1, 16, 12), null, "#ffffff"]],
};
const GEO = {};
const geo = (t) => GEO[t] || (GEO[t] = (() => { const l = FAIRE[t](), g = assembler(l); g.userData.keep = true; l.forEach((x) => x[0].dispose()); return g; })());
/* boîtes surprises : des seaux de plage qui flottent, remplis de sable ; la cuve prend la couleur du lot */
FAIRE.seau = () => [[cyl(1.02, 0.76, 1.55, 16), pose(0, 0, 0), "#ffffff"], [tore(1.03, 0.1, 5, 18), pose(0, 0.78, 0, PI / 2), "#ffffff"]];
FAIRE.garniture = () => { const L = [[new THREE.SphereGeometry(0.96, 14, 5, 0, PI * 2, 0, PI / 2), pose(0, 0.74, 0, 0, 0, 0, 1, 0.42, 1), "#f6dc9a"], [cyl(0.945, 0.845, 0.56, 16, true), pose(0, 0.02, 0, 0, 0, 0, 1.012, 1, 1.012), "#ffffff"], [tore(1.02, 0.055, 4, 14, PI), pose(0, 0.78, 0, 0.5, 0, 0), "#fff6e2"], [cyl(0.03, 0.03, 1.2, 5), pose(0.15, 1.6, 0), "#8a5425"], [bloc(0.62, 0.42, 0.04), pose(0.47, 1.98, 0), "#2fb5c9"], [boule(0.2, 7, 5), pose(-0.45, 1.12, 0.3, 0, 0, 0, 1, 0.7, 1), "#ff9f8a"]];
  for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5, s = new THREE.Shape(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 0.12 : 0.27, b = j * PI / 5 + PI / 2; s[j ? "lineTo" : "moveTo"](Math.cos(b) * r, Math.sin(b) * r); } L.push([new THREE.ShapeGeometry(s), pose(Math.sin(a) * 0.93, 0.02, Math.cos(a) * 0.93, 0, a, 0).multiply(pose(0, 0, 0, 0.166)), "#ffb52e"]); } return L; };
FAIRE.perce = () => [[cyl(1.02, 0.76, 1.55, 18), pose(0, 0.8, 0), "#7d62b5"], [tore(1.03, 0.1, 6, 22), pose(0, 1.58, 0, PI / 2), "#9c86cc"], [new THREE.SphereGeometry(0.96, 14, 6, 0, PI * 2, 0, PI / 2), pose(0, 1.54, 0, 0, 0, 0, 1, 0.3, 1), "#5e8ea6"], [tore(1.02, 0.055, 5, 18, PI), pose(0, 1.58, 0, 1.3, 0, 0), "#fff6e2"], ...[0.4, 2.5, 4.6].flatMap((a) => [[boule(0.17, 7, 5), pose(Math.cos(a) * 0.86, 0.75, Math.sin(a) * 0.86), "#1c1530"], [cyl(0.05, 0.12, 0.75, 6), pose(Math.cos(a) * 0.96, 0.36, Math.sin(a) * 0.96), "#8fdcf5"], [boule(0.34, 8, 4), pose(Math.cos(a) * 1.05, 0.03, Math.sin(a) * 1.05, 0, 0, 0, 1, 0.12, 1), "#8fdcf5"]])];
/* pièces : des coquilles Saint-Jacques dorées, bombées des deux côtés, à côtes */
FAIRE.coquillage = () => { const n = 18, face = (s) => surface(n, 4, (u, v) => { const a = (u - 0.5) * 2.5, cote = Math.cos(u * n * PI / 1.5), r = 0.12 + v * (0.86 + 0.05 * cote); return [Math.sin(a) * r, -0.55 + Math.cos(a) * r * 1.12, s * (0.26 * Math.sin(Math.min(1, v * 1.02) * PI) + 0.03 * cote * v), mele(cote > 0 ? "#ffe9a8" : "#ffb52e", "#ff8f3a", 0.75 - v)]; }); return [[face(1), null, "#ffffff"], [face(-1), null, "#ffffff"], [bloc(0.62, 0.2, 0.2), pose(0, -0.56, 0), "#ff9a3a"]]; };
export const geoSeau = () => geo("seau"), geoGarniture = () => geo("garniture"), geoCoquillage = () => geo("coquillage"), matObjets = () => mats();
export function objMesh(type) {
  const g = new THREE.Group(), m = mats(); if (type === "seau") type = "perce";
  if (type === "onde") { g.add(new THREE.Mesh(geo("onde"), m.onde.clone())); g.children[0].material.userData.keep = false; return g; }
  if (type === "boom") { g.add(new THREE.Mesh(geo("boom"), m.boum.clone())); g.children[0].material.userData.keep = false; return g; }
  if (!FAIRE[type]) return g;
  const x = new THREE.Mesh(geo(type), type === "cerfvolant" || type === "mascaret" ? m.deux : m.mat); g.add(x);
  if (type === "mouette") [1, -1].forEach((s) => { const a = new THREE.Mesh(geo("aile"), m.mat); a.position.set(0.05, 1.15, s * 0.3); a.scale.z = s; a.name = "aile"; a.userData.cote = s; g.add(a); });
  if (type === "cocotte") { const v = new THREE.Mesh(geo("boom"), m.vapeur || (m.vapeur = garde(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75, depthWrite: false })))); v.position.y = 2.3; v.scale.set(0.3, 0.5, 0.3); v.name = "vapeur"; g.add(v); }
  return g;
}
/* voile du char : un mât, une grande voile bombée aux couleurs du pilote et un foc blanc */
export function voile(couleur) {
  const bombe = (c1, c2, x0, x1, h, creux) => surface(6, 6, (u, v) => { const l = (1 - v) * (x1 - x0); return [x0 + u * l, 0.4 + v * h, creux * Math.sin(u * PI) * (1 - v * 0.6), Math.floor(v * 6 + 0.01) % 2 ? c2 : c1]; });
  const c = "#" + new THREE.Color(couleur).getHexString(), l = [[bombe(c, "#ffffff", -0.1, -2.9, 4.6, 0.5), null, "#ffffff"], [bombe("#ffffff", "#eef4fa", 0.1, 1.9, 3.7, 0.35), null, "#ffffff"], [cyl(0.06, 0.09, 5.4, 7), pose(0, 2.6, 0), "#8a5425"], [cyl(0.05, 0.05, 3, 6), pose(-1.45, 0.4, 0, 0, 0, PI / 2), "#8a5425"], [bloc(0.7, 0.35, 0.03), pose(-0.4, 5.25, 0), "#e8472f"]];
  const g = new THREE.Group(), x = new THREE.Mesh(assembler(l), mats().deux); l.forEach((q) => q[0].dispose()); x.castShadow = false; g.add(x); return g;
}
