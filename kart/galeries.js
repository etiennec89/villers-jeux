// Tunnels souterrains et passages à l'intérieur des bâtiments, pour toutes les pistes.
// zone "tunnel" : la route passe sous une colline (le terrain la recouvre), dans une galerie voûtée décorée selon le thème
// zone "salle"  : la route traverse un bâtiment (murs, fenêtres, toit, lustres, mobilier) visible aussi de l'extérieur
import * as THREE from "./vendor/three.module.min.js";

const TX = {};
function tex(key, w, h, draw, rep) {
  if (TX[key]) return TX[key];
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); return (TX[key] = t);
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return "#" + c.getHexString(); };

/* ---------- thèmes ---------- */
export const TUNNELS = {
  grotte: { name: "GROTTE DES DINOSAURES", wall: "#8a7a63", dark: "#5e5242", lamp: "#ffcf7a", deco: "os", sign: ["#5e3b1a", "#ffe0a3"] },
  roche: { name: "GROTTE AUX FOSSILES", wall: "#5f5a52", dark: "#3f3a34", lamp: "#ffd27a", deco: "fossiles", sign: ["#2b2b2b", "#f1f1f1"] },
  vaches: { name: "SOUS LES VACHES NOIRES", wall: "#a89a86", dark: "#8d8272", lamp: "#ffd27a", deco: "fossiles", sign: ["#1d3557", "#fff6e4"] },
  racines: { name: "SOUS LES RACINES", wall: "#5a4330", dark: "#3a2a1c", lamp: "#9dff8a", deco: "racines", sign: ["#3a5a1c", "#f4ffd8"] },
  glace: { name: "GROTTE DE GLACE", wall: "#a8d8f0", dark: "#6fb0d8", lamp: "#e8fbff", deco: "glace", sign: ["#1d4f8a", "#ffffff"] },
  tombeau: { name: "TOMBEAU DU PHARAON", wall: "#c9a066", dark: "#9a7442", lamp: "#ffb347", deco: "hieroglyphes", sign: ["#5a3a10", "#ffd700"] },
  metro: { name: "MÉTRO VILLERS", wall: "#e9eef2", dark: "#2a3a5a", lamp: "#ffffff", deco: "metro", sign: ["#0b3d91", "#ffffff"] },
  lave: { name: "TUNNEL DE LAVE", wall: "#3a2424", dark: "#1f1212", lamp: "#ff7a1a", deco: "lave", sign: ["#2a0a0a", "#ff9a3a"] },
  cristal: { name: "TUNNEL QUANTIQUE", wall: "#4a2aa0", dark: "#2a1470", lamp: "#ff2bd6", deco: "cristaux", sign: ["#14062a", "#00f5ff"] },
  cave: { name: "CAVES À CIDRE", wall: "#7a6a58", dark: "#4a3e32", lamp: "#ffc06a", deco: "tonneaux", sign: ["#5a1a1a", "#ffd9a3"] },
  souterrain: { name: "SOUTERRAIN DU MONT", wall: "#9a8f80", dark: "#6a6052", lamp: "#ffd88a", deco: "tonneaux", sign: ["#1d3557", "#f1faee"] },
  cidre: { name: "LA CAVE À CIDRE", wall: "#ecd9b0", dark: "#c2a574", lamp: "#ffd98a", deco: "pierres", face: ["#72bb4b", "#5fa53e"], sign: ["#46986f", "#fff6df"] },
  fantome: { name: "LE TRAIN FANTÔME", wall: "#6a4fb8", dark: "#3b2478", lamp: "#b6ff8a", flaque: "#7a4ae0", deco: "etoiles", face: ["#8258d0", "#6a44b4"], sign: ["#2a1258", "#b6ff8a"] },
};
export const SALLES = {
  casino: { name: "CASINO DE VILLERS", out: "#f4ead8", trim: "#b8323a", roof: "#5a6e8c", floorLamp: "#ffe7a3", inside: "#7a1d2a", props: "casino" },
  serre: { name: "LA GRANDE SERRE", out: "#e8f4e8", trim: "#2f6b3a", roof: "#bfe8ff", floorLamp: "#f4ffe0", inside: "#c8e8c0", props: "plantes", glassRoof: true },
  chalet: { name: "CHALET DES PISTES", out: "#8a5a32", trim: "#5a3a1c", roof: "#ffffff", floorLamp: "#ffd08a", inside: "#a8703c", props: "chalet" },
  souk: { name: "LE GRAND SOUK", out: "#e8c48a", trim: "#b8562a", roof: "#c98a4a", floorLamp: "#ffcf6a", inside: "#d9a060", props: "souk" },
  galerie: { name: "GALERIE MARCHANDE", out: "#2a2d3a", trim: "#ff2bd6", roof: "#1d1f2a", floorLamp: "#9ff3ff", inside: "#3a3d4a", props: "boutiques", neon: true },
  forge: { name: "LA FORGE DU VOLCAN", out: "#4a3a32", trim: "#ff6b00", roof: "#2a1e1a", floorLamp: "#ff9a3a", inside: "#3a2a22", props: "forge" },
  station: { name: "STATION ORBITALE", out: "#d8dee8", trim: "#00f5ff", roof: "#9aa6b8", floorLamp: "#bff6ff", inside: "#2a3050", props: "station", neon: true },
  grange: { name: "LES ÉCURIES", out: "#9a3a2a", trim: "#f4ead8", roof: "#5a3a2a", floorLamp: "#ffd88a", inside: "#8a5a32", props: "ecurie" },
  abbaye: { name: "ABBAYE DU MONT", out: "#c9bfae", trim: "#8a7a63", roof: "#4a5566", floorLamp: "#ffe0a0", inside: "#b0a690", props: "abbaye" },
  halle: { name: "LA HALLE AUX POISSONS", out: "#e8dcc8", trim: "#2a6fdb", roof: "#6a4a32", floorLamp: "#ffe7a3", inside: "#c9b08a", props: "poisson" },
};

