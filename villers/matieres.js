// Matières de la ville : sol peint par calcul (aucune image), mer, bâtiments. Uniformes communs : COMMUN (heure, marée, brume).
import * as THREE from "../kart/vendor/three.module.min.js";
import { champs, GRILLE, XS, ZS, BORD, PAS } from "./terrain.js";
import { tirage } from "./plan.js";

export const COMMUN = { uTemps: { value: 0 }, uNuit: { value: 0 }, uMer: { value: 0 }, uSoleil: { value: new THREE.Vector3(0, 1, 0) }, uSoleilC: { value: new THREE.Color(1, 1, 1) }, uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uBrume: { value: 0.0016 } };
/** Trouées : ce qui passe entre la caméra et un joueur s'efface autour de lui. xy = centre en pixels, z = rayon en pixels, w = distance à la caméra. */
export const TROUS = { max: 12, uTrous: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uNbTrous: { value: 0 } };
const lin = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

// bruit doux répétable, 4 canaux indépendants
export const bruit = (() => { const N = 128, al = tirage(9), d = new Uint8Array(N * N * 4), oct = [];
  for (let c = 0; c < 4; c++) for (const p of [8, 16, 32, 64]) { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = al(); oct.push([c, p, g]); }
  const f = new Float32Array(N * N * 4), s = (t) => t * t * (3 - 2 * t);
  for (const [c, p, g] of oct) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N * p, v = j / N * p, a = u | 0, b = v | 0, x = s(u - a), y = s(v - b), q = (m, n) => g[(n % p) * p + m % p]; f[(j * N + i) * 4 + c] += ((q(a, b) * (1 - x) + q(a + 1, b) * x) * (1 - y) + (q(a, b + 1) * (1 - x) + q(a + 1, b + 1) * x) * y) * 8 / p; }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, (f[i] / 1.875 - 0.5) * 420 + 128));
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();

