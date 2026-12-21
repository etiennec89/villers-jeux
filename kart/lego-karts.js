/* Les karts LEGO de référence (un par domaine). Le kart regarde vers +x, z = côté, y = haut.
   Chaque fonction renvoie { group, wheels, seat } : wheels = groupes qui tournent (rotation.z), seat = bassin du pilote. */
import * as THREE from "./vendor/three.module.min.js";
import { Lego, C, PH, legoWheel, legoMat } from "./lego.js";
import { Lisse, lisseWheel, chassisLisse } from "./lisse.js";

const tex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const ball = (r, t, x, y, z, rot) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = true; return m; };
const TX = {};
const ballTex = (k) => TX[k] || (TX[k] = ({
  volley: () => tex(256, 128, (x, w, h) => { x.fillStyle = "#f4f4f4"; x.fillRect(0, 0, w, h); const cols = ["#0055bf", "#f2cd37"]; for (let i = 0; i < 6; i++) { x.fillStyle = cols[i % 2]; x.fillRect(i * w / 6 + 4, 0, w / 6 - 8, h); } x.strokeStyle = "#7a7a7a"; x.lineWidth = 3; for (let i = 0; i <= 6; i++) { x.beginPath(); x.moveTo(i * w / 6, 0); x.lineTo(i * w / 6, h); x.stroke(); } x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); }),
  tennis: () => tex(256, 128, (x, w, h) => { x.fillStyle = "#bbe90b"; x.fillRect(0, 0, w, h); x.strokeStyle = "#ffffff"; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 52, -1.0, 1.0); x.stroke(); x.beginPath(); x.arc(192, 64, 52, Math.PI - 1.0, Math.PI + 1.0); x.stroke(); }),
  basket: () => tex(256, 128, (x, w, h) => { x.fillStyle = "#e8751a"; x.fillRect(0, 0, w, h); x.strokeStyle = "#1b2a34"; x.lineWidth = 5; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); for (const px of [64, 192]) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, h); x.stroke(); } x.beginPath(); x.arc(0, h / 2, 46, -1.57, 1.57); x.arc(w, h / 2, 46, 1.57, 4.71); x.stroke(); })
}[k])());

