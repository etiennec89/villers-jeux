/* Villers Kart : les abords de la piste. Des objets proches et rythmés des deux côtés (c'est eux qui donnent la vitesse), des maisons et de
   grands arbres un peu plus loin, des guirlandes de fanions au-dessus de la route. Tout est immobile et sans collision.

   prechauffer(def)        commence à charger les modèles communs (commun/modeles/) dont ce circuit a besoin ; rend une promesse
   garnirAbords(T, def)    à appeler après fusionnerDecor : pose les objets et les fond en un maillage par tronçon de 45 m (T.morceaux),
                           pour que visibles() cache ce qui est loin. Les modèles pas encore chargés sont simplement laissés de côté.

   Ajouter un circuit : une entrée dans THEMES. suites = petites scènes d'environ 60 m tirées à tour de rôle, chacune une liste
   [objet, écart avec la rambarde, espace jusqu'au suivant, échelle] ; grands = objets de l'arrière-plan ;
   monuments = [modèle, position (0 à 1 dans le tour), côté, écart, échelle], posés en premier ; parties = [jusqu'où (0 à 1), à gauche, à droite]
   quand le paysage change en route (chaque côté : { suites, grands, pasG, ecG }). */
import * as THREE from "./vendor/three.module.min.js";
import { charger, infos } from "../commun/modeles/catalogue.js";
import { assembler, trier } from "./fusion.js";

