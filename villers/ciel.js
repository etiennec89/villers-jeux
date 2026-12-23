// Ciel, soleil, lune et couleurs selon l'heure (0 à 24) ; météo douce : "beau", "nuages", "brume".
import * as THREE from "../kart/vendor/three.module.min.js";
import { COMMUN, bruit } from "./matieres.js";

//        heure  zénith     horizon    soleil     force  ciel(ambiance) sol       force nuit
const CLES = [
  [0,    "#081634", "#1f3a66", "#9db8ff", 0.5, "#4f70b8", "#3a4766", 1.15, 1],
  [5,    "#14295a", "#4a5d8c", "#9db8ff", 0.5,  "#6d84bd", "#434a5e", 1.05, 1],
  [6.4,  "#4a7cc0", "#f6c3a0", "#ffb98a", 1.3,  "#b9c8e6", "#8b7f74", 1.5, 0.35],
  [8.5,  "#4f97dc", "#cfe6f2", "#ffe9c4", 2.7,  "#cfe3fa", "#a69a7c", 1.75, 0],
  [13,   "#3f8fdf", "#c4e4f5", "#fff6e2", 3.1,  "#d3e8ff", "#b0a486", 1.8, 0],
  [17.5, "#4a90d8", "#dbe5e6", "#ffe5b4", 2.9,  "#cfe0f5", "#b09c78", 1.7, 0],
  [19.6, "#5a7fc0", "#ffc98f", "#ffb765", 2.6,  "#c7c6e2", "#a8876c", 1.5, 0.12],
  [20.7, "#4d5aa0", "#ff9a6b", "#ff8a4e", 1.9,  "#a99cce", "#7d6568", 1.35, 0.6],
  [21.6, "#1c2c66", "#7a5f8e", "#b39ad8", 0.55, "#6a7cc0", "#43465f", 1.05, 0.95],
  [22.4, "#0c1c42", "#2a4675", "#9db8ff", 0.5,  "#5474bb", "#3a4766", 1.15, 1],
  [24,   "#081634", "#1f3a66", "#9db8ff", 0.5, "#4f70b8", "#3a4766", 1.15, 1]
].map((c) => c.map((v) => (typeof v === "string" ? new THREE.Color(v) : v)));

