/* La régate de Villers — règles, vent, bateaux et robots. Sans DOM, testé par node --test regate/tests/regles.test.js.
   Repère : x le long de la plage (vers les Vaches Noires à gauche, vers Houlgate… ou Blonville, à droite), z vers la plage ; cap en radians, 0 = vers +x, π/2 = vers la plage.
   On contourne chaque bouée du bon côté : il faut couper la demi-droite qui part de la bouée vers l'extérieur du virage. La voile se règle toute seule. */
export const DT = 1 / 60, VMAX = 13, RAYON = 2.4, CHAMP = { x: 142, z0: -110, z1: 86 };
const PI = Math.PI, tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), borne = (v, a, b) => (v < a ? a : v > b ? b : v);
export const alea = (E) => { E.graine = (E.graine + 0x6d2b79f5) >>> 0; let t = E.graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* les bouées, dans l'ordre ; la dernière est la ligne d'arrivée, entre la bouée et le bateau du comité */
export const PARCOURS = {
  baie: { nom: "La baie", bouees: [[92, 20], [70, -62], [12, -22], [-52, -72], [-104, 0], [-20, 46]] },
  digue: { nom: "Le long de la digue", bouees: [[112, 38], [52, 6], [8, -40], [-48, -2], [-112, 24], [-20, 46]] },
  large: { nom: "Le grand large", bouees: [[100, 4], [46, -80], [-24, -48], [-90, -76], [-96, 26], [-20, 46]] }
};
export const LIGNE = { x: -20, z0: 46, z1: 80 };
function preparer(id) {
  const B = PARCOURS[id].bouees, n = B.length, M = B.map(([x, z], i) => { const p = B[(i + n - 1) % n], q = B[(i + 1) % n], a = Math.hypot(x - p[0], z - p[1]), b = Math.hypot(q[0] - x, q[1] - z), ux = (x - p[0]) / a, uz = (z - p[1]) / a, vx = (q[0] - x) / b, vz = (q[1] - z) / b; let ox = ux - vx, oz = uz - vz; const l = Math.hypot(ox, oz) || 1; return { x, z, ox: ox / l, oz: oz / l, tx: (ux + vx), tz: (uz + vz) }; });
  Object.assign(M[n - 1], { x: LIGNE.x, z: LIGNE.z0, ox: 0, oz: 1, tx: 1, tz: 0, ligne: true });
  // la route idéale : une courbe douce qui passe à 8 m de chaque bouée, un point par mètre environ
  const P = M.map((m) => [m.x + m.ox * (m.ligne ? 16 : 8.5), m.z + m.oz * (m.ligne ? 16 : 8.5)]), R = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[(i + n - 1 + k + n) % n]), L = Math.hypot(c[0] - b[0], c[1] - b[1]), pas = Math.ceil(L); for (let k = 0; k < pas; k++) { const t = k / pas, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); R.push([f(0), f(1), i]); } }
  let long = 0; for (let i = 0; i < R.length; i++) { const q = R[(i + 1) % R.length]; R[i][3] = long; long += Math.hypot(q[0] - R[i][0], q[1] - R[i][1]); } return { M, R, long };
}
/** Allure : part de la vitesse maximale selon l'angle au vent (0 = vent debout, π = vent arrière). */
export function allure(a) { const d = Math.abs(tour(a)) * 180 / PI, P = [[0, 0.5], [35, 0.66], [55, 0.9], [90, 1], [130, 1.04], [180, 0.9]]; for (let i = 1; i < P.length; i++) if (d <= P[i][0]) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; return y0 + (y1 - y0) * (d - x0) / (x1 - x0); } return 0.9; }

