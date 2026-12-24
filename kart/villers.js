/* Villers Kart, circuit « Tour de Villers » : tout ce qui lui est propre. La course traverse la vraie ville : le parvis de l'église, la
   rue commerçante, la digue et le casino, la plage, le pied des Vaches Noires, le tunnel, le marais, la gare et retour.
   Repère du circuit : +x = le nord (la mer), -z = l'ouest (les falaises).

   creerVillers(K)  appelé par buildTrack avant le terrain ; rend :
     hauteur(x, z, i, d, h)  sol de la ville, sable en pente douce, falaises, étangs (i = point de piste le plus proche, d = distance)
     teinter(x, z, h, pente, couleur)  couleur du sol au même endroit
     sol(x, z)               hauteur où poser un objet (la promenade de la digue comprise)
     decorer(D)              digue, mer qui monte et descend, étangs, pétales, panneau du raccourci ; rend { monuments, reserves }
     plage(s, d)             raccourci de la baie : 0 = ailleurs, 1 = sable découvert (on roule à pleine vitesse), 2 = noyé (très lent)
     ouverte(dans)           vrai si le sable reste découvert pendant toute la traversée, pour un kart qui arrive dans « dans » secondes */
import * as THREE from "./vendor/three.module.min.js";
import { eau } from "./rendu.js";
import { colline } from "./formes.js";

/* le tracé : [longueur, virage en degrés, pente en fin de tronçon, genre] ; les numéros servent plus bas */
export const TRACE = [
  [112, 0, 0], [52, 40, 0], [52, -40, 0],                                    // 0-2   le parvis, la rue commerçante
  [95, -90, 0], [152, 0, 0],                                                 // 3-4   la digue
  [62, 45, -0.05], [62, -45, -0.045],                                        // 5-6   la descente sur le sable
  [78, -62, 0], [134, 124, 0, "raccourci"], [78, -62, 0],                    // 7-9   la baie (on coupe par le sable à marée basse)
  [95, -90, 0.02], [57, 0, 0.02], [125, 0, 0, "tunnel"],                     // 10-12 le pied des falaises, le tunnel
  [62, -48, -0.02], [62, 48, -0.01], [70, 0, 0, "pont"], [95, -90, 0.02],    // 13-16 le marais
  [70, -32, 0.04], [95, 0, 0, "bump"], [108, 0, 0.01, "ramp"], [70, 32, 0],  // 17-20 le Paléospace, la gare
  [60, 38, 0], [60, -38, 0], [95, -90, 0]                                    // 21-23 le retour vers l'église
];
export const LONGUEUR = TRACE.reduce((a, q) => a + q[0], 0);
/* revêtements et bordures : la rue pavée, la digue claire, le sable tassé, le ponton du marais, la route de campagne */
export const SOLS = [
  [4, 4, { base: "#e2cfae", motif: "dalles", rive: "#17a9bf", axe: "#fffaf0", fleche: "#f6ead2" }],
  [5, 9, { base: "#e0bd82", motif: "terre", rive: "#fff3d6", axe: "#fffaf0", fleche: "#f3dcae" }],
  [10, 12, { base: "#a59a8c", motif: "bitume", rive: "#ffcf3d", axe: "#ffffff", fleche: "#cfc5b4" }],
  [13, 16, { base: "#b98650", motif: "planches", rive: "#f4e6c8", axe: "#fff3d6", fleche: "#d9ab74" }],
  [17, 20, { base: "#8f8c94", motif: "bitume", rive: "#ffffff", axe: "#ffffff", fleche: "#b5b2ba" }]
];
export const pierre = (g, l, h) => { g.fillStyle = "#a08f74"; g.fillRect(0, 0, l, h); for (let y = 0; y < 3; y++) for (let x = -1; x < 6; x++) { g.fillStyle = ["#d8c8a8", "#cbb994", "#e4d6b8", "#c4b08a"][(x * 3 + y * 2 + 8) % 4]; g.beginPath(); g.roundRect(x * 46 + (y % 2) * 23 + 2, y * h / 3 + 1.5, 42, h / 3 - 3, 5); g.fill(); } };
export const ganivelle = (g, l, h) => { g.fillStyle = "#cfae78"; g.fillRect(0, 0, l, h); for (let x = 0; x < 16; x++) { g.fillStyle = x % 2 ? "#b98d55" : "#a87c46"; g.fillRect(x * 16 + 2, 0, 10, h); g.fillStyle = "rgba(255,240,210,0.25)"; g.fillRect(x * 16 + 2, 0, 3, h); } g.fillStyle = "#7d5a30"; g.fillRect(0, h * 0.22, l, 3); g.fillRect(0, h * 0.72, l, 3); };
export const haie = (g, l, h) => { g.fillStyle = "#4f8f3c"; g.fillRect(0, 0, l, h); for (let k = 0; k < 260; k++) { g.fillStyle = ["#6fb24a", "#5a9f42", "#86c65a", "#437d34"][k % 4]; g.beginPath(); g.arc((k * 73.7) % l, (k * 31.3) % h, 5 + k % 5, 0, 7); g.fill(); } for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? "#ffd3e2" : "#ffffff"; g.beginPath(); g.arc((k * 47.3) % l, (k * 23.9 + 9) % h, 3, 0, 7); g.fill(); } };
export const lisse = (g, l, h) => { g.fillStyle = "#8b5f36"; g.fillRect(0, 0, l, h); for (const y of [0.04, 0.38, 0.72]) { g.fillStyle = "#c79358"; g.fillRect(0, y * h, l, h * 0.24); g.fillStyle = "rgba(255,236,200,0.3)"; g.fillRect(0, y * h, l, 3); } for (const x of [0, 128]) { g.fillStyle = "#6f4825"; g.fillRect(x, 0, 14, h); } };
/* barrière de haras : trois lisses brun-noir, le pré se voit entre elles */
export const lisseBrune = (g, l, h) => { g.fillStyle = "#7c9b4e"; g.fillRect(0, 0, l, h); for (const y of [0.02, 0.37, 0.72]) { g.fillStyle = "#45322a"; g.fillRect(0, y * h, l, h * 0.21); g.fillStyle = "rgba(255,226,190,0.2)"; g.fillRect(0, y * h, l, 3); } for (const x of [0, 128]) { g.fillStyle = "#2c211c"; g.fillRect(x, 0, 18, h); } };
export const BORDS = [[0, 3, { dessin: pierre, h: 1.05, e: 0.9, dessus: "#efe2c8" }], [5, 9, { dessin: ganivelle, h: 1.15, e: 0.35, dessus: "#d9b67e", long: 5 }], [10, 12, { dessin: pierre, h: 1.1, e: 0.9, dessus: "#d9cdb2" }],
  [13, 16, { dessin: lisse, h: 1.05, e: 0.4, dessus: "#d6a468", long: 7 }], [17, 20, { dessin: haie, h: 1.35, e: 1.3, dessus: "#6fae4c", long: 6 }], [21, 23, { dessin: pierre, h: 1.05, e: 0.9, dessus: "#efe2c8" }]];
