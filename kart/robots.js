// Robots Wandercraft pour Villers Kart : Eve et Atalante (montures robotiques) et Calvin (personnage jouable).
// Construits en vrais volumes Three.js, avec des pivots aux articulations. Les animations et vitesses
// de jeu sont une adaptation fictive : elles ne décrivent pas les capacités des appareils réels.
import * as THREE from "./vendor/three.module.min.js";

/* ---------------- matières partagées ---------------- */
const MC = new Map();
const std = (key, o) => { if (!MC.has(key)) MC.set(key, new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.55, metalness: 0.25 }, o))); return MC.get(key); };
function cvTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
let FAB = null; const fabric = () => FAB || (FAB = cvTex(64, 64, (g, w, h) => { g.fillStyle = "#2a2a30"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) for (let x = (y / 2) % 2; x < w; x += 2) { g.fillStyle = (x + y) % 4 ? "#36363d" : "#222227"; g.fillRect(x, y, 1, 1); } }));
const M = {
  graphite: () => std("graphite", { color: "#6a6c73", roughness: 0.42, metalness: 0.3 }),
  anthracite: () => std("anthracite", { color: "#50535b", roughness: 0.48, metalness: 0.28 }),
  dark: () => std("dark", { color: "#35363c", roughness: 0.6, metalness: 0.18 }),
  textile: () => std("textile", { color: "#ffffff", map: fabric(), roughness: 0.95, metalness: 0 }),
  strap: () => std("strap", { color: "#3b3c43", roughness: 0.8, metalness: 0 }),
  metal: () => std("metalB", { color: "#c9ced6", roughness: 0.25, metalness: 0.85 }),
  red: () => std("redTab", { color: "#e01e2b", roughness: 0.5, metalness: 0 }),
  cobalt: () => std("cobalt", { color: "#2457e0", roughness: 0.35, metalness: 0.15 }),
  rubber: () => std("rubber", { color: "#131315", roughness: 0.9, metalness: 0 }),
  lemon: () => std("lemon", { color: "#d8ff3a", emissive: new THREE.Color("#b6f000"), emissiveIntensity: 1.4, roughness: 0.3, metalness: 0 }),
  glassDk: () => std("glassDk", { color: "#0c0d10", roughness: 0.12, metalness: 0.6 }),
  silver: () => std("silver", { color: "#e7e9ee", roughness: 0.22, metalness: 0.75 }),
  led: () => std("led", { color: "#ffffff", emissive: new THREE.Color("#cfe8ff"), emissiveIntensity: 1.2 }),
};
const labelTx = (t, fg = "#e9e9ee", bg = null) => cvTex(256, 48, (g, w, h) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h); g.fillStyle = fg; g.font = "bold 30px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, h / 2 + 1); });

/* ---------------- géométries partagées ---------------- */
const GC = new Map(); const geo = (k, f) => GC.get(k) || (GC.set(k, f()), GC.get(k));
// boîte aux arêtes arrondies (dx = avant/arrière, dy = hauteur, dz = latéral)
const rb = (dx, dy, dz, r = 0.015) => geo(`rb${dx}|${dy}|${dz}|${r}`, () => { r = Math.min(r, dx / 2 - 1e-3, dy / 2 - 1e-3, dz / 2 - 1e-3); const s = new THREE.Shape(), x = -dx / 2 + r, y = -dy / 2 + r, W = dx - 2 * r, H = dy - 2 * r;
  s.moveTo(x, y); s.lineTo(x + W, y); s.lineTo(x + W, y + H); s.lineTo(x, y + H); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: dz - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 2 }); g.translate(0, 0, -(dz - 2 * r) / 2); g.computeVertexNormals(); return g; });
