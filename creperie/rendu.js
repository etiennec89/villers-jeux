/* Coup de feu à la crêperie — le dessin en 3D d'une cuisine (ou de deux, en duel) : lit l'état de regles.js sans jamais le modifier.
   creerRendu(canvas) → { preparer(cuisines, options), dessiner(dt, alpha, guides), evenements(k, ev), ecran(k, x, y, z), vider(), stats() }
     cuisines = [{ e, infos: [{ cle, char, nom, couleur, humain }] }] ; options = { decor, heure, invites: [ids d'amis qui viennent manger] } */
import * as THREE from "../kart/vendor/three.module.min.js";
import { R as REG, crepeDe, cuite, brulee, commandePour, coupee, COUPURE, travailDe } from "./regles.js";
import { p, fondre, boite, cyl, bille, tore, MAT, HAUT, meuble, tasIngredient, geoObjet, cleObjet, pileAssiettes, mouetteCorps, mouetteAile } from "./objets.js";
import { creerDecor, HEURES, THEMES, mer } from "./decor.js";
import { creerChef } from "./chefs.js";
import { icone, bulle } from "./icones.js";

const BAS = -0.92, ECART = 3.1, borne = (v, a, b) => (v < a ? a : v > b ? b : v), rien = (o) => { o.visible = false; };
const SURFACE = { billig: 0.2, planche: 0.08, plan: 0.01 };

/* étiquettes au-dessus des postes : une image par contenu, gardée */
const TEX = new Map(); function texture(cle, canvas) { if (!TEX.has(cle)) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; TEX.set(cle, t); } return TEX.get(cle); }
const JAUGE = { vertexShader: "varying vec2 u; void main(){ u = uv * 2. - 1.; vec4 m = modelViewMatrix * vec4(0.,0.,0.,1.); m.xy += position.xy * vec2(length(modelMatrix[0].xyz)); gl_Position = projectionMatrix * m; }",
  fragmentShader: "uniform float k; uniform vec3 c; uniform sampler2D i; varying vec2 u; void main(){ float r = length(u); if (r > 1.) discard; float a = atan(u.x, u.y) / 6.2831853; a = a < 0. ? a + 1. : a; vec3 q = vec3(1., .985, .93); if (r > .92) q = vec3(.04, .02, .01); else if (r > .66) q = a < k ? c : vec3(.72, .67, .58); else { vec4 t = texture2D(i, u / .66 * .5 + .5); q = mix(q, t.rgb, t.a); } gl_FragColor = vec4(q, 1.); \n#include <colorspace_fragment>\n }" };

