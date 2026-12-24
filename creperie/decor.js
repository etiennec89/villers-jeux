/* Coup de feu à la crêperie — le Villers autour de la cuisine : digue, quai, ponton, place, route ; lumière selon l'heure.
   Les modèles viennent de commun/modeles/ (fabriqués dans Blender) ; s'ils manquent, le décor reste complet sans eux. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { GLTFLoader } from "../kart/vendor/GLTFLoader.js";
import { MeshoptDecoder } from "../kart/vendor/meshopt_decoder.module.js";
import { p, fondre, boite, cyl, bille, MAT, carTouristes } from "./objets.js";

export const HEURES = {
  matin: { ciel: "#bfe4f2", soleil: "#ffe9c4", fs: 2.3, haut: "#e4f4ff", bas: "#e3c795", fh: 1.55, mer: "#3f9cbd", dir: [-6, 13, 7] },
  midi: { ciel: "#a9dcee", soleil: "#fff6e0", fs: 2.5, haut: "#e4f4ff", bas: "#e6cd9f", fh: 1.55, mer: "#2f93b8", dir: [5, 15, 6] },
  soir: { ciel: "#f3b68a", soleil: "#ffcb94", fs: 2.4, haut: "#ffe2cc", bas: "#c78f73", fh: 1.5, mer: "#4c7fa6", dir: [-9, 10, 6] },
  nuit: { ciel: "#1a2850", soleil: "#ffdcab", fs: 2.1, haut: "#a9b6ea", bas: "#8d6148", fh: 1.25, mer: "#1d3f73", dir: [4, 14, 7], nuit: true },
  vent: { ciel: "#aebfc8", soleil: "#f3f1ea", fs: 1.9, haut: "#dfe9ef", bas: "#b9a98a", fh: 1.7, mer: "#4a8799", dir: [-7, 13, 5] }
};
export const THEMES = {
  salle: { sol: ["#f6ecd8", "#3f6b5a"], meuble: "#1f4a3a", panneau: "#2f6550", plan: "#fff8ea", socle: "#173a2d" },
  terrasse: { sol: ["#f3e6cc", "#dcc9a4"], meuble: "#1f4a3a", panneau: "#2f6550", plan: "#fff8ea", socle: "#173a2d" },
  digue: { sol: ["#fdf1d6", "#a9d3e0"], meuble: "#c98d52", panneau: "#e0a869", plan: "#fff4dd", socle: "#8a5a38" },
  quai: { sol: ["#f7ead0", "#e9a48f"], meuble: "#4f87a6", panneau: "#6ba6c4", plan: "#fff4dd", socle: "#6a6f78" },
  ponton: { sol: ["#e2b780", "#d3a368"], meuble: "#3d7f95", panneau: "#58a3b8", plan: "#fff4dd", socle: "#6b4630" },
  place: { sol: ["#fdf1d6", "#d98a78"], meuble: "#8c4a5b", panneau: "#ab6474", plan: "#fff4dd", socle: "#6f4a3a" },
  camion: { sol: ["#eef3f4", "#c4d6dc"], meuble: "#d9942b", panneau: "#f0b54c", plan: "#fff8ea", socle: "#d8463c" }
};
const chargeur = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), MODELES = new Map();
export function modele(chemin) { if (!MODELES.has(chemin)) MODELES.set(chemin, new Promise((ok) => chargeur.load(new URL("../commun/modeles/" + chemin + ".glb", import.meta.url).href, (g) => ok(g.scene), undefined, () => ok(null)))); return MODELES.get(chemin); }

function texture(l, h, f, rx, ry) { const c = document.createElement("canvas"); c.width = l; c.height = h; f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let graine = 5; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const planches = (rx, ry, a = "#c89a68", b = "#b98a58") => texture(256, 256, (g) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? a : b; g.fillRect(0, k * 32, 256, 32); g.fillStyle = "#0000001c"; g.fillRect(0, k * 32, 256, 3); g.fillRect((k * 97) % 256, k * 32, 3, 32); for (let i = 0; i < 6; i++) { g.fillStyle = "#0000000d"; g.fillRect(alea() * 200, k * 32 + 6 + alea() * 22, 30 + alea() * 40, 2); } } }, rx, ry);
const paves = (rx, ry, a, b) => texture(256, 256, (g) => { g.fillStyle = b; g.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { g.fillStyle = a; g.globalAlpha = 0.65 + alea() * 0.35; g.beginPath(); g.roundRect(i * 32 + (j % 2) * 16 + 2, j * 32 + 2, 28, 28, 5); g.fill(); } g.globalAlpha = 1; }, rx, ry);
const sable = (rx, ry) => texture(256, 256, (g) => { g.fillStyle = "#f0d9a6"; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 420; k++) { g.fillStyle = k % 2 ? "#d9bd8566" : "#fff4d066"; g.fillRect(alea() * 256, alea() * 256, 3, 3); } }, rx, ry);

/* la mer : une seule matière animée ; l'écume borde le haut des vagues */
export function mer(l, p2, couleur, y) {
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, c: { value: new THREE.Color(couleur) } }, vertexShader: "varying vec2 w; void main(){ vec4 q = modelMatrix * vec4(position,1.); w = q.xz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: "uniform float t; uniform vec3 c; varying vec2 w; float o(vec2 p){ return sin(p.x*1.1+t*.7+sin(p.y*.8+t*.35)*1.4)*.5+sin(p.y*1.9-t*.9+sin(p.x*.6)*1.7)*.5; } void main(){ float a=o(w), b=o(w*1.9+3.7); vec3 k=mix(c*.86,c*1.16,smoothstep(-.8,.9,a)); float e=smoothstep(.93,.985,a*.55+b*.55+.12); gl_FragColor=vec4(mix(k,vec3(.93,.98,1.),e*.75),1.); \n#include <colorspace_fragment>\n }" });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(l, p2).rotateX(-Math.PI / 2), m); o.position.y = y; return o;
}
const plan = (l, d, map, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map })); m.position.set(x, y, z); m.receiveShadow = true; return m; };

