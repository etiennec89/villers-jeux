// Affiche beaucoup de bâtiments et d'objets avec peu de travail : un dessin par modèle, tri par distance et par champ de vision,
// version allégée de loin. Une « vue » par écran partagé (jusqu'à 4), pour que chaque joueur garde ses propres détails.
import * as THREE from "../kart/vendor/three.module.min.js";
import { charger, infos } from "../commun/modeles/catalogue.js";
import { matiereVille } from "./matieres.js";

let MAT; export const matiere = () => (MAT ||= matiereVille());
const cache = new Map();
/** Fusionne les pièces d'un modèle en une géométrie (position, normal, color, lum). Les nœuds animables sont laissés de côté. */
export function geometrie(id, { sauf = infos(id)?.noeuds || [], seul = null } = {}) {
  const cle = id + "|" + (seul || ""); if (cache.has(cle)) return cache.get(cle);
  const p = charger(id).then((o) => { const pieces = []; let nv = 0, ni = 0;
    const visite = (n, exclu) => { const x = exclu || (seul ? false : sauf.includes(n.name)); if (n.isMesh && !x) { pieces.push(n); nv += n.geometry.attributes.position.count; ni += n.geometry.index ? n.geometry.index.count : n.geometry.attributes.position.count; } n.children.forEach((c) => visite(c, x)); };
    const racine = seul ? o.getObjectByName(seul) : o; if (!racine) return null; visite(racine, false);
    const inv = seul ? racine.matrixWorld.clone().invert() : null, pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), lum = new Uint8Array(nv), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(), mw = new THREE.Matrix4(); let a = 0, b = 0;
    for (const m of pieces) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, l = m.material.name === "lumiere" ? 255 : 0; mw.copy(m.matrixWorld); if (inv) mw.premultiply(inv); nm.getNormalMatrix(mw);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mw).toArray(pos, (a + i) * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x * 127, v.y * 127, v.z * 127, 0], (a + i) * 4); col.set(C ? [C.getX(i) * 255, C.getY(i) * 255, C.getZ(i) * 255, 255] : [200, 200, 200, 255], (a + i) * 4); lum[a + i] = l; }
      const I = g.index; for (let i = 0; i < (I ? I.count : P.count); i++) idx[b + i] = a + (I ? I.getX(i) : i); a += P.count; b += I ? I.count : P.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true)); g.setAttribute("color", new THREE.BufferAttribute(col, 4, true)); g.setAttribute("lum", new THREE.BufferAttribute(lum, 1, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; });
  cache.set(cle, p); return p;
}

const tailleSol = (g) => g.boundingSphere.radius ** 2 * 0.012;
/** Version lointaine : garde les grandes pièces (murs, toits, vitres), abandonne les petites (volets, rampes, moulures). */
export function alleger(g, part, couverture = 0.8, sansDessous = false) {
  const P = g.attributes.position, I = g.index, n = P.count, pere = new Int32Array(n), vus = new Map(); const rac = (i) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
  for (let i = 0; i < n; i++) { pere[i] = i; const k = Math.round(P.getX(i) * 500) + "," + Math.round(P.getY(i) * 500) + "," + Math.round(P.getZ(i) * 500), j = vus.get(k); if (j === undefined) vus.set(k, i); else pere[i] = rac(j); }
  for (let i = 0; i < I.count; i += 3) { const a = rac(I.getX(i)); pere[rac(I.getX(i + 1))] = a; pere[rac(I.getX(i + 2))] = a; }
  const pieces = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < I.count; i += 3) { const r = rac(I.getX(i)); let q = pieces.get(r); if (!q) pieces.set(r, q = { aire: 0, tri: [] }); a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)).sub(a); c.fromBufferAttribute(P, I.getX(i + 2)).sub(a); const aire = b.cross(c).length() / 2; if (sansDessous && b.y < -1.5 * aire) continue; q.aire += aire; q.tri.push(i); }
  // d'abord ce qui se voit ou qui porte : pièces posées au sol (murs, troncs), vitres et lampes, puis les plus grandes
  const Lu = g.attributes.lum, bas = g.boundingBox.min.y + (g.boundingBox.max.y - g.boundingBox.min.y) * 0.06; for (const q of pieces.values()) { let sol = false; for (const t of q.tri) if (P.getY(I.getX(t)) < bas) { sol = true; break; } q.poids = q.aire / q.tri.length ** 0.35 * (sol && q.aire > tailleSol(g) ? 50 : 1) * (Lu.getX(I.getX(q.tri[0])) > 0.5 ? 60 : 1); }
  const total = I.count / 3, liste = [...pieces.values()].sort((x, y) => y.poids - x.poids), idx = []; let aire = 0, tout = 0; for (const q of liste) tout += q.aire;
  for (const q of liste) { if (idx.length / 3 + q.tri.length > total * part && aire > tout * couverture) continue; aire += q.aire; for (const t of q.tri) idx.push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); }
  const r = new THREE.BufferGeometry(); for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.setIndex(idx); r.boundingSphere = g.boundingSphere; r.boundingBox = g.boundingBox; return r;
}

