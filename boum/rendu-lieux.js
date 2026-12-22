/* Villers Boum ! — ce que la mécanique de chaque lieu et les modes ajoutent à l'image. Ce module LIT l'état, il ne le modifie jamais.
     digue      grandes flèches au sol dès l'annonce, fanions tournés vers la prochaine rafale, traits de vent
     marché     tapis roulants à chevrons qui défilent
     falaises   flaques de boue ; l'ombre et la chute des rochers sont dessinées par rendu.js (mêmes alertes que la mort subite)
     casino     cercles lumineux par paire : même symbole, même couleur
     église     cloche qui se balance, pétales, dragées qui tombent sur leur ombre
     couronne   couronne posée (colonne de lumière) ou portée ; bulle du bouclier
   API : const l = creerLieu({ s, decor, monde, fx, calque, calquePersos }) → { maj(s, t, dt), evenement(e, t), couronne(x, y, z, posee, t), bulles(liste, t) } */
import * as THREE from "../kart/vendor/three.module.min.js";
import { canvasTex, peindre, fusion } from "./decors.js";
import { SOL, estTapis } from "./arenes.js";
import { R } from "./regles.js";

const ANGLE = [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2]; // rotation autour de y qui tourne « vers le haut de l'écran » dans la direction 1 à 4
const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
const PORTES = [["\u2665", "#ff8ad1"], ["\u2663", "#57e6c4"], ["\u2666", "#ffd257"], ["\u2660", "#8fb8ff"]];
const PASTEL = ["#ffffff", "#f9c6d6", "#bfe0f5", "#fbe7b0", "#cdebc9"];

function chevron(g, w, h, y, ep, couleur) { g.strokeStyle = couleur; g.lineWidth = ep; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(w * 0.27, y + h * 0.17); g.lineTo(w * 0.5, y - h * 0.05); g.lineTo(w * 0.73, y + h * 0.17); g.stroke(); }

