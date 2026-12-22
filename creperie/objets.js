/* Coup de feu à la crêperie — tout ce qui se pose, se porte et se dessine en 3D, fabriqué par code (aucun fichier).
   Une pièce = une géométrie fusionnée à couleurs de sommets : un seul appel de dessin par objet, une seule matière pour tout. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { mergeGeometries } from "../kart/vendor/BufferGeometryUtils.js";
import { cuite, brulee } from "./regles.js";
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
/* pièce(géométrie, couleur, x, y, z, { rx, ry, rz, s | [sx, sy, sz] }) */
export function p(geo, couleur, x = 0, y = 0, z = 0, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  const s = o.s == null ? [1, 1, 1] : typeof o.s === "number" ? [o.s, o.s, o.s] : o.s; g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(...s)));
  const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(couleur); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
}
export const fondre = (l) => mergeGeometries(l.flat(Infinity).filter(Boolean), false);
const boites = new Map();
export function boite(l, h, d, r = 0.05) { // boîte aux arêtes adoucies, base à y = 0
  const k = [l, h, d, r].join(); if (boites.has(k)) return boites.get(k); const s = new THREE.Shape(), x = l / 2 - r, z = d / 2 - r;
  s.moveTo(-x, -z - r); s.lineTo(x, -z - r); s.quadraticCurveTo(x + r, -z - r, x + r, -z); s.lineTo(x + r, z); s.quadraticCurveTo(x + r, z + r, x, z + r); s.lineTo(-x, z + r); s.quadraticCurveTo(-x - r, z + r, -x - r, z); s.lineTo(-x - r, -z); s.quadraticCurveTo(-x - r, -z - r, -x, -z - r);
  const b = Math.min(r * 0.7, h / 3), g = new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 3 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); g.deleteAttribute("uv"); boites.set(k, g); return g;
}
export const cyl = (r1, r2, h, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n).translate(0, h / 2, 0);
export const bille = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const tore = (r, t, a = 24) => new THREE.TorusGeometry(r, t, 8, a).rotateX(Math.PI / 2);
const H = 0.82; export const HAUT = H; // hauteur des plans de travail