export function creerRendu(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); R.outputColorSpace = THREE.SRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 16 / 9, 1, 160), hemi = new THREE.HemisphereLight("#fff", "#caa", 1.5), sol = new THREE.DirectionalLight("#fff", 2.3);
  sol.castShadow = true; sol.shadow.mapSize.set(1536, 1024); sol.shadow.bias = -0.0008; sol.shadow.normalBias = 0.03; S.add(hemi, sol, sol.target); S.background = new THREE.Color("#a9dcee");
  let K = [], decor = null, t = 0, qualite = 0, lent = 0, chauffe = 60, secousse = 0, emprise = [10, 7]; const images = [], V = new THREE.Vector3(), O = new THREE.Object3D(), COL = new THREE.Color();

  /* ---------- particules : une seule instance de maillage ---------- */
  const NP = 260, grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: "#ffffff", emissiveIntensity: 0.18 }), NP), P = Array.from({ length: NP }, () => ({ v: 0 })); let tour = 0; grains.frustumCulled = false; grains.setColorAt(0, COL.set("#fff")); S.add(grains);
  function grain(x, y, z, o) { const g = P[tour = (tour + 1) % NP]; Object.assign(g, { x, y, z, vx: 0, vy: 1, vz: 0, g: 0, v: 1, d: 1, a: 0.06, b: 0, ...o }); g.d = g.v; grains.setColorAt(P.indexOf(g), COL.set(o.c || "#fff")); grains.instanceColor.needsUpdate = true; }
  const h = (a) => (Math.random() - 0.5) * 2 * a;
  const fumee = (x, y, z, c = "#f5f1ea", n = 1, f = 1) => { for (let i = 0; i < n; i++) grain(x + h(0.18), y, z + h(0.18), { vx: h(0.2), vy: 0.7 + Math.random() * 0.5, vz: h(0.15), v: 0.9 + Math.random() * 0.5, a: 0.06 * f, b: 0.13 * f, c }); };
  const gerbe = (x, y, z, cs, n, f = 2) => { n = qualite > 1 ? n >> 1 : n; for (let i = 0; i < n; i++) grain(x, y, z, { vx: h(f), vy: 1 + Math.random() * f * 1.4, vz: h(f), g: 7, v: 0.5 + Math.random() * 0.5, a: 0.05 + Math.random() * 0.05, b: 0.01, c: cs[i % cs.length] }); };
  function majGrains(dt) { P.forEach((g, i) => { if (g.v > 0) { g.v -= dt; g.vy -= g.g * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const k = 1 - Math.max(0, g.v) / g.d, s = (g.a + (g.b - g.a) * k) * (g.v < 0.2 ? Math.max(0, g.v) / 0.2 : 1); O.position.set(g.x, g.y, g.z); O.scale.setScalar(Math.max(1e-4, s)); } else O.scale.setScalar(1e-4); O.updateMatrix(); grains.setMatrixAt(i, O.matrix); }); grains.instanceMatrix.needsUpdate = true; }

  /* ---------- vent : des traits blancs couchés ---------- */
  const traits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.025, 0.05), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 }), 26); traits.frustumCulled = false; traits.visible = false; S.add(traits); const T = Array.from({ length: 26 }, () => [Math.random(), Math.random(), Math.random(), 0.6 + Math.random() * 0.8]);

  /* ================= construire ================= */
  function construire(cu, ox, th, o) {
    const e = cu.e, g = new THREE.Group(); g.position.set(ox - e.W / 2, 0, -e.L / 2); S.add(g); const fixes = [], sols = [], k = { e, infos: cu.infos, g, ox, postes: [], bandes: {}, chefs: [], clients: [], sol: new Map(), vols: new Map() }, camion = o.decor === "camion", ponton = o.decor === "ponton";
    const carreau = (i, j, y = 0) => p(boite(0.985, 0.1, 0.985, 0.02), th.sol[(i + j) % 2], i + 0.5, y - 0.1, j + 0.5);
    for (let j = 0; j < e.L; j++) for (let i = 0; i < e.W; i++) { const c = e.sol[j * e.W + i]; if (c === " " || COUPURE.includes(c)) continue; sols.push(carreau(i, j)); if (ponton) fixes.push(p(boite(1, 0.3, 1, 0.02), (i + j) % 2 ? "#8a5d3d" : "#7a5236", i + 0.5, -0.4, j + 0.5)); else fixes.push(p(boite(1, camion ? 0.75 : 0.84, 1, 0.02), th.socle, i + 0.5, camion ? -0.85 : BAS, j + 0.5)); }
    if (ponton) for (let i = 0; i < e.W; i++) for (const j of [0, e.L - 1]) if (e.sol[j * e.W + i] !== " " && i % 2 === 0) fixes.push(p(cyl(0.13, 0.15, 1.6, 10), "#5f3e28", i + 0.5, -1.9, j + (j ? 0.85 : 0.15)));
    if (camion) { // roues, phares, cabine : la cuisine roule vraiment
      for (const x of [1.6, 3.6, e.W - 3.6, e.W - 1.6]) fixes.push(p(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 20).rotateX(Math.PI / 2), "#2b2d31", x, -0.98, e.L + 0.02), p(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 14).rotateX(Math.PI / 2), "#e8edf0", x, -0.98, e.L + 0.02));
      const x = e.W + 4.1; fixes.push(p(boite(2.2, 1.9, 4.4, 0.3), "#d8463c", x, -0.95, e.L / 2), p(boite(1.7, 0.95, 4.1, 0.2), "#bfe6f5", x + 0.32, 0.12, e.L / 2), p(boite(1.9, 0.16, 4.3, 0.08), "#fff8ea", x - 0.05, 1.0, e.L / 2), p(boite(0.16, 0.34, 4.2, 0.06), "#fff8ea", x + 1.08, -0.7, e.L / 2)); for (const z of [-1.5, 1.5]) fixes.push(p(bille(0.2, 12, 8), "#ffe9a0", x + 1.1, -0.1, e.L / 2 + z), p(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 20).rotateX(Math.PI / 2), "#2b2d31", x, -0.98, e.L / 2 + z * 1.45));
    }
    if (camion || ponton) { for (let q = 0; q < e.L * 2 - 1; q++) fixes.push(p(boite(2.5, 0.2, 0.47, 0.03), ponton ? (q % 2 ? "#a9794e" : "#b98858") : q % 2 ? "#c9ccd0" : "#b9bec4", e.W + 1.45, BAS - 0.2, 0.5 + q * 0.5)); if (ponton) for (const z of [0.8, e.L - 0.8]) fixes.push(p(cyl(0.13, 0.15, 1.4, 10), "#5f3e28", e.W + 2.5, -2, z)); }
    for (const q of e.postes) { fixes.push(meuble(q.type, th, q.ing).map((x) => x.translate(q.x, 0, q.z))); if (q.type === "bac") fixes.push(tasIngredient(q.ing).clone().translate(q.x, HAUT + 0.13, q.z)); }
    const maille = (geo, ombre = true) => { const m = new THREE.Mesh(geo, MAT); m.receiveShadow = true; m.castShadow = ombre; g.add(m); return m; }; k.jetables = [maille(fondre(sols), false).geometry, maille(fondre(fixes)).geometry];
    for (const c in e.coupures) { // les bandes que la mer (ou la route) emporte
      const l = [], xs = []; e.sol.forEach((s, n) => { if (s !== c) return; const i = n % e.W, j = (n / e.W) | 0; xs.push([i, j]); l.push(e.coupures[c].peau === "eau" ? [p(boite(0.94, 0.12, 0.985, 0.02), (i + j) % 2 ? "#c79660" : "#b98850", i + 0.5, -0.12, j + 0.5)] : [0, 1, 2, 3].map((q) => p(boite(0.16, 0.12, 1, 0.02), q % 2 ? "#59626b" : "#76818b", i + 0.125 + q * 0.25, -0.13, j + 0.5))); });
      const i0 = Math.min(...xs.map((x) => x[0])), i1 = Math.max(...xs.map((x) => x[0])) + 1, j0 = Math.min(...xs.map((x) => x[1])), j1 = Math.max(...xs.map((x) => x[1])) + 1, b = maille(fondre(l), false); k.jetables.push(b.geometry);
      const z = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture("zebre", zebre()), transparent: true, opacity: 0, depthWrite: false })); const zs = []; for (const x of [i0 + 0.17, i1 - 0.17]) { const m = z.clone(); m.scale.set(0.34, 1, j1 - j0); m.position.set(x, 0.015, (j0 + j1) / 2); g.add(m); zs.push(m); }
      let eau = null; if (e.coupures[c].peau === "eau") { eau = mer(i1 - i0, e.L + 1.2, HEURES[o.heure].mer, -1.25); eau.position.x = (i0 + i1) / 2; eau.position.z = e.L / 2; g.add(eau); }
      k.bandes[c] = { sol: b, zs, eau, y: 0, i0, i1, j0, j1 };
    }
    for (const q of e.postes) k.postes.push(creerPoste(k, q));
    cu.infos.forEach((inf, n) => { const c = creerChef(inf, e.n > 4 || o.deux ? 1 : 0), an = new THREE.Mesh(tore(0.36, 0.05, 28), new THREE.MeshBasicMaterial({ color: inf.couleur })); an.position.y = 0.03; g.add(c.g, an); const cible = new THREE.Mesh(CADRE, new THREE.MeshBasicMaterial({ color: inf.couleur, depthTest: false, transparent: true })); cible.renderOrder = 4; cible.visible = false; const fleche = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture("f" + inf.couleur, dessinFleche(inf.couleur)), depthTest: false, transparent: true })); fleche.center.set(0.5, 0); fleche.scale.set(0.78, 0.9, 1); fleche.renderOrder = 8; fleche.visible = false; g.add(cible, fleche); k.chefs.push({ c, an, cible, fleche, inf, salue: n }); });
    // les clients : des amis qui ne jouent pas, sinon des promeneurs
    const nb = o.deux ? 4 : 5, SER = e.postes.filter((q) => q.type === "service"), zs = SER.reduce((s, q) => s + q.z, 0) / SER.length; for (let n = 0; n < nb; n++) { const ami = o.invites && o.invites.length ? o.invites.shift() : null, c = creerChef({ char: ami, couleur: ["#4d8fb8", "#e08a3c", "#7a9a4b", "#a86aa0", "#d15d5d"][n % 5] }, 1, false), rang = n % 3, col = (n / 3) | 0; c.g.position.y = BAS; g.add(c.g); k.clients.push({ c, x: e.W + 0.85 + col * 0.95 + (rang % 2) * 0.12, z: zs + (rang - 1) * 1.05 + col * 0.4, ici: 0, pour: null, joie: 0 }); }
    const m = new THREE.Group(), ail = [-1, 1].map((s) => { const a = new THREE.Mesh(AILES[s], MAT); a.position.set(0, 0.36, s * 0.12); m.add(a); return a; }), butin = new THREE.Mesh(undefined, MAT); m.add(new THREE.Mesh(CORPS, MAT), butin); m.traverse((x) => { x.castShadow = true; }); butin.position.set(0.55, 0.3, 0); butin.scale.setScalar(0.7); butin.geometry = geoObjet({ t: "crepe", cuit: 7, garn: [], pliee: false }); m.visible = false; g.add(m); k.mouette = { m, ail, butin, x: 9, y: 8, z: -6 };
    return k;
  }
  const CADRE = (() => { const f = new THREE.Shape(), r = 0.16, q = 0.52, tr = (s, d, sh) => { const a = d; sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a); sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a); }; tr(1, q, f); const t2 = new THREE.Path(); tr(1, q - 0.1, t2); f.holes.push(t2); return new THREE.ShapeGeometry(f, 4).rotateX(-Math.PI / 2); })();
  const CORPS = mouetteCorps(), AILES = { [-1]: mouetteAile(-1), 1: mouetteAile(1) }, FEU = tore(0.45, 0.035, 30);
  function dessinFleche(couleur) { // grosse flèche à la couleur du joueur, cernée de blanc puis d'encre : elle se voit sur tous les fonds
    const c = document.createElement("canvas"); c.width = 156; c.height = 180; const g = c.getContext("2d"), f = new Path2D("M54 22H102V92H136L78 158L20 92H54Z"); g.lineJoin = "round"; for (const [l, q] of [[34, "#14304f"], [20, "#ffffff"]]) { g.lineWidth = l; g.strokeStyle = q; g.stroke(f); } g.fillStyle = couleur; g.fill(f); return c;
  }
  function zebre() { const c = document.createElement("canvas"); c.width = 32; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#ffc933"; g.fillRect(0, 0, 32, 256); g.fillStyle = "#2b1b12"; for (let k = -1; k < 9; k++) { g.beginPath(); g.moveTo(0, k * 32); g.lineTo(32, k * 32 + 16); g.lineTo(32, k * 32 + 32); g.lineTo(0, k * 32 + 16); g.fill(); } return c; }

  function creerPoste(k, q) {
    const u = { q, cle: "", cle2: "", fond: "" }, m = u.objet = new THREE.Mesh(undefined, MAT); m.castShadow = true; m.receiveShadow = true; m.visible = false; m.position.set(q.x, HAUT + (SURFACE[q.type] || 0.05), q.z); k.g.add(m);
    if (q.type === "evier") { m.position.set(q.x - 0.08, HAUT - 0.14, q.z); m.scale.setScalar(0.85); const n = u.second = new THREE.Mesh(undefined, MAT); n.castShadow = true; n.visible = false; n.position.set(q.x + 0.2, HAUT + 0.03, q.z + 0.24); n.scale.setScalar(0.75); k.g.add(n); }
    if (q.type === "billig") { const f = u.feu = new THREE.Mesh(FEU, new THREE.MeshBasicMaterial({ color: "#ff7a2e" })); f.position.set(q.x, HAUT + 0.12, q.z); k.g.add(f); }
    const j = u.jauge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...JAUGE, uniforms: { k: { value: 0 }, c: { value: new THREE.Color("#ff8a2e") }, i: { value: null } }, depthTest: false, transparent: true })); j.position.set(q.x, HAUT + 0.86, q.z - 0.1); j.scale.setScalar(0.62); j.renderOrder = 6; j.frustumCulled = false; j.visible = false;
    const s = u.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); s.position.copy(j.position); s.renderOrder = 6; s.visible = false; k.g.add(j, s); return u;
  }

  /* ce qu'il faut montrer au-dessus d'un poste : une jauge, une bulle de garnitures ou un signal */
  function etiquette(e, q) {
    if (e.mouette.cible === q.id && (e.mouette.etat === "arrive" || e.mouette.etat === "picore")) return { signe: "mouette", vif: true };
    const w = q.prog > 0 && travailDe(q); if (w) return { jauge: q.prog, icone: w.nom, c: "#2f9be0" };
    if (q.type === "billig" && !q.allume) return { signe: "eteint", vif: true };
    if (q.type === "evier" && q.sales > 0) return { signe: "laver" };
    if (q.type === "retour" && q.n > 0 && !e.postes.some((x) => (x.type === "pile" && x.n) || (x.type === "evier" && (x.propres || x.sales)))) return { signe: "sales", vif: true };
    const cr = crepeDe(q.objet); if (!cr) return null; if (brulee(cr)) return { signe: "brulee", vif: true };
    if (q.type === "billig" && !cuite(cr)) return { jauge: cr.cuit / REG.cuisson, icone: "crepe", c: "#ff8a2e" };
    if (q.type === "billig" && cr.cuit > REG.cuisson + REG.alerteBrule) return { signe: "alerte", vif: true };
    if (cr.garn.length) return { bulle: [...cr.garn, ...(cr.pliee ? [q.objet.t === "assiette" ? "servir" : "assiette"] : commandePour(e, cr) && cuite(cr) ? ["plier"] : [])] };
    return q.type === "billig" ? { jauge: 1, icone: "crepe", c: "#35b34a" } : null;
  }
  function majPoste(e, u) {
    const q = u.q, o = q.type === "pile" ? null : q.type === "evier" ? (q.sales ? { t: "sales", n: q.sales } : null) : q.type === "retour" ? (q.n ? { t: "sales", n: q.n } : null) : q.objet;
    if (q.type === "pile") { const c = "n" + q.n; if (u.cle !== c) { u.cle = c; u.objet.geometry = pileAssiettes(Math.min(7, q.n)); u.objet.visible = q.n > 0; } } else { const c = o ? cleObjet(o) : ""; if (u.cle !== c) { u.cle = c; if (c) u.objet.geometry = geoObjet(o); u.objet.visible = !!c; u.pop = 1; } }
    if (u.pop > 0) { u.pop = Math.max(0, u.pop - 0.09); const s = 1 + Math.sin(u.pop * Math.PI) * 0.16; if (q.type !== "evier") u.objet.scale.set(s, 1, s); }
    if (u.second) { const c = "p" + q.propres; if (u.cle2 !== c) { u.cle2 = c; u.second.geometry = pileAssiettes(Math.min(5, q.propres)); u.second.visible = q.propres > 0; } }
    if (u.feu) { u.feu.visible = q.allume; const s = 1 + Math.sin(t * 13 + q.id) * 0.015; u.feu.scale.set(s, 1, s); }
    const cr = q.type === "billig" && q.allume && crepeDe(q.objet); if (cr && Math.random() < (cr.cuit > REG.cuisson + REG.alerteBrule ? 0.3 : 0.05)) fumee(q.x + u.objet.parent.position.x, HAUT + 0.3, q.z + u.objet.parent.position.z, cr.cuit > REG.cuisson + REG.alerteBrule ? "#6d645e" : "#ffffff", 1, 0.8);
    const l = etiquette(e, q); u.jauge.visible = !!l && l.jauge != null; u.sprite.visible = !!l && l.jauge == null; if (!l) return;
    if (l.jauge != null) { const m = u.jauge.material.uniforms; m.k.value = borne(l.jauge, 0, 1); m.c.value.set(l.c); m.i.value = texture("i" + l.icone, icone(l.icone, 128)); return; }
    const c = l.signe ? "i" + l.signe : "b" + l.bulle.join(); if (u.fond !== c) { u.fond = c; const im = l.signe ? icone(l.signe, 128) : bulle(l.bulle); u.sprite.material.map = texture(c, im); u.sprite.material.needsUpdate = true; const H = l.signe ? 0.7 : 0.72; u.taille = [H * im.width / im.height, H]; u.sprite.center.set(0.5, l.signe ? 0.35 : 0.2); }
    const s = l.vif ? 1 + Math.abs(Math.sin(t * 6)) * 0.22 : 1; u.sprite.scale.set(u.taille[0] * s, u.taille[1] * s, 1);
  }

  /* ================= préparer, cadrer ================= */
  function vider() { for (const k of K) { S.remove(k.g); k.chefs.forEach((c) => c.c.jeter()); k.clients.forEach((c) => c.c.jeter()); k.jetables.forEach((x) => x.dispose()); k.postes.forEach((u) => { u.jauge.geometry.dispose(); u.jauge.material.dispose(); u.sprite.material.dispose(); }); } K = []; if (decor) { S.remove(decor.groupe); decor.vider(); decor = null; } P.forEach((g) => { g.v = 0; }); }
  function preparer(cuisines, o) {
    vider(); const L = Math.max(...cuisines.map((c) => c.e.L)), larg = cuisines.reduce((s, c) => s + c.e.W, 0) + ECART * (cuisines.length - 1), hr = HEURES[o.heure], th = THEMES[o.decor]; emprise = [larg, L]; o = { ...o, deux: cuisines.length > 1, invites: (o.invites || []).slice() };
    hemi.color.set(hr.haut); hemi.groundColor.set(hr.bas); hemi.intensity = hr.fh; sol.color.set(hr.soleil); sol.intensity = hr.fs; sol.position.set(...hr.dir).multiplyScalar(1.5); S.background.set(hr.ciel); const c = sol.shadow.camera; Object.assign(c, { left: -larg / 2 - 4, right: larg / 2 + 4, top: L / 2 + 4, bottom: -L / 2 - 4, near: 1, far: 60 }); c.updateProjectionMatrix();
    decor = creerDecor(o.decor, o.heure, larg + (o.decor === "camion" ? 3 : 1.5), L); S.add(decor.groupe); let x = -larg / 2; for (const cu of cuisines) { K.push(construire(cu, x + cu.e.W / 2, th, o)); x += cu.e.W + ECART; }
    taille(); lent = 0; chauffe = 90;
  }
  /* la cuisine entière tient entre la rangée des commandes et la barre du bas : même angle partout, on ne règle que la distance et le décalage */
  function cadrer() {
    const w = canvas.clientWidth || innerWidth, hh = canvas.clientHeight || innerHeight, [L, D] = emprise, ang = 57 * Math.PI / 180, haut = 0.185, bas = 0.085, bord = 0.028; cam.clearViewOffset(); cam.aspect = w / hh;
    const pts = [[-L / 2, 0, -D / 2], [L / 2 + 1.6, 0, -D / 2], [-L / 2, HAUT + 0.75, -D / 2], [L / 2, HAUT + 0.75, -D / 2], [-L / 2, -0.3, D / 2], [L / 2 + 1.6, -0.3, D / 2]]; let b;
    const mesure = (d) => { cam.position.set(0, Math.sin(ang) * d, Math.cos(ang) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); b = [9, 9, -9, -9]; for (const q of pts) { V.set(...q).project(cam); b = [Math.min(b[0], V.x), Math.min(b[1], V.y), Math.max(b[2], V.x), Math.max(b[3], V.y)]; } return (b[2] - b[0]) / 2 <= 1 - 2 * bord && (b[3] - b[1]) / 2 <= 1 - haut - bas; };
    let d0 = 8, d1 = 70; for (let i = 0; i < 22; i++) { const d = (d0 + d1) / 2; if (mesure(d)) d1 = d; else d0 = d; } mesure(d1);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, vy = bas - haut; cam.setViewOffset(w, hh, cx * w / 2, -(cy - vy) * hh / 2, w, hh); K.cam = cam.position.clone();
  }
  function taille() { const w = canvas.clientWidth || innerWidth, hh = canvas.clientHeight || innerHeight; R.setPixelRatio(qualite === 0 ? Math.min(devicePixelRatio, 1.5) : qualite === 1 ? 1 : 0.72); R.setSize(w, hh, false); if (K.length) cadrer(); }
  function regler(q) { qualite = q; sol.castShadow = q < 2; taille(); K.forEach((k) => k.clients.forEach((c) => { c.c.g.visible = q < 2; })); }
  addEventListener("resize", taille);

  /* ================= une image ================= */
  const lisse = (a, b, k) => a + (b - a) * k;
  function dessinerCuisine(k, dt, al, guides, scene) {
    const e = k.e;
    for (const c in k.bandes) { const b = k.bandes[c], q = e.coupures[c], but = coupee(e, c) ? 1 : 0; b.y += (but - b.y) * (1 - Math.exp(-dt * 4.5)); const y = b.y; b.sol.position.y = b.eau ? -y * 0.75 : -y * 1.3; b.sol.visible = y < 0.97; if (b.eau) { const m = q.alerte ? 0.35 : 0; b.monte = lisse(b.monte || 0, Math.max(but, m), 1 - Math.exp(-dt * 2.5)); b.eau.position.y = -1.25 + b.monte * 1.1 + Math.sin(t * 2) * 0.02; b.eau.material.uniforms.t.value = t * 1.6; }
      const o = q.alerte ? (Math.sin(t * 9) > -0.2 ? 1 : 0.15) : coupee(e, c) ? 0 : 0.0; b.zs.forEach((z) => { z.material.opacity = o; z.visible = o > 0.01; }); }
    k.postes.forEach((u) => majPoste(e, u));
    const vers = {}; if (guides) for (const [cle, g] of guides) (vers[g.x + "," + g.z] ||= []).push(cle); // deux flèches vers le même endroit se mettent côte à côte
    k.chefs.forEach((o, n) => {
      const c = e.chefs[n]; if (!c) return; const x = lisse(c.px, c.x, al), z = lisse(c.pz, c.z, al), vit = Math.hypot(c.vx, c.vz); o.c.g.position.set(x, 0, z); o.an.position.set(x, 0.03, z); const w = c.travail >= 0 ? travailDe(e.postes[c.travail]) : null;
      o.c.animer({ dx: c.dx, dz: c.dz, vit, main: c.main, travail: w && w.nom, geste: c.geste, tGeste: c.tGeste, emporte: c.emporte, gagne: scene === "gagne", salue: scene === "salue", dort: o.inf.dort }, dt);
      if (c.glisse > 0 && Math.random() < 0.6) grain(x + k.g.position.x, 0.08, z + k.g.position.z, { vx: h(0.5), vy: 0.5, vz: h(0.5), v: 0.35, a: 0.07, b: 0.02, c: "#fff6e0" });
      const a = o.inf.humain && !scene ? c.cibleB && c.travail < 0 ? c.cibleB : c.cibleA : null, but = a && (a.genre === "poste" ? e.postes[a.id] : a.genre === "sol" ? e.sols.find((s) => s.id === a.id) : e.chefs.find((s) => s.cle === a.id)); o.cible.visible = !!but; if (but) { const s = (a.genre === "poste" ? 1 : 0.75) * (1 + Math.sin(t * 7) * 0.03); o.cible.position.set(but.x, a.genre === "poste" ? HAUT + 0.03 : 0.04, but.z); o.cible.scale.set(s, 1, s); }
      const g = !scene && guides && guides.get(c.cle); o.fleche.visible = !!g; if (g) { const l = vers[g.x + "," + g.z]; o.fleche.position.set(g.x + (l.indexOf(c.cle) - (l.length - 1) / 2) * 0.62, (g.genre === "sol" ? 0.3 : HAUT + 0.25) + Math.abs(Math.sin(t * 5)) * 0.25, g.z); }
    });
    // au sol, en l'air
    const poser = (carte, l, f) => { const vus = new Set(); for (const s of l) { vus.add(s.id); let m = carte.get(s.id); if (!m) { m = new THREE.Mesh(geoObjet(s.objet), MAT); m.castShadow = true; k.g.add(m); carte.set(s.id, m); } f(m, s); } for (const [id, m] of carte) if (!vus.has(id)) { k.g.remove(m); carte.delete(id); } };
    poser(k.sol, e.sols, (m, s) => { m.position.set(s.x, 0.06 + Math.abs(Math.sin(t * 3 + s.id)) * 0.05, s.z); m.rotation.y = t * 0.8; }); poser(k.vols, e.vols, (m, s) => { const q = borne(s.t / s.d, 0, 1); m.position.set(s.x, 0.9 + Math.sin(q * Math.PI) * (0.5 + s.d * 1.6), s.z); m.rotation.set(t * 7, t * 5, 0); });
    // la mouette
    const M = e.mouette, G = k.mouette, cible = M.cible >= 0 && e.postes[M.cible]; G.m.visible = M.etat !== "loin"; if (M.etat === "loin") { G.x = e.W + 5; G.y = 8; G.z = -5; } else if (cible) {
      let x = cible.x, y = HAUT + 0.12, z = cible.z + 0.05, q = 1, vol = 1; if (M.etat === "arrive") { q = borne(M.t / REG.mouetteArrive, 0, 1); q = q * q * (3 - 2 * q); x += Math.sin(q * 7) * (1 - q) * 3 + (1 - q) * 6; z += Math.cos(q * 7) * (1 - q) * 2.5 - (1 - q) * 5; y += (1 - q) * 5.5; } else if (M.etat === "picore") { vol = 0; y += Math.abs(Math.sin(t * 11)) * 0.05; } else { q = M.t / 1.6; x -= q * q * 9; y += q * 7; z -= q * 5; }
      const dx = x - G.x, dz = z - G.z; if (M.etat !== "picore" && Math.hypot(dx, dz) > 0.002) G.m.rotation.y = Math.atan2(-dz, dx); G.m.rotation.z = M.etat === "picore" ? -0.28 - Math.abs(Math.sin(t * 11)) * 0.35 : 0; G.x = x; G.y = y; G.z = z; G.m.position.set(x, y, z); G.ail.forEach((a, i) => { a.rotation.x = vol ? (i ? 1 : -1) * Math.sin(t * 17) * 0.7 : (i ? 1 : -1) * 1.15; }); G.butin.visible = M.etat === "fuit" && !!M.butin;
    }
    // les clients viennent au comptoir quand leur commande arrive, et repartent ravis
    const ids = e.commandes.map((q) => q.id); k.clients.forEach((c) => { if (c.pour != null && !ids.includes(c.pour)) { if (!c.joie) c.joie = 1.1; c.joie -= dt; if (c.joie <= 0) { c.pour = null; c.joie = 0; } } }); const pris = new Set(k.clients.map((c) => c.pour)); for (const id of ids) if (!pris.has(id)) { const c = k.clients.find((x) => x.pour == null && x.ici < 0.1); if (!c) break; c.pour = id; pris.add(id); }
    if (qualite < 2) k.clients.forEach((c, n) => { const but = c.pour != null ? 1 : 0, av = c.ici; c.ici = borne(c.ici + borne(but - c.ici, -dt * 0.75, dt * 0.75), 0, 1); const v = Math.abs(c.ici - av) / dt * 5, q = 1 - c.ici; c.c.g.visible = c.ici > 0.02; c.c.g.position.set(c.x + q * 1.2, BAS + 0.02, c.z + q * (k.ox < 0 && K.length > 1 ? 5.5 : 5)); const o = e.commandes.find((x) => x.id === c.pour), presse = o && o.reste / o.patience < 0.3; c.c.animer({ dx: v > 0.2 ? 0 : -1, dz: v > 0.2 ? (but ? -1 : 1) : 0.35, vit: v, gagne: c.joie > 0, saute: presse, salue: scene === "salue" && n % 2 }, dt); });
  }
  function dessiner(dt, al = 1, guides = [], scene = null) {
    t += dt; if (!K.length) return; decor.avancer(t, dt); K.forEach((k, i) => dessinerCuisine(k, dt, al, guides[i], scene)); majGrains(dt);
    const e = K[0].e, v = e.vent; traits.visible = v.etat !== "calme"; if (traits.visible) { const f = v.etat === "souffle" ? 1 : 0.4, s = e.N.ventDir || 1, w = emprise[0] + 8; T.forEach((q, i) => { q[0] = (q[0] + dt * f * q[3] * 1.1) % 1; O.position.set(s * (q[0] - 0.5) * w, 0.6 + q[1] * 1.6, (q[2] - 0.5) * (emprise[1] + 2)); O.rotation.set(0, 0, 0); O.scale.set((0.6 + q[3]) * (0.4 + f), 1, 1); O.updateMatrix(); traits.setMatrixAt(i, O.matrix); }); traits.instanceMatrix.needsUpdate = true; }
    secousse = Math.max(0, secousse - dt * 1.6); const penche = e.virage || 0; cam.position.set(K.cam.x + h(secousse * 0.12), K.cam.y + h(secousse * 0.12), K.cam.z); K.forEach((k) => { k.g.rotation.z = penche * -0.035; }); R.render(S, cam);
    if (chauffe > 0) chauffe--; else if (dt < 0.25) { images.push(dt); if (images.length > 120) images.shift(); lent = dt > 0.024 ? lent + dt : Math.max(0, lent - dt * 0.7); if (lent > 2 && qualite < 2) { lent = 0; regler(qualite + 1); chauffe = 40; } }
  }
  const FARINE = ["#ffffff", "#f7e2ae", "#ffc933"], EAU = ["#dff4fb", "#a9def3", "#ffffff"], FETE = ["#cf2f3b", "#ffc933", "#1b6a97", "#ffffff", "#5fb53c"];
  function evenements(n, ev) {
    const k = K[n]; if (!k) return; const X = k.g.position.x, Z = k.g.position.z;
    for (const v of ev) { const x = (v.x || 0) + X, z = (v.z || 0) + Z; switch (v.n) {
      case "verser": gerbe(x, HAUT + 0.3, z, FARINE, 5, 1); break; case "garnir": gerbe(x, HAUT + 0.4, z, ["#ffffff", "#ffe9b8"], 6, 1.2); break; case "plier": case "couper": gerbe(x, HAUT + 0.3, z, FARINE, 9, 1.6); break; case "laver": gerbe(x, HAUT + 0.2, z, EAU, 12, 1.6); break;
      case "servir": gerbe(x, HAUT + 0.5, z, FETE, 26, 3); break; case "eteint": fumee(x, HAUT + 0.3, z, "#8d8781", 6); break; case "rallumer": case "protege": gerbe(x, HAUT + 0.3, z, ["#ffb02e", "#ff7a2e"], 10, 1.5); break; case "brulee": fumee(x, HAUT + 0.3, z, "#3d3632", 9, 1.4); break;
      case "ouste": gerbe(x, HAUT + 0.6, z, ["#ffffff", "#dfe6ec"], 14, 2.2); break; case "vol": gerbe(x, HAUT + 0.3, z, ["#ffffff", "#e9b35a"], 8, 1.6); secousse = 0.4; break; case "tombe": gerbe(x, 0.1, z, FARINE, 6, 1); break; case "plouf": case "emporte": gerbe(x, 0, z, EAU, 20, 2.4); break; case "coupe": if (v.peau === "eau") { const b = k.bandes[v.s]; for (let j = b.j0; j < b.j1; j++) gerbe((b.i0 + b.i1) / 2 + X, 0, j + 0.5 + Z, EAU, 8, 2.2); } secousse = 0.5; break;
      case "vent": secousse = 0.5; break; case "car": decor.car(); break; case "rattraper": gerbe(x, 1.4, z, ["#ffc933", "#ffffff"], 8, 1.4); break; } }
  }
  function ecran(n, x, y, z) { const k = K[n]; if (!k) return null; V.set(x + k.g.position.x, y, z + k.g.position.z).project(cam); return { x: (V.x + 1) / 2 * (canvas.clientWidth || innerWidth), y: (1 - V.y) / 2 * (canvas.clientHeight || innerHeight) }; }
  return { preparer, dessiner, evenements, ecran, vider, regler, pret: () => K.every((k) => k.chefs.every((c) => c.c.pret)), stats: () => { const l = images.slice().sort((a, b) => a - b); return { appels: R.info.render.calls, triangles: R.info.render.triangles, qualite, image: l.length ? +(l[l.length >> 1] * 1000).toFixed(1) : null, p95: l.length ? +(l[Math.floor(l.length * 0.95)] * 1000).toFixed(1) : null }; }, scene: S, cam, get K() { return K; } };
}
