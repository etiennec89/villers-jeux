// Les 30 ammonites cachées dans la ville : mêmes cachettes pour tous, gardées dans ce navigateur. Quand elles sont toutes
// trouvées, un nouveau tour commence avec d'autres cachettes.
import { LIEUX, MONDE, DIGUE, FALAISES, tirage, cote, rueProche, melange } from "./plan.js";
import { libre, atteignable } from "./collisions.js";

export const NOMBRE = 30, PORTEE = 1.7;
const DIRS = Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.5236), Math.sin(i * 0.5236)]);
// un coin tranquille : on tient debout, et un mur, une cabine ou un arbre cache l'un des côtés
const cachette = (x, z) => libre(x, z, 0.5) && DIRS.some(([a, b]) => !libre(x + a * 1.5, z + b * 1.5, 0.2)) && rueProche(x, z).d > 1.2 && LIEUX.every((l) => Math.hypot(l.x - x, l.z - z) > 6) && atteignable(x, z);
const ZONES = [[13, -90, 130, -340, 70], [9, -330, 440, -540, -170], [4, -690, -400, -160, 40], [4, 440, 800, -700, -440]]; // [nombre, x0, x1, z0, z1]
export function cachettes(tour = 0) {
  const al = tirage(4100 + tour * 97), r = [];
  for (const [n, x0, x1, z0, z1] of ZONES) { let k = 0; for (let i = 0; i < 60000 && k < n; i++) { const x = +melange(x0, x1, al()).toFixed(1), z = +melange(z0, z1, al()).toFixed(1); if (x < MONDE.x0 + 8 || x > MONDE.x1 - 8) continue; const c = cote(x, z); if (c.d > 30 || (n === 9 && (c.d < -DIGUE.large - 22 || c.s < FALAISES.s1))) continue; if (r.some((p) => Math.hypot(p.x - x, p.z - z) < 21) || !cachette(x, z)) continue; r.push({ id: r.length, x, z }); k++; } }
  return r;
}
const CLE = "villers_ammonites";
export function lire() { try { const o = JSON.parse(localStorage.getItem(CLE)); if (o && Array.isArray(o.vues)) return { tour: o.tour | 0, vues: [...new Set(o.vues.filter((n) => Number.isInteger(n) && n >= 0 && n < NOMBRE))], qui: o.qui || {} }; } catch (e) { /* rien de gardé */ } return { tour: 0, vues: [], qui: {} }; }
export function ecrire(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* navigation privée : la collection dure le temps de la partie */ } }
/** Ramasse l'ammonite à portée de p ; renvoie son numéro, ou -1. L'état est modifié sur place. */
export function ramasser(etat, liste, p, char) { for (const a of liste) if (!etat.vues.includes(a.id) && Math.hypot(a.x - p.x, a.z - p.z) < PORTEE) { etat.vues.push(a.id); if (char) etat.qui[char] = (etat.qui[char] || 0) + 1; return a.id; } return -1; }
export const tourSuivant = (etat) => ({ tour: etat.tour + 1, vues: [], qui: etat.qui });
