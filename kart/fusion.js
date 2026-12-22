/* Villers Kart : fusion des pièces, pour dessiner la même image avec beaucoup moins d'appels de dessin.
   Le temps d'une image dépend surtout du nombre d'objets envoyés un par un à la carte graphique, pas des triangles.

   fusionnerDecor(T)          après buildTrack : tout le décor immobile est regroupé en gros morceaux par zone du circuit (couleurs
                              passées dans les sommets) ; ce qui bouge est repéré en faisant tourner les animations, et chaque
                              objet mobile devient un seul maillage. Rend { morceaux, avant, apres } et remplit T.morceaux
                              (zones à masquer quand elles sont trop loin de la caméra : voir visibles()).
   visibles(T, camera, brume) masque les morceaux perdus dans la brume (à appeler avant chaque vue).
   articuler(racine, opt)     personnage, robot ou kart à articulations : un maillage à squelette rigide par matière (chaque sommet
                              suit son articulation à 100 %), l'animation codée ne change pas. Même technique que boum/persos.js.
   articulerPilote(rig, cle)  pareil pour un pilote de pilots.js, avec la géométrie gardée en mémoire d'une course à l'autre. */
import * as THREE from "./vendor/three.module.min.js";

const V = new THREE.Vector3(), C = new THREE.Color(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), N3 = new THREE.Matrix3();
const estObjet = (o) => o.isMesh || o.isSprite || o.isPoints || o.isLine;
const liste = (m) => [].concat(m);

/* ---------- morceau en construction : tableaux simples, couleurs et normales sur 1 octet ---------- */
class Morceau {
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.u = uv ? [] : null; this.i = []; this.s = null; this.k = 0; }
  // ajoute une géométrie placée par la matrice m ; coul = couleur de la matière ; groupe = [début, nombre] d'indices ; os = numéro d'articulation
  ajouter(g, m, coul, groupe, os, plat) {
    const P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, U = g.attributes.uv, X = g.index;
    const a = groupe ? groupe[0] : 0, b = groupe ? a + groupe[1] : X ? X.count : P.count, inv = m.determinant() < 0;
    N3.getNormalMatrix(m); const cr = coul ? coul.r : 1, cg = coul ? coul.g : 1, cb = coul ? coul.b : 1;
    const pousser = (v) => { V.fromBufferAttribute(P, v).applyMatrix4(m); this.p.push(V.x, V.y, V.z);
      if (N) { V.fromBufferAttribute(N, v).applyMatrix3(N3).normalize(); } else V.set(0, 1, 0); this.n.push(V.x, V.y, V.z);
      if (K) this.c.push(cr * K.getX(v), cg * K.getY(v), cb * K.getZ(v)); else this.c.push(cr, cg, cb);
      if (this.u) this.u.push(U ? U.getX(v) : 0, U ? U.getY(v) : 0); if (this.s) this.s.push(os || 0); return this.k++; };
    if (plat) { // facettes : trois sommets par triangle, avec la normale du triangle
      for (let t = a; t < b; t += 3) { const q = [0, 1, 2].map((d) => pousser(X ? X.getX(t + d) : t + d)); const A = this.p, o = q[0] * 3;
        const ux = A[o + 3] - A[o], uy = A[o + 4] - A[o + 1], uz = A[o + 5] - A[o + 2], vx = A[o + 6] - A[o], vy = A[o + 7] - A[o + 1], vz = A[o + 8] - A[o + 2];
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = (Math.hypot(x, y, z) || 1) * (inv ? -1 : 1); x /= l; y /= l; z /= l;
        for (let d = 0; d < 9; d += 3) { this.n[o + d] = x; this.n[o + d + 1] = y; this.n[o + d + 2] = z; }
        if (inv) this.i.push(q[0], q[2], q[1]); else this.i.push(q[0], q[1], q[2]); }
      return;
    }
    const vu = new Int32Array(P.count).fill(-1), S = (v) => (vu[v] >= 0 ? vu[v] : (vu[v] = pousser(v)));
    for (let t = a; t + 2 < b + 0.5; t += 3) { const x = S(X ? X.getX(t) : t), y = S(X ? X.getX(t + 1) : t + 1), z = S(X ? X.getX(t + 2) : t + 2); if (inv) this.i.push(x, z, y); else this.i.push(x, y, z); }
  }
  geometrie() {
    const g = new THREE.BufferGeometry(), n = this.k, nn = new Int8Array(n * 4), c16 = new Uint16Array(n * 4); // couleurs linéaires sur 16 bits (les teintes sombres restent fidèles)
    for (let i = 0; i < n; i++) { for (let d = 0; d < 3; d++) { nn[i * 4 + d] = Math.round(Math.max(-1, Math.min(1, this.n[i * 3 + d])) * 127); c16[i * 4 + d] = Math.min(65535, Math.round(Math.max(0, this.c[i * 3 + d]) * 65535)); } c16[i * 4 + 3] = 65535; }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new THREE.BufferAttribute(nn, 4, true)); g.setAttribute("color", new THREE.BufferAttribute(c16, 4, true));
    if (this.u) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.u), 2));
    if (this.s) { const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.s[i]; sw[i * 4] = 255; } g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}

