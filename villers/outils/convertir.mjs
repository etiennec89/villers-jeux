// Convertit des coordonnées OpenStreetMap (latitude, longitude) dans le repère du jeu et écrit villers/osm.js.
// node villers/outils/convertir.mjs <plan.json>      (plan.json = { rues: [{ nom, type, points: [[lat, lon], …] }] })
// Rappel du repère : origine = église Saint-Martin, x vers l'est, z vers le sud, 1 unité = 1 mètre du jeu.
import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url";

const ORIGINE = [49.3208195, -0.006285], M_LAT = 111200, M_LON = 72600;
const PROCHE = 460, E1 = 0.5, E2 = 0.15;   // ×0,5 jusqu'à 460 m de l'église, ×0,15 pour la distance au-delà
const lisse = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function projeter(lat, lon) {
  const x = (lon - ORIGINE[1]) * M_LON, z = -(lat - ORIGINE[0]) * M_LAT, r = Math.hypot(x, z) || 1;
  const k = (Math.min(r, PROCHE) * E1 + Math.max(0, r - PROCHE) * E2) / r, X = x * k, Z = z * k;
  // les bâtiments sont à l'échelle 1 dans des rues réduites de moitié : on écarte l'est et l'ouest de 18 m pour loger l'église et sa place
  return [X + 18 * (lisse(4, 14, X) - lisse(4, 14, -X)), Z].map((v) => Math.round(v * 10) / 10);
}

const LIEUX = { mairie: [49.3214634, -0.0054476], office: [49.323079, -0.0056084], casino: [49.3248495, -0.0015484], fanneau: [49.3247272, -0.0011417], paleospace: [49.3278578, 0.0133596],
  gare: [49.3160921, 0.0100223], digue_est: [49.3299995, 0.0096032], meridien: [49.3262, 0] };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const plan = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const rues = plan.rues.map((r) => ({ nom: r.nom.replace(/ \(.*/, ""), osm: +(/way (\d+)/.exec(r.nom) || [])[1] || 0, points: r.points.map((p) => projeter(...p)) }));
  const lieux = Object.fromEntries(Object.entries(LIEUX).map(([k, v]) => [k, projeter(...v)]));
  writeFileSync(new URL("../osm.js", import.meta.url), `// Tracés réels, © les contributeurs d'OpenStreetMap (ODbL), déjà convertis dans le repère du jeu.\n// Écrit par « node villers/outils/convertir.mjs » : ne pas modifier à la main.\nexport const RUES_OSM = [\n${rues.map((r) => "  " + JSON.stringify(r)).join(",\n")}\n];\nexport const LIEUX_OSM = ${JSON.stringify(lieux)};\n`);
  console.log(JSON.stringify(rues, null, 0), "\n", lieux);
}
