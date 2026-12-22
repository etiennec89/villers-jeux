/* Les Jeux de la plage — les huit épreuves, simulées à pas fixe (60 Hz), sans DOM, sans rendu : testable sous Node.
   creer(id, { n, graine, vite }) → état E (objet simple)     avancer(E, entrees) : un pas
   entrees[i] = { x, z, a } : stick -1..1 (x à droite, z vers le spectateur), a = appui NOUVEAU pendant ce pas
   piloter(E, i) → l'entrée qu'un robot donnerait            resultat(E) → [{ rang, note, equipe?, pour?, contre? }]
   E.evts = ce qui vient de se passer (sons, vibrations, effets) ; E.fini = l'épreuve est terminée.
   Repère : le spectateur est vers +z ; y en haut ; 1 unité = 1 mètre. Même graine + mêmes entrées = même épreuve. */
import { EPREUVE, rangs } from "./regles.js";
export const DT = 1 / 60, R = 0.45;
const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, floor, ceil } = Math;
const borne = (v, a, b) => (v < a ? a : v > b ? b : v), tour = (a) => atan2(sin(a), cos(a));
const NEUTRE = { x: 0, z: 0, a: 0 };
export function alea(E) { E.graine = (E.graine + 0x6d2b79f5) | 0; let t = Math.imul(E.graine ^ (E.graine >>> 15), 1 | E.graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const entre = (E, a, b) => a + (b - a) * alea(E);
const evt = (E, t, o) => E.evts.push({ t, ...o });
const F1 = (v) => v.toFixed(1).replace(".", ",");
const pl = (n, mot) => n + " " + mot + (abs(n) >= 2 ? "s" : "");

/* ================= courir, plonger, se bousculer ================= */
function cercle(E, r0, rz) { E.F.forEach((f, i) => { const a = (i / E.n) * PI * 2 + 0.4; f.x = cos(a) * r0; f.z = sin(a) * (rz || r0); f.dir = a + PI; }); }
function courir(f, e, v, plonge) {
  if (f.repos > 0) f.repos -= DT;
  if (f.ko > 0) { f.ko -= DT; f.vx *= 0.93; f.vz *= 0.93; }
  else if (f.dash > 0) { f.dash -= DT; if (f.dash <= 0) { f.vx *= 0.45; f.vz *= 0.45; } }
  else {
    const k = min(1, 11 * DT); f.vx += (e.x * v - f.vx) * k; f.vz += (e.z * v - f.vz) * k;
    const n = hypot(e.x, e.z); if (n > 0.15) f.dir += tour(atan2(e.z, e.x) - f.dir) * min(1, 14 * DT);
    if (plonge && e.a && f.repos <= 0) { const d = n > 0.2 ? atan2(e.z, e.x) : f.dir; f.dir = d; f.vx = cos(d) * plonge; f.vz = sin(d) * plonge; f.dash = 0.2; f.repos = 0.85; f.elan = 0; }
  }
  f.x += f.vx * DT; f.z += f.vz * DT; const s = hypot(f.vx, f.vz); f.m = f.ko > 0 ? 0 : min(1, s / v); f.ph += s * DT * 2.5;
}
/* corps qui ne se traversent pas ; un plongeon qui touche quelqu'un le pousse.
   L'ordre des paires tourne à chaque pas : dans une foule serrée, le premier traité est toujours éjecté, et les téléphones passent avant les robots. */
function ecarter(E, actif, force) {
  const F = E.F, n = E.n, d0 = (E.tic = (E.tic || 0) + 1) % n;
  for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) {
    const i = (d0 + u) % n, j = (d0 + v) % n, a = F[i], b = F[j]; if (!actif(a) || !actif(b)) continue;
    let dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz); if (d >= R * 2) continue; if (d < 1e-4) { dx = 0.01 * (i - j); dz = 0.01; d = hypot(dx, dz); }
    dx /= d; dz /= d; const p = (R * 2 - d) / 2; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p;
    if (!force) continue;
    const pa = a.dash > 0, pb = b.dash > 0; if (!pa && !pb) continue;
    if (pa) { b.vx = dx * force; b.vz = dz * force; b.ko = 0.34; b.dash = 0; } if (pb) { a.vx = -dx * force; a.vz = -dz * force; a.ko = 0.34; a.dash = 0; }
    if (pa && !pb) { a.dash = 0; a.vx *= -0.15; a.vz *= -0.15; } if (pb && !pa) { b.dash = 0; b.vx *= -0.15; b.vz *= -0.15; }
    evt(E, "choc", { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, i: pa ? i : j, vers: pa ? j : i, deux: pa && pb });
  }
}
const cadre = (f, X, Z) => { f.x = borne(f.x, -X, X); f.z = borne(f.z, -Z, Z); };
/* un robot vise un point ; il se trompe un peu, pour rester battable */
function aller(f, x, z, v = 1) { const dx = x - f.x, dz = z - f.z, d = hypot(dx, dz); const k = d < 0.25 ? 0 : min(1, d / 0.8) * v; return { x: d ? (dx / d) * k : 0, z: d ? (dz / d) * k : 0, a: 0 }; }
const plusPres = (L, f, ok = () => true) => { let m = null, dm = 1e9; for (const o of L) { if (!ok(o)) continue; const d = hypot(o.x - f.x, o.z - f.z); if (d < dm) { dm = d; m = o; } } return m; };