/* ---------- châssis commun ---------- */
function chassis(b, c) {
  // ---- plancher, bloc moteur ----
  b.box(-7, 3, -2.5, 10, 1, 5, C.grisF); b.box(3, 3, -2, 5, 1, 4, C.grisF);
  b.box(-7, 4, -2, 3.5, 3, 4, c.dark);
  [-6.3, -5.5, -4.7].forEach((x) => [-1, 1].forEach((s) => b.deco(x, 2.0, s * 2.02, 0.3, 0.8, 0.06, C.noir, { noedge: 1 }))); // fentes de refroidissement
  [[-1, 0.8], [1, 0.8], [-1, 1.5], [1, 1.5]].forEach(([s, y]) => { // quatre pots d'échappement chromés qui s'évasent
    const zz = s * (y > 1 ? 1.2 : 0.55), yy = y > 1 ? 2.35 : 1.95;
    b.lay(-7.55, yy, zz, 0.27, 1.1, "x", C.argent, { m: 0.6 }); b.lay(-7.95, yy, zz, 0.27, 0.45, "x", C.argent, { m: 0.6 }, 0.42); b.lay(-8.2, yy, zz, 0.3, 0.06, "x", C.noir, { noedge: 1 });
  });
  [-1, 1].forEach((s) => b.cyl(-7.15, 5, s * 1.6, 0.5, 1, C.rouge, { glow: 1, nostud: 1, t: 0.85 })); // feux arrière
  // ---- cockpit : dossier, assise, appuie-tête ----
  b.box(-3.5, 4, -1.5, 1, 7, 3, c.dark); b.box(-3.5, 11, -1, 1, 1, 2, c.main);
  [-1, 1].forEach((s) => b.slope(-3.5, 11, s > 0 ? 1 : -1.5, 1, 0.5, 2, c.player, "-x", { nostud: 1 }));
  b.box(-2.5, 4, -1, 2.5, 4, 2, c.player);
  // ---- pontons avec prises d'air, transmission, suspensions ----
  [-1, 1].forEach((s) => {
    const z = s > 0 ? 2 : -3;
    b.box(-3.5, 4, z, 7, 3, 1, c.main); b.slope(3.5, 4, z, 2, 1, 3, c.main, "+x");
    [0.4, 1.2, 2.0].forEach((x) => b.deco(x, 1.95, s * 3.02, 0.4, 0.65, 0.06, C.noir, { noedge: 1 }));
    b.tube([-3.5, 1.3, s * 2.2], [-4.0, 2.1, s * 3.2], 0.12, C.gris);
    b.tube([5.0, 1.1, s * 2.0], [5.0, 1.4, s * 3.25], 0.1, C.gris); b.tube([4.2, 1.9, s * 2.0], [5.0, 1.4, s * 3.25], 0.08, C.gris);
  });
  // ---- nez effilé, phares, calandre ----
  b.box(3, 4, -2, 2, 2, 4, c.main); b.box(5, 4, -1.5, 1.5, 2, 3, c.main); b.slope(6.5, 4, -1.5, 1.5, 3, 2, c.main, "+x");
  b.box(5, 6, -0.5, 1.5, 1, 1, c.player, { nostud: 1 });
  [-1, 1].forEach((s) => { b.lay(6.0, 2.62, s * 1.05, 0.5, 0.1, "y", C.argent, { m: 0.5 }); b.lay(6.0, 2.78, s * 1.05, 0.42, 0.3, "y", C.jaune, { glow: 1, t: 0.85 }); });
  for (let k = 0; k < 4; k++) b.deco(8.02, 1.7, -0.9 + k * 0.6, 0.06, 0.3, 0.4, C.noir, { noedge: 1 });
  // pare-chocs et aile avant
  b.box(8, 3, -2.5, 1.5, 1, 5, c.dark); b.box(9, 4, -2.5, 0.5, 1, 5, C.argent, { nostud: 1, m: 0.4 });
  [-1, 1].forEach((s) => { b.box(8, 4, s > 0 ? 2.5 : -3.5, 1.5, 1, 1, c.player); b.box(8, 3, s > 0 ? 2.5 : -3.5, 1.5, 1, 1, c.dark); });
  // ---- planche de bord, pare-brise, rétroviseurs ----
  b.box(1, 4, -2, 2, 3, 4, c.dark); b.slope(1, 7, -1.5, 2, 3, 2, c.main, "-x");
  b.put(new THREE.BoxGeometry(1, 1, 1), C.ciel, 1.55, 4.55, 0, 0, 0, -0.75, 0.06, 1.1, 3.4, { t: 0.4, noedge: 1 });
  [-1, 1].forEach((s) => { b.tube([1.2, 3.1, s * 2.0], [1.2, 3.55, s * 2.55], 0.06, C.noir); b.put(new THREE.BoxGeometry(1, 1, 1), c.main, 1.2, 3.65, s * 2.7, 0, 0, 0, 0.12, 0.55, 0.65); });
  // ---- volant ----
  b.tube([1.5, 2.5, 0], [-0.1, 4.55, 0], 0.13, C.noir);
  b.put(new THREE.TorusGeometry(0.62, 0.11, 8, 20), C.noir, -0.2, 4.7, 0, 0, Math.PI / 2, 0.6, 1, 1, 1);
  // ---- aileron arrière sur pylônes ----
  if (!c.nowing) {
    [-1, 1].forEach((s) => { b.tube([-7.0, 2.8, s * 1.4], [-9.0, 3.9, s * 1.4], 0.12, C.noir); b.box(-10, 8, s > 0 ? 3 : -4, 1.5, 2, 1, c.player); });
    b.box(-9.5, 9, -3, 1.5, 1, 6, c.dark);
  }
  // ---- garde-boue des roues ----
  [-1, 1].forEach((s) => { b.arc(-4.0, 2.1, s * 4.25, 2.5, 2.4, -2.2, 2.3, c.main); b.arc(5.0, 1.4, s * 3.9, 1.75, 1.6, -1.2, 2.2, c.main); });
}
function roues(g, c) {
  const wheels = [];
  [[5.0, 1.4, 1.3, 3.9], [-4.0, 2.1, 2.0, 4.25]].forEach(([x, r, w, zc]) => [-1, 1].forEach((s) => {
    const wh = new THREE.Group(), sp = c.lisse ? lisseWheel(r, w, { spoke: c.player }) : legoWheel(r, w, { rim: c.rim || C.blanc, hub: C.gris }); wh.add(sp); wh.userData.r = r; wh.position.set(x, r, s * zc); g.add(wh); wheels.push(wh);
  }));
  const ax = new Lisse(); ax.lay(5.0, 1.4, 0, 0.2, 7.2, "z", C.gris); ax.lay(-4.0, 2.1, 0, 0.3, 8.0, "z", C.gris); g.add(ax.build());
  return wheels;
}
const pal = (main, dark, player, extra) => Object.assign({ main, dark, player }, extra);
const finish = (b, c) => {
  const g = new THREE.Group(), body = b.build(); g.add(body);
  const wheels = roues(g, c);
  g.userData.wheels = wheels; g.userData.seat = new THREE.Vector3(-1.9, 8 * PH, 0);
  return { group: g, wheels, seat: g.userData.seat };
};

