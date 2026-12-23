/* La Bagarre des Cabines — rendu Three.js. Ne modifie jamais l'état de la simulation.
   const r = creerRendu(canvas) ; r.preparer(E, infos) ; r.dessiner(E, prec, alpha, dt) ; r.evenements(E) ; r.ecran(i) → { x, y, bord }
   infos[i] = { char, nom, couleur, numero }. prec[i] = [x, y] avant le dernier tic (interpolation sur les écrans qui ne sont pas à 60 Hz).
   Adresse : ?q=0|1|2 impose la qualité (0 = ombres, 2 = image réduite) ; sinon elle baisse toute seule quand une image dépasse 24 ms. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerCorps, accessoires } from "./corps.js";
import { construire, ammonite, mouette, TEMPS } from "./decors.js";
import { precharger } from "../boum/persos.js";
import { phaseCoup, horsJeu } from "./sim.js";
import { GARDE, TREMPE_MAX, gouttes } from "./regles.js";
import { SCENE } from "./scenes.js";

const Q = new URLSearchParams(typeof location === "undefined" ? "" : location.search), FOV = 30, MAXG = 520, mel = (a, b, k) => a + (b - a) * k;
const ARCS = { // traînée des coups, dessinée là où le coup touche vraiment
  neutre: { r0: 0.75, r1: 1.75, a: -0.35, l: 0.8, y: 0.95 }, cote: { r0: 0.85, r1: 2.35, a: -0.75, l: 1.9, y: 0.85 }, haut: { r0: 0.9, r1: 2.6, a: 0.7, l: 1.75, y: 0.7 }, bas: { r0: 0.7, r1: 1.85, a: 0, l: 3.14, y: 0.05, ey: 0.4 },
  airNeutre: { r0: 0.75, r1: 1.25, a: 0, l: 6.28, y: 0.85, ey: 0.75 }, airCote: { r0: 0.8, r1: 2.15, a: -0.75, l: 1.75, y: 0.9 }, airHaut: { r0: 0.8, r1: 2.3, a: 0.75, l: 1.6, y: 0.6 }, airBas: { r0: 0.3, r1: 1.15, a: 3.5, l: 2.4, y: 0.35 }
};
const CRIS = { frite: ["PLAF !", "FLOP !", "SPLATCH !"], seau: ["SPLASH !", "FLOUTCH !"], ballon: ["BOING !", "POC !"], bombe: ["SPLOTCH !"], pasteque: ["PONK !"], crabe: ["AÏE !", "PINCE !"], ammonite: ["BONK !"], parasol: ["PAF !"], goutte: ["PLIC !"] };

export function creerRendu(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); R.outputColorSpace = THREE.SRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog("#eaf5f6", 40, 130); // le fond pâlit : les joueurs se détachent
  const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 200), hemi = new THREE.HemisphereLight("#eaf6ff", "#cdb58c", 1.75), sol = new THREE.DirectionalLight("#fff6e6", 2.1);
  sol.position.set(-9, 22, 17); sol.target.position.set(0, 0, 0); sol.castShadow = true; sol.shadow.mapSize.set(1536, 1024); Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 13, bottom: -9, near: 2, far: 55 }); sol.shadow.bias = -0.0012; sol.shadow.normalBias = 0.03; scene.add(hemi, sol, sol.target);
  let qualite = Q.has("q") ? +Q.get("q") : 0, decor = null, corps = [], infos = [], projs = new Map(), objs = new Map(), t = 0, secousse = 0, lent = 0, images = [], gagnants = null; const auto = !Q.has("q");
  const C = { x: 0, y: 3, d: 44 }; const acc = accessoires();

  function taille() { const l = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; R.setPixelRatio(qualite === 0 ? Math.min(devicePixelRatio, 1.5) : qualite === 1 ? 1 : 0.7); R.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); }
  function regler(q) { qualite = q; const o = q === 0; if (sol.castShadow !== o) { sol.castShadow = o; } taille(); }
  addEventListener("resize", taille); regler(qualite);

  /* ---------- gouttes d'eau : un seul maillage à instances ---------- */
  const gGeo = new THREE.SphereGeometry(0.1, 6, 5), gM = new THREE.InstancedMesh(gGeo, new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#2a6f92", emissiveIntensity: 0.35 }), MAXG); gM.frustumCulled = false; gM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(gM);
  const gP = Array.from({ length: MAXG }, () => ({ v: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, g: 22 })), bleus = ["#6fd0f2", "#b9ecfb", "#3fb0df", "#ffffff"].map((c) => new THREE.Color(c)); let gi = 0; const mat = new THREE.Matrix4(); for (let i = 0; i < MAXG; i++) gM.setColorAt(i, bleus[i % 4]);
  function goutte(x, y, z, vx, vy, vz, s = 1, v = 0.8, g = 22) { const p = gP[gi = (gi + 1) % MAXG]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.v = p.v0 = v; p.g = g; }
  function gerbe(x, y, n, f, sens = 0, haut = 0.5) { n = Math.round(n * (qualite === 2 ? 0.5 : 1)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = f * (0.3 + Math.random() * 0.7); goutte(x, y, 0.4 + Math.random() * 0.5, Math.cos(a) * r + sens * f * 0.7, Math.sin(a) * r * 0.8 + f * haut, (Math.random() - 0.3) * f * 0.5, 0.7 + Math.random() * 1.3, 0.5 + Math.random() * 0.5); } }

  /* ---------- anneaux d'impact, mots de bande dessinée, colonnes d'eau ---------- */
  const aGeo = new THREE.RingGeometry(0.75, 1, 32), anneaux = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(aGeo, new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.userData = { t: 1, d: 0.3, r: 1 }; scene.add(m); return m; }); let ai = 0;
  function anneau(x, y, r, c = "#ffffff", d = 0.3, plat = false) { const m = anneaux[ai = (ai + 1) % 16]; m.position.set(x, y, 0.9); m.rotation.x = plat ? -1.35 : 0; m.material.color.set(c); m.userData = { t: 0, d, r, o: r > 2 ? 0.5 : 0.9 }; m.visible = true; }
  const mots = Array.from({ length: 8 }, () => { const c = document.createElement("canvas"); c.width = 512; c.height = 192; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 20; s.visible = false; s.userData = { c, tex, t: 1 }; scene.add(s); return s; }); let mi = 0, motT = 0;
  function mot(txt, x, y, couleur, taille2) { const s = mots[mi = (mi + 1) % 8], g = s.userData.c.getContext("2d"); g.clearRect(0, 0, 512, 192); g.save(); g.translate(256, 100); g.rotate((Math.random() - 0.5) * 0.22); g.font = "400 104px 'Luckiest Guy', 'Arial Rounded MT Bold', 'Segoe UI Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 26; g.strokeStyle = "#14304f"; g.strokeText(txt, 0, 0, 470); g.fillStyle = couleur; g.fillText(txt, 0, 0, 470); g.restore(); s.userData.tex.needsUpdate = true; s.position.set(x, y, 1.5); Object.assign(s.userData, { t: 0, s: taille2, y }); s.visible = true; }
  const colGeo = new THREE.CylinderGeometry(0.55, 1.15, 1, 14, 1, true).translate(0, 0.5, 0), colonnes = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(colGeo, new THREE.MeshLambertMaterial({ color: "#d8f4fb", emissive: "#3f9fc0", emissiveIntensity: 0.4, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; m.userData = { t: 9 }; scene.add(m); return m; }); let ci = 0;
  function colonne(x, y, h) { const m = colonnes[ci = (ci + 1) % 5]; m.position.set(x, y, 0.2); m.userData = { t: 0, h }; m.visible = true; }

  /* ---------- « BAM ! » : une étoile de bande dessinée, dessinée une fois ---------- */
  let bam = null; const etoile = (() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const g = c.getContext("2d"), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const dessin = () => { g.clearRect(0, 0, 1024, 640); const pics = (k, coul) => { g.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, r = (i % 2 ? 0.66 : 0.86 + 0.14 * Math.sin(i * 2.4)) * k; g[i ? "lineTo" : "moveTo"](512 + Math.cos(a) * 500 * r, 320 + Math.sin(a) * 310 * r); } g.closePath(); g.fillStyle = coul; g.fill(); }; pics(1, "#14304f"); pics(0.93, "#ff6a2b"); pics(0.76, "#ffd23a"); g.save(); g.translate(512, 334); g.rotate(-0.08); g.font = "400 250px 'Luckiest Guy', 'Arial Rounded MT Bold', 'Segoe UI Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 46; g.strokeStyle = "#14304f"; g.strokeText("BAM !", 0, 0, 640); g.fillStyle = "#fffdf6"; g.fillText("BAM !", 0, 0, 640); g.restore(); tex.needsUpdate = true; };
    dessin(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(dessin);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 21; s.visible = false; scene.add(s); return s;
  })();
  /* ---------- bouclier : un grand parasol vu de face, aux couleurs du joueur, qui rétrécit quand il s'use ---------- */
  function ombrelle(couleur) {
    const g = new THREE.Group(), n = 10, pan = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), A = pan(couleur, 0.5), B = pan("#fffdf6", 0.42), L = pan("#fffdf6", 0.95);
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, l = 6.2832 / n, s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(Math.cos(a), Math.sin(a)); s.quadraticCurveTo(Math.cos(a + l / 2) * 1.17, Math.sin(a + l / 2) * 1.17, Math.cos(a + l), Math.sin(a + l)); s.lineTo(0, 0); g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 5), i % 2 ? B : A)); }
    const b = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.04, 40), L); b.position.z = 0.01; g.add(b); g.traverse((o) => { o.renderOrder = 6; }); g.visible = false; g.userData = { A, B, L, jeter() { g.traverse((o) => o.geometry && o.geometry.dispose()); [A, B, L].forEach((m) => m.dispose()); } }; return g;
  }

  /* ---------- formes des projectiles et objets ---------- */
  const FG = {}, forme = (k, f) => (FG[k] = FG[k] || f());
  const lam = (c) => forme("m" + c, () => new THREE.MeshLambertMaterial({ color: c })), M3 = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  function objet3D(type) {
    const g = new THREE.Group(), boule = (r) => forme("b" + r, () => new THREE.SphereGeometry(r, 14, 10));
    if (type === "ballon") g.add(M3(acc.G.ballon, acc.M.ballon));
    else if (type === "bombe") { g.add(M3(boule(0.34), lam("#e5559a"))); g.add(M3(forme("nœud", () => new THREE.ConeGeometry(0.1, 0.16, 6)), lam("#b43474"), 0, 0.38)); }
    else if (type === "goutte") { const m = M3(boule(0.36), lam("#58c3ee")); m.scale.set(0.85, 1.2, 0.85); g.add(m); }
    else if (type === "pasteque") { g.add(M3(boule(0.44), lam("#2f8a46"))); for (let i = 0; i < 3; i++) { const a = M3(forme("rayure", () => new THREE.TorusGeometry(0.43, 0.035, 5, 20)), lam("#9ed36a")); a.rotation.y = i * 1.05; g.add(a); } }
    else if (type === "crabe") { const c = M3(boule(0.36), lam("#e8502f")); c.scale.set(1.2, 0.7, 0.9); g.add(c); [-1, 1].forEach((s) => { g.add(M3(boule(0.17), lam("#f2683f"), s * 0.55, 0.16, 0.15), M3(boule(0.09), lam("#ffffff"), s * 0.15, 0.32, 0.18), M3(boule(0.045), lam("#14304f"), s * 0.15, 0.34, 0.26)); for (let k = 0; k < 3; k++) { const p = M3(forme("patte", () => new THREE.CapsuleGeometry(0.035, 0.24, 2, 5)), lam("#c23f22"), s * 0.42, -0.18, 0.2 - k * 0.2); p.rotation.z = s * 0.7; g.add(p); } }); }
    else if (type === "savon") { const m = M3(forme("savon", () => new THREE.CapsuleGeometry(0.17, 0.42, 4, 12).rotateZ(Math.PI / 2)), lam("#ff9ec7")); m.scale.set(1, 0.7, 1.3); g.add(m); [[0.2, 0.2, 0.1], [-0.15, 0.26, 0.13], [0.02, 0.36, 0.09]].forEach(([x, y, r]) => { const b = M3(boule(0.1), forme("bulle", () => new THREE.MeshLambertMaterial({ color: "#eaf9ff", transparent: true, opacity: 0.75 })), x, y, 0.15); b.scale.setScalar(r * 10); g.add(b); }); }
    else if (type === "ammonite") g.add(forme("ammo", () => ammonite(1)).clone());
    else if (type === "serviette") { const s = M3(forme("serv", () => new THREE.CylinderGeometry(0.24, 0.24, 0.8, 14).rotateZ(Math.PI / 2)), lam("#fffdf6")); g.add(s, M3(forme("serv2", () => new THREE.CylinderGeometry(0.25, 0.25, 0.16, 14).rotateZ(Math.PI / 2)), lam("#cf2f3b"), 0.18), M3(FG.serv2 || forme("serv2", () => null), lam("#2f7fb5"), -0.18)); }
    else if (type === "glace") { const c = M3(forme("cornet", () => new THREE.ConeGeometry(0.2, 0.5, 10).rotateX(Math.PI)), lam("#d9a35a"), 0, 0.1); g.add(c, M3(boule(0.23), lam("#ffc7dc"), 0, 0.45), M3(boule(0.18), lam("#fff2c9"), 0.05, 0.72)); }
    return g;
  }
  const parachute = () => { const p = M3(acc.G.toile, acc.M.toile, 0, 1.35, 0); p.scale.setScalar(0.85); return p; };

  /* ---------- mise en place ---------- */
  function vider() { if (decor) { scene.remove(decor.g); decor.jeter(); decor = null; } corps.forEach((c) => { c.corps.jeter(); scene.remove(c.g); c.arc.geometry.dispose(); c.arc.material.dispose(); c.anneau.material.dispose(); c.ombrelle.userData.jeter(); }); corps = []; for (const m of [projs, objs]) { m.forEach((o) => scene.remove(o)); m.clear(); } }
  const anGeo = new THREE.RingGeometry(0.62, 0.86, 36), dGeo = new THREE.CircleGeometry(0.62, 28);
  function preparer(E, inf) {
    vider(); infos = inf; decor = construire(E.scene, E); scene.add(decor.g); scene.background = decor.ciel; sol.color.set(decor.lumiere); gagnants = null; bam = null; etoile.visible = false;
    corps = E.F.map((f, i) => {
      const g = new THREE.Group(), c = creerCorps(infos[i], E.F.length > 4 ? 1 : 0); c.g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.add(c.g);
      const an = new THREE.Mesh(anGeo, new THREE.MeshBasicMaterial({ color: infos[i].couleur, transparent: true, opacity: 0.95, depthWrite: false })), om = new THREE.Mesh(dGeo, new THREE.MeshBasicMaterial({ color: "#14304f", transparent: true, opacity: 0.3, depthWrite: false })); an.rotation.x = om.rotation.x = -Math.PI / 2; an.renderOrder = 2; om.renderOrder = 1; om.position.z = 0; g.add(an, om);
      const arc = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); arc.renderOrder = 5; g.add(arc);
      const m = mouette(infos[i].couleur); m.visible = false; m.scale.setScalar(1.35); g.add(m); const omb = ombrelle(infos[i].couleur); omb.position.set(0, 0.95, 0.85); g.add(omb); scene.add(g); return { g, ombrelle: omb, eclat: 0, ouvert: 0, corps: c, anneau: an, ombre: om, arc, arcNom: "", mouette: m, px: f.x, py: f.y, clig: 0, obj: null, objNom: null };
    });
    C.x = 0; C.y = 3.4; C.d = 46; secousse = 0; prechauffe = 6;
  }
  let prechauffe = 0;

  /* ---------- événements de la simulation → effets ---------- */
  function evenements(E) {
    for (const e of E.evts) switch (e.t) {
      case "touche": { const f = Math.min(1, e.force / 34), c = infos[e.v] ? infos[e.v].couleur : "#fff"; gerbe(e.x, e.y, 9 + f * 30, 4 + f * 9, e.sens || 0); anneau(e.x, e.y, 0.9 + f * 2.1, "#ffffff", 0.22 + f * 0.14); if (f > 0.42) { secousse = Math.max(secousse, 0.05 + f * 0.24); anneau(e.x, e.y, 1.4 + f * 2.6, c, 0.4); } if ((f > 0.34 || Math.random() < 0.25) && t - motT > 0.12 && !e.bam) { motT = t; const l = CRIS[e.arme] || CRIS.frite; mot(l[Math.floor(Math.random() * l.length)], e.x, e.y + 1.3, f > 0.6 ? "#ffc933" : "#fffdf6", 1.5 + f * 2.2); } break; }
      case "bam": { bam = { t: 0, x: e.x, y: e.y }; etoile.position.set(e.x, e.y + 0.4, 2.2); etoile.material.rotation = (Math.random() - 0.5) * 0.3; secousse = 0.75; gerbe(e.x, e.y, 70, 17, e.sens || 0); for (let i = 0; i < 4; i++) anneau(e.x, e.y, 2.5 + i * 1.8, i % 2 ? "#ff8a3d" : "#ffe14d", 0.35 + i * 0.12); break; }
      case "garde": { const c = corps[e.i]; if (c) c.eclat = 1; } anneau(e.x, e.y, e.parfaite ? 2.4 : 1.4, e.parfaite ? "#ffc933" : "#bfe9ff", 0.3); gerbe(e.x, e.y, 8, 5); if (e.parfaite) mot("RATÉ !", e.x, e.y + 1.6, "#ffc933", 2.2); break;
      case "casse": mot("RETOURNÉ !", e.x, e.y + 0.9, "#ff8a6b", 2.8); anneau(e.x, e.y, 2.2, "#ff8a6b", 0.4); break;
      case "ploufGeant": { const m = SCENE[E.scene].mer, x = Math.max(-17, Math.min(17, e.x)); colonne(x, m, e.large ? 7 : 5.5); for (let i = 0; i < 46; i++) goutte(x + (Math.random() - 0.5) * 1.4, m + 0.3, Math.random() * 0.8, (Math.random() - 0.5) * 9, 9 + Math.random() * 13, Math.random() * 5 - 1, 1 + Math.random() * 1.8, 1.4, 26); mot("PLOUF !", x * 0.93, Math.max(m + 3.6, Math.min(8, e.y)), infos[e.i].couleur, 4.2); secousse = Math.max(secousse, 0.26); break; }
      case "splash": case "plouf": gerbe(e.x, e.y == null ? SCENE[E.scene].mer : e.y, 9, 5); break;
      case "bombe": gerbe(e.x, e.y, 34, 11); anneau(e.x, e.y, 2.6, "#8fe0ff", 0.35); secousse = Math.max(secousse, 0.12); break;
      case "saut": for (let i = 0; i < 4; i++) goutte(e.x + (i - 1.5) * 0.2, e.y + 0.1, 0.4, (i - 1.5) * 2, 1.5, 0.5, 0.6, 0.3, 8); break;
      case "saut2": anneau(e.x, e.y, 0.95, "#ffffff", 0.25, true); break;
      case "sol": if (e.v > 11) { anneau(e.x, e.y + 0.05, 0.9, "#fff6dc", 0.22, true); } break;
      case "jet": for (let i = 0; i < 24; i++) goutte(e.x + (Math.random() - 0.5) * 0.5, e.y + 0.2, 0.3, (Math.random() - 0.5) * 3.5, -6 - Math.random() * 8, Math.random() * 2, 1.1, 0.5, 10); break;
      case "coup": if (e.arme === "seau") for (let i = 0; i < 16; i++) goutte(e.x + e.dir * 0.2, e.y + 0.8, 0.3, (Math.random() - 0.5) * 8 + e.dir * 2, 7 + Math.random() * 6, Math.random() * 2, 1.1, 0.55, 24); break;
      case "rebond": anneau(e.x, e.y, 1.3, "#ffffff", 0.25); secousse = Math.max(secousse, 0.08); break;
      case "renvoi": anneau(e.x, e.y, 1.3, "#ffc933", 0.25); mot("RENVOI !", e.x, e.y + 1, "#ffc933", 2); break;
      case "glisse": mot("OUPS !", e.x, e.y + 2.3, "#ff9ec7", 2.3); break;
      case "cloche": for (let i = 0; i < 3; i++) setTimeout(() => anneau(e.x, e.y, 5 + i * 2, "#ffe08a", 0.6), i * 110); mot("DONG !", e.x, e.y + 2.6, "#ffc933", 4); secousse = Math.max(secousse, 0.15); break;
      case "vague": case "houle": secousse = Math.max(secousse, 0.12); break;
      case "souffle": gerbe(e.x, e.y, 14, 7); break;
      case "bonus": anneau(e.x, e.y, 1.5, e.quoi === "glace" ? "#ffb3d1" : "#fff3bd", 0.45); mot(e.quoi === "glace" ? "FRAIS !" : "SEC !", e.x, e.y + 1.4, "#fffdf6", 2); break;
      case "esquive": mot("HOP !", e.x, e.y + 0.8, "#fffdf6", 1.5); break;
    }
  }

  /* ---------- une image ---------- */
  /* le pont d'une barque penche à l'image (pas dans la simulation) : hauteur à ajouter pour garder les pieds dessus */
  const pente = (E, k) => (E.scene === "barques" && k >= 0 && k < 3 ? E.V.roulis[k] : 0), leve = (E, k, x) => (pente(E, k) ? Math.sin(pente(E, k)) * (x - E.plats[k].x) : 0);
  function sousPieds(E, x, y) { let b = -1; E.plats.forEach((p, k) => { if (Math.abs(x - p.x) <= p.l + 0.1 && p.y <= y + 0.25 && (b < 0 || p.y > E.plats[b].y)) b = k; }); return b; }
  function arc(c, f, q) {
    const A = q && q.p !== "av" && !q.C.tir && f.gel <= 0 | 0 ? ARCS[f.coup] : null, m = c.arc.material; if (!A || (q.p === "ap" && q.k > 0.5) || f.etat !== "attaque") { m.opacity = 0; c.arc.visible = false; return; }
    if (c.arcNom !== f.coup) { c.arcNom = f.coup; c.arc.geometry.dispose(); c.arc.geometry = new THREE.RingGeometry(A.r0, A.r1, 24, 1, A.a, A.l); } c.arc.visible = true; c.arc.scale.set(f.dir, A.ey || 1, 1); c.arc.position.set(0, A.y, 0.62); m.opacity = q.p === "act" ? 0.72 : 0.6 * (1 - q.k * 2); m.color.set(f.coup === "haut" || f.coup === "airHaut" ? "#9fe2ff" : "#ffffff");
  }
  function dessiner(E, prec, alpha, dt) {
    t += dt; TEMPS.value = t; const S = SCENE[E.scene]; decor.maj(E, t, dt); let x0 = 99, x1 = -99, y0 = 99, y1 = -99, nb = 0;
    corps.forEach((c, i) => {
      const f = E.F[i], p = prec && prec[i], x = p && Math.abs(f.x - p[0]) < 2 ? mel(p[0], f.x, alpha) : f.x, y = (p && Math.abs(f.y - p[1]) < 2 ? mel(p[1], f.y, alpha) : f.y) + leve(E, f.sol, f.x), q = phaseCoup(E, f), mou = f.etat === "mouette", vis = f.etat !== "mer";
      c.px = x; c.py = y; c.g.visible = vis; if (!vis) return; c.g.position.set(x, y, 0); c.corps.g.visible = !mou; c.mouette.visible = mou; c.corps.g.position.z = (i % 4) * 0.07 - 0.1;
      if (mou) { c.mouette.rotation.y = f.dir > 0 ? -0.35 : Math.PI + 0.35; c.mouette.battre(t + i); c.anneau.visible = c.ombre.visible = c.arc.visible = c.ombrelle.visible = false; return; }
      const dessous = sousPieds(E, x, y - leve(E, f.sol, f.x)), auSec = dessous < 0 ? null : E.plats[dessous].y + leve(E, dessous, x), penche = dessous < 0 ? 0 : -pente(E, dessous), h = auSec == null ? 9 : Math.max(0, y - auSec), va = auSec != null && f.etat !== "bouee"; c.anneau.visible = c.ombre.visible = va; if (va) { const k = Math.max(0.45, 1 - h * 0.1); c.anneau.rotation.y = c.ombre.rotation.y = penche; c.anneau.position.y = auSec - y + 0.035; c.ombre.position.y = auSec - y + 0.03; c.anneau.scale.setScalar(k * 1.05); c.ombre.scale.setScalar(k); c.anneau.material.opacity = 0.55 + 0.45 * k; }
      const cl = f.invul > 0 && f.etat !== "roule" && f.etat !== "esquive" && f.etat !== "etourdi" && Math.floor(t * 12) % 2 === 0;
      c.corps.animer({ etat: f.etat, t: f.t, coup: f.coup, phase: q ? q.p : null, k: q ? q.k : 0, gros: q && q.av >= 12, arme: q && q.C.arme, sol: f.sol >= 0, vx: f.vx, vy: f.vy, vit: Math.abs(f.vx), phaseMarche: f.phaseMarche, dir: f.dir, trempe: f.trempe / TREMPE_MAX, fort: Math.hypot(f.vx, f.vy) > 13 || (f.gel > 0 && Math.hypot(f.lx, f.ly) > 16), impact: f.gel > 0 && f.etat === "etourdi", compte: E.phase === "compte", gagne: gagnants && gagnants.includes(i), objet: f.objet, garde: f.garde / GARDE.max, clignote: cl }, dt);
      arc(c, f, q);
      { const G = f.etat === "garde", k = f.garde / GARDE.max, o = c.ombrelle, u = o.userData; c.ouvert += ((G ? 1 : 0) - c.ouvert) * (1 - Math.exp(-dt * (G ? 26 : 18))); c.eclat = Math.max(0, c.eclat - dt * 4); o.visible = c.ouvert > 0.04; if (o.visible) { const s = c.ouvert * (0.72 + 0.68 * k) * (1 + c.eclat * 0.16); o.scale.set(s, s, 1); o.rotation.z = t * 0.9; const bas = k < 0.3 && Math.sin(t * 22) > 0; u.A.opacity = 0.42 + c.eclat * 0.5; u.B.opacity = 0.3 + c.eclat * 0.55; u.L.color.set(bas ? "#ff4a3d" : "#fffdf6"); } }
      // vêtements qui gouttent : le débit suit la jauge ; traînée d'eau quand on vole
      const n = gouttes(f.trempe); if (n && Math.random() < n * 0.055 * dt * 60) goutte(x + (Math.random() - 0.5) * 0.7, y + 0.4 + Math.random() * 1.1, 0.45, f.vx * 0.2, -0.5, 0, 0.75 + n * 0.05, 0.6, 20);
      if (f.etat === "etourdi" && f.gel <= 0 && Math.hypot(f.vx, f.vy) > 12) for (let k = 0; k < (Math.hypot(f.vx, f.vy) > 34 ? 7 : 2); k++) goutte(x + (Math.random() - 0.5) * 0.7, y + 0.9 + (Math.random() - 0.5) * 0.9, 0.2, f.vx * 0.12, f.vy * 0.12, 0, 1.2, 0.5, 6);
      if (f.objet !== c.objNom) { if (c.obj) c.g.remove(c.obj); c.obj = f.objet ? objet3D(f.objet) : null; c.objNom = f.objet; if (c.obj) c.g.add(c.obj); } if (c.obj) c.obj.position.set(f.dir * 0.55, 1.35, 0.5);
      if (f.glace > 0 && Math.random() < 0.3) goutte(x - f.dir * 0.4, y + 0.3 + Math.random(), 0.3, -f.vx * 0.2, 1, 0, 0.8, 0.4, 0);
      nb++; const ax = x + f.vx * 0.12, ay = y + f.vy * 0.06; x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); y0 = Math.min(y0, ay); y1 = Math.max(y1, ay);
    });
    synchro(projs, E.P, (p) => { const o = objet3D(p.type); o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return o; }, (o, p) => { o.position.set(p.x + (alpha - 1) * p.vx / 60, p.y + (alpha - 1) * p.vy / 60, 0.1); if (p.type === "ammonite") o.rotation.z -= p.vx * dt; else if (p.type === "crabe") o.position.x += Math.sin(t * 24) * 0.05; else if (p.type !== "savon" && p.type !== "goutte") o.rotation.z -= p.vx * dt * 1.4; });
    synchro(objs, E.O, (p) => { const o = objet3D(p.type), pa = parachute(); o.scale.setScalar(1.25); o.add(pa); o.userData.pa = pa; const h = new THREE.Mesh(anGeo, forme("halo", () => new THREE.MeshBasicMaterial({ color: "#ffc933", transparent: true, opacity: 0.85, depthWrite: false }))); h.rotation.x = -Math.PI / 2; h.position.y = -0.36; o.add(h); o.userData.h = h; return o; }, (o, p) => { o.position.set(p.x, p.y + 0.48 + (p.sol >= 0 ? Math.abs(Math.sin(t * 3 + p.id)) * 0.1 : 0), 0.15); o.userData.pa.visible = p.sol < 0; o.userData.h.visible = p.sol >= 0; o.visible = p.t < 760 || Math.floor(t * 9) % 2 === 0; });

    /* effets */
    for (let i = 0; i < MAXG; i++) { const p = gP[i]; if (p.v > 0) { p.v -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = Math.max(0.001, p.s * Math.min(1, p.v / p.v0 * 2)); mat.makeScale(s, s * (1 + Math.min(1.1, Math.abs(p.vy) * 0.05)), s); mat.setPosition(p.x, p.y, p.z); } else mat.makeScale(0, 0, 0); gM.setMatrixAt(i, mat); } gM.instanceMatrix.needsUpdate = true;
    for (const m of anneaux) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.d; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(u.r * (0.25 + 0.75 * (1 - (1 - k) ** 2))); m.material.opacity = (1 - k) * u.o; }
    for (const s of mots) { if (!s.visible) continue; const u = s.userData; u.t += dt; const k = u.t / 0.75; if (k >= 1) { s.visible = false; continue; } const e = u.s * (k < 0.16 ? 0.4 + k * 4.4 : 1.1 - Math.min(0.1, (k - 0.16) * 0.8)) * Math.max(1, C.d / 40); s.scale.set(e * 1.5, e * 0.56, 1); s.position.y = u.y + k * 0.8; s.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }
    for (const m of colonnes) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / 0.9; if (k >= 1) { m.visible = false; continue; } m.scale.set(1 + k * 0.7, u.h * Math.sin(Math.min(1, k * 1.15) * Math.PI) + 0.05, 1 + k * 0.7); m.material.opacity = 0.85 * (1 - k * k); }

    if (bam) { bam.t += dt; const k = bam.t / 0.85; etoile.visible = k < 1; if (k >= 1) bam = null; else { const s = (k < 0.1 ? 0.4 + k * 9 : 1.3 - Math.min(0.3, (k - 0.1) * 1.6)) * 8.4 * Math.max(0.8, C.d / 40); etoile.scale.set(s, s * 0.625, 1); etoile.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; } }
    /* caméra : tout le monde dans l'image, au-dessus du bandeau du bas ; zoom arrière vif, zoom avant doux */
    if (!nb) { x0 = -5; x1 = 5; y0 = 0; y1 = 3; } if (E.phase === "compte") { x0 = Math.min(x0, -10); x1 = Math.max(x1, 10); y1 = Math.max(y1, 5); } const tn = Math.tan(FOV * Math.PI / 360), larg = Math.max(14, x1 - x0 + 6.4), haut = Math.max(7.6, y1 - y0 + 5.6), dv = Math.min(50, Math.max(24.5, larg / (2 * tn * cam.aspect), haut / (2 * tn * 0.86)));
    const demi = dv * tn, zoom = bam && bam.t < 0.42 ? (nb <= 4 ? 0.8 : 0.9) : 1, cx = Math.max(-7.5, Math.min(7.5, (x0 + x1) / 2)), cy = Math.max(S.mer + demi * 0.86, Math.min(8, (y0 + y1) / 2 + 0.9 - demi * 0.1)), kz = 1 - Math.exp(-dt * (dv > C.d ? 5.5 : 1.9)), kp = 1 - Math.exp(-dt * 4.2); C.d += (dv * zoom - C.d) * (zoom < 1 ? 1 - Math.exp(-dt * 9) : kz); C.x += (cx - (E.vitrine ? 3.4 : 0) - C.x) * kp; C.y += (cy - C.y) * kp; scene.fog.near = C.d + 3; scene.fog.far = C.d + 60; secousse *= Math.exp(-dt * 9);
    const sx = Math.sin(t * 61) * secousse, sy = Math.cos(t * 73) * secousse; cam.position.set(C.x + sx, C.y + 2.6 + sy, C.d); cam.lookAt(C.x + sx * 0.6, C.y + sy, 0); sol.position.set(C.x * 0.5 - 9, 22, 17); sol.target.position.x = C.x * 0.5;
    R.render(scene, cam);
    // qualité automatique : plus de 24 ms par image pendant deux secondes → on allège d'un cran
    if (prechauffe > 0) prechauffe--; else if (dt < 0.25) { images.push(dt); if (images.length > 120) images.shift(); lent = dt > 0.024 ? lent + dt : Math.max(0, lent - dt * 0.7); if (auto && lent > 2 && qualite < 2) { lent = 0; regler(qualite + 1); prechauffe = 30; } }
  }
  function synchro(carte, liste, creer, placer) { const vus = new Set(); for (const p of liste) { vus.add(p.id); let o = carte.get(p.id); if (!o) { o = creer(p); carte.set(p.id, o); scene.add(o); } placer(o, p); } for (const [id, o] of carte) if (!vus.has(id)) { scene.remove(o); carte.delete(id); } }
  const v3 = new THREE.Vector3();
  function ecran(i, haut = 2.15) { const c = corps[i]; if (!c) return null; v3.set(c.px, c.py + haut, 0).project(cam); return { x: (v3.x + 1) / 2, y: (1 - v3.y) / 2, loin: C.d }; }
  return { preparer, dessiner, evenements, ecran, regler, vider, mot, celebrer(l) { gagnants = l; }, prechauffer: (ids) => ids.forEach((id) => id && precharger(id)), pret: () => corps.every((c) => c.corps.pret), get qualite() { return qualite; },
    stats: () => { const l = images.slice().sort((a, b) => a - b); return { appels: R.info.render.calls, triangles: R.info.render.triangles, qualite, image: l.length ? +(l[l.length >> 1] * 1000).toFixed(1) : null, p95: l.length ? +(l[Math.floor(l.length * 0.95)] * 1000).toFixed(1) : null }; }, scene, cam, C, corps: () => corps };
}
