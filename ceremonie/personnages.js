/* Les personnes de la cérémonie : invités (avatars des amis, déjà cuits par boum/persos.js : un appel de dessin chacun), mariés en tenue de
   fête et célébrant. Chaque personne est un groupe posé au sol, tourné vers +z à rotation nulle ; ses gestes sont adoucis à chaque image.

     const p = await creerPersonne({ char, nom, couleur, role })        role : "invite" | "voile" | "costume" | "celebrant"
       p.groupe ; p.assis = 0..1 ; p.marche = 0..1 ; p.geste = null | "applaudir" | "salut" | "lancer" | "bouquet" | "tenir" | "anneau" | "benir" | "lire" | "ecrire" | "joie"
       p.regard = [x, y, z] ou null ; p.humeur = "neutre" | "sourire" | "victoire" | "surprise" ; p.maj(dt) ; p.liberer()

   Le célébrant est un personnage inventé pour ce jeu : ce n'est aucun des amis. */
import * as THREE from "../kart/vendor/three.module.min.js";
import { creerModele, poserDebout, libererModele, aUnModele, texPortrait } from "../boum/persos.js";
import { creerAvatar } from "../commun/avatars/avatar.js";
import { FICHES } from "../commun/avatars/fiches.js";
import { style } from "../commun/avatars/choix.js";

const PI = Math.PI, TAILLE = 1.68, IVOIRE = "#fffdf6";
const CELEBRANT = { tete: "ovale", peau: "#dba274", rose: 0.5, rides: 0.4, coiffure: "courte", cheveux: "#a7a39b", yeux: { couleur: "#5a4a32", ouvert: 0.9 }, sourcils: { ep: 0.016, couleur: "#8d887f", haut: 0.005 }, nez: ["rond", 1], bouche: { type: "douce", large: 1.1 },
  lunettes: ["rondes", "#8a6f4a"], tenue: { haut: "col_roule", c: "#fbf8ef", bas: "#fbf8ef", pieds: ["soulier", "#3a2a20"] }, taille: 1.02 };
const OTER = /^(tablier|stetho|bandouliere|echarpe|motif|poche|zip|ecouteur|lunettes_soleil|bracelets|collier_long)/; // ce qu'on laisse au vestiaire pour se marier
function habiller(id, role) {
  const f = FICHES[id], plus = (f.plus || []).filter((x) => !OTER.test(x) && x !== "boutonniere"), o = { ...f, chapeau: undefined, plus };
  if (role === "voile") return { ...o, corps: f.corps === "bebe" ? "bebe" : "cintre", tenue: { haut: "blouse_ballon", c: IVOIRE, bas: IVOIRE, jupe: true, pieds: ["soulier", "#f3ead6"] }, plus: [...plus.filter((x) => !/^collier/.test(x)), "collier_perles"], couleurs: { ...f.couleurs, perle: "#fbf6ea" } };
  return { ...o, tenue: { haut: "costume", c: "#33405f", dedans: "#fbfaf6", cravate: "#dcd3b4", bas: "#2c3752", pieds: ["soulier", "#4a3222"] }, plus: [...plus.filter((x) => !/^collier/.test(x)), "boutonniere"] };
}
const mat = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
const boule = (g, r, c, x, y, z) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), c); m.position.set(x, y, z); g.add(m); return m; };
export function creerBouquet(e = 1) {
  const g = new THREE.Group(), B = [mat("#fffaf0"), mat("#f8e6cc"), mat("#f7d9d3")], V = mat("#8fb39a"); for (let i = 0; i < 15; i++) { const a = i * 2.4, q = Math.sqrt(i / 15) * 0.12; boule(g, 0.036 + (i % 3) * 0.006, B[i % 3], Math.cos(a) * q, 0.09 - q * 0.35, Math.sin(a) * q); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9, m = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.12, 4), V); m.position.set(Math.cos(a) * 0.14, 0.03, Math.sin(a) * 0.14); m.rotation.set(Math.sin(a) * 1.7, 0, -Math.cos(a) * 1.7); g.add(m); }
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 8), mat(IVOIRE)); t.rotation.x = Math.PI; t.position.y = -0.04; g.add(t); g.scale.setScalar(e); return g;
}

