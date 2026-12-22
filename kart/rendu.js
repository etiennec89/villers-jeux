/* Villers Kart : lumière, ciel, eau, sols, étincelles, supporters et baisse automatique de la qualité.
   Rien n'est chargé : textures et dégradés sont fabriqués ici.

   creerCiel()             dôme de ciel (dégradé, soleil ou lune, nuages qui défilent, étoiles) : .regler(def), suit la caméra
   ambiance(def)           soleil, couleurs et intensités propres à chaque circuit
   ombresPiste(T, soleil)  ombres douces de tout le circuit, calculées une seule fois par course (rien à payer à chaque image)
   eau(couleur, opt)       matière d'eau animée (vagues, reflet du ciel, éclats de soleil, écume), avec la brume
   enrichir(matiere, opt)  casse la répétition d'une texture de sol par de grandes taches de couleur
   texSol(genre, c1, c2)   herbe, sable, neige, roche ou pavé ; texRoute(def) : le revêtement, avec traces de pneus et rapiéçages
   Points                  étincelles, fumées et halos : un seul appel de dessin pour tous
   creerPublic(...)        supporters et fanions qui bougent dans la carte graphique
   Qualite                 surveille le temps d'image et réduit la définition si l'ordinateur ne suit pas */
import * as THREE from "./vendor/three.module.min.js";

const V3 = THREE.Vector3, col = (c) => new THREE.Color(c);
const glsl = (s) => s.replace(/[ \t]*(#include <\w+>)[ \t]*/g, "\n$1\n"); // Three.js veut chaque « #include » seul sur sa ligne
export const TEMPS = { value: 0 };                                       // horloge partagée par toutes les matières animées
const SOLEIL = { value: new V3(0.4, 0.7, 0.3) }, COUL_SOLEIL = { value: col("#ffffff") }, CIEL_BAS = { value: col("#cfeaff") }, CIEL_HAUT = { value: col("#5fb4ff") };

/* ---------- bruit répétable (rouge, vert : pente ; bleu : hauteur ; alpha : second bruit plus fin) ---------- */
let BRUIT = null;
export function texBruit() {
  if (BRUIT) return BRUIT;
  const n = 128, H = (pas, gr) => { let s = gr; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = Array.from({ length: pas * pas }, r), out = new Float32Array(n * n), li = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * pas, fy = y / n * pas, a = Math.floor(fx), b = Math.floor(fy), u = li(fx - a), v = li(fy - b), q = (i, j) => g[((j + pas) % pas) * pas + (i + pas) % pas];
      out[y * n + x] = (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; } return out; };
  const a = H(6, 11), b = H(13, 23), c = H(29, 37), d = H(61, 53), h = a.map((x, i) => x * 0.45 + b[i] * 0.28 + c[i] * 0.17 + d[i] * 0.1), f = c.map((x, i) => x * 0.55 + d[i] * 0.45);
  const D = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; D[i] = 128 + Math.max(-1, Math.min(1, (at(x - 1, y) - at(x + 1, y)) * 9)) * 127; D[i + 1] = 128 + Math.max(-1, Math.min(1, (at(x, y - 1) - at(x, y + 1)) * 9)) * 127; D[i + 2] = h[y * n + x] * 255; D[i + 3] = f[y * n + x] * 255; }
  BRUIT = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); BRUIT.wrapS = BRUIT.wrapT = THREE.RepeatWrapping; BRUIT.minFilter = THREE.LinearMipmapLinearFilter; BRUIT.magFilter = THREE.LinearFilter; BRUIT.generateMipmaps = true; BRUIT.anisotropy = 4; BRUIT.needsUpdate = true; BRUIT.userData = { keep: true };
  return BRUIT;
}

