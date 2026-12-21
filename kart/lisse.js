/* Style « lisse » façon Mario Kart 8 Deluxe : carrosserie arrondie et vernie, roues à jantes chromées, personnage cartoon.
   Utilise le même constructeur que les briques (Lego) : mêmes méthodes, mais boîtes arrondies, aucun tenon, matière vernie. */
import * as THREE from "./vendor/three.module.min.js";
import { Lego, C, PH } from "./lego.js";

const RB = {};
/** boîte aux arêtes arrondies, centrée sur l'origine */
function rbox(w, h, d) {
  const k = w + "|" + h + "|" + d; if (RB[k]) return RB[k];
  const bev = Math.max(0.02, Math.min(0.16, w / 2.5, h / 2.5, d / 2.5)), ww = Math.max(0.02, w - 2 * bev), dd = Math.max(0.02, d - 2 * bev), rc = Math.max(0.01, Math.min(ww, dd) * 0.3);
  const s = new THREE.Shape(); const x0 = -ww / 2, y0 = -dd / 2;
  s.moveTo(x0 + rc, y0); s.lineTo(x0 + ww - rc, y0); s.quadraticCurveTo(x0 + ww, y0, x0 + ww, y0 + rc); s.lineTo(x0 + ww, y0 + dd - rc); s.quadraticCurveTo(x0 + ww, y0 + dd, x0 + ww - rc, y0 + dd);
  s.lineTo(x0 + rc, y0 + dd); s.quadraticCurveTo(x0, y0 + dd, x0, y0 + dd - rc); s.lineTo(x0, y0 + rc); s.quadraticCurveTo(x0, y0, x0 + rc, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.02, h - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -(bb.max.z + bb.min.z) / 2);
  return (RB[k] = g);
}

export class Lisse extends Lego {
  constructor() { super({ edges: false }); }
  add(g, color, o) { super.add(g, color, Object.assign({ phys: 1 }, o)); }
  studAt() {}
  box(x, y, z, w, h, d, color, o) { this.put(rbox(w, h * PH, d), color, x + w / 2, (y + h / 2) * PH, z + d / 2, 0, 0, 0, 1, 1, 1, o); }
  cyl(cx, y, cz, r, h, color, o) { this.put(new THREE.CylinderGeometry(r, r, h * PH, 20), color, cx, (y + h / 2) * PH, cz, 0, 0, 0, 1, 1, 1, o); }
  slope(x, y, z, L, W, h, color, dir, o) { super.slope(x, y, z, L, W, h, color, dir, Object.assign({}, o, { nostud: 1 })); }
  /** capsule d'axe x (pontons, carénages) */
  capx(x, yw, z, r, len, color, sx, sy, sz, o) { this.put(new THREE.CapsuleGeometry(r, len, 8, 20), color, x, yw, z, 0, 0, Math.PI / 2, sy || 1, sx || 1, sz || 1, o); }
}

/** roue lisse : pneu arrondi, jante chromée à 5 branches */
export function lisseWheel(r, w, o) {
  o = o || {}; const b = new Lisse(), rim = o.rim || C.argent;
  const pts = [[r * 0.58, -w / 2], [r * 0.9, -w / 2], [r * 0.99, -w * 0.38], [r, -w * 0.2], [r, w * 0.2], [r * 0.99, w * 0.38], [r * 0.9, w / 2], [r * 0.58, w / 2]].map(([x, y]) => new THREE.Vector2(x, y));
  b.put(new THREE.LatheGeometry(pts, 32), C.noir, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 1, { phys: 0 });
  [-1, 1].forEach((s) => {
    b.put(new THREE.CylinderGeometry(r * 0.6, r * 0.55, 0.14, 28), rim, 0, 0, s * (w / 2 - 0.03), Math.PI / 2, 0, 0, 1, 1, 1, { m: 0.8 });
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; b.put(rbox(r * 0.9, 0.12, r * 0.22), o.spoke || C.rouge, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, s * (w / 2 + 0.04), 0, 0, a, 1, 1, 1); }
    b.put(new THREE.SphereGeometry(r * 0.2, 14, 10), rim, 0, 0, s * (w / 2 + 0.06), 0, 0, 0, 1, 0.5, 1, { m: 0.8 }); b.put(new THREE.TorusGeometry(r * 0.79, 0.03, 6, 32), C.blanc, 0, 0, s * (w / 2 + 0.01), 0, 0, 0, 1, 1, 1, { phys: 0 });
  });
  const g = b.build(); g.userData.r = r; return g;
}

