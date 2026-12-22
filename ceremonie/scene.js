/* L'église en 3D pour la cérémonie, réutilisable par les autres jeux (la ville, par exemple).

     const nef = await creerInterieur(scene, { fete: true, chaises: true, lumiere: true });
       nef.groupe                  à déplacer ou à cacher (visible = false)
       nef.places                  [{ i, rang, cote (-1 gauche, 1 droite), colonne, x, z }] : chaises, tournées vers l'autel (vers -z)
       nef.reperes                 { porte, allee, maries, celebrant, ambon, table, vierge, orgue } : points [x, y, z] utiles
       nef.solY(x, z)              hauteur du sol (deux marches devant le chœur)
       nef.ouvrir(0..1)            le portail ; nef.soleil(0..1) la lumière colorée qui tombe des vitraux
       nef.bougie()                allume une bougie de plus aux pieds de la Vierge (24 au plus)
       nef.maj(dt), nef.liberer()
     const parvis = await decorerParvis(scene, { eglise: true, sol: true, voiture: true, arche: true, village: true });
       parvis.sonner(0..1)         élan des cloches (0 : elles s'arrêtent doucement) ; parvis.ouvrir(0..1) le portail
       parvis.petales(n, x, y, z), parvis.bulles(n, x, y, z), parvis.maj(dt), parvis.liberer()
     Dans la ville : { eglise: false, sol: false, village: false }, puis placer parvis.groupe comme l'église (même origine, même angle).

   Repère de l'intérieur : portes à z = 12,6, autel vers -z. Repère du parvis : celui de commun/modeles/monuments/eglise.glb (façade à z = 18).
   Vitraux, orgue et mobilier sont dessinés par nous. Église regardée sur les photos de Doalex, Pymouss, GFreihalter et René Hourdry
   (Wikimedia Commons, CC BY-SA) ; aucune photo n'est utilisée comme image. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { cloner, instancier, allumer } from "../commun/modeles/catalogue.js";

export const RANGS = 11, COLONNES = 3, PAS_RANG = 1.12, Z_PREMIER = -3.55;
const VERRE = ["#1c46b4", "#2f78dc", "#b81d30", "#e0453a", "#167a4c", "#38a866", "#f2ae22", "#6a35a8", "#1796a8"];
const adoucir = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));

/** Toutes les chaises, premier rang d'abord ; colonne 0 = au bord de l'allée. */
export function plan() {
  const l = []; for (let r = 0; r < RANGS; r++) for (const cote of [-1, 1]) for (let c = 0; c < COLONNES; c++) l.push({ i: l.length, rang: r, cote, colonne: c, x: cote * (1.42 + c * 0.78), z: Z_PREMIER + r * PAS_RANG });
  return l;
}
export const solY = (x, z) => (z < -8.3 ? 0.36 : z < -7.9 ? 0.19 : 0.03);

