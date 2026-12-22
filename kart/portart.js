// Port d'Honfleur — décors 3D détaillés construits par code (aucune image plaquée).
// Le tracé n'est pas modifié : tout est posé au-delà des barrières.
import * as THREE from "./vendor/three.module.min.js";

/* ================= outils ================= */
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function tex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString(); };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

/* ---------- textures de matières ---------- */
const TX = {};
function T(name, make) { return TX[name] || (TX[name] = make()); }
const pave = (base, light) => tex(256, 256, (g, w, h) => {
  const R = rng(7); g.fillStyle = shade(base, 0.72); g.fillRect(0, 0, w, h);
  const rows = 8, ch = h / rows;
  for (let r = 0; r < rows; r++) { const off = r % 2 ? ch * 0.55 : 0; for (let x = -ch; x < w + ch; x += ch * 1.1) {
    const k = 0.86 + R() * 0.26; g.fillStyle = shade(R() < 0.25 ? light : base, k); rr(g, x + off + 3, r * ch + 3, ch * 1.1 - 6, ch - 6, 9); g.fill();
    g.fillStyle = "rgba(255,255,255,0.18)"; rr(g, x + off + 7, r * ch + 6, ch * 1.1 - 18, ch * 0.3, 6); g.fill(); } }
});
const plaster = (c) => tex(128, 128, (g, w, h) => { const R = rng(3); g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.10)" : "rgba(90,60,30,0.07)"; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s); } });
const stoneBlocks = (c) => tex(256, 128, (g, w, h) => { const R = rng(11); g.fillStyle = shade(c, 0.6); g.fillRect(0, 0, w, h); const rows = 4, bh = h / rows;
  for (let r = 0; r < rows; r++) { let x = r % 2 ? -30 : 0; while (x < w) { const bw = 40 + R() * 40; g.fillStyle = shade(c, 0.85 + R() * 0.25); rr(g, x + 2, r * bh + 2, bw - 4, bh - 4, 6); g.fill(); g.fillStyle = "rgba(255,255,255,0.15)"; rr(g, x + 5, r * bh + 4, bw - 12, 6, 3); g.fill(); x += bw; } } });
const planks = (c) => tex(128, 128, (g, w, h) => { const R = rng(5); g.fillStyle = shade(c, 0.55); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = shade(c, 0.85 + R() * 0.3); g.fillRect(0, y + 1, w, 14); g.strokeStyle = "rgba(60,30,10,0.25)"; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, y + 4 + R() * 8); g.bezierCurveTo(w * 0.3, y + R() * 14, w * 0.6, y + R() * 14, w, y + 4 + R() * 8); g.stroke(); } } });
const tiles = (c) => tex(128, 128, (g, w, h) => { const R = rng(9); g.fillStyle = shade(c, 0.55); g.fillRect(0, 0, w, h); const rows = 8, th = h / rows;
  for (let r = rows - 1; r >= 0; r--) { const off = r % 2 ? 8 : 0; for (let x = -16; x < w + 16; x += 16) { g.fillStyle = shade(c, 0.82 + R() * 0.3); g.beginPath(); g.moveTo(x + off, r * th); g.lineTo(x + off + 16, r * th); g.lineTo(x + off + 16, r * th + th * 0.8); g.quadraticCurveTo(x + off + 8, r * th + th * 1.25, x + off, r * th + th * 0.8); g.closePath(); g.fill(); } } });