export function creerLieu({ s, decor, monde, fx, calque, calquePersos }) {
  const { W, H } = s, plan = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), e3 = new THREE.Euler(), col = new THREE.Color();
  const ajoute = (o, ordre, c = calque) => { o.layers.set(c); if (ordre != null) o.renderOrder = ordre; o.frustumCulled = false; monde.add(o); return o; };
  const inst = (geo, mat, n, ordre, c) => { const o = ajoute(new THREE.InstancedMesh(geo, mat, Math.max(1, n)), ordre, c); o.count = 0; return o; };
  const poser = (o, n, x, y, z, ry, ex = 1, ey = 1, ez = 1) => o.setMatrixAt(n, m4.compose(v.set(x, y, z), q.setFromAxisAngle(Y, ry), sc.set(ex, ey, ez)));
  const majs = [], evs = {};
  let etat = s;

  /* ---- sols spéciaux : redessinés seulement quand une case tombe ---- */
  let solSale = true; evs.chute = evs.porteFermee = () => { solSale = true; };
  if (s.lieu === "marche") {
    const tex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = "#56616e"; g.fillRect(0, 0, w, h); g.fillStyle = "#4b5561"; for (let k = 0; k < 4; k++) g.fillRect(0, k * 32, w, 15);
      chevron(g, w, h, 64, 15, "#ffd76a"); g.fillStyle = "#c9a071"; g.fillRect(0, 0, 11, h); g.fillRect(w - 11, 0, 11, h); g.fillStyle = "#8f6a42"; g.fillRect(9, 0, 3, h); g.fillRect(w - 12, 0, 3, h);
    }, [1, 1]);
    const o = inst(plan(), new THREE.MeshLambertMaterial({ map: tex }), W * H, 1); o.receiveShadow = true;
    majs.push((t) => { tex.offset.y = -(t * R.TAPIS_VITESSE) % 1; if (solSale) { let n = 0; for (let i = 0; i < W * H; i++) if (estTapis(etat.sol[i])) poser(o, n++, i % W + 0.5, 0.01, Math.floor(i / W) + 0.5, ANGLE[etat.sol[i]]); o.count = n; o.instanceMatrix.needsUpdate = true; } });
  }
  if (s.lieu === "falaises") {
    const tex = canvasTex(256, 256, (g, w) => {
      const tache = (r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k * Math.PI / 20, d = r * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5)); g.lineTo(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d); } g.fill(); };
      tache(116, "rgba(92,66,42,.45)"); tache(106, "#76532f"); tache(88, "#85603a");
      g.strokeStyle = "rgba(255,236,200,.5)"; g.lineWidth = 8; g.lineCap = "round"; for (const [x, y, r] of [[96, 100, 26], [152, 150, 20], [150, 86, 12]]) { g.beginPath(); g.arc(x, y, r, 3.5, 5.3); g.stroke(); }
    });
    const o = inst(plan(), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }), W * H, 1); o.receiveShadow = true;
    majs.push(() => { if (solSale) { let n = 0; for (let i = 0; i < W * H; i++) if (etat.sol[i] === SOL.BOUE) poser(o, n++, i % W + 0.5, 0.008, Math.floor(i / W) + 0.5, i * 1.7, 1.42, 1, 1.42); o.count = n; o.instanceMatrix.needsUpdate = true; } });
    // de petits cailloux dégringolent de la falaise quand un éboulis s'annonce
    evs.alerteEboulis = (e) => { for (let k = 0; k < 6; k++) fx.debris(e.x + 0.5 + (Math.random() - 0.5) * 3, -1, ["#b7a787", "#cdbf9f"], 1, 1.8); };
  }
  if (s.lieu === "casino") {
    const portes = s.portes.map(([a, b], k) => {
      const [signe, c] = PORTES[k % 4], tex = canvasTex(256, 256, (g) => {
        const gr = g.createRadialGradient(128, 128, 20, 128, 128, 122); gr.addColorStop(0, "#141a38"); gr.addColorStop(1, c); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill();
        g.lineWidth = 12; g.strokeStyle = "#fff"; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
        g.font = "190px 'Segoe UI Symbol', 'DejaVu Sans', Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 16; g.lineJoin = "round"; g.strokeStyle = "#141a38"; g.strokeText(signe + "\uFE0E", 128, 134); g.fillStyle = "#fff"; g.fillText(signe + "\uFE0E", 128, 134);
      });
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), lueur = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      return [a, b].map((i) => { const x = i % W + 0.5, z = Math.floor(i / W) + 0.5, d = ajoute(new THREE.Mesh(plan(), mat), 1), r = ajoute(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.44, 0.7, 24, 1, true), lueur), 7); d.position.set(x, 0.012, z); r.position.set(x, 0.35, z); return { i, d, r }; });
    }).flat();
    majs.push((t) => { for (const p of portes) { const ouvert = etat.sol[p.i] === SOL.TELE; p.d.visible = p.r.visible = ouvert; const k = 1 + 0.05 * Math.sin(t * 4 + p.i); p.d.scale.set(0.98 * k, 1, 0.98 * k); p.r.scale.set(1, 0.8 + 0.25 * Math.sin(t * 3 + p.i), 1); } });
    evs.teleporte = (e, t, infos) => { const c = infos[e.qui] ? infos[e.qui].couleur : "#fff"; for (const [x, z] of [[e.x0, e.y0], [e.x, e.y]]) for (let k = 0; k < 22; k++) { const a = k * 0.571; fx.emettre({ x: x + 0.5 + Math.cos(a) * 0.42, y: 0.1 + k * 0.05, z: z + 0.5 + Math.sin(a) * 0.42, vy: 2.4, vie: 0.55, t0: 0.2, t1: 0.03, c0: "#ffffff", c1: c, a0: 0, e0: 1.4 }); } };
  }

  /* ---- digue : flèches, fanions, traits de vent ---- */
  if (s.vent) {
    const tex = canvasTex(128, 128, (g, w, h) => { chevron(g, w, h, 58, 30, "rgba(20,70,120,.85)"); chevron(g, w, h, 58, 18, "#ffffff"); });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), fl = inst(plan(), mat, 400, 2);
    const drapeau = new THREE.BufferGeometry(); drapeau.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.16, 0, 0, -0.16, 0, 0, 0, -0.62], 3)); drapeau.computeVertexNormals(); // pointe vers -z
    const mf = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide }), mm = new THREE.MeshLambertMaterial({ color: "#f3efe4" }), places = [];
    for (let x = 1; x < W; x += 3) places.push([x, 0.35, 1.25]); for (let z = 3; z < H; z += 4) places.push([0.5, z, 1.2], [W - 0.5, z, 1.2]);
    const df = inst(drapeau, mf, places.length, null), mats = inst(new THREE.CylinderGeometry(0.03, 0.04, 1, 6).translate(0, 0.5, 0), mm, places.length); mats.castShadow = true;
    places.forEach(([x, z, h], k) => { poser(mats, k, x, 0, z, 0, 1, h, 1); df.setColorAt(k, col.set(k % 2 ? "#ffb23e" : "#3f8fd0")); }); mats.count = df.count = places.length;
    const traits = inst(plan(), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, depthWrite: false }), 60, 31), TR = Array.from({ length: 60 }, () => [Math.random(), Math.random(), 0.5 + Math.random()]);
    let dirSouffle = 1, angle = ANGLE[s.vent.dir] || 0, opacite = 0;
    majs.push((t, dt) => {
      const w = etat.vent, alerte = w.annonce && etat.phase === "jeu", dir = w.souffle > 0 ? dirSouffle : w.dir, but = ANGLE[dir] || 0, d = ((but - angle + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; angle += d * Math.min(1, dt * 5);
      const force = w.souffle > 0 ? 1 : alerte ? 0.6 : 0.18;
      places.forEach(([x, z, h], k) => { m4.compose(v.set(x, h - 0.17, z), q.setFromEuler(e3.set(-0.55 * (1 - force), angle + Math.sin(t * (6 + 20 * force) + k) * (0.35 - 0.2 * force), 0, "YXZ")), sc.setScalar(1)); df.setMatrixAt(k, m4); }); df.instanceMatrix.needsUpdate = true;
      opacite += ((alerte || w.souffle > 0 ? 1 : 0) - opacite) * Math.min(1, dt * 9); mat.opacity = opacite * (0.72 + 0.22 * Math.sin(t * 9)); let n = 0;
      if (opacite > 0.02) { const [dx, dy] = DIRS[dir], av = (t * (w.souffle > 0 ? 7 : 1.6)) % 3; for (let y = 0; y < H + 3 && n < 400; y += 3) for (let x = 0; x < W + 3 && n < 400; x += 3) { const X = 1.5 + x + dx * av - (dx > 0 ? 3 : 0), Z = 1.5 + y + dy * av - (dy > 0 ? 3 : 0); if (X > 1 && Z > 1 && X < W - 1 && Z < H - 1) poser(fl, n++, X, 0.05, Z, ANGLE[dir], 1.25, 1, 1.25); } }
      fl.count = n; fl.instanceMatrix.needsUpdate = true;
      n = 0; if (w.souffle > 0) { const u = 1 - w.souffle / R.VENT_DUREE, [dx, dy] = DIRS[dirSouffle]; for (const [a, b, k] of TR) { const p = ((a + u * 1.3 * k) % 1.2) - 0.1; const X = dx ? (dx > 0 ? p : 1 - p) * W : b * W, Z = dy ? (dy > 0 ? p : 1 - p) * H : b * H; poser(traits, n++, X, 1.1 + k * 0.6, Z, ANGLE[dirSouffle], 0.05, 1, 2.6 * k); } }
      traits.count = n; traits.instanceMatrix.needsUpdate = true;
    });
    evs.rafale = (e) => { dirSouffle = e.dir; const [dx, dy] = DIRS[e.dir]; for (let k = 0; k < 90; k++) fx.emettre({ x: Math.random() * W, y: 0.2 + Math.random(), z: Math.random() * H, vx: dx * (7 + Math.random() * 5), vy: 0.4, vz: dy * (7 + Math.random() * 5), vie: 0.7, t0: 0.16, t1: 0.4, c0: "#ffffff", c1: "#f1e2bd", a0: 0.75, a1: 0, frein: 1 }); fx.secousse(0.25); };
  }

  /* ---- église : cloche, pétales, dragées ---- */
  if (s.cloche) {
    let elan = 0, reste = 0;
    const dr = inst(fusion([[-0.12, 0, 0.05], [0.13, 0, 0.02], [0, 0.13, 0]].map(([x, y, z], k) => peindre(new THREE.SphereGeometry(0.17, 10, 7).scale(1.15, 0.8, 0.85), ["#ffffff", "#f7f0f2", "#ffffff"][k]).translate(x, y, z)).concat(peindre(new THREE.ConeGeometry(0.24, 0.3, 8, 1, true), "#ffffff").translate(0, 0.36, 0))), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#443a40" }), 40, null);
    const cible = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60); gr.addColorStop(0, "rgba(60,40,70,.55)"); gr.addColorStop(1, "rgba(60,40,70,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.lineWidth = 9; g.setLineDash([16, 11]); g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = "#e07a9a"; g.stroke(); });
    const oc = inst(plan(), new THREE.MeshBasicMaterial({ map: cible, transparent: true, depthWrite: false }), 40, 3);
    majs.push((t, dt) => {
      if (etat.cloche.annonce && etat.phase === "jeu") elan = Math.max(elan, 0.35); elan = Math.max(0, elan - dt * 0.28); if (decor.cloche) decor.cloche.rotation.z = Math.sin(t * 7.5) * elan * 0.9;
      for (reste += dt * 7; reste > 1; reste--) fx.emettre({ x: Math.random() * W, y: 4.2, z: Math.random() * H, vx: 0.5 + Math.random() * 0.4, vy: -0.6, vz: 0.25, vie: 4.4, t0: 0.15, t1: 0.13, c0: ["#ffffff", "#f7b9cb", "#fde4ea"][Math.floor(Math.random() * 3)], a0: 0.95, a1: 0.9, grav: 0.12 });
      let n = 0; for (const d of etat.dragees) { if (n >= 40) break; const u = d.t / d.duree, x = d.x + 0.5, z = d.y + 0.5, k = 1.15 - 0.45 * u; poser(oc, n, x, 0.03, z, t, k, 1, k); m4.compose(v.set(x + Math.sin(t * 5 + n) * 0.25 * u, 0.25 + 7.5 * u, z), q.setFromEuler(e3.set(Math.sin(t * 4 + n) * 0.3, t * 3, 0)), sc.setScalar(1.25)); dr.setMatrixAt(n, m4); dr.setColorAt(n++, col.set(PASTEL[(d.x + d.y) % 5])); }
      for (const o of [dr, oc]) { o.count = n; o.instanceMatrix.needsUpdate = true; } if (dr.instanceColor) dr.instanceColor.needsUpdate = true;
    });
    evs.cloche = () => { elan = 1; const [x, y, z] = decor.cloche ? decor.cloche.position.toArray() : [W / 2, 1.7, -1]; for (let k = 0; k < 40; k++) { const a = k * 0.157; fx.emettre({ x, y: y - 0.4, z: z + 0.3, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, vie: 0.8, t0: 0.18, t1: 0.05, c0: "#fff6c8", c1: "#ffc94a", a0: 0, e0: 1.2, frein: 1.5 }); } fx.confettis(W / 2, 2.4, 1, 30, PASTEL); };
    evs.dragee = (e) => { fx.confettis(e.x + 0.5, 0.4, e.y + 0.5, 9, PASTEL); fx.poussiere(e.x + 0.5, e.y + 0.5, 6, "#ffffff", 0.2); };
  }

  /* ---- couronne et bouclier ---- */
  const or = (x, y, z, r, c) => peindre(new THREE.SphereGeometry(r, 7, 5), c).translate(x, y, z), pointes = [];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; pointes.push(peindre(new THREE.ConeGeometry(0.12, 0.3, 4), "#ffc928").translate(Math.cos(a) * 0.31, 0.32, Math.sin(a) * 0.31), or(Math.cos(a) * 0.31, 0.49, Math.sin(a) * 0.31, 0.06, "#fff3b8"), or(Math.cos(a + 0.52) * 0.37, 0.1, Math.sin(a + 0.52) * 0.37, 0.055, k % 2 ? "#4aa8ff" : "#ff7ab8")); }
  const cour = ajoute(new THREE.Mesh(fusion([peindre(new THREE.CylinderGeometry(0.37, 0.33, 0.2, 14, 1, true), "#ffb800").translate(0, 0.1, 0), ...pointes]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#7a4a00", transparent: true })), 45, calquePersos);
  const colonne = ajoute(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 2.4, 20, 1, true).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ color: "#ffdb63", transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), 7, calquePersos);
  cour.visible = colonne.visible = false;
  const bulle = inst(new THREE.SphereGeometry(0.72, 16, 12), new THREE.MeshLambertMaterial({ color: "#7fe8d0", emissive: "#2aa88c", transparent: true, opacity: 0.32, depthWrite: false }), 40, 8, calquePersos);

  return {
    maj(etatNeuf, t, dt) { etat = etatNeuf; for (const f of majs) f(t, dt); solSale = false; if (!etat.couronne) cour.visible = colonne.visible = false; },
    evenement(e, t, infos) { if (evs[e.type]) evs[e.type](e, t, infos); },
    couronne(x, y, z, posee, t) { cour.visible = true; colonne.visible = posee; cour.position.set(x, y + (posee ? 0.45 + 0.1 * Math.sin(t * 3) : 0), z); cour.rotation.y = t * (posee ? 1.6 : 0.8); cour.scale.setScalar(posee ? 1.35 : 1.05); colonne.position.set(x, 0, z); colonne.material.opacity = 0.24 + 0.1 * Math.sin(t * 5); },
    bulles(liste, t) { liste.slice(0, 40).forEach(([x, z], k) => poser(bulle, k, x, 0.9, z, 0, 1 + 0.03 * Math.sin(t * 6 + k), 1.45, 1 + 0.03 * Math.sin(t * 6 + k))); bulle.count = Math.min(40, liste.length); bulle.instanceMatrix.needsUpdate = true; }
  };
}