const PERIODE = 40; // secondes entre deux marées basses
const doux = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function creerVillers(K) {
  const { n, px, py, pz, tx, tz, nx, nz, ry, HB, HB0, segs, SPACING } = K, J = (i) => ((i % n) + n) % n, mil = (k, u = 0.5) => Math.round(segs[k][0] + (segs[k][1] - segs[k][0]) * u);
  // trait de côte : la route elle-même, de la digue au pied des falaises (z y décroît toujours)
  const cote = []; for (let i = segs[4][0]; i <= mil(10, 0.35); i += 2) cote.push([pz[i], px[i], py[i]]);
  const lireCote = (z) => { if (z >= cote[0][0]) return cote[0]; const f = cote[cote.length - 1]; if (z <= f[0]) return f; let a = 0, b = cote.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (cote[m][0] >= z) a = m; else b = m; } const u = (cote[a][0] - z) / ((cote[a][0] - cote[b][0]) || 1); return [z, cote[a][1] + (cote[b][1] - cote[a][1]) * u, cote[a][2] + (cote[b][2] - cote[a][2]) * u]; };
  const YB = py[mil(8)], HAUTE = YB - 1.6, BASSE = YB - 3.8, DIGUE = [segs[4][0] - 14, segs[5][0] + 4], DECK = 10.2;
  let niveau = BASSE, heure = 0;
  const mareeA = (t) => (HAUTE + BASSE) / 2 - (HAUTE - BASSE) / 2 * Math.max(-1, Math.min(1, Math.cos(t / PERIODE * Math.PI * 2) * 1.7 + 0.35)); // la mer basse dure un peu plus que la haute
  const surDigue = (i) => i >= DIGUE[0] && i <= DIGUE[1];
  // étangs du marais : [tronçon, position, côté, écart avec la route, demi-longueur, demi-largeur]
  const ETANGS = [[13, 0.4, 1, 26, 22, 13], [14, 0.6, -1, 24, 20, 12], [16, 0.5, 1, 26, 24, 13], [17, 0.35, -1, 30, 22, 14], [16, 0.45, -1, 30, 15, 12]].map(([k, u, sd, e, a, b]) => { const i = J(mil(k, u)), q = sd * (HB[i] + e); return { x: px[i] + nx[i] * q, z: pz[i] + nz[i] * q, a, b, ang: Math.atan2(tz[i], tx[i]), y: py[i] - 1.5 }; })
    .filter((e) => { for (let i = 0; i < n; i += 2) if (Math.hypot(px[i] - e.x, pz[i] - e.z) < HB[i] + Math.max(e.a, e.b) * 0.75 + 2) { e.b = Math.min(e.b, 9); if (Math.hypot(px[i] - e.x, pz[i] - e.z) < HB[i] + 12) return false; } return true; });
  const dansEtang = (x, z) => { let m = 9; for (const e of ETANGS) { const c = Math.cos(e.ang), s = Math.sin(e.ang), u = (x - e.x) * c + (z - e.z) * s, v = -(x - e.x) * s + (z - e.z) * c; m = Math.min(m, Math.hypot(u / e.a, v / e.b)); } return m; };
  const REP = []; for (let i = 0; i < n; i += 5) REP.push([px[i], pz[i], py[i]]);
  const zF = pz[mil(8, 0.2)], xM = px[segs[12][1]]; // début des falaises, début du marais
  const falaise = (x, z) => doux(zF + 45, zF - 25, z) * doux(xM - 10, xM + 60, x);
  function hauteur(x, z, i, d) {
    let a = 0, b = 0; for (const q of REP) { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2 + 30, w = 1 / (e * e); a += w * q[2]; b += w; }
    const B = HB[i], hl = Math.hypot(K.rx[i], K.rz[i]) || 1, cotePiste = Math.sign((x - px[i]) * nx[i] + (z - pz[i]) * nz[i]) || 1, bord = py[i] + ry[i] / hl * cotePiste * Math.min(d, HB0[i]);
    let h = bord - 0.35 + (a / b - 0.35 - (bord - 0.35)) * doux(B + 3, B + 30, d);
    const [, xc, yc] = lireCote(z), du = x - xc;
    h += 25 * falaise(x, z) * doux(-6, -16, du) * doux(HB0[i] + 9, HB0[i] + 21, d);
    if (du > 0) { const sable = Math.min(yc - 0.5, YB + 1.4) - 0.036 * Math.max(0, Math.min(230, du - 14)), dep = HB0[i] + (surDigue(i) ? 3.5 : 0); h += (Math.min(h, sable) - h) * doux(dep, dep + (surDigue(i) ? 5 : 9), d) * doux(3, 12, du); }
    else if (i > segs[6][0] && i < segs[11][0]) h = Math.max(h, HAUTE + 0.5); // jamais de flaque de mer derrière la rambarde
    const e = dansEtang(x, z); if (e < 1.35) h -= 2.6 * doux(1.35, 0.85, e);
    return h;
  }
  const pres = (x, z) => { let m = 1e9, k = 0; for (let i = 0; i < n; i += 4) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < m) { m = d; k = i; } } return [k, Math.sqrt(m)]; };
  const T1 = new THREE.Color(), COUL = Object.fromEntries(Object.entries({ sable: "#f6e2b2", mouille: "#dcc18c", pave: "#f7e8c8", herbe: "#9fd167", herbe2: "#8bc156", marais: "#b4cc6c", vase: "#b0a06a", roche: "#8f887a", craie: "#d3c7ac" }).map(([k, v]) => [k, new THREE.Color(v)]));
  function teinter(x, z, h, pente, c) {
    const [i, d] = pres(x, z), [, xc] = lireCote(z), du = x - xc, tache = 0.5 + 0.5 * Math.sin(x * 0.05) * Math.cos(z * 0.043);
    c.copy(COUL.herbe).lerp(COUL.herbe2, tache);
    const enVille = i <= segs[6][0] || i >= segs[18][0], marais = i >= segs[13][0] && i < segs[18][0];
    if (marais) c.lerp(COUL.marais, 0.75).lerp(COUL.vase, Math.max(0, doux(1.7, 1.05, dansEtang(x, z))));
    if (enVille) c.lerp(COUL.pave, doux(HB[i] + 34, HB[i] + 16, d) * (i > segs[18][0] && i < segs[21][0] ? 0.45 : 1));
    const f = falaise(x, z); if (f > 0.02 && du < 0) c.lerp(T1.copy(COUL.roche).lerp(COUL.craie, doux(YB + 6, YB + 19, h)), Math.min(1, Math.max(Math.max(0, pente - 0.12) * 3, d < HB0[i] + 24 ? doux(YB + 2, YB + 6, h) * f * 1.5 : 0)));
    const plage = i >= segs[5][0] && i <= segs[11][0]; const s = Math.max(doux(2, 12, du), plage ? doux(HB0[i] + 13, HB0[i] + 5, d) : 0);
    if (s > 0) c.lerp(T1.copy(COUL.sable).lerp(COUL.mouille, doux(YB - 0.9, YB - 2.4, h)), s);
    return c;
  }
  // ce que voient les objets posés : la promenade est plate jusqu'au bord de la digue
  let brut = null;
  const surDeck = (x, z) => { const [i0] = pres(x, z); let m = 1e9, k = i0; for (let o = -4; o <= 4; o++) { const i = J(i0 + o), d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < m) { m = d; k = i; } } const p = (x - px[k]) * nx[k] + (z - pz[k]) * nz[k]; return surDigue(k) && p > HB[k] && p < HB[k] + DECK ? py[k] - 0.1 : null; };
  const sol = (x, z) => { const y = surDeck(x, z); return y == null ? brut(x, z) : y; };
  const aLeau = (x, z) => dansEtang(x, z) < 1.3 || x - lireCote(z)[1] > 36;
  const BAIE = [segs[8][0] - 12, segs[8][1] + 12], dansBaie = (i) => i >= BAIE[0] && i <= BAIE[1];
  const plage = (s, d) => { if (d < 0) return 0; const i = J(Math.floor(s / SPACING)); if (!dansBaie(i) || d < K.HW[i] + 0.4) return 0; return niveau > py[i] + ry[i] * d - 0.12 ? 2 : 1; };
  const seche = (t) => mareeA(t) < YB - 2.75, ouverte = (dans = 0) => seche(heure + dans) && seche(heure + dans + 5); // 5 s : le temps de traverser

  function decorer(D) {
    const { group, anim, at, R } = D; brut = D.terrainH; const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    const lot = (geo, mat, l) => { if (!l.length) return null; const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((q, k) => { E.set(q.rx || 0, q.ry || 0, q.rz || 0); Q.setFromEuler(E); M.compose(P.set(q.x, q.y, q.z), Q, S.set(q.sx || 1, q.sy || q.sx || 1, q.sz || q.sx || 1)); im.setMatrixAt(k, M); }); group.add(im); return im; };
    const ruban = (a, b, A, B, mat, long = 6) => { const p = [], u = [], ix = []; for (let i = a, k = 0; i <= b; i++, k++) { const j = J(i); p.push(...A(j), ...B(j)); u.push(0, k * SPACING / long, 1, k * SPACING / long); if (i < b) { const o = k * 2; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); group.add(m); return m; };
    const toile = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    /* la digue : promenade dallée, mur de pierre, garde-corps blanc */
    const [a, b] = DIGUE, dalles = toile(256, 128, (g) => { g.fillStyle = "#e9dcc2"; g.fillRect(0, 0, 256, 128); for (let y = 0; y < 2; y++) for (let x = -1; x < 5; x++) { g.fillStyle = (x + y) % 3 ? "#efe3cb" : "#ddceb0"; g.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); } }), pierres = toile(128, 256, (g) => { g.fillStyle = "#a3967f"; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { g.fillStyle = ["#cbbd9f", "#bfb092", "#d6c9ad"][(x * 2 + y + 3) % 3]; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } });
    ruban(a, b, (j) => at(j, HB[j] + 0.4, -0.12), (j) => at(j, HB[j] + DECK, -0.12), L("#ffffff", { map: dalles, side: THREE.DoubleSide }), 6);
    ruban(a, b, (j) => at(j, HB[j] + DECK, 0.35), (j) => { const q = at(j, HB[j] + DECK + 0.5, 0); return [q[0], YB - 1.5, q[2]]; }, L("#ffffff", { map: pierres, side: THREE.DoubleSide }), 5);
    ruban(a, b, (j) => at(j, HB[j] + DECK - 0.7, 0.36), (j) => at(j, HB[j] + DECK + 0.3, 0.36), L("#fff6e4", { side: THREE.DoubleSide })); ruban(a, b, (j) => at(j, HB[j] + DECK - 0.7, -0.12), (j) => at(j, HB[j] + DECK - 0.7, 0.36), L("#efe2c8", { side: THREE.DoubleSide }));
    ruban(a, b, (j) => at(j, HB[j] + DECK - 0.2, 1.25), (j) => at(j, HB[j] + DECK - 0.2, 1.45), L("#ffffff", { side: THREE.DoubleSide }));
    const pot = []; for (let i = a; i <= b; i += 2) { const q = at(J(i), HB[J(i)] + DECK - 0.2, 0.85); pot.push({ x: q[0], y: q[1], z: q[2] }); } lot(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 5), L("#ffffff"), pot);
    for (const i of [a, b]) { const j = J(i), q = at(j, HB[j] + DECK / 2 + 0.3, 0), w = new THREE.Mesh(new THREE.BoxGeometry(DECK, py[j] - YB + 1.2, 0.8), L("#cbbd9f")); w.position.set(q[0], (py[j] + YB - 1.6) / 2, q[2]); w.rotation.y = Math.atan2(tx[j], tz[j]); group.add(w); }
    /* la mer : elle monte et descend, avec les bateaux et les bouées */
    const xMin = Math.min(...cote.map((q) => q[1])) - 14, mer = new THREE.Group(), geo = new THREE.PlaneGeometry(2600, 5200); geo.rotateX(-Math.PI / 2); geo.translate(xMin + 1300, 0, 0);
    mer.add(new THREE.Mesh(geo, eau("#2ba3c9", { ecume: 0.6, opacite: 0.86 })));
    const flotte = (g, m, l) => { const im = lot(g, m, l); if (im) mer.add(im); }, bx = Array.from({ length: 14 }, (_, k) => ({ x: cote[0][1] + 120 + R() * 170, z: 160 - k * 62 + R() * 30, ry: R() * 6 }));
    flotte(new THREE.BoxGeometry(8, 1.6, 2.8), L("#ffffff"), bx.map((q) => ({ ...q, y: 0.5 }))); flotte(new THREE.CylinderGeometry(0.14, 0.14, 11, 4), L("#7a5232"), bx.map((q) => ({ ...q, y: 6 })));
    [["#ffffff", 0], ["#ff6b4a", 1], ["#ffcf3d", 2]].forEach(([c, r]) => flotte(new THREE.ConeGeometry(3, 9, 3), L(c), bx.filter((_, k) => k % 3 === r).map((q) => ({ ...q, y: 6.4, sz: 0.2, sx: 1, sy: 1 }))));
    group.add(mer);
    const maree = (t) => { heure = t; niveau = mareeA(t); return niveau; };
    /* entrée du raccourci : un panneau vert (sable découvert) ou rouge (marée haute) */
    const texte = (t1, t2, fond) => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: toile(1024, 384, (g, w, h) => { g.fillStyle = fond; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "900 128px Arial Black, Arial"; g.fillText(t1, w / 2, h * 0.34, w - 80); g.font = "900 92px Arial Black, Arial"; g.fillText(t2, w / 2, h * 0.72, w - 80); }) });
    const iP = J(BAIE[0] - 5), pP = at(iP, HB[iP] + 7.5, 0), yP = brut(pP[0], pP[2]), pan = new THREE.Group(), face = new THREE.PlaneGeometry(12, 4.5), vert = new THREE.Mesh(face, texte("RACCOURCI", "MARÉE BASSE ▶", "#1f8a4c")), rouge = new THREE.Mesh(face, texte("DANGER", "MARÉE HAUTE", "#cf2f2f"));
    pan.position.set(pP[0], yP, pP[2]); pan.rotation.y = Math.atan2(-tx[iP], -tz[iP]) + 0.25; [vert, rouge].forEach((m) => { m.position.y = 6.6; m.userData.garder = true; pan.add(m); }); [-4.6, 4.6].forEach((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8.8, 6), L("#ffffff")); m.position.set(x, 4.4, -0.3); pan.add(m); }); group.add(pan);
    anim.push((t) => { mer.position.y = maree(t) + Math.sin(t * 0.9) * 0.05; vert.visible = ouverte(0.8); rouge.visible = !vert.visible; });
    /* les étangs du marais */
    ETANGS.forEach((e) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), eau("#5aa7a8", { echelle: 2.2, vague: 0.5, ecume: 0.1, opacite: 0.9 })); m.scale.set(e.a * 1.22, e.b * 1.22, 1); m.quaternion.setFromEuler(E.set(-Math.PI / 2, 0, 0)).premultiply(Q.setFromAxisAngle(P.set(0, 1, 0), -e.ang)); m.position.set(e.x, e.y, e.z); group.add(m); });
    /* sortie de messe : une arche de fleurs au-dessus de la route et des pétales qui tombent sur le parvis */
    const iA = mil(0, 0.72), fl = [], ww = HB[iA] + 2.6; for (let k = 0; k <= 90; k++) { const t = k / 90 * Math.PI, o = (k % 3 - 1) * 0.55, q = at(iA, Math.cos(t) * (ww + o * 0.5), Math.sin(t) * (13 + o) + 0.2); fl.push({ x: q[0] + tx[iA] * (k % 2 - 0.5) * 0.9, y: q[1], z: q[2] + tz[iA] * (k % 2 - 0.5) * 0.9, sx: 0.75 + (k * 7 % 5) * 0.13 }); }
    ["#ffffff", "#ffc2d4", "#ff8fb0", "#6fae58"].forEach((c, r) => lot(new THREE.IcosahedronGeometry(1, 1), L(c), fl.filter((_, k) => k % 4 === r)));
    const NP = 170, pet = Array.from({ length: NP }, () => [(R() * 2 - 1) * 46, R(), (R() * 2 - 1) * 24, R() * 6.28, 0.7 + R() * 0.6]), g1 = new THREE.PlaneGeometry(0.42, 0.3), pl = new THREE.InstancedMesh(g1, L("#ffffff", { side: THREE.DoubleSide, emissive: new THREE.Color("#8a7078") }), NP), cA = [px[iA], py[iA], pz[iA]], teintes = ["#ffffff", "#ffd3df", "#ffb1c8"].map((c) => new THREE.Color(c));
    pet.forEach((q, k) => pl.setColorAt(k, teintes[k % 3])); pl.frustumCulled = false; pl.userData.sansOmbre = true; pl.userData.garder = true; group.add(pl);
    anim.push((t) => { for (let k = 0; k < NP; k++) { const [x, y, z, f, v] = pet[k], h = 16 * (1 - (y + t * 0.055 * v) % 1); E.set(t * 1.6 * v + f, f, t * 1.1 + f); Q.setFromEuler(E); M.compose(P.set(cA[0] + x + Math.sin(t * 0.7 + f) * 1.6, cA[1] + 0.12 + h, cA[2] + z + Math.cos(t * 0.6 + f) * 1.6), Q, S.set(1, 1, 1)); pl.setMatrixAt(k, M); } pl.instanceMatrix.needsUpdate = true; });
    /* l'arrière-pays : des collines rondes au sud, à l'est et derrière le marais */
    const col = []; for (let k = 0; k < 17; k++) { const an = Math.PI * (0.42 + 1.16 * k / 16), r = 540 + R() * 90, t = 46 + R() * 34; col.push({ x: Math.cos(an) * r, y: K.groundY - 8, z: Math.sin(an) * r, sx: t * 1.8, sy: t * 0.75, sz: t * 1.6, ry: k }); } lot(colline(), L("#7fae5b"), col);

    /* monuments (chargés et fondus par abords.js) : [modèle, tronçon, position, côté, écart avec la rambarde, échelle, rotation] */
    const monuments = [["eglise", 0, 0.56, -1, 41, 1.4], ["arche_fleurie", 0, 0.56, -1, 10.5, 1.7], ["voiture_fleurie", 0, 0.24, -1, 5, 1.5, 1.35], ["mairie", 0, 0.5, 1, 20, 1.5], ["office_tourisme", 1, 0.25, 1, 11, 1.4], ["marche_couvert", 2, 0.75, 1, 14, 1.4], ["villa_durenne", 3, 0.62, -1, 12, 1.4],
      ["kiosque", 4, 0.16, -1, 8, 1.4], ["casino", 4, 0.5, -1, 15, 1.6], ["manege", 4, 0.83, -1, 8, 1.7], ["villa_castel", 6, 0.35, -1, 13, 1.4], ["belvedere_meridien", 15, 1.02, -1, 13, 1.4], ["paleospace", 17, 0.95, -1, 18, 1.4], ["dinosaure", 18, 0.42, -1, 14, 1.5, 0.5], ["gare", 19, 0.45, 1, 13, 1.5]]
      .map(([id, k, u, side, ecart, e, tourne]) => ({ id, s: mil(k, u) * SPACING, side, ecart, e, tourne: tourne || 0 }));
    // falaises au pied de la plage, bord à bord
    for (let i = mil(8, 0.55), k = 0; i < mil(11, 0.75); i += 4) { const sd = -1; if ((i - mil(8, 0.55)) % (i < segs[9][0] + 10 ? 8 : 12)) continue; const e = 1.75, d = HB0[i] + 9 + 7.5 * e, x = px[i] + nx[i] * sd * d, z = pz[i] + nz[i] * sd * d; let m = 1e9; for (let j = 0; j < n; j += 2) m = Math.min(m, Math.hypot(px[j] - x, pz[j] - z) - HB0[j]); if (m < 9 + 6 * e) continue;
      monuments.push({ id: "falaise_" + (1 + k++ % 3), x, y: Math.min(brut(px[i] + nx[i] * sd * (HB0[i] + 5), pz[i] + nz[i] * sd * (HB0[i] + 5)), py[i]) - 0.6, z, a: Math.atan2(-nx[i] * sd, -nz[i] * sd), e }); }
    { // éboulis au bout de la rangée de falaises
      const f = monuments.find((q) => q.id === "falaise_1"), l = [], o = Math.cos(f.a), v = Math.sin(f.a); for (let k = 0; k < 11; k++) { const u = 16 + (k * 5 % 7) * 1.5, w = -13 + k * 2.5, r = 7.5 - k * 0.45 + (k % 3); l.push({ x: f.x + o * u + v * w, z: f.z - v * u + o * w, y: f.y + r * 0.3, sx: r, sy: r * (1.25 - k * 0.05), sz: r, ry: k * 1.7, rz: k * 0.4 }); }
      const ok = l.filter((q) => { for (let j = 0; j < n; j += 2) if (Math.hypot(px[j] - q.x, pz[j] - q.z) < HB0[j] + q.sx + 2) return false; return true; }); ["#8c867a", "#a59d8c", "#77736c"].forEach((c, r) => lot(new THREE.DodecahedronGeometry(1, 0), L(c, { flatShading: true }), ok.filter((_, k) => k % 3 === r))); }
    const reserves = ETANGS.map((e) => [e.x, e.z, Math.max(e.a, e.b) * 1.15]); { const i = mil(8), j = J(i); reserves.push([px[j] + nx[j] * 38, pz[j] + nz[j] * 38, 22], [pP[0], pP[2], 7], [px[iA] + nx[iA] * ww, pz[iA] + nz[iA] * ww, 1.5], [px[iA] - nx[iA] * ww, pz[iA] - nz[iA] * ww, 1.5]); }
    return { monuments, reserves };
  }
  const mB = (segs[8][0] + segs[8][1]) / 2 * SPACING;
  return { accelerateurs: [{ s: mB, d: 29 }], pieces: [0, 1, 2, 3].map((c) => ({ s: mB - 34 + c * 6, d: 21 + c * 2 })), annonce: "MARÉE BASSE : COUPEZ À DROITE !", baieS: BAIE[0] * SPACING, hauteur, teinter, sol, aLeau, plage, ouverte, decorer, sansTribune: (i, side) => side > 0 ? dansBaie(i) || surDigue(i) : i > mil(0, 0.1) && i < segs[1][0], niveau: () => niveau };
}