/* construit le décor autour d'une emprise L × P centrée sur l'origine ; renvoie { groupe, avancer(t, dt, e), vider() } */
export function creerDecor(nom, heure, L, P) {
  const h = HEURES[heure], G = new THREE.Group(), anime = [], x0 = -L / 2, x1 = L / 2, z0 = -P / 2, z1 = P / 2, bas = -0.92; let mort = false;
  const poser = (chemin, x, z, o = {}) => modele(chemin).then((s) => { if (!s || mort) return; const m = s.clone(); m.position.set(x, o.y ?? bas, z); m.rotation.y = o.ry || 0; m.scale.setScalar(o.s || 1); m.traverse((q) => { if (q.isMesh) { q.castShadow = !o.loin; q.receiveShadow = true; } }); G.add(m); if (o.anime) anime.push((t) => o.anime(m, t)); });
  const flotte = (m, t, k = 0) => { m.position.y = -1.25 + Math.sin(t * 1.1 + k) * 0.07; m.rotation.z = Math.sin(t * 0.9 + k) * 0.05; };
  const eau = (l, d, x, y, z) => { const m = mer(l, d, h.mer, y); m.position.x = x; m.position.z = z; G.add(m); anime.push((t) => { m.material.uniforms.t.value = t; }); return m; };
  if (nom === "salle") salleMermoz(); else if (nom === "terrasse") terrasseMermoz();
  else if (nom === "digue") {
    G.add(plan(70, P + 9, planches(9, (P + 9) / 3.4), 0, bas, 1.6)); G.add(plan(70, 5, sable(14, 1.4), 0, bas - 0.5, z0 - 5.2)); eau(80, 40, 0, bas - 0.45, z0 - 27);
    const c = ["rouge", "bleue", "jaune", "verte", "rose"]; for (let k = 0; k < 11; k++) { const x = -20 + k * 4; poser("decors/cabine_" + c[k % 5], x, z0 - 4.3, { y: bas - 0.5, s: 0.9 }); }
    for (const s of [-1, 1]) { poser("decors/parasol", s * (L / 2 + 5.6), z1 - 1, { s: 1.05 }); poser("decors/transat", s * (L / 2 + 4.4), z1 - 0.4, { ry: s * 0.5 }); poser("decors/parasol_jaune", s * (L / 2 + 7.6), z0 + 1, { s: 1.05 }); }
  } else if (nom === "quai") {
    G.add(plan(70, P + 15, paves(24, (P + 15) / 3, "#cfc6b4", "#a79d8c"), 0, bas, -5.5)); eau(80, 30, 0, bas - 0.6, z1 + 16.9); G.add(new THREE.Mesh(fondre([p(boite(70, 0.5, 0.5, 0.05), "#8d8474", 0, bas - 0.45, z1 + 2)]), MAT));
    [[-9, 0.3], [-1.5, -0.4], [7, 0.2]].forEach(([x, r], k) => poser("decors/barque", x, z1 + 3.7, { ry: r + 1.4, s: 1.1, anime: (m, t) => flotte(m, t, k * 2) }));
    ["poissonnerie", "maison_pecheur", "maison_brique", "cafe", "maison_pecheur"].forEach((n, k) => poser("decors/" + n, -16 + k * 8, z0 - 7.2, { s: 0.85, loin: true }));
    G.add(new THREE.Mesh(fondre([-13, -5.5, 3, 11].map((x) => [p(cyl(0.2, 0.24, 0.55, 12), "#3b4046", x, bas, z1 + 1.4), p(cyl(0.3, 0.22, 0.14, 12), "#3b4046", x, bas + 0.5, z1 + 1.4)])), MAT));
  } else if (nom === "ponton") {
    eau(110, 80, 0, -1.3, -8); [[-1, 1.2, 0.4], [1, -2.2, 2]].forEach(([s, z, k]) => poser("decors/barque", s * (L / 2 + 5), z, { ry: s, anime: (m, t) => flotte(m, t, k) }));
    poser("decors/optimist", -7.5, z0 - 4.6, { s: 1.35, ry: 0.7, anime: (m, t) => { flotte(m, t, 1); m.position.x = -7.5 + Math.sin(t * 0.08) * 4; } }); poser("decors/planche_voile", 8, z0 - 5.2, { s: 1.2, ry: -0.5, anime: (m, t) => { flotte(m, t, 3); m.position.x = 8 - Math.sin(t * 0.1) * 4; } });
  } else if (nom === "place") {
    G.add(plan(80, 60, paves(26, 20, "#ead9bd", "#cbb48f"), 0, bas, -8)); poser("monuments/casino", -2, z0 - 13, { s: 0.8, loin: true }); ["boulangerie", "librairie"].forEach((n, k) => poser("decors/" + n, k ? 17 : -19, z0 - 9, { s: 0.9, loin: true }));
    const bacs = fondre([-1, 1].flatMap((s) => [-1, 1].map((q) => [p(boite(1.7, 0.6, 1.7, 0.1), "#b9825a", s * (L / 2 + 4.2), bas, q * 2.2), p(bille(0.75), "#4f9a52", s * (L / 2 + 4.2), bas + 0.9, q * 2.2, { s: [1, 0.8, 1] }), ...[0, 1, 2, 3, 4].map((k) => p(bille(0.13, 8, 6), k % 2 ? "#ff7ba6" : "#ffd35c", s * (L / 2 + 4.2) + Math.cos(k * 1.3) * 0.5, bas + 1.36, q * 2.2 + Math.sin(k * 1.3) * 0.5))]))); const m = new THREE.Mesh(bacs, MAT); m.castShadow = true; G.add(m);
  } else if (nom === "camion") {
    const route = plan(90, P + 5.5, texture(256, 256, (g) => { g.fillStyle = "#6b7078"; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 300; k++) { g.fillStyle = k % 2 ? "#ffffff10" : "#00000014"; g.fillRect(alea() * 256, alea() * 256, 4, 3); } g.fillStyle = "#f4f1e6"; g.fillRect(30, 121, 120, 14); g.fillRect(0, 6, 256, 7); g.fillRect(0, 243, 256, 7); }, 14, 1), 0, bas - 0.55, 0); G.add(route);
    G.add(plan(90, 16, texture(128, 128, (g) => { g.fillStyle = "#9cc46a"; g.fillRect(0, 0, 128, 128); for (let k = 0; k < 90; k++) { g.fillStyle = k % 2 ? "#7fae5088" : "#bfdc8a88"; g.fillRect(alea() * 128, alea() * 128, 4, 7); } }, 24, 4), 0, bas - 0.57, z1 + 10.7)); G.add(plan(90, 3.4, sable(24, 1), 0, bas - 0.57, z0 - 4.4)); eau(110, 40, 0, bas - 0.8, z0 - 26);
    const file = []; const ajouter = (x, z, o) => modele(o.c).then((s) => { if (!s || mort) return; const m = s.clone(); m.position.set(x, bas - 0.55, z); m.scale.setScalar(o.s || 1); m.traverse((q) => { if (q.isMesh) q.castShadow = false; }); G.add(m); file.push(m); });
    for (let k = 0; k < 6; k++) ajouter(-30 + k * 10, z0 - 4.6, { c: ["decors/cabine_rouge", "decors/parasol", "decors/cabine_bleue", "decors/parasol_jaune", "decors/cabine_verte", "decors/parasol"][k] });
    const arbre = fondre([p(cyl(0.16, 0.24, 1, 8), "#7a5230"), p(bille(0.95, 12, 9), "#5a9b4a", 0, 1.7, 0), p(bille(0.7, 12, 9), "#6fb05a", 0.4, 2.2, 0.2)]); for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(arbre, MAT); m.position.set(-30 + k * 9, bas - 0.55, z1 + 4 + (k % 2) * 0.8); G.add(m); file.push(m); }
    anime.push((t, dt) => { const v = 9 * dt; route.material.map.offset.x += v / 90 * 14; for (const m of file) { m.position.x -= v; if (m.position.x < -32) m.position.x += 62; } });
  }
  /* Le Mermoz, face à la mer : immeuble blanc à volets vert foncé, véranda vitrée, stores rayés, laiton */
  function maille(l, mat = MAT, ombre = true) { const m = new THREE.Mesh(fondre(l), mat); m.castShadow = ombre; m.receiveShadow = true; G.add(m); return m; }
  function enseigne(l, x, y, z, fond = "#1f4a3a") { const t = texture(1024, 160, (g) => { g.fillStyle = fond; g.fillRect(0, 0, 1024, 160); g.strokeStyle = "#e3c27a"; g.lineWidth = 7; g.strokeRect(14, 14, 996, 132); g.fillStyle = "#f3dda0"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 104px Georgia, serif"; g.letterSpacing = "18px"; g.fillText("LE MERMOZ", 520, 86); }, 1, 1), m = new THREE.Mesh(new THREE.PlaneGeometry(l, l * 0.156), new THREE.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: h.nuit ? 0.7 : 0.25 })); m.position.set(x, y, z); m.rotation.x = -0.75; G.add(m); }
  function table(x, z, k, nappe = "#fffaf0") { const c = "#1f4a3a", l = [p(cyl(0.62, 0.62, 0.06, 24), nappe, x, bas + 0.86, z), p(cyl(0.6, 0.66, 0.3, 24), nappe, x, bas + 0.58, z), p(cyl(0.06, 0.06, 0.8, 10), "#b98d4a", x, bas, z), p(cyl(0.34, 0.38, 0.05, 18), "#b98d4a", x, bas, z), p(cyl(0.05, 0.07, 0.2, 10), "#8fc7d6", x, bas + 0.92, z), p(bille(0.09, 10, 8), ["#ff8fb0", "#ffd35c", "#ffffff"][k % 3], x, bas + 1.18, z), p(cyl(0.16, 0.16, 0.02, 18), "#ffffff", x - 0.32, bas + 0.92, z + 0.1), p(cyl(0.16, 0.16, 0.02, 18), "#ffffff", x + 0.32, bas + 0.92, z - 0.1)]; for (const s of [-1, 1]) l.push(p(boite(0.52, 0.12, 0.52, 0.05), c, x + s * 0.98, bas + 0.42, z), p(boite(0.1, 0.62, 0.52, 0.05), c, x + s * 1.23, bas + 0.5, z), ...[-0.18, 0.18].flatMap((a) => [-0.18, 0.18].map((b) => p(cyl(0.025, 0.02, 0.42, 6), "#b98d4a", x + s * 0.98 + a, bas, z + b)))); return l; }
  function plante(x, z, e = 1) { return [p(cyl(0.34 * e, 0.26 * e, 0.56 * e, 16), "#e8dcc4", x, bas, z), p(cyl(0.05 * e, 0.07 * e, 0.7 * e, 8), "#7a5a38", x, bas + 0.5 * e, z), p(bille(0.52 * e, 14, 10), "#7f9a72", x, bas + 1.5 * e, z, { s: [1, 0.85, 1] }), p(bille(0.36 * e, 12, 9), "#92ab83", x + 0.26 * e, bas + 1.85 * e, z + 0.1)]; }
  function salleMermoz() {
    const zm = z0 - 3.1, LM = Math.max(30, L + 18), vert = "#1f4a3a", l = [], lum = []; // le mur du fond est la véranda : on voit la digue et la mer
    G.add(plan(LM + 14, P + 13, texture(256, 256, (g) => { g.fillStyle = "#b98452"; g.fillRect(0, 0, 256, 256); for (let j = -1; j < 9; j++) for (let i = -1; i < 5; i++) { g.save(); g.translate(i * 64 + (j % 2) * 32, j * 32); g.rotate(j % 2 ? 0.785 : -0.785); g.fillStyle = ["#c8935f", "#bd8855", "#d09d69"][(i + j * 2 + 9) % 3]; g.fillRect(-26, -9, 52, 18); g.strokeStyle = "#8a5c3455"; g.strokeRect(-26, -9, 52, 18); g.restore(); } }, LM / 3, (P + 13) / 3), 0, bas, 3.4));
    G.add(plan(80, 3.6, planches(12, 1.2), 0, bas - 0.05, zm - 2)); G.add(plan(80, 4, sable(16, 1.2), 0, bas - 0.5, zm - 5.6)); eau(90, 40, 0, bas - 0.45, zm - 27); ["rouge", "bleue", "jaune", "verte", "rose"].forEach((c, k) => { for (const s of [0, 1]) poser("decors/cabine_" + c, -16 + (k + s * 5) * 3.6, zm - 5.4, { y: bas - 0.5, s: 0.85, loin: true }); });
    l.push(p(boite(LM, 0.62, 0.22, 0.03), vert, 0, bas, zm), p(boite(LM, 0.1, 0.34, 0.03), "#e3c27a", 0, bas + 0.62, zm), p(boite(LM, 0.3, 0.3, 0.04), vert, 0, bas + 3.2, zm)); for (let x = -LM / 2; x <= LM / 2 + 0.1; x += LM / 14) l.push(p(boite(0.16, 3.2, 0.2, 0.03), vert, x, bas, zm)); for (let k = 0; k < 14; k++) { const x = -LM / 2 + (k + 0.5) * LM / 14; l.push(p(boite(LM / 14 - 0.2, 0.05, 0.08, 0.02), vert, x, bas + 2.35, zm)); if (k % 2) l.push(p(boite(0.34, 2.4, 0.14, 0.06), "#f7f0e0", x - LM / 28 + 0.32, bas + 0.72, zm + 0.16)); }
    // le bar au fond : comptoir de bois, plateau de laiton, bouteilles et percolateur
    const bx = -L / 2 - 4.6; l.push(p(boite(1.15, 1.12, P + 0.5, 0.05), "#7a4a2c", bx, bas, 0), p(boite(1.35, 0.08, P + 0.7, 0.03), "#e3c27a", bx, bas + 1.12, 0), p(boite(0.4, 2.5, P + 0.5, 0.04), "#5f3820", bx - 2.1, bas, 0)); for (let k = 0; k < Math.floor(P * 2.2); k++) for (const y of [1, 1.62]) l.push(p(cyl(0.07, 0.09, 0.34, 8), ["#3f7a4a", "#c98a3c", "#7a2f3a", "#8fc7d6", "#e8d9a0"][(k * 3 + (y > 1 ? 2 : 0)) % 5], bx - 1.84, bas + y, -P / 2 + 0.3 + k * 0.45)); for (let k = 0; k < 4; k++) l.push(p(cyl(0.24, 0.24, 0.1, 16), vert, bx + 1.05, bas + 0.76, -P / 2 + 1 + k * P / 4), p(cyl(0.04, 0.04, 0.76, 8), "#e3c27a", bx + 1.05, bas, -P / 2 + 1 + k * P / 4), p(cyl(0.2, 0.22, 0.04, 14), "#e3c27a", bx + 1.05, bas, -P / 2 + 1 + k * P / 4)); l.push(p(boite(0.7, 0.62, 1.2, 0.1), "#d8dde0", bx, bas + 1.2, P / 2 - 1.2), p(cyl(0.12, 0.12, 0.18, 10), "#e3c27a", bx, bas + 1.82, P / 2 - 1.2));
    [[x1 + 5.4, z0 + 0.4], [x1 + 5.9, z0 + 3.4], [x1 + 5.2, z1 - 0.4], [x1 + 8.6, z0 + 1.6], [x1 + 8.8, z1 - 1.4], [-7, z0 - 1.7], [7.4, z0 - 1.7]].forEach(([x, z], k) => l.push(table(x, z, k))); l.push(plante(x0 - 2.3, z0 - 2, 1), plante(x1 + 2.6, z0 - 2, 1), plante(x1 + 10.6, z0 - 1.4, 1.1));
    for (let k = -3; k <= 3; k++) { const x = k * LM / 8; l.push(p(cyl(0.012, 0.012, 0.9, 5), "#3b3b36", x, bas + 2.95, z0 - 1.75), p(new THREE.ConeGeometry(0.3, 0.24, 18, 1), "#e3c27a", x, bas + 2.88, z0 - 1.75)); lum.push(p(bille(0.12, 10, 8), "#fff0b8", x, bas + 2.74, z0 - 1.75)); } maille(l); maille(lum, new THREE.MeshBasicMaterial({ vertexColors: true }), false); enseigne(5.2, 1.7, bas + 0.62, zm + 0.62);
  }
  function terrasseMermoz() {
    const zm = z0 - 3.4, vert = "#1f4a3a", blanc = "#fbfaf4", LM = 24, l = [], v = [], lum = [];
    G.add(plan(80, P + 9.5, paves(24, (P + 9.5) / 3, "#e9dcc0", "#cbb894"), 0, bas, 0.2)); G.add(plan(80, 4.2, sable(18, 1.2), 0, bas - 0.5, z1 + 6.6)); eau(90, 26, 0, bas - 0.6, z1 + 21); l.push(p(boite(80, 0.55, 0.5, 0.05), "#cbbd9f", 0, bas - 0.5, z1 + 4.6));
    l.push(p(boite(LM, 6.6, 1, 0.03), blanc, 0, bas, zm - 0.5), p(boite(LM + 0.4, 0.26, 1.3, 0.04), "#efe6d2", 0, bas + 3.35, zm - 0.4), p(boite(LM + 0.6, 1.7, 1.6, 0.1), "#525d69", 0, bas + 6.6, zm - 0.7)); // l'immeuble et ses combles d'ardoise
    for (let k = 0; k < 9; k++) { const x = -LM / 2 + (k + 0.5) * LM / 9; l.push(p(boite(1.16, 1.86, 0.1, 0.02), "#efe6d2", x, bas + 4.02, zm + 0.02)); v.push(p(boite(0.92, 1.62, 0.1, 0.02), k % 3 ? "#7fa0b5" : "#f3e3b4", x, bas + 4.14, zm + 0.06)); l.push(p(boite(0.06, 1.62, 0.14, 0.01), blanc, x, bas + 4.14, zm + 0.08)); for (const s of [-1, 1]) l.push(p(boite(0.5, 1.72, 0.1, 0.02), vert, x + s * 0.84, bas + 4.08, zm + 0.08)); // volets
      l.push(p(boite(LM / 9 - 0.1, 0.7, 0.14, 0.03), vert, x, bas, zm + 0.08)); for (const s of [-0.5, 0, 0.5]) l.push(p(boite(0.09, 2.6, 0.16, 0.02), vert, x + s * LM / 9, bas, zm + 0.08)); v.push(p(boite(LM / 9 - 0.1, 1.85, 0.06, 0.01), k % 2 ? "#ffe9b8" : "#8fb0bf", x, bas + 0.72, zm + 0.05)); }
    for (let k = 0; k < 32; k++) l.push(p(boite(LM / 32, 0.07, 1.7, 0.01), k % 2 ? blanc : vert, -LM / 2 + (k + 0.5) * LM / 32, bas + 2.62, zm + 0.86, { rx: 0.3 }), p(boite(LM / 32, 0.24, 0.05, 0.02), k % 2 ? blanc : vert, -LM / 2 + (k + 0.5) * LM / 32, bas + 2.18, zm + 1.7)); // store rayé
    for (const s of [-1, 1]) { l.push(plante(s * (L / 2 + 2.4), z0 - 1.5, 1.05), plante(s * (LM / 2 + 0.8), z0 - 1.6, 1.2), table(s * (L / 2 + 5.2), z0 + 1.1, s + 1, "#ffffff"), table(s * (L / 2 + 5.6), z1 - 1, s + 2, "#ffffff")); if (s < 0) l.push(table(-L / 2 - 8.6, 0.4, 2, "#ffffff")); else l.push(table(L / 2 + 8.8, 0.4, 1, "#ffffff"));
      for (let k = 0; k < 6; k++) l.push(p(cyl(0.05, 0.05, 1, 8), blanc, s * (4 + k * 3.2) - 2, bas, z1 + 4.4)); l.push(p(cyl(0.035, 0.035, 20, 6).rotateZ(Math.PI / 2), blanc, s > 0 ? 20 : 0, bas + 1, z1 + 4.4)); }
    maille(l); maille(v, h.nuit || heure === "soir" ? new THREE.MeshBasicMaterial({ vertexColors: true }) : MAT, false); enseigne(5.6, 1.7, bas + 2.02, zm + 1.95); [[-L / 2 - 7, z0 + 2.6], [L / 2 + 7.2, z0 + 2.6]].forEach(([x, z], k) => poser("decors/parasol" + (k ? "" : "_jaune"), x, z, { s: 1.15 })); poser("decors/barque", 9, z1 + 7, { y: bas - 0.5, ry: 1, s: 1.1 }); poser("decors/cabine_bleue", -11, z1 + 7.4, { y: bas - 0.5, ry: Math.PI, s: 0.8 });
  }
  // le car de touristes : il arrive par la droite, klaxonne et repart
  const car = new THREE.Mesh(carTouristes(), MAT); car.castShadow = true; car.visible = false; car.position.set(30, bas, nom === "salle" ? z0 - 5.1 /* derrière la vitre */ : z1 + 2.6); G.add(car); let tCar = 99;
  if (h.nuit) { // guirlande de la fête : des lampions au-dessus du fond
    const l = []; const cs = ["#ffd35c", "#ff8a6a", "#8fe0c0", "#ffa8cf"]; for (let k = 0; k < 40; k++) l.push(p(bille(0.15, 8, 6), cs[k % 4], -20 + k, 2.3 - Math.abs(((k / 5) % 2) - 1) * -0.7, z0 - 1.6)); const m = new THREE.Mesh(fondre(l), new THREE.MeshBasicMaterial({ vertexColors: true })); G.add(m);
    G.add(new THREE.Mesh(fondre([-20, -10, 10, 20].map((x) => p(cyl(0.06, 0.08, 4, 8), "#5a4a44", x, -1.2, z0 - 1.6))), MAT));
  }
  return { groupe: G, h, car() { tCar = 0; }, avancer(t, dt) { for (const f of anime) f(t, dt); tCar += dt; car.visible = tCar < 11; if (car.visible) { const k = tCar < 3 ? 1 - (1 - tCar / 3) ** 3 : 1, s = tCar > 7.5 ? ((tCar - 7.5) / 3) ** 2 : 0; car.position.x = 30 - k * (30 - L / 2 + 1.5) - s * 45; car.position.y = bas + Math.abs(Math.sin(t * 14)) * 0.03; } },
    vider() { mort = true; G.traverse((o) => { if (o.isMesh && o.material !== MAT && o.material.uniforms) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