/* ---------- ambiance de chaque circuit ---------- */
const JOUR = { dir: [0.55, 0.62, 0.42], soleil: "#fff1d6", force: 2.5, ciel: "#cfe6ff", sol: "#8a8f78", fond: 1.15, nuages: 0.55, coulNuages: "#ffffff", etoiles: 0 };
const AMBIANCES = {
  plage: { dir: [0.6, 0.55, 0.3], soleil: "#fff0cf", force: 2.6, sol: "#d9c08a", nuages: 0.45 },
  falaises: { dir: [-0.5, 0.42, 0.6], soleil: "#ffe9c8", force: 2.3, ciel: "#bfd3e6", sol: "#6f8a5a", nuages: 0.85, coulNuages: "#e9eef4" },
  foret: { dir: [0.35, 0.72, -0.5], soleil: "#fff6c9", force: 2.4, ciel: "#cfeede", sol: "#4f7a3c", nuages: 0.4 },
  neige: { dir: [-0.6, 0.4, -0.35], soleil: "#fff2e2", force: 2.0, ciel: "#cfe0ff", sol: "#c9d6ea", fond: 1.3, nuages: 0.5 },
  desert: { dir: [0.7, 0.34, -0.35], soleil: "#ffd9a0", force: 2.7, ciel: "#ffe6c2", sol: "#c58c4d", fond: 1.0, nuages: 0.12, coulNuages: "#fff2dc" },
  ville: { dir: [-0.45, 0.6, 0.5], soleil: "#a9b9ff", force: 1.0, ciel: "#7a7fd0", sol: "#3a2f5a", fond: 1.15, nuages: 0.25, coulNuages: "#3a3576", etoiles: 1, lune: true },
  volcan: { dir: [0.5, 0.5, -0.5], soleil: "#ffb38a", force: 1.2, ciel: "#c06a50", sol: "#5a2416", fond: 1.15, nuages: 0.9, coulNuages: "#5b2018", etoiles: 0.15 },
  celeste: { dir: [0.3, 0.8, 0.45], soleil: "#d9ccff", force: 1.3, ciel: "#a58cff", sol: "#3b1b7a", fond: 1.3, nuages: 0.35, coulNuages: "#6a2fa0", etoiles: 1.6 },
  haras: { dir: [0.5, 0.6, 0.5], soleil: "#fff0d0", force: 2.5, sol: "#6c9a4c", nuages: 0.5 },
  port: { dir: [0.62, 0.5, 0.36], soleil: "#ffeccb", force: 2.4, ciel: "#d6efff", sol: "#d9bf98", fond: 1.2, nuages: 0.45 },
  chateau: { dir: [-0.55, 0.45, 0.45], soleil: "#ffe6bd", force: 2.5, sol: "#6f8a56", nuages: 0.6 },
  mont: { dir: [0.66, 0.3, 0.3], soleil: "#ffdcae", force: 2.5, ciel: "#d8e2ec", sol: "#b7a784", nuages: 0.7, coulNuages: "#fff4e4" }
};
export const ambiance = (def) => Object.assign({}, JOUR, AMBIANCES[def.id]);
export function eclairer(def, hemi, soleil) {
  const A = ambiance(def); SOLEIL.value.fromArray(A.dir).normalize(); COUL_SOLEIL.value.set(A.soleil); CIEL_BAS.value.set(def.fog); CIEL_HAUT.value.set(def.sky[0]);
  hemi.color.set(A.ciel); hemi.groundColor.set(A.sol); hemi.intensity = A.fond; soleil.color.set(A.soleil); soleil.intensity = A.force; soleil.position.copy(SOLEIL.value).multiplyScalar(160); return A;
}

/* ---------- ciel ---------- */
export function creerCiel() {
  const U = { haut: { value: col("#5fb4ff") }, milieu: { value: col("#d8f0ff") }, bas: CIEL_BAS, soleil: SOLEIL, coulSoleil: COUL_SOLEIL, coulNuages: { value: col("#ffffff") }, nuages: { value: 0.5 }, etoiles: { value: 0 }, lune: { value: 0 }, t: TEMPS, bruit: { value: texBruit() } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: glsl(`uniform vec3 haut, milieu, bas, soleil, coulSoleil, coulNuages; uniform float nuages, etoiles, lune, t; uniform sampler2D bruit; varying vec3 vD;
      float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main(){ vec3 d = normalize(vD); float y = d.y, s = max(0.0, dot(d, soleil));
        vec3 c = mix(bas, milieu, smoothstep(0.0, 0.16, y)); c = mix(c, haut, smoothstep(0.08, 0.75, y)); c = mix(c, bas, smoothstep(0.02, -0.12, y));
        if (etoiles > 0.0 && y > 0.0) { vec3 q = d * 90.0, g = floor(q); float h = hs(g); vec3 o = fract(q) - 0.5 - (vec3(hs(g + 1.7), hs(g + 4.1), hs(g + 8.3)) - 0.5) * 0.7; c += step(0.965, h) * smoothstep(0.16, 0.0, length(o)) * etoiles * (0.6 + 0.4 * sin(t * 2.0 + h * 900.0)) * smoothstep(0.02, 0.2, y); }
        c += coulSoleil * (pow(s, 6.0) * 0.12 + pow(s, 60.0) * 0.25) * (1.0 - 0.6 * lune);
        float disque = smoothstep(mix(0.9992, 0.9975, lune), mix(0.9996, 0.9982, lune), s);
        if (y > 0.005 && nuages > 0.0) { vec2 p = d.xz / (y + 0.16) * 0.11; float a = texture2D(bruit, p + vec2(t * 0.0011, t * 0.0004)).b, b2 = texture2D(bruit, p * 2.7 - vec2(t * 0.0016, 0.0)).b, f = texture2D(bruit, p * 7.0 + vec2(t * 0.002, 0.0)).a;
          float dens = a * 0.62 + b2 * 0.28 + f * 0.16; float k = smoothstep(0.66 - nuages * 0.22, 0.80 - nuages * 0.12, dens) * smoothstep(0.0, 0.14, y);
          vec3 n = mix(coulNuages * 0.80, coulNuages, smoothstep(0.5, 0.75, dens + s * 0.12)) + coulSoleil * pow(s, 10.0) * 0.25 * (1.0 - lune); c = mix(c, n, k * 0.92); disque *= 1.0 - k * 0.85; }
        c = mix(c, mix(coulSoleil * 1.05, vec3(0.93, 0.95, 1.0), lune), disque);
        gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
      }`) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); dome.frustumCulled = false; dome.renderOrder = -100; dome.name = "ciel"; dome.raycast = () => {};
  dome.regler = (def) => { const A = ambiance(def); U.haut.value.set(def.sky[0]); U.milieu.value.set(def.sky[1]); U.coulNuages.value.set(A.coulNuages); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles; U.lune.value = A.lune ? 1 : 0; };
  return dome;
}

