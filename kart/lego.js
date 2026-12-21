/* Briques LEGO en 3D pour Villers Kart : pièces (briques, plaques, tuiles, pentes, rondes), roues, figurine.
   Unités : 1 tenon = 1.  Une brique fait 1.2 de haut, une plaque 0.4.  Les positions x/z sont en tenons (coin mini),
   y est en nombre de plaques.  Tout ce qui partage la même couleur est fusionné : un kart = une vingtaine d'objets dessinés. */
import * as THREE from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";

export const PH = 0.4, BH = 1.2;

// vraies couleurs LEGO
export const C = {
  rouge: "#c91a09", bleu: "#0055bf", jaune: "#f2cd37", blanc: "#f4f4f4", noir: "#1b2a34", gris: "#a0a5a9", grisF: "#6d6e5c",
  vert: "#237841", orange: "#fe8a18", violet: "#81007b", rose: "#e4adc8", brun: "#582a12", sable: "#e4cd9e", lime: "#bbe90b",
  ciel: "#5ac4da", or: "#dfaa28", bois: "#a0561c", peau: "#f2cd37", argent: "#9ca2a8", bleuF: "#0b3b8c", rougeF: "#720e0f", vertF: "#184632"
};

const MATS = new Map();
export function legoMat(color, o) {
  o = o || {};
  const k = color + "|" + (o.t || 0) + "|" + (o.m || 0) + "|" + (o.ds ? 1 : 0) + "|" + (o.glow ? 1 : 0) + "|" + (o.phys ? 1 : 0);
  let m = MATS.get(k);
  if (!m) {
    const P = { color, roughness: o.t ? 0.12 : (o.m ? 0.35 : 0.3), metalness: o.m || 0, transparent: !!o.t, opacity: o.t || 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide };
    m = o.phys ? new THREE.MeshPhysicalMaterial(Object.assign(P, { roughness: o.m ? 0.28 : 0.22, clearcoat: 1, clearcoatRoughness: 0.08 })) : new THREE.MeshStandardMaterial(P);
    if (o.glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = 0.55; }
    MATS.set(k, m);
  }
  return m;
}

const GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);