/* ---------- MUSIQUE : piano, guitare, micro, violon, enceintes, notes ---------- */
export function kartMusique(player, style) {
  const L = style === "lisse", b = L ? new Lisse() : new Lego(), c = pal(C.rouge, C.noir, player || C.jaune, { lisse: L });
  (L ? chassisLisse : chassis)(b, c);
  // clavier de piano sur le capot : 7 touches blanches et 5 noires
  const kw = 3 / 7;
  for (let i = 0; i < 7; i++) b.tile(3.1, 6, -1.5 + i * kw + 0.02, 3.3, kw - 0.04, C.blanc);
  [1, 2, 4, 5, 6].forEach((i) => b.tile(4.9, 7, -1.5 + i * kw - 0.15, 1.5, 0.3, C.noir));
  // enceintes : un grand haut-parleur de chaque côté
  [-1, 1].forEach((s) => {
    b.lay(-0.5, 2.15, s * 3.03, 0.9, 0.12, "z", C.noir, { noedge: 1 }); b.lay(-0.5, 2.15, s * 3.07, 0.62, 0.1, "z", C.grisF); b.sph(-0.5, 2.15, s * 3.1, 0.28, C.gris, null, 1, 1, 0.5);
    b.lay(1.9, 2.15, s * 3.03, 0.5, 0.12, "z", C.noir, { noedge: 1 }); b.lay(1.9, 2.15, s * 3.07, 0.32, 0.1, "z", C.grisF);
  });
  // guitare debout à l’arrière, décalée sur le côté pour ne pas cacher le pilote
  const gt = new b.constructor();
  const gx = -6.6, wood = C.bois;
  gt.lay(gx, 4.9, 0, 1.45, 0.7, "x", wood); gt.lay(gx - 0.36, 4.9, 0, 0.5, 0.05, "x", C.noir, { noedge: 1 }); gt.lay(gx - 0.4, 4.9, 0, 0.3, 0.02, "x", C.rougeF, { noedge: 1 });
  gt.lay(gx, 6.35, 0, 1.05, 0.7, "x", wood);
  gt.deco(gx - 0.37, 3.7, 0, 0.08, 0.2, 1.1, C.noir, { noedge: 1 });
  gt.deco(gx, 8.1, 0, 0.3, 3.2, 0.5, C.brun);               // manche
  gt.deco(gx - 0.17, 8.1, 0, 0.04, 3.3, 0.36, C.noir, { noedge: 1 });
  gt.deco(gx, 10.0, 0, 0.35, 1.0, 0.95, C.brun);             // tête
  [-1, 1].forEach((s) => [0, 1, 2].forEach((k) => gt.lay(gx, 9.6 + k * 0.32, s * 0.62, 0.1, 0.2, "z", C.or, { m: 0.4 })));
  for (let k = -2; k <= 2; k++) gt.tube([gx - 0.2, 3.65, k * 0.07], [gx - 0.2, 9.5, k * 0.07], 0.012, C.argent, { noedge: 1, m: 0.5 });
  { const gg = gt.build(); gg.position.z = -2.4; gg.scale.setScalar(0.88); gg.position.x = -0.8; b.extra.push(gg); }
  // micro sur pied, devant à gauche
  b.lay(6.8, 2.5, 3.6, 0.1, 3.6, "y", C.grisF); b.box(6.4, 4, 3.2, 1, 1, 1, C.noir);
  b.sph(6.8, 4.55, 3.6, 0.5, C.noir, null, 1, 1.1, 1); b.sph(6.8, 4.55, 3.6, 0.52, C.argent, { m: 0.5, t: 0.45 }, 1, 1.1, 1); b.lay(6.8, 3.95, 3.6, 0.18, 0.3, "y", C.gris);
  // violon posé sur le ponton droit
  const vy = 7 * PH + 0.14;
  b.sph(-1.3, vy, -2.5, 0.95, "#a0451a", null, 1.15, 0.3, 0.62); b.sph(0.4, vy, -2.5, 0.7, "#a0451a", null, 1.0, 0.3, 0.62);
  b.deco(2.0, vy + 0.12, -2.5, 2.2, 0.14, 0.3, C.noir); b.sph(3.2, vy + 0.15, -2.5, 0.26, "#a0451a");
  b.deco(-0.5, vy + 0.22, -2.5, 0.5, 0.05, 0.18, C.noir, { noedge: 1 });
  b.tube([-2.8, vy + 0.1, -2.0], [0.6, vy + 0.1, -3.0], 0.05, C.brun); // archet
  // notes de musique (deux croches)
  [[-3.0, 2.55, C.noir], [-1.5, -2.5, C.jaune]].forEach(([nx, nz, col]) => {
    b.sph(nx, 7 * PH + 0.3, nz, 0.42, col, null, 1.2, 0.7, 1);
    b.lay(nx + 0.38, 7 * PH + 1.8, nz, 0.07, 3.0, "y", col); b.deco(nx + 0.7, 7 * PH + 3.1, nz, 0.6, 0.25, 0.14, col); b.deco(nx + 0.95, 7 * PH + 2.8, nz, 0.2, 0.6, 0.14, col);
  });
  // petits détails : feux, pare-chocs doré, touche de couleur du joueur
  [-1, 1].forEach((s) => { b.cyl(7.5, 5, s * 2.5, 0.5, 1, C.jaune, { glow: 1, nostud: 1 }); });
  b.box(6.3, 4, -0.5, 0.6, 1, 1, C.or, { nostud: 1, m: 0.4 });
  return finish(b, c);
}

