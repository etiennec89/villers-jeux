// Les clins d'œil : ardoise de la place, voiture fleurie, bancs gravés, pétales, étoile filante, feu d'artifice, grand jour.
// Prénoms, personnages et date viennent de commun/mariage.js (donc du .env, jamais du dépôt) ; sans eux, tout reste neutre.
import * as THREE from "../kart/vendor/three.module.min.js";
import { cloner } from "../commun/modeles/catalogue.js";
import { sol } from "./terrain.js";
import { ajouterObstacle } from "./collisions.js";
import { lieuDe } from "./plan.js";

const TITRE = "'Luckiest Guy','Baloo 2','Arial Rounded MT Bold','Segoe UI Black','Arial Black',sans-serif";
const texture = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c: c.getContext("2d"), t }; };
function lignes(c, txt, large) { const r = []; let l = ""; for (const m of txt.split(" ")) { const e = l ? l + " " + m : m; if (c.measureText(e).width > large && l) { r.push(l); l = m; } else l = e; } r.push(l); return r; }

export function creerFete(ville, mariage = () => globalThis.VILLERS_MARIAGE) {
  const scene = ville.scene, g = new THREE.Group(); g.name = "fête"; scene.add(g); const eglise = lieuDe("eglise"), M = () => mariage() || { actif: false }; let t = 0;

  // ---- ardoise sur chevalet, au bord de la rosace
  const ardoise = new THREE.Group(), { c, t: tx } = texture(768, 512), A = { x: -28.4, z: 7.6 }; ardoise.position.set(A.x, sol(A.x, A.z), A.z); ardoise.rotation.y = -1.9; g.add(ardoise); ajouterObstacle(A.x, A.z, 0.7);
  { const bois = new THREE.MeshLambertMaterial({ color: "#8a5a35" }), b = (l, h, p, x, y, z, r = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), bois); m.position.set(x, y, z); m.rotation.z = r; ardoise.add(m); return m; }; b(2.16, 1.46, 0.08, 0, 1.55, -0.03); b(0.1, 2.3, 0.1, -0.86, 1.12, -0.12, -0.07); b(0.1, 2.3, 0.1, 0.86, 1.12, -0.12, 0.07); const p = b(0.1, 2.3, 0.1, 0, 1.1, -0.6); p.rotation.x = 0.42;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.28), new THREE.MeshLambertMaterial({ map: tx, emissive: "#ffffff", emissiveMap: tx, emissiveIntensity: 0.16 })); f.position.set(0, 1.55, 0.02); ardoise.add(f); }
  function ecrire() {
    const m = M(), txt = ((m.phrase && m.phrase()) || "Bienvenue à Villers-sur-Mer !").replace(/ (?=[!?:;])/g, "\u00a0"); c.fillStyle = "#24453d"; c.fillRect(0, 0, 768, 512); c.strokeStyle = "#ffffff22"; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(20 + i * 90, 500); c.quadraticCurveTo(60 + i * 90, 250, 10 + i * 100, 20); c.stroke(); }
    c.strokeStyle = "#f4e2bd"; c.lineWidth = 5; c.strokeRect(26, 26, 716, 460); c.fillStyle = "#fffdf6"; c.textAlign = "center"; c.textBaseline = "middle"; let k = 84, l; for (; k > 34; k -= 4) { c.font = `${k}px ${TITRE}`; l = lignes(c, txt, 640); if (l.length * k * 1.18 < 360) break; } l.forEach((x, i) => c.fillText(x, 384, 262 + (i - (l.length - 1) / 2) * k * 1.18)); c.font = "44px 'Segoe UI Emoji',sans-serif"; c.fillText(m.actif ? "💐" : "🐚", 384, 442); tx.needsUpdate = true;
  }

  // ---- gravure des bancs, voiture fleurie, décor du grand jour : posés seulement quand les prénoms sont connus
  let prive = null, jour = false;
  async function decorer() {
    ecrire(); if (prive) { g.remove(prive); prive = null; } const m = M(); jour = !!(m.estLeJour && m.estLeJour()); if (!m.actif) return; const p = prive = new THREE.Group(); g.add(p);
    // plaque de laiton sur le dossier des deux bancs de la rosace, lisible des deux côtés
    const { c: b, t: tb } = texture(256, 104), txt = m.prenoms.map((n) => Array.from(n)[0].toUpperCase()).join(" + "); b.fillStyle = "#e3b34c"; b.beginPath(); b.roundRect(0, 0, 256, 104, 16); b.fill(); b.strokeStyle = "#8a5f14"; b.lineWidth = 6; b.stroke(); b.font = "700 70px Georgia,serif"; b.textAlign = "center"; b.textBaseline = "middle"; b.fillStyle = "#4a3208"; b.fillText(txt, 128, 56); tb.needsUpdate = true;
    const laiton = new THREE.MeshLambertMaterial({ map: tb, transparent: true, emissive: "#ffffff", emissiveMap: tb, emissiveIntensity: 0.15 }); for (const z of [-4.6, 4.6]) { const banc = new THREE.Group(), dos = new THREE.Group(); banc.position.set(-36.6, sol(-36.6, z), z); banc.rotation.y = Math.PI / 2; dos.position.set(0, 0.84, -0.315); dos.rotation.x = -0.286; for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), laiton); e.position.z = s > 0 ? 0.014 : -0.086; e.rotation.y = s > 0 ? 0 : Math.PI; dos.add(e); } banc.add(dos); p.add(banc); }
    const V = jour ? { x: -33, z: -9.5, ry: 0.4 } : { x: -14.5, z: -15.8, ry: Math.PI / 2 }, v = await cloner("voiture_fleurie"); if (p !== prive) return; v.position.set(V.x, sol(V.x, V.z), V.z); v.rotation.y = V.ry; p.add(v); ajouterObstacle(V.x, V.z, 1.5);
    if (jour) { const a = await cloner("arche_fleurie"); if (p !== prive) return; a.position.set(-28.6, sol(-28.6, 0), 0); a.rotation.y = -Math.PI / 2; p.add(a); for (const z of [-2.3, 2.3]) ajouterObstacle(-28.6, z, 0.4); for (const [x, z, r] of [[-37, -12, 0.4], [-37, 12, -0.4], [-29, -13, 0], [-29, 13, 0]]) { const f = await cloner("fanions"); if (p !== prive) return; f.position.set(x, sol(x, z), z); f.rotation.y = r; p.add(f); } }
  }
  const surMariage = () => { decorer().catch((e) => console.error(e)); }; document.addEventListener("villers-mariage", surMariage); surMariage();

  // ---- pétales : 220 petites plaques qui tombent en tournoyant autour d'un point
  const N = 220, geo = new THREE.CircleGeometry(0.075, 6).scale(1, 0.62, 1), pet = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), D = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random(), 0.7 + Math.random() * 0.7, Math.random() * 6]), MM = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), K = new THREE.Color(); D.forEach((_, i) => pet.setColorAt(i, K.set(["#ff9fb8", "#ffd3de", "#fffdf6", "#ffc1a8"][i % 4]))); pet.frustumCulled = false; pet.visible = false; pet.name = "pétales"; scene.add(pet);
  let pluie = 0, centre = { x: 0, z: 0 };
  function petales(x, z, s = 9) { centre = { x, z }; pluie = Math.max(pluie, s); }

  // ---- étoile filante, droit devant
  const { c: e2, t: te } = texture(256, 16); { const q = e2.createLinearGradient(0, 0, 256, 0); q.addColorStop(0, "#ffffff00"); q.addColorStop(0.9, "#cfe2ffcc"); q.addColorStop(1, "#ffffff"); e2.fillStyle = q; e2.fillRect(0, 5, 256, 6); te.needsUpdate = true; }
  const etoile = new THREE.Mesh(new THREE.PlaneGeometry(90, 3), new THREE.MeshBasicMaterial({ map: te, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); etoile.visible = false; scene.add(etoile); let prochaine = 9, vol = -1, dx = 0, visee = null;

  // ---- feu d'artifice
  const { c: cr, t: rond } = texture(64, 64); { const q = cr.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, "#ffffff"); q.addColorStop(0.55, "#ffffff"); q.addColorStop(1, "#ffffff00"); cr.fillStyle = q; cr.fillRect(0, 0, 64, 64); }
  const F = 420, fp = new Float32Array(F * 3).fill(-999), fc = new Float32Array(F * 3), fv = new Float32Array(F * 3), fa = new Float32Array(F), fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fp, 3)); fg.setAttribute("color", new THREE.BufferAttribute(fc, 3));
  const feu = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.42, map: rond, alphaTest: 0.05, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.NormalBlending, fog: false })); feu.frustumCulled = false; feu.visible = false; scene.add(feu); let tirs = [], suivant = 0;
  function artifice(x, z, n = 6) { for (let i = 0; i < n; i++) tirs.push({ a: t + i * 0.55, x: x + (Math.random() - 0.5) * 16, z: z - 6 - Math.random() * 10 }); }
  function eclater(q) { const col = K.set(["#ffcf3f", "#ff5d7a", "#5fd0ff", "#8ee06a", "#ff9a3c"][Math.floor(Math.random() * 5)]), y = sol(q.x, q.z) + 11 + Math.random() * 6; for (let i = 0; i < 70; i++) { const k = suivant++ % F, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = 5.5 + Math.random() * 1.6; fp.set([q.x, y, q.z], k * 3); fv.set([Math.cos(a) * Math.sin(b) * v, Math.cos(b) * v, Math.sin(a) * Math.sin(b) * v], k * 3); fc.set([col.r, col.g, col.b], k * 3); fa[k] = 1.7; } }

  return {
    petales, artifice, decorer: surMariage, get jour() { return jour; }, eglise,
    /** Les deux personnages du mariage, s'ils sont dans la liste ; sinon null. */
    couple(liste) { const ids = M().ids || []; if (ids.length !== 2) return null; const r = ids.map((id) => liste.find((m) => m.char === id)); return r[0] && r[1] ? r : null; },
    /** regard = { x, z, l } : d'où et vers où l'on regarde (l = lacet de la caméra), pour que l'étoile filante passe dans l'image. */
    maj(dt, regard = { x: 0, z: 0, l: 0 }) {
      t += dt; if (jour) petales(-27, 0, 1);
      pet.visible = pluie > 0; if (pluie > 0) { pluie -= dt; const y0 = sol(centre.x, centre.z), f = Math.min(1, pluie / 1.5); D.forEach(([a, b, h, v, r], i) => { const y = 7 * (1 - ((t * v * 0.16 + h) % 1)), w = t * v * 1.4 + r; P.set(centre.x + (a - 0.5) * 11 + Math.sin(w) * 0.6, y0 + y + 0.05, centre.z + (b - 0.5) * 11 + Math.cos(w * 0.8) * 0.6); pet.setMatrixAt(i, MM.compose(P, Q.setFromEuler(E.set(w, w * 0.7, r)), S.setScalar(i / N < f ? 1 : 0))); }); S.setScalar(1); pet.instanceMatrix.needsUpdate = true; }
      if (vol >= 0) { vol += dt / 1.15; const k = Math.min(1, vol); const { x, z, l } = visee, s = Math.sin(l), c = Math.cos(l), u = dx + k * 230; etoile.position.set(x - s * 520 + c * u, 138 - k * 58, z - c * 520 - s * u); etoile.rotation.set(0, l, -0.26, "YXZ"); etoile.material.opacity = Math.sin(k * Math.PI); if (vol >= 1) { vol = -1; etoile.visible = false; } }
      else if (ville.nuit > 0.8) { prochaine -= dt; if (prochaine < 0) { prochaine = 22 + Math.random() * 26; vol = 0; dx = -230 + Math.random() * 230; visee = regard; etoile.visible = true; } }
      if (tirs.length || feu.visible) { tirs = tirs.filter((q) => (q.a <= t ? (eclater(q), false) : true)); let vit = 0; for (let k = 0; k < F; k++) if (fa[k] > 0) { vit++; fa[k] -= dt; if (fa[k] <= 0) { fp[k * 3 + 1] = -999; continue; } fv[k * 3 + 1] -= 3.2 * dt; for (let i = 0; i < 3; i++) { fv[k * 3 + i] *= 1 - dt * 0.9; fp[k * 3 + i] += fv[k * 3 + i] * dt; } } feu.visible = vit > 0 || tirs.length > 0; fg.attributes.position.needsUpdate = fg.attributes.color.needsUpdate = true; }
    }
  };
}
