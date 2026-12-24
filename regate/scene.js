/* La régate de Villers — image 3D : la baie devant la vraie digue, un écran partagé par barreur. */
import { THREE, TEMPS, creerVue, cases, toile } from "../commun/plein-air/vue.js";
import { creerAmi, etiquette, assis, plier } from "../commun/plein-air/ami.js";
import { deriveur, voile, tissu, matiereVoile, chalutier, bouee } from "../commun/plein-air/bateaux.js";
import { p, fondre, boite, cyl, bille, MAT, mouetteCorps, mouetteAile } from "../creperie/objets.js";
import { quartier } from "../villers/quartier.js";
import { cote, bord, sDe, DIGUE } from "../villers/plan.js";
import { barreurs, LIGNE, VMAX as VM } from "./regles.js";
const PI = Math.PI, C0 = 0.888, S0 = 0.46, O = { x: 180 - S0 * 146, z: -403 - C0 * 146 }, RY = Math.atan2(S0, C0), MER = -0.19;
const DEF = { id: "regate", sky: ["#3f9ae6", "#c8e8fb"], fog: "#d4ebf4", brume: [150, 560], horizon: [3, "#2f9fd0", "#8fd0ea", 0.05], lumiere: { dir: [0.35, 0.55, 0.45], soleil: "#fff0d2", force: 2.5, ciel: "#dcecff", sol: "#7fb7c9", fond: 1.6, nuages: 0.5 } };
const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), UN = new THREE.Vector3(1, 1, 1), houle = (x, z, t) => 0.16 * Math.sin(x * 0.11 + t * 1.1) + 0.12 * Math.sin(z * 0.14 - t * 0.9 + x * 0.05);