const M4 = THREE.Matrix4, V3 = THREE.Vector3;
/* ---------- petits objets fabriqués ici : [forme, x, y, z, couleur, (rx, ry, rz), (échelles)] ---------- */
export const F = { cyl: (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), cube: (x, y, z) => new THREE.BoxGeometry(x, y, z), bou: (r, n = 8) => new THREE.SphereGeometry(r, n, Math.max(4, n - 2)), cone: (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), pierre: (r) => new THREE.IcosahedronGeometry(r, 0), dome: (r) => new THREE.SphereGeometry(r, 9, 4, 0, 6.2832, 0, 1.5708), anneau: (r, t) => new THREE.TorusGeometry(r, t, 5, 14) };
export const p = (g, x, y, z, c, r = [0, 0, 0], e = [1, 1, 1]) => [g, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...e)), c];
export const LUM = "#fff0a0"; // couleur « allumée » : rendue plus vive que le jour
const FAITS = {
  ballot: () => [p(F.cyl(1.1, 1.1, 1.5, 14), 0, 1.1, 0, "#e8bd4e", [0, 0, 1.5708]), p(F.cyl(0.7, 0.7, 1.54, 12), 0, 1.1, 0, "#f6d880", [0, 0, 1.5708])],
  tonneau: () => [p(F.cyl(0.62, 0.62, 1.5, 12), 0, 0.75, 0, "#b06a35"), p(F.cyl(0.72, 0.72, 0.7, 12), 0, 0.75, 0, "#c57e44"), p(F.cyl(0.75, 0.75, 0.12, 12), 0, 0.32, 0, "#5b6470"), p(F.cyl(0.75, 0.75, 0.12, 12), 0, 1.18, 0, "#5b6470")],
  pommes: () => [p(F.cube(2, 0.9, 1.3), 0, 0.45, 0, "#c98f4e"), p(F.cube(2.08, 0.16, 1.38), 0, 0.85, 0, "#a8703a"), ...[[-0.6, -0.3], [0, 0.2], [0.55, -0.25], [-0.3, 0.35], [0.5, 0.35], [0.05, -0.4]].map(([x, z], i) => p(F.bou(0.32, 7), x, 1.05, z, i % 3 ? "#e53935" : "#ffcf3d"))],
  champignon: () => [p(F.cyl(0.42, 0.72, 1.4, 9), 0, 0.7, 0, "#f3e2c0"), p(F.dome(1.35), 0, 1.3, 0, "#8a5330", [0, 0, 0], [1, 0.66, 1]), p(F.dome(1.1), 0.05, 1.5, 0.05, "#a4683c", [0, 0, 0], [1, 0.72, 1]), p(F.cyl(0.24, 0.4, 0.8, 7), 1.35, 0.4, 0.5, "#f3e2c0"), p(F.dome(0.72), 1.35, 0.72, 0.5, "#9a5f36", [0, 0, 0], [1, 0.68, 1])], // cèpes de la forêt
  piquet: () => [p(F.cyl(0.1, 0.1, 2.6, 6), 0, 1.3, 0, "#e63946"), p(F.cyl(0.115, 0.115, 0.5, 6), 0, 2.0, 0, "#ffffff"), p(F.cyl(0.115, 0.115, 0.5, 6), 0, 1.0, 0, "#ffffff")],
  sapin: () => [p(F.cyl(0.3, 0.42, 1.4, 6), 0, 0.7, 0, "#7a5138"), p(F.cone(2.1, 3, 8), 0, 2.6, 0, "#2f8f63"), p(F.cone(1.6, 2.6, 8), 0, 4.2, 0, "#3aa371"), p(F.cone(1.05, 2, 8), 0, 5.6, 0, "#ffffff"), p(F.cone(1.72, 0.8, 8), 0, 5.02 - 1.2, 0, "#f4faff")],
  bonhomme: () => [p(F.bou(1, 10), 0, 0.85, 0, "#ffffff"), p(F.bou(0.68, 10), 0, 2.1, 0, "#ffffff"), p(F.cone(0.1, 0.6, 6), 0, 2.15, 0.85, "#ff8c2e", [1.5708, 0, 0]), p(F.bou(0.09, 5), 0.24, 2.32, 0.6, "#26303c"), p(F.bou(0.09, 5), -0.24, 2.32, 0.6, "#26303c"), p(F.anneau(0.56, 0.16), 0, 1.6, 0, "#e63946", [1.5708, 0, 0]), p(F.cyl(0.42, 0.5, 0.55, 10), 0, 2.85, 0, "#3a86ff")],
  fanal: () => [p(F.cyl(0.09, 0.12, 3.2, 6), 0, 1.6, 0, "#5a4632"), p(F.cube(0.62, 0.8, 0.62), 0, 3.5, 0, LUM), p(F.cone(0.62, 0.45, 4), 0, 4.1, 0, "#c0392b", [0, 0.785, 0])],
  cactus: () => [p(F.cyl(0.62, 0.7, 4.4, 9), 0, 2.2, 0, "#3fa45c"), p(F.dome(0.62), 0, 4.4, 0, "#3fa45c"), p(F.cyl(0.36, 0.36, 1.3, 7), 1.1, 2.4, 0, "#4bb86a", [0, 0, 1.5708]), p(F.cyl(0.36, 0.36, 1.7, 7), 1.6, 3.1, 0, "#4bb86a"), p(F.cyl(0.34, 0.34, 1.1, 7), -1, 1.7, 0, "#4bb86a", [0, 0, 1.5708]), p(F.cyl(0.34, 0.34, 1.4, 7), -1.45, 2.3, 0, "#4bb86a"), p(F.bou(0.3, 6), 0, 5.05, 0, "#ff6fa5"), p(F.bou(0.24, 6), 1.6, 4.05, 0, "#ff6fa5")],
  jarre: () => [p(F.bou(0.75, 9), 0, 0.8, 0, "#c8663a"), p(F.cyl(0.42, 0.5, 0.5, 9), 0, 1.55, 0, "#dd8250"), p(F.cyl(0.78, 0.78, 0.16, 9), 0, 0.85, 0, "#f3d9a2")],
  tente: () => [p(F.cone(2.7, 2.6, 6), 0, 2.9, 0, "#e8503f"), p(F.cyl(2.35, 2.35, 1.7, 6), 0, 0.85, 0, "#fff1d6"), p(F.cyl(0.05, 0.05, 1.1, 5), 0, 4.6, 0, "#8a5a2b"), p(F.cube(0.8, 0.4, 0.05), 0.4, 4.95, 0, "#ffd23f")],
  rocher: () => [p(F.pierre(1.5), 0, 0.8, 0, "#c9895a", [0.4, 0.5, 0], [1.3, 0.9, 1]), p(F.pierre(0.8), 1.6, 0.4, 0.4, "#dba06e", [0.9, 0.2, 0])],
  orgue: () => [0, 1, 2, 3, 4, 5].flatMap((i) => { const h = 0.9 + (i * 7 % 5) * 0.55, x = [0, 1.1, -1.1, 0.55, -0.55, 0][i], z = [0, 0.1, 0.1, 0.98, 0.98, -0.95][i]; return [p(F.cyl(0.64, 0.68, h, 6), x, h / 2, z, i % 2 ? "#8a6a86" : "#6f5472"), p(F.cyl(0.6, 0.64, 0.14, 6), x, h + 0.05, z, i % 2 ? "#c79ab0" : "#a9809f")]; }),
  fumerolle: () => [p(F.cyl(0.55, 1.7, 1.7, 9), 0, 0.85, 0, "#6f5472"), p(F.cyl(0.5, 0.56, 0.2, 9), 0, 1.72, 0, "#ff9a3d@"), p(F.pierre(0.5), 1.4, 0.3, 0.6, "#8a6a86"), p(F.bou(0.5, 8), 0.1, 2.5, 0, "#f1dbe6"), p(F.bou(0.72, 8), -0.2, 3.3, 0.1, "#e6cfe0"), p(F.bou(0.52, 8), 0.35, 4.1, 0, "#dcc6dc")],
  agave: () => [0, 1, 2, 3, 4, 5, 6].map((i) => p(F.cone(0.34, 2.3, 4), Math.cos(i * 0.9) * 0.62, 0.95, Math.sin(i * 0.9) * 0.62, i % 2 ? "#3fc6b0" : "#2fa596", [Math.sin(i * 0.9) * 0.6, 0, -Math.cos(i * 0.9) * 0.6], [1, 1, 0.45])).concat([p(F.cone(0.3, 2.6, 4), 0, 1.3, 0, "#62dcc2"), p(F.cyl(0.05, 0.07, 1.6, 5), 0, 3, 0, "#62dcc2"), p(F.bou(0.32, 7), 0, 3.9, 0, "#ffd23f")]),
  rocher_noir: () => [p(F.pierre(1.4), 0, 0.7, 0, "#7a5c78", [0.4, 0.5, 0], [1.3, 0.9, 1]), p(F.pierre(0.8), 1.5, 0.4, 0.4, "#94728c", [0.9, 0.2, 0])],
  brasero: () => [p(F.cyl(0.14, 0.3, 2.2, 6), 0, 1.1, 0, "#4a3a44"), p(F.cyl(0.75, 0.4, 0.6, 8), 0, 2.4, 0, "#6b5262"), p(F.cone(0.55, 1.5, 7), 0, 3.4, 0, "#ff8a1f@"), p(F.cone(0.32, 1.0, 6), 0.1, 3.25, 0.2, LUM)],
  vache: () => [p(F.cube(2.3, 1.25, 1.1), 0, 1.55, 0, "#fdf8f0"), p(F.cube(0.9, 0.85, 1.14), 0.35, 1.76, 0, "#4a3a34"), p(F.cube(0.5, 0.6, 1.14), -0.85, 1.6, 0, "#a8643a"), p(F.cube(0.85, 0.8, 0.75), 1.45, 2.15, 0, "#fdf8f0"), p(F.cube(0.35, 0.45, 0.78), 1.85, 2.0, 0, "#ffb8b0"), p(F.cube(0.2, 0.2, 1.3), 1.3, 2.5, 0, "#a8643a"), ...[[0.85, 0.35], [0.85, -0.35], [-0.85, 0.35], [-0.85, -0.35]].map(([x, z]) => p(F.cyl(0.15, 0.17, 1, 6), x, 0.5, z, "#4a3a34"))],
  mouton: () => [p(F.bou(0.95, 8), 0, 1.25, 0, "#fffaf0", [0, 0, 0], [1.25, 0.95, 1]), p(F.bou(0.45, 7), 1.15, 1.55, 0, "#4a4048"), p(F.bou(0.4, 7), 0.95, 1.9, 0, "#fffaf0"), ...[[0.55, 0.35], [0.55, -0.35], [-0.55, 0.35], [-0.55, -0.35]].map(([x, z]) => p(F.cyl(0.11, 0.11, 0.7, 5), x, 0.35, z, "#4a4048"))],
  banniere: () => [p(F.cyl(0.1, 0.13, 5.4, 6), 0, 2.7, 0, "#8a5a2b"), p(F.cube(1.6, 0.12, 0.12), 0, 5.2, 0, "#8a5a2b"), p(F.cube(1.4, 2.5, 0.08), 0, 3.9, 0, "#c1273a"), p(F.cube(1.4, 0.5, 0.1), 0, 3.9, 0, "#ffd23f"), p(F.cone(0.7, 0.8, 4), 0, 2.35, 0, "#c1273a", [Math.PI, 0.785, 0], [1, 1, 0.1]), p(F.bou(0.2, 6), 0, 5.5, 0, "#ffd23f")],
  lice: () => [p(F.cube(4, 0.2, 0.14), 0, 1.35, 0, "#ffffff"), p(F.cube(4, 0.2, 0.14), 0, 0.75, 0, "#ffffff"), p(F.cube(0.2, 1.7, 0.2), -1.9, 0.85, 0, "#ffffff"), p(F.cube(0.2, 1.7, 0.2), 0, 0.85, 0, "#ffffff")],
  neon: () => [p(F.cyl(0.13, 0.16, 5, 6), 0, 2.5, 0, "#3a3570"), p(F.anneau(0.95, 0.13), 0, 5.6, 0, "#ff4fa3@"), p(F.anneau(0.55, 0.11), 0, 5.6, 0, "#7df3ff@")],
  borne: () => [p(F.cube(0.5, 1.5, 0.5), 0, 0.75, 0, "#3a3570"), p(F.cube(0.54, 0.3, 0.54), 0, 1.35, 0, "#7df3ff@"), p(F.cube(0.54, 0.12, 0.54), 0, 0.9, 0, "#ff4fa3@")],
  cristal: () => [p(F.cone(0.62, 2.7, 5), 0, 1.75, 0, "#a9a2ff"), p(F.cone(0.62, 0.9, 5), 0, -0.05, 0, "#8d7df0", [Math.PI, 0, 0]), p(F.cone(0.36, 1.7, 5), 0.85, 1.1, 0.3, "#ffb0ea", [0, 0, -0.35]), p(F.cone(0.3, 1.2, 5), -0.7, 0.9, -0.3, "#9af3ff", [0, 0, 0.4]), p(F.bou(0.16, 6), 0, 3.4, 0, "#fffbe0@")],
  lampion: () => [p(F.bou(0.85, 9), 0, 2.6, 0, "#ffd97a@"), p(F.anneau(1.25, 0.09), 0, 2.6, 0, "#b18cff@", [1.2, 0.3, 0]), p(F.cone(0.25, 1, 5), 0, 1.3, 0, "#b18cff@", [Math.PI, 0, 0])],
  palmier: () => [p(F.cyl(0.24, 0.42, 5, 7), 0.2, 2.5, 0, "#b98a55", [0, 0, -0.08]), ...[0, 1, 2, 3, 4, 5].map((i) => p(F.cone(0.6, 3.2, 4), 0.4 + Math.cos(i * 1.047) * 1.35, 4.95, Math.sin(i * 1.047) * 1.35, i % 2 ? "#4cb563" : "#3a9d54", [Math.sin(i * 1.047) * 1.85, 0, -Math.cos(i * 1.047) * 1.85], [1, 1, 0.35])), p(F.bou(0.28, 6), 0.45, 4.7, 0.3, "#8a5a2b")],
  filet: () => [p(F.cube(1.5, 0.9, 1.1), 0, 0.45, 0, "#2f7fae"), p(F.cube(1.3, 0.3, 0.9), 0, 0.95, 0, "#ff8c42"), p(F.bou(0.35, 7), 1.1, 0.35, 0.3, "#ffcf3d"), p(F.bou(0.35, 7), 1.2, 0.35, -0.4, "#ff6b4a")]
};
export const ajouterObjets = (l) => Object.assign(FAITS, l); // petits objets propres à un circuit (kart/circuits/)
/* ---------- une ambiance par circuit ---------- */
const THEMES = {
  plage: { monuments: [["manege", 0.04, -1, 8, 1.6], ["phare", 0.18, -1, 9, 1.5], ["belvedere_meridien", 0.46, -1, 8, 1.3]], suites: [[["cabine_bleue", 1.6, 3.3], ["cabine_jaune", 1.6, 3.3], ["cabine_rose", 1.6, 3.3], ["cabine_verte", 1.6, 3.3], ["cabine_rouge", 1.6, 5]], [["parasol", 1.8, 2.4, 1.2], ["transat", 1.2, 2, 1.5], ["parasol_bleu", 1.9, 3.2, 1.2], ["serviette_corail", 1.4, 2.6, 1.3], ["parasol_jaune", 1.8, 2.4, 1.2], ["transat_bleu", 1.2, 3.4, 1.5]], [["bouee_sauvetage", 0.8, 5, 1.3], ["planche_voile", 1.4, 4.2, 1.2], ["optimist", 1.8, 4.4, 1.4], ["barque", 2, 5]], [["fanions", 1.2, 8.6], ["marchand_glaces", 1.8, 6], ["chateau_sable", 1.8, 5, 1.3], ["tamaris", 2.2, 5, 1.2]]],
    grands: ["villa_colombages", "maison_plage", "villa_tourelle", "tamaris", "villa_chalet", "kiosque", "arbre_pin", "villa_loggia"], guirlandes: ["#ffffff", "#17a9bf", "#ff6b4a", "#ffcf3d"] },
  falaises: { monuments: [["dinosaure", 0.12, -1, 8, 1.3], ["belvedere_meridien", 0.55, 1, 8, 1.3]], suites: [[["rochers", 1.6, 5], ["haie", 1.1, 2.2, 1.2], ["haie", 1.1, 2.2, 1.2], ["ammonite", 1.8, 6, 1.1]], [["vache", 3, 7], ["buisson_fleuri", 1.4, 3.6, 1.3], ["lice", 1, 4.1], ["lice", 1, 5]], [["arbre_pin", 2.8, 6, 1.2], ["roseaux", 1.3, 3, 1.2], ["massif", 1.8, 4.4]]],
    grands: ["maison_chaumiere", "arbre_pin", "falaise_2", "arbre_rond", "vache", "maison_brique", "arbre_pin"], guirlandes: ["#ffffff", "#5f9a3c", "#ffcf3d"] },
  foret: { suites: [[["arbre_pommier", 2.6, 5.4, 1.4], ["pommes", 1.4, 4], ["buisson_fleuri", 1.4, 3.6, 1.3]], [["champignon", 1.6, 4.2, 1.2], ["haie", 1.1, 2.6, 1.2], ["champignon", 1.4, 3, 0.8], ["tonneau", 1, 3.6]], [["ballot", 1.4, 3], ["ballot", 1.4, 3.6], ["arbre_rond", 2.8, 6, 1.3], ["fanal", 0.8, 5]]],
    grands: ["arbre_rond", "arbre_pommier", "maison_chaumiere", "arbre_pin", "arbre_rond", "champignon", "saule"], ge: { champignon: 3 }, guirlandes: ["#e8743b", "#ffcf3d", "#7ac04f", "#ffffff"] },
  neige: { suites: [[["piquet", 0.7, 4], ["sapin", 2.8, 5, 0.9], ["piquet", 0.7, 4]], [["bonhomme", 1.6, 5, 1.1], ["fanal", 0.8, 5], ["sapin", 2.8, 4.4]], [["piquet", 0.7, 3], ["sapin", 2.6, 4, 0.7], ["sapin", 3, 4.6, 1.15], ["fanions", 1.2, 8.6]]],
    grands: ["sapin", "sapin", "maison_chaumiere", "sapin", "villa_chalet", "sapin"], ge: { sapin: 2 }, guirlandes: ["#e63946", "#ffffff", "#3a86ff"] },
  desert: { suites: [[["cactus", 2.4, 5.5], ["jarre", 1.1, 2.6], ["jarre", 1.3, 4, 0.75]], [["palmier", 2.4, 6, 1.1], ["rocher", 2.2, 5.5], ["cactus", 2.2, 4.5, 0.7]], [["tente", 3.4, 8], ["fanal", 0.8, 4], ["tonneau", 1, 4]]],
    grands: ["tente", "palmier", "cactus", "rocher", "palmier"], ge: { tente: 1.7, palmier: 1.7, cactus: 1.7, rocher: 2.6 }, guirlandes: ["#e8503f", "#ffd23f", "#17a9bf"] },
  ville: { suites: [[["neon", 1.4, 7], ["voiture_cabriolet", 1.6, 5.4], ["borne", 0.6, 4]], [["lampadaire", 1, 6, 1.1], ["jardiniere", 0.9, 3.4, 1.2], ["borne", 0.6, 4]], [["voiture_berline", 1.6, 5.4], ["voiture_berline", 1.6, 5.4], ["neon", 1.4, 6]]],
    grands: ["cafe", "librairie", "boulangerie", "villa_beffroi", "fleuriste", "creperie", "villa_clocheton"], pasG: 21, guirlandes: ["#ff4fa3@", "#7df3ff@", "#ffd97a@"] },
  volcan: { suites: [[["brasero", 1, 5.5], ["agave", 1.4, 3.4], ["orgue", 2, 5]], [["orgue", 2.2, 4, 1.2], ["agave", 1.4, 3, 1.2], ["fumerolle", 2, 6]], [["agave", 1.5, 3], ["agave", 1.3, 3, 0.7], ["brasero", 1, 5], ["rocher_noir", 2, 5]]], grands: ["orgue", "fumerolle", "agave", "orgue"], ge: { orgue: 1.9, fumerolle: 2.4, agave: 2.2 }, guirlandes: ["#ff7a1f@", "#ffc65c@"] },
  celeste: { suites: [[["lampion", 1.6, 9], ["cristal", 1.4, 7]], [["cristal", 1.6, 6, 1.3], ["lampion", 1.8, 9]]], grands: [] },
  haras: { monuments: [["marche_couvert", 0.03, 1, 9, 1.3]], suites: [[["lice", 0.9, 4.1], ["lice", 0.9, 4.1], ["lice", 0.9, 4.1], ["arbre_pommier", 2.8, 6, 1.4]], [["ballot", 1.4, 2.6], ["ballot", 1.4, 4], ["haie", 1.1, 2.4, 1.3], ["haie", 1.1, 4, 1.3]], [["massif", 1.8, 4], ["fanions", 1.2, 8.6], ["buisson_fleuri", 1.4, 4, 1.3]]],
    grands: ["maison_chaumiere", "arbre_rond", "arbre_pommier", "villa_colombages", "arbre_rond", "ballot", "villa_manoir"], ge: { ballot: 1.6, arbre_pommier: 1.5, arbre_rond: 1.4 }, guirlandes: ["#ffffff", "#2a7a3a", "#ffcf3d"] },
  port: { suites: [[["potelet", 0.7, 4, 1.3], ["filet", 1.4, 5], ["potelet", 0.7, 4, 1.3]], [["lampadaire", 1, 9], ["jardiniere", 0.9, 5, 1.3], ["tonneau", 1, 4]], [["bouee", 1.6, 6, 0.8], ["filet", 1.3, 4], ["fanions", 1.1, 9]]], grands: [], guirlandes: ["#ffffff", "#e63946", "#2f7fae"] },
  chateau: { suites: [[["banniere", 1.2, 6.5], ["haie", 1.1, 2.4, 1.3], ["haie", 1.1, 4, 1.3]], [["tonneau", 1, 2.2], ["tonneau", 1.1, 4], ["massif", 1.8, 4.4], ["banniere", 1.2, 6]], [["tente", 3.4, 8, 0.95], ["ballot", 1.4, 4], ["arbre_rond", 2.8, 6, 1.2]]],
    grands: ["maison_chaumiere", "arbre_rond", "tente", "villa_manoir", "arbre_pin", "arbre_rond"], ge: { tente: 1.6, arbre_rond: 1.4 }, guirlandes: ["#c1273a", "#ffd23f", "#ffffff"] },
  mont: { suites: [[["roseaux", 1.3, 2.6, 1.3], ["roseaux", 1.5, 3, 1.1], ["mouton", 2.4, 5.5], ["roseaux", 1.3, 4, 1.2]], [["barque", 2, 5.4], ["filet", 1.3, 4], ["bouee", 1.6, 5, 0.9]], [["potelet", 0.7, 3.4, 1.4], ["lampadaire", 1, 7], ["tamaris", 2.4, 5, 1.2]]],
    grands: ["maison_pecheur", "tamaris", "mouton", "maison_brique", "barque", "saule"], ge: { barque: 1.5, tamaris: 1.4 }, guirlandes: ["#2f6f9f", "#ffffff", "#ffcf3d"] }
};
/* Tour de Villers : le paysage suit la vraie ville (les monuments, eux, sont placés par villers.js) */
{ const L = ["lampadaire", 1, 6, 1.15], J = ["jardiniere", 0.9, 3.6, 1.2], B = ["banc", 1, 4, 1.4], M = ["massif", 1.8, 4.6], P = ["potelet", 0.6, 2.4, 1.4], H = ["haie", 1.1, 2.4, 1.3], R = ["roseaux", 1.3, 2.7, 1.3], V = ["voiture_berline", 1.6, 5.6], C = ["voiture_cabriolet", 1.6, 5.6];
  const cab = [["cabine_bleue", 2.6, 3.4], ["cabine_jaune", 2.6, 3.4], ["cabine_rose", 2.6, 3.4], ["cabine_verte", 2.6, 3.4], ["cabine_rouge", 2.6, 5.4]], sable = [["parasol", 1.8, 2.4, 1.2], ["transat", 1.2, 2, 1.5], ["parasol_bleu", 1.9, 3.2, 1.2], ["serviette_corail", 1.4, 2.6, 1.3], ["parasol_jaune", 1.8, 2.4, 1.2], ["transat_bleu", 1.2, 3.6, 1.5]], voiles = [["planche_voile", 1.4, 4.4, 1.2], ["optimist", 1.8, 4.6, 1.4], ["bouee_sauvetage", 0.8, 5, 1.3], ["chateau_sable", 1.8, 5, 1.3]];
  const rue = ["boulangerie", "cafe", "librairie", "fleuriste", "poissonnerie", "creperie", "maison_brique"], villas = ["villa_colombages", "villa_tourelle", "villa_loggia", "villa_chalet", "villa_manoir", "villa_beffroi", "villa_clocheton"];
  const ville = { suites: [[L, J, B, P, P, P], [V, J, L], [M, C, B, L]], grands: rue, pasG: 7.5, ecG: 3.2 }, campagne = { suites: [[H, H, ["arbre_pommier", 2.6, 5.4, 1.4]], [["lice", 1, 4.1], ["lice", 1, 4.1], ["vache", 3, 7]], [M, ["buisson_fleuri", 1.4, 4, 1.3], ["arbre_rond", 2.8, 6, 1.3]]], grands: ["maison_chaumiere", "arbre_rond", "arbre_pommier", "saule", "maison_brique", "arbre_pommier", "arbre_pin", "arbre_rond"], pasG: 8, ecG: 3.4 };
  const marais = { suites: [[R, R, ["rochers", 1.6, 5, 0.8], R], [R, ["mouton", 2.4, 5.5], R, R], [["barque", 2, 5.4], R, ["buisson_fleuri", 1.4, 4, 1.2]]], grands: ["saule", "roseaux", "maison_pecheur", "roseaux", "arbre_rond", "saule", "roseaux"], pasG: 8, ecG: 3 }, plage = { suites: [sable, voiles, [...cab]], grands: [] };
  THEMES.villers = { suites: [[L]], grands: [], guirlandes: ["#ffffff", "#17a9bf", "#ff8fb0", "#ffcf3d"], ge: { roseaux: 2, saule: 1.5, mouton: 1.3 },
    aussi: ["eglise", "arche_fleurie", "voiture_fleurie", "mairie", "office_tourisme", "marche_couvert", "villa_durenne", "kiosque", "casino", "manege", "villa_castel", "belvedere_meridien", "paleospace", "dinosaure", "gare", "falaise_1", "falaise_2", "falaise_3"],
    parties: [[0.118, ville, ville], [0.165, { ...ville, grands: villas, pasG: 11 }, { ...ville, grands: villas, pasG: 11 }],
      [0.275, { suites: [[L, J, B, J], [["fanions", 1.2, 8.8], ["marchand_glaces", 1.8, 6], M], [V, C, L]], grands: ["creperie", ...villas], pasG: 11, ecG: 4 }, { suites: [cab, [L, B, ["panneau_direction", 1.2, 4.5, 1.2], B], cab, [["petanque", 2, 6], B, L]], grands: [] }],
      [0.35, { suites: [cab, sable, [["tamaris", 2.2, 5, 1.2], ["tamaris", 2.4, 5, 1], ["fanions", 1.2, 8.6]]], grands: ["maison_plage", "tamaris", "villa_chalet", "maison_pecheur"], pasG: 10, ecG: 4 }, plage],
      [0.515, { suites: [[["rochers", 1.8, 5.5], ["ammonite", 1.8, 6, 1.1], ["rochers", 2, 6, 1.3]]], grands: [] }, { suites: [[["rochers", 1.6, 6], ["barque", 2, 6], ["bouee", 1.6, 6, 0.8]], voiles, [["rochers", 1.8, 6, 1.2], ["ammonite", 1.8, 7, 1.2]]], grands: [] }],
      [0.76, marais, marais], [0.925, campagne, campagne], [1.01, ville, ville]] }; }