/* ================= 1. La marée monte ================= */
export function hauteurBanc(bancs, x, z) { let h = -0.9; for (const b of bancs) { const d = hypot(x - b.x, z - b.z) / b.r, v = b.h * (1 - d * d); if (v > h) h = v; } return h; }
export const EAU_MAX = 1.7;
const maree = {
  creer(E) {
    const k = 0.8 + E.n * 0.016; E.k = k; E.X = 14 * k; E.Z = 7.4 * k; E.niveau = -0.1; E.balles = [];
    const S = [[0, 0, 6.2], [-9, -2.6, 4.6], [9, -2.4, 4.6], [-5.6, 4.2, 4.2], [6, 4.2, 4.2]], haut = floor(alea(E) * S.length);
    E.bancs = S.map(([x, z, r], i) => ({ x: x * k, z: z * k, r: r * k * (i === haut ? 1.05 : 1), h: i === haut ? 1.25 : entre(E, 0.5, 0.85) }));
    cercle(E, 4.6 * k, 3.4 * k); E.F.forEach((f) => { f.eau = 0; f.ang = 0; f.sorti = null; }); E.fin = null;
  },
  pas(E, en) {
    { const u = min(1.12, E.t / E.duree); E.niveau = -0.1 + 1.36 * (u < 1 ? 0.55 * u + 0.45 * sqrt(u) : 1 + (u - 1) * 4); } const N = E.niveau;
    E.F.forEach((f, i) => {
      const e = en[i];
      if (f.out) { // tombé à l'eau : il fait le tour en bouée et lance des ballons
        const a = f.ang; f.ang += (-sin(a) * e.x + cos(a) * e.z) * 0.85 * DT; f.x = cos(f.ang) * E.X * 1.04; f.z = sin(f.ang) * E.Z * 1.12; f.y = N - 0.5; f.m = 0; f.repos = max(0, f.repos - DT); f.dir = f.ang + PI;
        if (e.a && f.repos <= 0) { const c = plusPres(E.F, f, (o) => !o.out); if (c) { const d = hypot(c.x - f.x, c.z - f.z) || 1; f.repos = 2.4; f.elan = 0; E.balles.push({ i, x: f.x, z: f.z, y: N + 1, vx: ((c.x - f.x) / d) * 10, vz: ((c.z - f.z) / d) * 10, t: 0 }); evt(E, "ballon", { i }); } }
        return;
      }
      const h = hauteurBanc(E.bancs, f.x, f.z), prof = N - h, mouille = prof > 0.2;
      courir(f, e, mouille ? 2.7 : 5.2, 11); cadre(f, E.X, E.Z); f.y = max(h, N - 0.6);
      f.mouille = mouille; f.eau = mouille ? f.eau + DT : max(0, f.eau - DT * 0.25);
      if (f.eau >= EAU_MAX) { f.out = true; f.sorti = E.t; f.ang = atan2(f.z / E.Z, f.x / E.X); f.repos = 1.5; f.ko = 0; evt(E, "plouf", { i, x: f.x, z: f.z }); }
    });
    ecarter(E, (f) => !f.out, 11);
    E.balles = E.balles.filter((b) => { b.x += b.vx * DT; b.z += b.vz * DT; b.t += DT; b.y = max(hauteurBanc(E.bancs, b.x, b.z), N) + 0.5 + abs(sin(b.t * 7)) * 0.5;
      for (const f of E.F) if (!f.out && hypot(f.x - b.x, f.z - b.z) < 0.85) { const v = hypot(b.vx, b.vz); f.vx = (b.vx / v) * 6.5; f.vz = (b.vz / v) * 6.5; f.ko = 0.25; f.dash = 0; evt(E, "choc", { x: f.x, z: f.z, i: b.i, vers: E.F.indexOf(f) }); return false; }
      return b.t < 2.6; });
    const secs = E.F.filter((f) => !f.out).length;
    if (E.fin == null && secs <= (E.n > 1 ? 1 : 0)) { E.fin = E.t + 1.6; if (secs) evt(E, "sauve", { i: E.F.findIndex((f) => !f.out) }); }
    if (E.fin != null && E.t >= E.fin) E.fini = true;
  },
  valeur: (E, f) => (f.out ? f.sorti : 1e6), note: (E, f) => (f.out ? floor(f.sorti) + " s au sec" : "le dernier au sec"),
  robot(E, i, f, B) {
    if (f.out) return { x: 0, z: 0, a: alea(E) < 0.012 ? 1 : 0 };
    if (B.t <= 0) { const N = E.niveau, L = E.bancs.filter((b) => b.h > N + 0.12), haut = E.bancs.reduce((a, b) => (a.h > b.h ? a : b)), c = N > B.flair ? haut : plusPres(L, f) || haut; B.t = entre(E, 0.25, 0.7); const r = c.r * sqrt(max(0.02, 1 - N / c.h)) * 0.55, a = alea(E) * 7; B.x = c.x + cos(a) * r; B.z = c.z + sin(a) * r; }
    const o = aller(f, B.x, B.z, 0.9), c = plusPres(E.F, f, (g) => g !== f && !g.out);
    if (c && f.repos <= 0 && hypot(c.x - f.x, c.z - f.z) < 1.7 && alea(E) < 0.05) { const d = hypot(c.x - f.x, c.z - f.z) || 1; return { x: (c.x - f.x) / d, z: (c.z - f.z) / d, a: 1 }; }
    return o;
  }
};

