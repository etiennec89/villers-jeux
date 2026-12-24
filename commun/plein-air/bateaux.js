/* Coques, voiles et gréements fabriqués par code, pour la régate et la pêche en Hobie Cat. Bateau vers +x, tribord vers +z, flottaison en y = 0. */
import * as THREE from "../../kart/vendor/three.module.min.js";
import { p, fondre, boite, cyl, bille } from "../../creperie/objets.js";
import { toile } from "./vue.js";
/** Une coque : longueur, demi-largeur, creux ; pointue devant, tableau droit derrière. */
export function coque(L, W, H, pont = true, arriere = 0.8) {
  const n = 14, P = [], face = (a, b, c) => P.push(...a, ...b, ...c), st = (k) => { const t = k / n, w = W * Math.min(1, arriere + t * 0.62) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.62), x = -L / 2 + L * t, q = H * (1 - 0.55 * Math.pow(t, 4)), v = 0.42 * H + 0.3 * H * t * t; return [[x, v, -w], [x, -q * 0.35, -w * 0.82], [x, -q, 0], [x, -q * 0.35, w * 0.82], [x, v, w]]; };
  for (let k = 0; k < n; k++) { const A = st(k), B = st(k + 1); for (let i = 0; i < 4; i++) { face(A[i], A[i + 1], B[i]); face(B[i], A[i + 1], B[i + 1]); } if (pont) { face(A[4], A[0], B[4]); face(B[4], A[0], B[0]); } }
  const A = st(0); for (let i = 1; i < 4; i++) face(A[0], A[i + 1], A[i]); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