const theme = (def) => def.abords || THEMES[def.id] || (def.night ? THEMES.ville : def.sea ? THEMES.plage : THEMES.haras);

/* ---------- pièces prêtes à fondre : positions, normales, couleurs, indices en tableaux simples ---------- */
const PRETS = new Map(), C = new THREE.Color();
function lire(meshes) { // meshes : [[géométrie, matrice, lumière ?]]
  let n = 0, m = 0; meshes.forEach(([g]) => { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; });
  const q = { p: new Float32Array(n * 3), n: new Float32Array(n * 3), c: new Float32Array(n * 3), l: new Uint8Array(n), i: new Uint32Array(m), r: 0, h: 0 }, v = new V3(), N = new THREE.Matrix3(); let a = 0, b = 0;
  for (const [g, mat, lum] of meshes) { const P = g.attributes.position, No = g.attributes.normal, K = g.attributes.color, X = g.index; N.getNormalMatrix(mat);
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(mat); q.p.set([v.x, v.y, v.z], (a + k) * 3); q.r = Math.max(q.r, Math.hypot(v.x, v.z)); q.h = Math.max(q.h, v.y); v.fromBufferAttribute(No, k).applyMatrix3(N).normalize(); q.n.set([v.x, v.y, v.z], (a + k) * 3); if (K) q.c.set([K.getX(k), K.getY(k), K.getZ(k)], (a + k) * 3); else q.c.set([1, 1, 1], (a + k) * 3); q.l[a + k] = lum ? 1 : 0; }
    if (X) for (let k = 0; k < X.count; k++) q.i[b + k] = X.getX(k) + a; else for (let k = 0; k < P.count; k++) q.i[b + k] = a + k; a += P.count; b += X ? X.count : P.count; }
  return q;
}
function piece(id) {
  if (PRETS.has(id)) return PRETS.get(id); if (!FAITS[id]) return null; const l = FAITS[id](), id4 = new M4(), mes = [[assembler(l.filter((x) => x[2] !== LUM && !x[2].endsWith("@"))), id4, false]].filter(([g]) => g.attributes.position.count);
  const lum = l.filter((x) => x[2] === LUM || x[2].endsWith("@")).map(([g, m, c]) => [g, m, c.replace("@", "")]); if (lum.length) mes.push([assembler(lum), id4, true]);
  const q = lire(mes); l.forEach((x) => x[0].dispose()); PRETS.set(id, q); return q;
}
const besoins = (def) => { const t = theme(def); return [...new Set([t, ...(t.parties || []).flatMap((q) => q.slice(1))].flatMap((q) => q.suites.flat().map((x) => x[0]).concat(q.grands)).concat(t.aussi || [], (t.monuments || []).map((q) => q[0])))].filter((id) => !FAITS[id] && infos(id)); };
export function prechauffer(def) {
  return Promise.all(besoins(def).filter((id) => !PRETS.has(id)).map((id) => charger(id).then((o) => { const l = []; o.traverse((x) => { if (x.isMesh) l.push([x.geometry, x.matrixWorld, x.material.name === "lumiere"]); }); if (l.length) PRETS.set(id, lire(l)); }).catch(() => { /* on fera sans */ })));
}