/** Arbre vu de loin : une boule de feuillage et un tronc, aux couleurs moyennes du modèle. */
export function resumer(g, detail = 0) {
  const P = g.attributes.position, K = g.attributes.color, b = g.boundingBox, h = b.max.y, moy = (f) => { let s = [0, 0, 0], n = 0; for (let i = 0; i < P.count; i++) if (f(P.getY(i))) { s[0] += K.getX(i); s[1] += K.getY(i); s[2] += K.getZ(i); n++; } return s.map((v) => v / (n || 1) * 255); }, vert = moy((y) => y > h * 0.45), brun = moy((y) => y < h * 0.2);
  const bas = h * 0.3, t = (h - bas) / 2, r = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2, s = new THREE.IcosahedronGeometry(1, detail), q = new THREE.CylinderGeometry(0.1, 0.16, bas + 0.4, 4, 1, true).translate(0, bas / 2, 0), pos = [], nor = [], col = [], idx = [];
  for (const [x, c, m] of [[s, vert, true], [q.toNonIndexed(), brun, false]]) { const X = x.attributes.position; for (let i = 0; i < X.count; i++) { const a = X.getX(i), e = X.getY(i), d = X.getZ(i), l = Math.hypot(a, e, d); idx.push(pos.length / 3); if (m) { pos.push(a * r * 0.95, bas + t + e * t, d * r * 0.95); nor.push(a / l * 127, (e / l * 0.8 + 0.25) * 101, d / l * 127, 0); const k = 0.82 + 0.3 * (e + 1) / 2; col.push(...c.map((v) => Math.min(255, v * k)), 255); } else { pos.push(a, e, d); nor.push(a / 0.17 * 100, 20, d / 0.17 * 100, 0); col.push(...c, 255); } } }
  const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(nor), 4, true)); o.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(col), 4, true)); o.setAttribute("lum", new THREE.BufferAttribute(new Uint8Array(pos.length / 3), 1, true)); o.setIndex(idx); o.boundingSphere = g.boundingSphere; o.boundingBox = b; return o;
}