/* ---------- SPORT : balles, raquette, filet, trophée ---------- */
export function kartSport(player, style) {
  const L = style === "lisse", b = L ? new Lisse() : new Lego(), c = pal(C.bleu, C.bleuF, player || C.jaune, { lisse: L });
  (L ? chassisLisse : chassis)(b, c);
  // bandes blanches sur le capot et les pontons
  b.tile(2, 6, -0.7, 3.2, 0.4, C.blanc); b.tile(2, 6, 0.3, 3.2, 0.4, C.blanc);
  [-1, 1].forEach((s) => { const z = s > 0 ? 2 : -3; b.tile(-3.5, 8, z, 6, 1, C.blanc, { }); b.deco(-0.5, 2.0, s * 3.02, 3.0, 0.45, 0.06, C.jaune, { noedge: 1 }); });
  // raquette de tennis à l'arrière (cadre vert fluo, cordage, manche noir)
  const rx = -6.7, ry = 5.5, a = 1.25, bz = 0.95, rz = 3.0; // décalée sur le côté : elle ne cache jamais le pilote
  b.box(-7.5, 4, 2, 1, 3, 1.5, C.grisF, { nostud: 1 });
  const ring = new THREE.TorusGeometry(1, 0.15, 8, 32);
  b.put(ring, C.lime, rx, ry, rz, 0, Math.PI / 2, 0, bz, a, 1);
  for (let k = -4; k <= 4; k++) { const zz = k * 0.2, half = a * Math.sqrt(Math.max(0, 1 - (zz / bz) ** 2)); if (half > 0.1) b.tube([rx - 0.02, ry - half, rz + zz], [rx - 0.02, ry + half, rz + zz], 0.018, C.blanc, { noedge: 1 }); }
  for (let k = -5; k <= 5; k++) { const yy = k * 0.22, half = bz * Math.sqrt(Math.max(0, 1 - (yy / a) ** 2)); if (half > 0.1) b.tube([rx - 0.02, ry + yy, rz - half], [rx - 0.02, ry + yy, rz + half], 0.018, C.blanc, { noedge: 1 }); }
  b.tube([rx, ry - a, rz - 0.3], [rx, 3.9, rz - 0.18], 0.09, C.lime); b.tube([rx, ry - a, rz + 0.3], [rx, 3.9, rz + 0.18], 0.09, C.lime);
  b.deco(rx, 3.35, rz, 0.3, 1.3, 0.4, C.noir); b.deco(rx, 2.95, rz, 0.34, 0.12, 0.44, C.blanc); b.deco(rx, 3.7, rz, 0.34, 0.12, 0.44, C.blanc);
  // trophée doré sur le bloc moteur
  b.lay(-5.0, 3.0, -1.4, 0.35, 0.3, "y", C.or, { m: 0.5 }, 0.5); b.lay(-5.0, 3.35, -1.4, 0.12, 0.5, "y", C.or, { m: 0.5 });
  b.lay(-5.0, 4.05, -1.4, 0.5, 0.9, "y", C.or, { m: 0.5 }, 0.2);
  [-1, 1].forEach((s) => b.put(new THREE.TorusGeometry(0.28, 0.06, 6, 12), C.or, -5.0, 4.15, -1.4 + s * 0.5, 0, 0, 0, 1, 1, 1, { m: 0.5 }));
  
  // filet de tennis à l'avant (poteaux, bande blanche, maille)
  [-1, 1].forEach((s) => b.lay(7.9, 1.8, s * 3.7, 0.12, 3.2, "y", C.blanc));
  b.deco(7.9, 2.35, 0, 0.12, 0.3, 7.4, C.blanc);
  b.deco(7.9, 1.55, 0, 0.04, 1.4, 7.4, "#05131d", { t: 0.38, noedge: 1 });
  for (let k = -7; k <= 7; k++) b.deco(7.9, 1.55, k * 0.5, 0.05, 1.4, 0.03, C.blanc, { noedge: 1 });
  for (let k = 0; k < 3; k++) b.deco(7.9, 1.05 + k * 0.4, 0, 0.05, 0.03, 7.4, C.blanc, { noedge: 1 });
  // sifflet et feux
  [-1, 1].forEach((s) => { b.cyl(7.3, 5, s * 2.4, 0.5, 1, C.jaune, { glow: 1, nostud: 1 }); });
  const r = finish(b, c), g = r.group;
  g.add(ball(1.15, ballTex("volley"), 3.6, 6 * PH + 1.05, 0, [0.3, 0.6, 0.2]));
  g.add(ball(0.85, ballTex("tennis"), 1.2, 7 * PH + 0.75, 2.5, [0.2, 1, 0.3]));
  g.add(ball(0.95, ballTex("basket"), 0.2, 7 * PH + 0.85, -2.5, [0.1, 0.4, 0.5]));
  return r;
}

