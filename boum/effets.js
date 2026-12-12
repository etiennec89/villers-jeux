/* Villers Boum ! — effets visuels : particules, flammes qui se propagent case par case, débris, tremblement d'écran,
   flash, arrêt sur image (hitstop). Ce module ne fait que réagir aux événements de la simulation et LIT l'état :
   il ne le modifie jamais.
   API : const fx = creerEffets(scene, calque)
         fx.explosion(e, t)            événement "explosion" (flammes en croix, étincelles, fumée)
         fx.emettre({...})             une particule ; fx.etincelles / fumee / poussiere / pouf / confettis / etoiles
         fx.debris(x, z, couleurs, n)  morceaux de bloc qui volent et rebondissent
         fx.secousse(force)            tremblement d'écran (amplitude plafonnée à 0,15 case)
         fx.flash(force, couleur)      flash plein écran (élément #flash de index.html)
         fx.arretSurImage(duree)       gèle la simulation (jeu.js appelle fx.gel(dt) dans sa boucle)
         fx.maj(dt, t, camera, hauteurPx) → décalage de caméra {x, z}
         fx.vider()                    remet tout à zéro entre deux manches */
import * as THREE from "../kart/vendor/three.module.min.js";

/* réglages purement visuels (les réglages de jeu sont dans regles.js) */
export const FX = {
  PROPAGATION: 0.04,   // s par case : l'explosion avance case par case
  VIE_FLAMME: 0.55,    // durée d'affichage d'une case de flamme
  SECOUSSE_MAX: 0.15,  // amplitude maximale du tremblement, en cases
  HITSTOP: 0.06        // arrêt sur image à chaque élimination
};
const MAXP = 4000, MAXD = 360, MAXF = 700;

