/* La Bagarre des Cabines — les corps : amis en 3D (modèles et cuisson de boum/persos.js), poses de combat codées, accessoires
   (frite, seau, ballon, parasol), liseré à la couleur du joueur, vêtements qui foncent quand ils sont trempés.
   creerCorps({ char, couleur, nom }) → corps.g (à placer dans la scène), corps.animer(vue, dt), corps.jeter()
   Repère des pilotes : ils regardent vers +x ; rotation.z positive = membre pendant qui part vers l'avant. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerModele, libererModele, texPortrait, aUnModele } from "../boum/persos.js";
import { PHYS } from "./regles.js";

const TAILLE = 2.08; // un peu plus grand que la boîte de collision : plus lisible, et les coups paraissent justes
const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)), mel = (a, b, k) => a + (b - a) * k;

/* ---------- accessoires (géométries partagées) ---------- */
const G = {}, M = {};
function rayures(c1, c2, n) { const c = document.createElement("canvas"); c.width = 128; c.height = 8; const g = c.getContext("2d"); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillRect(i * 128 / n, 0, 128 / n + 1, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function fabriquer() {
  if (G.frite) return;
  const courbe = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(0.02, -0.35, 0), new THREE.Vector3(0.1, -0.8, 0), new THREE.Vector3(0.26, -1.2, 0)]);
  G.frite = new THREE.TubeGeometry(courbe, 10, 0.085, 8); G.seau = new THREE.CylinderGeometry(0.24, 0.17, 0.36, 14, 1, true); G.fond = new THREE.CircleGeometry(0.17, 14); G.anse = new THREE.TorusGeometry(0.22, 0.018, 5, 12, Math.PI);
  G.ballon = new THREE.SphereGeometry(0.34, 18, 12); G.toile = new THREE.ConeGeometry(0.95, 0.42, 16, 1, true); G.manche = new THREE.CylinderGeometry(0.028, 0.028, 1.15, 6); G.anneau = new THREE.TorusGeometry(0.6, 0.18, 10, 24);
  M.ballon = new THREE.MeshLambertMaterial({ map: rayures("#fffdf6", "#e8433f", 6) }); M.toile = new THREE.MeshLambertMaterial({ map: rayures("#fffdf6", "#2183d6", 16), side: THREE.DoubleSide }); M.bois = new THREE.MeshLambertMaterial({ color: "#a9713f" });
  M.seau = new THREE.MeshLambertMaterial({ color: "#ffc933", side: THREE.DoubleSide }); M.eau = new THREE.MeshBasicMaterial({ color: "#5cc3ee" }); M.bouee = new THREE.MeshLambertMaterial({ map: rayures("#fffdf6", "#e8433f", 8) }); M.bouee.map.wrapS = THREE.RepeatWrapping;
}
export const accessoires = () => { fabriquer(); return { G, M }; };

/* liseré : la même peau, gonflée le long des normales et vue de dos, dans la couleur du joueur */
function matLisere(couleur) {
  const m = new THREE.MeshBasicMaterial({ color: couleur, side: THREE.BackSide, fog: false });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * 0.022;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 loin = projectionMatrix * (mvPosition - vec4(0., 0., .3, 0.)); gl_Position.z = loin.z / loin.w * gl_Position.w;"); // repoussé de 30 cm en profondeur seulement : il ne ressort plus entre deux mèches
  }; // avant le squelette : le gonflement tourne avec les membres
  return m;
}