/** carrosserie lisse : mêmes dimensions que le châssis en briques (les décors des karts s'y posent pareil) */
export function chassisLisse(b, c) {
  const cap = (x, yw, z, r, len, col, sx, sy, sz) => b.capx(x, yw, z, r, len, col, sx, sy, sz);
  // plancher et pare-chocs
  b.box(-7, 3, -2.5, 10, 1, 5, C.grisF); b.box(3, 3, -2, 5, 1, 4, C.grisF);
  // ponton gauche et droit (capsules lisses) + prises d'air
  [-1, 1].forEach((s) => {
    cap(0.2, 1.95, s * 2.55, 0.85, 6.4, c.main);
    [0.4, 1.2, 2.0].forEach((x) => b.deco(x, 1.95, s * 3.38, 0.4, 0.55, 0.05, C.noir, { noedge: 1 }));
    b.put(new THREE.CapsuleGeometry(0.16, 3.0, 4, 10), c.player, 0.2, 2.5, s * 3.12, 0, 0, Math.PI / 2, 1, 1, 0.6); // liseré de couleur
    b.tube([-3.5, 1.3, s * 2.2], [-4.0, 2.1, s * 3.2], 0.12, C.gris);
    b.tube([5.0, 1.1, s * 2.0], [5.0, 1.4, s * 3.25], 0.1, C.gris); b.tube([4.2, 1.9, s * 2.0], [5.0, 1.4, s * 3.25], 0.08, C.gris);
  });
  // nez effilé (ellipsoïde), phares, calandre
  b.sph(5.3, 1.55, 0, 1, c.main, null, 3.3, 0.85, 1.75);
  b.sph(7.4, 1.45, 0, 1, c.dark, null, 1.4, 0.55, 1.2);
  [-1, 1].forEach((s) => { b.sph(6.3, 2.32, s * 1.05, 0.5, C.argent, { m: 0.7 }, 1, 0.45, 1); b.sph(6.4, 2.38, s * 1.05, 0.4, C.jaune, { glow: 1, t: 0.9 }, 1, 0.55, 1); });
  b.sph(6.0, 2.0, 0, 1, c.player, null, 1.6, 0.18, 0.4);
  for (let k = 0; k < 3; k++) b.deco(8.35, 1.5, -0.7 + k * 0.7, 0.05, 0.28, 0.45, C.noir, { noedge: 1 });
  // aile avant lisse avec bouts de couleur
  b.box(8, 3, -3.5, 1.7, 1, 7, c.dark); b.box(9.2, 4, -3.5, 0.5, 1, 7, C.argent, { m: 0.5 });
  [-1, 1].forEach((s) => b.box(8, 4, s > 0 ? 2.5 : -3.5, 1.7, 2, 1, c.player));
  // planche de bord arrondie, pare-brise, rétros
  b.sph(2.2, 1.95, 0, 1, c.dark, null, 1.8, 0.95, 2.2);
  b.put(new THREE.BoxGeometry(1, 1, 1), C.ciel, 1.55, 4.55, 0, 0, 0, -0.75, 0.06, 1.1, 3.4, { t: 0.4, noedge: 1 });
  [-1, 1].forEach((s) => { b.tube([1.2, 3.1, s * 2.0], [1.2, 3.55, s * 2.55], 0.06, C.noir); b.sph(1.2, 3.65, s * 2.7, 0.35, c.main, null, 0.4, 1, 1.2); });
  // moteur arrondi + capot, pots d'échappement, feux
  b.sph(-5.3, 2.0, 0, 1, c.dark, null, 2.3, 0.95, 2.0); b.sph(-5.3, 2.35, 0, 1, c.main, null, 1.9, 0.5, 1.6);
  [-6.3, -5.5, -4.7].forEach((x) => [-1, 1].forEach((s) => b.deco(x, 2.1, s * 1.98 * 0.98, 0.3, 0.5, 0.05, C.noir, { noedge: 1 })));
  [[-1, 0.8], [1, 0.8], [-1, 1.5], [1, 1.5]].forEach(([s, y]) => {
    const zz = s * (y > 1 ? 1.2 : 0.55), yy = y > 1 ? 2.35 : 1.95;
    b.lay(-7.55, yy, zz, 0.27, 1.1, "x", C.argent, { m: 0.8 }); b.lay(-7.95, yy, zz, 0.27, 0.45, "x", C.argent, { m: 0.8 }, 0.42); b.lay(-8.2, yy, zz, 0.3, 0.06, "x", C.noir, { noedge: 1 });
  });
  [-1, 1].forEach((s) => b.sph(-7.1, 2.2, s * 1.6, 0.4, C.rouge, { glow: 1 }, 0.6, 0.8, 1));
  // siège baquet : dossier, assise, appuie-tête
  b.box(-3.5, 4, -1.5, 1, 7, 3, c.dark); b.box(-3.5, 11, -1, 1, 1, 2, c.main);
  [-1, 1].forEach((s) => b.sph(-3.2, 4.1, s * 1.1, 0.5, c.player, null, 0.8, 1, 0.9));
  b.box(-2.5, 4, -1, 2.5, 4, 2, c.player);
  // volant
  b.tube([1.5, 2.5, 0], [-0.1, 4.55, 0], 0.13, C.noir);
  b.put(new THREE.TorusGeometry(0.62, 0.11, 8, 24), C.noir, -0.2, 4.7, 0, 0, Math.PI / 2, 0.6, 1, 1, 1);
  // aileron arrière
  if (!c.nowing) {
    [-1, 1].forEach((s) => { b.tube([-7.0, 2.8, s * 1.4], [-9.0, 3.9, s * 1.4], 0.12, C.noir); b.box(-10, 8, s > 0 ? 3 : -4, 1.5, 2, 1, c.player); });
    b.box(-9.5, 9, -3, 1.5, 1, 6, c.dark);
  }
  // garde-boue
  [-1, 1].forEach((s) => { b.arc(-4.0, 2.1, s * 4.25, 2.5, 2.4, -2.2, 2.3, c.main); b.arc(5.0, 1.4, s * 3.9, 1.75, 1.6, -1.2, 2.2, c.main); });
}

