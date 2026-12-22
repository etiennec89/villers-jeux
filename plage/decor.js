/* Les Jeux de la plage — le décor : une seule grande plage (mer au nord, digue au sud), que chaque épreuve regarde d'un autre côté.
   lieu = { s, o } : s = 1 la mer est au fond, s = -1 la digue est au fond ; o = décalage en z. Le terrain et l'eau suivent la même
   fonction de hauteur en JavaScript et dans le shader : l'écume borde donc exactement les bancs de sable. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { cloner, instancier } from "../commun/modeles/catalogue.js";
import { hauteurBanc } from "./epreuves.js";
export const LIEUX = { maree: { s: -1, o: -38 }, sac: { s: -1, o: -4 }, coquillages: { s: 1, o: -3 }, chateau: { s: -1, o: -7 }, chars: { s: 1, o: -6 }, volley: { s: 1, o: -3 }, ricochets: { s: 1, o: 24.4 }, serviettes: { s: -1, o: -4 }, podium: { s: 1, o: 0 } };
const liss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hauteurPlage(zl) { return zl < -20 ? Math.max(-2.4, (zl + 20) * 0.11) : 1.2 * liss(15, 24, zl); }
const MER = -0.35, NB = 5;

export function creerDecor(scene) {
  const groupe = new THREE.Group(), large = new THREE.Group(), ville = new THREE.Group(), animes = [];
  scene.add(groupe); groupe.add(large, ville);
  scene.fog = new THREE.Fog("#cfeaf0", 70, 230);
  /* ---------- lumière et ciel ---------- */
  const soleil = new THREE.DirectionalLight("#fff0d0", 2.7); soleil.position.set(-14, 26, 15); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03;
  scene.add(soleil, soleil.target, new THREE.HemisphereLight("#d5efff", "#d9b98a", 1.75));
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(260, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 v; void main(){ float h = clamp(v.y, 0., 1.); vec3 c = mix(vec3(.80,.93,.95), vec3(.30,.66,.88), pow(h, .55)); c = mix(c, vec3(1.,.94,.78), .45 * smoothstep(.22, 0., h)); gl_FragColor = vec4(c, 1.); }" })); ciel.renderOrder = -2; scene.add(ciel);
  const nuages = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false, transparent: true, opacity: 0.9 }), 30), O = new THREE.Object3D();
  for (let i = 0; i < 30; i++) { const g = Math.floor(i / 5), a = g * 1.05 + 0.3, k = i % 5; O.position.set(Math.sin(a) * 190 + (k - 2) * 7, 46 + (g % 3) * 14 + (k % 2) * 2.4, Math.cos(a) * 190); O.scale.set(8 - Math.abs(k - 2) * 1.6, 3.6 - Math.abs(k - 2) * 0.7, 5); O.updateMatrix(); nuages.setMatrixAt(i, O.matrix); } scene.add(nuages);

  /* ---------- sable ---------- */
  const NX = 150, NZ = 110, LX = 190, LZ = 120, gs = new THREE.PlaneGeometry(LX, LZ, NX, NZ); gs.rotateX(-Math.PI / 2); gs.setAttribute("color", new THREE.BufferAttribute(new Float32Array(gs.attributes.position.count * 3), 3));
  const toile = document.createElement("canvas"); toile.width = toile.height = 512; const c = toile.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, 512, 512);
  let gr = 7; const h = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) { const v = h() < 0.5 ? 190 : 255; c.fillStyle = `rgba(${v},${v - 10},${v - 26},.33)`; c.fillRect(h() * 512, h() * 512, 1 + h() * 2, 1 + h() * 1.6); }
  c.strokeStyle = "rgba(170,140,95,.13)"; c.lineWidth = 3; for (let y = 8; y < 512; y += 21) { c.beginPath(); for (let x = -8; x <= 520; x += 16) c.lineTo(x, y + 5 * Math.sin((x / 512) * Math.PI * 4 + y) + 3 * Math.sin((x / 512) * Math.PI * 10 + y * 3)); c.stroke(); }
  const tex = new THREE.CanvasTexture(toile); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(LX / 9, LZ / 9); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const sable = new THREE.Mesh(gs, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.95 })); sable.receiveShadow = true; sable.position.z = -20; scene.add(sable);

  /* ---------- mer ---------- */
  const U = { t: { value: 0 }, niveau: { value: MER }, s: { value: 1 }, o: { value: 0 }, bancs: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 1e5, -9)) } };
  const ge = new THREE.PlaneGeometry(420, 300, 1, 1); ge.rotateX(-Math.PI / 2);
  const mer = new THREE.Mesh(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `precision highp float; varying vec3 w; uniform float t, niveau, s, o; uniform vec4 bancs[${NB}];
      float hasard(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hasard(i), hasard(i + vec2(1., 0.)), f.x), mix(hasard(i + vec2(0., 1.)), hasard(i + vec2(1., 1.)), f.x), f.y); }
      float fond(vec2 p){ float z = s * (p.y - o), h = z < -20. ? max(-2.4, (z + 20.) * .11) : 1.2 * smoothstep(15., 24., z);
        for (int i = 0; i < ${NB}; i++) { vec4 b = bancs[i]; float d = length(p - b.xy) / b.z; h = max(h, b.w * (1. - d * d)); } return h; }
      void main(){ vec2 p = w.xz; float n = bruit(p * .55 + vec2(t * .25, t * .4)), m = bruit(p * 1.7 - vec2(t * .5, -t * .3));
        float prof = niveau - fond(p) + (n - .5) * .07 + sin(t * 1.1 + p.x * .2) * .025; if (prof < 0.) discard;
        float loin = clamp(length(w - cameraPosition) / 210., 0., 1.);
        vec3 c = mix(vec3(.42,.80,.76), vec3(.10,.52,.66), smoothstep(.15, 1.5, prof)); c = mix(c, vec3(.05,.36,.55), smoothstep(1.4, 2.6, prof) * .55);
        c += .10 * smoothstep(.62, .75, m) * (1. - loin); c -= .05 * smoothstep(.55, .2, n);
        float e = smoothstep(.13, .04, prof) + smoothstep(.05, .0, abs(prof - .27 - .06 * sin(t * .8))) * step(.42, m) * .8; e += smoothstep(.80, .86, bruit(vec2(p.x * .22, p.y * 1.1 - s * t * .5))) * .55 * (1. - loin);
        c = mix(c, vec3(1.), clamp(e, 0., .92)); c = mix(c, vec3(.76,.90,.93), loin * loin);
        gl_FragColor = vec4(c, clamp(smoothstep(0., .5, prof) * .55 + .38 + e, 0., 1.)); }` })); mer.position.y = 0; mer.renderOrder = 1; scene.add(mer);

  /* ---------- digue, cabines, villas, falaises ---------- */
  const mat = (couleur, r = 0.9) => new THREE.MeshStandardMaterial({ color: couleur, roughness: r });
  const boite = (x, y, z, l, hh, p, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(l, hh, p), m); b.position.set(x, y, z); b.receiveShadow = true; ville.add(b); };
  boite(0, 1.5, 32.2, 240, 2.6, 1.6, mat("#dccfb4")); boite(0, 2.86, 32, 240, 0.16, 2.2, mat("#fff4dd")); boite(0, 2.3, 50, 240, 0.8, 34, mat("#e6d6b8"));
  for (const x of [-14, 14]) for (let k = 0; k < 6; k++) boite(x, 1.3 + k * 0.24, 30.4 - 0.4 * (5 - k), 5, 0.24, 0.42, mat("#efe3ca"));
  const poser = (id, L, ou = groupe, opt) => instancier(id, L, opt).then((g) => { ou.add(g); return g; }).catch(() => null);
  ["bleue", "jaune", "rouge", "verte", "rose"].forEach((n, i) => { const L = []; for (let k = i; k < 26; k += 5) { const x = (k - 12.5) * 3; if (Math.abs(Math.abs(x) - 14) > 3.4) L.push({ x, y: 1.2, z: 25.5, ry: Math.PI, e: 1.05 }); } poser("cabine_" + n, L, ville); });
  ["villa_manoir", "villa_chalet", "villa_tourelle", "villa_colombages", "villa_loggia", "villa_castel", "villa_clocheton", "villa_beffroi"].forEach((id, i) => { const L = [{ x: (i < 4 ? -21 - i * 14 : 21 + (i - 4) * 14), y: 2.7, z: 47 + (i % 2) * 2, ry: Math.PI }]; poser(id, L, ville, { ombre: false }); });
  poser("casino", [{ x: 0, y: 2.7, z: 50, ry: Math.PI }], ville, { ombre: false });
  poser("lampadaire", Array.from({ length: 11 }, (_, i) => ({ x: (i - 5) * 11 + 5, y: 2.9, z: 33.4, ry: Math.PI / 2 })), ville, { ombre: false });
  poser("arbre_pin", [-13, 14, -48, 49, 34, -34].map((x, i) => ({ x, y: 2.7, z: 40 + (i % 2) * 2, ry: i, e: 1.1 })), ville, { ombre: false });
  for (let i = 1; i <= 3; i++) poser("falaise_" + i, [{ x: -58 - i * 17, y: -1, z: -2 - i * 15, ry: 0.95, e: 1.5 }, { x: -64 - i * 15, y: -1, z: 40 - i * 13, ry: 1.2, e: 1.55 }], groupe, { ombre: false });
  poser("rochers", [[-46, -14, 1.5], [-52, -24, 1.8], [44, -26, 1.2], [-49, 4, 1]].map(([x, z, e], i) => ({ x, y: z < -20 ? -0.7 : -0.1, z, e, ry: i * 2 })));
  ["parasol", "parasol_bleu", "parasol_jaune"].forEach((id, i) => poser(id, [{ x: -29 - i * 4, z: 12 - i * 2 }, { x: 28 + i * 4, z: 10 + (i % 2) * 3 }]));
  poser("transat", [-30.6, -35, 29.5, 34].map((x, i) => ({ x, z: 12.6 - (i % 2) * 2, ry: Math.PI + i * 0.3 }))); poser("serviette_corail", [-27.4, 31.3].map((x) => ({ x, y: 0.02, z: 11 })));
  poser("brise_lames", [-36, 36].flatMap((x) => [0, 1, 2].map((k) => ({ x, y: -0.7 + k * 0.2, z: -32 + k * 5.6, ry: Math.PI / 2 }))));
  poser("optimist", [[-22, -58], [8, -74], [36, -62]].map(([x, z], i) => ({ x, y: -0.5, z, ry: i * 1.3 + 0.5, e: 1.7 })), large, { ombre: false }); poser("planche_voile", [[-6, -52], [24, -50]].map(([x, z], i) => ({ x, y: -0.35, z, ry: 1 + i, e: 1.4 })), large, { ombre: false });
  for (let i = 0; i < 3; i++) cloner("mouette").then((m) => { m.scale.setScalar(1.3); m.traverse((o) => { o.castShadow = false; }); scene.add(m); const g = m.getObjectByName("aile_G"), d = m.getObjectByName("aile_D"); animes.push((t) => { const a = t * 0.16 + i * 2.1; m.position.set(Math.cos(a) * (26 + i * 7), 12 + i * 2.5 + Math.sin(t * 0.5 + i), -24 + Math.sin(a) * 13); m.rotation.y = -a - Math.PI / 2 + Math.PI / 2; const b = Math.sin(t * 5 + i * 2) * 0.45; if (g) g.rotation.z = b; if (d) d.rotation.z = -b; }); }).catch(() => {});

  /* ---------- l'avion et sa banderole ---------- */
  const avion = new THREE.Group(), rouge = mat("#d8413a", 0.6), creme = mat("#fff4dd", 0.7), piece = (g, m, x, y, z, rz = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); avion.add(o); return o; };
  piece(new THREE.CapsuleGeometry(0.55, 2.6, 6, 14), rouge, 0, 0, 0, Math.PI / 2); piece(new THREE.BoxGeometry(1.1, 0.12, 6), creme, 0.3, 0.75, 0); piece(new THREE.BoxGeometry(1.1, 0.12, 6), creme, 0.3, -0.45, 0); piece(new THREE.BoxGeometry(0.7, 1.1, 0.12), creme, -1.6, 0.6, 0);
  const helice = piece(new THREE.BoxGeometry(0.08, 2, 0.22), creme, 1.95, 0, 0), tb = document.createElement("canvas"); tb.width = 1536; tb.height = 128; const txb = new THREE.CanvasTexture(tb); txb.colorSpace = THREE.SRGBColorSpace;
  const gb = new THREE.PlaneGeometry(27, 2.25, 40, 1); const ban = new THREE.Mesh(gb, new THREE.MeshBasicMaterial({ map: txb, side: THREE.DoubleSide, fog: false })); ban.position.set(-18, 0, 0); avion.add(ban); avion.scale.setScalar(1.15); scene.add(avion);
  function banderole(texte) { const g = tb.getContext("2d"); g.fillStyle = "#fff8e8"; g.fillRect(0, 0, 1536, 128); g.fillStyle = "#d8413a"; g.fillRect(0, 0, 1536, 9); g.fillRect(0, 119, 1536, 9); g.fillStyle = "#14304f"; g.textAlign = "center"; g.textBaseline = "middle"; let p = 74; do { g.font = `900 ${p}px Nunito, "Trebuchet MS", sans-serif`; p -= 4; } while (g.measureText(texte).width > 1460 && p > 24); g.fillText(texte, 768, 68); txb.needsUpdate = true; }
  banderole("Les Jeux de la plage · Villers-sur-Mer");

  let actuel = null;
  /* place le décor pour une épreuve ; bancs = îlots de la marée */
  function placer(id, bancs) {
    const { s, o } = LIEUX[id] || LIEUX.podium; actuel = id; groupe.rotation.y = s < 0 ? Math.PI : 0; groupe.position.z = o; large.visible = s > 0; ville.visible = s < 0; // on ne dessine pas ce qui est dans le dos de la caméra
    U.s.value = s; U.o.value = o; U.niveau.value = MER;
    for (let i = 0; i < NB; i++) { const b = bancs && bancs[i]; if (b) U.bancs.value[i].set(b.x, b.z, b.r, b.h); else U.bancs.value[i].set(0, 0, 1e5, -9); }
    mer.position.set(0, MER, s > 0 ? -150 + o : 110 + o);
    const P = gs.attributes.position, K = gs.attributes.color, sec = new THREE.Color("#f7e0ae"), mouil = new THREE.Color("#c9a873"), haut = new THREE.Color("#fbe9c2"), q = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i) + sable.position.z, zl = s * (z - o); let y = hauteurPlage(zl), ile = 0; if (bancs) { const b = hauteurBanc(bancs, x, z); if (b > y) { y = b; ile = 1; } }
      const plat = Math.abs(zl) < 16 || ile ? 0 : 0.05 * Math.sin(x * 0.7) * Math.sin(z * 0.9); P.setY(i, y + plat); q.copy(sec).lerp(mouil, ile ? 1 - liss(0, 0.5, y) : 1 - liss(-23, -15, zl)); if (y > 0.6) q.lerp(haut, 0.6); K.setXYZ(i, q.r, q.g, q.b); }
    P.needsUpdate = K.needsUpdate = true; gs.computeVertexNormals(); gs.computeBoundingSphere();
  }
  function ombre(rayon, cz = 0) { const k = soleil.shadow.camera; k.left = -rayon; k.right = rayon; k.top = rayon * 0.8; k.bottom = -rayon * 0.8; k.near = 1; k.far = 90; k.updateProjectionMatrix(); soleil.position.set(-14, 26, 15 + cz); soleil.target.position.set(0, 0, cz); }
  function maj(t, dt) { U.t.value = t; animes.forEach((f) => f(t)); nuages.rotation.y = t * 0.003; helice.rotation.x = t * 30; const u = ((t * 5.5) % 230) - 95; avion.position.set(u, 21 + Math.sin(t * 0.7) * 0.6, -72); avion.rotation.z = Math.sin(t * 0.7) * 0.03;
    const p = gb.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.5 + t * 4) * 0.35); p.needsUpdate = true; }
  return { placer, maj, ombre, banderole, niveau: (v) => { U.niveau.value = v; mer.position.y = v; }, soleil, get lieu() { return actuel; } };
}
