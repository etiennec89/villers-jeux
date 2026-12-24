/* Les amis de Villers : une seule liste pour tous les nouveaux jeux (télé et téléphone).
   Même ordre que kart/jeu.js, boum/amis.js et l'atelier ; mêmes couleurs que les karts.
   Le portrait suit le choix « nouveaux ou anciens visages » (commun/avatars/choix.js), relu à chaque affichage.
   On n'envoie jamais ce chemin sur le réseau (la télé peut être en « localhost » et le téléphone en « 192.168… ») :
   on envoie l'identifiant (char), et chaque appareil retrouve l'image ici. */
import { portrait2D } from "./avatars/choix.js";

export const AMIS = [
  ["astrid", "Astrid", "#ff5d8f"], ["etienne", "Etienne", "#3a86ff"], ["judith", "Judith", "#9b5de5"], ["arnaud", "Arnaud", "#1d3557"],
  ["vinciane", "Vinciane", "#f15bb5"], ["luc", "Luc", "#2a9d8f"], ["amance", "Amance", "#e76f51"], ["anais", "Anaïs", "#00bbf9"],
  ["anatole", "Anatole", "#ef233c"], ["aurelien", "Aurélien", "#8ac926"], ["lucie", "Lucie", "#ffca3a"], ["cyprien", "Cyprien", "#6a4c93"],
  ["guillaume", "Guillaume", "#1982c4"], ["ihab", "Ihab", "#ff924c"], ["benoit", "Benoît", "#52b788"], ["simon", "Simon", "#c9184a"],
  ["theophane", "Théophane", "#4361ee"], ["alix", "Alix", "#f72585"], ["ranto", "Ranto", "#06d6a0"], ["dorian", "Dorian", "#bc6c25"],
  ["guillaumep", "Guillaume P.", "#588157"], ["malcolm", "Malcolm", "#e9c46a"], ["melissa", "Mélissa", "#c08552"], ["julie", "Julie", "#7b2d3b"],
  ["jerome", "Jérôme", "#2d6a4f"], ["noa", "Noa", "#3d3d3d"], ["pierre", "Pierre", "#7aa6d8"], ["nanny", "Nanny", "#2e7d4f"],
  ["tatankoko", "Tata Nkoko", "#8fa6c9"], ["cesar", "César", "#e3b21f"], ["theo", "Théo", "#3a5a8c"], ["antoine", "Antoine", "#1f4d2e"],
  ["clement", "Clément", "#d4a45e"], ["christelle", "Christelle", "#ec8fb8"],
  ["alice", "Alice", "#a4243b"], ["blandine", "Blandine", "#6b7fa3"], ["juliette", "Juliette", "#1f7a6d"], ["arnaudc", "Arnaud C.", "#4a4e69"], ["solene", "Solène", "#d4a373"], ["thomas", "Thomas", "#7f5539"], ["emeric", "Emeric", "#e63322"],
  ["calvin", "Calvin", "#b6e000"]
].map(([id, nom, couleur]) => ({ id, nom, couleur, get img() { return portrait2D(id); } }));

export const AMI = Object.fromEntries(AMIS.map((a) => [a.id, a]));

/* couleurs des invités (sans portrait), dans l'ordre d'arrivée */
const INVITES = ["#e63946", "#2183d6", "#f4a300", "#2bb24c", "#a259d9", "#ff7b54", "#00a6a6", "#d64f9a"];
export const couleurInvite = (n) => INVITES[(((n | 0) % INVITES.length) + INVITES.length) % INVITES.length];

/* couleur d'un texte posé sur « fond » (#rrggbb) : celle des deux encres qui contraste le mieux */
export function encre(fond) {
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  if (!/^#[0-9a-f]{6}$/i.test(fond || "")) return "#14304f";
  const l = lum(fond), contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return contraste(l, 1) >= contraste(l, lum("#14304f")) ? "#ffffff" : "#14304f";
}
