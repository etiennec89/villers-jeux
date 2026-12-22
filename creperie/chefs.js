/* Coup de feu à la crêperie — les personnages : les amis en toque (modèles de boum/persos.js), les gestes de cuisine, les clients au comptoir.
   creerChef({ char, couleur }, niveau) → { g, animer(vue, dt), jeter() } ; vue = { x, z, dx, dz, vit, main, travail, geste, tGeste, emporte, gagne, dort }
   Repère des modèles : ils regardent vers +x. Un invité, ou un ami sans modèle, devient une quille joviale (avec son portrait s'il en a un). */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerModele, libererModele, poserDebout, texPortrait, aUnModele } from "../boum/persos.js";
import { MAT, toque, corpsInvite, geoObjet, cleObjet } from "./objets.js";

const TAILLE = 1.62, borne = (v, a, b) => (v < a ? a : v > b ? b : v), W = new THREE.Vector3();
const TOQUES = new Map(), QUILLES = new Map();
const garder = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); };

export function creerChef(info, niveau = 0, avecToque = true) {
  const g = new THREE.Group(), corps = new THREE.Group(), tenu = new THREE.Mesh(undefined, MAT); g.add(corps); corps.add(tenu); tenu.visible = false; tenu.castShadow = true;
  const C = { g, pret: false, rig: null }; let fini = false, cap = 0, marche = 0, phase = Math.random() * 6, porte = 0, cle = "", t = Math.random() * 9, images = [];
  const chapeau = avecToque ? new THREE.Mesh(garder(TOQUES, info.couleur, () => toque(info.couleur)), MAT) : null;
  function enQuille() {
    const m = new THREE.Mesh(garder(QUILLES, info.couleur, () => corpsInvite(info.couleur)), MAT); m.castShadow = true; m.scale.setScalar(1.05); corps.add(m); C.quille = m;
    if (chapeau) { chapeau.position.set(0, 1.14, 0); m.add(chapeau); } C.pret = true;
    if (info.char) texPortrait(info.char).then((img) => { if (!img || fini) return; const tx = new THREE.Texture(img); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, alphaTest: 0.4 })); s.scale.set(0.95 * img.width / img.height, 0.95, 1); s.position.y = 1.12; s.center.set(0.5, 0.35); g.add(s); images.push(s); if (chapeau) chapeau.visible = false; });
  }
  function installer(rig) {
    C.rig = rig; const ech = TAILLE / Math.max(1.15, Math.min(rig.hauteur, 2.2)) * (rig.hauteur < 1.15 ? Math.max(0.8, rig.hauteur / 1.15) : 1); C.ech = ech;
    rig.root.scale.setScalar(ech); rig.root.position.y = rig.piedY * ech; corps.add(rig.root); rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    if (chapeau) { g.updateMatrixWorld(true); rig.head.getWorldPosition(W); g.worldToLocal(W); chapeau.position.set(-0.03, (rig.hauteur * ech - W.y) / ech - 0.13, 0); chapeau.scale.setScalar(1 / ech * 0.98); chapeau.rotation.z = 0.12; rig.head.add(chapeau); }
    C.pret = true;
  }
  if (aUnModele(info.char)) creerModele(info.char, niveau).then((r) => { if (fini) { if (r) libererModele(r); return; } if (r) installer(r); else enQuille(); }).catch(enQuille); else enQuille();

  C.animer = (v, dt) => {
    t += dt; const but = Math.atan2(-v.dz, v.dx); let d = but - cap; d = Math.atan2(Math.sin(d), Math.cos(d)); cap += d * (1 - Math.exp(-dt * 16)); g.rotation.y = cap;
    const m = borne(v.vit / 4.5, 0, 1); marche += (m - marche) * (1 - Math.exp(-dt * 14)); phase += dt * (3 + v.vit * 2.9);
    porte += ((v.main ? 1 : 0) - porte) * (1 - Math.exp(-dt * 18)); const k = v.main ? cleObjet(v.main) : ""; if (k !== cle) { cle = k; if (k) tenu.geometry = geoObjet(v.main); } tenu.visible = !!v.main;
    const saut = v.emporte > 0 ? Math.sin(Math.min(1, (0.7 - v.emporte) / 0.7) * Math.PI) * 0.9 : v.saute ? Math.abs(Math.sin(t * 7)) * 0.16 : 0; corps.position.y = saut; corps.rotation.x = v.emporte > 0 ? t * 9 : 0;
    const r = C.rig, tape = v.travail ? Math.sin(t * (v.travail === "couper" ? 26 : 15)) : 0, h = C.ech ? Math.min(1, r.hauteur * C.ech / TAILLE) : 1;
    tenu.position.set(0.47, 0.78 * h + Math.abs(Math.sin(phase)) * 0.03 * marche, 0);
    if (!r) { corps.rotation.z = -0.1 * marche + 0.12 * Math.abs(tape); corps.position.y += Math.abs(Math.sin(phase)) * 0.08 * marche; if (v.gagne) corps.position.y += Math.abs(Math.sin(t * 6)) * 0.2; return; }
    const ev = v.geste === "servir" ? { nom: "joie", age: v.tGeste } : v.geste === "lancer" ? { nom: "pousse", age: v.tGeste } : null;
    poserDebout(r, { marche, phaseMarche: phase, win: v.gagne, wave: v.salue, dort: v.dort, ev }, dt);
    if (v.gagne || v.salue || v.dort || (ev && ev.age < 1 && !v.main)) return;
    // bras : le plateau devant soi, ou la main à la pâte (les deux bras travaillent devant)
    const w = v.travail ? 1 : porte; if (w < 0.02) return;
    r.arms.forEach((a, i) => { const s = i ? tape : -tape, z = v.travail ? 1.05 + 0.32 * s : 1.0, x = -a.sd * (v.travail ? 0.05 : 0.12), e = v.travail ? 0.55 : 0.75; a.sh.rotation.x += (x - a.sh.rotation.x) * w; a.sh.rotation.z += (z - a.sh.rotation.z) * w; a.el.rotation.z += (e - a.el.rotation.z) * w; });
    if (v.travail) r.torso.rotation.z += (-0.16 + 0.05 * tape - r.torso.rotation.z) * 0.5;
  };
  C.jeter = () => { fini = true; if (g.parent) g.parent.remove(g); if (chapeau && chapeau.parent) chapeau.parent.remove(chapeau); if (C.rig) libererModele(C.rig); images.forEach((s) => { s.material.map.dispose(); s.material.dispose(); }); };
  return C;
}