export class Lego {
  constructor(opts) { this.groups = new Map(); this.extra = []; this.edges = !(opts && opts.edges === false); }
  /** ajoute une géométrie déjà placée (monde) */
  add(g, color, o) {
    o = o || {};
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    const key = color + "|" + (o.t || 0) + "|" + (o.m || 0) + "|" + (o.ds ? 1 : 0) + "|" + (o.glow ? 1 : 0) + "|" + (o.noedge ? 1 : 0) + "|" + (o.phys ? 1 : 0);
    let e = this.groups.get(key); if (!e) this.groups.set(key, e = { color, o, geos: [] });
    e.geos.push(g);
  }
  /** copie d'une géométrie modèle, placée : y en unités MONDE, rotations en radians, échelle */
  put(base, color, x, y, z, rx, ry, rz, sx, sy, sz, o) {
    const g = base.clone();
    _e.set(rx || 0, ry || 0, rz || 0, "XYZ"); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    _m.compose(_p, _q, _s); g.applyMatrix4(_m); this.add(g, color, o); return g;
  }
  studAt(x, yw, z, color, o) { this.put(geo("stud", () => new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10).translate(0, 0.1, 0)), color, x, yw, z, 0, 0, 0, 1, 1, 1, o); }
  /** brique / plaque : x,z = coin mini (tenons), y en plaques, w = largeur (x), h = hauteur en plaques (3 = brique), d = profondeur (z) */
  box(x, y, z, w, h, d, color, o) {
    o = o || {};
    this.put(geo("unit", () => new THREE.BoxGeometry(1, 1, 1)), color, x + w / 2, (y + h / 2) * PH, z + d / 2, 0, 0, 0, w, h * PH, d, o);
    if (!o.nostud) for (let i = 0; i < Math.floor(w + 0.01); i++) for (let j = 0; j < Math.floor(d + 0.01); j++) this.studAt(x + 0.5 + i, (y + h) * PH, z + 0.5 + j, color, o);
  }
  tile(x, y, z, w, d, color, o) { this.box(x, y, z, w, 1, d, color, Object.assign({ nostud: 1 }, o)); }
  /** brique ronde (cx,cz = centre) */
  cyl(cx, y, cz, r, h, color, o) {
    o = o || {};
    this.put(geo("cyl16", () => new THREE.CylinderGeometry(1, 1, 1, 16)), color, cx, (y + h / 2) * PH, cz, 0, 0, 0, r, h * PH, r, o);
    if (!o.nostud) {
      const n = Math.max(1, Math.floor(2 * r + 0.01));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const sx = cx + (i - (n - 1) / 2), sz = cz + (j - (n - 1) / 2); if (Math.hypot(sx - cx, sz - cz) <= r - 0.1) this.studAt(sx, (y + h) * PH, sz, color, o); }
    }
  }
  /** cylindre couché, en unités monde. axis : 'x' | 'y' | 'z' ; rt = rayon de l'autre bout (cône) */
  lay(x, yw, z, r, len, axis, color, o, rt) {
    const g = new THREE.CylinderGeometry(rt == null ? r : rt, r, len, 14);
    this.put(g, color, x, yw, z, axis === "z" ? Math.PI / 2 : 0, 0, axis === "x" ? Math.PI / 2 : 0, 1, 1, 1, o);
  }
  /** garde-boue : morceau de cylindre d'axe z (t0 = départ, 0 = vers le haut, positif = vers l'avant) */
  arc(x, yw, z, r, len, t0, tl, color, o) {
    const g = new THREE.CylinderGeometry(r, r, len, 22, 1, true, t0, tl);
    this.put(g, color, x, yw, z, -Math.PI / 2, 0, 0, 1, 1, 1, Object.assign({ ds: 1 }, o));
  }
  sph(x, yw, z, r, color, o, sx, sy, sz) { this.put(geo("sph", () => new THREE.SphereGeometry(1, 18, 12)), color, x, yw, z, 0, 0, 0, r * (sx || 1), r * (sy || 1), r * (sz || 1), o); }
  /** tube entre deux points (monde) */
  tube(a, b, r, color, o) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, 8);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); this.add(g, color, o);
  }
  /** pente : descend vers `dir` ('+x' '-x' '+z' '-z'), L = longueur de la pente (tenons), W = largeur, h plaques ; 1 tenon plat en haut */
  slope(x, y, z, L, W, h, color, dir, o) {
    o = o || {};
    const H = h * PH, F = o.flat == null ? 1 : o.flat, low = o.low == null ? PH : o.low;
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(L, 0); sh.lineTo(L, low); sh.lineTo(F, H); sh.lineTo(0, H); sh.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false, curveSegments: 1 });
    const yw = y * PH, M = new THREE.Matrix4();
    if (dir === "+x") M.makeTranslation(x, yw, z);
    else if (dir === "-x") M.makeTranslation(x + L, yw, z + W).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    else if (dir === "+z") M.makeTranslation(x + W, yw, z).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    else M.makeTranslation(x, yw, z + L).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    if (!o.nostud) {
      const st = [];
      for (let i = 0; i < F; i++) for (let j = 0; j < Math.floor(W + 0.01); j++) st.push(geo("stud", () => new THREE.CylinderGeometry(0.3, 0.3, 0.2, 10).translate(0, 0.1, 0)).clone().translate(0.5 + i, H, 0.5 + j));
      st.forEach((s) => { s.applyMatrix4(M); this.add(s, color, o); });
    }
    g.applyMatrix4(M); this.add(g, color, o);
  }
  /** étiquette plate (autocollant / impression) sur une face : un petit rectangle de couleur, en unités monde */
  deco(x, yw, z, sx, sy, sz, color, o) { this.put(geo("unit", () => new THREE.BoxGeometry(1, 1, 1)), color, x, yw, z, 0, 0, 0, sx, sy, sz, o); }

  build() {
    const grp = new THREE.Group();
    this.groups.forEach((e) => {
      const merged = mergeGeometries(e.geos, false); if (!merged) return;
      const mesh = new THREE.Mesh(merged, legoMat(e.color, e.o)); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
      if (this.edges && !e.o.noedge && !e.o.t) {
        const lm = new THREE.LineSegments(new THREE.EdgesGeometry(merged, 40), new THREE.LineBasicMaterial({ color: new THREE.Color(e.color).multiplyScalar(0.5), transparent: true, opacity: 0.55 }));
        grp.add(lm);
      }
    });
    this.extra.forEach((m) => grp.add(m));
    return grp;
  }
}

