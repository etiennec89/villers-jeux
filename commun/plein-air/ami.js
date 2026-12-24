/* Jeux de plein air : un ami en 3D (modèle de boum/persos.js), son étiquette, et ce qu'il tient.
   const a = creerAmi(joueur, { taille, niveau }) ; monde.add(a.g) ; a.animer(etat, dt)
     etat = { cap (radians, 0 = vers +x), vit (m/s), win, dort, salue, ev: { nom, age }, pose(rig, dt) : retouche libre des articulations }
   a.main : point d'attache dans la main droite. Repère des modèles : ils regardent vers +x, bras le long du corps vers −y.
   Un invité, ou un ami sans modèle 3D, devient une quille joviale avec son portrait. */
import * as THREE from "../../kart/vendor/three.module.min.js";
import { creerModele, libererModele, poserDebout, texPortrait, aUnModele } from "../../boum/persos.js";
import { MAT, corpsInvite } from "../../creperie/objets.js";
import { encre } from "../amis.js";

export function creerAmi(info, { taille = 1.7, niveau = 0, ombre = true } = {}) {
  const g = new THREE.Group(), corps = new THREE.Group(), main = new THREE.Group(), jetables = []; g.add(corps); let fini = false, phase = Math.random() * 6, marche = 0, t = Math.random() * 9;
  const A = { g, corps, main, rig: null, cap: 0, haut: taille };
  function enQuille() {
    const geo = corpsInvite(info.couleur), m = new THREE.Mesh(geo, MAT); m.castShadow = ombre; m.scale.setScalar(taille / 1.35); corps.add(m); main.position.set(0.1, 0.62 * taille, 0.42); corps.add(main); jetables.push(geo); A.quille = m;
    if (info.char) return texPortrait(info.char).then((img) => { if (!img || fini) return; const tx = new THREE.Texture(img); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; const mt = new THREE.SpriteMaterial({ map: tx, alphaTest: 0.4 }), s = new THREE.Sprite(mt); s.scale.set(taille * 0.62 * img.width / img.height, taille * 0.62, 1); s.position.y = taille * 0.62; s.center.set(0.5, 0.3); g.add(s); jetables.push(tx, mt); }).catch(() => {});
  }
  function installer(rig) {
    A.rig = rig; const e = taille / Math.max(1.15, Math.min(rig.hauteur, 2.2)) * (rig.hauteur < 1.15 ? Math.max(0.8, rig.hauteur / 1.15) : 1); A.ech = e; A.haut = rig.hauteur * e;
    rig.root.scale.setScalar(e); rig.root.position.y = rig.piedY * e; corps.add(rig.root); rig.root.traverse((o) => { if (o.isMesh) o.castShadow = ombre; }); main.scale.setScalar(1 / e); (rig.arms[1].wr || rig.arms[1].el).add(main);
  }
  A.pret = aUnModele(info.char) ? creerModele(info.char, niveau).then((r) => { if (fini) { if (r) libererModele(r); return; } return r ? installer(r) : enQuille(); }).catch(enQuille) : Promise.resolve(enQuille());
  A.animer = (s, dt) => {
    t += dt; let d = (s.cap ?? A.cap) - A.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); A.cap += d * (1 - Math.exp(-dt * 14)); g.rotation.y = -A.cap; const v = s.vit || 0;
    marche += (Math.min(1, v / 3.6) - marche) * (1 - Math.exp(-dt * 13)); phase += dt * (2.5 + v * 2.5) * (s.recule ? -1 : 1);
    if (A.rig) { poserDebout(A.rig, { marche, phaseMarche: phase, win: s.win, wave: s.salue, dort: s.dort, ev: s.ev, spin: s.etourdi }, dt); if (s.pose) s.pose(A.rig, dt); }
    else { corps.position.y = Math.abs(Math.sin(phase)) * 0.09 * marche + (s.win ? Math.abs(Math.sin(t * 6)) * 0.25 : 0); corps.rotation.z = -0.1 * marche; if (s.poseQuille) s.poseQuille(A, dt); }
  };
  A.jeter = () => { fini = true; g.removeFromParent(); if (A.rig) libererModele(A.rig); jetables.forEach((o) => o.dispose()); };
  return A;
}
/** Tourne une articulation vers un angle voulu, avec la force k (0 à 1). */
export const plier = (o, x, y, z, k = 1) => { if (!o) return; if (x != null) o.rotation.x += (x - o.rotation.x) * k; if (y != null) o.rotation.y += (y - o.rotation.y) * k; if (z != null) o.rotation.z += (z - o.rotation.z) * k; };
/** Assis : cuisses à l'horizontale, genoux pliés ; mains en avant (barre, canne à pêche). */
export function assis(r, k = 1, bras = 1.05) { r.legs.forEach((l, i) => { plier(l.hip, 0, 0, 1.42, k); plier(l.knee, 0, 0, -1.25, k); plier(l.ankle, 0, 0, 0.1, k); }); if (bras) r.arms.forEach((a) => { plier(a.sh, -a.sd * 0.1, 0, bras, k); plier(a.el, 0, 0, 0.5, k); }); }

/** Prénom et numéro au-dessus d'une tête : toujours face à la caméra, et à la même taille de près ou de loin (part = fraction de la hauteur de l'image). */
export function etiquette(j, fov = 40, part = 0.044) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 96; const g = c.getContext("2d"), texte = (j.numero ? j.numero + "  " : "") + j.nom; g.font = "900 54px 'Nunito', 'Segoe UI', sans-serif"; const w = Math.min(372, g.measureText(texte).width + 48);
  g.fillStyle = "#fffdf6"; g.beginPath(); g.roundRect(192 - w / 2 - 5, 6, w + 10, 84, 42); g.fill(); g.fillStyle = j.couleur || "#14304f"; g.beginPath(); g.roundRect(192 - w / 2, 11, w, 74, 37); g.fill(); g.fillStyle = encre(j.couleur || "#14304f"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(texte, 192, 51, 340);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false, sizeAttenuation: false })), haut = 2 * Math.tan(fov * Math.PI / 360) * part; s.scale.set(haut * 4, haut, 1); s.center.set(0.5, 0); s.renderOrder = 120; s.jeter = () => { s.removeFromParent(); t.dispose(); s.material.dispose(); }; return s;
}