export function creerScene(canvas) {
  const W = creerVue(canvas, DEF), { monde } = W, B = []; let vues = [], jetables = [], t = 0, J = [], pas = 0;
  W.mer("#1f8fbb", 1400, 0, -430, { ecume: 0.55, opacite: 0.96, echelle: 1.5 });
  /* la côte : la vraie digue, ses maisons, ses cabines ; derrière, les collines */
  const garder = /^(cabine|parasol|lampadaire|arbre|brise|barque|fanions|marchand)/, pret = quartier({ x: O.x, z: O.z, ry: RY, r: 300, px: 2048, pas: 4, sable: true, ombre: false, carre: 90, clotures: () => false, objets: (o) => garder.test(o.id) && !(o.id.startsWith("parasol") && (o.x * 7 | 0) % 2), dedans: (x, z) => { const d = cote(x, z).d, u = (x - O.x) * C0 - (z - O.z) * S0; return d < 62 && d > -72 && Math.abs(u) < 235; } }).then((q) => {
    q.g.position.y = q.y0 - MER; monde.add(q.g); const P = [], I = [], col = []; let k = 0; const c1 = new THREE.Color("#cbbd9f"), c2 = new THREE.Color("#fffdf6"), reel = (x, y, z) => { const dx = x - O.x, dz = z - O.z; return [dx * C0 - dz * S0, y - MER, dx * S0 + dz * C0]; };
    for (let s = Math.max(DIGUE.a, sDe(-60)); s < sDe(420); s += 6) { const a = bord(s, 0.1), b = bord(s + 6, 0.1); for (const [y0, y1, c] of [[0.6, 3.4, c1], [3.95, 4.1, c2]]) { P.push(...reel(a.x, y0, a.z), ...reel(b.x, y0, b.z), ...reel(b.x, y1, b.z), ...reel(a.x, y1, a.z)); for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b); I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); monde.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  });
  const collines = new THREE.Mesh(fondre([[-260, 330, 210, 34, "#7fa865"], [-60, 380, 230, 46, "#8db873"], [170, 350, 220, 38, "#7fa865"], [330, 330, 170, 50, "#93a77a"], [-420, 250, 170, 56, "#8a9a6d"], [-330, 210, 60, 30, "#b59a76"]].map(([x, z, r, h, c]) => p(bille(1, 24, 12), c, x, -4, z, { s: [r, h, r * 0.55] }))), MAT); monde.add(collines);
  /* le parcours */
  let decor = null; const fleches = [], menus = {};
  const risees = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: toile(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 30, 128, 128, 126); g.addColorStop(0, "rgba(10,62,96,.62)"); g.addColorStop(0.7, "rgba(10,62,96,.4)"); g.addColorStop(1, "rgba(10,62,96,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.strokeStyle = "rgba(235,250,255,.6)"; c.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = 30 + Math.random() * 170, y = 30 + Math.random() * 196; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 5, x + 30, y); c.stroke(); } }) }), 7); risees.renderOrder = 2; risees.frustumCulled = false; monde.add(risees);
  const chalut = new THREE.Mesh(chalutier(), MAT), comite = new THREE.Mesh(fondre([p(bille(1, 16, 8), "#fffdf6", 0, 0.1, 0, { s: [3.6, 0.9, 1.5] }), p(boite(2, 1.2, 1.6, 0.1), "#e4572e", -0.3, 0.7, 0), p(cyl(0.05, 0.05, 4.4, 6), "#8a5a34", 1, 0.6, 0), p(boite(1.4, 0.9, 0.04, 0.01), "#ffd23f", 1.75, 4, 0)]), MAT); monde.add(chalut, comite);
  const oiseaux = Array.from({ length: 5 }, (_, i) => { const g = new THREE.Group(), c = new THREE.Mesh(menus.corps ||= mouetteCorps(), MAT), a = [1, -1].map((s) => { const m = new THREE.Mesh(menus["aile" + s] ||= mouetteAile(s), MAT); m.position.set(0.02, 0.36, s * 0.1); g.add(m); return m; }); g.add(c); g.scale.setScalar(1.5); g.userData = { a, r: 9 + i * 3, v: 0.5 + i * 0.07, h: 8 + i * 1.3, ph: i * 1.7 }; monde.add(g); return g; });
  function monterParcours(E) {
    if (decor) { decor.removeFromParent(); decor.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } decor = new THREE.Group(); monde.add(decor); const coul = ["#ff7a1a", "#ffd23f"];
    E.M.forEach((m, k) => { const b = new THREE.Mesh(bouee(m.ligne ? "#e4572e" : coul[k % 2]), MAT); b.position.set(m.x, 0, m.z); b.rotation.y = -Math.atan2(m.oz, m.ox); b.userData.ph = k; decor.add(b); });
    const ch = new THREE.Shape([[-0.9, -1.1], [0.5, 0], [-0.9, 1.1], [-0.1, 1.1], [1.3, 0], [-0.1, -1.1]].map((q) => new THREE.Vector2(...q))), L = E.R.filter((_, i) => i % 9 === 0), im = new THREE.InstancedMesh(new THREE.ShapeGeometry(ch).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#fff6c9", transparent: true, opacity: 0.6, depthWrite: false }), L.length); im.renderOrder = 3;
    L.forEach((r, i) => { const q = E.R[(E.R.indexOf(r) + 4) % E.R.length]; M.compose(V.set(r[0], 0.1, r[1]), Q.setFromEuler(E3.set(0, -Math.atan2(q[1] - r[1], q[0] - r[0]), 0)), UN); im.setMatrixAt(i, M); }); decor.add(im);
    const R = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: "#6d6a62", flatShading: true }), E.rochers.length * 3), F = new THREE.InstancedMesh(new THREE.RingGeometry(0.86, 1.12, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }), E.rochers.length); F.renderOrder = 3;
    E.rochers.forEach((o, i) => { [[0, 0, 0.82, 0.75], [0.6, 0.35, 0.45, 0.5], [-0.5, 0.5, 0.5, 0.42]].forEach(([a, b, s, h], k) => { M.compose(V.set(o.x + a * o.r, 0.1, o.z + b * o.r), Q.setFromEuler(E3.set(k, o.ry + k, 0)), new THREE.Vector3(o.r * s, o.r * h, o.r * s)); R.setMatrixAt(i * 3 + k, M); }); M.compose(V.set(o.x, 0.12, o.z), Q.identity(), new THREE.Vector3(o.r * 1.15, 1, o.r * 1.15)); F.setMatrixAt(i, M); }); decor.add(R, F);
    const me = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 0, PI * 0.55), new THREE.MeshLambertMaterial({ color: "#ff8fc2", emissive: "#a83a72", emissiveIntensity: 0.5, transparent: true, opacity: 0.86 }), E.meduses.length); me.renderOrder = 4; decor.add(me); decor.userData.meduses = me;
    const damier = new THREE.Mesh(new THREE.PlaneGeometry(2.4, LIGNE.z1 - LIGNE.z0).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: toile(32, 32, (c) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, 32, 32); c.fillStyle = "#14304f"; c.fillRect(0, 0, 16, 16); c.fillRect(16, 16, 16, 16); }, [1, 14]), transparent: true, opacity: 0.8, depthWrite: false })); damier.position.set(LIGNE.x, 0.09, (LIGNE.z0 + LIGNE.z1) / 2); damier.renderOrder = 3; decor.add(damier); comite.position.set(LIGNE.x, 0, LIGNE.z1);
  }
  const lances = []; // seaux d'eau en vol
  return {
    async personnages(liste) {
      J = liste; B.splice(0).forEach((b) => { b.ami.jeter(); b.nom.jeter(); b.g.removeFromParent(); }); jetables.splice(0).forEach((o) => o.dispose()); fleches.splice(0).forEach((f) => f.removeFromParent());
      J.forEach((j, i) => {
        const g = new THREE.Group(), corps = new THREE.Group(), geo = deriveur(j.couleur), tx = tissu(j.couleur, String(j.numero || i + 1), i), mv = matiereVoile(tx), mat = new THREE.Group(), gv = new THREE.Mesh((menus.gv ||= [voile(5.5, 2.75, 0.34), voile(5.5, 2.75, -0.34)])[0], mv), bome = new THREE.Mesh(menus.bome ||= cyl(0.045, 0.045, 2.8, 8).clone().rotateZ(PI / 2), new THREE.MeshLambertMaterial({ color: "#e9e4d6" })), foc = new THREE.Mesh((menus.foc ||= [voile(4.4, 1.5, 0.24), voile(4.4, 1.5, -0.24)])[0], new THREE.MeshLambertMaterial({ color: "#fffdf6", side: THREE.DoubleSide, emissive: "#3a3a34" })); jetables.push(geo, tx, mv);
        corps.add(new THREE.Mesh(geo, MAT)); mat.position.set(0.6, 0.95, 0); mat.add(gv, bome); foc.position.set(2.2, 0.55, 0); foc.rotation.z = 0.3; corps.add(mat, foc); g.add(corps); const ami = creerAmi(j, { taille: 1.75, niveau: J.length > 3 ? 1 : 0, ombre: false }); ami.g.position.set(-1.35, 0.02, 0); corps.add(ami.g); const nom = etiquette(j, 52, 0.05); monde.add(g, nom);
        const jupe = new THREE.Mesh(menus.jupe ||= new THREE.CircleGeometry(1, 24).rotateX(-PI / 2).scale(3.1, 1, 1.35), menus.mj ||= new THREE.MeshBasicMaterial({ color: "#eafaff", transparent: true, opacity: 0.4, depthWrite: false })); jupe.position.y = 0.08; jupe.renderOrder = 2; g.add(jupe); B.push({ mv, mf: foc.material, g, corps, mat, foc, ami, nom, voileA: 0, trace: 0, jupe });
      });
      await Promise.all([pret, ...B.map((b) => b.ami.pret)]);
    },
    monter(E, liste) {
      J = liste; monterParcours(E); const Z = barreurs(J), C = cases(Z.length); vues = Z.map((i, k) => { const camera = new THREE.PerspectiveCamera(Z.length === 1 ? 50 : Z.length === 2 ? 60 : 54, 1, 0.4, 900); camera.layers.enable(k + 1); return { ...C[k], camera, i, pos: null, cap: E.F[i].cap }; }); fleches.splice(0).forEach((f) => f.removeFromParent());
      vues.forEach((v, k) => { const f = new THREE.Mesh(menus.fl ||= new THREE.ConeGeometry(1.3, 2.4, 4).rotateX(PI), new THREE.MeshBasicMaterial({ color: "#ffd23f", fog: false })); f.layers.set(k + 1); monde.add(f); fleches.push(f); });
    },
    vues: () => vues,
    evenement(e) {
      const b = B[e.i]; if (!b) return; const q = b.g.position; if (e.t === "cogne" || e.t === "choc" || e.t === "meduse") for (let i = 0; i < 14; i++) W.fumee.ajouter(q.x, 0.4, q.z, e.t === "meduse" ? "#ffc0de" : "#ffffff", (Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.6, 0.5, 0, 0.7, 0.6);
      if (e.t === "seau") lances.push({ a: q.clone(), b: B[e.vers].g, t: 0 }); if (e.t === "arrive" || e.t === "bouee") for (let i = 0; i < (e.t === "arrive" ? 50 : 10); i++) W.eclats.ajouter(q.x, 3, q.z, ["#ffd23f", "#ff7b54", "#7dffb0", "#ffffff"][i & 3], (Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9, 1, 0.7, 1, 0.5);
    },
    image(E, dt, etape) {
      t += dt; pas += dt; const wx = -Math.cos(E.vent), wz = -Math.sin(E.vent), T = TEMPS.value;
      E.F.forEach((f, i) => {
        const b = B[i]; if (!b) return; const a = f.cap - E.vent, y = houle(f.x, f.z, T); b.g.position.set(f.x, y, f.z); b.g.rotation.y = -f.cap; b.corps.rotation.x = -f.gite + Math.sin(T * 1.3 + i) * 0.03; b.corps.rotation.z = 0.02 * f.v / 5 + Math.sin(T * 1.1 + i * 2) * 0.025 + (f.boost > 0 ? 0.09 : 0);
        const sa = Math.sin(a), vise = Math.sign(sa || 1) * Math.abs(Math.atan2(sa, Math.cos(a))) / PI * 1.45; b.voileA += (vise - b.voileA) * (1 - Math.exp(-dt * 5)); b.mat.rotation.y = b.voileA; const cx = b.voileA > 0 ? 0 : 1; b.mat.children[0].geometry = menus.gv[cx]; b.foc.rotation.y = b.voileA * 0.75; b.foc.geometry = menus.foc[cx];
        const bordee = -Math.sign(b.voileA || 1) * 0.42; b.ami.g.position.z += (bordee - b.ami.g.position.z) * (1 - Math.exp(-dt * 4)); b.ami.animer({ cap: 0, vit: 0, win: f.fin != null, salue: etape === "regle", etourdi: f.mouille > 0.4, pose: f.fin != null || etape === "regle" ? (r) => assis(r, 1, 0) : (r) => { assis(r, 1); plier(r.torso, bordee * 0.7, f.barre * 0.25, -0.05, 0.5); } }, dt); b.nom.position.set(f.x, y + 6.9, f.z); b.jupe.scale.setScalar(0.85 + f.v / VM * 0.35);
        if (f.v > 3 && (b.trace += dt * f.v) > 0.62) { b.trace = 0; const c = Math.cos(f.cap), s = Math.sin(f.cap); for (const k of [-1, 1]) W.fumee.ajouter(f.x - c * 2.2 - s * k * 0.8, 0.14, f.z - s * 2.2 + c * k * 0.8, f.boost > 0 ? "#fff2a8" : "#ffffff", -s * k * 0.9, 0, c * k * 0.9, 1.5, f.boost > 0 ? 0.6 : 0.42, 0, 0, 1.6); }
      });
      E.risees.forEach((r, i) => { M.compose(V.set(r.x, 0.07, r.z), Q.setFromEuler(E3.set(0, -Math.atan2(wz, wx), 0)), new THREE.Vector3(r.r * 1.15, 1, r.r)); risees.setMatrixAt(i, M); }); risees.instanceMatrix.needsUpdate = true;
      const me = decor && decor.userData.meduses; if (me) { E.meduses.forEach((m, i) => { const q = 1 + Math.sin(T * 2.4 + m.ph) * 0.12; M.compose(V.set(m.x, -0.12 + houle(m.x, m.z, T), m.z), Q.identity(), new THREE.Vector3(m.r * 0.72 * q, 0.8 / q, m.r * 0.72 * q)); me.setMatrixAt(i, M); }); me.instanceMatrix.needsUpdate = true; decor.children.forEach((o) => { if (o.userData.ph != null) { o.position.y = houle(o.position.x, o.position.z, T); o.rotation.z = Math.sin(T * 1.2 + o.userData.ph) * 0.06; } }); }
      chalut.position.set(E.chalut.x, houle(E.chalut.x, E.chalut.z, T) + 0.3, E.chalut.z); chalut.rotation.y = -E.chalut.cap; comite.position.y = houle(LIGNE.x, LIGNE.z1, T); oiseaux.forEach((g) => { const u = g.userData, a = t * u.v + u.ph; g.position.set(E.chalut.x + Math.cos(a) * u.r, u.h, E.chalut.z + Math.sin(a) * u.r); g.rotation.y = -a - PI / 2; u.a.forEach((m, k) => { m.rotation.x = (k ? -1 : 1) * Math.sin(t * 7 + u.ph) * 0.5; }); });
      for (let i = lances.length - 1; i >= 0; i--) { const l = lances[i]; l.t += dt * 2.4; if (l.t >= 1) { const q = l.b.position; for (let k = 0; k < 18; k++) W.fumee.ajouter(q.x, 2, q.z, "#d5f3ff", (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.55, 0.24, 0, 0.9); lances.splice(i, 1); continue; } V.lerpVectors(l.a, l.b.position, l.t); W.fumee.ajouter(V.x, 1.6 + Math.sin(l.t * PI) * 4, V.z, "#bdeaff", Math.random() - 0.5, 0, Math.random() - 0.5, 0.3, 0.4, 0, 0.3); }
      vues.forEach((v, k) => {
        const f = E.F[v.i]; let d = f.cap - v.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); v.cap += d * (1 - Math.exp(-dt * 3.4)); const fin = f.fin != null, tour = fin || etape === "regle" ? t * 0.35 : 0, c = v.cap + tour, r = vues.length === 1 ? 14 : vues.length === 2 ? 14.5 : 14, h = 6.6; V.set(f.x - Math.cos(c) * r, h, f.z - Math.sin(c) * r); if (!v.pos) v.pos = V.clone(); v.pos.lerp(V, 1 - Math.exp(-dt * 9)); v.camera.position.copy(v.pos); const av = tour ? 0 : 5; v.camera.lookAt(f.x + Math.cos(v.cap) * av, 2.1, f.z + Math.sin(v.cap) * av); v.camera.position.y += f.boost > 0 ? Math.sin(t * 40) * 0.04 : 0;
        const m = E.M[f.idx], q = fleches[k]; q.visible = !fin; const o = m.ligne ? 16 : 5; q.position.set(m.x + m.ox * o, 6.4 + Math.sin(t * 4) * 0.6, m.z + m.oz * o); q.rotation.y = t * 1.5;
      });
      // un barreur ne voit ni son propre prénom, ni les détails des bateaux très loin : l'image reste légère à huit
      W.dessiner(dt, vues.map((v) => ({ ...v, avant() { B.forEach((b, i) => { const d = Math.hypot(b.g.position.x - v.pos.x, b.g.position.z - v.pos.z); b.nom.visible = i !== v.i && d < 95; const devant = i !== v.i && d < 15 ? 1 : 0; for (const m of [b.mv, b.mf]) { m.transparent = !!devant; m.opacity = devant ? 0.28 : 1; m.depthWrite = !devant; } // une voile entre la caméra et le bateau suivi devient transparente
        b.ami.g.visible = d < (vues.length > 4 ? 32 : vues.length > 2 ? 50 : 90); }); } })));
    },
    tete(i) { const k = vues.findIndex((v) => v.i === i); if (k < 0 || !B[i]) return null; V.copy(B[i].g.position); V.y += 5; return W.projeter(V, vues[k].camera, vues[k]); }, stats: W.stats
  };
}

