/* Le tennis de la rue des Tennis — image 3D : le court à sa vraie place, les vraies maisons autour, un goéland pour arbitre. */
import { THREE, creerVue, toile } from "../commun/plein-air/vue.js";
import { creerAmi, etiquette, plier } from "../commun/plein-air/ami.js";
import { p, fondre, boite, cyl, bille, tore, MAT, mouetteCorps } from "../creperie/objets.js";
import { quartier } from "../villers/quartier.js";
import { TENNIS } from "../villers/plan.js";
import { COURT, DT, SOMMET } from "./regles.js";
const DEF = { id: "tennis", sky: ["#4ea6ee", "#cfeaff"], fog: "#d9ecf5", brume: [70, 210], horizon: [0, "#6f9f5c", "#a7c9a6", 0.07], lumiere: { dir: [0.42, 0.62, 0.36], soleil: "#fff0d2", force: 2.5, ciel: "#dcecff", sol: "#c99a6a", fond: 1.6, nuages: 0.5 }, ombre: { x: 0, z: 0, r: 21 } };
const V = new THREE.Vector3(), HAUT = 1.95;

function lignes() { // 17,4 × 35 m de terre battue, 60 px par mètre
  const e = 58, L = TENNIS.l, P = TENNIS.p; return toile(Math.round(L * e), Math.round(P * e), (c, w, h) => {
    c.fillStyle = "#c8693d"; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? "#d67a4a22" : "#a9522b1c"; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 60, 4 + Math.random() * 16, Math.random() * 0.5, 0, 7); c.fill(); }
    c.fillStyle = "#d1734499"; c.fillRect((L / 2 - COURT.L) * e, (P / 2 - COURT.p) * e, COURT.L * 2 * e, COURT.p * 2 * e); c.strokeStyle = "#fffaf0"; c.lineWidth = 0.09 * e; const X = (x) => (x + L / 2) * e, Z = (z) => (z + P / 2) * e, t = (a, b, d, f) => { c.beginPath(); c.moveTo(X(a), Z(b)); c.lineTo(X(d), Z(f)); c.stroke(); };
    c.lineCap = "square"; for (const s of [-1, 1]) { t(-COURT.L, s * COURT.p, COURT.L, s * COURT.p); t(s * COURT.L, -COURT.p, s * COURT.L, COURT.p); t(s * COURT.l, -COURT.p, s * COURT.l, COURT.p); t(-COURT.l, s * COURT.service, COURT.l, s * COURT.service); t(0, s * COURT.p, 0, s * (COURT.p - 0.25)); } t(0, -COURT.service, 0, COURT.service);
  });
}
const raquette = (c) => { const g = fondre([p(cyl(0.022, 0.026, 0.3, 8), "#2b2f38"), p(cyl(0.012, 0.016, 0.2, 6), c, 0.03, 0.28, 0, { rz: -0.16 }), p(cyl(0.012, 0.016, 0.2, 6), c, -0.03, 0.28, 0, { rz: 0.16 }), p(tore(0.165, 0.018, 22), c, 0, 0.64, 0, { rx: Math.PI / 2, s: [1, 1, 1.22] }), ...[-2, -1, 0, 1, 2].flatMap((k) => [p(new THREE.BoxGeometry(0.006, 0.36 - Math.abs(k) * 0.05, 0.004), "#fdfbf2", k * 0.055, 0.64, 0), p(new THREE.BoxGeometry(0.31 - Math.abs(k) * 0.04, 0.006, 0.004), "#fdfbf2", 0, 0.64 + k * 0.068, 0)])]); return g.rotateX(Math.PI); };
const chaise = () => fondre([...[[-0.32, -0.3], [0.32, -0.3], [-0.32, 0.3], [0.32, 0.3]].map(([x, z]) => p(cyl(0.035, 0.045, 1.75, 8), "#f7f4ea", x * 1.15, 0, z * 1.15, { rx: -z * 0.18, rz: x * 0.18 })), ...[0.4, 0.8, 1.2].map((y) => p(boite(0.62, 0.05, 0.07, 0.01), "#f7f4ea", 0, y, 0.36)), p(boite(0.72, 0.07, 0.66, 0.02), "#2f6f8f", 0, 1.72, 0), p(boite(0.72, 0.55, 0.06, 0.02), "#2f6f8f", 0, 1.8, -0.3), p(cyl(0.03, 0.03, 1.5, 6), "#f7f4ea", 0.4, 1.75, -0.3), p(new THREE.ConeGeometry(0.85, 0.34, 12), "#e4572e", 0.1, 3.35, -0.05)]);

