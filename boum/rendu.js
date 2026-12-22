/* Villers Boum ! — rendu Three.js de l'arène (décor de chaque lieu : decors.js ; mécaniques et modes : rendu-lieux.js).
   Règle d'or : ce module LIT l'état de la simulation et réagit aux événements ; il ne modifie JAMAIS l'état.
   API : const r = creerRendu(canvas);
         r.nouvelleManche(etat, infos)        infos[i] = { nom, couleur, forme, numero, char }
         r.dessiner(etat, prec, alpha, dt)    prec[i] = [x, y] avant le dernier pas (interpolation)
         r.evenements(evts)                   réagit aux événements de la simulation (effets, animations)
         r.ajouterJoueur(i, info)             joueur arrivé en cours de manche (sans reconstruire la scène)
         r.ouSuisJe(i, duree)                 fait pulser l'anneau du joueur i
         r.ecran(x, y) → [px, py]             position à l'écran d'un point de l'arène (pour l'interface)
         r.gel(dt) → bool                     arrêt sur image en cours (jeu.js ne fait alors pas avancer la simulation)
         r.precharger(char)                   précharge le modèle 3D d'un ami (dès la salle d'attente)
         r.stats() → { appels, triangles, niveau, image }
   Calques : 0 = arène, 1 = personnages (pour assombrir l'arène seule pendant le compte à rebours, « c'est moi »).
   Paramètres d'adresse utiles aux tests : ?lod=0|1|2 impose le niveau de détail, ?auto=0 coupe le déclassement automatique,
   ?hd garde la pleine définition même en rendu logiciel (sinon réduite pour garder la cadence). */
import * as THREE from "../kart/vendor/three.module.min.js";
import { MUR, BLOC, SORTES_BONUS } from "./arenes.js";
import { R } from "./regles.js";
import { creerEffets } from "./effets.js";
import { construireDecor, varianteBloc } from "./decors.js";
import { creerLieu } from "./rendu-lieux.js";
import { precharger, creerModele, poserDebout, libererModele, texPortrait, aUnModele } from "./persos.js";

const ARENE = 0, PERSOS = 1;
const HAUTEUR_PERSO = 1.75;         // taille d'un personnage, en cases
const PARAM = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
const LOD_FORCE = PARAM.has("lod") ? Math.max(0, Math.min(2, +PARAM.get("lod") || 0)) : null, AUTO = PARAM.get("auto") !== "0";
const niveauPour = (n) => (n <= 8 ? 0 : n <= 20 ? 1 : 2);
const lisse = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const angleVers = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };

