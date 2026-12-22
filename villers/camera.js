// Caméras : suivre un marcheur (en évitant les murs), survoler la ville, ou se poser devant un lieu.
import * as THREE from "../kart/vendor/three.module.min.js";
import { MONDE, bord, sDe } from "./plan.js";
import { sol } from "./terrain.js";
import { mur } from "./collisions.js";

/** Caméra à la troisième personne. maj(dt, { x, y, z }) ; lacet et tangage se règlent librement. */
export function creerSuivi(camera, { distance = 7.5, hauteur = 1.5 } = {}) {
  const c = { camera, lacet: 0, tangage: 0.24, distance, libre: distance, but: new THREE.Vector3(), pret: false,
    maj(dt, p) {
      const k = c.pret ? 1 - Math.exp(-dt * 9) : 1; c.but.x += (p.x - c.but.x) * k; c.but.z += (p.z - c.but.z) * k; c.but.y += (p.y + hauteur - c.but.y) * (c.pret ? 1 - Math.exp(-dt * 6) : 1); c.pret = true;
      const ct = Math.cos(c.tangage), dx = Math.sin(c.lacet) * ct, dz = Math.cos(c.lacet) * ct, dy = Math.sin(c.tangage); let d = c.distance;
      for (let q = 0.8; q <= c.distance + 0.6; q += 0.3) if (c.but.y + dy * q < sol(c.but.x + dx * q, c.but.z + dz * q) + 9 && mur(c.but.x + dx * q, c.but.z + dz * q)) { d = Math.max(1.1, q - 0.7); break; }
      c.libre += (d - c.libre) * (d < c.libre ? 1 - Math.exp(-dt * 20) : 1 - Math.exp(-dt * 2.5)); const l = c.libre, x = c.but.x + dx * l, z = c.but.z + dz * l;
      camera.position.set(x, Math.max(c.but.y + dy * l + (c.distance - l) * 0.12, sol(x, z) + 0.45), z); camera.lookAt(c.but.x, c.but.y + 0.35, c.but.z);
    } };
  return c;
}

const b = (x, d, y) => { const p = bord(sDe(x), d); return [p.x, y, p.z]; };
// boucle lente au-dessus des toits : [position, regard]
const TOUR = [[[-74, 17, 44], [-4, 13, 0]], [[-90, 21, -34], [-10, 12, -30]], [b(-60, 30, 13), b(20, -20, 5)], [b(60, 38, 10), b(150, -30, 6)], [b(190, 34, 14), [168, 7, -196]], [b(262, 4, 18), [150, 5, -170]], [[214, 24, -120], [168, 6, -196]], [[128, 24, -60], [44, 8, -110]], [[86, 26, 30], [10, 12, -10]], [[8, 25, 84], [0, 13, 0]]];
const boucle = (k) => new THREE.CatmullRomCurve3(TOUR.map((t) => new THREE.Vector3(...t[k])), true, "centripetal");
let P, R; const V = new THREE.Vector3();
/** Survol pour les écrans d'accueil : t en secondes, un tour en « duree » secondes. */
export function survol(camera, t, duree = 150) { P ||= boucle(0); R ||= boucle(1); const u = ((t / duree) % 1 + 1) % 1; P.getPoint(u, camera.position); R.getPoint(u, V); camera.position.y = Math.max(camera.position.y, sol(camera.position.x, camera.position.z) + 3); camera.lookAt(V); }

/** Cadre un groupe de points : la caméra recule autant qu'il faut (écran unique à plusieurs joueurs). */
export function cadrer(camera, points, { lacet = 0, tangage = 0.62, min = 11, max = 60, dt = 1, douceur = 4 } = {}) {
  if (!points.length) return 0; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 0; for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); y += p.y / points.length; }
  const r = Math.hypot(x1 - x0, z1 - z0) / 2, d = Math.min(max, Math.max(min, (r + 3.5) / Math.tan(camera.fov * Math.PI / 360) / Math.min(1.25, camera.aspect) * 0.95)), k = 1 - Math.exp(-dt * douceur), u = (camera.userData.cadre ||= { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, d });
  u.x += ((x0 + x1) / 2 - u.x) * k; u.z += ((z0 + z1) / 2 - u.z) * k; u.y += (y - u.y) * k; u.d += (d - u.d) * k; const c = Math.cos(tangage);
  camera.position.set(u.x + Math.sin(lacet) * c * u.d, u.y + 1 + Math.sin(tangage) * u.d, u.z + Math.cos(lacet) * c * u.d); camera.lookAt(u.x, u.y + 1, u.z); return r;
}
export const dansLeMonde = (x, z) => x > MONDE.x0 && x < MONDE.x1 && z > MONDE.z0 && z < MONDE.z1;