const demi = (n, f) => { const d = new Uint16Array(n); for (let i = 0; i < n; i++) d[i] = THREE.DataUtils.toHalfFloat(f(i)); return d; };
const lisseTex = (t) => { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

/** Attribut « bord » attendu : (distance à la côte, abscisse le long de la côte, 0 = terrain / 1 = digue). */
export function matiereSol(pas) {
  const c = champs(pas), k = [c.rue, c.place, c.allee, c.lampe], tex = lisseTex(new THREE.DataTexture(demi(c.w * c.h * 4, (i) => k[i & 3][i >> 2]), c.w, c.h, THREE.RGBAFormat, THREE.HalfFloatType));
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, COMMUN, { tChamps: { value: tex }, tBruit: { value: bruit }, uBoite: { value: new THREE.Vector4(c.x0, c.z0, c.lx, c.lz) } });
    s.vertexShader = "attribute vec3 bord; varying vec3 vBord; varying vec3 vMonde; varying float vPlat;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBord = bord; vMonde = position; vPlat = normal.y;");
    s.fragmentShader = "varying vec3 vBord; varying vec3 vMonde; varying float vPlat; uniform sampler2D tChamps, tBruit; uniform vec4 uBoite; uniform float uNuit, uMer;\nfloat gHalo;\n" + s.fragmentShader
      .replace("#include <color_fragment>", `
      { vec2 p = vMonde.xz; vec4 c = texture2D(tChamps, (p - uBoite.xy) / uBoite.zw); vec4 b1 = texture2D(tBruit, p * 0.0041), b2 = texture2D(tBruit, p * 0.043), b3 = texture2D(tBruit, p * 0.31);
        float px = max(fwidth(p.x), fwidth(p.y)), fin = 1.0 - smoothstep(0.05, 0.22, px), d = vBord.x; gHalo = c.a;
        // herbe et prés
        vec3 herbe = mix(${lin("#78a552")}, ${lin("#94b95f")}, smoothstep(0.3, 0.7, b2.r)); herbe = mix(herbe, ${lin("#84ad50")}, b3.g * 0.5 * fin);
        herbe = mix(herbe, ${lin("#b7c270")}, smoothstep(0.5, 0.7, b1.r) * 0.5); herbe = mix(herbe, ${lin("#6b9c49")}, smoothstep(0.52, 0.72, b1.g) * 0.6);
        // sable : sec, puis mouillé près de l'eau
        vec3 sable = mix(${lin("#f0dba6")}, ${lin("#e2c788")}, smoothstep(0.3, 0.75, b2.b)); sable *= 0.95 + 0.1 * b3.r * fin;
        float mouille = 1.0 - smoothstep(uMer + 0.12, uMer + 0.55, vMonde.y + (b2.g - 0.5) * 0.22); sable = mix(sable, ${lin("#b99c6a")}, mouille * 0.8);
        float laisse = smoothstep(0.05, 0.0, abs(vMonde.y - 1.02 + (b2.a - 0.5) * 0.3) - 0.02) * smoothstep(0.45, 0.6, b3.a) * step(0.0, d); sable = mix(sable, ${lin("#8b7a55")}, laisse * 0.32);
        vec3 col = mix(herbe, sable, smoothstep(-13.0, -6.0, d + (b2.r - 0.5) * 9.0));
        // pentes raides de l'ouest : marnes grises
        col = mix(col, mix(${lin("#8d8878")}, ${lin("#6f6d66")}, b2.g), (1.0 - smoothstep(0.62, 0.8, vPlat + (b2.r - 0.5) * 0.1)) * step(p.x, -120.0));
        if (vBord.z < 0.5) {
          // allées de gravier
          float w = max(fwidth(c.b), 0.02); col = mix(col, mix(${lin("#dcc79c")}, ${lin("#cdb585")}, b3.b), 1.0 - smoothstep(-w, w, c.b + (b2.g - 0.5) * 0.25));
          // trottoirs : dalles d'un mètre et demi
          w = max(fwidth(c.r), 0.02); vec2 j = abs(fract(p / 1.5) - 0.5); float joint = smoothstep(0.47, 0.49, max(j.x, j.y)) * fin;
          vec3 trot = mix(${lin("#d8cebd")}, ${lin("#cbbfab")}, b2.b); col = mix(col, trot * (1.0 - 0.14 * joint), 1.0 - smoothstep(-w, w, c.r - 1.9));
          // places : pavés en damier chaud
          float wp = max(fwidth(c.g), 0.02); vec2 q = p / 2.4, g = floor(q), f = abs(fract(q) - 0.5); float dam = mod(g.x + g.y, 2.0), jp = smoothstep(0.475, 0.49, max(f.x, f.y)); vec2 r = abs(fract(p / 0.6) - 0.5); float petit = smoothstep(0.42, 0.48, max(r.x, r.y));
          float loin = 1.0 - smoothstep(0.3, 1.2, px); vec3 pave = mix(${lin("#e2cfae")}, ${lin("#d3b793")}, mix(0.5, dam, loin) * 0.75 + (b2.r - 0.5) * 0.4); pave *= 1.0 - 0.2 * jp * fin - 0.09 * petit * fin; pave = mix(pave, ${lin("#f0e4cb")}, smoothstep(-0.7, -0.6, c.g) * 0.8);
          vec2 z = p - vec2(-33.6, 0.0); float ro = length(z); if (ro < 7.5) { // rosace du parvis
            float wr = max(fwidth(ro), 0.02), an = atan(z.y, z.x), et = abs(fract(an / 6.28318 * 8.0) - 0.5) * 2.0, br = mix(2.2, 5.6, et); vec3 ros = mix(${lin("#efe1c4")}, ${lin("#c9795a")}, (1.0 - smoothstep(br - wr, br + wr, ro)) * smoothstep(1.5 - wr, 1.5 + wr, ro)); ros = mix(ros, ${lin("#8ea0a8")}, 1.0 - smoothstep(1.0 - wr, 1.0 + wr, ro)); ros = mix(ros, ${lin("#b9a27c")}, (1.0 - smoothstep(0.05, 0.05 + wr, abs(ro - 1.5))) + (1.0 - smoothstep(0.05, 0.05 + wr, abs(ro - 5.9)))); ros = mix(ros, ${lin("#c9795a")}, smoothstep(6.3 - wr, 6.3 + wr, ro) * (1.0 - smoothstep(6.9 - wr, 6.9 + wr, ro)));
            ros *= 1.0 - 0.1 * petit * fin; pave = mix(pave, ros, 1.0 - smoothstep(7.2 - wr, 7.2 + wr, ro)); }
          col = mix(col, pave, 1.0 - smoothstep(-wp, wp, c.g));
          // chaussée : enrobé, caniveau et bordure claire
          vec3 route = mix(${lin("#7b7e84")}, ${lin("#6c6f76")}, b2.g) * (0.96 + 0.08 * b3.r * fin); route = mix(route, ${lin("#5d6067")}, smoothstep(-0.45, -0.12, c.r) * 0.7);
          col = mix(col, ${lin("#efe8da")}, 1.0 - smoothstep(-w, w, c.r - 0.2)); col = mix(col, route, 1.0 - smoothstep(-w, w, c.r));
        } else {
          // digue : dalles claires, bande de brique au milieu, liseré côté mer
          float s = vBord.y; vec2 q = vec2(s / 2.0, d / 1.25), f = abs(fract(q) - 0.5); float j = smoothstep(0.47, 0.49, max(f.x, f.y)) * fin;
          vec3 dalle = mix(${lin("#ead9bd")}, ${lin("#dfcaa6")}, mod(floor(q.x) + floor(q.y), 2.0) * 0.6 * fin + b2.r * 0.4); float bande = smoothstep(1.1, 1.0, abs(d + 6.6)); vec2 r = vec2(s / 0.5, d / 0.25), h = abs(fract(vec2(r.x + 0.5 * mod(floor(r.y), 2.0), r.y)) - 0.5);
          dalle = mix(dalle, ${lin("#c9825f")} * (0.92 + 0.16 * b3.g) * (1.0 - 0.18 * smoothstep(0.4, 0.48, max(h.x, h.y)) * fin), bande); dalle = mix(dalle, ${lin("#f6efe0")}, smoothstep(0.16, 0.12, abs(abs(d + 6.6) - 1.2)));
          col = dalle * (1.0 - 0.13 * j * (1.0 - bande)); }
        diffuseColor.rgb = col; }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.32) * gHalo * uNuit * 0.95;");
  };
  return m;
}

/** Eau : mer (marée, vagues qui déferlent, écume) ou mares (calme: true). */
export function matiereEau({ calme = false, niveau = null } = {}) {
  const nx = XS.length - 2 * BORD, nz = ZS.length - 2 * BORD, tex = lisseTex(new THREE.DataTexture(demi(nx * nz, (i) => GRILLE[(Math.floor(i / nx) + BORD) * XS.length + (i % nx) + BORD]), nx, nz, THREE.RedFormat, THREE.HalfFloatType));
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: calme ? { CALME: 1 } : {}, uniforms: { ...COMMUN, tHaut: { value: tex }, tBruit: { value: bruit }, uNiveau: niveau === null ? COMMUN.uMer : { value: niveau }, uBoite: { value: new THREE.Vector4(XS[BORD] - PAS / 2, ZS[BORD] - PAS / 2, nx * PAS, nz * PAS) } },
    vertexShader: `varying vec3 vP; uniform float uNiveau; void main() { vec4 p = modelMatrix * vec4(position, 1.0); p.y = uNiveau; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `precision highp float; varying vec3 vP; uniform sampler2D tHaut, tBruit; uniform vec4 uBoite; uniform float uTemps, uNiveau, uNuit, uBrume; uniform vec3 uSoleil, uSoleilC, uHorizon, uZenith;
    void main() {
      vec2 p = vP.xz, uv = (p - uBoite.xy) / uBoite.zw; vec2 bords = smoothstep(vec2(0.0), vec2(0.02), uv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - uv);
      float prof = uNiveau - texture2D(tHaut, uv).r; prof = mix(7.0, prof, bords.x * bords.y); if (prof < -0.05) discard;
      float t = uTemps; vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
      vec4 a = texture2D(tBruit, p * 0.021 + vec2(t * 0.006, t * 0.004)), b = texture2D(tBruit, p * 0.057 - vec2(t * 0.011, -t * 0.007)), c = texture2D(tBruit, p * 0.17 + vec2(-t * 0.02, t * 0.03));
      float calmeLoin = 1.0 / (1.0 + dist * 0.004); vec2 pentes = ((a.rg - 0.5) * 0.35 + (b.gb - 0.5) * 0.3 + (c.ba - 0.5) * 0.28 / (1.0 + dist * 0.03)) * calmeLoin;
      #ifdef CALME
      pentes *= 0.35;
      #endif
      vec3 N = normalize(vec3(pentes.x, 1.0, pentes.y));
      vec3 jour = mix(${lin("#9fd6c4")}, ${lin("#3f9fb0")}, smoothstep(0.1, 1.4, prof)); jour = mix(jour, ${lin("#2a7896")}, smoothstep(1.2, 5.0, prof)); 
      #ifdef CALME
      jour = mix(${lin("#8dbb9a")}, ${lin("#4f94a0")}, smoothstep(0.0, 0.6, prof));
      #endif
      jour *= 0.86 + 0.28 * b.r; float lum = dot(uHorizon, vec3(0.3, 0.5, 0.2)); vec3 col = jour * (0.12 + lum * 1.0);
      float fres = 0.04 + 0.62 * pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 R = reflect(-V, N); vec3 ciel = mix(uHorizon, uZenith, smoothstep(0.0, 0.5, abs(R.y))); col = mix(col, ciel, fres);
      float ecl = pow(max(dot(normalize(uSoleil + V), N), 0.0), 260.0); col += uSoleilC * ecl * 1.5;
      float mousse = 0.0;
      #ifndef CALME
      float ph = prof * 1.55 + t * 0.085 + (a.b - 0.5) * 1.1, f = fract(ph); // rouleaux parallèles au rivage, qui avancent vers le sable
      float crete = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.05, 0.34, f)); mousse = crete * smoothstep(1.9, 0.5, prof) * smoothstep(0.32, 0.62, c.r + crete * 0.25);
      mousse = max(mousse, smoothstep(0.13 + 0.06 * sin(t * 0.5 + a.r * 9.0), 0.0, prof) * 0.85);
      mousse = max(mousse, smoothstep(0.86, 0.95, b.r * 0.6 + c.g * 0.55) * 0.35 * smoothstep(2.0, 5.0, prof) * calmeLoin);
      #endif
      col = mix(col, vec3(0.95, 0.98, 1.0) * (0.15 + lum), mousse);
      float voile = 1.0 - exp(-uBrume * uBrume * dist * dist); col = mix(col, uHorizon, voile);
      gl_FragColor = vec4(col, max(smoothstep(0.0, 0.75, prof) * 0.55 + 0.36, mousse));
      #include <colorspace_fragment>
    }` });
}

