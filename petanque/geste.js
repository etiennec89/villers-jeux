/* Lancer sans regarder le téléphone, sans DOM. Deux gestes : balancer le bras (gyroscope) ou glisser le doigt d'un coup sec.
   Temps en millisecondes, vitesses du bras en degrés par seconde, vitesses du doigt en pixels par milliseconde.

   L'élan de chacun est différent : « ref » est l'élan habituel du joueur pour 8 mètres, appris lancer après lancer (apprendre).
   Un geste habituel arrive à la bonne distance, un geste plus vif va plus loin. Viser loin demande un peu plus d'élan. */
import { borner } from './visee.js';
export const REF = { bras: 300, glisser: 1.7 }, BORNES = { bras: [170, 620], glisser: [0.6, 5] };
const besoin = (cible) => ((3 + 10 * cible) / 8) ** 0.6; // 3 + 10 × force : la distance, comme dans physique.js
/* force (0 à 1) d'un geste ; cible = la force qui amènerait pile au but ; u = 1 pour l'élan habituel */
export function forceDe(vitesse, ref, cible) {
  const u = borner(vitesse / (ref * besoin(cible)), 0.5, 1.8);
  return { u, force: borner(((3 + 10 * cible) * Math.sqrt(u) - 3) / 10, 0.01, 1) };
}
export function apprendre(ref, vitesse, cible, mode, premier = false) {
  const [a, b] = BORNES[mode]; return borner(ref * (vitesse / besoin(cible) / ref) ** (premier ? 0.6 : 0.25), a, b);
}

/* ---------- le bras ---------- */
const RAD = Math.PI / 180;
/* angles du téléphone (deviceorientation) → rotation du téléphone vers le sol : x est, y nord, z haut */
export function quaternion(alpha, beta, gamma) {
  const x = beta * RAD / 2, y = gamma * RAD / 2, z = alpha * RAD / 2, cx = Math.cos(x), cy = Math.cos(y), cz = Math.cos(z), sx = Math.sin(x), sy = Math.sin(y), sz = Math.sin(z);
  return [cx * cy * cz - sx * sy * sz, sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz + sx * sy * cz];
}
export const produit = ([a, b, c, d], [e, f, g, h]) => [a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e];
const tourner = (q, v) => produit(produit(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]]).slice(1);
const DEPART = 90, MINI = 140, AMPLITUDE = 28, CALME = 60; // °/s, °/s, degrés, °/s

/* mesurer(t, q) à chaque mesure → { vise: radians à ajouter à la visée, vitesse: °/s vers l'avant, elan: booléen, lancer: °/s ou 0 }
   Le lancer part tout seul quand l'élan vers l'avant retombe : personne n'a besoin de lâcher le téléphone. */
export function creerBras() {
  let q0 = null, t0 = 0, w = [0, 0, 0], avant = [0, 1], elan = false, pic = 0, parcouru = 0, gele = false, calme = 0, passe = [];
  const rien = { vise: 0, vitesse: 0, elan: false, lancer: 0 };
  function mesurer(t, q) {
    const dt = t - t0; if (q0 && dt < 4) return { ...rien, elan };
    if (!q0 || dt > 250) { q0 = q; t0 = t; w = [0, 0, 0]; elan = false; orienter(q); return rien; }
    let d = produit(q, [q0[0], -q0[1], -q0[2], -q0[3]]); if (d[0] < 0) d = d.map((x) => -x); q0 = q; t0 = t;
    const k = 1 - Math.exp(-dt / 25), n = Math.hypot(d[1], d[2], d[3]), v = n > 1e-9 ? 2 * Math.atan2(n, d[0]) / n / RAD * 1000 / dt : 0; w = w.map((x, i) => x + (d[i + 1] * v - x) * k);
    const s = w[0] * avant[1] - w[1] * avant[0], plat = Math.hypot(w[0], w[1]); let vise = 0; // s > 0 : le bout du téléphone monte, le bras va vers l'avant
    if (plat > CALME) { if (!gele) { gele = true; vise = -passe.reduce((a, x) => a + (t - x.t < 160 ? x.v : 0), 0); passe = []; } calme = 0; } // la visée d'avant l'élan est gardée
    else if (gele && plat < CALME * 0.7 && (calme += dt) > 250) gele = false;
    if (!gele) { orienter(q); const l = Math.abs(w[2]), g = l > 1 && l < 140 ? -Math.sign(w[2]) * (l - 1) * RAD * dt / 1000 * 0.6 : 0; vise += g; passe.push({ t, v: g }); while (passe.length && t - passe[0].t > 160) passe.shift(); }
    let lancer = 0; if (!elan && s > DEPART) { elan = true; pic = parcouru = 0; }
    if (elan) { pic = Math.max(pic, s); parcouru += Math.max(0, s) * dt / 1000; if (s < pic * 0.55) { elan = false; if (pic >= MINI && parcouru >= AMPLITUDE) lancer = pic; } }
    return { vise, vitesse: s, elan, lancer };
  }
  /* vers où regarde le joueur : le bout du téléphone, ou son dos quand il est tenu debout */
  function orienter(q) { const y = tourner(q, [0, 1, 0]), n = Math.hypot(y[0], y[1]); if (n > 0.5) avant = [y[0] / n, y[1] / n]; else { const z = tourner(q, [0, 0, -1]), m = Math.hypot(z[0], z[1]); if (m > 0.3) avant = [z[0] / m, z[1] / m]; } }
  return { mesurer, armer() { q0 = null; elan = gele = false; pic = parcouru = calme = 0; passe = []; } };
}

/* ---------- le doigt ---------- */
/* de côté : viser ; coup sec vers l'avant puis lever : lancer. leve() → { vitesse } ou null */
export function creerGlisse() {
  let p = [];
  const ajouter = (t, x, y) => { p.push({ t, x, y }); while (p.length > 2 && t - p[1].t > 180) p.shift(); };
  return {
    baisse(t, x, y) { p = [{ t, x, y }]; },
    bouge(t, x, y) { const a = p.at(-1); if (!a) return 0; const de = p.find((q) => t - q.t <= 90) || a; ajouter(t, x, y); return Math.abs(x - de.x) >= Math.abs(y - de.y) ? x - a.x : 0; },
    leve(t) {
      let v = 0; const f = p.filter((q) => t - q.t <= 180);
      for (let i = 0; i < f.length; i++) for (let k = i + 1; k < f.length; k++) { const dt = f[k].t - f[i].t; if (dt < 24 || dt > 90) continue; const vy = (f[i].y - f[k].y) / dt, vx = Math.abs(f[k].x - f[i].x) / dt; if (vy > v && vy > vx) v = vy; }
      const fin = f.at(-1), haut = fin ? Math.max(...f.map((q) => q.y)) - fin.y : 0; p = []; return v >= 0.35 && haut >= 34 && t - fin.t < 120 ? { vitesse: v } : null;
    }
  };
}
