/* Villers Boum ! — rendu Three.js (version socle : formes simples, à embellir par l'agent graphismes).
   Règle d'or : ce module LIT l'état de la simulation et ne le modifie jamais.
   API : const r = creerRendu(canvas);
         r.nouvelleManche(etat, infos)        infos[i] = { nom, couleur, forme, numero, char }
         r.dessiner(etat, prec, alpha, dt)    prec[i] = [x, y] avant le dernier pas (interpolation)
         r.evenements(evts)                   réagit aux événements de la simulation (tremblement…)
         r.ouSuisJe(i)                        fait clignoter le joueur i
         r.ecran(x, y) → [px, py]             position à l'écran d'un point de l'arène (pour l'interface) */
import * as THREE from "../kart/vendor/three.module.min.js";
import { MUR, BLOC, SORTES_BONUS } from "./arenes.js";
import { R } from "./regles.js";

const COUL_BONUS = { portee: "#ff6b35", bombe: "#222831", vitesse: "#4cc9f0", pied: "#8d6e63", gant: "#f1faee", bouclier: "#90e0ef", crane: "#9d4edd", telecommande: "#e63946" };

function portrait(char) {
  const tex = new THREE.TextureLoader().load("../kart/persos/" + char + ".webp");
  tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function pastille(texte, couleur) { // numéro dans une pastille de couleur
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = couleur; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = "#111"; g.stroke();
  g.fillStyle = "#111"; g.font = "bold 72px Nunito, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(texte, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function creerRendu(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#7ec8e3");
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.5, 400);
  scene.add(new THREE.HemisphereLight("#fffaf0", "#8a7a5a", 1.6));
  const soleil = new THREE.DirectionalLight("#fff3d6", 1.6); soleil.position.set(-0.4, 1, 0.6); scene.add(soleil);

  let monde = null, s0 = null, infos = [], persos = [], W = 1, H = 1;
  let trauma = 0, centre = new THREE.Vector3(), camBase = new THREE.Vector3(), flashJ = new Map(), t = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  let iMur, iBloc, iBombe, iFlamme, iBonus;

  function cadrer() { // recule la caméra jusqu'à ce que toute l'arène tienne dans la zone centrale de l'écran
    const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const incl = THREE.MathUtils.degToRad(58), coins = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    centre.set(W / 2, 0, H / 2 + 0.3);
    let d = 10;
    for (let k = 0; k < 200; k++) {
      camBase.set(centre.x, Math.sin(incl) * d, centre.z + Math.cos(incl) * d);
      camera.position.copy(camBase); camera.lookAt(centre); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const ok = coins.every((c) => { const p = c.clone().project(camera); return Math.abs(p.x) < 0.76 && p.y < 0.82 && p.y > -0.92; });
      if (ok) break; d *= 1.04;
    }
  }
  addEventListener("resize", () => { if (monde) cadrer(); });

  function nouvelleManche(s, inf) {
    if (monde) { scene.remove(monde); monde.traverse((o) => { o.geometry && o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map && m.map.dispose(); m.dispose(); }); }); }
    monde = new THREE.Group(); scene.add(monde); s0 = s; infos = inf; W = s.W; H = s.H; flashJ.clear();
    const n = W * H;
    // sol
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ color: "#f2dfae" }));
    sol.rotation.x = -Math.PI / 2; sol.position.set(W / 2, 0, H / 2); monde.add(sol);
    const damier = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ color: "#e8d29a" }), n); let nd = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x + y) % 2) { m4.makeRotationX(-Math.PI / 2).setPosition(x + 0.5, 0.005, y + 0.5); damier.setMatrixAt(nd++, m4); }
    damier.count = nd; monde.add(damier);
    // murs et piliers
    iMur = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: "#5c677d" }), n); let nm = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.cases[y * W + x] === MUR) {
      const bord = x === 0 || y === 0 || x === W - 1 || y === H - 1, hm = y === H - 1 ? 0.35 : bord ? 0.7 : 1; // bord avant bas : ne cache pas les joueurs
      m4.compose(v.set(x + 0.5, hm / 2, y + 0.5), q.identity(), sc.set(1, hm, 1)); iMur.setMatrixAt(nm++, m4); }
    iMur.count = nm; monde.add(iMur);
    iBloc = new THREE.InstancedMesh(new THREE.BoxGeometry(0.88, 0.8, 0.88), new THREE.MeshLambertMaterial({ color: "#d4a373" }), n); monde.add(iBloc);
    iBombe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 18, 12), new THREE.MeshLambertMaterial({ color: "#ffffff" }), 400); monde.add(iBombe);
    iFlamme = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 0.5, 0.96), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 }), n); monde.add(iFlamme);
    iBonus = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#333" }), n); monde.add(iBonus);
    // joueurs : corps coloré, anneau au sol, portrait et numéro au-dessus
    persos = s.joueurs.map((p, i) => {
      const info = infos[i] || { couleur: "#fff", numero: i + 1 };
      const g = new THREE.Group();
      const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.55, 16), new THREE.MeshLambertMaterial({ color: info.couleur }));
      corps.position.y = 0.3; g.add(corps);
      const tete = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshLambertMaterial({ color: "#ffe0c2" }));
      tete.position.y = 0.72; g.add(tete);
      const anneau = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 32), new THREE.MeshBasicMaterial({ color: info.couleur }));
      anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.02; g.add(anneau);
      const photo = new THREE.Sprite(new THREE.SpriteMaterial({ map: info.char ? portrait(info.char) : pastille(String(info.numero), info.couleur), depthTest: false }));
      photo.scale.set(0.62, 0.62, 1); photo.position.y = 1.35; photo.renderOrder = 10; g.add(photo);
      const num = new THREE.Sprite(new THREE.SpriteMaterial({ map: pastille(String(info.numero), info.couleur), depthTest: false }));
      num.scale.set(0.3, 0.3, 1); num.position.set(0.3, 1.12, 0); num.renderOrder = 11; g.add(num);
      monde.add(g);
      return { g, corps, anneau };
    });
    cadrer();
  }

  function dessiner(s, prec, alpha, dt) {
    if (!monde) return;
    t += dt;
    // blocs (ceux qui brûlent rétrécissent)
    let nb = 0;
    for (let i = 0; i < W * H; i++) if (s.cases[i] === BLOC) {
      const k = s.brule[i] > 0 ? s.brule[i] / R.FLAMME : 1;
      m4.compose(v.set(i % W + 0.5, 0.4 * k, Math.floor(i / W) + 0.5), q.identity(), sc.set(k, k, k)); iBloc.setMatrixAt(nb++, m4);
    }
    iBloc.count = nb; iBloc.instanceMatrix.needsUpdate = true;
    // bombes : pulsation qui accélère avant l'explosion
    let no = 0;
    for (const b of s.bombes) {
      const urg = 1 - Math.max(0, b.meche) / R.MECHE, puls = 1 + 0.12 * Math.sin(t * (8 + 30 * urg * urg));
      m4.compose(v.set(b.x + 0.5, 0.36, b.y + 0.5), q.identity(), sc.setScalar(puls)); iBombe.setMatrixAt(no, m4);
      const flash = b.meche < 0.5 && Math.floor(t * 16) % 2;
      iBombe.setColorAt(no++, col.set(flash ? "#ffffff" : "#1d1d1d").lerp(new THREE.Color((infos[b.par] || {}).couleur || "#fff"), flash ? 0 : 0.25));
    }
    iBombe.count = no; iBombe.instanceMatrix.needsUpdate = true; if (iBombe.instanceColor) iBombe.instanceColor.needsUpdate = true;
    // flammes et bonus
    let nf = 0, nbo = 0;
    for (let i = 0; i < W * H; i++) {
      const x = i % W + 0.5, z = Math.floor(i / W) + 0.5;
      if (s.flamme[i] > 0) {
        const k = s.flamme[i] / R.FLAMME;
        m4.compose(v.set(x, 0.25, z), q.identity(), sc.set(0.6 + 0.4 * k, 0.4 + 0.8 * k, 0.6 + 0.4 * k)); iFlamme.setMatrixAt(nf, m4);
        iFlamme.setColorAt(nf++, col.setHSL(0.02 + 0.12 * k, 1, 0.55));
      }
      if (s.bonus[i] >= 0) {
        m4.compose(v.set(x, 0.35 + 0.08 * Math.sin(t * 3 + i), z), q.setFromAxisAngle(sc.set(0, 1, 0), t * 2 + i), sc.setScalar(1)); iBonus.setMatrixAt(nbo, m4);
        iBonus.setColorAt(nbo++, col.set(COUL_BONUS[SORTES_BONUS[s.bonus[i]]] || "#fff"));
      }
    }
    iFlamme.count = nf; iFlamme.instanceMatrix.needsUpdate = true; if (iFlamme.instanceColor) iFlamme.instanceColor.needsUpdate = true;
    iBonus.count = nbo; iBonus.instanceMatrix.needsUpdate = true; if (iBonus.instanceColor) iBonus.instanceColor.needsUpdate = true;
    // joueurs (position interpolée entre les deux derniers pas de simulation)
    s.joueurs.forEach((p, i) => {
      const P = persos[i]; if (!P) return;
      const a = prec[i] || [p.x, p.y];
      P.g.position.set(a[0] + (p.x - a[0]) * alpha, 0, a[1] + (p.y - a[1]) * alpha);
      P.g.visible = p.vivant && !(p.invincible > 0 && Math.floor(t * 12) % 2);
      const f = flashJ.get(i);
      if (f > 0) { flashJ.set(i, f - dt); P.anneau.scale.setScalar(1 + 0.8 * Math.abs(Math.sin(t * 10))); } else P.anneau.scale.setScalar(1);
    });
    // tremblement d'écran
    trauma = Math.max(0, trauma - dt * 1.8);
    const amp = Math.min(0.15, trauma * trauma * 0.15);
    camera.position.set(camBase.x + (Math.random() - 0.5) * 2 * amp, camBase.y, camBase.z + (Math.random() - 0.5) * 2 * amp);
    renderer.render(scene, camera);
  }

  function evenements(evts) {
    for (const e of evts) {
      if (e.type === "explosion") trauma = Math.min(1, trauma + 0.2);
      else if (e.type === "mort") trauma = Math.min(1, trauma + 0.4);
    }
  }
  function ouSuisJe(i, duree = 1.2) { flashJ.set(i, duree); }
  function ecran(x, y) { v.set(x, 0, y).project(camera); const r = renderer.domElement.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; }
  return { nouvelleManche, dessiner, evenements, ouSuisJe, ecran, renderer };
}