function rockTex(key, c1, c2, kind) {
  return tex("rk" + key, 256, 256, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h); const r = rnd(key.length * 77 + 3);
    if (kind === "metro") { // carrelage blanc de métro + bandeau bleu
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < w; x += 24) { g.fillStyle = r() < 0.1 ? "#dfe6ea" : "#f4f7f9"; g.fillRect(x + 1, y + 1, 22, 14); }
      g.fillStyle = "#0b3d91"; g.fillRect(0, h * 0.62, w, 18); return;
    }
    if (kind === "pierres") { // moellons clairs aux coins ronds, comme dans une vieille cave
      g.fillStyle = shade(c2, 0.92); g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const X = x * w / 4 - (y % 2) * w / 8, l = w / 4 - 5; g.fillStyle = shade(c1, 0.93 + ((x % 4) * 3 + y * 5) % 7 * 0.02); g.beginPath(); g.roundRect(X + 2, y * h / 8 + 2, l, h / 8 - 5, 8); g.fill(); g.fillStyle = "rgba(255,255,255,0.22)"; g.fillRect(X + 9, y * h / 8 + 5, l - 14, 3); }
      return;
    }
    if (kind === "poutres") { // salle des fêtes d'un manoir : enduit crème, poutres brunes en long et en travers
      for (let i = 0; i < 120; i++) { g.fillStyle = i % 2 ? shade(c1, 0.95) : shade(c1, 1.06); g.globalAlpha = 0.35; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 26, 5 + r() * 12, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
      const poutre = (x, y, l, p) => { g.fillStyle = shade(c2, 0.62); g.fillRect(x - 2, y - 2, l + 4, p + 4); g.fillStyle = c2; g.fillRect(x, y, l, p); g.fillStyle = shade(c2, 0.82); for (let k = 0; k < 9; k++) l > p ? g.fillRect(x + r() * l, y + r() * p, 20 + r() * 50, 2) : g.fillRect(x + r() * p, y + r() * p * 9, 2, 20 + r() * 50); g.fillStyle = shade(c2, 1.25); l > p ? g.fillRect(x, y, l, 3) : g.fillRect(x, y, 3, p); };
      poutre(0, 112, w, 34); poutre(20, 0, 15, h); poutre(148, 0, 15, h); return;
    }
    if (kind === "etoiles") { // toile de décor peinte : bandes, étoiles et bulles, pour rire
      for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? c1 : shade(c1, 0.82); g.fillRect(x * w / 8, 0, w / 8, h); }
      [[40, 44, 20, "#ffd35a"], [150, 28, 11, "#ff8fc0"], [214, 84, 17, "#8fe8ff"], [96, 116, 13, "#fff4e0"], [30, 160, 14, "#8fe8ff"], [170, 158, 22, "#ffd35a"], [104, 214, 17, "#ff8fc0"], [228, 218, 12, "#fff4e0"]].forEach(([x, y, q, c], k) => { g.fillStyle = c; g.beginPath(); if (k % 3 === 2) g.arc(x, y, q * 0.6, 0, 7); else for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + k, d = i % 2 ? q * 0.45 : q; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); });
      return;
    }
    if (kind === "hieroglyphes") { // blocs de grès gravés
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = shade(c1, 0.9 + r() * 0.2); g.fillRect(x + 2, y + 2, 60, 28); }
      g.fillStyle = "rgba(60,30,10,0.55)"; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, k = r() * 4 | 0; g.font = "bold 16px serif"; g.fillText(["𓂀", "☥", "𓆣", "𓃭"][k] || "☥", x, y); g.fillRect(x, y + 4, 8, 2); }
      return;
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? c2 : shade(c1, 1.12); g.globalAlpha = 0.18 + r() * 0.3; const s = 3 + r() * 18; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = shade(c2, 0.7); g.lineWidth = 2; for (let i = 0; i < 14; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += r() * 30; g.lineTo(x, y); } g.stroke(); }
    if (kind === "glace") { g.fillStyle = "rgba(255,255,255,0.35)"; for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 2, 30 + r() * 40); }
    if (kind === "lave") { g.strokeStyle = "#ff6a00"; g.lineWidth = 3; g.shadowColor = "#ffb000"; g.shadowBlur = 8; for (let i = 0; i < 10; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += r() * 25; g.lineTo(x, y); } g.stroke(); } }
  });
}
function signTex(txt, bg, fg) {
  return tex("sg" + txt, 768, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = fg; g.font = "900 64px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, h / 2 + 3, w - 60); });
}
function windowTex(key, wall, trim, lit) {
  return tex("wn" + key, 128, 128, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h); g.fillStyle = trim; g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, w, 6);
    g.fillStyle = shade(trim, 0.8); g.fillRect(30, 26, 68, 70); g.fillStyle = lit ? "#ffe7a3" : "#9ec9e8"; g.fillRect(36, 32, 26, 28); g.fillRect(66, 32, 26, 28); g.fillRect(36, 64, 26, 26); g.fillRect(66, 64, 26, 26);
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(38, 34, 8, 20);
  });
}

