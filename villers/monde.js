// La ville de Villers en 3D, prête à poser dans n'importe quel jeu.
//
//   import { creerVille } from "../villers/monde.js";
//   const ville = await creerVille(canvas, { heure: 11, avance: (faits, total) => {} });
//   ville.maj(dt);  ville.dessiner(camera);
//
// Options : fond (survol lent, qualité réduite : page d'accueil), heure (0 à 24), meteo ("beau" | "nuages" | "brume"),
//   passants, mouettes (nombres), reperes (anneaux devant les lieux), renderer et scene (pour s'insérer dans un moteur existant :
//   le kart), qualite (0 belle à 3 légère), auto (false : pas de baisse automatique), maree (nombre fixe ; sinon elle va et vient).
// Objet rendu : scene, renderer, camera, maj(dt), dessiner(camera, { numero, x, y, l, h, cible }), sol(x, z), libre(x, z, r), deplacer(p, dx, dz, r),
//   lieux, heure(h, meteo), qualite (lecture / écriture), nuit, sonner(), portail(bool), reperes(bool), redimensionner(), detruire(), infos().
// Écran partagé : appeler dessiner() une fois par vue avec un « numero » de 0 à 3 et son cadre en pixels CSS (origine en bas à gauche).
//   « trous » = [{ x, y, z, k }] : points à garder visibles, le décor placé devant s'efface en rond (k = 0 à 1, ouverture).
//   ville.partage = nombre de vues : le détail lointain baisse, la définition de l'image ne change pas.
// Les ombres sont calculées pour le décor seulement (rien à refaire à chaque image) ; pour un personnage : creerOmbres(n) de ce module.
import * as THREE from "../kart/vendor/three.module.min.js";
import { BATIMENTS, OBJETS, RUES, RAILS, EAUX, NIVEAUX, DIGUE, RAMPES, LIEUX, CREDIT, MERMOZ, GEORGES, PALEOSPACE, TENNIS, bord, cote, coins, dims, rueProche, sDe, altitude } from "./plan.js";
import { XS, ZS, GRILLE, BORDS, QUAI, quai, sol, terrain } from "./terrain.js";
import { creerMaisons } from "./maisons.js";
import { libre, deplacer, chemin } from "./collisions.js";
import { COMMUN, TROUS, matiereSol, matiereEau } from "./matieres.js";
import { Foule, matiere } from "./foule.js";
import { creerCiel } from "./ciel.js";
import { creerVie } from "./vie.js";
import { survol } from "./camera.js";

for (const o of OBJETS) { const plat = { manege: 3, kiosque: 3, petanque: 4 }[o.id]; if (o.falaise) { const { s } = cote(o.x, o.z), derriere = Math.min(...[-12, 0, 12].map((u) => { const p = bord(s + u, -19); return sol(p.x, p.z); })); o.y = 0.7 - Math.max(0, 0.1 + 13.68 * o.e - derriere); } /* la falaise s'enfonce là où le plateau redescend : on ne voit jamais son dos nu */ else if (plat) o.y = Math.max(...[0, 1, 2, 3, 4, 5].map((i) => sol(o.x + Math.cos(i) * plat, o.z + Math.sin(i) * plat))) - 0.02; else o.y = sol(o.x, o.z) - (/rochers/.test(o.id) ? 0.15 : o.id === "chateau_sable" ? 0.05 : 0); if (o.voiture || o.id === "banc") { const g = (a, b) => (sol(o.x + a, o.z + b) - sol(o.x - a, o.z - b)) / 2, h = [-g(1, 0), 1, -g(0, 1)], l = Math.hypot(...h); o.incline = h.map((v) => v / l); } }

// ---- petit atelier de maçonnerie : boîtes et rubans colorés par sommet, fusionnés en un seul dessin
function Macon() {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const quad = (a, b, d, e, teinte) => { const n = pos.length / 3; c.set(teinte); u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); v.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]); u.cross(v).normalize(); for (const p of [a, b, d, e]) { pos.push(...p); nor.push(u.x, u.y, u.z); col.push(c.r, c.g, c.b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  return { quad,
    boite(p, y0, y1, t, dessus = t) { const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], t); } quad([p[3][0], y1, p[3][1]], [p[2][0], y1, p[2][1]], [p[1][0], y1, p[1][1]], [p[0][0], y1, p[0][1]], dessus); },
    fut(p, y0, y1, t) { const n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], t); } },
    finir() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("lum", new THREE.BufferAttribute(new Uint8Array(pos.length / 3), 1, true)); g.setIndex(idx); return g; } };
}
// tronçon de digue entre deux abscisses, de d0 à d1 (d1 côté mer), avec la même orientation que coins()
const troncon = (s0, s1, d0, d1) => { const a = bord(s0, d1), b = bord(s1, d1), c = bord(s1, d0), d = bord(s0, d0); return [[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]]; };

