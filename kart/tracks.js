/* Villers Kart : les 8 circuits en 3D (loopings, tire-bouchons, ponts, virages relevés, sections). */
import { galeries } from "./galeries.js";
import * as THREE from "./vendor/three.module.min.js";
import { eau, enrichir, texSol, texRoute, GENRES } from "./rendu.js";
import { arbreCone, arbreRond, cheval, jambeCheval, JAMBES, colline, cactus } from "./formes.js";
import { portWaters, portArt, bigShip } from "./portart.js";
import { creerVillers, TRACE, LONGUEUR, SOLS, BORDS } from "./villers.js";
import NOUVEAUX from "./circuits/liste.js";
import { tracer } from "./circuits/grandtour-trace.js";

/* Types de tracés :
   - closed : boucle de 3 tours (forme polaire « polar » ou en huit « huit »), avec loopings / tire-bouchons insérés ;
   - p2p    : d'un point A à un point D en 3 sections (tracé « tortue »). */
const FICHES = [
  { id: "plage", name: "Plage de Villers", emoji: "🏖️", music: "plage", sky: ["#5fb4ff", "#d8f0ff"], fog: "#cfeaff", fogFar: 520,
    ground: ["#e8d39b", "#dcc283"], road: "#6c6c74", curb: ["#e63946", "#ffffff"], w: 17, type: "closed",
    path: [[220, 0, 0], [110, 180, 0.1], [80, -60, 0.06], [80, 60, 0.02], [120, 0, -0.1, "ramp"], [100, 90, -0.04], [50, 45, 0], [50, -90, 0.03], [50, 45, 0.05], [150, 0, 0.02], [110, 90, -0.06], [140, 0, 0]],
    bank: 1, loops: [], corks: [], ramps: [], fixed: "chateau", hills: 0, obst: "crabe", deco: "plage" },
  { id: "falaises", name: "Falaises des Vaches Noires", emoji: "🐄", music: "falaises", sky: ["#6f93b8", "#c9d6df"], fog: "#b9c8d2", fogFar: 460,
    ground: ["#5d8c3a", "#4f7b31"], road: "#5b5b60", curb: ["#222222", "#f1f1f1"], w: 16, type: "closed",
    path: [[150, 0, 0.04], [120, 120, 0.12], [150, 0, 0.18], [100, -80, 0.12], [80, 0, 0.04, "ramp"], [120, 200, -0.05], [150, 0, -0.16], [110, 120, -0.12], [120, 0, -0.05], [60, 0, 0]], bank: 1.2, loops: [], corks: [], ramps: [], fixed: "rocherfixe", hills: 40, obst: "rocher", deco: "falaises" },
  { id: "foret", name: "Forêt des pommiers", emoji: "🍎", music: "foret", sky: ["#7cc7ff", "#e9f6e2"], fog: "#c8e3c0", fogFar: 360,
    ground: ["#3f8a3a", "#367a32"], road: "#74685a", curb: ["#f4d35e", "#7a4b2a"], w: 16, type: "closed",
    path: [[120, 0, 0.05], [80, 90, 0.1], [85, -120, 0.1], [85, 120, 0.07], [90, 0, -0.05, "ramp"], [90, 60, -0.08], [110, 0, 0, "pont"], [40, 0, 0.04], [300, -360, 0.11, "helix"], [70, 0, -0.06], [70, -90, -0.1], [70, 90, -0.12], [80, 120, -0.1], [120, 0, -0.05], [90, 90, -0.02], [60, -60, 0], [60, 60, 0], [100, 0, 0]],
    bank: 1.2, loops: [], corks: [], ramps: [], fixed: "botte", hills: 30, obst: "tronc", deco: "foret", bigTree: true, apples: true },
  { id: "neige", name: "Station des neiges", emoji: "⛄", music: "neige", sky: ["#8fb8e8", "#f2f7ff"], fog: "#e6eef8", fogFar: 520,
    ground: ["#f4f8ff", "#e3ecf7"], road: "#7d8794", curb: ["#2a6fdb", "#ffffff"], w: 16, type: "p2p", slopeK: 0.5,
    path: [[60, 0, -0.04], [90, 0, -0.12], [120, 70, -0.18], [100, -95, -0.2], [70, 0, -0.24, "ramp"], [120, 120, -0.15], [80, -40, -0.2], [70, 0, -0.18, "sec"],
      [50, 0, -0.12], [440, 560, -0.13], [70, 0, -0.2, "ramp"], [90, -70, -0.15], [40, 0, -0.15, "sec"],
      [70, 50, -0.18], [70, -100, -0.2], [70, 100, -0.2], [70, -100, -0.2], [60, 50, -0.18], [80, 0, -0.28, "ramp"], [120, 35, -0.1], [80, 0, -0.02], [60, 0, 0]],
    bank: 1.3, loops: [], corks: [], ramps: [], fixed: "glacon", hills: 60, obst: "bonhomme", deco: "neige", ice: true },
  { id: "desert", name: "Dunes du désert", emoji: "🏜️", music: "desert", sky: ["#f2a65a", "#ffe8b0"], fog: "#f7d9a0", fogFar: 480,
    ground: ["#e3a857", "#d69847"], road: "#8a6f55", curb: ["#c0392b", "#f5e6c8"], w: 17, type: "closed",
    path: [[300, 0, 0, "loop"], [160, 180, 0.06], [100, 0, -0.06, "ramp"], [80, -90, 0], [80, 90, 0.05], [120, 0, 0.1], [140, 180, -0.1], [100, 0, 0, "ramp"]],
    bank: 1, loops: [], corks: [], ramps: [], fixed: "cactus", hills: 18, obst: "virevolte", deco: "desert" },
  { id: "ville", name: "Villers by night", emoji: "🌃", music: "ville", sky: ["#070b24", "#2a1f5c"], fog: "#1a1840", fogFar: 380, night: true,
    ground: ["#2b2d3a", "#24252f"], road: "#3a3b45", curb: ["#ffd60a", "#1d1d1d"], w: 16, type: "closed",
    huit: { A: 1.0, B: 0.36, H: 32, extra: [[3, 9, 0.3], [5, 4, 1.0]] }, bank: 1.3, loops: [], corks: [0.62], ramps: [0.2, 0.86], fixed: "cone", hills: 0, obst: "voiture", deco: "ville" },
  { id: "volcan", name: "Volcan rugissant", emoji: "🌋", music: "volcan", sky: ["#2a0d0d", "#a8361b"], fog: "#5a1d12", fogFar: 420, night: true,
    ground: ["#2a2222", "#1f1919"], road: "#4a3f3f", curb: ["#ff6b00", "#2b2b2b"], w: 15, type: "p2p", slopeK: 0.5,
    path: [[80, 0, 0.0], [110, -60, 0.05], [100, 80, 0.06], [70, 0, 0.1, "ramp"], [100, -75, 0.06], [80, 0, 0.04, "sec"],
      [50, 30, 0.06], [440, 540, 0.12, "helix"], [70, 0, 0.0, "sec"],
      [90, -70, -0.1], [90, 60, -0.12], [80, -40, -0.08], [100, 150, -0.04], [70, 0, 0]], p2pLen: 4300, lavaPits: 9, volcanIn: true,
    bank: 1.2, loops: [], corks: [], ramps: [], fixed: "rocherfixe", hills: 35, obst: "boule", deco: "volcan", lava: true },
  { id: "celeste", name: "Route des étoiles", emoji: "🌌", music: "celeste", sky: ["#05010f", "#2d0b4e"], fog: "#14062a", fogFar: 700, night: true,
    ground: null, road: "#2b1f4f", curb: ["#00f5ff", "#ff2bd6"], w: 15, type: "closed",
    path: [[140, 0, 0.1], [280, 360, 0.13, "helix"], [170, 0, -0.02, "loop"], [120, -180, -0.15], [100, 0, 0, "cork"], [120, 180, -0.1], [210, 0, 0.02, "loop"], [70, 0, 0, "ramp"]],
    lenK: 0.7, bank: 1.4, loops: [], corks: [], ramps: [], fixed: "cristal", hills: 0, obst: "comete", deco: "celeste", fall: true },
  { id: "haras", name: "Les Haras", emoji: "🐎", music: "haras", sky: ["#6ec3ff", "#eaf7ff"], fog: "#d6ecf7", fogFar: 520,
    ground: ["#5fae3e", "#4f9a34"], road: "#6a6a70", curb: ["#ffffff", "#2a7a3a"], w: 16, type: "closed", slopeK: 2,
    path: [[160, 0, 0], [80, 180, 0.08], [130, 0, 0.06, "bump"], [80, -180, 0.04], [130, 0, -0.06, "ramp"], [80, 180, -0.04], [160, 0, 0, "bump"], [110, 90, 0.05], [240, 0, -0.06, "pont"], [110, 90, 0]],
    bank: 1.2, loops: [], corks: [], ramps: [], fixed: "botte", hills: 35, obst: "cheval", deco: "haras" },
  { id: "port", name: "Port d'Honfleur", emoji: "⚓", music: "port", sky: ["#58b4f5", "#e2f3ff"], fog: "#cfe8f7", fogFar: 560,
    ground: ["#7cbf4a", "#6aa83e"], road: "#646470", curb: ["#e63946", "#ffffff"], w: 16, type: "closed", slopeK: 2.5,
    path: [[140, 0, 0], [80, 60, 0.01], [85, -90, 0.02], [85, 90, 0.02], [55, 25, 0, "bateau"], [70, -50, 0, "bateau"], [55, 25, 0, "bateau"], [30, 0, 0.03, "bateau"],
      [95, 0, -0.03, "vide"], [85, 100, 0], [80, -40, -0.11, "plongee"], [80, 0, 0, "plongee"], [80, 40, 0.11, "plongee"], [85, 120, 0.01],
      [340, -720, 0.1, "helix"], [30, 0, 0], [120, 0, -0.14, "vide"],
      [140, 0, 0.01, "cork"], [85, -120, 0.01, "raccourci"], [85, 120, -0.01], [100, 90, 0], [95, -60, 0], [100, 50, 0]], lenK: 1.15,
    bank: 1.1, loops: [], corks: [], ramps: [], fixed: "caisse", hills: 0, obst: "crabe", deco: "port", sea: true },
  { id: "chateau", name: "Château de Guillaume", emoji: "🏰", music: "chateau", sky: ["#7fb2e5", "#f0f4f8"], fog: "#d9e2ea", fogFar: 480,
    ground: ["#4f9a3a", "#3f8a32"], road: "#6e6a66", curb: ["#c1121f", "#fdf0d5"], w: 16, type: "closed", slopeK: 2.2,
    path: [[180, 0, 0], [100, 90, 0.04], [80, -70, 0.06], [80, 140, 0.03, "ramp"], [60, -70, 0], [150, 0, -0.04, "bump"], [110, 90, -0.02], [90, 135, 0, "cork"], [90, -45, 0.04], [70, 0, 0.02, "pont"], [150, 0, 0, "chateau"], [110, 90, -0.05], [90, 0, 0]],
    bank: 1.2, loops: [], corks: [], ramps: [], fixed: "tonneau", hills: 30, obst: "tronc", deco: "chateau" },
  { id: "mont", name: "Mont-Saint-Michel", emoji: "⛪", music: "mont", sky: ["#8fb9d8", "#f5ecdc"], fog: "#e3dccd", fogFar: 600,
    ground: ["#c9b98f", "#b8a77c"], road: "#6c6a68", curb: ["#1d3557", "#f1faee"], w: 16, type: "closed", slopeK: 1.5,
    path: [[200, 0, 0, "bump"], [80, 60, 0.04], [420, 540, 0.14, "helix"], [120, -60, 0.0, "ramp"], [200, -120, -0.18], [150, 0, -0.12, "bump"], [100, -60, -0.04], [160, 0, 0]],
    lenK: 1.0, bank: 1.2, loops: [], corks: [], ramps: [], fixed: "rocherfixe", hills: 0, obst: "mouton", deco: "mont", sea: true },
  { id: "villers", name: "Tour de Villers", emoji: "🔔", music: "villers", sky: ["#4fa9f2", "#e6f3fb"], fog: "#d6e9f2", fogFar: 620,
    ground: ["#f8ebca", "#ecdab2"], colline: ["#a3d568", "#8cc655"], road: "#6c6c74", curb: ["#17a9bf", "#ffffff"], w: 12.5, elargi: 0.2, bas: 2.2, type: "closed", path: TRACE, lenK: LONGUEUR / 1800, tunnel: ["vaches"], mot: "La vraie ville, et la baie à marée basse",
    bank: 0.9, loops: [], corks: [], ramps: [], fixed: ["cone", "chateau", "rocherfixe", "botte"], hills: 0, obst: ["voiture", "crabe", "mouton"], deco: "villers",
    creer: creerVillers, sols: SOLS, bords: BORDS, sable: 27, eauPont: 110, penche: (r, i, S) => (i < S[7][0] || i > S[11][0] ? r : r * (i > S[8][0] && i < S[8][1] ? 0.42 : 0.3)) } // la vraie ville : tout le reste est dans villers.js
];

// Version « tout élaboré » : chaque piste a sa galerie souterraine, son bâtiment traversé et/ou ses grandes montées en anti-gravité
const UPGRADES = {"falaises": {"lenK": 1.1, "tunnel": ["roche"], "path": [[150, 0, 0.04], [120, 120, 0.12], [150, 0, 0.12, "tunnel"], [100, -80, 0.12], [80, 0, 0.04, "ramp"], [120, 200, -0.05], [60, 0, 1.1, "mur"], [40, 0, 0, "mur"], [60, 0, -1.1, "mur"], [110, 120, -0.12], [120, 0, -0.05], [60, 0, 0]]}, "foret": {"lenK": 1.12, "tunnel": ["racines"], "salle": ["serre"], "path": [[120, 0, 0.05], [80, 90, 0.1], [85, -120, 0.1], [85, 120, 0.07], [90, 0, -0.05, "ramp"], [90, 60, -0.08], [110, 0, 0, "pont"], [40, 0, 0.04], [300, -360, 0.11, "helix"], [90, 0, -0.06, "tunnel"], [70, -90, -0.1], [70, 90, -0.12], [80, 120, -0.1], [120, 0, 0, "salle"], [90, 90, -0.02], [60, -60, 0], [60, 60, 0], [50, 0, 1.0, "mur"], [40, 0, 0, "mur"], [50, 0, -1.0, "mur"], [100, 0, 0]]}, "neige": {"tunnel": ["glace"], "salle": ["chalet"], "path": [[60, 0, -0.04], [90, 0, -0.12], [120, 70, -0.18], [100, -95, -0.2], [70, 0, -0.24, "ramp"], [120, 120, -0.15], [80, -40, -0.2], [70, 0, -0.18, "sec"], [50, 0, -0.12], [50, 0, -2.2, "mur"], [50, 0, -0.1, "mur"], [440, 560, -0.13], [70, 0, -0.2, "ramp"], [90, -70, -0.15], [40, 0, -0.15, "sec"], [70, 50, -0.18], [70, -100, -0.2], [70, 100, -0.2], [70, -100, -0.2], [60, 50, -0.18], [80, 0, -0.28, "ramp"], [120, 35, -0.1, "tunnel"], [80, 0, -0.02, "salle"], [60, 0, 0]]}, "desert": {"lenK": 1.0, "tunnel": ["tombeau"], "salle": ["souk"], "path": [[300, 0, 0, "loop"], [50, 0, 1.2, "mur"], [40, 0, 0, "mur"], [50, 0, -1.2, "mur"], [160, 180, 0.06], [100, 0, -0.06, "ramp"], [80, -90, 0], [80, 90, 0, "salle"], [120, 0, 0, "tunnel"], [140, 180, -0.1], [100, 0, 0, "ramp"]]}, "ville": {"tunnel": ["metro"], "salle": ["galerie"], "zonesFr": [["tunnel", 0.3, 0.37], ["salle", 0.71, 0.76]]}, "volcan": {"p2pLen": 5250, "tunnel": ["lave"], "salle": ["forge"], "path": [[80, 0, 0.0], [110, -60, 0.05], [100, 80, 0.06], [70, 0, 0.1, "ramp"], [60, 0, 0, "salle"], [100, -75, 0.06], [80, 0, 0.04, "sec"], [50, 30, 0.06], [440, 540, 0.12, "helix"], [70, 0, 0.0, "sec"], [90, -70, -0.1, "tunnel"], [90, 60, -0.12], [80, -40, -0.08], [100, 150, -0.04], [70, 0, 0]]}, "haras": {"lenK": 1.05, "tunnel": ["cave"], "salle": ["grange"], "path": [[160, 0, 0], [80, 180, 0.08], [130, 0, 0.06, "tunnel"], [80, -180, 0.04], [130, 0, -0.06, "ramp"], [80, 180, -0.04], [160, 0, 0, "salle"], [50, 0, 1.1, "mur"], [40, 0, 0, "mur"], [50, 0, -1.1, "mur"], [110, 90, 0.05], [240, 0, -0.06, "pont"], [110, 90, 0]]}, "chateau": {"lenK": 1.08, "tunnel": ["souterrain"], "path": [[180, 0, 0], [100, 90, 0.04], [80, -70, 0.06], [80, 140, 0.03, "ramp"], [60, -70, 0], [150, 0, -0.04, "tunnel"], [110, 90, -0.02], [90, 135, 0, "cork"], [90, -45, 0.04], [50, 0, 1.0, "mur"], [40, 0, 0, "mur"], [50, 0, -1.0, "mur"], [70, 0, 0.02, "pont"], [150, 0, 0, "chateau"], [110, 90, -0.05], [90, 0, 0]]}, "mont": {"lenK": 1.05, "tunnel": ["souterrain"], "salle": ["abbaye"], "path": [[200, 0, 0, "bump"], [80, 60, 0.04], [420, 540, 0.14, "helix"], [120, -60, 0.0, "ramp"], [200, -120, -0.18], [150, 0, -0.12, "tunnel"], [100, -60, -0.04], [80, 0, 0, "salle"], [80, 0, 0]]}, "celeste": {"lenK": 0.75, "tunnel": ["cristal"], "salle": ["station"], "path": [[140, 0, 0.1, "tunnel"], [280, 360, 0.18, "helix"], [170, 0, -0.02, "loop"], [120, -180, -0.15], [100, 0, 0, "cork"], [120, 180, -0.1], [60, 0, 1.5, "mur"], [40, 0, 0, "mur"], [60, 0, -1.5, "mur"], [90, 0, 0, "salle"], [210, 0, 0.02, "loop"], [70, 0, 0, "ramp"]]}, "plage": {"lenK": 1.02, "tunnel": ["grotte"], "salle": ["casino"], "path": [[180, 0, 0], [70, 0, 0, "salle"], [100, 180, 0.12], [60, 0, 1.3, "mur"], [45, 0, 0, "mur"], [60, 0, -1.3, "mur"], [90, -60, 0.0], [80, 60, 0.0], [120, 0, -0.1, "ramp"], [100, 90, -0.04], [110, 0, -0.1, "tunnel"], [60, 45, 0.1], [50, -90, 0.03], [50, 45, 0.0], [150, 0, 0, "loop"], [110, 90, -0.04], [140, 0, 0]]}};
FICHES.forEach((t) => Object.assign(t, UPGRADES[t.id] || {}));

/* Les circuits proposés, dans l'ordre du menu. Les autres restent en réserve : rien n'est supprimé, ils reviennent tous à la suite avec
   kart/?tous=1 ; pour en remettre un au menu, il suffit d'ajouter son nom à la liste. */
const AU_MENU = ["grandtour", "honfleur", "bocage", "neiges", "merveille", "nocturne"];
const RANGES = [...FICHES, ...NOUVEAUX], choix = AU_MENU.map((id) => RANGES.find((t) => t.id === id)).filter(Boolean);
export const TRACKS = /[?&]tous=1/.test(globalThis.location ? location.search : "") ? [...choix, ...RANGES.filter((t) => !choix.includes(t)).map((t) => (choix.some((q) => q.name === t.name) ? Object.assign({}, t, { name: t.name + " (d'avant)" }) : t))] : choix;

const TARGET_LEN = 1800, SPACING = 2, SL = 0.55;
function profH(prof, u) {
  const n = prof.length; u = ((u % 1) + 1) % 1;
  let k = n - 1; for (let i = 0; i < n; i++) if (prof[i][0] <= u) k = i;
  const P = (j) => { const q = ((j % n) + n) % n, w = Math.floor(j / n); return [prof[q][0] + w, prof[q][1]]; };
  const p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2);
  const t = (u - p1[0]) / ((p2[0] - p1[0]) || 1);
  const m1 = (p2[1] - p0[1]) / ((p2[0] - p0[0]) || 1) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / ((p3[0] - p1[0]) || 1) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
function vnoise(x, z) { return Math.sin(x * 0.013 + Math.sin(z * 0.011) * 2) * 0.5 + Math.sin(z * 0.017 + Math.cos(x * 0.009) * 2.3) * 0.35 + Math.sin((x + z) * 0.031) * 0.15; }

function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function canvasTex(w, h, draw, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = 4; return t;
}
function noiseTex(c1, c2, rep, dots) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (dots || 2200); i++) { g.fillStyle = Math.random() < 0.5 ? c2 : c1; g.globalAlpha = 0.25 + Math.random() * 0.5; const s = 1 + Math.random() * 4; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
    g.globalAlpha = 1;
  }, rep);
}
function lambert(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})); }