/* ---------- ce qu'on porte (origine au centre du dessous) ---------- */
const TAS = {
  sucre: () => [[-0.09, 0, 0.05], [0.09, 0, 0.06], [0, 0, -0.1], [0.01, 0.15, 0]].map(([x, y, z], i) => p(boite(0.16, 0.16, 0.16, 0.03), i % 2 ? "#ffffff" : "#eef4fa", x, y, z, { ry: i * 0.6 })),
  citron: () => [p(bille(0.17), "#ffd92e", 0, 0.16, 0, { s: [1.3, 1, 1], ry: 0.5 }), p(bille(0.05, 8, 6), "#f0c419", 0.2, 0.16, -0.11)],
  caramel: () => [p(cyl(0.16, 0.16, 0.26), "#c8741a"), p(cyl(0.17, 0.17, 0.05), "#e8f1f4", 0, 0.24, 0), p(cyl(0.18, 0.18, 0.09), "#c23b2e", 0, 0.28, 0)],
  chocolat: () => [p(boite(0.42, 0.09, 0.3, 0.03), "#6b3a1f"), ...[-0.13, 0, 0.13].flatMap((x) => [-0.07, 0.07].map((z) => p(boite(0.11, 0.05, 0.12, 0.02), "#8d5230", x, 0.08, z)))],
  pomme: () => [p(bille(0.19), "#5fb53c", 0, 0.18, 0, { s: [1.05, 0.95, 1.05] }), p(cyl(0.015, 0.02, 0.1, 6), "#5b3a20", 0, 0.34, 0), p(bille(0.07, 8, 6), "#2f8a3a", 0.07, 0.4, 0, { s: [1, 0.25, 0.6] })],
  pommeCoupe: () => [-0.13, 0, 0.13].map((x, i) => [p(bille(0.15, 10, 8), "#fff3c9", x, 0.09, i % 2 * 0.06, { s: [0.45, 0.6, 1], ry: 0.4 }), p(bille(0.15, 10, 8), "#5fb53c", x + 0.025, 0.075, i % 2 * 0.06, { s: [0.42, 0.5, 1.04], ry: 0.4 })]),
  fraise: () => [[-0.1, 0.02], [0.11, 0.05], [0, -0.12]].map(([x, z], i) => [p(new THREE.ConeGeometry(0.12, 0.24, 10), "#e5273e", x, 0.12, z, { rx: Math.PI + 0.3, ry: i * 2 }), p(cyl(0.1, 0.06, 0.03, 6), "#3a9a3f", x, 0.23, z)]),
  fraiseCoupe: () => [[-0.13, 0], [0.02, 0.09], [0.13, -0.05], [-0.02, -0.1]].map(([x, z], i) => [p(cyl(0.09, 0.09, 0.04, 9), "#e5273e", x, 0.02 + i * 0.012, z, { rz: 0.15 }), p(cyl(0.05, 0.05, 0.045, 9), "#ffb3ac", x, 0.02 + i * 0.012, z, { rz: 0.15 })]),
  jambon: () => [p(cyl(0.24, 0.24, 0.04), "#f19a9a", 0, 0, 0, { rz: 0.08 }), p(cyl(0.22, 0.22, 0.04), "#ffc6c2", 0.05, 0.05, 0.03, { rz: -0.06 }), p(cyl(0.06, 0.06, 0.05), "#fff0ea", 0.09, 0.06, 0.04)],
  fromage: () => [p(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10, 1, false, 0, 1.15).translate(0, 0.11, 0), "#ffd049", -0.12, 0, -0.16), p(new THREE.BoxGeometry(0.34, 0.22, 0.012), "#f0ae22", -0.12, 0.11, 0.01, { ry: -Math.PI / 2 }), p(bille(0.04, 8, 6), "#c98412", 0.02, 0.22, 0.03), p(bille(0.03, 8, 6), "#c98412", 0.09, 0.22, -0.02)],
  oeuf: () => [[-0.1, 0.04], [0.1, 0.06], [0, -0.1]].map(([x, z], i) => p(bille(0.12), i === 1 ? "#f3d3b3" : "#fff6ea", x, 0.13, z, { s: [0.85, 1.12, 0.85] }))
};
const SUR = { // la garniture une fois sur la crêpe, vue d'en haut
  sucre: (k) => Array.from({ length: 9 }, (_, i) => p(boite(0.05, 0.03, 0.05, 0.01), "#ffffff", Math.cos(i * 2.4 + k) * 0.05 * Math.sqrt(i + 1) * 1.6, 0, Math.sin(i * 2.4 + k) * 0.05 * Math.sqrt(i + 1) * 1.6)),
  citron: (k) => [0, 2.1, 4.2].map((a) => p(cyl(0.085, 0.085, 0.03, 12), "#ffe34d", Math.cos(a + k) * 0.17, 0.005, Math.sin(a + k) * 0.17)),
  caramel: (k) => Array.from({ length: 4 }, (_, i) => p(boite(0.5 - Math.abs(i - 1.5) * 0.12, 0.022, 0.045, 0.01), "#c8741a", 0, 0.004, -0.17 + i * 0.115, { ry: 0.25 + k })),
  chocolat: (k) => Array.from({ length: 4 }, (_, i) => p(boite(0.5 - Math.abs(i - 1.5) * 0.12, 0.026, 0.05, 0.01), "#5a2e17", 0, 0.004, -0.17 + i * 0.115, { ry: -0.5 + k })),
  pomme: (k) => Array.from({ length: 5 }, (_, i) => p(bille(0.09, 8, 6), "#fdf0b8", Math.cos(i * 1.26 + k) * 0.17, 0.02, Math.sin(i * 1.26 + k) * 0.17, { s: [0.5, 0.35, 1], ry: i })),
  fraise: (k) => Array.from({ length: 5 }, (_, i) => p(cyl(0.07, 0.07, 0.03, 9), i % 2 ? "#e5273e" : "#f4566a", Math.cos(i * 1.26 + k) * 0.16, 0.012, Math.sin(i * 1.26 + k) * 0.16)),
  jambon: (k) => [p(cyl(0.17, 0.17, 0.02, 14), "#f7a8a8", -0.07, 0.004, 0.05), p(cyl(0.15, 0.15, 0.02, 14), "#ffc6c2", 0.09, 0.012, -0.05)],
  fromage: (k) => Array.from({ length: 9 }, (_, i) => p(boite(0.12, 0.022, 0.035, 0.01), "#ffd049", Math.cos(i * 2.4 + 1) * 0.055 * Math.sqrt(i + 1), 0.02, Math.sin(i * 2.4 + 1) * 0.055 * Math.sqrt(i + 1), { ry: i * 1.3 })),
  oeuf: () => [p(cyl(0.17, 0.18, 0.018, 14), "#ffffff", 0, 0.024, 0), p(bille(0.075, 12, 8), "#ffb81c", 0, 0.04, 0, { s: [1, 0.6, 1] })]
};
function crepe(o) {
  const e = o.etat, corps = e === "brulee" ? "#33261f" : e === "cuite" ? "#e9b35a" : "#f8e6b8", dessus = e === "brulee" ? "#46362c" : e === "cuite" ? "#f6d592" : "#fbf0d0";
  if (o.pliee) { const f = new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12, 1, false, -0.6, 1.2).translate(0, 0, -0.24); return [p(f, "#e0a64c", 0, 0.03, 0), p(f, "#f1c777", 0, 0.075, 0.015, { s: 0.94 }), p(f, "#f8dca0", 0, 0.115, 0.03, { s: 0.86 }), ...o.garn.map((g, k) => fondre(SUR[g](k)).scale(0.42, 0.8, 0.42).translate((k - (o.garn.length - 1) / 2) * 0.14, 0.14, 0.02))]; }
  return [p(cyl(0.38, 0.39, 0.028, 26), corps), p(cyl(0.33, 0.33, 0.02, 24), dessus, 0, 0.015, 0), e === "cuite" ? [[0.16, 0.1], [-0.18, 0.06], [0.05, -0.2], [-0.08, 0.2]].map(([x, z]) => p(cyl(0.035, 0.035, 0.006, 8), "#cf8f3c", x, 0.034, z)) : null, ...o.garn.map((g, k) => fondre(SUR[g](k)).translate(0, 0.04 + k * 0.022, 0))];
}
const assiette = (couleur = "#ffffff") => [p(cyl(0.36, 0.24, 0.05, 26), couleur), p(cyl(0.25, 0.25, 0.012, 22), "#dfeaf0", 0, 0.045, 0), p(tore(0.335, 0.018, 26), "#3d86b4", 0, 0.05, 0)];
const GEO = new Map();
const memo = (k, f) => { if (!GEO.has(k)) GEO.set(k, fondre(f())); return GEO.get(k); };
const etatCrepe = (c) => (brulee(c) ? "brulee" : cuite(c) ? "cuite" : "crue");
export function cleObjet(o) { const cr = (c) => "c" + etatCrepe(c) + (c.pliee ? "p" : "") + c.garn.join("+"); return o.t === "ing" ? "i" + o.k + (o.coupe ? "Coupe" : "") : o.t === "pate" ? "pate" : o.t === "sales" ? "s" + Math.min(6, o.n) : o.t === "crepe" ? cr(o) : "a" + (o.crepe ? cr(o.crepe) : ""); }
export function geoObjet(o) {
  return memo(cleObjet(o), () => {
    if (o.t === "ing") return TAS[o.k + (o.coupe ? "Coupe" : "")]();
    if (o.t === "pate") return [p(cyl(0.2, 0.13, 0.13, 18), "#c9d3da"), p(cyl(0.17, 0.17, 0.02, 18), "#f7e2ae", 0, 0.12, 0), p(cyl(0.025, 0.025, 0.5, 8), "#9fb0bb", 0.16, 0.1, 0, { rz: -0.9 }), p(bille(0.05, 8, 6), "#a3502f", 0.56, 0.42, 0)];
    if (o.t === "sales") return Array.from({ length: Math.min(6, o.n) }, (_, i) => [fondre(assiette(i % 2 ? "#efe6d2" : "#f7f1e4")).translate(Math.sin(i * 2) * 0.03, i * 0.065, Math.cos(i * 3) * 0.03), i === Math.min(6, o.n) - 1 ? p(cyl(0.12, 0.13, 0.02, 9), "#8a4d20", 0.04, i * 0.065 + 0.05, 0.02) : null]);
    if (o.t === "crepe") return crepe({ ...o, etat: etatCrepe(o) });
    return [...assiette(), ...(o.crepe ? [fondre(crepe({ ...o.crepe, etat: etatCrepe(o.crepe) })).scale(0.86, 1, 0.86).translate(0, 0.055, 0)] : [])];
  });
}
export const pileAssiettes = (n) => memo("pile" + n, () => (n ? Array.from({ length: n }, (_, i) => fondre(assiette()).translate(0, i * 0.06, 0)) : [p(cyl(0.01, 0.01, 0.01, 3), "#ffffff", 0, -0.2, 0)]));
export const tasIngredient = (k) => memo("tas" + k, () => [[-0.17, -0.13, 0], [0.18, -0.1, 1.3], [-0.05, 0.15, 2.2]].map(([x, z, r]) => fondre(TAS[k]()).scale(0.85, 0.85, 0.85).rotateY(r).translate(x, 0, z)));

