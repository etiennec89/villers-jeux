// Matières de la ville : sol peint par calcul (aucune image), mer, bâtiments. Uniformes communs : COMMUN (heure, marée, brume).
import * as THREE from "../kart/vendor/three.module.min.js";
import { champs, GRILLE, XS, ZS, BORD, PAS } from "./terrain.js";
import { tirage, BOITE, ROSACE } from "./plan.js";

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
  const c = champs(pas), tex = lisseTex(new THREE.DataTexture(c.octets, c.w, c.h, THREE.RGBAFormat)), sols = new THREE.TextureLoader().load(new URL("./sols.png", import.meta.url).href); sols.flipY = false; sols.generateMipmaps = true; sols.minFilter = THREE.LinearMipmapLinearFilter;
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, COMMUN, { tChamps: { value: tex }, tBruit: { value: bruit }, uBoite: { value: new THREE.Vector4(c.x0, c.z0, c.lx, c.lz) }, tSols: { value: sols }, uSols: { value: new THREE.Vector4(BOITE.x0, BOITE.z0, BOITE.x1 - BOITE.x0, BOITE.z1 - BOITE.z0) } });
    s.vertexShader = "attribute vec3 bord; varying vec3 vBord; varying vec3 vMonde; varying float vPlat;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vBord = bord; vMonde = position; vPlat = normal.y;");
    s.fragmentShader = "varying vec3 vBord; varying vec3 vMonde; varying float vPlat; uniform sampler2D tChamps, tBruit, tSols; uniform vec4 uBoite, uSols; uniform float uNuit, uMer;\nfloat gHalo;\n" + s.fragmentShader
      .replace("#include <color_fragment>", `
      { vec2 p = vMonde.xz; vec4 c = texture2D(tChamps, (p - uBoite.xy) / uBoite.zw); c.rgb = c.rgb * 12.75 - 4.0; c.a *= 1.2; vec2 us = (p - uSols.xy) / uSols.zw; vec3 so = texture2D(tSols, us).rgb; { vec2 k = step(vec2(0.0), us) * step(us, vec2(1.0)); so = mix(vec3(0.0, 0.0, 0.4), so, k.x * k.y); } vec4 b1 = texture2D(tBruit, p * 0.0041), b2 = texture2D(tBruit, p * 0.043), b3 = texture2D(tBruit, p * 0.31);
        float px = max(fwidth(p.x), fwidth(p.y)), fin = 1.0 - smoothstep(0.05, 0.22, px), d = vBord.x; gHalo = c.a;
        // herbe et prés
        vec3 herbe = mix(${lin("#78a552")}, ${lin("#94b95f")}, smoothstep(0.3, 0.7, b2.r)); herbe = mix(herbe, ${lin("#84ad50")}, b3.g * 0.5 * fin);
        herbe = mix(herbe, ${lin("#b7c270")}, smoothstep(0.5, 0.7, b1.r) * 0.5); herbe = mix(herbe, ${lin("#6b9c49")}, smoothstep(0.52, 0.72, b1.g) * 0.6);
        // cours, terrasses et stationnements lus sur la photo aérienne ; trottoirs et placettes dans le domaine public
        { vec3 gravier = mix(${lin("#d9c9a8")}, ${lin("#c4b594")}, b2.b); gravier = mix(gravier, ${lin("#a7a49c")}, smoothstep(0.62, 0.34, so.b) * 0.7); herbe *= 0.86 + 0.3 * so.b; vec2 j = abs(fract(p / 0.6) - 0.5); gravier *= 1.0 - 0.07 * smoothstep(0.42, 0.48, max(j.x, j.y)) * fin;
          herbe = mix(herbe, gravier, smoothstep(0.55, 0.8, so.r + (b3.g - 0.5) * 0.18)); vec2 q = abs(fract(p / vec2(1.2, 0.6)) - 0.5); vec3 rouge = mix(${lin("#c08a76")}, ${lin("#b07c6a")}, b2.g) * (1.0 - 0.1 * smoothstep(0.46, 0.49, max(q.x, q.y)) * fin); herbe = mix(herbe, rouge, step(-560.0, p.x) * smoothstep(0.45, 0.6, so.g) * max(smoothstep(0.3, 0.6, so.r), smoothstep(-130.0, -90.0, d) * step(-400.0, p.x) * step(p.x, 470.0))); }
        // sable : sec, puis mouillé près de l'eau
        vec3 sable = mix(${lin("#f0dba6")}, ${lin("#e2c788")}, smoothstep(0.3, 0.75, b2.b)); sable *= 0.95 + 0.1 * b3.r * fin;
        float mouille = 1.0 - smoothstep(uMer + 0.12, uMer + 0.55, vMonde.y + (b2.g - 0.5) * 0.22); sable = mix(sable, ${lin("#b99c6a")}, mouille * 0.8);
        float laisse = smoothstep(0.05, 0.0, abs(vMonde.y - 1.02 + (b2.a - 0.5) * 0.3) - 0.02) * smoothstep(0.45, 0.6, b3.a) * step(0.0, d); sable = mix(sable, ${lin("#8b7a55")}, laisse * 0.32);
        vec3 col = mix(herbe, sable, smoothstep(-2.0, 0.5, d + (b2.r - 0.5) * 1.5));
        // pentes raides de l'ouest : marnes grises
        col = mix(col, mix(${lin("#8d8878")}, ${lin("#6f6d66")}, b2.g), (1.0 - smoothstep(0.62, 0.8, vPlat + (b2.r - 0.5) * 0.1)) * step(p.x, -640.0));
        if (vBord.z < 0.5 && d < 0.4) {
          // allées de gravier
          float w = max(fwidth(c.b), 0.02); col = mix(col, mix(${lin("#dcc79c")}, ${lin("#cdb585")}, b3.b), 1.0 - smoothstep(-w, w, c.b + (b2.g - 0.5) * 0.25));
          // trottoirs : dalles d'un mètre et demi
          w = max(fwidth(c.r), 0.02); vec2 j = abs(fract(p / 1.5) - 0.5); float joint = smoothstep(0.47, 0.49, max(j.x, j.y)) * fin;
          vec3 trot = mix(${lin("#c79a88")}, ${lin("#b98b7a")}, b2.b); col = mix(col, trot * (1.0 - 0.14 * joint), 1.0 - smoothstep(-w, w, c.r - 1.7));
          // places : pavés en damier chaud
          float wp = max(fwidth(c.g), 0.02); vec2 q = p / 2.4, g = floor(q), f = abs(fract(q) - 0.5); float dam = mod(g.x + g.y, 2.0), jp = smoothstep(0.475, 0.49, max(f.x, f.y)); vec2 r = abs(fract(p / 0.6) - 0.5); float petit = smoothstep(0.42, 0.48, max(r.x, r.y));
          float loin = 1.0 - smoothstep(0.3, 1.2, px); vec3 pave = mix(${lin("#e2cfae")}, ${lin("#d3b793")}, mix(0.5, dam, loin) * 0.75 + (b2.r - 0.5) * 0.4); pave *= 1.0 - 0.2 * jp * fin - 0.09 * petit * fin; pave = mix(pave, ${lin("#f0e4cb")}, smoothstep(-0.7, -0.6, c.g) * 0.8);
          vec2 z = p - vec2(${ROSACE.x.toFixed(1)}, ${ROSACE.z.toFixed(1)}); float ro = length(z); if (ro < 7.5) { // rosace du parvis
            float wr = max(fwidth(ro), 0.02), an = atan(z.y, z.x), et = abs(fract(an / 6.28318 * 8.0) - 0.5) * 2.0, br = mix(2.2, 5.6, et); vec3 ros = mix(${lin("#efe1c4")}, ${lin("#c9795a")}, (1.0 - smoothstep(br - wr, br + wr, ro)) * smoothstep(1.5 - wr, 1.5 + wr, ro)); ros = mix(ros, ${lin("#8ea0a8")}, 1.0 - smoothstep(1.0 - wr, 1.0 + wr, ro)); ros = mix(ros, ${lin("#b9a27c")}, (1.0 - smoothstep(0.05, 0.05 + wr, abs(ro - 1.5))) + (1.0 - smoothstep(0.05, 0.05 + wr, abs(ro - 5.9)))); ros = mix(ros, ${lin("#c9795a")}, smoothstep(6.3 - wr, 6.3 + wr, ro) * (1.0 - smoothstep(6.9 - wr, 6.9 + wr, ro)));
            ros *= 1.0 - 0.1 * petit * fin; pave = mix(pave, ros, 1.0 - smoothstep(7.2 - wr, 7.2 + wr, ro)); }
          col = mix(col, pave, 1.0 - smoothstep(-wp, wp, c.g));
          // chaussée : enrobé, caniveau et bordure claire
          vec3 route = mix(${lin("#7b7e84")}, ${lin("#6c6f76")}, b2.g) * (0.96 + 0.08 * b3.r * fin); route = mix(route, ${lin("#5d6067")}, smoothstep(-0.45, -0.12, c.r) * 0.7);
          col = mix(col, ${lin("#d8d1c2")}, 1.0 - smoothstep(-w, w, c.r - 0.13)); col = mix(col, route, 1.0 - smoothstep(-w, w, c.r));
        } else if (vBord.z > 0.5) {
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

/** Les vraies maisons (maisons.js) : tout le détail des façades, des toits et des clôtures est dessiné ici, en mètres.
 *  metre = (le long du mur, hauteur au-dessus du seuil) ; info = (longueur, hauteur du mur, code, graine) ; volet = seconde couleur. */
export function matiereMaison() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uNuit: COMMUN.uNuit, uTrous: TROUS.uTrous, uNbTrous: TROUS.uNbTrous, tBruit: { value: bruit } });
    s.vertexShader = "attribute vec2 metre; attribute vec4 info, volet; varying vec2 vMetre; varying vec4 vInfo; varying vec3 vVolet;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vMetre = metre; vInfo = info; vVolet = volet.rgb;");
    s.fragmentShader = `varying vec2 vMetre; varying vec4 vInfo; varying vec3 vVolet; uniform float uNuit; uniform vec4 uTrous[12]; uniform int uNbTrous; uniform sampler2D tBruit; float gLum = 0.0;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float cadre(vec2 q, vec2 c, vec2 h, float w) { vec2 d = abs(q - c) - h; return 1.0 - smoothstep(-w, w, max(d.x, d.y)); }
      vec3 facade(vec3 mur, float code, vec2 p, float px) {
        float st = mod(code, 10.0), ty = floor(code / 10.0 + 0.01), L = vInfo.x, H = vInfo.y, g = vInfo.w, w = max(px, 0.008) * 0.75, fin = 1.0 - smoothstep(0.035, 0.13, px), mi = 1.0 - smoothstep(0.12, 0.5, px);
        float n = max(1.0, floor(H / 2.9 + 0.35)), fh = H / n, et = floor(p.y / fh), y = p.y - et * fh, nb = max(1.0, floor(L / (st == 4.0 ? 3.6 : 2.7) + 0.35)), lb = L / nb, ix = floor(clamp(p.x / lb, 0.0, nb - 0.01)), x = p.x - (ix + 0.5) * lb; vec4 br = texture2D(tBruit, (p + g * 37.0) * 0.11);
        vec3 clair = ${lin("#f3ead8")}, col = mur * (0.93 + 0.14 * br.r), bord = clair; float coin = min(p.x, L - p.x);
        if (st < 0.5) { bord = g > 0.55 ? ${lin("#b9694b")} : clair; if (g > 0.4 && L > 3.0) { float k = step(coin, 0.24 + 0.12 * step(0.5, fract(p.y / 0.56))); col = mix(col, bord * (0.94 + 0.1 * br.g), k * mi); } }
        else if (st < 1.5) { float r = floor(p.y / 0.11); vec2 q = vec2(fract(p.x / 0.32 + 0.5 * mod(r, 2.0)), fract(p.y / 0.11)); float j = max(step(q.x, 0.05), step(q.y, 0.13)); col *= 0.86 + 0.26 * h21(vec2(floor(p.x / 0.32 + 0.5 * mod(r, 2.0)), r)) * fin + 0.13 * (1.0 - fin); col = mix(col, ${lin("#cdb294")}, j * 0.32 * fin); col = mix(col, clair, max(cadre(vec2(0.0, y), vec2(0.0, 0.1), vec2(9.0, 0.1), w) * step(0.5, et), step(coin, 0.22 + 0.12 * step(0.5, fract(p.y / 0.6))) * step(3.0, L)) * 0.88); }
        else if (st < 2.5) { float r = floor(p.y / 0.3); vec2 q = vec2(fract(p.x / 0.62 + 0.37 * mod(r, 3.0)), fract(p.y / 0.3)); col *= 0.9 + 0.2 * h21(vec2(floor(p.x / 0.62 + 0.37 * mod(r, 3.0)), r)) * mi; col *= 1.0 - 0.22 * max(step(q.x, 0.03), step(q.y, 0.07)) * fin; }
        else if (st < 3.5) { if (et < 0.5 && n > 1.5) { col = mix(mur, ${lin("#d8c6a2")}, step(0.5, g)); } else { vec3 bois = g < 0.45 ? ${lin("#5b3a27")} : g < 0.7 ? ${lin("#7c3a2c")} : g < 0.85 ? ${lin("#3f5f4c")} : ${lin("#4d6478")}; float np = max(2.0, floor(lb / 0.62 + 0.5)), lp = lb / np, q = abs(fract(p.x / lp + 0.5) - 0.5) * lp, T = 1.0 - smoothstep(0.065 - w, 0.065 + w, q); T = max(T, 1.0 - smoothstep(0.09 - w, 0.09 + w, min(y, fh - y))); T = max(T, 1.0 - smoothstep(0.06 - w, 0.06 + w, abs(y - 0.86))); float c = floor(p.x / lp), u = fract(p.x / lp); float dg = abs((mod(c, 2.0) < 0.5 ? u : 1.0 - u) * 0.86 - y) * 0.8; T = max(T, (1.0 - smoothstep(0.05 - w, 0.05 + w, dg)) * step(y, 0.86)); if (p.y > H) { float c2 = abs(fract(p.x / 0.7) - 0.5) * 0.7; T = max(1.0 - smoothstep(0.07 - w, 0.07 + w, 0.35 - c2), 1.0 - smoothstep(0.08 - w, 0.08 + w, abs(p.y - H - 1.3))); } col = mix(col, bois * (0.85 + 0.3 * br.b), T); } }
        else if (st < 4.5) { col = mix(col, vec3(0.62, 0.6, 0.56), cadre(vec2(0.0, y), vec2(0.0, 0.07), vec2(99.0, 0.07), w) * step(0.5, et) * 0.7); }
        else { float q = fract(p.x / 0.17); col *= 0.86 + 0.24 * h21(vec2(floor(p.x / 0.17), 3.0)) * mi; col *= 1.0 - 0.3 * step(q, 0.09) * fin; }
        if (p.y < 0.42 && st != 5.0 && ty < 4.0) col = mix(${lin("#b3a58c")}, ${lin("#9d907a")}, br.g) * (st == 1.0 ? 0.9 : 1.0);
        col *= 1.0 - 0.16 * smoothstep(0.9, 0.0, H - p.y) * step(p.y, H); col *= 0.9 + 0.1 * smoothstep(0.0, 1.6, p.y);
        if (ty < 0.5 || p.y > H || p.y < 0.0 || lb < 1.3) return col;
        float r = h21(vec2(ix + 1.7, et + g * 91.0)), lit = step(0.52, r); vec3 verre = mix(${lin("#2c3f50")}, ${lin("#7fa0b5")}, clamp(y / 2.6 + (r - 0.5) * 0.4, 0.0, 1.0) * 0.6 + 0.1 * br.a);
        if (ty > 3.5 && ty < 4.5) { float o = cadre(p, vec2(L * 0.5, H * 0.5 + 0.02), vec2(L * 0.5 - 0.14, H * 0.5 - 0.12), w), v = cadre(p, vec2(L * 0.5, H * 0.5 + 0.02), vec2(L * 0.5 - 0.21, H * 0.5 - 0.19), w) * (1.0 - cadre(p, vec2(L * 0.5, H * 0.5), vec2(0.03, 9.0), w)) * (1.0 - cadre(p, vec2(L * 0.5, H * 0.62), vec2(9.0, 0.025), w)); col = mix(col, ${lin("#fbfaf4")}, o); gLum = v * lit; return mix(col, verre, v); }
        if (ty > 4.5) { float u = abs(fract(p.x / 1.05) - 0.5) * 1.05, k = (1.0 - smoothstep(0.045 - w, 0.045 + w, 0.525 - u)); k = max(k, max(cadre(p, vec2(0.0, 0.3), vec2(999.0, 0.3), w), cadre(p, vec2(0.0, H - 0.15), vec2(999.0, 0.32), w))); k = max(k, cadre(p, vec2(0.0, 2.25), vec2(999.0, 0.03), w)); gLum = (1.0 - k) * 0.75; return mix(mix(${lin("#4b6470")}, ${lin("#c9d6d6")}, 0.35 + 0.4 * br.r), mur, k); }
        if (ty > 2.5 && et < 0.5) { float porte = step(0.5, mod(ix + floor(g * 7.0), 2.0)), b0 = porte > 0.5 && abs(x) < 0.55 ? 0.06 : 0.55, v = cadre(vec2(x, y), vec2(0.0, (b0 + 2.3) * 0.5), vec2(lb * 0.5 - 0.17, (2.3 - b0) * 0.5), w); v *= 1.0 - porte * (1.0 - smoothstep(0.04 - w, 0.04 + w, abs(abs(x) - 0.58))); vec3 dev = vVolet * (0.86 + 0.2 * br.r); dev = mix(dev, dev * 0.75, cadre(vec2(x, y), vec2(0.0, 0.28), vec2(lb * 0.5 - 0.25, 0.17), w)); col = mix(col, dev, step(y, min(2.95, fh))); vec3 vit = mix(${lin("#3a4a52")}, ${lin("#e8d9b4")}, 0.35 * step(0.35, r) + 0.25 * smoothstep(1.6, 0.6, y)); gLum = v; col = mix(col, vit, v); col = mix(col, clair, cadre(vec2(x, y), vec2(0.0, 2.55), vec2(lb * 0.32, 0.045), w) * 0.9); return col; }
        bool entree = ty > 1.5 && ty < 2.5 && et < 0.5 && abs(ix - floor(nb * 0.5)) < 0.5; if (!entree && r < 0.07) return col;
        float hw = min(st == 4.0 ? 1.05 : 0.48, lb * 0.5 - 0.22), y0 = st == 4.0 && et > 0.5 ? 0.1 : 0.82, y1 = min(st == 4.0 ? 2.3 : 2.3, fh - 0.28); if (y1 - y0 < 0.6) return col; vec2 q = vec2(x, y);
        if (entree) { hw = min(0.52, hw); float o = cadre(q, vec2(0.0, 1.2), vec2(hw + 0.16, 1.24), w), v = cadre(q, vec2(0.0, 1.07), vec2(hw, 1.07), w), i = cadre(q, vec2(0.0, 1.62), vec2(hw - 0.17, 0.32), w); col = mix(col, bord, o); vec3 pt = g > 0.8 ? ${lin("#fbfaf4")} : vVolet * 0.8; if (dot(pt, vec3(0.33)) > 0.75) pt = ${lin("#8a4b2c")}; pt *= 1.0 - 0.25 * cadre(q, vec2(0.0, 0.62), vec2(hw - 0.17, 0.42), w); col = mix(col, pt, v); gLum = i * 0.8; return mix(col, verre, i); }
        vec2 c = vec2(0.0, (y0 + y1) * 0.5), hh = vec2(hw, (y1 - y0) * 0.5); if (st < 3.5 && st != 3.0) col = mix(col, bord * (0.95 + 0.08 * br.g), cadre(q, c + vec2(0.0, 0.03), hh + vec2(0.13, 0.17), w));
        if (st != 4.0 && fract(g * 7.31) > 0.22 && lb > 1.9) { float e = min(0.27, (lb * 0.5 - hw) * 0.5 - 0.03); vec2 qv = vec2(abs(x) - hw - 0.03 - e, y); float v = cadre(qv, vec2(0.0, c.y), vec2(e, hh.y + 0.02), w); vec3 vo = vVolet * (0.92 + 0.12 * br.b); vo *= 1.0 - 0.2 * step(fract(y / 0.09), 0.35) * fin * step(abs(qv.x), e - 0.05); vo *= 1.0 - 0.25 * step(abs(abs(y - c.y) - hh.y * 0.62), 0.035) * mi; col = mix(col, vo, v); }
        float o = cadre(q, c, hh, w), v = cadre(q, c, hh - vec2(0.075), w); float me = max(1.0 - smoothstep(0.035 - w, 0.035 + w, abs(x)), st == 4.0 ? 0.0 : 1.0 - smoothstep(0.02 - w, 0.02 + w, abs(abs(y - c.y - 0.1) - 0.27))); v *= 1.0 - me; col = mix(col, ${lin("#f6f4ec")}, o); float rid = step(0.35, fract(r * 17.0)) * smoothstep(0.42, 0.3, abs(abs(x) - hw * 0.9)); vec3 vit = mix(verre, ${lin("#e9e4d6")}, rid * 0.45 * step(abs(x), hw)); vit *= 1.0 - 0.45 * smoothstep(0.22, 0.0, y1 - y); col = mix(col, vit, v); gLum = v * lit;
        col = mix(col, clair * 1.02, cadre(q, vec2(0.0, y0 - 0.05), vec2(hw + 0.14, 0.045), w)); col *= 1.0 - 0.3 * cadre(q, vec2(0.0, y0 - 0.13), vec2(hw + 0.12, 0.03), w) * mi;
        bool balcon = et > 0.5 && (st == 4.0 || (ty > 1.5 && fract(g * 13.7) > 0.45 && abs(ix - floor(nb * 0.5)) < 0.5)); if (balcon) { float bl = min(hw + 0.4, lb * 0.5); float d = max(cadre(q, vec2(0.0, 0.94), vec2(bl, 0.035), w), cadre(q, vec2(0.0, 0.1), vec2(bl, 0.07), w)); d = max(d, cadre(q, vec2(0.0, 0.5), vec2(bl, 0.46), w) * (1.0 - smoothstep(0.018, 0.03, abs(fract(x / 0.13) - 0.5) * 0.13)) * fin); d = max(d, cadre(q, vec2(0.0, 0.5), vec2(bl, 0.46), w) * 0.35 * (1.0 - fin)); col = mix(col, st == 4.0 ? ${lin("#dfe6e6")} : ${lin("#fbfaf4")}, d); gLum *= 1.0 - d; }
        return col; }
      vec3 couverture(vec3 c, float code, vec2 p, float px) { vec4 b = texture2D(tBruit, p * 0.09 + vInfo.w * 7.0); c *= 0.86 + 0.28 * b.r; if (code > 201.5) return c * (0.94 + 0.12 * texture2D(tBruit, p * 0.6).g); bool tu = code < 200.5; float hr = tu ? 0.27 : 0.2, lr = tu ? 0.22 : 0.24, r = floor(p.y / hr), q = fract(p.y / hr), u = p.x / lr + 0.5 * mod(r, 2.0), f = 1.0 - smoothstep(0.04, 0.16, px); c *= mix(1.0, 0.84 + 0.3 * h21(vec2(floor(u), r)), f); c *= 1.0 - 0.34 * f * smoothstep(0.2, 0.0, q); c *= 1.0 - 0.2 * f * step(fract(u), 0.09); return mix(c, ${lin("#8f9a6a")}, smoothstep(0.66, 0.85, b.g) * 0.3); }
      vec3 enclos(vec3 c, float code, vec2 p, float px) { vec4 b = texture2D(tBruit, p * 0.35 + vInfo.w * 5.0);
        if (code < 300.5) { float u = abs(fract(p.x / 0.17) - 0.5), po = abs(fract(p.x / 2.4 + 0.5) - 0.5) * 2.4; if (px < 0.05 && po > 0.07 && p.y > 0.08 && ((u > 0.33 && abs(p.y - 0.32) > 0.045 && abs(p.y - 0.85) > 0.045) || p.y > 1.12 - u * 0.22)) discard; return c * (0.93 + 0.1 * b.r) * (1.0 - 0.25 * step(0.05, px) * smoothstep(0.25, 0.4, u)); }
        if (code < 301.5) { vec4 d = texture2D(tBruit, p * 1.3); return c * (0.62 + 0.42 * b.r + 0.4 * d.g * (1.0 - smoothstep(0.05, 0.3, px))) * (0.72 + 0.34 * clamp(p.y / 1.4, 0.0, 1.0)); }
        if (code < 302.5) { float f = 1.0 - smoothstep(0.04, 0.14, px), r = floor(p.y / 0.13); vec2 q = vec2(fract(p.x / 0.36 + 0.5 * mod(r, 2.0)), fract(p.y / 0.13)); c *= 0.9 + 0.2 * h21(vec2(floor(p.x / 0.36 + 0.5 * mod(r, 2.0)), r)) * f; c = mix(c, c * 0.72, max(step(q.x, 0.05), step(q.y, 0.12)) * 0.6 * f); return mix(c, ${lin("#efe6d2")}, step(vInfo.y - 0.12, p.y)); }
        if (code < 303.5) return c * (0.86 + 0.24 * h21(vec2(floor(p.x / 0.15), 1.0))) * (1.0 - 0.4 * step(fract(p.x / 0.15), 0.1) * (1.0 - smoothstep(0.03, 0.1, px)));
        if (code < 304.5) return c * (0.94 + 0.1 * b.g); if (code > 305.5) { vec2 u = abs(fract(p / 0.1) - 0.5); float bande = code > 306.5 ? step(vInfo.y - 0.07, p.y) : step(abs(fract(p.x / 3.0 + 0.5) - 0.5) * 3.0, 0.05); if (bande < 0.5 && (px < 0.03 ? max(u.x, u.y) < 0.42 : fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))) > 0.3)) discard; return code > 306.5 && bande > 0.5 ? vec3(0.95) : c; } return mix(${lin("#fbfaf4")}, c, step(0.5, fract(p.x / 0.9))); }
    ` + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      for (int i = 0; i < 12; i++) { if (i >= uNbTrous) break; vec4 q = uTrous[i]; if (vViewPosition.z > q.w) continue; float d = distance(gl_FragCoord.xy, q.xy) / q.z; if (d < 1.0 && (d < 0.72 || fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))) > (d - 0.72) / 0.28)) discard; }`)
      .replace("#include <color_fragment>", `{ float code = floor(vInfo.z + 0.5), px = max(length(vec2(dFdx(vMetre.x), dFdy(vMetre.x))), length(vec2(dFdx(vMetre.y), dFdy(vMetre.y)))); vec3 c = vColor.rgb; diffuseColor.rgb = code < 100.0 ? facade(c, code, vMetre, px) : code < 250.0 ? couverture(c, code, vMetre, px) : enclos(c, code, vMetre, px); }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vec3(1.0, 0.68, 0.3) * gLum * uNuit * 1.05;"); };
  m.customProgramCacheKey = () => "villers-maison"; return m;
}