/* ---------- ombres : une seule carte pour tout le circuit, rendue une fois quand la course est prête ---------- */
export function ombresPiste(T, soleil, renderer, cote = 4096) {
  const L = SOLEIL.value.clone().normalize(), O = soleil.shadow, cam = O.camera, base = new THREE.Matrix4().lookAt(L, new V3(), new V3(0, 1, 0)), inv = base.clone().invert();
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity, e = Infinity, f = -Infinity; const p = new V3();
  for (let i = 0; i < T.N; i += 3) for (const h of [-6, 26]) { p.set(T.px[i], T.py[i] + h, T.pz[i]).applyMatrix4(inv); a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y); e = Math.min(e, p.z); f = Math.max(f, p.z); }
  const marge = 34, centre = new V3((a + b) / 2, (c + d) / 2, f + 160).applyMatrix4(base);
  soleil.position.copy(centre); soleil.target.position.copy(centre).sub(L); soleil.target.updateMatrixWorld(); soleil.updateMatrixWorld();
  cam.left = -(b - a) / 2 - marge; cam.right = -cam.left; cam.top = (d - c) / 2 + marge; cam.bottom = -cam.top; cam.near = 1; cam.far = f - e + 420; cam.updateProjectionMatrix();
  const max = renderer.capabilities.maxTextureSize; if (O.map && O.mapSize.x !== Math.min(cote, max)) { O.map.dispose(); O.map = null; } O.mapSize.set(Math.min(cote, max), Math.min(cote, max));
  const pas = Math.max(b - a, d - c) / O.mapSize.x; O.bias = -0.0009; O.normalBias = 0.25 + pas * 0.6; O.radius = 2.2; O.autoUpdate = false; O.needsUpdate = true; soleil.castShadow = true;
  T.group.traverse((o) => { if (!o.isMesh) return; const m = [].concat(o.material)[0]; if (!m) return; const u = o.userData;
    const mate = m.type === "MeshLambertMaterial" || m.type === "MeshStandardMaterial";
    o.castShadow = mate && !m.transparent && !u.terrain && !u.sansOmbre && (!u.road || !!u.portee); o.receiveShadow = mate; });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  return pas;
}
// ombre de contact des karts : une tache douce, un seul appel pour les huit
export function ombresKarts(n) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d"); g.filter = "blur(7px)"; g.fillStyle = "#000"; g.beginPath(); g.roundRect(18, 14, 92, 36, 14); g.fill(); g.filter = "none";
  if (!g.getImageData(64, 32, 1, 1).data[3]) { g.beginPath(); g.ellipse(64, 32, 50, 22, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.userData = { keep: true }; const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: "#05060c", map: t, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
  im.frustumCulled = false; im.renderOrder = 1; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return im;
}

/* ---------- eau ---------- */
export function eau(couleur, opt = {}) {
  const c = col(couleur), U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { fonce: { value: c.clone().multiplyScalar(0.62) }, clair: { value: c.clone().lerp(col("#ffffff"), 0.22) }, opacite: { value: opt.opacite ?? 0.94 }, ech: { value: opt.echelle || 1 }, vague: { value: opt.vague ?? 1 }, ecume: { value: opt.ecume ?? 0.5 }, lueur: { value: opt.lueur || 0 } }]);
  Object.assign(U, { t: TEMPS, soleil: SOLEIL, coulSoleil: COUL_SOLEIL, cielBas: CIEL_BAS, cielHaut: CIEL_HAUT, bruit: { value: texBruit() } });
  return new THREE.ShaderMaterial({ uniforms: U, transparent: true, fog: true, side: opt.side || THREE.DoubleSide, depthWrite: opt.ecrire !== false,
    vertexShader: glsl(`varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`),
    fragmentShader: glsl(`uniform vec3 fonce, clair, soleil, coulSoleil, cielBas, cielHaut; uniform float opacite, ech, vague, ecume, lueur, t; uniform sampler2D bruit; varying vec3 vW; #include <common> #include <fog_pars_fragment>
      void main(){ vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; vec2 p = vW.xz * 0.02 * ech;
        vec4 a = texture2D(bruit, p + vec2(t * 0.013, t * 0.009)), b = texture2D(bruit, p * 2.3 + vec2(-t * 0.021, t * 0.017)), c = texture2D(bruit, p * 0.31 + vec2(t * 0.004, -t * 0.003));
        float loin = 1.0 / (1.0 + dist * 0.006); vec2 g = ((a.rg - 0.5) + (b.rg - 0.5) * 0.7) * 0.9 * vague * loin; vec3 n = normalize(vec3(g.x, 1.0, g.y)); if (v.y < 0.0) n.y = -n.y;
        float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0); float h = a.b * 0.6 + b.b * 0.4;
        vec3 k = mix(fonce, clair, smoothstep(0.32, 0.72, h * 0.75 + c.b * 0.35)); k = mix(k, mix(cielBas, cielHaut, 0.35), clamp(0.12 + fr * 0.75, 0.0, 0.8));
        vec3 r = reflect(-v, n); float sp = pow(max(0.0, dot(r, soleil)), 90.0); k += coulSoleil * sp * 0.9;
        float e = smoothstep(0.60, 0.70, h) * smoothstep(0.42, 0.62, c.b) * ecume * (0.6 + 0.4 * a.a); k = mix(k, vec3(1.0), clamp(e, 0.0, 0.8)); k += clair * lueur;
        gl_FragColor = vec4(k, clamp(opacite + fr * 0.2 + e * 0.3, 0.0, 1.0)); #include <colorspace_fragment> #include <fog_fragment>
      }`) });
}