function creerSol(scene) {
  const nx = XS.length, nz = ZS.length, pos = new Float32Array(nx * nz * 3), bo = new Float32Array(nx * nz * 3), tout = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pos.set([XS[i], GRILLE[k], ZS[j]], k * 3); bo[k * 3] = BORDS[k * 2]; bo[k * 3 + 1] = BORDS[k * 2 + 1]; if (i < nx - 1 && j < nz - 1) tout.push(k, k + nx, k + 1, k + nx + 1, k + 1, k + nx); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("bord", new THREE.BufferAttribute(bo, 3)); g.setIndex(tout); g.computeVertexNormals(); const mat = matiereSol(), groupe = new THREE.Group(); groupe.name = "terrain"; scene.add(groupe);
  // un dessin par carré de 40 mailles : la carte graphique saute ce que la caméra ne voit pas
  for (let J = 0; J < nz - 1; J += 40) for (let I = 0; I < nx - 1; I += 40) { const idx = []; let y0 = 1e9, y1 = -1e9; for (let j = J; j < Math.min(J + 40, nz - 1); j++) for (let i = I; i < Math.min(I + 40, nx - 1); i++) { const k = j * nx + i, h = Math.max(GRILLE[k], GRILLE[k + 1], GRILLE[k + nx], GRILLE[k + nx + 1]); if (h <= -3.4) continue; y0 = Math.min(y0, GRILLE[k]); y1 = Math.max(y1, h); idx.push(k, k + nx, k + 1, k + nx + 1, k + 1, k + nx); }
    if (!idx.length) continue; const q = new THREE.BufferGeometry(); for (const a of ["position", "bord", "normal"]) q.setAttribute(a, g.attributes[a]); q.setIndex(idx); const xa = XS[I], xb = XS[Math.min(I + 40, nx - 1)], za = ZS[J], zb = ZS[Math.min(J + 40, nz - 1)]; q.boundingSphere = new THREE.Sphere(new THREE.Vector3((xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2), Math.hypot(xb - xa, zb - za, y1 - y0) / 2 + 1); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = "sol"; groupe.add(m); }
  // bande de 20 m derrière le mur de mer : promenade pavée, rue du bord de mer, jardins des villas
  const S = []; for (let s = DIGUE.a; s < DIGUE.b; s += 3) S.push(s); S.push(DIGUE.b); const rangs = [0, DIGUE.large, DIGUE.large, 10, 12, 14, 16, 18, QUAI + 0.6];
  for (let c = 0; c + 1 < S.length; c += 48) { const p = [], q = [], I = [], l = S.slice(c, c + 49); l.forEach((s, i) => { rangs.forEach((d, r) => { const e = bord(s, -d), pave = r < 2 && s >= DIGUE.s0 && s <= DIGUE.s1; p.push(e.x, r === rangs.length - 1 ? terrain(e.x, e.z) - 0.05 : quai(e.x, e.z, d), e.z); q.push(-d, s, pave ? 1 : 0); }); if (i) for (let r = 0; r + 1 < rangs.length; r++) { if (r === 1) continue; const n = i * rangs.length + r, a = n - rangs.length; I.push(a, a + 1, n, n, a + 1, n + 1); } });
    const d = new THREE.BufferGeometry(); d.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); d.setAttribute("bord", new THREE.Float32BufferAttribute(q, 3)); d.setIndex(I); d.computeVertexNormals(); if (d.attributes.normal.getY(4) < 0) { I.reverse(); d.setIndex(I); d.computeVertexNormals(); } const m = new THREE.Mesh(d, mat); m.receiveShadow = true; m.name = "digue"; m.matrixAutoUpdate = false; scene.add(m); }
}
function creerMaconnerie(scene) {
  const m = Macon(), M = DIGUE.muret, pierre = "#cdb893", clair = "#f3ead6", socle = "#c9b68f";
  // mur de mer, coupé aux descentes ; balustrade blanche le long de la promenade, muret devant les villas
  const coupes = [DIGUE.a, DIGUE.b, DIGUE.s0, DIGUE.s1]; for (const r of RAMPES) coupes.push(r.s - r.l, r.s + r.l); coupes.sort((a, b) => a - b); const blanc = "#f6f3ea";
  for (let i = 0; i + 1 < coupes.length; i++) { const a = coupes[i], b = coupes[i + 1], n = Math.max(1, Math.round((b - a) / 4)), ouvert = RAMPES.some((r) => Math.abs((a + b) / 2 - r.s) < r.l), promenade = a >= DIGUE.s0 - 0.1 && b <= DIGUE.s1 + 0.1; if (b - a < 0.05) continue;
    for (let k = 0; k < n; k++) { const s0 = a + (b - a) * k / n, s1 = a + (b - a) * (k + 1) / n; m.boite(troncon(s0, s1, -0.5, 0), 0.2, DIGUE.h - 0.01, pierre); if (ouvert) continue; m.boite(troncon(s0, s1, -0.5, 0.02), DIGUE.h - 0.02, DIGUE.h + 0.14, clair); m.boite(troncon(s0, s1, -0.02, 0.07), DIGUE.h - 0.55, DIGUE.h - 0.4, clair);
      if (!promenade) { m.boite(troncon(s0, s1, -0.45, -0.05), DIGUE.h + 0.1, DIGUE.h + M, "#e8dcc2", clair); continue; } m.boite(troncon(s0, s1, -0.36, -0.12), DIGUE.h + M - 0.11, DIGUE.h + M, blanc); m.boite(troncon(s0, s0 + 0.24, -0.4, -0.08), DIGUE.h + 0.1, DIGUE.h + M + 0.1, blanc); const q = Math.max(1, Math.round((s1 - s0 - 0.24) / 0.42)); for (let e = 0; e < q; e++) { const u = s0 + 0.24 + (s1 - s0 - 0.24) * (e + 0.5) / q; m.fut(troncon(u - 0.07, u + 0.07, -0.31, -0.17), DIGUE.h + 0.12, DIGUE.h + M - 0.1, blanc); } } }
  // descentes : plan incliné, joues claires
  for (const r of RAMPES) { const n = 6, y = (d) => DIGUE.h + (1.7 - 0.042 * r.long - 0.05 - DIGUE.h) * d / r.long; for (let k = 0; k < n; k++) { const d0 = r.long * k / n, d1 = r.long * (k + 1) / n, P = (s, d, h) => { const p = bord(s, d); return [p.x, h, p.z]; }; const A = r.s - r.l, B = r.s + r.l; m.quad(P(A, d0, y(d0)), P(B, d0, y(d0)), P(B, d1, y(d1)), P(A, d1, y(d1)), k % 2 ? "#e6d3ae" : "#ddc79d"); for (const [s, e] of [[A, 1], [B, -1]]) { const a = [P(s, d0, 0.4), P(s, d1, 0.4), P(s, d1, y(d1)), P(s, d0, y(d0))]; m.quad(...(e > 0 ? a : a.reverse()), pierre); } } }
  // soubassements des bâtiments
  for (const b of BATIMENTS) if (!b.poly && b.y - b.bas > 0.45 && b.id !== "belvedere_meridien") for (const f of b.formes ? b.formes.map((f) => { const c = Math.cos(b.ry), s = Math.sin(b.ry); return { x: b.x + f.dx * c + f.dz * s, z: b.z - f.dx * s + f.dz * c, ry: b.ry, l: f.l, p: f.p }; }) : [{ ...b, l: b.l * (b.ouvert ? 0.98 : 0.86), p: b.p * (b.ouvert ? 0.96 : 0.8) }]) m.boite(coins(f), b.bas, b.y + 0.03, socle);
  const o = new THREE.Mesh(m.finir(), matiere()); o.castShadow = o.receiveShadow = true; o.name = "maçonnerie"; scene.add(o);
}
function creerGarage(scene) { // l'atelier des karts : deux portes ouvertes, damier, piles de pneus
  const b = BATIMENTS.find((x) => x.id === "garage"), m = Macon(), c = Math.cos(b.ry), s = Math.sin(b.ry), P = (u, v) => [b.x + u * c + v * s, b.z - u * s + v * c], B = (x, z, l, p, y0, y1, t, d) => m.boite([P(x - l / 2, z - p / 2), P(x + l / 2, z - p / 2), P(x + l / 2, z + p / 2), P(x - l / 2, z + p / 2)], b.y + y0, b.y + y1, t, d);
  const mur = "#f3e6cc", br = "#c8432f", nuit = "#2b3340";
  B(0, -3.3, 11, 0.3, 0, 4.4, mur); for (const x of [-5.35, 5.35]) B(x, 0, 0.3, 7, 0, 4.4, mur); B(0, 0, 10.6, 6.6, 0, 0.06, "#8b8d92"); B(0, -3.05, 10.4, 0.2, 0.06, 4.2, nuit); // le fond est sombre, la façade percée de deux portes
  for (const [x, l] of [[-5, 1], [0, 1], [5, 1]]) B(x, 3.3, l, 0.4, 0, 3.1, br); B(0, 3.3, 11, 0.4, 3.1, 4.9, mur, br); B(0, 3.55, 11.1, 0.14, 3.02, 3.2, br); B(0, 0, 11, 7, 4.3, 4.42, "#6d6a66"); B(0, 3.3, 11.3, 0.6, 4.9, 5.12, br);
  for (const x of [-2.5, 2.5]) for (let k = 0; k < 3; k++) B(x, 3.16, 4, 0.08, 3.1 - 0.2 * (k + 1), 3.1 - 0.2 * k - 0.02, "#c9ced4"); // rideaux relevés
  for (let i = 0; i < 22; i++) for (let j = 0; j < 2; j++) B(-5.25 + i * 0.5, 3.52, 0.5, 0.05, 3.2 + j * 0.25, 3.45 + j * 0.25, (i + j) % 2 ? "#20242b" : "#fbf8ef");
  B(-4, -2.4, 1.6, 0.8, 0.06, 1, "#c98b4a", "#8a5a2e"); B(-4.2, -2.4, 0.5, 0.4, 1, 1.3, "#d23b30"); for (const [x, t] of [[2.6, "#d23b30"], [-1.8, "#2f7fc4"]]) { B(x, 0.4, 1.1, 2, 0.24, 0.55, t); B(x, 1.2, 0.8, 0.5, 0.5, 0.72, "#fbf8ef"); B(x, -0.35, 0.7, 0.25, 0.5, 1.05, "#2b2f36"); for (const [u, v] of [[-0.62, 1], [0.62, 1], [-0.62, -0.35], [0.62, -0.35]]) B(x + u, 0.2 + v, 0.28, 0.5, 0.06, 0.52, "#20242b"); }
  const o = new THREE.Mesh(m.finir(), matiere()); o.castShadow = o.receiveShadow = true; o.name = "garage"; scene.add(o);
  const pneu = new THREE.TorusGeometry(0.3, 0.14, 8, 16).rotateX(Math.PI / 2), pn = new THREE.InstancedMesh(pneu, new THREE.MeshLambertMaterial({ color: "#23262c" }), 7), M4 = new THREE.Matrix4(); [[-6.2, 2.4, 0], [-6.2, 2.4, 1], [-6.2, 2.4, 2], [-6.2, 1.5, 0], [-6.2, 1.5, 1], [6.1, 2.6, 0], [6.1, 2.6, 1]].forEach(([x, z, k], i) => { const [X, Z] = P(x, z); pn.setMatrixAt(i, M4.makeTranslation(X, sol(X, Z) + 0.14 + k * 0.27, Z)); }); pn.castShadow = true; scene.add(pn);
  const toile = document.createElement("canvas"); toile.width = 512; toile.height = 96; const x = toile.getContext("2d"); x.fillStyle = "#c8432f"; x.beginPath(); x.roundRect(0, 0, 512, 96, 22); x.fill(); x.fillStyle = "#fffdf6"; x.font = "900 70px 'Arial Rounded MT Bold','Segoe UI Black','Arial Black',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("GARAGE", 256, 52, 460); const tx = new THREE.CanvasTexture(toile); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const en = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.94), new THREE.MeshLambertMaterial({ map: tx, transparent: true, emissive: "#ffffff", emissiveMap: tx, emissiveIntensity: 0.12 })), [X, Z] = P(0, 3.57); en.position.set(X, b.y + 4.28, Z); en.rotation.y = b.ry; scene.add(en);
}
function creerMarquages(scene) {
  const m = Macon(), h = (x, z) => [x, sol(x, z) + 0.05, z]; const bande = (x, z, tx, tz, l, w) => { const nx = -tz * w / 2, nz = tx * w / 2; tx *= l / 2; tz *= l / 2; m.quad(h(x - tx - nx, z - tz - nz), h(x - tx + nx, z - tz + nz), h(x + tx + nx, z + tz + nz), h(x + tx - nx, z + tz - nz), "#f4f1e6"); };
  for (const r of RUES) { const P = r.points; let L = 0; const seg = P.slice(1).map((b, i) => { const a = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = { a, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l, l, s: L }; L += l; return s; }), en = (u) => { const g = seg.filter((q) => q.s <= u).pop() || seg[0]; return [g.a[0] + g.tx * (u - g.s), g.a[1] + g.tz * (u - g.s), g.tx, g.tz]; };
    const passages = L > 45 && r.l > 2.3 ? [9, L - 9] : [], pres = (x, z) => rueProche(x, z, r).d; if (r.l >= 2.8 && !r.sens) for (let u = 3; u < L - 3; u += 6) if (!passages.some((q) => Math.abs(q - u) < 3.5)) { const [x, z, tx, tz] = en(u); if (pres(x, z) > 1.5) bande(x, z, tx, tz, 2, 0.13); }
    for (const u of passages) { const [x, z, tx, tz] = en(u); if (pres(x, z) < 1.6) continue; const n = Math.floor((r.l * 2 - 0.4) / 0.9); for (let k = 0; k < n; k++) { const w = (k - (n - 1) / 2) * 0.9; bande(x - tz * w, z + tx * w, tx, tz, 2.3, 0.48); } } }
  // la ligne du méridien de Greenwich, en laiton, en travers de la promenade et de la rue
  for (let z = -552.5; z < -531; z += 0.5) m.quad(h(456 - 0.12, z), h(456 - 0.12, z + 0.52), h(456 + 0.12, z + 0.52), h(456 + 0.12, z), "#d9a520");
  const g = m.finir(), o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); o.receiveShadow = true; o.name = "marquages"; scene.add(o);
}
function creerEaux(scene) {
  const g = new THREE.PlaneGeometry(14000, 9000).rotateX(-Math.PI / 2), mer = new THREE.Mesh(g, matiereEau()); mer.position.set(0, 0, -3300); mer.frustumCulled = false; mer.renderOrder = 1; mer.name = "mer"; scene.add(mer);
  EAUX.forEach((p, i) => { const f = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))), o = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), matiereEau({ calme: true, niveau: NIVEAUX[i] })); o.position.y = NIVEAUX[i]; o.renderOrder = 1; o.name = "étang"; scene.add(o); });
}
/** Le court de terre battue de la rue des Tennis, la voie ferrée, et les enseignes des lieux. */
function creerDetails(scene) {
  const m = Macon(), t = TENNIS, c = Math.cos(t.ry), s = Math.sin(t.ry), y = Math.max(...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => sol(t.x + i * 8 * c + j * 17 * s, t.z - i * 8 * s + j * 17 * c)))) + 0.03, P = (u, v, h = 0) => [t.x + u * c + v * s, y + h, t.z - u * s + v * c], R = (u0, v0, u1, v1, k, h) => m.quad(P(u0, v1, h), P(u1, v1, h), P(u1, v0, h), P(u0, v0, h), k);
  R(-t.l / 2, -t.p / 2, t.l / 2, t.p / 2, "#b8613f", 0); R(-5.485, -11.885, 5.485, 11.885, "#c56a45", 0.008); const e = 0.05, L = (u0, v0, u1, v1) => R(Math.min(u0, u1) - e, Math.min(v0, v1) - e, Math.max(u0, u1) + e, Math.max(v0, v1) + e, "#fbf8ee", 0.016);
  for (const k of [-1, 1]) { L(-5.485, k * 11.885, 5.485, k * 11.885); L(k * 5.485, -11.885, k * 5.485, 11.885); L(k * 4.115, -11.885, k * 4.115, 11.885); L(-4.115, k * 6.4, 4.115, k * 6.4); } L(0, -6.4, 0, 6.4);
  for (const r of RAILS) for (let i = 0; i + 1 < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, n = Math.max(1, Math.round(l / 6)), bande = (d, w, h, k, u0, u1) => { const Q = (u, v) => { const x = ax + tx * u - tz * v, z = az + tz * u + tx * v; return [x, terrain(x, z) + h, z]; }; m.quad(Q(u0, d - w), Q(u0, d + w), Q(u1, d + w), Q(u1, d - w), k); }; for (let k = 0; k < n; k++) { const u0 = l * k / n, u1 = l * (k + 1) / n; bande(0, 1.5, 0.12, "#a39a8c", u0, u1); for (let q = u0; q < u1; q += 1.2) bande(0, 1.15, 0.16, "#6d5a48", q, q + 0.3); for (const d of [-0.72, 0.72]) bande(d, 0.05, 0.24, "#8e8a86", u0, u1); } }
  const o = new THREE.Mesh(m.finir(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); o.receiveShadow = true; o.name = "détails"; scene.add(o);
  // enseignes : posées au milieu de la façade sur rue
  const facade = (b) => { const k = Math.max(0, b.murs.indexOf(2)), [ax, az] = b.poly[k], [bx, bz] = b.poly[(k + 1) % b.poly.length], l = Math.hypot(bx - ax, bz - az); return { x: (ax + bx) / 2, z: (az + bz) / 2, nx: (bz - az) / l, nz: -(bx - ax) / l, l }; };
  const enseigne = (txt, b, h, large, fond, encre, police = "900 74px 'Arial Rounded MT Bold','Segoe UI Black',sans-serif", ou = null) => { const f = ou || facade(b), k = document.createElement("canvas"); k.width = 1024; k.height = 128; const x = k.getContext("2d"); if (fond) { x.fillStyle = fond; x.beginPath(); x.roundRect(4, 4, 1016, 120, 26); x.fill(); } x.fillStyle = encre; x.font = police; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 512, 68, 960); const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const q = new THREE.Mesh(new THREE.PlaneGeometry(large, large / 8), new THREE.MeshLambertMaterial({ map: tx, transparent: true, emissive: "#ffffff", emissiveMap: tx, emissiveIntensity: 0.16 })); q.position.set(f.x + f.nx * 0.12, b.y + h, f.z + f.nz * 0.12); q.rotation.y = Math.atan2(f.nx, f.nz); q.name = "enseigne"; scene.add(q); };
  const ver = BATIMENTS.filter((b) => b.genre === "veranda").sort((a, b) => b.l * b.p - a.l * a.p)[0]; enseigne("LE MERMOZ", ver, 3.02, 6.4, "#1f4a3a", "#f6e7bd", "700 84px Georgia,'Times New Roman',serif"); enseigne("LE MERMOZ", MERMOZ, 3.35, 5, "", "#1f4a3a", "700 84px Georgia,'Times New Roman',serif");
  enseigne("Villa Georges", GEORGES, 3.1, 2.8, "#f7f1e2", "#7a3324", "italic 700 84px Georgia,'Times New Roman',serif"); enseigne("PALÉOSPACE", PALEOSPACE, 5.2, 12, "#2c4a52", "#fffdf6", undefined, { x: 1409.6, z: -779, nx: -1, nz: 0 });
}