/* ---------- pose ---------- */
let MAT = null, MATL = null;
export function garnirAbords(T, def) {
  const Th = theme(def), n = T.N, P = T.LL / n, nuit = !!def.night, hasard = (() => { let s = def.id.length * 7919 + def.id.charCodeAt(0) * 131; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  if (!MAT) { MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); MATL = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); MAT.userData.commune = MATL.userData.commune = true; }
  const ix = (i) => (T.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)));
  // tronçons interdits : vide, tunnels, bâtiments traversés, ponts, eau, route de travers
  const non = new Uint8Array(n), barre = (a, b) => { const l = T.closed && b < a ? b + n : b; for (let i = a; i <= l; i++) non[ix(i)] = 1; };
  (T.zones || []).forEach(([f, a, b]) => { if (f !== "raccourci") barre(a - 5, b + 5); }); if (T.galeries) T.galeries.tunnels.concat(T.galeries.salles).forEach((g) => barre(g.a - 5, g.b + 5));
  if (T.marks && T.marks.helix) T.marks.helix.forEach(([a, b]) => barre(a - 8, b + 8)); for (let i = 0; i < n; i++) if (T.uy[i] < 0.9 && !def.fall || T.uy[i] < 0.8) non[i] = 1;
  const CASE = 24, grille = new Map(), cle = (x, z) => Math.floor(x / CASE) * 9973 + Math.floor(z / CASE); for (let i = 0; i < n; i++) { const k = cle(T.px[i], T.pz[i]); if (!grille.has(k)) grille.set(k, []); grille.get(k).push(i); }
  const loinRoute = (x, z, r) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const i of grille.get(cle(x + a * CASE, z + b * CASE)) || []) if ((T.px[i] - x) ** 2 + (T.pz[i] - z) ** 2 < (T.HB[i] + r) ** 2) return false; return true; };
  const mouille = (x, z, m) => (T.waters || []).some((r) => { const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax; return r.kind === "river" ? Math.abs(al) < r.w + 15 + m && Math.abs(ac) < r.len + 40 : Math.abs(al) < r.hl + 11 + m && Math.abs(ac) < r.hw + 11 + m; });
  const pris = (T.placed || []).map((o) => [o.x, o.z, Math.hypot(o.w, o.d) / 2]).concat(T.reserves || []), poses = [], libre = (x, z, r) => !pris.some(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 < (q + r) ** 2);
  T.stands.forEach((q) => { for (const e of [-3, 3]) { const o = T.posAt(T.wrapS(q.s + e), q.d + q.side * 2.5, 0); pris.push([o.x, o.z, q.solo ? 1.6 : 4.6]); } });
  const poser = (id, s, side, ecart, e, grand, force) => { // force : { tourne } pour un monument, posé même en pente ou près d'un autre
    const q = piece(id); if (!q) return false; const s0 = T.wrapS(s), i = ix(Math.floor(s0 / P)); if (non[i] && !force) return false; const r = q.r * e, f = T.frame(s0), hb = T.BARAt(s0, side), d = side * (hb + 0.7 + Math.max(ecart, r * (grand ? 1 : 0.85)));
    const x = f.p.x + T.nx[i] * d, z = f.p.z + T.nz[i] * d; if (!loinRoute(x, z, r * 0.8 + 0.3) || !force && (mouille(x, z, r) || !libre(x, z, r * 0.8))) return false;
    let y; if (!def.ground) y = f.p.y + f.R.y * d - 0.4; else { let lo = Infinity, hi = -Infinity; for (const [a, b] of [[0, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const h = T.terrainH(x + a * r, z + b * r); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (!force && (hi - lo > (grand === 2 ? 4.5 : grand ? 2.6 : 1.1 + r * 0.3) || lo < f.p.y - 14)) return false; y = (force || grand === 2 ? Math.max(lo, hi - 2.5) : lo) - 0.06; }
    const bal = force ? force.tourne || 0 : id === "fanions" || id === "lice" || id === "haie" || q.r > 3 ? 0 : (hasard() - 0.5) * 0.7; pris.push([x, z, r * 0.8]); poses.push({ id, q, x, y, z, a: Math.atan2(-T.nx[i] * side, -T.nz[i] * side) + bal + (id === "vache" || id === "mouton" ? 1 + hasard() * 1.5 : 0), e, t: Math.floor(s0 / 45), grand: !!grand || r > 2.6 }); return true; }; // grand = 2 : monument, un peu plus de pente permise
  // monuments, puis grands objets (ils prennent la meilleure place), puis la bordure rythmée
  (Th.monuments || []).forEach(([id, u, side, ecart, e]) => { for (let k = 0; k < 60; k++) if (poser(id, u * T.LL + (k % 2 ? 3 : -3) * k, k < 40 ? side : -side, ecart, e || 1, 2)) return; }); // au plus près de l'endroit voulu, là où il y a la place
  (T.monuments || []).forEach((o) => { if (o.s != null) { poser(o.id, o.s, o.side, o.ecart, o.e, true, o); return; } const q = piece(o.id); if (!q) return; pris.push([o.x, o.z, q.r * o.e * 0.8]); poses.push({ id: o.id, q, x: o.x, y: o.y, z: o.z, a: o.a, e: o.e, t: Math.floor((o.x + 900) / 45) * 100 + Math.floor((o.z + 900) / 45) + 5000, grand: true }); });
  const lieu = (s, side) => { if (!Th.parties) return Th; const q = Th.parties.find((x) => s / T.LL < x[0]) || Th.parties[0]; return q[side < 0 ? 1 : 2]; };
  if (Th.grands.length || Th.parties) for (const side of [-1, 1]) { let k = side > 0 ? 3 : 0; for (let s = 12, q = lieu(s, side); s < T.LL - 12; s += (q.pasG || 17) + hasard() * (q.ecG ? 3 : 8), q = lieu(s, side)) { const id = q.grands[k++ % q.grands.length]; if (!id) continue; poser(id, s, side, (q.ecG || 6.5) + hasard() * (q.ecG ? 1 : 4), ((Th.ge && Th.ge[id]) || (infos(id) && infos(id).h < 6 ? 1.35 : 1)) * (0.92 + hasard() * 0.16), true); } }
  for (const side of [-1, 1]) for (let s = 4, u = side > 0 ? 1 : 0; s < T.LL - 6; u++) { const Q = lieu(s, side).suites, suite = Q[u % Q.length]; for (const fin = s + 48; s < fin && s < T.LL - 6;) for (const [id, ec, pas, e] of suite) { poser(id, s, side, ec, e || 1, false); s += pas * 1.12; if (s >= T.LL - 6) break; } }
  // fonte : un maillage « fin » (caché tôt) et un « grand » par tronçon, plus les parties allumées
  const bacs = new Map(), cou = [0, 0, 0], vitres = Th.vitres ? new THREE.Color(Th.vitres) : null; let tri = 0; // vitres : couleur des fenêtres allumées des modèles, la nuit
  poses.forEach((o) => { for (const l of nuit ? [0, 1] : [0]) { if (l && !o.q.l.some((x) => x)) continue; const k = o.t + (o.grand ? "g" : "f") + l; if (!bacs.has(k)) bacs.set(k, { l, grand: o.grand, o: [] }); bacs.get(k).o.push(o); } });
  const morceaux = T.morceaux || (T.morceaux = []), g = new THREE.Group(); if (T.plus) morceaux.push(...T.plus); // blocs déjà fondus par le circuit (les vraies maisons)
  g.name = "abords";
  const ajouter = (geo, mat, petit) => { geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); m.userData.garder = true; m.userData.abord = true; m.castShadow = mat === MAT; m.receiveShadow = mat === MAT; g.add(m); morceaux.push({ m, c: geo.boundingSphere.center, r: geo.boundingSphere.radius, petit, abord: true, tri: trier(geo) }); return m; };
  for (const b of bacs.values()) { let nv = 0, ni = 0; const garde = b.o.map((o) => { const q = o.q; if (!nuit) return null; const s = []; for (let k = 0; k < q.i.length; k += 3) if (q.l[q.i[k]] === b.l) s.push(q.i[k], q.i[k + 1], q.i[k + 2]); return s; });
    b.o.forEach((o, j) => { nv += o.q.l.length; ni += garde[j] ? garde[j].length : o.q.i.length; }); if (!ni) continue;
    const po = new Float32Array(nv * 3), no = new Int8Array(nv * 4), co = new Float32Array(nv * 3), id = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, c = 0;
    b.o.forEach((o, j) => { const q = o.q, co1 = Math.cos(o.a) * o.e, si = Math.sin(o.a) * o.e, cn = Math.cos(o.a), sn = Math.sin(o.a), l = garde[j] || q.i, t = 0.93 + ((o.x * 13.7 + o.z * 7.3) % 1 + 1) % 1 * 0.14;
      for (let k = 0; k < q.l.length; k++) { const X = q.p[k * 3], Z = q.p[k * 3 + 2], h = (a + k) * 3; po[h] = o.x + X * co1 + Z * si; po[h + 1] = o.y + q.p[k * 3 + 1] * o.e; po[h + 2] = o.z - X * si + Z * co1; const Nx = q.n[k * 3], Nz = q.n[k * 3 + 2], w = (a + k) * 4; no[w] = (Nx * cn + Nz * sn) * 127; no[w + 1] = q.n[k * 3 + 1] * 127; no[w + 2] = (-Nx * sn + Nz * cn) * 127;
        cou[0] = q.c[k * 3]; cou[1] = q.c[k * 3 + 1]; cou[2] = q.c[k * 3 + 2]; if (vitres && b.l && cou[2] > cou[0] && !FAITS[o.id]) { cou[0] = vitres.r; cou[1] = vitres.g; cou[2] = vitres.b; } const v = b.l ? 1.25 : t; co[h] = cou[0] * v; co[h + 1] = cou[1] * v * (b.l && cou[0] > 0.6 ? 0.9 : 1); co[h + 2] = cou[2] * v; }
      for (let k = 0; k < l.length; k++) id[c + k] = l[k] + a; a += q.l.length; c += l.length; }); tri += ni / 3;
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(po, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(no, 4, true)); geo.setAttribute("color", new THREE.BufferAttribute(co, 3)); geo.setIndex(new THREE.BufferAttribute(id, 1)); ajouter(geo, b.l ? MATL : MAT, !b.grand); }
  // guirlandes de fanions tendues haut au-dessus de la route, loin des tremplins et des portiques
  if (Th.guirlandes) { const H = 10.5, po = [], co = [], no = [], id = [], coul = Th.guirlandes.map((c) => new THREE.Color(c.replace("@", ""))), lum = Th.guirlandes[0].endsWith("@"); let der = -999, nb = 0;
    const tri3 = (a, b, c, k, nn) => { const o = po.length / 3; [a, b, c].forEach((v) => { po.push(v.x, v.y, v.z); co.push(k.r, k.g, k.b); no.push(nn.x, nn.y, nn.z); }); id.push(o, o + 1, o + 2); };
    for (let s = 30; s < T.LL - 40 && nb < 14; s += 8) { const i = ix(Math.floor(s / P)); if (s - der < 75 || non[i] || Th.sansGuirlande && Th.sansGuirlande(s / T.LL) || T.uy[i] < 0.97 || Math.abs(T.kyAt(s)) > 0.012) continue; if (T.ramps.some((r) => { const d = T.dS(s, r.s); return d > -14 && d < (r.glide ? 170 : 50); }) || Math.abs(T.dS(s, T.START)) < 30) continue;
      if ([0, 1].some((k) => { const o = T.posAt(s, (k ? 1 : -1) * (T.BARAt(s) + 1), 0); return !loinRouteSauf(o.x, o.z, i); })) continue; der = s; nb++; const f = T.frame(s), L = T.BARAt(s) + 1, at = (u) => T.posAt(s, u * L, H - 1.9 * (1 - u * u)), bl = new THREE.Color("#f4f4f4"), hN = def.ground ? 4 : 0;
      for (const u of [-1, 1]) { const b = T.posAt(s, u * L, -hN), t = T.posAt(s, u * L, H + 0.4), w = f.T.clone().multiplyScalar(0.16), z = f.R.clone().multiplyScalar(0.16); for (const q of [w, z]) { tri3(b.clone().sub(q), b.clone().add(q), t.clone().add(q), bl, f.R); tri3(b.clone().sub(q), t.clone().add(q), t.clone().sub(q), bl, f.R); } }
      for (let k = 0; k < 18; k++) { const a = at(k / 9 - 1), b = at((k + 1) / 9 - 1), m = a.clone().lerp(b, 0.5).addScaledVector(f.U, -1.15); tri3(a, b, m, coul[k % coul.length], f.T); } }
    function loinRouteSauf(x, z, i0) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of grille.get(cle(x + a * CASE, z + b * CASE)) || []) { const e = Math.abs(i - i0); if (e > 25 && n - e > 25 && (T.px[i] - x) ** 2 + (T.pz[i] - z) ** 2 < (T.HB[i] + 1.5) ** 2) return false; } return true; }
    if (id.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(po, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(co, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(no, 3)); geo.setIndex(id); const m = ajouter(geo, lum ? MATL : MAT, false); m.userData.guirlandes = true; m.castShadow = false; } }
  const modeles = {}; poses.forEach((o) => { (modeles[o.id] || (modeles[o.id] = [0, o.q.i.length / 3]))[0]++; }); // pour les mesures : combien de fois, combien de triangles
  T.group.add(g); T.abords = { modeles, lieux: Object.fromEntries(poses.filter((o) => o.grand && o.q.r * o.e > 3).map((o) => [o.id, [o.x, o.y, o.z, o.a, o.q.r * o.e]])), objets: poses.length, triangles: Math.round(tri), maillages: g.children.length }; return T.abords;
}
