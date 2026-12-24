/* La pêche au trémail — règles et robots. Sans DOM, testé par node --test tremail/tests/regles.test.js.
   À marée basse, chacun garde son morceau de filet. Les mêmes poissons arrivent du large devant tout le monde, au même instant :
   taper quand le poisson touche le filet le bloque ; un gros demande plusieurs tapes ; il faut laisser passer les petits, les crabes et le phoque.
   Entre deux marées, la relève : taper le plus vite possible pour remonter son filet.
   Un appui est daté : avancer(E, entrees, tapes) où tapes = [{ i, retard }] (secondes écoulées depuis que le doigt a touché l'écran). */
import { ESPECES } from "../commun/plein-air/especes.js";
export const DT = 1 / 60, PARFAIT = 0.08, BIEN = 0.16, JUSTE = 0.25, GRACE = 0.2, BESOIN = 26, RELEVE = 9, POSE = 2.6;
export const VALEUR = { maquereau: [10, 1], sole: [10, 1], dorade: [15, 1], bar: [25, 2], lieu: [25, 2], turbot: [40, 3], raie: [50, 4] }, PIEGES = ["petit", "crabe", "phoque"];
export const bon = (id) => id in VALEUR, tapesPour = (id) => (VALEUR[id] || [0, 1])[1], multiplie = (serie) => (serie >= 12 ? 3 : serie >= 5 ? 2 : 1), PASSAGE = [2.3, 2, 1.75];
const al = (E) => { E.graine = (E.graine + 0x6d2b79f5) >>> 0; let t = E.graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tirer = (E, L) => { let q = al(E) * L.reduce((a, b) => a + b[1], 0); for (const [k, p] of L) { q -= p; if (q <= 0) return k; } return L[0][0]; };
/** Les arrivées d'une marée : [{ t, id, kg, dx }], sur une pulsation qui accélère. */
export function semer(E, m) {
  const k = Math.min(2, m), pas = [0.74, 0.62, 0.53][k], fin = 34 + k * 3, L = []; let t = PASSAGE[k] + 0.4, avant = null;
  while (t < fin) {
    const piege = L.length > 2 && avant !== "phoque" && (al(E) < [0.17, 0.24, 0.29][k] || (L.length === 9 && !L.some((s) => !bon(s.id)))), id = L.length === 5 && m === 0 ? "bar" : piege ? tirer(E, [["petit", 5], ["crabe", 3], ["phoque", m ? 2 : 1]]) : tirer(E, [["maquereau", 5], ["sole", 3], ["dorade", 4], ["bar", 1.6 + k * 0.5], ["lieu", 1 + k * 0.4], ["turbot", 0.5 + k * 0.3], ["raie", 0.3 + k * 0.3]]), p = ESPECES[id].poids;
    L.push({ t, id, kg: Math.round((p[0] + (p[1] - p[0]) * al(E)) * 10) / 10, dx: (al(E) - 0.5) * 0.44 }); avant = id; const n = tapesPour(id); t += pas * (n > 1 ? 1 + n : al(E) < 0.2 ? 2 : k && al(E) < 0.14 ? 0.75 : 1);
  }
  return L;
}
export function creer(n, { marees = 3, niveau = 1, graine = 1 } = {}, memo = null) {
  const E = { n, marees: +marees, niveau, graine: graine >>> 0, evts: [], fini: false, m: 0, phase: "pose", t: 0, suite: [], hauts: 0, double: false };
  E.F = Array.from({ length: n }, (_, i) => ({ i, points: 0, kg: 0, prises: 0, serie: 0, belle: 0, parfaits: 0, coups: 0 })); if (memo) { E.m = memo.m; E.F.forEach((f, i) => Object.assign(f, memo.F[i])); } poser(E); return E;
}
export const memo = (E) => ({ m: E.phase === "releve" ? E.m + 1 : E.m, F: E.F.map(({ points, kg, prises, belle, parfaits }) => ({ points, kg, prises, belle, parfaits })) });
function poser(E) { E.phase = "pose"; E.t = 0; E.double = false; E.suite = semer(E, E.m); E.fin = E.suite[E.suite.length - 1].t + 2.6; for (const f of E.F) Object.assign(f, { fait: {}, filet: [], lutte: null, trou: 0, bloque: 0, leve: 0, haut: 0, serie: 0, plan: {}, touche: 0 }); }

export function avancer(E, entrees, tapes = []) {
  E.evts.length = 0; if (E.fini) return; E.t += DT;
  if (E.phase === "pose") { if (E.t >= POSE) { E.phase = "maree"; E.t = 0; E.evts.push({ t: "maree", m: E.m }); } return; }
  for (const f of E.F) { f.trou = Math.max(0, f.trou - DT); f.bloque = Math.max(0, f.bloque - DT); f.touche = Math.max(0, f.touche - DT); if (entrees[f.i] && entrees[f.i].a) taper(E, f, E.t); } for (const x of tapes) if (E.F[x.i]) taper(E, E.F[x.i], E.t - Math.max(0, Math.min(0.35, x.retard || 0)));
  if (E.phase === "maree") {
    if (!E.double && E.m === E.marees - 1 && E.t > E.fin - 13) { E.double = true; E.evts.push({ t: "double" }); }
    for (const f of E.F) { if (f.lutte && E.t > f.lutte.fin) { E.evts.push({ t: "file", i: f.i, id: f.lutte.s.id }); f.fait[f.lutte.k] = "file"; f.lutte = null; f.serie = 0; }
      E.suite.forEach((s, k) => { if (f.fait[k] || E.t < s.t + JUSTE + GRACE) return; if (bon(s.id)) { f.fait[k] = "passe"; f.serie = 0; E.evts.push({ t: "passe", i: f.i, id: s.id, k }); } else { f.fait[k] = "evite"; f.points += 2; E.evts.push({ t: "evite", i: f.i, id: s.id }); } }); }
    if (E.t > E.fin) { E.phase = "releve"; E.t = 0; E.hauts = 0; E.evts.push({ t: "releve" }); }
  } else if (E.t > RELEVE || (E.hauts === E.n && E.F.every((f) => f.haut && E.t > f.haut + 1.4))) { E.m++; E.evts.push({ t: "bilan", m: E.m }); if (E.m >= E.marees) E.fini = true; else poser(E); }
}
function taper(E, f, t) {
  f.coups++; f.touche = 0.22;
  if (E.phase === "releve") { if (f.haut) return; f.leve = Math.min(1, f.leve + 1 / BESOIN); E.evts.push({ t: "tire", i: f.i }); if (f.leve >= 1) { f.haut = E.t; const g = Math.max(5, 30 - E.hauts * 5); E.hauts++; f.points += g; E.evts.push({ t: "haut", i: f.i, place: E.hauts, gagne: g }); } return; }
  if (E.phase !== "maree") return; if (f.lutte) { f.lutte.reste--; if (f.lutte.reste <= 0) prendre(E, f, f.lutte); else E.evts.push({ t: "tient", i: f.i, reste: f.lutte.reste }); return; } if (f.bloque > 0) return; if (f.trou > 0) { E.evts.push({ t: "troue", i: f.i }); f.bloque = 0.3; return; }
  let k = -1, d = JUSTE; E.suite.forEach((s, j) => { const e = Math.abs(t - s.t); if (!f.fait[j] && e <= d) { d = e; k = j; } });
  if (k < 0) { f.serie = 0; f.bloque = 0.3; E.evts.push({ t: "vide", i: f.i }); return; } const s = E.suite[k];
  if (!bon(s.id)) { f.fait[k] = "piege"; f.serie = 0; f.points = Math.max(0, f.points - (s.id === "phoque" ? 10 : 5)); if (s.id === "phoque") f.trou = 3; else f.bloque = 0.5; E.evts.push({ t: "piege", i: f.i, id: s.id }); return; }
  const note = d <= PARFAIT ? "parfait" : d <= BIEN ? "bien" : "juste", n = tapesPour(s.id), L = { k, s, note, reste: n - 1, fin: E.t + 0.55 + n * 0.3 }; if (n > 1) { f.lutte = L; f.fait[k] = "lutte"; E.evts.push({ t: "bloque", i: f.i, id: s.id, reste: L.reste }); } else prendre(E, f, L);
}
function prendre(E, f, { k, s, note }) {
  f.lutte = null; f.fait[k] = "pris"; f.serie++; f.belle = Math.max(f.belle, f.serie); f.prises++; f.kg = Math.round((f.kg + s.kg) * 10) / 10; if (note === "parfait") f.parfaits++; const x = multiplie(f.serie), g = (VALEUR[s.id][0] + (note === "parfait" ? 5 : note === "bien" ? 2 : 0)) * x * (E.double ? 2 : 1); f.points += g; f.filet.push({ id: s.id, kg: s.kg, dx: s.dx, k }); E.evts.push({ t: "pris", i: f.i, id: s.id, note, gagne: g, serie: f.serie, monte: x > multiplie(f.serie - 1) });
}
/* ---------- robots ---------- */
const N = [{ s: 0.15, oubli: 0.2, piege: 0.36, main: 0.24, bras: 4.6 }, { s: 0.095, oubli: 0.09, piege: 0.15, main: 0.18, bras: 5.8 }, { s: 0.055, oubli: 0.03, piege: 0.05, main: 0.14, bras: 7.2 }];
export function piloter(E, i) {
  const f = E.F[i], n = N[E.niveau] || N[1], non = { a: 0 }, oui = { a: 1 };
  if (E.phase === "releve") return !f.haut && E.t > 0.4 && al(E) < n.bras * DT ? oui : non; if (E.phase !== "maree") return non; if (f.lutte) { if (f.main == null) f.main = E.t + n.main * (0.7 + al(E) * 0.6); if (E.t >= f.main) { f.main = null; return oui; } return non; } f.main = null;
  const k = E.suite.findIndex((s, j) => !f.fait[j] && Math.abs(E.t - s.t) < 0.4); if (k < 0) return non; if (f.plan[k] === undefined) { const s = E.suite[k], p = bon(s.id) ? 1 - n.oubli : n.piege; f.plan[k] = al(E) < p ? s.t + (al(E) + al(E) + al(E) - 1.5) * n.s * 1.5 : null; } if (f.plan[k] != null && E.t >= f.plan[k]) { f.plan[k] = null; return oui; } return non;
}
export const resultat = (E) => E.F.slice().sort((a, b) => b.points - a.points || b.kg - a.kg).map((f) => ({ i: f.i, points: f.points, note: f.prises + " poisson" + (f.prises > 1 ? "s" : "") + ", " + f.kg.toFixed(1).replace(".", ",") + " kg · meilleure série : " + f.belle }));