/* ================= 2. Course en sac ================= */
export const SAC = { L: 34, T: 0.55, avant: 0.17, apres: 0.2, z0: 15 };
const sac = {
  creer(E) { const e = min(1.9, 26 / E.n); E.esp = e; E.X = max(6, (E.n * e) / 2); E.F.forEach((f, i) => { f.x = (i - (E.n - 1) / 2) * e; f.z = SAC.z0; f.dir = -PI / 2; f.p = 0; f.air = -1; f.sol = 9; f.combo = 0; f.rate = false; f.file = false; f.fin = null; f.d = 0; }); E.premier = null; },
  pas(E, en) {
    const tete = max(...E.F.map((f) => f.p));
    E.F.forEach((f, i) => {
      const e = en[i]; if (f.fin != null) { f.y = 0; f.z += (SAC.z0 - SAC.L - 1.2 - f.z) * 0.06; return; }
      if (f.air >= 0) {
        f.air += DT; const r = SAC.T - f.air; f.p += (f.d / SAC.T) * DT; f.y = sin(min(1, f.air / SAC.T) * PI) * (0.35 + f.d * 0.22);
        if (e.a) { if (r <= SAC.avant) f.file = true; else if (f.air > 0.12) f.rate = true; }
        if (f.air >= SAC.T) { f.air = -1; f.y = 0; f.sol = 0; if (f.rate) { f.rate = f.file = false; f.combo = 0; f.ko = 0.95; evt(E, "chute", { i, x: f.x, z: f.z }); } else if (f.file) saute(true); }
      } else { f.sol += DT; if (f.ko > 0) f.ko -= DT; else if (e.a) saute(f.sol <= SAC.apres); }
      function saute(bien) {
        f.file = false; f.combo = bien ? min(5, f.combo + 1) : 0; f.d = (0.9 + 0.08 * f.combo) * (tete - f.p > 6 ? 1.1 : 1); f.air = 0;
        evt(E, "saut", { i, bien, combo: f.combo });
      }
      f.z = SAC.z0 - f.p;
      if (f.p >= SAC.L) { f.fin = E.t; f.p = SAC.L; f.air = -1; f.y = 0; f.ko = 0; if (E.premier == null) E.premier = E.t; evt(E, "arrivee", { i, rang: E.F.filter((g) => g.fin != null).length }); }
    });
    if (E.F.every((f) => f.fin != null) ? E.t > max(...E.F.map((f) => f.fin)) + 1.2 : E.t >= E.duree || (E.premier != null && E.t > E.premier + 14)) E.fini = true;
  },
  valeur: (E, f) => (f.fin != null ? 1e5 - f.fin : f.p), note: (E, f) => (f.fin != null ? F1(f.fin) + " s" : floor((f.p / SAC.L) * 100) + " % du chemin"),
  robot(E, i, f, B) { if (f.air < 0 && f.ko <= 0) { if (B.k !== 1) { B.k = 1; B.t = alea(E) < B.adresse ? entre(E, 0.02, 0.14) : entre(E, 0.22, 0.42); } if (B.t <= 0) return { x: 0, z: 0, a: 1 }; } else { B.k = 0; if (f.air > 0.2 && f.air < 0.22 && alea(E) < 0.06) return { x: 0, z: 0, a: 1 }; } return NEUTRE; }
};