/* ---------- les postes : meubles fixes, fondus ensemble par la scène (origine au centre de la case, au sol) ---------- */
export function meuble(type, th, ing) {
  const corps = [p(boite(0.98, H - 0.08, 0.98, 0.04), th.meuble), p(boite(0.86, 0.3, 1.0, 0.02), th.panneau, 0, 0.2, 0), p(boite(1.0, 0.3, 0.86, 0.02), th.panneau, 0, 0.2, 0), p(boite(0.99, 0.1, 0.99, 0.03), th.plan, 0, H - 0.1, 0)];
  switch (type) {
    case "bac": return [...corps, p(boite(0.86, 0.16, 0.86, 0.04), "#b98a55", 0, H - 0.02, 0), p(boite(0.74, 0.04, 0.74, 0.03), "#7a5230", 0, H + 0.11, 0)];
    case "pate": return [...corps, p(cyl(0.4, 0.27, 0.3, 26), "#4d8fb8", 0, H, 0), p(cyl(0.36, 0.36, 0.03, 26), "#f7e2ae", 0, H + 0.275, 0), p(tore(0.385, 0.03), "#79b4d6", 0, H + 0.3, 0), p(cyl(0.028, 0.028, 0.55, 8), "#d5dee3", 0.1, H + 0.2, -0.08, { rz: -0.75, ry: 0.5 })];
    case "billig": return [...corps, p(boite(0.92, 0.12, 0.92, 0.05), "#aab4bb", 0, H, 0), p(cyl(0.43, 0.45, 0.09, 30), "#3d4247", 0, H + 0.1, 0), p(cyl(0.41, 0.41, 0.02, 30), "#23272b", 0, H + 0.175, 0), p(cyl(0.05, 0.05, 0.05, 10), "#c23b2e", 0.32, H - 0.16, 0.5, { rx: Math.PI / 2 })];
    case "planche": return [...corps, p(boite(0.84, 0.07, 0.7, 0.06), "#dba765", 0, H, 0.03), p(boite(0.7, 0.012, 0.03, 0.005), "#b98245", 0, H + 0.07, -0.14), p(boite(0.24, 0.02, 0.07, 0.01), "#e4edf2", 0.2, H + 0.01, -0.42), p(boite(0.16, 0.05, 0.05, 0.015), "#a3502f", 0.4, H, -0.42)];
    case "evier": return [p(boite(0.98, H - 0.16, 0.98, 0.04), th.meuble), p(boite(0.86, 0.3, 1.0, 0.02), th.panneau, 0, 0.2, 0), p(boite(0.98, 0.2, 0.1, 0.02), "#c4ced4", 0, H - 0.18, -0.44), p(boite(0.98, 0.2, 0.1, 0.02), "#d6dfe4", 0, H - 0.18, 0.44), p(boite(0.1, 0.2, 0.98, 0.02), "#c4ced4", -0.44, H - 0.18, 0), p(boite(0.1, 0.2, 0.98, 0.02), "#c4ced4", 0.44, H - 0.18, 0), p(boite(0.8, 0.02, 0.8, 0.01), "#7cc7e6", 0, H - 0.08, 0), p(cyl(0.035, 0.035, 0.36, 10), "#eef3f6", 0, H, -0.42), p(cyl(0.035, 0.035, 0.26, 10), "#eef3f6", 0, H + 0.34, -0.42, { rx: Math.PI / 2 })];
    case "pile": return [...corps, p(boite(0.86, 0.04, 0.86, 0.04), "#3d86b4", 0, H, 0), p(boite(0.76, 0.05, 0.76, 0.04), "#eaf4f8", 0, H, 0)];
    case "retour": return [...corps, p(boite(0.9, 0.05, 0.9, 0.05), "#a4622f", 0, H, 0), p(boite(0.76, 0.055, 0.76, 0.04), "#d99a5a", 0, H + 0.004, 0)];
    case "service": return [p(boite(0.98, H - 0.08, 0.98, 0.04), "#c23b2e"), p(boite(1.0, 0.24, 0.6, 0.02), "#fff6e6", 0, 0.24, 0), p(boite(0.6, 0.24, 1.0, 0.02), "#fff6e6", 0, 0.24, 0), p(boite(1, 0.12, 1, 0.03), "#ffe9b8", 0, H - 0.1, 0), p(boite(0.72, 0.012, 0.72, 0.03), "#e2574c", 0, H + 0.02, 0), p(boite(0.6, 0.014, 0.6, 0.03), "#fff6e6", 0, H + 0.022, 0), p(bille(0.12, 14, 8), "#ffc933", 0.3, H + 0.04, -0.3, { s: [1, 0.8, 1] }), p(bille(0.03, 8, 6), "#8f6a00", 0.3, H + 0.15, -0.3)];
    case "poubelle": return [p(cyl(0.44, 0.36, 0.74, 20), "#5c7886"), p(tore(0.43, 0.045), "#8fa9b5", 0, 0.74, 0), p(cyl(0.38, 0.38, 0.02, 20), "#22303a", 0, 0.7, 0), ...[0, 1, 2, 3, 4, 5].map((i) => p(boite(0.05, 0.5, 0.05, 0.01), "#8fa9b5", Math.cos(i * 1.047) * 0.41, 0.12, Math.sin(i * 1.047) * 0.41))];
  }
  return corps;
}
/* toque de chef et tablier aux couleurs du joueur */
export const toque = (couleur) => { // tout le bonnet prend la couleur du joueur : c'est elle qu'on suit des yeux à l'écran
  const clair = "#" + new THREE.Color(couleur).lerp(new THREE.Color("#ffffff"), 0.42).getHexString();
  return fondre([p(cyl(0.175, 0.17, 0.14, 20), "#ffffff"), p(cyl(0.18, 0.18, 0.05, 20), couleur, 0, 0.045, 0), p(cyl(0.2, 0.17, 0.12, 18), clair, 0, 0.13, 0), ...[0, 1, 2, 3, 4].map((i) => p(bille(0.12, 12, 8), i % 2 ? clair : couleur, Math.cos(i * 1.257) * 0.11, 0.29, Math.sin(i * 1.257) * 0.11)), p(bille(0.13, 12, 8), clair, 0, 0.35, 0)]);
};
export function corpsInvite(couleur) { // cuistot sans modèle 3D : une quille joviale aux couleurs du joueur
  return fondre([p(cyl(0.2, 0.28, 0.62, 20), couleur, 0, 0.12, 0), p(boite(0.06, 0.4, 0.34, 0.02), "#ffffff", 0.22, 0.2, 0), p(bille(0.24, 20, 14), "#f6cfa8", 0, 0.92, 0), p(bille(0.035, 8, 6), "#2b1b12", 0.215, 0.96, 0.08), p(bille(0.035, 8, 6), "#2b1b12", 0.215, 0.96, -0.08), p(bille(0.05, 8, 6), "#eab08a", 0.24, 0.89, 0), p(cyl(0.1, 0.11, 0.12, 10), "#4a3325", 0.04, 0, 0.12), p(cyl(0.1, 0.11, 0.12, 10), "#4a3325", 0.04, 0, -0.12)]);
}
export const mouetteCorps = () => fondre([p(bille(0.24, 16, 10), "#ffffff", 0, 0.3, 0, { s: [1.5, 0.95, 0.95] }), p(bille(0.15, 14, 10), "#ffffff", 0.33, 0.5, 0), p(new THREE.ConeGeometry(0.055, 0.22, 8), "#ff9a1f", 0.52, 0.48, 0, { rz: -Math.PI / 2 - 0.15 }), p(bille(0.028, 8, 6), "#1c1c1c", 0.43, 0.55, 0.09), p(bille(0.028, 8, 6), "#1c1c1c", 0.43, 0.55, -0.09), p(boite(0.09, 0.02, 0.05, 0.005), "#4a3325", 0.42, 0.6, 0.09, { rz: -0.4 }), p(boite(0.09, 0.02, 0.05, 0.005), "#4a3325", 0.42, 0.6, -0.09, { rz: -0.4 }), p(boite(0.26, 0.05, 0.2, 0.02), "#8b97a3", -0.42, 0.3, 0, { rz: 0.2 }), p(cyl(0.02, 0.02, 0.14, 6), "#ff9a1f", 0.02, 0, 0.08), p(cyl(0.02, 0.02, 0.14, 6), "#ff9a1f", 0.02, 0, -0.08)]);
export const mouetteAile = (s) => fondre([p(boite(0.34, 0.04, 0.42, 0.03), "#b9c4ce", 0, 0, s * 0.21), p(boite(0.27, 0.035, 0.34, 0.03), "#b9c4ce", -0.03, 0, s * 0.54), p(boite(0.16, 0.035, 0.18, 0.02), "#3a4149", -0.05, 0, s * 0.76)]);
export const carTouristes = () => fondre([p(boite(5.4, 1.5, 1.9, 0.2), "#e2574c", 0, 0.45, 0), p(boite(5.0, 0.7, 1.96, 0.12), "#bfe6f5", 0, 1.1, 0), ...[-2.1, -1.2, -0.3, 0.6, 1.5].map((x) => p(boite(0.12, 0.74, 2.0, 0.02), "#fff6e6", x, 1.08, 0)), p(boite(5.2, 0.16, 1.8, 0.08), "#fff6e6", 0, 1.94, 0), p(boite(5.44, 0.14, 1.94, 0.04), "#ffc933", 0, 0.72, 0), ...[-1.7, 1.7].flatMap((x) => [-0.9, 0.9].map((z) => p(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18).rotateX(Math.PI / 2), "#2d2f33", x, 0.42, z))), ...[[-1, "#3d86b4"], [0.2, "#f0ae22"], [1.2, "#5fb53c"]].map(([x, c]) => p(boite(0.7, 0.3, 0.8, 0.06), c, x, 2.08, 0))]);
