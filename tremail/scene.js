/* La pêche au trémail — image 3D : la plage à marée basse, face au large. Un morceau de filet par joueur, côte à côte ; les poissons arrivent du fond vers la caméra. */
import { THREE, TEMPS, creerVue, toile } from "../commun/plein-air/vue.js";
import { creerAmi, plier } from "../commun/plein-air/ami.js";
import { chalutier } from "../commun/plein-air/bateaux.js";
import { geoPoisson, matPoisson } from "../commun/plein-air/poissons.js";
import { longueur } from "../commun/plein-air/especes.js";
import { p, cyl, bille, fondre, MAT, mouetteCorps, mouetteAile } from "../creperie/objets.js";
import { PASSAGE, VALEUR, PIEGES, POSE, bon } from "./regles.js";
const PI = Math.PI, EAU = 0.62, HAUT = 1.75, NX = 12, NY = 5;
const DEF = { id: "tremail", sky: ["#4aa6ea", "#d6eefb"], fog: "#d8edf5", brume: [70, 330], horizon: [3, "#3aa3cf", "#9bd6ec", 0.05], lumiere: { dir: [-0.45, 0.62, 0.4], soleil: "#fff0d2", force: 2.5, ciel: "#e2f0ff", sol: "#c9b98a", fond: 1.7, nuages: 0.6 }, ombre: { x: 0, z: -4, r: 24 } };
const V = new THREE.Vector3(), S3 = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), CO = new THREE.Color(), doux = (k, dt) => 1 - Math.exp(-dt * k), ONDE = 0.05;
/** Largeur d'un morceau de filet selon le nombre de pêcheurs. */
const largeur = (n) => (n <= 3 ? 5 : n <= 5 ? 4.4 : 3.7);

