/* Les personnages : les amis de Villers (portraits et modèles 3D : nouveaux ou anciens, voir commun/avatars/choix.js). */
import { portrait2D } from "../commun/avatars/choix.js";
export const AMIS = [
  ["astrid", "Astrid"], ["etienne", "Etienne"], ["judith", "Judith"], ["arnaud", "Arnaud"], ["vinciane", "Vinciane"], ["luc", "Luc"],
  ["amance", "Amance"], ["anais", "Anaïs"], ["anatole", "Anatole"], ["aurelien", "Aurélien"], ["lucie", "Lucie"], ["cyprien", "Cyprien"],
  ["guillaume", "Guillaume"], ["ihab", "Ihab"], ["benoit", "Benoît"], ["simon", "Simon"], ["theophane", "Théophane"], ["alix", "Alix"],
  ["ranto", "Ranto"], ["dorian", "Dorian"], ["guillaumep", "Guillaume P."], ["malcolm", "Malcolm"],
  ["melissa", "Mélissa"], ["julie", "Julie"], ["jerome", "Jérôme"], ["noa", "Noa"], ["pierre", "Pierre"], ["nanny", "Nanny"], ["tatankoko", "Tata Nkoko"], ["cesar", "César"], ["theo", "Théo"], ["antoine", "Antoine"], ["clement", "Clément"], ["christelle", "Christelle"],
  ["alice", "Alice"], ["blandine", "Blandine"], ["juliette", "Juliette"], ["arnaudc", "Arnaud C."], ["solene", "Solène"], ["thomas", "Thomas"], ["emeric", "Emeric"], ["calvin", "Calvin"]
].map(([id, nom]) => ({ id, nom, get img() { return portrait2D(id); } }));
export const AMI = Object.fromEntries(AMIS.map((a) => [a.id, a]));