/* étoffes, dans le repère du rig (il regarde vers +x, bassin à 0) */
function jupe(rig, bas, large, couleur, plis = 0.05) {
  const p = [[0.105, 0.1], [0.15, 0.02], [0.19, -0.1], [0.25, -0.24], [0.31, bas + 0.06], [large, bas]].map(([r, y]) => new THREE.Vector2(Math.min(r, large), y)), g = new THREE.LatheGeometry(p, 28), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), k = 1 + plis * Math.max(0, (0.1 - y) / 0.6) * Math.sin(Math.atan2(z, x) * 9); a.setX(i, x * k); a.setZ(i, z * k * 1.02); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(couleur, { side: THREE.DoubleSide })), n = new THREE.Group(); n.add(m); m.castShadow = true; rig.pelvis.add(n); return n;
}
function voile(rig) { // il couvre l'arrière des cheveux, quelle que soit la coiffure (l'arrière de la tête est vers -x)
  const n = new THREE.Group(), b = new THREE.Box3(), q = new THREE.Box3(); b.makeEmpty(); for (const o of [rig.head, rig.cheveux]) if (o) o.children.forEach((m) => { if (m.isMesh) { m.geometry.computeBoundingBox(); q.copy(m.geometry.boundingBox); if (o === rig.cheveux) q.translate(o.position); b.union(q); } });
  const l = Math.min(0.42, Math.max(0.25, b.max.z)) + 0.025, h = Math.max(0.42, b.max.y) + 0.012, d = Math.min(0.44, Math.max(0.22, -b.min.x)) + 0.03, P = [[0.02, h], [0.55, h - 0.035], [0.86, h - 0.13], [1, h - 0.27], [1.02, 0.02], [1.12, -0.32], [1.3, -0.62]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(P, 26, PI + 0.12, PI - 0.24), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), bas = Math.max(0, 0.05 - y), w = 1 + 0.09 * bas * Math.sin(Math.atan2(a.getZ(i), a.getX(i)) * 15); a.setX(i, a.getX(i) * d * w - bas * 0.1 + 0.02); a.setZ(i, a.getZ(i) * l * w); } g.computeVertexNormals();
  n.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, emissive: "#ffffff", emissiveIntensity: 0.14 })));
  const F = [mat("#fffaf0"), mat("#f6dcd2"), mat("#9dbfa6")]; for (let i = 0; i < 13; i++) { const u = -1 + i / 6, z = u * l * 0.86; boule(n, 0.03 + (i % 2) * 0.008, F[i % 3], 0.035, h - 0.012 - (h - (h - 0.16)) * Math.pow(Math.abs(u), 2.4), z); }
  rig.head.add(n); return n;
}
function etole(rig, bas) {
  const O = mat("#f3e6bd"), D = mat("#cf9f35"); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.62, 0.07), O); b.position.set(0.205, -0.16, s * 0.075); b.rotation.z = 0.16; rig.pelvis.add(b); const h = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.3, 0.07), O); h.position.set(0.15, 0.2, s * 0.085); h.rotation.set(s * 0.1, 0, 0.06); rig.torso.add(h);
    for (const [l, k] of [[0.02, 0.09], [0.042, 0.026]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.006, k, l === 0.02 ? 0.02 : 0.055), D); c.position.set(0.011, -0.2 + (l === 0.02 ? 0 : 0.012), 0); b.add(c); } const f = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.074), D); f.position.y = -0.3; b.add(f); }
}
function chapeau(rig) { // le chapeau beaucoup trop grand d'un invité
  const n = new THREE.Group(), P = mat("#f1cf7a"), R = mat("#cf5a6b"); const bord = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.03, 30), P); n.add(bord); const c = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 10, 0, 6.3, 0, 1.6).scale(1, 0.8, 1), P); n.add(c); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.28, 0.06, 24), R); r.position.y = 0.04; n.add(r);
  for (let i = 0; i < 5; i++) boule(n, 0.07, i % 2 ? R : mat("#fffaf0"), 0.2 + 0.05 * Math.cos(i * 2), 0.07 + 0.05 * Math.sin(i * 1.4), -0.2 + i * 0.045); bord.castShadow = true; n.position.set(-0.01, 0.44, 0); n.rotation.set(0.05, 0, 0.1); rig.head.add(n); return n;
}