const stripes = (a, b, n) => tex(64, 64, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(0, (i * h) / n, w, h / n + 1); } });
const valance = (a, b) => tex(128, 32, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 16, 14); g.arc(i * 16 + 8, 14, 8, 0, Math.PI); g.closePath(); g.fill(); } });
const glassT = () => tex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#bfe9ff"); gr.addColorStop(0.45, "#4d8fc4"); gr.addColorStop(1, "#24507e"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.moveTo(8, 0); g.lineTo(22, 0); g.lineTo(0, 24); g.lineTo(0, 10); g.fill(); });
const slats = (c) => tex(32, 64, (g, w, h) => { g.fillStyle = shade(c, 0.7); g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 6) { g.fillStyle = c; g.fillRect(3, y, w - 6, 4); } g.fillStyle = shade(c, 0.6); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); });
const netT = () => tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#3d6b4f"; g.lineWidth = 3; for (let i = -64; i < 128; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } });
const label = (text, bg, fg, w = 512, h = 128) => tex(w, h, (g) => { g.fillStyle = bg; rr(g, 4, 4, w - 8, h - 8, 22); g.fill(); g.strokeStyle = fg; g.lineWidth = 6; rr(g, 14, 14, w - 28, h - 28, 16); g.stroke(); g.fillStyle = fg; g.font = `bold ${Math.round(h * 0.5)}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4); });

/* ---------- matériaux partagés (couleurs de sommet = occlusion douce) ---------- */
const MC = new Map();
function mat(key, opts) { if (!MC.has(key)) MC.set(key, new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opts))); return MC.get(key); }
const C = (c) => mat("c" + c, { color: c });
const Mt = {
  wall: (c) => mat("w" + c, { map: T("pl" + c, () => plaster(c)) }),
  stone: () => mat("stone", { map: T("st", () => stoneBlocks("#d8c7a6")) }),
  quay: () => mat("quay", { map: T("qy", () => stoneBlocks("#e3d2b0")) }),
  roof: (c) => mat("r" + c, { map: T("ti" + c, () => tiles(c)) }),
  wood: (c = "#9a6a3c") => mat("wd" + c, { map: T("pk" + c, () => planks(c)) }),
  glass: () => mat("glass", { map: T("gl", glassT), emissive: new THREE.Color("#0d2a44") }),
  shutter: (c) => mat("sh" + c, { map: T("sl" + c, () => slats(c)) }),
  stripes: (a, b) => mat("sp" + a + b, { map: T("sp" + a + b, () => stripes(a, b, 8)), side: THREE.DoubleSide }),
  valance: (a, b) => mat("va" + a + b, { map: T("va" + a + b, () => valance(a, b)), alphaTest: 0.5, side: THREE.DoubleSide }),
  pave: () => mat("pave", { map: T("pv", () => pave("#d9b99a", "#e9d6bd")) }),
  sidewalk: () => mat("side", { map: T("sw", () => pave("#e8dcc6", "#f3ecdf")) }),
  net: () => mat("net", { map: T("net", netT), alphaTest: 0.4, side: THREE.DoubleSide }),
  lamp: () => mat("lampglow", { color: "#fff2b3", emissive: new THREE.Color("#ffcf5a") }),
  sign: (t, bg, fg, w, h) => mat("sg" + t, { map: label(t, bg, fg, w, h) }),
};

/* ---------- géométries de base ---------- */
const GC = new Map();
const geo = (k, f) => GC.get(k) || (GC.set(k, f()), GC.get(k));
// boîte dont les UV suivent les mètres (textures à la bonne échelle)
function boxUV(w, h, d, unit = 1) {
  const k = `b${w}|${h}|${d}|${unit}`; return geo(k, () => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / unit, uv.getY(i) * dims[f][1] / unit); } return g; });
}
// boîte aux arêtes arrondies (volumes « film d'animation »)
function rbox(w, h, d, r = 0.08) {
  return geo(`rb${w}|${h}|${d}|${r}`, () => { const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r; s.moveTo(x, y); s.lineTo(x + W, y); s.lineTo(x + W, y + H); s.lineTo(x, y + H); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - 2 * r) / 2); g.scale(1, 1, 1);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.5, uv.getY(i) / 1.5); return g; });
}
const cyl = (rt, rb, h, s = 12, open = false) => geo(`cy${rt}|${rb}|${h}|${s}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open));
const sph = (r, s = 10) => geo(`sp${r}|${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.7 | 0)));
const tor = (r, t, s = 16) => geo(`to${r}|${t}|${s}`, () => new THREE.TorusGeometry(r, t, 8, s));

function add(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); parent.add(o); return o;
}
const grp = (parent, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (parent) parent.add(g); return g; };

// anneau à secteurs alternés (bouées)
function ringGeo(r, t, a, b) {
  return geo(`ring${r}${t}${a}${b}`, () => { const g = new THREE.TorusGeometry(r, t, 10, 24), p = g.attributes.position, col = new Float32Array(p.count * 3), ca = new THREE.Color(a), cb = new THREE.Color(b);
    for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getY(i), p.getX(i)) + Math.PI, c = Math.floor(an / (Math.PI / 2)) % 2 ? ca : cb; col.set([c.r, c.g, c.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g; });
}

/* ---------- fusion par matière : peu d'appels de dessin, occlusion au pied des volumes ---------- */
export function bake(root, cell) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), tmp = new THREE.Matrix4();
  const wp = new THREE.Vector3();
  (function walk(o, base) { if (o.userData.base !== undefined) base = o.userData.base; if (o.isMesh) { let key = o.material; if (cell) { wp.setFromMatrixPosition(o.matrixWorld); key = o.material.uuid + "|" + Math.floor(wp.x / cell) + "|" + Math.floor(wp.z / cell); }
    if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push([o, base]); } o.children.forEach((c) => walk(c, base)); })(root, undefined);
  const out = new THREE.Group();
  for (const [, list] of buckets) { const m = list[0][0].material;
    const parts = []; let total = 0;
    for (const [o, base] of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); tmp.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(tmp); parts.push([g, base]); total += g.attributes.position.count; }
    const P = new Float32Array(total * 3), N = new Float32Array(total * 3), U = new Float32Array(total * 2), Cc = new Float32Array(total * 3); let off = 0;
    for (const [g, base] of parts) { const p = g.attributes.position, c = g.attributes.color, cnt = p.count; P.set(p.array, off * 3); N.set(g.attributes.normal.array, off * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, off * 2);
      for (let i = 0; i < cnt; i++) { let a = 1; if (base !== undefined) a = 0.6 + 0.4 * Math.min(1, Math.max(0, (p.getY(i) - base) / 1.6)); Cc[(off + i) * 3] = a * (c ? c.getX(i) : 1); Cc[(off + i) * 3 + 1] = a * (c ? c.getY(i) : 1); Cc[(off + i) * 3 + 2] = a * (c ? c.getZ(i) : 1); }
      off += cnt; g.dispose(); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.BufferAttribute(P, 3)); bg.setAttribute("normal", new THREE.BufferAttribute(N, 3)); bg.setAttribute("uv", new THREE.BufferAttribute(U, 2)); bg.setAttribute("color", new THREE.BufferAttribute(Cc, 3)); bg.computeBoundingSphere();
    out.add(new THREE.Mesh(bg, m));
  }
  return out;
}

/* ================= éléments d'architecture ================= */
// fenêtre complète (face +z) : encadrement, vitrage, croisillons, appui, volets ouverts, jardinière
function windowUnit(o) {
  const g = new THREE.Group(), W = o.w || 1.1, H = o.h || 1.5, trim = C(o.trim || "#fbf6ea");
  add(g, boxUV(W, H, 0.08), Mt.glass(), 0, 0, 0.0);
  add(g, boxUV(W + 0.36, 0.2, 0.24), trim, 0, H / 2 + 0.08, 0.06); add(g, boxUV(W + 0.5, 0.14, 0.42), trim, 0, -H / 2 - 0.07, 0.14);
  [-1, 1].forEach((s) => add(g, boxUV(0.17, H + 0.2, 0.22), trim, s * (W / 2 + 0.08), 0, 0.06));
  add(g, boxUV(0.07, H, 0.07), trim, 0, 0, 0.08); add(g, boxUV(W, 0.07, 0.07), trim, 0, H * 0.12, 0.08);
  if (o.shutter) [-1, 1].forEach((s) => { add(g, boxUV(W / 2 + 0.05, H + 0.05, 0.07), Mt.shutter(o.shutter), s * (W * 0.75 + 0.22), 0, 0.06); });
  if (o.flowers) { add(g, rbox(W + 0.25, 0.32, 0.36, 0.06), C(o.box || "#b5532e"), 0, -H / 2 - 0.3, 0.3); const R = rng(o.seed || 1);
    for (let k = 0; k < 7; k++) { const fc = o.flowers[k % o.flowers.length]; add(g, geo("flw", () => new THREE.IcosahedronGeometry(0.19, 0)), C(fc), -W / 2 + 0.05 + (k / 6) * (W - 0.1), -H / 2 - 0.08 + R() * 0.12, 0.3 + (R() - 0.5) * 0.15); }
    for (let k = 0; k < 4; k++) add(g, geo("leaf", () => new THREE.IcosahedronGeometry(0.14, 0)), C("#4f9a3a"), -W / 2 + 0.2 + k * (W - 0.4) / 3, -H / 2 - 0.18, 0.42);
    add(g, sph(0.1, 6), C("#3f8a32"), -W / 2 + 0.1, -H / 2 - 0.45, 0.45, 0, 0, 0, 1, 2.2, 1); }
  return g;
}
function doorUnit(o) {
  const g = new THREE.Group(), W = 1.25, H = 2.35, trim = C(o.trim || "#fbf6ea");
  add(g, boxUV(W, H, 0.1), C(o.door || "#2f5d8a"), 0, H / 2, 0);
  for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) add(g, rbox(0.42, 0.75, 0.08, 0.03), C(shade(o.door || "#2f5d8a", 0.8)), (j - 0.5) * 0.55, 0.55 + k * 1.0, 0.06);
  const arch = add(g, geo("arch", () => new THREE.CylinderGeometry(0.7, 0.7, 0.26, 18, 1, false, -Math.PI / 2, Math.PI)), trim, 0, H, 0.06, Math.PI / 2, 0, 0); arch.scale.set(1, 1, 1);
  add(g, geo("archG", () => new THREE.CircleGeometry(0.55, 14, 0, Math.PI)), Mt.glass(), 0, H + 0.02, 0.07);
  [-1, 1].forEach((s) => add(g, rbox(0.2, H, 0.26, 0.05), trim, s * (W / 2 + 0.1), H / 2, 0.06));
  add(g, sph(0.07, 6), C("#e0b64a"), 0.4, 1.1, 0.14);
  add(g, rbox(W + 0.9, 0.22, 0.9, 0.06), Mt.stone(), 0, 0.11, 0.45);
  return g;
}
function lantern(parent, x, y, z, ry = 0) { // applique murale
  const g = grp(parent, x, y, z, ry); add(g, cyl(0.04, 0.04, 0.45, 5), C("#1d2f55"), 0, 0, 0.22, Math.PI / 2, 0, 0);
  add(g, cyl(0.18, 0.13, 0.36, 6), Mt.lamp(), 0, -0.12, 0.45); add(g, cyl(0.02, 0.24, 0.18, 6), C("#1d2f55"), 0, 0.14, 0.45); add(g, sph(0.05, 5), C("#e0b64a"), 0, 0.26, 0.45);
}
function awning(parent, w, y, z, a, b, depth = 1.3) { // store rayé bombé + lambrequin festonné
  const g = grp(parent, 0, y, z);
  add(g, geo(`aw${w}|${depth}`, () => { const NA = 10, pos = [], uv = [], ix = [];
    for (let i = 0; i <= NA; i++) { const f = (i / NA) * Math.PI / 2; for (const x of [-w / 2, w / 2]) { pos.push(x, (-1 + Math.cos(f)) * 1.1, Math.sin(f) * depth); uv.push(i / NA, (x + w / 2) / 0.55); } if (i < NA) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); return q; }), Mt.stripes(a, b));
  add(g, geo(`val${w}`, () => { const q = new THREE.PlaneGeometry(w, 0.4); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 1.3); return q; }), Mt.valance(a, b), 0, -1.1 - 0.2, depth + 0.01);
  [-1, 1].forEach((sd) => add(g, cyl(0.03, 0.03, Math.hypot(depth, 1.1), 5), C("#33415c"), sd * (w / 2 - 0.05), -0.55, depth / 2, Math.atan2(depth, 1.1), 0, 0));
  return g;
}

/* ================= maison normande / port ================= */
const STYLES = {
  colombage: { walls: ["#fbf3e2", "#f6e7c8", "#fff8ec"], beams: ["#6b3b22", "#7a4a2a", "#5a3220"], roofs: ["#3f5a8c", "#c4573a", "#4a5f86"] },
  enduit: { walls: ["#f6d36b", "#f3a6a0", "#a9d6e5", "#ffe3b8", "#f7c59f", "#c9e4c5"], roofs: ["#3f5a8c", "#465e8f", "#c4573a"] },
  pierre: { walls: ["#e6d5b4", "#ead9bd"], roofs: ["#3a527f", "#405a8a"] },
};
const SHUT = ["#2f6fb0", "#3a9d8f", "#c0392b", "#f0f0ea", "#2e7d32", "#7c4dab"];
const FLOW = [["#c45ab3", "#9b59d0", "#f28cb1"], ["#e63946", "#f4a3b5", "#ffffff"], ["#7b6cf0", "#b388ff", "#e1bee7"]];
export function house(o) {
  const R = rng(o.seed || 1), st = STYLES[o.style] || STYLES.enduit, g = new THREE.Group();
  const w = o.w, d = o.d, fl = o.floors, FH = 3.0, base = 0.7, top = base + fl * FH;
  const wallC = o.wall || st.walls[Math.floor(R() * st.walls.length)], roofC = o.roof || st.roofs[Math.floor(R() * st.roofs.length)], shut = o.shutter || SHUT[Math.floor(R() * SHUT.length)], flw = FLOW[Math.floor(R() * FLOW.length)];
  const wallM = o.style === "pierre" ? Mt.stone() : Mt.wall(wallC), beamM = mat("beam" + (st.beams ? st.beams[0] : ""), { map: T("bm", () => planks("#6b3b22")) });
  // socle et murs (le socle descend sous le sol pour ne jamais flotter)
  const PL = o.plinth || 8; add(g, boxUV(w + 0.4, base + PL, d + 0.4, 1.2), Mt.stone(), 0, base - (base + PL) / 2, 0);
  add(g, boxUV(w, top - base, d, 2), wallM, 0, base + (top - base) / 2, 0);
  // bandeaux d'étage et corniche
  for (let f = 1; f <= fl; f++) add(g, rbox(w + (f === fl ? 0.7 : 0.3), f === fl ? 0.4 : 0.22, d + (f === fl ? 0.7 : 0.3), 0.06), C(f === fl ? "#f7f0e0" : shade(wallC, 0.88)), 0, base + f * FH - (f === fl ? 0.05 : 0.1), 0);
  // chaînages d'angle (enduit) ou pans de bois (colombage)
  if (o.style !== "colombage") for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = base + 0.3; y < top - 0.3; y += 0.62) { const big = Math.round((y - base) / 0.62) % 2; add(g, boxUV(big ? 0.9 : 0.6, 0.5, big ? 0.6 : 0.9), C(o.style === "pierre" ? "#f1e6cf" : "#efe4cc"), sx * (w / 2 - (big ? 0.35 : 0.2)), y + 0.25, sz * (d / 2 - (big ? 0.2 : 0.35))); }
  const nw = Math.max(1, Math.round(w / 2.7)), xs = Array.from({ length: nw }, (_, k) => -w / 2 + (k + 0.5) * (w / nw));
  if (o.style === "colombage") {
    const bm = (x, y, z, sx, sy, sz, rz = 0, ry = 0) => add(g, boxUV(sx, sy, sz, 1), beamM, x, y, z, 0, ry, rz);
    for (let f = 0; f < fl; f++) { const y0 = base + f * FH;
      for (const fz of [1, -1]) { const z = fz * (d / 2 + 0.06); bm(0, y0 + 0.08, z, w + 0.1, 0.22, 0.14); bm(0, y0 + 1.05, z, w + 0.1, 0.12, 0.12);
        if (f === 0 && fz === 1 && o.shop) continue;
        const posts = new Set([-w / 2 + 0.1, w / 2 - 0.1]); xs.forEach((x) => { posts.add(x - 0.85); posts.add(x + 0.85); }); posts.forEach((x) => bm(x, y0 + FH / 2, z, 0.18, FH, 0.14));
        if (f > 0) xs.slice(0, -1).forEach((x, k) => { const mx = (x + xs[k + 1]) / 2, gap = xs[k + 1] - x - 1.7; if (gap > 0.5) { bm(mx, y0 + FH * 0.55, z, 0.12, Math.hypot(gap, FH * 0.85) * 0.95, 0.1, Math.atan2(gap, FH * 0.85)); } }); }
      for (const fx of [1, -1]) { const x = fx * (w / 2 + 0.06); bm(x, y0 + 0.08, 0, 0.14, 0.22, d + 0.1); for (let z = -d / 2 + 0.1; z <= d / 2; z += d / 3 - 0.06) bm(x, y0 + FH / 2, z, 0.14, FH, 0.18);
        if (f > 0) [-1, 1].forEach((s) => bm(x, y0 + FH / 2, s * d / 6, 0.1, FH * 1.1, 0.12, 0, 0).rotation.set(s * 0.7, 0, 0)); }
    }
  }
  // fenêtres et volets : façade, arrière et pignons
  for (let f = 0; f < fl; f++) { const y = base + f * FH + 1.6;
    xs.forEach((x, k) => {
      for (const face of [1, -1]) {
        if (f === 0 && face === 1 && (o.shop ? true : k === Math.floor(nw / 2))) continue;
        const wu = windowUnit({ w: 1.1, h: 1.45, shutter: o.style === "pierre" && f === 0 ? null : shut, flowers: face === 1 && f > 0 && (k + f) % 2 === 0 ? flw : null, seed: o.seed * 7 + k + f * 3, trim: "#fbf6ea" });
        wu.position.set(x, y, face * (d / 2 + 0.03)); wu.rotation.y = face === 1 ? 0 : Math.PI; g.add(wu);
      } });
    if (d > 5) for (const fx of [1, -1]) { const wu = windowUnit({ w: 0.9, h: 1.3, shutter: shut }); wu.position.set(fx * (w / 2 + 0.03), y, 0); wu.rotation.y = fx * Math.PI / 2; g.add(wu); }
  }
  // balcon en fer forgé
  if (o.balcony && fl > 1) { const by = base + FH + 0.28, bw = Math.min(w - 0.6, 3.6); add(g, rbox(bw, 0.16, 0.9, 0.05), C("#efe7d6"), 0, by, d / 2 + 0.45);
    for (let x = -bw / 2 + 0.1; x <= bw / 2; x += 0.22) add(g, cyl(0.025, 0.025, 0.9, 4), C("#1d3557"), x, by + 0.5, d / 2 + 0.86); add(g, cyl(0.045, 0.045, bw, 5), C("#1d3557"), 0, by + 0.96, d / 2 + 0.86, 0, 0, Math.PI / 2);
    for (let k = 0; k < 3; k++) { add(g, cyl(0.2, 0.15, 0.3, 8), C("#c0663a"), -bw / 2 + 0.4 + k * (bw - 0.8) / 2, by + 0.25, d / 2 + 0.55); add(g, sph(0.27, 7), C(flw[k % 3]), -bw / 2 + 0.4 + k * (bw - 0.8) / 2, by + 0.55, d / 2 + 0.55); } }
  // rez-de-chaussée : porte ou boutique avec store et enseigne
  const du = doorUnit({ door: shade(shut, 0.9), trim: "#fbf6ea" }); du.position.set(o.shop ? -w / 2 + 1.1 : xs[Math.floor(nw / 2)], base, d / 2 + 0.03); g.add(du);
  lantern(g, (o.shop ? -w / 2 + 1.1 : xs[Math.floor(nw / 2)]) + 1.05, base + 2.4, d / 2);
  if (o.shop) { const sw = w - 3.0, sx = 0.75;
    add(g, boxUV(sw, 2.1, 0.1), Mt.glass(), sx, base + 1.35, d / 2 + 0.03);
    for (let k = 0; k <= 3; k++) add(g, rbox(0.14, 2.3, 0.22, 0.04), C(o.shopC || "#1d4e89"), sx - sw / 2 + (k * sw) / 3, base + 1.35, d / 2 + 0.1);
    add(g, rbox(sw + 0.3, 0.5, 0.3, 0.06), C(o.shopC || "#1d4e89"), sx, base + 0.25, d / 2 + 0.1); add(g, rbox(sw + 0.3, 0.16, 0.3, 0.04), C(o.shopC || "#1d4e89"), sx, base + 2.5, d / 2 + 0.1);
    awning(g, w - 0.4, base + 2.95, d / 2 + 0.05, o.awn ? o.awn[0] : "#e63946", o.awn ? o.awn[1] : "#ffffff");
    if (o.sign) { add(g, rbox(Math.min(w - 1, 4.6), 0.75, 0.14, 0.05), Mt.sign(o.sign, o.signBg || "#1d4e89", "#ffe8a3"), sx, base + 3.35, d / 2 + 1.45); }
    // présentoir devant la vitrine
    for (let k = 0; k < 3; k++) { add(g, rbox(0.8, 0.45, 0.55, 0.05), Mt.wood("#b07a45"), sx - 1.2 + k * 1.2, base + 0.25, d / 2 + 0.75); add(g, sph(0.13, 6), C(["#ff6b35", "#ffd166", "#06d6a0"][k]), sx - 1.2 + k * 1.2, base + 0.55, d / 2 + 0.75, 0, 0, 0, 2.2, 0.7, 1.6); }
  }
  // gouttière
  add(g, cyl(0.07, 0.07, top - base, 6), C("#8a9bb0"), w / 2 - 0.15, base + (top - base) / 2, d / 2 + 0.15);
  // toit à deux pans, débords, pignons, faîtage, cheminée, lucarnes
  const rh = Math.max(2.6, d * 0.55), ov = 0.45, slope = Math.hypot(d / 2 + ov, rh * (d / 2 + ov) / (d / 2)), ang = Math.atan2(rh, d / 2);
  const prism = add(g, geo(`gab${w}|${d}|${rh}`, () => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, rh); s.closePath(); const q = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); q.translate(0, 0, -w / 2); q.rotateY(Math.PI / 2); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); return q; }), wallM, 0, top, 0);
  if (o.style === "colombage") for (const fx of [1, -1]) { const x = fx * (w / 2 + 0.07); add(g, boxUV(0.14, rh, 0.16, 1), beamM, x, top + rh / 2, 0); [-1, 1].forEach((s) => add(g, boxUV(0.14, Math.hypot(d / 2, rh), 0.14, 1), beamM, x, top + rh / 2, s * d / 4, -s * Math.atan2(d / 2, rh), 0, 0)); }
  const roofM = Mt.roof(roofC);
  [-1, 1].forEach((s) => { const sl = add(g, geo(`rs${w}|${slope}`, () => { const q = new THREE.BoxGeometry(w + 2 * ov, 0.3, slope), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w + 2 * ov) / 1.6, uv.getY(i) * slope / 1.6); return q; }), roofM, 0, top + rh / 2 + 0.12, s * (d / 4 + ov / 2 - 0.05));
    sl.rotation.x = s * ang; });
  add(g, cyl(0.2, 0.2, w + 2 * ov + 0.1, 8), C(shade(roofC, 0.7)), 0, top + rh + 0.2, 0, 0, 0, Math.PI / 2);
  for (let k = 0; k < Math.floor(w / 1.4); k++) add(g, sph(0.12, 5), C(shade(roofC, 0.65)), -w / 2 - ov + 0.4 + k * 1.4, top + rh + 0.4, 0);
  const cx = w * (R() < 0.5 ? 0.3 : -0.3); add(g, boxUV(1.0, 2.6, 0.9, 0.6), mat("brick", { map: T("brick", () => stoneBlocks("#b5583a")) }), cx, top + rh * 0.75 + 0.7, -d * 0.12);
  add(g, rbox(1.25, 0.22, 1.15, 0.05), C("#e8dfcc"), cx, top + rh * 0.75 + 2.05, -d * 0.12); [-0.22, 0.22].forEach((dx) => add(g, cyl(0.13, 0.16, 0.5, 8), C("#c0663a"), cx + dx, top + rh * 0.75 + 2.35, -d * 0.12));
  if (w > 6.2) xs.filter((_, k) => k % 2 === 0 || nw < 3).forEach((x) => { const dg = grp(g, x, top + rh * 0.2, d / 2 * 0.45 + 0.3); add(dg, boxUV(1.5, 1.6, 1.6), wallM, 0, 0.8, 0);
    add(dg, geo("dormR", () => new THREE.ConeGeometry(1.25, 1.1, 4, 1)), roofM, 0, 2.05, 0, 0, Math.PI / 4, 0, 1, 1, 1.15);
    const wu = windowUnit({ w: 0.8, h: 0.95, trim: "#fbf6ea" }); wu.position.set(0, 0.85, 0.82); dg.add(wu); });
  // jardinières au pied de la façade
  if (o.planters) [-1, 1].forEach((s) => { const px = s * (w / 2 - 0.7); add(g, rbox(1.2, 0.6, 0.7, 0.07), Mt.wood("#8a5a33"), px, base + 0.3, d / 2 + 0.55); for (let k = 0; k < 5; k++) add(g, geo("hyd", () => new THREE.IcosahedronGeometry(0.3, 1)), C(flw[k % 3]), px - 0.45 + k * 0.22, base + 0.75 + (k % 2) * 0.12, d / 2 + 0.55 + (k % 2 ? 0.12 : -0.1)); });
  return g;
}

/* ================= bateaux ================= */
function hullGeo(L, B, H, c, big) {
  return geo(`hull${L}${B}${H}${c.join()}${big ? 1 : 0}`, () => {
    const ST = 22, SG = 14, pos = [], col = [], idx = [], cols = c.map((x) => new THREE.Color(x));
    const f0 = big ? 0.07 : 0.1, f1 = big ? 0.8 : 0.55;
    const sec = (u) => { const hw = B / 2 * (u < f0 ? 0.84 + (u / f0) * 0.16 : u < f1 ? 1 : Math.max(0.015, Math.pow(Math.cos(((u - f1) / (1 - f1)) * Math.PI / 2), 0.75)));
      const top = big ? H * 0.38 : H * 0.38 + H * 0.35 * Math.pow(Math.max(0, u - 0.45) / 0.55, 2), keel = -H * 0.62 + (u > 0.8 ? H * 0.35 * ((u - 0.8) / 0.2) ** 2 : 0) + (u < 0.08 ? H * 0.15 * (1 - u / 0.08) : 0); return { hw, top, keel }; };
    for (let i = 0; i <= ST; i++) { const u = i / ST, x = -L / 2 + u * L, { hw, top, keel } = sec(u);
      for (let k = 0; k <= SG; k++) { const t = k / SG, a = (t - 0.5) * Math.PI, s = Math.sin(a), cc = Math.cos(a);
        const z = hw * Math.sign(s) * Math.pow(Math.abs(s), 0.55), y = keel + (top - keel) * (1 - Math.pow(cc, 1.8)); pos.push(x, y, z);
        const band = y < -0.05 ? 0 : y < (big ? 0.3 : 0.12) ? 1 : y > top - (big ? 0.6 : 0.45) ? 3 : 2; const cl = cols[band]; col.push(cl.r, cl.g, cl.b); } }
    for (let i = 0; i < ST; i++) for (let k = 0; k < SG; k++) { const a = i * (SG + 1) + k, b = a + SG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const c0 = pos.length / 3; { const { top, keel } = sec(0); pos.push(-L / 2, (top + keel) / 2, 0); const cl = cols[2]; col.push(cl.r, cl.g, cl.b); for (let k = 0; k < SG; k++) idx.push(c0, k + 1, k); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.userData.sec = sec; return g;
  });
}
function deckGeo(L, B, H, sec) {
  return geo(`deck${L}${B}${H}`, () => { const ST = 22, pos = [], uv = [], idx = [];
    for (let i = 0; i <= ST; i++) { const u = i / ST, x = -L / 2 + u * L, { hw, top } = sec(u); pos.push(x, top - 0.18, -hw * 0.97, x, top - 0.18, hw * 0.97); uv.push(x / 1.2, -hw / 1.2, x / 1.2, hw / 1.2); if (i < ST) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; });
}
function railGeo(L, B, H, sec, hgt) {
  return geo(`rail${L}${B}${H}${hgt}`, () => { const ST = 22, pos = [], idx = [];
    for (const sd of [-1, 1]) { const o = pos.length / 3; for (let i = 0; i <= ST; i++) { const u = i / ST, x = -L / 2 + u * L, { hw, top } = sec(u); pos.push(x, top - 0.05, sd * hw, x, top + hgt, sd * hw * 0.99); if (i < ST) { const a = o + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; });
}
// chalutier : coque galbée, timonerie, portique arrière, enrouleur de filet, bouées, défenses
export function trawler(o) {
  const L = o.L || 15, B = o.B || 4.8, H = o.H || 3.4, g = new THREE.Group();
  const hull = hullGeo(L, B, H, [o.anti || "#8f2d2d", "#ffffff", o.hull || "#d62f2f", o.band || "#ffffff"]), sec = hull.userData.sec;
  add(g, hull, mat("hullV", { side: THREE.DoubleSide }));
  add(g, deckGeo(L, B, H, sec), Mt.wood("#c08a52"));
  add(g, railGeo(L, B, H, sec, 0.55), mat("railW" + (o.band || "#ffffff"), { color: o.band || "#ffffff", side: THREE.DoubleSide }));
  const dy = (u) => sec(u).top - 0.18;
  // timonerie
  const wx = L * 0.12, wy = dy(0.62), wh = grp(g, wx, wy, 0);
  add(wh, rbox(3.4, 2.3, B * 0.62, 0.12), C("#fbfbf6"), 0, 1.15, 0);
  add(wh, boxUV(3.45, 0.75, B * 0.64), Mt.glass(), 0, 1.65, 0);
  for (let k = -1; k <= 1; k++) add(wh, rbox(0.12, 0.8, B * 0.66, 0.03), C("#fbfbf6"), k * 1.15, 1.65, 0);
  add(wh, rbox(4.0, 0.25, B * 0.74, 0.08), C(o.roof || "#1d3557"), 0, 2.42, 0);
  add(wh, rbox(1.6, 1.0, B * 0.5, 0.08), C("#fbfbf6"), -0.3, 3.05, 0); add(wh, boxUV(1.65, 0.4, B * 0.52), Mt.glass(), -0.3, 3.2, 0); add(wh, rbox(2.0, 0.18, B * 0.58, 0.05), C(o.roof || "#1d3557"), -0.3, 3.62, 0);
  add(wh, cyl(0.09, 0.11, 4.2, 6), C("#e9e9e0"), -0.6, 5.6, 0); add(wh, cyl(0.06, 0.06, 2.2, 5), C("#e9e9e0"), -0.6, 6.6, 0, Math.PI / 2, 0, 0); add(wh, rbox(1.4, 0.12, 0.3, 0.04), C("#333a44"), -0.6, 7.0, 0);
  add(wh, sph(0.12, 6), C("#ff4040"), -0.6, 7.75, 0); add(wh, cyl(0.12, 0.18, 0.4, 8), C("#e0b64a"), 1.2, 2.75, B * 0.2);
  [-1, 1].forEach((s) => { add(wh, ringGeo(0.38, 0.1, "#e63946", "#ffffff"), C("#ffffff"), 0.6, 1.0, s * (B * 0.31 + 0.06)); });
  // portique arrière et treuil
  const sx = -L * 0.34, sy = dy(0.12);
  [-1, 1].forEach((s) => add(g, cyl(0.16, 0.2, 4.2, 8), C(o.gantry || "#f4a21d"), sx, sy + 2.0, s * B * 0.36, s * 0.12, 0, 0.18));
  add(g, cyl(0.18, 0.18, B * 0.82, 8), C(o.gantry || "#f4a21d"), sx - 0.35, sy + 4.05, 0, Math.PI / 2, 0, 0);
  add(g, cyl(0.85, 0.85, B * 0.5, 16), Mt.net(), sx + 2.4, sy + 1.0, 0, Math.PI / 2, 0, 0); [-1, 1].forEach((s) => add(g, cyl(1.05, 1.05, 0.12, 16), C("#1d3557"), sx + 2.4, sy + 1.0, s * B * 0.26, Math.PI / 2, 0, 0));
  add(g, cyl(0.8, 0.8, 0.12, 14), C("#3d6b4f"), sx + 2.4, sy + 1.0, 0, Math.PI / 2, 0, 0, 1, 1, 1);
  // bouées de filet, caisses de pêche, défenses le long de la coque
  const R = rng(o.seed || 3);
  for (let k = 0; k < 6; k++) add(g, sph(0.26, 8), C(["#ff7b00", "#ffd60a", "#ff4d6d"][k % 3]), -L * 0.42 + R() * 1.5, dy(0.06) + 0.3, (R() - 0.5) * B * 0.6);
  for (let k = 0; k < 3; k++) add(g, rbox(0.9, 0.4, 0.6, 0.05), C(["#3a86ff", "#ff006e", "#ffbe0b"][k]), L * 0.32 + k * 0.2, dy(0.82) + 0.2 + k * 0.4, (k - 1) * 0.3);
  [-1, 1].forEach((s) => { for (let k = -2; k <= 2; k++) { const u = 0.45 + k * 0.12, { hw, top } = sec(u); add(g, tor(0.35, 0.14, 12), C("#24242a"), -L / 2 + u * L, top - 0.9, s * (hw + 0.12)); }
    for (let k = 0; k < 4; k++) { const u = 0.5 + k * 0.08, { hw, top } = sec(u); add(g, geo("pRing2", () => new THREE.TorusGeometry(0.17, 0.05, 4, 10)), C("#e0b64a"), -L / 2 + u * L, top - 0.55, s * (hw * 0.99)); add(g, geo("port", () => new THREE.CircleGeometry(0.15, 12)), Mt.glass(), -L / 2 + u * L, top - 0.55, s * (hw * 0.995 + 0.02), 0, s > 0 ? 0 : Math.PI, 0); } });
  if (o.name) [-1, 1].forEach((s) => { const u = 0.8, { hw, top } = sec(u); add(g, geo("nameP", () => new THREE.PlaneGeometry(2.6, 0.55)), Mt.sign(o.name, o.band || "#ffffff", "#1d3557"), -L / 2 + u * L, top - 0.3, s * (hw + 0.06), 0, s > 0 ? -0.35 : Math.PI + 0.35, 0); });
  // fanions sur le mât
  for (let k = 0; k < 5; k++) add(g, geo("pen", () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 0.4); s.lineTo(0.55, 0.2); s.closePath(); return new THREE.ShapeGeometry(s); }), mat("penD" + k, { color: ["#e63946", "#ffd166", "#06d6a0", "#118ab2", "#ffffff"][k], side: THREE.DoubleSide }), wx - 0.6 - k * 1.1, wy + 7.2 - k * 0.9, 0);
  return g;
}
// petite barque / pinasse
export function smallBoat(o) {
  const L = o.L || 8, B = o.B || 2.8, H = o.H || 1.8, g = new THREE.Group(), hull = hullGeo(L, B, H, [o.anti || "#3a2f6b", "#ffffff", o.hull || "#2a9d8f", "#ffffff"]), sec = hull.userData.sec;
  add(g, hull, mat("hullV", { side: THREE.DoubleSide })); add(g, deckGeo(L, B, H, sec), Mt.wood("#c99a62")); add(g, railGeo(L, B, H, sec, 0.25), mat("railW#ffffff", { color: "#ffffff", side: THREE.DoubleSide }));
  const top = sec(0.5).top - 0.18; add(g, rbox(1.8, 1.3, B * 0.6, 0.1), C("#fff8ea"), L * 0.1, top + 0.65, 0); add(g, boxUV(1.85, 0.45, B * 0.62), Mt.glass(), L * 0.1, top + 0.95, 0); add(g, rbox(2.1, 0.16, B * 0.7, 0.05), C(o.hull || "#2a9d8f"), L * 0.1, top + 1.38, 0);
  add(g, cyl(0.06, 0.08, 4.6, 6), C("#d9c7a0"), L * 0.28, top + 2.3, 0);
  add(g, geo("sailS", () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 3.6); s.lineTo(-2.4, 0.2); s.closePath(); return new THREE.ShapeGeometry(s); }), mat("sail" + (o.sail || "#c1462f"), { color: o.sail || "#c1462f", side: THREE.DoubleSide }), L * 0.26, top + 0.7, 0.05);
  add(g, ringGeo(0.3, 0.08, "#e63946", "#ffffff"), C("#fff"), L * 0.1, top + 0.7, B * 0.31);
  for (let k = 0; k < 3; k++) add(g, rbox(0.7, 0.35, 0.5, 0.05), Mt.wood("#b98552"), -L * 0.3 + k * 0.8, top + 0.2, (k - 1) * 0.5);
  return g;
}

/* ================= mobilier de quai ================= */
const NAVY = "#1d3557";
export const props = {
  bollard(g, x, y, z, rope) { add(g, cyl(0.32, 0.4, 0.75, 12), C(NAVY), x, y + 0.37, z); add(g, cyl(0.48, 0.34, 0.24, 12), C(NAVY), x, y + 0.85, z); add(g, sph(0.2, 8), C("#2b4a75"), x, y + 0.98, z); if (rope) { add(g, tor(0.42, 0.09, 14), C("#d9b77a"), x, y + 0.45, z, Math.PI / 2, 0, 0); add(g, tor(0.4, 0.09, 14), C("#cfa96a"), x, y + 0.6, z, Math.PI / 2, 0, 0); } },
  lamp(g, x, y, z) { add(g, cyl(0.28, 0.36, 0.5, 10), C(NAVY), x, y + 0.25, z); add(g, cyl(0.08, 0.11, 4.0, 8), C(NAVY), x, y + 2.4, z); add(g, tor(0.13, 0.05, 10), C("#e0b64a"), x, y + 1.3, z, Math.PI / 2, 0, 0);
    add(g, cyl(0.24, 0.14, 0.12, 8), C(NAVY), x, y + 4.45, z); add(g, cyl(0.26, 0.17, 0.62, 6), Mt.lamp(), x, y + 4.8, z); add(g, cyl(0.04, 0.36, 0.3, 6), C(NAVY), x, y + 5.25, z); add(g, sph(0.08, 6), C("#e0b64a"), x, y + 5.45, z); },
  crate(g, x, y, z, ry = 0, fish) { const c = grp(g, x, y, z, ry); add(c, rbox(1.0, 0.5, 0.7, 0.04), Mt.wood("#c69456"), 0, 0.25, 0); if (fish) { add(c, boxUV(0.9, 0.08, 0.6), C("#eef8ff"), 0, 0.48, 0); for (let k = 0; k < 4; k++) props.fish(c, -0.3 + k * 0.2, 0.55, 0, 0.5, ["#9fb3c8", "#e4a07a", "#7f9cb5", "#c5d1dc"][k]); } },
  fish(g, x, y, z, s = 1, c = "#9fb3c8", ry = 0) { const f = grp(g, x, y, z, ry); add(f, sph(0.22, 8), C(c), 0, 0, 0, 0, 0, 0, 0.45 * s, 0.35 * s, 1.6 * s); add(f, geo("tail", () => new THREE.ConeGeometry(0.12, 0.2, 4)), C(shade(c, 0.85)), 0, 0, -0.38 * s, Math.PI / 2, 0, 0, s, s * 0.4, s * 1.4); add(f, sph(0.03, 4), C("#111"), 0.06 * s, 0.03, 0.22 * s); },
  barrel(g, x, y, z) { add(g, geo("barrel", () => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.42 + 0.1 * Math.sin(t * Math.PI), t * 1.1)); } const q = new THREE.LatheGeometry(pts, 14); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i)); return q; }), Mt.wood("#a8743f"), x, y, z, 0, 0, 0);
    add(g, cyl(0.42, 0.42, 0.05, 14), C("#8a5f33"), x, y + 1.08, z); [0.18, 0.92].forEach((h) => add(g, tor(0.47 + (h > 0.5 ? -0.01 : 0), 0.035, 16), C("#3a3a40"), x, y + h, z, Math.PI / 2, 0, 0)); },
  pot(g, x, y, z, ry = 0) { const c = grp(g, x, y, z, ry); add(c, rbox(1.1, 0.12, 0.8, 0.03), Mt.wood("#8a5a33"), 0, 0.06, 0); add(c, geo("potT", () => new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12, 1, true, 0, Math.PI)), Mt.net(), 0, 0.12, 0, 0, 0, Math.PI / 2); for (const xx of [-0.5, 0, 0.5]) add(c, geo("potH", () => new THREE.TorusGeometry(0.42, 0.03, 4, 12, Math.PI)), C("#8a5a33"), xx, 0.12, 0, 0, Math.PI / 2, 0); },
  coil(g, x, y, z) { for (let k = 0; k < 3; k++) add(g, tor(0.42 - k * 0.04, 0.08, 14), C(k % 2 ? "#cfa96a" : "#dcbb80"), x, y + 0.08 + k * 0.14, z, Math.PI / 2, 0, 0); },
  ringPost(g, x, y, z, ry = 0) { const c = grp(g, x, y, z, ry); add(c, rbox(0.22, 1.7, 0.22, 0.04), Mt.wood("#7a5232"), 0, 0.85, 0); add(c, ringGeo(0.42, 0.12, "#e63946", "#ffffff"), C("#fff"), 0, 1.25, 0.18); },
  planter(g, x, y, z, ry = 0, cols = FLOW[0]) { const c = grp(g, x, y, z, ry); add(c, rbox(1.4, 0.7, 0.8, 0.08), Mt.wood("#8a5a33"), 0, 0.35, 0); for (let k = 0; k < 7; k++) add(c, geo("hyd", () => new THREE.IcosahedronGeometry(0.3, 1)), C(cols[k % 3]), -0.55 + k * 0.18, 0.85 + (k % 2) * 0.14, (k % 2 ? 0.14 : -0.12)); for (let k = 0; k < 4; k++) add(c, sph(0.22, 6), C("#4f9a3a"), -0.5 + k * 0.33, 0.7, 0.25); },
  bench(g, x, y, z, ry = 0) { const c = grp(g, x, y, z, ry); for (let k = 0; k < 3; k++) add(c, rbox(1.8, 0.07, 0.16, 0.02), Mt.wood("#a8743f"), 0, 0.48, -0.18 + k * 0.18); for (let k = 0; k < 2; k++) add(c, rbox(1.8, 0.14, 0.05, 0.02), Mt.wood("#a8743f"), 0, 0.75 + k * 0.2, -0.3);
    [-0.75, 0.75].forEach((xx) => { add(c, rbox(0.08, 0.5, 0.5, 0.02), C(NAVY), xx, 0.24, 0); add(c, rbox(0.08, 0.6, 0.06, 0.02), C(NAVY), xx, 0.8, -0.3); }); },
  table(g, x, y, z, umbrella) { add(g, cyl(0.45, 0.45, 0.05, 14), C("#fbfbf6"), x, y + 0.75, z); add(g, cyl(0.05, 0.05, 0.75, 6), C(NAVY), x, y + 0.37, z); add(g, cyl(0.28, 0.28, 0.04, 10), C(NAVY), x, y + 0.02, z);
    for (let k = 0; k < 2; k++) { const a = k * Math.PI + 0.3, cx = x + Math.cos(a) * 0.75, cz = z + Math.sin(a) * 0.75; add(g, rbox(0.42, 0.06, 0.42, 0.02), C("#c0392b"), cx, y + 0.45, cz); add(g, rbox(0.42, 0.45, 0.05, 0.02), C("#c0392b"), cx + Math.cos(a) * 0.2, y + 0.7, cz + Math.sin(a) * 0.2, 0, -a + Math.PI / 2, 0); }
    add(g, cyl(0.06, 0.06, 0.2, 6), C("#ffffff"), x, y + 0.88, z);
    if (umbrella) { add(g, cyl(0.04, 0.04, 2.4, 5), C("#eeeeee"), x, y + 1.2, z); add(g, geo("umb", () => new THREE.ConeGeometry(1.5, 0.6, 8, 1, true)), mat("umb" + umbrella, { color: umbrella, side: THREE.DoubleSide }), x, y + 2.5, z); } },
};
// personnage original de marchand (pas d'emprunt de licence)
export function vendor(o) {
  const g = new THREE.Group(), skin = o.skin || "#f1c7a3";
  add(g, cyl(0.18, 0.2, 0.8, 8), C("#2f3b52"), -0.15, 0.4, 0); add(g, cyl(0.18, 0.2, 0.8, 8), C("#2f3b52"), 0.15, 0.4, 0);
  add(g, rbox(0.3, 0.16, 0.42, 0.05), C("#ffd23f"), -0.15, 0.08, 0.06); add(g, rbox(0.3, 0.16, 0.42, 0.05), C("#ffd23f"), 0.15, 0.08, 0.06);
  add(g, cyl(0.42, 0.5, 1.05, 12), C(o.shirt || "#1d4e89"), 0, 1.3, 0); add(g, sph(0.44, 12), C(o.shirt || "#1d4e89"), 0, 1.8, 0, 0, 0, 0, 1, 0.6, 0.9);
  add(g, geo("apron", () => new THREE.CylinderGeometry(0.47, 0.55, 1.0, 12, 1, true, -0.9, 1.8)), Mt.stripes("#ffffff", "#5aa9e6"), 0, 1.15, 0.02);
  add(g, sph(0.42, 14), C(skin), 0, 2.45, 0); add(g, sph(0.1, 8), C(shade(skin, 0.9)), 0, 2.42, 0.42);
  [-1, 1].forEach((s) => { add(g, sph(0.065, 6), C("#1a1a1a"), s * 0.15, 2.55, 0.37); add(g, sph(0.08, 6), C("#f29c9c"), s * 0.25, 2.38, 0.32, 0, 0, 0, 1, 0.7, 0.5); });
  if (o.moustache) add(g, sph(0.12, 8), C("#4a3428"), 0, 2.32, 0.4, 0, 0, 0, 2.0, 0.5, 0.6); else add(g, sph(0.1, 6), C("#c0392b"), 0, 2.28, 0.38, 0, 0, 0, 1.3, 0.4, 0.5);
  if (o.hat) { add(g, cyl(0.46, 0.46, 0.08, 14), C(o.hat), 0, 2.78, 0.04); add(g, sph(0.34, 10), C(o.hat), 0, 2.82, 0, 0, 0, 0, 1, 0.5, 1); add(g, sph(0.06, 6), C("#e63946"), 0, 3.0, 0); }
  else { add(g, sph(0.44, 12), C(o.hair || "#bfbfbf"), 0, 2.58, -0.06, 0, 0, 0, 1, 0.85, 1); add(g, sph(0.2, 8), C(o.hair || "#bfbfbf"), 0, 2.95, -0.18); }
  add(g, cyl(0.11, 0.12, 0.8, 6), C(o.shirt || "#1d4e89"), -0.55, 1.5, 0.05, 0, 0, 0.35); add(g, sph(0.12, 6), C(skin), -0.68, 1.12, 0.05);
  add(g, cyl(0.11, 0.12, 0.8, 6), C(o.shirt || "#1d4e89"), 0.58, 2.05, 0.1, 0, 0, 2.6); add(g, sph(0.12, 6), C(skin), 0.78, 2.4, 0.12); props.fish(g, 0.82, 2.65, 0.15, 1.1, "#e4a07a", 0);
  return g;
}
// étal de poissonnier
export function stall(o) {
  const g = new THREE.Group(), w = o.w || 4, d = 2;
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => add(g, rbox(0.18, 2.9, 0.18, 0.05), Mt.wood("#8a5a33"), sx * (w / 2 - 0.1), 1.45, sz * (d / 2 - 0.1))));
  add(g, rbox(w, 0.95, d * 0.75, 0.06), Mt.wood("#b98552"), 0, 0.48, 0.2); add(g, rbox(w + 0.1, 0.12, d * 0.8, 0.04), C("#efe7d6"), 0, 0.98, 0.2);
  const ice = add(g, boxUV(w - 0.3, 0.18, d * 0.7), mat("ice", { color: "#ffffff", emissive: new THREE.Color("#203040") }), 0, 1.15, 0.25); ice.rotation.x = 0.25;
  const R = rng(o.seed || 2); for (let k = 0; k < Math.floor(w * 3); k++) props.fish(g, -w / 2 + 0.3 + (k % Math.floor(w * 1.5)) * 0.62, 1.3 + Math.floor(k / (w * 1.5)) * 0.2, 0.05 + Math.floor(k / (w * 1.5)) * 0.35, 0.9, ["#9fb3c8", "#e4a07a", "#7f9cb5", "#d8c7a6", "#c96d6d"][Math.floor(R() * 5)], Math.PI / 2 + (R() - 0.5) * 0.4);
  for (let k = 0; k < 3; k++) { add(g, sph(0.18, 8), C("#e63946"), -w / 2 + 0.6 + k * 0.4, 1.35, 0.75, 0, 0, 0, 1, 0.55, 1); }
  for (let k = 0; k < 3; k++) add(g, sph(0.11, 6), C("#ffd60a"), w / 2 - 0.5 - k * 0.22, 1.32, 0.8);
  // balance
  add(g, cyl(0.2, 0.26, 0.35, 10), C("#3a86ff"), w / 2 - 0.5, 1.2, -0.45); add(g, cyl(0.05, 0.05, 0.35, 5), C("#e0b64a"), w / 2 - 0.5, 1.55, -0.45); add(g, cyl(0.32, 0.22, 0.06, 12), C("#e0b64a"), w / 2 - 0.5, 1.75, -0.45);
  add(g, rbox(w + 0.6, 0.1, d + 0.9, 0.04), C("#f7f0e0"), 0, 2.95, 0.15);
  awning(g, w + 0.4, 3.0, d / 2 + 0.2, o.a || "#e63946", o.b || "#ffffff", 0.9);
  add(g, rbox(Math.min(w, 3.4), 0.6, 0.12, 0.04), Mt.sign(o.sign || "MARÉE DU JOUR", "#1d4e89", "#ffe8a3"), 0, 3.45, 0.3);
  for (let k = 0; k < 3; k++) props.crate(g, -w / 2 + 0.7 + k * 1.2, 0, -d / 2 - 0.6, 0, k !== 1);
  add(g, rbox(0.06, 0.4, 0.3, 0.02), C("#222"), -w / 2 + 0.4, 1.5, 0.85); add(g, rbox(0.5, 0.35, 0.03, 0.02), C("#2b2b2b"), -w / 2 + 0.6, 1.6, 0.98, -0.2, 0, 0);
  const v = vendor(o.vendor || {}); v.position.set(o.vx || 0.6, 0, -0.9); g.add(v);
  return g;
}
// halle aux poissons : charpente en arcs, toit bleu, verrière
export function halle(o) {
  const g = new THREE.Group(), w = o.w || 16, d = o.d || 10, H = 4.6, red = "#b8432f";
  for (let k = 0; k <= 4; k++) { const x = -w / 2 + (k * w) / 4; [-1, 1].forEach((s) => { add(g, rbox(0.5, H, 0.5, 0.08), C(red), x, H / 2, s * d / 2); add(g, rbox(0.9, 0.5, 0.9, 0.08), Mt.stone(), x, 0.25, s * d / 2); });
    add(g, geo(`arc${d}`, () => new THREE.TorusGeometry(d / 2, 0.22, 6, 20, Math.PI)), C(red), x, H, 0, 0, Math.PI / 2, 0, 1, 0.55, 1); }
  [-1, 1].forEach((s) => add(g, rbox(w + 0.6, 0.35, 0.4, 0.06), C(red), 0, H + 0.1, s * d / 2));
  add(g, geo(`hroof${w}${d}`, () => { const q = new THREE.CylinderGeometry(d / 2 + 0.8, d / 2 + 0.8, w + 1.6, 18, 1, true, 0, Math.PI); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * (w + 1.6) / 1.6); q.rotateZ(Math.PI / 2); q.scale(1, 0.62, 1); return q; }), mat("hroofM", { map: T("ti#3a62a8", () => tiles("#3a62a8")), side: THREE.DoubleSide }), 0, H + 0.1, 0);
  add(g, rbox(w * 0.6, 0.9, 2.2, 0.08), C("#f7f0e0"), 0, H + d * 0.31 + 0.6, 0); add(g, boxUV(w * 0.6 - 0.3, 0.5, 2.25), Mt.glass(), 0, H + d * 0.31 + 0.6, 0); add(g, rbox(w * 0.6 + 0.4, 0.2, 2.6, 0.05), C("#3a62a8"), 0, H + d * 0.31 + 1.15, 0);
  [-1, 1].forEach((s) => { add(g, geo(`hgab${d}`, () => new THREE.CircleGeometry(d / 2, 18, 0, Math.PI)), Mt.wall("#f6e7c8"), s * (w / 2 + 0.05), H + 0.05, 0, 0, s * Math.PI / 2, 0, 1, 0.62, 1);
    add(g, geo("rose", () => new THREE.CircleGeometry(1.1, 16)), Mt.glass(), s * (w / 2 + 0.12), H + 1.4, 0, 0, s * Math.PI / 2, 0); add(g, tor(1.15, 0.12, 18), C(red), s * (w / 2 + 0.14), H + 1.4, 0, 0, Math.PI / 2, 0); });
  add(g, rbox(6, 1.0, 0.16, 0.05), Mt.sign("HALLE AUX POISSONS", "#b8432f", "#fff3c4", 768, 128), 0, H + 1.0, d / 2 + 0.35);
  return g;
}
// mouettes qui tournent au-dessus du port
export function gulls(parent, anim, cx, cy, cz, n = 6) {
  const g = grp(parent, cx, cy, cz), list = [];
  const wm = new THREE.MeshLambertMaterial({ color: "#ffffff" }), bk = new THREE.MeshLambertMaterial({ color: "#f4a21d" }), wg = new THREE.MeshLambertMaterial({ color: "#e9eef2" });
  for (let k = 0; k < n; k++) { const b = grp(g); add(b, sph(0.3, 8), wm, 0, 0, 0, 0, 0, 0, 1, 0.8, 2); add(b, geo("beak", () => new THREE.ConeGeometry(0.08, 0.3, 4)), bk, 0, 0, 0.7, Math.PI / 2);
    const wl = add(b, boxUV(1.4, 0.06, 0.45), wg, -0.75, 0.1, 0), wr = add(b, boxUV(1.4, 0.06, 0.45), wg, 0.75, 0.1, 0); list.push({ b, wl, wr, r: 14 + k * 5, h: k * 1.8, sp: 0.25 + k * 0.03, ph: k * 1.3 }); }
  anim.push((t) => list.forEach((q) => { const a = t * q.sp + q.ph; q.b.position.set(Math.cos(a) * q.r, q.h + Math.sin(t * 0.7 + q.ph) * 1.5, Math.sin(a) * q.r); q.b.rotation.set(0, -a, 0.35); const f = Math.sin(t * 6 + q.ph) * 0.4; q.wl.rotation.z = f; q.wr.rotation.z = -f; }));
}

/* ================= secteur 1 : quai de pêche, rangée de maisons, marché ================= */
// eau du port, déclarée avant le terrain (le terrain se creuse dessous)
export function portWaters(C0) {
  const { n, px, py, pz, rx, rz, HB } = C0, idx = (i) => ((i % n) + n) % n;
  let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += px[i]; cz += pz[i]; } cx /= n; cz /= n;
  const A = -16, B = (() => { const h0 = Math.atan2(px[3] - px[0], pz[3] - pz[0]); for (let i = 4; i < n / 3; i++) { let d = Math.atan2(px[i + 2] - px[i], pz[i + 2] - pz[i]) - h0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.12) return i - 6; } return 74; })(), a = idx(A), b = idx(B), ax0 = px[b] - px[a], az0 = pz[b] - pz[a], L = Math.hypot(ax0, az0), ax = ax0 / L, az = az0 / L;
  let ox = -az, oz = ax; const mid = idx((A + B) >> 1); if ((px[mid] - cx) * ox + (pz[mid] - cz) * oz < 0) { ox = -ox; oz = -oz; }
  let edge = -Infinity, ymin = Infinity; for (let i = A; i <= B; i++) { const j = idx(i); edge = Math.max(edge, (px[j] - px[a]) * ox + (pz[j] - pz[a]) * oz + HB[j]); ymin = Math.min(ymin, py[j]); }
  edge += 12; const hw = 250, ccx = (px[a] + px[b]) / 2, ccz = (pz[a] + pz[b]) / 2, base = (ccx - px[a]) * ox + (ccz - pz[a]) * oz;
  const bed = ymin - 7.5;
  return { kind: "basin", port: true, A, B, ox, oz, edge, a0: [px[a], pz[a]], x: ccx + ox * (edge - base + hw), z: ccz + oz * (edge - base + hw), ax, az, hl: L / 2 + 8, hw, ship: null, bed, wy: bed + 3.6 };
}

export function portArt(K) {
  const { group, anim, n, px, py, pz, rx, ry, rz, HB, at, terrainH, near, dock, clear } = K;
  const idx = (i) => ((i % n) + n) % n, claims = [], root = new THREE.Group(), show = {}, placed = [], camCols = [];
  const footMin = (x, z, ry, w, d) => { const c = Math.cos(ry), sn = Math.sin(ry); let m = Infinity; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) m = Math.min(m, terrainH(x + c * u * w / 2 + sn * v * d / 2, z - sn * u * w / 2 + c * v * d / 2)); return m; };
  const footMax = (x, z, ry, w, d) => { const c = Math.cos(ry), sn = Math.sin(ry); let m = -Infinity; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) m = Math.max(m, terrainH(x + c * u * w / 2 + sn * v * d / 2, z - sn * u * w / 2 + c * v * d / 2)); return m; };
  const wetAny = (x, z) => (K.waters || []).some((r) => { const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax; return r.kind === "river" ? Math.abs(al) < r.w + 16 && Math.abs(ac) < r.len + 40 : Math.abs(al) < r.hl + 12 && Math.abs(ac) < r.hw + 12; });
  const claim = (x, z, r) => claims.push([x, z, r]);
  const wetQ = (x, z) => { const al = (x - dock.x) * dock.ax + (z - dock.z) * dock.az, ac = (x - dock.x) * -dock.az + (z - dock.z) * dock.ax; return Math.abs(al) < dock.hl + 12 && Math.abs(ac) < dock.hw + 12; };
  const free = (x, z, r) => near(x, z, r + 30).every((i) => Math.hypot(px[i] - x, pz[i] - z) > HB[i] + r);
  const freeRect = (cx, cz, ry, w, d, m) => { const c = Math.cos(ry), s = Math.sin(ry); for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const x = cx + c * u * w / 2 + s * v * d / 2, z = cz - s * u * w / 2 + c * v * d / 2;
    if (!near(x, z, 40).every((i) => Math.hypot(px[i] - x, pz[i] - z) > HB[i] + m)) return false; if (claims.some(([qx, qz, r]) => Math.hypot(qx - x, qz - z) < r)) return false; } return true; };
  const R = rng(4242), sg = (j) => Math.sign((rx[j] * dock.ox + rz[j] * dock.oz) || 1); // côté du quai
  const hl = (j) => Math.hypot(rx[j], rz[j]) || 1;
  // ---- quai : dallage, mur de quai, bollards, réverbères, guirlandes
  const P = [], Q = [], W = [];
  for (let i = dock.A; i <= dock.B; i++) { const j = idx(i), s = sg(j), ux = rx[j] / hl(j), uz = rz[j] / hl(j), dv = (px[j] - dock.a0[0]) * dock.ox + (pz[j] - dock.a0[1]) * dock.oz, cs = (ux * dock.ox + uz * dock.oz) * s;
    const lin = HB[j] + 0.25, lout = (dock.edge - dv) / Math.max(0.3, cs), p0 = at(j, s * lin, 0), y = p0[1] - 0.02;
    P.push([p0[0], y, p0[2]]); Q.push([px[j] + ux * s * lout, y, pz[j] + uz * s * lout]); W.push(j); }
  const strip = (A, B, m, uvk = 3, vk) => { const pos = [], uv = [], ix = []; let acc = 0; for (let k = 0; k < A.length; k++) { if (k) acc += Math.hypot(A[k][0] - A[k - 1][0], A[k][2] - A[k - 1][2]); pos.push(...A[k], ...B[k]); const wd = Math.hypot(B[k][0] - A[k][0], B[k][1] - A[k][1], B[k][2] - A[k][2]); uv.push(0, acc / uvk, wd / (vk || uvk), acc / uvk); if (k) { const o = (k - 1) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const me = new THREE.Mesh(g, m); me.material.side = THREE.DoubleSide; root.add(me); return me; };
  strip(P, Q, Mt.sidewalk(), 3);
  strip(Q, Q.map((q) => [q[0], dock.bed - 0.5, q[2]]), Mt.quay(), 2.2, 2.2);
  strip(Q, Q.map((q) => [q[0] + dock.ox * 0.6, q[1] + 0.02, q[2] + dock.oz * 0.6]), Mt.stone(), 1.5);
  strip(Q.map((q) => [q[0] + dock.ox * 0.6, q[1] + 0.02, q[2] + dock.oz * 0.6]), Q.map((q) => [q[0] + dock.ox * 0.6, dock.bed, q[2] + dock.oz * 0.6]), Mt.quay(), 2.2, 2.2);
  // pas d'eau entre la route et le quai : un muret ferme le dessous du dallage aux deux bouts
  [0, P.length - 1].forEach((k) => strip([P[k], Q[k]], [[P[k][0], dock.bed, P[k][2]], [Q[k][0], dock.bed, Q[k][2]]], Mt.quay(), 2.2, 2.2));
  const qd = (k) => { const a = Q[Math.max(0, k - 1)], b = Q[Math.min(Q.length - 1, k + 1)]; return Math.atan2(b[0] - a[0], b[2] - a[2]); };
  const inward = (k, t) => [Q[k][0] + (P[k][0] - Q[k][0]) * t, Q[k][1], Q[k][2] + (P[k][2] - Q[k][2]) * t];
  // grue portique au bout du quai : pieds côté quai sur le dallage, pieds côté mer sur des piliers
  const craneK = Math.floor(0.93 * (Q.length - 1)); { const k = craneK, span = 20, q = inward(k, 0.18), ryC = Math.atan2(-dock.oz, dock.ox), cx = q[0] + dock.ox * span / 2, cz = q[2] + dock.oz * span / 2, yC = q[1];
    const hg = grp(root, cx, yC, cz, ryC); hg.userData.base = yC; hg.add(gantryCrane({ span, h: 22, boom: 14, trolley: span * 0.55, hookY: 9 }));
    for (const sz of [-5, 5]) add(hg, cyl(1.5, 1.8, yC - dock.bed + 0.5, 14), Mt.quay(), span / 2, -(yC - dock.bed) / 2 + 0.2, sz);
    show.crane = [cx, yC, cz, ryC, 30, 14, 26]; placed.push({ kind: "grue", x: cx, z: cz, y: yC, w: span + 3, d: 11, ry: ryC, h: 30, surf: "quai", water: true }); }
  const nearCrane = (k) => Math.abs(k - craneK) < 7;
  let lampK = []; for (let k = 2; k < Q.length - 2; k += 4) { if (nearCrane(k)) continue; const q = inward(k, 0.06); props.bollard(root, q[0], q[1], q[2], k % 8 === 2); }
  for (let k = 5; k < Q.length - 3; k += 11) { if (nearCrane(k)) continue; const q = inward(k, 0.5); props.lamp(root, q[0], q[1], q[2]); lampK.push([q[0], q[1] + 4.9, q[2]]); }
  for (let k = 0; k < lampK.length - 1; k++) { const a = lampK[k], b = lampK[k + 1], pts = []; for (let t = 0; t <= 12; t++) { const u = t / 12; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 1.2, a[2] + (b[2] - a[2]) * u)); }
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.025, 4), C("#444"));
    for (let t = 1; t < 12; t++) { const p = pts[t], q = pts[t + 1]; add(root, geo("flag", () => { const s = new THREE.Shape(); s.moveTo(-0.28, 0); s.lineTo(0.28, 0); s.lineTo(0, -0.55); s.closePath(); return new THREE.ShapeGeometry(s); }), mat("flagD" + (t % 5), { color: ["#e63946", "#ffd166", "#06d6a0", "#118ab2", "#ffffff"][t % 5], side: THREE.DoubleSide }), p.x, p.y, p.z, 0, Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2, 0); } }
  // accessoires du quai, groupés comme sur un vrai quai de pêche
  for (let k = 3; k < Q.length - 3; k += 7) { const q = inward(k, 0.3 + R() * 0.3), r = qd(k), kind = Math.floor(R() * 5); if ([0.47, 0.69].some((t) => Math.abs(k - t * (Q.length - 1)) < 5) || nearCrane(k)) continue;
    if (kind === 0) { props.crate(root, q[0], q[1], q[2], r, true); props.crate(root, q[0] + Math.sin(r) * 1.1, q[1], q[2] + Math.cos(r) * 1.1, r + 0.1, true); props.crate(root, q[0] + Math.sin(r) * 0.5, q[1] + 0.5, q[2] + Math.cos(r) * 0.5, r - 0.15, false); }
    else if (kind === 1) { props.barrel(root, q[0], q[1], q[2]); props.barrel(root, q[0] + Math.sin(r) * 1.0, q[1], q[2] + Math.cos(r) * 1.0); props.coil(root, q[0] + Math.cos(r) * 1.2, q[1], q[2] - Math.sin(r) * 1.2); }
    else if (kind === 2) { props.pot(root, q[0], q[1], q[2], r); props.pot(root, q[0], q[1] + 0.55, q[2], r + 0.2); props.pot(root, q[0] + Math.sin(r) * 1.2, q[1], q[2] + Math.cos(r) * 1.2, r); }
    else if (kind === 3) { props.ringPost(root, q[0], q[1], q[2], r + Math.PI / 2); props.coil(root, q[0] + Math.sin(r) * 1.0, q[1], q[2] + Math.cos(r) * 1.0); }
    else { props.bench(root, q[0], q[1], q[2], r - Math.PI / 2); props.planter(root, q[0] + Math.sin(r) * 2.0, q[1], q[2] + Math.cos(r) * 2.0, r - Math.PI / 2, FLOW[k % 3]); } }
  [0.47, 0.69].forEach((t, m) => { const k = Math.floor(t * (Q.length - 1)), q = inward(k, 0.42), ry0 = Math.atan2(P[k][0] - Q[k][0], P[k][2] - Q[k][2]), st = grp(root, q[0], q[1], q[2], ry0);
    st.add(stall({ w: 4, sign: m ? "HUÎTRES" : "POISSONS FRAIS", a: m ? "#2a9d8f" : "#e63946", b: "#ffffff", seed: 21 + m, vendor: m ? { hair: "#6b4a2b", shirt: "#e76f51", skin: "#c68b5e" } : { hat: "#1d3557", moustache: true, shirt: "#3a86ff" } })); show["stall" + m] = [q[0], q[1], q[2], ry0, 5, 4, 4]; placed.push({ kind: "étal", x: q[0], z: q[2], y: q[1], w: 5, d: 4, ry: ry0, h: 4, surf: "quai" }); });
  // ---- bateaux amarrés (ils flottent et se balancent)
  const boats = [], bspec = [
    { k: 0.16, f: trawler, o: { L: 16, B: 5, H: 3.4, hull: "#d62f2f", name: "LA MOUETTE", seed: 3 } },
    { k: 0.38, f: smallBoat, o: { L: 9, hull: "#2a9d8f", sail: "#c1462f" } },
    { k: 0.58, f: trawler, o: { L: 14, B: 4.6, H: 3.2, hull: "#1d6fb8", band: "#ffffff", gantry: "#ffd166", roof: "#c0392b", name: "BELLE-ÎLE", seed: 5 } },
    { k: 0.8, f: smallBoat, o: { L: 8, hull: "#f4a21d", anti: "#1d3557", sail: "#ffffff" } }];
  bspec.forEach((b, m) => { const k = Math.floor(b.k * (Q.length - 1)), r = qd(k), body = b.f(b.o), baked = bake(body), B0 = b.o.B || 2.8, off = B0 / 2 + 1.0;
    const x = Q[k][0] + dock.ox * off, z = Q[k][2] + dock.oz * off, holder = grp(group, x, dock.wy, z, r + Math.PI / 2); holder.add(baked); boats.push({ holder, ph: m * 1.7 }); placed.push({ kind: "bateau", x, z, y: dock.wy, w: (b.o.L || 8) + 1, d: (b.o.B || 2.8) + 0.5, ry: r + Math.PI / 2, h: 4, water: true }); if (m === 0) show.boat = [x, dock.wy, z, r + Math.PI / 2, b.o.L, 5, 8];
    props.bollard(root, ...inward(k, 0.06)); const q2 = inward(k, 0.06), pts = [new THREE.Vector3(q2[0], q2[1] + 0.6, q2[2]), new THREE.Vector3((q2[0] + x) / 2, (q2[1] + dock.wy) / 2 - 0.3, (q2[2] + z) / 2), new THREE.Vector3(x - dock.ox * B0 * 0.4, dock.wy + 1.2, z - dock.oz * B0 * 0.4)];
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.05, 5), C("#cfa96a")); });
  anim.push((t) => boats.forEach((b) => { b.holder.position.y = dock.wy + Math.sin(t * 1.1 + b.ph) * 0.12; b.holder.rotation.z = Math.sin(t * 0.8 + b.ph) * 0.025; b.holder.rotation.x = Math.sin(t * 0.6 + b.ph) * 0.015; }));
  for (let k = 0; k < P.length; k += 3) claim((P[k][0] + Q[k][0]) / 2, (P[k][2] + Q[k][2]) / 2, Math.hypot(P[k][0] - Q[k][0], P[k][2] - Q[k][2]) / 2 + 2);
  // ---- rangée de maisons face au quai, de l'autre côté de la route
  const pal = [
    { style: "colombage", floors: 3, w: 6.5, d: 7, shop: true, sign: "CRÊPERIE", awn: ["#2a9d8f", "#ffffff"], shopC: "#2a6f6b", planters: true },
    { style: "enduit", floors: 3, w: 7.5, d: 8, balcony: true, wall: "#f6d36b", shutter: "#2f6fb0", planters: true },
    { style: "colombage", floors: 2, w: 5.5, d: 7 },
    { style: "pierre", floors: 3, w: 8.5, d: 9, shop: true, sign: "CAFÉ DU PORT", awn: ["#c0392b", "#ffffff"], shopC: "#7a1f1f" },
    { style: "enduit", floors: 3, w: 6.0, d: 7, wall: "#f3a6a0", shutter: "#f0f0ea", balcony: true },
    { style: "colombage", floors: 3, w: 7.0, d: 8, shop: true, sign: "POISSONNERIE", awn: ["#1d4e89", "#ffffff"] },
    { halle: true, w: 16, d: 10 },
    { style: "enduit", floors: 2, w: 6.5, d: 7, wall: "#a9d6e5", shutter: "#c0392b", planters: true },
    { style: "enduit", floors: 3, w: 7.0, d: 8, wall: "#ffe3b8", shutter: "#3a9d8f", balcony: true },
    { style: "colombage", floors: 2, w: 6.0, d: 7, shop: true, sign: "BOULANGERIE", awn: ["#f4a21d", "#ffffff"], shopC: "#8a4b14" },
    { style: "pierre", floors: 3, w: 7.5, d: 8.5 }];
  const SW = 6.5; // trottoir entre la route et les façades
  const row = (A, B, sideFn, pal, maxN, first, off0 = 0) => {
    let h = 0; const ok = [], pts = [];
    for (let i = A; i <= B; i++) { const j = idx(i), s = sideFn(j), ux = rx[j] / hl(j), uz = rz[j] / hl(j), p0 = at(j, s * (HB[j] + 0.25), 0), q = [px[j] + ux * s * (HB[j] + SW + 3.5), p0[1] - 0.02, pz[j] + uz * s * (HB[j] + SW + 3.5)];
      const m = [(p0[0] + q[0]) / 2, (p0[2] + q[2]) / 2], good = free(q[0], q[2], 1) && free(m[0], m[1], 0.5) && !claims.some(([cx, cz, r]) => Math.hypot(cx - q[0], cz - q[2]) < r) && !(dock.port && wetQ(q[0], q[2]));
      ok.push(good); pts.push([[p0[0], p0[1] - 0.02, p0[2]], q]); }
    let run = []; const flush = () => { if (run.length > 2) { strip(run.map((r) => r[0]), run.map((r) => r[1]), Mt.sidewalk(), 3); strip(run.map((r) => r[1]), run.map((r) => [r[1][0], r[1][1] - 3.5, r[1][2]]), Mt.stone(), 2); } run = []; };
    pts.forEach((pp, k) => { if (ok[k]) run.push(pp); else flush(); }); flush();
  for (let i = A + 1; i <= B - 2 && h < maxN;) { const o = Object.assign({ seed: 11 + (h + off0) * 5 }, pal[(h + off0) % pal.length]); if (o.halle && h >= pal.length) { h++; continue; } const j = idx(i); if (!ok[i - A]) { i++; continue; } const s = sideFn(j), ux = rx[j] / hl(j), uz = rz[j] / hl(j), off = HB[j] + SW + o.d / 2;
    const x = px[j] + ux * s * off, z = pz[j] + uz * s * off, ryH = Math.atan2(-ux * s, -uz * s); if (!freeRect(x, z, ryH, o.w + 0.4, o.d + 0.4, 1.5)) { i += 2; continue; }
    if (footMax(x, z, ryH, o.w + 0.4, o.d + 0.4) > py[j] + 0.3 || footMin(x, z, ryH, o.w + 0.4, o.d + 0.4) < py[j] - 8) { i += 2; continue; } // pas de maison à moitié enterrée dans la colline
    const PLn = Math.max(8, py[j] - footMin(x, z, ryH, o.w + 2.4, o.d + 2.4) + 1.5); o.plinth = PLn;
    const hs = o.halle ? halle(o) : house(o), hg = grp(root, x, py[j] - 0.02, z, ryH);
    if (o.halle) { show.halle = [x, py[j], z, ryH, 16, 10, 9]; add(hg, boxUV(o.w + 2, PLn, o.d + 2, 3), Mt.sidewalk(), 0, -PLn / 2, 0);
      [[-5, "MARÉE DU JOUR", "#e63946"], [0, "CRABES & HOMARDS", "#1d4e89"], [5, "COQUILLAGES", "#2a9d8f"]].forEach(([dx, sgn, c], k) => { const st = grp(hg, dx, 0, 0.5, 0); st.add(stall({ w: 3.6, sign: sgn, a: c, b: "#ffffff", seed: 7 + k, vendor: [{ hat: "#1d4e89", moustache: true, shirt: "#2a6f6b" }, { hair: "#d9d0c1", shirt: "#c0392b", skin: "#e8b48c" }, { hat: "#e63946", shirt: "#1d4e89", skin: "#a8714a" }][k] })); });
      gulls(group, anim, x, py[j] + 16, z, 5); } hs.userData.base = py[j]; hg.add(hs); placed.push({ kind: o.halle ? "halle" : "maison", x, z, y: py[j] - 0.02, w: o.w + (o.halle ? 2 : 0.4), d: o.d + (o.halle ? 2 : 0.4), ry: ryH, plinth: PLn - 0.3, h: o.halle ? 9 : o.floors * 3 + 4 }); if (h === 0 && first) show.house = [x, py[j], z, ryH, o.w, o.d, o.floors * 3 + 5]; hg.userData.base = py[j] - 0.02; claim(x, z, Math.max(o.w, o.d) / 2 + 1);
    // terrasse / réverbère / jardinière devant la maison
    const fx = px[j] + ux * s * (HB[j] + 2.6), fz = pz[j] + uz * s * (HB[j] + 2.6);
    if (o.sign === "CAFÉ DU PORT") { for (let k = -1; k <= 1; k++) props.table(root, fx + uz * k * 2.4 * s, py[j], fz - ux * k * 2.4 * s, ["#e63946", "#ffd166", "#2a9d8f"][k + 1]); }
    else if (h % 3 === 1) props.lamp(root, fx, py[j], fz); else if (h % 3 === 2) props.planter(root, fx, py[j], fz, Math.atan2(-uz, ux), FLOW[h % 3]);
    h++; i += Math.ceil((o.w + 0.35) / 2.0); }
  };
  row(dock.A + 4, dock.B - 2, (j) => -sg(j), pal, pal.length * 2, true);
  const pal2 = [
    { style: "enduit", floors: 3, w: 6.5, d: 7, wall: "#c9e4c5", shutter: "#2f6fb0", shop: true, sign: "GLACES", awn: ["#f28cb1", "#ffffff"], shopC: "#b0467a", planters: true },
    { style: "colombage", floors: 3, w: 6.0, d: 7, balcony: true },
    { style: "enduit", floors: 2, w: 7.0, d: 7, wall: "#f7c59f", shutter: "#3a9d8f" },
    { style: "pierre", floors: 3, w: 8.0, d: 8.5, shop: true, sign: "BAR DES MARINS", awn: ["#1d3557", "#ffd166"], shopC: "#1d3557" },
    { style: "colombage", floors: 2, w: 5.5, d: 7, planters: true },
    { style: "enduit", floors: 3, w: 6.5, d: 7.5, wall: "#ffe3b8", shutter: "#c0392b", balcony: true },
    { style: "colombage", floors: 3, w: 6.5, d: 7, shop: true, sign: "SOUVENIRS", awn: ["#06d6a0", "#ffffff"], shopC: "#2a6f6b" },
    { style: "enduit", floors: 3, w: 7.0, d: 8, wall: "#a9d6e5", shutter: "#f0f0ea" }];
  [-1, 1].forEach((sd, m) => row(dock.B + 6, dock.B + 100, () => sd, pal2, 14, false, m * 3));
  gulls(group, anim, dock.x, dock.wy + 18, dock.z, 7);
  // ---- la grue géante au centre de la spirale
  (K.helix || []).forEach(([ha, hb], m) => { let cx = 0, cz = 0, c = 0, rr = Infinity, ymin = Infinity, ymax = -Infinity; for (let i = ha; i <= hb; i++) { const j = idx(i); cx += px[j]; cz += pz[j]; c++; ymin = Math.min(ymin, py[j]); ymax = Math.max(ymax, py[j]); } cx /= c; cz /= c;
    // centre réel : le point le plus dégagé de toute route (la spirale n'est pas parfaitement concentrique)
    { let best = -Infinity, bx = cx, bz = cz; for (let gx = -24; gx <= 24; gx += 1.5) for (let gz = -24; gz <= 24; gz += 1.5) { const x = cx + gx, z = cz + gz; let m = Infinity; for (const i of near(x, z, 40)) m = Math.min(m, Math.hypot(px[i] - x, pz[i] - z) - HB[i]); if (m > best) { best = m; bx = x; bz = z; } } cx = bx; cz = bz; rr = best; }
    const gy = Math.min(terrainH(cx, cz), ymin - 1.5), H = Math.max(95, ymax - gy + 70), mast = Math.max(3, Math.min(9, (rr - 1.2) * 1.25));
    const low = footMin(cx, cz, 0.6, mast + 6, mast + 6), wetC = wetAny(cx, cz), bot = Math.min(low, wetC ? K.groundY - 2 : low) - 1, pierH = gy - bot; if (pierH > 1.5) add(root, boxUV(mast + 5, pierH, mast + 5, 2.2), Mt.quay(), cx, gy - pierH / 2, cz, 0, 0.6, 0);
    const gcG = grp(root, cx, gy, cz, 0.6); gcG.userData.base = gy; gcG.add(giantCrane({ h: H, mast, jib: 95, cjib: 32, hookY: Math.max(ymax + 18, 40) - gy + gy * 0 }));
    // poutres qui portent la route sur la grue (la spirale ne flotte pas)
    for (let i = ha; i <= hb; i += 6) { const j = idx(i), q = at(j, 0, -0.6), dx = q[0] - cx, dz = q[2] - cz, dl = Math.hypot(dx, dz) || 1, a0 = [cx + dx / dl * mast / 2, q[1] - 1.4, cz + dz / dl * mast / 2], b0 = [-1, 1].map((sd) => at(j, sd * (HB[j] - 1), -0.8)).sort((u, w) => Math.hypot(u[0] - cx, u[2] - cz) - Math.hypot(w[0] - cx, w[2] - cz))[0]; // sous le bord penché de la route, jamais au-dessus
      const v = new THREE.Vector3(b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]), L = v.length(), me = add(root, boxUV(0.9, L, 0.9), C("#1d4e89"), (a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2, (a0[2] + b0[2]) / 2); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); }
    show.giant = [cx, gy, cz, 0, 60, 60, H]; placed.push({ kind: "grue géante", x: cx, z: cz, y: gy, w: mast, d: mast, ry: 0.6, h: H, plinth: pierH + 1, water: wetC }); claim(cx, cz, rr); camCols.push({ x: cx, z: cz, r: mast * 0.75, y0: gy, y1: gy + H }); });
  // ---- plage et promenade en planches, du côté extérieur du virage au raccourci de sable
  const rzZ = (K.zones || []).find((z) => z[0] === "raccourci");
  if (rzZ) { const [, ra, rb] = rzZ, im = Math.round((ra + rb) / 2), jm = idx(im + 14), sP = [px[im] + rx[im] * 10, pz[im] + rz[im] * 10], sN = [px[im] - rx[im] * 10, pz[im] - rz[im] * 10];
    const inner = Math.hypot(sP[0] - px[jm], sP[1] - pz[jm]) < Math.hypot(sN[0] - px[jm], sN[1] - pz[jm]) ? 1 : -1, out = -inner, A2 = ra - 40, B2 = rb + 40, BW = 5.5;
    const Pw = [], Qw = [], Rw = [], okw = [];
    for (let i = A2; i <= B2; i++) { const j = idx(i), ux = rx[j] / hl(j), uz = rz[j] / hl(j), p0 = at(j, out * (HB[j] + 0.25), 0), q = [px[j] + ux * out * (HB[j] + BW), p0[1] - 0.02, pz[j] + uz * out * (HB[j] + BW)];
      const good = free(q[0], q[2], 0.5) && !wetAny(q[0], q[2]) && !claims.some(([cx, cz, r]) => Math.hypot(cx - q[0], cz - q[2]) < r); okw.push(good); Pw.push([p0[0], p0[1] - 0.02, p0[2]]); Qw.push(q); }
    let run = []; const flushW = () => { if (run.length > 4) { const A_ = run.map((k) => Pw[k]), B_ = run.map((k) => Qw[k]); strip(A_, B_, Mt.wood("#c08a52"), 1.2, 0.3); strip(B_, B_.map((q) => [q[0], q[1] - 1.4, q[2]]), Mt.wood("#7a5232"), 1.5);
        for (let m = 0; m < run.length; m += 2) { const q = Qw[run[m]]; add(root, cyl(0.07, 0.07, 1.1, 5), C("#1d3557"), q[0], q[1] + 0.55, q[2]); }
        add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(B_.map((q) => new THREE.Vector3(q[0], q[1] + 1.1, q[2]))), run.length * 2, 0.06, 5), C("#1d3557"));
        for (let m = 3; m < run.length; m += 12) { const q = Pw[run[m]], q2 = Qw[run[m]]; props.lamp(root, (q[0] + q2[0]) / 2 + (q2[0] - q[0]) * 0.3, q[1], (q[2] + q2[2]) / 2 + (q2[2] - q[2]) * 0.3); } } run = []; };
    okw.forEach((g, k) => { if (g) run.push(k); else flushW(); }); flushW();
    // tapis de sable posé sur le terrain + cabines, parasols, transats, poste de secours
    const sandM = mat("sandB", { map: T("sandT", () => tex(128, 128, (q, w, h) => { const R = rng(4); q.fillStyle = "#f2dca5"; q.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { q.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.35)" : "rgba(180,140,80,0.18)"; q.fillRect(R() * w, R() * h, 2, 2); } })) });
    { const pos = [], uv = [], ix = [], vOk = [], cols = 10; let rows = 0; for (let i = A2; i <= B2; i += 2) { const j = idx(i), ux = rx[j] / hl(j), uz = rz[j] / hl(j);
        for (let c = 0; c <= cols; c++) { const off = HB[j] + BW + 0.3 + c * 4.5, x = px[j] + ux * out * off, z = pz[j] + uz * out * off, y = terrainH(x, z); pos.push(x, y + 0.08, z); uv.push(c * 1.5, rows * 1.4); vOk.push(Math.abs(y - py[j]) < 2.2 && free(x, z, 1) && !wetAny(x, z)); }
        if (rows) for (let c = 0; c < cols; c++) { const o0 = (rows - 1) * (cols + 1) + c, o1 = rows * (cols + 1) + c; if (vOk[o0] && vOk[o0 + 1] && vOk[o1] && vOk[o1 + 1]) ix.push(o0, o0 + 1, o1, o0 + 1, o1 + 1, o1); } rows++; }
      const gS = new THREE.BufferGeometry(); gS.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gS.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); gS.setIndex(ix); gS.computeVertexNormals(); const ms = new THREE.Mesh(gS, sandM); ms.material.side = THREE.DoubleSide; root.add(ms); }
    const RB = rng(99), HUT = ["#e63946", "#2a9d8f", "#f4a21d", "#3a86ff", "#7b2cbf", "#06d6a0"]; let hutN = 0, lg = false;
    for (let i = A2 + 4; i <= B2 - 4; i += 3) { const j = idx(i), ux = rx[j] / hl(j), uz = rz[j] / hl(j), ryF = Math.atan2(-ux * out, -uz * out);
      { const off = HB[j] + BW + 2.4, x = px[j] + ux * out * off, z = pz[j] + uz * out * off, y = terrainH(x, z); if (freeRect(x, z, ryF, 3, 3, 1) && !wetAny(x, z) && hutN < 14 && Math.abs(y - py[j]) < 1.6 && footMax(x, z, ryF, 3, 3) - footMin(x, z, ryF, 3, 3) < 0.8) { const hg = grp(root, x, y, z, ryF); hg.userData.base = y; hg.add(beachHut(HUT[hutN % HUT.length], hutN)); claim(x, z, 2); placed.push({ kind: "cabine", x, z, y, w: 3, d: 3, ry: ryF, h: 4, surf: "sable" }); hutN++; } }
      for (const off0 of [14, 21, 28]) { if (RB() < 0.45) continue; const off = HB[j] + BW + off0 + RB() * 3, x = px[j] + ux * out * off, z = pz[j] + uz * out * off, y = terrainH(x, z); if (!freeRect(x, z, 0, 3.5, 3.5, 1) || wetAny(x, z) || Math.abs(y - py[j]) > 2 || footMax(x, z, 0, 3.5, 3.5) - footMin(x, z, 0, 3.5, 3.5) > 0.8) continue;
        if (!lg && off0 === 21 && i > (A2 + B2) / 2) { const lgG = grp(root, x, y, z, ryF); lgG.userData.base = y; lgG.add(lifeguard()); lg = true; claim(x, z, 3); placed.push({ kind: "poste de secours", x, z, y, w: 3, d: 4, ry: ryF, h: 7, surf: "sable" }); continue; }
        const c = HUT[Math.floor(RB() * HUT.length)], pg = grp(root, x, y, z, RB() * 6); pg.userData.base = y; pg.add(parasol(c)); for (const sd of [-1, 1]) { const lo = lounger(c); lo.position.set(sd * 1.0, 0, 0.6); lo.rotation.y = Math.PI + sd * 0.15; pg.add(lo); }
        claim(x, z, 2.2); placed.push({ kind: "parasol", x, z, y, w: 3, d: 3, ry: 0, h: 3, surf: "sable" }); } }
    show.plage = [px[idx(im)], py[idx(im)], pz[idx(im)], 0, 40, 40, 10];
    // ruelles du centre-ville jusqu'à la ligne de départ
    const pal3 = [
      { style: "enduit", floors: 3, w: 6.5, d: 7, wall: "#f3a6a0", shutter: "#2f6fb0", shop: true, sign: "LIBRAIRIE", awn: ["#1d4e89", "#ffd166"], shopC: "#1d4e89", planters: true },
      { style: "colombage", floors: 3, w: 6.0, d: 7, balcony: true }, { style: "pierre", floors: 3, w: 7.5, d: 8, shop: true, sign: "FROMAGERIE", awn: ["#ffd166", "#ffffff"], shopC: "#8a5a14" },
      { style: "enduit", floors: 2, w: 6.0, d: 7, wall: "#c9e4c5", shutter: "#c0392b", planters: true }, { style: "colombage", floors: 2, w: 5.5, d: 7 },
      { style: "enduit", floors: 3, w: 7.0, d: 7.5, wall: "#ffe3b8", shutter: "#3a9d8f", shop: true, sign: "CHOCOLATIER", awn: ["#7a3b1e", "#ffffff"], shopC: "#5a2a12" },
      { style: "colombage", floors: 3, w: 6.5, d: 7, planters: true }, { style: "enduit", floors: 3, w: 6.5, d: 7, wall: "#a9d6e5", shutter: "#f0f0ea", balcony: true }];
    [-1, 1].forEach((sd, m) => row(rb + 34, n - 22, () => sd, pal3, 16, false, m * 4)); }
  // ---- tunnel aquarium dans la plongée
  const lake = (K.waters || []).find((w) => w.kind === "lake"); if (lake) { const tu = aquaTunnel(K, lake, root, show); if (tu) group.add(tu.glass); }
  // ---- dépôt de conteneurs + grue portique, après le saut au-dessus de l'eau
  const vz = (K.zones || []).find((z) => z[0] === "vide"), pz0 = (K.zones || []).find((z) => z[0] === "plongee");
  if (vz && pz0) { const A = vz[2] + 4, B = pz0[1] + 6, RC = rng(77); let nC = 0; const ranges = [[A, B], [pz0[2] - 2, pz0[2] + 60]];
    for (const [A1, B1] of ranges) for (let i = A1; i <= B1; i += 3) for (const sd of [-1, 1]) for (const row of [0, 1, 2, 3]) { const j = idx(i), ux = rx[j] / hl(j), uz = rz[j] / hl(j), off = HB[j] + 4.5 + row * 3.1;
      const x = px[j] + ux * sd * off, z = pz[j] + uz * sd * off, ryC = Math.atan2(K.rx ? -uz : 0, ux) , ryA = Math.atan2(px[idx(i + 1)] - px[j], pz[idx(i + 1)] - pz[j]) - Math.PI / 2;
      if (!freeRect(x, z, ryA, 6.6, 2.9, 1.2) || wetAny(x, z) || footMax(x, z, ryA, 6.8, 3.0) > py[j] + 0.3 || footMin(x, z, ryA, 6.8, 3.0) < py[j] - 4) continue; const hN = 1 + Math.floor(RC() * (row === 0 ? 2 : 3)), y0 = py[j] - 0.05;
      const PLc = Math.max(6, y0 - footMin(x, z, ryA, 6.8, 3.0) + 1.5); const pad = add(root, boxUV(6.8, PLc, 3.0, 2.2), Mt.quay(), x, y0 - PLc / 2, z, 0, ryA, 0);
      for (let k = 0; k < hN; k++) { const ct = container(CONT[Math.floor(RC() * CONT.length)], RC() < 0.5); ct.position.set(x, y0 + k * 2.62, z); ct.rotation.y = ryA + (RC() - 0.5) * 0.04; ct.userData.base = y0; root.add(ct); }
      claim(x, z, 3.2); placed.push({ kind: "conteneurs", x, z, y: y0, w: 6.8, d: 3.0, ry: ryA, h: hN * 2.6, plinth: PLc }); nC++; }
    show.yard = nC; }

  root.userData.base = undefined;
  const baked = bake(root, 70); const lod = []; baked.traverse((o) => { if (o.isMesh) { o.userData.road = false; o.geometry.computeBoundingSphere(); lod.push({ m: o, c: o.geometry.boundingSphere.center.clone(), r: o.geometry.boundingSphere.radius }); } }); group.add(baked);
  return { show, lod, placed, camCols, claims: (x, z, m = 0) => claims.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r + m) };
}

/* ================= le grand voilier « La Belle Astrid » : vraie coque galbée sous la route ================= */
export function bigShip(o) { // repère : x = sens de la route (proue en +x), y = 0 à la flottaison
  const { L, B, top } = o, H = top / 0.38, LT = L / (0.8 - 0.07), x0 = -L / 2 - 0.07 * LT + LT / 2, g = new THREE.Group();
  const hull = hullGeo(LT, B, H, ["#9b2226", "#ffffff", "#1d3557", "#f1faee"], true), sec = hull.userData.sec;
  add(g, hull, mat("hullV", { side: THREE.DoubleSide }), x0, 0, 0);
  add(g, deckGeo(LT, B, H, sec), Mt.wood("#c99a62"), x0, 0.12, 0);
  // bastingage : poteaux + main courante tout autour du pont
  const RL = mat("shipRail", { color: "#ffffff" });
  for (let i = 0; i <= 120; i++) { const u = i / 120, { hw, top: t } = sec(u), x = x0 - LT / 2 + u * LT; if (hw < 0.5) continue; [-1, 1].forEach((sd) => { add(g, cyl(0.07, 0.07, 1.1, 5), RL, x, t + 0.55, sd * (hw - 0.15)); }); }
  add(g, railGeo(LT, B, H, sec, 1.15), mat("shipRail2", { color: "#e9c46a", side: THREE.DoubleSide }), x0, 0, 0);
  // hublots dorés sur deux rangées
  for (let x = -LT / 2 + 6; x < LT / 2 - 8; x += 3.2) { const u = (x + LT / 2) / LT, { hw } = sec(u); if (hw < B * 0.42) continue; [-1, 1].forEach((sd) => [top - 3.4].forEach((y) => {
    add(g, geo("pRing", () => new THREE.TorusGeometry(0.42, 0.11, 4, 10)), C("#e0b64a"), x0 + x, y, sd * (hw + 0.02)); add(g, geo("port2", () => new THREE.CircleGeometry(0.38, 14)), Mt.glass(), x0 + x, y, sd * (hw + 0.05), 0, sd > 0 ? 0 : Math.PI, 0); })); }
  // canots de sauvetage sur bossoirs, à l'extérieur des flancs
  [-0.25, 0.05, 0.35].forEach((t) => [-1, 1].forEach((sd) => { const x = t * L, u = (x - x0 + LT / 2) / LT, { hw, top: tt } = sec(u);
    [-2.2, 2.2].forEach((dx) => { add(g, cyl(0.12, 0.12, 3.2, 6), C("#f1faee"), x + dx, tt + 1.6, sd * (hw + 0.2)); add(g, cyl(0.1, 0.1, 1.6, 6), C("#f1faee"), x + dx, tt + 3.1, sd * (hw + 0.9), Math.PI / 2 * sd, 0, 0); });
    const lb = grp(g, x, tt + 1.4, sd * (hw + 1.7)); add(lb, hullGeo(6, 2, 1.3, ["#ff7b00", "#ffffff", "#ff7b00", "#ffffff"]), mat("hullV", { side: THREE.DoubleSide })); add(lb, rbox(4.6, 0.25, 1.5, 0.1), C("#f1faee"), -0.3, 0.55, 0); }));
  // ancre et écubier à la proue
  [-1, 1].forEach((sd) => { const u = 0.86, { hw, top: tt } = sec(u), x = x0 - LT / 2 + u * LT, ag = grp(g, x, tt - 2.6, sd * (hw + 0.25)); add(ag, tor(0.55, 0.14, 12), C("#3a3f4a"), 0, 0.9, 0); add(ag, cyl(0.16, 0.16, 2.2, 8), C("#3a3f4a"), 0, -0.3, 0); add(ag, geo("ancA", () => new THREE.TorusGeometry(1.0, 0.16, 6, 14, Math.PI)), C("#3a3f4a"), 0, -0.6, 0, 0, 0, Math.PI); });
  // figure de proue étoilée et bandeau doré
  add(g, sph(0.9, 12), C("#ffd166"), x0 + LT / 2 - 0.6, top - 1.4, 0);
  g.userData.base = undefined; return bake(g);
}

/* ================= conteneurs et grue portique ================= */
const ribs = (c) => tex(256, 64, (g, w, h) => { g.fillStyle = shade(c, 0.8); g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { const gr = g.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, shade(c, 0.75)); gr.addColorStop(0.5, shade(c, 1.08)); gr.addColorStop(1, shade(c, 0.8)); g.fillStyle = gr; g.fillRect(x, 3, 8, h - 6); }
  g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(0, 0, w, 3); g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(0, h - 3, w, 3); });
const CONT = ["#e63946", "#1d6fb8", "#2a9d8f", "#f4a21d", "#7b2cbf", "#e76f51", "#3a86ff", "#06a77d"];
export function container(c, doors) { // 6,1 × 2,6 × 2,44 m, repère au sol
  const g = new THREE.Group(), L = 6.1, H = 2.6, W = 2.44, m = mat("ct" + c, { map: T("rb" + c, () => ribs(c)) });
  add(g, geo("ctBox", () => { const q = new THREE.BoxGeometry(L, H, W), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i)); return q; }), m, 0, H / 2, 0);
  const fr = C(shade(c, 0.6));
  for (const x of [-L / 2, L / 2]) for (const z of [-W / 2, W / 2]) { add(g, boxUV(0.16, H, 0.16), fr, x, H / 2, z); for (const y of [0.1, H - 0.1]) add(g, boxUV(0.24, 0.2, 0.24), C("#3a3f4a"), x, y, z); }
  for (const y of [0.05, H - 0.05]) for (const z of [-W / 2, W / 2]) add(g, boxUV(L, 0.12, 0.12), fr, 0, y, z);
  if (doors) { for (const z of [-0.85, -0.3, 0.3, 0.85]) add(g, cyl(0.035, 0.035, H - 0.3, 5), C("#c9ced6"), L / 2 + 0.06, H / 2, z); add(g, boxUV(0.04, H - 0.2, 0.03), C(shade(c, 0.55)), L / 2 + 0.03, H / 2, 0); }
  return g;
}
export function gantryCrane(o) { // grue portique bleu/jaune : jambes en treillis, flèche, cabine, chariot, câbles, conteneur suspendu
  const g = new THREE.Group(), span = o.span || 18, H = o.h || 22, depth = 10, Y = "#ffc300", Bl = "#1d4e89", yl = C(Y), bl = C(Bl);
  const beam = (a, b, r, m) => { const v = new THREE.Vector3().subVectors(b, a), Lb = v.length(), mid = a.clone().add(b).multiplyScalar(0.5); const me = add(g, boxUV(r, Lb, r), m, mid.x, mid.y, mid.z); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return me; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const sx of [-1, 1]) { const x = sx * span / 2;
    for (const sz of [-1, 1]) { beam(V(x, 0, sz * depth / 2), V(x, H, sz * depth / 2 * 0.6), 0.9, bl); add(g, rbox(2.6, 1.0, 1.6, 0.1), C("#3a3f4a"), x, 0.5, sz * depth / 2); for (const dx of [-0.8, 0.8]) add(g, cyl(0.45, 0.45, 0.5, 12), C("#222"), x + dx, 0.45, sz * depth / 2, Math.PI / 2, 0, 0); }
    for (let k = 0; k < 5; k++) { const y0 = k * H / 5, y1 = (k + 1) * H / 5, w0 = depth / 2 * (1 - 0.4 * k / 5), w1 = depth / 2 * (1 - 0.4 * (k + 1) / 5); beam(V(x, y0, -w0), V(x, y1, w1), 0.28, yl); beam(V(x, y0, w0), V(x, y1, -w1), 0.28, yl); beam(V(x, y1, -w1), V(x, y1, w1), 0.35, bl); } }
  // poutre principale + flèche
  const ext = o.boom || 14;
  for (const sz of [-1, 1]) { beam(V(-span / 2 - 3, H + 0.5, sz * 1.6), V(span / 2 + ext, H + 0.5, sz * 1.6), 0.8, yl); beam(V(-span / 2 - 3, H + 3.2, sz * 1.6), V(span / 2 + ext * 0.6, H + 3.2, sz * 1.6), 0.45, yl);
    for (let x = -span / 2 - 3; x < span / 2 + ext * 0.6; x += 3) beam(V(x, H + 0.5, sz * 1.6), V(x + 3, H + 3.2, sz * 1.6), 0.18, yl); }
  for (let x = -span / 2 - 3; x <= span / 2 + ext; x += 3) beam(V(x, H + 0.5, -1.6), V(x, H + 0.5, 1.6), 0.25, bl);
  beam(V(span / 2 + ext * 0.6, H + 3.2, 0), V(span / 2 + ext, H + 0.9, 0), 0.3, yl);
  // machinerie et contrepoids, poulies jaunes
  add(g, rbox(6, 3.2, 4.4, 0.2), bl, -span / 2 - 1.5, H + 2.4, 0); add(g, rbox(5, 0.4, 4.8, 0.1), C("#f1faee"), -span / 2 - 1.5, H + 4.1, 0);
  for (const dz of [-1.2, 1.2]) { add(g, cyl(1.1, 1.1, 0.3, 18), yl, -span / 2 + 1.5, H + 4.4, dz, Math.PI / 2, 0, 0); add(g, tor(1.0, 0.12, 16), bl, -span / 2 + 1.5, H + 4.4, dz); }
  // cabine vitrée
  const cx = o.cab || span * 0.15; add(g, rbox(2.8, 2.4, 2.6, 0.15), C("#f1faee"), cx, H - 1.3, 0); add(g, boxUV(2.85, 1.0, 2.65), Mt.glass(), cx, H - 1.0, 0); add(g, rbox(3.1, 0.2, 2.9, 0.06), bl, cx, H - 0.05, 0);
  // chariot, câbles, palonnier, conteneur suspendu
  const tx = o.trolley || span * 0.35; add(g, rbox(3, 1.2, 3.6, 0.1), C("#e63946"), tx, H - 0.2, 0); const hy = o.hookY || 8;
  for (const dz of [-0.9, 0.9]) for (const dx of [-0.9, 0.9]) add(g, cyl(0.04, 0.04, H - 0.8 - hy, 4), C("#222"), tx + dx, (H - 0.8 + hy) / 2, dz);
  add(g, boxUV(6.4, 0.35, 2.6), yl, tx, hy, 0); const ct = container(o.load || "#e63946", true); ct.position.set(tx, hy - 2.8, 0); g.add(ct);
  // bandes de danger au pied
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) add(g, boxUV(0.95, 0.25, 0.95), C(k % 2 ? "#111" : Y), sx * span / 2, 1.3 + k * 0.25, sz * depth / 2);
  return g;
}
export function forklift(c = "#ffc300") { const g = new THREE.Group(); add(g, rbox(2.2, 1.0, 1.3, 0.12), C(c), 0, 0.8, 0); add(g, rbox(0.9, 0.9, 1.2, 0.1), C("#333"), -0.6, 1.6, 0);
  for (const x of [-0.7, 0.7]) for (const z of [-0.65, 0.65]) add(g, cyl(0.32, 0.32, 0.28, 12), C("#222"), x, 0.32, z, Math.PI / 2, 0, 0);
  for (const z of [-0.5, 0.5]) { add(g, cyl(0.05, 0.05, 2.3, 4), C("#444"), 1.0, 2.1, z); add(g, cyl(0.05, 0.05, 2.3, 4), C("#444"), -0.9, 2.1, z); add(g, boxUV(1.2, 0.08, 0.14), C("#555"), 1.65, 0.35, z); }
  add(g, boxUV(2.0, 0.08, 1.2), C(c), -0.0, 3.25, 0); add(g, boxUV(0.1, 2.4, 1.0), C("#555"), 1.05, 1.5, 0); add(g, sph(0.12, 6), C("#ff7b00"), -0.4, 3.4, 0); return g; }

/* ================= tunnel aquarium (voûte de verre sous l'eau) ================= */
export function aquaTunnel(K, r, root, show) {
  const { n, px, py, pz, at, HB } = K, frameAt = (j) => { const p0 = at(j, 0, 0), pr = at(j, 1, 0), pu = at(j, 0, 1); return { p: p0, R: [pr[0] - p0[0], pr[1] - p0[1], pr[2] - p0[2]], U: [pu[0] - p0[0], pu[1] - p0[1], pu[2] - p0[2]] }; };
  const inRect = (j) => { const al = (px[j] - r.x) * r.ax + (pz[j] - r.z) * r.az, ac = (px[j] - r.x) * -r.az + (pz[j] - r.z) * r.ax; return Math.abs(al) < r.hl + 10 && Math.abs(ac) < r.hw + 10; };
  const under = []; for (let i = r.a - 90; i <= r.b + 90; i++) { const j = ((i % n) + n) % n; if (py[j] + 0.5 < r.wy && inRect(j)) under.push(i); } if (under.length < 6) return null;
  const ui = under.map((i) => ((i % n) + n) % n);
  const a = under[0] - 3, b = under[under.length - 1] + 3, NS = 14, Hh = 8.5, glassM = new THREE.MeshLambertMaterial({ color: "#bdf2ff", transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, emissive: new THREE.Color("#0d4f63") });
  const pos = [], idx = [], ring = (j) => { const f = frameAt(j), W = HB[j] + 0.6, out = []; for (let k = 0; k <= NS; k++) { const t = (k / NS) * Math.PI, d = Math.cos(t) * W, h = Math.sin(t) * Hh + 0.2; out.push([f.p[0] + f.R[0] * d + f.U[0] * h, f.p[1] + f.R[1] * d + f.U[1] * h, f.p[2] + f.R[2] * d + f.U[2] * h]); } return out; };
  let cnt = 0; for (let i = a; i <= b; i++) { const j = ((i % n) + n) % n; ring(j).forEach((q) => pos.push(...q)); if (i > a) for (let k = 0; k < NS; k++) { const o0 = (cnt - 1) * (NS + 1) + k, o1 = cnt * (NS + 1) + k; idx.push(o0, o1, o0 + 1, o0 + 1, o1, o1 + 1); } cnt++; }
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); const glass = new THREE.Mesh(gg, glassM); glass.renderOrder = 2; glass.userData.road = false;
  // arceaux en laiton, bandeau lumineux au sol
  const ribM = C("#d9a441"), lightM = mat("aqL", { color: "#9ff3ff", emissive: new THREE.Color("#3fd8ff") });
  for (let i = a; i <= b; i += 4) { const j = ((i % n) + n) % n, pts = ring(j).map((q) => new THREE.Vector3(...q)); add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.22, 5), ribM);
    [-1, 1].forEach((sd) => { const q = at(j, sd * (HB[j] + 0.3), 0.15); add(root, sph(0.25, 8), lightM, q[0], q[1], q[2]); }); }
  // portails d'entrée et de sortie : arche de pierre + enseigne
  [a, b].forEach((i, e) => { const j = ((i % n) + n) % n, pts = ring(j).map((q) => new THREE.Vector3(...q)); add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.9, 8), Mt.stone());
    const f = frameAt(j), top = [f.p[0] + f.U[0] * (Hh + 1.6), f.p[1] + f.U[1] * (Hh + 1.6), f.p[2] + f.U[2] * (Hh + 1.6)], tx = px[(j + 1) % n] - px[j], tz = pz[(j + 1) % n] - pz[j];
    add(root, rbox(9, 1.6, 0.3, 0.1), Mt.sign("AQUARIUM", "#0b5d7a", "#bdf2ff"), top[0], top[1], top[2], 0, Math.atan2(-tx, -tz), 0); });
  if (show) show.tunnel = [px[ui[ui.length >> 1]], py[ui[ui.length >> 1]], pz[ui[ui.length >> 1]], 0, 20, 20, 10];
  return { glass, a, b };
}

/* ================= la grue géante (grue à tour) autour de laquelle la route s'enroule ================= */
export function giantCrane(o) {
  const g = new THREE.Group(), H = o.h || 110, M = o.mast || 7, Y = C("#ffc300"), Bl = C("#1d4e89"), R0 = C("#e63946"), Wh = C("#f1faee");
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const beam = (a, b, r, m) => { const v = new THREE.Vector3().subVectors(b, a), L = v.length(), mid = a.clone().add(b).multiplyScalar(0.5); const me = add(g, boxUV(r, L, r), m, mid.x, mid.y, mid.z); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return me; };
  // socle en béton + pieds
  add(g, boxUV(M + 6, 3, M + 6, 2), Mt.quay(), 0, -1.2, 0); add(g, boxUV(M + 4, 0.6, M + 4, 2), C("#bdb8ad"), 0, 0.5, 0);
  // mât en treillis carré : montants + croisillons en X par travée
  const h2 = M / 2, step = 6; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(V(sx * h2, 0, sz * h2), V(sx * h2, H, sz * h2), 0.7, Y);
  for (let y = 0; y < H; y += step) { const faces = [[V(-h2, y, -h2), V(h2, y + step, -h2)], [V(h2, y, -h2), V(-h2, y + step, -h2)], [V(-h2, y, h2), V(h2, y + step, h2)], [V(h2, y, h2), V(-h2, y + step, h2)],
      [V(-h2, y, -h2), V(-h2, y + step, h2)], [V(-h2, y, h2), V(-h2, y + step, -h2)], [V(h2, y, -h2), V(h2, y + step, h2)], [V(h2, y, h2), V(h2, y + step, -h2)]]; faces.forEach(([a, b]) => beam(a, b, 0.28, Y));
    for (const [a, b] of [[V(-h2, y, -h2), V(h2, y, -h2)], [V(h2, y, -h2), V(h2, y, h2)], [V(h2, y, h2), V(-h2, y, h2)], [V(-h2, y, h2), V(-h2, y, -h2)]]) beam(a, b, 0.35, Bl); }
  // pivot, cabine, porte-flèche
  add(g, cyl(M * 0.75, M * 0.75, 2.2, 20), Bl, 0, H + 1.1, 0); add(g, rbox(5, 4, 4.5, 0.3), Wh, M * 0.5 + 2.5, H + 3.5, 3.2); add(g, boxUV(5.05, 1.6, 4.55), Mt.glass(), M * 0.5 + 2.5, H + 4.0, 3.2);
  const top = H + 2.2, peak = H + 24; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(V(sx * 1.8, top, sz * 1.8), V(0, peak, 0), 0.55, Y); add(g, sph(0.9, 10), R0, 0, peak + 0.8, 0);
  // flèche (jib) triangulaire en treillis + contre-flèche avec contrepoids
  const J = o.jib || 90, CJ = o.cjib || 30, jy = top + 1;
  const triRail = (x0, x1) => { const a1 = V(x0, jy, -2), a2 = V(x0, jy, 2), a3 = V(x0, jy + 3.6, 0), b1 = V(x1, jy, -2), b2 = V(x1, jy, 2), b3 = V(x1, jy + 3.6, 0); beam(a1, b1, 0.45, Y); beam(a2, b2, 0.45, Y); beam(a3, b3, 0.4, Y);
    for (let x = x0; x < x1; x += 4) { beam(V(x, jy, -2), V(x + 4, jy + 3.6, 0), 0.18, Y); beam(V(x, jy, 2), V(x + 4, jy + 3.6, 0), 0.18, Y); beam(V(x, jy, -2), V(x, jy, 2), 0.2, Bl); } };
  triRail(-CJ, J); for (const z of [-1, 1]) beam(V(0, peak, 0), V(J * 0.55, jy + 3.6, 0), 0.12, C("#333")), beam(V(0, peak, 0), V(-CJ + 2, jy + 3.6, 0), 0.12, C("#333"));
  for (let k = 0; k < 4; k++) add(g, rbox(2.4, 3.2, 4.8, 0.15), C("#9a9a9a"), -CJ + 2 + k * 2.6, jy - 1.4, 0);
  add(g, rbox(7, 3, 5, 0.2), Bl, -CJ * 0.55, jy + 1.6, 0);
  // bandeau géant sur la flèche
  [-1, 1].forEach((sd) => add(g, geo("ccBanner", () => new THREE.PlaneGeometry(36, 4.2)), mat("ccB", { map: label("VILLERS KART", "#1d4e89", "#ffc300", 1024, 128), side: THREE.DoubleSide }), J * 0.45, jy - 2.4, sd * 2.25, 0, sd > 0 ? 0 : Math.PI, 0));
  // chariot, câbles, conteneur suspendu au bout
  const tx = J * 0.78, hookY = o.hookY || 40; add(g, rbox(4, 1.2, 4.4, 0.1), R0, tx, jy - 0.6, 0); for (const dz of [-0.8, 0.8]) add(g, cyl(0.06, 0.06, jy - 1.2 - hookY, 4), C("#222"), tx, (jy - 1.2 + hookY) / 2, dz);
  add(g, boxUV(6.4, 0.4, 2.6), Y, tx, hookY, 0); const ct = container("#e63946", true); ct.position.set(tx, hookY - 2.9, 0); g.add(ct);
  return g;
}

/* ================= plage : cabines de bain, parasols, transats, poste de secours ================= */
export function beachHut(c, seed) { const g = new THREE.Group(), R = rng(seed || 1);
  add(g, rbox(2.6, 2.6, 2.4, 0.06), mat("hut" + c, { map: T("hs" + c, () => stripes(c, "#ffffff", 6)) }), 0, 1.5, 0); add(g, boxUV(2.9, 0.2, 2.7), C("#f1faee"), 0, 0.15, 0);
  add(g, geo("hutRoof", () => { const s2 = new THREE.Shape(); s2.moveTo(-1.6, 0); s2.lineTo(1.6, 0); s2.lineTo(0, 1.1); s2.closePath(); const q = new THREE.ExtrudeGeometry(s2, { depth: 2.8, bevelEnabled: false }); q.translate(0, 0, -1.4); return q; }), C(shade(c, 0.75)), 0, 2.8, 0);
  add(g, boxUV(0.9, 1.8, 0.06), C("#ffffff"), 0, 1.1, 1.23); add(g, sph(0.08, 6), C("#e0b64a"), 0.3, 1.1, 1.28); add(g, geo("hutStar", () => new THREE.CircleGeometry(0.28, 5)), C("#ffd166"), 0, 2.3, 1.22);
  return g; }
export function parasol(c) { const g = new THREE.Group(); add(g, cyl(0.05, 0.05, 2.6, 6), C("#f1faee"), 0, 1.3, 0); add(g, geo("paraT", () => new THREE.ConeGeometry(1.7, 0.7, 10, 1, true)), mat("para" + c, { map: T("ps" + c, () => tex(64, 64, (q, w, h) => { for (let i = 0; i < 10; i++) { q.fillStyle = i % 2 ? c : "#ffffff"; q.fillRect(i * w / 10, 0, w / 10 + 1, h); } })), side: THREE.DoubleSide }), 0, 2.65, 0); add(g, sph(0.08, 6), C(c), 0, 3.05, 0); return g; }
export function lounger(c) { const g = new THREE.Group(); add(g, boxUV(0.7, 0.08, 1.8), mat("loun" + c, { map: T("ls" + c, () => stripes(c, "#ffffff", 8)) }), 0, 0.35, 0); const bk = add(g, boxUV(0.7, 0.08, 0.8), mat("loun" + c, {}), 0, 0.6, -0.95); bk.rotation.x = -0.9;
  for (const x of [-0.32, 0.32]) for (const z of [-0.8, 0.8]) add(g, cyl(0.03, 0.03, 0.35, 4), C("#c9ced6"), x, 0.17, z); add(g, boxUV(0.62, 0.05, 1.0), C("#7ec8e3"), 0, 0.42, 0.3); return g; }
export function lifeguard() { const g = new THREE.Group(); for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, cyl(0.1, 0.12, 3.2, 6), C("#f1faee"), x, 1.6, z);
  add(g, rbox(2.6, 0.2, 2.6, 0.05), Mt.wood("#c99a62"), 0, 3.2, 0); add(g, rbox(2.2, 1.6, 2.2, 0.1), C("#e63946"), 0, 4.1, 0); add(g, boxUV(2.25, 0.6, 2.25), Mt.glass(), 0, 4.3, 0); add(g, geo("lgR", () => new THREE.ConeGeometry(1.9, 0.9, 4)), C("#f1faee"), 0, 5.35, 0, 0, Math.PI / 4, 0);
  add(g, cyl(0.04, 0.04, 2.4, 4), C("#ddd"), 1.2, 6.2, 1.2); add(g, geo("lgF", () => new THREE.PlaneGeometry(0.9, 0.6)), mat("lgFlag", { color: "#ffd166", side: THREE.DoubleSide }), 1.65, 7.1, 1.2);
  for (let k = 0; k < 6; k++) add(g, boxUV(0.9, 0.06, 0.25), Mt.wood("#c99a62"), 0, 0.4 + k * 0.5, 1.9 + k * 0.12); add(g, ringGeo(0.4, 0.1, "#e63946", "#ffffff"), C("#fff"), 1.32, 3.9, 0, 0, Math.PI / 2, 0); return g; }