const F = new THREE.Frustum(), PV = new THREE.Matrix4(), DIR = new THREE.Vector3(), Q = new THREE.Quaternion(), QY = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(), O = new THREE.Vector3();
export class Foule {
  constructor(scene) { this.scene = scene; this.types = []; this.vues = []; this.reglages = { detail: 62, loin: 1 }; }
  /** liste = [{ x, y, z, ry, e, incline }] ; incline = direction du sol [x, y, z] pour ce qui épouse la pente ; portee = distance d'affichage ; parts = proportions de triangles gardées de plus en plus loin ([] = toujours complet) ; couverture = part de la surface toujours gardée. */
  async ajouter(id, liste, { portee = 1e9, parts = [], ombre = true, detail = 1, couverture = 0.8, loin = [] } = {}) {
    if (!liste.length) return; const g = await geometrie(id); if (!g) return; const r0 = g.boundingSphere.radius, c0 = g.boundingSphere.center;
    const t = { id, ombre, portee, detail, n: liste.length, mat: new Float32Array(liste.length * 16), cen: new Float32Array(liste.length * 4), niveaux: parts.reduce((l, p, i) => { const a = alleger(g, p, couverture, i > 0), av = l.at(-1); l.push(a.index.count < av.index.count ? a : av); return l; }, [g]).concat(loin.map((d) => resumer(g, d))) }, m = new THREE.Matrix4();
    liste.forEach((o, i) => { const e = o.e || 1; m.compose(O.set(o.x, o.y, o.z), o.incline ? Q.setFromUnitVectors(Y, O.fromArray(o.incline)).multiply(QY.setFromAxisAngle(Y, o.ry || 0)) : Q.setFromAxisAngle(Y, o.ry || 0), E.set(e, e, e)); m.setPosition(o.x, o.y, o.z); m.toArray(t.mat, i * 16); O.copy(c0).applyMatrix4(m).toArray(t.cen, i * 4); t.cen[i * 4 + 3] = r0 * e; });
    this.types.push(t); for (const v of this.vues) v.pose = null; return t;
  }
  vue(n) { let v = this.vues[n]; if (!v) { v = this.vues[n] = { groupe: new THREE.Group(), jeux: new Map(), pose: null, dir: new THREE.Vector3(), pos: new THREE.Vector3() }; v.groupe.name = "foule " + n; v.groupe.matrixAutoUpdate = false; this.scene.add(v.groupe); } return v; }
  maille(v, t, k) { const c = t.id + k; let m = v.jeux.get(c); if (!m) { m = new THREE.InstancedMesh(t.niveaux[k], matiere(), t.n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = t.ombre; m.receiveShadow = true; m.matrixAutoUpdate = false; v.jeux.set(c, m); v.groupe.add(m); } return m; }
  /** Choisit ce qui est visible depuis cette caméra. Renvoie true si la sélection a changé. */
  preparer(cam, n = 0) {
    const v = this.vue(n); this.vues.forEach((w, i) => { if (w) w.groupe.visible = i === n; });
    cam.updateMatrixWorld(); cam.getWorldDirection(DIR); const p = cam.matrixWorld.elements, x = p[12], y = p[13], z = p[14];
    if (v.pose && v.pos.distanceToSquared(O.set(x, y, z)) < 5 && v.dir.dot(DIR) > 0.9975 && v.fov === cam.fov && v.asp === cam.aspect) return false;
    v.pose = true; v.pos.set(x, y, z); v.dir.copy(DIR); v.fov = cam.fov; v.asp = cam.aspect; F.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const pl = F.planes, det = this.reglages.detail, loin = this.reglages.loin;
    for (const t of this.types) { const C = t.cen, sp = t.portee * loin, nb = [0, 0, 0, 0], ms = [null, null, null, null], der = t.niveaux.length - 1, d1 = det * t.detail, d2 = d1 * 2.6, d3 = d1 * 6;
      for (let i = 0; i < t.n; i++) { const cx = C[i * 4], cy = C[i * 4 + 1], cz = C[i * 4 + 2], r = C[i * 4 + 3], d = Math.hypot(cx - x, cy - y, cz - z) - r; if (d > sp) continue;
        if (d > 42) { const m = r + 2.5 + d * 0.08; let ok = true; for (let k = 0; k < 4 && ok; k++) ok = pl[k].normal.x * cx + pl[k].normal.y * cy + pl[k].normal.z * cz + pl[k].constant > -m; if (!ok) continue; }
        const k = Math.min(der, d > d3 ? 3 : d > d2 ? 2 : d > d1 ? 1 : 0), im = (ms[k] ||= this.maille(v, t, k)); im.instanceMatrix.array.set(t.mat.subarray(i * 16, i * 16 + 16), nb[k]++ * 16); }
      for (let k = 0; k <= der; k++) { const w = ms[k] || v.jeux.get(t.id + k); if (!w) continue; w.count = nb[k]; w.visible = nb[k] > 0; if (nb[k]) { w.instanceMatrix.clearUpdateRanges(); w.instanceMatrix.addUpdateRange(0, nb[k] * 16); w.instanceMatrix.needsUpdate = true; } } }
    return true;
  }
  invalider() { for (const v of this.vues) if (v) v.pose = null; }
}