const V3 = THREE.Vector3;
/* ---------- génération de la ligne centrale ---------- */
function polarPoints(def) {
  const NP = 120, ctrl = [];
  for (let i = 0; i < NP; i++) {
    const a = (i / NP) * Math.PI * 2;
    if (def.huit) {
      const H = def.huit; let y = H.H * (1 - Math.cos(a)) / 2; (H.extra || []).forEach(([k, amp, ph]) => { y += amp * Math.sin(k * a + ph) * (1 - Math.abs(Math.cos(a)) ** 8); });
      ctrl.push(new V3(Math.sin(a) * H.A, y, Math.sin(2 * a) * H.B));
    } else {
      let r = 1; def.shape.h.forEach(([k, amp, ph]) => { r += amp * Math.sin(k * a + ph); });
      ctrl.push(new V3(Math.cos(a) * r * def.shape.sx, profH(def.prof, i / NP) * (def.hmul || 1), Math.sin(a) * r * def.shape.sz));
    }
  }
  let curve;
  const fit = () => { for (let it = 0; it < 6; it++) { curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal"); const k = TARGET_LEN / curve.getLength(); ctrl.forEach((p) => { p.x *= k; p.z *= k; }); } };
  for (let pass = 0; pass < 3; pass++) {
    fit(); curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
    const sp = curve.getSpacedPoints(500); let ms = 0;
    for (let i = 0; i < 500; i++) { const a = sp[i], b = sp[i + 1]; ms = Math.max(ms, Math.abs(b.y - a.y) / (Math.hypot(b.x - a.x, b.z - a.z) || 1)); }
    if (ms > 0.3) ctrl.forEach((p) => { p.y *= 0.3 / ms; }); else break;
  }
  fit(); curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
  const n = Math.round(curve.getLength() / SPACING), pts = curve.getSpacedPoints(n); pts.pop();
  return pts;
}
function turtlePoints(def, closed) {
  const marks = { ramps: [], secs: [], helix: [], loops: [], corks: [], bumps: [], zones: [], segs: [] };
  const tot = def.path.reduce((a, q) => a + q[0], 0), K = closed ? TARGET_LEN * (def.lenK || 0.95) / tot : (def.p2pLen || 5200) / tot, SK = def.slopeK || 1;
  let pts = [], p = new V3(0, 0, 0), yaw = 0, slope = def.path[0][2] * (def.slopeK || 1);
  pts.push(p.clone());
  def.path.forEach(([len0, ydeg, s10, flag]) => {
    const s1 = s10 * SK, len = len0 * K, s0 = slope, n = Math.round(len), dy = (ydeg * Math.PI / 180) / n, i0 = pts.length - 1;
    for (let i = 1; i <= n; i++) { const t = i / n; slope = s0 + (s1 - s0) * (t * t * (3 - 2 * t)); yaw += dy; p = p.clone().add(new V3(Math.cos(yaw), slope, Math.sin(yaw)).normalize()); pts.push(p); }
    const iE = pts.length - 1, iM = Math.round((i0 + iE) / 2); marks.segs.push([i0, iE]);
    if (flag === "ramp") marks.ramps.push(iE - 12);
    if (flag === "sec") marks.secs.push(iE);
    if (flag === "helix") marks.helix.push([i0, iE]);
    if (flag === "loop") marks.loops.push(iM);
    if (flag === "cork") marks.corks.push(iM);
    if (flag === "bump") marks.bumps.push(iM);
    // zones spéciales (pont, château, bateau…) : des segments consécutifs de même type sont réunis
    if (["pont", "chateau", "bateau", "vide", "plongee", "raccourci", "tunnel", "salle", "mur", "levis"].includes(flag)) { const z = marks.zones[marks.zones.length - 1]; if (z && z[0] === flag && z[2] === i0) z[2] = iE; else marks.zones.push([flag, i0, iE]); }
  });
  marks.bumps.forEach((c) => { for (let o = -9; o <= 9; o++) { const q = pts[c + o]; if (q) q.y += 1.6 * (1 + Math.cos(Math.PI * o / 9)) / 2; } });
  if (closed) { // referme la boucle : l'écart est réparti tout le long
    pts.pop(); const n = pts.length, e = p.clone().sub(pts[0]);
    pts = pts.map((q, i) => q.clone().addScaledVector(e, -i / n));
  }
  return { pts, marks };
}
/* tracé posé sur un vrai plan : def.points = [x, z, rayon du virage, hauteur, { l: largeur, g: genre du tronçon }] */
function pointsTrace(def) {
  const T = tracer(def.points), pts = Array.from(T.x, (x, i) => new V3(x, T.y[i], T.z[i])), marks = { ramps: [], secs: [], helix: [], loops: [], corks: [], bumps: [], zones: [], segs: T.segs };
  def.points.forEach(([, , , , o], k) => { const g = o && o.g, [a, b] = T.segs[k]; if (g === "ramp") marks.ramps.push(b - 12); else if (g === "bump") marks.bumps.push((a + b) >> 1); else if (g) marks.zones.push([g, a, b]); });
  marks.bumps.forEach((c) => { for (let o = -9; o <= 9; o++) pts[(c + o + pts.length) % pts.length].y += 1.6 * (1 + Math.cos(Math.PI * o / 9)) / 2; });
  return { pts, marks };
}
/* insertion d'un looping au point d'indice c (rayon r, décalage latéral w) */
function insertLoop(pts, c, closed, r, w) {
  const N = pts.length, idx = (i) => closed ? (i + N) % N : Math.max(0, Math.min(N - 1, i));
  const T = pts[idx(c + 3)].clone().sub(pts[idx(c - 3)]); T.y = 0; T.normalize();
  const Rh = new V3(-T.z, 0, T.x), RAMP = 55, out = [];
  const sm = (t) => t * t * (3 - 2 * t);
  for (let i = 0; i < N; i++) {
    let rel = i - c; if (closed) { if (rel > N / 2) rel -= N; if (rel < -N / 2) rel += N; }
    // décalage latéral terminé AVANT le looping (la boucle déborde de r vers l'arrière), maintenu un peu après
    const B = Math.ceil(r / SPACING) + 8;
    let lat = 0; if (rel > -RAMP - B && rel <= -B) lat = -w / 2 * sm((rel + RAMP + B) / RAMP); else if (rel > -B && rel <= 0) lat = -w / 2;
    if (rel > 0 && rel <= B) lat = w / 2; else if (rel > B && rel < RAMP + B) lat = w / 2 * (1 - sm((rel - B) / RAMP));
    out.push(pts[i].clone().addScaledVector(Rh, lat));
    if (i === c) {
      const n = Math.round(2 * Math.PI * r / SPACING * 1.05), P = pts[c];
      for (let j = 1; j < n; j++) { const t = j / n, a = 2 * Math.PI * t; out.push(P.clone().addScaledVector(T, r * Math.sin(a)).add(new V3(0, r * (1 - Math.cos(a)), 0)).addScaledVector(Rh, -w / 2 + w * t)); }
      out.push(P.clone().addScaledVector(Rh, w / 2));
    }
  }
  return out;
}
function smoothArr(a, win, closed) {
  const N = a.length, o = new Float32Array(N);
  for (let i = 0; i < N; i++) { let s = 0, c = 0; for (let k = -win; k <= win; k++) { let j = i + k; if (closed) j = (j + N) % N; else if (j < 0 || j >= N) continue; s += a[j]; c++; } o[i] = s / c; }
  return o;
}

export function buildTrack(def, scene) {
  const R = rnd(def.id.length * 977 + def.id.charCodeAt(0) * 131);
  const group = new THREE.Group(); scene.add(group);
  const closed = def.type !== "p2p";
  /* ---------- tracé ---------- */
  let pts, marks = { ramps: [], secs: [], helix: [], loops: [], corks: [], bumps: [] };
  if (def.points) { const t = pointsTrace(def); pts = t.pts; marks = t.marks; }
  else if (def.path) { const t = turtlePoints(def, closed); pts = t.pts; marks = t.marks; }
  else pts = polarPoints(def);
  // loopings (insérés en partant de la fin pour garder les repères valides)
  const loopIdx = marks.loops.concat((def.loops || []).map((u) => Math.floor(pts.length * u))).sort((a, b) => b - a);
  // entrée et sortie du looping bien séparées : deux routes complètes côte à côte, sans se chevaucher
  const LOOPW = def.w * 1.5 + 2 * (1.6 + 3.2) + 11;
  let loopZones = [];
  loopIdx.forEach((c) => {
    const before = pts.length; pts = insertLoop(pts, c, closed, 26, LOOPW); const add = pts.length - before;
    loopZones = loopZones.map(([a, b]) => [a > c ? a + add : a, b > c ? b + add : b]); loopZones.push([c - 80, c + add + 80]);
    ["ramps", "secs", "corks", "bumps"].forEach((k) => { marks[k] = marks[k].map((i) => (i > c ? i + add : i)); });
    marks.helix = marks.helix.map(([a, b]) => [a > c ? a + add : a, b > c ? b + add : b]);
    marks.zones = marks.zones.map(([f, a, b]) => [f, a > c ? a + add : a, b > c ? b + add : b]); if (marks.segs) marks.segs = marks.segs.map(([a, b]) => [a > c ? a + add : a, b > c ? b + add : b]);
  });
  const corkFr = marks.corks.map((i) => i / pts.length).concat(def.corks || []);
  // lissage léger + rééchantillonnage régulier
  const cv = new THREE.CatmullRomCurve3(pts, closed, "centripetal");
  const L = cv.getLength(), N = Math.round(L / SPACING);
  const sp = cv.getSpacedPoints(closed ? N : N - 1); if (closed) sp.pop();
  marks.zones = marks.zones || []; const scaleIdx = sp.length / pts.length; marks.loops = []; loopZones = loopZones.map(([a, b]) => [Math.round(a * scaleIdx), Math.round(b * scaleIdx)]); marks.bumps = (marks.bumps || []).map((i) => Math.round(i * scaleIdx)); marks.ramps = marks.ramps.map((i) => Math.round(i * scaleIdx)); marks.secs = marks.secs.map((i) => Math.round(i * scaleIdx)); marks.helix = marks.helix.map(([a, b]) => [Math.round(a * scaleIdx), Math.round(b * scaleIdx)]); marks.zones = marks.zones.map(([f, a, b]) => [f, Math.round(a * scaleIdx), Math.round(b * scaleIdx)]);
  const n = sp.length, SEGS = (marks.segs || []).map(([a, b]) => [Math.round(a * scaleIdx), Math.round(b * scaleIdx)]); // tronçons du tracé
  (def.zonesFr || []).forEach(([f, a2, b2]) => marks.zones.push([f, Math.round(a2 * n), Math.round(b2 * n)]));
  const P = sp, Tg = [], Up = [];
  for (let i = 0; i < n; i++) { const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; Tg.push(b.clone().sub(a).normalize()); }
  // repère par transport parallèle (suit naturellement loopings et pentes)
  let u = new V3(0, 1, 0); u.addScaledVector(Tg[0], -u.dot(Tg[0])).normalize(); Up.push(u.clone());
  for (let i = 1; i < n; i++) { const q = new THREE.Quaternion().setFromUnitVectors(Tg[i - 1], Tg[i]); u = Up[i - 1].clone().applyQuaternion(q); u.addScaledVector(Tg[i], -u.dot(Tg[i])).normalize(); Up.push(u); }
  if (closed) { // correction d'holonomie pour reboucler
    const q = new THREE.Quaternion().setFromUnitVectors(Tg[n - 1], Tg[0]); const uE = Up[n - 1].clone().applyQuaternion(q);
    const rr = new V3().crossVectors(Tg[0], Up[0]); const ang = Math.atan2(uE.dot(rr), uE.dot(Up[0]));
    for (let i = 0; i < n; i++) Up[i].applyAxisAngle(Tg[i], -ang * i / n);
  }
  // la normale reste alignée sur la verticale (sinon les virages en montée la font dériver) ;
  // dans les loopings, on la transporte depuis l'entrée et on recolle en douceur à la sortie
  { const wv = new Uint8Array(n).fill(1);
    for (let i = 0; i < n; i++) if (Math.abs(Tg[i].y) > 0.86) for (let o = -70; o <= 70; o++) wv[closed ? ((i + o) % n + n) % n : Math.max(0, Math.min(n - 1, i + o))] = 0;
    for (let i = 0; i < n; i++) if (wv[i]) { const T0 = Tg[i]; Up[i].set(0, 1, 0).addScaledVector(T0, -T0.y).normalize(); }
    const J2 = (i) => closed ? ((i % n) + n) % n : i;
    let i0 = 0; if (closed) { while (i0 < n && !wv[i0]) i0++; } // départ hors looping
    for (let k = 0; k < n; k++) { const i = J2(i0 + k); if (wv[i] || (!closed && i === 0)) continue;
      // début d'un tronçon looping : i ; on cherche sa fin
      let len = 0; while (len < n && !wv[J2(i + len)]) len++; const prev = J2(i - 1), nxt = J2(i + len);
      let u = Up[prev].clone(); const seg = [];
      for (let m = 0; m < len; m++) { const a2 = J2(i + m - 1), b2 = J2(i + m), q = new THREE.Quaternion().setFromUnitVectors(Tg[a2], Tg[b2]); u = u.clone().applyQuaternion(q); u.addScaledVector(Tg[b2], -u.dot(Tg[b2])).normalize(); seg.push(u); }
      const qe = new THREE.Quaternion().setFromUnitVectors(Tg[J2(i + len - 1)], Tg[nxt]), ue = seg.length ? seg[seg.length - 1].clone().applyQuaternion(qe) : Up[prev].clone();
      const rr = new V3().crossVectors(Tg[nxt], Up[nxt]), err = Math.atan2(ue.dot(rr), ue.dot(Up[nxt]));
      for (let m = 0; m < len; m++) { const b2 = J2(i + m); Up[b2] = seg[m].applyAxisAngle(Tg[b2], -err * (m + 1) / (len + 1)); }
      k += len; }
  }
  // courbure de lacet (autour de la normale) pour le virage relevé et la conduite
  const kyRaw = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = closed ? (i + 1) % n : Math.min(n - 1, i + 1); const c = new V3().crossVectors(Tg[i], Tg[j]); kyRaw[i] = Math.atan2(c.dot(Up[i]), Tg[i].dot(Tg[j])) / SPACING; }
  // roulis : virages relevés + tire-bouchons
  const roll = smoothArr(kyRaw.map((k) => Math.max(-0.5, Math.min(0.5, -k * 14 * (def.bank || 0)))).map((r, i) => (def.penche ? def.penche(r, i, SEGS) : r)), 14, closed);
  corkFr.forEach((uu) => { const c = Math.floor(n * uu), half = def.demiVrille || 55; for (let o = -half; o <= half; o++) { const i = closed ? (c + o + n) % n : Math.max(0, Math.min(n - 1, c + o)); const t = (o + half) / (2 * half); roll[i] += Math.PI * 2 * t * t * (3 - 2 * t); } });
  // après un tire-bouchon, le roulis vaut +2π : identique à 0
  const px = new Float32Array(n), py = new Float32Array(n), pz = new Float32Array(n), tx = new Float32Array(n), ty = new Float32Array(n), tz = new Float32Array(n);
  const ux = new Float32Array(n), uy = new Float32Array(n), uz = new Float32Array(n), rx = new Float32Array(n), ry = new Float32Array(n), rz = new Float32Array(n);
  const nx = new Float32Array(n), nz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const U = Up[i].clone().applyAxisAngle(Tg[i], roll[i] % (Math.PI * 2)), Rv = new V3().crossVectors(Tg[i], U).normalize();
    px[i] = P[i].x; py[i] = P[i].y; pz[i] = P[i].z; tx[i] = Tg[i].x; ty[i] = Tg[i].y; tz[i] = Tg[i].z;
    ux[i] = U.x; uy[i] = U.y; uz[i] = U.z; rx[i] = Rv.x; ry[i] = Rv.y; rz[i] = Rv.z;
    const hl = Math.hypot(Rv.x, Rv.z) || 1; nx[i] = Rv.x / hl; nz[i] = Rv.z / hl;
  }
  const ky = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = closed ? (i + 1) % n : Math.min(n - 1, i + 1); const a = new V3(tx[i], ty[i], tz[i]), b = new V3(tx[j], ty[j], tz[j]); const c = new V3().crossVectors(a, b); ky[i] = Math.atan2(c.dot(new V3(ux[i], uy[i], uz[i])), a.dot(b)) / SPACING; }
  { const sm = smoothArr(ky, 2, closed); ky.set(sm); } // pas de coup de volant brutal aux raccords des loopings
  const LL = n * SPACING;
  let minY = Infinity, maxY = -Infinity, maxR = 0, minR = Infinity, cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += px[i] / n; cz += pz[i] / n; }
  for (let i = 0; i < n; i++) { minY = Math.min(minY, py[i]); maxY = Math.max(maxY, py[i]); const r = Math.hypot(px[i] - cx, pz[i] - cz); maxR = Math.max(maxR, r); minR = Math.min(minR, r); }
  // recentrer
  for (let i = 0; i < n; i++) { px[i] -= cx; pz[i] -= cz; }
  const W0 = def.w * 1.5, CURB = 1.6, BAND = def.bas == null ? 3.2 : def.bas;
  const kys = smoothArr(ky.map((v) => Math.abs(v)), 20, closed);
  let HW = new Float32Array(n); for (let i = 0; i < n; i++) { const f = 1.0 + (def.elargi == null ? 0.34 : def.elargi) * (1 - Math.min(1, kys[i] * 38)); HW[i] = W0 / 2 * f; }
  if (def.points) def.points.forEach((q, k) => { if (q[4] && q[4].l) for (let i = SEGS[k][0]; i < SEGS[k][1]; i++) HW[i % n] *= q[4].l; });
  if (def.path) def.path.forEach((q, k) => { if (q[4] && SEGS[k]) for (let i = SEGS[k][0]; i < SEGS[k][1]; i++) HW[closed ? i % n : Math.min(n - 1, i)] *= q[4]; }); // cinquième valeur d'un tronçon : sa largeur
  for (let i = 0; i < n; i++) { const near0 = closed ? Math.min(i, n - i) : i; if (near0 < 45) HW[i] = Math.max(HW[i], W0 / 2 * 1.32); }
  // autour des loopings : largeur normale (pas d'élargissement) pour que l'entrée et la sortie ne se touchent pas
  loopZones.forEach(([a, b]) => { for (let i = a; i <= b; i++) { const j = closed ? (i % n + n) % n : i; if (j >= 0 && j < n) HW[j] = Math.min(HW[j], W0 / 2); } });
  // Port : la rampe en spirale de la grue géante est plus étroite (largeur normale), pour laisser la place au mât au centre
  if (def.id === "port") marks.helix.forEach(([a, b]) => { for (let i = a - 6; i <= b + 6; i++) { const j = closed ? (i % n + n) % n : i; if (j >= 0 && j < n) HW[j] = Math.min(HW[j], W0 / 2 * 0.68); } });
  HW = smoothArr(HW, 18, closed);
  loopZones.forEach(([a, b]) => { for (let i = a + 20; i <= b - 20; i++) { const j = closed ? (i % n + n) % n : i; if (j >= 0 && j < n) HW[j] = Math.min(HW[j], W0 / 2); } });
  const AGF = new Uint8Array(n); { const inH = (i) => marks.helix.some(([a2, b2]) => i >= a2 - 6 && i <= b2 + 6);
    for (let i = 0; i < n; i++) if (uy[i] < 0.86 || Math.abs(ty[i]) > 0.24 || inH(i)) AGF[i] = 1;
    loopZones.forEach(([a2, b2]) => { for (let i = a2 + 30; i <= b2 - 30; i++) AGF[closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))] = 1; });
    (marks.zones || []).forEach(([f, a2, b2]) => { if (f === "mur") for (let i = a2 - 8; i <= b2 + 8; i++) AGF[closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))] = 1; });
    const sm = smoothArr(Array.from(AGF), 6, closed); for (let i = 0; i < n; i++) AGF[i] = sm[i] > 0.3 ? 1 : 0; }
  const HE = HW.map((h) => h + CURB), HB0 = HW.map((h) => h + CURB + BAND), HBP = HB0.slice(), HBN = HB0.slice();
  const ZONES = marks.zones || [];
  const zoneOf = (i) => { for (const z of ZONES) if (i >= z[1] && i <= z[2]) return z[0]; return null; };
  ZONES.filter((z) => z[0] === "raccourci").forEach(([, a, b]) => { const im = Math.round((a + b) / 2), jm = closed ? (im + 14) % n : Math.min(n - 1, im + 14);
    const sideP = [px[im] + rx[im] * 10, pz[im] + rz[im] * 10], sideN = [px[im] - rx[im] * 10, pz[im] - rz[im] * 10];
    const inP = Math.hypot(sideP[0] - px[jm], sideP[1] - pz[jm]) < Math.hypot(sideN[0] - px[jm], sideN[1] - pz[jm]) ? 1 : -1; // côté intérieur du virage
    for (let i = a - 12; i <= b + 12; i++) { const j = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)), t = Math.min(1, Math.min(i - (a - 12), b + 12 - i) / 12) ; const ext = (def.sable || 24) * Math.max(0, t);
      if (inP > 0) HBP[j] = Math.max(HBP[j], HB0[j] + ext); else HBN[j] = Math.max(HBN[j], HB0[j] + ext); } });
  const HB = HB0.map((h, i) => Math.max(HBP[i], HBN[i]));
  const GAP = new Uint8Array(n); ZONES.filter((z) => z[0] === "vide").forEach(([, a, b]) => { for (let i = a; i <= b; i++) GAP[(i + n) % n] = 1; });
  const LEVIS = ZONES.filter((z) => z[0] === "levis"); LEVIS.forEach(([, a, b]) => { for (let i = a; i <= b; i++) GAP[(i + n) % n] = 1; }); // pont-levis : la route n'est pas dessinée (le circuit pose son tablier mobile), mais on y roule toujours
  const half = W0 / 2, W = W0, BAR = Math.max(...HB), LARG = def.creer ? Math.max(...HB0) : BAR, E = half + CURB; let lowE = minY; for (let i = 0; i < n; i++) lowE = Math.min(lowE, py[i] - Math.abs(ry[i]) * HB[i]); const groundY = lowE - 3;

  /* ---------- outils de repère ---------- */
  const wrapS = (s) => closed ? ((s % LL) + LL) % LL : Math.max(0, Math.min(LL - SPACING * 1.01, s));
  function frame(s) {
    s = wrapS(s); const f = s / SPACING, i = Math.floor(f), j = closed ? (i + 1) % n : Math.min(n - 1, i + 1), t = f - i;
    const L2 = (a) => a[i] + (a[j] - a[i]) * t;
    const T = new V3(L2(tx), L2(ty), L2(tz)).normalize(), U = new V3(L2(ux), L2(uy), L2(uz)).normalize(), Rv = new V3(L2(rx), L2(ry), L2(rz)).normalize();
    return { p: new V3(L2(px), L2(py), L2(pz)), T, U, R: Rv, i };
  }
  function posAt(s, d, h) { const f = frame(s); return f.p.addScaledVector(f.R, d || 0).addScaledVector(f.U, h || 0); }
  const kyAt = (s) => ky[Math.floor(wrapS(s) / SPACING)];
  const ix = (s) => Math.floor(wrapS(s) / SPACING), halfAt = (s) => HW[ix(s)], EAt = (s) => HE[ix(s)], BARAt = (s, sg) => (sg > 0 ? HBP : sg < 0 ? HBN : HB)[ix(s)], gapAt = (s) => GAP[ix(s)] === 1;
  const at = (j, lat, dy) => [px[j] + rx[j] * lat + ux[j] * (dy || 0), py[j] + ry[j] * lat + uy[j] * (dy || 0), pz[j] + rz[j] * lat + uz[j] * (dy || 0)];
  const dS = (a, b) => { let d = a - b; if (closed) { if (d > LL / 2) d -= LL; if (d < -LL / 2) d += LL; } return d; };
  const upright = (i) => uy[i] > 0.75;

  const anim = [], VV = def.creer ? def.creer({ def, cx, cz, n, closed, px, py, pz, tx, ty, tz, nx, nz, rx, rz, ry, uy, HW, HB, HB0, HBP, HBN, segs: SEGS, marks, zones: ZONES, SPACING, groundY, maxR, at, near: (x, z, r) => near(x, z, r) }) : null;
  /* ---------- route ---------- */
  const roadTex = def.id === "port"
    ? canvasTex(1024, 1024, (g, w, h) => { // pavés chauds du quai
      g.fillStyle = "#a7856a"; g.fillRect(0, 0, w, h); let sd = 5; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      const rows = 40, ch = h / rows; for (let k = 0; k < rows; k++) { const off = k % 2 ? ch * 0.6 : 0; for (let x = -ch; x < w + ch; x += ch * 1.2) { const t = 0.88 + r() * 0.22, c = r() < 0.2 ? [222, 196, 168] : [206, 172, 140];
        g.fillStyle = `rgb(${c[0] * t | 0},${c[1] * t | 0},${c[2] * t | 0})`; g.beginPath(); g.roundRect(x + off + 2, k * ch + 2, ch * 1.2 - 4, ch - 4, 6); g.fill(); g.fillStyle = "rgba(255,255,255,0.14)"; g.beginPath(); g.roundRect(x + off + 5, k * ch + 4, ch * 1.2 - 12, ch * 0.28, 5); g.fill(); } }
      g.fillStyle = "#f4ead8"; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h); })
    : def.id === "celeste"
    ? canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#3b1b7a"); gr.addColorStop(0.5, "#1a0f3d"); gr.addColorStop(1, "#3b1b7a"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = "#7af6ff55"; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = "#ffffff22"; g.fillRect(w / 2 - 1, 0, 2, h); }, null)
    : texRoute(def);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const strip = (A, B, colorFn, uvScale) => {
    const pos = [], col = [], uv = [], idx = []; const M = closed ? n : n - 1;
    for (let i = 0; i <= M; i++) {
      const j = i % n, a = A(j), b = B(j); pos.push(...a, ...b);
      const c = colorFn ? colorFn(j) : [1, 1, 1]; col.push(...c, ...c);
      uv.push(0, i * SPACING / (uvScale || 12), 1, i * SPACING / (uvScale || 12));
      if (i < M && !GAP[j] && !GAP[(j + 1) % n]) { const o = i * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const roadMat = enrichir(new THREE.MeshLambertMaterial({ map: roadTex, side: THREE.DoubleSide, emissive: def.id === "celeste" ? new THREE.Color("#2a1060") : def.night ? new THREE.Color("#111118") : 0x000000 }), { force: 0.16, echelle: 0.011 });
  group.add(new THREE.Mesh(strip((j) => at(j, -HW[j], 0.02), (j) => at(j, HW[j], 0.02), null, def.id === "port" || def.id === "celeste" ? 14 : 28), roadMat));
  if (def.id === "port") { // pont du voilier en planches de bois (même géométrie que la route)
    const deckTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#7a4f2a"; g.fillRect(0, 0, w, h); let sd = 9; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let x = 0; x < w; x += 10) { let y = -r() * 120; while (y < h) { const L2 = 60 + r() * 90, t = 0.85 + r() * 0.25; g.fillStyle = `rgb(${196 * t | 0},${140 * t | 0},${88 * t | 0})`; g.fillRect(x + 1, y + 1, 8, L2 - 2); g.fillStyle = "rgba(255,230,190,0.18)"; g.fillRect(x + 2, y + 2, 2, L2 - 4); g.fillStyle = "rgba(60,30,10,0.5)"; g.fillRect(x + 4, y + 5, 2, 2); g.fillRect(x + 4, y + L2 - 7, 2, 2); y += L2; } }
      g.fillStyle = "#f1faee"; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); }, null); deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping;
    const deckMat = new THREE.MeshLambertMaterial({ map: deckTex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    marks.zones.filter((z) => z[0] === "bateau").forEach(([, a, b]) => { const keep = GAP.slice(); for (let i = 0; i < n; i++) GAP[i] = i >= a - 2 && i < b + 2 ? keep[i] : 1;
      group.add(new THREE.Mesh(strip((j) => at(j, -HW[j], 0.03), (j) => at(j, HW[j], 0.03), null, 10), deckMat)); for (let i = 0; i < n; i++) GAP[i] = keep[i]; });
  }
  // revêtements par tronçons : [premier, dernier, style de PISTES dans rendu.js]
  const surTroncons = (a, b, f) => { if (!SEGS[a] || !SEGS[b]) return; const keep = GAP.slice(), i0 = SEGS[a][0], i1 = SEGS[b][1]; for (let i = 0; i < n; i++) GAP[i] = i >= i0 && i < i1 ? keep[i] : 1; f(); GAP.set(keep); };
  (def.sols || []).forEach(([a, b, style]) => { const t = texRoute(Object.assign({}, def, { piste: style })); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    surTroncons(a, b, () => group.add(new THREE.Mesh(strip((j) => at(j, -HW[j], 0.03), (j) => at(j, HW[j], 0.03), null, 28), enrichir(new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: def.night ? new THREE.Color("#111118") : 0x000000 }), { force: 0.16, echelle: 0.011 })))); });
  const cA = new THREE.Color(def.curb[0]), cB = new THREE.Color(def.curb[1]);
  const curbCol = (j) => { const c = Math.floor(j / 2) % 2 ? cA : cB; return [c.r, c.g, c.b]; };
  const curbMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: def.night ? new THREE.Color("#333") : 0x000000 });
  group.add(new THREE.Mesh(strip((j) => at(j, HW[j], 0.05), (j) => at(j, HE[j], 0.05), curbCol), curbMat));
  group.add(new THREE.Mesh(strip((j) => at(j, -HE[j], 0.05), (j) => at(j, -HW[j], 0.05), curbCol), curbMat));
  // dessous de la piste (visible dans les loopings et sous les ponts) ; dalle plus mince au port : la spirale de la grue y laisse juste 6,5 m
  const EP = def.id === "port" ? 0.45 : 0.7, underMat = new THREE.MeshLambertMaterial({ color: def.dessous || (def.id === "celeste" ? "#12052b" : "#5c5650"), side: THREE.DoubleSide }); underMat.userData.portee = true; // la dalle porte l'ombre de la route
  if (def.fall) {
    { // barrières néon dans les sections anti-gravité (on ne tombe pas d'un mur ou d'une spirale)
      const bm = new THREE.MeshBasicMaterial({ color: "#00f5ff", side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), save = GAP.slice(); for (let j = 0; j < n; j++) GAP[j] = AGF[j] ? 0 : 1;
      group.add(new THREE.Mesh(strip((j) => at(j, HE[j] + 0.3, 0), (j) => at(j, HE[j] + 0.3, 1.4), null, 8), bm)); group.add(new THREE.Mesh(strip((j) => at(j, -HE[j] - 0.3, 1.4), (j) => at(j, -HE[j] - 0.3, 0), null, 8), bm));
      GAP.set(save); anim.push((t) => { bm.opacity = 0.45 + 0.2 * Math.sin(t * 4); }); }
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    group.add(new THREE.Mesh(strip((j) => at(j, HE[j], -0.8), (j) => at(j, HE[j], 0.06), curbCol), glow));
    group.add(new THREE.Mesh(strip((j) => at(j, -HE[j], 0.06), (j) => at(j, -HE[j], -0.8), curbCol), glow));
    group.add(new THREE.Mesh(strip((j) => at(j, -HE[j], -0.8), (j) => at(j, HE[j], -0.8), null), underMat));
  } else {
    // bande de bas-côté + rambarde
    const bandMat = enrichir(new THREE.MeshLambertMaterial({ map: def.colline ? noiseTex(def.ground[0], def.ground[1], [0.6, 1], 500) : def.id === "port" ? texSol("beton", "#e6d9c2", "#d6c6aa", [0.6, 1]) : texSol(def.genre || GENRES[def.id] || "herbe", def.ground[0], def.ground[1], [0.6, 1]), side: THREE.DoubleSide }), { force: def.colline ? 0.12 : 0.3, echelle: 0.012 });
    group.add(new THREE.Mesh(strip((j) => at(j, HE[j], 0.03), (j) => at(j, HBP[j] + 0.4, 0.03), null, 6), bandMat));
    group.add(new THREE.Mesh(strip((j) => at(j, -HBN[j] - 0.4, 0.03), (j) => at(j, -HE[j], 0.03), null, 6), bandMat));
    (def.cotes || []).forEach(([a, b, c1, c2]) => surTroncons(a, b, () => { const m = new THREE.MeshLambertMaterial({ map: noiseTex(c1, c2, [0.6, 1], 500), side: THREE.DoubleSide }); [[1, HBP], [-1, HBN]].forEach(([sd, H]) => group.add(new THREE.Mesh(strip((j) => at(j, sd > 0 ? HE[j] : -H[j] - 0.4, 0.05), (j) => at(j, sd > 0 ? H[j] + 0.4 : -HE[j], 0.05), null, 6), m))); })); // couleur du bas-côté de certains tronçons
    const railTex = canvasTex(64, 16, (g) => { for (let x = 0; x < 4; x++) { g.fillStyle = x % 2 ? def.curb[0] : def.curb[1]; g.fillRect(x * 16, 0, 16, 16); } }); railTex.wrapS = THREE.RepeatWrapping;
    const railMat = new THREE.MeshLambertMaterial({ map: railTex, side: THREE.DoubleSide, emissive: def.night ? new THREE.Color("#222") : 0x000000 }); railMat.userData.portee = true;
    const garde = GAP.slice(), BORDS = def.bords || []; BORDS.forEach(([a, b]) => { if (SEGS[a] && SEGS[b]) for (let i = SEGS[a][0]; i < SEGS[b][1]; i++) GAP[i % n] = 1; });
    group.add(new THREE.Mesh(strip((j) => at(j, HBP[j] + 0.4, 0), (j) => at(j, HBP[j] + 0.4, 1.3), null, 8), railMat));
    group.add(new THREE.Mesh(strip((j) => at(j, -HBN[j] - 0.4, 1.3), (j) => at(j, -HBN[j] - 0.4, 0), null, 8), railMat));
    GAP.set(garde);
    // bordures par tronçons, à la place de la rambarde : [premier, dernier, { h: hauteur, e: épaisseur, c: couleur, dessus: couleur, dessin: (g, l, h) => …, long: mètres par motif }]
    BORDS.forEach(([a, b, S]) => surTroncons(a, b, () => { const h = S.h || 1.2, e = S.e || 0.9, tx0 = S.dessin ? canvasTex(256, 64, S.dessin) : null; if (tx0) { tx0.wrapS = tx0.wrapT = THREE.RepeatWrapping; tx0.center.set(0, 0); tx0.rotation = -Math.PI / 2; }
      const mur = new THREE.MeshLambertMaterial({ color: tx0 ? "#ffffff" : S.c || "#cbbd9f", map: tx0, side: THREE.DoubleSide }), des = new THREE.MeshLambertMaterial({ color: S.dessus || S.c || "#e9dcc2", side: THREE.DoubleSide }); mur.userData.portee = true;
      for (const [sd, H] of [[1, HBP], [-1, HBN]]) { const bas = (j) => at(j, sd * (H[j] + 0.4), 0), haut = (j) => at(j, sd * (H[j] + 0.4), h), haut2 = (j) => at(j, sd * (H[j] + 0.4 + e), h), bas2 = (j) => at(j, sd * (H[j] + 0.4 + e), -EP); const o = (A, B, m) => group.add(new THREE.Mesh(strip(A, B, null, S.long || 8), m)); o(bas, haut, mur); o(haut, haut2, des); o(haut2, bas2, mur); } }));
    group.add(new THREE.Mesh(strip((j) => at(j, -HBN[j] - 0.4, -EP), (j) => at(j, HBP[j] + 0.4, -EP), null), underMat));
    group.add(new THREE.Mesh(strip((j) => at(j, HBP[j] + 0.4, -EP), (j) => at(j, HBP[j] + 0.4, 0), null), underMat));
    group.add(new THREE.Mesh(strip((j) => at(j, -HBN[j] - 0.4, 0), (j) => at(j, -HBN[j] - 0.4, -EP), null), underMat));
    // raccourci : bas-côté de sable à l'intérieur du virage (lent… sauf avec un turbo)
    if (ZONES.some((z) => z[0] === "raccourci")) { const sand = new THREE.MeshLambertMaterial({ map: noiseTex(...(def.sableCoul || ["#e8cf8f", "#d9b96f"]), [2, 20], 600), side: THREE.DoubleSide }), save = GAP.slice();
      for (let j = 0; j < n; j++) GAP[j] = Math.max(HBP[j], HBN[j]) > HB0[j] + 1 ? 0 : 1;
      group.add(new THREE.Mesh(strip((j) => at(j, HBP[j] > HB0[j] + 1 ? HE[j] + 0.3 : 0, 0.05), (j) => at(j, HBP[j] > HB0[j] + 1 ? HBP[j] : 0, 0.05), null, 8), sand));
      group.add(new THREE.Mesh(strip((j) => at(j, HBN[j] > HB0[j] + 1 ? -HBN[j] : 0, 0.05), (j) => at(j, HBN[j] > HB0[j] + 1 ? -HE[j] - 0.3 : 0, 0.05), null, 8), sand));
      GAP.set(save); }
    // anti-gravité : bords lumineux bleus là où la route se met de travers (virages relevés, tire-bouchons, loopings)
    { const AG = (j) => AGF[j] && !GAP[j]; const agMat = new THREE.MeshBasicMaterial({ color: def.agCoul || "#3fe6ff", side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      const save = GAP.slice(); for (let j = 0; j < n; j++) GAP[j] = AG(j) ? 0 : 1;
      group.add(new THREE.Mesh(strip((j) => at(j, HE[j] - 0.2, 0.07), (j) => at(j, HE[j] + 0.5, 0.07), null), agMat));
      group.add(new THREE.Mesh(strip((j) => at(j, -HE[j] - 0.5, 0.07), (j) => at(j, -HE[j] + 0.2, 0.07), null), agMat));
      GAP.set(save); anim.push((t) => { agMat.opacity = 0.65 + 0.3 * Math.sin(t * 6); }); }
  }

  group.children.forEach((c) => { c.userData.road = true; if (c.material.userData.portee) c.userData.portee = true; });
  /* ---------- terrain : épouse la piste sans jamais la recouvrir ---------- */
  const CELL = 14, hash = new Map(), key = (a, b) => a * 100003 + b;
  for (let i = 0; i < n; i++) { const k = key(Math.floor(px[i] / CELL), Math.floor(pz[i] / CELL)); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(i); }
  function near(x, z, rad) { const out = [], cx0 = Math.floor(x / CELL), cz0 = Math.floor(z / CELL), m = Math.ceil(rad / CELL); for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) { const l = hash.get(key(cx0 + a, cz0 + b)); if (l) out.push(...l); } return out; }
  const coarse = []; for (let i = 0; i < n; i += 3) if (upright(i)) coarse.push(i);
  /* ---------- eaux : rivière sous chaque pont, bassin autour du bateau ---------- */
  const WATERS = [];
  marks.zones.forEach(([f, a, b]) => {
    if (f === "pont") { const i = Math.round((a + b) / 2), th = Math.hypot(tx[i], tz[i]) || 1, bed = Math.max(groundY - 1.5, py[i] - 9);
      let len = def.riviere || def.eauPont || 200; marks.helix.forEach(([ha, hb]) => { let cx = 0, cz = 0, c = 0, rr = 0; for (let j = ha; j <= hb; j++) { cx += px[j]; cz += pz[j]; c++; } cx /= c; cz /= c; for (let j = ha; j <= hb; j++) rr = Math.max(rr, Math.hypot(px[j] - cx, pz[j] - cz)); len = Math.max(60, Math.min(len, Math.hypot(cx - px[i], cz - pz[i]) - rr - 30)); });
      WATERS.push({ kind: "river", i, x: px[i], z: pz[i], ax: tx[i] / th, az: tz[i] / th, w: 15, len, bed, wy: bed + 2.4 }); }
    if (f === "bateau") { const ax0 = px[b] - px[a], az0 = pz[b] - pz[a], L = Math.hypot(ax0, az0) || 1, ax = ax0 / L, az = az0 / L; let dlo = 0, dhi = 0, ymin = Infinity, ybord = Infinity, hb = 0;
      for (let i = a; i <= b; i++) { const dv = (px[i] - px[a]) * -az + (pz[i] - pz[a]) * ax; dlo = Math.min(dlo, dv); dhi = Math.max(dhi, dv); hb = Math.max(hb, HB[i]); }
      for (let i = a - 25; i <= b + 25; i++) { const j = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)); ymin = Math.min(ymin, py[j]); if (i > a - 14 && i < b + 14) ybord = Math.min(ybord, at(j, HB[j], 0)[1], at(j, -HB[j], 0)[1]); } // la coque déborde : elle reste sous la route, bords penchés compris
      const cx = (px[a] + px[b]) / 2, cz = (pz[a] + pz[b]) / 2, off = (dlo + dhi) / 2, dev = dhi - dlo, bed = Math.max(groundY - 1.5, ymin - 11);
      WATERS.push({ kind: "basin", a, b, x: cx + -az * off, z: cz + ax * off, ax, az, hl: L / 2 + 30, hw: dev / 2 + hb + 22, ship: { L: L + 34, W: dev + 2 * hb + 8, deck: Math.min(ymin - 2.4, ybord - 1.9) }, bed, wy: bed + 3 }); }
  });
  marks.zones.forEach(([f, a, b]) => {
    if (f !== "vide" && f !== "plongee" || f === "vide" && def.videLibre) return; // videLibre : pas de bassin sous le vol, le circuit fait lui-même ce qu'il survole
    const ax0 = px[b] - px[a], az0 = pz[b] - pz[a], L = Math.hypot(ax0, az0) || 1, ax = ax0 / L, az = az0 / L; let dlo = 0, dhi = 0, ymin = Infinity, hb = 0;
    for (let i = a; i <= b; i++) { const dv = (px[i] - px[a]) * -az + (pz[i] - pz[a]) * ax; dlo = Math.min(dlo, dv); dhi = Math.max(dhi, dv); ymin = Math.min(ymin, py[i]); hb = Math.max(hb, HB[i]); }
    const off = (dlo + dhi) / 2, cx = (px[a] + px[b]) / 2 + -az * off, cz = (pz[a] + pz[b]) / 2 + ax * off;
    if (f === "vide") { const bed = Math.max(groundY - 1.5, ymin - 14); WATERS.push({ kind: "basin", a, b, x: cx, z: cz, ax, az, hl: L / 2 + 24, hw: (dhi - dlo) / 2 + hb + 26, ship: null, bed, wy: bed + 3.5 }); }
    else { const surf = Math.min(py[a], py[b]) - 1.2, bed = Math.min(groundY - 1.5, ymin - 8); WATERS.push({ kind: "lake", a, b, x: cx, z: cz, ax, az, hl: L / 2 + 18, hw: (dhi - dlo) / 2 + hb + 22, bed, wy: surf }); }
  });
  const DOCK = def.id === "port" ? portWaters({ n, px, py, pz, rx, rz, HB }) : null; if (DOCK) WATERS.push(DOCK);
  // Port : sous la spirale de la grue géante, le sol reste plat (la route est portée par la grue, pas par une colline)
  const HLX = def.id === "port" ? marks.helix.map(([a, b]) => { let cx = 0, cz = 0, c = 0, low = Infinity, R = 0; for (let i = a; i <= b; i++) { cx += px[i]; cz += pz[i]; c++; low = Math.min(low, py[i]); } cx /= c; cz /= c; for (let i = a; i <= b; i++) R = Math.max(R, Math.hypot(px[i] - cx, pz[i] - cz)); return { cx, cz, R, low: low - 1.5 }; }) : [];
  // Port : la ville est bâtie sur une terrasse au niveau des quais (pas de maisons perchées sur des murs)
  const FLAT = DOCK ? new Uint8Array(n) : null;
  if (FLAT) { const z = (f) => marks.zones.find((q) => q[0] === f), V = z("vide"), PL = z("plongee"), C = z("cork") || [0, 1e9], mark = (a, b) => { for (let i = a; i <= b; i++) FLAT[((i % n) + n) % n] = 1; };
    const RZ = z("raccourci"); if (RZ) mark(RZ[2] + 30, n - 10);
    if (RZ) { FLAT.beach = new Uint8Array(n); for (let i = RZ[1] - 44; i <= RZ[2] + 44; i++) FLAT.beach[((i % n) + n) % n] = 1; mark(RZ[1] - 44, RZ[2] + 44); }
    mark(DOCK.A - 6, DOCK.B + 104); if (V && PL) { mark(V[2] - 2, PL[1] + 10); mark(PL[2] - 4, Math.min(PL[2] + 60, (C[1] || 1e9) - 4)); }
    // fondu doux aux extrémités (pas de marche dans le terrain)
    const f = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = -16; k <= 16; k++) m += FLAT[((i + k) % n + n) % n]; f[i] = m / 33; } FLAT.f = f; }
  // tunnels : la colline recouvre la route (montée douce depuis chaque portail)
  // accotement plat au niveau de la route avant le talus : la piste traverse un paysage au lieu de courir sur une crête
  const PLAT = (() => { const a = new Array(n).fill(def.id === "port" ? 0 : 15), zero = (x, y) => { for (let i = x; i <= y; i++) a[closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))] = 0; };
    marks.helix.forEach(([x, y]) => zero(x - 14, y + 14)); loopZones.forEach(([x, y]) => zero(x, y)); ZONES.forEach(([f, x, y]) => { if (f !== "raccourci") zero(x - 8, y + 8); }); for (let i = 0; i < n; i++) if (uy[i] < 0.86) zero(i - 4, i + 4); return smoothArr(a, 12, closed); })();
  const TUN = new Float32Array(n); ZONES.filter((z) => z[0] === "tunnel").forEach(([, a2, b2]) => { for (let i = a2 - 2; i <= b2 + 2; i++) { const j = closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)); const e = Math.min(i - (a2 + 3), b2 - 3 - i); TUN[j] = Math.max(TUN[j], Math.max(0, Math.min(1, e / 8))); } });
  function carve(x, z, h) {
    for (const r of WATERS) {
      const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax;
      if (r.kind === "river") { if (Math.abs(ac) > r.len + 40) continue; const fade = Math.min(1, (r.len + 40 - Math.abs(ac)) / 40), ad = Math.abs(al);
        if (ad < r.w + 14) { const t = (ad < r.w ? 1 : 1 - (ad - r.w) / 14) * fade; h = Math.min(h, h + (r.bed - h) * t); } }
      else { const da = Math.abs(al) - r.hl, dw = Math.abs(ac) - r.hw, dd = Math.max(da, dw); if (dd < 10 && (r.kind !== "lake" || true)) { const t = dd < 0 ? 1 : 1 - dd / 10; h = Math.min(h, h + (r.bed - h) * t); } }
    }
    return h;
  }
  function terrainH(x, z) {
    let best = -1, bd = Infinity;
    for (const i of near(x, z, 60)) { if (uy[i] < 0.5) continue; const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best < 0) for (const i of coarse) { const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    const d = Math.sqrt(bd);
    // hauteur réelle de la route à cet endroit (tient compte des virages relevés)
    const proj = (x - px[best]) * nx[best] + (z - pz[best]) * nz[best], hl = Math.hypot(rx[best], rz[best]) || 1, tilt = ry[best] / hl;
    const Bb = HB[best]; let h = d < Bb ? py[best] + tilt * proj - 1.2 : py[best] + tilt * Math.sign(proj || 1) * Bb - 1.2 + Math.min(1, (d - Bb) / 3) * (PLAT[best] > 6 ? 0.9 : 0) - Math.max(0, d - Bb - PLAT[best]) * SL;
    const far = Math.min(1, Math.max(0, (d - Bb - 25) / 120));
    h = Math.max(h, groundY + far * (def.hills || 0) * (0.55 + 0.45 * vnoise(x, z)) * Math.min(1, far * 1.5));
    for (const hx of HLX) { const dC = Math.hypot(x - hx.cx, z - hx.cz) - hx.R; if (dC < 25) h = Math.min(h, hx.low); else if (dC < 70) h = Math.min(h, hx.low + (h - hx.low) * ((dC - 25) / 45)); }
    if (FLAT && FLAT.f[best] > 0 && d >= Bb) { const pl = py[best] - 0.3 - Math.max(0, d - Bb - 32) * 0.45; if (pl > h) h += (pl - h) * Math.min(1, FLAT.f[best] * 1.6); }
    if (FLAT && FLAT.beach && FLAT.beach[best] && d >= Bb) { const pl = py[best] - 0.35 - Math.max(0, d - Bb - 46) * 0.3; if (h > pl) h = pl; } // plage : jamais de colline au-dessus de la route
    if (VV && VV.hauteur) h = VV.hauteur(x, z, best, d, h);
    // jamais au-dessus d'un morceau de piste proche (ponts, loopings, spirales)
    // jamais au-dessus de la surface réelle de la route (virages relevés, tire-bouchons, ponts, spirales)
    for (const i of near(x, z, BAR + 4)) {
      const thl = Math.hypot(tx[i], tz[i]) || 1, along = ((x - px[i]) * tx[i] + (z - pz[i]) * tz[i]) / thl; if (Math.abs(along) > 3.4) continue;
      const pr = (x - px[i]) * nx[i] + (z - pz[i]) * nz[i], hl2 = Math.hypot(rx[i], rz[i]);
      let surf;
      if (uy[i] > 0.6 && hl2 > 0.5) { if (Math.abs(pr) > HB[i] * hl2 + 2) continue; surf = py[i] + ry[i] * (pr / hl2); }
      else { if (Math.abs(pr) > HB[i] + 2) continue; surf = py[i] - HB[i] - 2; }
      h = Math.min(h, surf - 1.0);
    }
    if (WATERS.length) h = carve(x, z, h);
    return Math.max(groundY - 2, h);
  }
  if (def.ground) {
    let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
    for (let i = 0; i < n; i++) { mnx = Math.min(mnx, px[i]); mxx = Math.max(mxx, px[i]); mnz = Math.min(mnz, pz[i]); mxz = Math.max(mxz, pz[i]); }
    const ext = Math.max(Math.max(mxx - mnx, mxz - mnz) / 2 + (VV ? 330 : 220), (maxY - groundY) / SL * 0.8 + 150), ccx = (mnx + mxx) / 2, ccz = (mnz + mxz) / 2, G = VV ? 230 : Math.min(260, Math.round(ext / 4)), cell = (2 * ext) / G;
    const geo = new THREE.PlaneGeometry(2 * ext, 2 * ext, G, G); geo.rotateX(-Math.PI / 2); geo.translate(ccx, 0, ccz);
    const pa = geo.attributes.position, cols = new Float32Array(pa.count * 3), hs = new Float32Array(pa.count);
    const c0 = new THREE.Color(def.ground[0]), c1 = new THREE.Color(def.ground[1]), rock = new THREE.Color("#6b6258"), snowC = new THREE.Color("#ffffff"), tmp = new THREE.Color();
    for (let v = 0; v < pa.count; v++) { const x = pa.getX(v), z = pa.getZ(v), rr = Math.hypot(x - ccx, z - ccz) / ext; hs[v] = terrainH(x, z); if (rr > 0.7) hs[v] = groundY - 30 + (hs[v] - groundY + 30) * Math.max(0, 1 - (rr - 0.7) / 0.3); pa.setY(v, hs[v]); }
    // les mailles du sol sont larges : dans un lacet serré, elles pouvaient recouvrir le bas-côté. On rabaisse celles qui dépassent.
    if (VV) for (let tour = 0; tour < 2; tour++) for (let i = 0; i < n; i++) { const hl = Math.hypot(rx[i], rz[i]); if (uy[i] < 0.6 || hl < 0.5) continue;
      for (let o = -HB[i]; o <= HB[i] + 0.01; o += HB[i] / 5) { const X = (px[i] + nx[i] * o - ccx + ext) / cell, Z = (pz[i] + nz[i] * o - ccz + ext) / cell, ix = Math.floor(X), iz = Math.floor(Z); if (ix < 0 || iz < 0 || ix >= G || iz >= G) continue;
        const u = X - ix, w = Z - iz, a = iz * (G + 1) + ix, b = a + G + 1, c = b + 1, d = a + 1, ici = u + w <= 1 ? hs[a] + u * (hs[d] - hs[a]) + w * (hs[b] - hs[a]) : hs[c] + (1 - u) * (hs[b] - hs[c]) + (1 - w) * (hs[d] - hs[c]), trop = ici - (py[i] + ry[i] / hl * o - 0.4);
        if (trop > 0) for (const q of u + w <= 1 ? [a, b, d] : [c, b, d]) pa.setY(q, hs[q] -= trop); } }
    for (let v = 0; v < pa.count; v++) {
      const gx = v % (G + 1), gz = Math.floor(v / (G + 1)); const hx = hs[v + (gx < G ? 1 : -1)], hz = hs[v + (gz < G ? G + 1 : -(G + 1))];
      const slope = Math.min(1, Math.hypot(hx - hs[v], hz - hs[v]) / cell / 1.2);
      tmp.copy(c0).lerp(c1, 0.5 + 0.5 * Math.sin(pa.getX(v) * 0.05) * Math.cos(pa.getZ(v) * 0.04));
      if (VV && VV.teinter) VV.teinter(pa.getX(v), pa.getZ(v), hs[v], slope, tmp); else if (def.id !== "desert" && def.id !== "plage") tmp.lerp(rock, Math.max(0, slope - (def.id === "neige" ? 0.7 : 0.35)) * 1.4);
      if ((def.id === "falaises" || def.id === "foret") && hs[v] > groundY + 60) tmp.lerp(snowC, Math.min(1, (hs[v] - groundY - 60) / 25));
      cols.set([tmp.r, tmp.g, tmp.b], v * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    { const tm = new THREE.Mesh(geo, enrichir(new THREE.MeshLambertMaterial({ map: VV && !def.genre ? noiseTex("#ffffff", "#e6e6e6", [2 * ext / 14, 2 * ext / 14], 900) : texSol(def.id === "port" ? "herbe" : def.genre || GENRES[def.id] || "herbe", "#ffffff", "#d2d2d2", [2 * ext / 11, 2 * ext / 11]), vertexColors: true }), { force: VV ? 0.13 : 0.26, echelle: 0.005, teinte: GENRES[def.id] ? 0 : 0.1, pente: 11 })); tm.userData.terrain = true; group.add(tm); }
    if (!def.sea && !def.lava) { const under = new THREE.Mesh(new THREE.CircleGeometry(ext * 6, 48), new THREE.MeshLambertMaterial({ map: noiseTex(def.ground[0], def.ground[1], [80, 80], 3000) })); under.rotation.x = -Math.PI / 2; under.position.set(ccx, groundY - 30.5, ccz); group.add(under); }
  }
  // piliers sous les parties suspendues
  const inHelix = (i) => marks.helix.some(([a, b]) => i >= a && i <= b);
  { const pil = []; for (let i = 0; i < n; i += 14) { if (!upright(i) || (def.bigTree || def.volcanIn) && inHelix(i) || VV && VV.sansPilier && VV.sansPilier(i)) continue; const top = py[i] - 0.7, gy = def.ground ? terrainH(px[i], pz[i]) : top - 40; if (top - gy > 3.5) [-1, 1].forEach((sd) => { const p = at(i, sd * HW[i] * 0.7, 0); if (near(p[0], p[2], BAR + 4).some((j) => py[j] < p[1] - 3 && Math.hypot(px[j] - p[0], pz[j] - p[2]) < BAR + 3)) return; pil.push({ x: p[0], z: p[2], y0: gy, y1: p[1] - 0.7 }); }); }
    if (pil.length) { const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.9, 1, 8), lambert(def.fall ? "#5b2a8a" : "#8a8f99"), pil.length); const M = new THREE.Matrix4();
      pil.forEach((q, k) => { M.compose(new V3(q.x, (q.y0 + q.y1) / 2, q.z), new THREE.Quaternion(), new V3(1, Math.max(0.1, q.y1 - q.y0), 1)); im.setMatrixAt(k, M); }); group.add(im); } }

  /* ---------- portiques : départ, sections, arrivée ---------- */
  const banTex = (txt, c1, c2) => canvasTex(1024, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, c1); gr.addColorStop(0.5, c2); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff"; g.font = "900 80px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 10; g.strokeStyle = "#1d3557"; g.strokeText(txt, w / 2, h / 2 + 4); g.fillText(txt, w / 2, h / 2 + 4); });
  const chk = canvasTex(128, 32, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? "#111" : "#fff"; g.fillRect(x * 8, y * 8, 8, 8); } });
  function gate(s, txt, c1, c2) {
    const f = frame(s), g = new THREE.Group(), pm = lambert(c1), BAR = BARAt(s), W = 2 * halfAt(s);
    [-1, 1].forEach((sd) => { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2), pm); p.position.set(0, 5, sd * (BAR + 1.2)); g.add(p); });
    const t = banTex(txt, c1, c2), bm = new THREE.MeshLambertMaterial({ map: t });
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 2 * BAR + 3.5), [bm, bm, lambert("#1d3557"), lambert("#1d3557"), lambert("#1d3557"), lambert("#1d3557")]); b.position.y = 10; g.add(b);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(3.2, W), new THREE.MeshLambertMaterial({ map: chk })); line.rotation.x = -Math.PI / 2; line.position.y = 0.08; g.add(line);
    const M = new THREE.Matrix4().makeBasis(f.T, f.U, f.R); g.quaternion.setFromRotationMatrix(M); g.position.copy(f.p); group.add(g);
  }
  const START = closed ? 0 : 24;
  const RL = closed ? 3 * LL : (LL - START - 30);
  const secLen = closed ? LL : RL / 3;
  gate(START, "VILLERS KART", ...(def.portique || ["#e63946", "#ffb703"]));
  let porte = null; if (def.arrivee) { gate(def.arrivee * LL, "ARRIVÉE", "#e63946", "#ffd60a"); porte = group.children[group.children.length - 1]; porte.traverse((o) => { o.userData.garder = true; }); porte.visible = false; } // arrivée ailleurs qu'au départ : montrée au dernier tour
  if (!closed) { gate(START + secLen, "SECTION 2", "#2a9d8f", "#8ac926"); gate(START + 2 * secLen, "SECTION 3", "#3a86ff", "#00bbf9"); gate(START + RL, "ARRIVÉE", "#e63946", "#ffd60a"); }

  /* ---------- tremplins ---------- */
  const okSpot = (s, span) => { for (let o = -span; o <= span; o += 2) { const i = Math.floor(wrapS(s + o) / SPACING); if (!upright(i) || Math.abs(ky[i]) > 0.02) return false; } return true; };
  const findSpot = (s0, span) => { for (let k = 0; k < 140; k++) { const s = s0 + k * 4; if (okSpot(s, span)) return wrapS(s); } return wrapS(s0); };
  const ramps = [];
  const rampTex = canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#ffcc00" : "#1d1d1d"; g.beginPath(); g.moveTo(i * 16 - 32, 0); g.lineTo(i * 16 - 16, 0); g.lineTo(i * 16 + 32, 64); g.lineTo(i * 16 + 16, 64); g.fill(); } });
  const rampS = marks.ramps.map((i) => wrapS(i * SPACING)).concat((def.ramps || []).map((u) => findSpot(u * LL, 10)));
  rampS.forEach((s) => {
    const rw = 2 * halfAt(s) * 0.62, rl = 7, rh = 1.6, f = frame(s);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -rw / 2, 0, 0, rw / 2, rl, rh, -rw / 2, rl, rh, rw / 2, rl, 0, -rw / 2, rl, 0, rw / 2], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1], 2));
    geo.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5, 4, 0, 5, 5, 0, 1]); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: rampTex, side: THREE.DoubleSide }));
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); m.position.copy(f.p).addScaledVector(f.U, 0.02); m.userData.road = true; group.add(m);
    ramps.push({ s, s1: s + rl, w: rw / 2 });
  });
  /* ---------- tremplins de vol (aile delta) : bleus, sur une ligne droite suivie d'une longue portion sans looping ---------- */
  const flightOk = (s) => { for (let o = 0; o <= 150; o += 4) { const i = Math.floor(wrapS(s + o) / SPACING); if (uy[i] < 0.6) return false; } return closed || s + 170 < LL; };
  const GLIDES = def.envols ? def.envols.slice() : { plage: [0.56], falaises: [0.42], foret: [0.7], neige: [0.32, 0.74], desert: [0.62], volcan: [0.5], celeste: [0.12, 0.5], ville: [0.42], haras: [0.3], port: [], chateau: [0.48], mont: [0.78], villers: [0.205] }[def.id] || [];
  const glideTex = canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#3fd0ff" : "#ffffff"; g.beginPath(); g.moveTo(i * 16 - 32, 0); g.lineTo(i * 16 - 16, 0); g.lineTo(i * 16 + 32, 64); g.lineTo(i * 16 + 16, 64); g.fill(); } });
  const glideMat = new THREE.MeshLambertMaterial({ map: glideTex, side: THREE.DoubleSide, emissive: new THREE.Color("#0a4a7a") });
  marks.zones.filter((z) => z[0] === "vide").forEach(([, a]) => GLIDES.push({ at: a }));
  GLIDES.forEach((u) => {
    const s0 = u.at != null ? u.at * SPACING - 12 : def.volcanIn && marks.helix.length ? (marks.helix[0][1] - 4) * SPACING : closed ? u * LL : START + u * RL; let sG = u.at != null ? wrapS(s0) : null;
    for (let k = 0; k < 160 && sG === null; k++) { const sc = wrapS(s0 + k * 4); if (okSpot(sc, 12) && flightOk(sc) && !ramps.some((r) => Math.abs(dS(r.s, sc)) < 60) && Math.abs(dS(sc, START)) > 50 && (closed || sc > START + 40)) sG = sc; }
    if (sG === null) return;
    const rw = 2 * halfAt(sG) * 0.9, rl = 11, rh = 2.6, f = frame(sG);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -rw / 2, 0, 0, rw / 2, rl, rh, -rw / 2, rl, rh, rw / 2, rl, 0, -rw / 2, rl, 0, rw / 2], 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 1, 2, 1, 0, 1, 2, 1], 2));
    geo.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5, 4, 0, 5, 5, 0, 1]); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, glideMat);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); m.position.copy(f.p).addScaledVector(f.U, 0.02); m.userData.road = true; group.add(m);
    // arche « ENVOL » au-dessus du tremplin
    const arch = new THREE.Group(); const am = lambert("#3fd0ff", { emissive: new THREE.Color("#0a3a5a") });
    [-1, 1].forEach((sd) => { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9, 8), am); pl.position.set(0, 4.5, sd * (rw / 2 + 1.5)); arch.add(pl); });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, rw + 4), new THREE.MeshLambertMaterial({ map: canvasTex(1024, 96, (g, w, h) => { g.fillStyle = "#17324f"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffd23f"; g.font = "900 74px Arial Black, Arial"; g.textAlign = "center"; g.fillText("ENVOL", w / 2, 75); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = w / 2 + s * (230 + i * 58); g.fillStyle = i % 2 ? "#ffffff" : "#3fd0ff"; g.beginPath(); g.moveTo(x - 22, 72); g.lineTo(x, 26); g.lineTo(x + 22, 72); g.lineTo(x, 56); g.fill(); } }) }));
    top.position.set(0, 9, 0); arch.add(top);
    arch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); arch.position.copy(f.p).addScaledVector(f.T, -3); group.add(arch);
    ramps.push({ s: sG, s1: sG + rl, w: rw / 2, glide: true });
  });

  const bumps = (marks.bumps || []).map((i) => ({ s: i * SPACING }));
  const bumpTex = canvasTex(64, 16, (g) => { for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? "#ffcc00" : "#1d1d1d"; g.fillRect(x * 8, 0, 8, 16); } });
  bumps.forEach((b) => { const f = frame(b.s); const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6), new THREE.MeshLambertMaterial({ map: bumpTex, side: THREE.DoubleSide })); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.T, f.U)); m.position.copy(posAt(b.s, 0, 0.12)); group.add(m); });
  /* ---------- boîtes cadeaux, accélérateurs, glace ---------- */
  const boxes = [], partout = (l) => (closed ? l : [0, 1, 2].flatMap((q) => l.map((f) => (q + f) / 3))); // d'un point à un autre : chaque section est aussi garnie qu'un tour
  partout([0.16, 0.38, 0.6, 0.86]).forEach((fr) => { const s = closed ? findSpot(fr * LL, 4) : findSpot(START + fr * RL, 4); [-0.62, -0.21, 0.21, 0.62].forEach((l) => boxes.push({ s, d: l * halfAt(s), alive: true, t: 0 })); });
  const pads = [];
  const padTex = canvasTex(64, 128, (g) => { g.fillStyle = "#ff9f1c"; g.fillRect(0, 0, 64, 128); g.fillStyle = "#fff3b0"; for (let y = 0; y < 3; y++) { g.beginPath(); g.moveTo(8, 112 - y * 40); g.lineTo(32, 80 - y * 40); g.lineTo(56, 112 - y * 40); g.lineTo(56, 96 - y * 40); g.lineTo(32, 64 - y * 40); g.lineTo(8, 96 - y * 40); g.fill(); } });
  const padSpots = []; for (let i = 0; i < n; i++) { const j = closed ? (i + 30) % n : Math.min(n - 1, i + 30); if (upright(i) && uy[j] < 0.5 && (!padSpots.length || i - padSpots[padSpots.length - 1] > 80)) padSpots.push(i); }
  (closed ? [0.3, 0.58, 0.82] : partout([0.28, 0.74])).forEach((fr) => padSpots.push(Math.floor((closed ? fr * LL : START + fr * RL) / SPACING)));
  const enPlus = VV && VV.accelerateurs || [], np0 = padSpots.length; enPlus.forEach((q) => padSpots.push(Math.round(q.s / SPACING))); // ceux que le circuit pose lui-même
  padSpots.forEach((i, k) => {
    const s = i * SPACING, lat = k >= np0 ? enPlus[k - np0].d : np0 > (closed ? 3 : 6) && k < np0 - (closed ? 3 : 6) ? 0 : (k % 2 ? -0.45 : 0.45) * halfAt(s), f = frame(s);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), new THREE.MeshBasicMaterial({ map: padTex, transparent: true, side: THREE.DoubleSide }));
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.T, f.U)); m.position.copy(posAt(s, lat, 0.09)); group.add(m);
    pads.push({ s, d: lat });
  });
  const ice = [];
  if (def.ice) {
    const im = new THREE.MeshLambertMaterial({ color: "#bfe9ff", transparent: true, opacity: 0.65, emissive: new THREE.Color("#3a6a80"), side: THREE.DoubleSide });
    [0.12, 0.27, 0.52, 0.77].forEach((fr) => { const s = START + fr * RL, d = (R() - 0.5) * halfAt(s), f = frame(s); const m = new THREE.Mesh(new THREE.CircleGeometry(4.5, 20), im); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.R.clone().negate(), f.U.clone())); m.position.copy(posAt(s, d, 0.08)); m.scale.set(1.6, 1, 1); group.add(m); ice.push({ s, d, r: 5.5 }); });
  }

  /* ---------- pièces : rangées de 5 dans les lignes droites ---------- */
  const coins = [];
  (closed ? [0.06, 0.3, 0.46, 0.58, 0.76, 0.96] : partout([0.1, 0.3, 0.5, 0.7, 0.92])).forEach((fr, k) => { const s0 = findSpot((closed ? fr * LL : START + fr * RL), 8), d = (k % 3 - 1) * 0.5 * halfAt(s0); for (let c = 0; c < 5; c++) coins.push({ s: wrapS(s0 + c * 4), d }); });
  if (VV && VV.pieces) VV.pieces.forEach((q) => coins.push({ s: wrapS(q.s), d: q.d }));
  // rien au-dessus du vide
  for (let k = boxes.length - 1; k >= 0; k--) if (gapAt(boxes[k].s)) boxes.splice(k, 1);
  for (let k = coins.length - 1; k >= 0; k--) if (gapAt(coins[k].s)) coins.splice(k, 1);
  /* ---------- obstacles mobiles et fixes (sur les parties à l'endroit) ---------- */
  const obstacles = [], OBS = [].concat(def.obst || []), FIX = [].concat(def.fixed), obsMesh = OBS.map(makeObstacle);
  const place = (s, d, mesh, extra) => { const f = frame(s); mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); mesh.position.copy(posAt(s, d, 0)); mesh.userData.road = true; group.add(mesh); obstacles.push(Object.assign({ s, d, d0: d, m: mesh }, extra)); };
  const raceS = (fr) => closed ? fr * LL : START + fr * RL;
  if (def.obst) [0.22, 0.52, 0.8].forEach((fr, k) => { const s = findSpot(raceS(fr) + 6, 6); if (ramps.some((r) => Math.abs(dS(r.s, s)) < 20)) return; const o = OBS[k % OBS.length]; place(s, 0, obsMesh[k % OBS.length].clone(), { kind: o, moving: true, phase: R() * 6.28, r: o === "voiture" || o === "cheval" ? 2.4 : o === "bonhomme" ? 1.6 : 1.9 }); });
  if (def.fixed) { const fm = FIX.map(makeObstacle);
    [0.13, 0.37, 0.62, 0.88].forEach((fr, k) => { const s = findSpot(raceS(fr) + 3, 3); if (ramps.some((r) => Math.abs(dS(r.s, s)) < 18)) return;
      const d = (k % 2 ? 1 : -1) * (0.3 + ((k * 37) % 5) * 0.1) * halfAt(s); const o = FIX[k % FIX.length]; place(s, d, fm[k % FIX.length].clone(), { kind: o, moving: false, fixed: true, r: o === "cone" ? 0.9 : o === "caisse" || o === "tonneau" ? 1.4 : 1.7 }); }); }
  marks.zones.forEach(([f, a, b]) => {
    if (f === "plongee") [0.3, 0.55, 0.8].forEach((u, k) => { const s = (a + (b - a) * u) * SPACING; const g = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: "#ff8fd8", transparent: true, opacity: 0.8, emissive: new THREE.Color("#5a1a4a") })); dome.position.y = 1.4; g.add(dome);
      for (let q = 0; q < 6; q++) { const tt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 2.2, 4), lambert("#ffb3e6")); const a2 = q / 6 * Math.PI * 2; tt.position.set(Math.cos(a2) * 0.8, 0.3, Math.sin(a2) * 0.8); tt.name = "leg"; g.add(tt); }
      place(s, 0, g, { kind: "meduse", moving: true, phase: k * 2.1, r: 1.5 }); });
    if (f === "bateau") [0.35, 0.7].forEach((u, k) => { const s = (a + (b - a) * u) * SPACING; const g = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 14), lambert("#8b5a2b")); bar.rotation.x = Math.PI / 2; bar.position.y = 1.1; bar.name = "roll"; g.add(bar);
      [-0.7, 0.7].forEach((z) => { const h2 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 4, 16), lambert("#3a3a3a")); h2.position.set(0, 1.1, z); bar.add(h2); h2.position.set(0, z, 0); h2.rotation.x = Math.PI / 2; });
      place(s, 0, g, { kind: "tonneau_roule", moving: true, phase: k * 3.3, r: 1.4 }); });
  });
  function updateObstacles(t) {
    obstacles.forEach((o) => {
      if (o.fixed) return;
      if (o.bouge) { const q = o.bouge(t); if (q.s != null) o.s = wrapS(q.s); o.d = q.d || 0; o.h = q.h || 0; o.active = q.actif !== false; o.m.visible = q.visible !== false; const f = frame(o.s); o.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); if (q.cap) o.m.rotateY(q.cap); o.m.position.copy(posAt(o.s, o.d, o.h)); return; } // obstacle propre à un circuit
      const half = halfAt(o.s), W = 2 * half;
      let d = 0, hh = 0;
      if (o.kind === "crabe") d = Math.sin(t * 0.9 + o.phase) * half * 0.85;
      if (o.kind === "cheval" || o.kind === "mouton") { d = Math.sin(t * (o.kind === "cheval" ? 0.7 : 0.45) + o.phase) * half * 0.9; o.m.children.forEach((c) => { if (c.name === "leg") c.rotation.z = Math.sin(t * 12 + c.position.x) * 0.4; }); }
      if (o.kind === "rocher" || o.kind === "virevolte") d = Math.sin(t * 0.55 + o.phase) * half * 1.05;
      if (o.kind === "voiture") d = ((t * 6 + o.phase * 10) % (W + 20)) - (W + 20) / 2;
      if (o.kind === "comete") d = Math.sin(t * 0.8 + o.phase) * half * 0.9;
      if (o.kind === "bonhomme" || o.kind === "tronc") d = Math.sin(t * 0.3 + o.phase) * half * 0.6;
      if (o.kind === "meduse") { d = Math.sin(t * 0.5 + o.phase) * half * 0.75; hh = 1.2 + Math.sin(t * 1.4 + o.phase) * 1.4; o.m.children.forEach((c) => { if (c.name === "leg") c.rotation.z = Math.sin(t * 4 + c.position.x * 3) * 0.4; }); }
      if (o.kind === "tonneau_roule") { const span = W + 6, x = ((t * 7 + o.phase * 10) % (2 * span)); d = (x < span ? x : 2 * span - x) - span / 2; const roll = o.m.getObjectByName("roll"); if (roll) roll.rotation.y = d * 0.9; }
      if (o.kind === "boule") { const c = (t * 0.7 + o.phase) % 2.2; hh = c < 1.2 ? Math.sin((c / 1.2) * Math.PI) * 14 : -3; }
      o.d = d; o.h = hh; o.active = o.kind !== "boule" || (hh > -1 && hh < 3.5);
      o.m.position.copy(posAt(o.s, d, hh));
      if (o.kind === "rocher" || o.kind === "virevolte") o.m.children.forEach((c) => (c.rotation.x = t * 3));
      if (o.kind === "boule") o.m.visible = hh > -2.5;
    });
  }

  /* ---------- tribunes de supporters ---------- */
  const stands = [];
  for (let k = 0; k < 12; k++) { const s = findSpot(raceS((k + 0.5) / 12), 6); const side = k % 2 ? 1 : -1; if (!upright(Math.floor(s / SPACING)) || VV && VV.sansTribune && VV.sansTribune(Math.floor(s / SPACING), side)) continue; stands.push({ s, side, d: side * (BARAt(s) + 4), solo: k % 4 === 3 }); }

  /* ---------- décors ---------- */
  const wet = (x, z) => WATERS.some((r) => { const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax; return r.kind === "river" ? Math.abs(al) < r.w + 16 && Math.abs(ac) < r.len + 40 : Math.abs(al) < r.hl + 14 && Math.abs(ac) < r.hw + 14; });
  const clear = (x, z, m) => { if (WATERS.length && wet(x, z) || VV && VV.aLeau && VV.aLeau(x, z)) return false; for (const i of near(x, z, m + 2)) if ((px[i] - x) ** 2 + (pz[i] - z) ** 2 < m * m) return false; return true; };
  const PA = DOCK ? portArt({ group, anim, n, px, py, pz, rx, ry, rz, ux, uy, uz, HB, HE, at, terrainH, near, dock: DOCK, clear, waters: WATERS, zones: marks.zones, helix: marks.helix, groundY }) : null;
  const DV = VV && VV.decorer ? VV.decorer({ group, anim, at, R, terrainH, frame, posAt, clear, ramps, waters: WATERS }) : null, solH = VV && VV.sol ? VV.sol : terrainH; // solH : hauteur où poser un objet
  if (DV && DV.obstacles) DV.obstacles.forEach((o) => place(o.s, o.d || 0, o.m, Object.assign({ kind: "perso", moving: !!o.bouge, fixed: !o.bouge, r: 1.6 }, o)));
  decorate(def, group, { N: n, px, py, pz, nx, nz, tx, tz, half: LARG, groundY, maxR, minR, maxY, clear: PA ? (x, z, m) => clear(x, z, m) && !PA.claims(x, z, m || 0) : clear, R, at, anim, terrainH: solH, closed, marks, SPACING });
  /* ---------- panneaux de virage à chevrons + fanions (style grand prix) ---------- */
  {
    const otherRoad = (x, y, z, i) => near(x, z, 12).some((j) => Math.abs(j - i) > 40 && (!closed || n - Math.abs(j - i) > 40) && Math.hypot(px[j] - x, pz[j] - z) < HB[j] + 3 && Math.abs(py[j] - y) < 9);
    const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Sc = new THREE.Vector3(), Ps = new THREE.Vector3(), Eu = new THREE.Euler();
    const put = (im, k, x, y, z, ry, sx, sy, sz) => { Eu.set(0, ry, 0); Qn.setFromEuler(Eu); Ps.set(x, y, z); Sc.set(sx, sy, sz); M4.compose(Ps, Qn, Sc); im.setMatrixAt(k, M4); };
    const signs = [], flags = [];
    // pied d'un panneau ou d'un fanion : au sol, sauf si une route passe dessous (il s'arrête alors sous le tablier)
    const pied = (q) => (!def.ground || near(q[0], q[2], 12).some((j) => Math.hypot(px[j] - q[0], pz[j] - q[2]) < HB[j] + 3 && py[j] < q[1] - 4) ? q[1] - 1 : Math.min(q[1], terrainH(q[0], q[2])));
    let lastSign = -99, lastFlag = -99;
    for (let i = 0; i < n; i += 3) {
      if (!upright(i) || !closed && (i < 30 || i > n - 30)) continue;
      const j = closed ? (i + 14) % n : Math.min(n - 1, i + 14);
      const rightW = [-tz[i], tx[i]], v = [px[j] - px[i], pz[j] - pz[i]], turnR = v[0] * rightW[0] + v[1] * rightW[1] > 0;
      const sharp = kys[i] * 38 > 0.85;
      if (sharp && i - lastSign >= 9) {
        // côté extérieur du virage : le plus éloigné du point à venir
        const pa = at(i, (VV ? HBP : HB)[i] + 2.2, 0), pb = at(i, -(VV ? HBN : HB)[i] - 2.2, 0);
        const out = Math.hypot(pa[0] - px[j], pa[2] - pz[j]) > Math.hypot(pb[0] - px[j], pb[2] - pz[j]) ? pa : pb;
        if (!otherRoad(out[0], out[1], out[2], i) && !(VV && VV.sansPanneau && VV.sansPanneau(out[0], out[2]))) { signs.push({ x: out[0], y: out[1], z: out[2], ry: Math.atan2(-tx[i], -tz[i]), r: turnR, g: pied(out) }); lastSign = i; }
      }
      if (!sharp && kys[i] * 38 < 0.35 && i - lastFlag >= 22 && !(VV && VV.sansFanion && VV.sansFanion(i))) { // sansFanion(i) : le circuit garde ses murs dégagés
        const sd = (i / 22) % 2 < 1 ? 1 : -1, q = at(i, sd * ((VV ? sd > 0 ? HBP : HBN : HB)[i] + 1.6), 0);
        if (!otherRoad(q[0], q[1], q[2], i)) { flags.push({ x: q[0], y: q[1], z: q[2], ry: Math.atan2(tx[i], tz[i]), g: pied(q), c: flags.length % 4 }); lastFlag = i; }
      }
    }
    if (signs.length) {
      const tex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = "#ffd60a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#1b1b1f"; g.lineWidth = 9; g.strokeRect(4, 4, w - 8, h - 8);
        g.fillStyle = "#1b1b1f"; for (let k = 0; k < 3; k++) { const x0 = 40 + k * 66; g.beginPath(); g.moveTo(x0, 22); g.lineTo(x0 + 38, 64); g.lineTo(x0, 106); g.lineTo(x0 + 20, 106); g.lineTo(x0 + 58, 64); g.lineTo(x0 + 20, 22); g.closePath(); g.fill(); } });
      const board = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.2, 2.1), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), signs.length);
      const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), lambert("#888c94"), signs.length * 2);
      signs.forEach((q, k) => { put(board, k, q.x, q.y + 3.3, q.z, q.ry, q.r ? 1 : -1, 1, 1);
        const top = q.y + 3.3, hgt = Math.max(1, top - q.g); [-1.6, 1.6].forEach((o, m) => put(post, k * 2 + m, q.x + Math.cos(q.ry) * o, q.g + hgt / 2, q.z - Math.sin(q.ry) * o, 0, 1, hgt, 1)); });
      board.instanceMatrix.needsUpdate = post.instanceMatrix.needsUpdate = true; group.add(board, post);
    }
    if (flags.length) {
      const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.12, 1, 6), lambert("#f1f1f1"), flags.length);
      flags.forEach((q, k) => { const top = q.y + 6, hgt = Math.max(1, top - q.g); put(pole, k, q.x, q.g + hgt / 2, q.z, 0, 1, hgt, 1); });
      pole.instanceMatrix.needsUpdate = true; group.add(pole);
      const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, -1.6, 0, 0, -0.8, 2.6], 3)); fg.computeVertexNormals();
      const cols = [def.curb ? def.curb[0] : "#e63946", "#ffd60a", "#2a9df4", "#ffffff"];
      cols.forEach((c, m) => { const l = flags.filter((q) => q.c === m); if (!l.length) return; const im = new THREE.InstancedMesh(fg, lambert(c, { side: THREE.DoubleSide }), l.length);
        l.forEach((q, k) => put(im, k, q.x, q.y + 6, q.z, q.ry + 0.3 * Math.sin(k), 1, 1, 1)); im.instanceMatrix.needsUpdate = true; group.add(im);
      });
    }
  }
  if (def.sea) {
    const sea = new THREE.Mesh(new THREE.RingGeometry(maxR * 1.18 + 40, maxR * 4 + 900, 64), eau(def.id === "mont" ? "#6f9fb2" : def.id === "port" ? "#1ea6c6" : "#2a8fd8", { ecume: 0.55 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = groundY + 1.2; group.add(sea);
    anim.push((t) => { sea.position.y = groundY + 1.2 + Math.sin(t * 0.7) * (def.id === "mont" ? 0.6 : 0.25); });
  }
  if (def.lava) {
    const lava = new THREE.Mesh(new THREE.CircleGeometry(maxR * 2.2 + 400, 48), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#ff4d00"; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = ["#ffb000", "#ff7b00", "#c21e00"][i % 3]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 26, 0, 7); g.fill(); } }, [30, 30]) }));
    lava.rotation.x = -Math.PI / 2; lava.position.y = groundY + 0.6; group.add(lava);
    anim.push((t) => { lava.material.map.offset.set(t * 0.01, t * 0.006); });
  }

  /* =================== spécificités des circuits =================== */
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V1 = new V3(), V2 = new V3();
  const mk = (geo, mat, x, y, z, ry, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry || 0; if (sx) m.scale.set(sx, sy || sx, sz || sx); group.add(m); return m; };
  const instBoxes = (list, mat) => { if (!list.length) return; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length);
    list.forEach((q, k) => { EU.set(0, q.ry || 0, 0); Q.setFromEuler(EU); M4.compose(V1.set(q.x, q.y, q.z), Q, V2.set(q.sx, q.sy, q.sz)); im.setMatrixAt(k, M4); }); im.instanceMatrix.needsUpdate = true; group.add(im); return im; };
  const textTex = (txt, bg, fg, w, h) => canvasTex(w || 512, h || 128, (g, W2, H2) => { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, W2 - 12, H2 - 12); g.fillStyle = fg; g.font = "900 " + Math.round(H2 * 0.55) + "px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, W2 / 2, H2 / 2 + 4); });
  const helixInfo = () => { if (!marks.helix.length) return null; const [a, b] = marks.helix[0]; let x = 0, z = 0, c = 0; for (let i = a; i <= b; i++) { x += px[i]; z += pz[i]; c++; } x /= c; z /= c; let r = 0; for (let i = a; i <= b; i++) r += Math.hypot(px[i] - x, pz[i] - z); return { a, b, x, z, r: r / c }; };
  // ---- le monde sous l'eau : algues, rochers, poissons, bulles, coffre au trésor
  const underwater = (r) => {
    const inR = (x, z) => { const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax; return Math.abs(al) < r.hl - 4 && Math.abs(ac) < r.hw - 4; };
    const pts = []; for (let k = 0; k < 240 && pts.length < 70; k++) { const x = r.x + (R() * 2 - 1) * r.hl + 0, z = r.z + (R() * 2 - 1) * r.hw; if (!inR(x, z)) continue; if (near(x, z, 20).some((i) => Math.hypot(px[i] - x, pz[i] - z) < HB[i] + 2)) continue; pts.push({ x, z, y: terrainH(x, z) }); }
    const weed = new THREE.MeshLambertMaterial({ color: "#2e9e5b", emissive: new THREE.Color("#0b3a22") }), weeds = [];
    pts.slice(0, 40).forEach((q, k) => { const h = 4 + (k % 4) * 2.5; const m = mk(new THREE.ConeGeometry(0.7, h, 5), weed, q.x, q.y + h / 2, q.z); weeds.push(m); });
    anim.push((t) => weeds.forEach((m, k) => { m.rotation.z = Math.sin(t * 1.3 + k) * 0.18; m.rotation.x = Math.cos(t * 1.1 + k) * 0.12; }));
    pts.slice(40, 58).forEach((q, k) => mk(new THREE.DodecahedronGeometry(1.5 + (k % 3), 0), lambert(k % 2 ? "#6e7f8c" : "#c97b63", { flatShading: true }), q.x, q.y + 1, q.z));
    const chest = pts[58]; if (chest) { mk(new THREE.BoxGeometry(3, 2, 2), lambert("#8b5a2b"), chest.x, chest.y + 1, chest.z); mk(new THREE.BoxGeometry(3.1, 0.5, 2.1), lambert("#ffd60a", { emissive: new THREE.Color("#443300") }), chest.x, chest.y + 2.1, chest.z); }
    const anchor = pts[59]; if (anchor) { mk(new THREE.TorusGeometry(1.6, 0.3, 6, 16, Math.PI), lambert("#4a4f57"), anchor.x, anchor.y + 1.5, anchor.z).rotation.z = Math.PI; mk(new THREE.CylinderGeometry(0.25, 0.25, 4, 6), lambert("#4a4f57"), anchor.x, anchor.y + 3, anchor.z); }
    // bancs de poissons
    const fishM = [lambert("#ff9f1c"), lambert("#ffd60a"), lambert("#e63946")];
    for (let sch = 0; sch < 4; sch++) { const g = new THREE.Group(); for (let f = 0; f < 7; f++) { const fi = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), fishM[(sch + f) % 3]); fi.scale.set(1.8, 0.8, 0.6); fi.position.set((f % 3) * 1.6, (f % 2) * 1.2, Math.floor(f / 3) * 1.3); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 4), fishM[(sch + f) % 3]); tail.rotation.z = Math.PI / 2; tail.position.set(fi.position.x - 1.1, fi.position.y, fi.position.z); g.add(fi, tail); }
      group.add(g); const rr = Math.min(r.hl, r.hw) * (0.35 + sch * 0.15), y0 = (r.wy + r.bed) / 2 + sch - 1; anim.push((t) => { const a = t * (0.25 + sch * 0.05) + sch * 1.7; g.position.set(r.x + Math.cos(a) * rr, y0 + Math.sin(t + sch), r.z + Math.sin(a) * rr); g.rotation.y = -a; }); }
    // bulles
    const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 5), new THREE.MeshBasicMaterial({ color: "#d8f3ff", transparent: true, opacity: 0.7 }), 60); const bp = [];
    for (let k = 0; k < 60; k++) { const q = pts[k % pts.length] || { x: r.x, z: r.z, y: r.bed }; bp.push({ x: q.x + (R() - 0.5) * 3, z: q.z + (R() - 0.5) * 3, y0: q.y, ph: R() * 10 }); }
    group.add(bub); anim.push((t) => { bp.forEach((b2, k) => { const y = b2.y0 + ((t * 2.2 + b2.ph * 3) % Math.max(2, r.wy - b2.y0)); M4.compose(V1.set(b2.x + Math.sin(t * 2 + k) * 0.4, y, b2.z), Q.identity(), V2.set(1, 1, 1)); bub.setMatrixAt(k, M4); }); bub.instanceMatrix.needsUpdate = true; });
  };
  // ---- eau des rivières et du bassin, ponts
  WATERS.forEach((r) => {
    const col = def.eauCouleur || (def.id === "foret" ? "#d9962e" : def.id === "chateau" ? "#2f6b6b" : def.id === "port" ? "#22b0cc" : "#3d8fd1");
    const wm = eau(col, { opacite: 0.88, echelle: 2.4, vague: 0.8, ecume: def.id === "foret" ? 0.8 : 0.35 });
    const ry0 = Math.atan2(-r.az, r.ax);
    if (r.kind === "river") {
      const w = mk(new THREE.PlaneGeometry(2 * r.w + 6, 2 * r.len), wm, r.x, r.wy, r.z, 0); w.rotation.set(-Math.PI / 2, 0, -ry0, "YXZ"); w.rotation.set(-Math.PI / 2, 0, 0); w.rotateOnWorldAxis(new V3(0, 1, 0), ry0);
      // parapets et piles du pont
      const span = Math.ceil((r.w + 10) / SPACING), par = [], piles = [], stone = def.pierre || (def.id === "foret" || def.id === "haras" ? "#8b5a2b" : "#b9b1a3");
      for (let i = r.i - span; i <= r.i + span; i++) { const j = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)); [-1, 1].forEach((sd) => { const q = at(j, sd * (HB[j] + 0.3), 0); par.push({ x: q[0], y: q[1] + 0.7, z: q[2], sx: 0.8, sy: 1.6, sz: SPACING + 0.15, ry: Math.atan2(tx[j], tz[j]) }); }); }
      instBoxes(par, lambert(stone));
      [-1, 1].forEach((sd) => { const al = sd * (r.w + 1.5); const x = r.x + r.ax * al, z = r.z + r.az * al; piles.push({ x, y: (r.bed + py[r.i]) / 2 - 1, z, sx: 3, sy: py[r.i] - r.bed, sz: 2 * HB[r.i] + 2, ry: Math.atan2(r.ax, r.az) + Math.PI / 2 }); });
      instBoxes(piles, lambert(stone));
      // cidrerie au bord de la rivière de cidre
      if (def.id === "foret") {
        let side = 1, bx = 0, bz = 0; const okB = (x, z) => near(x, z, 40).every((i) => Math.hypot(px[i] - x, pz[i] - z) > HB[i] + 16);
        for (const [sd, al, off] of [[1, 1, 26], [-1, 1, 26], [1, -1, 26], [-1, -1, 26], [1, 1, 40], [-1, 1, 40], [1, -1, 40], [-1, -1, 40], [1, 1, 60], [-1, -1, 60]]) { const x = r.x + r.ax * al * (r.w + 20) + -r.az * sd * (HB[r.i] + off), z = r.z + r.az * al * (r.w + 20) + r.ax * sd * (HB[r.i] + off); if (okB(x, z)) { side = sd; bx = x; bz = z; break; } }
        const by = terrainH(bx, bz);
        const ry = Math.atan2(r.ax, r.az);
        mk(new THREE.BoxGeometry(16, 9, 12), lambert("#f1e3c6"), bx, by + 4.5, bz, ry);
        const roof = mk(new THREE.CylinderGeometry(0.01, 9.5, 6, 4, 1), lambert("#8c3b2a"), bx, by + 12, bz, ry + Math.PI / 4); roof.scale.set(1.15, 1, 0.85);
        for (let k = -1; k <= 1; k += 2) mk(new THREE.BoxGeometry(0.4, 9, 12.2), lambert("#6b3d22"), bx + Math.sin(ry + Math.PI / 2) * k * 6, by + 4.5, bz + Math.cos(ry + Math.PI / 2) * k * 6, ry);
        const sign = mk(new THREE.PlaneGeometry(12, 3), new THREE.MeshLambertMaterial({ map: textTex("CIDRERIE", "#7a2e1c", "#ffd88a"), side: THREE.DoubleSide }), bx - r.az * 0 + Math.sin(ry) * 6.2, by + 10.5, bz + Math.cos(ry) * 6.2, ry);
        sign.lookAt(r.x, by + 10.5, r.z);
        const apple = mk(new THREE.SphereGeometry(3.2, 16, 12), lambert("#d62828", { emissive: new THREE.Color("#300") }), bx, by + 17.5, bz); mk(new THREE.ConeGeometry(0.9, 2.4, 6), lambert("#2d6a1f"), bx + 0.8, by + 21, bz, 0);
        for (let k = 0; k < 7; k++) { const a2 = k / 7 * Math.PI - Math.PI / 2, ox = bx + Math.sin(ry) * 9 + Math.cos(a2) * 6, oz = bz + Math.cos(ry) * 9 + Math.sin(a2) * 6; const br = mk(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12), lambert("#8a5a2b"), ox, terrainH(ox, oz) + (k % 3 === 2 ? 3.3 : 1.1), oz); br.rotation.x = k % 2 ? Math.PI / 2 : 0; }
        const wheel = mk(new THREE.CylinderGeometry(4, 4, 1.2, 16), lambert("#6b3d22"), r.x + -r.az * side * (HB[r.i] + 12), r.wy + 2, r.z + r.ax * side * (HB[r.i] + 12)); wheel.rotation.set(0, 0, Math.PI / 2); wheel.rotateOnWorldAxis(new V3(0, 1, 0), ry); anim.push((t) => { wheel.rotateX(0.01); });
      }
    } else {
      if (r.kind === "lake") wm.uniforms.opacite.value = 0.72;
      const w = mk(new THREE.PlaneGeometry(2 * r.hl + 16, 2 * r.hw + 16), wm, r.x, r.wy, r.z, 0); w.rotation.set(-Math.PI / 2, 0, 0); w.rotateOnWorldAxis(new V3(0, 1, 0), ry0);
      if (!r.ship) { if (r.kind === "lake") underwater(r); return; }
      // le grand bateau : coque, proue, mâts, voiles, cheminée, bouées
      const S = r.ship, g = new THREE.Group(); g.position.set(r.x, 0, r.z); g.rotation.y = ry0; group.add(g);
      const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
      const hullH = S.deck - r.wy + 4;
      if (def.id === "port" || def.navire) { const bs = bigShip({ L: S.L, B: S.W, top: S.deck - 0.05 - r.wy }); bs.position.y = r.wy; g.add(bs); } else {
      add(new THREE.BoxGeometry(S.L, hullH, S.W), lambert("#1d3557"), 0, S.deck - hullH / 2 - 0.05, 0);
      add(new THREE.BoxGeometry(S.L + 0.2, 1.6, S.W + 0.2), lambert("#c1121f"), 0, r.wy + 0.5, 0);
      add(new THREE.BoxGeometry(S.L + 0.3, 1.0, S.W + 0.3), lambert("#ffffff"), 0, S.deck - 0.6, 0);
      const bow = add(new THREE.CylinderGeometry(0.01, S.W / 2, 22, 4, 1), lambert("#1d3557"), S.L / 2 + 10.5, S.deck - hullH / 2, 0); bow.rotation.set(0, Math.PI / 4, -Math.PI / 2); bow.scale.set(hullH / S.W * 1.4, 1, 1);
      const bow2 = add(new THREE.CylinderGeometry(0.01, S.W / 2, 22, 4, 1), lambert("#1d3557"), -S.L / 2 - 8.5, S.deck - hullH / 2, 0); bow2.rotation.set(0, Math.PI / 4, Math.PI / 2); bow2.scale.set(hullH / S.W * 1.4, 0.8, 1); }
      [-1, 1].forEach((sd) => { add(new THREE.BoxGeometry(S.L, 1.2, 0.4), lambert("#ffffff"), 0, S.deck + 0.6, sd * (S.W / 2 - 0.2));
        if (def.id !== "port" && !def.navire) for (let k = -2; k <= 2; k++) { const b2 = add(new THREE.TorusGeometry(1.1, 0.35, 8, 16), lambert(k % 2 ? "#ffffff" : "#e63946"), k * S.L / 5, S.deck - hullH * 0.45, sd * (S.W / 2 + 0.3)); b2.rotation.y = 0; }
        [-0.3, 0.25].forEach((u, m) => { const mx = u * S.L, mz = sd * (S.W / 2 - 1.4), hM = 26 - m * 4;
          add(new THREE.CylinderGeometry(0.45, 0.6, hM, 8), lambert("#6b3d22"), mx, S.deck + hM / 2, mz);
          const toile = canvasTex(128, 128, (c) => { c.fillStyle = "#fff6e2"; c.fillRect(0, 0, 128, 128); c.fillStyle = m ? "#2fb5c9" : "#e8472f"; for (let y = 10; y < 128; y += 40) c.fillRect(0, y, 128, 18); }); const sail = add(new THREE.PlaneGeometry(10, 12), new THREE.MeshLambertMaterial({ map: toile, emissive: new THREE.Color("#8c8a84"), emissiveMap: toile, side: THREE.DoubleSide }), mx, S.deck + hM * 0.62, mz - sd * 4.8); sail.rotation.y = Math.PI / 2;
          add(new THREE.BoxGeometry(0.3, 0.3, 11), lambert("#6b3d22"), mx, S.deck + hM * 0.62 + 6, mz - sd * 4.8);
          const flag = add(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshLambertMaterial({ color: m ? "#ffd60a" : "#e63946", side: THREE.DoubleSide }), mx - 1.5, S.deck + hM + 0.6, mz); anim.push((t) => { flag.rotation.y = Math.sin(t * 3 + m) * 0.3; }); }); });
      add(new THREE.CylinderGeometry(2, 2.3, 8, 12), lambert("#e63946"), -S.L * 0.42, S.deck + 4, S.W / 2 - 3);
      const name = add(new THREE.PlaneGeometry(14, 3), new THREE.MeshLambertMaterial({ map: textTex("LA BELLE ASTRID", "#1d3557", "#ffd60a"), side: THREE.DoubleSide }), S.L / 2 - 6, S.deck - hullH * 0.45, S.W / 2 + 0.35);
      const name2 = name.clone(); name2.position.z = -S.W / 2 - 0.35; name2.rotation.y = Math.PI; g.add(name2);
      // passerelles d'embarquement
      // (passerelles retirées : la route fait déjà la jonction quai-pont, elles dépassaient sur la chaussée)
      // quais
      const quay = []; [-1, 1].forEach((e) => { const qx = r.x + r.ax * e * (r.hl + 12), qz = r.z + r.az * e * (r.hl + 12); });
    }
  });
  // ---- le château qu'on traverse : murs, voûte, tours, herse, torches, bannières
  marks.zones.filter((z) => z[0] === "chateau").forEach(([, a, b]) => {
    const walls = [], roof = [], crenel = [], torches = [], stone = lambert("#b9b1a3", { flatShading: true });
    for (let i = a; i <= b; i += 2) { const ry = Math.atan2(tx[i], tz[i]);
      [-1, 1].forEach((sd) => { const q = at(i, sd * (HB[i] + 1.4), 0); walls.push({ x: q[0], y: q[1] + 6, z: q[2], sx: 2.6, sy: 14, sz: 2 * SPACING + 0.3, ry });
        if (i % 8 === 0) { const t2 = at(i, sd * (HB[i] - 0.1), 0); torches.push({ x: t2[0], y: t2[1] + 6.5, z: t2[2], sx: 0.5, sy: 0.9, sz: 0.5, ry }); } });
      const c = at(i, 0, 0); roof.push({ x: c[0], y: c[1] + 13.5, z: c[2], sx: 2 * HB[i] + 5.4, sy: 1.6, sz: 2 * SPACING + 0.3, ry });
      if (i % 4 === 0) [-1, 1].forEach((sd) => { const q = at(i, sd * (HB[i] + 1.4), 0); crenel.push({ x: q[0], y: q[1] + 14.6, z: q[2], sx: 2.8, sy: 1.6, sz: 2.2, ry }); }); }
    instBoxes(walls, stone); instBoxes(roof, lambert("#8d8576")); instBoxes(crenel, stone);
    const tm = instBoxes(torches, new THREE.MeshBasicMaterial({ color: "#ffb347" })); if (tm) anim.push((t) => { tm.material.color.setHSL(0.08, 1, 0.6 + 0.08 * Math.sin(t * 9)); });
    [a, b].forEach((i, e) => { const ry = Math.atan2(tx[i], tz[i]), c = at(i, 0, 0);
      [-1, 1].forEach((sd) => { const q = at(i, sd * (HB[i] + 5), 0); const tw = mk(new THREE.CylinderGeometry(5, 5.5, 24, 14), stone, q[0], q[1] + 9, q[2], 0); mk(new THREE.ConeGeometry(6.2, 8, 14), lambert("#5a6e8c"), q[0], q[1] + 25, q[2], 0);
        const ban = mk(new THREE.PlaneGeometry(2.6, 6), new THREE.MeshLambertMaterial({ color: sd > 0 ? "#c1121f" : "#1d3557", side: THREE.DoubleSide }), q[0] - tx[i] * (e ? -5.6 : 5.6), q[1] + 12, q[2] - tz[i] * (e ? -5.6 : 5.6), ry); });
      const front = mk(new THREE.BoxGeometry(2 * HB[i] + 6, 6, 3.2), stone, c[0], c[1] + 15, c[2], ry);
      const herse = mk(new THREE.PlaneGeometry(2 * HB[i], 3.5), new THREE.MeshLambertMaterial({ map: canvasTex(128, 32, (g2, W2, H2) => { g2.clearRect(0, 0, W2, H2); g2.fillStyle = "#3b3026"; for (let k = 0; k < 16; k++) g2.fillRect(k * 8 + 3, 0, 2, H2); for (let k = 0; k < 4; k++) g2.fillRect(0, k * 8 + 3, W2, 2); }), transparent: true, side: THREE.DoubleSide }), c[0], c[1] + 11, c[2], ry);
      const sign = mk(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshLambertMaterial({ map: textTex("CHÂTEAU DE GUILLAUME", "#1d3557", "#ffd60a", 768, 128), side: THREE.DoubleSide }), c[0] - tx[i] * (e ? -1.7 : 1.7), c[1] + 16, c[2] - tz[i] * (e ? -1.7 : 1.7), ry); });
  });
  // ---- volcan : on entre dans le cratère (spirale au-dessus de la lave) et on en sort en volant
  if (def.volcanIn && marks.helix.length) {
    const H = helixInfo(), Rw = H.r + Math.max(...HB) + 9;
    let ent = H.a; for (let i = H.a; i > 0; i--) if (Math.hypot(px[i] - H.x, pz[i] - H.z) > Rw) { ent = i; break; }
    let ex = H.b; for (let i = H.b; i < n; i++) if (Math.hypot(px[i] - H.x, pz[i] - H.z) > Rw) { ex = i; break; }
    const top = py[ex] - 3.5, base = groundY - 2, VH = top - base, rock = lambert("#3a2626", { flatShading: true, side: THREE.DoubleSide });
    const thE = Math.atan2(px[ent] - H.x, pz[ent] - H.z), gap = (Math.max(...HB) + 7) / Rw, gH = Math.min(VH, py[ent] + 14 - base);
    // paroi du cratère en segments : là où une route la traverse, la paroi s'arrête sous la route (jamais de mur au travers de la piste)
    const NSEG = 120, segs = [];
    for (let k = 0; k < NSEG; k++) {
      const th = (k + 0.5) / NSEG * Math.PI * 2, cx = H.x + Math.sin(th) * (Rw + 3.5), cz = H.z + Math.cos(th) * (Rw + 3.5);
      let hTop = top;
      for (const i of near(cx, cz, 30)) { const dd = Math.hypot(px[i] - cx, pz[i] - cz); if (dd < HB[i] + 6) hTop = Math.min(hTop, py[i] - 2.5); }
      if (hTop - base < 1.5) continue;
      segs.push({ x: cx, y: (hTop + base) / 2, z: cz, sx: 2 * Math.PI * (Rw + 3.5) / NSEG + 0.6, sy: hTop - base, sz: 7, ry: th, top: hTop });
    }
    instBoxes(segs, lambert("#3a2626", { flatShading: true }));
    instBoxes(segs.filter((q) => q.top > top - 0.1).map((q) => ({ x: q.x, y: q.top + 0.3, z: q.z, sx: q.sx, sy: 0.6, sz: 7.4, ry: q.ry })), lambert("#5a2a1a", { emissive: new THREE.Color("#3a0a00") }));
    // arche d'entrée en pierre
    const lavaM = new THREE.MeshBasicMaterial({ color: "#ff5a00" });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(Rw - 1, 48), lavaM); lake.rotation.x = -Math.PI / 2; lake.position.set(H.x, py[H.a] - 4, H.z); group.add(lake);
    anim.push((t) => { lavaM.color.setHSL(0.05 + 0.015 * Math.sin(t * 1.7), 1, 0.5 + 0.06 * Math.sin(t * 2.3)); });
    const bub = []; for (let k = 0; k < 14; k++) { const a2 = k * 2.4, rr = (k / 14) * (Rw - 8); const m = mk(new THREE.SphereGeometry(1.4 + (k % 3), 10, 8), new THREE.MeshBasicMaterial({ color: "#ffb000" }), H.x + Math.cos(a2) * rr, py[H.a] - 4, H.z + Math.sin(a2) * rr); bub.push(m); }
    anim.push((t) => bub.forEach((m, k) => { m.position.y = py[H.a] - 4 + Math.max(0, Math.sin(t * 1.3 + k)) * 1.5; }));
    const plume = mk(new THREE.SphereGeometry(Rw * 0.5, 14, 10), new THREE.MeshBasicMaterial({ color: "#ff8a3d", transparent: true, opacity: 0.18 }), H.x, top + Rw * 0.3, H.z); anim.push((t) => plume.scale.setScalar(1 + 0.08 * Math.sin(t)));
  }
  // ---- phare d'Honfleur près du tire-bouchon (section anti-gravité)
  if (def.id === "port") { let im = -1; for (let i = 0; i < n; i++) if (im < 0 || uy[i] < uy[im]) im = i;
    if (im >= 0 && uy[im] < 0.6) { const ry = Math.atan2(tx[im], tz[im]);
      for (const sd of [1, -1]) { const q = at(im, sd * (HB[im] + 22), 0); const ok = near(q[0], q[2], 40).every((i) => Math.hypot(px[i] - q[0], pz[i] - q[2]) > HB[i] + 10); if (!ok) continue;
        const gy = terrainH(q[0], q[2]), H2 = 42;
        const tower = mk(new THREE.CylinderGeometry(3.4, 5, H2, 20), new THREE.MeshLambertMaterial({ map: canvasTex(64, 256, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "#e63946" : "#ffffff"; g.fillRect(0, k * h / 8, w, h / 8); } }) }), q[0], gy + H2 / 2, q[2]);
        mk(new THREE.CylinderGeometry(3.6, 3.6, 4, 16), new THREE.MeshBasicMaterial({ color: "#fff6b0" }), q[0], gy + H2 + 2, q[2]); mk(new THREE.ConeGeometry(4.2, 4, 16), lambert("#1d3557"), q[0], gy + H2 + 6, q[2]);
        const beam = mk(new THREE.ConeGeometry(6, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#fff6b0", transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), q[0], gy + H2 + 2, q[2]); beam.geometry.translate(0, -30, 0); beam.rotation.z = Math.PI / 2;
        anim.push((t) => { beam.rotation.set(0, t * 0.8, Math.PI / 2, "YXZ"); });
        break; } } }
  // ---- trous de lave sur la route (à éviter)
  const lavaPits = [];
  if (def.lavaPits) {
    const pitM = new THREE.MeshBasicMaterial({ color: "#ff6a00" }), crust = lambert("#2a1410");
    for (let k = 0; k < def.lavaPits; k++) {
      const u = 0.06 + 0.88 * (k + 0.5) / def.lavaPits; let sP = closed ? u * LL : START + u * RL; if (marks.helix.some(([a, b]) => sP / SPACING > a - 10 && sP / SPACING < b + 10)) continue;
      if (ramps.some((r) => Math.abs(dS(r.s, sP)) < 30)) continue;
      const d = (k % 3 - 1) * halfAt(sP) * 0.5, r = 2.6 + (k % 2) * 0.8, f = frame(sP);
      const ring = new THREE.Mesh(new THREE.CircleGeometry(r + 0.9, 20), crust), lava = new THREE.Mesh(new THREE.CircleGeometry(r, 20), pitM);
      [ring, lava].forEach((m, j) => { m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.R.clone().negate(), f.U)); m.position.copy(f.p).addScaledVector(f.R, d).addScaledVector(f.U, 0.05 + j * 0.02); group.add(m); });
      lavaPits.push({ s: sP, d, r });
    }
    anim.push((t) => pitM.color.setHSL(0.06, 1, 0.5 + 0.08 * Math.sin(t * 4)));
  }
  // ---- le grand pommier (on grimpe autour du tronc, sur les branches) et les pommiers qui lâchent des pommes
  const appleSpots = [];
  if (def.bigTree && marks.helix.length) {
    const H = helixInfo(); let dmin = 0; const clr2 = (x, z) => { let m = Infinity; for (let i = 0; i < n; i += 2) m = Math.min(m, Math.hypot(px[i] - x, pz[i] - z) - HB[i]); return m; };
    { const cx0 = H.x, cz0 = H.z; for (let gx = -40; gx <= 40; gx += 4) for (let gz = -40; gz <= 40; gz += 4) { const c = clr2(cx0 + gx, cz0 + gz) - Math.hypot(gx, gz) * 0.1; if (c > dmin) { dmin = c; H.x = cx0 + gx; H.z = cz0 + gz; } } dmin = clr2(H.x, H.z); }
    const tr = Math.max(5, dmin - 4), topY = py[H.b] + 4, bark = lambert("#6b4226", { flatShading: true }); let roadTop = -Infinity; for (let i = 0; i < n; i++) if (Math.hypot(px[i] - H.x, pz[i] - H.z) < H.r * 1.9 + 30) roadTop = Math.max(roadTop, py[i]);
    const trunk = mk(new THREE.CylinderGeometry(tr * 0.8, tr, roadTop + 16 - groundY, 16), bark, H.x, (roadTop + 16 + groundY) / 2, H.z);
    const leaves = [lambert("#2f7d32"), lambert("#3f9a3a")];
    const cR = H.r * 0.5 + 6, cY = roadTop + 16 + cR * 0.7; // feuillage au-dessus de toutes les routes proches
    for (let k = 0; k < 9; k++) { const a2 = k * 0.7, rr = k ? H.r * 0.75 : 0; mk(new THREE.IcosahedronGeometry(cR + (k % 3) * 3, 2), leaves[k % 2], H.x + Math.cos(a2) * rr, cY + (k % 3) * 5, H.z + Math.sin(a2) * rr); }
    const apples = []; for (let k = 0; k < 40; k++) { const a2 = k * 2.39, rr = Math.sqrt(k / 40) * H.r * 1.2; apples.push({ x: H.x + Math.cos(a2) * rr, y: cY - cR * 0.5 + (k % 5) * 3, z: H.z + Math.sin(a2) * rr }); }
    const am = new THREE.InstancedMesh(new THREE.SphereGeometry(1.4, 10, 8), lambert("#d62828"), apples.length); apples.forEach((q, k) => { M4.compose(V1.set(q.x, q.y, q.z), Q.identity(), V2.set(1, 1, 1)); am.setMatrixAt(k, M4); }); group.add(am);
    // branches qui portent la route
    for (let i = H.a + 6; i <= H.b; i += 9) { const q = at(i, 0, 0), dd = Math.hypot(q[0] - H.x, q[2] - H.z), f2 = Math.max(0.2, 1 - (HB[i] + 1) / dd), y = q[1] - 1.8, A = new V3(H.x, y - 5, H.z), B = new V3(H.x + (q[0] - H.x) * f2, y, H.z + (q[2] - H.z) * f2), L = A.distanceTo(B); const br = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, L, 8), bark); br.position.copy(A).add(B).multiplyScalar(0.5); br.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); group.add(br); }
  }
  if (def.apples) {
    const trees = [], tops = [], fr = []; let last = -99;
    for (let i = 20; i < n - 20; i += 6) { if (!upright(i) || inHelix(i) || i - last < 45 || Math.abs(dS(i * SPACING, START)) < 40) continue; if (marks.zones.some(([, a, b]) => i > a - 15 && i < b + 15)) continue;
      const sd = (appleSpots.length % 2) ? 1 : -1, q = at(i, sd * (HB[i] + 3.5), 0), gy = terrainH(q[0], q[2]); if (q[1] - gy > 4) continue;
      trees.push({ x: q[0], y: gy, z: q[2] }); appleSpots.push({ s: i * SPACING, side: sd }); last = i; }
    instBoxes(trees.map((q) => ({ x: q.x, y: q.y + 3.5, z: q.z, sx: 1.2, sy: 7, sz: 1.2 })), lambert("#6b4226"));
    const cm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5, 1), lambert("#3f9a3a"), trees.length); trees.forEach((q, k) => { M4.compose(V1.set(q.x, q.y + 9, q.z), Q.identity(), V2.set(1.1, 0.9, 1.1)); cm.setMatrixAt(k, M4); }); group.add(cm);
    const ap = []; trees.forEach((q) => { for (let k = 0; k < 6; k++) { const a2 = k * 1.05; ap.push({ x: q.x + Math.cos(a2) * 4.6, y: q.y + 8 + (k % 3), z: q.z + Math.sin(a2) * 4.6 }); } });
    const apm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 6), lambert("#d62828"), ap.length); ap.forEach((q, k) => { M4.compose(V1.set(q.x, q.y, q.z), Q.identity(), V2.set(1, 1, 1)); apm.setMatrixAt(k, M4); }); group.add(apm);
  }
  LEVIS.forEach(([, a, b]) => { for (let i = a; i <= b; i++) GAP[(i + n) % n] = 0; });
  const GAL = galeries({ n, closed, px, py, pz, tx, tz, at, HB, group, anim, zones: ZONES, def, noiseTex });
  return { journee: VV && VV.journee, tour: (k, t) => { if (porte) porte.visible = k >= (def.tours || 3); if (VV && VV.tour) VV.tour(k, t); }, galeries: GAL, camCols: (PA ? PA.camCols : []).concat(GAL.camCols), placed: PA ? PA.placed : null, lod: PA ? PA.lod : null, portShow: PA ? PA.show : null, def, group, closed, N: n, L: LL, LL, W, half, BAR, CURB, E, START, RL, secLen, px, py, pz, tx, ty, tz, ux, uy, uz, rx, ry, rz, nx, nz, ky,
    frame, posAt, kyAt, halfAt, EAt, BARAt, agAt: (s) => AGF[ix(s)] === 1, AGF, HW, HB, dS, wrapS, ramps, bumps, boxes, coins, pads, ice, obstacles, stands, groundY, terrainH: solH, monuments: DV ? DV.monuments : null, reserves: DV ? DV.reserves : null, plus: DV ? DV.morceaux : null, plage: VV && VV.plage || null, ouverte: VV && VV.ouverte || null, baieS: VV && VV.baieS || 0, annonce: VV && VV.annonce || null, sansPose: VV && VV.sansPose || null, lavaPits, appleSpots, zones: marks.zones, marks, gapAt, waters: WATERS,
    update(t) { updateObstacles(t); anim.forEach((f) => f(t)); },
    dispose() { scene.remove(group); const seen = new Set(); group.traverse((o) => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach((m) => { if (seen.has(m) || m.userData.commune) return; seen.add(m); for (const k of ["map", "alphaMap", "emissiveMap", "normalMap"]) if (m[k]) m[k].dispose(); m.dispose(); }); }); } };
}