/* ---------- sols ---------- */
export function enrichir(mat, opt = {}) { // grandes taches claires et sombres calculées sur la position : la texture ne se répète plus à l'œil
  const f = (opt.force ?? 0.35).toFixed(3), e = (opt.echelle ?? 0.006).toFixed(5), h = (opt.teinte ?? 0).toFixed(3);
  mat.onBeforeCompile = (s) => { s.uniforms.bruitSol = { value: texBruit() };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSol;").replace("#include <project_vertex>", "#include <project_vertex>\nvSol = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSol; uniform sampler2D bruitSol;")
      .replace("#include <map_fragment>", `#include <map_fragment>\n{ float g1 = texture2D(bruitSol, vSol.xz * ${e}).b, g2 = texture2D(bruitSol, vSol.xz * ${e} * 5.3 + 0.37).b, g3 = texture2D(bruitSol, vSol.xz * ${e} * 23.0).a; float g = (g1 * 0.5 + g2 * 0.32 + g3 * 0.18 - 0.5) * 2.0; diffuseColor.rgb *= 1.0 + g * ${f}; diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0 + ${h}, 1.0, 1.0 - ${h}), g1); }`); };
  mat.customProgramCacheKey = () => "sol" + f + e + h; return mat;
}
const alea = (gr) => { let s = gr; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
function toile(w, h, dessin, rep) { const c = document.createElement("canvas"); c.width = w; c.height = h; dessin(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t; }
// dessine x, et ses copies de l'autre côté du bord : la texture se raccorde
const partout = (w, h, x, y, r, f) => { for (const dx of x < r ? [0, w] : x > w - r ? [0, -w] : [0]) for (const dy of y < r ? [0, h] : y > h - r ? [0, -h] : [0]) f(x + dx, y + dy); };
export const GENRES = { plage: "sable", desert: "sable", mont: "sable", neige: "neige", volcan: "roche", ville: "beton" };
export function texSol(genre, c1, c2, rep) {
  const A = col(c1), B = col(c2), r = alea(77), rgb = (c, k = 1) => { const q = c.clone().convertLinearToSRGB(); return `rgb(${Math.min(255, q.r * 255 * k) | 0},${Math.min(255, q.g * 255 * k) | 0},${Math.min(255, q.b * 255 * k) | 0})`; }, mel = (t) => A.clone().lerp(B, t);
  return toile(512, 512, (g, w, h) => {
    g.fillStyle = rgb(mel(0.5)); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, R = 30 + r() * 70, k = 0.9 + r() * 0.2; partout(w, h, x, y, R, (a, b) => { const gr = g.createRadialGradient(a, b, 0, a, b, R); gr.addColorStop(0, rgb(mel(r()), k)); gr.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(a - R, b - R, 2 * R, 2 * R); }); }
    if (genre === "sable" || genre === "neige") { // petites rides du vent
      g.lineWidth = 3; for (let y = 0; y < h; y += 16) { g.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x / w * Math.PI * 4 + y * 0.05) * 5 + Math.sin(x / w * Math.PI * 10) * 2; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.globalAlpha = genre === "neige" ? 0.18 : 0.22; g.strokeStyle = rgb(mel(1), 0.86); g.stroke(); g.save(); g.translate(0, -3); g.strokeStyle = rgb(mel(0), 1.12); g.stroke(); g.restore(); }
      g.globalAlpha = 0.5; for (let i = 0; i < 1500; i++) { g.fillStyle = rgb(mel(r()), 0.8 + r() * 0.4); g.fillRect(r() * w, r() * h, 2, 2); }
    } else if (genre === "roche" || genre === "beton") {
      g.globalAlpha = 0.5; for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, R = 4 + r() * 14; partout(w, h, x, y, R, (a, b) => { g.fillStyle = rgb(mel(r()), 0.75 + r() * 0.55); g.beginPath(); for (let q = 0; q < 6; q++) { const an = q * 1.05 + i, m = R * (0.7 + 0.3 * Math.sin(i * 3 + q * 2)); g.lineTo(a + Math.cos(an) * m, b + Math.sin(an) * m); } g.fill(); }); }
    } else { // herbe : des brins clairs et sombres
      g.lineCap = "round"; for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, l = 5 + r() * 11, a = -Math.PI / 2 + (r() - 0.5) * 1.3; g.globalAlpha = 0.55; g.strokeStyle = rgb(mel(r()), 0.72 + r() * 0.62); g.lineWidth = 1 + r() * 1.4; partout(w, h, x, y, 16, (p, q) => { g.beginPath(); g.moveTo(p, q); g.lineTo(p + Math.cos(a) * l, q + Math.sin(a) * l); g.stroke(); }); }
      g.globalAlpha = 0.85; for (let i = 0; i < 26; i++) { g.fillStyle = ["#fff8e0", "#ffe27a", "#ffffff"][i % 3]; g.beginPath(); g.arc(r() * w, r() * h, 1.6 + r() * 1.2, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }, rep);
}
export function texRoute(def) { // une longueur de texture = 28 m de piste
  const base = col(def.road).convertLinearToSRGB(), k = (m, a) => `rgba(${Math.min(255, base.r * 255 * m) | 0},${Math.min(255, base.g * 255 * m) | 0},${Math.min(255, base.b * 255 * m) | 0},${a == null ? 1 : a})`, r = alea(def.id.length * 71 + 5);
  const terre = def.id === "foret" || def.id === "desert", neige = def.id === "neige";
  return toile(512, 1024, (g, w, h) => {
    g.fillStyle = k(1); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, R = 40 + r() * 90, m = 0.88 + r() * 0.24; partout(w, h, x, y, R, (a, b) => { const gr = g.createRadialGradient(a, b, 0, a, b, R); gr.addColorStop(0, k(m, 0.4)); gr.addColorStop(1, k(m, 0)); g.fillStyle = gr; g.fillRect(a - R, b - R, 2 * R, 2 * R); }); }
    for (let i = 0; i < 15000; i++) { const m = 0.62 + r() * 0.85; g.fillStyle = k(m, 0.42); const s = 1 + r() * 1.8; g.fillRect(r() * w, r() * h, s, s); }
    [0.3, 0.7].forEach((u) => { const gr = g.createLinearGradient((u - 0.12) * w, 0, (u + 0.12) * w, 0), m = terre ? 1.16 : neige ? 1.2 : 0.8; gr.addColorStop(0, k(m, 0)); gr.addColorStop(0.5, k(m, 0.42)); gr.addColorStop(1, k(m, 0)); g.fillStyle = gr; g.fillRect((u - 0.12) * w, 0, 0.24 * w, h); }); // bandes usées par les pneus
    if (!terre) { // traces de freinage, rapiéçages et fissures
      for (let i = 0; i < 5; i++) { const x = w * (0.2 + r() * 0.6), y = r() * h * 0.7, l = 90 + r() * 160, dx = (r() - 0.5) * 50; g.strokeStyle = "rgba(12,12,16,0.2)"; g.lineWidth = 9; [0, 46].forEach((o) => { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + dx, y + l / 2, x + o + dx * 1.6, y + l); g.stroke(); }); }
      for (let i = 0; i < 3; i++) { g.fillStyle = k(0.86, 0.55); g.beginPath(); g.roundRect(w * (0.15 + r() * 0.6), h * r() * 0.85, 60 + r() * 60, 50 + r() * 70, 8); g.fill(); }
      g.strokeStyle = k(0.55, 0.6); g.lineWidth = 1.6; for (let i = 0; i < 7; i++) { let x = r() * w, y = r() * h * 0.9; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (r() - 0.5) * 34; y += 5 + r() * 16; g.lineTo(x, y); } g.stroke(); }
    }
    // marquage un peu usé : axe en pointillés et filets de rive
    const peint = (x, y, l, hh, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, l, hh); g.fillStyle = k(1, 0.55); for (let i = 0; i < l * hh / 90; i++) g.fillRect(x + r() * l, y + r() * hh, 1.5 + r() * 2.5, 1.5 + r() * 2.5); };
    [0, 0.5].forEach((v) => peint(w / 2 - 5, v * h, 10, h * 0.24, 0.62)); peint(12, 0, 9, h, 0.75); peint(w - 21, 0, 9, h, 0.75);
  });
}