/* ---------- géométrie : coque qui suit la route (demi-ellipse ou caisson) ---------- */
function shell(K, a, b, wid, hgt, flat, mat, step = 1, below = 0) {
  const { n, closed, at } = K, pos = [], uv = [], idx = [], NS = flat ? 6 : 16; let cnt = 0, run = 0;
  const ring = (j) => { const out = []; for (let k = 0; k <= NS; k++) {
    let d, h; if (flat) { const P = [[1, 0], [1, 0.75], [0.85, 1], [-0.85, 1], [-1, 0.75], [-1, 0], [-1, 0]][k]; d = P[0] * wid(j); h = P[1] * hgt; }
    else { const t = -below + (k / NS) * (Math.PI + 2 * below); d = Math.cos(t) * wid(j); h = Math.sin(t) * hgt + 0.1; }
    out.push(at(j, d, h)); } return out; };
  let prev = null;
  for (let i = a; i <= b; i += step) { const j = closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)), r = ring(j);
    if (prev) run += Math.hypot(r[0][0] - prev[0], r[0][1] - prev[1], r[0][2] - prev[2]); prev = r[0];
    r.forEach((q, k) => { pos.push(...q); uv.push(k / NS * (flat ? 3 : 4), run / 8); });
    if (cnt > 0) for (let k = 0; k < NS; k++) { const o0 = (cnt - 1) * (NS + 1) + k, o1 = cnt * (NS + 1) + k; idx.push(o0, o0 + 1, o1, o0 + 1, o1 + 1, o1); }
    cnt++; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function galeries(K) {
  const { n, closed, px, py, pz, tx, tz, at, HB, group, anim, zones, def } = K;
  const out = { camCols: [], placed: [], tunnels: [], salles: [] };
  const J = (i) => closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
  const ry = (i) => { const j = J(i); return Math.atan2(tx[j], tz[j]); };
  const inst = (list, geo, mat) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    list.forEach((q, k) => { E.set(q.rx || 0, q.ry || 0, q.rz || 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(q.x, q.y, q.z), Q, new THREE.Vector3(q.sx || 1, q.sy || q.sx || 1, q.sz || q.sx || 1)); im.setMatrixAt(k, M); });
    im.instanceMatrix.needsUpdate = true; group.add(im); return im; };
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c, emissive: new THREE.Color("#2e2820") }, o || {})); // le soleil n'entre pas : un peu de lumière propre pour tout ce qui est à l'intérieur
  const B = (c) => new THREE.MeshBasicMaterial({ color: c });
  const GEO = { box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 10, 8), cone: new THREE.ConeGeometry(1, 1, 7), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), ico: new THREE.IcosahedronGeometry(1, 0), flaque: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2) }, FL = {};
  const flaqueM = (c) => FL[c] || (FL[c] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.42), map: tex("flaque", 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(0.5, "#777"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));

  /* ===== tunnels ===== */
  zones.filter((z) => z[0] === "tunnel").forEach(([, a0, b0], zi) => {
    const th = TUNNELS[(def.tunnel && (def.tunnel[zi] || def.tunnel[0])) || "roche"] || TUNNELS.roche, kind = th.deco, R = rnd(a0 * 7 + 11);
    const a = a0 - 2, b = b0 + 2, Hh = 10.5, wid = (j) => HB[j] + 1.2;
    const rm = rockTex(th.name, th.wall, th.dark, kind), wall = L("#ffffff", { map: rm, side: THREE.DoubleSide, emissive: new THREE.Color(th.lamp).lerp(new THREE.Color("#ffffff"), 0.35).multiplyScalar(def.night ? 0.42 : 0.76), emissiveMap: rm }); // les lampes teintent la voûte
    const tube = shell(K, a, b, wid, Hh, kind === "metro", wall); tube.userData.tunnel = true; group.add(tube); out.camCols.push(tube);
    out.tunnels.push({ a: J(a), b: J(b), Hh });
    // la colline au-dessus du tunnel (maillage à part : le sol reste sous la route)
    if (!def.fall) { const gm = L("#ffffff", { map: th.face && K.noiseTex ? K.noiseTex(th.face[0], th.face[1], [6, 30], 800) : K.noiseTex ? K.noiseTex((def.colline || def.ground || ["#6a8a4a"])[0], (def.colline || def.ground || ["#6a8a4a", "#5a7a3a"])[1], [6, 30], 800) : null, color: def.ground ? "#ffffff" : "#6a6a6a", side: THREE.DoubleSide });
      const hill = shell(K, a + 1, b - 1, (j) => HB[j] + 26, Hh + 9, false, gm, 2, 0.35); group.add(hill); hill.userData.hill = true; }
    // lampes de part et d'autre, une sur cinq
    const lamps = [], flaques = [], glow = B(th.lamp); for (let i = a + 2; i <= b - 2; i += 5) [-1, 1].forEach((sd) => { const j = J(i), q = at(j, sd * (wid(j) * 0.8 - 0.7), 6.2), s = at(j, sd * (wid(j) - 4.5), 0.1); lamps.push({ x: q[0], y: q[1], z: q[2], sx: kind === "poutres" ? 0.3 : 0.7, sy: kind === "poutres" ? 0.42 : 0.9 }); flaques.push({ x: s[0], y: s[1], z: s[2], s: 7, j }); });
    flaques.forEach((f) => { const j = f.j, k = J(j + 1), e = new THREE.Mesh(GEO.flaque, flaqueM(th.flaque || th.lamp)), a1 = at(j, 0, 0), a2 = at(k, 0, 0), b1 = at(j, 1, 0), c1 = at(j, 0, 1), Tv = new THREE.Vector3(a2[0] - a1[0], a2[1] - a1[1], a2[2] - a1[2]).normalize(), Rv = new THREE.Vector3(b1[0] - a1[0], b1[1] - a1[1], b1[2] - a1[2]).normalize(), Uv = new THREE.Vector3(c1[0] - a1[0], c1[1] - a1[1], c1[2] - a1[2]).normalize(); e.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Tv, Uv, Rv)); e.position.set(f.x, f.y, f.z); e.scale.setScalar(f.s); group.add(e); }); // lumière des lampes sur la route
    const lm = inst(lamps, GEO.sph, glow); if (lm) anim.push((t) => { glow.color.set(th.lamp).multiplyScalar(0.85 + 0.15 * Math.sin(t * 5)); });
    // décor du thème le long des parois (toujours hors de la chaussée : au pied du mur ou au plafond)
    const foot = [], ceil = [], extra = [];
    for (let i = a + 3; i <= b - 3; i += 3) { const j = J(i); [-1, 1].forEach((sd) => { if (R() < 0.55) { const q = at(j, sd * (wid(j) - 0.9), 0.2); foot.push({ x: q[0], y: q[1], z: q[2], j, sd }); } });
      if (R() < 0.35) { const q = at(j, (R() - 0.5) * wid(j), Hh - 0.6); ceil.push({ x: q[0], y: q[1], z: q[2], j }); } }
    if (kind === "os") { inst(foot.map((q) => ({ x: q.x, y: q.y + 0.6, z: q.z, sx: 0.35, sy: 0.35, sz: 1.8, ry: ry(q.j) + R() * 2 })), GEO.cyl, L("#f1e8d4"));
      inst(foot.filter(() => R() < 0.4).map((q) => ({ x: q.x, y: q.y + 1.0, z: q.z, sx: 0.9 })), GEO.sph, L("#efe4cc")); // crânes
      inst(ceil.map((q) => ({ x: q.x, y: q.y - 1.2, z: q.z, sx: 0.5, sy: 2.6, rx: Math.PI })), GEO.cone, L(th.dark)); }
    if (kind === "fossiles") { inst(foot.map((q) => ({ x: q.x, y: q.y + 1.6, z: q.z, sx: 1.1, sy: 1.1, sz: 0.25, ry: ry(q.j) + Math.PI / 2 })), new THREE.TorusGeometry(1, 0.35, 6, 14), L("#c9b48a"));
      inst(ceil.map((q) => ({ x: q.x, y: q.y - 1.4, z: q.z, sx: 0.6, sy: 3, rx: Math.PI })), GEO.cone, L(th.dark)); }
    if (kind === "racines") { inst(ceil.concat(foot).map((q) => ({ x: q.x, y: q.y + (q.sd ? 2.5 : -1.5), z: q.z, sx: 0.3, sy: 6, sz: 0.3, rz: (R() - 0.5) * 1.2, rx: (R() - 0.5) * 1.2 })), GEO.cyl, L("#6b4a2a"));
      const mush = B("#9dff8a"); inst(foot.map((q) => ({ x: q.x, y: q.y + 0.6, z: q.z, sx: 0.7, sy: 0.4 })), GEO.sph, mush); anim.push((t) => mush.color.setHSL(0.3, 1, 0.55 + 0.1 * Math.sin(t * 2))); }
    if (kind === "glace") { const ice = L("#dff6ff", { transparent: true, opacity: 0.85, emissive: new THREE.Color("#3a7aa0") });
      inst(foot.map((q) => ({ x: q.x, y: q.y + 1.4, z: q.z, sx: 0.8, sy: 3 + R() * 2, ry: R() * 3 })), GEO.cone, ice); inst(ceil.map((q) => ({ x: q.x, y: q.y - 1.6, z: q.z, sx: 0.5, sy: 3.2, rx: Math.PI })), GEO.cone, ice); }
    if (kind === "hieroglyphes") { const gold = L("#ffd24a", { emissive: new THREE.Color("#5a3a00") });
      inst(foot.filter((_, k) => k % 3 === 0).map((q) => ({ x: q.x, y: q.y + 2.2, z: q.z, sx: 0.9, sy: 4.4, sz: 0.9, ry: ry(q.j) })), GEO.box, L("#d9b276")); // statues-colonnes
      inst(foot.filter((_, k) => k % 3 === 1).map((q) => ({ x: q.x, y: q.y + 0.7, z: q.z, sx: 0.8 })), GEO.ico, gold); // trésor
      const fl = B("#ffb347"); inst(foot.filter((_, k) => k % 3 === 2).map((q) => ({ x: q.x, y: q.y + 3.4, z: q.z, sx: 0.4, sy: 0.8 })), GEO.cone, fl); anim.push((t) => fl.color.setHSL(0.08, 1, 0.55 + 0.1 * Math.sin(t * 11))); }
    if (kind === "metro") { // quai et rame de métro garée le long du tunnel
      const m = Math.round((a + b) / 2), sd = 1, len = Math.min(26, (b - a) * 0.8), j = J(m), q = at(j, sd * (wid(j) + 2.6), 1.7), w0 = ry(m);
      const car = new THREE.Group(); const bodyM = L("#e9eef2"), blueM = L("#0b3d91"), winM = B("#ffe7a3");
      [[0, 1.7, 0, len * 2, 3.2, 3.0, bodyM], [0, 0.4, 0, len * 2, 0.5, 3.05, blueM], [0, 2.2, 1.53, len * 1.9, 1.1, 0.05, winM], [0, 2.2, -1.53, len * 1.9, 1.1, 0.05, winM]].forEach(([x, y, z, sx, sy, sz, m2]) => { const o = new THREE.Mesh(GEO.box, m2); o.position.set(x, y - 1.7, z); o.scale.set(sx, sy, sz); car.add(o); });
      car.position.set(q[0], q[1], q[2]); car.rotation.y = w0 - Math.PI / 2; group.add(car);
      inst(foot.map((q2) => ({ x: q2.x, y: q2.y + 3.5, z: q2.z, sx: 0.12, sy: 7, sz: 0.12 })).filter((_, k) => k % 2 === 0), GEO.cyl, L("#2a3a5a"));
      const neon = B("#ff2bd6"); inst(ceil.map((q2) => ({ x: q2.x, y: q2.y - 0.3, z: q2.z, sx: 0.25, sy: 0.15, sz: 5, ry: ry(q2.j) })), GEO.box, neon); }
    if (kind === "lave") { const lava = B("#ff5a00"); [-1, 1].forEach((sd) => { const pts = []; for (let i = a; i <= b; i += 2) { const j = J(i), q = at(j, sd * (wid(j) - 0.1), 0.05); pts.push(new THREE.Vector3(...q)); }
        if (pts.length > 2) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.5, 6), lava)); });
      anim.push((t) => lava.color.setHSL(0.05 + 0.02 * Math.sin(t * 2), 1, 0.5 + 0.08 * Math.sin(t * 3)));
      inst(ceil.map((q) => ({ x: q.x, y: q.y - 1.4, z: q.z, sx: 0.6, sy: 3, rx: Math.PI })), GEO.cone, L("#2a1414")); }
    if (kind === "cristaux") { const cr = B("#00f5ff"), cr2 = B("#ff2bd6"); inst(foot.filter((_, k) => k % 2).map((q) => ({ x: q.x, y: q.y + 1.6, z: q.z, sx: 0.7, sy: 3.4, ry: R() * 3, rz: (R() - 0.5) * 0.6 })), GEO.ico, cr);
      inst(foot.filter((_, k) => !(k % 2)).map((q) => ({ x: q.x, y: q.y + 1.2, z: q.z, sx: 0.6, sy: 2.6, ry: R() * 3 })), GEO.ico, cr2); anim.push((t) => { cr.color.setHSL(0.5 + 0.05 * Math.sin(t), 1, 0.55); cr2.color.setHSL(0.86 + 0.04 * Math.sin(t * 1.3), 1, 0.55); }); }
    if (kind === "poutres") { // tables rondes nappées contre les murs, lustres blancs à bougies, guirlandes
      const T = [], F1 = [], F2 = [], C1 = [], C2 = [], C3 = []; for (let i = a + 4, k = 0; i <= b - 4; i += 4, k++) for (const sd of [-1, 1]) { const j = J(i), q = at(j, sd * (wid(j) - 0.55), 0.1), T2 = { x: q[0], z: q[2] }; T.push({ ...T2, y: q[1] + 0.55, sx: 0.95, sy: 1.1, sz: 0.95 }); F1.push({ ...T2, y: q[1] + 1.32, sx: 0.32, sy: 0.24 }); F2.push({ ...T2, y: q[1] + 1.18, sx: 0.12, sy: 0.24, sz: 0.12 });
        for (const e of [-1, 1]) { const m = J(i + e), v = at(m, sd * (wid(m) - 0.5), 0.1); C1.push({ x: v[0], y: v[1] + 0.5, z: v[2], sx: 0.62, sy: 0.16, sz: 0.62, ry: ry(m) }); C2.push({ x: v[0], y: v[1] + 1.05, z: v[2], sx: 0.62, sy: 0.95, sz: 0.13, ry: ry(m) }); C3.push({ x: v[0], y: v[1] + 0.95, z: v[2], sx: 0.7, sy: 1.18, sz: 0.09, ry: ry(m) }); } }
      inst(T, GEO.cyl, L("#fffaf2")); inst(F1, GEO.sph, L("#ff9fc0")); inst(F2, GEO.cyl, L("#7fa35a")); inst(C1, GEO.box, L("#4f6a44")); inst(C2, GEO.box, L("#4f6a44")); inst(C3, GEO.box, L("#d9ab4a"));
      const an = [], bg = [], fl = [], ti = []; for (let i = a + 4, k = 0; i <= b - 4; i += 6, k++) { const j = J(i), c = at(j, 0, Hh - 1.75), h = at(j, 0, Hh); an.push({ x: c[0], y: c[1], z: c[2], sx: 1.15, rx: Math.PI / 2 }); ti.push({ x: h[0], y: (h[1] + c[1]) / 2, z: h[2], sx: 0.06, sy: h[1] - c[1] + 0.3, sz: 0.06 }); for (let e = 0; e < 8; e++) { const u = e / 8 * 6.2832, x = c[0] + Math.cos(u) * 1.15, z = c[2] + Math.sin(u) * 1.15; bg.push({ x, y: c[1] + 0.24, z, sx: 0.07, sy: 0.42, sz: 0.07 }); fl.push({ x, y: c[1] + 0.58, z, sx: 0.12, sy: 0.2, sz: 0.12 }); } }
      inst(an, new THREE.TorusGeometry(1, 0.07, 6, 18), L("#fffdf6")); inst(ti, GEO.cyl, L("#fffdf6")); inst(bg, GEO.cyl, L("#fffdf6")); const feu = B("#fff0b8"); inst(fl, GEO.sph, feu); anim.push((t) => feu.color.setHSL(0.12, 1, 0.8 + 0.06 * Math.sin(t * 7)));
      const gu = []; for (let i = a + 1; i < b - 1; i++) for (const sd of [-1, 1]) for (let e = 0; e < 3; e++) { const p = at(J(i), sd * wid(J(i)) * 0.72, 0), q = at(J(i + 1), sd * wid(J(i + 1)) * 0.72, 0), u = e / 3, v = ((i - a) % 4 + u) / 4; gu.push({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u + 6.7 - 3 * v * (1 - v), z: p[2] + (q[2] - p[2]) * u, sx: 0.11 }); } inst(gu, GEO.sph, B("#fff2c4")); }
    if (kind === "tonneaux") { inst(foot.map((q) => ({ x: q.x, y: q.y + 0.9, z: q.z, sx: 0.85, sy: 1.8, sz: 0.85 })), GEO.cyl, L("#7a4a22"));
      inst(foot.map((q) => ({ x: q.x, y: q.y + 0.9, z: q.z, sx: 0.88, sy: 0.12, sz: 0.88 })), GEO.cyl, L("#3a3a3a")); }
    // portails : arc épais + façade rocheuse + enseigne
    const archM = L(shade(th.dark, 1.1), { side: THREE.DoubleSide });
    [a, b].forEach((i, e) => { const j = J(i), pts = []; for (let k = 0; k <= 16; k++) { const t = (k / 16) * Math.PI; pts.push(new THREE.Vector3(...at(j, Math.cos(t) * (wid(j) + 0.6), Math.sin(t) * (Hh + 0.6) + 0.1))); }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 1.4, 8), archM));
      const top = at(J(i + (e ? 3 : -3)), 0, Hh + 4.2), sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.7), new THREE.MeshBasicMaterial({ map: signTex(th.name, th.sign[0], th.sign[1]) }));
      sg.position.set(...top); sg.rotation.y = ry(i) + (e ? Math.PI : 0) + Math.PI; group.add(sg);
      // façade : paroi rocheuse percée de l'arche (cache la colline qui monte derrière)
      { const Wd = wid(j) + 0.6, FW = Wd + 16, FH = Hh + 12, sh = new THREE.Shape(); sh.moveTo(-FW, -2); sh.lineTo(FW, -2); for (let k = 0; k <= 10; k++) { const u = 1 - k / 5; sh.lineTo(FW * (0.85 + 0.05 * (k % 2)) * u, FH - 1.6 * Math.abs(u) + (k % 2 ? 1.5 : -0.4) * (0.5 + R() * 0.7)); } sh.lineTo(-FW, -2); // crête irrégulière
       
        const hole = new THREE.Path(); hole.moveTo(Wd, -2); hole.lineTo(Wd, 0.1); for (let k = 1; k < 16; k++) { const t = (k / 16) * Math.PI; hole.lineTo(Math.cos(t) * Wd, Math.sin(t) * (Hh + 0.6) + 0.1); } hole.lineTo(-Wd, 0.1); hole.lineTo(-Wd, -2); hole.lineTo(Wd, -2); sh.holes.push(hole);
        const fg = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false, curveSegments: 4 }); fg.translate(0, 0, -1.5); { const uvf = fg.attributes.uv; for (let k = 0; k < uvf.count; k++) uvf.setXY(k, uvf.getX(k) / 13, uvf.getY(k) / 13); } // une image de roche pour 13 m
        const face = new THREE.Mesh(fg, L("#ffffff", { map: th.face ? rockTex(th.name + "f", th.face[0], th.face[1], "") : rockTex(th.name + "f", th.dark, shade(th.dark, 0.7), kind === "metro" ? "roche" : kind), side: THREE.DoubleSide }));
        const p0 = at(j, 0, 0), pr = at(j, 1, 0), pu = at(j, 0, 1), Rv = new THREE.Vector3(pr[0] - p0[0], pr[1] - p0[1], pr[2] - p0[2]).normalize(), Uv = new THREE.Vector3(pu[0] - p0[0], pu[1] - p0[1], pu[2] - p0[2]).normalize();
        const Tv = new THREE.Vector3().crossVectors(Rv, Uv).normalize(); face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Rv, Uv, Tv)); face.position.set(...p0); group.add(face); out.camCols.push(face); }
      // gros rochers autour de l'entrée (hors chaussée)
      const rocks = []; for (let k = 0; k < 10; k++) { const sd = k % 2 ? 1 : -1, q = at(j, sd * (wid(j) + 3 + R() * 7), R() * 7); rocks.push({ x: q[0], y: q[1], z: q[2], sx: 2 + R() * 3, sy: 2 + R() * 3, sz: 2 + R() * 3, ry: R() * 3 }); }
      inst(rocks, GEO.ico, L(th.face ? th.face[0] : th.dark, { flatShading: true })); });
    out.placed.push({ kind: "tunnel", a: J(a), b: J(b) });
  });

  /* ===== salles (bâtiments traversés) ===== */
  zones.filter((z) => z[0] === "salle").forEach(([, a0, b0], zi) => {
    const th = SALLES[(def.salle && (def.salle[zi] || def.salle[0])) || "halle"] || SALLES.halle, R = rnd(a0 * 13 + 5), a = a0 - 1, b = b0 + 1;
    const WD = (j) => HB[j] + 5.5, H = 13;
    const wallM = L("#ffffff", { map: windowTex(th.name, th.out, th.trim, true), side: THREE.DoubleSide, emissive: new THREE.Color(shade(th.out, 0.3)) });
    // murs latéraux (caisson ouvert aux deux bouts), toit (verrière ou tuiles)
    const walls = []; for (let i = a; i <= b; i += 2) { const j = J(i); [-1, 1].forEach((sd) => { const q = at(j, sd * WD(j), H / 2); walls.push({ x: q[0], y: q[1], z: q[2], sx: 1.2, sy: H, sz: 4.3, ry: ry(i) }); }); }
    const wm = inst(walls, GEO.box, wallM); if (wm) out.camCols.push(wm);
    const roofM = th.glassRoof ? L(th.roof, { transparent: true, opacity: 0.45, side: THREE.DoubleSide }) : L(th.roof, { side: THREE.DoubleSide, emissive: new THREE.Color(shade(th.inside, 0.55)) });
    const roof = shell(K, a, b, (j) => WD(j) + 1.2, 5, false, roofM, 2); roof.position.y += 0; group.add(roof);
    // (le toit commence au sommet des murs)
    roof.geometry.translate(0, 0, 0); { const p = roof.geometry.attributes.position; for (let v = 0; v < p.count; v++) p.setY(v, p.getY(v) + H - 0.1); p.needsUpdate = true; roof.geometry.computeVertexNormals(); }
    // sol intérieur coloré au bord de la route, lustres/lampes au plafond, mobilier contre les murs
    const lampM = B(th.floorLamp), lamps = [], props = [], props2 = [];
    for (let i = a + 2; i <= b - 2; i += 6) { const j = J(i), c = at(j, 0, H + 1.2); lamps.push({ x: c[0], y: c[1], z: c[2], sx: 0.55 }); }
    const floor = []; for (let i = a; i <= b; i += 2) { const j = J(i); [-1, 1].forEach((sd) => { const q = at(j, sd * (HB[j] + WD(j) + 0.4) / 2, 0.04); floor.push({ x: q[0], y: q[1], z: q[2], sx: WD(j) - HB[j] - 0.2, sy: 0.08, sz: 4.3, ry: ry(i) + Math.PI / 2 }); }); }
    inst(floor, GEO.box, L(th.inside, { emissive: new THREE.Color(shade(th.inside, 0.25)) }));
    inst(lamps, GEO.sph, lampM); anim.push((t) => lampM.color.set(th.floorLamp).multiplyScalar(0.9 + 0.1 * Math.sin(t * 3)));
    for (let i = a + 3; i <= b - 3; i += 4) { const j = J(i); [-1, 1].forEach((sd) => { const q = at(j, sd * (WD(j) - 2.2), 0); (R() < 0.5 ? props : props2).push({ x: q[0], y: q[1], z: q[2], ry: ry(i), sd }); }); }
    const P = th.props;
    if (P === "casino") { inst(props.map((q) => ({ ...q, y: q.y + 1.3, sx: 1.4, sy: 2.6, sz: 1.2 })), GEO.box, L("#c1121f", { emissive: new THREE.Color("#3a0008") }));
      const scr = B("#ffd60a"); inst(props.map((q) => ({ ...q, y: q.y + 1.9, sx: 1.42, sy: 0.7, sz: 0.9 })), GEO.box, scr); anim.push((t) => scr.color.setHSL((t * 0.4) % 1, 1, 0.55));
      inst(props2.map((q) => ({ ...q, y: q.y + 0.9, sx: 1.6, sy: 0.2, sz: 1.6 })), GEO.cyl, L("#1f6b3a")); }
    if (P === "plantes") { inst(props.concat(props2).map((q) => ({ ...q, y: q.y + 1.6 + R(), sx: 1.4 + R(), sy: 1.6 + R() })), GEO.ico, L("#3f9a3a", { flatShading: true }));
      inst(props.concat(props2).map((q) => ({ ...q, y: q.y + 0.4, sx: 0.8, sy: 0.8 })), GEO.cyl, L("#b8562a")); }
    if (P === "chalet") { inst(props.map((q) => ({ ...q, y: q.y + 0.6, sx: 1.8, sy: 1.2, sz: 1.0 })), GEO.box, L("#7a4a22")); const fire = B("#ff8a2a");
      inst(props2.map((q) => ({ ...q, y: q.y + 0.7, sx: 0.6, sy: 1.0 })), GEO.cone, fire); anim.push((t) => fire.color.setHSL(0.07, 1, 0.55 + 0.08 * Math.sin(t * 13))); }
    if (P === "souk") { const cols = ["#c1121f", "#ffb703", "#2a9d8f", "#8338ec"]; cols.forEach((c, k) => inst(props.concat(props2).filter((_, m) => m % 4 === k).map((q) => ({ ...q, y: q.y + 1.2, sx: 2.2, sy: 2.4, sz: 1.6 })), GEO.box, L(c))); }
    if (P === "boutiques") { const cols = ["#ff2bd6", "#00f5ff", "#ffd60a"]; cols.forEach((c, k) => inst(props.concat(props2).filter((_, m) => m % 3 === k).map((q) => ({ ...q, y: q.y + 2.6, sx: 0.3, sy: 1.2, sz: 3.2 })), GEO.box, B(c))); }
    if (P === "forge") { inst(props.map((q) => ({ ...q, y: q.y + 0.8, sx: 1.2, sy: 1.6, sz: 1.0 })), GEO.box, L("#2a2a2a")); const hot = B("#ff6a00");
      inst(props2.map((q) => ({ ...q, y: q.y + 0.5, sx: 1.0, sy: 0.5 })), GEO.cyl, hot); anim.push((t) => hot.color.setHSL(0.06, 1, 0.5 + 0.1 * Math.sin(t * 7))); }
    if (P === "station") { inst(props.map((q) => ({ ...q, y: q.y + 1.5, sx: 1.0, sy: 3.0, sz: 1.0 })), GEO.cyl, L("#9aa6b8")); const hol = B("#00f5ff");
      inst(props2.map((q) => ({ ...q, y: q.y + 2.0, sx: 0.9 })), GEO.ico, hol); anim.push((t) => hol.color.setHSL(0.5, 1, 0.5 + 0.15 * Math.sin(t * 4))); }
    if (P === "ecurie") { inst(props.map((q) => ({ ...q, y: q.y + 0.6, sx: 1.4, sy: 1.2, sz: 1.4 })), GEO.box, L("#e8c96a")); // bottes de foin
      inst(props2.map((q) => ({ ...q, y: q.y + 1.0, sx: 0.15, sy: 2.0, sz: 3.6 })), GEO.box, L("#5a3a1c")); }
    if (P === "abbaye") { inst(props.concat(props2).filter((_, k) => k % 2 === 0).map((q) => ({ ...q, y: q.y + 5, sx: 0.8, sy: 10, sz: 0.8 })), GEO.cyl, L("#c9bfae"));
      const cand = B("#ffd27a"); inst(props.map((q) => ({ ...q, y: q.y + 1.2, sx: 0.12, sy: 0.6 })), GEO.cone, cand); }
    if (P === "poisson") { inst(props.map((q) => ({ ...q, y: q.y + 0.8, sx: 2.0, sy: 0.9, sz: 1.2 })), GEO.box, L("#dfe6ea")); inst(props.map((q) => ({ ...q, y: q.y + 1.3, sx: 0.5, sy: 0.2, sz: 0.2 })), GEO.sph, L("#8ab8d8")); }
    // façades d'entrée et de sortie : fronton + enseigne
    [a, b].forEach((i, e) => { const j = J(i), c = at(j, 0, H + 3), fr = new THREE.Mesh(GEO.box, L(th.trim)); fr.position.set(...c); fr.scale.set(1.2, 6, 2 * WD(j) + 3); fr.rotation.y = ry(i) + Math.PI / 2; group.add(fr); out.camCols.push(fr);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.6), new THREE.MeshBasicMaterial({ map: signTex(th.name, th.trim, "#ffffff"), side: THREE.DoubleSide })); const c2 = at(j, 0, H + 3);
      sg.position.set(c2[0] - tx[j] * (e ? -0.8 : 0.8), c2[1], c2[2] - tz[j] * (e ? -0.8 : 0.8)); sg.rotation.y = ry(i) + Math.PI; group.add(sg); });
    out.salles.push({ a: J(a), b: J(b), H, WD: (j) => WD(j) }); out.placed.push({ kind: "salle", a: J(a), b: J(b) });
  });
  return out;
}