/** Tous les bâtiments et objets : couleurs par sommet, attribut lum = 1 sur les vitres et les lampes. */
export function matiereVille(plus = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...plus });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNuit: COMMUN.uNuit, uTrous: TROUS.uTrous, uNbTrous: TROUS.uNbTrous });
    s.vertexShader = "attribute float lum; varying float vLum;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLum = lum;");
    s.fragmentShader = "varying float vLum; uniform float uNuit; uniform vec4 uTrous[12]; uniform int uNbTrous;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      for (int i = 0; i < 12; i++) { if (i >= uNbTrous) break; vec4 q = uTrous[i]; if (vViewPosition.z > q.w) continue; float d = distance(gl_FragCoord.xy, q.xy) / q.z; if (d < 1.0 && (d < 0.72 || fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))) > (d - 0.72) / 0.28)) discard; }`).replace("#include <emissivemap_fragment>", `{ float haut = max(max(vColor.r, vColor.g), vColor.b), bas = min(min(vColor.r, vColor.g), vColor.b); totalEmissiveRadiance += vLum * uNuit * mix(vColor.rgb * 1.5, vec3(1.0, 0.66, 0.27), smoothstep(0.16, 0.32, bas / max(haut, 0.001))); }`); };
  m.customProgramCacheKey = () => "villers-ville"; return m;
}