/* ================= 3. Gare à la mouette ================= */
const coquillages = {
  creer(E) {
    const k = 0.78 + E.n * 0.016; E.X = 12.5 * k; E.Z = 7.6 * k; E.coq = []; E.num = 0; E.semis = 0;
    E.parasols = [[-7.6, -3.4], [7.4, -3.6], [-3.4, 3.8], [4, 3.4]].map(([x, z]) => ({ x: x * k, z: z * k, r: 1.6 }));
    E.mouettes = Array.from({ length: E.n > 8 ? 2 : 1 }, (_, i) => ({ etat: "plane", t: 4 + i * 2, cible: -1, x: 0, y: 7, z: -8, dir: 0, ph: i * 3, prise: 0 }));
    cercle(E, 3.4 * k, 2.6 * k); for (let i = 0; i < 12 + E.n * 1.5; i++) semer(E);
  },
  pas(E, en) {
    E.semis -= DT; if (E.semis <= 0 && E.coq.length < 12 + E.n * 1.5) { E.semis = 0.18; semer(E); }
    E.F.forEach((f, i) => { courir(f, en[i], 5.4, 9.5); cadre(f, E.X, E.Z); f.abri = E.parasols.some((p) => hypot(p.x - f.x, p.z - f.z) < p.r);
      E.coq = E.coq.filter((c) => { if (c.age < 0.25 || hypot(c.x - f.x, c.z - f.z) > 0.8) return true; f.score += c.v; evt(E, "ramasse", { i, x: c.x, z: c.z, v: c.v }); return false; }); });
    E.coq.forEach((c) => { c.age += DT; }); ecarter(E, () => true, 6);
    for (const m of E.mouettes) {
      m.t -= DT; const c = E.F[m.cible];
      if (m.etat === "plane") {
        m.ph += DT * 0.8; suivre(m, cos(m.ph) * E.X * 0.9, 6.5 + sin(m.ph * 2) * 0.5, sin(m.ph) * E.Z * 0.9, 2.2);
        if (m.t <= 0) { const L = E.F.map((f, i) => ({ i, s: f.score })).filter((o) => o.s > 0 && !E.mouettes.some((q) => q.cible === o.i)).sort((a, b) => b.s - a.s).slice(0, 3); if (L.length) { m.cible = L[floor(alea(E) * L.length)].i; m.etat = "vise"; m.t = 1.8; evt(E, "vise", { i: m.cible }); } else m.t = 0.8; }
      } else if (m.etat === "vise") { suivre(m, c.x, 5.2, c.z - 1.5, 3); if (m.t <= 0) { m.etat = "pique"; m.t = 0.5; } }
      else if (m.etat === "pique") { suivre(m, c.x, 1.3, c.z, 9);
        if (m.t <= 0) { m.etat = "remonte"; m.t = 1.1; const v = min(c.score, 3 + floor(c.score * 0.15));
          if (c.abri) evt(E, "abri", { i: m.cible }); else if (v > 0) { c.score -= v; m.prise = 1; for (let q = 0; q < floor(v / 2); q++) semer(E, c); evt(E, "vol", { i: m.cible, v, x: c.x, z: c.z }); } m.cible = -1; } }
      else { suivre(m, m.x + 2, 7, m.z - 2, 2.5); if (m.t <= 0) { m.etat = "plane"; m.prise = 0; m.t = entre(E, 2.2, 4.2) * (E.n > 14 ? 0.6 : 1); } }
    }
    if (E.t >= E.duree) E.fini = true;
  },
  valeur: (E, f) => f.score, note: (E, f) => pl(f.score, "coquillage"),
  robot(E, i, f, B) {
    const vise = E.mouettes.some((m) => m.cible === i && m.etat !== "plane");
    if (vise) { if (B.fuite == null) B.fuite = alea(E) < 0.35 + B.adresse * 0.55; if (B.fuite) { const p = plusPres(E.parasols, f); return f.abri ? aller(f, p.x, p.z, 0.4) : { ...aller(f, p.x, p.z), a: alea(E) < 0.02 ? 1 : 0 }; } } else B.fuite = null;
    if (B.t <= 0 || !E.coq.includes(B.c)) { let m = null, s = -1; for (const c of E.coq) { const v = (c.v * (0.7 + 0.6 * alea(E))) / (1.5 + hypot(c.x - f.x, c.z - f.z)); if (v > s) { s = v; m = c; } } B.c = m; B.t = entre(E, 0.5, 1.2); }
    return B.c ? aller(f, B.c.x, B.c.z, 0.72 + B.adresse * 0.2) : NEUTRE;
  }
};
const suivre = (m, x, y, z, v) => { const k = 1 - Math.exp(-v * DT), dx = x - m.x, dz = z - m.z; if (hypot(dx, dz) > 0.05) m.dir += tour(atan2(dz, dx) - m.dir) * min(1, 5 * DT); m.x += dx * k; m.y += (y - m.y) * k; m.z += dz * k; };
function semer(E, pres) {
  const or = !pres && alea(E) < 0.1; let x, z, k = 0;
  do { x = pres ? borne(pres.x + entre(E, -2, 2), -E.X, E.X) : entre(E, -E.X, E.X); z = pres ? borne(pres.z + entre(E, -2, 2), -E.Z, E.Z) : entre(E, -E.Z, E.Z); } while (++k < 12 && E.parasols.some((p) => hypot(p.x - x, p.z - z) < p.r + 0.6));
  E.coq.push({ id: E.num++, x, z, v: or ? 3 : 1, age: 0, r: alea(E) * 6 });
}

/* ================= 4. La plus haute tour ================= */
export const TOUR = { parfait: 0.22, bon: 0.56, pas: 0.17 };
const chateau = {
  creer(E) {
    const rangees = E.n > 8 ? 2 : 1, c = ceil(E.n / rangees), e = borne(20 / c, 2.5, 3.4); E.esp = e; E.X = max(4.5, (c * e) / 2 + 0.5); E.Z = rangees > 1 ? 3.6 : 1.6;
    E.F.forEach((f, i) => { const r = floor(i / c), k = i % c, m = r ? E.n - c : c; f.x = (k - (m - 1) / 2) * e + (r && m === c ? e / 2 : 0) - 0.55; f.z = rangees > 1 ? (r ? -3.4 : 2.6) : 0.6; f.tx = f.x + 1.15; f.tz = f.z - 0.1; f.dir = 0; f.phi = alea(E) * 6; f.tours = []; f.combo = 0; f.depot = 0; f.dernier = null; });
  },
  pas(E, en) {
    E.F.forEach((f, i) => {
      f.repos = max(0, f.repos - DT); f.depot = max(0, f.depot - DT); f.phi += min(4, 2.2 + f.tours.length * 0.055) * DT; f.off = sin(f.phi);
      if (!en[i].a || f.repos > 0) return;
      const o = f.off, a = abs(o); f.repos = 0.42; f.depot = 0.3;
      if (a <= TOUR.parfait) { f.combo++; const k = f.combo % 3 === 0 ? 2 : 1; for (let q = 0; q < k; q++) f.tours.push({ o: o * 0.25, bien: true }); evt(E, "etage", { i, bien: true, k }); }
      else if (a <= TOUR.bon) { f.combo = 0; f.tours.push({ o: o * 0.3, bien: false }); evt(E, "etage", { i, bien: false, k: 1 }); }
      else { f.combo = 0; f.repos = 0.9; const k = min(2, f.tours.length); f.tours.length -= k; evt(E, "ecroule", { i, x: f.tx, z: f.tz, y: f.tours.length * TOUR.pas }); }
      f.score = f.tours.length;
    });
    if (E.t >= E.duree) E.fini = true;
  },
  valeur: (E, f) => f.score, note: (E, f) => pl(f.score, "étage"),
  robot(E, i, f, B) { if (f.repos > 0) { B.k = 0; return NEUTRE; } if (!B.k) { B.k = 1; B.v = alea(E) < 0.25 + B.adresse * 0.45 ? 0.18 : alea(E) < 0.85 ? 0.5 : 0.8; B.t = entre(E, 0.15, 0.5); } return B.t <= 0 && abs(f.off || 1) < B.v && abs(f.off) > B.v - 0.3 ? { x: 0, z: 0, a: 1 } : NEUTRE; }
};