/* ---------- étincelles, fumées, halos ---------- */
export class Points {
  constructor(max, forme = 0) {
    this.max = max; this.n = 0; const g = new THREE.BufferGeometry(), A = (n, t) => { const a = new THREE.BufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(t, a); return a.array; };
    this.p = A(3, "position"); this.c = A(4, "teinte"); this.s = A(2, "taille"); this.v = new Float32Array(max * 3); this.vie = new Float32Array(max * 4); g.setDrawRange(0, 0); g.boundingSphere = new THREE.Sphere(new V3(), 1e9);
    this.h = { value: 500 }; const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]); U.haut = this.h; U.t = TEMPS;
    this.mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: "attribute vec4 teinte; attribute vec2 taille; uniform float haut; varying vec4 vT; varying float vA, vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vT = teinte; vT.a *= smoothstep(1.5, 8.0, -mv.z); vA = taille.y; vF = -mv.z; gl_PointSize = clamp(taille.x * haut / max(0.1, -mv.z), 0.0, 220.0); gl_Position = projectionMatrix * mv; if (teinte.a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }",
      fragmentShader: `varying vec4 vT; varying float vA, vF; uniform float fogNear, fogFar;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); ${forme ? "float a = max(0.0, 1.0 - d); a = a * a * 0.55 + max(0.0, 1.0 - 14.0 * abs(q.x * q.y) - d) * 0.8;" : "float a = 1.0 - smoothstep(0.35, 1.0, d);"} a *= vT.a * (1.0 - smoothstep(fogNear, fogFar, vF)); if (a < 0.004) discard;
          gl_FragColor = vec4(vT.rgb + (1.0 - vT.rgb) * vA * (1.0 - smoothstep(0.0, 0.45, d)) * 0.6, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vA)); }` });
    this.objet = new THREE.Points(g, this.mat); this.objet.frustumCulled = false; this.objet.renderOrder = 4; this.objet.raycast = () => {}; this.coul = new Map();
  }
  teinte(c) { let q = this.coul.get(c); if (!q) { q = col(c); this.coul.set(c, q); } return q; }
  // brille : 1 = lumière (s'ajoute à l'image), 0 = fumée ou poussière ; poids : 1 = retombe, négatif = monte
  ajouter(x, y, z, c, vx, vy, vz, vie, taille, brille = 1, poids = 1, gonfle = 0) {
    if (this.n >= this.max) return; const i = this.n++, q = this.teinte(c); this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.vie.set([vie, vie, taille, poids * 100 + gonfle], i * 4); this.c.set([q.r, q.g, q.b, 1], i * 4); this.s.set([taille, brille], i * 2);
  }
  poser(i, x, y, z, c, taille, a = 1, brille = 1) { const q = this.teinte(c); this.p.set([x, y, z], i * 3); this.c.set([q.r, q.g, q.b, a], i * 4); this.s.set([taille, brille], i * 2); this.n = Math.max(this.n, i + 1); }
  avancer(dt) {
    const { p, v, vie, c, s } = this; for (let i = 0; i < this.n; i++) { vie[i * 4] -= dt;
      if (vie[i * 4] <= 0) { const j = --this.n; if (i < j) { p.copyWithin(i * 3, j * 3, j * 3 + 3); v.copyWithin(i * 3, j * 3, j * 3 + 3); vie.copyWithin(i * 4, j * 4, j * 4 + 4); c.copyWithin(i * 4, j * 4, j * 4 + 4); s.copyWithin(i * 2, j * 2, j * 2 + 2); } i--; continue; }
      const f = vie[i * 4] / vie[i * 4 + 1], P = Math.round(vie[i * 4 + 3] / 100), G = vie[i * 4 + 3] - P * 100; v[i * 3 + 1] -= 18 * P * dt; p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (G > 0) { s[i * 2] = vie[i * 4 + 2] * (1 + (1 - f) * G); c[i * 4 + 3] = f * 0.55; } else { s[i * 2] = vie[i * 4 + 2] * (0.25 + 0.75 * f); c[i * 4 + 3] = Math.min(1, f * 2.5); } }
    this.envoyer();
  }
  envoyer() { const g = this.objet.geometry; g.setDrawRange(0, this.n); for (const k of ["position", "teinte", "taille"]) g.attributes[k].needsUpdate = true; }
  vider() { this.n = 0; this.envoyer(); }
  vue(hauteurPx, fov) { this.h.value = hauteurPx / (2 * Math.tan(fov * Math.PI / 360)); } // taille à l'écran correcte dans chaque vue
}