/* ---------- textures d'interface dans la scène ---------- */
function toile(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function texDe(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const sombre = (hex) => { const c = new THREE.Color(hex); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b < 0.28; };
function forme(g, f, x, y, r) {
  g.beginPath();
  if (f === "carre") g.roundRect(x - r, y - r, 2 * r, 2 * r, r * 0.25);
  else if (f === "triangle") { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.1, y + r * 0.85); g.lineTo(x - r * 1.1, y + r * 0.85); g.closePath(); }
  else if (f === "etoile") { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.55 : r * 1.2; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
  else g.arc(x, y, r, 0, Math.PI * 2);
}
function badge(g, info, x, y, r) {
  forme(g, info.forme, x, y, r); g.fillStyle = info.couleur; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = "#111"; g.stroke();
  const n = String(info.numero ?? ""); g.font = `900 ${r * (n.length > 1 ? 1.05 : 1.25)}px Nunito, Arial Black, Arial`; g.textAlign = "center"; g.textBaseline = "middle";
  const dy = info.forme === "triangle" ? r * 0.22 : r * 0.06;
  if (sombre(info.couleur)) { g.lineWidth = r * 0.18; g.strokeStyle = "#111"; g.strokeText(n, x, y + dy); g.fillStyle = "#fff"; } else g.fillStyle = "#111";
  g.fillText(n, x, y + dy);
}
function portraitCarre(g, im, x, y, d) { // le haut du portrait (le visage), recadré en carré
  const s = Math.min(im.width, im.height * 0.78); g.drawImage(im, (im.width - s) / 2, 0, s, s, x, y, d, d);
}
/* pastille au-dessus de la tête : portrait rond cerclé de la couleur du joueur + numéro dans sa forme */
function texPastille(info) {
  const [c, g] = toile(192, 192), t = texDe(c);
  const dessin = (im) => {
    g.clearRect(0, 0, 192, 192);
    g.beginPath(); g.arc(88, 88, 78, 0, 7); g.fillStyle = "#fff"; g.fill();
    if (im) { g.save(); g.beginPath(); g.arc(88, 88, 72, 0, 7); g.clip(); portraitCarre(g, im, 16, 16, 144); g.restore(); }
    else { g.fillStyle = info.couleur; g.beginPath(); g.arc(88, 88, 72, 0, 7); g.fill(); g.fillStyle = sombre(info.couleur) ? "#fff" : "#111"; g.font = "900 80px Nunito, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((info.nom || "?")[0], 88, 94); }
    g.lineWidth = 14; g.strokeStyle = info.couleur; g.beginPath(); g.arc(88, 88, 78, 0, 7); g.stroke();
    g.lineWidth = 4; g.strokeStyle = "#111"; g.beginPath(); g.arc(88, 88, 86, 0, 7); g.stroke();
    badge(g, info, 150, 150, 34);
    t.needsUpdate = true;
  };
  dessin(null); texPortrait(info.char).then((im) => im && dessin(im));
  return t;
}
/* corps en portrait (niveau 2, ou ami sans modèle 3D) : carte debout avec le numéro */
function texCarte(info) {
  const [c, g] = toile(192, 256), t = texDe(c);
  const dessin = (im) => {
    g.clearRect(0, 0, 192, 256);
    g.beginPath(); g.roundRect(8, 8, 176, 222, 34); g.fillStyle = info.couleur; g.fill(); g.lineWidth = 6; g.strokeStyle = "#111"; g.stroke();
    g.save(); g.beginPath(); g.roundRect(22, 22, 148, 194, 24); g.clip(); g.fillStyle = "#fff"; g.fillRect(22, 22, 148, 194);
    if (im) { const s = im.width / 148; g.drawImage(im, 0, 0, im.width, 194 * s, 22, 22, 148, 194); }
    else { g.fillStyle = "#eee"; g.fillRect(22, 22, 148, 194); g.fillStyle = "#555"; g.font = "900 90px Nunito, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((info.nom || "?")[0], 96, 110); }
    g.restore();
    badge(g, info, 96, 222, 30);
    t.needsUpdate = true;
  };
  dessin(null); texPortrait(info.char).then((im) => im && dessin(im));
  return t;
}
function texNom(nom, couleur) {
  const [c, g] = toile(512, 96); g.font = "900 58px Nunito, Arial Black, Arial";
  const w = Math.min(500, g.measureText(nom).width + 50);
  g.beginPath(); g.roundRect((512 - w) / 2, 10, w, 76, 22); g.fillStyle = "rgba(10,16,32,0.82)"; g.fill();
  g.lineWidth = 7; g.strokeStyle = couleur; g.beginPath(); g.roundRect((512 - w) / 2 + 4, 14, w - 8, 68, 19); g.stroke();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(nom, 256, 46, w - 30);
  const t = texDe(c); t.userData.largeur = w / 512; return t;
}
/* icônes des bonus : tuile ronde colorée, pictogramme blanc lisible de loin */
const BONUS_DEF = {
  portee: { fond: "#ff6a13", dessin: (g) => { g.beginPath(); g.moveTo(64, 18); g.bezierCurveTo(92, 48, 100, 66, 92, 86); g.bezierCurveTo(86, 104, 42, 104, 36, 86); g.bezierCurveTo(30, 68, 44, 58, 48, 42); g.bezierCurveTo(54, 58, 60, 60, 64, 18); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.moveTo(64, 56); g.bezierCurveTo(78, 70, 80, 82, 74, 92); g.bezierCurveTo(68, 100, 56, 100, 52, 90); g.bezierCurveTo(48, 80, 58, 74, 64, 56); g.fillStyle = "#ffd166"; g.fill(); } },
  bombe: { fond: "#3a6ff7", dessin: (g) => { g.fillStyle = "#14141f"; g.beginPath(); g.arc(58, 72, 30, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(48, 62, 8, 0, 7); g.fill(); g.strokeStyle = "#f5e6c8"; g.lineWidth = 7; g.beginPath(); g.moveTo(76, 48); g.quadraticCurveTo(88, 30, 98, 34); g.stroke(); g.fillStyle = "#ffd166"; g.beginPath(); g.arc(100, 32, 8, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "900 40px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("+", 98, 92); } },
  vitesse: { fond: "#12b886", dessin: (g) => { g.beginPath(); g.moveTo(72, 14); g.lineTo(34, 70); g.lineTo(60, 70); g.lineTo(50, 114); g.lineTo(94, 52); g.lineTo(66, 52); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#0b7a58"; g.stroke(); } },
  pied: { fond: "#8f3fe0", dessin: (g) => { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(34, 22); g.lineTo(62, 22); g.lineTo(62, 66); g.lineTo(96, 74); g.quadraticCurveTo(108, 80, 104, 96); g.lineTo(30, 96); g.closePath(); g.fill(); g.fillStyle = "#5b1fa6"; g.fillRect(30, 90, 74, 8); g.fillStyle = "#14141f"; g.beginPath(); g.arc(110, 46, 12, 0, 7); g.fill(); } },
  gant: { fond: "#e64980", dessin: (g) => { g.fillStyle = "#fff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.roundRect(38 + k * 14, 24 + (k === 0 || k === 3 ? 8 : 0), 12, 44, 6); g.fill(); } g.beginPath(); g.roundRect(36, 52, 58, 46, 14); g.fill(); g.beginPath(); g.roundRect(22, 56, 22, 12, 6); g.fill(); g.fillStyle = "#e64980"; g.fillRect(36, 94, 58, 6); } },
  bouclier: { fond: "#0ca678", dessin: (g) => { g.beginPath(); g.moveTo(64, 18); g.lineTo(100, 32); g.quadraticCurveTo(100, 86, 64, 110); g.quadraticCurveTo(28, 86, 28, 32); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.fillStyle = "#0ca678"; g.beginPath(); g.moveTo(64, 34); g.lineTo(86, 42); g.quadraticCurveTo(86, 78, 64, 94); g.closePath(); g.fill(); } },
  crane: { fond: "#5f3dc4", dessin: (g) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(64, 56, 32, 0, 7); g.fill(); g.beginPath(); g.roundRect(46, 74, 36, 26, 6); g.fill(); g.fillStyle = "#5f3dc4"; g.beginPath(); g.arc(52, 56, 9, 0, 7); g.arc(76, 56, 9, 0, 7); g.fill(); g.fillRect(55, 88, 4, 12); g.fillRect(63, 88, 4, 12); g.fillRect(71, 88, 4, 12); } },
  telecommande: { fond: "#d6336c", dessin: (g) => { g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 40); g.lineTo(80, 14); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(44, 38, 40, 70, 10); g.fill(); g.fillStyle = "#d6336c"; g.beginPath(); g.arc(64, 60, 10, 0, 7); g.fill(); g.fillRect(52, 80, 24, 6); g.fillRect(52, 92, 24, 6); } }
};
let TEX_BONUS = null;
function texturesBonus() {
  if (TEX_BONUS) return TEX_BONUS;
  TEX_BONUS = SORTES_BONUS.map((k) => {
    const d = BONUS_DEF[k] || BONUS_DEF.portee, [c, g] = toile(128, 128);
    g.beginPath(); g.roundRect(6, 6, 116, 116, 30); g.fillStyle = "#111"; g.fill();
    g.beginPath(); g.roundRect(12, 12, 104, 104, 26); g.fillStyle = d.fond; g.fill();
    g.beginPath(); g.roundRect(12, 12, 104, 50, [26, 26, 8, 8]); g.fillStyle = "rgba(255,255,255,0.18)"; g.fill();
    d.dessin(g);
    const t = texDe(c); t.userData.partage = true; return t;
  });
  return TEX_BONUS;
}
function texDanger() { // hachures rouges : le danger n'utilise jamais une couleur de joueur
  const [c, g] = toile(64, 64); g.fillStyle = "rgba(255,25,60,0.55)"; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 7; for (let k = -64; k < 128; k += 22) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); }
  g.strokeStyle = "rgba(160,0,30,0.9)"; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
  return texDe(c);
}
function texAlerte() { // ombre d'un bloc qui va tomber : tache sombre cerclée de rouge
  const [c, g] = toile(128, 128); const gr = g.createRadialGradient(64, 64, 10, 64, 64, 58);
  gr.addColorStop(0, "rgba(40,20,10,0.75)"); gr.addColorStop(0.8, "rgba(40,20,10,0.55)"); gr.addColorStop(1, "rgba(40,20,10,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.setLineDash([14, 9]); g.lineWidth = 7; g.strokeStyle = "rgba(255,30,50,0.95)"; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
  return texDe(c);
}
function texCible() {
  const [c, g] = toile(128, 128); g.lineWidth = 9; g.strokeStyle = "rgba(255,30,50,0.95)";
  g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); g.beginPath(); g.arc(64, 64, 24, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(64, 4); g.lineTo(64, 30); g.moveTo(64, 98); g.lineTo(64, 124); g.moveTo(4, 64); g.lineTo(30, 64); g.moveTo(98, 64); g.lineTo(124, 64); g.stroke();
  return texDe(c);
}
function texRond(doux) { const [c, g] = toile(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(doux ? 0.5 : 0.75, "rgba(0,0,0,0.8)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

/* crabe (joueur éliminé qui tourne autour de l'arène) : corps teinté à la couleur du joueur, yeux et pinces fixes */
function geoCrabe() {
  const corps = new THREE.SphereGeometry(0.3, 12, 8).scale(1.25, 0.55, 0.9).translate(0, 0.2, 0);
  const pattes = [];
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) pattes.push(new THREE.CylinderGeometry(0.03, 0.025, 0.32, 4).rotateZ(sx * 1.0).translate(sx * 0.38, 0.12, -0.15 + k * 0.15));
  for (const sx of [-1, 1]) { pattes.push(new THREE.SphereGeometry(0.12, 8, 6).scale(1, 0.7, 1.3).translate(sx * 0.42, 0.26, 0.28)); pattes.push(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 4).rotateX(1.2).translate(sx * 0.3, 0.24, 0.18)); }
  const l = [corps, ...pattes].map((g) => { const r = g.index ? g.toNonIndexed() : g; r.deleteAttribute("uv"); return r; });
  const g = new THREE.BufferGeometry(); const parts = l; let n = 0; parts.forEach((p) => (n += p.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  parts.forEach((p) => { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; });
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); return g;
}
function geoYeux() {
  const l = [];
  for (const sx of [-1, 1]) { l.push(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 4).translate(sx * 0.1, 0.36, 0.14)); l.push(new THREE.SphereGeometry(0.065, 8, 6).translate(sx * 0.1, 0.46, 0.14)); l.push(new THREE.SphereGeometry(0.035, 6, 4).translate(sx * 0.1, 0.47, 0.19)); }
  const cols = ["#f1e6d8", "#ffffff", "#111111"];
  const parts = l.map((g, k) => { const r = g.toNonIndexed(); r.deleteAttribute("uv"); const c = new THREE.Color(cols[k % 3]), n = r.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); r.setAttribute("color", new THREE.BufferAttribute(a, 3)); return r; });
  let n = 0; parts.forEach((p) => (n += p.attributes.position.count));
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  parts.forEach((p) => { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; });
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}

export function creerRendu(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  try { // rendu logiciel (Chrome sans interface des tests, PC sans carte graphique) : on réduit la définition pour garder la cadence
    const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!PARAM.has("hd") && /swiftshader|llvmpipe|software/i.test(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "")) renderer.setPixelRatio(0.6);
  } catch (e) { /* */ }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.setClearColor("#2a9fd0");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.5, 400);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; renderer.shadowMap.autoUpdate = false; // ombres du décor, recalculées et adoucies seulement quand il change (une seule lecture par pixel)
  const hemi = new THREE.HemisphereLight("#fffaf0", "#b49a6a", 1.75); hemi.layers.enableAll(); scene.add(hemi);
  const soleil = new THREE.DirectionalLight("#fff1d0", 1.7); soleil.layers.enableAll(); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 3; soleil.shadow.blurSamples = 8; soleil.shadow.bias = -0.002; scene.add(soleil, soleil.target);
  function eclairer(L) { // la lumière du lieu : soleil bas venant de la gauche, ombres courtes vers la droite
    hemi.color.set(L.ciel); hemi.groundColor.set(L.sol); hemi.intensity = L.force; soleil.color.set(L.soleil); soleil.intensity = L.soleilF;
    soleil.target.position.set(W / 2, 0, H / 2); soleil.position.set(W / 2 - 13, 22, H / 2 + 9); soleil.target.updateMatrixWorld();
    const c = soleil.shadow.camera, r = Math.hypot(W, H) / 2 + 1; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 60; c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true;
  }
  // voile sombre plein écran (« c'est moi ») : l'arène est dessinée, puis le voile, puis les personnages par-dessus
  const voile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { a: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform float a; void main(){ gl_FragColor = vec4(0.02, 0.03, 0.08, a); }"
  }));
  const sceneVoile = new THREE.Scene(); sceneVoile.add(voile); voile.frustumCulled = false;
  const fx = creerEffets(scene, ARENE);

  let monde = null, decor = null, lieu = null, sigBlocs = 0, infos = [], P = [], W = 1, H = 1, t = 0, tManche = 0, voileA = 0;
  let centre = new THREE.Vector3(), camBase = new THREE.Vector3(), camPos = new THREE.Vector3(), camCible = new THREE.Vector3(), flashJ = new Map();
  let relances = 0, seuilLent = 24; const DEF = renderer.getPixelRatio();
  // durée normale d'une image sur cet écran (télé à 50 ou 30 Hz) : la qualité ne baisse que si on la dépasse nettement
  (function mesurerCadence() { const d = []; let a = 0; const f = (n) => { if (a) d.push(n - a); a = n; if (d.length < 90) requestAnimationFrame(f); else { d.sort((x, y) => x - y); seuilLent = Math.max(24, Math.min(50, d[30] * 1.3)); } }; setTimeout(() => requestAnimationFrame(f), 1200); })();
  let niveau = 0, declasse = 0, lentT = 0, dureeImage = 16, dernierAppel = 0, finT = 0, gagnant = -1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), e3 = new THREE.Euler();
  const BLANC = new THREE.Color("#ffffff"), NOIR_BOMBE = new THREE.Color("#23233a"), BRULE = new THREE.Color("#4a3a2a");
  let I = {}; // InstancedMesh de la manche
  let murInit = null, murDyn = new Map(), bonusT = new Map(), bombeT = new Map(), crabeT = new Map(), lancerT = new Map();
  const surCalque = (o, c) => { o.layers.set(c); return o; };

  // zone de l'écran laissée libre par l'interface, en pixels : {g, d, h, b} = largeur prise à gauche, à droite, en haut, en bas.
  // jeu.js la mesure sur le vrai HUD (cadrage()) ; à défaut, des marges prudentes.
  let zone = null;
  function cadrer() { // l'arène la plus grande possible dans la zone libre, centrée dedans
    const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.clearViewOffset();
    const z = zone || { g: w * (infos.length > 12 ? 0.145 : 0.12), d: w * (infos.length > 12 ? 0.145 : 0.12), h: h * 0.1, b: h * 0.05 };
    const pad = 0.012; // petite respiration autour de l'arène
    const fx0 = -1 + 2 * z.g / w + pad, fx1 = 1 - 2 * z.d / w - pad, fy0 = -1 + 2 * z.b / h + pad, fy1 = 1 - 2 * z.h / h - pad;
    // ce qui doit rester visible : le sol de l'arène, la bordure basse de devant, et la tête des joueurs du dernier rang
    const pts = [[0, 1.9, -1.0], [W, 1.9, -1.0], [0, 0.35, H], [W, 0.35, H], [0, 0, H], [W, 0, H], [0, 0, -1.0], [W, 0, -1.0]].map(([x, y, zz]) => new THREE.Vector3(x, y, zz));
    const incl = THREE.MathUtils.degToRad(58);
    centre.set(W / 2, 0, H / 2 + 0.2);
    let d = 6, bb = null;
    for (let k = 0; k < 300; k++) {
      camBase.set(centre.x, Math.sin(incl) * d, centre.z + Math.cos(incl) * d);
      camera.position.copy(camBase); camera.lookAt(centre); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      bb = [Infinity, -Infinity, Infinity, -Infinity];
      for (const c of pts) { const p = c.clone().project(camera); bb[0] = Math.min(bb[0], p.x); bb[1] = Math.max(bb[1], p.x); bb[2] = Math.min(bb[2], p.y); bb[3] = Math.max(bb[3], p.y); }
      if (bb[1] - bb[0] <= fx1 - fx0 && bb[3] - bb[2] <= fy1 - fy0) break;
      d *= 1.015;
    }
    // décalage de l'image (sans bouger la caméra) pour centrer l'arène dans la zone libre, même si les marges sont inégales
    const dx = ((bb[0] + bb[1]) / 2 - (fx0 + fx1) / 2) * w / 2, dy = -((bb[2] + bb[3]) / 2 - (fy0 + fy1) / 2) * h / 2;
    camera.setViewOffset(w, h, dx, dy, w, h); camera.updateProjectionMatrix();
    camPos.copy(camBase); camCible.copy(centre);
  }
  function cadrage(z) { zone = z; if (monde) cadrer(); }
  addEventListener("resize", () => { if (monde) cadrer(); });

  function liberer() {
    if (!monde) return;
    P.forEach((p) => { if (p.rig) libererModele(p.rig); });
    scene.remove(monde);
    monde.traverse((o) => {
      if (o.geometry && !o.geometry.userData.partage) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => { if (m.userData.partage) return; if (m.map && !m.map.userData.partage) m.map.dispose(); m.dispose(); });
    });
    if (decor) decor.dispose();
    monde = null; decor = null; lieu = null;
  }

  function nouvelleManche(s, inf) {
    liberer(); fx.vider();
    monde = new THREE.Group(); scene.add(monde); infos = inf; W = s.W; H = s.H; flashJ.clear(); tManche = 0; finT = 0; gagnant = -1;
    murDyn = new Map(); bonusT = new Map(); bombeT = new Map(); crabeT = new Map(); lancerT = new Map();
    murInit = Uint8Array.from(s.cases, (c) => (c === MUR ? 1 : 0));
    decor = construireDecor(s, ARENE); monde.add(decor.groupe); eclairer(decor.lumiere); sigBlocs = 0;
    lieu = creerLieu({ s, decor, monde, fx, calque: ARENE, calquePersos: PERSOS });
    const n = W * H, ajoute = (o, c = ARENE, ordre) => { surCalque(o, c); if (ordre != null) o.renderOrder = ordre; o.frustumCulled = false; monde.add(o); return o; };
    // bombes : corps, bande à la couleur du poseur, mèche
    const nbB = 420;
    I.bombe = ajoute(new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshLambertMaterial({ color: "#ffffff" }), nbB));
    I.bande = ajoute(new THREE.InstancedMesh(new THREE.TorusGeometry(0.315, 0.07, 6, 20).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: "#ffffff" }), nbB));
    I.meche = ajoute(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8).translate(0, 0.36, 0).toNonIndexed().clone(), new THREE.MeshLambertMaterial({ color: "#c9b48a" }), nbB));
    // cases menacées, alertes de chute, cibles des crabes
    const plan = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    I.danger = ajoute(new THREE.InstancedMesh(plan(), new THREE.MeshBasicMaterial({ map: texDanger(), transparent: true, depthWrite: false }), n), ARENE, 2);
    I.alerte = ajoute(new THREE.InstancedMesh(plan(), new THREE.MeshBasicMaterial({ map: texAlerte(), transparent: true, depthWrite: false }), n), ARENE, 3);
    I.cible = ajoute(new THREE.InstancedMesh(plan(), new THREE.MeshBasicMaterial({ map: texCible(), transparent: true, depthWrite: false }), 64), ARENE, 3);
    // bonus : une InstancedMesh par sorte (icône lisible), tournée vers la caméra
    const tb = texturesBonus();
    I.bonus = tb.map((tx) => ajoute(new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.3 }), n), ARENE, 4));
    // ombres (personnages, bombes, bonus), anneaux de couleur et ondes « c'est moi »
    const mo = new THREE.MeshBasicMaterial({ map: texRond(true), transparent: true, depthWrite: false, color: "#000", opacity: 0.32 });
    I.ombre = ajoute(new THREE.InstancedMesh(plan(), mo, n + 500), ARENE, 1);
    I.anneau = ajoute(new THREE.InstancedMesh(new THREE.RingGeometry(0.33, 0.49, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, depthWrite: false }), 40), PERSOS, 5);
    // socle sombre sous chaque joueur : sa couleur et ses pieds se détachent sur tous les sols
    I.socle = ajoute(new THREE.InstancedMesh(new THREE.CircleGeometry(0.55, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#0c1326", transparent: true, opacity: 0.5, depthWrite: false }), 40), PERSOS, 4);
    I.onde = ajoute(new THREE.InstancedMesh(new THREE.RingGeometry(0.42, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 80), PERSOS, 6);
    // crabes
    I.crabe = ajoute(new THREE.InstancedMesh(geoCrabe(), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 40), PERSOS);
    I.yeux = ajoute(new THREE.InstancedMesh(geoYeux(), new THREE.MeshLambertMaterial({ vertexColors: true }), 40), PERSOS);
    [I.bombe, I.bande, I.meche, I.danger, I.alerte, I.cible, I.ombre, I.anneau, I.socle, I.onde, I.crabe, I.yeux, ...I.bonus].forEach((o) => { o.count = 0; });
    // un premier tour pour créer les couleurs d'instance
    for (const o of [I.bombe, I.bande, I.anneau, I.onde, I.crabe, ...decor.blocs, decor.chutes]) { o.setColorAt(0, BLANC); }
    // joueurs
    // un ralentissement passager ne doit pas priver toute la soirée des personnages 3D : on retente un cran au-dessus, trois fois
    if (declasse > 0 && relances < 3) { relances++; declasse--; if (DEF >= 1) renderer.setPixelRatio(1); }
    niveau = LOD_FORCE ?? Math.max(niveauPour(s.joueurs.length), declasse);
    P = s.joueurs.map((p, i) => creerPerso(i, infos[i] || { couleur: "#fff", numero: i + 1, forme: "rond", nom: "?" }, p));
    cadrer();
  }

  function creerPerso(i, info) {
    const g = new THREE.Group(), corps = new THREE.Group(); g.add(corps); surCalque(g, PERSOS); monde.add(g);
    const tete = new THREE.Sprite(new THREE.SpriteMaterial({ map: texPastille(info), depthTest: false, transparent: true }));
    tete.scale.set(0.82, 0.82, 1); tete.renderOrder = 40; surCalque(tete, PERSOS); g.add(tete);
    const tn = texNom(info.nom || "", info.couleur), nom = new THREE.Sprite(new THREE.SpriteMaterial({ map: tn, depthTest: false, transparent: true }));
    nom.scale.set(2.5, 2.5 * 96 / 512, 1); nom.renderOrder = 41; surCalque(nom, PERSOS); nom.visible = false; g.add(nom);
    const Pj = { i, info, g, corps, tete, nom, rig: null, sprite: null, niv: -1, yaw: -Math.PI / 2, marche: 0, phase: 0, ev: null, mort: null, px: null, pz: null, immobile: 9, sautT: 0, crabe: null };
    appliquerNiveau(Pj, niveau);
    return Pj;
  }
  function spriteDe(Pj) {
    if (!Pj.sprite) {
      Pj.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texCarte(Pj.info), transparent: true, alphaTest: 0.2 }));
      Pj.sprite.center.set(0.5, 0); Pj.sprite.scale.set(1.15, 1.53, 1); surCalque(Pj.sprite, PERSOS); Pj.g.add(Pj.sprite);
    }
    return Pj.sprite;
  }
  function appliquerNiveau(Pj, niv) {
    if (Pj.niv === niv) return;
    Pj.niv = niv;
    const avecModele = niv < 2 && aUnModele(Pj.info.char);
    if (!avecModele) { if (Pj.rig) { Pj.corps.remove(Pj.rig.root); libererModele(Pj.rig); Pj.rig = null; } spriteDe(Pj).visible = true; return; }
    if (!Pj.rig) spriteDe(Pj).visible = true; // le portrait sert le temps du chargement
    const jeton = (Pj.jeton = {}), mondeAlors = monde;
    creerModele(Pj.info.char, niv).then((rig) => {
      if (!rig || Pj.jeton !== jeton || monde !== mondeAlors) { if (rig) libererModele(rig); return; }
      if (Pj.rig) { Pj.corps.remove(Pj.rig.root); libererModele(Pj.rig); }
      Pj.rig = rig; const e = HAUTEUR_PERSO / rig.hauteur;
      rig.root.scale.setScalar(e); rig.root.position.y = rig.piedY * e;
      rig.root.traverse((o) => surCalque(o, PERSOS)); Pj.corps.add(rig.root);
      if (Pj.sprite) Pj.sprite.visible = false;
    });
  }

  /* ---------- dessin d'une image ---------- */
  function dessiner(s, prec, alpha, dt) {
    if (!monde) return;
    const maintenant = performance.now();
    if (dernierAppel) dureeImage += (Math.min(100, maintenant - dernierAppel) - dureeImage) * 0.05;
    dernierAppel = maintenant;
    t += dt; tManche += dt;
    renderer.info.reset();
    autoNiveau(dt, s);
    nOmbre = 0; nOnde = 0;
    decor.maj(t, dt); lieu.maj(s, t, dt);
    dessinerBlocs(s);
    dessinerBombes(s);
    dessinerBonus(s);
    dessinerChutes(s);
    const vivants = s.joueurs.filter((p) => p.vivant).length;
    dessinerPersos(s, prec, alpha, dt, vivants);
    dessinerCrabes(s, dt);
    I.ombre.count = nOmbre; I.ombre.instanceMatrix.needsUpdate = true;
    // caméra : cadrage général, ou gros plan sur le vainqueur à la fin de la manche
    if (s.phase === "fin") finT += dt; else finT = 0;
    const g = s.phase === "fin" && s.gagnant != null && s.gagnant >= 0 ? P[s.gagnant] : null;
    if (g && finT > 0.6) {
      const k = lisse((finT - 0.6) / 1.4), gp = g.g.position;
      v.set(gp.x + 1.6, 0.8, gp.z); camCible.lerpVectors(centre, v, k);
      sc.set(gp.x + 1.6, 5.4, gp.z + 8.4); camPos.lerpVectors(camBase, sc, k);
      if (Math.floor((finT - dt) * 1.4) !== Math.floor(finT * 1.4)) fx.confettis(gp.x, 2.6, gp.z, 26);
    } else { camPos.copy(camBase); camCible.copy(centre); }
    const sec = fx.maj(dt, t, camera, renderer.domElement.clientHeight || innerHeight);
    camera.position.set(camPos.x + sec.x, camPos.y, camPos.z + sec.z); camera.lookAt(camCible.x + sec.x * 0.5, camCible.y, camCible.z + sec.z * 0.5);
    // « c'est moi » : pendant le compte à rebours, l'arène s'assombrit sauf les personnages
    voileA += ((s.phase === "decompte" ? 0.55 : 0) - voileA) * Math.min(1, dt * 5);
    renderer.clear();
    if (voileA > 0.01) {
      voile.material.uniforms.a.value = voileA;
      camera.layers.set(ARENE); renderer.render(scene, camera);
      renderer.render(sceneVoile, camera);
      camera.layers.set(PERSOS); renderer.render(scene, camera);
    } else { camera.layers.enableAll(); renderer.render(scene, camera); }
  }

  function autoNiveau(dt, s) { // déclassement automatique si l'image dépasse seuilLent (24 ms, davantage sur un écran à 30 Hz) en moyenne
    if (LOD_FORCE != null || !AUTO || tManche < 4 || document.hidden) { lentT = 0; return; }
    const def = renderer.getPixelRatio();
    if (dureeImage > seuilLent && (niveau < 2 || def > 0.75)) lentT += dt; else lentT = Math.max(0, lentT - dt);
    if (lentT > 2.5 && (def > 1 || niveau === 2)) { lentT = 0; renderer.setPixelRatio(def > 1 ? 1 : 0.75); cadrer(); } // d'abord la définition, puis le détail
    else if (lentT > 2.5) { lentT = 0; niveau++; declasse = niveau; P.forEach((Pj) => appliquerNiveau(Pj, niveau)); console.info("Villers Boum : niveau de détail abaissé à", niveau, "(image ≈ " + dureeImage.toFixed(1) + " ms)"); }
  }

  function dessinerBlocs(s) {
    const B = decor.blocs, nb = [0, 0, 0]; let sig = 0;
    for (let i = 0; i < W * H; i++) if (s.cases[i] === BLOC) {
      const va = varianteBloc(i, decor.lieu), o = B[va], br = s.brule[i] > 0 ? s.brule[i] / R.FLAMME : 1; sig += i * 31 + 7;
      const k = br < 1 ? 0.25 + 0.75 * br : 1, tr = br < 1 ? Math.sin(t * 60 + i) * 0.04 : 0;
      m4.compose(v.set(i % W + 0.5 + tr, 0, Math.floor(i / W) + 0.5), q.setFromAxisAngle(sc.set(0, 1, 0), va ? (i % 4) * 0.4 : (i % 4) * (Math.PI / 2)), sc.set(k, k * (br < 1 ? 1.15 - 0.15 * br : 1), k));
      o.setMatrixAt(nb[va], m4); o.setColorAt(nb[va]++, br < 1 ? col.copy(BLANC).lerp(BRULE, 1 - br) : BLANC);
    }
    for (const e of s.eboulis || []) if (e.t < 0.45) { // rocher qui tombe : le même dessin que le bloc qu'il laissera
      const i = e.y * W + e.x, va = varianteBloc(i, decor.lieu); m4.compose(v.set(e.x + 0.5, 11 * (e.t / 0.45) ** 1.6, e.y + 0.5), q.setFromEuler(e3.set(e.t * 9, i, e.t * 6)), sc.setScalar(1)); B[va].setMatrixAt(nb[va], m4); B[va].setColorAt(nb[va]++, BLANC);
    }
    if (sig !== sigBlocs) { sigBlocs = sig; renderer.shadowMap.needsUpdate = true; }
    B.forEach((o, k) => { o.count = nb[k]; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; });
  }

  function dessinerBombes(s) {
    let n = 0, nd = 0, nc = 0;
    const vues = new Set();
    for (const b of s.bombes) {
      const x = b.px != null ? b.px : b.x + 0.5, z = b.py != null ? b.py : b.y + 0.5;
      if (!bombeT.has(b.id)) bombeT.set(b.id, t); vues.add(b.id);
      const age = t - bombeT.get(b.id), meche = b.meche ?? R.MECHE, urg = 1 - Math.max(0, Math.min(1, meche / R.MECHE));
      const puls = 1 + (0.06 + 0.1 * urg) * Math.sin(t * (7 + 34 * urg * urg)), ecrase = age < 0.22 ? 1 - 0.35 * Math.sin((age / 0.22) * Math.PI) : 1;
      const glisse = b.px != null ? Math.sin(t * 30) * 0.05 : 0;
      poserBombe(n, x, 0.34 * ecrase, z, puls, ecrase, glisse, b.par, meche < 0.5 && Math.floor(t * 14) % 2);
      ombre(x, z, 0.75);
      // étincelle de la mèche
      if (Math.random() < 0.5 + urg) fx.emettre({ x: x + (Math.random() - 0.5) * 0.06, y: 0.34 * ecrase + 0.42 * puls, z: z + 0.02, vx: (Math.random() - 0.5) * 1.2, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 1.2, vie: 0.25, t0: 0.13, t1: 0.02, c0: "#fff6b0", c1: "#ff7a1a", a0: 0, e0: 1.4, grav: 3 });
      n++;
      // cases menacées (les dernières secondes de la mèche)
      if (meche < 1.0) nd = marquerDanger(s, b, 1 - meche, nd);
    }
    for (const id of bombeT.keys()) if (!vues.has(id)) bombeT.delete(id);
    // bombes lancées par les crabes : arc parabolique + cible au sol
    for (const l of s.lances || []) {
      const d = l.duree || 1, p = Math.max(0, Math.min(1, 1 - (l.t ?? 0) / d));
      const x1 = Number.isInteger(l.x) ? l.x + 0.5 : l.x, z1 = Number.isInteger(l.y) ? l.y + 0.5 : l.y;
      const x = l.x0 + (x1 - l.x0) * p, z = l.y0 + (z1 - l.y0) * p, y = 0.34 + 3.2 * 4 * p * (1 - p) + (1 - p) * 0.3;
      poserBombe(n++, x, y, z, 1, 1, p * 12, l.par, false);
      ombre(x, z, 0.6 * (0.5 + 0.5 * p));
      const k = 0.7 + 0.25 * Math.sin(t * 14);
      m4.compose(v.set(x1, 0.03, z1), q.setFromAxisAngle(sc.set(0, 1, 0), t * 2), sc.set(k, 1, k)); I.cible.setMatrixAt(nc++, m4);
    }
    for (const o of [I.bombe, I.bande, I.meche]) { o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    I.danger.count = nd; I.danger.instanceMatrix.needsUpdate = true;
    I.cible.count = nc; I.cible.instanceMatrix.needsUpdate = true;
  }
  function poserBombe(n, x, y, z, puls, ecrase, rot, par, flash) {
    q.setFromEuler(e3.set(rot * 0.3, 0, rot));
    m4.compose(v.set(x, y, z), q, sc.set(puls, puls * ecrase, puls)); I.bombe.setMatrixAt(n, m4); I.bande.setMatrixAt(n, m4); I.meche.setMatrixAt(n, m4);
    I.bombe.setColorAt(n, flash ? BLANC : NOIR_BOMBE);
    I.bande.setColorAt(n, flash ? BLANC : col.set((infos[par] || {}).couleur || "#ffffff"));
  }
  const dejaDanger = new Set();
  function marquerDanger(s, b, u, nd) {
    if (nd === 0) dejaDanger.clear();
    const portee = b.portee || 2, k = 0.55 + 0.4 * lisse(u) + 0.05 * Math.sin(t * 20);
    const marque = (x, y) => { const i = y * W + x; if (dejaDanger.has(i)) return; dejaDanger.add(i); m4.compose(v.set(x + 0.5, 0.015, y + 0.5), q.identity(), sc.set(k, 1, k)); I.danger.setMatrixAt(nd++, m4); };
    marque(b.x, b.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let j = 1; j <= portee; j++) {
      const x = b.x + dx * j, y = b.y + dy * j; if (x < 0 || y < 0 || x >= W || y >= H) break;
      const c = s.cases[y * W + x]; if (c === MUR) break; marque(x, y); if (c === BLOC) break;
    }
    return nd;
  }

  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -THREE.MathUtils.degToRad(50));
  function dessinerBonus(s) {
    const nb = new Array(SORTES_BONUS.length).fill(0);
    for (let i = 0; i < W * H; i++) {
      const k = s.bonus[i]; if (k == null || k < 0) { if (bonusT.has(i)) bonusT.delete(i); continue; }
      if (!bonusT.has(i)) bonusT.set(i, t);
      const age = t - bonusT.get(i), x = i % W + 0.5, z = Math.floor(i / W) + 0.5;
      const u = Math.min(1, age / 0.55), saut = age < 0.45 ? Math.sin((age / 0.45) * Math.PI) * 0.7 : 0;
      const el = u < 1 ? 1 + Math.sin(u * Math.PI * 2.5) * (1 - u) * 0.6 : 1, ech = Math.min(1, age / 0.12) * el;
      const flotte = 0.08 * Math.sin(t * 3 + i);
      q.copy(tilt).premultiply(new THREE.Quaternion().setFromAxisAngle(sc.set(0, 1, 0), Math.sin(t * 2 + i) * 0.25));
      m4.compose(v.set(x, 0.48 + saut + flotte, z), q, sc.setScalar(ech * (1 + 0.04 * Math.sin(t * 6 + i))));
      const o = I.bonus[k]; if (!o) continue; o.setMatrixAt(nb[k]++, m4);
      ombre(x, z, 0.62 - flotte);
    }
    I.bonus.forEach((o, k) => { o.count = nb[k]; o.instanceMatrix.needsUpdate = true; });
  }

  function dessinerChutes(s) {
    const ch = decor.chutes, dureeAlerte = R.ALERTE_CHUTE || 2;
    let n = 0, na = 0;
    for (const a of s.alertes || []) {
      const u = 1 - Math.max(0, Math.min(1, a.t / dureeAlerte)), k = 0.35 + 0.7 * lisse(u) + 0.04 * Math.sin(t * 16);
      m4.compose(v.set(a.x + 0.5, 0.02, a.y + 0.5), q.identity(), sc.set(k, 1, k)); I.alerte.setMatrixAt(na++, m4);
      if (a.t < 0.35) { const y = 11 * (a.t / 0.35) ** 2; m4.compose(v.set(a.x + 0.5, y, a.y + 0.5), q.identity(), sc.setScalar(1)); ch.setMatrixAt(n, m4); ch.setColorAt(n++, BLANC); }
    }
    for (const e of s.eboulis || []) { const u = 1 - Math.max(0, Math.min(1, e.t / e.duree)), k = 0.45 + 0.65 * lisse(u) + 0.05 * Math.sin(t * 16); m4.compose(v.set(e.x + 0.5, 0.02, e.y + 0.5), q.identity(), sc.set(k, 1, k)); I.alerte.setMatrixAt(na++, m4); }
    for (let i = 0; i < W * H; i++) if (s.cases[i] === MUR && murInit && !murInit[i]) {
      if (!murDyn.has(i)) { murDyn.set(i, t); renderer.shadowMap.needsUpdate = true; }
      const age = t - murDyn.get(i), ecr = age < 0.25 ? 1 - 0.25 * Math.sin((age / 0.25) * Math.PI) : 1;
      m4.compose(v.set(i % W + 0.5, 0, Math.floor(i / W) + 0.5), q.identity(), sc.set(2 - ecr, ecr, 2 - ecr)); ch.setMatrixAt(n, m4); ch.setColorAt(n++, BLANC);
    }
    ch.count = n; ch.instanceMatrix.needsUpdate = true; if (ch.instanceColor) ch.instanceColor.needsUpdate = true;
    I.alerte.count = na; I.alerte.instanceMatrix.needsUpdate = true;
  }

  let nOmbre = 0;
  function ombre(x, z, k) { m4.compose(v.set(x, 0.012, z), q.identity(), sc.set(k, 1, k)); I.ombre.setMatrixAt(nOmbre++, m4); }

  function dessinerPersos(s, prec, alpha, dt, vivants) {
    let na = 0; const abrites = [], roi = s.couronne ? s.couronne.porteur : -1;
    const decompte = s.phase === "decompte";
    s.joueurs.forEach((p, i) => {
      const Pj = P[i]; if (!Pj) return;
      const av = prec[i], a = av && Math.abs(av[0] - p.x) + Math.abs(av[1] - p.y) < 1.5 ? av : [p.x, p.y], x = a[0] + (p.x - a[0]) * alpha, z = a[1] + (p.y - a[1]) * alpha;
      // vitesse et orientation tirées du mouvement affiché
      if (Pj.px == null) { Pj.px = x; Pj.pz = z; }
      const dx = x - Pj.px, dz = z - Pj.pz, vit = dt > 0 ? Math.hypot(dx, dz) / dt : 0; Pj.px = x; Pj.pz = z;
      const enMarche = p.vivant && vit > 0.4;
      Pj.marche += ((enMarche ? Math.min(1, vit / 3.2) : 0) - Pj.marche) * Math.min(1, dt * 12);
      Pj.phase += dt * vit * 5.4;
      if (enMarche) { Pj.immobile = 0; Pj.yaw = angleVers(Pj.yaw, Math.atan2(-dz, dx), Math.min(1, dt * 16)); }
      else { Pj.immobile += dt; if (Pj.immobile > 0.7) Pj.yaw = angleVers(Pj.yaw, -Math.PI / 2, Math.min(1, dt * 3)); }
      if (Pj.ev) { Pj.ev.age += dt; if (Pj.ev.age > 1.5) Pj.ev = null; }
      const gagne = s.phase === "fin" && (s.equipeGagnante != null ? p.equipe === s.equipeGagnante && p.vivant : s.gagnant === i);
      // mort façon dessin animé : tourne sur place (étoiles), éjecté en tournoyant, puis « pouf »
      let y = 0, rotX = 0, rotY = 0, ech = 1, visible = true, spin = false;
      if (p.vivant && Pj.mort) { Pj.mort = null; Pj.mx = Pj.mz = null; Pj.px = x; Pj.pz = z; } // mode couronne : il revient en jeu
      if (!p.vivant) {
        if (!Pj.mort) Pj.mort = { t: 9, vx: 0, vz: 0, pouf: true };
        const m = Pj.mort; m.t += dt; spin = true;
        if (m.t < 0.5) { y = Math.abs(Math.sin(m.t * 12)) * 0.08; }
        else if (m.t < 1.25) { const u = m.t - 0.5; y = 7 * u - 6 * u * u; rotY = u * 22; rotX = u * 6; ech = 1 - 0.3 * u; Pj.mx = x + m.vx * u; Pj.mz = z + m.vz * u; }
        else { visible = false; if (!m.pouf) { m.pouf = true; fx.pouf(Pj.mx ?? x, 2.5, Pj.mz ?? z, Pj.info.couleur); } }
      }
      const X = !p.vivant && Pj.mort && Pj.mort.t >= 0.5 && Pj.mx != null ? Pj.mx : x, Z = !p.vivant && Pj.mort && Pj.mort.t >= 0.5 && Pj.mz != null ? Pj.mz : z;
      Pj.g.position.set(X, y, Z);
      const clignote = p.vivant && p.invincible > 0 && Math.floor(t * 12) % 2;
      Pj.corps.visible = visible && !clignote;
      Pj.corps.rotation.set(rotX, Pj.yaw + rotY, 0); Pj.corps.scale.setScalar(ech);
      if (Pj.rig) poserDebout(Pj.rig, { marche: Pj.marche, phaseMarche: Pj.phase, ev: Pj.ev, spin, win: gagne, wave: decompte, dort: p.absent }, dt);
      else if (Pj.sprite) { // portrait : sautille en marchant, s'écrase en posant une bombe
        const sp = Pj.sprite, rebond = Math.abs(Math.sin(Pj.phase)) * 0.12 * Pj.marche + (gagne ? Math.abs(Math.sin(t * 7)) * 0.3 : 0);
        const pose = Pj.ev && Pj.ev.nom === "pose" && Pj.ev.age < 0.3 ? Math.sin((Pj.ev.age / 0.3) * Math.PI) : 0;
        sp.position.y = rebond; sp.scale.set(1.15 * (1 + 0.2 * pose), 1.53 * (1 - 0.25 * pose), 1);
        sp.material.rotation = spin ? Pj.mort.t * 14 : Math.sin(Pj.phase) * 0.12 * Pj.marche;
        sp.visible = visible && !clignote;
      }
      // pastille portrait + numéro au-dessus de la tête, nom complet s'il reste 8 joueurs ou moins
      // (la carte des portraits porte déjà le visage et le numéro : pas de pastille en plus)
      const hTete = HAUTEUR_PERSO + 0.5;
      Pj.tete.visible = p.vivant && !!Pj.rig && !(Pj.mort && Pj.mort.t > 0.5) && !(gagne && finT > 0.6); // gros plan final : rien devant le visage
      Pj.tete.position.set(0, hTete, 0); Pj.tete.scale.setScalar(0.82);
      Pj.nom.visible = p.vivant && vivants <= 8 && !(gagne && finT > 0.6);
      if (Pj.rig) { Pj.nom.center.set(0.5, 0.5); Pj.nom.position.y = hTete + 0.56 + (roi === i ? 1.1 : 0); }
      else { Pj.nom.center.set(0.5, roi === i ? -4.4 : -3.1); Pj.nom.position.y = 0; } // carte à plat : le nom se place au-dessus d'elle, à l'écran
      if (roi === i && p.vivant) lieu.couronne(x, Pj.rig ? hTete + 0.42 : 2.5, z, false, t);
      if (p.vivant && p.pouvoirs.bouclier) abrites.push([x, z]);
      // anneau au sol, pulsant pendant « c'est moi »
      if (p.vivant) {
        const f = flashJ.get(i) || 0;
        if (f > 0) flashJ.set(i, f - dt);
        const pul = f > 0 || decompte ? 1.15 + 0.35 * Math.abs(Math.sin(t * 5 + i)) : 1;
        m4.compose(v.set(x, 0.018, z), q.identity(), sc.set(pul, 1, pul)); I.socle.setMatrixAt(na, m4); m4.compose(v.set(x, 0.022, z), q.identity(), sc.set(pul, 1, pul)); I.anneau.setMatrixAt(na, m4); I.anneau.setColorAt(na++, col.set(Pj.info.couleur));
        if ((f > 0 || decompte) && nOnde < 78) { // ondes qui s'élargissent
          for (let w = 0; w < 2; w++) { const u = ((t * 0.9 + w * 0.5 + i * 0.13) % 1); m4.compose(v.set(x, 0.03, z), q.identity(), sc.set(1 + u * 2.2, 1, 1 + u * 2.2)); I.onde.setMatrixAt(nOnde, m4); I.onde.setColorAt(nOnde++, col.set(Pj.info.couleur).multiplyScalar(1 - u)); }
        }
        ombre(x, z, 0.9);
      } else if (Pj.mort && Pj.mort.t < 1.25) ombre(X, Z, Math.max(0.2, 0.9 - y * 0.2));
    });
    if (s.couronne && roi < 0) lieu.couronne(s.couronne.x + 0.5, 0, s.couronne.y + 0.5, true, t);
    lieu.bulles(abrites, t);
    I.socle.count = na; I.socle.instanceMatrix.needsUpdate = true;
    I.anneau.count = na; I.anneau.instanceMatrix.needsUpdate = true; if (I.anneau.instanceColor) I.anneau.instanceColor.needsUpdate = true;
    I.onde.count = nOnde; I.onde.instanceMatrix.needsUpdate = true; if (I.onde.instanceColor) I.onde.instanceColor.needsUpdate = true;
  }
  let nOnde = 0;

  function dessinerCrabes(s, dt) {
    let n = 0;
    s.joueurs.forEach((p, i) => {
      const Pj = P[i]; if (!Pj) return;
      const cr = p.crabe;
      if (!cr || p.vivant || (Pj.mort && Pj.mort.t < 1.3)) { if (Pj.crabe) Pj.crabe = null; return; }
      if (!Pj.crabe) { Pj.crabe = { t0: t, px: cr.x, pz: cr.y, yaw: 0, marche: 0 }; fx.pouf(cr.x, 0.4, cr.y, Pj.info.couleur); }
      const C = Pj.crabe, age = t - C.t0, dx = cr.x - C.px, dz = cr.y - C.pz, vit = dt > 0 ? Math.hypot(dx, dz) / dt : 0; C.px = cr.x; C.pz = cr.y;
      C.marche += ((vit > 0.2 ? 1 : 0) - C.marche) * Math.min(1, dt * 10);
      // le crabe regarde vers l'intérieur de l'arène et se déplace de côté
      const yaw = cr.y < 1 ? 0 : cr.y > H - 1 ? Math.PI : cr.x < 1 ? Math.PI / 2 : -Math.PI / 2; // la géométrie regarde vers +z
      C.yaw = angleVers(C.yaw, yaw, Math.min(1, dt * 8));
      const lt = lancerT.get(i), lance = lt != null && t - lt < 0.4 ? Math.sin(((t - lt) / 0.4) * Math.PI) : 0;
      const pop = Math.min(1, age / 0.3), ech = (pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.4 : 1) * 1.45;
      // perché sur le mur qu'il longe : toit des cabines au fond, palissades sur les côtés, dune devant
      const sol = cr.y < 1 ? 1.02 : cr.y > H - 1 ? 0.18 : 0.6;
      const pret = cr.recharge != null && cr.recharge <= 0 ? 0.04 * Math.abs(Math.sin(t * 8)) : 0;
      m4.compose(v.set(cr.x, sol + Math.abs(Math.sin(t * 18)) * 0.05 * C.marche + lance * 0.15 + pret, cr.y), q.setFromEuler(e3.set(-lance * 0.4, C.yaw, Math.sin(t * 18) * 0.12 * C.marche)), sc.set(ech, ech * (1 - lance * 0.2), ech));
      I.crabe.setMatrixAt(n, m4); I.yeux.setMatrixAt(n, m4); I.crabe.setColorAt(n++, col.set(Pj.info.couleur));
      ombre(cr.x, cr.y, 0.85);
      // sa pastille, plus petite, au-dessus de lui
      Pj.tete.visible = true; Pj.tete.position.set(0, sol + 1.0, 0); Pj.tete.scale.setScalar(0.6);
      Pj.g.position.set(cr.x, 0, cr.y); Pj.corps.visible = false; if (Pj.sprite) Pj.sprite.visible = false; Pj.nom.visible = false;
    });
    I.crabe.count = n; I.yeux.count = n;
    for (const o of [I.crabe, I.yeux]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }

  /* ---------- événements de la simulation ---------- */
  function evenements(evts) {
    if (!monde) return;
    for (const e of evts) {
      const Pj = (k) => (k != null && k >= 0 ? P[k] : null);
      lieu.evenement(e, t, infos);
      switch (e.type) {
        case "explosion": fx.explosion(e); break;
        case "mort": {
          const v0 = Pj(e.qui); if (v0) { const a = Math.random() * Math.PI * 2; v0.mort = { t: 0, vx: Math.cos(a) * 0.8, vz: 0.6 + Math.random() * 0.6, pouf: false }; v0.mx = v0.mz = null;
            fx.etoiles(v0.g.position.x, 1.0, v0.g.position.z, 9); }
          const k = Pj(e.par); if (k && e.par !== e.qui) k.ev = { nom: "joie", age: 0 };
          fx.arretSurImage(); fx.flash(0.42, "#ffffff"); fx.secousse(0.5);
          break;
        }
        case "pose": { const k = Pj(e.par); if (k) k.ev = { nom: "pose", age: 0 }; fx.poussiere(e.x + 0.5, e.y + 0.5, 6, decor.poussiere, 0.25); break; }
        case "pousse": { const k = Pj(e.par ?? e.qui); if (k) k.ev = { nom: "pousse", age: 0 }; if (e.x != null) fx.poussiere(e.x + 0.5, e.y + 0.5, 8); break; }
        case "arret": if (e.x != null) fx.poussiere(e.x + 0.5, e.y + 0.5, 5, decor.poussiere, 0.2); break;
        case "bloc": {
          const va = varianteBloc(e.y * W + e.x, decor.lieu);
          fx.debris(e.x + 0.5, e.y + 0.5, decor.debris[va], 12); fx.poussiere(e.x + 0.5, e.y + 0.5, 6);
          break;
        }
        case "bonus": {
          const k = SORTES_BONUS[e.sorte], c = (BONUS_DEF[k] || BONUS_DEF.portee).fond;
          for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2; fx.emettre({ x: e.x + 0.5, y: 0.5, z: e.y + 0.5, vx: Math.cos(a) * 1.8, vy: 1.5 + Math.random(), vz: Math.sin(a) * 1.8, vie: 0.5, t0: 0.16, t1: 0.03, c0: "#ffffff", c1: c, a0: 0, e0: 1.3, frein: 3 }); }
          bonusT.delete(e.y * W + e.x);
          break;
        }
        case "bonusDetruit": fx.fumee(e.x + 0.5, e.y + 0.5, 4, 0.4); break;
        case "partez": fx.flash(0.25, "#fff6c0"); break;
        case "crabe": break;
        case "lancer": lancerT.set(e.par, t); break;
        case "atterrissage": fx.poussiere(e.x + 0.5, e.y + 0.5, 10); fx.secousse(0.08); break;
        case "chute": fx.poussiere(e.x + 0.5, e.y + 0.5, 12, decor.poussiere, 0.45); fx.debris(e.x + 0.5, e.y + 0.5, ["#8e8577", "#b0a697"], 5, 0.2); fx.secousse(0.14); break;
        case "eboulis": fx.poussiere(e.x + 0.5, e.y + 0.5, 14, decor.poussiere, 0.45); fx.debris(e.x + 0.5, e.y + 0.5, decor.debris[0], e.bloc ? 6 : 14, 0.3); fx.secousse(0.18); break;
        case "bouclier": fx.etoiles(e.x + 0.5, 1, e.y + 0.5, 16); fx.flash(0.15, "#9ff5df"); break;
        case "couronne": { const k = Pj(e.qui); if (k) k.ev = { nom: "joie", age: 0 }; fx.etoiles(e.x + 0.5, 2.2, e.y + 0.5, 14); break; }
        case "couronneTombe": fx.etoiles(e.x + 0.5, 0.6, e.y + 0.5, 10); break;
        case "retour": fx.pouf(e.x + 0.5, 0.8, e.y + 0.5, (infos[e.qui] || {}).couleur); ouSuisJe(e.qui, 1.6); break;
        case "mortSubite": fx.flash(0.35, "#ff3355"); fx.secousse(0.3); annonce("MORT SUBITE !"); break;
        case "fin": break;
      }
    }
  }
  function annonce(txt) {
    const el = document.getElementById("annonce"); if (!el) return;
    el.textContent = txt; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  }
  /* joueur arrivé en cours de manche (dans l'arène ou directement en crabe) : on l'ajoute sans reconstruire la scène */
  function ajouterJoueur(i, info) {
    if (!monde) return;
    infos[i] = info;
    if (P[i]) { const old = P[i]; if (old.rig) libererModele(old.rig); monde.remove(old.g); }
    P[i] = creerPerso(i, info || { couleur: "#fff", numero: i + 1, forme: "rond", nom: "?" });
    ouSuisJe(i, 2);
  }
  function ouSuisJe(i, duree = 1.2) { flashJ.set(i, duree); }
  function ecran(x, y) { v.set(x, 0, y).project(camera); const r = renderer.domElement.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; }
  function stats() { return { appels: renderer.info.render.calls, triangles: renderer.info.render.triangles, niveau, image: +dureeImage.toFixed(1), particules: fx.nbParticules }; }
  const api = { nouvelleManche, ajouterJoueur, cadrage, dessiner, evenements, ouSuisJe, ecran, renderer, scene, camera, gel: (dt) => fx.gel(dt), precharger: (c) => precharger(c), stats, effets: fx };
  if (typeof window !== "undefined") window.VBrendu = api; // accès console (mesures, tests)
  return api;
}