/* ---------- matières : celles qui n'ont qu'une couleur peuvent toutes partager la même (couleur dans les sommets) ---------- */
const hex = (c) => (c ? c.getHexString() : "000000");
function classe(m, animees) {
  const simple = (m.type === "MeshLambertMaterial" || m.type === "MeshBasicMaterial") && !m.map && !m.alphaMap && !m.emissiveMap && !m.envMap && !m.wireframe && !m.transparent && !m.polygonOffset && !m.alphaTest && m.blending === THREE.NormalBlending && m.depthTest && m.depthWrite && m.opacity === 1 && !animees.has(m) && !Object.prototype.hasOwnProperty.call(m, "onBeforeCompile");
  if (!simple) return null;
  return { cle: m.type + "|" + m.side + "|" + (m.emissive ? hex(m.emissive) : "") + "|" + (m.fog !== false), plat: !!m.flatShading };
}
const COMMUNES = new Map(); // matières partagées entre les circuits (jamais libérées)
function matiereCommune(m, cle) {
  if (!COMMUNES.has(cle)) { const x = new THREE[m.type]({ vertexColors: true, side: m.side, fog: m.fog }); if (m.emissive) x.emissive.copy(m.emissive); x.userData.commune = true; COMMUNES.set(cle, x); }
  return COMMUNES.get(cle);
}