/* ---------- PEINTURE : palette, rouleau, chevalet, pots, pinceau ---------- */
export function kartPeinture(player, style) {
  const L = style === "lisse", b = L ? new Lisse() : new Lego(), c = pal(C.blanc, C.grisF, player || C.rouge, { nowing: 1, lisse: L });
  (L ? chassisLisse : chassis)(b, c);
  const PAINT = [C.rouge, C.bleu, C.jaune, C.vert, C.orange, C.violet];
  // éclaboussures (petites tuiles rondes colorées) sur le capot, les pontons et le dossier
  [[2.5, 6, -1.2, 0], [4.5, 6, 1.4, 1], [5.4, 6, -0.4, 2], [3.4, 6, 1.6, 3], [-3.0, 8, 2.5, 4], [-1.2, 8, -2.5, 5], [0.9, 8, 2.5, 1], [1.8, 8, -2.5, 3], [-3.0, 8, -2.5, 0], [2.6, 8, 2.5, 2], [4.4, 8, -2.4, 4], [-4.9, 8, 0.9, 5], [-5.2, 8, -1.2, 2]].forEach(([x, y, z, k]) => b.cyl(x + 0.5, y, z + 0.5, 0.5, 1, PAINT[k], { nostud: 1 }));
  [-1, 1].forEach((s) => [PAINT[0], PAINT[2], PAINT[1]].forEach((col, k) => b.deco(-1 + k * 1.9, 2.1, s * 3.03, 0.9, 0.9, 0.05, col, { noedge: 1 }))); // taches sur les flancs
  // palette de peintre posée sur le capot (ovale beige, trou du pouce, 6 pastilles)
  b.lay(3.6, 6 * PH + 0.1, 0, 1.8, 0.16, "y", C.sable); b.lay(3.6, 6 * PH + 0.19, -1.15, 0.34, 0.06, "y", C.grisF, { noedge: 1 });
  PAINT.forEach((col, k) => { const a = -2.4 + k * 0.95; b.lay(3.6 + Math.cos(a) * 1.15 + 0.35, 6 * PH + 0.25, Math.sin(a) * 1.2 + 0.25, 0.26, 0.2, "y", col, { noedge: 1 }); });
  // rouleau à peinture en guise de pare-chocs (axe z)
  b.lay(10.0, 1.3, 0, 0.8, 6.6, "z", C.ciel); [-2.4, -0.8, 0.8, 2.4].forEach((z) => b.lay(10.0, 1.3, z, 0.82, 0.18, "z", C.blanc, { noedge: 1 }));
  [-1, 1].forEach((s) => { b.lay(10.0, 1.3, s * 3.4, 0.9, 0.12, "z", C.grisF); b.tube([10.0, 1.3, s * 3.4], [8.6, 1.6, s * 3.4], 0.08, C.argent); });
  // pots de peinture sur les pontons
  [[0.3, -1, 0], [2.3, -1, 1], [0.3, 1, 2], [2.3, 1, 3]].forEach(([x, s, k]) => {
    const z = s * 2.5;
    b.lay(x, 7 * PH + 0.45, z, 0.62, 0.9, "y", C.gris, { m: 0.2 }); b.lay(x, 7 * PH + 0.92, z, 0.55, 0.06, "y", PAINT[k], { noedge: 1 }); b.lay(x, 7 * PH + 0.9, z, 0.64, 0.06, "y", C.grisF, { noedge: 1 });
  });
  b.tube([0.3, 7 * PH + 0.9, -2.5], [0.1, 7 * PH + 2.6, -2.9], 0.07, C.orange); b.sph(0.1, 7 * PH + 2.8, -2.9, 0.2, C.bleu, null, 0.8, 1.4, 0.8);
  // grand pinceau en antenne à l'arrière
  b.lay(-3.3, 5.3, 2.6, 0.13, 4.8, "y", C.orange, null, 0.1); b.lay(-3.3, 8.0, 2.6, 0.2, 1.0, "y", C.argent, { m: 0.5 });
  b.lay(-3.3, 9.0, 2.6, 0.4, 1.3, "y", C.rouge, null, 0.05);
  // chevalet + toile en mosaïque de plots (8 x 3), couchée à plat sur l’arrière pour ne pas cacher le pilote
  const p = 0.8, W = 8, H = 3, cv = new b.constructor();
  const MOS = ["SSWWSYYS", "SSSSGGYS", "GGGGGGRG"].map((r) => r.split(""));
  const COL = { S: C.ciel, W: C.blanc, Y: C.jaune, G: C.vert, R: C.rouge };
  cv.deco(0.05, H * p / 2, 0, 0.3, H * p + 0.7, W * p + 0.7, C.brun);
  cv.deco(0, H * p / 2, 0, 0.3, H * p, W * p, C.blanc, { noedge: 1 });
  for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) cv.lay(-0.22, (H - 1 - r) * p + p / 2, (q - (W - 1) / 2) * p, 0.32, 0.14, "x", COL[MOS[r][q]], { noedge: 1 });
  cv.deco(-0.2, -0.1, 0, 0.5, 0.18, W * p + 0.4, C.brun);
  const cvg = cv.build(); cvg.position.set(-7.4, 3.0, 0); cvg.rotation.z = -1.1; b.extra.push(cvg);
  [-1, 1].forEach((s) => b.tube([-7.4, 2.95, s * 2.8], [-6.0, 2.8, s * 2.8], 0.12, C.brun));
  [-1, 1].forEach((s) => { b.cyl(7.2, 5, s * 2.4, 0.5, 1, C.jaune, { glow: 1, nostud: 1 }); });
  return finish(b, c);
}

export const KARTS = { musique: kartMusique, sport: kartSport, peinture: kartPeinture };