/* bonhomme de secours (invité, ou ami sans modèle) : mêmes articulations que les pilotes, visage = portrait ou initiale */
function creerBonhomme(info) {
  const peau = new THREE.MeshLambertMaterial({ color: "#f2c6a0" }), tissu = new THREE.MeshLambertMaterial({ color: info.couleur }), short = new THREE.MeshLambertMaterial({ color: "#26415f" }), geos = [];
  const noeud = (p, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; }, piece = (p, geo, mat, y, x = 0) => { geos.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); p.add(m); return m; };
  const root = new THREE.Group(), pelvis = noeud(root, 0, 0.52, 0), torso = noeud(pelvis, 0, 0.06, 0), head = noeud(torso, 0, 0.46, 0);
  piece(pelvis, new THREE.SphereGeometry(0.17, 12, 8), short, 0); piece(torso, new THREE.CapsuleGeometry(0.175, 0.2, 4, 12), tissu, 0.2);
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const dessin = (im) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(128, 128, 116, 0, 7); g.clip(); g.fillStyle = im ? "#dff1f5" : info.couleur; g.fillRect(0, 0, 256, 256); if (im) { const s = Math.min(im.width, im.height * 0.8); g.drawImage(im, (im.width - s) / 2, 0, s, s, 8, 8, 240, 240); } else { g.fillStyle = "#fff"; g.strokeStyle = "#14304f"; g.lineWidth = 10; g.font = "900 150px Nunito, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; const l = (Array.from(info.nom || "?")[0] || "?").toUpperCase(); g.strokeText(l, 128, 138); g.fillText(l, 128, 138); } g.restore(); t.needsUpdate = true; };
  dessin(null); texPortrait(info.char).then((im) => im && dessin(im));
  piece(head, new THREE.SphereGeometry(0.25, 16, 12), peau, 0.24); const visage = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5 })); visage.position.set(0.12, 0.25, 0.24); visage.rotation.y = 0.45; head.add(visage); geos.push(visage.geometry); const envers = visage.clone(); envers.position.z = -0.24; envers.rotation.y = Math.PI - 0.45; head.add(envers); // un visage de chaque côté : visible aussi quand il regarde à gauche
  const bras = [-1, 1].map((sd) => { const sh = noeud(torso, 0, 0.36, sd * 0.2); sh.rotation.order = "YXZ"; piece(sh, new THREE.CapsuleGeometry(0.055, 0.14, 3, 8), tissu, -0.1); const el = noeud(sh, 0, -0.2, 0); piece(el, new THREE.CapsuleGeometry(0.05, 0.14, 3, 8), peau, -0.1); const wr = noeud(el, 0, -0.22, 0); piece(wr, new THREE.SphereGeometry(0.07, 8, 6), peau, -0.02); return { sh, el, wr, fing: null, sd }; });
  const legs = [-1, 1].map((sd) => { const hip = noeud(pelvis, 0, -0.06, sd * 0.09); piece(hip, new THREE.CapsuleGeometry(0.075, 0.1, 3, 8), short, -0.1); const knee = noeud(hip, 0, -0.22, 0); piece(knee, new THREE.CapsuleGeometry(0.058, 0.12, 3, 8), peau, -0.09); const ankle = noeud(knee, 0, -0.2, 0); piece(ankle, new THREE.SphereGeometry(0.075, 8, 6), tissu, 0, 0.03); return { hip, knee, ankle }; });
  return { root, pelvis, torso, head, arms: bras, legs, stars: null, lids: [], nextBlink: 1, t: 0, pelvisY: 0.52, piedY: 0.03, hauteur: 1.32, secours: true, jeter() { geos.forEach((x) => x.dispose()); t.dispose(); [peau, tissu, short].forEach((m) => m.dispose()); } };
}

