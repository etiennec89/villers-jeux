/* Villers Boum ! — personnages debout, à partir des pilotes 3D du kart (kart/pilots.js, sans squelette, animés par code) :
   les avatars de commun/avatars/, ou les anciens modèles en secours.

   « Cuisson » : pour chaque ami, toutes les pièces d'une même matière sont fusionnées en un seul maillage à squelette
   rigide (chaque sommet suit son articulation à 100 %, les articulations restent celles de pilots.js). Un pilote passe
   ainsi d'environ 35 appels de dessin à 1 (avatar) ou 4 à 5 (ancien modèle), sans rien changer à l'animation codée.
   Avatars : le visage est un atlas ; chaque joueur a son propre décalage, donc sa propre expression (rig.visage.exprimer). Un jeu qui
   pose lui-même les articulations (la bagarre) garde quand même clignement, étourdissement et souplesse des cheveux : voir animerSeul.
   Niveaux de détail : 0 complet (≤ 8 joueurs), 1 allégé (9 à 20 : sans doigts, paupières, semelles, boutons, et visage
   et cheveux simplifiés), 2 portrait en sprite (au-delà de 20, ou si le modèle manque, comme Calvin).

   API : precharger(id)                       lance le chargement et la cuisson (dès la salle d'attente)
         creerModele(id, niveau) → Promise<rig|null>   rig.root à placer dans la scène, rig.piedY, rig.hauteur
         poserDebout(rig, s, dt)              animation : s = { marche, phaseMarche, ev:{nom, age}, spin, win, wave, dort, snap }
         libererModele(rig)                   libère le squelette (les géométries cuites restent en cache)
         texPortrait(id) → Promise<Image|null> */
import * as THREE from "../kart/vendor/three.module.min.js";
import { mergeGeometries } from "../kart/vendor/BufferGeometryUtils.js";
import { loadPilot, preloadPilot, hasPilot } from "../kart/pilots.js";
import { Visage, vivre } from "../commun/avatars/avatar.js";
import { portrait2D } from "../commun/avatars/choix.js";

// pilots.js charge « pilotes/<id>.glb », chemin relatif à la page du kart : on le redirige depuis boum/
THREE.DefaultLoadingManager.setURLModifier((u) => (/^pilotes\//.test(u) ? "../kart/" + u : u));

export const aUnModele = (id) => !!id && hasPilot(id);

/* ---------- portraits (images) ---------- */
const IMG = new Map();
export function texPortrait(id) {
  if (!id) return Promise.resolve(null);
  if (!IMG.has(id)) IMG.set(id, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = portrait2D(id); }));
  return IMG.get(id);
}

/* ---------- cuisson ---------- */
function aplatir(src) { // copie en attributs simples (les modèles compressés sont entrelacés et quantifiés)
  const g = new THREE.BufferGeometry(), n = src.attributes.position.count;
  const lire = (a, i, c) => (c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i));
  for (const k of ["position", "normal", "uv", "color"]) {
    const a = src.attributes[k]; if (!a) continue;
    const m = k === "color" ? 3 : a.itemSize, arr = new Float32Array(n * m);
    for (let i = 0; i < n; i++) for (let c = 0; c < m; c++) arr[i * m + c] = lire(a, i, c);
    g.setAttribute(k, new THREE.Float32BufferAttribute(arr, m));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i));
  return g;
}
/* simplification par regroupement de sommets (grille de pas « cel ») : pour les petits personnages à l'écran.
   avatar : on ne mélange pas deux couleurs, et le visage peint (uv hors du coin blanc) et les lunettes gardent tous leurs sommets */
