/* Jeux de plein air (tennis, régate, pêche, trémail) : l'image 3D de la télé.
   creerVue(canvas, def) → { monde, rendu, soleil, hemi, eclats, fumee, mer(...), dessiner(dt, vues), projeter(p, camera, vue), stats(), jeter() }
     def = { id, sky: [haut, milieu], fog, brume: [près, loin], lumiere: {…}, horizon: […] } : mêmes réglages que les circuits du kart (kart/rendu.js)
     def.ombre = { x, z, r } : zone où les ombres sont calculées, à chaque image (absent : pas d'ombres)
     vues = [{ camera, x, y, l, h }] en fractions d'écran, origine en haut à gauche ; une seule vue plein écran si l'on passe [{ camera }] ;
     avant() est appelé juste avant de dessiner cette vue (cacher ce qu'elle n'a pas à montrer) */
import * as THREE from "../../kart/vendor/three.module.min.js";
import { creerCiel, eclairer, eau, TEMPS, Points, Qualite, definition } from "../../kart/rendu.js";
export { THREE, TEMPS };

export function creerVue(canvas, def) {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); rendu.outputColorSpace = THREE.SRGBColorSpace; rendu.info.autoReset = false; rendu.setScissorTest(true);
  const monde = new THREE.Scene(), hemi = new THREE.HemisphereLight(), soleil = new THREE.DirectionalLight(), ciel = creerCiel(); monde.add(hemi, soleil, soleil.target);
  monde.fog = new THREE.Fog(def.fog, ...(def.brume || [90, 420])); eclairer(def, hemi, soleil); ciel.regler(def); if (!def.sansCiel) monde.add(ciel); else monde.background = new THREE.Color(def.fog);
  if (def.ombre) {
    const { x, z, r } = def.ombre, dir = soleil.position.clone().normalize(), c = soleil.shadow.camera; soleil.position.set(x, 0, z).addScaledVector(dir, 90); soleil.target.position.set(x, 0, z); soleil.castShadow = true;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 10; c.far = 180; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -0.0008; soleil.shadow.normalBias = 0.04; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  }
  const eclats = new Points(420, 1), fumee = new Points(420, 0); monde.add(eclats.objet, fumee.objet);
  let l = 0, h = 0, n = 1, change = true; const qualite = new Qualite(() => { change = true; }), stats = { appels: 0, triangles: 0, ms: 16 }, V = new THREE.Vector3();
  function taille(nb) { const w = canvas.clientWidth || innerWidth, q = canvas.clientHeight || innerHeight; if (w === l && q === h && nb === n && !change) return; l = w; h = q; n = nb; change = false; rendu.setPixelRatio(definition(nb, qualite.echelle)); rendu.setSize(w, q, false); }
  const cadre = (v) => { const g = v.l == null ? 1 : v.l, k = v.h == null ? 1 : v.h; return { x: Math.round((v.x || 0) * l), y: Math.round((v.y || 0) * h), l: Math.round(g * l), h: Math.round(k * h) }; };
  return {
    monde, rendu, hemi, soleil, ciel, eclats, fumee, def,
    /** une mer animée, carrée, centrée sur (x, z) */
    mer(couleur, cote, x = 0, z = 0, opt = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(cote, cote).rotateX(-Math.PI / 2), eau(couleur, opt)); m.position.set(x, opt.y || 0, z); m.renderOrder = opt.ordre ?? 1; monde.add(m); return m; },
    dessiner(dt, vues) {
      TEMPS.value += dt; eclats.avancer(dt); fumee.avancer(dt); taille(vues.length); qualite.image(dt); rendu.info.reset(); stats.ms += (dt * 1000 - stats.ms) * 0.05;
      for (const v of vues) { if (v.avant) v.avant(); const c = cadre(v), cam = v.camera, y = h - c.y - c.h; if (cam.isPerspectiveCamera) { const a = c.l / c.h; if (Math.abs(cam.aspect - a) > 1e-3) { cam.aspect = a; cam.updateProjectionMatrix(); } } rendu.setViewport(c.x, y, c.l, c.h); rendu.setScissor(c.x, y, c.l, c.h); const px = c.h * rendu.getPixelRatio(), f = cam.isPerspectiveCamera ? cam.fov : 40; eclats.vue(px, f); fumee.vue(px, f); rendu.render(monde, cam); }
      stats.appels = rendu.info.render.calls; stats.triangles = rendu.info.render.triangles;
    },
    /** point du monde → pixels de l'écran, { x, y, devant } */
    projeter(p, camera, v = {}) { const c = cadre(v); V.set(p.x, p.y, p.z).project(camera); return { x: c.x + (V.x + 1) / 2 * c.l, y: c.y + (1 - V.y) / 2 * c.h, devant: V.z < 1 && Math.abs(V.x) <= 1 && Math.abs(V.y) <= 1 }; },
    stats: () => ({ ...stats, echelle: qualite.echelle })
  };
}

/** Écran partagé : les cases pour n joueurs, en fractions d'écran, avec un filet entre elles. */
export function cases(n) {
  const [c, r] = n <= 1 ? [1, 1] : n === 2 ? [2, 1] : n <= 4 ? [2, 2] : n <= 6 ? [3, 2] : [4, 2], e = n > 1 ? 0.0016 : 0, f = e * 16 / 9;
  return Array.from({ length: c * r }, (_, i) => ({ x: (i % c) / c + (i % c ? e : 0), y: Math.floor(i / c) / r + (i >= c ? f : 0), l: 1 / c - (i % c ? e : 0) - (i % c < c - 1 ? e : 0), h: 1 / r - (i >= c ? f : 0) - (r > 1 && i < c ? f : 0) }));
}
/** Une texture dessinée au pinceau. */
export function toile(w, h, f, rep) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
