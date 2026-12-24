/* La pêche en Hobie Cat — image 3D : la mer vue d'en haut, la vraie plage de Villers au fond. Une seule caméra pour tout le monde. */
import { THREE, TEMPS, creerVue, toile } from "../commun/plein-air/vue.js";
import { creerAmi, etiquette, assis, plier } from "../commun/plein-air/ami.js";
import { catamaran, voile, tissu, matiereVoile } from "../commun/plein-air/bateaux.js";
import { poisson, geoPoisson, matPoisson } from "../commun/plein-air/poissons.js";
import { longueur } from "../commun/plein-air/especes.js";
import { p, cyl, bille, fondre, MAT, mouetteCorps, mouetteAile } from "../creperie/objets.js";
import { quartier } from "../villers/quartier.js";
import { cote, bord, sDe, DIGUE } from "../villers/plan.js";
const PI = Math.PI, C0 = 0.888, S0 = 0.46, LOIN = 77, O = { x: 180 - S0 * LOIN, z: -403 - C0 * LOIN }, RY = Math.atan2(S0, C0) + PI, MER = -0.19, VENT = 2.6;
const DEF = { id: "peche", sky: ["#3f9ae6", "#c8e8fb"], fog: "#d4ebf4", brume: [150, 520], horizon: [3, "#2f9fd0", "#8fd0ea", 0.05], lumiere: { dir: [-0.4, 0.6, 0.45], soleil: "#fff0d2", force: 2.5, ciel: "#dcecff", sol: "#7fb7c9", fond: 1.6, nuages: 0.5 }, ombre: { x: 0, z: 0, r: 44 } };
const V = new THREE.Vector3(), W3 = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), UN = new THREE.Vector3(1, 1, 1), HAUT = new THREE.Vector3(0, 1, 0), houle = (x, z, t) => 0.1 * Math.sin(x * 0.17 + t * 1.1) + 0.08 * Math.sin(z * 0.2 - t * 0.9 + x * 0.05), doux = (k, dt) => 1 - Math.exp(-dt * k);

