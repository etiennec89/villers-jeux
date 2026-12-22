/* Formes du décor un peu soignées, en une seule géométrie à couleurs de sommets (à poser en lots ou à fondre) :
   arbres étagés ou en boules, cheval, vagues de collines. Utilisées par tracks.js. */
import * as THREE from "./vendor/three.module.min.js";
import { assembler } from "./fusion.js";
const M4 = THREE.Matrix4, V3 = THREE.Vector3, Q = new THREE.Quaternion(), E = new THREE.Euler();
const p = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new M4().compose(new V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)).clone(), new V3(sx, sy, sz));
const boule = (r, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), patte = (r, l) => new THREE.CapsuleGeometry(r, l, 2, 7);
const fondre = (l) => { const g = assembler(l); l.forEach((x) => x[0].dispose()); return g; };
const nuance = (c, t) => "#" + new THREE.Color(c).lerp(new THREE.Color(t > 0 ? "#fff3a8" : "#1f3a5a"), Math.abs(t)).getHexString();
/* sapin à trois étages (pied à 0, hauteur ≈ 3 + h) ; neige : bord des étages blanchi */
export function arbreCone(tronc, feuille, h = 7, neige = false) {
  const l = [[new THREE.CylinderGeometry(0.36, 0.55, 3, 6), p(0, 1.5), tronc]];
  [[2.7, 0.5, 0.08], [2.1, 0.42, 0.62], [1.4, 0.36, 1.12]].forEach(([r, k, y], i) => { l.push([cone(r, h * k, 9), p(0, 2.1 + h * y * 0.55 + h * k / 2, 0, 0, i * 0.4), nuance(feuille, -0.12 + i * 0.12)]); if (neige) l.push([cone(r * 0.62, h * k * 0.62, 9), p(0, 2.1 + h * y * 0.55 + h * k * 0.695, 0, 0, i * 0.4), "#f7fbff"]); });
  return fondre(l);
}
/* arbre en boules (pommier : quelques pommes) ; pied à 0, hauteur ≈ 7,5 */
export function arbreRond(tronc, feuille, pommes) {
  const l = [[new THREE.CylinderGeometry(0.34, 0.55, 3, 6), p(0, 1.5), tronc], [boule(2.25), p(0, 4.5, 0, 0, 0, 0, 1, 0.92, 1), feuille], [boule(1.6), p(1.3, 4.9, 0.6), nuance(feuille, 0.12)], [boule(1.55), p(-1.2, 5.1, -0.5), nuance(feuille, 0.07)], [boule(1.3), p(0.1, 6.2, 0.2), nuance(feuille, 0.2)], [boule(1.1), p(-0.5, 3.9, 1.5), nuance(feuille, -0.1)]];
  if (pommes) for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 3.6 + (i % 3) * 1.1, r = 2.35 - Math.abs(y - 4.4) * 0.35; l.push([boule(0.24, 6, 4), p(Math.cos(a) * r, y, Math.sin(a) * r), pommes]); }
  return fondre(l);
}
/* cheval : corps sans les jambes (cheval(c, false)) ou complet ; regarde vers +x, garrot à 2,8 */
export function cheval(robe, jambes = true) {
  const crin = robe === "#efe6d6" ? "#c9b99a" : "#2a1a10", l = [[boule(1), p(0, 2.15, 0, 0, 0, 0, 1.65, 0.78, 0.68), robe], [boule(0.8), p(-1.05, 2.3, 0, 0, 0, 0, 0.95, 0.95, 0.85), robe], [boule(0.72), p(1.0, 2.3, 0, 0, 0, 0, 0.95, 1.05, 0.8), robe],
    [patte(0.36, 1.15), p(1.65, 3.15, 0, 0, 0, -0.62), robe], [patte(0.3, 0.62), p(2.38, 3.62, 0, 0, 0, 1.05), robe], [boule(0.26, 8, 6), p(2.75, 3.42, 0), nuance(robe, -0.35)], [cone(0.12, 0.42, 5), p(2.05, 4.12, 0.16, 0, 0, 0.2), robe], [cone(0.12, 0.42, 5), p(2.05, 4.12, -0.16, 0, 0, 0.2), robe],
    [patte(0.15, 1.35), p(1.38, 3.42, 0, 0, 0, -0.62, 1, 1, 0.8), crin], [boule(0.2, 6, 5), p(2.22, 4.02, 0, 0, 0, 0, 1.2, 0.8, 0.9), crin], [patte(0.2, 1.1), p(-1.95, 1.9, 0, 0, 0, -0.35), crin], [boule(0.06, 5, 4), p(2.42, 3.78, 0.25), "#15100c"], [boule(0.06, 5, 4), p(2.42, 3.78, -0.25), "#15100c"]];
  if (jambes) JAMBES.forEach(([x, z]) => l.push([patte(0.17, 1.35), p(x, 0.95, z), robe], [new THREE.CylinderGeometry(0.2, 0.24, 0.3, 7), p(x, 0.15, z), "#2a1a10"]));
  return fondre(l);
}
export const JAMBES = [[-1.15, -0.36], [-1.15, 0.36], [1.05, -0.36], [1.05, 0.36]];
export const jambeCheval = (robe) => fondre([[patte(0.17, 1.35), p(), robe], [new THREE.CylinderGeometry(0.2, 0.24, 0.3, 7), p(0, -0.8, 0), "#2a1a10"]]);
/* colline ronde de rayon 1 et de hauteur 1, un peu bosselée */
export function colline() { const g = new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + 0.12 * Math.sin(a * 3) + 0.06 * Math.sin(a * 5 + 1); q.setXYZ(i, q.getX(i) * k, q.getY(i) * (0.9 + 0.1 * Math.sin(a * 2)), q.getZ(i) * k); } g.computeVertexNormals(); return g; }
export function cactus() { const c = "#4caf6a", d = "#3f9a5b", l = [[new THREE.CapsuleGeometry(0.68, 4.8, 4, 10), p(0, 2.9, 0), c]]; [[1.25, 3.6, 1.5], [-1.2, 2.7, 1.2]].forEach(([x, y, h]) => l.push([patte(0.38, 0.9), p(x * 0.6, y - 0.2, 0, 0, 0, Math.PI / 2), d], [patte(0.38, h), p(x * 1.02, y + h / 2, 0), d], [boule(0.26, 6, 5), p(x * 1.02, y + h + 0.45, 0), "#ff6fa5"])); l.push([boule(0.36, 7, 5), p(0, 6.1, 0), "#ff6fa5"]); return fondre(l); }