function pancarte(o) { // invité sans avatar : son portrait dans un rond, une seule image, un seul appel de dessin
  const c = document.createElement("canvas"); c.width = 256; c.height = 448; const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  texPortrait(o.char).then((im) => { g.fillStyle = "#a8744a"; g.fillRect(120, 240, 16, 208); g.fillStyle = o.couleur || "#2183d6"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
    if (im) { g.save(); g.clip(); g.drawImage(im, 20, 24, 216, 216 * im.height / im.width); g.restore(); } else { g.fillStyle = o.couleur || "#2183d6"; g.font = "700 140px 'Baloo 2','Segoe UI',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((Array.from(o.nom || "?")[0] || "?").toUpperCase(), 128, 136); } t.needsUpdate = true; });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.4).translate(0, 0.7, 0), new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.25 })); m.castShadow = true; return m;
}

export async function creerPersonne({ char = null, nom = "", couleur = "", role = "invite", niveau = 1, grandChapeau = false } = {}) {
  const groupe = new THREE.Group(), fete = role !== "invite"; let rig = null, sansCuisson = false;
  if (role === "celebrant") { rig = await creerAvatar(CELEBRANT); sansCuisson = true; }
  else if (fete && FICHES[char] && style(char) === "nouveaux") { rig = await creerAvatar(habiller(char, role)); sansCuisson = true; }
  else if (aUnModele(char)) rig = await creerModele(char, fete ? 0 : niveau).catch(() => null);
  let planche = null, haut = TAILLE, e = 1, robe = null;
  if (rig) {
    if (sansCuisson) { if (rig.stars) rig.stars.visible = false; rig.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(rig.pelvis); rig.piedY = -b.min.y; rig.hauteur = b.max.y - b.min.y; for (const n of [rig.head, rig.torso, rig.pelvis, ...rig.legs.flatMap((L) => [L.hip, L.knee])]) n.children.forEach((m) => { if (m.isMesh) m.castShadow = true; }); }
    else rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    e = Math.max(0.62, Math.min(1.04, rig.hauteur / 1.3)) * TAILLE / rig.hauteur * (rig.fiche && rig.fiche.corps === "bebe" ? 0.7 : 1); haut = rig.hauteur * e; const sol = -(rig.piedY + rig.pelvisY) / (rig.pelvis.scale.y || 1) + 0.012;
    if (role === "celebrant") { robe = jupe(rig, sol + 0.03, 0.3, "#fbf8ef", 0.03); etole(rig); } if (role === "voile") { robe = jupe(rig, sol, 0.44, IVOIRE); voile(rig); } if (grandChapeau) chapeau(rig);
    rig.root.scale.setScalar(e); rig.root.rotation.y = -Math.PI / 2; groupe.add(rig.root);
  } else { planche = pancarte({ char, nom, couleur }); groupe.add(planche); }
  const G = { applaudir: 0, salut: 0, lancer: 0, bouquet: 0, tenir: 0, anneau: 0, benir: 0, lire: 0, ecrire: 0, joie: 0 }, V = new THREE.Vector3(), Q = new THREE.Quaternion(), hasard = Math.random() * 10; let t = hasard, kAssis = 0, lacet = 0, tangage = 0, pas = hasard;
  // angles (bras gauche, bras droit) : [avant, écart, coude]
  const POSES = {
    applaudir: () => { const b = 0.5 + 0.5 * Math.sin(t * 17); return [[0.95, -0.08 - 0.3 * b, 1.05], [0.95, -0.08 - 0.3 * b, 1.05]]; }, salut: () => [[0.1, 0.16, 0.4], [2.6, 0.5 + Math.sin(t * 9) * 0.25, 0.5]],
    lancer: () => { const b = 0.5 + 0.5 * Math.sin(t * 5); return [[1.2 + 1.2 * b, 0.3, 0.9 - 0.6 * b], [1.2 + 1.2 * (1 - b), 0.3, 0.9 - 0.6 * (1 - b)]]; }, bouquet: () => [[0.55, -0.22, 1.15], [0.55, -0.22, 1.15]], tenir: () => [[0.75, 0.12, 0.7], [0.75, 0.12, 0.7]], anneau: () => [[1.0, -0.12, 0.62], [1.05 + Math.sin(t * 2.4) * 0.03, -0.18, 0.7 + Math.sin(t * 3) * 0.05]],
    benir: () => [[1.75, 0.52, 0.5 + Math.sin(t * 1.2) * 0.05], [1.75, 0.52, 0.5 + Math.sin(t * 1.2) * 0.05]], lire: () => [[0.6, 0.05, 0.95], [0.6 + 0.1 * Math.sin(t * 1.3), 0.05, 0.95]], ecrire: () => [[0.55, 0.1, 0.9], [0.8 + 0.05 * Math.sin(t * 8), -0.05 + 0.05 * Math.sin(t * 5), 0.75]], joie: () => [[2.7, 0.55 + 0.15 * Math.sin(t * 8), 0.3], [2.7, 0.55 + 0.15 * Math.sin(t * 8 + 1), 0.3]]
  };
  const p = {
    char, nom, role, groupe, rig, haut, assis: 0, assise: 0.5, marche: 0, geste: null, regard: null, humeur: "neutre", saute: 0, cime: haut * 1.05,
    maj(dt) {
      t += dt; kAssis += (p.assis - kAssis) * Math.min(1, dt * 5);
      if (planche) { planche.rotation.z = Math.sin(t * (p.geste === "applaudir" || p.geste === "joie" ? 9 : 1.3)) * (p.geste ? 0.09 : 0.02); planche.position.y = p.saute * 0.08 * Math.abs(Math.sin(t * 7)) - 0.12 * kAssis; return; }
      pas += dt * 7.2 * p.marche; poserDebout(rig, { marche: p.marche * 0.62, phaseMarche: pas }, dt);
      if (kAssis > 0.01) for (const L of rig.legs) { L.hip.rotation.z += (1.42 - L.hip.rotation.z) * kAssis; L.knee.rotation.z += (-1.35 - L.knee.rotation.z) * kAssis; L.ankle.rotation.z += (0 - L.ankle.rotation.z) * kAssis; }
      if (kAssis > 0.01) rig.arms.forEach((a) => { a.sh.rotation.z += (0.62 - a.sh.rotation.z) * kAssis; a.el.rotation.z += (0.55 - a.el.rotation.z) * kAssis; });
      if (robe && role === "voile") { robe.rotation.z = kAssis * 0.85; robe.scale.set(1, 1 - kAssis * 0.28, 1); }
      for (const g in G) { G[g] += ((p.geste === g ? 1 : 0) - G[g]) * Math.min(1, dt * 6); if (G[g] < 0.01) continue; const l = POSES[g](); rig.arms.forEach((a, i) => { const [av, ec, co] = l[i], k = G[g]; a.sh.rotation.z += (av - a.sh.rotation.z) * k; a.sh.rotation.x += ((Math.cos(av) > 0 ? -a.sd : a.sd) * ec - a.sh.rotation.x) * k; a.el.rotation.z += (co - a.el.rotation.z) * k; }); }
      let ly = Math.sin(t * 0.5) * 0.1, lz = 0; if (p.regard) { groupe.getWorldPosition(V); const dx = p.regard[0] - V.x, dz = p.regard[2] - V.z, dy = p.regard[1] - (V.y + haut * 0.85 - kAssis * 0.35); let a = Math.atan2(dx, dz) - groupe.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); ly = Math.max(-1.05, Math.min(1.05, a)); lz = Math.max(-0.4, Math.min(0.45, Math.atan2(dy, Math.hypot(dx, dz) || 1))); }
      lacet += (ly - lacet) * Math.min(1, dt * 3.5); tangage += (lz - tangage) * Math.min(1, dt * 3.5); rig.head.rotation.set(0, lacet * 0.8, tangage + (p.geste === "lire" || p.geste === "ecrire" ? (role === "voile" ? -0.14 : -0.28) : 0)); rig.torso.rotation.y += lacet * 0.12;
      if (rig.visage) { if (p.humeur !== "neutre") rig.visage.exprimer(p.humeur); rig.visage.regarder(0); }
      const debout = rig.piedY * e, assisY = p.assise - (rig.pelvisY - 0.12) * e; rig.root.position.y = debout + (assisY - debout) * kAssis + p.saute * 0.09 * Math.abs(Math.sin(t * 6.5 + hasard)); p.cime = haut * 1.05 + rig.root.position.y - debout;
    },
    poser(x, y, z, ry) { groupe.position.set(x, y, z); if (ry != null) groupe.rotation.y = ry; return p; },
    caler() { kAssis = p.assis; for (const g in G) G[g] = p.geste === g ? 1 : 0; },
    liberer() { if (rig && !sansCuisson) libererModele(rig); if (planche) { planche.material.map.dispose(); planche.material.dispose(); planche.geometry.dispose(); } if (groupe.parent) groupe.parent.remove(groupe); }
  };
  return p;
}
