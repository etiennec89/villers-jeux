// Ce qui bouge en ville : mouettes, passants, manège, cloche, bateaux, bouées, halos des lampadaires, repères des lieux.
import * as THREE from "../kart/vendor/three.module.min.js";
import { BATIMENTS, OBJETS, RUES, LAMPES, LIEUX, VACHES, DIGUE, bord, sDe, tirage } from "./plan.js";
import { sol } from "./terrain.js";
import { libre } from "./collisions.js";
import { geometrie, matiere } from "./foule.js";
import { matiereVille, COMMUN } from "./matieres.js";

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), U = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
const compo = (m, x, y, z, rx, ry, rz, e = 1) => m.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), U.setScalar(e));

export async function creerVie(scene, { passants = 26, mouettes = 9, reperes = false } = {}) {
  const al = tirage(41), g = new THREE.Group(); g.name = "vie"; scene.add(g); const maj = [];
  const groupe = (geo, n, mat = matiere()) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; g.add(m); return m; };

  // ---- mouettes : grands cercles au-dessus de la plage et des toits
  { const [corps, aD, aG] = await Promise.all([geometrie("mouette"), geometrie("mouette", { seul: "aile_D" }), geometrie("mouette", { seul: "aile_G" })]);
    if (corps && aD && aG) { const piv = await pivots("mouette", ["aile_D", "aile_G"]), m = [groupe(corps, mouettes), groupe(aD, mouettes), groupe(aG, mouettes)];
      const v = Array.from({ length: mouettes }, (_, i) => { const p = i < mouettes - 2 ? bord(sDe(-90 + 380 * i / mouettes), 8 + al() * 30) : { x: i % 2 ? 10 : -30, z: -10 }; return { x: p.x, z: p.z, r: 10 + al() * 18, y: i < mouettes - 2 ? 9 + al() * 9 : 30, w: (0.16 + al() * 0.14) * (i % 2 ? 1 : -1), a: al() * 6, p: al() * 6 }; });
      maj.push((t) => { v.forEach((o, i) => { const a = o.a + t * o.w, plane = Math.max(0, Math.sin(t * 0.5 + o.p)), bat = Math.sin(t * 8 + o.p) * 0.55 * (1 - plane * 0.9) + 0.12; compo(M, o.x + Math.cos(a) * o.r, o.y + Math.sin(t * 0.4 + o.p) * 1.6, o.z + Math.sin(a) * o.r, 0, -a + (o.w < 0 ? Math.PI : 0), -0.3 * Math.sign(o.w), 1.25); m[0].setMatrixAt(i, M); [[1, bat], [2, -bat]].forEach(([k, r]) => { N.makeRotationZ(r).setPosition(piv[k - 1]); m[k].setMatrixAt(i, N.premultiply(M)); }); }); m.forEach((x) => { x.instanceMatrix.needsUpdate = true; }); }); } }

  // ---- passants : silhouettes simples qui longent les trottoirs et la digue
  const figures = creerPassants(passants, al, groupe); if (figures) maj.push(figures);

  // ---- vaches : corps immobile, tête qui broute
  { const boule = (x, y, z, sx, sy, sz, c, n = 7) => peindre(new THREE.SphereGeometry(1, n, Math.ceil(n * 0.6)).scale(sx, sy, sz).translate(x, y, z), c), patte = (x, z) => peindre(new THREE.CylinderGeometry(0.1, 0.085, 0.72, 5).translate(x, 0.36, z), "#f3eee2"), B = "#f6f1e6", R = "#7a4a30";
    const corps = groupe(coller([boule(0, 1.05, 0, 0.42, 0.44, 0.86, B, 12), boule(0.2, 1.2, 0.25, 0.27, 0.27, 0.36, R), boule(-0.2, 1.12, -0.35, 0.26, 0.3, 0.34, R), boule(0, 1.38, -0.05, 0.2, 0.13, 0.22, R), boule(0, 0.68, -0.42, 0.16, 0.12, 0.16, "#eab4a8"), patte(0.24, 0.52), patte(-0.24, 0.52), patte(0.24, -0.55), patte(-0.24, -0.55), peindre(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 5).rotateX(0.25).translate(0, 0.95, -0.92), R)]), VACHES.length);
    const tete = groupe(coller([boule(0, -0.02, 0.2, 0.17, 0.18, 0.34, B), boule(0, 0, 0.52, 0.2, 0.2, 0.24, R), boule(0, -0.1, 0.74, 0.15, 0.12, 0.12, "#e9b9a6"), boule(0.23, 0.08, 0.45, 0.13, 0.05, 0.07, R), boule(-0.23, 0.08, 0.45, 0.13, 0.05, 0.07, R), boule(0.13, 0.08, 0.66, 0.035, 0.045, 0.03, "#1b1512", 5), boule(-0.13, 0.08, 0.66, 0.035, 0.045, 0.03, "#1b1512", 5)]), VACHES.length); corps.castShadow = true;
    const y = VACHES.map((v) => sol(v.x, v.z)); VACHES.forEach((v, i) => corps.setMatrixAt(i, compo(M, v.x, y[i], v.z, 0, v.ry, 0, 1.15)));
    maj.push((t) => { VACHES.forEach((v, i) => { compo(M, v.x, y[i], v.z, 0, v.ry, 0, 1.15); const b = Math.max(0, Math.min(1, Math.sin(t * 0.17 + i * 1.9) * 3 + 0.8)); N.makeRotationFromEuler(E.set(0.2 + b * 0.85 + Math.sin(t * 2.2 + i) * 0.04 * b, Math.sin(t * 0.3 + i) * 0.25 * (1 - b), 0, "YXZ")).setPosition(0, 1.2 - b * 0.1, 0.72); tete.setMatrixAt(i, N.premultiply(M)); }); tete.instanceMatrix.needsUpdate = true; }); }

  // ---- manège, cloche de l'église
  const anime = async (id, nom, base) => { const [geo, piv] = await Promise.all([geometrie(id, { seul: nom }), pivots(id, [nom])]); if (!geo) return null; const pere = new THREE.Group(), m = new THREE.Mesh(geo, matiere()); pere.position.set(base.x, base.y, base.z); pere.rotation.y = base.ry; m.position.copy(piv[0]); m.castShadow = m.receiveShadow = true; m.name = nom; pere.add(m); g.add(pere); return m; };
  const eg = BATIMENTS.find((b) => b.id === "eglise"), ma = OBJETS.find((o) => o.id === "manege"), yB = (b) => b.y ?? sol(b.x, b.z);
  const [plateau, cloche, pG, pD, petit] = await Promise.all([anime("manege", "plateau", { ...ma, y: yB(ma) }), anime("eglise", "cloche", { ...eg, y: yB(eg) }), anime("eglise", "portail_G", { ...eg, y: yB(eg) }), anime("eglise", "portail_D", { ...eg, y: yB(eg) }), (() => { const d = OBJETS.find((o) => o.id === "dinosaure"); return anime("dinosaure", "petit", { ...d, y: yB(d) }); })()]);
  let sonne = 0, porte = 0, ouvrir = 0;
  maj.push((t, dt) => { if (plateau) plateau.rotation.y = t * 0.45; if (cloche) { sonne = Math.max(0, sonne - dt); cloche.rotation.x = Math.sin(t * 3.4) * 0.75 * Math.min(1, sonne / 3); } porte += (ouvrir - porte) * Math.min(1, dt * 1.5); if (pG) { pG.rotation.y = -porte * 1.5; pD.rotation.y = porte * 1.5; } if (petit) petit.rotation.y = Math.sin(t * 0.8) * 0.05; });

  // ---- voiles et bouées au large
  { const [o, b] = await Promise.all([geometrie("optimist"), geometrie("bouee")]), v = Array.from({ length: 7 }, (_, i) => ({ s: sDe(-160 + i * 78), d: 88 + al() * 60, a: al() * 6 })), mo = groupe(o, 7), bo = groupe(b, 5), pb = [-120, -10, 90, 190, 290].map((x) => bord(sDe(x), 74));
    maj.push((t) => { v.forEach((q, i) => { const p = bord(q.s + Math.sin(t * 0.03 + q.a) * 30, q.d + Math.cos(t * 0.021 + q.a) * 12); mo.setMatrixAt(i, compo(M, p.x, COMMUN.uMer.value - 0.1 + Math.sin(t * 1.1 + q.a) * 0.12, p.z, Math.sin(t * 0.8 + q.a) * 0.06, p.ry + Math.PI / 2 * (Math.cos(t * 0.03 + q.a) > 0 ? 1 : -1), 0.12 + Math.sin(t * 0.9 + q.a) * 0.07, 1.5)); }); pb.forEach((p, i) => bo.setMatrixAt(i, compo(M, p.x, COMMUN.uMer.value - 0.35 + Math.sin(t * 1.3 + i) * 0.14, p.z, Math.sin(t + i) * 0.12, i, Math.cos(t * 0.8 + i) * 0.12))); mo.instanceMatrix.needsUpdate = bo.instanceMatrix.needsUpdate = true; }); }

  // ---- halos des lampadaires, la nuit
  { const p = new Float32Array(LAMPES.length * 3); LAMPES.forEach(([x, z], i) => p.set([x, sol(x, z) + 4.35, z], i * 3)); const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...COMMUN, uH: { value: 900 } }, vertexShader: "uniform float uH; varying float vF; void main() { vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(uH * 2.6 / -p.z, 2.0, 150.0); vF = exp(p.z * 0.004) * smoothstep(1.5, 9.0, -p.z); }", fragmentShader: "uniform float uNuit; varying float vF; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.4) * 0.7 + smoothstep(0.24, 0.0, r) * 0.7; gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * a * uNuit * vF, 1.0); }" }));
    m.frustumCulled = false; m.renderOrder = 5; m.name = "halos"; g.add(m); maj.push(() => { m.visible = COMMUN.uNuit.value > 0.02; }); }

  // ---- anneaux posés devant les lieux
  const an = creerReperes(); g.add(an); an.visible = reperes; maj.push((t) => { if (an.visible) an.material.uniforms.uT.value = t; });

  return { groupe: g, reperes: an, sonner(s = 9) { sonne = Math.max(sonne, s); }, portail(o) { ouvrir = o ? 1 : 0; }, maj(t, dt) { for (const f of maj) f(t, dt); } };
}