const lisse = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export function creerEffets(scene, calque = 0) {
  const groupe = new THREE.Group(); scene.add(groupe);
  const surCalque = (o) => { o.layers.set(calque); return o; };

  /* ---------- particules : un seul THREE.Points, couleurs en alpha prémultiplié (alpha 0 = additif) ---------- */
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 4), pTaille = new Float32Array(MAXP);
  const pVel = new Float32Array(MAXP * 3), pVie = new Float32Array(MAXP), pVieMax = new Float32Array(MAXP);
  const pC0 = new Float32Array(MAXP * 4), pC1 = new Float32Array(MAXP * 4), pT0 = new Float32Array(MAXP), pT1 = new Float32Array(MAXP);
  const pGrav = new Float32Array(MAXP), pFrein = new Float32Array(MAXP), pSol = new Uint8Array(MAXP);
  let np = 0;
  const geoP = new THREE.BufferGeometry();
  geoP.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  geoP.setAttribute("couleur", new THREE.BufferAttribute(pCol, 4).setUsage(THREE.DynamicDrawUsage));
  geoP.setAttribute("taille", new THREE.BufferAttribute(pTaille, 1).setUsage(THREE.DynamicDrawUsage));
  const matP = new THREE.ShaderMaterial({
    uniforms: { echelle: { value: 500 } },
    vertexShader: `uniform float echelle; attribute vec4 couleur; attribute float taille; varying vec4 vC;
      void main(){ vC = couleur; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, taille * echelle / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec4 vC;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = 1.0 - smoothstep(0.45, 1.0, r); gl_FragColor = vec4(vC.rgb * a, vC.a * a); }`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation
  });
  const points = surCalque(new THREE.Points(geoP, matP)); points.frustumCulled = false; points.renderOrder = 30; groupe.add(points);
  const tmpC = new THREE.Color();
  /* o = { x, y, z, vx, vy, vz, vie, t0, t1 (tailles en cases), c0, c1 (couleurs CSS), a0, a1 (opacité ; 0 = lumière additive), grav, frein, sol } */
  function emettre(o) {
    if (np >= MAXP) return;
    const i = np++, j3 = i * 3, j4 = i * 4;
    pPos[j3] = o.x; pPos[j3 + 1] = o.y || 0; pPos[j3 + 2] = o.z;
    pVel[j3] = o.vx || 0; pVel[j3 + 1] = o.vy || 0; pVel[j3 + 2] = o.vz || 0;
    pVie[i] = 0; pVieMax[i] = o.vie || 0.6; pT0[i] = o.t0 ?? 0.2; pT1[i] = o.t1 ?? pT0[i];
    // particule additive (lumière) si a0 = 0 : e0/e1 donnent l'intensité ; sinon couleur prémultipliée par l'opacité
    const add = (o.a0 ?? 1) === 0, a0 = add ? 0 : o.a0 ?? 1, a1 = add ? 0 : o.a1 ?? a0, k0 = add ? o.e0 ?? 1 : a0, k1 = add ? o.e1 ?? k0 : a1;
    tmpC.set(o.c0 || "#fff").convertLinearToSRGB(); pC0[j4] = tmpC.r * k0; pC0[j4 + 1] = tmpC.g * k0; pC0[j4 + 2] = tmpC.b * k0; pC0[j4 + 3] = a0;
    tmpC.set(o.c1 || o.c0 || "#fff").convertLinearToSRGB(); pC1[j4] = tmpC.r * k1; pC1[j4 + 1] = tmpC.g * k1; pC1[j4 + 2] = tmpC.b * k1; pC1[j4 + 3] = a1;
    pGrav[i] = o.grav || 0; pFrein[i] = o.frein || 0; pSol[i] = o.sol ? 1 : 0;
  }
  function tuerParticule(i) { // échange avec la dernière
    const k = --np; if (i === k) return;
    const c3 = (a) => { a[i * 3] = a[k * 3]; a[i * 3 + 1] = a[k * 3 + 1]; a[i * 3 + 2] = a[k * 3 + 2]; };
    const c4 = (a) => { a[i * 4] = a[k * 4]; a[i * 4 + 1] = a[k * 4 + 1]; a[i * 4 + 2] = a[k * 4 + 2]; a[i * 4 + 3] = a[k * 4 + 3]; };
    c3(pPos); c3(pVel); c4(pC0); c4(pC1);
    pVie[i] = pVie[k]; pVieMax[i] = pVieMax[k]; pT0[i] = pT0[k]; pT1[i] = pT1[k]; pGrav[i] = pGrav[k]; pFrein[i] = pFrein[k]; pSol[i] = pSol[k];
  }
  function majParticules(dt) {
    for (let i = 0; i < np; i++) {
      pVie[i] += dt;
      if (pVie[i] >= pVieMax[i]) { tuerParticule(i); i--; continue; }
      const j3 = i * 3, f = Math.max(0, 1 - pFrein[i] * dt);
      pVel[j3 + 1] -= pGrav[i] * dt; pVel[j3] *= f; pVel[j3 + 1] *= f; pVel[j3 + 2] *= f;
      pPos[j3] += pVel[j3] * dt; pPos[j3 + 1] += pVel[j3 + 1] * dt; pPos[j3 + 2] += pVel[j3 + 2] * dt;
      if (pSol[i] && pPos[j3 + 1] < 0.03) { pPos[j3 + 1] = 0.03; pVel[j3 + 1] *= -0.35; pVel[j3] *= 0.6; pVel[j3 + 2] *= 0.6; }
    }
    for (let i = 0; i < np; i++) {
      const u = pVie[i] / pVieMax[i], j4 = i * 4, w = (u < 0.15 ? 0.4 + 4 * u : 1) * (u > 0.7 ? (1 - u) / 0.3 : 1); // apparition et disparition douces
      for (let c = 0; c < 4; c++) pCol[j4 + c] = (pC0[j4 + c] + (pC1[j4 + c] - pC0[j4 + c]) * u) * w;
      pTaille[i] = pT0[i] + (pT1[i] - pT0[i]) * u;
    }
    geoP.setDrawRange(0, np);
    geoP.attributes.position.needsUpdate = true; geoP.attributes.couleur.needsUpdate = true; geoP.attributes.taille.needsUpdate = true;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function etincelles(x, y, z, n = 10, c = "#ffd36b", v = 3) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, s = rnd(0.4, 1) * v;
      emettre({ x, y, z, vx: Math.cos(a) * s, vy: rnd(1, 3), vz: Math.sin(a) * s, vie: rnd(0.25, 0.5), t0: rnd(0.08, 0.14), t1: 0.02, c0: "#fff7c2", c1: c, a0: 0, e0: 1.2, e1: 0.6, grav: 9, frein: 1.5 }); }
  }
  function fumee(x, z, n = 4, y = 0.4, c = "#7d7468") {
    for (let k = 0; k < n; k++) emettre({ x: x + rnd(-0.25, 0.25), y: y + rnd(0, 0.3), z: z + rnd(-0.25, 0.25), vx: rnd(-0.3, 0.3), vy: rnd(0.6, 1.2), vz: rnd(-0.3, 0.3),
      vie: rnd(0.7, 1.1), t0: rnd(0.35, 0.5), t1: rnd(0.8, 1.1), c0: c, c1: "#c9c2b6", a0: 0.55, a1: 0, frein: 1.2 });
  }
  function poussiere(x, z, n = 8, c = "#e9d3a0", r = 0.35) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283;
      emettre({ x: x + Math.cos(a) * r, y: 0.08, z: z + Math.sin(a) * r, vx: Math.cos(a) * rnd(0.6, 1.4), vy: rnd(0.2, 0.7), vz: Math.sin(a) * rnd(0.6, 1.4),
        vie: rnd(0.4, 0.7), t0: rnd(0.2, 0.3), t1: rnd(0.45, 0.6), c0: c, a0: 0.7, a1: 0, frein: 3 }); }
  }
  function etoiles(x, y, z, n = 8) {
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283;
      emettre({ x, y, z, vx: Math.cos(a) * 2.2, vy: rnd(0.5, 2), vz: Math.sin(a) * 2.2, vie: 0.6, t0: 0.22, t1: 0.05, c0: "#fff27a", c1: "#ffb000", a0: 0, e0: 1.3, frein: 2.5 }); }
  }
  function pouf(x, y, z, couleur = "#ffffff") { // nuage de fin de dessin animé
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283;
      emettre({ x: x + Math.cos(a) * 0.15, y: y + rnd(-0.1, 0.1), z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * rnd(1.4, 2.2), vy: rnd(-0.3, 0.6), vz: Math.sin(a) * rnd(1.4, 2.2),
        vie: rnd(0.45, 0.7), t0: 0.45, t1: 0.75, c0: "#ffffff", c1: couleur, a0: 0.95, a1: 0, frein: 4.5 }); }
    etoiles(x, y + 0.1, z, 7);
  }
  function confettis(x, y, z, n = 40, couleurs = ["#ff4d6d", "#ffd23f", "#3bceac", "#5fa8ff", "#ffffff", "#c77dff"]) {
    for (let k = 0; k < n; k++) emettre({ x: x + rnd(-1, 1), y, z: z + rnd(-1, 1), vx: rnd(-1.5, 1.5), vy: rnd(2, 5), vz: rnd(-1.5, 1.5), vie: rnd(1.6, 2.4),
      t0: 0.12, t1: 0.1, c0: couleurs[k % couleurs.length], a0: 1, a1: 1, grav: 4, frein: 1.4 });
  }

  /* ---------- débris de blocs : petits cubes qui volent et rebondissent (une seule InstancedMesh) ---------- */
  const iDeb = surCalque(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#ffffff" }), MAXD));
  iDeb.count = 0; iDeb.frustumCulled = false; groupe.add(iDeb);
  const deb = [];
  function debris(x, z, couleurs, n = 10, y = 0.4) {
    for (let k = 0; k < n && deb.length < MAXD; k++) { const a = Math.random() * 6.283, s = rnd(1, 3);
      deb.push({ x: x + rnd(-0.25, 0.25), y: y + rnd(-0.1, 0.25), z: z + rnd(-0.25, 0.25), vx: Math.cos(a) * s, vy: rnd(2.5, 5.5), vz: Math.sin(a) * s,
        rx: rnd(0, 6), ry: rnd(0, 6), wx: rnd(-12, 12), wy: rnd(-12, 12), t: 0, vie: rnd(0.9, 1.4), s: rnd(0.09, 0.17), c: new THREE.Color(couleurs[k % couleurs.length]) }); }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  function majDebris(dt) {
    let n = 0;
    for (let k = deb.length - 1; k >= 0; k--) { const d = deb[k]; d.t += dt; if (d.t > d.vie) { deb.splice(k, 1); continue; } }
    for (const d of deb) {
      d.vy -= 14 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.wx * dt; d.ry += d.wy * dt;
      if (d.y < d.s / 2) { d.y = d.s / 2; d.vy = Math.abs(d.vy) * 0.38; d.vx *= 0.6; d.vz *= 0.6; d.wx *= 0.6; d.wy *= 0.6; }
      const sc = d.s * (d.t > d.vie - 0.3 ? (d.vie - d.t) / 0.3 : 1);
      m4.compose(v3.set(d.x, d.y, d.z), q.setFromEuler(e3.set(d.rx, d.ry, 0)), s3.setScalar(Math.max(0.001, sc)));
      iDeb.setMatrixAt(n, m4); iDeb.setColorAt(n++, d.c);
    }
    iDeb.count = n; iDeb.instanceMatrix.needsUpdate = true; if (iDeb.instanceColor) iDeb.instanceColor.needsUpdate = true;
  }

  /* ---------- flammes : croix qui avance case par case, cœur jaune-blanc dans une gaine rouge-orangé ----------
     Les couleurs du danger (rouge, jaune-blanc) ne sont jamais des couleurs de joueur. */
  const geoF = new THREE.IcosahedronGeometry(0.5, 1);
  // gaine rouge-orangé opaque (lisible sur le sable clair) autour d'un cœur jaune vif qui dépasse par-dessus
  const matExt = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const matInt = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const iExt = surCalque(new THREE.InstancedMesh(geoF, matExt, MAXF)), iInt = surCalque(new THREE.InstancedMesh(geoF, matInt, MAXF));
  iExt.renderOrder = 20; iInt.renderOrder = 21; iExt.frustumCulled = iInt.frustumCulled = false;
  // lueur au sol (additive) : éclaire le sable autour des flammes
  const lueurTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); return t; })();
  const iSol = surCalque(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: lueurTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), MAXF));
  iSol.renderOrder = 19; iSol.frustumCulled = false;
  [iExt, iInt, iSol].forEach((o) => { o.count = 0; groupe.add(o); });
  const COUL_EXT = new THREE.Color("#f2300c"), COUL_EXT2 = new THREE.Color("#ff8a00"), COUL_INT = new THREE.Color("#ffe12e"), COUL_BLANC = new THREE.Color("#ffffff"), COUL_SOL = new THREE.Color("#ff7a20");
  let explos = [], tNow = 0;
  function explosion(e) {
    const cases = (e.cases || [[e.x, e.y]]).map(([x, y]) => {
      const dx = x - e.x, dy = y - e.y, d = Math.abs(dx) + Math.abs(dy);
      return { x, y, d, axe: dx !== 0 ? 0 : dy !== 0 ? 1 : -1, bout: false };
    });
    // les bouts de bras (dernière case de chaque direction) sont arrondis
    for (const c of cases) if (c.d > 0) c.bout = !cases.some((o) => o.axe === c.axe && Math.sign(o.x - e.x) === Math.sign(c.x - e.x) && Math.sign(o.y - e.y) === Math.sign(c.y - e.y) && o.d > c.d);
    explos.push({ t0: tNow, cx: e.x, cy: e.y, cases, emis: new Set() });
    secousse(0.22 + Math.min(0.2, cases.length * 0.012));
  }
  const col = new THREE.Color();
  function majFlammes() {
    let ne = 0, ni = 0, ns = 0;
    explos = explos.filter((x) => tNow - x.t0 < FX.VIE_FLAMME + 0.4);
    for (const ex of explos) for (let k = 0; k < ex.cases.length; k++) {
      const c = ex.cases[k], u = (tNow - ex.t0 - c.d * FX.PROPAGATION) / FX.VIE_FLAMME;
      if (u < 0 || u >= 1) continue;
      const X = c.x + 0.5, Z = c.y + 0.5, h = (k * 7.13 + c.x * 3.1 + c.y * 1.7) % 6.283;
      if (!ex.emis.has(k)) { // une fois par case : étincelles et fumée
        ex.emis.add(k);
        etincelles(X, 0.4, Z, c.d === 0 ? 14 : 4, "#ff8a1f", c.d === 0 ? 4 : 2.2);
        if (c.d === 0 || c.bout || Math.random() < 0.35) fumee(X, Z, c.d === 0 ? 5 : 2, 0.5);
      }
      const pop = u < 0.12 ? 0.55 + 0.75 * lisse(u / 0.12) : 1.3 - 0.3 * lisse((u - 0.12) / 0.3);  // jaillit, puis se tasse
      const fin = u > 0.6 ? 1 - lisse((u - 0.6) / 0.4) : 1, tremble = 1 + 0.08 * Math.sin(tNow * 40 + h);
      const s = pop * fin * tremble;
      let lx, lz, ly; // dimensions de la gaine
      if (c.axe < 0) { lx = lz = 1.12; ly = 0.8; }
      else { const long = c.bout ? 1.0 : 1.3, large = 0.86; lx = c.axe === 0 ? long : large; lz = c.axe === 0 ? large : long; ly = 0.62; }
      const ox = c.bout ? (c.axe === 0 ? -Math.sign(c.x - ex.cx) * 0.08 : 0) : 0, oz = c.bout ? (c.axe === 1 ? -Math.sign(c.y - ex.cy) * 0.08 : 0) : 0;
      m4.compose(v3.set(X + ox, 0.28 * s, Z + oz), q.identity(), s3.set(lx * s, ly * s, lz * s)); iExt.setMatrixAt(ne, m4);
      iExt.setColorAt(ne++, col.copy(COUL_EXT).lerp(COUL_EXT2, 0.3 + 0.3 * Math.sin(tNow * 30 + h)).lerp(COUL_BLANC, u < 0.06 ? 0.5 : 0));
      const si = s * (1 - 0.3 * u);
      m4.compose(v3.set(X + ox, 0.42 * s, Z + oz), q.identity(), s3.set(lx * 0.6 * si, ly * 1.05 * si, lz * 0.6 * si)); iInt.setMatrixAt(ni, m4);
      iInt.setColorAt(ni++, col.copy(COUL_INT).lerp(COUL_BLANC, u < 0.15 ? 0.75 : 0.3 * (1 - u)));
      m4.compose(v3.set(X, 0.02, Z), q.identity(), s3.setScalar(2.2 * fin)); iSol.setMatrixAt(ns, m4);
      iSol.setColorAt(ns++, col.copy(COUL_SOL).multiplyScalar(0.3 * fin));
      if (ne >= MAXF) break;
    }
    for (const o of [iExt, iInt, iSol]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    iExt.count = ne; iInt.count = ni; iSol.count = ns;
  }

  /* ---------- tremblement, flash, arrêt sur image ---------- */
  let trauma = 0, gelT = 0;
  function secousse(f) { trauma = Math.min(1, trauma + f); }
  const elFlash = typeof document !== "undefined" ? document.getElementById("flash") : null;
  function flash(force = 0.6, couleur = "#ffffff") {
    if (!elFlash) return;
    elFlash.style.transition = "none"; elFlash.style.background = couleur; elFlash.style.opacity = String(force);
    requestAnimationFrame(() => requestAnimationFrame(() => { elFlash.style.transition = "opacity .35s ease-out"; elFlash.style.opacity = "0"; }));
  }
  function arretSurImage(d = FX.HITSTOP) { gelT = Math.max(gelT, d); }
  function gel(dt) { if (gelT > 0) { gelT -= dt; return true; } return false; }

  function maj(dt, t, camera, hauteurPx) {
    tNow = t;
    if (camera) matP.uniforms.echelle.value = (hauteurPx || 900) * camera.projectionMatrix.elements[5] / 2;
    majParticules(dt); majDebris(dt); majFlammes();
    trauma = Math.max(0, trauma - dt * 1.6);
    const amp = Math.min(FX.SECOUSSE_MAX, trauma * trauma * FX.SECOUSSE_MAX * 1.4);
    return { x: amp * (Math.sin(t * 61) * 0.6 + Math.sin(t * 97 + 1.3) * 0.4), z: amp * (Math.sin(t * 71 + 2.1) * 0.6 + Math.sin(t * 89) * 0.4) };
  }
  function vider() { np = 0; deb.length = 0; explos = []; trauma = 0; gelT = 0; geoP.setDrawRange(0, 0); iDeb.count = 0; iExt.count = iInt.count = iSol.count = 0; }

  return { emettre, etincelles, fumee, poussiere, etoiles, pouf, confettis, debris, explosion, secousse, flash, arretSurImage, gel, maj, vider,
    get nbParticules() { return np; }, FX };
}