function simplifier(g, cel, avatar) {
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, cles = new Map(), rep = new Int32Array(n), garde = [], somme = [];
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    let k = Math.floor(x / cel) + "," + Math.floor(y / cel) + "," + Math.floor(z / cel) + "," + (N.getX(i) > 0 ? 1 : 0) + (N.getY(i) > 0 ? 2 : 0) + (N.getZ(i) > 0 ? 4 : 0);
    if (avatar) { const U = g.attributes.uv, K = g.attributes.color, s = Math.max(K.getX(i), K.getY(i), K.getZ(i)) || 1; k += U.getX(i) > 0.0051 || U.getY(i) > 0.0051 || (avatar.yeux && x > 0.05 && y > avatar.yeux[0] && y < avatar.yeux[1]) ? "v" + i : "," + Math.round(K.getX(i) / s * 5) + Math.round(K.getY(i) / s * 5) + Math.round(K.getZ(i) / s * 5) + (s > 0.15 ? "c" : ""); }
    let r = cles.get(k);
    if (r === undefined) { r = garde.length; cles.set(k, r); garde.push(i); somme.push([0, 0, 0, 0]); }
    rep[i] = r; const s = somme[r]; s[0] += x; s[1] += y; s[2] += z; s[3]++;
  }
  const out = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k], m = a.itemSize, arr = new Float32Array(garde.length * m);
    garde.forEach((i, r) => { for (let c = 0; c < m; c++) arr[r * m + c] = a.array[i * m + c]; });
    if (k === "position") somme.forEach((s, r) => { arr[r * 3] = s[0] / s[3]; arr[r * 3 + 1] = s[1] / s[3]; arr[r * 3 + 2] = s[2] / s[3]; });
    out.setAttribute(k, new THREE.Float32BufferAttribute(arr, m));
  }
  const idx = g.index.array, ni = [];
  for (let t = 0; t < idx.length; t += 3) { const a = rep[idx[t]], b = rep[idx[t + 1]], c = rep[idx[t + 2]]; if (a !== b && b !== c && a !== c) ni.push(a, b, c); }
  out.setIndex(ni);
  return out;
}
function poseNeutre(r) { // debout, bras le long du corps (pose de référence de la cuisson)
  r.legs.forEach((L) => { L.hip.rotation.set(0, 0, 0); L.knee.rotation.set(0, 0, 0); L.ankle.rotation.set(0, 0, 0); });
  r.arms.forEach((a) => { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); a.wr.rotation.set(0, 0, 0); if (a.fing) a.fing.rotation.set(0, 0, 0); });
  r.torso.rotation.set(0, 0, 0); r.head.rotation.set(0, 0, 0); r.pelvis.rotation.set(0, 0, 0);
  if (r.stars) r.stars.visible = true;
  r.lids.forEach((l) => { l.scale.y = 1; }); if (r.objet) r.objet.visible = true; if (r.cheveux) r.cheveux.rotation.set(0, 0, 0); r.torso.scale.set(1, 1, 1);
}
const OMIS_ALLEGE_NOEUD = /^(doigts|paupiere|pouce|objet)/, OMIS_ALLEGE_MAT = /^(semelle|boucle|bouton|ebene)$/;
const CUISSON = new Map();
export function cuire(id, allege) {
  const cle = id + (allege ? "|allege" : "|complet");
  if (!CUISSON.has(cle)) CUISSON.set(cle, (async () => {
    const rig = await loadPilot(id, { taille: allege ? 128 : 256 }); if (!rig) return null;
    poseNeutre(rig); rig.root.updateMatrixWorld(true);
    const noeuds = []; rig.root.traverse((o) => { if (!o.isMesh) noeuds.push(o); });
    const os = [], groupes = new Map(), boite = new THREE.Box3(), bm = new THREE.Box3();
    let matVC = null;
    rig.root.traverse((m) => {
      if (!m.isMesh) return;
      const mat = m.material, nomN = m.parent.name || "", nomM = mat.name || "";
      if (allege && (OMIS_ALLEGE_NOEUD.test(nomN) || OMIS_ALLEGE_MAT.test(nomM))) return;
      let bi = os.indexOf(m.parent); if (bi < 0) { bi = os.length; os.push(m.parent); }
      let g = aplatir(m.geometry); g.applyMatrix4(m.matrixWorld);
      if (m.parent !== rig.stars && m.parent !== rig.objet) { g.computeBoundingBox(); bm.copy(g.boundingBox); boite.union(bm); }
      if (allege && rig.avatar) { const yT = rig.head.matrixWorld.elements[13], t = rig.fiche.taille; g = simplifier(g, m.parent === rig.torso ? 0.02 : 0.034, { yeux: m.parent === rig.head && rig.fiche.lunettes ? [yT + 0.19 * t, yT + 0.33 * t] : null }); } else if (allege && g.index.count / 3 > 900) { g.computeBoundingBox(); const t = g.boundingBox.getSize(new THREE.Vector3()); g = simplifier(g, Math.max(t.x, t.y, t.z) / 14); }
      const n = g.attributes.position.count, tex = !!mat.map, c = new Float32Array(n * 3), src = g.attributes.color;
      // sans texture : la couleur de la matière passe dans les couleurs de sommets (toutes ces pièces partagent une matière)
      for (let i = 0; i < n; i++) {
        const vc = src && mat.vertexColors ? [src.array[i * 3], src.array[i * 3 + 1], src.array[i * 3 + 2]] : [1, 1, 1];
        c[i * 3] = vc[0] * (tex ? 1 : mat.color.r); c[i * 3 + 1] = vc[1] * (tex ? 1 : mat.color.g); c[i * 3 + 2] = vc[2] * (tex ? 1 : mat.color.b);
      }
      g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
      g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
      const k = tex ? mat.uuid : "vc";
      if (!groupes.has(k)) groupes.set(k, { mat: tex ? mat : null, geos: [] });
      groupes.get(k).geos.push(g);
      if (!tex && !matVC) matVC = mat;
    });
    const liste = [];
    for (const [k, gr] of groupes) {
      const geo = mergeGeometries(gr.geos, false); if (!geo) continue;
      geo.computeBoundingSphere(); geo.userData.partage = true;
      let mat = gr.mat;
      if (k === "vc") {
        mat = matVC && matVC.isMeshStandardMaterial ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: matVC.roughness ?? 0.8, metalness: 0 }) : new THREE.MeshLambertMaterial({ vertexColors: true });
        mat.name = "boum_vc";
      } else { mat = mat.clone(); mat.vertexColors = true; }
      mat.userData.partage = true;
      liste.push({ geo, mat });
    }
    return { groupes: liste, os: os.map((o) => noeuds.indexOf(o)), inv: os.map((o) => o.matrixWorld.clone().invert()), piedY: -boite.min.y, hauteur: boite.max.y - boite.min.y };
  })());
  return CUISSON.get(cle);
}
export function precharger(id) {
  if (!aUnModele(id)) { texPortrait(id); return Promise.resolve(null); }
  texPortrait(id);
  return preloadPilot(id).then(() => cuire(id, false)).then(() => cuire(id, true)).catch(() => null);
}