/* ---------- supporters : portraits en planche unique, tournés vers la caméra et animés par la carte graphique ---------- */
export function creerPublic(places, images, noms) { // places : [{ x, y, z, u:[haut], k, img, ph, tribune }], images : <img> chargées
  const N = images.length, nc = 6, nl = Math.ceil(N / nc), cote = 256, cv = document.createElement("canvas"); cv.width = nc * cote; cv.height = nl * cote; const g = cv.getContext("2d");
  images.forEach((im, i) => { if (!im || !im.width) return; const e = Math.min(cote / im.width, cote / im.height) * 0.98, w = im.width * e, h = im.height * e; g.drawImage(im, (i % nc) * cote + (cote - w) / 2, Math.floor(i / nc) * cote + cote - h, w, h); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = places.length;
  const at = new Float32Array(places.length * 3), haut = new Float32Array(places.length * 3), info = new Float32Array(places.length * 4), joie = new Float32Array(places.length);
  places.forEach((q, i) => { at.set([q.x, q.y, q.z], i * 3); haut.set(q.u, i * 3); info.set([q.img % nc, Math.floor(q.img / nc), q.ph, q.k || 2.6], i * 4); });
  geo.setAttribute("place", new THREE.InstancedBufferAttribute(at, 3)); geo.setAttribute("haut", new THREE.InstancedBufferAttribute(haut, 3)); geo.setAttribute("info", new THREE.InstancedBufferAttribute(info, 4)); const aj = new THREE.InstancedBufferAttribute(joie, 1); aj.setUsage(THREE.DynamicDrawUsage); geo.setAttribute("joie", aj);
  const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { cases: { value: new THREE.Vector2(nc, nl) }, jour: { value: 1 } }]); U.planche = { value: t }; U.t = TEMPS;
  const m = new THREE.ShaderMaterial({ uniforms: U, fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 place, haut; attribute vec4 info; attribute float joie; uniform vec2 cases; uniform float t; varying vec2 vU;
      #include <fog_pars_vertex>
      void main(){ vec3 f = cameraPosition - place; vec3 d = normalize(cross(haut, f) + vec3(1e-5)); float s = info.w, saut = mix(abs(sin(t * 2.0 + info.z)) * 0.10, abs(sin(t * 10.5 + info.z)) * 1.25, joie), pen = sin(t * mix(1.6, 9.0, joie) + info.z * 1.7) * mix(0.03, 0.16, joie), ecr = 1.0 + 0.10 * joie * sin(t * 21.0 + info.z * 2.0);
        vec3 w = place + d * (position.x * s / ecr + position.y * pen * s) + haut * (position.y * s * ecr + saut); vU = vec2((info.x + position.x + 0.5) / cases.x, 1.0 - (info.y + 1.0 - position.y) / cases.y);
        vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D planche; uniform float jour; varying vec2 vU;
      #include <fog_pars_fragment>
      void main(){ vec4 c = texture2D(planche, vU); if (c.a < 0.35) discard; gl_FragColor = vec4(c.rgb * jour, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.raycast = () => {}; o.userData.public = true;
  return { objet: o, joie, jour: U.jour, maj: () => { aj.needsUpdate = true; }, liberer: () => { t.dispose(); m.dispose(); geo.dispose(); } };
}
// banderoles « ALLEZ … » (et fanions) qui ondulent : planche de textes unique
export function creerBanderoles(places, textes) {
  if (!places.length || !textes.length) return null; const L = 512, H = 96, cv = document.createElement("canvas"); cv.width = L; cv.height = H * textes.length; const g = cv.getContext("2d");
  textes.forEach((x, i) => { const y = i * H; g.fillStyle = x.fond; g.fillRect(0, y, L, H); g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.strokeRect(6, y + 6, L - 12, H - 12); let px = 62; do { g.font = "900 " + px + "px 'Luckiest Guy', 'Arial Black', Arial"; px -= 3; } while (g.measureText(x.t).width > L - 50 && px > 20); g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 9; g.lineJoin = "round"; g.strokeStyle = "#102040"; g.strokeText(x.t, L / 2, y + H / 2 + 4); g.fillStyle = "#ffffff"; g.fillText(x.t, L / 2, y + H / 2 + 4); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const p = [], u = [], id = [], n = [], S = 10;
  places.forEach((q, k) => { const i = k % textes.length, b = p.length / 3; for (let s = 0; s <= S; s++) for (const v of [0, 1]) { const x = (s / S - 0.5) * q.l; p.push(q.o.x + q.d.x * x + q.u.x * v * q.h, q.o.y + q.d.y * x + q.u.y * v * q.h, q.o.z + q.d.z * x + q.u.z * v * q.h); u.push(s / S, 1 - (i + 1 - v) / textes.length); n.push(q.n.x, q.n.y, q.n.z); } for (let s = 0; s < S; s++) { const o = b + s * 2; id.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); geo.setIndex(id);
  const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: col("#222222") }); m.onBeforeCompile = (s) => { s.uniforms.t = TEMPS; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float t;").replace("#include <begin_vertex>", "vec3 transformed = position + normal * sin(t * 4.0 + uv.x * 9.0 + position.x) * 0.16;"); }; m.customProgramCacheKey = () => "banderole";
  return new THREE.Mesh(geo, m);
}

/* ---------- qualité automatique ---------- */
export class Qualite { // temps moyen d'image au-dessus de 24 ms : on réduit la définition ; si cela ne change rien (télé à 30 Hz, processeur trop lent), on revient en arrière
  constructor(appliquer) { this.niveau = 0; this.appliquer = appliquer; this.raz(); this.bloque = false; }
  static ECHELLES = [1, 0.85, 0.7, 0.55];
  get echelle() { return Qualite.ECHELLES[this.niveau]; }
  raz() { this.som = 0; this.n = 0; this.pause = 1.5; this.avant = null; }
  image(dt) {
    if (window.VK_sansBaisse || this.bloque || dt > 0.25 || document.hidden) return; if (this.pause > 0) { this.pause -= dt; return; }
    this.som += dt; this.n++; if (this.som < 1.5) return; const moy = this.som / this.n * 1000; this.som = this.n = 0;
    if (this.avant != null) { if (moy > this.avant * 0.93) { this.niveau--; this.bloque = true; this.appliquer(); return; } this.avant = null; }
    if (moy > 24 && this.niveau < Qualite.ECHELLES.length - 1) { this.avant = moy; this.niveau++; this.pause = 0.6; this.appliquer(); }
  }
}
// définition de rendu : fine sur une petite fenêtre, plafonnée sur un grand écran 4K
export const definition = (n, echelle) => { const px = innerWidth * innerHeight, plafond = n >= 3 ? 2.6e6 : 3.3e6; return Math.max(0.4, Math.min(devicePixelRatio, 1.5, Math.sqrt(plafond / px)) * echelle); };
