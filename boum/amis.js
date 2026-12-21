/* Les personnages : les amis de Villers (portraits dans kart/persos/, modèles 3D dans kart/pilotes/). */
export const AMIS = [
  ["astrid", "Astrid"], ["etienne", "Etienne"], ["judith", "Judith"], ["arnaud", "Arnaud"], ["vinciane", "Vinciane"], ["luc", "Luc"],
  ["amance", "Amance"], ["anais", "Anaïs"], ["anatole", "Anatole"], ["aurelien", "Aurélien"], ["lucie", "Lucie"], ["cyprien", "Cyprien"],
  ["guillaume", "Guillaume"], ["ihab", "Ihab"], ["benoit", "Benoît"], ["simon", "Simon"], ["theophane", "Théophane"], ["alix", "Alix"],
  ["ranto", "Ranto"], ["dorian", "Dorian"], ["guillaumep", "Guillaume P."], ["malcolm", "Malcolm"],
  ["melissa", "Mélissa"], ["julie", "Julie"], ["jerome", "Jérôme"], ["noa", "Noa"], ["pierre", "Pierre"], ["nanny", "Nanny"], ["tatankoko", "Tata Nkoko"], ["cesar", "César"], ["theo", "Théo"], ["antoine", "Antoine"], ["clement", "Clément"], ["christelle", "Christelle"], ["calvin", "Calvin"]
].map(([id, nom]) => ({ id, nom, img: "../kart/persos/" + id + ".webp" }));
export const AMI = Object.fromEntries(AMIS.map((a) => [a.id, a]));