/* ---------- personnage cartoon lisse (style Mario Kart) ---------- */
/** o : peau, haut, bas, chaussures, cheveux {type:'boucles'|'long'|'court', color}, lunettes, robe, pose 'assis'|'debout'. Origine : bassin (assis) ou pieds (debout). */
export function cartoon(o) {
  o = o || {}; const b = new Lisse(), skin = o.peau || "#f3c9a5", haut = o.haut || C.bleu, bas = o.bas || C.bleuF, sh = o.chaussures || C.brun;
  const seated = o.pose !== "debout", y0 = seated ? 0 : 3.1;           // y0 = hauteur du bassin
  const hand = o.main || { x: 1.7, y: 1.5, z: 0.6 };
  // jambes
  [-1, 1].forEach((s) => {
    if (seated) {
      b.tube([0.1, 0.45, s * 0.55], [1.5, 0.45, s * 0.55], 0.42, bas); b.tube([1.5, 0.4, s * 0.55], [1.7, -1.1, s * 0.55], 0.4, bas);
      b.sph(2.0, -1.3, s * 0.55, 0.55, sh, null, 1.35, 0.7, 0.85);
    } else { b.tube([0, y0, s * 0.5], [0, 0.45, s * 0.5], 0.42, bas); b.sph(0.35, 0.28, s * 0.5, 0.55, sh, null, 1.4, 0.65, 0.85); }
  });
  // buste
  b.sph(0, y0 + 0.5, 0, 1, bas, null, 0.8, 0.5, 1.1);
  if (o.robe) b.lay(0, y0 - 0.05, 0, 0.85, 1.9, "y", haut, null, 1.45);
  b.put(new THREE.CapsuleGeometry(0.8, 1.2, 8, 16), haut, 0, y0 + 1.7, 0, 0, 0, 0, 0.7, 1, 1.1);
  if (o.col) b.sph(0.35, y0 + 2.65, 0, 0.5, o.col, null, 0.6, 0.5, 1.1);
  if (o.motif) o.motif(b, y0);
  // bras
  [-1, 1].forEach((s) => {
    const sh0 = [0.0, y0 + 2.45, s * 1.2], ha = seated ? [hand.x, y0 + hand.y, s * hand.z] : [0.15, y0 + 0.9, s * 1.55];
    b.tube(sh0, ha, 0.3, o.manches || haut); b.sph(ha[0], ha[1], ha[2], 0.38, skin);
  });
  // tête
  const hy = y0 + 3.85;
  b.lay(0, y0 + 2.9, 0, 0.3, 0.4, "y", skin); b.sph(0, hy, 0, 1, skin, null, 0.92, 1, 0.98);
  [-1, 1].forEach((s) => { b.sph(0, hy - 0.1, s * 0.98, 0.2, skin, null, 0.6, 1, 0.7); }); // oreilles
  // visage
  [-1, 1].forEach((s) => { b.sph(0.8, hy + 0.1, s * 0.34, 0.27, "#ffffff", null, 0.5, 1.25, 1); b.sph(0.93, hy + 0.07, s * 0.34, 0.15, "#2a1a10", null, 0.5, 1.2, 1); b.sph(0.97, hy + 0.14, s * 0.3, 0.05, "#ffffff", null, 0.5, 1, 1); });
  b.sph(0.95, hy - 0.22, 0, 0.17, skin, null, 1, 0.9, 1);
  b.put(new THREE.TorusGeometry(0.28, 0.04, 6, 14, Math.PI * 0.8), "#a6402c", 0.88, hy - 0.42, 0, 0, Math.PI / 2, Math.PI * 1.1, 1, 1, 1, { phys: 0 });
  [-1, 1].forEach((s) => { b.sph(0.82, hy - 0.3, s * 0.6, 0.13, "#f09a8a", null, 0.4, 0.8, 1); b.put(new THREE.CapsuleGeometry(0.035, 0.28, 3, 6), o.sourcils || (o.cheveux && o.cheveux.color) || "#3a2414", 0.9, hy + 0.5, s * 0.36, 0, 0, s * 0.18 + Math.PI / 2 * 0, 0.9, 1, 1, { phys: 0 }); });
  if (o.lunettes) { [-1, 1].forEach((s) => b.put(new THREE.TorusGeometry(0.3, 0.04, 8, 20), C.noir, 0.98, hy + 0.1, s * 0.34, 0, Math.PI / 2, 0, 1, 1, 1, { phys: 0 })); b.deco(0.98, hy + 0.12, 0, 0.04, 0.05, 0.18, C.noir); [-1, 1].forEach((s) => b.tube([0.95, hy + 0.12, s * 0.62], [0.1, hy + 0.12, s * 0.95], 0.03, C.noir)); }
  // cheveux
  const cw = o.cheveux;
  if (o.casque) { b.sph(-0.05, hy + 0.2, 0, 1.08, o.casque, null, 1, 0.92, 1.04); b.sph(0.35, hy + 0.55, 0, 0.5, o.casque, null, 1.3, 0.6, 1.2); }
  else if (cw) {
    if (cw.type === "boucles") for (let i = 0; i < 90; i++) { const a = Math.acos(1 - 2 * ((i + 0.5) / 180)), t = i * 2.399, dx = Math.sin(a) * Math.cos(t), dz = Math.sin(a) * Math.sin(t), dy = Math.cos(a); if (dy < 0.05 && dx > 0.3) continue; if (dy < 0.35 && dx > 0.75) continue; b.sph(dx * 0.98, hy + 0.15 + dy * 1.02, dz * 0.98, 0.36, cw.color); }
    else if (cw.type === "long") { b.sph(-0.05, hy + 0.2, 0, 1.0, cw.color, null, 1, 0.95, 1.05); b.put(new THREE.CapsuleGeometry(0.55, 1.9, 6, 12), cw.color, -0.5, hy - 1.1, 0, 0, 0, 0.1, 1, 1, 1.5); [-1, 1].forEach((s) => b.put(new THREE.CapsuleGeometry(0.22, 1.3, 6, 10), cw.color, 0.05, hy - 0.8, s * 1.0, 0, 0, 0, 1, 1, 1)); b.sph(0.55, hy + 0.85, 0, 0.5, cw.color, null, 1, 0.5, 1.5); }
    else { b.sph(-0.05, hy + 0.25, 0, 1.0, cw.color, null, 1, 0.9, 1.04); }
  }
  return b.build();
}
