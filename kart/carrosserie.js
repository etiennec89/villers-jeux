/* Carrosseries et roues des karts : des coques rondes tendues sur des sections (comme les couples d'un bateau), des ailes au-dessus
   des roues, des pneus arrondis. Le vernis est un petit ajout au shader : reflet du ciel et du soleil sur les couleurs claires.
     carrosserie(type, B)          pose les pièces dans B.body ; rend { siege: [x, y], volant: [x, y] | null }
     garnirRoues(B, W, places)     ailes de roue, une fois la taille des roues connue
     roue(arriere, type, couleur)  roue complète (Group qui tourne autour de Z)
     vernir(matiere)               à appliquer après articuler()
     finesse(q)                    1 = normal ; 0,5 = même kart avec deux à trois fois moins de facettes, pour le voir de loin */
import * as THREE from "./vendor/three.module.min.js";
const PI = Math.PI, V3 = THREE.Vector3, lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
let FIN = 1; export const finesse = (q) => { FIN = q; }; const q = (n, min = 4) => Math.max(min, Math.round(n * FIN));
const blanc = "#f7f3ea", nuit = "#23262e", chrome = "#d7dee6";

/* tube tendu sur des sections [x, y, demi-largeur, demi-hauteur, carrure] ; couleur(i, j) facultative, par facette (couleurs nettes) */
function coque(sec, opt = {}) {
  const N = q(opt.n || 14, 3), A = q((opt.a || 18) / 2, 4) * 2, p = [], ix = [], P = (k, u) => { const n = sec.length - 1, t = u * n, i = Math.min(n - 1, Math.floor(t)), f = t - i, q = (j) => sec[Math.max(0, Math.min(n, j))][k], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return k > 3 ? b + (c - b) * f : 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
  const po = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), 2 / e);
  for (let i = 0; i <= N; i++) { const u = i / N, x = P(0, u), y = P(1, u), w = Math.max(0.01, P(2, u)), h = Math.max(0.01, P(3, u)), e = P(4, u) || 2.4; for (let j = 0; j <= A; j++) { const a = j / A * PI * 2 - PI / 2; p.push(x, y + po(Math.sin(a), e) * h, po(Math.cos(a), e) * w); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * (A + 1), b = a + A, v = new V3().fromBufferAttribute(n, a).add(new V3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } // couture invisible
  if (opt.couleur) { g = g.toNonIndexed(); const c = [], K = new THREE.Color(); for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { K.set(opt.couleur(i / N, j / A)); for (let q = 0; q < 6; q++) c.push(K.r, K.g, K.b); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); }
  return g;
}
export function carrosserie(type, { body, paint, paint2, black, metal, white, col, numero }) {
  const pose = (geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); body.add(o); return o; };
  const boule = (r, m, x, y, z, sx, sy, sz) => pose(new THREE.SphereGeometry(r, q(14, 6), q(10)), m, x, y, z, sx, sy, sz), gel = (r, l, m, x, y, z, sx, sy, sz, rx, ry, rz) => pose(new THREE.CapsuleGeometry(r, l, q(4, 1), q(10)), m, x, y, z, sx, sy, sz, rx, ry, rz);
  const tube = (a, b, r, m) => { const A = new V3(...a), B = new V3(...b), t = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), q(3, 1), q(8)), m); t.position.copy(A).add(B).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); body.add(t); };
  const clair = lam("#fff4c4", { emissive: new THREE.Color("#5a4c20") }), feu = lam("#ff4436", { emissive: new THREE.Color("#5a4c20") });
  const pot = (x, y, z, r = 0.2) => { pose(new THREE.CylinderGeometry(r * 0.8, r * 1.15, 0.75, q(12)), metal, x, y, z, 1, 1, 1, 0, 0, PI / 2 + 0.22); pose(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.05, q(12)), black, x - 0.37, y + 0.085, z, 1, 1, 1, 0, 0, PI / 2 + 0.22); };
  const baquet = (x, y) => { boule(0.72, black, x, y, 0, 0.95, 0.62, 1.05); gel(0.34, 0.5, black, x - 0.5, y + 0.45, 0, 0.75, 1, 1.75); };
  const rond = (x, y, z, rx, ry, r = 0.36) => { pose(new THREE.CylinderGeometry(r, r, 0.03, q(20)), white, x, y, z, 1, 1, 1, rx, 0, ry); pose(new THREE.TorusGeometry(r, 0.035, q(5, 3), q(20)), black, x, y, z, 1, 1, 1, rx + PI / 2, 0, ry); };
  if (type === "bolide") { // monoplace : nez effilé, pontons, grand aileron
    pose(coque([[-2.15, 0.78, 0.2, 0.18, 2.4], [-1.7, 0.85, 0.52, 0.42, 2.6], [-0.7, 0.68, 0.66, 0.4, 2.8], [0.5, 0.68, 0.58, 0.34, 2.8], [1.6, 0.66, 0.42, 0.28, 2.6], [2.6, 0.52, 0.26, 0.17, 2.4], [3.1, 0.46, 0.06, 0.05, 2.2]], { n: 18 }), paint);
    pose(coque([[0.7, 1.0, 0.05, 0.03, 2], [1.1, 1.0, 0.16, 0.03, 3], [1.7, 0.935, 0.16, 0.03, 3], [2.4, 0.76, 0.12, 0.03, 3], [3.0, 0.55, 0.03, 0.02, 2]], { n: 8, a: 8 }), white);
    [-1, 1].forEach((s) => { pose(coque([[-1.15, 0.55, 0.16, 0.12, 2.6], [-0.7, 0.6, 0.34, 0.27, 3], [0.2, 0.6, 0.32, 0.25, 3], [0.75, 0.56, 0.1, 0.1, 2.6]], { n: 9, a: 12 }), paint2, 0.05, 0, s * 0.86); boule(0.17, black, 0.72, 0.6, s * 0.88, 0.5, 0.9, 1); pose(coque([[-0.36, 0, 0.06, 0.34, 3], [0.42, -0.02, 0.05, 0.22, 3]], { n: 3, a: 10 }), paint2, -2.05, 1.68, s * 1.3); boule(0.1, clair, 2.35, 0.66, s * 0.2, 1.3, 0.8, 1); });
    pose(coque([[-0.42, 0.06, 1.28, 0.035, 5], [0, 0, 1.28, 0.08, 5], [0.4, -0.04, 1.28, 0.04, 5]], { n: 6, a: 14 }), paint, -2.05, 1.82); [-0.45, 0.45].forEach((z) => tube([-1.8, 1.0, z], [-2.05, 1.75, z], 0.07, black));
    pose(coque([[-0.3, 0, 1.2, 0.04, 5], [0, 0, 1.24, 0.07, 5], [0.28, 0.02, 1.1, 0.03, 5]], { n: 5, a: 14 }), paint2, 2.72, 0.36); [-1.2, 1.2].forEach((z) => gel(0.09, 0.35, white, 2.7, 0.42, z, 1, 1, 1, 0, 0, PI / 2));
    baquet(-0.55, 0.86); pot(-2.2, 0.82, 0.28, 0.17); pot(-2.2, 0.82, -0.28, 0.17); boule(0.12, feu, -2.12, 1.05, 0, 0.7, 1, 1.6); return { siege: [-0.45, 0.82], volant: [0.5, 1.15] };
  }
  if (type === "buggy") { // buggy des dunes : capot court, arceau derrière le pilote, planche de surf en guise d'aileron
    pose(coque([[-1.75, 0.72, 0.5, 0.2, 3], [-1.2, 0.72, 0.82, 0.36, 3.2], [0.2, 0.7, 0.84, 0.34, 3.2], [1.2, 0.86, 0.72, 0.4, 2.8], [2.0, 0.74, 0.6, 0.36, 2.6], [2.35, 0.66, 0.3, 0.2, 2.4]], { n: 16 }), paint);
    pose(coque([[0.6, 1.16, 0.06, 0.03, 2], [1.1, 1.27, 0.2, 0.04, 3], [1.6, 1.25, 0.2, 0.04, 3], [2.0, 1.12, 0.18, 0.04, 3], [2.3, 0.9, 0.06, 0.03, 2]], { n: 8, a: 8 }), white);
    [-1, 1].forEach((s) => { const z = s * 0.74; tube([-1.15, 1.0, z], [-1.4, 2.15, z * 0.9], 0.09, white); tube([-1.4, 2.15, z * 0.9], [-2.1, 0.9, z], 0.08, white); tube([1.15, 1.1, z], [0.1, 1.42, z * 1.12], 0.07, white); tube([0.1, 1.42, z * 1.12], [-1.2, 1.3, z * 1.12], 0.07, white); boule(0.27, clair, 2.05, 0.92, s * 0.42, 0.6, 1, 1); pose(new THREE.TorusGeometry(0.26, 0.05, 6, 16), metal, 2.12, 0.92, s * 0.42, 1, 1, 1, 0, PI / 2, 0); });
    pose(coque([[-2.3, 0, 0.05, 0.03, 2.2], [-1.6, 0, 0.34, 0.07, 2.4], [0, 0.02, 0.46, 0.08, 2.4], [1.2, 0.06, 0.36, 0.07, 2.4], [2.0, 0.24, 0.03, 0.02, 2.2]], { n: 14, a: 12, couleur: (u, v) => (Math.abs(u - 0.34) < 0.05 || Math.abs(u - 0.62) < 0.04 ? "#ff7a3d" : "#fff1c9") }), lam("#ffffff", { vertexColors: true }), -1.6, 2.28, 0, 0.72, 1, 1, 0, PI / 2, 0);
    gel(0.13, 1.5, metal, 2.42, 0.58, 0, 1, 1, 1, PI / 2); boule(0.55, metal, -1.75, 1.02, 0, 0.9, 0.75, 1.1); [-0.3, 0, 0.3].forEach((z) => pose(new THREE.CylinderGeometry(0.1, 0.13, 0.36, 8), black, -1.75, 1.46, z)); baquet(-0.55, 0.95); pot(-2.25, 0.86, 0.36); pot(-2.25, 0.86, -0.36); return { siege: [-0.45, 0.95], volant: [0.55, 1.25] };
  }
  if (type === "savon") { // caisse à savon : une petite barque de planches, avec son numéro peint
    const bois = ["#d9a05c", "#c98a48", "#e2ae6c", "#bf7f40"];
    pose(coque([[-2.12, 0.86, 0.04, 0.04, 3], [-2.0, 0.84, 0.6, 0.4, 4], [-1.6, 0.8, 0.82, 0.46, 4.5], [0, 0.72, 0.92, 0.42, 4.5], [1.4, 0.78, 0.74, 0.44, 4], [2.3, 0.9, 0.34, 0.4, 3], [2.62, 1.0, 0.05, 0.32, 2.6]], { n: 16, a: 24, couleur: (u, v) => bois[Math.floor(v * 24 / 2) % 4] }), lam("#ffffff", { vertexColors: true }));
    [-1, 1].forEach((s) => { const L = [[-2.0, 1.2, 0.5], [-1.4, 1.22, 0.84], [0, 1.12, 0.93], [1.4, 1.2, 0.72], [2.3, 1.28, 0.32], [2.66, 1.32, 0.02]]; for (let i = 0; i < 5; i++) tube([L[i][0], L[i][1], s * L[i][2]], [L[i + 1][0], L[i + 1][1], s * L[i + 1][2]], 0.085, paint); rond(0.35, 0.78, s * 0.93, PI / 2, 0, 0.34); });
    if (numero) { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#17324f"; x.font = "900 52px Arial Black, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(numero, 32, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = lam("#ffffff", { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }); [-1, 1].forEach((s) => pose(new THREE.PlaneGeometry(0.52, 0.52), m, 0.35, 0.78, s * 0.955, 1, 1, 1, 0, s > 0 ? 0 : PI, 0)); }
    gel(0.42, 0.7, paint, -1.62, 1.4, 0, 0.5, 1.05, 1.25, PI / 2); boule(0.25, clair, 2.3, 1.42, 0, 0.8, 1, 1); pose(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 6), metal, 2.28, 1.25, 0); tube([1.35, 1.15, -0.45], [0.6, 1.42, 0.15], 0.04, white); tube([1.35, 1.15, 0.45], [0.6, 1.42, -0.15], 0.04, white);
    pose(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), metal, -1.95, 1.9, 0.42); pose(new THREE.ConeGeometry(0.24, 0.62, 4), paint, -2.27, 2.5, 0.42, 1, 1, 0.12, 0, 0, PI / 2); boule(0.62, black, -0.55, 1.02, 0, 0.95, 0.42, 1.05); return { siege: [-0.45, 1.0], volant: null };
  }
  // classique : petit cabriolet tout rond, bande claire et gros pots chromés
  pose(coque([[-2.15, 0.82, 0.42, 0.24, 2.4], [-1.75, 0.86, 0.86, 0.45, 2.7], [-0.9, 0.7, 0.92, 0.42, 3], [0.3, 0.66, 0.86, 0.38, 3], [1.3, 0.78, 0.8, 0.44, 2.7], [2.2, 0.7, 0.66, 0.38, 2.4], [2.72, 0.6, 0.18, 0.12, 2.2]], { n: 20, a: 20 }), paint);
  pose(coque([[0.65, 1.075, 0.07, 0.03, 2], [1.2, 1.215, 0.24, 0.03, 3], [2.1, 1.105, 0.22, 0.03, 3], [2.62, 0.83, 0.07, 0.03, 2]], { n: 10, a: 8 }), white);
  pose(coque([[-2.12, 1.02, 0.07, 0.03, 2], [-1.9, 1.235, 0.22, 0.03, 3], [-1.5, 1.265, 0.22, 0.03, 3], [-1.2, 1.15, 0.08, 0.03, 2]], { n: 8, a: 8 }), white);
  [-1, 1].forEach((s) => { boule(0.25, clair, 2.28, 0.88, s * 0.42, 0.75, 1, 1); boule(0.15, feu, -2.12, 0.98, s * 0.55, 0.6, 1, 1.2); }); boule(0.3, black, 2.62, 0.58, 0, 0.45, 0.55, 1.5); // sourire de calandre
  gel(0.13, 1.55, metal, 2.72, 0.36, 0, 1, 1, 1, PI / 2); gel(0.12, 1.4, metal, -2.25, 0.5, 0, 1, 1, 1, PI / 2);
  baquet(-0.55, 0.95); pot(-2.3, 0.78, 0.3, 0.19); pot(-2.3, 0.78, -0.3, 0.19);
  pose(coque([[-0.3, 0.06, 1.0, 0.04, 4], [0, 0, 1.05, 0.09, 4], [0.32, -0.05, 0.95, 0.04, 4]], { n: 6, a: 14 }), paint2, -1.98, 1.72); [-0.55, 0.55].forEach((z) => tube([-1.75, 1.2, z], [-1.98, 1.68, z], 0.075, metal));
  return { siege: [-0.45, 0.95], volant: [0.55, 1.25] };
}
/* ailes de roue : un demi-anneau large qui coiffe chaque roue (pas sur les roues nues du bolide avant, ni sur la barque) */
export function garnirRoues(type, places, body, paint) {
  if (type !== "classique" && type !== "buggy") return;
  places.forEach(({ x, y, z, r, w, arriere }) => { const g = new THREE.TorusGeometry(r + 0.17, 0.13, q(6), q(14), PI * 0.78), o = new THREE.Mesh(g, paint); o.position.set(x, y, z); o.rotation.z = PI * (arriere ? 0.14 : 0.08); o.scale.set(1, 1, Math.max(1.5, (w + 0.12) / 0.26)); body.add(o); });
}
const ROUES = { standard: { rf: 0.62, rb: 0.76, wf: 0.52, wb: 0.68, lift: 0 }, monstre: { rf: 0.95, rb: 1.05, wf: 0.8, wb: 0.9, lift: 0.45 }, fines: { rf: 0.64, rb: 0.74, wf: 0.26, wb: 0.32, lift: 0 }, ballon: { rf: 0.68, rb: 0.8, wf: 0.8, wb: 0.95, lift: 0.08 }, bois: { rf: 0.62, rb: 0.74, wf: 0.34, wb: 0.4, lift: 0 } };
export const WHEELDEF = ROUES;
export function roue(arriere, type, col) {
  type = ROUES[type] ? type : "standard"; const D = ROUES[type], r = arriere ? D.rb : D.rf, w = arriere ? D.wb : D.wf, g = new THREE.Group(), K = new THREE.Color(), hexa = "#" + col.getHexString();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const h = w / 2, S = q(20) & ~1, tour = (pts, couleur) => { let t = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), S); t = t.toNonIndexed(); const c = [], n = pts.length - 1; for (let i = 0; i < S; i++) for (let j = 0; j < n; j++) { K.set(couleur(i, j)); for (let q = 0; q < 6; q++) c.push(K.r, K.g, K.b); } t.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return t; };
  const vc = lam("#ffffff", { vertexColors: true });
  if (type === "ballon") { const c1 = "#" + col.clone().lerp(new THREE.Color("#ffffff"), 0.25).getHexString(); add(tour([[0.05, -h], [r * 0.62, -h * 0.86], [r * 0.93, -h * 0.42], [r, 0], [r * 0.93, h * 0.42], [r * 0.62, h * 0.86], [0.05, h]], (i) => (Math.floor(i / 4) % 2 ? "#ffffff" : c1)), vc, 0, 0, 0, PI / 2); [-1, 1].forEach((s) => add(new THREE.SphereGeometry(r * 0.16, 8, 6), lam("#ffffff"), 0, 0, s * h)); return g; }
  const p = [[r * 0.55, -h * 0.8], [r * 0.66, -h], [r * 0.8, -h], [r * 0.94, -h * 0.8], [r, -h * 0.45], [r, h * 0.45], [r * 0.94, h * 0.8], [r * 0.8, h], [r * 0.66, h], [r * 0.55, h * 0.8]];
  const bois = type === "bois", cote = type === "monstre" ? nuit : type === "fines" ? "#ffd23f" : hexa;
  add(tour(p, (i, j) => (bois ? (j === 4 ? "#4a3a30" : i % 6 < 1 ? "#8a5a30" : "#c98a4b") : j === 4 ? (i % 2 ? "#26262d" : type === "monstre" ? "#4a4a55" : "#373740") : j === 1 || j === 7 ? cote : nuit)), vc, 0, 0, 0, PI / 2);
  add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 0.72, q(16)), lam(bois ? "#7a4f2a" : "#30343d"), 0, 0, 0, PI / 2);
  const jante = lam(bois ? "#e2ae6c" : type === "monstre" ? hexa : chrome), n = bois ? 6 : 5;
  [-1, 1].forEach((s) => { for (let k = 0; k < n; k++) { const a = k / n * PI * 2, b = add(new THREE.BoxGeometry(r * 0.52, r * (bois ? 0.13 : 0.2), 0.06), jante, Math.cos(a) * r * 0.31, Math.sin(a) * r * 0.31, s * h * 0.78); b.rotation.z = a; } add(new THREE.SphereGeometry(r * 0.19, q(8), q(5, 3)), lam(bois ? "#8a5a30" : "#ffd23f"), 0, 0, s * h * 0.8).scale.z = 0.7; });
  return g;
}
/* vernis : reflet du ciel au ras des surfaces et éclat du soleil ; les noirs (pneus, siège) restent mats */
export function vernir(m) {
  if (!m.isMeshLambertMaterial || m.map) return m;
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
    #if defined( USE_COLOR ) && ( NUM_DIR_LIGHTS > 0 )
    { vec3 vv = normalize(vViewPosition), rr = reflect(-vv, normal); float net = smoothstep(0.1, 0.42, max(vColor.r, max(vColor.g, vColor.b))), haut = dot(rr, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      float bord = 0.05 + 0.55 * pow(1.0 - max(0.0, dot(normal, vv)), 3.0), ecl = max(0.0, dot(rr, directionalLights[0].direction));
      outgoingLight += net * (bord * smoothstep(-0.05, 0.5, haut) * vec3(0.8, 0.93, 1.05) + directionalLights[0].color * (0.16 * pow(ecl, 90.0) + 0.05 * pow(ecl, 9.0))); }
    #endif
    #include <opaque_fragment>`); }; m.customProgramCacheKey = () => "vernis"; return m;
}
