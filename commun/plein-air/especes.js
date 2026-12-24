/* Les poissons de la baie, pour la pêche en Hobie Cat et le trémail. Sans DOM. poids en kg ; l = longueur en mètres pour le plus petit et le plus gros poids. */
export const ESPECES = {
  maquereau: { nom: "Maquereau", un: "un maquereau", poids: [0.3, 0.9], l: [0.75, 1.0] },
  sole: { nom: "Sole", un: "une sole", poids: [0.3, 1.1], l: [0.8, 1.1] },
  dorade: { nom: "Dorade", un: "une dorade", poids: [0.6, 2.4], l: [0.9, 1.35] },
  bar: { nom: "Bar", un: "un bar", poids: [1.1, 5.2], l: [1.15, 1.8] },
  lieu: { nom: "Lieu jaune", un: "un lieu jaune", poids: [1.2, 6], l: [1.2, 1.9] },
  turbot: { nom: "Turbot", un: "un turbot", poids: [2.2, 8.5], l: [1.3, 1.9] },
  raie: { nom: "Raie", un: "une raie", poids: [3, 9.5], l: [1.6, 2.4] },
  botte: { nom: "Vieille botte", un: "une vieille botte", poids: [0.1, 0.1], l: [0.9, 0.9], objet: true },
  coffre: { nom: "Coffre", un: "un coffre au trésor", poids: [10, 10], l: [1.3, 1.3], objet: true },
  /* au trémail seulement */
  petit: { nom: "Petit poisson", un: "un petit poisson", poids: [0.05, 0.05], l: [0.42, 0.42] },
  phoque: { nom: "Phoque", un: "un phoque", poids: [0, 0], l: [2.3, 2.3] },
  crabe: { nom: "Crabe", un: "un crabe", poids: [0, 0], l: [0.7, 0.7] }
};
export const longueur = (id, kg) => { const e = ESPECES[id], [a, b] = e.poids, u = b > a ? (kg - a) / (b - a) : 0; return e.l[0] + (e.l[1] - e.l[0]) * Math.sqrt(Math.max(0, Math.min(1, u))); };
export const kilos = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",") + " kg";
