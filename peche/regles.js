/* La pêche en Hobie Cat — règles, poissons et robots. Sans DOM, testé par node --test peche/tests/regles.test.js.
   Repère : x vers la droite, z vers la caméra ; la plage est en haut de l'écran (z négatif).
   On vogue au-dessus d'un banc → A lance la ligne → le poisson mord (le téléphone vibre) → A ferre → on garde la tension dans le vert en tenant et en lâchant A. */
import { ESPECES } from "../commun/plein-air/especes.js";
export const DT = 1 / 60, CHAMP = { x: 33, z0: -19, z1: 11.5 }, RAYON = 2.9, VERT = [0.4, 0.8], VITESSE = 8.4;
/** Demi-largeur de mer visible à cette profondeur : l'image est plus étroite près de la caméra. */
export const large = (z) => Math.min(CHAMP.x, 22.5 + (CHAMP.z1 - z) * 0.54);
const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
const al = (E) => { E.graine = (E.graine + 0x6d2b79f5) >>> 0; let t = E.graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* quel banc apparaît : fréquence, taille du banc ; les gros se tiennent au large (en bas de l'écran) */
const BANCS = [["maquereau", 26, 9], ["dorade", 18, 6], ["bar", 18, 5], ["sole", 14, 5], ["lieu", 12, 4], ["turbot", 7, 2], ["raie", 6, 2]];
function semer(E, or) {
  let id = "bar", nb = 9; if (!or) { let q = al(E) * BANCS.reduce((a, b) => a + b[1], 0); for (const [k, p, n] of BANCS) { q -= p; if (q <= 0) { id = k; nb = n; break; } } }
  let x = 0, z = 0; for (let k = 0; k < 60; k++) { z = CHAMP.z0 + 4 + al(E) * (CHAMP.z1 - CHAMP.z0 - 8); x = (al(E) * 2 - 1) * (large(z) - 4); if (E.bancs.every((b) => Math.hypot(b.x - x, b.z - z) > 11) && E.rochers.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 5)) break; }
  const c = al(E) * 6.28; return { n: E.nb++, id, or: !!or, nb: Math.max(nb, Math.ceil(nb * (0.6 + E.F.length * 0.12))), x, z, cap: c, r: or ? 4.4 : 3.3, vie: or ? 24 : 26 + al(E) * 16, age: 0 };
}
export function creer(n, { duree = 180, niveau = 1, graine = 1 } = {}, memo = null) {
  const E = { n, duree: +duree, niveau, graine: graine >>> 0, t: 0, evts: [], fini: false, bancs: [], nb: 1, record: null, or: 0, rochers: [{ x: -21, z: -7, r: 2.6 }, { x: 13, z: 5, r: 2.2 }, { x: 25, z: -11, r: 1.9 }] };
  E.F = Array.from({ length: n }, (_, i) => ({ i, x: (i - (n - 1) / 2) * 6, z: 11 - (i % 2) * 5, vx: 0, vz: 0, cap: -Math.PI / 2, etat: "vogue", te: 0, elan: 0, choc: 0, kg: 0, prises: 0, gros: null, casse: 0, talent: al(E) }));
  for (let k = 0; k < nbBancs(n); k++) { const b = semer(E); b.age = 1; E.bancs.push(b); } if (memo) { E.t = memo.t; E.record = memo.record; E.or = memo.or; E.F.forEach((f, i) => Object.assign(f, memo.F[i])); } return E;
}
const nbBancs = (n) => 4 + Math.floor(n / 3);
export const memo = (E) => ({ t: E.t, record: E.record, or: E.or, F: E.F.map(({ x, z, kg, prises, gros }) => ({ x, z, kg, prises, gros })) });
export const bancSous = (E, f) => E.bancs.find((b) => b.age > 0.4 && b.nb > 0 && Math.hypot(b.x - f.x, b.z - f.z) < b.r + 1.2) || null;
const passe = (f, etat) => { f.etat = etat; f.te = 0; };

export function avancer(E, entrees) {
  E.evts.length = 0; if (E.fini) return; E.t += DT; const fin = E.t >= E.duree;
  if (!E.or && E.t > E.duree * 0.55) { E.or = 1; const b = semer(E, true); E.bancs.push(b); E.evts.push({ t: "or", x: b.x, z: b.z }); }
  for (const b of E.bancs) { b.age += DT; b.cap += Math.sin(b.age * 0.7 + b.n) * 0.4 * DT; b.x += Math.cos(b.cap) * 0.55 * DT; b.z += Math.sin(b.cap) * 0.55 * DT; if (Math.abs(b.x) > large(b.z) - 2 || b.z < CHAMP.z0 + 2 || b.z > CHAMP.z1 - 2) b.cap += Math.PI * DT * 2; b.z = borne(b.z, CHAMP.z0 + 1.5, CHAMP.z1 - 1.5); b.x = borne(b.x, 1 - large(b.z), large(b.z) - 1); }
  const occupe = (b) => E.F.some((f) => f.banc === b.n && f.etat !== "vogue"); for (let i = E.bancs.length - 1; i >= 0; i--) { const b = E.bancs[i]; if ((b.nb <= 0 || b.age > b.vie) && !occupe(b)) { E.evts.push({ t: "parti", n: b.n }); E.bancs.splice(i, 1); } } while (!fin && E.bancs.filter((b) => !b.or).length < nbBancs(E.n)) E.bancs.push(semer(E));
  for (const f of E.F) pecher(E, f, entrees[f.i] || {}, fin);
  for (let a = 0; a < E.n; a++) for (let b = a + 1; b < E.n; b++) { const p = E.F[a], q = E.F[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, m = RAYON * 1.7 - d; if (m > 0) { const lp = p.etat === "vogue" ? 1 : 0.25, lq = q.etat === "vogue" ? 1 : 0.25, s = m / (lp + lq); p.x -= dx / d * s * lp; p.z -= dz / d * s * lp; q.x += dx / d * s * lq; q.z += dz / d * s * lq; if (p.choc <= 0 && q.choc <= 0) E.evts.push({ t: "choc", i: a, vers: b }); p.choc = q.choc = 0.6; } }
  if (fin && (E.t > E.duree + 9 || E.F.every((f) => f.etat !== "combat"))) E.fini = true;
}
function pecher(E, f, e, fin) {
  f.te += DT; f.choc = Math.max(0, f.choc - DT); f.elan = Math.max(0, f.elan - DT); const vogue = f.etat === "vogue" || f.etat === "rate"; let vx = 0, vz = 0;
  if (vogue && !fin) { const s = Math.min(1, Math.hypot(e.x || 0, e.z || 0)); if (e.b && f.elan <= 0) { f.elan = 4; E.evts.push({ t: "elan", i: f.i }); } const k = VITESSE * (f.elan > 3.2 ? 1.9 : 1) * (f.etat === "rate" ? 0.5 : 1); vx = (e.x || 0) * k; vz = (e.z || 0) * k; if (s > 0.15) { let d = Math.atan2(e.z, e.x) - f.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); f.cap += d * (1 - Math.exp(-DT * 6)); } }
  const a = 1 - Math.exp(-DT * (vogue ? 3.2 : 4)); f.vx += (vx - f.vx) * a; f.vz += (vz - f.vz) * a; f.z = borne(f.z + f.vz * DT, CHAMP.z0, CHAMP.z1); f.x = borne(f.x + f.vx * DT, -large(f.z), large(f.z)); for (const o of E.rochers) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || 1, m = o.r + 2 - d; if (m > 0) { f.x += dx / d * m; f.z += dz / d * m; } }
  const B = E.bancs.find((b) => b.n === f.banc);
  switch (f.etat) {
    case "rate": if (f.te > 0.9) passe(f, "vogue"); break;
    case "vogue": { if (!e.a || fin) break; const b = bancSous(E, f); if (!b) { E.evts.push({ t: "vide", i: f.i }); passe(f, "rate"); f.te = 0.4; break; } f.banc = b.n; f.touche = 0.9 + al(E) * 1.9; passe(f, "attend"); E.evts.push({ t: "lance", i: f.i }); break; }
    case "attend": // trop pressé : le poisson s'enfuit
      if (e.b || fin) { passe(f, "vogue"); break; } if (e.a && f.te > 0.25) { E.evts.push({ t: "tot", i: f.i }); passe(f, "rate"); break; } if (!B || B.nb <= 0) { passe(f, "vogue"); E.evts.push({ t: "plus", i: f.i }); break; }
      if (f.te >= f.touche) { passe(f, "touche"); E.evts.push({ t: "touche", i: f.i }); } break;
    case "touche": if (e.a) { mordre(E, f, B); } else if (f.te > 0.85) { E.evts.push({ t: "file", i: f.i }); passe(f, "rate"); } break;
    case "combat": lutter(E, f, e); break;
  }
}
function mordre(E, f, B) {
  const r = al(E); let id = B ? B.id : "maquereau"; if (r < 0.045) id = "botte"; else if (r < 0.058) id = "coffre"; const S = ESPECES[id], u = al(E), kg = S.poids[0] + (S.poids[1] - S.poids[0]) * (B && B.or ? 0.45 + 0.55 * u : u * u * 0.75 + u * 0.25);
  if (B) B.nb--; const parfait = f.te <= 0.32; f.poisson = { id, kg: Math.round(kg * 10) / 10 || 0.1 }; f.tension = 0.55; f.pris = parfait ? 0.3 : 0.08; f.dur = Math.min(6.2, 1.7 + kg * 0.62); f.force = Math.min(1, 0.35 + kg * 0.09); f.sens = al(E) < 0.5 ? -1 : 1; f.tour = 1; f.dehors = 0; passe(f, "combat"); E.evts.push({ t: "ferre", i: f.i, parfait, gros: kg > 3 });
}
function lutter(E, f, e) {
  if (e.b) { E.evts.push({ t: "lache", i: f.i }); return passe(f, "rate"); }
  f.tour -= DT; if (f.tour <= 0) { f.sens = -f.sens; f.tour = 0.9 + al(E) * 1.3; f.saccade = 0.25 + al(E) * 0.2; } f.saccade = Math.max(0, (f.saccade || 0) - DT);
  const oppose = -(e.x || 0) * f.sens; f.tension = f.tension + ((e.ta ? 0.72 + 0.2 * f.force : -0.62) + (f.saccade > 0 ? 0.75 * f.force : 0) - 0.12 * Math.max(0, oppose) + 0.25 * Math.max(0, -oppose)) * DT; f.tension = borne(f.tension, 0, 1.04);
  const bon = f.tension > VERT[0] && f.tension < VERT[1]; f.pris += DT / f.dur * (bon ? 1 + 0.45 * Math.max(0, oppose) : f.tension >= VERT[1] ? 0.45 : -0.12); f.pris = Math.max(0, f.pris); f.bon = bon; f.oppose = oppose;
  f.dehors = f.tension >= 1 || f.tension <= 0.02 ? f.dehors + DT : Math.max(0, f.dehors - DT * 2); if (f.dehors > 0.55) { const casse = f.tension >= 1; f.casse++; E.evts.push({ t: casse ? "casse" : "decroche", i: f.i }); return passe(f, "rate"); }
  if (f.pris >= 1) { const p = f.poisson; f.kg = Math.round((f.kg + p.kg) * 10) / 10; f.prises++; if (!ESPECES[p.id].objet && (!f.gros || p.kg > f.gros.kg)) f.gros = p; const rec = !ESPECES[p.id].objet && (!E.record || p.kg > E.record.kg); if (rec) E.record = { ...p, i: f.i }; E.evts.push({ t: "prise", i: f.i, ...p, record: rec }); passe(f, "vogue"); }
}
/* ---------- robots ---------- */
const N = [{ r: 0.5, bruit: 0.26, oubli: 0.2, pause: 2.2, allure: 0.68 }, { r: 0.36, bruit: 0.12, oubli: 0.08, pause: 0.9, allure: 0.85 }, { r: 0.25, bruit: 0.05, oubli: 0.03, pause: 0.2, allure: 1 }];
export function piloter(E, i) {
  const f = E.F[i], n = N[E.niveau] || N[1], e = { x: 0, z: 0, a: 0, b: 0, ta: false }, moy = (b) => { const s = ESPECES[b.id].poids; return (s[0] * 2 + s[1]) / 3; };
  if (f.etat === "vogue" || f.etat === "rate") {
    f.reflexe = null; let c = E.bancs.find((b) => b.n === f.but && b.nb > 0); if (!c || al(E) < 0.004) { let m = -1e9; for (const b of E.bancs) { if (b.nb <= 0) continue; const s = moy(b) * (0.5 + f.talent) + (b.or ? 6 : 0) - Math.hypot(b.x - f.x, b.z - f.z) * 0.14 - E.F.filter((q) => q !== f && (q.but === b.n || q.banc === b.n)).length * 1.3; if (s > m) { m = s; c = b; } } f.but = c ? c.n : null; } if (!c) return e;
    const a = i * 2.4, dx = c.x + Math.cos(a) * 2.2 - f.x, dz = c.z + Math.sin(a) * 2.2 - f.z, d = Math.hypot(dx, dz); let x = dx / (d || 1), z = dz / (d || 1); for (const o of E.rochers) { const ox = o.x - f.x, oz = o.z - f.z, l = Math.hypot(ox, oz); if (l < o.r + 6 && ox * x + oz * z > 0) { const s = Math.sign(ox * z - oz * x) || 1; x += -oz / l * s * -0.9; z += ox / l * s * -0.9; } } const q = Math.min(1, d / 3) * n.allure; if (d > 1.1) { e.x = x * q; e.z = z * q; } else if (f.etat === "vogue" && f.te > n.pause) e.a = 1; if (d > 14 && f.elan <= 0 && al(E) < 0.02) e.b = 1; return e;
  }
  if (f.etat === "touche") { if (f.reflexe == null) f.reflexe = al(E) < n.oubli ? 9 : n.r * (0.7 + al(E) * 0.8); if (f.te >= f.reflexe) e.a = 1; return e; }
  if (f.etat === "combat") { f.reflexe = null; f.cible = f.cible == null || al(E) < 0.03 ? 0.6 + (al(E) - 0.5) * n.bruit * 3.2 : f.cible; e.ta = f.tient = f.tension < f.cible - 0.05 ? true : f.tension > f.cible + 0.05 ? false : !!f.tient; e.x = al(E) < 0.98 ? (f.cote ??= 0) : (f.cote = al(E) < 0.3 + E.niveau * 0.25 ? -f.sens : 0); }
  return e;
}
export const resultat = (E) => E.F.slice().sort((a, b) => b.kg - a.kg || b.prises - a.prises).map((f) => ({ i: f.i, points: Math.round(f.kg * 10), note: (Math.round(f.kg * 10) / 10).toFixed(1).replace(".", ",") + " kg" + (f.gros ? " · plus belle prise : " + ESPECES[f.gros.id].un.replace(/^une? /, "") + " de " + f.gros.kg.toFixed(1).replace(".", ",") + " kg" : "") }));
