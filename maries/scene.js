/* Les Mariés : la scène en 3D. Les deux vedettes sous l'arche fleurie, devant l'église, et Maître Pince, le crabe qui officie.
   Le canvas est transparent : le ciel est peint par la feuille de style. Sans WebGL, creerScene renvoie null et jeu.js montre les portraits.
     S.vedettes([joueur, joueur])          personnages (avatar 3D, ou portrait sur un piquet pour un invité)
     S.humeur(i, "calme" | "pense" | "pret" | "joie" | "surprise" | "dort")
     S.parler()                            Maître Pince s'agite
     S.petales(n) ; S.bouquet()            pluie de pétales ; lancer du bouquet
     S.la() → [bool, bool]                 chaque vedette est-elle vraiment sur l'estrade ? (tests)
     S.ecran(i) → { x, y } en pixels       au-dessus de la tête de la vedette i
     S.marche(true | false), S.arreter() */
import * as THREE from "../kart/vendor/three.module.min.js";
import { charger, cloner, instancier } from "../commun/modeles/catalogue.js";
import { creerModele, poserDebout, libererModele, aUnModele, texPortrait } from "../boum/persos.js";

const X = 1.02, TAILLE = 1.78, N = 160; // place des vedettes, hauteur, pétales
export function creerScene(canvas) {
  let rendu; try { rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { console.warn("Pas de 3D ici :", e.message); return null; }
  let ratio = Math.min(devicePixelRatio || 1, 1.5), L = 0, H = 0, actif = false, raf = 0, avant = 0, t = 0, moyenne = 16, depuis = 0, elan = 1, parle = 0;
  rendu.outputColorSpace = THREE.SRGBColorSpace; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.12; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  const monde = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 160), v = new THREE.Vector3(), M = new THREE.Object3D();
  monde.fog = new THREE.Fog("#f7dcc9", 26, 95);
  monde.add(new THREE.HemisphereLight("#fff3e2", "#8fae7c", 1.9));
  const soleil = new THREE.DirectionalLight("#ffe3b8", 2.7); soleil.position.set(-6, 9, 8); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; Object.assign(soleil.shadow.camera, { left: -6, right: 6, top: 6, bottom: -3, near: 1, far: 26 }); monde.add(soleil);
  const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o }), pose = (g, m, x, y, z, parent = monde) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; parent.add(o); return o; };
  const herbe = pose(new THREE.PlaneGeometry(160, 120), mat("#8fb873"), 0, 0, -40); herbe.rotation.x = -Math.PI / 2;
  const allee = pose(new THREE.PlaneGeometry(2.5, 40), mat("#f6ead6"), 0, 0.012, -8); allee.rotation.x = -Math.PI / 2;
  const estrade = pose(new THREE.CylinderGeometry(2.75, 2.9, 0.14, 48), mat("#fbf3e4"), 0, 0.07, 0); estrade.scale.z = 0.62;

  /* ---------- décor : posé quand il est prêt, la partie n'attend pas ---------- */
  const m4 = (x, z, ry = 0, s = 1) => { M.position.set(x, 0, z); M.rotation.set(0, ry, 0); M.scale.setScalar(s); M.updateMatrix(); return M.matrix.clone(); };
  const ajouter = (p, x, z, ry = 0, s = 1) => p.then((o) => { o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(s); monde.add(o); return o; });
  const pret = Promise.allSettled([
    ajouter(cloner("arche_fleurie"), 0, -0.95, 0, 1.02), ajouter(cloner("eglise"), 9.5, -46, -0.2), ajouter(cloner("voiture_fleurie"), -6.2, -7.5, 0.9),
    ...[["massif", [m4(-3.7, 0.2, 0.4, 0.8), m4(3.7, 0.2, 2, 0.8), m4(-2.2, -9, 1, 1), m4(2.4, -9, 0, 1)]], ["buisson_fleuri", [m4(-5.4, -2, 0.5), m4(5.4, -2.2, 2), m4(6.6, -5, 1, 1.2), m4(-9.5, -9, 1, 1.3)]], ["arbre_rond", [m4(-11, -17, 0, 1.3), m4(-17, -24, 1, 1.5), m4(21, -22, 2, 1.5), m4(-7, -34, 2, 1.4), m4(28, -34, 1, 1.7), m4(-27, -36, 0, 1.8)]],
      ["arbre_pommier", [m4(8.6, -11, 0.5, 1.1), m4(-15, -13, 2, 1.1), m4(15, -14, 1, 1.2)]], ["fanions", [m4(-7.6, -4.5, 0.25, 0.95), m4(7.6, -4.5, -0.25, 0.95)]]].map(([id, l]) => instancier(id, l).then((o) => monde.add(o)))
  ]);

  /* ---------- Maître Pince : le crabe du catalogue, un haut-de-forme et une écharpe, sur sa colonne ---------- */
  const pince = new THREE.Group(); pince.position.set(0, 0.14, -0.35); monde.add(pince);
  const ivoire = mat("#fffaf0"), noir = mat("#23262e", { roughness: 0.6 }); [[0.2, 0.2, 0.09, 0.045], [0.12, 0.15, 0.74, 0.44], [0.23, 0.17, 0.08, 0.84]].forEach(([a, b, h, y]) => { pose(new THREE.CylinderGeometry(a, b, h, 20), ivoire, 0, y, 0, pince).castShadow = true; });
  const corps = new THREE.Group(); corps.position.y = 0.88; pince.add(corps);
  charger("crabe").then((o) => {
    const c = o.clone(true), b = new THREE.Box3().setFromObject(c), e = 0.62 / (b.max.x - b.min.x); c.scale.setScalar(e); corps.add(c);
    const chapeau = new THREE.Group(); chapeau.position.set(0, b.max.y * e * 0.8, -0.03); chapeau.rotation.z = -0.14; corps.add(chapeau);
    pose(new THREE.CylinderGeometry(0.13, 0.13, 0.018, 20), noir, 0, 0, 0, chapeau); pose(new THREE.CylinderGeometry(0.086, 0.078, 0.15, 20), noir, 0, 0.08, 0, chapeau); pose(new THREE.CylinderGeometry(0.081, 0.081, 0.03, 20), mat("#cf2f3b"), 0, 0.025, 0, chapeau);
  }).catch(() => {});

  /* ---------- vedettes ---------- */
  const V = [0, 1].map((i) => ({ i, socle: new THREE.Group(), rig: null, humeur: "calme", saut: 0, cle: null, jeton: 0 }));
  V.forEach((p) => { p.socle.position.set(p.i ? X : -X, 0.14, 0.15); monde.add(p.socle); });
  function vider(p) { p.socle.clear(); if (p.rig) libererModele(p.rig); if (p.libere) p.libere(); p.rig = p.libere = null; }
  /* un jeton par place : redemander la même vedette pendant qu'elle charge ne doit pas annuler son arrivée */
  async function vedettes(l) {
    await Promise.all(V.map(async (p) => {
      const j = l[p.i], cle = j && j.cle + (j.char || "") + j.nom; if (p.cle === cle) return; p.cle = cle; vider(p); const jeton = ++p.jeton, valable = () => jeton === p.jeton; if (!j) return;
      const rig = aUnModele(j.char) ? await creerModele(j.char, 0).catch(() => null) : null; if (!valable()) { if (rig) libererModele(rig); return; }
      if (rig) {
        const e = Math.max(0.62, Math.min(1, rig.hauteur / 1.3)) * TAILLE / rig.hauteur; p.haut = rig.hauteur * e; // un bébé reste plus petit que les grands
        rig.root.scale.setScalar(e); rig.root.position.y = rig.piedY * e; rig.root.rotation.y = -Math.PI / 2 + (p.i ? -0.32 : 0.32); rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); p.rig = rig; p.socle.add(rig.root);
      } else await pancarte(p, j, valable);
    }));
  }
  /* invité sans avatar : son portrait dans un cadre rond, planté sur un piquet */
  async function pancarte(p, j, valable) {
    const im = await texPortrait(j.char); if (!valable()) return; const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    g.fillStyle = j.couleur || "#2183d6"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
    if (im) { g.save(); g.clip(); const h = 216 * im.height / im.width; g.drawImage(im, 20, 24, 216, h); g.restore(); } else { g.fillStyle = j.couleur || "#2183d6"; g.font = "400 150px 'Luckiest Guy','Segoe UI Black','Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((Array.from(j.nom || "?")[0] || "?").toUpperCase(), 128, 140); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), rond = new THREE.Group(); rond.position.y = 1.18; p.rond = rond;
    pose(new THREE.CylinderGeometry(0.035, 0.035, 0.68, 10), mat("#a8744a"), 0, 0.34, 0, p.socle); pose(new THREE.CircleGeometry(0.52, 40), m, 0, 0, 0.03, rond); const dos = pose(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 40), ivoire, 0, 0, 0, rond); dos.rotation.x = Math.PI / 2; dos.castShadow = true; p.socle.add(rond); p.haut = 1.72; p.libere = () => { tex.dispose(); m.dispose(); p.rond = null; };
  }
  function animer(p, dt) {
    const h = p.humeur, r = p.rig, joie = h === "joie", b = joie ? Math.abs(Math.sin(t * 6 + p.i * 0.6)) : 0; p.socle.position.y = 0.14 + b * 0.05;
    if (r) { r.joyeux = h === "pret"; poserDebout(r, { win: joie, dort: h === "dort", wave: h === "salut" }, dt); if (r.visage && h === "surprise") r.visage.exprimer("surprise"); if (r.visage && h === "pense") r.visage.exprimer("effort"); }
    else if (p.rond) { p.rond.rotation.z = joie ? Math.sin(t * 9) * 0.22 : h === "surprise" ? Math.sin(t * 22) * 0.05 : h === "dort" ? 0.35 : Math.sin(t * 1.4 + p.i * 2) * 0.04; p.rond.position.y = 1.18 + b * 0.12; }
  }

  /* ---------- pétales et bouquet ---------- */
  const petale = new THREE.CircleGeometry(0.05, 6); petale.scale(1, 0.7, 1);
  const pluie = new THREE.InstancedMesh(petale, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), N), P = Array.from({ length: N }, () => ({ vie: 0 })), teintes = ["#ffffff", "#f7c4cf", "#ee8fa5", "#fff0c9", "#e35d78"].map((c) => new THREE.Color(c)); let suivant = 0; pluie.frustumCulled = false; monde.add(pluie);
  P.forEach((p, i) => { M.scale.setScalar(0); M.updateMatrix(); pluie.setMatrixAt(i, M.matrix); pluie.setColorAt(i, teintes[i % 5]); });
  function petales(n = 90) { for (let k = 0; k < n; k++) Object.assign(P[suivant++ % N], { vie: 5 + Math.random() * 2, x: (Math.random() - 0.5) * 6.4, y: 3.2 + Math.random() * 3.4, z: -0.8 + Math.random() * 2.6, r: Math.random() * 6, v: 0.7 + Math.random() * 0.5 }); }
  const fleurs = new THREE.Group(); fleurs.visible = false; monde.add(fleurs); let vol = 0;
  { const g = new THREE.IcosahedronGeometry(0.085, 1); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = Math.sqrt(i / 13) * 0.2; pose(g, mat(["#fffaf0", "#f3a7b7", "#e35d78"][i % 3]), Math.cos(a) * q, 0.2 - q * 0.5, Math.sin(a) * q, fleurs).castShadow = true; } pose(new THREE.ConeGeometry(0.13, 0.34, 12), mat("#6f9a63"), 0, -0.02, 0, fleurs).rotation.x = Math.PI; }

  function image(maintenant) {
    if (!actif) return; raf = requestAnimationFrame(image); const brut = maintenant - avant, dt = Math.min(0.05, brut / 1000 || 0.016); avant = maintenant; t += dt;
    const l = canvas.clientWidth, h = canvas.clientHeight; if (!l || !h) return; if (l !== L || h !== H) { L = l; H = h; rendu.setPixelRatio(ratio); rendu.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); }
    moyenne += (Math.min(100, brut) - moyenne) * 0.03; depuis += dt; if (depuis > 4 && moyenne > 24 && ratio > 0.7) { ratio = Math.max(0.7, ratio - 0.2); depuis = 0; L = 0; } else if (depuis > 15 && moyenne < 17.5 && ratio < Math.min(devicePixelRatio || 1, 1.5)) { ratio = Math.min(devicePixelRatio || 1, 1.5, ratio + 0.1); depuis = 0; L = 0; }
    V.forEach((p) => animer(p, dt)); parle = Math.max(0, parle - dt); const q = parle > 0 ? Math.abs(Math.sin(t * 13)) : 0; corps.position.y = 0.88 + q * 0.05; corps.rotation.set(0, Math.sin(t * 0.8) * 0.35, parle > 0 ? Math.sin(t * 11) * 0.09 : 0);
    P.forEach((p, i) => { if (p.vie <= 0) return; p.vie -= dt; if (p.y > 0.03) { p.y -= p.v * dt; p.x += Math.sin(t * 1.7 + p.r) * dt * 0.5; M.rotation.set(t * 2 + p.r, p.r, t * 1.5); } else M.rotation.set(-Math.PI / 2, 0, p.r); M.position.set(p.x, p.y, p.z); M.scale.setScalar(p.vie > 0 ? Math.min(1, p.vie) : 0); M.updateMatrix(); pluie.setMatrixAt(i, M.matrix); }); pluie.instanceMatrix.needsUpdate = true;
    if (vol > 0) { vol = Math.max(0, vol - dt); const k = 1 - vol / 2.4; fleurs.visible = vol > 0; fleurs.position.set(Math.sin(k * 3) * 0.7, 1.5 + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.7, 0.6 + k * 7); fleurs.rotation.set(k * 9, k * 5, 0); }
    elan += (1 - elan) * Math.min(1, dt * 1.6); const d = 10.6 + (1 - elan) * 7; cam.position.set(Math.sin(t * 0.18) * 0.28, 1.75 + (1 - elan) * 1.3, d); cam.lookAt(0, 1.42, 0); rendu.render(monde, cam);
  }
  const marche = (oui) => { if (oui === actif) return; actif = oui; cancelAnimationFrame(raf); if (oui) { avant = performance.now(); moyenne = 16; raf = requestAnimationFrame(image); } };
  const S = { pret, vedettes, petales, marche, humeur(i, h) { V[i].humeur = h; }, humeurs(h) { V.forEach((p) => { p.humeur = h; }); }, parler(s = 1.6) { parle = s; }, bouquet() { vol = 2.4; }, arrivee() { elan = 0; }, la: () => V.map((p) => !!(p.rig || p.rond)),
    ecran(i) { v.set(V[i].socle.position.x, 0.14 + (V[i].haut || TAILLE), 0.15).project(cam); return { x: (v.x + 1) * L / 2, y: (1 - v.y) * H / 2 }; }, stats: () => ({ appels: rendu.info.render.calls, triangles: rendu.info.render.triangles, ms: +moyenne.toFixed(1), ratio }) };
  return S;
}