export function creerCiel(scene, { ombre = 2048 } = {}) {
  const uC = { ...COMMUN, tBruit: { value: bruit }, uNuages: { value: 0.45 }, uLune: { value: new THREE.Vector3(-0.5, 0.42, -0.75).normalize() }, uAstre: { value: new THREE.Vector3() }, uAstreC: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: uC,
    vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uZenith, uHorizon, uAstre, uAstreC, uLune; uniform float uNuit, uTemps, uNuages; uniform sampler2D tBruit;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    void main() { vec3 d = normalize(vD); float h = max(d.y, 0.0); vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, h), 0.65));
      float s = max(dot(d, uAstre), 0.0); c += uAstreC * (pow(s, 6.0) * 0.16 + pow(s, 60.0) * 0.3) * (1.0 - uNuit * 0.7); c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(0.9988, 0.9993, s) * step(-0.03, uAstre.y));
      if (uNuit > 0.3) { vec3 g = floor(d * 90.0), f = fract(d * 90.0) - 0.5; float e = hash(g); c += vec3(0.9, 0.95, 1.0) * step(0.9925, e) * smoothstep(0.24, 0.02, length(f)) * (0.6 + 0.4 * sin(uTemps * 1.6 + e * 900.0)) * smoothstep(0.05, 0.3, h) * uNuit;
        float l = dot(d, uLune); vec3 lu = mix(vec3(0.93, 0.95, 0.86), vec3(0.8, 0.83, 0.8), texture2D(tBruit, d.xy * 2.3).r * smoothstep(0.5, 0.7, texture2D(tBruit, d.xz * 3.0).g)); c = mix(c, lu, smoothstep(0.9991, 0.9993, l) * smoothstep(0.7, 1.0, uNuit)); c += vec3(0.4, 0.5, 0.75) * pow(max(l, 0.0), 220.0) * 0.4 * smoothstep(0.7, 1.0, uNuit); }
      vec2 p = d.xz / (d.y + 0.16); vec2 v = vec2(uTemps * 0.0011, uTemps * 0.0005); float n = texture2D(tBruit, p * 0.06 + v).r * 0.55 + texture2D(tBruit, p * 0.15 + v * 1.7).g * 0.3 + texture2D(tBruit, p * 0.42 + v * 2.4).b * 0.15;
      float k = smoothstep(1.0 - uNuages, 1.0 - uNuages + 0.2, n) * smoothstep(0.03, 0.2, d.y), o = smoothstep(1.0 - uNuages + 0.12, 1.0 - uNuages + 0.42, n);
      vec3 clair = mix(vec3(1.0), uAstreC, 0.35) * mix(1.0, 0.24, uNuit), sombre = mix(uHorizon, uZenith, 0.35) * 0.9 + 0.08; c = mix(c, mix(clair, sombre, o * 0.55), k * mix(0.92, 0.4, uNuit));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` })); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = "ciel"; scene.add(dome);
  const hemi = new THREE.HemisphereLight(), soleil = new THREE.DirectionalLight(); scene.add(hemi, soleil, soleil.target);
  const regler = (sh, t) => { sh.mapSize.set(t, t); const c = sh.camera; c.left = c.bottom = -58; c.right = c.top = 58; c.near = 10; c.far = 330; sh.normalBias = 0.12; sh.bias = -0.0006; return sh; };
  soleil.castShadow = true; regler(soleil.shadow, ombre); const ombres = [soleil.shadow];
  scene.fog = new THREE.FogExp2(0xffffff, 0.0016);
  let heure = 11, meteo = "beau"; const dir = new THREE.Vector3(), C = new THREE.Color(), gris = new THREE.Color("#c3ccd4");
  function appliquer() {
    const h = ((heure % 24) + 24) % 24; let i = 0; while (CLES[i + 1][0] < h) i++; const a = CLES[i], b = CLES[i + 1], t = (h - a[0]) / (b[0] - a[0]), m = (k) => a[k] + (b[k] - a[k]) * t, c = (k, dst) => dst.lerpColors(a[k], b[k], t);
    const couvert = meteo === "nuages" ? 0.45 : meteo === "brume" ? 0.6 : 0, nuit = m(8);
    c(1, COMMUN.uZenith.value); c(2, COMMUN.uHorizon.value); C.copy(gris).multiplyScalar(1 - nuit * 0.85); COMMUN.uZenith.value.lerp(C, couvert * 0.7); COMMUN.uHorizon.value.lerp(C, couvert * 0.6);
    c(3, soleil.color); soleil.intensity = m(4) * (1 - couvert * 0.7); c(5, hemi.color); c(6, hemi.groundColor); hemi.intensity = m(7) * (1 + couvert * 0.25);
    // course du soleil : lever au nord-est, midi au sud, coucher sur la mer
    const w = (h - 13) * 16 * Math.PI / 180, e = Math.sin((61 * Math.cos((h - 13) / 8.3 * Math.PI / 2)) * Math.PI / 180), k = Math.sqrt(1 - e * e); uC.uAstre.value.set(-Math.sin(w) * k, e, Math.cos(w) * k);
    if (e > 0.02 && nuit < 0.95) dir.copy(uC.uAstre.value); else dir.copy(uC.uLune.value); dir.y = Math.max(dir.y, 0.2); dir.normalize();
    COMMUN.uSoleil.value.copy(dir); COMMUN.uSoleilC.value.copy(soleil.color).multiplyScalar(Math.min(1, soleil.intensity / 2.2)); uC.uAstreC.value.copy(soleil.color);
    COMMUN.uNuit.value = Math.min(1, Math.max(nuit, meteo === "brume" ? 0.25 : 0)); uC.uNuages.value = meteo === "beau" ? 0.42 - 0.08 * nuit : meteo === "nuages" ? 0.62 : 0.52;
    scene.fog.color.copy(COMMUN.uHorizon.value); scene.fog.density = COMMUN.uBrume.value = meteo === "brume" ? 0.0095 : 0.00092;
  }
  appliquer();
  return { dome, soleil, hemi, dir, get heure() { return heure; }, get nuit() { return COMMUN.uNuit.value; },
    regler(h, m) { if (h !== undefined) heure = h; if (m) meteo = m; appliquer(); },
    /** Une carte d'ombre par vue, recalculée seulement quand on s'est déplacé. */
    ombre(n) { return (ombres[n] ||= regler(soleil.shadow.clone(), ombre)); },
    placer(n, x, y, z) { const s = this.ombre(n), p = 116 / s.mapSize.x; soleil.shadow = s; const X = Math.round(x / p / 8) * p * 8, Z = Math.round(z / p / 8) * p * 8; soleil.target.position.set(X, y, Z); soleil.position.set(X + dir.x * 160, y + dir.y * 160, Z + dir.z * 160); soleil.target.updateMatrixWorld(); soleil.updateMatrixWorld(); },
    tailleOmbre(t) { ombre = t; ombres.forEach((s) => { s.mapSize.set(t, t); s.map?.dispose(); s.map = null; }); } };
}
