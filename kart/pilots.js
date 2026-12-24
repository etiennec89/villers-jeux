// Pilotes 3D de Villers Kart : chaque ami est un avatar cartoon assemblé à partir de sa fiche (commun/avatars/), assis dans le kart
// ou debout dans une monture, animé par code. Les anciens modèles (pilotes/<id>.glb, visage tiré du portrait) servent de secours :
// si l'avatar ne se charge pas, ou si on les préfère (commun/avatars/choix.js, bouton « Personnages » du menu, ?anciens=1).
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import { MeshoptDecoder } from "./vendor/meshopt_decoder.module.js";

import { creerAvatar, aUnAvatar, precharger as prechargerAvatar, vivre } from "../commun/avatars/avatar.js";
import { style } from "../commun/avatars/choix.js";

export const PILOTS = new Set(["astrid","etienne","judith","arnaud","vinciane","luc","amance","anais","anatole","aurelien","lucie","cyprien","guillaume","ihab","benoit","simon","theophane","alix","ranto","dorian","guillaumep","malcolm","melissa","julie","jerome","noa","pierre","nanny","tatankoko","cesar","theo","antoine","clement","christelle","alice","blandine","juliette","arnaudc","solene","thomas","emeric"]); // personnages déjà modélisés en 3D (les autres gardent leur portrait)
export const hasPilot = (id) => PILOTS.has(id);
const nouveau = (id) => aUnAvatar(id) && style(id) !== "anciens";
const CACHE = new Map(), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export function preloadPilot(id) {
  if (nouveau(id)) return prechargerAvatar(id).catch(() => ancien(id));
  return ancien(id);
}
function ancien(id) {
  if (!CACHE.has(id)) CACHE.set(id, new Promise((ok) => loader.load(new URL(`./pilotes/${id}.glb?v=5`, import.meta.url).href, (g) => { mergeNodes(g.scene); ok(g.scene); }, undefined, () => ok(null))));
  return CACHE.get(id);
}
// fusionne, pour chaque articulation, les pièces qui partagent une matière (beaucoup moins d'appels de dessin)
function flat(src) { // copie en attributs simples (les modèles compressés sont entrelacés et quantifiés)
  const g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv", "color"]) { const a = src.attributes[k]; if (!a) continue; const n = a.itemSize, arr = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) { arr[i * n] = a.getX(i); if (n > 1) arr[i * n + 1] = a.getY(i); if (n > 2) arr[i * n + 2] = a.getZ(i); if (n > 3) arr[i * n + 3] = a.getW(i); }
    g.setAttribute(k, new THREE.Float32BufferAttribute(arr, n)); }
  if (src.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(src.index.array), 1)); return g;
}
function mergeNodes(root) {
  // les nœuds qui ne bougent pas (crâne, pouces, petits groupes sans nom) sont fondus dans leur parent
  root.updateMatrixWorld(true); const flatOut = []; root.traverse((o) => { if (!o.isMesh && o !== root && o.parent && o.parent !== root && (!o.name || /^(crane|pouce_)/.test(o.name) || /^(pilote|Scene)/.test(o.name) === false && /^[A-Za-z]*_?\d*$/.test(o.name) && !/^(bassin|torse|tete|etoiles|epaule|coude|poignet|doigts|hanche|genou|cheville)/.test(o.name) && !o.children.some((c) => !c.isMesh))) flatOut.push(o); });
  flatOut.reverse().forEach((o) => { const P = o.parent; [...o.children].forEach((c) => { if (!c.isMesh) return; P.attach(c); }); if (!o.children.length) P.remove(o); });
  const nodes = []; root.traverse((o) => { if (!o.isMesh) nodes.push(o); });
  for (const n of nodes) {
    const by = new Map(); n.children.filter((c) => c.isMesh && !c.isSkinnedMesh).forEach((m) => { const k = m.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
    for (const [, list] of by) { if (list.length < 2) continue;
      const geos = list.map((m) => { m.updateMatrix(); const g = flat(m.geometry); g.applyMatrix4(m.matrix); for (const a of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(a)) g.deleteAttribute(a);
        if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals(); return g.index ? g : g; });
      const hasCol = geos.some((g) => g.attributes.color); if (hasCol) geos.forEach((g) => { if (!g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 4).fill(1); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4)); } else if (g.attributes.color.itemSize === 3) { const s = g.attributes.color, c = new Float32Array(s.count * 4); for (let i = 0; i < s.count; i++) { c[i * 4] = s.getX(i); c[i * 4 + 1] = s.getY(i); c[i * 4 + 2] = s.getZ(i); c[i * 4 + 3] = 1; } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4)); } });
      const allIdx = geos.every((g) => g.index); const merged = mergeGeometries(allIdx ? geos : geos.map((g) => g.index ? g.toNonIndexed() : g), false); if (!merged) continue;
      const m0 = new THREE.Mesh(merged, list[0].material); list.forEach((m) => n.remove(m)); n.add(m0); }
  }
}
// construit un pilote animable à partir du modèle chargé (copie qui partage géométries et matières)
export async function loadPilot(id, opt = {}) {
  if (id === "calvin") return robot();
  if (nouveau(id)) try { const rig = await creerAvatar(id, opt); if (rig) return animer(rig); } catch (e) { console.warn("avatar indisponible, ancien modèle :", id, e); }
  const src = await ancien(id); if (!src) return null;
  const root = src.clone(true), N = (n) => root.getObjectByName(n);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.geometry.attributes.color) o.material.vertexColors = true; } });
  const side = (s) => ({ sh: N("epaule_" + s), el: N("coude_" + s), wr: N("poignet_" + s), fing: N("doigts_" + s), th: N("pouce_" + s), sd: s === "R" ? 1 : -1 });
  const arms = [side("L"), side("R")]; arms.forEach((a) => { a.sh.rotation.order = "YXZ"; });
  const legs = ["L", "R"].map((s) => ({ hip: N("hanche_" + s), knee: N("genou_" + s), ankle: N("cheville_" + s) }));
  const pelvis = N("bassin"), torso = N("torse"), head = N("tete"), stars = N("etoiles"), lids = [N("paupiere_L"), N("paupiere_R")].filter(Boolean);
  if (opt.legs) legs.forEach((L) => { // monture : jambes allongées pour suivre l'exosquelette
    const hs = L.hip.scale.y || 1, f1 = opt.legs[0] / hs / -L.knee.position.y, f2 = opt.legs[1] / hs / -L.ankle.position.y;
    L.hip.children.forEach((c) => { if (c !== L.knee) { c.scale.y *= f1; c.position.y *= f1; } }); L.knee.position.y *= f1;
    L.knee.children.forEach((c) => { if (c !== L.ankle) { c.scale.y *= f2; c.position.y *= f2; } }); L.ankle.position.y *= f2; });
  if (opt.hipY != null) pelvis.position.y = opt.hipY;
  const ks = arms[0].sh.scale.y, shY = pelvis.position.y + torso.position.y + arms[0].sh.position.y, L1 = -arms[0].el.position.y * ks, L2 = (-arms[0].wr.position.y + 0.06) * ks; // (bras raccourcis du bébé : échelle de l'épaule)
  const rig = { root, pelvis, torso, head, arms, legs, stars, lids, nextBlink: 1 + Math.random() * 3, id, mode: opt.mode || "kart", wheel: opt.wheel || { x: 0.33, y: shY - 0.2, r: 0.14 }, t: 0, shY, L1, L2, torsoY: torso.position.y, pelvisY: pelvis.position.y };
  if (stars) stars.visible = false;
  return animer(rig);
}
// Calvin est un robot (robots.js) : les jeux le construisent eux-mêmes (hasPilot est faux) ; ceci sert à pilotes.html, avec la même forme de réponse
async function robot() {
  const { calvinForGame } = await import("./robots.js"), cal = calvinForGame(), root = new THREE.Group(); let t = 0; cal.root.position.set(0.3, -0.88, 0); root.add(cal.root);
  const rig = { root, id: "calvin", robot: true, meshes: cal.meshes, wheel: { x: 0.33, y: 0.2, r: 0.14 }, pose(s = {}, dt = 1 / 60) { t += dt; if (s.phase) cal.pose(s.phase, t, { seated: true }); else cal.pose("drive", t, { steer: s.steer || 0, snap: !!s.snap }); } };
  rig.pose({ snap: true }); return rig;
}
function animer(rig) { rig.pose = (s, dt) => posePilot(rig, s || {}, dt == null ? 1 / 60 : dt); rig.pose({ snap: true }, 1 / 60); return rig; }