export function creer(n, { parcours = "baie", tours = 3, niveau = 1, graine = 1, humains = null } = {}, memo = null) {
  const E = { n, parcours, tours: +tours, niveau, graine: graine >>> 0, humains: humains || Array.from({ length: n }, (_, i) => i), t: 0, evts: [], fini: false, arrives: 0, depuis: 0, ...preparer(parcours) };
  E.ventBase = alea(E) < 0.5 ? PI + (alea(E) - 0.5) * 0.7 : PI * 1.35 + (alea(E) - 0.5) * 0.5; E.vent = E.ventBase; // d'où vient le vent
  const loin = (x, z, d) => E.R.every((r) => Math.hypot(r[0] - x, r[1] - z) > d);
  const semer = (nb, d, f) => { const l = []; for (let k = 0; k < 900 && l.length < nb; k++) { const x = (alea(E) * 2 - 1) * 122, z = CHAMP.z0 + 14 + alea(E) * 170; if (loin(x, z, d) && l.every((q) => Math.hypot(q.x - x, q.z - z) > 24) && !(Math.abs(x + 50) < 40 && z > 30) && z < 66) l.push(f(x, z)); } return l; };
  E.rochers = semer(6, 13, (x, z) => ({ x, z, r: 3 + alea(E) * 1.8, ry: alea(E) * 6 })); // d'abord les rochers, hors de la route
  E.meduses = Array.from({ length: 9 }, (_, k) => { const r = E.R[Math.floor((k + 0.4 + alea(E) * 0.3) / 9 * E.R.length)], c = alea(E) * 6.28; return { x: r[0] + Math.cos(c) * 6, z: r[1] + Math.sin(c) * 6, r: 1.7, ph: alea(E) * 6 }; }).filter((m) => m.x > LIGNE.x + 25 || m.x < -75 || m.z < 20);
  E.risees = Array.from({ length: 7 }, () => ({ x: (alea(E) * 2 - 1) * 128, z: -100 + alea(E) * 155, r: 15 + alea(E) * 9 })); E.chalut = { x: -130, z: -58, cap: 0, v: 3.1 };
  E.F = Array.from({ length: n }, (_, i) => { const rang = Math.floor(i / 4), c = i % 4; return { i, x: LIGNE.x - 12 - rang * 9, z: 52 + c * 6.4 + rang * 2, cap: 0, v: 0, barre: 0, jauge: 0.35, boost: 0, mouille: 0, glace: 0, recharge: 0, idx: 5, tour: -1, fait: 0, rang: i + 1, fin: null, gite: 0, choc: 0, s: 0, hors: 0, talent: alea(E) }; });
  if (memo && memo.parcours === parcours) { E.t = memo.t; E.arrives = memo.arrives; E.F.forEach((f, i) => Object.assign(f, memo.F[i])); } classer(E); return E;
}
export const memo = (E) => ({ parcours: E.parcours, t: E.t, arrives: E.arrives, F: E.F.map(({ x, z, cap, v, idx, tour, fait, fin, jauge, s }) => ({ x, z, cap, v, idx, tour, fait, fin, jauge, s })) });
/** fait = nombre de bouées passées ; à égalité, le plus près de la suivante est devant. */
export const reste = (E, f) => { const m = E.M[f.idx]; return Math.hypot(m.x + m.ox * 8 - f.x, m.z + m.oz * 8 - f.z); };
function classer(E) { E.F.map((f) => [f.fin != null ? 1e6 - f.fin : f.fait * 1000 - reste(E, f), f]).sort((a, b) => b[0] - a[0]).forEach(([, f], k) => { f.rang = k + 1; }); }
export function risee(E, x, z) { let m = 0; for (const r of E.risees) m = Math.max(m, borne((r.r - Math.hypot(r.x - x, r.z - z)) / 5, 0, 1)); return m; }