/** Une voile triangulaire bombée : guindant (hauteur) sur le mât en x = 0, bôme vers −x. Creux négatif : gonflée de l'autre bord (jamais scale.z = −1, le numéro serait à l'envers). */
export function voile(haut, bas, creux = 0.3, rond = 0.1) {
  const n = 9, P = [], U = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const v = j / n, u = i / n, l = bas * (1 - v) + bas * rond * Math.sin(Math.PI * v) * 1.6 + 0.06; P.push(-u * l, v * haut, Math.sin(Math.PI * Math.min(1, u * 1.15)) * creux * (1 - v * 0.55)); U.push(1 - u * l / (bas * 1.12), v); if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Le tissu : bandes à la couleur du joueur, et son numéro. */
export const tissu = (couleur, numero, motif = 0) => toile(256, 512, (c, w, h) => {
  c.fillStyle = "#fffdf6"; c.fillRect(0, 0, w, h); c.fillStyle = couleur; if (motif % 3 === 0) { c.fillRect(0, 0, w, h * 0.34); c.fillRect(0, h * 0.84, w, h * 0.16); } else if (motif % 3 === 1) for (let i = 0; i < 4; i++) c.fillRect(0, h * (0.04 + i * 0.24), w, h * 0.11); else { c.beginPath(); c.moveTo(0, h * 0.55); c.lineTo(w, h * 0.12); c.lineTo(w, h * 0.42); c.lineTo(0, h * 0.9); c.fill(); }
  c.strokeStyle = "#14304f22"; c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, h * i / 6); c.lineTo(w, h * i / 6 - 18); c.stroke(); } if (numero) { c.font = "900 92px 'Segoe UI', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 14; c.strokeStyle = "#fffdf6"; c.strokeText(numero, w * 0.62, h * 0.68); c.fillStyle = "#14304f"; c.fillText(numero, w * 0.62, h * 0.68); }
});
/** La matière d'une voile : visible des deux côtés, et le numéro se lit à l'endroit sur chacun. */
export function matiereVoile(map) {
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.2 });
  m.onBeforeCompile = (s) => { const uv = "vec2 uvVoile = vec2( gl_FrontFacing ? 1.24 - vMapUv.x : vMapUv.x, vMapUv.y );"; s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", uv + " diffuseColor *= texture2D( map, uvVoile );").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= texture2D( emissiveMap, uvVoile ).rgb;"); };
  m.customProgramCacheKey = () => "voile"; return m;
}
/** Petit voilier de régate. */
export const deriveur = (c) => fondre([p(coque(4.9, 0.92, 0.52), c), p(coque(4.6, 0.8, 0.12), "#fff8e8", -0.02, 0.2, 0), p(boite(2.3, 0.08, 1.0, 0.04), "#caa26b", -0.75, 0.2, 0), p(boite(0.12, 0.14, 1.55, 0.03), "#8a5a34", 0.45, 0.22, 0), p(cyl(0.045, 0.055, 6.4, 8), "#e9e4d6", 0.62, 0.15, 0), p(boite(0.7, 0.05, 0.05, 0.01), "#8a5a34", -2.3, 0.36, 0), p(boite(0.08, 0.8, 0.32, 0.02), "#8a5a34", -2.5, -0.5, 0), p(bille(0.07, 8, 6), "#ffd23f", 0.62, 6.6, 0)]);
/** Catamaran de sport : deux flotteurs fins, une toile tendue entre eux. */
export const catamaran = (c) => fondre([...[-1.05, 1.05].flatMap((z) => [p(coque(4.9, 0.24, 0.42, true, 0.55), c, 0, 0.12, z), p(boite(0.1, 0.5, 0.05, 0.01), "#ffffff", -2.4, -0.2, z)]), p(cyl(0.05, 0.05, 2.2, 8), "#c9d2d8", 0.75, 0.42, -1.1, { rx: Math.PI / 2 }), p(cyl(0.05, 0.05, 2.2, 8), "#c9d2d8", -1.35, 0.42, -1.1, { rx: Math.PI / 2 }), p(boite(2.05, 0.05, 1.95, 0.02), "#26323d", -0.3, 0.42, 0), p(boite(0.9, 0.03, 0.5, 0.01), "#ffd23f", -0.75, 0.47, 0), p(cyl(0.05, 0.06, 7, 8), "#e9e4d6", 0.75, 0.44, 0), p(cyl(0.03, 0.03, 1.5, 6), "#e9e4d6", -2.35, 0.62, -0.75, { rx: Math.PI / 2 })]);
/** Chalutier de la baie. */
export const chalutier = () => fondre([p(coque(12, 2.2, 1.7, true, 0.9), "#1f5f8f"), p(coque(12.1, 2.26, 0.35, true, 0.9), "#fffdf6", 0, 0.62, 0), p(boite(3.2, 2.3, 2.6, 0.12), "#fffdf6", 1.6, 0.9, 0), p(boite(3.6, 0.2, 3, 0.06), "#e4572e", 1.6, 3.2, 0), p(boite(0.08, 0.8, 2.2, 0.02), "#7fb6cf", 3.22, 2, 0), p(boite(2.2, 0.8, 0.06, 0.02), "#7fb6cf", 1.6, 2, 1.32), p(boite(2.2, 0.8, 0.06, 0.02), "#7fb6cf", 1.6, 2, -1.32), p(cyl(0.12, 0.14, 5.6, 8), "#8a5a34", -1.4, 1, 0), p(cyl(0.07, 0.07, 4, 6), "#8a5a34", -1.4, 4.2, 0, { rz: 1.1 }), p(boite(1.2, 0.8, 1.6, 0.05), "#ffd23f", -3.6, 0.9, 0), p(cyl(0.5, 0.5, 1.8, 14), "#5b6b75", -4.9, 1.5, -0.9, { rx: Math.PI / 2 }), p(boite(0.7, 0.5, 0.02, 0.005), "#ffd23f", -1.05, 6, 0)]);
/** Bouée gonflable de parcours. */
export const bouee = (c) => fondre([p(cyl(0.9, 1.35, 2.7, 18), c, 0, -0.2, 0), p(cyl(1.4, 1.4, 0.35, 18), "#fffdf6", 0, -0.1, 0), p(cyl(0.96, 1.08, 0.5, 18), "#fffdf6", 0, 1.2, 0), p(cyl(0.05, 0.05, 1.5, 6), "#8a5a34", 0, 2.4, 0), p(boite(0.9, 0.55, 0.03, 0.01), "#fffdf6", 0.46, 3.3, 0)]);
