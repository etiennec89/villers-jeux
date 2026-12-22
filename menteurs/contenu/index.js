/* Toutes les entrées du Dico, dans une forme commune :
   { id, cat, titre, nature, trou, vraie, cles, leurres: [2], plus }
   titre = le mot à définir, ou la phrase à trou (« ___ »). Pour ajouter une entrée : une ligne dans le fichier du thème,
   puis node --test menteurs/tests/ (vérifie longueurs, doublons, leurres trop proches de la vraie). */
import rares from "./rares.js"; import normands from "./normands.js"; import oublies from "./oublies.js"; import anecdotes from "./anecdotes.js"; import proverbes from "./proverbes.js";
export const THEMES = {
  rare: { nom: "Mots rares", icone: "🦉", consigne: "Que veut dire ce mot ?", aide: "Invente une fausse définition" },
  normand: { nom: "Parlez-vous normand ?", icone: "🍎", consigne: "Que veut dire ce mot de Normandie ?", aide: "Invente une fausse définition" },
  oublie: { nom: "Objets et métiers oubliés", icone: "🕯️", consigne: "Qu’est-ce que c’est ?", aide: "Invente ce que ça pouvait bien être" },
  anecdote: { nom: "Lois et histoires insolites", icone: "⚖️", consigne: "Complète cette histoire vraie", aide: "Invente ce qui va dans le trou" },
  proverbe: { nom: "Proverbes d’ailleurs", icone: "🌍", consigne: "Complète le proverbe", aide: "Invente la fin du proverbe" }
};
const joli = (s) => s.replace(/'/g, "’"), sansAccent = (s) => s.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const mot = (cat) => ([titre, nature, vraie, cles, a, b, plus]) => ({ id: cat + "-" + sansAccent(titre), cat, titre: joli(titre), nature, trou: false, vraie, cles, leurres: [a, b], plus: plus ? joli(plus) : "" });
const phrase = (cat, nature, [titre, vraie, cles, a, b, plus]) => ({ id: cat + "-" + sansAccent(titre), cat, titre: joli(titre), nature, trou: true, vraie, cles, leurres: [a, b], plus: plus ? joli(plus) : "" });
export const ENTREES = [
  ...rares.map(mot("rare")), ...normands.map(mot("normand")), ...oublies.map(mot("oublie")),
  ...anecdotes.map((l) => phrase("anecdote", "histoire vraie", l)), ...proverbes.map(([nature, ...l]) => phrase("proverbe", nature.toLowerCase(), l))
];
export const PAR_ID = Object.fromEntries(ENTREES.map((e) => [e.id, e]));