export function creerScene(canvas) {
  const W = creerVue(canvas, DEF), { monde } = W, camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 600), B = [], memo = {}; let J = [], t = 0, L = 24, lw = 5, total = 13, decor = null, jetables = [], CAP = 0;
  /* le fond : du sable ridé, de plus en plus profond vers le large */
  const g = new THREE.PlaneGeometry(260, 200, 1, 40).rotateX(-PI / 2).translate(0, 0, -70), a = g.attributes.position, col = [], c1 = new THREE.Color("#fff4da"), c2 = new THREE.Color("#19a3c4"); for (let i = 0; i < a.count; i++) { const f = Math.max(0, Math.min(1, (-a.getZ(i) + 2) / 40)); a.setY(i, -f * 1.4); CO.copy(c1).lerp(c2, f); col.push(CO.r, CO.g, CO.b); } g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const sable = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: toile(256, 256, (c) => { c.fillStyle = "#f3dcaa"; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { c.strokeStyle = y % 32 ? "#e3c68b" : "#fff0cb"; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= 256; x += 8) c.lineTo(x, y + 8 + Math.sin(x / 256 * 12.566 + y) * 3); c.stroke(); } for (let i = 0; i < 40; i++) { c.fillStyle = i % 3 ? "#cba86a" : "#fff3d6"; c.beginPath(); c.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2, 0, 7); c.fill(); } }, [65, 50]) })); sable.receiveShadow = true; monde.add(sable);
  W.mer("#35c3d6", 700, 0, -250, { y: EAU, ecume: 0.3, opacite: 0.36, echelle: 0.8, lueur: 0.16 });
  const bateau = new THREE.Mesh(chalutier(), MAT); bateau.scale.setScalar(1.3); monde.add(bateau); const pieux = new THREE.Mesh(fondre(Array.from({ length: 34 }, (_, i) => p(cyl(0.16, 0.18, 3.6, 7), i % 5 ? "#5b4a38" : "#3f5a3a", -46 + (i % 17) * 1.9 + (i > 16 ? 3 : 0), -1.4, -58 - (i > 16 ? 6 : 0) - (i % 3) * 0.3))), MAT); monde.add(pieux);
  const oiseaux = Array.from({ length: 4 }, (_, i) => { const q = new THREE.Group(), ai = [1, -1].map((s) => { const m = new THREE.Mesh(memo["aile" + s] ||= mouetteAile(s), MAT); m.position.set(0.02, 0.36, s * 0.1); q.add(m); return m; }); q.add(new THREE.Mesh(memo.corps ||= mouetteCorps(), MAT)); q.scale.setScalar(1.3); q.userData = { ai, ph: i * 1.6 }; monde.add(q); return q; });
  /* les poissons : un lot par espèce, rempli à chaque image */
  const lots = {}; for (const id of [...Object.keys(VALEUR), ...PIEGES]) { const m = new THREE.InstancedMesh(geoPoisson(id), matPoisson(id !== "crabe"), 220); m.frustumCulled = false; m.castShadow = true; m.count = 0; monde.add(m); lots[id] = m; }
  const poser = (id, x, y, z, ry, rz, e, rx = 0) => { const m = lots[id]; if (m.count >= 220) return; M.compose(V.set(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz, "YXZ")), S3.set(e, e, e)); m.setMatrixAt(m.count++, M); };
  const plan = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), signe = (f, n, ordre) => { const m = new THREE.InstancedMesh(plan, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: toile(128, 128, f) }), n); m.renderOrder = ordre; m.frustumCulled = false; m.count = 0; monde.add(m); return m; };
  const cercles = signe((c) => { c.strokeStyle = "#ffffff"; c.lineWidth = 11; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); }, 90, 3), croix = signe((c) => { c.fillStyle = "#d42a1acc"; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.strokeStyle = "#ffffff"; c.lineWidth = 16; c.lineCap = "round"; c.beginPath(); c.moveTo(36, 36); c.lineTo(92, 92); c.moveTo(92, 36); c.lineTo(36, 92); c.stroke(); }, 60, 6), taches = signe((c) => { const q = c.createRadialGradient(64, 64, 8, 64, 64, 62); q.addColorStop(0, "rgba(60,50,30,.5)"); q.addColorStop(1, "rgba(60,50,30,0)"); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }, 160, 0);
  const PENTE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.95, 0, 0)), marque = (m, x, y, z, e, coul, pente) => { if (m.count >= m.instanceMatrix.count) return; M.compose(V.set(x, y, z), pente ? PENTE : Q.identity(), S3.set(e, 1, e)); if (coul) m.setColorAt(m.count, CO.set(coul)); m.setMatrixAt(m.count++, M); };
  const maille = toile(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.strokeStyle = "#ffffff"; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(128, 128); c.moveTo(128, 0); c.lineTo(0, 128); c.stroke(); c.fillStyle = "#e9fbff"; for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } }); maille.wrapS = maille.wrapT = THREE.RepeatWrapping;
  const matFilet = new THREE.MeshLambertMaterial({ map: maille, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, emissive: "#9fc7d2", emissiveIntensity: 0.35 });
  const jets = (x, y, z, n, c, f = 4) => { for (let i = 0; i < n; i++) W.fumee.ajouter(x, y, z, c, (Math.random() - 0.5) * f, 1.2 + Math.random() * f * 0.8, (Math.random() - 0.5) * f, 0.55, 0.2, 0, 0.9, 0.4); };
  function filet(b) { // la toile se creuse là où un poisson a tapé
    const q = b.toile.geometry.attributes.position; b.coups = b.coups.filter((k) => (k.t += b.dt) < 0.9); for (let j = 0, i = 0; j <= NY; j++) for (let k = 0; k <= NX; k++, i++) { const x = (k / NX - 0.5) * lw, y = HAUT * (1 - j / NY); let z = 0.1 * Math.sin(k / NX * PI) * Math.sin(j / NY * PI) + Math.sin(TEMPS.value * 1.6 + k * 0.7 + b.i) * 0.03 * (1 - y / HAUT + 0.2); for (const h of b.coups) { const d = (x - h.x) ** 2 + (y - 0.5) ** 2 * 0.8; z += h.f * Math.exp(-d * 1.6) * Math.exp(-h.t * 4.5) * Math.cos(h.t * 16); } q.setZ(i, z); } q.needsUpdate = true;
  }
  return {
    async personnages(liste) {
      J = liste; B.splice(0).forEach((b) => { b.ami.jeter(); b.g.removeFromParent(); }); jetables.splice(0).forEach((o) => o.dispose()); if (decor) decor.removeFromParent(); decor = new THREE.Group(); monde.add(decor); const n = J.length; lw = largeur(n); total = Math.max(12, n * lw); const d = total * 0.9; CAP = d; L = d * 1.35 + 7;
      camera.position.set(0, 1 + d * 0.5, d * 0.88); camera.lookAt(0, 0.6, -d * 0.72); bateau.position.set(total * 0.55 + 14, EAU + 0.2, -78);
      J.forEach((j, i) => {
        const g2 = new THREE.Group(), x = (i - (n - 1) / 2) * lw, geo = new THREE.PlaneGeometry(lw - 0.25, HAUT, NX, NY).translate(0, HAUT / 2, 0), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * lw * 2.1, uv.getY(k) * HAUT * 2.1);
        const t2 = new THREE.Mesh(geo, matFilet), corde = new THREE.Mesh(fondre([p(cyl(0.035, 0.035, lw - 0.2, 6), "#f3ead8", 0, 0, 0, { rz: PI / 2 }).translate((lw - 0.2) / 2, 0, 0), ...Array.from({ length: 6 }, (_, k) => p(bille(0.15, 12, 8), k % 2 ? "#fffdf6" : j.couleur, (k / 5 - 0.5) * (lw - 0.7), 0, 0, { s: [1.35, 1, 1] }))]), MAT), plombs = new THREE.Mesh(fondre(Array.from({ length: 7 }, (_, k) => p(bille(0.09, 8, 6), "#5b6b75", (k / 6 - 0.5) * (lw - 0.5), 0.05, 0))), MAT), perches = new THREE.Mesh(fondre([-1, 1].flatMap((s) => [p(cyl(0.07, 0.08, 2.9, 8), "#8a5a34", s * (lw / 2 - 0.09), -0.2, 0), p(cyl(0.1, 0.1, 0.4, 10), j.couleur, s * (lw / 2 - 0.09), 2.25, 0)])), MAT); jetables.push(geo, corde.geometry, plombs.geometry, perches.geometry); corde.position.y = HAUT; corde.castShadow = perches.castShadow = true;
        const leve = new THREE.Group(); leve.add(t2, corde, plombs); g2.add(leve, perches); g2.position.x = x; const ami = creerAmi(j, { taille: 1.95, niveau: n > 3 ? 1 : 0 }); ami.g.position.set(lw / 2 - 0.62, 0, 1.15); g2.add(ami.g); const halo = new THREE.Mesh(memo.halo ||= new THREE.RingGeometry(0.42, 0.56, 24).rotateX(-PI / 2), memo.mh ||= new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, depthWrite: false })); halo.position.set(lw / 2 - 0.62, EAU + 0.02, 1.15); halo.renderOrder = 2; g2.add(halo); decor.add(g2);
        B.push({ i, g: g2, x, leve, toile: t2, ami, halo, coups: [], y: 0, dt: 0, sorties: [], joie: 0, trou: 0, geste: 0 });
      });
      await Promise.all(B.map((b) => b.ami.pret));
    },
    monter(E, liste) { J = liste; },
    evenement(e) {
      const b = B[e.i]; if (!b) { if (e.t === "maree" || e.t === "releve") B.forEach((q) => { q.sorties = []; }); return; }
      const x0 = b.x + (e.dx || 0) * lw; if (e.t === "pris" || e.t === "bloque") { b.coups.push({ x: 0, f: e.t === "bloque" ? 0.9 : 0.6, t: 0 }); jets(x0, EAU, 0.1, e.t === "bloque" ? 14 : 8, "#ffffff", 4); } if (e.t === "tient") { b.coups.push({ x: Math.random() - 0.5, f: 0.7, t: 0 }); jets(x0, EAU, 0.1, 6, "#ffffff", 3); }
      if (e.t === "pris") { b.joie = e.note === "parfait" ? 0.55 : 0.3; if (e.note === "parfait") for (let i = 0; i < 9; i++) W.eclats.ajouter(b.x, 1.2, 0.2, ["#ffd23f", "#ffffff", J[e.i].couleur][i % 3], (Math.random() - 0.5) * 4, 2 + Math.random() * 3, Math.random() * 2, 0.6, 0.3, 1, 0.5); }
      if (e.t === "piege") { b.coups.push({ x: 0, f: 1.1, t: 0 }); jets(b.x, EAU, 0, 18, e.id === "phoque" ? "#cfd8dd" : "#ffd0c0", 6); } if (e.t === "vide") b.coups.push({ x: 0, f: -0.35, t: 0 }); if (e.t === "tire") { b.geste = 0.16; if (Math.random() < 0.6) jets(b.x + (Math.random() - 0.5) * lw * 0.7, EAU, 0.2, 3, "#ffffff", 2.4); }
      if (e.t === "haut") { b.joie = 3; for (let i = 0; i < 30; i++) W.eclats.ajouter(b.x, 2.6, 0.4, ["#ffd23f", "#ff7b54", "#7dffb0", J[e.i].couleur][i & 3], (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 3, 0.9, 0.35, 1, 0.5); }
    },
    image(E, dt, etape) {
      t += dt; for (const k in lots) lots[k].count = 0; cercles.count = croix.count = taches.count = 0; const P = PASSAGE[Math.min(2, E.m)], T = E.t, enMer = E.phase === "maree" && etape !== "regle" && etape !== "compte";
      B.forEach((b, i) => {
        const f = E.F[i]; if (!f) return; b.dt = dt; b.joie = Math.max(0, b.joie - dt); b.geste = Math.max(0, b.geste - dt); const releve = E.phase === "releve", y = releve ? f.leve * 1.55 + (b.geste > 0 ? 0.06 : 0) : E.phase === "pose" && etape === "jeu" && T < 0.7 && E.m > 0 ? 1.55 * (1 - T / 0.7) : 0; b.y += (y - b.y) * doux(14, dt); b.leve.position.y = b.y; filet(b); b.toile.material = matFilet;
        /* les prises restent dans les mailles ; à la relève, elles sautent dans le panier */
        const part = f.haut ? Math.min(1, Math.max(0, (T - f.haut - 0.35) / 0.8)) : 0; f.filet.slice(-16).forEach((s, k) => { const h = (k * 0.381 + 0.13) % 1, v = (k * 0.618 + 0.2) % 1, e = longueur(s.id, s.kg) * 0.82 * (1 - part * 0.6), px = b.x + (h - 0.5) * (lw - 1.3), py = 0.3 + v * 1.05 + b.y; if (part < 1) poser(s.id, px + (b.x + lw / 2 - 0.62 - px) * part, py + Math.sin(part * PI) * 1.1 - part * 0.3, 0.16 + part, (k % 2 ? PI : 0) + Math.sin(t * 5 + k) * 0.06, (k % 3 - 1) * 0.3 + Math.sin(t * 9 + k * 2) * 0.05, e, /sole|turbot|raie/.test(s.id) ? 1.1 : 0); });
        if (enMer) E.suite.forEach((s, k) => {
          const u = (s.t - T) / P, etat = f.fait[k]; if (u > 1 || u < -0.75 || etat === "pris") return; const l = longueur(s.id, s.kg), ph = /sole|turbot|raie|crabe/.test(s.id), e = l * (s.id === "phoque" ? 1.15 : 1.3), x = b.x + s.dx * lw + Math.sin(u * 9 + k) * 0.12, piege = !bon(s.id); let z = -u * L - e * 0.42, h = s.id === "crabe" ? 0.12 : ph ? 0.2 + Math.sin(t * 4 + k) * 0.05 : 0.36, ry = -PI / 2 + (k % 2 ? 0.5 : -0.5), rz = 0;
          if (etat === "lutte") { z = -0.32 + Math.sin(t * 34) * 0.06; ry += Math.sin(t * 26) * 0.45; h += Math.abs(Math.sin(t * 15)) * 0.25; } else if (etat === "piege") { const q = Math.max(0, T - s.t); z = -0.5 - q * 9; ry += PI; } else if (etat === "file") z = Math.max(0, z); else if (s.id === "phoque" && u < 0.16) { const q = (0.16 - u) / 0.5; if (q < 1) { h = 0.36 + Math.sin(q * PI) * 2.5; rz = 0.9 - q * 1.8; } }
          if (s.id === "crabe") ry = Math.sin(t * 12) * 0.12; if (z > 2.4) return; const ap = Math.min(1, (1 - u) * 6, (2.4 - z) / 1.1); poser(s.id, x, h, z, ry, rz, e * ap); marque(taches, x, 0.03, z, e * 0.55); if (piege && etat !== "piege" && u > -0.05) marque(croix, x, Math.max(EAU, h) + (s.id === "phoque" ? 0.95 : 0.62), z, 0.5 * ap, null, true);
          if (!etat && !piege && u > -0.02 && (s.t - T) < 1.15) { const q = Math.max(0, s.t - T) / 1.15; marque(cercles, b.x + s.dx * lw, EAU + 0.06, -0.35, 0.62 + q * 1.5, s.t - T < 0.1 ? "#ffffff" : "#59ffa6"); }
        });
        const fete = etape === "fin" || etape === "regle" || (f.haut && releve), a2 = fete ? PI / 2 - 0.2 : -PI / 2, tape = Math.max(b.geste * 5, f.touche * 3.4); b.ami.animer({ cap: a2, vit: 0, win: etape === "fin" || (f.haut > 0 && releve), salue: etape === "regle", etourdi: f.trou > 0, pose: fete ? null : (r) => { for (const m of r.arms) { plier(m.sh, 0, 0, 0.95 + Math.min(0.9, tape), 0.7); plier(m.el, 0, 0, 0.4, 0.7); } plier(r.torso, 0, 0, releve ? -0.12 + tape * 0.3 : 0.12 - (b.joie > 0 ? 0.25 : 0), 0.4); } }, dt); b.halo.scale.setScalar(1 + (t * 0.8 + i * 0.3) % 1 * 0.5);
        b.toile.scale.y = f.trou > 0 ? 0.55 + Math.sin(t * 20) * 0.02 : b.toile.scale.y + (1 - b.toile.scale.y) * doux(6, dt);
      });
      for (const k in lots) lots[k].instanceMatrix.needsUpdate = true; for (const m of [cercles, croix, taches]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      bateau.position.x -= dt * 0.7; if (bateau.position.x < -110) bateau.position.x = 110; bateau.position.y = EAU + 0.2 + Math.sin(t) * 0.12; bateau.rotation.y = PI; oiseaux.forEach((q, i) => { const { ai, ph } = q.userData, an = t * 0.35 + ph; q.position.set(Math.cos(an) * (14 + i * 4) - 4, 7 + i, -34 + Math.sin(an) * 9); q.rotation.y = -an - PI / 2; ai.forEach((m, k) => { m.rotation.x = (k ? -1 : 1) * Math.sin(t * 6 + ph) * 0.5; }); });
      W.dessiner(dt, [{ camera }]);
    },
    tete(i) { return B[i] ? W.projeter({ x: B[i].x, y: 2.5, z: 0 }, camera) : null; }, point(i, dx, y, z = 0) { return W.projeter({ x: B[i].x + dx * lw, y, z }, camera); }, stats: W.stats, camera
  };
}