async function pivots(id, noms) { const { charger } = await import("../commun/modeles/catalogue.js"), o = await charger(id); return noms.map((n) => { const x = o.getObjectByName(n); return x ? new THREE.Vector3().setFromMatrixPosition(x.matrixWorld) : new THREE.Vector3(); }); }

// ---- figures : un corps teinté, une tête, deux jambes ; quatre dessins pour tout le monde
function peindre(g, c) { const n = g.attributes.position.count, k = new Uint8Array(n * 4), q = new THREE.Color(c); for (let i = 0; i < n; i++) k.set([q.r * 255, q.g * 255, q.b * 255, 255], i * 4); g.setAttribute("color", new THREE.BufferAttribute(k, 4, true)); g.setAttribute("lum", new THREE.BufferAttribute(new Uint8Array(n), 1, true)); g.deleteAttribute("uv"); return g; }
function coller(l) { const pos = [], nor = [], col = [], lum = [], idx = []; let n = 0; for (const g of l) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); for (let i = 0; i < g.attributes.position.count; i++) lum.push(0); for (const i of g.index.array) idx.push(i + n); n += g.attributes.position.count; } const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(col), 4, true)); r.setAttribute("lum", new THREE.BufferAttribute(new Uint8Array(lum), 1, true)); r.setIndex(idx); return r; }
function trottoirs() { // longues portions de trottoir sans obstacle, et la promenade de la digue
  const r = []; const garder = (l) => { let p = []; const fin = () => { if (p.length > 14) r.push(p); p = []; }; for (const q of l) { if (q[0] > -160 && q[0] < 480 && q[1] < 90 && libre(q[0], q[1], 0.3)) p.push(q); else fin(); } fin(); };
  for (const rue of RUES) for (const c of [-1, 1]) { const l = []; for (let i = 0; i + 1 < rue.points.length; i++) { const [a, b] = [rue.points[i], rue.points[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / n, tz = (b[1] - a[1]) / n; for (let u = 0; u < n; u += 1) l.push([a[0] + tx * u - tz * c * (rue.l + 1.3), a[1] + tz * u + tx * c * (rue.l + 1.3)]); } garder(l); }
  for (const d of [-4.6, -6.2, -7.4, -9]) { const l = []; for (let s = DIGUE.s0 + 4; s < DIGUE.s1 - 6; s += 1) { const p = bord(s, d); l.push([p.x, p.z]); } garder(l); } return r;
}
function creerPassants(n, al, groupe) {
  if (!n) return null; const routes = trottoirs(), longues = routes.filter((r) => r.length > 60), mat = matiereVille();
  const corps = peindre(new THREE.CapsuleGeometry(0.21, 0.42, 2, 8).scale(1, 1, 0.8).translate(0, 1.0, 0), "#ffffff"), bras = [-1, 1].map((s) => peindre(new THREE.CapsuleGeometry(0.06, 0.42, 1, 5).rotateZ(s * 0.16).translate(s * 0.27, 0.98, 0), "#f0f0f0")), tete = peindre(new THREE.SphereGeometry(0.19, 10, 7).translate(0, 1.6, 0), "#eebd95"), cheveux = peindre(new THREE.SphereGeometry(0.205, 10, 5, 0, 6.3, 0, 1.75).rotateX(-0.45).translate(0, 1.63, -0.02), "#ffffff"), jambe = peindre(new THREE.CapsuleGeometry(0.085, 0.5, 1, 6).translate(0, -0.33, 0), "#3f4a63");
  const mc = groupe(coller([corps, ...bras]), n, mat), mt = groupe(tete, n, mat), mh = groupe(cheveux, n, mat), mj = groupe(jambe, n * 2, mat), H = ["#e4572e", "#2e86ab", "#f2b134", "#5b8e7d", "#c06c84", "#f4f1de", "#6c5b7b", "#3d5a80", "#e98a9b"], K = ["#3b2a20", "#7a4b2a", "#c99a55", "#d8d3cc", "#1f1b1a", "#9c4a2f"];
  const v = Array.from({ length: n }, (_, i) => { const r = (al() < 0.6 && longues.length ? longues : routes)[Math.floor(al() * (longues.length && al() < 0.6 ? longues.length : routes.length))] || routes[0]; mc.setColorAt(i, C.set(H[Math.floor(al() * H.length)])); mh.setColorAt(i, C.set(K[Math.floor(al() * K.length)])); mt.setColorAt(i, C.set("#ffffff")); mj.setColorAt(i * 2, C.set("#ffffff")); mj.setColorAt(i * 2 + 1, C.set("#ffffff")); return { r, u: al() * (r.length - 2), s: al() < 0.5 ? 1 : -1, v: 0.75 + al() * 0.5, e: 0.86 + al() * 0.2, ph: al() * 6, ry: 0, pause: 0 }; });
  return (t, dt) => { v.forEach((o, i) => { if (o.pause > 0) o.pause -= dt; else { o.u += o.s * o.v * dt; o.ph += o.v * dt * 4.4; if (o.u < 0 || o.u > o.r.length - 1.001) { o.u = Math.min(o.r.length - 1.001, Math.max(0, o.u)); o.s = -o.s; o.pause = 1 + (i % 4); } }
      const k = Math.floor(o.u), f = o.u - k, a = o.r[k], b = o.r[k + 1], x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, but = Math.atan2((b[0] - a[0]) * o.s, (b[1] - a[1]) * o.s); let d = but - o.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); o.ry += d * Math.min(1, dt * 5);
      const y = sol(x, z), m = o.pause > 0 ? 0 : 1; compo(M, x, y + Math.abs(Math.sin(o.ph)) * 0.025 * m, z, 0, o.ry, Math.sin(o.ph) * 0.03 * m, o.e); mc.setMatrixAt(i, M); mt.setMatrixAt(i, M); mh.setMatrixAt(i, M);
      for (const c of [0, 1]) { N.makeRotationX(Math.sin(o.ph + c * Math.PI) * 0.5 * m).setPosition(c ? 0.1 : -0.1, 0.74, 0); mj.setMatrixAt(i * 2 + c, N.premultiply(M)); } });
    for (const m of [mc, mt, mh, mj]) m.instanceMatrix.needsUpdate = true; };
}

function creerReperes() { // un anneau peint au sol et un losange qui flotte : jaune = ouvre un jeu, bleu = curiosité
  const n = LIEUX.length, ou = new Float32Array(n * 4), te = new Float32Array(n * 3), g = new THREE.Group(), uT = { value: 0 }; g.name = "repères"; g.material = { uniforms: { uT } };
  LIEUX.forEach((l, i) => { let y = 0; for (let k = 0; k < 8; k++) y = Math.max(y, sol(l.x + Math.cos(k) * 1.9, l.z + Math.sin(k) * 1.9)); ou.set([l.x, y + 0.07, l.z, i], i * 4); C.set(l.jeu ? "#ffb300" : "#3fc1ee").toArray(te, i * 3); });
  const poser = (b, vs, fs, plus) => { const q = new THREE.InstancedBufferGeometry(); q.index = b.index; q.setAttribute("position", b.attributes.position); q.setAttribute("normal", b.attributes.normal); q.setAttribute("ou", new THREE.InstancedBufferAttribute(ou, 4)); q.setAttribute("teinte", new THREE.InstancedBufferAttribute(te, 3)); q.instanceCount = n;
    const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: { uT }, vertexShader: "attribute vec4 ou; attribute vec3 teinte; uniform float uT; varying vec3 vC, vP; void main() { vC = teinte; vP = position; vec3 p = position; " + vs + " gl_Position = projectionMatrix * viewMatrix * vec4(p + ou.xyz, 1.0); }", fragmentShader: "uniform float uT; varying vec3 vC, vP; void main() { " + fs + "\n#include <colorspace_fragment>\n}", ...plus })); m.frustumCulled = false; m.renderOrder = 4; g.add(m); };
  poser(new THREE.CircleGeometry(2, 40).rotateX(-Math.PI / 2), "", "float r = length(vP.xz) / 2.0, w = fwidth(r); float a = smoothstep(0.8 - w, 0.8 + w, r) * (1.0 - smoothstep(0.96 - w, 0.96 + w, r)) * 0.9; float o = fract(uT * 0.4) * 0.8; a = max(a, smoothstep(0.1, 0.0, abs(r - o)) * (1.0 - o) * 0.5); a = max(a, 0.13 * step(r, 0.9)); gl_FragColor = vec4(vC, a);", { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  poser(new THREE.OctahedronGeometry(0.34).scale(0.8, 1.25, 0.8), "float a = uT * 1.4 + ou.w; p *= smoothstep(5.0, 15.0, distance(cameraPosition.xz, ou.xz)); p = vec3(p.x * cos(a) - p.z * sin(a), p.y + 3.1 + sin(uT * 1.7 + ou.w) * 0.14, p.x * sin(a) + p.z * cos(a));", "vec3 k = normalize(cross(dFdx(vP), dFdy(vP))); gl_FragColor = vec4(vC * (0.8 + 0.5 * abs(k.y) + 0.25 * k.x), 1.0);", {});
  return g;
}
