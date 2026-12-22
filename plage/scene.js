/* Les Jeux de la plage — rendu 3D : personnages (avatars des amis), caméra qui garde toujours tout le monde dans l'image, qualité adaptative.
   scene.monter(E, joueurs)  prépare une épreuve      scene.image(dt)  dessine      scene.evenement(e)  effets
   Un personnage = 1 appel de dessin ; anneau, jauges et objets sont des lots (InstancedMesh). */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerModele, poserDebout, libererModele, aUnModele, texPortrait } from "../boum/persos.js";
import { encre } from "../commun/amis.js";
import { creerDecor, LIEUX, hauteurPlage } from "./decor.js";
import { Lot, creerEffets } from "./lots.js";
import { VUES } from "./epreuves3d.js";
const TAILLE = 2, { PI, sin, cos, min, max } = Math, lerpA = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k;

export function creerScene(canvas) {
  const S = new THREE.Scene(), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.3, 520);
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.info.autoReset = true;
  const decor = creerDecor(S), effets = creerEffets(S); let ratioMax = min(devicePixelRatio || 1, 1.5), ratio = ratioMax, W = 0, H = 0, T = 0, moy = 16, tq = 0;
  let P = [], E = null, vue = null, haut = 0, groupe = null, lots = [], secousse = 0, version = 0, podium = null, survol = 0; const vc = new THREE.Vector3(), pos = new THREE.Vector3(0, 9, 22), cible = new THREE.Vector3(), C = { D: 24, ox: 0, oy: 0, cx: 0, cy: 0, cz: 0, el: 0.6 };
  const anneau = new Lot(S, new THREE.RingGeometry(0.5, 0.68, 36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, opacity: 0.95 }), 24, { ordre: 4 }), barres = new Lot(S, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }), 120, { ordre: 30 });

  /* ---------- personnages ---------- */
  async function etiquette(j, numero) { // portrait cerclé de la couleur du joueur, et son numéro
    const c = document.createElement("canvas"); c.width = c.height = 192; const g = c.getContext("2d"), im = await texPortrait(j.char).catch(() => null);
    g.beginPath(); g.arc(96, 88, 84, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(96, 88, 77, 0, 7); g.fillStyle = j.couleur; g.fill(); g.save(); g.beginPath(); g.arc(96, 88, 64, 0, 7); g.fillStyle = "#fff6df"; g.fill(); g.clip();
    if (im && im.width) { const l = 134, h = (l * im.height) / im.width; g.drawImage(im, 96 - l / 2, 28, l, h); } else { g.fillStyle = j.couleur; g.font = "900 88px Nunito, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((j.nom || "?")[0].toUpperCase(), 96, 94); } g.restore();
    g.beginPath(); g.arc(150, 146, 40, 0, 7); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(150, 146, 34, 0, 7); g.fillStyle = j.couleur; g.fill(); g.fillStyle = encre(j.couleur); g.font = '900 44px "Luckiest Guy", "Trebuchet MS", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(numero, 150, 150);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.renderOrder = 20; return s;
  }
  function baigneur(j) { // sans modèle (invité, Calvin) : un petit baigneur tout simple, coloré
    const root = new THREE.Group(), m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }), p = (geo, mt, x, y, z, ou = root) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = true; ou.add(o); return o; }, corps = m(j.char === "calvin" ? "#33383e" : j.couleur || "#2183d6"), bot = j.char === "calvin", peau = m(bot ? "#5a6068" : "#f0c9a0"), fonce = bot ? new THREE.MeshBasicMaterial({ color: "#e8ff3a" }) : m("#27394a"); const legs = [], arms = [];
    for (const z of [-0.12, 0.12]) { const hip = new THREE.Group(), knee = new THREE.Group(), ankle = new THREE.Group(); hip.position.set(0, 0.48, z); hip.add(knee); knee.add(ankle); p(new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), peau, 0, -0.24, 0, hip); root.add(hip); legs.push({ hip, knee, ankle }); }
    for (const z of [-0.3, 0.3]) { const sh = new THREE.Group(), el = new THREE.Group(), wr = new THREE.Group(); sh.position.set(0, 0.92, z); sh.add(el); el.add(wr); p(new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), peau, 0, -0.2, 0, sh); root.add(sh); arms.push({ sh, el, wr, sd: Math.sign(z) }); }
    p(new THREE.CapsuleGeometry(0.24, 0.32, 6, 14), corps, 0, 0.74, 0); const head = new THREE.Group(); head.position.y = 1.02; root.add(head); p(new THREE.SphereGeometry(0.27, 18, 14), peau, 0, 0.26, 0, head); p(new THREE.SphereGeometry(0.285, 18, 10, 0, 7, 0, 1.25), corps, 0, 0.29, 0, head); for (const z of [-0.09, 0.09]) p(new THREE.SphereGeometry(0.035, 8, 6), fonce, 0.25, 0.25, z, head);
    return { root, legs, arms, head, simple: true, piedY: 0, hauteur: 1.6 };
  }
  async function personnages(joueurs) {
    const cle = JSON.stringify(joueurs.map((j) => [j.cle, j.char, j.nom, j.numero])); if (P.cle === cle) return P.pret; const v = ++version; // mêmes joueurs relancés pendant le chargement : on attend le chargement en cours
    P.forEach((p) => { S.remove(p.g); libererModele(p.rig); p.label && (p.label.material.map.dispose(), p.label.material.dispose()); });
    P = joueurs.map((j) => { const g = new THREE.Group(), pli = new THREE.Group(); g.add(pli); S.add(g); return { j, g, pli, rig: null, label: null, x: 0, y: 0, z: 0, dir: 0, joie: 0, triste: 0, ev: null, tir: 0 }; }); P.cle = cle; const niveau = joueurs.length <= 8 ? 0 : 1, L = P;
    return L.pret = Promise.all(L.map(async (p, i) => { let rig = null; try { if (aUnModele(p.j.char)) rig = await creerModele(p.j.char, niveau); } catch (e) { console.warn("Modèle absent :", p.j.char); } const s = await etiquette(p.j, p.j.numero || i + 1);
      if (v !== version || L !== P) { libererModele(rig); return; } p.rig = rig || baigneur(p.j); p.e = TAILLE / p.rig.hauteur; if (p.j.char === "cesar") p.e *= 0.85; p.rig.root.scale.setScalar(p.e); p.rig.root.position.y = p.rig.piedY * p.e; p.rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); p.pli.add(p.rig.root); p.label = s; s.scale.setScalar(0.92); s.position.y = TAILLE + 0.62; p.g.add(s); }));
  }
  const couleur = (i) => (vue && vue.equipes && E.F[i].camp != null ? vue.equipes[E.F[i].camp] : P[i] ? P[i].j.couleur : "#ffffff");

  /* ---------- une épreuve ---------- */
  function vider() { lots.forEach((l) => { l.m.geometry.dispose(); l.retirer(); }); lots = []; if (groupe) { S.remove(groupe); groupe.traverse((o) => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); } groupe = new THREE.Group(); S.add(groupe); vue = null; podium = null; }
  const ctx = { decor, effets, temps: () => T, couleur, get groupe() { return groupe; }, mat: (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), lot: (g, m, n, o) => { const l = new Lot(S, g, m, n, o); lots.push(l); return l; },
    jauge(i, v, c, zone) { const p = P[i]; if (!p) return; const x = p.x, y = p.y + TAILLE + 1.32, z = p.z, l = P.length > 12 ? 0.95 : 1.25, r = { rx: -C.el }; barres.mettre(x, y, z, { ...r, sx: l + 0.14, sy: 0.3, c: "#ffffff" }); barres.mettre(x, y, z, { ...r, sx: l, sy: 0.17, c: zone ? "#f0b9b0" : "#c9d3da" });
      if (zone) { barres.mettre(x + ((zone[0] + zone[1]) / 2 - 0.5) * l, y, z, { ...r, sx: (zone[1] - zone[0]) * l, sy: 0.24, c: "#27b05a" }); barres.mettre(x + (v - 0.5) * l, y, z, { ...r, sx: 0.07, sy: 0.42, c }); } else barres.mettre(x + (v - 1) * 0.5 * l, y, z, { ...r, sx: max(0.001, v) * l, sy: 0.17, c }); } };
  function monter(etat) { vider(); E = etat; vue = VUES[E.id](ctx, E); decor.placer(E.id, vue.lieu && vue.lieu.bancs); if (E.id === "maree") decor.niveau(E.niveau); decor.ombre(E.id === "sac" ? 26 : E.id === "chars" ? 28 : 20, E.id === "sac" ? -4 : -1); E.F.forEach((f, i) => { const p = P[i]; if (!p) return; Object.assign(p, { x: f.x, y: f.y, z: f.z, dir: f.dir, joie: 0, triste: 0, ev: null, tir: 0 }); p.g.visible = true; p.pli.rotation.set(0, 0, 0); p.pli.position.set(0, 0, 0); }); survol = 1; moy = 16; tq = -2; cadrer(1); }
  /* tout le monde sur la plage, les trois premiers devant : décor des scores */
  function feter(ordre, dessous = -0.1) { vider(); haut = dessous; E = null; decor.placer("podium"); decor.ombre(18); podium = ordre; ordre.forEach((i, k) => { const p = P[i]; if (!p) return; const l = 10; if (k < 3) { p.x = [0, -2.2, 2.2][k]; p.z = [2.5, 3.2, 3.4][k]; } else { const q = k - 3, r = Math.floor(q / l), c = q % l, m = min(l, ordre.length - 3 - r * l); p.x = (c - (m - 1) / 2) * 1.75; p.z = -0.8 - r * 2; } p.y = 0; p.dir = PI / 2; p.joie = k < 3 ? 99 : 0; p.g.visible = true; p.pli.rotation.set(0, 0, 0); p.pli.position.set(0, 0, 0); }); survol = 0; cadrer(1); }

  /* ---------- caméra : la plus proche qui contient tous les points du cadre (calcul exact), marges pour les bandeaux ---------- */
  function cadrer(k) {
    let pts, el; if (vue) { pts = vue.cadre(); el = vue.elev; if (vue.suivi) for (const f of E.F) pts.push([f.x, f.y + 2.2, f.z]); } else if (podium) { const n = P.length; pts = [[-4, 0, 4.2], [4, 0, 4.2], [0, 3.6, 2.5], ...(n > 3 ? [[-9, 3.4, -1], [9, 3.4, -1]] : [])]; el = 9; } else { pts = [[-13, 0, 7], [13, 0, 7], [0, 6, -10]]; el = 14; }
    el = (el * PI) / 180; const ca = cos(el), sa = sin(el), th = Math.tan((cam.fov * PI) / 360), tL = th * cam.aspect * 0.95, tH = th * (podium ? haut : 0.76), tB = th * (podium ? 0.86 : 0.7); let cx = 0, cy = 0, cz = 0; for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; } cx /= pts.length; cy /= pts.length; cz /= pts.length;
    let a1 = -1e9, a2 = -1e9, b1 = -1e9, b2 = -1e9; for (const [x, y, z] of pts) { const u = x - cx, dy = y - cy, dz = z - cz, v = dy * ca - dz * sa, w = -dy * sa - dz * ca; a1 = max(a1, u - tL * w); a2 = max(a2, -u - tL * w); b1 = max(b1, v - tH * w); b2 = max(b2, -v - tB * w); }
    const D = max(9, (a1 + a2) / (2 * tL), (b1 + b2) / (tH + tB)), ox = (a1 - a2) / 2, oy = (b1 - b2 + (tB - tH) * D) / 2;
    const q = { D, ox, oy, cx, cy, cz, el }; for (const n in q) C[n] += (q[n] - C[n]) * k;
    const s = secousse * 0.25, e2 = C.el + survol * 0.18, c2 = cos(e2), s2 = sin(e2), D2 = C.D * (1 + survol * 0.35), px = C.cx + C.ox, py = C.cy + C.oy * c2, pz = C.cz - C.oy * s2; pos.set(px + (Math.random() - 0.5) * s, py + s2 * D2 + (Math.random() - 0.5) * s, pz + c2 * D2); cible.set(px, py, pz); cam.position.copy(pos); cam.lookAt(cible);
  }

  /* ---------- animation d'un personnage ---------- */
  function animer(p, f, i, dt) {
    const r = p.rig; if (f) { const k = 1 - Math.exp(-dt * 28); p.x += (f.x - p.x) * k; p.z += (f.z - p.z) * k; p.y += (f.y - p.y) * min(1, k * 1.4); p.dir = lerpA(p.dir, f.dir, k); if (Math.hypot(f.x - p.x, f.z - p.z) > 4) { p.x = f.x; p.z = f.z; } }
    p.g.position.set(p.x, p.y, p.z); p.pli.rotation.y = -p.dir; if (!r) return; p.joie = max(0, p.joie - dt); p.triste = max(0, p.triste - dt); p.tir = max(0, p.tir - dt); if (p.ev) p.ev.age += dt;
    const id = E && E.id, ko = f && f.ko > 0, assis = f && ((vue && vue.assis) || (id === "serviettes" && f.pris >= 0)), gagne = p.joie > 0; r.joyeux = !!f; let pli = 0, haut = 0;
    if (r.simple) { const a = f ? f.ph : T * 2, m = f ? f.m : 0; r.legs.forEach((L, q) => { L.hip.rotation.z = assis ? 1.5 : sin(a + q * PI) * 0.7 * m; }); r.arms.forEach((L, q) => { L.sh.rotation.z = gagne ? 2.8 : -sin(a + q * PI) * 0.7 * m; L.sh.rotation.x = L.sd * (gagne ? -0.4 : -0.15); }); if (gagne) haut += Math.abs(sin(T * 7)) * 0.18; }
    else {
      poserDebout(r, { marche: f && !assis ? f.m : 0, phaseMarche: f ? f.ph : 0, spin: ko && id !== "chars", win: gagne && !assis, ev: p.ev, wave: !f && !podium }, dt);
      if (assis) { r.legs.forEach((L) => { L.hip.rotation.z = 1.5; L.knee.rotation.z = -0.35; L.ankle.rotation.z = 0.3; }); r.arms.forEach((A) => { A.sh.rotation.z = gagne ? 2.7 : 1; A.el.rotation.z = gagne ? 0.2 : 0.5; }); r.torso.rotation.z = 0.16; }
      if (vue && vue.sacs && !ko && f.fin == null) r.arms.forEach((A) => { A.sh.rotation.z = 0.55; A.el.rotation.z = 0.95; });
      if (id === "volley" && !ko) { const pres = E.bulles.some((b) => !(b.mort > 0) && Math.hypot(b.x - f.x, b.z - f.z) < 2.2 && b.y < 5) || f.y > 0.1; if (pres) r.arms.forEach((A) => { A.sh.rotation.z = 2.75; A.el.rotation.z = 0.25; }); }
      if (p.tir > 0) { const u = 1 - p.tir / 0.5; r.arms[1].sh.rotation.z = u < 0.4 ? -1.3 * (u / 0.4) : -1.3 + 2.9 * min(1, (u - 0.4) / 0.35); r.torso.rotation.y = u < 0.4 ? -0.5 * (u / 0.4) : -0.5 + 0.9 * min(1, (u - 0.4) / 0.35); }
      if (p.triste > 0 && r.visage) r.visage.exprimer("decu");
      if (f && f.out) r.arms.forEach((A) => { A.sh.rotation.z = 1.2 + sin(T * 5 + i) * 0.3; });
    }
    const jambe = r.legs && r.legs[0] ? (r.simple ? 0.42 : 0.4) : 0.4; if (assis) haut -= jambe * (id === "chars" ? 0.62 : 1.05); if (f && vue && vue.sacs && ko) { pli = -1.35 * min(1, f.ko * 5); haut += 0.12; } else if (f && f.air >= 0 && vue && vue.sacs) pli = -0.12; else if (f && f.elan < 0.34 && id !== "chars" && !f.out) { pli = -0.95 * sin(min(1, f.elan / 0.34) * PI); haut += 0.18 * sin(min(1, f.elan / 0.34) * PI); }
    if (id === "chars" && f) p.pli.rotation.x = 0; r.root.rotation.z = pli; r.root.position.y = r.piedY * p.e + haut; if (r.simple) r.root.rotation.y = 0;
    if (p.label) { const s = min(1.55, max(0.85, C.D * 0.031)); p.label.scale.setScalar(s); p.label.position.y = TAILLE + (assis ? 0.05 : 0.18) + s * 0.5 + (id === "chars" ? 1.9 : 0) + haut * 0.6; p.label.visible = !podium; }
  }
  function image(dt) {
    T += dt; const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (w !== W || h !== H || R.getPixelRatio() !== ratio) { W = w; H = h; R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    secousse = max(0, secousse - dt * 2.5); survol = max(0, survol - dt * 0.35); decor.maj(T, dt); barres.debut(); anneau.debut();
    P.forEach((p, i) => { const f = E ? E.F[i] : null; if (!E && !podium) { p.g.visible = false; return; } animer(p, f, i, dt); const y = E && E.id === "maree" ? (f.out ? -9 : max(p.y, E.niveau) + 0.06) : f && f.y > 0 && E.id !== "maree" ? 0.05 : p.y + 0.05; anneau.mettre(p.x, y, p.z, { c: couleur(i), e: E && E.id === "chars" ? 1.5 : 1 }); });
    if (vue) vue.image(dt); anneau.fin(); barres.fin(); effets.maj(dt); cadrer(min(1, dt * (vue && vue.suivi ? 3 : 2.2))); R.render(S, cam);
    moy += (min(dt * 1000, 60) - moy) * 0.03; tq += dt; if (tq > 3 && moy > 24 && ratio > 0.7) { ratio = max(0.7, ratio - 0.15); tq = 0; if (ratio < 0.9) { decor.soleil.shadow.mapSize.set(1024, 1024); if (decor.soleil.shadow.map) { decor.soleil.shadow.map.dispose(); decor.soleil.shadow.map = null; } } } else if (tq > 14 && moy < 17.5 && ratio < ratioMax) { ratio = min(ratioMax, ratio + 0.1); tq = 0; }
  }
  const ecran = (x, y, z) => { vc.set(x, y, z).project(cam); return { x: ((vc.x + 1) / 2) * W, y: ((1 - vc.y) / 2) * H }; };
  function evenement(e) {
    if (vue && vue.evt) vue.evt(e); const p = P[e.i], c = p && couleur(e.i), CONF = ["#ffc93a", "#ff6b5b", "#4bb3e6", "#6fce8b", "#ffffff"];
    if (e.t === "choc") { effets.gerbe(e.x, 0.9 + (p ? p.y : 0), e.z, "#ffe9b0", 9, 2.6); secousse = max(secousse, 0.12); }
    if (e.t === "plouf") { effets.gerbe(e.x, E.niveau + 0.1, e.z, ["#ffffff", "#9fe0ea"], 34, 5, 1.3); effets.rond(e.x, E.niveau + 0.07, e.z, 2.4); }
    if (e.t === "ramasse" || e.t === "assis") effets.gerbe(e.x, 0.6, e.z, e.v > 1 ? "#ffc21f" : c, e.v > 1 ? 18 : 7, 2.4);
    if (e.t === "vol") { effets.gerbe(e.x, 1.4, e.z, ["#ffffff", "#ff9d8a"], 22, 3.4); if (p) p.triste = 2; secousse = 0.35; }
    if (e.t === "saut" && e.bien) effets.gerbe(p.x, 0.1, p.z, "#ffd76a", 6, 1.7); if (e.t === "chute") effets.gerbe(e.x, 0.2, e.z, "#e2c48c", 14, 2.4);
    if (e.t === "arrivee") { p.joie = 9; effets.gerbe(p.x, 2, p.z, CONF, 26, 4); } if (e.t === "sauve") p.joie = 9;
    if (e.t === "etage") { p.ev = { nom: "pose", age: 0 }; if (e.bien) effets.gerbe(E.F[e.i].tx, 0.3 + E.F[e.i].tours.length * 0.17, E.F[e.i].tz, "#ffc93a", 12, 2.2); } if (e.t === "ecroule") { effets.gerbe(e.x, e.y + 0.3, e.z, ["#e2c48c", "#cfa968"], 24, 3); p.triste = 1.2; }
    if (e.t === "frappe") effets.gerbe(e.x, e.y - 0.9, e.z, e.fort ? "#ffc93a" : "#ffffff", e.fort ? 18 : 8, 2.6); if (e.t === "point") { effets.gerbe(e.x, 0.6, e.z, ["#bfeaff", "#ffd6f2", "#ffffff"], 40, 5); secousse = 0.4; E.F.forEach((f, i) => { if (P[i]) (f.camp === e.camp ? (P[i].joie = 1.3) : (P[i].triste = 1.3)); }); }
    if (e.t === "lance") p.tir = 0.5; if (e.t === "bond") { effets.rond(e.x, -0.25, e.z, 1.1, c); effets.gerbe(e.x, -0.2, e.z, "#ffffff", 5, 1.8); } if (e.t === "cible") { effets.gerbe(e.x, 0.4, e.z, CONF, 26, 4); p.joie = 1; } if (e.t === "coule") effets.rond(e.x, -0.25, e.z, 1.8);
  }
  return { decor, personnages, monter, feter, image, evenement, ecran, tete: (i) => { const p = P[i]; return p ? ecran(p.x, p.y + TAILLE + 0.9, p.z) : null; }, cadrerNet: () => cadrer(1), sansSurvol: () => { survol = 0; }, accueil() { vider(); E = null; decor.placer("podium"); decor.ombre(20); cadrer(1); }, stats: () => ({ appels: R.info.render.calls, triangles: R.info.render.triangles, ms: +moy.toFixed(1), ratio }), hors: () => { cam.updateMatrixWorld(); return P.filter((p) => { vc.set(p.x, p.y + 0.8, p.z).project(cam); return Math.abs(vc.x) > 1 || Math.abs(vc.y) > 1; }).length; }, get pret() { return P.every((p) => p.rig); }, lieux: LIEUX, hauteurPlage };
}