/* ---------- décor d'un circuit ---------- */
const photo = (g) => { const r = new Map(); g.traverse((o) => { o.updateMatrix(); r.set(o, [Array.from(o.matrix.elements), o.visible, o.isInstancedMesh ? o.instanceMatrix.version : 0]); }); return r; };
const photoM = (mats) => new Map([...mats].map((m) => [m, [hex(m.color), hex(m.emissive), m.opacity, m.map ? m.map.offset.x + m.map.offset.y : 0].join()]));
export function fusionnerDecor(T, opt = {}) {
  const racine = T.group, mats = new Set(); racine.traverse((o) => o.material && liste(o.material).forEach((m) => mats.add(m)));
  // 1) ce qui bouge : on compare le décor à plusieurs instants
  T.update(0); const p0 = photo(racine), m0 = photoM(mats), mobiles = new Set(), animees = new Set();
  for (const t of [0.37, 1.9, 4.3, 7.7, 13.1]) { T.update(t);
    for (const [o, [e, v, ver]] of photo(racine)) { const q = p0.get(o); if (v !== q[1] || ver !== q[2] || e.some((x, i) => Math.abs(x - q[0][i]) > 1e-5)) mobiles.add(o); }
    for (const [m, s] of photoM(mats)) if (s !== m0.get(m)) animees.add(m); }
  (T.obstacles || []).forEach((o) => o.m && mobiles.add(o.m)); T.lod = null; // (le masquage par zone remplace les listes du port)
  (opt.garder || []).forEach((o) => mobiles.add(o));
  T.update(0); racine.updateMatrixWorld(true);
  // 2) rangement : par point d'attache (objet mobile ou circuit), puis par zone, puis par matière
  const ZONE = 150, bacs = new Map(), aRetirer = []; let avant = 0;
  const ancre = (o) => { for (let q = o; q && q !== racine; q = q.parent) if (mobiles.has(q)) return q; return racine; };
  racine.traverse((o) => { if (estObjet(o)) avant++; });
  racine.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.visible || !o.geometry.attributes.position) return;
    const u = o.userData; if (u.terrain || u.road || u.garder) return;               // route et terrain : gardés entiers (tests, ombres)
    if (o.isInstancedMesh && mobiles.has(o)) return;                                   // bulles, mouettes : déjà un seul appel
    const an = ancre(o), inv = new THREE.Matrix4().copy(an.matrixWorld).invert(), ms = liste(o.material);
    if (ms.some((m) => !m || m.wireframe)) return;
    if (an === o && !o.children.length && ms.length === 1 && !classe(ms[0], animees)) return; // déjà seul
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const nT = (g.index ? g.index.count : g.attributes.position.count) / 3, copies = o.isInstancedMesh ? o.count : 1;
    if (o.isInstancedMesh && nT * copies > 60000) return;
    for (let k = 0; k < copies; k++) {
      M.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, M2); M.multiply(M2); }
      const ech = M.getMaxScaleOnAxis(), ray = g.boundingSphere.radius * ech; V.copy(g.boundingSphere.center).applyMatrix4(M);
      const zone = an === racine ? (ray > 90 ? "grand" : Math.floor(V.x / ZONE) + "," + Math.floor(V.z / ZONE)) : "";
      const taille = an !== racine || zone === "grand" ? "g" : ray < 1.3 ? "petit" : "normal";
      const groupes = ms.length > 1 ? g.groups : [null];
      groupes.forEach((gr) => { const m = ms[gr ? gr.materialIndex : 0]; if (!m) return; const cl = classe(m, animees), cle = [an.id, zone, taille, cl ? cl.cle : m.uuid, o.renderOrder].join("/");
        let b = bacs.get(cle); if (!b) bacs.set(cle, (b = { an, zone, taille, m, cl, ordre: o.renderOrder, q: [] }));
        b.q.push([g, M.clone(), cl ? m.color : null, gr ? [gr.start, Math.min(gr.count, (g.index ? g.index.count : g.attributes.position.count) - gr.start)] : null, cl ? cl.plat : false]); });
    }
    aRetirer.push(o);
  });
  // 3) un maillage par bac (les bacs d'une seule pièce passent aussi : la zone sert au masquage)
  const morceaux = [], nouveaux = [];
  for (const b of bacs.values()) {
    const x = new Morceau(!b.cl); b.q.forEach(([g, m, c, gr, plat]) => x.ajouter(g, m, c, gr, 0, plat));
    if (!x.k) continue; const geo = x.geometrie(); if (!b.cl && !b.m.vertexColors) geo.deleteAttribute("color");
    const mat = b.cl ? matiereCommune(b.m, b.cl.cle) : b.m, me = new THREE.Mesh(geo, mat); me.renderOrder = b.ordre; me.userData.fusion = b.zone + " " + b.taille;
    nouveaux.push([b.an, me]); if (b.an === racine && b.zone !== "grand") morceaux.push({ m: me, c: geo.boundingSphere.center, r: geo.boundingSphere.radius, petit: b.taille === "petit", tri: mat.transparent ? null : trier(geo) });
  }
  const geos = new Set(); aRetirer.forEach((o) => { geos.add(o.geometry); if (o.children.length || mobiles.has(o)) { o.geometry = VIDE; o.layers.disableAll(); } else o.parent.remove(o); }); // les animations tiennent les objets mobiles par référence : on les garde, sans dessin
  nouveaux.forEach(([an, me]) => an.add(me)); geos.forEach((g) => g.dispose());
  // les groupes restés vides disparaissent
  const vider = (o) => { [...o.children].forEach(vider); if (o !== racine && !o.children.length && !estObjet(o) && !mobiles.has(o) && o.type === "Group" && o.parent) o.parent.remove(o); }; vider(racine);
  racine.updateMatrixWorld(true); let apres = 0; racine.traverse((o) => { if (estObjet(o)) apres++; });
  const sols = []; racine.traverse((o) => { if (o.isMesh && o.userData.terrain && o.geometry.index && !o.children.length && !liste(o.material)[0].transparent && !mobiles.has(o)) sols.push(o); }); sols.forEach(decouperSol);
  T.morceaux = morceaux; return { morceaux: morceaux.length, avant, apres };
}
/* grand terrain : 4 × 4 carreaux qui partagent les mêmes sommets ; ceux qui sont derrière la caméra ne coûtent plus rien */
function decouperSol(o) {
  const g = o.geometry, P = g.attributes.position, X = g.index.array, N = 4, b = new THREE.Box3().setFromBufferAttribute(P), t = b.getSize(new THREE.Vector3()), axes = ["x", "y", "z"].sort((u, v) => t[v] - t[u]).slice(0, 2).map((a) => [["x", "y", "z"].indexOf(a), b.min[a], t[a] || 1]), l = Array.from({ length: N * N }, () => []); if (X.length < 9000) return;
  for (let i = 0; i < X.length; i += 3) { const [u, v] = axes.map(([k, m, w]) => Math.min(N - 1, Math.floor((P.array[X[i] * P.itemSize + k] - m) / w * N))); l[u * N + v].push(X[i], X[i + 1], X[i + 2]); }
  l.forEach((ix) => { if (!ix.length) return; const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(new THREE.BufferAttribute(new X.constructor(ix), 1)); const bx = new THREE.Box3(); ix.forEach((k) => bx.expandByPoint(V.fromBufferAttribute(P, k))); q.boundingBox = bx; q.boundingSphere = bx.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(q, o.material); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.renderOrder = o.renderOrder; m.receiveShadow = o.receiveShadow; m.castShadow = o.castShadow; m.name = o.name; Object.assign(m.userData, o.userData); o.parent.add(m); });
  o.parent.remove(o);
}
const VIDE = new THREE.BufferGeometry(); VIDE.setAttribute("position", new THREE.Float32BufferAttribute([], 3)); VIDE.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);