export function avancer(E, entrees) {
  E.evts.length = 0; if (E.fini) return; E.t += DT; E.vent = E.ventBase + Math.sin(E.t * 0.11) * 0.22; const wx = -Math.cos(E.vent), wz = -Math.sin(E.vent);
  for (const r of E.risees) { r.x += wx * 3.4 * DT; r.z += wz * 3.4 * DT; if (Math.abs(r.x) > 145 || r.z < -120 || r.z > 80) { r.x = -wx * 128 + (alea(E) - 0.5) * 160 * Math.abs(wz); r.z = borne(-25 - wz * 80 + (alea(E) - 0.5) * 170, -120, 62); } }
  const C = E.chalut; C.x += Math.cos(C.cap) * C.v * DT; C.z += Math.sin(C.cap) * C.v * DT; if (C.x > 132 && Math.cos(C.cap) > 0) C.cap = PI - 0.12; else if (C.x < -132 && Math.cos(C.cap) < 0) C.cap = 0.1; C.z = borne(C.z, -100, -84);
  for (const f of E.F) naviguer(E, f, entrees[f.i] || {});
  for (let a = 0; a < E.n; a++) for (let b = a + 1; b < E.n; b++) { const p = E.F[a], q = E.F[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, m = RAYON * 2 - d; if (m > 0) { const nx = dx / d, nz = dz / d; p.x -= nx * m / 2; p.z -= nz * m / 2; q.x += nx * m / 2; q.z += nz * m / 2; if (p.choc <= 0 && q.choc <= 0 && m > 0.05) { E.evts.push({ t: "choc", i: a, vers: b }); p.v *= 0.93; q.v *= 0.93; } p.choc = q.choc = 0.5; } }
  classer(E); const H = E.humains.filter((i) => i < E.n), tous = E.F.every((f) => f.fin != null), moi = H.length && H.every((i) => E.F[i].fin != null); if (E.arrives) E.depuis += DT; if (tous || (moi && E.depuis > 2.5) || E.depuis > 40 || E.t > 420) { E.fini = true; }
}
function naviguer(E, f, e) {
  for (const k of ["mouille", "glace", "recharge", "choc", "boost"]) f[k] = Math.max(0, f[k] - DT); const fini = f.fin != null;
  f.barre += (borne(e.x || 0, -1, 1) - f.barre) * (1 - Math.exp(-DT * 9)); const a = tour(f.cap - E.vent), R = risee(E, f.x, f.z), vise = VMAX * allure(a) * (1 + 0.26 * R) * (f.boost > 0 ? 1.45 : 1) * (1 - 0.2 * Math.abs(f.barre)) * (f.glace > 0 ? 0.5 : 1) * (f.mouille > 0 ? 0.62 : 1) * (e.allure || 1) * (fini ? 0.45 : 1);
  f.v += (vise - f.v) * (1 - Math.exp(-DT * (vise > f.v ? (f.boost > 0 ? 2.6 : 0.85) : 1.5))); f.cap = tour(f.cap + f.barre * 1.6 * (0.4 + 0.6 * Math.min(1, f.v / 9)) * DT); f.enRisee = R; f.jauge = Math.min(1, f.jauge + DT * (0.055 + 0.11 * R)); f.gite += (borne(-Math.sin(a) * (0.16 + 0.2 * f.v / VMAX + 0.1 * R) - f.barre * 0.16, -0.5, 0.5) - f.gite) * (1 - Math.exp(-DT * 4));
  if (e.a && !fini) { if (f.jauge >= 0.34) { f.boost = 2.5 * f.jauge; f.jauge = 0; E.evts.push({ t: "boost", i: f.i }); } else E.evts.push({ t: "vide", i: f.i }); }
  if (e.b && f.recharge <= 0 && !fini) { let c = null, m = 17; for (const q of E.F) { if (q === f || q.fin != null) continue; const d = Math.hypot(q.x - f.x, q.z - f.z); if (d < m) { m = d; c = q; } } f.recharge = c ? 7 : 1.5; if (c && c.mouille <= 0) { c.mouille = 1.5; c.boost = 0; E.evts.push({ t: "seau", i: f.i, vers: c.i }); } else E.evts.push({ t: "corne", i: f.i }); }
  const x0 = f.x, z0 = f.z; f.x += Math.cos(f.cap) * f.v * DT; f.z += Math.sin(f.cap) * f.v * DT;
  for (const o of E.rochers) cogner(E, f, o.x, o.z, o.r + 1.5, "rocher"); for (const m of E.M) cogner(E, f, m.x, m.z, 2.9, "bouee"); cogner(E, f, LIGNE.x, LIGNE.z1, 4.2, "bouee"); cogner(E, f, E.chalut.x, E.chalut.z, 6, "chalutier");
  for (const m of E.meduses) if (Math.hypot(m.x - f.x, m.z - f.z) < m.r + 1.4 && f.glace <= 0 && !fini) { f.glace = 1.1; E.evts.push({ t: "meduse", i: f.i }); }
  // le bord du plan d'eau : le bateau est ramené en douceur
  const dehors = Math.abs(f.x) > CHAMP.x || f.z < CHAMP.z0 || f.z > CHAMP.z1; if (dehors) { f.x = borne(f.x, -CHAMP.x, CHAMP.x); f.z = borne(f.z, CHAMP.z0, CHAMP.z1); f.v *= 1 - DT * 2; const vers = Math.atan2(-f.z - 20, -f.x); f.cap = tour(f.cap + borne(tour(vers - f.cap), -1, 1) * 2.4 * DT); if (!f.hors) E.evts.push({ t: "bord", i: f.i }); } f.hors = dehors;
  if (!fini) passer(E, f, x0, z0);
}
function cogner(E, f, x, z, r, quoi) { const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz); if (d >= r || !d) return; f.x = x + dx / d * r; f.z = z + dz / d * r; const face = Math.max(0, -(Math.cos(f.cap) * dx + Math.sin(f.cap) * dz) / d); if (face > 0.25) { f.v *= 1 - 0.55 * face; f.cap = tour(f.cap + borne(tour(Math.atan2(dz, dx) - f.cap), -1, 1) * 0.12); } if (f.choc <= 0) { f.choc = 0.7; E.evts.push({ t: "cogne", i: f.i, quoi }); } }
/** Coupe-t-on la demi-droite de la bouée attendue ? */
function passer(E, f, x0, z0) {
  const m = E.M[f.idx], nx = -m.oz, nz = m.ox, a = (x0 - m.x) * nx + (z0 - m.z) * nz, b = (f.x - m.x) * nx + (f.z - m.z) * nz; if (a * b > 0 || a === b) return; const sens = Math.sign(m.tx * nx + m.tz * nz) || 1; if ((b - a) * sens <= 0) return;
  const k = a / (a - b), o = (x0 + (f.x - x0) * k - m.x) * m.ox + (z0 + (f.z - z0) * k - m.z) * m.oz; if (o < 0 || o > (m.ligne ? LIGNE.z1 - LIGNE.z0 + 6 : 60)) return;
  f.fait++; f.idx = (f.idx + 1) % E.M.length; if (!m.ligne) { f.jauge = Math.min(1, f.jauge + 0.22); E.evts.push({ t: "bouee", i: f.i, serre: o < 9 }); if (o < 9) f.jauge = Math.min(1, f.jauge + 0.15); return; }
  f.tour++; if (f.tour >= E.tours) { f.fin = E.t; E.arrives++; f.place = E.arrives; E.evts.push({ t: "arrive", i: f.i, place: E.arrives }); } else if (f.tour > 0) E.evts.push({ t: "tour", i: f.i, tour: f.tour + 1, dernier: f.tour === E.tours - 1 });
}
/* ---------- robots ---------- */
export function piloter(E, i) {
  const f = E.F[i], N = [{ v: 0.8, vue: 9 }, { v: 0.9, vue: 12 }, { v: 0.985, vue: 14 }][E.niveau] || { v: 0.9, vue: 12 }, e = { x: 0, a: 0, b: 0 }, R = E.R, n = R.length;
  if (f.k == null || !(f.k >= 0)) { let m = 1e9; R.forEach((r, k) => { const d = Math.hypot(r[0] - f.x, r[1] - f.z); if (d < m) { m = d; f.k = k; } }); } // où suis-je sur la route idéale ?
  for (let c = 0, m = Math.hypot(R[f.k][0] - f.x, R[f.k][1] - f.z); c < 30; c++) { const k = (f.k + 1) % n, d = Math.hypot(R[k][0] - f.x, R[k][1] - f.z); if (d > m + 0.4) break; m = Math.min(m, d); f.k = k; }
  const m = E.M[f.idx], dm = reste(E, f); let r = R[(f.k + N.vue) % n], tx = r[0] + Math.sin(i * 2.1 + E.t * 0.1) * 2, tz = r[1] + Math.cos(i * 2.1) * 2; const ici = R[f.k], nb = E.M.length, tl = Math.hypot(m.tx, m.tz) || 1, passe = ((f.x - m.x) * m.tx + (f.z - m.z) * m.tz) / tl; // passe > 0 : la bouée est derrière lui
  if (Math.hypot(ici[0] - f.x, ici[1] - f.z) > 24 || !(f.idx === (ici[2] + 1) % nb || (f.idx === ici[2] && passe < 6))) { const o = m.ligne ? 16 : 9, recul = passe > -3 && f.idx === ici[2] ? -16 : 2; tx = m.x + m.ox * o + m.tx / tl * recul; tz = m.z + m.oz * o + m.tz / tl * recul; if (dm < 26 && passe < -3) f.k = (R.findIndex((q) => q[2] === f.idx) + R.length - 14) % R.length; }
  let cap = Math.atan2(tz - f.z, tx - f.x); const ux = Math.cos(f.cap), uz = Math.sin(f.cap);
  for (const o of [...E.rochers, ...E.meduses.map((q) => ({ x: q.x, z: q.z, r: 0.2 })), { x: E.chalut.x, z: E.chalut.z, r: 5 }, ...E.F.filter((q) => q !== f && q.v < f.v)]) { const dx = o.x - f.x, dz = o.z - f.z, av = dx * ux + dz * uz, co = dx * -uz + dz * ux, g = (o.r || 1.2) + 3.4; if (av > 0 && av < 17 && Math.abs(co) < g) cap += (co > 0 ? -1 : 1) * (1 - Math.abs(co) / g) * (1.1 - av / 22); }
  e.x = borne(tour(cap - f.cap) * 2.2, -1, 1); const avance = Math.min(...E.humains.filter((k) => k < E.n && k !== i).map((k) => E.F[k].fait * 100 - reste(E, E.F[k])).concat([1e9])) - (f.fait * 100 - dm); e.allure = N.v + f.talent * 0.05 + (avance < -120 && avance > -1e8 ? -0.07 : avance > 120 && avance < 1e8 ? 0.05 : 0);
  if (f.jauge > 0.75 + f.talent * 0.2 && Math.abs(e.x) < 0.3 && alea(E) < 0.02) e.a = 1; if (f.recharge <= 0 && alea(E) < 0.0011 * (1 + E.niveau) && E.F.some((q) => q !== f && q.rang < f.rang && Math.hypot(q.x - f.x, q.z - f.z) < 14)) e.b = 1; return e;
}
export const temps = (t) => Math.floor(t / 60) + " min " + String(Math.floor(t % 60)).padStart(2, "0") + " s";
export const GAINS = [10, 8, 6, 5, 4, 3, 2, 1];
export const resultat = (E) => E.F.slice().sort((a, b) => a.rang - b.rang).map((f, k) => ({ i: f.i, points: GAINS[k] || 1, note: f.fin != null ? temps(f.fin) : "encore en mer" }));
/** Qui a sa propre image à l'écran : les humains ; sans humain, on suit le premier robot. */
export const barreurs = (J) => { const h = J.map((j, i) => (j.type === "bot" ? -1 : i)).filter((i) => i >= 0); return h.length ? h.slice(0, 8) : Array.from({ length: Math.min(J.length, globalThis.AIR_ECRANS || 1) }, (_, i) => i); /* AIR_ECRANS : essais d'écran partagé */ };