/** roue LEGO : l'axe est z, le groupe renvoyé est celui qui tourne (rotation.z) */
export function legoWheel(r, w, o) {
  o = o || {}; const b = new Lego(), tire = o.tire || C.noir, rim = o.rim || C.blanc;
  b.put(geo("cyl24", () => new THREE.CylinderGeometry(1, 1, 1, 24)), tire, 0, 0, 0, Math.PI / 2, 0, 0, r, w, r);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; b.put(geo("unit", () => new THREE.BoxGeometry(1, 1, 1)), tire, Math.cos(a) * (r + 0.04), Math.sin(a) * (r + 0.04), 0, 0, 0, a, 0.2, 0.34, w * 0.92); }
  [-1, 1].forEach((s) => {
    b.put(geo("cyl24", () => new THREE.CylinderGeometry(1, 1, 1, 24)), rim, 0, 0, s * (w / 2 + 0.01), Math.PI / 2, 0, 0, r * 0.66, 0.1, r * 0.66);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.put(geo("cyl16", () => new THREE.CylinderGeometry(1, 1, 1, 16)), C.noir, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, s * (w / 2 + 0.07), Math.PI / 2, 0, 0, r * 0.1, 0.06, r * 0.1, { noedge: 1 }); }
    b.put(geo("cyl16", () => new THREE.CylinderGeometry(1, 1, 1, 16)), o.hub || C.gris, 0, 0, s * (w / 2 + 0.1), Math.PI / 2, 0, 0, r * 0.2, 0.16, r * 0.2);
  });
  const g = b.build(); g.userData.r = r; return g;
}

/** texture de visage pour la figurine */
let FACE = null;
function faceTex() {
  if (FACE) return FACE;
  const c = document.createElement("canvas"); c.width = 128; c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#1b2a34"; x.beginPath(); x.arc(46, 54, 6, 0, 7); x.arc(82, 54, 6, 0, 7); x.fill();
  x.strokeStyle = "#1b2a34"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.arc(64, 62, 26, 0.25, Math.PI - 0.25); x.stroke();
  FACE = new THREE.CanvasTexture(c); FACE.colorSpace = THREE.SRGBColorSpace; return FACE;
}

/** figurine LEGO assise (regarde vers +x), origine = dessous du bassin. o : haut, bas, casque, peau, mains = point {x,y,z} du volant */
/** tête LEGO commune : visage, lunettes, cheveux (boucles | longs | casque | court) ; yc = hauteur du centre de la tête */
function teteLego(grp, o, yc) {
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.625, 0.625, 0.95, 20, 1, true, Math.PI / 2 - 0.85, 1.7), new THREE.MeshStandardMaterial({ map: faceTex(), transparent: true, roughness: 0.4 }));
  face.position.y = yc; grp.add(face);
  const hb = new Lego({ edges: false });
  if (o.lunettes) { [-1, 1].forEach((s) => hb.put(new THREE.TorusGeometry(0.21, 0.035, 6, 16), C.noir, 0.66, yc + 0.1, s * 0.27, 0, Math.PI / 2, 0, 1, 1, 1)); hb.deco(0.66, yc + 0.1, 0, 0.04, 0.04, 0.2, C.noir); }
  const cw = typeof o.cheveux === "string" ? { type: "court", color: o.cheveux } : o.cheveux;
  if (cw && !o.casque) {
    if (cw.type === "boucles") for (let i = 0; i < 70; i++) { const a = Math.acos(1 - 2 * ((i + 0.5) / 140)), b = i * 2.399; const dx = Math.sin(a) * Math.cos(b), dz = Math.sin(a) * Math.sin(b), dy = Math.cos(a); if (dy < 0.12 && dx > 0.45) continue; hb.sph(dx * 0.62, yc + 0.15 + dy * 0.62, dz * 0.62, 0.25, cw.color); }
    else { const hm = { color: cw.color };
      hb.sph(0, yc + 0.18, 0, 0.7, cw.color, null, 1, 0.9, 1); hb.deco(-0.45, yc - (cw.type === "long" ? 0.75 : 0.1), 0, 0.35, cw.type === "long" ? 2.5 : 1.0, 1.4, cw.color);
      if (cw.type === "long") [-1, 1].forEach((s) => hb.deco(-0.05, yc - 0.35, s * 0.68, 0.7, 1.7, 0.2, cw.color)); }
  }
  grp.add(hb.build());
}
/** figurine LEGO debout (regarde vers +x) : origine = sous les pieds */
export function legoDebout(o) {
  o = o || {}; const b = new Lego(), skin = o.peau || C.peau, haut = o.haut || C.rouge, bas = o.bas || C.bleu;
  [-1, 1].forEach((s) => { b.deco(0, 1.2, s * 0.5, 1.0, 2.3, 0.95, bas); b.deco(0.15, 0.2, s * 0.5, 1.4, 0.45, 0.97, C.noir); });
  b.deco(0, 2.5, 0, 1.0, 0.4, 2.0, bas);
  if (o.robe) { b.put(new THREE.CylinderGeometry(1.15, 1.45, 2.2, 4, 1, true), haut, 0, 1.6, 0, 0, Math.PI / 4, 0, 1, 1, 0.8, { ds: 1 }); }
  b.deco(0, 3.7, 0, 1.0, 2.0, 2.0, haut); if (!o.robe) b.deco(0, 2.65, 0, 1.04, 0.2, 2.04, C.noir);
  if (o.motif) o.motif(b);
  [-1, 1].forEach((s) => { b.tube([0, 4.5, s * 1.15], [0.2, 2.9, s * 1.35], 0.38, o.manches || haut); b.sph(0.2, 2.75, s * 1.35, 0.42, skin); });
  b.lay(0, 4.85, 0, 0.3, 0.3, "y", skin, null, 0.38); b.lay(0, 5.35, 0, 0.62, 0.95, "y", skin); b.studAt(0, 5.83, 0, skin);
  const g = b.build(); teteLego(g, o, 5.35); return g;
}