// plaque à coins très arrondis (dossiers, panneaux) : profil dans le plan (z, y), épaisseur x
const plate = (dz, dy, dx, rc, bev = 0.012) => geo(`pl${dz}|${dy}|${dx}|${rc}`, () => { const s = new THREE.Shape(), w = dz / 2, h = dy / 2; s.moveTo(-w + rc, -h); s.lineTo(w - rc, -h); s.quadraticCurveTo(w, -h, w, -h + rc); s.lineTo(w, h - rc); s.quadraticCurveTo(w, h, w - rc, h); s.lineTo(-w + rc, h); s.quadraticCurveTo(-w, h, -w, h - rc); s.lineTo(-w, -h + rc); s.quadraticCurveTo(-w, -h, -w + rc, -h);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.002, dx - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(dx - 2 * bev) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; });
const cyl = (r1, r2, h, s = 18) => geo(`cy${r1}|${r2}|${h}|${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s));
const cap = (r, l, s = 12) => geo(`ca${r}|${l}|${s}`, () => new THREE.CapsuleGeometry(r, l, 4, s));
const sph = (r, s = 16) => geo(`sp${r}|${s}`, () => new THREE.SphereGeometry(r, s, Math.max(8, s * 0.7 | 0)));
const tor = (r, t, arc = Math.PI * 2, s = 20) => geo(`to${r}|${t}|${arc}|${s}`, () => new THREE.TorusGeometry(r, t, 8, s, arc));

function add(p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; }
const grp = (p, x = 0, y = 0, z = 0, name) => { const g = new THREE.Group(); g.position.set(x, y, z); if (name) g.name = name; if (p) p.add(g); return g; };
// carter rond d'articulation (axe latéral z) : disque + jonc + vis centrale
function carter(p, r, depth, x, y, z, side, m = M.graphite()) { const g = grp(p, x, y, z); add(g, cyl(r, r, depth, 24), m, 0, 0, 0, Math.PI / 2, 0, 0); add(g, tor(r * 0.82, r * 0.06, Math.PI * 2, 24), M.dark(), 0, 0, side * depth / 2); add(g, cyl(r * 0.28, r * 0.28, depth + 0.006, 12), M.metal(), 0, 0, 0, Math.PI / 2, 0, 0); return g; }
// sangle qui entoure un volume (anneau rectangulaire plat) + boucle métallique + languette rouge
function strapAround(p, dx, dz, h, x, y, z, buckleSide = 1, red = true) { const g = grp(p, x, y, z), t = 0.008;
  add(g, rb(dx + 2 * t, h, t, 0.003), M.strap(), 0, 0, dz / 2 + t / 2); add(g, rb(dx + 2 * t, h, t, 0.003), M.strap(), 0, 0, -dz / 2 - t / 2);
  add(g, rb(t, h, dz + 2 * t, 0.003), M.strap(), dx / 2 + t / 2, 0, 0); add(g, rb(t, h, dz + 2 * t, 0.003), M.strap(), -dx / 2 - t / 2, 0, 0);
  add(g, rb(0.012, h * 1.6, 0.045, 0.004), M.metal(), dx / 2 + 0.012, 0, buckleSide * dz * 0.18); if (red) add(g, rb(0.014, h * 0.9, 0.03, 0.004), M.red(), dx / 2 + 0.016, 0, buckleSide * (dz * 0.18 + 0.04)); return g; }

/* ================= jambe d'exosquelette articulée (hanche → genou → cheville → pied) ================= */
function exoLeg(parent, side, o) {
  const { hipY, zc, zo, thighL, shinL, heavy } = o, Gm = heavy ? M.anthracite() : M.graphite();
  const hip = grp(parent, 0, hipY, zc, "hip"), knee = grp(hip, 0, -thighL, 0, "knee"), ankle = grp(knee, 0, -shinL, 0, "ankle");
  // carter de hanche + montant de cuisse externe
  carter(hip, heavy ? 0.11 : 0.088, heavy ? 0.12 : 0.07, -0.01, 0, side * (zo - zc), side, Gm);
  if (heavy) add(hip, rb(0.17, 0.13, 0.13, 0.03), Gm, -0.01, 0.07, side * (zo - zc + 0.01));
  add(hip, rb(heavy ? 0.19 : 0.12, thighL - 0.04, heavy ? 0.12 : 0.07, heavy ? 0.035 : 0.03), Gm, 0, -thighL / 2, side * (zo - zc));
  if (heavy) { const lb = add(hip, geo("lblW", () => new THREE.PlaneGeometry(0.2, 0.04)), new THREE.MeshBasicMaterial({ map: labelTx("WANDERCRAFT", "#d9dbe2"), transparent: true }), 0, -thighL * 0.45, side * (zo - zc + 0.047), 0, side > 0 ? 0 : Math.PI, side > 0 ? -Math.PI / 2 : Math.PI / 2); lb.renderOrder = 1; }
  // manchette de cuisse (coussin textile + sangle + languette rouge)
  add(hip, rb(0.13, 0.16, 0.14, 0.04), M.textile(), -0.03, -thighL * 0.55, -side * 0.01); strapAround(hip, 0.135, 0.145, 0.035, -0.03, -thighL * 0.55, -side * 0.01, side, true);
  add(hip, rb(0.05, 0.02, Math.abs(zo - zc), 0.008), Gm, -0.01, -thighL * 0.55, side * (zo - zc) / 2);
  // genou : carter rond + montant de tibia
  carter(knee, heavy ? 0.095 : 0.075, heavy ? 0.1 : 0.07, 0, 0, side * (zo - zc), side, Gm);
  add(knee, rb(heavy ? 0.15 : 0.1, shinL - 0.03, heavy ? 0.1 : 0.065, heavy ? 0.03 : 0.025), Gm, 0, -shinL / 2, side * (zo - zc));
  for (let k = 0; k < 3; k++) add(knee, cyl(0.006, 0.006, 0.006, 6), M.metal(), heavy ? 0.03 : 0.022, -shinL * (0.6 + k * 0.08), side * (zo - zc + (heavy ? 0.039 : 0.021)), Math.PI / 2, 0, 0);
  // support de tibia (coque avant) + sangle
  const tH = heavy ? 0.36 : 0.2; add(knee, rb(heavy ? 0.17 : 0.11, tH, heavy ? 0.17 : 0.14, heavy ? 0.05 : 0.035), heavy ? M.textile() : M.dark(), heavy ? 0.03 : 0.06, heavy ? -shinL * 0.55 : -shinL * 0.42, 0); add(knee, rb(0.04, tH * 0.9, 0.1, 0.012), M.textile(), 0.02, -shinL * 0.42, 0);
  strapAround(knee, 0.11, 0.13, 0.03, 0.06, -shinL * 0.42 - tH * 0.25, 0, side, !heavy); if (heavy) strapAround(knee, 0.11, 0.13, 0.03, 0.06, -shinL * 0.42 + tH * 0.3, 0, side, false);
  add(knee, rb(0.05, 0.02, Math.abs(zo - zc), 0.008), Gm, 0.01, -shinL * 0.42, side * (zo - zc) / 2);
  // cheville + pied sanglé
  carter(ankle, 0.035, 0.03, 0, 0.01, side * (zo - zc), side, Gm);
  add(ankle, rb(0.05, 0.08, 0.03, 0.01), Gm, -0.01, -0.03, side * (zo - zc - 0.01));
  const foot = grp(ankle, 0, -0.08, 0, "foot");
  add(foot, rb(heavy ? 0.36 : 0.32, 0.032, heavy ? 0.18 : 0.15, 0.014), M.rubber(), 0.05, -0.012, 0); if (heavy) add(foot, rb(0.365, 0.01, 0.185, 0.004), M.cobalt(), 0.05, -0.026, 0);
  add(foot, rb(heavy ? 0.32 : 0.28, heavy ? 0.08 : 0.05, heavy ? 0.17 : 0.14, 0.022), M.dark(), 0.05, heavy ? 0.035 : 0.022, 0); add(foot, rb(0.08, heavy ? 0.16 : 0.12, heavy ? 0.17 : 0.14, 0.025), M.dark(), -0.06, heavy ? 0.08 : 0.06, 0);
  [0.0, 0.08].forEach((dx, k) => { add(foot, rb(0.04, 0.05, 0.125, 0.008), M.strap(), 0.04 + dx, 0.055, 0); add(foot, rb(0.03, 0.03, 0.012, 0.004), M.metal(), 0.04 + dx, 0.075, side * 0.045); if (!heavy || k === 0) add(foot, rb(0.022, 0.035, 0.012, 0.004), M.red(), 0.06 + dx, 0.07, side * 0.06); });
  if (heavy) for (let k = 0; k < 3; k++) add(knee, cap(0.009, shinL * 0.6, 6), M.rubber(), -0.06, -shinL * 0.45, side * (zo - zc - 0.03), 0.05 * k, 0, 0);
  return { hip, knee, ankle, foot };
}
// démarche : phase en radians, amp 0..1 (marche → course), air = jambes repliées pour le vol
function gait(legs, ph, amp, air) {
  legs.forEach((L, i) => { const p = ph + (i ? Math.PI : 0), sw = Math.sin(p);
    let hip = sw * 0.42 * amp, knee = -(Math.max(0, Math.sin(p + 1.1)) * 0.95 + 0.06) * amp;
    if (air) { hip = 0.55 + (i ? 0.1 : -0.1); knee = -1.05; }
    L.hip.rotation.z += (hip - L.hip.rotation.z) * 0.35; L.knee.rotation.z += (knee - L.knee.rotation.z) * 0.35; L.ankle.rotation.z = -(L.hip.rotation.z + L.knee.rotation.z) * 0.85; });
}

/* ================= EVE ================= */
export function buildEve() {
  const root = new THREE.Group(); root.name = "Eve"; const body = grp(root, 0, 0, 0, "corps"), G = M.graphite();
  const hipY = 0.94, legs = [-1, 1].map((sd) => exoLeg(body, sd, { hipY, zc: sd * 0.11, zo: sd * 0.215, thighL: 0.42, shinL: 0.42 }));
  // ceinture textile « WANDERCRAFT » + cadre de bassin
  add(body, rb(0.26, 0.12, 0.44, 0.04), M.textile(), 0.0, 1.0, 0); add(body, rb(0.27, 0.025, 0.45, 0.01), M.strap(), 0, 1.06, 0);
  const lb = add(body, geo("eveLbl", () => new THREE.PlaneGeometry(0.2, 0.035)), new THREE.MeshBasicMaterial({ map: labelTx("WANDERCRAFT"), transparent: true }), 0.132, 1.0, 0, 0, Math.PI / 2, 0); lb.renderOrder = 1;
  add(body, rb(0.1, 0.06, 0.52, 0.02), G, -0.08, 0.94, 0);
  [-1, 1].forEach((sd) => { carter(body, 0.075, 0.06, -0.06, 1.12, sd * 0.25, sd, G); add(body, rb(0.1, 0.12, 0.06, 0.025), G, -0.06, 0.98, sd * 0.24); });
  // dossier : coussin textile devant, coque graphite derrière avec trappe, montants latéraux à boutons
  add(body, plate(0.36, 0.56, 0.06, 0.05), M.textile(), -0.12, 1.36, 0); add(body, rb(0.004, 0.08, 0.004, 0.001), M.dark(), -0.088, 1.42, 0);
  add(body, plate(0.42, 0.6, 0.06, 0.07), G, -0.17, 1.35, 0); add(body, plate(0.17, 0.12, 0.012, 0.02), M.dark(), -0.202, 1.2, 0);
  [-1, 1].forEach((sd) => { add(body, rb(0.07, 0.62, 0.05, 0.02), G, -0.15, 1.33, sd * 0.215); for (let k = 0; k < 3; k++) add(body, cyl(0.012, 0.012, 0.01, 10), M.metal(), -0.12, 1.2 + k * 0.05, sd * 0.242, Math.PI / 2, 0, 0); });
  // appuis latéraux d'épaules avec sangles de bras
  [-1, 1].forEach((sd) => { add(body, rb(0.16, 0.22, 0.07, 0.03), G, -0.07, 1.48, sd * 0.25); add(body, rb(0.09, 0.15, 0.04, 0.02), M.textile(), -0.03, 1.47, sd * 0.215); strapAround(body, 0.1, 0.09, 0.035, 0.0, 1.43, sd * 0.25, -sd, true); });
  // harnais : bretelles, sangle de poitrine, boucles et languettes rouges
  [-1, 1].forEach((sd) => { const a = new THREE.Vector3(-0.1, 1.64, sd * 0.07), b = new THREE.Vector3(0.0, 1.04, sd * 0.14), mid = a.clone().add(b).multiplyScalar(0.5);
    const s = add(body, rb(0.012, a.distanceTo(b), 0.04, 0.004), M.strap(), mid.x, mid.y, mid.z); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    add(body, rb(0.016, 0.03, 0.05, 0.005), M.metal(), -0.06, 1.58, sd * 0.08); });
  add(body, rb(0.012, 0.035, 0.3, 0.004), M.strap(), -0.04, 1.4, 0); add(body, rb(0.018, 0.045, 0.06, 0.006), M.metal(), -0.03, 1.4, 0); add(body, rb(0.02, 0.03, 0.03, 0.005), M.red(), -0.025, 1.4, 0.05);
  // appui-tête rectangulaire + barre supérieure en U avec poignée
  add(body, plate(0.22, 0.24, 0.07, 0.04), M.textile(), -0.15, 1.8, 0); add(body, plate(0.23, 0.25, 0.03, 0.045), G, -0.19, 1.8, 0); add(body, cyl(0.018, 0.018, 0.16, 10), G, -0.19, 1.63, 0);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), barPts = [V(-0.17, 1.66, -0.17), V(-0.17, 1.98, -0.17), V(-0.16, 2.05, -0.11), V(-0.15, 2.06, 0), V(-0.16, 2.05, 0.11), V(-0.17, 1.98, 0.17), V(-0.17, 1.66, 0.17)];
  add(body, geo("eveBar", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(barPts, false, "catmullrom", 0.2), 40, 0.02, 10)), G);
  add(body, cyl(0.027, 0.027, 0.13, 12), M.rubber(), -0.15, 2.06, 0, Math.PI / 2, 0, 0); [-1, 1].forEach((sd) => carter(body, 0.035, 0.035, -0.17, 1.9, sd * 0.17, sd, G));
  // accoudoirs : boîtier de commande avec manette à droite, barre avant à gauche
  [-1, 1].forEach((sd) => { add(body, rb(0.2, 0.05, 0.08, 0.02), M.textile(), 0.07, 1.12, sd * 0.3); add(body, rb(0.18, 0.03, 0.05, 0.01), G, 0.06, 1.085, sd * 0.3); add(body, rb(0.03, 0.08, 0.03, 0.01), G, -0.04, 1.1, sd * 0.27); });
  add(body, rb(0.1, 0.06, 0.08, 0.015), G, 0.2, 1.11, 0.3); add(body, cyl(0.008, 0.008, 0.06, 6), M.dark(), 0.2, 1.17, 0.3); add(body, sph(0.017, 10), M.rubber(), 0.2, 1.205, 0.3);
  add(body, cyl(0.018, 0.018, 0.36, 10), G, 0.3, 1.1, -0.3, 0, 0, Math.PI / 2); add(body, cyl(0.024, 0.024, 0.08, 10), M.rubber(), 0.47, 1.1, -0.3, 0, 0, Math.PI / 2);
  root.scale.setScalar(1);
  return { root, body, legs, name: "Eve", seat: { x: 0.02, y: 1.02, back: -0.1 }, height: 2.0, update(ph, amp, air) { gait(legs, ph, amp, air); } };
}

/* ================= ATALANTE ================= */
export function buildAtalante() {
  const root = new THREE.Group(); root.name = "Atalante"; const body = grp(root, 0, 0, 0, "corps"), A = M.anthracite();
  const hipY = 0.95, legs = [-1, 1].map((sd) => exoLeg(body, sd, { hipY, zc: sd * 0.15, zo: sd * 0.29, thighL: 0.42, shinL: 0.41, heavy: true }));
  // grand dossier rigide anthracite (légère courbure), fentes lumineuses, antennes
  add(body, plate(0.46, 0.82, 0.09, 0.13, 0.03), A, -0.14, 1.42, 0); add(body, plate(0.4, 0.74, 0.02, 0.1), M.dark(), -0.088, 1.42, 0);
  [-1, 1].forEach((sd) => { add(body, rb(0.012, 0.022, 0.07, 0.006), M.led(), -0.09, 1.77, sd * 0.09); add(body, cyl(0.012, 0.012, 0.12, 8), M.rubber(), -0.15, 1.88, sd * 0.19); add(body, sph(0.014, 8), M.rubber(), -0.15, 1.94, sd * 0.19); });
  add(body, rb(0.012, 0.03, 0.03, 0.005), M.metal(), -0.09, 1.77, 0);
  // dos : arête verticale + barre transversale + vis
  add(body, rb(0.04, 0.42, 0.07, 0.015), M.dark(), -0.2, 1.38, 0); add(body, rb(0.04, 0.05, 0.36, 0.015), M.dark(), -0.2, 1.16, 0);
  for (let k = 0; k < 6; k++) add(body, cyl(0.009, 0.009, 0.006, 8), M.metal(), -0.188, 1.2 + (k % 3) * 0.24, (k < 3 ? -1 : 1) * 0.17, 0, 0, Math.PI / 2);
  // côté : boutons de commande sur la tranche
  for (let k = 0; k < 4; k++) add(body, cyl(0.013, 0.013, 0.01, 12), k === 3 ? M.red() : M.dark(), -0.14, 1.62 - k * 0.06, 0.232, Math.PI / 2, 0, 0);
  // poignées bleu cobalt en D de chaque côté
  [-1, 1].forEach((sd) => { const h = grp(body, -0.12, 1.42, sd * 0.25); add(h, tor(0.085, 0.026, Math.PI, 16), M.cobalt(), 0, 0, sd * 0.02, 0, -sd * Math.PI / 2, -Math.PI / 2); add(h, rb(0.04, 0.2, 0.03, 0.01), A, 0, 0, 0); });
  // bassin : gros carters de hanches, blocs moteur, ceinture textile matelassée
  [-1, 1].forEach((sd) => { add(body, rb(0.26, 0.2, 0.16, 0.06), A, -0.03, 1.12, sd * 0.3); carter(body, 0.095, 0.08, -0.02, 1.12, sd * 0.38, sd, A); add(body, rb(0.2, 0.16, 0.1, 0.05), A, 0.0, 1.27, sd * 0.25); });
  add(body, rb(0.28, 0.14, 0.58, 0.05), M.textile(), 0.0, 0.98, 0); for (let k = -1; k <= 1; k += 2) add(body, rb(0.004, 0.11, 0.004, 0.001), M.dark(), 0.137, 0.98, k * 0.08);
  add(body, rb(0.02, 0.05, 0.08, 0.008), M.metal(), 0.145, 0.98, 0); add(body, rb(0.29, 0.03, 0.59, 0.01), M.strap(), 0, 1.04, 0);
  add(body, rb(0.1, 0.07, 0.56, 0.02), A, -0.12, 0.96, 0);
  // câbles derrière les hanches
  [-1, 1].forEach((sd) => { const pts = [new THREE.Vector3(-0.19, 1.2, sd * 0.2), new THREE.Vector3(-0.2, 1.0, sd * 0.26), new THREE.Vector3(-0.08, 0.8, sd * 0.25)]; add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 6), M.rubber()); });
  return { root, body, legs, name: "Atalante", seat: { x: 0.03, y: 1.04, back: -0.1 }, height: 1.95, update(ph, amp, air) { gait(legs, ph, amp, air); } };
}

/* ================= CALVIN (sans tête) ================= */
export function buildCalvin() {
  const root = new THREE.Group(); root.name = "Calvin"; const G = M.graphite(), D = M.dark();
  const pelvis = grp(root, 0, 0.93, 0, "bassin"), torso = grp(pelvis, 0, 0.08, 0, "torse");
  // torse : coque trapézoïdale, plaque avant rivetée, dos plat, capteur horizontal et accents citron
  add(torso, geo("calTorso", () => { const s = new THREE.Shape(); s.moveTo(-0.2, 0); s.lineTo(0.2, 0); s.lineTo(0.235, 0.32); s.quadraticCurveTo(0.24, 0.43, 0.17, 0.47); s.lineTo(-0.17, 0.47); s.quadraticCurveTo(-0.24, 0.43, -0.235, 0.32); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -0.085); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g; }), G, 0, 0.12, 0);
  add(torso, plate(0.34, 0.3, 0.02, 0.04), M.graphite(), 0.115, 0.29, 0); for (const z of [-0.15, 0.15]) for (const y of [0.16, 0.42]) add(torso, cyl(0.007, 0.007, 0.006, 8), M.metal(), 0.126, y, z, 0, 0, Math.PI / 2);
  add(torso, plate(0.34, 0.32, 0.015, 0.04), D, -0.117, 0.3, 0);
  add(torso, plate(0.15, 0.065, 0.03, 0.025), M.glassDk(), 0.1, 0.53, 0); [-0.04, 0, 0.04].forEach((z) => add(torso, sph(0.009, 8), M.led(), 0.118, 0.53, z));
  [-1, 1].forEach((sd) => add(torso, rb(0.02, 0.17, 0.024, 0.009), M.lemon(), 0.118, 0.49, sd * 0.175, sd * 0.28, 0, 0));
  add(torso, rb(0.16, 0.16, 0.24, 0.04), G, 0, 0.04, 0); add(pelvis, rb(0.15, 0.13, 0.3, 0.04), D, 0.0, -0.01, 0);
  // bras : épaule ronde → bras → coude → avant-bras → poignet clair → pince industrielle
  const arms = [-1, 1].map((sd) => { const sh = grp(torso, 0, 0.46, sd * 0.29, "epaule"); add(sh, sph(0.1, 20), G); add(sh, tor(0.07, 0.012, Math.PI * 2, 20), D, 0, 0, sd * 0.075);
    add(sh, cap(0.052, 0.18), G, 0, -0.17, sd * 0.01); add(sh, cyl(0.056, 0.056, 0.03, 16), D, 0, -0.1, sd * 0.01);
    const el = grp(sh, 0, -0.3, sd * 0.01, "coude"); add(el, cyl(0.05, 0.05, 0.09, 16), G, 0, 0, 0, Math.PI / 2, 0, 0); add(el, cap(0.047, 0.17), G, 0, -0.14, 0); add(el, cyl(0.05, 0.05, 0.025, 16), D, 0, -0.06, 0);
    const wr = grp(el, 0, -0.27, 0, "poignet"); add(wr, cyl(0.052, 0.052, 0.055, 18), M.silver()); add(wr, rb(0.07, 0.05, 0.09, 0.015), D, 0, -0.05, 0);
    const fA = grp(wr, 0.02, -0.07, 0, "doigtA"), fB = grp(wr, -0.02, -0.07, 0, "doigtB");
    [[fA, 1], [fB, -1]].forEach(([f, s2]) => { add(f, rb(0.022, 0.075, 0.06, 0.008), D, s2 * 0.012, -0.035, 0); add(f, rb(0.03, 0.02, 0.06, 0.006), D, -s2 * 0.004, -0.07, 0); for (let k = 0; k < 3; k++) add(f, rb(0.006, 0.006, 0.05, 0.002), M.metal(), -s2 * 0.012, -0.045 + k * 0.012, 0); });
    return { sh, el, wr, fA, fB, sd }; });
  // jambes : hanche ronde → cuisse → genou → tibia → cheville à biellettes → pied plat
  const legs = [-1, 1].map((sd) => { const hip = grp(pelvis, 0, -0.04, sd * 0.11, "hanche"); add(hip, sph(0.085, 18), G); add(hip, cap(0.065, 0.24), G, 0, -0.2, 0); add(hip, cyl(0.069, 0.069, 0.04, 16), D, 0, -0.1, 0);
    const knee = grp(hip, 0, -0.41, 0, "genou"); add(knee, cyl(0.058, 0.058, 0.13, 18), G, 0, 0, 0, Math.PI / 2, 0, 0); add(knee, cap(0.055, 0.26), G, 0, -0.2, 0); add(knee, rb(0.03, 0.06, 0.07, 0.01), D, 0.05, -0.02, 0);
    const ankle = grp(knee, 0, -0.41, 0, "cheville"); add(ankle, cyl(0.03, 0.03, 0.1, 12), M.metal(), 0, 0, 0, Math.PI / 2, 0, 0); [-1, 1].forEach((s2) => add(ankle, rb(0.02, 0.09, 0.012, 0.004), D, 0.015, 0.04, s2 * 0.035));
    const foot = grp(ankle, 0, -0.05, 0, "pied"); add(foot, rb(0.25, 0.055, 0.12, 0.02), D, 0.04, -0.01, 0); add(foot, rb(0.24, 0.012, 0.11, 0.004), M.rubber(), 0.04, -0.04, 0);
    return { hip, knee, ankle, foot }; });
  const rig = { root, pelvis, torso, arms, legs, name: "Calvin", height: 1.78 };
  rig.pose = (name, t = 0, o = {}) => calvinPose(rig, name, t, o);
  rig.pose("idle", 0); return rig;
}
const lerpTo = (obj, ax, v, k) => { obj.rotation[ax] += (v - obj.rotation[ax]) * k; };
// poses : idle (respiration), wave (salut avec la pince), walk/run, drive (assis au volant), mount (debout dans l'exosquelette)
function calvinPose(r, name, t, o) {
  const k = o.snap ? 1 : 0.25, [aL, aR] = r.arms, [lL, lR] = r.legs;
  r.pelvis.position.y = 0.93; r.torso.rotation.set(0, 0, 0); r.pelvis.rotation.set(0, 0, 0);
  const grip = (a, open) => { lerpTo(a.fA, "z", -open * 0.5, k); lerpTo(a.fB, "z", open * 0.5, k); };
  const arm = (a, sh, shx, el, wr = 0) => { lerpTo(a.sh, "z", sh, k); lerpTo(a.sh, "x", shx * a.sd, k); lerpTo(a.el, "z", el, k); lerpTo(a.wr, "y", wr, k); };
  const leg = (L, hip, knee) => { lerpTo(L.hip, "z", hip, k); lerpTo(L.knee, "z", knee, k); L.ankle.rotation.z = -(L.hip.rotation.z + L.knee.rotation.z); };
  if (name === "walk" || name === "run") { const run = name === "run", ph = t * (run ? 9 : 5.5), amp = run ? 1 : 0.6;
    [lL, lR].forEach((L, i) => { const p = ph + i * Math.PI; leg(L, Math.sin(p) * 0.45 * amp, -(Math.max(0, Math.sin(p + 1.1)) * (run ? 1.2 : 0.7) + 0.05)); });
    [aL, aR].forEach((a, i) => arm(a, -Math.sin(ph + i * Math.PI) * 0.5 * amp, 0.08, run ? 1.1 : 0.35)); r.pelvis.position.y = 0.93 - (run ? 0.05 : 0.02) + Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.02); r.torso.rotation.z = run ? -0.12 : -0.03; grip(aL, 0.1); grip(aR, 0.1); return; }
  if (name === "drive") { leg(lL, 1.45, -1.5); leg(lR, 1.45, -1.5); arm(aL, 0.9 + (o.steer || 0) * 0.15, 0.12, 0.5); arm(aR, 0.9 - (o.steer || 0) * 0.15, 0.12, 0.5); grip(aL, 0.05); grip(aR, 0.05); r.torso.rotation.x = -(o.steer || 0) * 0.08; return; }
  if (name === "mount") { (o.legs || []).forEach((src, i) => { const L = [lL, lR][i]; L.hip.rotation.z = src.hip.rotation.z; L.knee.rotation.z = src.knee.rotation.z; L.ankle.rotation.z = src.ankle.rotation.z; }); arm(aL, 0.22, 0.12, 0.85); arm(aR, 0.22, 0.12, 0.85); grip(aL, 0.15); grip(aR, 0.15); return; }
  // idle et salut (assis ou debout)
  if (o.seated) { leg(lL, 1.45, -1.5); leg(lR, 1.45, -1.5); } else { leg(lL, 0.02, -0.04); leg(lR, 0.02, -0.04); } r.torso.rotation.z = Math.sin(t * 1.6) * 0.015; r.pelvis.position.y = 0.93 + Math.sin(t * 1.6) * 0.004;
  arm(aL, 0.06, 0.1, 0.25); grip(aL, 0.15 + Math.sin(t * 1.3) * 0.05);
  if (name === "wave") { arm(aR, 0.35, 2.55 + Math.sin(t * 6) * 0.25, 0.35, Math.sin(t * 6) * 0.4); grip(aR, 0.5 + Math.sin(t * 12) * 0.45); r.torso.rotation.x = 0.06; }
  else { arm(aR, 0.06, 0.1, 0.25); grip(aR, 0.15); }
}

/* ---------- fusion des pièces rigides : un maillage par matière et par segment articulé ---------- */
export function mergeRigid(group) {
  const byMat = new Map(), keep = [];
  group.children.slice().forEach((o) => { if (o.isMesh && !o.material.transparent && !(o.material.map && o.material.map.isCanvasTexture && o.material.type === "MeshBasicMaterial")) { if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); } else if (o.isGroup || o.isObject3D) keep.push(o); });
  group.children.filter((o) => o.isGroup && o.name === "").forEach((o) => { // sous-groupes sans articulation (carters, sangles) : on les aplatit dans le segment
    o.updateMatrix(); o.children.slice().forEach((c) => { if (!c.isMesh) return; c.applyMatrix4(o.matrix); group.add(c); if (!c.material.transparent) { if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(c); } }); group.remove(o); });
  for (const [m, list] of byMat) { if (list.length < 2) continue; let tot = 0; const parts = list.map((o) => { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); tot += g.attributes.position.count; return g; });
    const P = new Float32Array(tot * 3), N = new Float32Array(tot * 3), U = new Float32Array(tot * 2); let off = 0; parts.forEach((g) => { P.set(g.attributes.position.array, off * 3); N.set(g.attributes.normal.array, off * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, off * 2); off += g.attributes.position.count; g.dispose(); });
    const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.BufferAttribute(P, 3)); bg.setAttribute("normal", new THREE.BufferAttribute(N, 3)); bg.setAttribute("uv", new THREE.BufferAttribute(U, 2)); bg.computeBoundingSphere();
    list.forEach((o) => group.remove(o)); group.add(new THREE.Mesh(bg, m)); }
  group.children.filter((o) => o.isGroup).forEach(mergeRigid);
}
export function optimise(rig) { mergeRigid(rig.root); let n = 0; rig.root.traverse((o) => { if (o.isMesh) n++; }); rig.meshes = n; return rig; }

/* ================= intégration au kart ================= */
const CAL = { lastT: 0 };
// monture : renvoie le groupe à poser dans le corps du kart (avant du kart = +x) et le point d'attache du pilote
export function mountRig(kind, S = 2.0) {
  const rig = optimise(kind === "atalante" ? buildAtalante() : buildEve()); rig.root.scale.setScalar(S); rig.S = S; rig.ph = 0;
  rig.seatPos = new THREE.Vector3(rig.seat.x * S, rig.seat.y * S, 0);
  rig.drive = (k, dt) => { // logique de déplacement séparée : on lit seulement la vitesse et l'état du kart
    const v = Math.abs(k.v || 0), stride = 1.35 * S; rig.ph += (v * dt) / stride * Math.PI; const amp = Math.min(1, v / 14) * (k.air ? 0 : 1);
    rig.update(rig.ph, Math.max(amp, 0.04), !!k.air);
    rig.body.position.y = k.air ? 0 : Math.abs(Math.sin(rig.ph)) * 0.04 * S * amp; rig.body.rotation.z = k.air ? 0.1 : -0.06 * amp;
    if (rig.rider && rig.rider.pose) rig.rider.pose("mount", 0, { legs: rig.legs, snap: true }); };
  return rig;
}
export const calvinForGame = () => optimise(buildCalvin());
export const ROBOT_NAMES = { eve: "Eve", atalante: "Atalante", calvin: "Calvin" };
