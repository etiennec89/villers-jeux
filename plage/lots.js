/* Petits outils de rendu : lots d'objets identiques redessinés à chaque image (un appel de dessin par lot), étincelles, ronds dans l'eau. */
import * as THREE from "../kart/vendor/three.module.min.js";
const O = new THREE.Object3D(), C = new THREE.Color();
export class Lot {
  constructor(scene, geo, mat, max, { ombre = false, recoit = false, ordre = 0 } = {}) { this.m = new THREE.InstancedMesh(geo, mat, max); this.max = max; this.n = 0; this.m.count = 0; this.m.frustumCulled = false; this.m.castShadow = ombre; this.m.receiveShadow = recoit; this.m.renderOrder = ordre; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < max; i++) this.m.setColorAt(i, C.set("#ffffff")); this.scene = scene; scene.add(this.m); }
  debut() { this.n = 0; return this; }
  mettre(x, y, z, o = {}) { if (this.n >= this.max) return; const e = o.e == null ? 1 : o.e; O.position.set(x, y, z); O.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, o.ordre || "XYZ"); O.scale.set((o.sx == null ? 1 : o.sx) * e, (o.sy == null ? 1 : o.sy) * e, (o.sz == null ? 1 : o.sz) * e); O.updateMatrix(); this.m.setMatrixAt(this.n, O.matrix); if (o.c) this.m.setColorAt(this.n, C.set(o.c)); else this.m.setColorAt(this.n, C.setRGB(1, 1, 1)); this.n++; }
  fin() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
  retirer() { this.scene.remove(this.m); this.m.dispose(); }
}
export function creerEffets(scene) {
  const N = 260, P = Array.from({ length: N }, () => ({ v: 0 })), lot = new Lot(scene, new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({}), N), RN = 70, Q = Array.from({ length: RN }, () => ({ v: 0 })), ronds = new Lot(scene, new THREE.RingGeometry(0.82, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false }), RN, { ordre: 3 }); let k = 0, r = 0;
  return {
    gerbe(x, y, z, couleurs, n = 14, force = 3, e = 1) { for (let i = 0; i < n; i++) { const p = P[k++ % N], a = Math.random() * 6.3, h = Math.random(); Object.assign(p, { v: 0.5 + Math.random() * 0.6, x, y, z, vx: Math.cos(a) * force * h, vz: Math.sin(a) * force * h, vy: force * (0.7 + Math.random() * 0.8), e: e * (0.6 + Math.random() * 0.8), c: Array.isArray(couleurs) ? couleurs[i % couleurs.length] : couleurs }); } },
    rond(x, y, z, taille = 1, c = "#ffffff") { Object.assign(Q[r++ % RN], { v: 1, x, y, z, taille, c }); },
    maj(dt) { lot.debut(); for (const p of P) { if (p.v <= 0) continue; p.v -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; lot.mettre(p.x, p.y, p.z, { e: p.e * Math.min(1, Math.max(0, p.v) * 4), c: p.c, ry: p.v * 9, rx: p.v * 7 }); } lot.fin();
      ronds.debut(); for (const q of Q) { if (q.v <= 0) continue; q.v -= dt * 1.5; const u = 1 - Math.max(0, q.v); ronds.mettre(q.x, q.y, q.z, { e: q.taille * (0.25 + u), sy: 1, c: q.c }); } ronds.fin(); }
  };
}