/* ---------- maquettes d'obstacles ---------- */
function makeObstacle(kind) {
  const g = new THREE.Group();
  if (kind === "crabe") {
    const m = lambert("#e63c2e");
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), m); b.scale.set(1.3, 0.55, 1); b.position.y = 0.7; g.add(b);
    [-1, 1].forEach((s) => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), m); c.position.set(0.9, 0.9, s * 1.3); c.scale.set(1.3, 0.8, 0.8); g.add(c);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), lambert("#ffffff")); e.position.set(0.7, 1.35, s * 0.35); g.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), lambert("#000")); p.position.set(0.85, 1.38, s * 0.35); g.add(p); });
  } else if (kind === "chateau") {
    const sand = lambert("#e2c27d");
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.4, 10), sand); b.position.y = 0.7; g.add(b);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.2, 8), sand); t.position.set(x, 1.1, z); g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 8), sand); c.position.set(x, 2.55, z); g.add(c); });
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.7), lambert("#e63946")); f.position.set(0, 2.6, 0.35); g.add(f);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 4), lambert("#fff")); pole.position.y = 2.2; g.add(pole);
  } else if (kind === "rocherfixe") {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 0), lambert("#55504a", { flatShading: true })); r.scale.set(1.2, 0.9, 1); r.position.y = 1.2; g.add(r);
    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), lambert("#6b645c", { flatShading: true })); r2.position.set(1.4, 0.6, 0.6); g.add(r2);
  } else if (kind === "botte") {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2, 14), lambert("#e0b84f")); b.rotation.x = Math.PI / 2; b.position.y = 1.3; g.add(b);
    const f = new THREE.Mesh(new THREE.CircleGeometry(1.25, 14), lambert("#c99a2e")); f.position.set(0, 1.3, 1.01); g.add(f);
    [-0.5, 0.5].forEach((z) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.05, 4, 16), lambert("#8b5a2b")); r.position.set(0, 1.3, z); g.add(r); });
  } else if (kind === "glacon") {
    const m = new THREE.MeshLambertMaterial({ color: "#bfe9ff", transparent: true, opacity: 0.85, emissive: new THREE.Color("#2a5a70") });
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), m); b.position.y = 1.2; b.rotation.y = 0.4; g.add(b);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), m); b2.position.set(0.3, 3, 0); b2.rotation.set(0.3, 0.8, 0.2); g.add(b2);
  } else if (kind === "cactus") {
    const m = lambert("#2f8f3a");
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 5, 10), m); t.position.y = 2.5; g.add(t);
    const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 8), m); a1.position.set(1.1, 3.2, 0); g.add(a1);
    const a2 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.8, 8), m); a2.position.set(-1.1, 2.5, 0); g.add(a2);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), lambert("#ff5fa2")); fl.position.y = 5.1; g.add(fl);
  } else if (kind === "cone") {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.9, 12), lambert("#ff7b00")); c.position.y = 0.95; g.add(c);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.35, 12), lambert("#ffffff", { emissive: new THREE.Color("#555") })); r.position.y = 1.0; g.add(r);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 1.6), lambert("#222")); base.position.y = 0.07; g.add(base);
    [1.6, -1.6].forEach((x) => { const c2 = c.clone(); c2.position.x = x; g.add(c2); const r2 = r.clone(); r2.position.x = x; g.add(r2); });
  } else if (kind === "cristal") {
    const m = new THREE.MeshBasicMaterial({ color: "#c58cff", transparent: true, opacity: 0.85 });
    [[0, 0, 4.2, 0], [0.9, 0.3, 2.6, 0.4], [-0.8, -0.2, 3, -0.3]].forEach(([x, z, h, rz]) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), m); c.scale.set(0.7, h / 2, 0.7); c.position.set(x, h / 2, z); c.rotation.z = rz; g.add(c); });
  } else if (kind === "cheval") {
    const c = ["#8a5530", "#5a3a26", "#c8a06a"][Math.floor(Math.random() * 3)], m = lambert("#ffffff", { vertexColors: true }); g.add(new THREE.Mesh(cheval(c, false), m)); const j = jambeCheval(c);
    JAMBES.forEach(([x, z]) => { const l = new THREE.Mesh(j, m); l.position.set(x, 0.95, z); l.name = "leg"; g.add(l); });
  } else if (kind === "mouton") {
    const horse = kind === "cheval", c = horse ? ["#7b4a26", "#3b2414", "#c8a06a"][Math.floor(Math.random() * 3)] : "#f4f1ea", m = lambert(c);
    const body = new THREE.Mesh(horse ? new THREE.BoxGeometry(3, 1.3, 1.1) : new THREE.SphereGeometry(1.1, 10, 8), m); body.position.y = horse ? 2.1 : 1.3; if (!horse) body.scale.set(1.3, 0.9, 0.9); g.add(body);
    const head = new THREE.Mesh(horse ? new THREE.BoxGeometry(1.2, 0.6, 0.6) : new THREE.SphereGeometry(0.45, 8, 6), lambert(horse ? c : "#2b2b2b")); head.position.set(horse ? 1.9 : 1.4, horse ? 3.0 : 1.5, 0); if (horse) head.rotation.z = -0.6; g.add(head);
    if (horse) { const neck = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.5), m); neck.position.set(1.4, 2.7, 0); neck.rotation.z = -0.5; g.add(neck); const mane = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.3, 0.3), lambert("#1b1209")); mane.position.set(1.2, 2.9, 0); mane.rotation.z = -0.5; g.add(mane); }
    [[-1, -0.4], [-1, 0.4], [1, -0.4], [1, 0.4]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, horse ? 1.6 : 0.8, 0.3), lambert(horse ? "#2b1a0e" : "#2b2b2b")); l.position.set(x * (horse ? 1.1 : 0.7), horse ? 0.8 : 0.4, z); l.name = "leg"; g.add(l); });
  } else if (kind === "caisse" || kind === "tonneau") {
    if (kind === "caisse") { const w = lambert("#b07a3c"); [[0, 0.9, 0], [1.9, 0.9, 0.2], [0.9, 2.7, 0.1]].forEach(([x, y, z]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), w); b.position.set(x - 0.9, y, z); g.add(b); const e = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.2, 1.85), lambert("#6b4520")); e.position.set(x - 0.9, y, z); g.add(e); }); }
    else { [[0, 0], [1.6, 0.3]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.9, 12), lambert("#8b5a2b")); b.position.set(x - 0.8, 0.95, z); g.add(b); [0.35, 1.55].forEach((y) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 4, 16), lambert("#444")); r.rotation.x = Math.PI / 2; r.position.set(x - 0.8, y, z); g.add(r); }); }); }
  } else if (kind === "rocher") {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), lambert("#3b3b3f", { flatShading: true })); r.position.y = 1.9; g.add(r);
  } else if (kind === "tronc") {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 4.5, 10), lambert("#7a4b2a")); t.rotation.x = Math.PI / 2; t.position.y = 0.8; g.add(t);
    const r = new THREE.Mesh(new THREE.CircleGeometry(0.78, 10), lambert("#d9b07a")); r.position.set(0, 0.8, 2.26); g.add(r);
  } else if (kind === "bonhomme") {
    const w = lambert("#ffffff");
    [[1.1, 1.0], [0.8, 2.6], [0.55, 3.75]].forEach(([r, y]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), w); s.position.y = y; g.add(s); });
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.7, 8), lambert("#ff8c1a")); n.rotation.z = -Math.PI / 2; n.position.set(0.8, 3.75, 0); g.add(n);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 12), lambert("#222")); h.position.y = 4.4; g.add(h);
  } else if (kind === "virevolte") {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), new THREE.MeshLambertMaterial({ color: "#a37a3e", wireframe: true })); s.position.y = 1.4; g.add(s);
    const s2 = s.clone(); s2.scale.setScalar(0.7); g.add(s2);
  } else if (kind === "voiture") {
    const c = ["#2ec4b6", "#ff595e", "#ffca3a"][Math.floor(Math.random() * 3)];
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 2.2), lambert(c)); b.position.y = 0.95; g.add(b);
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 2), lambert("#cde")); t.position.y = 2; g.add(t);
    [[-1.4, 1.1], [1.4, 1.1], [-1.4, -1.1], [1.4, -1.1]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10), lambert("#111")); w.rotation.x = Math.PI / 2; w.position.set(x, 0.45, z); g.add(w); });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff6b0" })); l.position.set(2.1, 1, 0.7); g.add(l); const l2 = l.clone(); l2.position.z = -0.7; g.add(l2);
    g.rotation.order = "YXZ"; g.children.forEach((ch) => { ch.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); ch.rotation.y += Math.PI / 2; });
  } else if (kind === "boule") {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), new THREE.MeshBasicMaterial({ color: "#ff7b00" })); g.add(s);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffcc00", transparent: true, opacity: 0.35 })); g.add(s2);
  } else if (kind === "comete") {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: "#b8f7ff" })); s.position.y = 1.6; g.add(s);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), new THREE.MeshBasicMaterial({ color: "#5ad8ff", transparent: true, opacity: 0.3 })); s2.position.y = 1.6; g.add(s2);
  }
  return g;
}

