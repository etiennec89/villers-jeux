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
{ // ombres : quatre lectures de la carte (filtrées entre elles) au lieu de dix-sept ; à l'écran le bord reste doux, et l'image coûte bien moins cher
  const f = THREE.ShaderChunk.shadowmap_pars_fragment, a = f.indexOf("#if defined( SHADOWMAP_TYPE_PCF )"), b = f.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )");
  if (a > 0 && b > a) THREE.ShaderChunk.shadowmap_pars_fragment = f.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
			vec2 pasO = 1.35 / shadowMapSize, qO = shadowCoord.xy / pasO - 0.5, fO = fract( qO ), oO = ( floor( qO ) + 0.5 ) * pasO; fO = smoothstep( 0.0, 1.0, fO );
			shadow = mix( mix( texture2DCompare( shadowMap, oO, shadowCoord.z ), texture2DCompare( shadowMap, oO + vec2( pasO.x, 0.0 ), shadowCoord.z ), fO.x ),
				mix( texture2DCompare( shadowMap, oO + vec2( 0.0, pasO.y ), shadowCoord.z ), texture2DCompare( shadowMap, oO + pasO, shadowCoord.z ), fO.x ), fO.y );
		` + f.slice(b); }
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
// horizon : [genre, couleur proche, couleur lointaine, hauteur] ; genres : 0 collines, 1 dunes, 2 ville, 3 mer et voiles, 4 montagnes
const HORIZONS = { plage: [3, "#2f9fd0", "#8fd0ea", 0.05], falaises: [0, "#7f9c6a", "#aebfb4", 0.12], foret: [0, "#5e9d5a", "#a3cfa0", 0.13], neige: [4, "#8fb0dc", "#cfdff4", 0.24], desert: [1, "#d98a4a", "#f0bd80", 0.10], ville: [2, "#241f57", "#3a3180", 0.15],
  volcan: [4, "#3a1418", "#6d2418", 0.20], celeste: [1, "#4a1f86", "#2c1260", 0.05], haras: [0, "#6fb05a", "#a9d3a6", 0.11], port: [3, "#2f9ec4", "#93cfe6", 0.05], chateau: [0, "#6a9c5c", "#a8c6b0", 0.12], mont: [3, "#7fa9b8", "#c3d3d2", 0.04], villers: [3, "#35a2c6", "#9ad3e8", 0.05] };
const JOUR = { dir: [0.55, 0.62, 0.42], soleil: "#fff1d6", force: 2.6, ciel: "#dcecff", sol: "#a9a58a", fond: 1.55, nuages: 0.55, coulNuages: "#ffffff", etoiles: 0 };
const AMBIANCES = {
  plage: { dir: [0.6, 0.55, 0.3], soleil: "#fff0cf", force: 2.6, sol: "#d9c08a", nuages: 0.45 },
  falaises: { dir: [-0.5, 0.42, 0.6], soleil: "#ffe9c8", force: 2.3, ciel: "#bfd3e6", sol: "#6f8a5a", nuages: 0.85, coulNuages: "#e9eef4" },
  foret: { dir: [0.35, 0.72, -0.5], soleil: "#fff6c9", force: 2.4, ciel: "#cfeede", sol: "#4f7a3c", nuages: 0.4 },
  neige: { dir: [-0.6, 0.4, -0.35], soleil: "#fff2e2", force: 2.0, ciel: "#cfe0ff", sol: "#dfe8f6", fond: 1.5, nuages: 0.5 },
  desert: { dir: [0.7, 0.34, -0.35], soleil: "#ffd9a0", force: 2.7, ciel: "#ffe6c2", sol: "#d9a066", fond: 1.35, nuages: 0.12, coulNuages: "#fff2dc" },
  ville: { dir: [-0.45, 0.6, 0.5], soleil: "#a9b9ff", force: 1.0, ciel: "#969bff", sol: "#5a4690", fond: 1.7, nuages: 0.25, coulNuages: "#3a3576", etoiles: 1, lune: true },
  volcan: { dir: [0.5, 0.5, -0.5], soleil: "#ffc08f", force: 1.7, ciel: "#c79adf", sol: "#c05a35", fond: 1.75, nuages: 0.9, coulNuages: "#5b2018", etoiles: 0.15 },
  celeste: { dir: [0.3, 0.8, 0.45], soleil: "#d9ccff", force: 1.3, ciel: "#a58cff", sol: "#3b1b7a", fond: 1.3, nuages: 0.35, coulNuages: "#6a2fa0", etoiles: 1.6 },
  haras: { dir: [0.5, 0.6, 0.5], soleil: "#fff0d0", force: 2.5, sol: "#6c9a4c", nuages: 0.5 },
  port: { dir: [0.62, 0.5, 0.36], soleil: "#ffeccb", force: 2.4, ciel: "#d6efff", sol: "#d9bf98", fond: 1.2, nuages: 0.45 },
  chateau: { dir: [-0.55, 0.45, 0.45], soleil: "#ffe6bd", force: 2.5, sol: "#6f8a56", nuages: 0.6 },
  mont: { dir: [0.66, 0.3, 0.3], soleil: "#ffdcae", force: 2.5, ciel: "#d8e2ec", sol: "#b7a784", nuages: 0.7, coulNuages: "#fff4e4" },
  villers: { dir: [0.42, 0.52, -0.5], soleil: "#ffeac6", force: 2.6, ciel: "#d8ecff", sol: "#d6c39a", nuages: 0.42 }
};
export const ambiance = (def) => Object.assign({}, JOUR, def.lumiere || AMBIANCES[def.id]);
export function eclairer(def, hemi, soleil) {
  const A = ambiance(def); SOLEIL.value.fromArray(A.dir).normalize(); COUL_SOLEIL.value.set(A.soleil); CIEL_BAS.value.set(def.fog); CIEL_HAUT.value.set(def.sky[0]);
  hemi.color.set(A.ciel); hemi.groundColor.set(A.sol); hemi.intensity = A.fond; soleil.color.set(A.soleil); soleil.intensity = A.force; soleil.position.copy(SOLEIL.value).multiplyScalar(160); return A;
}

/* une journée entière pendant la course : q = { ciel: [haut, milieu, brume], dir, soleil, force, voute, sol, fond, nuages, coulNuages, etoiles } (dir : le vrai soleil du ciel) */
export function heureDuJour(q, dome, hemi, soleil, brume) {
  SOLEIL.value.fromArray(q.dir).normalize(); COUL_SOLEIL.value.copy(q.soleil); CIEL_HAUT.value.copy(q.ciel[0]); CIEL_BAS.value.copy(q.ciel[2]); if (brume) brume.color.copy(q.ciel[2]);
  hemi.color.copy(q.voute); hemi.groundColor.copy(q.sol); hemi.intensity = q.fond; soleil.color.copy(q.soleil); soleil.intensity = q.force; dome.teinter(q);
}
/* ---------- ciel ---------- */
export function creerCiel() {
  const U = { haut: { value: col("#5fb4ff") }, milieu: { value: col("#d8f0ff") }, bas: CIEL_BAS, soleil: SOLEIL, coulSoleil: COUL_SOLEIL, coulNuages: { value: col("#ffffff") }, nuages: { value: 0.5 }, hz: { value: new THREE.Vector4(0, 0.1, 0, 0) }, hzPres: { value: col("#6a9c5c") }, hzLoin: { value: col("#a8c6b0") }, etoiles: { value: 0 }, lune: { value: 0 }, t: TEMPS, bruit: { value: texBruit() } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: glsl(`uniform vec3 haut, milieu, bas, soleil, coulSoleil, coulNuages; uniform float nuages, etoiles, lune, t; uniform sampler2D bruit; varying vec3 vD; uniform vec4 hz; uniform vec3 hzPres, hzLoin;
      float br(float u, float v){ return textureLod(bruit, vec2(u, v), 0.0).b; }
      float crete(float az, float k){ // hauteur (0 à 1) de la couche k de l'horizon ; az fait un tour de 0 à 1, les fréquences sont entières : aucun raccord visible
        float f = 2.0 + k; if (hz.x < 0.5) return br(az * f, 0.13 + k * 0.21) * 0.75 + br(az * f * 5.0, 0.4 + k * 0.1) * 0.25;
        if (hz.x < 1.5) { float a = br(az * f, 0.2 + k * 0.2); return a * 0.8 + 0.12 * abs(sin(az * 6.28318 * (9.0 + k * 4.0) + a * 9.0)); }
        if (hz.x < 2.5) { float n = 150.0 - k * 34.0, c = floor(az * n), h = fract(sin(c * 12.9898 + k * 78.2) * 43758.55), q = br(az * 3.0, 0.3); return (0.18 + h * h * 0.8) * (0.35 + q * 0.9); }
        if (hz.x < 3.5) return k < 0.5 ? 0.0 : max(0.0, br(az * f, 0.55) - 0.48) * 2.2;
        float a = br(az * f * 2.0, 0.17 + k * 0.23), b = abs(fract(az * (23.0 + k * 8.0) + a) - 0.5) * 2.0; return a * 0.6 + b * 0.38 * (0.4 + a); }
      float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      void main(){ vec3 d = normalize(vD); float y = d.y, s = max(0.0, dot(d, soleil));
        vec3 c = mix(bas, milieu, smoothstep(0.0, 0.16, y)); c = mix(c, haut, smoothstep(0.08, 0.75, y)); c = mix(c, bas, smoothstep(0.02, -0.12, y));
        if (y < hz.y * 1.2 && y > -0.12) { float az = atan(d.z, d.x) / 6.28318 + 0.5;
          for (int i = 0; i < 3; i++) { float k = 2.0 - float(i), pr = k / 2.0, hh = crete(az, k) * hz.y * mix(0.62, 1.0, pr), m = smoothstep(0.0022, -0.0022, y - hh); if (hz.x > 2.5 && hz.x < 3.5 && k < 0.5) m = smoothstep(0.004, -0.004, y - 0.004);
            vec3 q = mix(mix(hzPres, hzLoin, pr), bas, 0.12 + pr * 0.38); q *= 0.94 + 0.14 * smoothstep(hh - 0.05, hh, y);
            if (hz.x > 1.5 && hz.x < 2.5 && k < 1.5) { vec2 e = vec2(az * 900.0, y * 260.0), fe = fract(e); float al = hs(vec3(floor(e), k)); q += step(0.62, al) * step(0.22, fe.x) * step(fe.x, 0.78) * step(0.25, fe.y) * step(fe.y, 0.75) * mix(vec3(1.0, 0.75, 0.35), vec3(0.45, 0.8, 1.0), step(0.86, al)) * 0.55 * step(0.0, y); }
            c = mix(c, q, m * smoothstep(-0.12, -0.03, y)); }
          if (hz.x > 2.5 && hz.x < 3.5) { float n = az * 46.0, id = floor(n), h = fract(sin(id * 91.7) * 43758.5), u = (fract(n) - 0.3 - h * 0.4) * 0.1366, v = y - 0.002, T = 0.018 + h * 0.022; // petites voiles
            if (h > 0.45 && v > 0.0) { float voile = step(0.0, u) * step(u, (T - v) * 0.55) + step(u, -0.0012) * step(-u, (T * 0.8 - v) * 0.4); c = mix(c, mix(vec3(1.0), mix(vec3(1.0, 0.35, 0.3), vec3(1.0, 0.8, 0.25), step(0.8, h)), step(0.65, h)), min(1.0, voile) * 0.92); } } }
        if (etoiles > 0.0 && y > 0.0) { vec3 q = d * 90.0, g = floor(q); float h = hs(g); vec3 o = fract(q) - 0.5 - (vec3(hs(g + 1.7), hs(g + 4.1), hs(g + 8.3)) - 0.5) * 0.7; c += step(0.965, h) * smoothstep(0.16, 0.0, length(o)) * etoiles * (0.6 + 0.4 * sin(t * 2.0 + h * 900.0)) * smoothstep(0.02, 0.2, y); }
        c += coulSoleil * (pow(s, 6.0) * 0.12 + pow(s, 60.0) * 0.25) * (1.0 - 0.6 * lune);
        float disque = smoothstep(mix(0.9992, 0.9975, lune), mix(0.9996, 0.9982, lune), s);
        if (y > 0.005 && nuages > 0.0) { vec2 p = d.xz / (y + 0.16) * 0.11; float a = texture2D(bruit, p + vec2(t * 0.0011, t * 0.0004)).b, b2 = texture2D(bruit, p * 2.7 - vec2(t * 0.0016, 0.0)).b, f = texture2D(bruit, p * 7.0 + vec2(t * 0.002, 0.0)).a;
          float dens = a * 0.62 + b2 * 0.28 + f * 0.16; float k = smoothstep(0.66 - nuages * 0.22, 0.80 - nuages * 0.12, dens) * smoothstep(0.0, 0.14, y);
          vec3 n = mix(coulNuages * 0.80, coulNuages, smoothstep(0.5, 0.75, dens + s * 0.12)) + coulSoleil * pow(s, 10.0) * 0.25 * (1.0 - lune); c = mix(c, n, k * 0.92); disque *= 1.0 - k * 0.85; }
        c = mix(c, mix(coulSoleil * 1.05, vec3(0.93, 0.95, 1.0), lune), disque);
        gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
      }`) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); dome.frustumCulled = false; dome.renderOrder = 100; // dessiné en dernier : seulement là où rien ne le cache
  dome.name = "ciel"; dome.raycast = () => {}; let Z0 = HORIZONS.port;
  dome.regler = (def) => { const A = ambiance(def); U.haut.value.set(def.sky[0]); U.milieu.value.set(def.sky[1]); U.coulNuages.value.set(A.coulNuages); U.nuages.value = A.nuages; U.etoiles.value = A.etoiles; U.lune.value = A.lune ? 1 : 0; const Z = def.horizon || HORIZONS[def.id] || (def.sea ? HORIZONS.port : def.night ? HORIZONS.ville : HORIZONS.haras); Z0 = Z; U.hz.value.set(Z[0], Z[3], 0, 0); U.hzPres.value.set(Z[1]); U.hzLoin.value.set(Z[2]); };
  dome.teinter = (q) => { U.haut.value.copy(q.ciel[0]); U.milieu.value.copy(q.ciel[1]); U.coulNuages.value.copy(q.coulNuages); U.nuages.value = q.nuages; U.etoiles.value = q.etoiles; const k = 0.65 * (1 - Math.min(1, q.dir[1] / 0.5)); U.hzPres.value.set(Z0[1]).lerp(q.ciel[2], k); U.hzLoin.value.set(Z0[2]).lerp(q.ciel[2], k); };
  return dome;
}

/* ---------- ombres : une seule carte pour tout le circuit, rendue une fois quand la course est prête ---------- */
export function ombresPiste(T, soleil, renderer, cote = 4096, dir = null) { // dir : direction du soleil pour les ombres, si elle change pendant la course
  const L = (dir ? new V3().fromArray(dir) : SOLEIL.value.clone()).normalize(), O = soleil.shadow, cam = O.camera, base = new THREE.Matrix4().lookAt(L, new V3(), new V3(0, 1, 0)), inv = base.clone().invert();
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
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  return pas;
}
// ombre de contact des karts : une tache douce, un seul appel pour les huit
export function ombresKarts(n) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d"); g.filter = "blur(7px)"; g.fillStyle = "#000"; g.beginPath(); g.roundRect(18, 14, 92, 36, 14); g.fill(); g.filter = "none";
  if (!g.getImageData(64, 32, 1, 1).data[3]) { g.beginPath(); g.ellipse(64, 32, 50, 22, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.userData = { keep: true }; const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: "#05060c", map: t, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
  im.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <fog_fragment>", "gl_FragColor.a *= smoothstep(5.5, 9.0, vFogDepth);\n#include <fog_fragment>"); }; // tout près de la caméra, l'ombre d'un kart qui suit ne tache pas l'image
  im.frustumCulled = false; im.renderOrder = 1; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return im;
}

/* ---------- eau ---------- */
export function eau(couleur, opt = {}) {
  const c = col(couleur), U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { fonce: { value: c.clone().multiplyScalar(0.62) }, clair: { value: c.clone().lerp(col("#ffffff"), 0.22) }, opacite: { value: opt.opacite ?? 0.94 }, ech: { value: opt.echelle || 1 }, vague: { value: opt.vague ?? 1 }, ecume: { value: opt.ecume ?? 0.5 }, lueur: { value: opt.lueur || 0 } }]);
  if (opt.reflet) Object.assign(U, opt.reflet.uniformes); // reflet propre à un circuit : { uniformes, code } ; le code définit vec4 reflet(vec3 point, vec3 rayon) (couleur, force)
  Object.assign(U, { t: TEMPS, soleil: SOLEIL, coulSoleil: COUL_SOLEIL, cielBas: CIEL_BAS, cielHaut: CIEL_HAUT, bruit: { value: texBruit() } });
  return new THREE.ShaderMaterial({ uniforms: U, transparent: true, fog: true, side: opt.side || THREE.DoubleSide, depthWrite: opt.ecrire !== false,
    vertexShader: glsl(`varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`),
    fragmentShader: glsl(`uniform vec3 fonce, clair, soleil, coulSoleil, cielBas, cielHaut; uniform float opacite, ech, vague, ecume, lueur, t; uniform sampler2D bruit; varying vec3 vW; #include <common> #include <fog_pars_fragment> ${opt.reflet ? opt.reflet.code : ""}
      void main(){ vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; vec2 p = vW.xz * 0.02 * ech;
        vec4 a = texture2D(bruit, p + vec2(t * 0.013, t * 0.009)), b = texture2D(bruit, p * 2.3 + vec2(-t * 0.021, t * 0.017)), c = texture2D(bruit, p * 0.31 + vec2(t * 0.004, -t * 0.003));
        float loin = 1.0 / (1.0 + dist * 0.006); vec2 g = ((a.rg - 0.5) + (b.rg - 0.5) * 0.7) * 0.9 * vague * loin; vec3 n = normalize(vec3(g.x, 1.0, g.y)); if (v.y < 0.0) n.y = -n.y;
        float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0); float h = a.b * 0.6 + b.b * 0.4;
        vec3 k = mix(fonce, clair, smoothstep(0.32, 0.72, h * 0.75 + c.b * 0.35)); k = mix(k, mix(cielBas, cielHaut, 0.35), clamp(0.12 + fr * 0.75, 0.0, 0.8));
        ${opt.reflet ? "{ vec3 nR = normalize(vec3(g.x * 0.3, 1.0, g.y * 0.3)); vec4 q = reflet(vW, reflect(-v, nR)); k = mix(k, q.rgb, q.a * clamp(0.5 + fr, 0.0, 0.92)); }" : ""}
        vec3 r = reflect(-v, n); float sp = pow(max(0.0, dot(r, soleil)), 90.0); k += coulSoleil * sp * 0.9;
        float e = smoothstep(0.60, 0.70, h) * smoothstep(0.42, 0.62, c.b) * ecume * (0.6 + 0.4 * a.a); k = mix(k, vec3(1.0), clamp(e, 0.0, 0.8)); k += clair * lueur;
        gl_FragColor = vec4(k, clamp(opacite + fr * 0.2 + e * 0.3, 0.0, 1.0)); #include <colorspace_fragment> #include <fog_fragment>
      }`) });
}

/* ---------- sols ---------- */
export function enrichir(mat, opt = {}) { // grandes taches claires et sombres calculées sur la position : la texture ne se répète plus à l'œil
  const f = (opt.force ?? 0.35).toFixed(3), e = (opt.echelle ?? 0.006).toFixed(5), h = (opt.teinte ?? 0).toFixed(3), pente = opt.pente ? (1 / opt.pente).toFixed(4) : ""; // pente : sur les talus raides, la matière est plaquée de côté (elle ne s'étire plus)
  mat.onBeforeCompile = (s) => { s.uniforms.bruitSol = { value: texBruit() };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSol;").replace("#include <project_vertex>", "#include <project_vertex>\nvSol = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSol; uniform sampler2D bruitSol;")
      .replace("#include <map_fragment>", `#include <map_fragment>\n${pente ? `{ vec3 nS = normalize(cross(dFdx(vSol), dFdy(vSol))); float raide = smoothstep(0.12, 0.42, 1.0 - abs(nS.y)); vec2 uS = (abs(nS.x) > abs(nS.z) ? vSol.zy : vSol.xy) * ${pente}, uX = dFdx(vSol.xz) * ${pente}, uY = dFdy(vSol.xz) * ${pente}; if (raide > 0.01) { vec4 cote = textureGrad(map, uS, uX, uY); diffuseColor.rgb *= mix(vec3(1.0), (cote.rgb * 0.45 + 0.44) / max(vec3(0.2), texture2D(map, vMapUv).rgb), raide); } }` : ""}\n{ float g1 = texture2D(bruitSol, vSol.xz * ${e}).b, g2 = texture2D(bruitSol, vSol.xz * ${e} * 5.3 + 0.37).b, g3 = texture2D(bruitSol, vSol.xz * ${e} * 23.0).a; float g = (g1 * 0.5 + g2 * 0.32 + g3 * 0.18 - 0.5) * 2.0; diffuseColor.rgb *= 1.0 + g * ${f}; diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0 + ${h}, 1.0, 1.0 - ${h}), g1); }`); };
  mat.customProgramCacheKey = () => "sol" + f + e + h + pente; return mat;
}
const alea = (gr) => { let s = gr; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
function toile(w, h, dessin, rep) { const c = document.createElement("canvas"); c.width = w; c.height = h; dessin(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t; }
// dessine x, et ses copies de l'autre côté du bord : la texture se raccorde
const partout = (w, h, x, y, r, f) => { for (const dx of x < r ? [0, w] : x > w - r ? [0, -w] : [0]) for (const dy of y < r ? [0, h] : y > h - r ? [0, -h] : [0]) f(x + dx, y + dy); };
export const GENRES = { plage: "sable", desert: "sable", mont: "sable", neige: "neige", volcan: "roche", ville: "beton", villers: "sable" };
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
    } else if (genre === "pave") { // pavés réguliers, joints doux
      const N = 12, H = h / N; g.globalAlpha = 1; g.fillStyle = rgb(mel(0.5), 0.84); g.fillRect(0, 0, w, h); for (let y = 0; y < N; y++) for (let x = 0; x < 8; x++) { const X = x * w / 8 + (y % 2) * w / 16; g.fillStyle = rgb(mel(r()), 0.95 + r() * 0.1); for (const dx of X + w / 8 > w ? [0, -w] : [0]) { g.beginPath(); g.roundRect(X + dx + 1.5, y * H + 1.5, w / 8 - 3, H - 3, 7); g.fill(); } }
    } else { // herbe : des brins clairs et sombres
      g.lineCap = "round"; for (let i = 0; i < 5200; i++) { const x = r() * w, y = r() * h, l = 5 + r() * 11, a = -Math.PI / 2 + (r() - 0.5) * 1.3; g.globalAlpha = 0.55; g.strokeStyle = rgb(mel(r()), 0.72 + r() * 0.62); g.lineWidth = 1 + r() * 1.4; partout(w, h, x, y, 16, (p, q) => { g.beginPath(); g.moveTo(p, q); g.lineTo(p + Math.cos(a) * l, q + Math.sin(a) * l); g.stroke(); }); }
      g.globalAlpha = 0.85; for (let i = 0; i < 26; i++) { g.fillStyle = ["#fff8e0", "#ffe27a", "#ffffff"][i % 3]; g.beginPath(); g.arc(r() * w, r() * h, 1.6 + r() * 1.2, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }, rep);
}
/* revêtement de chaque circuit : base = teinte, motif = matière, rive = bande peinte de chaque côté, axe = pointillés, fleche = grands chevrons pâles
   qui défilent sous les roues (repère de vitesse) */
const PISTES = {
  plage: { base: "#e6c48c", motif: "dalles", rive: "#17a9bf", axe: "#fff8e6", fleche: "#fffaf0" },
  falaises: { base: "#b9ad98", motif: "bitume", rive: "#5f9a3c", axe: "#ffffff", fleche: "#e8dfcb" },
  foret: { base: "#c58f56", motif: "terre", rive: "#5f9a35", axe: "#ffe9a8", fleche: "#e3b67c" },
  neige: { base: "#86a9cf", motif: "glace", rive: "#f7fbff", axe: "#ffffff", fleche: "#c3dcf4" },
  desert: { base: "#cf7f4c", motif: "terre", rive: "#f1c777", axe: "#ffe9bd", fleche: "#e9a26c" },
  ville: { base: "#4b4a86", motif: "bitume", rive: "#ff4fa3", axe: "#7df3ff", fleche: "#6a66b4" },
  volcan: { base: "#5b4550", motif: "basalte", rive: "#ff7a1f", axe: "#ffc65c", fleche: "#7a5661" },
  haras: { base: "#c9764f", motif: "terre", rive: "#fdf6e6", axe: "#fff4dc", fleche: "#dd926c" },
  chateau: { base: "#c9b596", motif: "paves", rive: "#b3293a", axe: "#fff3d6", fleche: "#dfcfb3" },
  mont: { base: "#cdb58a", motif: "dalles", rive: "#2f6f9f", axe: "#fffaf0", fleche: "#e5d3ae" },
  villers: { base: "#c9b9a4", motif: "paves", rive: "#17a9bf", axe: "#fffaf0", fleche: "#e6d9c4" }
};
export function texRoute(def) { // une longueur de texture = 28 m de piste
  const S = def.piste || PISTES[def.id] || { base: def.road, motif: "bitume", rive: def.curb[0], axe: "#ffffff", fleche: "#ffffff" }, base = col(S.base).convertLinearToSRGB(), r = alea(def.id.length * 71 + 5);
  const k = (m, al) => `rgba(${Math.min(255, base.r * 255 * m) | 0},${Math.min(255, base.g * 255 * m) | 0},${Math.min(255, base.b * 255 * m) | 0},${al == null ? 1 : al})`, dur = S.motif === "bitume" || S.motif === "basalte";
  return toile(512, 1024, (g, w, h) => {
    g.fillStyle = k(1); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, R = 40 + r() * 90, m = 0.92 + r() * 0.16; partout(w, h, x, y, R, (p, q) => { const gr = g.createRadialGradient(p, q, 0, p, q, R); gr.addColorStop(0, k(m, 0.5)); gr.addColorStop(1, k(m, 0)); g.fillStyle = gr; g.fillRect(p - R, q - R, 2 * R, 2 * R); }); }
    if (S.motif === "dalles" || S.motif === "paves") { // rangées décalées, joints doux, une dalle sur six plus claire
      const nl = S.motif === "dalles" ? 16 : 40, nc = S.motif === "dalles" ? 7 : 14, H = h / nl, W = w / nc; for (let y = 0; y < nl; y++) for (let x = -1; x < nc; x++) { const m = r() < 0.17 ? 1.1 : 0.93 + r() * 0.1, X = (x + (y % 2) * 0.5) * W; g.fillStyle = k(m); g.beginPath(); g.roundRect(X + 1.5, y * H + 1.5, W - 3, H - 3, 5); g.fill(); g.fillStyle = "rgba(255,255,255,0.13)"; g.fillRect(X + 5, y * H + 3, W - 10, 3); g.fillStyle = "rgba(60,30,10,0.12)"; g.fillRect(X + 4, y * H + H - 4, W - 8, 2.5); }
    } else if (S.motif === "planches") { // pont de bois : planches en travers, clous, deux tons
      const np = 34, H = h / np; for (let y = 0; y < np; y++) { g.fillStyle = k(0.88 + r() * 0.24); g.fillRect(0, y * H + 1, w, H - 2.5); g.fillStyle = "rgba(255,240,210,0.16)"; g.fillRect(0, y * H + 2, w, 3); g.fillStyle = "rgba(60,35,15,0.45)"; g.fillRect(0, (y + 1) * H - 2, w, 2); for (const x of [0.1, 0.36, 0.64, 0.9]) g.fillRect(x * w, y * H + H / 2 - 2, 4, 4); }
    } else if (S.motif === "terre") { // cailloux arrondis et ornières claires
      for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, R = 2 + r() * 6; partout(w, h, x, y, R, (p, q) => { g.fillStyle = k(0.8, 0.5); g.beginPath(); g.ellipse(p, q + 1.5, R * 1.25, R, 0, 0, 7); g.fill(); g.fillStyle = k(1.02 + r() * 0.2, 0.9); g.beginPath(); g.ellipse(p, q, R * 1.25, R * 0.9, 0, 0, 7); g.fill(); }); }
    } else if (S.motif === "glace") { // longues griffures blanches
      g.lineCap = "round"; for (let i = 0; i < 130; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 90, an = 1.2 + r() * 0.8; g.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.3})`; g.lineWidth = 1 + r() * 3; partout(w, h, x, y, 95, (p, q) => { g.beginPath(); g.moveTo(p, q); g.lineTo(p + Math.cos(an) * l, q + Math.sin(an) * l); g.stroke(); }); }
    } else { for (let i = 0; i < 5200; i++) { const m = 0.8 + r() * 0.45; g.fillStyle = k(m, 0.45); const q = 1.2 + r() * 2.2; g.fillRect(r() * w, r() * h, q, q); } }
    if (S.motif === "basalte") { g.lineCap = "round"; for (let i = 0; i < 16; i++) { let x = r() * w, y = 30 + r() * h * 0.85, p = [[x, y]]; for (let q = 0; q < 6; q++) { x += (r() - 0.5) * 70; y += 6 + r() * 22; p.push([x, y]); } [["rgba(255,90,20,0.30)", 11], ["rgba(255,150,40,0.75)", 4], ["#ffe08a", 1.4]].forEach(([c, l]) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); p.forEach((q, n) => (n ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }); } }
    // grands chevrons pâles : deux par longueur de texture
    g.save(); g.globalAlpha = dur ? 0.34 : 0.42; g.fillStyle = S.fleche; for (const y0 of [0, h / 2]) for (const e of [0, 62]) { g.beginPath(); const y = y0 + 300 - e, E = 30; g.moveTo(w * 0.13, y); g.lineTo(w / 2, y - 150); g.lineTo(w * 0.87, y); g.lineTo(w * 0.87, y + E); g.lineTo(w / 2, y - 150 + E); g.lineTo(w * 0.13, y + E); g.fill(); } g.restore();
    [0.3, 0.7].forEach((u) => { const gr = g.createLinearGradient((u - 0.1) * w, 0, (u + 0.1) * w, 0), m = dur ? 0.86 : 1.12; gr.addColorStop(0, k(m, 0)); gr.addColorStop(0.5, k(m, 0.3)); gr.addColorStop(1, k(m, 0)); g.fillStyle = gr; g.fillRect((u - 0.1) * w, 0, 0.2 * w, h); }); // trajectoire usée
    // bandes de rive : couleur du circuit, filet blanc, et marques d'échelle tous les 3,5 m
    for (const sd of [0, 1]) { const X = (x, l) => (sd ? w - x - l : x); g.fillStyle = S.rive; g.fillRect(X(0, 34), 0, 34, h); g.fillStyle = "rgba(255,255,255,0.9)"; g.fillRect(X(34, 7), 0, 7, h); g.fillStyle = "rgba(255,255,255,0.34)"; for (let y = 0; y < 8; y++) { g.beginPath(); g.moveTo(X(0, 0), y * 128); g.lineTo(X(34, 0), y * 128 + 26); g.lineTo(X(34, 0), y * 128 + 66); g.lineTo(X(0, 0), y * 128 + 40); g.fill(); } }
    g.fillStyle = S.axe; g.globalAlpha = 0.85; for (const v of [0.02, 0.27, 0.52, 0.77]) { g.beginPath(); g.roundRect(w / 2 - 6, v * h, 12, h * 0.12, 6); g.fill(); } g.globalAlpha = 1;
    if (S.dessin) S.dessin(g, w, h); // détails propres à un circuit (reflets, traces de skis…)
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
export class Qualite { // vise 60 images par seconde : la définition baisse par petits pas quand l'ordinateur ne suit pas, et remonte après un moment de calme
  constructor(appliquer) { this.niveau = 0; this.appliquer = appliquer; this.essais = 0; this.repos = 0; this.attente = 40; this.raz(); }
  static ECHELLES = [1, 0.9, 0.8, 0.7, 0.6];
  get echelle() { return Qualite.ECHELLES[this.niveau]; }
  raz() { this.som = 0; this.n = 0; this.pause = 1.2; this.avant = null; this.vains = 0; this.calme = 0; }
  aller(n) { this.niveau = Math.max(0, Math.min(Qualite.ECHELLES.length - 1, n)); this.pause = 0.4; this.appliquer(); }
  image(dt) {
    if (window.VK_sansBaisse || dt > 0.25 || document.hidden) return; if (this.pause > 0) { this.pause -= dt; return; }
    this.som += dt; this.n++; if (this.som < 1) return; const moy = this.som / this.n * 1000, t = this.som; this.som = this.n = 0;
    if (this.repos > 0) { this.repos -= t; return; }
    if (moy <= 18.4) { this.avant = null; this.vains = 0; this.calme += t; if (this.niveau && this.essais < 3 && this.calme > 12 + 15 * this.essais) { this.essais++; this.calme = 0; this.aller(this.niveau - 1); } return; }
    this.calme = 0; if (this.avant != null && moy > this.avant * 0.97) { if (!this.vains++) this.bon = this.prec; } else this.vains = 0;
    // deux baisses sans effet (télé à 30 images par seconde, processeur trop lent) : inutile de flouter, on revient à l'image nette
    if (this.vains > 1) { this.repos = this.attente; this.attente *= 4; this.avant = null; this.vains = 0; this.aller(this.bon); return; }
    if (this.niveau < Qualite.ECHELLES.length - 1) { this.avant = moy; this.prec = this.niveau; this.aller(this.niveau + (moy > 26 ? 2 : 1)); }
  }
}
// définition de rendu : fine sur une petite fenêtre, plafonnée sur un grand écran 4K
export const definition = (n, echelle) => { const px = innerWidth * innerHeight, plafond = n >= 3 ? 2.6e6 : 3.3e6; return Math.max(0.4, Math.min(devicePixelRatio, 1.5, Math.sqrt(plafond / px)) * echelle); };