/* ce qui est noyé dans la brume n'est pas dessiné ; les petits détails (fleurs, touffes) disparaissent plus tôt */
export function visibles(T, cam, loin, petit, abord = loin, fin = 60) { // petit, abord : distances plus courtes pour les petites pièces et le décor de bord de piste ; fin : au-delà, les menus détails ne sont plus dessinés
  const p = cam.position; if (T.morceaux) for (const q of T.morceaux) { const d = Math.hypot(q.c.x - p.x, q.c.y - p.y, q.c.z - p.z) - q.r; if (!(q.m.visible = d < (q.petit ? petit : q.abord ? abord : loin)) || !q.tri) continue; const e = d + q.r * 0.35; q.m.geometry.drawRange.count = e > fin * 2.8 ? q.tri[0] : e > fin ? q.tri[1] : Infinity; }
}
export function toutVisible(T) { if (T.morceaux) for (const q of T.morceaux) { q.m.visible = true; if (q.tri) q.m.geometry.drawRange.count = Infinity; } }
/* range les triangles du plus grand au plus petit (trois paquets : plus de 0,2 m², plus de 0,05 m², le reste) : de loin, on ne dessine que les premiers */
export function trier(geo) {
  const P = geo.attributes.position.array, X = geo.index.array, n = X.length, cl = new Uint8Array(n / 3), nb = [0, 0, 0];
  for (let i = 0; i < n; i += 3) { const a = X[i] * 3, b = X[i + 1] * 3, c = X[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; nb[cl[i / 3] = s > 0.2 ? 0 : s > 0.05 ? 1 : 2]++; }
  const o = [0, nb[0] * 3, (nb[0] + nb[1]) * 3], tri = [o[1], o[2]], Y = X.slice(); for (let i = 0; i < n; i += 3) { const k = cl[i / 3], j = o[k]; o[k] += 3; X[j] = Y[i]; X[j + 1] = Y[i + 1]; X[j + 2] = Y[i + 2]; }
  return tri;
}

/* ---------- squelette rigide ---------- */
const cleArt = (m) => m.type + "|" + (m.map ? m.map.uuid : "") + "|" + m.side + "|" + (m.transparent ? m.uuid : "") + "|" + hex(m.emissive) + "|" + (m.roughness != null ? Math.round(m.roughness * 4) + "," + Math.round((m.metalness || 0) * 4) : "");
function cuire(racine, garder) { // géométries par matière + liste des articulations (dans l'ordre de parcours)
  racine.updateMatrixWorld(true); const noeuds = [], os = [], bacs = new Map(), pris = [];
  racine.traverse((o) => { if (!o.isMesh) noeuds.push(o); });
  const saute = (o) => { for (let q = o; q && q !== racine; q = q.parent) if (garder.has(q)) return true; return false; };
  racine.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.visible || saute(o) || o.children.length) return; const ms = liste(o.material), g = o.geometry;
    let bi = os.indexOf(o.parent); if (bi < 0) { bi = os.length; os.push(o.parent); }
    (ms.length > 1 ? g.groups : [null]).forEach((gr) => { const m = ms[gr ? gr.materialIndex : 0], cle = cleArt(m); let b = bacs.get(cle); if (!b) { b = { m, x: new Morceau(!!m.map) }; b.x.s = []; bacs.set(cle, b); }
      b.x.ajouter(g, o.matrixWorld, m.map ? null : m.color, gr ? [gr.start, gr.count] : null, bi, m.flatShading); });
    pris.push(o);
  });
  const parts = [...bacs.values()].map(({ m, x }) => { const mat = m.clone(); mat.vertexColors = true; mat.flatShading = false; if (!m.map) mat.color.set("#ffffff"); mat.name = "articule"; return { geo: x.geometrie(), mat }; });
  return { parts, os: os.map((o) => noeuds.indexOf(o)), inv: os.map((o) => o.matrixWorld.clone().invert()), pris };
}
function habiller(racine, cuit, nettoyer) {
  const noeuds = [], pieces = []; racine.traverse((o) => { if (o.isMesh) pieces.push(o); else noeuds.push(o); });
  (nettoyer || pieces).forEach((o) => o.parent && o.parent.remove(o));
  const sq = new THREE.Skeleton(cuit.os.map((k) => noeuds[k]), cuit.inv.map((m) => m.clone())), id = new THREE.Matrix4();
  const sph = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 6);
  return { squelette: sq, peaux: cuit.parts.map(({ geo, mat }) => { const s = new THREE.SkinnedMesh(geo, mat); s.bind(sq, id); s.boundingSphere = sph; s.userData.peau = true; racine.add(s); return s; }) };
}
/* kart ou robot : cuit sur place. opt.garder : objets laissés tels quels (flamme, aile…) */
export function articuler(racine, opt = {}) {
  const parent = racine.parent, pos = racine.position.clone(), rot = racine.quaternion.clone(), ech = racine.scale.clone();
  if (parent) parent.remove(racine); racine.position.set(0, 0, 0); racine.quaternion.identity(); racine.scale.set(1, 1, 1);
  const cuit = cuire(racine, new Set(opt.garder || [])), vieux = new Set(cuit.pris.map((o) => o.geometry)), r = habiller(racine, cuit, cuit.pris); if (opt.liberer) vieux.forEach((g) => g.dispose());
  racine.position.copy(pos); racine.quaternion.copy(rot); racine.scale.copy(ech); if (parent) parent.add(racine);
  return r;
}
const PILOTES = new Map(); // cle → cuisson (gardée : géométries et matières partagées par toutes les courses)
export function articulerPilote(rig, cle) {
  const r = rig.root, pos = r.position.clone(), rot = r.quaternion.clone(), ech = r.scale.clone(); r.position.set(0, 0, 0); r.quaternion.identity(); r.scale.set(1, 1, 1);
  if (rig.stars) rig.stars.visible = true; rig.lids.forEach((l) => { l.visible = true; l.scale.y = 1; });
  if (!PILOTES.has(cle)) { const c = cuire(r, new Set()); c.parts.forEach(({ geo, mat }) => { geo.userData.keep = true; mat.userData.keep = true; if (mat.map) mat.map.userData.keep = true; }); PILOTES.set(cle, c); }
  const h = habiller(r, PILOTES.get(cle)); r.position.copy(pos); r.quaternion.copy(rot); r.scale.copy(ech);
  // un maillage à squelette ignore « visible » sur les articulations : on réduit à rien ce qui doit disparaître
  const caches = [rig.stars, ...rig.lids].filter(Boolean).map((o) => [o, o.scale.clone()]), pose = rig.pose;
  rig.pose = (s, dt) => { caches.forEach(([o, e]) => o.scale.copy(e)); pose(s, dt); caches.forEach(([o]) => { if (!o.visible) o.scale.set(1e-4, 1e-4, 1e-4); }); };
  rig.squelette = h.squelette; rig.peaux = h.peaux; return h;
}

/* petites pièces fixes en une géométrie à couleurs de sommets : pieces = [[géométrie, matrice, couleur], …] */
export function assembler(pieces) {
  const x = new Morceau(false); pieces.forEach(([g, m, c]) => x.ajouter(g, m || new THREE.Matrix4(), C.clone().set(c || "#ffffff"))); return x.geometrie();
}