/* ---------- décors par thème ---------- */
function decorate(def, group, T) {
  const { N, px, py, pz, nx, nz, half, groundY, maxR, minR, maxY, clear, R, at, anim } = T;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
  // positions candidates : de part et d'autre de la piste, puis éparpillées
  const spots = (count, minOff, maxOff, minClear) => {
    const out = []; let guard = 0;
    while (out.length < count && guard++ < count * 12) {
      const i = Math.floor(R() * N), side = R() < 0.5 ? -1 : 1, off = half + minOff + R() * (maxOff - minOff);
      const x = px[i] + nx[i] * off * side, z = pz[i] + nz[i] * off * side;
      if (clear(x, z, half + (minClear || 6))) out.push({ x, z, y: def.ground ? T.terrainH(x, z) : py[i] - 4, i, side });
    }
    return out;
  };
  const inst = (geo, mat, list, f) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((s, n) => { const o = f(s, n); P.set(o.x, o.y, o.z); E.set(0, o.ry || 0, o.rz || 0); Q.setFromEuler(E); S.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1); M.compose(P, Q, S); im.setMatrixAt(n, M); });
    im.instanceMatrix.needsUpdate = true; group.add(im); return im;
  };
  const trees = (list, trunkC, leafC, cone, h, neige, pommes) => { inst(cone ? arbreCone(trunkC, leafC, h || 7, neige) : arbreRond(trunkC, leafC, pommes), lambert("#ffffff", { vertexColors: true }), list, (s) => ({ x: s.x, y: s.y - 0.2, z: s.z, s: s.k, ry: s.k * 7 })); };
  const withK = (l, a, b) => l.map((s) => Object.assign(s, { k: a + R() * (b - a) }));
  const mountains = (color, n, dist, hMin, hMax, snow) => {
    const list = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R() * 0.2, d = maxR * 1.3 + dist + R() * 80; list.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: hMin + R() * (hMax - hMin) }); }
    if (!snow && color !== "#251818") { inst(colline(), lambert(color), list, (s) => ({ x: s.x, y: groundY - 6, z: s.z, sx: s.h * 1.7, sy: s.h * 0.75 + (def.hills || 0) * 0.5, sz: s.h * 1.5, ry: s.h })); return; } // campagne : des collines rondes
    const PIED = 1.6; // le bas descend sous l'horizon : la montagne ne flotte plus au-dessus de la brume
    inst(new THREE.ConeGeometry(1, 1, 7), lambert(color, { flatShading: true }), list, (s) => ({ x: s.x, y: groundY + (def.hills || 0) * 0.5 + s.h * (1 - PIED / 2) - 1, z: s.z, sx: s.h * 0.9 * PIED, sy: s.h * PIED, sz: s.h * 0.9 * PIED, ry: s.h }));
    if (snow) inst(new THREE.ConeGeometry(1, 1, 7), lambert("#ffffff", { flatShading: true }), list, (s) => ({ x: s.x, y: groundY + (def.hills || 0) * 0.5 + s.h * 0.85, z: s.z, sx: s.h * 0.29, sy: s.h * 0.32, sz: s.h * 0.29, ry: s.h }));
  };
  // barrières de pneus / poteaux le long de la piste
  const barrier = () => {}; // remplacé par les rambardes de la piste


  if (def.deco === "plage") {
    const sea = new THREE.Mesh(new THREE.RingGeometry(maxR * 1.35, maxR * 4 + 400, 64), eau("#1c96dc", { ecume: 0.6 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = groundY + 0.25; group.add(sea);
    anim.push((t) => { sea.position.y = groundY + 0.25 + Math.sin(t * 0.8) * 0.15; });
    const par = withK(spots(70, 10, 55), 0.9, 1.3);
    inst(new THREE.CylinderGeometry(0.12, 0.12, 4, 6), lambert("#ddd"), par, (s) => ({ x: s.x, y: s.y + 2 * s.k, z: s.z, s: s.k }));
    ["#e63946", "#ffb703", "#2a9d8f", "#ffffff"].forEach((c, n) => inst(new THREE.ConeGeometry(2.6, 1.2, 10), lambert(c), par.filter((s, k) => k % 4 === n), (s) => ({ x: s.x, y: s.y + 4.1 * s.k, z: s.z, s: s.k })));
    const cab = spots(46, 8, 26, 7);
    void cab; // (les cabines de plage sont maintenant alignées au bord de la piste : abords.js ; le tirage garde le reste du décor en place)
    const buoys = []; for (let i = 0; i < 40; i++) { const a = R() * 6.28, d = maxR * 1.5 + R() * 160; buoys.push({ x: Math.cos(a) * d, z: Math.sin(a) * d }); }
    inst(new THREE.SphereGeometry(1, 10, 8), lambert("#ff6b35"), buoys, (s) => ({ x: s.x, y: groundY + 0.6, z: s.z }));
    const boats = buoys.slice(0, 10);
    inst(new THREE.ConeGeometry(3, 9, 3), lambert("#ffffff"), boats, (s) => ({ x: s.x + 12, y: groundY + 5.5, z: s.z, ry: s.x }));
    inst(new THREE.BoxGeometry(7, 1.4, 2.6), lambert("#8b5a2b"), boats, (s) => ({ x: s.x + 12, y: groundY + 0.9, z: s.z, ry: s.x }));
    barrier("#ffffff", "#e63946", 6);
  }
  if (def.deco === "falaises") {
    const rocks = withK(spots(110, 12, 70, 7), 2, 7);
    inst(new THREE.DodecahedronGeometry(1, 0), lambert("#59606b", { flatShading: true }), rocks, (s) => ({ x: s.x, y: s.y + s.k * 0.6, z: s.z, sx: s.k * 1.4, sy: s.k * (1 + (s.i % 3)), sz: s.k, ry: s.i }));
    const cows = withK(spots(30, 10, 45, 7), 1, 1.2);
    void cows; // (les vaches paissent au bord de la piste : abords.js)
    // squelettes de dinosaures (clin d'œil au Paléospace)
    spots(4, 18, 40, 12).forEach((s) => {
      const d = new THREE.Group(), bone = lambert("#efe6cf");
      for (let v = 0; v < 9; v++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.6 - Math.abs(v - 4) * 0.15, 0.13, 6, 12, Math.PI), bone); r.position.set(v * 0.9 - 4, 5, 0); r.rotation.y = Math.PI / 2; d.add(r); }
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 16, 6), bone); sp.rotation.z = Math.PI / 2; sp.position.y = 6.6; d.add(sp);
      const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 9, 6), bone); nk.rotation.z = -0.8; nk.position.set(9.5, 9.5, 0); d.add(nk);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1), bone); hd.position.set(13, 12.5, 0); d.add(hd);
      [[-3, 1], [-3, -1], [3, 1], [3, -1]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 6, 6), bone); l.position.set(x, 3, z); d.add(l); });
      d.position.set(s.x, s.y, s.z); d.rotation.y = s.i; d.scale.setScalar(0.9); group.add(d);
    });
    mountains("#7fa05c", 22, 60, 50, 110);
    barrier("#222222", "#f1f1f1", 6);
  }
  if (def.deco === "foret") {
    const t1 = withK(spots(160, 9, 80, 6), 0.9, 1.6); trees(t1, "#7a4d30", "#3a9150", true, 8);
    const t2 = withK(spots(90, 9, 60, 6), 0.9, 1.3); trees(t2, "#7a4b2a", "#5fb552", false, 0, false, "#ef3f35");
    mountains("#5fa04e", 20, 70, 60, 120);
    barrier("#7a4b2a", "#f4d35e", 7);
  }
  if (def.deco === "neige") {
    const t1 = withK(spots(170, 9, 80, 6), 0.9, 1.6); trees(t1, "#6d4c3d", "#2f8060", true, 8, true);
    const sm = spots(16, 10, 30, 7);
    void sm; // (bonshommes de neige : abords.js)
    mountains("#8fa3bf", 24, 50, 80, 160, true);
    // neige qui tombe
    const n = 3000, g = new THREE.BufferGeometry(), arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = (R() - 0.5) * maxR * 2.6; arr[i * 3 + 1] = groundY + R() * 80; arr[i * 3 + 2] = (R() - 0.5) * maxR * 2.6; }
    g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const snow = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: 0.6 })); group.add(snow);
    anim.push((t) => { snow.position.y = -((t * 6) % 80) + 40; });
    barrier("#2a6fdb", "#ffffff", 6);
  }
  if (def.deco === "desert") {
    const dunes = withK(spots(60, 25, 120, 14), 6, 16);
    inst(new THREE.SphereGeometry(1, 14, 8), lambert("#e7b060"), dunes, (s) => ({ x: s.x, y: s.y - s.k * 0.4, z: s.z, sx: s.k * 2.2, sy: s.k * 0.6, sz: s.k * 1.4, ry: s.i }));
    const cac = withK(spots(90, 8, 60, 6), 0.8, 1.5);
    inst(cactus(), lambert("#ffffff", { vertexColors: true }), cac, (s) => ({ x: s.x, y: s.y, z: s.z, s: s.k, ry: s.i }));
    const pyr = []; for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, d = maxR * 1.25 + 60 + i * 25; pyr.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: 50 + i * 12 }); }
    inst(new THREE.ConeGeometry(1, 1, 4), lambert("#d9a14e", { flatShading: true }), pyr, (s) => ({ x: s.x, y: groundY + s.h / 2, z: s.z, sx: s.h, sy: s.h, sz: s.h, ry: 0.78 }));
    barrier("#c0392b", "#f5e6c8", 7);
  }
  if (def.deco === "ville") {
    const bl = withK(spots(120, 14, 70, 10), 1, 1);
    const winTex = (c) => canvasTex(64, 128, (g) => { g.fillStyle = "#15172a"; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 128; y += 10) for (let x = 4; x < 64; x += 10) { g.fillStyle = Math.random() < 0.55 ? c : "#232642"; g.fillRect(x, y, 6, 6); } });
    ["#ffe29a", "#9ae6ff", "#ff9ad5"].forEach((c, n) => {
      const list = bl.filter((s, k) => k % 3 === n).map((s) => Object.assign(s, { h: 12 + R() * 40, wd: 6 + R() * 6 }));
      const tex = winTex(c);
      inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: tex, emissive: new THREE.Color("#ffffff"), emissiveMap: tex }), list, (s) => ({ x: s.x, y: s.y + s.h / 2, z: s.z, sx: s.wd, sy: s.h, sz: s.wd, ry: Math.atan2(nx[s.i], nz[s.i]) }));
    });
    const lamps = []; for (let i = 0; i < N; i += 14) [-1, 1].forEach((sd) => { const off = (half + 4) * sd; lamps.push({ x: px[i] + nx[i] * off, z: pz[i] + nz[i] * off, y: py[i] }); });
    inst(new THREE.CylinderGeometry(0.15, 0.2, 6, 6), lambert("#555"), lamps, (s) => ({ x: s.x, y: s.y + 3, z: s.z }));
    inst(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: "#fff1a8" }), lamps, (s) => ({ x: s.x, y: s.y + 6.2, z: s.z }));
    for (let i = 0; i < 1500; i++) R(); // (étoiles : dessinées par le ciel, rendu.js ; le tirage garde le reste du décor en place)
    barrier("#ffd60a", "#1d1d1d", 6);
  }
  if (def.deco === "volcan") {
    const rocks = withK(spots(90, 10, 60, 7), 1.5, 5);
    inst(new THREE.DodecahedronGeometry(1, 0), lambert("#3a2a2a", { flatShading: true }), rocks, (s) => ({ x: s.x, y: s.y + s.k * 0.5, z: s.z, sx: s.k, sy: s.k * 1.6, sz: s.k, ry: s.i }));
    let hx = 0, hz = 0, hr = Math.max(40, minR * 0.62), top = maxY;
    if (T.marks && T.marks.helix && T.marks.helix.length) { const [a, b] = T.marks.helix[0]; let c = 0; for (let i = a; i <= b; i++) { hx += px[i]; hz += pz[i]; c++; } hx /= c; hz /= c; hr = Infinity; for (let i = a; i <= b; i++) hr = Math.min(hr, Math.hypot(px[i] - hx, pz[i] - hz)); hr = Math.max(14, hr - half - 4); top = py[b] + 25; }
    if (!def.volcanIn) {
    const VH = top - groundY; const v = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.35, hr, VH, 14, 1, true), lambert("#2b1d1d", { flatShading: true, side: THREE.DoubleSide }));
    v.position.set(hx, groundY + VH / 2, hz); group.add(v);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(hr * 0.35, 16), new THREE.MeshBasicMaterial({ color: "#ff6a00" })); glow.rotation.x = -Math.PI / 2; glow.position.set(hx, groundY + VH - 0.5, hz); group.add(glow);
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.6, 12, 8), new THREE.MeshBasicMaterial({ color: "#ff8a3d", transparent: true, opacity: 0.25 })); smoke.position.set(hx, groundY + VH + hr * 0.4, hz); group.add(smoke);
    anim.push((t) => { smoke.scale.setScalar(1 + Math.sin(t * 1.5) * 0.1); });
    }
    mountains("#251818", 18, 60, 60, 120);
    barrier("#ff6b00", "#2b2b2b", 6);
  }
  /* ----- outils de décor communs ----- */
  const freeR = (x, z, max) => { let r = 4; while (r < max && clear(x, z, r + 6)) r += 4; return r; };
  const hcenter = () => { if (T.marks && T.marks.helix && T.marks.helix.length) { const [a, b] = T.marks.helix[0]; let x = 0, z = 0, c = 0; for (let i = a; i <= b; i++) { x += px[i]; z += pz[i]; c++; } return [x / c, z / c]; } return [0, 0]; };
  const housesRow = (list, colors, hMin, hMax) => {
    colors.forEach((c, n) => {
      const sub = list.filter((q, k) => k % colors.length === n).map((q) => Object.assign(q, { hh: hMin + R() * (hMax - hMin) }));
      inst(new THREE.BoxGeometry(1, 1, 1), lambert(c), sub, (q) => ({ x: q.x, y: q.y + q.hh / 2, z: q.z, sx: 6, sy: q.hh, sz: 5, ry: q.ry || 0 }));
      inst(new THREE.ConeGeometry(4.6, 3.6, 4), lambert(n % 2 ? "#5b3a29" : "#3d4b5c"), sub, (q) => ({ x: q.x, y: q.y + q.hh + 1.8, z: q.z, ry: (q.ry || 0) + Math.PI / 4 }));
      inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#fff2b3" }), sub, (q) => ({ x: q.x + Math.cos(q.ry || 0) * 2.55, y: q.y + q.hh * 0.6, z: q.z - Math.sin(q.ry || 0) * 2.55, sx: 0.2, sy: 1.2, sz: 1.2, ry: q.ry || 0 }));
    });
  };
  if (def.deco === "haras") {
    // prés, barrières blanches, chevaux, granges, pommiers
    const fence = []; for (let i = 0; i < N; i += 3) [-1, 1].forEach((sd) => { const off = (half + 3) * sd, x = px[i] + nx[i] * off, z = pz[i] + nz[i] * off; fence.push({ x, z, y: T.terrainH(x, z), ry: Math.atan2(nx[i], nz[i]) }); });
    inst(new THREE.BoxGeometry(0.25, 1.5, 0.25), lambert("#ffffff"), fence.filter((q, k) => k % 2 === 0), (q) => ({ x: q.x, y: q.y + 0.75, z: q.z }));
    inst(new THREE.BoxGeometry(0.15, 0.18, 6.2), lambert("#ffffff"), fence, (q) => ({ x: q.x, y: q.y + 1.2, z: q.z, ry: q.ry + Math.PI / 2 }));
    inst(new THREE.BoxGeometry(0.15, 0.18, 6.2), lambert("#ffffff"), fence, (q) => ({ x: q.x, y: q.y + 0.6, z: q.z, ry: q.ry + Math.PI / 2 }));
    const horses = withK(spots(26, 12, 60, 8), 0.9, 1.1);
    ["#7b4a26", "#3b2414", "#c8a06a", "#efe6d6"].forEach((c, n) => { const sub = horses.filter((q, k) => k % 4 === n);
      inst(cheval(c), lambert("#ffffff", { vertexColors: true }), sub, (q) => ({ x: q.x, y: q.y, z: q.z, ry: q.i, s: q.k })); });
    const barns = spots(8, 30, 70, 16);
    inst(new THREE.BoxGeometry(14, 7, 9), lambert("#b23a2a"), barns, (q) => ({ x: q.x, y: q.y + 3.5, z: q.z, ry: q.i }));
    inst(new THREE.ConeGeometry(9, 4, 4), lambert("#3d2b1f"), barns, (q) => ({ x: q.x, y: q.y + 9, z: q.z, ry: q.i + Math.PI / 4, sx: 1.1, sz: 0.75 }));
    const t2 = withK(spots(70, 12, 80, 7), 0.9, 1.3); trees(t2, "#7a4b2a", "#66bb55", false, 0, false, "#ef3f35");
    mountains("#78b557", 20, 70, 50, 100);
  }
  if (def.deco === "port") {
    const [cx0, cz0] = [0, 0], rr = freeR(cx0, cz0, 160);
    // village coloré au centre et le long du quai
    const vil = []; for (let k = 0; k < 40; k++) { const a = R() * 6.28, d = R() * Math.max(10, rr - 12), x = cx0 + Math.cos(a) * d, z = cz0 + Math.sin(a) * d; if (clear(x, z, half + 6)) vil.push({ x, z, y: T.terrainH(x, z), ry: R() * 6.28 }); }
    housesRow(vil.concat(spots(40, 8, 26, 8).map((q) => Object.assign(q, { ry: Math.atan2(nx[q.i], nz[q.i]) }))), ["#e9c46a", "#f4a261", "#e76f51", "#2a9d8f", "#8ecae6", "#f1faee"], 9, 18);
    // phare
    const lp = spots(1, 40, 60, 20)[0]; if (lp) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 22, 12), lambert("#ffffff")); tw.position.set(lp.x, lp.y + 11, lp.z); group.add(tw); [6, 14].forEach((y) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 2.5, 12), lambert("#e63946")); b.position.set(lp.x, lp.y + y, lp.z); group.add(b); }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff3a0" })); lamp.position.set(lp.x, lp.y + 23.5, lp.z); group.add(lamp); }
    // voiliers
    const boats = []; for (let k = 0; k < 24; k++) { const a = R() * 6.28, d = maxR * 1.25 + 30 + R() * 160; boats.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, ry: R() * 6 }); }
    inst(new THREE.BoxGeometry(9, 1.8, 3.2), lambert("#ffffff"), boats, (q) => ({ x: q.x, y: groundY + 1.8, z: q.z, ry: q.ry }));
    inst(new THREE.ConeGeometry(3, 10, 3), lambert("#f1faee"), boats, (q) => ({ x: q.x, y: groundY + 8, z: q.z, ry: q.ry, sz: 0.2 }));
    inst(new THREE.CylinderGeometry(0.15, 0.15, 12, 4), lambert("#6b4520"), boats, (q) => ({ x: q.x, y: groundY + 8, z: q.z }));
    const docks = spots(10, 6, 16, 6); inst(new THREE.BoxGeometry(14, 0.6, 4), lambert("#8b5a2b"), docks, (q) => ({ x: q.x, y: groundY + 1.6, z: q.z, ry: q.i }));
  }
  if (def.deco === "chateau") {
    const rr = Math.max(25, freeR(0, 0, 150) - 8);
    const lake = new THREE.Mesh(new THREE.CircleGeometry(rr, 40), eau("#2f7fc0", { echelle: 1.8, vague: 0.7, ecume: 0.15 })); lake.rotation.x = -Math.PI / 2; const ly = T.terrainH(0, 0) + 0.6; lake.position.set(0, ly, 0); group.add(lake);
    const cs = Math.min(1.4, rr / 40), stone = lambert("#b9b1a5"), roof = lambert("#3d4b8c"), cg = new THREE.Group();
    const keep = new THREE.Mesh(new THREE.BoxGeometry(22, 18, 22), stone); keep.position.y = 9; cg.add(keep);
    [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 26, 12), stone); t.position.set(x, 13, z); cg.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(4.6, 8, 12), roof); c.position.set(x, 30, z); cg.add(c); const fl = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshLambertMaterial({ color: "#c1121f", side: THREE.DoubleSide })); fl.position.set(x + 1.6, 36, z); cg.add(fl); });
    const big = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 32, 14), stone); big.position.y = 16; cg.add(big); const bc = new THREE.Mesh(new THREE.ConeGeometry(6.5, 11, 14), roof); bc.position.y = 37.5; cg.add(bc);
    for (let k = 0; k < 8; k++) { const cr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2, 2.2), stone); const a = k / 8 * 6.28; cr.position.set(Math.cos(a) * 9.5, 19, Math.sin(a) * 9.5); cg.add(cr); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 5), lambert("#4a2c14")); door.position.set(11.1, 3.5, 0); cg.add(door);
    cg.scale.setScalar(cs); cg.position.set(0, ly - 0.5, 0); group.add(cg);
    const t1 = withK(spots(150, 10, 80, 6), 0.9, 1.5); trees(t1, "#6b4226", "#2f6e32", true, 8);
    mountains("#4a6d3a", 20, 70, 50, 100);
  }
  if (def.deco === "mont") {
    // le mont est posé à l'endroit le plus dégagé près du centre de la spirale : aucune route ne le traverse
    const [cx0, cz0] = hcenter(); let hx = cx0, hz = cz0, hr = 0;
    const clr = (x, z) => { let m = Infinity; for (let i = 0; i < N; i += 2) m = Math.min(m, Math.hypot(px[i] - x, pz[i] - z)); return m; };
    for (let gx = -60; gx <= 60; gx += 6) for (let gz = -60; gz <= 60; gz += 6) { const c = clr(cx0 + gx, cz0 + gz) - Math.hypot(gx, gz) * 0.15; if (c > hr) { hr = c; hx = cx0 + gx; hz = cz0 + gz; } }
    hr = clr(hx, hz);
    const base = Math.max(4, hr - half - 4), top = maxY;
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.45, base, top - groundY, 16, 1, false), lambert("#8d8272", { flatShading: true })); mount.position.set(hx, groundY + (top - groundY) / 2, hz); group.add(mount);
    const ab = new THREE.Group(), st = lambert("#d9cfc0");
    const nave = new THREE.Mesh(new THREE.BoxGeometry(base * 0.7, 10, base * 0.35), st); nave.position.y = 5; ab.add(nave);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 18, 6), st); tower.position.y = 14; ab.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 24, 8), lambert("#6b6f78")); spire.position.y = 35; ab.add(spire);
    const angel = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshLambertMaterial({ color: "#ffd166", emissive: new THREE.Color("#665500") })); angel.position.y = 48; ab.add(angel);
    ab.position.set(hx, top, hz); group.add(ab);
    const vil = []; for (let k = 0; k < 40; k++) { const a = R() * 6.28, y = groundY + R() * (top - groundY) * 0.8, rad = base * (1 - (y - groundY) / (top - groundY) * 0.55) - 2; if (rad < 4) continue; vil.push({ x: hx + Math.cos(a) * rad, z: hz + Math.sin(a) * rad, y, ry: -a }); }
    housesRow(vil, ["#cfc4b2", "#bdb19d", "#d8cdb9"], 5, 9);
    const sheep = withK(spots(40, 10, 70, 6), 0.8, 1.1);
    inst(new THREE.SphereGeometry(1, 8, 6), lambert("#f4f1ea"), sheep, (q) => ({ x: q.x, y: q.y + 1.1, z: q.z, sx: 1.3, sy: 0.9, sz: 0.9 }));
    inst(new THREE.SphereGeometry(0.4, 6, 5), lambert("#2b2b2b"), sheep, (q) => ({ x: q.x + 1.2, y: q.y + 1.3, z: q.z }));
  }
  /* ----- ambiance commune : nuages, montgolfières, panneaux, fleurs, mouettes ----- */
  if (!def.night) {
    for (let k = 0; k < 26 * 5; k++) R(); // (nuages : dessinés par le ciel, rendu.js)
    if (def.id !== "neige" && def.id !== "desert") for (let k = 0; k < 4; k++) {
      const bg = new THREE.Group(), cols = [["#e63946", "#ffd166"], ["#3a86ff", "#ffffff"], ["#2bb24c", "#ffd60a"], ["#9b5de5", "#f15bb5"]][k];
      const ball = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), lambert(cols[0])); ball.scale.y = 1.2; bg.add(ball);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(6.05, 6.05, 2.2, 16, 1, true), lambert(cols[1])); bg.add(band);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), lambert("#8b5a2b")); bk.position.y = -9.5; bg.add(bk);
      const a = k * 1.6 + 0.4, d = maxR * (0.6 + 0.3 * k); bg.position.set(Math.cos(a) * d, maxY + 40 + k * 12, Math.sin(a) * d); group.add(bg);
      const b0 = bg.position.clone(); anim.push((t) => { bg.position.y = b0.y + Math.sin(t * 0.4 + k) * 4; bg.position.x = b0.x + Math.sin(t * 0.05 + k) * 30; });
    }
  }
  if (def.ground) {
    const VM = globalThis.VILLERS_MARIAGE, mariage = VM && VM.actif ? VM.prenoms.join(" ♥ ").toUpperCase() : "VIVE LES AMIS"; // (commun/mariage.js)
    const msgs = ["VILLERS KART", "GRAND PRIX " + new Date().getFullYear(), mariage, "TEAM COMPLOT", "VACHES NOIRES", "CIDRE RACING", "VILLERS-SUR-MER", "PLEIN GAZ !"];
    const cols = [["#e63946", "#ffffff"], ["#1d3557", "#ffd166"], ["#ff5d8f", "#ffffff"], ["#2a9d8f", "#ffffff"], ["#111111", "#f1f1f1"], ["#ffb703", "#1d3557"], ["#3a86ff", "#ffffff"], ["#8ac926", "#1d3557"]];
    const planche = canvasTex(512, 1024, (g, w) => msgs.forEach((m, j) => { const [bg, fg] = cols[j], y = j * 128, h = 128; g.fillStyle = bg; g.fillRect(0, y, w, h); g.fillStyle = fg; let px = 64; do { g.font = "900 " + px + "px Arial Black, Arial"; px -= 3; } while (g.measureText(m).width > w - 44); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(m, w / 2, y + h / 2 + 4); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, y + 6, w - 12, h - 12); }));
    const matPlanche = new THREE.MeshLambertMaterial({ map: planche, emissive: new THREE.Color(def.night ? "#555555" : "#000000") }), geoPlanche = msgs.map((m, j) => { const g = new THREE.BoxGeometry(12, 3, 0.3), u = g.attributes.uv; for (let v = 16; v < 24; v++) u.setY(v, 1 - (j + 1 - u.getY(v)) / msgs.length); return g; });
    let k = 0;
    for (let i = 20; i < N; i += 60) {
      const sd = k % 2 ? 1 : -1, off = (half + 3.5) * sd, x = px[i] + nx[i] * off, z = pz[i] + nz[i] * off;
      if (!clear(x, z, half - 1)) { k++; continue; }
      const y = T.terrainH(x, z), j = k % msgs.length, [bg] = cols[j];
      const bb = new THREE.Group(); const panel = new THREE.Mesh(geoPlanche[j], [lambert(bg), lambert(bg), lambert(bg), lambert(bg), matPlanche, matPlanche]); panel.position.y = 4; bb.add(panel);
      [-5, 5].forEach((xx) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4, 6), lambert("#666")); post.position.set(xx, 2, 0); bb.add(post); });
      bb.position.set(x, y, z); bb.rotation.y = Math.atan2(nx[i], nz[i]) + (sd > 0 ? Math.PI : 0); group.add(bb); k++;
    }
    if (!["desert", "neige", "volcan", "ville", "mont"].includes(def.id) && !def.sansFleurs) {
      const fl = spots(260, 5, 50, 5);
      ["#ff5d8f", "#ffd166", "#ffffff", "#9b5de5", "#ff7b00"].forEach((c, n) => inst(new THREE.SphereGeometry(0.45, 6, 4), lambert(c), fl.filter((q, k2) => k2 % 5 === n), (q) => ({ x: q.x, y: q.y + 0.35, z: q.z })));
      const tufts = spots(240, 4, 60, 5); inst(new THREE.ConeGeometry(0.6, 1.4, 4), lambert(def.ground[1], { flatShading: true }), tufts, (q) => ({ x: q.x, y: q.y + 0.6, z: q.z, ry: q.i }));
    }
  }
  if (def.id === "plage" || def.id === "port" || def.id === "mont" || def.id === "villers" || def.mouettes) {
    // mouettes : un seul maillage pour toutes, ailes en « V » qui battent
    const aile = new THREE.BufferGeometry(); aile.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, 2, 0.55, -0.35, 0, 0, 0.5, 0, 0, -0.5, -2, 0.55, -0.35], 3)); aile.setIndex([0, 1, 2, 3, 5, 4]); aile.computeVertexNormals();
    const vol = new THREE.InstancedMesh(aile, new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: new THREE.Color("#777f88"), side: THREE.DoubleSide }), 14); vol.frustumCulled = false; vol.userData.sansOmbre = true; group.add(vol);
    const vols = Array.from({ length: 14 }, () => [30 + R() * maxR, maxY + 15 + R() * 30, 0.15 + R() * 0.2, R() * 6]);
    anim.push((t) => { vols.forEach(([r0, y0, w0, p0], k) => { const a = t * w0 + p0; P.set(Math.cos(a) * r0, y0 + Math.sin(t * 2 + k) * 2, Math.sin(a) * r0); E.set(0, -a + Math.PI, 0.25); Q.setFromEuler(E); S.set(1.3, 1.6 * Math.sin(t * 7 + k * 1.3) + 0.3, 1.3); M.compose(P, Q, S); vol.setMatrixAt(k, M); }); vol.instanceMatrix.needsUpdate = true; });
  }
  if (def.deco === "celeste") {
    for (let i = 0; i < 4000 * 3; i++) R(); // (étoiles : dessinées par le ciel, rendu.js)
    const planets = [["#ff7eb3", 60, 0.3], ["#7ae7ff", 40, 2.2], ["#ffd166", 90, 4.1], ["#b388ff", 30, 5.2]];
    planets.forEach(([c, r, a], n) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.35) }));
      const d = maxR * 1.6 + 200 + n * 60; p.position.set(Math.cos(a) * d, 40 + n * 30, Math.sin(a) * d); group.add(p);
      if (n % 2 === 0) { const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.4, r * 2, 40), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.4, side: THREE.DoubleSide })); ring.rotation.x = 1.2; p.add(ring); }
      anim.push((t) => { p.rotation.y = t * 0.1; });
    });
    // arches lumineuses au-dessus de la piste
    for (let i = 0; i < N; i += 40) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(half + 4, 0.35, 6, 32, Math.PI), new THREE.MeshBasicMaterial({ color: i % 80 ? "#ff2bd6" : "#00f5ff" }));
      ring.position.set(px[i], py[i], pz[i]); ring.rotation.y = -Math.atan2(T.tz[i], T.tx[i]) + Math.PI / 2; group.add(ring);
    }
  }
}