export function legoMinifig(o) {
  o = o || {}; const b = new Lego(), skin = o.peau || C.peau, haut = o.haut || C.rouge, bas = o.bas || C.bleu;
  const hand = o.main || { x: 1.7, y: 1.5, z: 0 };
  b.deco(0, 0.2, 0, 1.0, 0.4, 2.0, bas);
  [-1, 1].forEach((s) => { // cuisses puis tibias
    b.deco(0.85, 0.5, s * 0.5, 1.9, 0.9, 0.95, bas); b.deco(1.45, -0.4, s * 0.5, 0.9, 1.9, 0.95, bas); b.deco(1.7, -1.1, s * 0.5, 1.5, 0.5, 0.97, C.noir);
  });
  b.deco(0, 1.4, 0, 1.0, 2.0, 2.0, haut); b.deco(-0.02, 1.4, 0, 1.04, 0.2, 2.04, C.noir); // torse + ceinture
  b.deco(0.51, 1.9, 0, 0.04, 1.2, 0.4, C.blanc, { noedge: 1 }); // col
  [-1, 1].forEach((s) => { // bras jusqu'aux mains
    const sh = [0.05, 2.1, s * 1.15], ha = [hand.x, hand.y, s * 0.6];
    b.tube(sh, ha, 0.38, haut); b.sph(ha[0], ha[1], ha[2], 0.42, skin);
  });
  b.lay(0, 2.65, 0, 0.3, 0.3, "y", skin, null, 0.38); b.studAt(0, 3.55 - 0.05, 0, skin);
  b.lay(0, 3.1, 0, 0.62, 0.95, "y", skin); b.studAt(0, 3.58, 0, skin);
  const grp = b.build();
  teteLego(grp, o, 3.1);
  const hb = new Lego();
  if (o.casque) { // casque ouvert devant
    const hm = legoMat(o.casque, { ds: 1 });
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.78, 20, 12, Math.PI + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.62), hm); sp.position.y = 3.2; sp.scale.y = 0.95; grp.add(sp);
    const vis = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 1.1), legoMat(o.visiere || "#05131d")); vis.position.set(0.58, 3.55, 0); vis.rotation.z = -0.2; grp.add(vis);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 6, 0, Math.PI * 2, 0, 0.5), hm); top.position.y = 3.31; top.scale.y = 0.95; grp.add(top);
  } else if (false) {
    const hm = legoMat(o.cheveux, { ds: 1 });
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hm); sp.position.y = 3.3; sp.scale.set(1, 0.9, 1); grp.add(sp);
    const bk = new THREE.Mesh(new THREE.SphereGeometry(0.67, 20, 10, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.4, Math.PI * 0.35), hm); bk.position.y = 3.2; grp.add(bk);
  }
  return grp;
}