/* ---------- instance animable ---------- */
export async function creerModele(id, niveau) {
  if (!aUnModele(id) || niveau >= 2) return null;
  const cuit = await cuire(id, niveau === 1); if (!cuit) return null;
  const rig = await loadPilot(id, { taille: niveau === 1 ? 128 : 256 }); if (!rig) return null;
  const noeuds = [], pieces = [];
  rig.root.traverse((o) => { if (o.isMesh) pieces.push(o); else noeuds.push(o); });
  pieces.forEach((m) => m.parent.remove(m));
  const os = cuit.os.map((k) => noeuds[k]);
  const sq = new THREE.Skeleton(os, cuit.inv.map((m) => m.clone()));
  if (rig.avatar) { rig.lids = [paupiere(rig)]; const eO = rig.objet ? rig.objet.scale.x : 1; rig.montrerObjet = (v = true) => { if (rig.objet) rig.objet.scale.setScalar(v ? eO : 1e-4); }; rig.montrerObjet(false); }
  for (let { geo, mat } of cuit.groupes) {
    if (rig.avatar) { mat = mat.clone(); mat.map = mat.map.clone(); mat.userData = {}; rig.visage = new Visage(mat.map); rig.propre = mat; } // même image, décalage propre à ce joueur
    const sm = new THREE.SkinnedMesh(geo, mat); sm.bind(sq, new THREE.Matrix4()); sm.frustumCulled = false; rig.root.add(sm); if (rig.avatar) sm.onBeforeRender = () => animerSeul(rig);
  }
  rig.squelette = sq; rig.piedY = cuit.piedY; rig.hauteur = cuit.hauteur; rig.niveau = niveau;
  if (rig.stars) rig.stars.visible = true;
  rig.t = Math.random() * 10;
  poserDebout(rig, { snap: true }, 1 / 60);
  return rig;
}
export function libererModele(rig) { if (!rig || !rig.squelette) return; rig.squelette.dispose(); if (rig.propre) { rig.propre.map.dispose(); rig.propre.dispose(); } }

/* Paupière « virtuelle » : un jeu qui anime encore les paupières des anciens modèles (scale.y) ferme ici les yeux dessinés. */
function paupiere(r) { return { visible: true, scale: { get y() { return r.plisse || 0; }, set y(v) { r.plisse = v; } } }; }
/* Visage et cheveux quand le jeu ne passe pas par poserDebout : à chaque image, d'après les étoiles, les paupières et le mouvement de la tête. */
function animerSeul(r) {
  const n = performance.now(), dt = (n - (r.vuA || n)) / 1000; r.vuA = n; if (n - (r.poseA || 0) < 120 || dt <= 0) return;
  if (r.visageAuto !== false) r.visage.exprimer(r.stars && r.stars.scale.x > 0.5 ? "etourdi" : r.plisse > 0.99 ? "cligne" : r.plisse > 0.4 ? "effort" : r.joyeux ? "sourire" : "neutre"); r.visage.regarder(r.head.rotation.y * 1.2); vivre(r, dt);
}