/* ---------------- animations ----------------
   Chaque état donne un angle visé par articulation. Bras et jambes y vont vite ; le buste et la tête suivent avec un ressort : ils partent
   un peu après, dépassent un peu, puis se posent (c'est ce qui donne la souplesse). Avant un grand geste, le corps s'écrase d'abord. */
// s = { steer, drift, air, trick, trickN, spin, glide, boost, phase: "wave"|"win"|"lose", ev: { name: "throw"|"cheer", age }, legs (monture), objet: true (montre son objet fétiche), snap }
const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
function posePilot(r, s, dt) {
  r.t += dt; const t = r.t, k = s.snap ? 1 : 1 - Math.exp(-dt * 14), T = {}; // T : cibles d'angles par articulation
  const set = (o, x, y, z) => { T[o.uuid] = [o, x, y, z]; };
  const steer = Math.max(-1, Math.min(1, s.steer || 0)), drift = s.drift || 0, mount = r.mode === "mount";
  // changement d'état : petite anticipation (écrasement puis détente)
  const etat = s.spin ? "spin" : s.phase || (s.trick ? "trick" : s.glide ? "glide" : s.boost ? "boost" : s.air ? "air" : ""); if (etat !== r.etat) { r.etat = etat; r.etatT = t; } const elan = etat && !s.snap ? Math.max(0, 1 - (t - r.etatT) / 0.16) : 0;
  // de base : assis au volant (ou debout dans la monture), corps qui penche dans le virage, tête qui regarde la sortie
  let lean = steer * 0.2 + drift * 0.34, yaw = steer * 0.5 + drift * 0.4, fwd = -0.08, headTilt = lean * 0.7, nod = 0;
  if (s.hop) { fwd -= 0.15 * s.hop; nod -= 0.2 * s.hop; }
  if (s.boost) { fwd = 0.22; nod = 0.18; }
  set(r.pelvis, 0, 0, 0);
  const [aL, aR] = r.arms; // aL : côté gauche (z<0), aR : côté droit (z>0)
  // bras par cinématique inverse vers le volant (poignées qui tournent avec lui)
  const reach = (a, tx, ty, tz) => { const sx = 0, sy = r.shY, L1 = r.L1, L2 = r.L2, dx = tx - sx, dy = ty - sy, d = Math.min(L1 + L2 - 1e-3, Math.max(0.12, Math.hypot(dx, dy)));
    const dir = Math.atan2(dx, -dy), al = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), be = Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
    set(a.sh, 0, a.sd * Math.atan2(Math.abs(0.19) - Math.abs(tz), d) * 1.0, dir - al); set(a.el, 0, 0, Math.PI - be); };
  const fist = (a, c) => set(a.fing, 0, 0, c * 1.5);
  const W = r.wheel, ang = -steer * 0.7 - drift * 0.25;
  const wheelGrip = () => [aL, aR].forEach((a) => { const zz = a.sd * W.r * Math.cos(ang), yy = W.y - a.sd * W.r * Math.sin(ang); reach(a, W.x, yy, zz * 0.9); set(a.wr, 0, 0, -0.5); fist(a, 0.95); });
  const up = (a, swing, abd, elb, curl = 0.9, wr = 0) => { if (r.avatar && swing > 2 && !s.glide) abd = abd * 1.35 + 0.22; set(a.sh, (Math.cos(swing) > 0 ? -a.sd : a.sd) * abd, 0, swing); set(a.el, 0, 0, elb); set(a.wr, 0, wr, 0); fist(a, curl); };
  if (mount) { up(aL, 0.25, 0.25, 0.9); up(aR, 0.25, 0.25, 0.9); } else wheelGrip();
  // jambes
  if (mount && s.legs) r.legs.forEach((Lg, i) => { const src = s.legs[i]; set(Lg.hip, 0, 0, src.hip.rotation.z); set(Lg.knee, 0, 0, src.knee.rotation.z); set(Lg.ankle, 0, 0, src.ankle.rotation.z); });
  else r.legs.forEach((Lg) => { set(Lg.hip, 0, 0, 1.5); set(Lg.knee, 0, 0, -1.25); set(Lg.ankle, 0, 0, -0.25); });
  let starsOn = false, bounce = 0, twist = 0;
  // en l'air / plané
  if (s.glide) { up(aL, Math.PI - 0.15, 0.4, 0.15, 0.95); up(aR, Math.PI - 0.15, 0.4, 0.15, 0.95); fwd = -0.1; nod = -0.22; lean = steer * 0.35; }
  else if (s.air && !s.trick) { if (!mount) { up(aL, 1.3, 0.6, 0.5, 0.9); up(aR, 1.3, 0.6, 0.5, 0.9); } nod = -0.15; }
  // figure acrobatique au tremplin : quatre poses différentes
  if (s.trick) { const v = (s.trickN || 0) % 4, p = ease(Math.min(1, (s.trickAge || 0) * 5));
    if (v === 0) { up(aL, Math.PI * 0.95 * p, 0.8, 0.05, 0.1); up(aR, Math.PI * 0.95 * p, 0.8, 0.05, 0.1); nod = -0.4 * p; fwd = -0.2 * p; }
    else if (v === 1) { up(aR, Math.PI * 0.95 * p, 0.35, 0.1, 0.95); lean = 0.55 * p; yaw = -0.8 * p; nod = -0.25 * p; up(aL, 0.8 * p, 1.1 * p, 0.3, 0.2); }
    else if (v === 2) { up(aL, 1.4 * p, 1.5 * p, 0.05, 0.05); up(aR, 1.4 * p, 1.5 * p, 0.05, 0.05); fwd = 0.35 * p; nod = -0.45 * p; }
    else { up(aL, Math.PI * 0.95 * p, 0.3, 0.15, 0.95); up(aR, 0.6 * p, 1.2 * p, 0.4, 0.95); lean = -0.55 * p; yaw = 0.8 * p; twist = 0.6 * p; }
    if (!mount) r.legs.forEach((Lg, i) => { set(Lg.hip, 0, 0, 1.5 - 0.3 * p); set(Lg.knee, 0, 0, -1.25 + 0.5 * p * (i ? 1 : 0.6)); }); }
  // événements : lancer d'objet, cri de victoire quand on touche quelqu'un
  const ev = s.ev;
  if (ev && ev.name === "throw" && ev.age < 0.6) { const a = aR, p = ev.age / 0.6, wind = p < 0.4 ? ease(p / 0.4) : 1 - ease((p - 0.4) / 0.6);
    up(a, p < 0.4 ? 0.5 + 2.6 * wind : 0.9 + 2.2 * wind, 0.35, p < 0.4 ? 1.8 * wind : 0.15, 0.55); twist = p < 0.4 ? -0.55 * wind : 0.45 * (1 - p); yaw += twist * 1.2; fwd = p < 0.4 ? -0.15 * wind : 0.2 * (1 - p); }
  if (ev && ev.name === "cheer" && ev.age < 1.4) { const p = ev.age, on = ease(Math.min(1, p * 6)) * ease(Math.min(1, (1.4 - p) * 5)), pump = Math.abs(Math.sin(p * 10)) * on;
    up(aR, (Math.PI * 0.6 + 0.6 * pump) * on + 0.4, 0.45, (1.4 - 1.1 * pump) * on, 1); yaw = -1.0 * on; nod = -0.22 * on; lean = -0.25 * on; twist = -0.35 * on; bounce = 0.045 * pump; }
  // touché : bras qui moulinent, tête qui tourne, étoiles
  if (s.spin) { const w = t * 16; up(aL, 1.9 + Math.sin(w) * 1.2, 1.1, 0.5 + Math.sin(w * 1.3) * 0.6, 0.05); up(aR, 1.9 + Math.cos(w) * 1.2, 1.1, 0.5 + Math.cos(w * 1.1) * 0.6, 0.05);
    yaw = Math.sin(t * 9) * 0.7; headTilt = Math.sin(t * 7) * 0.45; nod = -0.25; starsOn = true; lean = Math.sin(t * 5) * 0.3; bounce = Math.abs(Math.sin(t * 11)) * 0.03; }
  // départ (salut) et arrivée (joie ou déception)
  if (s.phase === "wave") { up(aR, Math.PI * 0.82, 0.55 + Math.sin(t * 7) * 0.25, 0.45 + Math.sin(t * 7) * 0.2, 0.05, Math.sin(t * 7) * 0.4); yaw = -0.35; nod = -0.06 + Math.sin(t * 2) * 0.03; }
  if (s.phase === "win") { const b = Math.abs(Math.sin(t * 6)); up(aL, Math.PI * 0.9 - 0.25 * b, 0.6 + 0.2 * b, 0.1 + 0.5 * b, 0.95); up(aR, Math.PI * 0.9 - 0.25 * (1 - b), 0.6 + 0.2 * (1 - b), 0.1 + 0.5 * (1 - b), 0.95); bounce = 0.06 * b; nod = -0.3; yaw = Math.sin(t * 2.5) * 0.45; lean = Math.sin(t * 3) * 0.15; }
  if (s.phase === "lose") { if (!mount) wheelGrip(); nod = -0.45; yaw = Math.sin(t * 3.2) * 0.5; fwd = 0.25; }
  if (s.objet && r.objet && (s.phase === "win" || s.phase === "wave")) { up(aR, Math.PI * 0.80 + Math.sin(t * 3) * 0.08, 0.5, 0.3, 0.95); r.montrerObjet(true); } // présente fièrement son objet
  else if (r.objet && s.objet === false) r.montrerObjet(false);
  bounce -= 0.02 * elan; fwd += 0.10 * elan; nod -= 0.10 * elan;
  set(r.torso, lean, twist * 0.6, fwd);
  set(r.head, headTilt, yaw - twist * 0.3, nod - fwd * 0.5);
  // application : ressort pour le buste et la tête, lissage pour le reste
  for (const key in T) { const [o, x, y, z] = T[key];
    if (r.avatar && !s.snap && (o === r.head || o === r.torso)) { ressort(o.userData, o.rotation, x, y, z, o === r.head ? 210 : 260, o === r.head ? 15 : 21, dt); continue; }
    o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; if (s.snap) o.userData.v = null; }
  r.torso.position.y = r.torsoY + bounce + Math.sin(t * 2.2) * 0.003; if (r.avatar) { const e = 1 + Math.sin(t * 2.2) * 0.006 - 0.05 * elan; r.torso.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e)); }
  if (r.visage) { expression(r, s, etat, steer, drift, yaw); r.vent = s.boost ? 1 : s.air || s.glide ? 0.6 : s.phase ? 0 : 0.12; vivre(r, dt); }
  if (r.stars) { r.stars.visible = starsOn; if (starsOn) r.stars.rotation.y = t * 6; }
  // clignement des yeux (et yeux plissés quand on se fait toucher)
  if (r.lids && r.lids.length) { if (t > r.nextBlink + 0.14) r.nextBlink = t + 2 + Math.random() * 3.5; const bl = t > r.nextBlink ? 1 : 0, sq = starsOn ? 0.75 : 0;
    const lv = Math.max(bl, sq); r.lids.forEach((l) => { l.visible = lv > 0; l.scale.y = 0.08 + 0.92 * lv; }); }
}
function ressort(u, a, x, y, z, k, c, dt) {
  const v = u.v || (u.v = [0, 0, 0]), n = Math.min(6, Math.max(1, Math.ceil(dt / 0.012))), d = Math.min(dt, 0.07) / n;
  for (let i = 0; i < n; i++) { v[0] += ((x - a.x) * k - v[0] * c) * d; v[1] += ((y - a.y) * k - v[1] * c) * d; v[2] += ((z - a.z) * k - v[2] * c) * d; a.x += v[0] * d; a.y += v[1] * d; a.z += v[2] * d; }
}
// visage selon ce qui se passe ; le regard part vers la sortie du virage avant la tête
function expression(r, s, etat, steer, drift, yaw) {
  const ev = s.ev, V = r.visage; let e = r.joyeux ? "sourire" : "neutre";
  if (etat === "spin") e = "etourdi"; else if (etat === "win") e = "victoire"; else if (etat === "lose") e = "decu"; else if (etat === "wave") e = "sourire";
  else if (ev && ev.name === "cheer" && ev.age < 1.4) e = "victoire"; else if (ev && ev.name === "throw" && ev.age < 0.6) e = "effort";
  else if (etat === "trick") e = (s.trickAge || 0) < 0.18 ? "surprise" : "victoire"; else if (etat === "air") e = "surprise"; else if (s.boost || Math.abs(drift) > 0.3) e = "effort"; else if (etat === "glide") e = "sourire";
  V.exprimer(e); V.regarder(s.phase === "lose" ? 0 : steer * 0.7 + drift * 0.5 + (s.phase || ev ? yaw * 0.6 : 0));
}