/* ---------- lumière des vitraux : un projecteur dont l'image est un vitrail dessiné ici (fond doux, taches colorées) ---------- */
function imageVitrail() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#4a453f"; g.fillRect(0, 0, 1024, 512); let n = 7; const h = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let f = 0; f < 11; f++) for (const d of [0, 38]) {
    const x0 = 14 + f * 92 + d, l = 32, y0 = 70 + (f % 2) * 26, y1 = y0 + 300; g.save(); g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0 + 60); g.quadraticCurveTo(x0 + 2, y0 + 16, x0 + l / 2, y0); g.quadraticCurveTo(x0 + l - 2, y0 + 16, x0 + l, y0 + 60); g.lineTo(x0 + l, y1); g.closePath(); g.clip();
    for (let y = y0; y < y1; y += 16) for (let k = 0; k < 2; k++) { g.fillStyle = VERRE[Math.floor(h() * VERRE.length)]; g.fillRect(x0 + k * 16, y, 15.4, 15.4); g.fillStyle = ["#ffe9a8", "#ffd35c", "#9fd8ff", "#ff9a86"][Math.floor(h() * 4)]; g.beginPath(); g.moveTo(x0 + k * 16 + 8, y + 3); g.lineTo(x0 + k * 16 + 13, y + 8); g.lineTo(x0 + k * 16 + 8, y + 13); g.lineTo(x0 + k * 16 + 3, y + 8); g.fill(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* rayons visibles dans l'air : des lames très pâles, de la fenêtre au sol, de la couleur du verre */
function rayons() {
  const p = [], c = [], K = new THREE.Color(); const quad = (a, b, d, e, k, f) => { K.set(k); for (const [q, i] of [[a, f], [b, f], [d, 0], [a, f], [d, 0], [e, 0]]) { p.push(...q); c.push(K.r * i, K.g * i, K.b * i); } };
  [7.2, 3.6, 0].forEach((z, i) => { for (let k = 0; k < 6; k++) { const u = z - 0.75 + k * 0.3, teinte = ["#8fb6ff", "#ffd98a", "#ff9c8a", "#a6e6c0", "#c9a8ff", "#ffe9b8"][(k + i) % 6]; quad([4.25, 13.2, u], [4.25, 10.0, u], [-2.4, 0.1, u - 1.7], [-0.2, 0.1, u - 1.7], teinte, 0.16); quad([4.25, 12.6, u], [4.25, 12.6, u + 0.3], [-1.6, 0.1, u - 1.4], [-1.6, 0.1, u - 1.7], teinte, 0.13); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
}

export async function creerInterieur(scene, { fete = true, chaises = true, lumiere = true, ombres = true } = {}) {
  const groupe = new THREE.Group(); groupe.name = "nef"; scene.add(groupe); allumer(0.85);
  const places = plan(), M = new THREE.Object3D(), m4 = (x, y, z, ry = 0, e = 1) => { M.position.set(x, y, z); M.rotation.set(0, ry, 0); M.scale.setScalar(e); M.updateMatrix(); return M.matrix.clone(); };
  const [nef, decor, sieges, bouquets] = await Promise.all([cloner("eglise_interieur"), fete ? cloner("eglise_fete") : null,
    chaises ? instancier("eglise_chaise", places.map((p) => m4(p.x, 0.02, p.z, (p.i % 3 - 1) * 0.02))) : null,
    fete ? instancier("eglise_bouquet", places.filter((p) => p.colonne === 0).map((p) => m4(p.x - p.cote * 0.24, 0.86, p.z + 0.22, p.cote > 0 ? Math.PI : 0, 1.15))) : null]);
  for (const o of [nef, decor, sieges, bouquets]) if (o) { groupe.add(o); o.traverse((x) => { if (x.isMesh) { x.receiveShadow = true; x.castShadow = o !== nef && o !== bouquets; } }); }

  /* livrets sur les chaises (une fine carte ivoire) et flammes ajoutées */
  const fin = []; let livrets = null;
  if (fete && chaises) { const g = new THREE.BoxGeometry(0.15, 0.012, 0.21), m = new THREE.MeshLambertMaterial({ color: "#fffaf0" }); livrets = new THREE.InstancedMesh(g, m, places.length); places.forEach((p, i) => livrets.setMatrixAt(i, m4(p.x + 0.05, 0.5, p.z - 0.02, (i * 1.7) % 0.6 - 0.3))); groupe.add(livrets); fin.push(g, m); }
  const NB = 24, cire = new THREE.CylinderGeometry(0.03, 0.035, 0.14, 7), mCire = new THREE.MeshLambertMaterial({ color: "#fff6e2" }), flamme = new THREE.SphereGeometry(0.028, 7, 6).scale(1, 2, 1), mFlamme = new THREE.MeshBasicMaterial({ color: "#ffc65c" }), cierges = new THREE.InstancedMesh(cire, mCire, NB), feux = new THREE.InstancedMesh(flamme, mFlamme, NB); let nb = 0; cierges.count = feux.count = 0; cierges.frustumCulled = feux.frustumCulled = false; groupe.add(cierges, feux); fin.push(cire, mCire, flamme, mFlamme);
  function bougie() { if (nb >= NB) return false; const k = nb++, a = -0.49, u = (k % 12) * 0.125 - 0.69, w = 1.0 + Math.floor(k / 12) * 0.16, x = 3.7 + Math.cos(a) * u + Math.sin(a) * w, z = -8.15 - Math.sin(a) * u + Math.cos(a) * w; cierges.setMatrixAt(k, m4(x, 0.11, z)); feux.setMatrixAt(k, m4(x, 0.22, z)); cierges.count = feux.count = nb; cierges.instanceMatrix.needsUpdate = feux.instanceMatrix.needsUpdate = true; return true; }

  let projecteur = null, lames = null, ciel = null, force = 1;
  if (lumiere) {
    ciel = new THREE.HemisphereLight("#ffeed2", "#b0906a", 1.15); groupe.add(ciel);
    const choeur = new THREE.PointLight("#ffc777", 26, 13, 1.7); choeur.position.set(0, 6.2, -10.5); groupe.add(choeur);
    projecteur = new THREE.SpotLight("#fff3dc", 2300, 0, 0.42, 0.25, 2); projecteur.map = imageVitrail(); projecteur.position.set(24, 27, 9); projecteur.target.position.set(-0.6, 0.4, 0.6); projecteur.castShadow = ombres; projecteur.shadow.mapSize.set(1536, 1536); projecteur.shadow.bias = -0.0004; projecteur.shadow.normalBias = 0.03; projecteur.shadow.camera.near = 18; projecteur.shadow.camera.far = 60; groupe.add(projecteur, projecteur.target);
    lames = rayons(); groupe.add(lames);
  }
  const pG = nef.getObjectByName("portail_G"), pD = nef.getObjectByName("portail_D"); let t = 0;
  return {
    groupe, places, solY,
    reperes: { porte: [0, 0, 11.6], allee: [0, 0, 4], maries: [[-0.62, 0, -5.55], [0.62, 0, -5.55]], autelMaries: [[-0.52, 0.36, -9.0], [0.52, 0.36, -9.0]], celebrant: [0, 0.36, -9.85], ambon: [-2.35, 0.36, -10.15], table: [-3.0, 0.36, -10.9], anneaux: [1.75, 0.36, -10.55], vierge: [3.7, 0, -8.15], orgue: [0, 5.84, 11.6] },
    ouvrir(k) { k = adoucir(k) * 1.75; if (pG) pG.rotation.y = -k; if (pD) pD.rotation.y = k; },
    soleil(k) { force = k; if (projecteur) projecteur.intensity = 500 + 1800 * k; if (lames) lames.visible = k > 0.02; },
    occupe(liste) { if (!livrets) return; livrets.count = 0; places.forEach((p) => { if (!liste.includes(p.i)) livrets.setMatrixAt(livrets.count++, m4(p.x + 0.05, 0.5, p.z - 0.02, (p.i * 1.7) % 0.6 - 0.3)); }); livrets.instanceMatrix.needsUpdate = true; },
    bougie, get bougies() { return nb; },
    maj(dt) { t += dt; if (lames) lames.material.opacity = force * (0.045 + 0.008 * Math.sin(t * 0.7)); },
    liberer() { scene.remove(groupe); fin.forEach((x) => x.dispose()); [cierges, feux, livrets].forEach((x) => x && x.dispose()); if (projecteur) { projecteur.map.dispose(); projecteur.dispose(); } if (lames) { lames.geometry.dispose(); lames.material.dispose(); } }
  };
}

/* ---------- pétales et bulles : deux maillages instanciés, nourris à la demande ---------- */
export function creerEnvolees(parent, { petales = 360, bulles = 70, solDe = () => 0 } = {}) {
  const M = new THREE.Object3D(), geoP = new THREE.CircleGeometry(0.06, 6).scale(1, 0.66, 1), matP = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.12 }), P = new THREE.InstancedMesh(geoP, matP, petales), DP = Array.from({ length: petales }, () => ({ vie: 0 }));
  const geoB = new THREE.SphereGeometry(1, 12, 8), matB = new THREE.MeshPhongMaterial({ color: "#dff4ff", transparent: true, opacity: 0.3, shininess: 140, specular: "#ffffff", emissive: "#a8c8ff", emissiveIntensity: 0.25, depthWrite: false }), B = new THREE.InstancedMesh(geoB, matB, bulles), DB = Array.from({ length: bulles }, () => ({ vie: 0 }));
  const teintes = ["#ffffff", "#fff4dc", "#f9d5da", "#ffffff", "#f3b7c2", "#fffaf0"].map((c) => new THREE.Color(c)); let ip = 0, ib = 0, t = 0; M.scale.setScalar(0); M.updateMatrix();
  for (let i = 0; i < petales; i++) { P.setMatrixAt(i, M.matrix); P.setColorAt(i, teintes[i % 6]); } for (let i = 0; i < bulles; i++) B.setMatrixAt(i, M.matrix); P.frustumCulled = B.frustumCulled = false; parent.add(P, B);
  return {
    petales(n, x, y, z, l = 1.6) { for (let k = 0; k < n; k++) Object.assign(DP[ip++ % petales], { vie: 7 + Math.random() * 3, x: x + (Math.random() - 0.5) * l, y, z: z + (Math.random() - 0.5) * l, vx: (Math.random() - 0.5) * 1.5, vy: 1.8 + Math.random() * 1.9, vz: (Math.random() - 0.5) * 1.5, r: Math.random() * 6 }); },
    bulles(n, x, y, z) { for (let k = 0; k < n; k++) Object.assign(DB[ib++ % bulles], { vie: 5 + Math.random() * 3, x: x + (Math.random() - 0.5) * 0.7, y: y + Math.random() * 0.3, z: z + (Math.random() - 0.5) * 0.7, vx: (Math.random() - 0.5) * 0.7, vy: 0.35 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.6, r: Math.random() * 6, e: 0.05 + Math.random() * 0.09 }); },
    maj(dt) {
      t += dt; let vp = false, vb = false;
      DP.forEach((p, i) => { if (p.vie <= 0) return; vp = true; p.vie -= dt; const s = solDe(p.x, p.z) + 0.03; if (p.y > s || p.vy > 0) { p.vy = Math.max(-0.85, p.vy - 4.4 * dt); const f = Math.exp(-dt * 0.9); p.vx *= f; p.vz *= f; p.x += (p.vx + Math.sin(t * 1.9 + p.r) * 0.3) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.cos(t * 1.5 + p.r) * 0.25) * dt; M.rotation.set(t * 2.4 + p.r, p.r, t * 1.7); } else M.rotation.set(-Math.PI / 2, 0, p.r); M.position.set(p.x, Math.max(s, p.y), p.z); M.scale.setScalar(Math.max(0, Math.min(1, p.vie))); M.updateMatrix(); P.setMatrixAt(i, M.matrix); });
      DB.forEach((p, i) => { if (p.vie <= 0) return; vb = true; p.vie -= dt; p.x += (p.vx + Math.sin(t * 1.2 + p.r) * 0.25) * dt; p.y += p.vy * dt; p.z += p.vz * dt; M.position.set(p.x, p.y, p.z); M.rotation.set(0, 0, 0); M.scale.setScalar(p.vie <= 0 ? 0 : p.e * Math.min(1, (8 - p.vie) * 3, p.vie * 12)); M.updateMatrix(); B.setMatrixAt(i, M.matrix); });
      if (vp) P.instanceMatrix.needsUpdate = true; if (vb) B.instanceMatrix.needsUpdate = true;
    },
    liberer() { parent.remove(P, B); [geoP, matP, geoB, matB, P, B].forEach((x) => x.dispose()); }
  };
}

/* ---------- le parvis ---------- */
export async function decorerParvis(scene, { eglise = true, sol = true, voiture = true, arche = true, village = true, lumiere = sol } = {}) {
  const groupe = new THREE.Group(); groupe.name = "parvis"; scene.add(groupe); const M = new THREE.Object3D(), jeter = [];
  const m4 = (x, z, ry = 0, e = 1, y = 0) => { M.position.set(x, y, z); M.rotation.set(0, ry, 0); M.scale.setScalar(e); M.updateMatrix(); return M.matrix.clone(); };
  const boite = (l, h, p, coul, x, y, z, o = {}) => { const g = new THREE.BoxGeometry(l, h, p), m = new THREE.MeshLambertMaterial({ color: coul }), q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.receiveShadow = true; q.castShadow = !!o.ombre; groupe.add(q); jeter.push(g, m); return q; };
  const poser = (id, x, z, ry = 0, e = 1) => cloner(id).then((o) => { o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(e); o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); groupe.add(o); return o; });
  const lot = (id, l) => instancier(id, l).then((o) => { o.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); groupe.add(o); return o; });
  if (sol) {
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#cdbfa6"; g.fillRect(0, 0, 256, 256); let n = 11; const h = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { g.fillStyle = `hsl(${36 + h() * 8},${24 + h() * 10}%,${70 + h() * 9}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1.5, y * 32 + 1.5, 29, 29); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 36); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const ge = new THREE.PlaneGeometry(120, 120), ma = new THREE.MeshLambertMaterial({ map: t }), s = new THREE.Mesh(ge, ma); s.rotation.x = -Math.PI / 2; s.position.set(0, -0.02, 10); s.receiveShadow = true; groupe.add(s); jeter.push(t, ge, ma);
    const he = new THREE.PlaneGeometry(400, 400), mh = new THREE.MeshLambertMaterial({ color: "#93b877" }), hh = new THREE.Mesh(he, mh); hh.rotation.x = -Math.PI / 2; hh.position.y = -0.08; groupe.add(hh); jeter.push(he, mh);
  }
  boite(2.3, 0.03, 9.2, "#f5ecd8", 0, 0.025, 24.6); // tapis clair, des marches à la place
  const pr = []; let egl = null, cloche = null, pG = null, pD = null;
  if (eglise) pr.push(poser("eglise", 0, 0).then((o) => { egl = o; cloche = o.getObjectByName("cloche"); pG = o.getObjectByName("portail_G"); pD = o.getObjectByName("portail_D"); }));
  if (arche) pr.push(poser("arche_fleurie", 0, 21.4, 0, 1));
  if (voiture) pr.push(poser("voiture_fleurie", 9.2, 28.2, -0.95));
  pr.push(lot("massif", [m4(-4.6, 21.8, 0, 0.8), m4(4.6, 21.8, 1, 0.8), m4(-6.6, 25.5, 2, 0.9), m4(6.4, 24.4, 3, 0.7)]), lot("fanions", [m4(-7.6, 29.5, 0.5), m4(-9.5, 22.4, 1.2), m4(10.6, 22.4, -1.2)]));
  if (village) pr.push(lot("arbre_rond", [m4(-19, 24, 0, 1.3), m4(20, 20, 1, 1.4), m4(-24, 2, 2, 1.7), m4(25, -4, 0.4, 1.6), m4(-18, -22, 1, 1.7), m4(19, -24, 2, 1.6)]), lot("lampadaire", [m4(-12.5, 28), m4(13.5, 26), m4(-13, 12), m4(14, 10)]).catch(() => {}), poser("villa_colombages", -27, 14, 1.1), poser("villa_castel", 29, 10, -1.2), poser("villa_manoir", -31, -12, 1.4), poser("villa_loggia", 33, -14, -1.4));
  let mouette = null; pr.push(poser("mouette", 3.4, 24.6, -0.6, 0.62).then((o) => { mouette = o; }));
  await Promise.allSettled(pr);
  if (lumiere) {
    groupe.add(new THREE.HemisphereLight("#eaf3ff", "#c2ab86", 1.7)); const s = new THREE.DirectionalLight("#ffe6bd", 2.9); s.position.set(20, 44, 58); s.target.position.set(0, 6, 14); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -24, right: 24, top: 30, bottom: -16, near: 10, far: 110 }); s.shadow.bias = -0.0005; s.shadow.normalBias = 0.05; groupe.add(s, s.target);
  }
  const vols = creerEnvolees(groupe, { petales: 420, bulles: 90, solDe: () => 0.02 }); let t = 0, elan = 0, voulu = 0;
  return {
    groupe, get eglise() { return egl; }, get mouette() { return mouette; },
    reperes: { porte: [0, 0.35, 17.6], marches: [0, 0.05, 20], photo: [0, 0.03, 23.2], clocher: [0, 28, 15] },
    sonner(k) { voulu = Math.max(0, Math.min(1, k)); }, get elan() { return elan; },
    ouvrir(k) { k = adoucir(k) * 1.5; if (pG) pG.rotation.y = -k; if (pD) pD.rotation.y = k; },
    petales: vols.petales, bulles: vols.bulles,
    maj(dt) { t += dt; elan += (voulu - elan) * Math.min(1, dt * 0.8); if (cloche) cloche.rotation.x = Math.sin(t * 2.9) * 0.62 * elan; if (mouette) { mouette.rotation.y = -0.6 + Math.sin(t * 0.6) * 0.5; mouette.position.y = Math.max(0, Math.sin(t * 5)) * 0.03; } vols.maj(dt); },
    liberer() { scene.remove(groupe); vols.liberer(); jeter.forEach((x) => x.dispose()); }
  };
}
