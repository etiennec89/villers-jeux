// Les amis qui se promènent : déplacement, saut, vélo, gestes, étiquette de nom, anneau de couleur au sol.
//   const M = creerMarcheurs(ville, 16) ; const m = await M.ajouter({ cle, char, nom, couleur, robot }, { x, z })
//   m.ix, m.iy = stick (-1 à 1, y vers le bas) ; M.maj(dt, (m) => lacet de la caméra qui le suit) ; M.vue(hauteur, points) avant chaque vue
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerOmbres } from "./monde.js";
import { sol } from "./terrain.js";
import { deplacer, degager, opaque } from "./collisions.js";
import { AMI, encre } from "../commun/amis.js";
import { cloner } from "../commun/modeles/catalogue.js";
import { creerModele, poserDebout, libererModele, aUnModele } from "../boum/persos.js";

export const PAS = 5.4, COURSE = 8, VELO = 13;   // mètres par seconde
const POLICE = "'Nunito','Segoe UI',system-ui,sans-serif";

function toile(l, h, f) { const c = document.createElement("canvas"); c.width = l; c.height = h; f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }
function etiquette(nom, couleur, robot) {
  const e = document.createElement("canvas").getContext("2d"); e.font = `900 46px ${POLICE}`; const t = robot ? "🤖 " + nom : nom, l = Math.min(420, Math.ceil(e.measureText(t).width) + 56);
  const m = toile(l, 76, (c) => { c.fillStyle = couleur; c.beginPath(); c.roundRect(4, 4, l - 8, 68, 34); c.fill(); c.lineWidth = 6; c.strokeStyle = "#fffdf6"; c.stroke(); c.fillStyle = encre(couleur); c.font = `900 46px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, l / 2, 41, l - 40); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false })); s.center.set(0.5, 0); s.renderOrder = 20; s.userData.large = l / 76; return s;
}
const EMOJIS = new Map(); const emoji = (e) => { if (!EMOJIS.has(e)) EMOJIS.set(e, toile(96, 96, (c) => { c.fillStyle = "#fffdf6"; c.beginPath(); c.arc(48, 48, 45, 0, 7); c.fill(); c.font = "56px 'Segoe UI Emoji','Noto Color Emoji',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(e, 48, 53); })); return EMOJIS.get(e); };

/** Invité sans modèle 3D : une petite silhouette d'estivant à sa couleur, canotier compris. */
function estivant(couleur) {
  const g = new THREE.Group(), M = (c) => new THREE.MeshLambertMaterial({ color: c }), pose = (geo, c, x, y, z, p = g) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); p.add(m); return m; };
  pose(new THREE.CapsuleGeometry(0.25, 0.42, 4, 14), couleur, 0, 0.92, 0); for (const y of [0.82, 1.0]) pose(new THREE.CylinderGeometry(0.257, 0.257, 0.06, 16), "#fffdf6", 0, y, 0);
  pose(new THREE.SphereGeometry(0.24, 18, 14), "#f0c49a", 0, 1.5, 0); for (const z of [-0.09, 0.09]) pose(new THREE.SphereGeometry(0.035, 8, 6), "#2b2018", 0.215, 1.53, z); pose(new THREE.SphereGeometry(0.045, 8, 6), "#e2a77c", 0.245, 1.46, 0);
  pose(new THREE.CylinderGeometry(0.36, 0.36, 0.035, 20), "#f3deaa", 0, 1.64, 0); pose(new THREE.CylinderGeometry(0.21, 0.22, 0.15, 18), "#f3deaa", 0, 1.72, 0); pose(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 18), couleur, 0, 1.68, 0);
  const j = [-0.12, 0.12].map((z) => { const h = new THREE.Group(); h.position.set(0, 0.62, z); g.add(h); pose(new THREE.CapsuleGeometry(0.085, 0.42, 3, 8), "#34507a", 0, -0.3, 0, h); return h; }), b = [-0.32, 0.32].map((z) => { const h = new THREE.Group(); h.position.set(0, 1.18, z); g.add(h); pose(new THREE.CapsuleGeometry(0.065, 0.36, 3, 8), "#f0c49a", 0, -0.22, 0, h); return h; });
  return { root: g, piedY: 0, hauteur: 1.8, simple: true, poser(s, t) { const a = Math.sin(s.phaseMarche) * 0.7 * s.marche; j[0].rotation.z = s.velo ? 1.1 + Math.sin(s.phaseMarche) * 0.4 : a; j[1].rotation.z = s.velo ? 1.1 - Math.sin(s.phaseMarche) * 0.4 : -a; b[0].rotation.z = s.velo ? 1.1 : s.win ? 2.8 + Math.sin(t * 12) * 0.3 : -a; b[1].rotation.z = s.velo ? 1.1 : s.win ? 2.8 - Math.sin(t * 12) * 0.3 : s.wave ? 2.7 : a; b[1].rotation.x = s.wave ? Math.sin(t * 11) * 0.4 : 0; } };
}
const vers = (o, k, v, f) => { o.rotation[k] += (v - o.rotation[k]) * f; };
/** Assis sur le vélo : par-dessus la pose debout. */
function enSelle(r, ph) { r.legs.forEach((L, i) => { const a = ph + i * Math.PI; L.hip.rotation.z = 1.02 + 0.42 * Math.sin(a); L.knee.rotation.z = -1.2 - 0.5 * Math.cos(a); L.ankle.rotation.z = 0.2; }); r.torso.rotation.z = -0.28; r.torso.rotation.y = 0; r.head.rotation.z = 0.16; r.arms.forEach((a) => { a.sh.rotation.set((a === r.arms[0] ? -a.sd : a.sd) * 0.12, 0, 1.12); vers(a.el, "z", 0.32, 1); }); }

export function creerMarcheurs(ville, max = 16) {
  const scene = ville.scene, liste = [], ombres = creerOmbres(scene, max); let t = 0;
  const anneaux = new THREE.InstancedMesh(new THREE.RingGeometry(0.52, 0.66, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), max), M4 = new THREE.Matrix4(), C = new THREE.Color(); anneaux.frustumCulled = false; anneaux.renderOrder = 3; anneaux.count = max; for (let i = 0; i < max; i++) { anneaux.setMatrixAt(i, M4.makeScale(0, 0, 0)); anneaux.setColorAt(i, C.set("#ffffff")); } scene.add(anneaux);
  const place = () => { for (let i = 0; i < max; i++) if (!liste.some((m) => m.n === i)) return i; return max - 1; };

  async function habiller(m) {
    const id = AMI[m.char] ? m.char : null, niveau = liste.length > 7 ? 1 : 0, r = (id && aUnModele(id) && await creerModele(id, niveau).catch(() => null)) || estivant(m.couleur);
    if (!liste.includes(m)) { if (!r.simple) libererModele(r); return; }
    r.root.traverse((o) => { o.castShadow = false; }); if (m.rig) { scene.remove(m.rig.root); if (!m.rig.simple) libererModele(m.rig); } m.rig = r; scene.add(r.root); m.eti.position.y = 0;
  }
  function ajouter(j, p) {
    const m = { cle: j.cle, char: j.char, nom: j.nom, couleur: j.couleur, robot: !!j.robot, n: place(), x: p.x, z: p.z, y: 0, ry: p.ry ?? 0, vy: 0, vx: 0, vz: 0, ix: 0, iy: 0, phase: 0, marche: 0, rig: null, velo: false, engin: null, dort: false, salut: 0, danse: 0, bulle: 0, trou: 0, eti: etiquette(j.nom, j.couleur, j.robot), emo: new THREE.Sprite(new THREE.SpriteMaterial({ sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false })) };
    degager(m); m.y = sol(m.x, m.z); m.emo.visible = false; m.emo.renderOrder = 21; scene.add(m.eti, m.emo); liste.push(m); anneaux.setColorAt(m.n, C.set(m.couleur)); anneaux.instanceColor.needsUpdate = true; m.pret = habiller(m); return m;
  }
  function retirer(cle) { const i = liste.findIndex((m) => m.cle === cle); if (i < 0) return; const m = liste.splice(i, 1)[0]; scene.remove(m.eti, m.emo); m.eti.material.map.dispose(); m.eti.material.dispose(); m.emo.material.dispose(); if (m.engin) scene.remove(m.engin); if (m.rig) { scene.remove(m.rig.root); if (!m.rig.simple) libererModele(m.rig); } ombres.poser(m.n, 0, 0, 0); anneaux.setMatrixAt(m.n, M4.makeScale(0, 0, 0)); anneaux.instanceMatrix.needsUpdate = true; }
  const bulle = (m, e, s = 1.6) => { m.emo.material.map = emoji(e); m.emo.material.needsUpdate = true; m.emo.visible = true; m.bulle = s; };
  const G = {
    sauter(m) { if (m.sautA) return false; m.vy = m.velo ? 4.6 : 6.4; m.sautA = true; m.danse = 0; return true; },
    saluer(m) { m.salut = 1.8; m.danse = 0; bulle(m, "👋"); },
    danser(m) { m.danse = m.danse > 0 ? 0 : 7; if (m.danse && m.velo) G.velo(m, false); if (m.danse) bulle(m, "🎵"); },
    sonner(m) { bulle(m, m.velo ? "🔔" : "📣", 1.1); },
    velo(m, oui = !m.velo) { m.velo = oui; m.danse = 0; if (oui && !m.engin) { m.engin = new THREE.Group(); scene.add(m.engin); cloner("velo").then((o) => { o.traverse((x) => { x.castShadow = false; }); if (m.engin) m.engin.add(o); }).catch(() => {}); } if (m.engin) m.engin.visible = oui; }
  };

  function avancer(m, dt, lacet) {
    let u = m.ix, v = m.iy, l = Math.min(1, Math.hypot(u, v)); if (m.dort) l = 0;
    if (l > 0.02) m.danse = 0;
    const s = Math.sin(lacet), k = Math.cos(lacet), h = Math.hypot(u, v) || 1, dx = (u * k + v * s) / h, dz = (-u * s + v * k) / h, but = l * (m.velo ? VELO : m.robot ? PAS * 0.62 : PAS + (COURSE - PAS) * Math.max(0, l - 0.7) / 0.3), f = 1 - Math.exp(-dt * (m.velo ? 2.6 : 11));
    m.vx += (dx * but - m.vx) * f; m.vz += (dz * but - m.vz) * f; let vit = Math.hypot(m.vx, m.vz);
    if (vit > 0.12) { const ax = m.x, az = m.z; deplacer(m, m.vx * dt, m.vz * dt, 0.35); const r = Math.hypot(m.x - ax, m.z - az) / dt; if (r < vit * 0.5) { m.vx *= 0.8; m.vz *= 0.8; } vit = r; if (l > 0.02 || m.velo) { let d = Math.atan2(-m.vz, m.vx) - m.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); m.ry += d * Math.min(1, dt * (m.velo ? 7 : 12)); m.penche = (m.penche || 0) + (Math.max(-0.35, Math.min(0.35, m.velo ? d * vit * 0.07 : 0)) - (m.penche || 0)) * Math.min(1, dt * 6); } }
    else { m.vx = m.vz = vit = 0; m.penche = 0; }
    m.vit = vit; m.marche += (Math.min(1, vit / 3) - m.marche) * Math.min(1, dt * 10); m.phase += dt * (m.velo ? vit * 0.85 : vit < 0.2 ? 0 : 5 + vit * 0.95);
    const g = sol(m.x, m.z); if (m.sautA || m.y > g + 0.3) { m.vy -= 19 * dt; m.y += m.vy * dt; if (m.y <= g) { m.y = g; m.vy = 0; m.sautA = false; } } else { m.vy = 0; m.y += (g - m.y) * Math.min(1, dt * 18); }
  }
  function maj(dt, lacetDe) {
    t += dt;
    for (const m of liste) {
      avancer(m, dt, lacetDe(m)); m.salut = Math.max(0, m.salut - dt); m.danse = Math.max(0, m.danse - dt);
      const danse = m.danse > 0, r = m.rig, haut = r ? r.hauteur : 1.7, assis = m.velo ? 0.3 : 0;
      if (r) {
        r.root.position.set(m.x, m.y + r.piedY + assis, m.z); r.root.rotation.set(0, m.ry + (danse ? Math.sin(t * 3.2) * 0.9 : 0), 0); if (m.velo) r.root.rotateX(m.penche || 0);
        const s = { marche: m.velo ? 0 : m.marche, phaseMarche: m.phase, wave: m.salut > 0, win: danse || m.joie > 0, dort: m.dort, velo: m.velo };
        if (r.simple) r.poser(s, t); else { poserDebout(r, s, dt); if (m.velo) enSelle(r, m.phase); else if (m.sautA) { r.legs[0].hip.rotation.z = 0.7; r.legs[0].knee.rotation.z = -1; r.legs[1].hip.rotation.z = -0.35; r.legs[1].knee.rotation.z = -0.7; } }
        if (m.joie > 0) m.joie -= dt;
      }
      if (m.velo && m.engin) { m.engin.position.set(m.x, m.y, m.z); m.engin.rotation.set(0, m.ry + Math.PI / 2, 0); m.engin.rotateZ(-(m.penche || 0)); }
      ombres.poser(m.n, m.x, m.z, m.velo ? 0.8 : 0.55); anneaux.setMatrixAt(m.n, M4.makeScale(1, 1, 1).setPosition(m.x, sol(m.x, m.z) + 0.07, m.z));
      m.eti.position.set(m.x, m.y + haut + assis + 0.28, m.z); if (m.bulle > 0) { m.bulle -= dt; m.emo.position.set(m.x, m.y + haut + assis + 0.28, m.z); m.emo.visible = m.bulle > 0; } m.eti.material.opacity = m.dort ? 0.55 : 1;
    }
    anneaux.instanceMatrix.needsUpdate = true;
  }
  /** À appeler avant chaque vue : taille des étiquettes (en pixels constants) et personnages trop loin cachés. h = hauteur de la vue en px, u = 1/100 de la largeur de l'écran, siens = clés des joueurs de cette vue (les autres ne sont nommés que de près), n = numéro de la vue. Les noms qui se chevauchent montent d'un cran. */
  const V = new THREE.Vector3();
  function vue(cam, h, u, siens = null, n = 0) {
    const f = 2 * Math.tan(cam.fov * Math.PI / 360) / h, px = Math.max(20, u * 2.1);
    for (const m of liste) { const d = Math.hypot(m.x - cam.position.x, m.z - cam.position.z), vu = d < 130, e = px * f * (m.robot ? 0.85 : 1); if (m.rig) m.rig.root.visible = vu; if (m.engin) m.engin.visible = vu && m.velo; m.eti.visible = d < (m.robot ? 40 : siens && !siens.includes(m.cle) ? 34 : 120); if (!m.eti.visible) m.emo.visible = false; else if (m.bulle > 0) m.emo.visible = true; m.eti.scale.set(e * m.eti.userData.large, e, 1); m.emo.scale.set(e * 1.9, e * 1.9, 1); m.dc = d; }
    const poses = []; for (const m of liste.filter((q) => q.eti.visible).sort((a, b) => a.dc - b.dc)) { // du plus près au plus loin
      V.copy(m.eti.position).project(cam); const H = px * (m.robot ? 0.85 : 1), B = m.bulle > 0 ? H * 3.1 : H, l = H * m.eti.userData.large / 2, x = V.x * h * cam.aspect / 2, y0 = V.y * h / 2; let y = y0; if (Math.abs(V.z) < 1) { for (let k = 0; k < 5; k++) { const g = poses.find((q) => Math.abs(q.x - x) < q.l + l - 2 && y < q.y + q.H && q.y < y + B); if (!g) break; y = g.y + g.H + 2; } poses.push({ x, y, l, H: B }); } // B : le nom et sa bulle
      const o = (m.cran ||= {}), v = (y - y0) / H; o[n] = o[n] === undefined ? v : o[n] + (v - o[n]) * 0.2; m.eti.center.set(0.5, -o[n]); m.emo.center.set(0.5, -0.62 - o[n] / 1.9 + 0.04 * Math.sin(t * 9)); }
  }
  /** Le décor cache-t-il ce joueur ? (mur, toit, feuillage ou cabine entre sa poitrine ou ses jambes et la caméra) */
  function cache(m, p) { const x = m.x, y = m.y + 1.1, z = m.z, dx = p.x - x, dy = p.y - y, dz = p.z - z, l = Math.hypot(dx, dz), n = Math.min(90, Math.ceil(l / 0.4)); for (let i = 1; i < n; i++) { const k = i / n; if (opaque(x + dx * k, y + dy * k, z + dz * k) || (i & 1 && opaque(x + dx * k, y - 0.7 + dy * k, z + dz * k))) return true; } return false; }
  return { liste, ajouter, retirer, de: (cle) => liste.find((m) => m.cle === cle), maj, vue, cache, bulle, ...G };
}