const QUALITES = [{ dpr: 1.5, detail: 35, loin: 1, ombre: 2048 }, { dpr: 1, detail: 30, loin: 0.8, ombre: 2048 }, { dpr: 0.85, detail: 24, loin: 0.6, ombre: 1024 }, { dpr: 0.7, detail: 20, loin: 0.45, ombre: 0 }];
const PORTEES = { lampadaire: 150, banc: 80, potelet: 60, jardiniere: 90, massif: 110, buisson_fleuri: 100, velo: 80, boite_lettres: 70, chien: 70, panneau_direction: 120, serviette: 90, serviette_corail: 90, transat: 100, transat_bleu: 100, crabe: 40, bouee_sauvetage: 90, roseaux: 140, chateau_sable: 130, barque: 180, planche_voile: 200, optimist: 200, brise_lames: 260, haie: 170, fanions: 130, voiture_berline: 200, voiture_cabriolet: 200, camionnette: 200, parasol: 220, parasol_bleu: 220, parasol_jaune: 220 };

export async function creerVille(canvas, options = {}) {
  const o = { heure: 11, meteo: "beau", fond: false, auto: true, qualite: options.fond ? 1 : 0, reperes: false, passants: options.fond ? 10 : 26, mouettes: 9, avance: () => {}, ...options };
  const scene = o.scene || new THREE.Scene(), propre = !o.renderer, renderer = o.renderer || new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  if (propre) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; } renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 4000), ciel = creerCiel(scene, { ombre: QUALITES[o.qualite].ombre || 1024 }), foule = new Foule(scene);
  const souffle = () => new Promise((r) => setTimeout(r)); creerSol(scene); await souffle(); creerMaconnerie(scene); creerMarquages(scene); creerGarage(scene); creerEaux(scene); creerDetails(scene); await souffle(); await creerMaisons(scene, souffle);

  const groupes = new Map(); for (const x of [...BATIMENTS, ...OBJETS]) { if (x.id === "garage" || x.poly) continue; if (!groupes.has(x.id)) groupes.set(x.id, []); groupes.get(x.id).push(x); }
  let faits = 0; const total = groupes.size + 1; o.avance(0, total);
  await Promise.all([...groupes].map(async ([id, l]) => { const bat = !!dims(id), arbre = /^(arbre|saule|tamaris)/.test(id);
    await foule.ajouter(id, l, bat ? { parts: id === "eglise" ? [0.4, 0.2] : [0.32, 0.11], detail: id === "eglise" ? 1.3 : 1, couverture: 0.85 } : arbre ? { parts: [0.3], loin: [1, 0], detail: 0.6, portee: 620, couverture: 0.45 } : /falaise/.test(id) ? {} : { portee: PORTEES[id] || 320, parts: /manege|kiosque|dinosaure/.test(id) ? [0.3] : /haie|lampadaire|brise|roseaux/.test(id) ? [0.4] : [], detail: 0.6, couverture: 0.55, ombre: !/serviette|crabe/.test(id) }); o.avance(++faits, total); }));
  const vie = await creerVie(scene, o); o.avance(total, total);

  let t = 0, niveau = o.qualite, sale = true, lent = 0, bon = 0, patience = 20, essai = -99, moyenne = 16, larg = 0, haut = 0, dernier = 0; let vues = 1; const foyers = [], F = new THREE.Vector3(), V4 = new THREE.Vector4();
  function taille() { if (!propre) return; const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; larg = w; haut = h; renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, QUALITES[niveau].dpr)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); foule.invalider(); }
  const detailler = () => { const q = QUALITES[niveau], k = vues > 2 ? 0.4 : vues > 1 ? 0.65 : 1; foule.reglages = { detail: q.detail * k, loin: q.loin * k }; foule.invalider(); };
  function regler(n) { niveau = Math.max(0, Math.min(3, n)); const q = QUALITES[niveau]; detailler(); ciel.soleil.castShadow = q.ombre > 0; if (q.ombre) ciel.tailleOmbre(q.ombre); foyers.length = 0; taille(); }
  regler(niveau); if (propre) addEventListener("resize", taille);

  const ville = {
    THREE, scene, renderer, camera, ciel, vie, foule, lieux: LIEUX, credit: CREDIT, sol, libre, deplacer, chemin,
    get qualite() { return niveau; }, set qualite(n) { regler(n); }, get partage() { return vues; }, set partage(n) { if (n !== vues) { vues = n; detailler(); } }, get nuit() { return ciel.nuit; }, get temps() { return t; },
    heure(h, meteo) { if (h === undefined) return ciel.heure; ciel.regler(h, meteo); sale = true; return h; },
    sonner: vie.sonner, portail: vie.portail, reperes(b) { vie.reperes.visible = !!b; }, redimensionner: taille,
    maj(dt) {
      dt = Math.min(0.1, dt); t += dt; COMMUN.uTemps.value = t; COMMUN.uMer.value = o.maree ?? 0.12 + 0.55 * Math.sin(t / 95); vie.maj(t, dt);
      if (o.fond) survol(camera, t);
      // baisse de qualité si l'image reste au-dessus de 24 ms pendant trois secondes ; remontée après 20 s de fluidité
      const n = performance.now(); if (dernier && o.auto && !document.hidden) { const d = n - dernier; if (d < 250) { moyenne += (Math.min(d, 50) - moyenne) * 0.03; lent = moyenne > 24 ? lent + d : 0; if (lent > 3000 && niveau < 3 && t > 3) { if (t - essai < 25) patience = Math.min(600, patience * 3); regler(niveau + 1); lent = bon = 0; moyenne = 16; }
        // un ralentissement passager ne doit pas laisser la ville floue toute la soirée : on retente au bout d'un moment, de moins en moins souvent si ça ne tient pas
        bon = moyenne < 18.5 ? bon + d : 0; if (bon > patience * 1000 && niveau > o.qualite) { regler(niveau - 1); essai = t; lent = bon = 0; moyenne = 16; } } } dernier = n;
    },
    /** cadre facultatif { numero, x, y, l, h } en pixels CSS ; cible = point que les ombres doivent couvrir (sinon devant la caméra). */
    dessiner(cam = camera, { numero = 0, x = 0, y = 0, l = larg, h = haut, cible = null, trous = null } = {}) {
      if (propre) { const partage = numero > 0 || l !== larg || h !== haut; renderer.setScissorTest(partage); renderer.setViewport(x, y, l, h); renderer.setScissor(x, y, l, h); if (numero === 0) renderer.info.reset(); }
      cam.updateMatrixWorld(); foule.preparer(cam, numero); let nt = 0;
      if (trous) { const r = renderer.getPixelRatio(), f = h / 2 / Math.tan(cam.fov * Math.PI / 360); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); for (const p of trous) { if (nt >= TROUS.max) break; V4.set(p.x, p.y, p.z, 1).applyMatrix4(cam.matrixWorldInverse); const d = -V4.z; if (d < 1) continue; V4.applyMatrix4(cam.projectionMatrix); TROUS.uTrous.value[nt++].set((x + (V4.x / V4.w + 1) / 2 * l) * r, (y + (V4.y / V4.w + 1) / 2 * h) * r, 2.5 * (p.k ?? 1) * f / d * r, d - 1.1); } } TROUS.uNbTrous.value = nt;
      if (cible) F.set(cible.x, cible.y ?? sol(cible.x, cible.z), cible.z); else { cam.getWorldDirection(F); const k = 30 / Math.max(0.35, Math.hypot(F.x, F.z)); F.set(cam.position.x + F.x * k, 0, cam.position.z + F.z * k); F.y = terrain(F.x, F.z); }
      if (sale) { foyers.length = 0; sale = false; }
      const f = foyers[numero]; if (ciel.soleil.castShadow) { if (!f || f.distanceToSquared(F) > 49) { (foyers[numero] ||= new THREE.Vector3()).copy(F); ciel.placer(numero, F.x, F.y, F.z); renderer.shadowMap.needsUpdate = true; } else if (ciel.soleil.shadow !== ciel.ombre(numero)) ciel.placer(numero, f.x, f.y, f.z); }
      renderer.render(scene, cam);
    },
    infos() { const r = renderer.info.render; return { appels: r.calls, triangles: r.triangles, qualite: niveau, ms: +moyenne.toFixed(1) }; },
    detruire() { removeEventListener("resize", taille); scene.traverse((x) => { x.geometry?.dispose?.(); }); if (propre) renderer.dispose(); }
  };
  ciel.regler(o.heure, o.meteo); return ville;
}

/** Ombres rondes pour les personnages : ombres.poser(i, x, z, rayon) ; un seul dessin. */
export function creerOmbres(scene, n) {
  const g = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: "varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 v; void main() { gl_FragColor = vec4(0.05, 0.08, 0.14, 0.42 * smoothstep(1.0, 0.25, length(v))); }" }), n), M = new THREE.Matrix4(); m.frustumCulled = false; m.renderOrder = 2; for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0)); scene.add(m);
  return { maille: m, poser(i, x, z, r = 0.5, y = sol(x, z)) { M.makeScale(r, 1, r).setPosition(x, y + 0.05, z); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; } };
}