export function creerScene(canvas) {
  const W = creerVue(canvas, DEF), { monde } = W, camera = new THREE.PerspectiveCamera(32.5, 16 / 9, 0.3, 320); let A = [], E0 = null, t = 0, vedette = null, secousse = 0; const pos = new THREE.Vector3(26, 15, 30), regard = new THREE.Vector3(0, 0, 0);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(TENNIS.l, TENNIS.p).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: lignes() })); sol.position.y = 0.05; sol.receiveShadow = true; monde.add(sol);
  // le filet
  const maille = toile(512, 64, (c) => { c.strokeStyle = "#1d2a30"; c.lineWidth = 2.4; for (let x = 0; x <= 512; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 64); c.stroke(); } for (let y = 0; y <= 64; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); } }), fg = new THREE.PlaneGeometry(12.8, 1, 48, 1), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) > 0 ? 0.93 + 0.14 * (fp.getX(i) / 6.4) ** 2 : 0.05); maille.wrapS = THREE.RepeatWrapping; maille.repeat.set(1, 1);
  const filet = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: maille, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })), bande = new THREE.Mesh(fondre([...Array.from({ length: 24 }, (_, i) => { const x = -6.4 + (i + 0.5) * 12.8 / 24; return p(new THREE.BoxGeometry(0.54, 0.075, 0.035), "#ffffff", x, 0.95 + 0.14 * (x / 6.4) ** 2, 0); }), p(new THREE.BoxGeometry(0.05, 0.92, 0.03), "#ffffff", 0, 0.5, 0), p(cyl(0.055, 0.055, 1.16, 10), "#2f6b4a", -6.45, 0, 0), p(cyl(0.055, 0.055, 1.16, 10), "#2f6b4a", 6.45, 0, 0)]), MAT); bande.castShadow = true; monde.add(filet, bande);
  // l'arbitre, un goéland, sur sa chaise ; deux bancs et des serviettes
  const siege = new THREE.Mesh(chaise(), MAT); siege.position.set(7.55, 0.05, 0); siege.rotation.y = -Math.PI / 2; siege.castShadow = true; const oiseau = new THREE.Mesh(mouetteCorps(), MAT); oiseau.position.set(7.5, 1.84, 0); oiseau.scale.setScalar(1.25); oiseau.castShadow = true; monde.add(siege, oiseau);
  const bancs = new THREE.Mesh(fondre([-6.6, 5.4].flatMap((z) => [p(boite(0.5, 0.08, 2.6, 0.02), "#2f6f8f", -7.7, 0.45, z), p(boite(0.08, 0.45, 0.1, 0.02), "#f7f4ea", -7.7, 0.02, z - 1.1), p(boite(0.08, 0.45, 0.1, 0.02), "#f7f4ea", -7.7, 0.02, z + 1.1), p(boite(0.44, 0.09, 0.7, 0.03), z < 0 ? "#ffd23f" : "#ff7b54", -7.7, 0.54, z + 0.5)])), MAT); bancs.castShadow = true; monde.add(bancs);
  // la balle, son ombre, sa traînée, l'endroit où frapper
  const balle = new THREE.Mesh(bille(0.13, 16, 12), new THREE.MeshLambertMaterial({ color: "#dcf23c", emissive: "#6d7a12" })), tache = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3a1a0c", transparent: true, opacity: 0.45, depthWrite: false })); balle.castShadow = false; monde.add(balle, tache);
  const NT = 16, tg = new THREE.BufferGeometry(), tp = new Float32Array(NT * 6), ti = [], ta = new Float32Array(NT * 2 * 4); for (let i = 0; i < NT - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); for (let i = 0; i < NT * 2; i++) ta.set([1, 0.98, 0.72, 0.5 * (1 - Math.floor(i / 2) / (NT - 1)) ** 1.4], i * 4); tg.setAttribute("position", new THREE.BufferAttribute(tp, 3)); tg.setAttribute("color", new THREE.BufferAttribute(ta, 4)); tg.setIndex(ti); const trace = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); trace.frustumCulled = false; monde.add(trace); const passe = [];
  const anneau = (r, e, c, o = 0.95) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - e, r, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 110; m.visible = false; monde.add(m); return m; };
  const fixe = anneau(0.42, 0.07, "#ffffff"), serre = anneau(1, 0.1, "#ffd23f"), chute = anneau(0.42, 0.09, "#fff3b0", 0.8), pieds = []; chute.rotation.x = -Math.PI / 2; const marques = [];
  const pret = quartier({ x: TENNIS.x, z: TENNIS.z, ry: TENNIS.ry, r: 78, clotures: (q) => q[4] !== 7, objets: (o) => !(o.id === "parasol" || o.id === "banc") && !dansCourt(o.x, o.z) }).then((q) => { q.g.position.y = 0; monde.add(q.g); });
  function dansCourt(x, z) { const C = Math.cos(TENNIS.ry), S = Math.sin(TENNIS.ry), dx = x - TENNIS.x, dz = z - TENNIS.z, u = dx * C - dz * S, v = dx * S + dz * C; return Math.abs(u) < 9.6 && v > -18.5 && v < 34; } // la caméra passe derrière la ligne de fond : rien devant elle
  function geste(f) { // les bras, le buste et la raquette, selon le coup
    const k = f.tGeste, G = f.geste; return (r) => {
      const a = r.arms[1], g = r.arms[0], c = (x) => Math.min(1, Math.max(0, x)), u = c(k / 0.2), fin = 1 - c((k - 0.34) / 0.25); if (!G || (fin <= 0 && G !== 5 && G !== 6)) { plier(a.sh, -a.sd * 0.55, 0, 0.55, 0.35); plier(a.el, 0, 0, 0.95, 0.35); plier(g.sh, -g.sd * 0.2, 0, 0.7, 0.3); plier(g.el, 0, 0, 1.0, 0.3); return; }
      const w = G === 5 || G === 6 ? c(k / 0.12) : fin;
      if (G === 1 || G === 4) { plier(a.sh, -a.sd * (1.05 - 0.7 * u), 0, -1.1 + 2.7 * u, w); plier(a.el, 0, 0, 0.25 + 0.7 * u, w); plier(r.torso, null, 0.75 - 1.5 * u, null, w); }
      else if (G === 2) { plier(a.sh, a.sd * (0.75 - 1.75 * u), 0, 1.15 + 0.35 * u, w); plier(a.el, 0, 0, 0.9 - 0.7 * u, w); plier(r.torso, null, -0.8 + 1.35 * u, null, w); }
      else if (G === 3 || G === 7) { plier(a.sh, -a.sd * 0.2, 0, 3.3 - 2.7 * u, w); plier(a.el, 0, 0, 1.1 - 0.9 * u, w); plier(r.torso, null, 0.4 - 0.7 * u, -0.45 * u + 0.12, w); }
      else if (G === 5) { plier(a.sh, -a.sd * 1.0, 0, -1.0, w); plier(a.el, 0, 0, 0.3, w); plier(r.torso, null, 0.7, null, w); }
      else if (G === 6) { const m = c(k / SOMMET); plier(g.sh, -g.sd * 0.15, 0, 0.6 + 2.4 * m, w); plier(g.el, 0, 0, 0.1, w); plier(a.sh, -a.sd * 0.5, 0, 0.4 + 2.6 * m, w); plier(a.el, 0, 0, 1.6 * m, w); plier(r.torso, null, 0.35, 0.14 * m, w); }
    }; }
  const gagne = new Set(); let finGagne = 0;
  return {
    async personnages(J) {
      A.forEach((a) => { a.jeter(); a.nom.jeter(); a.rond.removeFromParent(); }); A = J.map((j) => { const a = creerAmi(j, { taille: HAUT, niveau: J.length > 4 ? 1 : 0 }); const rq = new THREE.Mesh(raquette(j.couleur), MAT); rq.rotation.z = 0.75; rq.position.y = -0.05; rq.scale.setScalar(1.5); rq.castShadow = true; a.main.add(rq); a.nom = etiquette(j, 32.5); monde.add(a.g, a.nom); a.rond = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: j.couleur, transparent: true, opacity: 0.85, depthWrite: false })); monde.add(a.rond); return a; });
      await Promise.all([pret, ...A.map((a) => a.pret)]);
    },
    monter(E, J) { E0 = E; passe.length = 0; gagne.clear(); vedette = null; pos.set(24, 15, 30); regard.set(0, 0, 0); this.J = J; },
    evenement(e) {
      if (e.t === "frappe") { const c = e.q === 3 ? "#fff27a" : "#ffffff"; for (let i = 0; i < (e.q === 3 ? 16 : 6); i++) W.eclats.ajouter(e.x, e.y, e.z, c, (Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5, 0.35, e.q === 3 ? 0.5 : 0.3, 1, 0.4); if (e.genre === "smash") secousse = 0.25; }
      if (e.t === "rebond") { for (let i = 0; i < 9; i++) W.fumee.ajouter(e.x, 0.12, e.z, "#e0a27c", (Math.random() - 0.5) * 1.6, 0.5 + Math.random(), (Math.random() - 0.5) * 1.6, 0.55, 0.32, 0, 0.1, 1.5); const m = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14).rotateX(-Math.PI / 2).scale(1, 1, 1.5), new THREE.MeshBasicMaterial({ color: e.dehors ? "#ffffff" : "#8d4122", transparent: true, opacity: 0.7, depthWrite: false })); m.position.set(e.x, 0.062, e.z); monde.add(m); marques.push(m); if (marques.length > 10) { const o = marques.shift(); o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } }
      if (e.t === "gagne") { e.qui.forEach((i) => gagne.add(i)); finGagne = t + 3.2; vedette = e.qui; for (const i of e.qui) for (let k = 0; k < 40; k++) W.eclats.ajouter(E0.F[i].x, 1.8, E0.F[i].z, ["#ffd23f", "#ff7b54", "#59b3c6", "#ffffff"][k & 3], (Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 6, 1.1, 0.42, 0.4, 0.4); }
      if (e.t === "point") { e.qui.forEach((i) => gagne.add(i)); finGagne = Math.max(finGagne, t + 1.5); }
    },
    image(E, dt, etape) {
      t += dt; if (t > finGagne) { gagne.clear(); vedette = null; }
      const joue = E.phase === "echange", cible = joue && E.cible >= 0 ? E.F[E.cible] : null;
      E.F.forEach((f, i) => {
        const a = A[i]; if (!a) return; const s = f.eq === 1 ? -1 : 1, v = Math.hypot(f.vx, f.vz); a.g.position.set(f.x, 0.05, f.z); a.g.visible = a.nom.visible = true; const cap = f.eq < 0 ? 0 : Math.atan2(-s * 1.1 + f.vz / 8, f.vx / 6.5);
        a.animer({ cap, vit: v, win: gagne.has(i) && f.tGeste > 0.35, salue: etape === "regle", pose: gagne.has(i) && f.tGeste > 0.35 || etape === "regle" ? null : f.eq < 0 ? null : geste(f) }, dt); a.nom.position.set(f.x, HAUT + 0.4, f.z);
        a.rond.visible = f.eq >= 0; a.rond.position.set(f.x, 0.07, f.z); const b = f === cible || (E.phase === "service" && E.serveur === i); a.rond.scale.setScalar(b ? 1.25 + Math.sin(t * 9) * 0.08 : 0.85); a.rond.material.opacity = b ? 1 : 0.4;
      });
      const B = E.balle, vue = E.phase !== "place"; balle.visible = tache.visible = vue; balle.position.set(B.x, B.y + 0.07, B.z); balle.rotation.x += dt * 9; tache.position.set(B.x, 0.066, B.z); const q = Math.max(0.4, 1.3 - B.y * 0.14); tache.scale.setScalar(q); tache.material.opacity = 0.5 * Math.min(1, q);
      if (!vue || E.phase === "service") passe.length = 0; else { passe.unshift([balle.position.x, balle.position.y, balle.position.z]); if (passe.length > NT) passe.length = NT; } for (let i = 0; i < NT; i++) { const c = passe[Math.min(i, passe.length - 1)] || [0, -5, 0], w = 0.1 * (1 - i / NT); tp.set([c[0] - w, c[1] + w * 0.4, c[2], c[0] + w, c[1] - w * 0.4, c[2]], i * 6); } tg.attributes.position.needsUpdate = true; trace.visible = passe.length > 2;
      // l'anneau qui se referme : quand il touche le petit cercle, c'est le moment de frapper
      let reste = null; if (cible && cible.r && !cible.arme && cible.bloque < 8) { reste = (E.moment - E.k) * DT; V.set(cible.r.bx, cible.r.by + 0.07, cible.r.bz); } else if (E.phase === "service" && E.lance) { reste = SOMMET - E.lance.t; V.set(B.x, 1.05 + 7.2 * SOMMET - 0.5 * 9.8 * 1.35 * SOMMET ** 2 + 0.07, B.z); }
      const on = reste != null && reste > -0.16 && reste < 1.3; fixe.visible = serre.visible = on; if (on) { fixe.position.copy(V); serre.position.copy(V); fixe.quaternion.copy(camera.quaternion); serre.quaternion.copy(camera.quaternion); const i = cible ? E.cible : E.serveur, bon = Math.abs(reste) < 0.1; serre.scale.setScalar(Math.max(0.42, 0.42 + reste * 2.1)); serre.material.color.set(bon ? "#7dff8a" : this.J[i].couleur); fixe.material.color.set(bon ? "#7dff8a" : "#ffffff"); }
      const at = joue && !E.rebondi && E.vol && E.vol.rebonds.length ? E.vol.P[E.vol.rebonds[0]] : null; chute.visible = !!at; if (at) { chute.position.set(at[0], 0.07, at[2]); chute.scale.setScalar(1 + Math.sin(t * 12) * 0.12); }
      oiseau.rotation.y = Math.PI - Math.atan2(B.z, -(B.x - 7.5) * 1) * -1; oiseau.position.y = 1.84 + (t < finGagne ? Math.abs(Math.sin(t * 9)) * 0.12 : 0);
      // la caméra : du fond du court, elle accompagne la balle d'un rien ; pendant la règle, elle tourne autour
      const C = vedette && vedette.length ? (() => { const x = vedette.reduce((a, i) => a + E.F[i].x, 0) / vedette.length, z = vedette.reduce((a, i) => a + E.F[i].z, 0) / vedette.length; return [x + 2, 3.4, z + 8.4, x, 1.2, z]; })() : etape === "regle" || etape === "charge" ? [Math.sin(t * 0.22) * 23, 9.5, Math.cos(t * 0.22) * 23 + 4, 0, 0.5, 0] : [B.x * 0.1, 14.4, 30.8, B.x * 0.16, 0, 1.1];
      const k = 1 - Math.exp(-dt * (vedette ? 2.6 : 2.2)); pos.x += (C[0] - pos.x) * k; pos.y += (C[1] - pos.y) * k; pos.z += (C[2] - pos.z) * k; regard.x += (C[3] - regard.x) * k; regard.y += (C[4] - regard.y) * k; regard.z += (C[5] - regard.z) * k; secousse = Math.max(0, secousse - dt); camera.position.copy(pos); camera.position.y += Math.sin(t * 60) * secousse * 0.25; camera.lookAt(regard); W.dessiner(dt, [{ camera }]);
    },
    tete(i) { const a = A[i]; if (!a) return null; V.set(a.g.position.x, HAUT + 1.1, a.g.position.z); return W.projeter(V, camera); },
    point(x, y, z) { V.set(x, y, z); return W.projeter(V, camera); }, stats: W.stats
  };
}