export function creerCorps(info, niveau = 0) {
  fabriquer();
  const g = new THREE.Group(), pivot = new THREE.Group(), socle = new THREE.Group(); g.add(pivot); pivot.add(socle); // pivot : au centre du corps, pour les roulades et les vols planés
  const C = { g, pret: false, fini: false, rig: null }, demi = PHYS.h / 2; pivot.position.y = demi; socle.position.y = -demi;
  const mats = []; let trempe = 0, dir = 0.35, rot = 0, marche = 0;
  const main = new THREE.Group(), autre = new THREE.Group();
  const frite = new THREE.Mesh(G.frite, new THREE.MeshLambertMaterial({ color: info.couleur })); const clair = new THREE.Color(info.couleur); if (clair.getHSL({}).l < 0.42) frite.material.color.offsetHSL(0, 0.1, 0.22);
  const seau = new THREE.Group(); seau.add(new THREE.Mesh(G.seau, M.seau), new THREE.Mesh(G.anse, M.bois)); const eau = new THREE.Mesh(G.fond, M.eau); eau.rotation.x = -Math.PI / 2; eau.position.y = 0.1; eau.scale.setScalar(1.25); seau.add(eau); seau.children[1].position.y = 0.18;
  const ballon = new THREE.Mesh(G.ballon, M.ballon), parasol = new THREE.Group(), toile = new THREE.Mesh(G.toile, M.toile), manche = new THREE.Mesh(G.manche, M.bois); toile.position.y = 0.5; manche.position.y = 0.05; parasol.add(toile, manche);
  const bouee = new THREE.Mesh(G.anneau, M.bouee); bouee.rotation.x = Math.PI / 2; bouee.position.y = 0.06; bouee.scale.set(1.35, 1.35, 1);
  main.add(frite); autre.add(seau); socle.add(ballon, parasol, bouee); [seau, ballon, parasol, bouee].forEach((o) => { o.visible = false; });
  const lisere = matLisere(info.couleur);

  function installer(rig) {
    C.rig = rig; const ech = TAILLE / Math.max(1.15, Math.min(rig.hauteur, 2.2)) * (rig.hauteur < 1.15 ? Math.max(0.86, rig.hauteur / 1.15) : 1); C.ech = ech;
    rig.root.scale.setScalar(ech); rig.root.position.y = rig.piedY * ech; socle.add(rig.root);
    const peaux = []; rig.root.traverse((o) => { if (o.isMesh) peaux.push(o); });
    if (!rig.secours) peaux.forEach((m) => { m.material = m.material.clone(); mats.push(m.material); m.material.userData = { base: m.material.color.clone() }; const l = new THREE.SkinnedMesh(m.geometry, lisere); l.bind(m.skeleton, m.bindMatrix); l.frustumCulled = false; m.parent.add(l); });
    else peaux.forEach((m) => { if (m.geometry.type === "CircleGeometry") return; const l = new THREE.Mesh(m.geometry, lisere); l.position.copy(m.position); m.parent.add(l); mats.push(m.material); m.material.userData = { base: m.material.color.clone() }; });
    const e = 1 / ech; main.scale.setScalar(e); autre.scale.setScalar(e); rig.arms[1].wr.add(main); rig.arms[0].wr.add(autre); C.pret = true;
  }
  if (aUnModele(info.char)) creerModele(info.char, niveau).then((r) => { if (C.fini) { if (r) libererModele(r); return; } installer(r || creerBonhomme(info)); }); else installer(creerBonhomme(info));

  /* v = { etat, t, coup, phase: "av"|"act"|"ap", k (0..1 dans la phase), gros, arme, sol, vx, vy, vit, phaseMarche, dir, trempe, etourdi, compte, gagne, rd } */
  C.animer = (v, dt) => {
    dir += (v.dir - dir) * (1 - Math.exp(-dt * 26)); // demi-tour rapide mais lisible ; léger trois quarts face à la caméra
    socle.rotation.y = mel(-Math.PI + 0.42, -0.42, (dir + 1) / 2);
    const r = C.rig; if (!r) return; r.t += dt; const t = r.t, T = [], k0 = v.snap ? 1 : 1 - Math.exp(-dt * (v.etat === "attaque" ? 42 : 20)), set = (o, x, y, z) => { if (o) T.push([o, x, y, z]); };
    const [aL, aR] = r.arms, bras = (a, swing, abd, elb, curl = 0.9) => { set(a.sh, (Math.cos(swing) > 0 ? -a.sd : a.sd) * abd, 0, swing); set(a.el, 0, 0, elb); set(a.wr, 0, 0, 0); set(a.fing, 0, 0, curl * 1.5); };
    const jambe = (i, h, g2, c = 0) => { const L = r.legs[i]; set(L.hip, 0, 0, h); set(L.knee, 0, 0, -g2); set(L.ankle, 0, 0, c); };
    marche += (Math.min(1, v.sol ? v.vit / 6 : 0) - marche) * (1 - Math.exp(-dt * 14)); const m = marche, sw = Math.sin(v.phaseMarche), cw = Math.cos(v.phaseMarche);
    let bob = m * 0.045 * (Math.abs(cw) - 0.5), lean = 0, twist = 0.16 * m * sw, fwd = -0.2 * m, nod = 0, yaw = 0, tilt = 0, etoiles = false, plisse = 0, bascule = 0, tour = 0, ecrase = 1, incl = 0;
    let vF = true, vS = false, vB = false, vP = false, fz = 0, fe = 1;
    // de base : garde de bretteur, frite en avant ; course
    [0, 1].forEach((i) => { const sg = i ? -1 : 1, s1 = sg * sw, c1 = sg * cw; jambe(i, 0.8 * m * s1 + (1 - m) * (i ? 0.18 : -0.12), m * (0.2 + 1.15 * Math.max(0, c1)) + (1 - m) * 0.18, m * 0.2 * -s1); });
    const resp = Math.sin(t * 2.4 + info.numero); bras(aL, 0.35 - 0.9 * m * sw, 0.25, 0.9); bras(aR, 0.75 + 0.35 * m * sw + 0.04 * resp, 0.22, 1.05); fz = 0.5; bob += (1 - m) * 0.012 * resp;
    if (!v.sol) { // en l'air : bras levés à la montée, jambes qui pédalent à la chute
      const up = ease((v.vy + 4) / 12); bras(aL, mel(2.3, 0.6, up), mel(1, 0.35, up), 0.4); bras(aR, mel(2.1, 1.1, up), mel(0.8, 0.3, up), 0.6); jambe(0, mel(0.5, 1.15, up), mel(0.5, 1.5, up)); jambe(1, mel(-0.35, -0.25, up), mel(0.7, 0.5, up)); fwd = mel(0.08, -0.12, up); nod = mel(0.25, -0.15, up);
    }
    switch (v.etat) {
      case "attaque": {
        const p = v.phase, k = v.k, a = p === "av" ? ease(k) : p === "act" ? 1 : 1 - ease(k), prep = p === "av" ? ease(k * 1.4) : 0, f = p === "act" ? 1 : p === "ap" ? 1 - ease(k * 1.2) : 0;
        if (v.coup === "neutre") { bras(aR, p === "av" ? -0.2 : mel(0.9, 1.75, f), 0.12, p === "av" ? 1.6 : 0.1); fz = p === "av" ? 0.3 : 1.2 * f + 0.2; fwd = -0.22 * f; twist = 0.35 * f - 0.3 * prep; if (v.sol) jambe(1, 0.6 * f, 0.4 * f); }
        else if (v.coup === "cote" || v.coup === "airCote") { fe = 1 + 0.25 * a; bras(aR, p === "av" ? mel(0.8, -1.5, prep) : mel(1, 1.9, f), 0.5, p === "av" ? 0.5 : 0.05); fz = p === "av" ? -0.3 : 1 * f + 0.3; bras(aL, p === "av" ? 1.2 : -0.7 * f, 0.5, 0.4); twist = p === "av" ? -0.75 * prep : 0.75 * f; fwd = p === "av" ? 0.24 * prep : -0.4 * f; yaw = -twist * 0.7; if (v.sol) { jambe(0, p === "av" ? -0.2 : -0.7 * f, 0.3); jambe(1, p === "av" ? 0.4 : 0.8 * f, 0.5); bob -= 0.06; } }
        else if (v.coup === "haut" || v.coup === "airHaut") { vF = false; vS = true; const s = p === "av" ? mel(0.9, 0.1, prep) : mel(1.2, 3.05, p === "act" ? ease(k * 2.5) : f); bras(aL, s, 0.12, p === "av" ? 0.7 : 0.05); bras(aR, s, 0.12, p === "av" ? 0.7 : 0.05); fwd = p === "av" ? -0.35 * prep : 0.18 * f; nod = -0.35 * f + 0.2 * prep; if (v.sol) { bob -= 0.14 * prep; jambe(0, 0.5 * prep, 1 * prep); jambe(1, 0.5 * prep, 1 * prep); } else { jambe(0, -0.1, 0.2); jambe(1, 0.1, 0.4); } }
        else if (v.coup === "bas") { vF = false; vB = true; const s = p === "av" ? mel(1.4, 2.9, prep) : mel(1.2, 0.75, f); bras(aL, s, 0.15, 0.15); bras(aR, s, 0.15, 0.15); fwd = p === "av" ? 0.18 * prep : -0.75 * f; bob -= p === "av" ? 0 : 0.16 * f; jambe(0, 0.8 * f, 1.3 * f); jambe(1, 0.7 * f, 1.2 * f); ballon.position.set(p === "av" ? 0.15 : 0.55, p === "av" ? mel(1.2, 2.25, prep) : 0.35, 0); ecrase = p === "act" ? 0.9 : 1; }
        else if (v.coup === "airBas") { vF = false; vB = true; bras(aL, 0.35, 0.1, 0.1); bras(aR, 0.35, 0.1, 0.1); jambe(0, 1.6, 1.9); jambe(1, 1.6, 1.9); fwd = -0.3; const yB = p === "av" ? mel(0.6, 0.35, prep) : mel(0.35, -0.25, f); ballon.position.set(0.15, yB, 0); nod = 0.35; if (p === "av") bob = 0.1 * prep; }
        else if (v.coup === "airNeutre") { tour = (p === "av" ? 0 : p === "act" ? k * 2 : 2) * Math.PI * 2 * (v.dir > 0 ? 1 : 1); bras(aR, 1.55, 1.3, 0.05); bras(aL, 1.55, 1.3, 0.05); fz = 1.3; jambe(0, 0.3, 0.7); jambe(1, -0.1, 0.9); }
        else if (v.coup === "tir") { vF = p === "ap" && k > 0.5; vB = p === "av"; const s = p === "av" ? mel(1, 2.7, prep) : mel(1, 1.6, f); bras(aR, s, 0.15, p === "av" ? 0.9 : 0.1); bras(aL, 1.2, 0.2, 0.3); ballon.position.set(-0.05, mel(1.2, 1.95, prep), 0); twist = p === "av" ? -0.4 * prep : 0.5 * f; fwd = -0.3 * f; }
        if (v.gros && p === "av" && k > 0.35) incl = Math.sin(t * 70) * 0.02; // tremble d'effort : on voit venir le gros coup
        break;
      }
      case "garde": vF = false; vP = true; bras(aL, 1.25, 0.05, 0.5); bras(aR, 1.35, 0.05, 0.45); jambe(0, 0.55, 0.9, 0.3); jambe(1, -0.15, 0.6, 0.2); bob = -0.11; fwd = -0.12; nod = 0.12; break;
      case "roule": bascule = -Math.min(1, v.t / 20) * Math.PI * 2; vF = false; ecrase = 0.86; bras(aL, 1.4, 0.2, 1.9); bras(aR, 1.4, 0.2, 1.9); jambe(0, 2, 2.2); jambe(1, 2, 2.2); fwd = -0.7; nod = 0.5; break;
      case "esquive": tour = Math.min(1, v.t / 18) * Math.PI * 2; vF = false; bras(aL, 0.4, 1.5, 0.1); bras(aR, 0.4, 1.5, 0.1); jambe(0, 0.2, 0.3); jambe(1, -0.2, 0.8); break;
      case "etourdi": { const w = t * 19; bras(aL, 1.9 + Math.sin(w) * 1.1, 1.1, 0.4, 0.1); bras(aR, 1.9 + Math.cos(w) * 1.1, 1.1, 0.4, 0.4); jambe(0, 0.5 + 0.5 * Math.sin(w), 0.7); jambe(1, 0.3 + 0.5 * Math.cos(w), 0.6); nod = -0.35; yaw = Math.sin(t * 13) * 0.4; plisse = 1; etoiles = v.fort; bascule = v.fort ? rot : 0.35; break; }
      case "casse": etoiles = true; plisse = 0.7; vF = false; bras(aL, 0.1, 0.15, 0.1, 0.1); bras(aR, 0.1, 0.15, 0.1, 0.1); lean = Math.sin(t * 6) * 0.22; tilt = Math.sin(t * 5) * 0.4; nod = 0.25; break;
      case "glisse": bascule = Math.min(1, v.t / 8) * 1.25; bras(aL, 2.4 + Math.sin(t * 20) * 0.5, 0.9, 0.2, 0.1); bras(aR, 2.4 + Math.cos(t * 20) * 0.5, 0.9, 0.2, 0.6); jambe(0, 1.2, 0.2); jambe(1, 0.8, 0.3); plisse = 1; nod = -0.3; break;
      case "raide": if (v.sol) { bob -= 0.1; jambe(0, 0.7, 1.2, 0.4); jambe(1, 0.5, 1, 0.3); fwd = -0.2; } break;
      case "hisse": bras(aL, 2.8, 0.1, 0.4); bras(aR, 2.8, 0.1, 0.4); vF = false; jambe(0, 1.1, 1.4); jambe(1, 0.2, 0.7); fwd = -0.2; break;
      case "bouee": bras(aR, 2.7, 0.5 + Math.sin(t * 9) * 0.3, 0.3, 0.1); bras(aL, 0.8, 0.5, 0.4); vF = false; jambe(0, 1.35, 1.1); jambe(1, 1.25, 1.2); bob = -0.34; break;
    }
    if (v.gagne) { const b = Math.abs(Math.sin(t * 6)); bras(aL, 2.8 - 0.25 * b, 0.6, 0.1 + 0.5 * b); bras(aR, 2.8 - 0.25 * (1 - b), 0.6, 0.6 - 0.5 * b); bob = 0.14 * b; fz = 0; }
    else if (v.compte && v.etat === "libre") { yaw = Math.sin(t * 3 + info.numero) * 0.25; bob += Math.abs(Math.sin(t * 5 + info.numero)) * 0.035; }
    set(r.pelvis, 0, 0, 0); set(r.torso, lean, twist, fwd); set(r.head, tilt, yaw - twist * 0.6, -nod - fwd * 0.6);
    for (const [o, x, y, z] of T) { o.rotation.x += (x - o.rotation.x) * k0; o.rotation.y += (y - o.rotation.y) * k0; o.rotation.z += (z - o.rotation.z) * k0; }
    r.pelvis.position.y = r.pelvisY + bob; if (r.stars) { r.stars.scale.setScalar(etoiles ? 1.5 : 1e-4); if (etoiles) r.stars.rotation.y = t * 7; }
    if (r.lids && r.lids.length) { if (t > r.nextBlink + 0.13) r.nextBlink = t + 2 + (t * 7919 % 3); const bl = Math.max(t > r.nextBlink ? 1 : 0, plisse * 0.75); r.lids.forEach((l) => { l.scale.y = 0.08 + 0.92 * bl; }); }
    // vol plané : le corps tourne sur lui-même
    rot = v.etat === "etourdi" && v.fort ? rot + dt * 13 : 0; pivot.rotation.z = (v.dir > 0 ? 1 : -1) * bascule + incl; pivot.rotation.y = tour; const ey = ecrase * (v.impact ? 0.9 : 1); pivot.scale.set(v.impact ? 1.1 : 1, ey, 1); pivot.position.x = v.impact ? Math.sin(t * 90) * 0.06 : 0;
    main.rotation.z = fz; main.visible = vF && !v.objet; frite.scale.setScalar(fe); seau.visible = vS; eau.visible = v.phase === "av"; ballon.visible = vB; if (vB) ballon.rotation.z = t * 5; parasol.visible = vP; if (vP) { const s = Math.min(1, v.t / 5) * (0.62 + 0.38 * v.garde); parasol.position.set(0.52, 0.95, 0); parasol.rotation.z = -1.35; parasol.scale.setScalar(0.35 + 0.95 * s); toile.rotation.y = t * 1.5; }
    bouee.visible = v.etat === "bouee";
    // vêtements qui foncent et brillent un peu : plus trempé, plus sombre et plus bleu
    if (Math.abs(v.trempe - trempe) > 0.01 || v.clignote !== C.cl) { trempe = v.trempe; C.cl = v.clignote; const q = trempe * 0.55; mats.forEach((mt) => { const b = mt.userData.base; mt.color.setRGB(b.r * (1 - q * 0.75), b.g * (1 - q * 0.5), b.b * (1 - q * 0.15)); if (v.clignote) mt.color.lerp(new THREE.Color(1.6, 1.6, 1.6), 0.55); if (mt.isMeshStandardMaterial) mt.roughness = 0.85 - q * 0.9; }); }
  };
  C.jeter = () => { C.fini = true; if (g.parent) g.parent.remove(g); if (C.rig) { if (C.rig.secours) C.rig.jeter(); else libererModele(C.rig); } mats.forEach((m) => m.dispose()); lisere.dispose(); frite.material.dispose(); };
  return C;
}
