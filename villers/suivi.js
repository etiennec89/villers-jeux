// La caméra de la balade, en calcul pur (testable sous node) : elle ne finit jamais dans une maison.
//   suivre(c, dt, { d, ta, petit })   c = { x, y, z, lacet, tangage, libre } ; y = hauteur visée ; d et ta = recul et plongée souhaités ;
//                                     petit = un joueur, ou des joueurs groupés. Renvoie la position de la caméra { x, y, z }.
// Dos à un mur : elle tourne doucement vers le côté dégagé et, en attendant, se redresse au ras de la façade.
// Groupe étalé : elle plonge davantage pour regarder par-dessus les toits.
import { sol } from "./terrain.js";
import { toit, occupe } from "./collisions.js";

const TOURS = [0.3, 0.6, 0.9, 1.2, 1.5, 1.9, 2.4, 3], RAS = 3.4, borne = (v, a, b) => Math.min(b, Math.max(a, v));
const point = (c, la, ta, q) => { const h = Math.cos(ta) * q; return { x: c.x + Math.sin(la) * h, y: c.y + Math.sin(ta) * q, z: c.z + Math.cos(la) * h }; };
/** Distance libre depuis le point visé avant de toucher un bâtiment (d si rien ne gêne). */
export function percee(c, la, ta, d) { let creux = toit(c.x, c.y, c.z); for (let q = 0.1; q <= d; q += q < 0.6 ? 0.1 : 0.15) { const p = point(c, la, ta, q); if (!toit(p.x, p.y, p.z)) creux = null; else if (!creux || occupe(p.x, p.z)) return q; } return d; } // creux : on part d'un renfoncement, sous un balcon
const pris = (p) => toit(p.x, p.y - 0.7, p.z);
/** Est-on sous la halle du marché ? */
export const abrite = (c) => { const b = toit(c.x, c.y + 2.6, c.z); return !!(b && b.ouvert); };
function tourner(c, dt, bon) { const s = c.sens || 1; for (const a of TOURS) for (const o of [a * s, -a * s]) if (bon(c.lacet + o)) { c.sens = Math.sign(o); c.lacet += borne(o, -dt * 1.3, dt * 1.3); return true; } return false; }

export function suivre(c, dt, { d, ta, petit }) {
  const doux = (v, but, k) => v + (but - v) * (1 - Math.exp(-dt * k));
  if (petit) {
    if (abrite(c)) { ta = 0.13; d = Math.min(d, 5.6); }
    c.tangage = doux(c.tangage, ta, 4); let l = percee(c, c.lacet, c.tangage, d + 0.7);
    if (l < Math.min(d, 5) && tourner(c, dt, (a) => percee(c, a, c.tangage, d + 0.7) >= d + 0.7)) l = percee(c, c.lacet, c.tangage, d + 0.7);
    const lib = l < d + 0.7 ? Math.max(0.03, l - 0.7) : d; c.libre = lib < c.libre ? doux(c.libre, lib, 30) : doux(c.libre, lib, 2.4); if (c.libre > l - 0.25) c.libre = Math.max(0.03, l - 0.25);
    let p = point(c, c.lacet, c.tangage, c.libre); if (!toit(c.x, c.y, c.z)) while (c.libre > 0.1 && toit(p.x, p.y, p.z)) { c.libre = Math.max(0.03, c.libre - 0.1); p = point(c, c.lacet, c.tangage, c.libre); } // un coin de mur effleuré
    if (c.libre < RAS) { const h = c.libre * Math.cos(c.tangage); p.y = c.y + Math.sqrt(Math.max(0.1, RAS * RAS - h * h)); } p.y = Math.max(p.y, sol(p.x, p.z) + 0.6); return p;
  }
  let but = null; for (let t = ta; t <= 1.15 && but === null; t += 0.1) if (percee(c, c.lacet, t, d + 0.5) >= d + 0.5) but = t;
  for (let t = ta; t <= 1.15 && but === null; t += 0.1) if (!pris(point(c, c.lacet, t, d))) but = t;
  if (but === null) { but = 0.9; tourner(c, dt, (a) => !pris(point(c, a, 0.9, d))); }
  c.tangage = doux(c.tangage, but, 2.2); c.libre = doux(c.libre, d, c.libre > d ? 4 : 2.2);
  let p = point(c, c.lacet, c.tangage, c.libre); for (let q = c.libre; pris(p) && q > 5; q -= 0.4) { c.libre = q; p = point(c, c.lacet, c.tangage, q); }   // une maison passe devant l'objectif : on saute de ce côté-ci
  for (let t = c.tangage; pris(p) && t < 1.5; t += 0.1) p = point(c, c.lacet, t, d);
  p.y = Math.max(p.y, sol(p.x, p.z) + 0.6); return p;
}
