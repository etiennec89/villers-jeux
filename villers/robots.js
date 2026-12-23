// Les robots se promènent d'un lieu à l'autre, sans s'éloigner des vrais joueurs. Ils ne comptent ni pour l'écran partagé ni pour les votes.
import { LIEUX } from "./plan.js";
import { chemin } from "./collisions.js";

export function creerRobot(alea = Math.random) {
  let route = null, k = 0, pause = 1 + alea() * 4, coince = 0, avant = { x: 0, z: 0 };
  /** Renvoie { dx, dz } (direction dans la ville, 0 = arrêt) et parfois « geste ». amis = vrais joueurs ; peutChercher = droit de calculer une route à cette image. */
  return function penser(m, dt, amis, peutChercher) {
    if (pause > 0) { pause -= dt; return { dx: 0, dz: 0, geste: pause <= 0 && alea() < 0.25 ? (alea() < 0.5 ? "salut" : "danse") : null }; }
    if (!route) {
      if (!peutChercher) return { dx: 0, dz: 0 };
      const pres = amis.length ? amis[Math.floor(alea() * amis.length)] : m, choix = LIEUX.filter((l) => Math.hypot(l.x - pres.x, l.z - pres.z) < 130 && Math.hypot(l.x - m.x, l.z - m.z) < 220), l = choix.length ? choix[Math.floor(alea() * choix.length)] : pres;
      const but = { x: l.x + (alea() - 0.5) * 7, z: l.z + (alea() - 0.5) * 7 }; route = Math.hypot(but.x - m.x, but.z - m.z) < 260 ? chemin(m, but) : null; k = 0; coince = 0; if (!route) pause = 2; return { dx: 0, dz: 0, calcul: true };
    }
    while (k < route.length && Math.hypot(route[k].x - m.x, route[k].z - m.z) < 1.1) k++;
    if (k >= route.length) { route = null; pause = 2 + alea() * 6; return { dx: 0, dz: 0 }; }
    coince = Math.hypot(m.x - avant.x, m.z - avant.z) < dt * 0.6 ? coince + dt : 0; avant = { x: m.x, z: m.z }; if (coince > 1.5) { route = null; pause = 0.5; return { dx: 0, dz: 0 }; }
    const c = route[Math.min(route.length - 1, k + 1)], d = Math.hypot(c.x - m.x, c.z - m.z) || 1; return { dx: (c.x - m.x) / d, dz: (c.z - m.z) / d };
  };
}
