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
  if (nom === "digue") {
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
  // le car de touristes : il arrive par la droite, klaxonne et repart
  const car = new THREE.Mesh(carTouristes(), MAT); car.castShadow = true; car.visible = false; car.position.set(30, bas, z1 + 2.6); G.add(car); let tCar = 99;
  if (h.nuit) { // guirlande de la fête : des lampions au-dessus du fond
    const l = []; const cs = ["#ffd35c", "#ff8a6a", "#8fe0c0", "#ffa8cf"]; for (let k = 0; k < 40; k++) l.push(p(bille(0.15, 8, 6), cs[k % 4], -20 + k, 2.3 - Math.abs(((k / 5) % 2) - 1) * -0.7, z0 - 1.6)); const m = new THREE.Mesh(fondre(l), new THREE.MeshBasicMaterial({ vertexColors: true })); G.add(m);
    G.add(new THREE.Mesh(fondre([-20, -10, 10, 20].map((x) => p(cyl(0.06, 0.08, 4, 8), "#5a4a44", x, -1.2, z0 - 1.6))), MAT));
  }
  return { groupe: G, h, car() { tCar = 0; }, avancer(t, dt) { for (const f of anime) f(t, dt); tCar += dt; car.visible = tCar < 11; if (car.visible) { const k = tCar < 3 ? 1 - (1 - tCar / 3) ** 3 : 1, s = tCar > 7.5 ? ((tCar - 7.5) / 3) ** 2 : 0; car.position.x = 30 - k * (30 - L / 2 + 1.5) - s * 45; car.position.y = bas + Math.abs(Math.sin(t * 14)) * 0.03; } },
    vider() { mort = true; G.traverse((o) => { if (o.isMesh && o.material !== MAT && o.material.uniforms) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