/* ---------- animation debout (procédurale, dans l'esprit de posePilot) ----------
   Repère des pilotes : ils regardent vers +x ; rotation.z positive = membre pendant qui part vers l'avant. */
const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const cloche = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
export function poserDebout(r, s, dt) {
  r.t += dt; const t = r.t, k = s.snap ? 1 : 1 - Math.exp(-dt * 18), T = [];
  const set = (o, x, y, z) => { if (o) T.push([o, x, y, z]); };
  const [aL, aR] = r.arms;
  const bras = (a, swing, abd, elb, curl = 0.5, wr = 0) => { if (r.avatar && swing > 2) abd = abd * 1.35 + 0.22; set(a.sh, (Math.cos(swing) > 0 ? -a.sd : a.sd) * abd, 0, swing); set(a.el, 0, 0, elb); set(a.wr, 0, wr, 0); set(a.fing, 0, 0, curl * 1.5); };
  const m = Math.min(1, s.marche || 0), ph = s.phaseMarche || 0, sw = Math.sin(ph), cw = Math.cos(ph);
  // jambes : hanches et genoux en opposition, le genou plie quand la jambe revient vers l'avant
  let bob = m * 0.035 * (Math.abs(cw) - 0.5), lean = 0, twist = 0.14 * m * sw, fwd = -0.12 * m, nod = 0.06 * m, yaw = 0, tilt = 0, starsOn = false;
  r.legs.forEach((L, i) => {
    const sg = i ? -1 : 1, s1 = sg * sw, c1 = sg * cw;
    set(L.hip, 0, 0, 0.62 * m * s1);
    set(L.knee, 0, 0, -m * (0.12 + 0.95 * Math.max(0, c1)));
    set(L.ankle, 0, 0, m * (0.25 * Math.max(0, -s1) - 0.15 * Math.max(0, c1)));
  });
  // bras en contre-phase des jambes (attente : léger balancement, respiration)
  const resp = Math.sin(t * 1.8);
  bras(aL, 0.06 - 0.6 * m * sw + (1 - m) * 0.03 * resp, 0.16, 0.35 + 0.25 * m, 0.55);
  bras(aR, 0.06 + 0.6 * m * sw - (1 - m) * 0.03 * resp, 0.16, 0.35 + 0.25 * m, 0.55);
  if (m < 0.2) { yaw = Math.sin(t * 0.7) * 0.25 * (1 - m * 5); tilt = Math.sin(t * 0.45) * 0.06; } // regarde autour de lui
  // salut pendant le compte à rebours
  if (s.wave) { bras(aR, Math.PI * 0.85, 0.5 + Math.sin(t * 9) * 0.3, 0.4 + Math.sin(t * 9) * 0.25, 0.05, Math.sin(t * 9) * 0.4); yaw = -0.25; }
  // pose d'une bombe : le bras monte au-dessus de la tête puis la plaque au sol, petite flexion
  const ev = s.ev;
  if (ev && ev.nom === "pose" && ev.age < 0.42) {
    const p = ev.age / 0.42, w = p < 0.35 ? ease(p / 0.35) : 1 - ease((p - 0.35) / 0.45), fl = cloche(p);
    bras(aR, p < 0.35 ? 0.3 + 2.4 * w : -0.1 + 2.8 * w, 0.3, p < 0.35 ? 1.2 * w : 0.25, 0.6);
    bras(aL, 0.3 * fl, 0.4 * fl + 0.16, 0.5, 0.5);
    fwd = p < 0.35 ? 0.1 * w : -0.4 * fl; nod = 0.25 * fl; bob -= 0.06 * fl;
    r.legs.forEach((L) => { set(L.hip, 0, 0, 0.45 * fl); set(L.knee, 0, 0, -0.8 * fl); set(L.ankle, 0, 0, 0.35 * fl); });
  }
  // coup de pied dans une bombe
  if (ev && ev.nom === "pousse" && ev.age < 0.4) {
    const p = ev.age / 0.4, fl = cloche(p), L = r.legs[1];
    set(L.hip, 0, 0, 1.3 * fl); set(L.knee, 0, 0, -0.9 * (1 - fl) * fl - 0.1); set(L.ankle, 0, 0, -0.3 * fl);
    fwd = 0.18 * fl; bras(aL, 0.9 * fl, 0.5, 0.6, 0.5); bras(aR, -0.6 * fl, 0.4, 0.4, 0.5);
  }
  // cri de joie (il vient d'éliminer quelqu'un)
  if (ev && ev.nom === "joie" && ev.age < 1.1) {
    const p = ev.age, on = ease(Math.min(1, p * 6)) * ease(Math.min(1, (1.1 - p) * 5)), pump = Math.abs(Math.sin(p * 11)) * on;
    bras(aR, (Math.PI * 0.75 + 0.35 * pump) * on + 0.06 * (1 - on), 0.35, (1.2 - 1.0 * pump) * on + 0.35, 1);
    bob += 0.05 * pump; nod -= 0.15 * on; yaw = -0.4 * on;
  }
  // touché : bras qui moulinent, tête qui tourne, étoiles (pose « spin » du kart)
  if (s.spin) {
    const w = t * 16; bras(aL, 1.9 + Math.sin(w) * 1.2, 1.1, 0.5 + Math.sin(w * 1.3) * 0.6, 0.05); bras(aR, 1.9 + Math.cos(w) * 1.2, 1.1, 0.5 + Math.cos(w * 1.1) * 0.6, 0.05);
    yaw = Math.sin(t * 9) * 0.7; tilt = Math.sin(t * 7) * 0.45; nod = -0.25; starsOn = true; lean = Math.sin(t * 5) * 0.3; bob = Math.abs(Math.sin(t * 11)) * 0.04;
    r.legs.forEach((L, i) => { set(L.hip, 0, 0, 0.3 + 0.4 * Math.sin(w + i * 3)); set(L.knee, 0, 0, -0.6 - 0.4 * Math.sin(w * 1.2 + i)); set(L.ankle, 0, 0, 0); });
  }
  // victoire (pose « win » du kart), en sautillant
  if (s.win) {
    const b = Math.abs(Math.sin(t * 6));
    bras(aL, Math.PI * 0.9 - 0.25 * b, 0.6 + 0.2 * b, 0.1 + 0.5 * b, 0.95); bras(aR, Math.PI * 0.9 - 0.25 * (1 - b), 0.6 + 0.2 * (1 - b), 0.1 + 0.5 * (1 - b), 0.95);
    bob = 0.12 * b; nod = -0.2; yaw = Math.sin(t * 2.5) * 0.45; lean = Math.sin(t * 3) * 0.15;
    r.legs.forEach((L) => { set(L.hip, 0, 0, 0.25 * (1 - b)); set(L.knee, 0, 0, -0.5 * (1 - b)); set(L.ankle, 0, 0, 0.25 * (1 - b)); });
  }
  // endormi (manette déconnectée)
  if (s.dort) { nod = 0.55; tilt = 0.25; bras(aL, 0.05, 0.1, 0.2, 0.3); bras(aR, 0.05, 0.1, 0.2, 0.3); bob = -0.02; }
  set(r.pelvis, 0, 0, 0);
  set(r.torso, lean, twist, fwd);
  set(r.head, tilt, yaw - twist * 0.6, nod * -1 - fwd * 0.4);
  for (const [o, x, y, z] of T) { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; }
  r.pelvis.position.y = r.pelvisY + bob;
  if (r.stars) { r.stars.scale.setScalar(starsOn ? 1 : 1e-4); if (starsOn) r.stars.rotation.y = t * 6; }
  if (r.visage) { // avatar : expression selon l'action, cheveux souples
    const e = s.spin ? "etourdi" : s.dort ? "dort" : s.win ? "victoire" : ev && ev.nom === "joie" && ev.age < 1.1 ? "victoire" : ev && (ev.nom === "pose" || ev.nom === "pousse") && ev.age < 0.42 ? "effort" : s.wave ? "sourire" : r.joyeux ? "sourire" : "neutre";
    r.visage.exprimer(e); r.visage.regarder(yaw * 1.4); r.poseA = performance.now(); vivre(r, dt);
    if (r.objet && !!s.win !== !!r.tenu) { r.tenu = !!s.win; r.montrerObjet(r.tenu); } // le vainqueur brandit son objet fétiche
  } else if (r.lids && r.lids.length) { // clignement des yeux
    if (t > r.nextBlink + 0.14) r.nextBlink = t + 2 + Math.random() * 3.5;
    const bl = t > r.nextBlink ? 1 : 0, sq = starsOn ? 0.75 : s.dort ? 1 : 0;
    r.lids.forEach((l) => { l.scale.y = 0.08 + 0.92 * Math.max(bl, sq); });
  }
}