export function creerScene(canvas) {
  const W = creerVue(canvas, DEF), { monde } = W, B = [], camera = new THREE.PerspectiveCamera(36, 16 / 9, 1, 700), memo = {}; let J = [], t = 0, jetables = [], decor = null;
  camera.position.set(0, 30.5, 43); camera.lookAt(0, 0, -9.5);
  const mer = W.mer("#1f8fbb", 900, 0, -40, { ecume: 0.5, opacite: 0.96, echelle: 1.2 }); mer.receiveShadow = true;
  const garder = /^(cabine|parasol|lampadaire|arbre|brise|barque|fanions|marchand)/, pret = quartier({ x: O.x, z: O.z, ry: RY, r: 240, px: 2048, pas: 4, sable: true, ombre: false, carre: 90, clotures: () => false, objets: (o) => garder.test(o.id), dedans: (x, z) => { const d = cote(x, z).d, u = (x - O.x) * C0 - (z - O.z) * S0; return d < 62 && d > -72 && Math.abs(u) < 130; } }).then((q) => {
    q.g.position.y = q.y0 - MER; monde.add(q.g); const P = [], I = [], col = []; let k = 0; const c1 = new THREE.Color("#cbbd9f"), c2 = new THREE.Color("#fffdf6"), reel = (x, y, z) => { const dx = x - O.x, dz = z - O.z; return [-(dx * C0 - dz * S0), y - MER, -(dx * S0 + dz * C0)]; };
    for (let s = Math.max(DIGUE.a, sDe(-60)); s < sDe(420); s += 6) { const a = bord(s, 0.1), b = bord(s + 6, 0.1); for (const [y0, y1, c] of [[0.6, 3.4, c1], [3.95, 4.1, c2]]) { P.push(...reel(a.x, y0, a.z), ...reel(b.x, y0, b.z), ...reel(b.x, y1, b.z), ...reel(a.x, y1, a.z)); for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b); I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(I); g.computeVertexNormals(); monde.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  });
  /* un banc : une tache sombre, un cercle pointillé, des ombres de poissons qui tournent, et de temps en temps un vrai poisson qui saute */
  const N = 9, bancs = new Map(), tache = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: toile(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 20, 128, 128, 126); g.addColorStop(0, "rgba(8,60,92,.75)"); g.addColorStop(0.65, "rgba(8,60,92,.5)"); g.addColorStop(1, "rgba(8,60,92,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }) }), anneau = (or) => (memo["an" + or] ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: or ? 1 : 0.75, map: toile(256, 256, (c) => { c.strokeStyle = or ? "#ffd23f" : "#eafaff"; c.lineWidth = or ? 12 : 7; c.setLineDash([26, 18]); c.beginPath(); c.arc(128, 128, 118, 0, 7); c.stroke(); }) }));
  const ombreP = new THREE.MeshBasicMaterial({ color: "#07344f", transparent: true, opacity: 0.72, depthWrite: false }), carre = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
  function ouvrirBanc(b) {
    const g = new THREE.Group(), r = b.r + 0.4, a = new THREE.Mesh(carre, tache), c = new THREE.Mesh(carre, anneau(b.or)), im = new THREE.InstancedMesh(geoPoisson(b.id), ombreP, N), s = poisson(b.id); a.scale.setScalar(r * 1.15); a.position.y = 0.05; c.scale.setScalar(r); c.position.y = 0.09; a.renderOrder = 2; c.renderOrder = im.renderOrder = 3; im.frustumCulled = false; s.scale.setScalar(longueur(b.id, 3) * (b.or ? 2.4 : 2)); s.castShadow = true; g.add(a, c, im); monde.add(g, s);
    const q = { g, c, im, s, id: b.id, k: 0, saut: 1 + Math.random() * 2, plat: /sole|turbot|raie/.test(b.id) }; bancs.set(b.n, q); return q;
  }
  const fermer = (n) => { const q = bancs.get(n); if (!q) return; q.g.removeFromParent(); q.s.removeFromParent(); q.im.dispose(); bancs.delete(n); };
  const oiseaux = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(), a = [1, -1].map((s) => { const m = new THREE.Mesh(memo["aile" + s] ||= mouetteAile(s), MAT); m.position.set(0.02, 0.36, s * 0.1); m.castShadow = true; g.add(m); return m; }), c = new THREE.Mesh(memo.corps ||= mouetteCorps(), MAT); c.castShadow = true; g.add(c); g.scale.setScalar(1.7); g.userData = { a, ph: i * 2.1, v: 0.9 + i * 0.06 }; monde.add(g); return g; });
  const canne = fondre([p(cyl(0.035, 0.012, 2.9, 7), "#e4572e", 0, 0, 0, { rz: -PI / 2 }), p(cyl(0.06, 0.06, 0.5, 8), "#5b3a22", -0.4, 0, 0, { rz: -PI / 2 }), p(cyl(0.12, 0.12, 0.12, 12), "#26323d", 0.2, -0.1, -0.06, { rx: PI / 2 })]), bouchon = fondre([p(bille(0.2, 14, 10), "#e4572e", 0, 0.08, 0), p(bille(0.2, 14, 10), "#fffdf6", 0, -0.02, 0, { s: [0.98, 0.9, 0.98] }), p(cyl(0.03, 0.03, 0.35, 6), "#26323d", 0, 0.2, 0)]), fil = new THREE.MeshBasicMaterial({ color: "#ffffff" }), geoFil = new THREE.CylinderGeometry(0.035, 0.035, 1, 5);
  const jets = (x, y, z, n, c, f = 5) => { for (let i = 0; i < n; i++) W.fumee.ajouter(x, y, z, c, (Math.random() - 0.5) * f, 1.5 + Math.random() * f * 0.7, (Math.random() - 0.5) * f, 0.6, 0.34, 0, 0.9, 0.4); };
  return {
    async personnages(liste) {
      J = liste; B.splice(0).forEach((b) => { b.ami.jeter(); b.nom.jeter(); [b.g, b.fil, b.bou, b.prise].forEach((o) => o && o.removeFromParent()); }); jetables.splice(0).forEach((o) => o.dispose());
      J.forEach((j, i) => {
        const g = new THREE.Group(), corps = new THREE.Group(), geo = catamaran(j.couleur), tx = tissu(j.couleur, String(j.numero || i + 1), i), mv = matiereVoile(tx), mat = new THREE.Group(), gv = new THREE.Mesh((memo.gv ||= [voile(5.9, 2.5, 0.34), voile(5.9, 2.5, -0.34)])[0], mv), coqueM = new THREE.Mesh(geo, MAT); jetables.push(geo, tx, mv); coqueM.castShadow = gv.castShadow = true;
        mat.position.set(0.72, 1.15, 0); mat.add(gv); corps.add(coqueM, mat); g.add(corps); const ami = creerAmi(j, { taille: 2.5, niveau: J.length > 3 ? 1 : 0 }); ami.g.position.set(-0.75, 0.36, 0); corps.add(ami.g); const cn = new THREE.Group(), cm = new THREE.Mesh(canne, MAT); cm.position.x = 0.2; cn.add(cm); cn.position.set(-0.6, 1.45, 0); corps.add(cn);
        const nom = etiquette(j, 36, 0.036), f = new THREE.Mesh(geoFil, fil), bou = new THREE.Mesh(bouchon, MAT); f.visible = bou.visible = false; monde.add(g, nom, f, bou); B.push({ g, corps, mat, gv, ami, cn, nom, fil: f, bou, levee: 1, voileA: 0.6, trace: 0, cote: 0, bx: 0, bz: 0, prise: null, pt: 0 });
      });
      await Promise.all([pret, ...B.map((b) => b.ami.pret)]);
    },
    monter(E, liste) {
      J = liste; [...bancs.keys()].forEach(fermer); if (decor) decor.removeFromParent(); decor = new THREE.Group(); monde.add(decor);
      const R = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: "#77736a", flatShading: true }), E.rochers.length * 3), F = new THREE.InstancedMesh(new THREE.RingGeometry(0.86, 1.12, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }), E.rochers.length); F.renderOrder = 3; R.castShadow = true;
      E.rochers.forEach((o, i) => { [[0, 0, 0.82, 0.7], [0.6, 0.35, 0.45, 0.45], [-0.5, 0.5, 0.5, 0.4]].forEach(([a, b, s, h], k) => { M.compose(V.set(o.x + a * o.r, 0.1, o.z + b * o.r), Q.setFromEuler(E3.set(k, i + k, 0)), new THREE.Vector3(o.r * s, o.r * h, o.r * s)); R.setMatrixAt(i * 3 + k, M); }); M.compose(V.set(o.x, 0.12, o.z), Q.identity(), new THREE.Vector3(o.r * 1.15, 1, o.r * 1.15)); F.setMatrixAt(i, M); }); decor.add(R, F);
      B.forEach((b, i) => { const f = E.F[i]; b.bx = f.x; b.bz = f.z + 3; });
    },
    evenement(e) {
      if (e.t === "parti") return fermer(e.n); if (e.t === "or") return jets(e.x, 0.3, e.z, 40, "#fff2a8", 9); const b = B[e.i]; if (!b) return; const q = b.g.position;
      if (e.t === "lance") { b.jet = 0; } if (e.t === "touche" || e.t === "tot" || e.t === "file") jets(b.bx, 0.2, b.bz, 9, "#ffffff", 4); if (e.t === "ferre") jets(b.bx, 0.2, b.bz, 24, "#eafaff", 7); if (e.t === "casse" || e.t === "decroche") jets(b.bx, 0.2, b.bz, 16, "#ffffff", 6); if (e.t === "choc") jets((q.x + B[e.vers].g.position.x) / 2, 0.4, (q.z + B[e.vers].g.position.z) / 2, 10, "#ffffff", 5);
      if (e.t === "prise") { if (b.prise) b.prise.removeFromParent(); b.prise = poisson(e.id); b.prise.scale.setScalar(longueur(e.id, e.kg) * 2); b.prise.castShadow = true; b.pt = 0; b.dx = b.bx; b.dz = b.bz; monde.add(b.prise); jets(b.bx, 0.3, b.bz, 26, "#eafaff", 8); if (e.record || e.kg > 4) for (let i = 0; i < 26; i++) W.eclats.ajouter(q.x, 4, q.z, ["#ffd23f", "#ff7b54", "#7dffb0", "#ffffff"][i & 3], (Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9, 1, 0.6, 1, 0.5); }
    },
    image(E, dt, etape) {
      t += dt; const T = TEMPS.value; for (const n of bancs.keys()) if (!E.bancs.some((b) => b.n === n)) fermer(n);
      for (const b of E.bancs) {
        const q = bancs.get(b.n) || ouvrirBanc(b), e = Math.min(1, b.age / 0.8, Math.max(0.35, (b.vie - b.age) / 4)); q.g.position.set(b.x, 0, b.z); q.g.scale.setScalar(Math.max(0.01, e)); q.c.rotation.y = t * 0.25; if (b.or) q.c.scale.setScalar(b.r + 0.4 + Math.sin(t * 5) * 0.2);
        const n = Math.min(N, b.nb); q.im.count = n; for (let i = 0; i < n; i++) { const a = t * (0.55 + (i % 3) * 0.12) + i * 2.4, r = b.r * (0.25 + 0.6 * ((i * 0.37) % 1)), l = longueur(b.id, 2) * 1.35; E3.set(q.plat ? 0 : PI / 2, 0, -a - PI / 2 + Math.sin(t * 7 + i) * 0.12); if (q.plat) E3.set(0, -a - PI / 2 + Math.sin(t * 6 + i) * 0.1, 0); M.compose(V.set(Math.cos(a) * r, 0.1, Math.sin(a) * r), Q.setFromEuler(E3), new THREE.Vector3(l, q.plat ? 0.05 : l, q.plat ? l : 0.05)); q.im.setMatrixAt(i, M); } q.im.instanceMatrix.needsUpdate = true;
        q.saut -= dt; if (q.saut < -1) { q.saut = 1.6 + Math.random() * 3; q.a = Math.random() < 0.5 ? 0 : PI; if (b.age > 1) jets(b.x, 0.2, b.z, 6, "#ffffff", 3); } q.s.visible = q.saut < 0 && b.age > 1; if (q.s.visible) { const u = -q.saut, d = (q.a ? -1 : 1); q.s.position.set(b.x + (u - 0.5) * 3.4 * d, Math.sin(u * PI) * 2.6 - 0.2, b.z); q.s.rotation.set(q.plat ? 0.9 : 0, q.a || 0, (0.5 - u) * 2.1); }
      }
      E.F.forEach((f, i) => {
        const b = B[i]; if (!b) return; const y = houle(f.x, f.z, T), v = Math.hypot(f.vx, f.vz), vogue = f.etat === "vogue" || f.etat === "rate", c = Math.cos(f.cap), s = Math.sin(f.cap); b.g.position.set(f.x, y, f.z); b.g.rotation.y = -f.cap; b.corps.rotation.x = Math.sin(T * 1.3 + i) * 0.035 + (f.choc > 0 ? Math.sin(t * 22) * 0.07 : 0); b.corps.rotation.z = Math.sin(T * 1.1 + i * 2) * 0.03 + v * 0.007;
        b.levee += ((vogue ? 1 : 0.13) - b.levee) * doux(5, dt); b.gv.scale.y = b.levee; const a = f.cap - VENT, sa = Math.sin(a), vise = Math.sign(sa || 1) * Math.abs(Math.atan2(sa, Math.cos(a))) / PI * 1.3; b.voileA += (vise - b.voileA) * doux(4, dt); b.mat.rotation.y = b.voileA; b.gv.geometry = memo.gv[b.voileA > 0 ? 0 : 1];
        // bout de la ligne : le bouchon, puis le poisson qui tire à gauche et à droite
        const lutte = f.etat === "combat", peche = lutte || f.etat === "attend" || f.etat === "touche"; b.cote += ((lutte ? f.sens : 0) - b.cote) * doux(3.4, dt); const vx = f.x + b.cote * 3 + (lutte ? Math.sin(t * 9 + i) * 0.2 : 0), vz = f.z + (lutte ? 4.2 - 1.8 * Math.min(1, f.pris) : 3.6), k = f.etat === "attend" && f.te < 0.35 ? 1 : doux(9, dt); if (peche) { b.bx += (vx - b.bx) * k; b.bz += (vz - b.bz) * k; } else { b.bx += (f.x - b.bx) * doux(6, dt); b.bz += (f.z + 1 - b.bz) * doux(6, dt); }
        const vers = Math.atan2(b.bz - f.z, b.bx - f.x) - f.cap, cap = peche ? vers : 0; b.cn.rotation.set(0, -(peche ? vers - b.cote * 0.5 : 0.3), peche ? (lutte ? 0.75 - 0.3 * f.tension : 0.55) : 1.15, "YXZ"); b.cn.position.x = -0.75 + Math.cos(cap) * 0.4; b.cn.position.z = Math.sin(cap) * 0.4;
        b.ami.animer({ cap, vit: 0, win: etape === "fin" || b.pt > 0.35, salue: etape === "regle", etourdi: f.etat === "rate" && f.te < 0.9 && etape === "jeu", pose: etape !== "jeu" || b.pt > 0.35 ? null : vogue ? (r) => assis(r, 1, 1.1) : (r) => { for (const m of r.arms) { plier(m.sh, 0, 0, 1.25, 0.8); plier(m.el, 0, 0, 0.35, 0.8); } plier(r.torso, 0, 0, lutte ? 0.22 : -0.05, 0.5); } }, dt);
        b.fil.visible = b.bou.visible = peche; if (peche) { b.g.updateMatrixWorld(true); W3.set(2.9 + 0.2 - 0.2, 0, 0).applyMatrix4(b.cn.matrixWorld); const hy = (f.etat === "attend" && f.te < 0.35 ? Math.sin(f.te / 0.35 * PI) * 2.4 : 0) + houle(b.bx, b.bz, T) + (f.etat === "touche" ? -0.25 + Math.sin(t * 30) * 0.12 : lutte ? -0.1 : 0.05); V.set(b.bx, hy, b.bz); b.bou.position.copy(V); b.fil.position.copy(V).add(W3).multiplyScalar(0.5); W3.sub(V); b.fil.scale.set(1, W3.length(), 1); b.fil.quaternion.setFromUnitVectors(HAUT, W3.normalize()); if (lutte && Math.random() < dt * 26) W.fumee.ajouter(b.bx, 0.15, b.bz, "#ffffff", (Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.5, 0.34, 0, 0.7, 0.5); }
        if (b.prise) { b.pt += dt; const u = Math.min(1, b.pt / 0.45), h = Math.sin(u * PI) * 3 + u * 4.3; b.prise.position.set(b.dx + (f.x - b.dx) * u, h + y, b.dz + (f.z + 0.6 - b.dz) * u); b.prise.rotation.set(0, Math.sin(b.pt * 3) * 0.4, u < 1 ? 1.2 : 0.12); if (b.pt > 1.5) { b.prise.removeFromParent(); b.prise = null; b.pt = 0; } }
        b.nom.position.set(f.x, y - 0.6, f.z + 1.7); b.nom.center.y = 1; if (v > 2 && (b.trace += dt * v) > 0.7) { b.trace = 0; for (const k2 of [-1, 1]) W.fumee.ajouter(f.x - c * 2.3 - s * k2, 0.14, f.z - s * 2.3 + c * k2, "#ffffff", -s * k2 * 0.5, 0, c * k2 * 0.5, 1.2, f.elan > 3.2 ? 0.5 : 0.32, 0, 0, 1.4); }
      });
      oiseaux.forEach((g, i) => { const u = g.userData, b = E.bancs[i >> 1]; if (!b) return; u.x = u.x == null ? b.x : u.x + (b.x - u.x) * doux(0.8, dt); u.z = u.z == null ? b.z : u.z + (b.z - u.z) * doux(0.8, dt); const a = t * u.v + u.ph, r = 3.4 + (i % 2) * 0.9; g.position.set(u.x + Math.cos(a) * r, 5.4 + Math.sin(t * 0.7 + i) * 0.5, u.z + Math.sin(a) * r); g.rotation.y = -a - PI / 2; u.a.forEach((m, k) => { m.rotation.x = (k ? -1 : 1) * Math.sin(t * 7 + u.ph) * 0.5; }); });
      W.dessiner(dt, [{ camera }]);
    },
    tete(i) { if (!B[i]) return null; V.copy(B[i].g.position); V.y += 5.2; return W.projeter(V, camera); }, point(x, y, z) { return W.projeter({ x, y, z }, camera); }, stats: W.stats, camera
  };
}