/* ================= 5. Chars à voile ================= */
export const CHAR = { v: 8.2, tours: 3, porte: 3.3 };
/* vitesse selon l'allure : 1 vent de travers, 0,88 vent dans le dos, 0,5 face au vent */
export const allure = (cap, vent) => { const c = cos(cap - vent); return c < 0 ? 1 + 0.5 * c : 1 - 0.12 * c; };
const chars = {
  creer(E) {
    const k = 0.92 + E.n * 0.012; E.X = 19 * k; E.Z = 10.6 * k; E.vent0 = alea(E) * PI * 2; E.vent = E.vent0;
    E.bouees = [[-14, 6.2], [-14.5, -5.4], [-2, -7.2], [2.5, 0.4], [14, -6.4], [14, 6]].map(([x, z]) => ({ x: (x + entre(E, -1.2, 1.2)) * k, z: (z + entre(E, -0.8, 0.8)) * k }));
    // départ en éventail sur la ligne droite du bas, cap vers la première bouée ; places tirées au sort (devant, on gagne plus souvent)
    const grille = E.F.map((_, i) => i); for (let i = E.n - 1; i > 0; i--) { const j = floor(alea(E) * (i + 1)); [grille[i], grille[j]] = [grille[j], grille[i]]; }
    E.F.forEach((f, q) => { const i = grille[q]; f.x = (3 + floor(i / 4) * 2.1) * k; f.z = (3.6 + (i % 4) * 1.45) * k; f.dir = PI; f.v = 0; f.pos = 0; f.fin = null; f.boost = 0; f.repos = 0.5; f.roulis = 0; }); E.premier = null;
  },
  pas(E, en) {
    E.vent = E.vent0 + sin(E.t * 0.16) * 0.7; const total = CHAR.tours * E.bouees.length;
    E.F.forEach((f, i) => {
      const e = f.fin != null ? NEUTRE : en[i], n = min(1, hypot(e.x, e.z)); f.repos = max(0, f.repos - DT); f.boost = max(0, f.boost - DT); f.ko = max(0, f.ko - DT);
      let vire = 0; if (n > 0.2) { vire = borne(tour(atan2(e.z, e.x) - f.dir), -3.1 * DT, 3.1 * DT); f.dir += vire; }
      if (e.a && f.repos <= 0) { f.boost = 1.1; f.repos = 4.5; evt(E, "rafale", { i }); }
      const but = CHAR.v * allure(f.dir, E.vent) * n * (f.boost > 0 ? 1.45 : 1) * (f.ko > 0 ? 0.4 : 1); f.v += (but - f.v) * min(1, (but > f.v ? 2.2 : 1.6) * DT); f.roulis += (vire / DT * 0.09 - f.roulis) * 0.12;
      f.x += cos(f.dir) * f.v * DT; f.z += sin(f.dir) * f.v * DT; if (abs(f.x) > E.X || abs(f.z) > E.Z) { cadre(f, E.X, E.Z); f.v *= 0.96; } f.m = 0;
      if (f.fin != null) return;
      const b = E.bouees[f.pos % E.bouees.length];
      if (hypot(b.x - f.x, b.z - f.z) < CHAR.porte) { f.pos++; if (f.pos >= total) { f.fin = E.t; if (E.premier == null) E.premier = E.t; evt(E, "arrivee", { i, rang: E.F.filter((g) => g.fin != null).length }); } else evt(E, f.pos % E.bouees.length ? "bouee" : "tour", { i, tour: floor(f.pos / E.bouees.length) + 1 }); }
    });
    for (let i = 0; i < E.n; i++) for (let j = i + 1; j < E.n; j++) { const a = E.F[i], b = E.F[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 0.01; if (d >= 1.5) continue; const p = (1.5 - d) * 0.25; a.x -= (dx / d) * p; a.z -= (dz / d) * p; b.x += (dx / d) * p; b.z += (dz / d) * p; }
    if (E.t >= E.duree || (E.premier != null && E.t > E.premier + 12) || E.F.every((f) => f.fin != null)) E.fini = true;
  },
  valeur(E, f) { if (f.fin != null) return 1e5 - f.fin; const b = E.bouees[f.pos % E.bouees.length]; return f.pos + max(0, 1 - hypot(b.x - f.x, b.z - f.z) / 60); },
  note: (E, f) => (f.fin != null ? "arrivé en " + F1(f.fin) + " s" : pl(f.pos, "bouée")),
  robot(E, i, f, B) { const b = E.bouees[f.pos % E.bouees.length]; if (B.t <= 0) { B.t = 0.8; B.ox = entre(E, -1.6, 1.6); B.oz = entre(E, -1.6, 1.6); } const dx = b.x + (B.ox || 0) - f.x, dz = b.z + (B.oz || 0) - f.z, d = hypot(dx, dz) || 1, v = 0.74 + 0.2 * B.adresse; return { x: (dx / d) * v, z: (dz / d) * v, a: d > 7 && f.repos <= 0 && alea(E) < 0.02 ? 1 : 0 }; }
};

/* ================= 6. La bulle géante ================= */
export const BULLE = { r: 1, g: 6, filet: 2.3, pour: 7 };
export const campDe = (i) => i % 2; // un sur deux : les robots, ajoutés en dernier, se partagent aussi
function envoyer(E, b, tx, tz, T) { // trajectoire en cloche qui passe toujours au-dessus du filet
  for (; T < 4; T += 0.08) { b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (BULLE.r - b.y) / T + (BULLE.g * T) / 2; if (b.x * tx >= 0) break; const c = -b.x / b.vx; if (b.y + b.vy * c - (BULLE.g * c * c) / 2 > BULLE.filet + BULLE.r * 0.9) break; }
  b.tx = tx; b.tz = tz; b.reste = T;
}
function servir(E, b, camp) { const s = camp ? 1 : -1; b.camp = camp; b.x = s * 1.6; b.z = entre(E, -1, 1) * E.Z * 0.4; b.y = 5.2; b.echanges = 0; b.mort = 0; envoyer(E, b, s * E.X * entre(E, 0.45, 0.65), entre(E, -0.5, 0.5) * E.Z, 2.1); evt(E, "service", {}); }
const volley = {
  creer(E) {
    E.X = 8 + E.n * 0.17; E.Z = 4.5 + E.n * 0.09; E.pts = [0, 0]; const m = [0, 0], T = [0, 1].map((c) => E.F.filter((_, i) => campDe(i) === c).length);
    E.F.forEach((f, i) => { const c = campDe(i), k = m[c]++, col = ceil(T[c] / 3); f.camp = c; f.hx = (c ? 1 : -1) * E.X * (T[c] < 3 ? 0.5 : 0.28 + (0.5 * (floor(k / 3) + 0.5)) / col); f.hz = T[c] === 1 ? 0 : ((k % 3) - (min(T[c], 3) - 1) / 2) * E.Z * 0.62; f.x = f.hx; f.z = f.hz; f.dir = c ? PI : 0; f.touches = 0; f.v = T[c] < T[1 - c] ? 6.4 : 5.6; f.frappe = 0; });
    E.bulles = Array.from({ length: E.n >= 15 ? 3 : E.n >= 9 ? 2 : 1 }, () => ({ x: 0, y: 5, z: 0 })); E.bulles.forEach((b, i) => servir(E, b, i % 2));
  },
  pas(E, en) {
    E.F.forEach((f, i) => { const e = en[i]; if (e.a && f.y <= 0) { f.vy = 4.9; evt(E, "saut", { i }); } f.vy -= 12 * DT; f.y += f.vy * DT; if (f.y <= 0) { f.y = 0; f.vy = 0; }
      f.frappe = max(0, f.frappe - DT); courir(f, e, f.v, 0); const s = f.camp ? 1 : -1, a = abs(borne(f.x * s, 0.6, E.X)); f.x = a * s; f.z = borne(f.z, -E.Z, E.Z); if (hypot(e.x, e.z) < 0.15) f.dir += tour((f.camp ? PI : 0) - f.dir) * 0.1; });
    ecarter(E, () => true, 0);
    for (const b of E.bulles) {
      if (b.mort > 0) { b.mort -= DT; b.vy -= BULLE.g * DT; b.y = max(BULLE.r, b.y + b.vy * DT); if (b.y === BULLE.r) b.vy = abs(b.vy) * 0.45; if (b.mort <= 0) servir(E, b, b.camp); continue; }
      b.vy -= BULLE.g * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.reste -= DT;
      if (b.vy < 0) { let qui = -1, dm = 1.45; E.F.forEach((f, i) => { if (f.frappe > 0 || f.x * b.x < 0 || b.y - BULLE.r > 1.45 + f.y) return; const d = hypot(f.x - b.x, f.z - b.z); if (d < dm) { dm = d; qui = i; } });
        if (qui >= 0) { const f = E.F[qui], e = en[qui], s = f.camp ? -1 : 1, fort = f.y > 0.22; f.frappe = 0.35; f.touches++; b.echanges++; b.camp = 1 - f.camp;
          envoyer(E, b, s * E.X * borne(0.56 + e.x * s * 0.32 + entre(E, -0.3, 0.3) * (1 - 0.8 * hypot(e.x, e.z)), 0.16, 0.93), borne(f.z * 0.3 + e.z * E.Z * 0.75 + entre(E, -0.75, 0.75) * E.Z * (1 - 0.8 * hypot(e.x, e.z)), -E.Z * 0.92, E.Z * 0.92), max(1, 2 * 0.93 ** b.echanges) * (fort ? 0.74 : 1));
          evt(E, "frappe", { i: qui, fort, x: b.x, y: b.y, z: b.z }); } }
      if (b.y <= BULLE.r) { b.y = BULLE.r; const perd = b.x < 0 ? 0 : 1; E.pts[1 - perd]++; b.camp = perd; b.mort = 1.5; b.vy = 2.5; b.vx = b.vz = 0; evt(E, "point", { camp: 1 - perd, x: b.x, z: b.z }); }
    }
    if (max(...E.pts) >= BULLE.pour + (E.bulles.length - 1) * 3 || E.t >= E.duree) E.fini = true;
  },
  valeur: (E, f) => E.pts[f.camp], note: (E, f) => pl(f.touches, "touche"),
  robot(E, i, f, B) {
    let o = null; for (const b of E.bulles) { if (b.mort > 0 || b.tx * f.x < 0) continue; const L = E.F.filter((g) => g.camp === f.camp).map((g) => ({ g, d: hypot(g.x - b.tx, g.z - b.tz) })).sort((p, q) => p.d - q.d); if (L[0].g === f || (L[1] && L[1].g === f && B.adresse > 0.7)) o = b; }
    if (!o) { B.o = null; return aller(f, f.hx, f.hz, 0.7); }
    if (B.o !== o || B.e !== o.echanges) { B.o = o; B.e = o.echanges; const r = 1.7 * (1.2 - B.adresse) + 0.1 * o.echanges + E.n * 0.03; B.ox = entre(E, -r, r); B.oz = entre(E, -r, r); B.t = entre(E, 0.15, 0.55); B.saute = alea(E) < 0.3; }
    if (B.t > 0) return NEUTRE;
    const v = aller(f, o.tx + B.ox, o.tz + B.oz); if (B.saute && o.reste < 0.62 && o.reste > 0.45 && f.y === 0) v.a = 1; return v;
  }
};

/* ================= 7. Ricochets ================= */
export const GALET = { ideal: 0.8, parfait: 0.05, lancers: 5 };
export const rebonds = (jauge) => { const d = abs(jauge - GALET.ideal); return d <= GALET.parfait ? 8 : max(0, 7 - floor((d - GALET.parfait) * 18)); };
const ricochets = {
  creer(E) {
    const e = min(2.1, 24 / E.n); E.X = max(7, (E.n * e) / 2 + 1); E.Z = 1; E.galets = [];
    E.F.forEach((f, i) => { f.x = (i - (E.n - 1) / 2) * e; f.z = 1.2; f.dir = -PI / 2; f.vise = 0; f.phj = alea(E) * 6; f.reste = GALET.lancers; f.jauge = 0; f.dernier = 0; });
    E.cibles = Array.from({ length: 4 + floor(E.n / 4) }, (_, i) => placerCible(E, { id: i })); E.fin = null;
  },
  pas(E, en) {
    E.F.forEach((f, i) => { const e = en[i]; f.repos = max(0, f.repos - DT); f.vise = borne(f.vise + e.x * 0.85 * DT, -0.62, 0.62); f.dir = -PI / 2 + f.vise; f.phj += 3.4 * DT; f.jauge = 0.5 - 0.5 * cos(f.phj);
      if (e.a && f.repos <= 0 && f.reste > 0 && E.t < E.duree) { f.reste--; f.repos = 2; const k = rebonds(f.jauge); E.galets.push({ i, x: f.x, z: f.z - 0.6, y: 1, dir: f.dir, k: 0, bonds: k, t: 0, pas: 2.7, de: 1, pts: 0 }); evt(E, "lance", { i, bien: k >= 8 }); } });
    E.cibles.forEach((c) => { c.x += c.v * DT; if (abs(c.x) > E.X) c.v = -Math.sign(c.x) * abs(c.v); c.vu = min(1, c.vu + DT * 2); });
    E.galets = E.galets.filter((g) => { const T = 0.3; g.t += DT; g.x += (cos(g.dir) * g.pas * DT) / T; g.z += (sin(g.dir) * g.pas * DT) / T; const u = min(1, g.t / T); g.y = g.de * (1 - u) + sin(u * PI) * (g.k ? 0.75 - g.k * 0.05 : 0.2);
      const f = E.F[g.i]; for (const c of E.cibles) if (c.vu >= 1 && g.k > 0 && hypot(c.x - g.x, c.z - g.z) < 0.95) { f.score += 3; g.pts += 3; evt(E, "cible", { i: g.i, x: c.x, z: c.z }); placerCible(E, c); }
      if (g.t < T) return true;
      g.t = 0; g.de = 0; if (g.k >= g.bonds) { f.dernier = g.pts; evt(E, "coule", { i: g.i, x: g.x, z: g.z, k: g.k }); return false; }
      g.k++; g.pas *= 0.965; f.score++; g.pts++; evt(E, "bond", { i: g.i, x: g.x, z: g.z, k: g.k }); return true; });
    if (E.fin == null && E.F.every((f) => f.reste === 0) && !E.galets.length) E.fin = E.t + 0.8;
    if (E.t >= E.duree && !E.galets.length) E.fini = true; if (E.fin != null && E.t >= E.fin) E.fini = true;
  },
  valeur: (E, f) => f.score, note: (E, f) => pl(f.score, "point"),
  robot(E, i, f, B) {
    if (B.c == null || B.t <= 0) { let m = null, d = 9; for (const c of E.cibles) { const a = abs(atan2(c.x - f.x, f.z - c.z)); if (a < 0.6 && a < d) { d = a; m = c; } } B.c = m || 0; B.t = 1; B.err = entre(E, -0.2, 0.2) * (1.2 - B.adresse); B.j = entre(E, 0.05, 0.42 - 0.3 * B.adresse); }
    const a = B.c ? atan2(B.c.x - f.x, f.z - B.c.z) + B.err : 0, d = a - f.vise; return { x: borne(d * 6, -1, 1), z: 0, a: f.repos <= 0 && abs(d) < 0.09 && abs(f.jauge - GALET.ideal) < B.j && alea(E) < 0.12 ? 1 : 0 };
  }
};
function placerCible(E, c) { c.x = entre(E, -E.X * 0.9, E.X * 0.9); c.z = -entre(E, 6, 19); c.v = entre(E, 0.25, 0.7) * (alea(E) < 0.5 ? -1 : 1); c.vu = 0; return c; }

/* ================= 8. Serviettes musicales ================= */
export const MANCHES = 6;
const serviettes = {
  creer(E) { const k = 0.8 + E.n * 0.017; E.X = 11.5 * k; E.Z = 7.2 * k; cercle(E, 4 * k, 3 * k); E.manche = 1; E.phase = "danse"; E.reste = entre(E, 3, 5); E.serv = []; E.F.forEach((f) => { f.pris = -1; f.eues = 0; }); },
  pas(E, en) {
    E.reste -= DT;
    if (E.phase === "danse" && E.reste <= 0) {
      const k = E.n === 1 ? 2 : max(1, min(E.n - 1, Math.round(E.n * 0.62))); E.phase = "stop"; E.reste = 5; E.serv = [];
      for (let q = 0; q < k; q++) { let x, z, t = 0; do { x = entre(E, -E.X + 1, E.X - 1); z = entre(E, -E.Z + 1.2, E.Z - 1.2); } while (++t < 60 && (E.serv.some((s) => abs(s.x - x) < 2 && abs(s.z - z) < 2.6) || (t < 40 && E.F.some((f) => hypot(f.x - x, f.z - z) < 1.6)))); E.serv.push({ x, z, or: q === 0, qui: -1, ry: entre(E, -0.35, 0.35) }); }
      evt(E, "stop", {});
    } else if (E.phase === "stop" && (E.reste <= 0 || E.serv.every((s) => s.qui >= 0) || E.F.every((f) => f.pris >= 0))) { E.phase = "pause"; E.reste = 1.4; evt(E, "assez", {}); }
    else if (E.phase === "pause" && E.reste <= 0) { if (E.manche >= MANCHES) { E.fini = true; return; } E.manche++; E.phase = "danse"; E.reste = entre(E, 2.4, 5.6); E.serv = []; E.F.forEach((f) => { f.pris = -1; }); evt(E, "musique", {}); }
    E.F.forEach((f, i) => { const tient = f.pris >= 0; courir(f, tient || E.phase === "pause" ? NEUTRE : en[i], 5.4, 10); cadre(f, E.X, E.Z); if (tient) { const s = E.serv[f.pris]; f.x += (s.x - f.x) * 0.2; f.z += (s.z - f.z) * 0.2; f.m = 0; f.ko = 0; } });
    if (E.phase === "stop") E.serv.forEach((s, k) => { if (s.qui >= 0) return; let m = -1, dm = 0.85; E.F.forEach((f, i) => { if (f.pris >= 0 || f.ko > 0) return; const d = hypot(f.x - s.x, f.z - s.z); if (d < dm) { dm = d; m = i; } }); if (m >= 0) { const f = E.F[m], v = s.or ? 3 : 1; s.qui = m; f.pris = k; f.dash = 0; f.score += v; f.eues++; evt(E, "assis", { i: m, v, x: s.x, z: s.z }); } });
    ecarter(E, (f) => f.pris < 0, 7);
  },
  valeur: (E, f) => f.score, note: (E, f) => pl(f.score, "point") + (f.eues ? ", " + pl(f.eues, "serviette") : ""),
  robot(E, i, f, B) {
    if (E.phase === "danse") { B.r = null; if (B.t <= 0) { B.t = entre(E, 0.7, 1.6); B.x = entre(E, -0.6, 0.6) * E.X; B.z = entre(E, -0.6, 0.6) * E.Z; } return aller(f, B.x, B.z, 0.55); }
    if (B.r == null) { B.r = 1; B.t = entre(E, 0.25, 0.95 - 0.45 * B.adresse); } if (B.t > 0) return NEUTRE;
    const s = plusPres(E.serv, f, (o) => o.qui < 0); return s ? { ...aller(f, s.x, s.z), a: alea(E) < 0.015 ? 1 : 0 } : NEUTRE;
  }
};

/* ================= commun ================= */
const JEUX = { maree, sac, coquillages, chateau, chars, volley, ricochets, serviettes };
export function creer(id, o) {
  const J = JEUX[id], D = EPREUVE[id]; if (!J) throw new Error("Épreuve inconnue : " + id);
  const E = { id, n: o.n, t: 0, duree: D.duree * (o.vite ? 0.35 : 1), graine: (o.graine || 1) | 0, evts: [], fini: false };
  E.F = Array.from({ length: o.n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dir: 0, m: 0, ph: 0, ko: 0, dash: 0, repos: 0, score: 0, elan: 9, out: false }));
  E.B = E.F.map(() => ({ t: 0, adresse: entre(E, 0.25, 0.95), flair: entre(E, 0.25, 0.6) })); // les robots : chacun son niveau
  J.creer(E); return E;
}
export function avancer(E, entrees) {
  E.evts = []; if (E.fini) return E; E.t += DT;
  const en = E.F.map((_, i) => { const e = (entrees && entrees[i]) || NEUTRE, n = hypot(e.x || 0, e.z || 0), k = n > 1 ? 1 / n : 1; return { x: (e.x || 0) * k, z: (e.z || 0) * k, a: e.a ? 1 : 0 }; });
  JEUX[E.id].pas(E, en); for (const f of E.F) f.elan += DT; return E;
}
export function piloter(E, i) { const B = E.B[i]; B.t -= DT; return JEUX[E.id].robot(E, i, E.F[i], B); }
export const enTete = (E, f) => JEUX[E.id].note(E, f);
export function valeurs(E) { return E.F.map((f) => JEUX[E.id].valeur(E, f)); }
export function resultat(E) {
  const r = rangs(valeurs(E));
  return E.F.map((f, i) => ({ rang: r[i], note: JEUX[E.id].note(E, f), ...(E.id === "volley" ? { equipe: f.camp, pour: E.pts[f.camp], contre: E.pts[1 - f.camp] } : {}) }));
}
