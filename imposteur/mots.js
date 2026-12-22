/* L'imposteur : les paires de mots, écrites pour ce jeu. Dans une paire, les deux mots partagent assez d'indices possibles
   pour que l'on puisse se tromper de bonne foi, et assez de différences pour que l'on puisse se trahir.
   Le sens de la paire est tiré au sort à chaque manche. Ajouter une paire = ajouter « mot/mot » (24 lettres au plus par mot). */
const P = (t) => t.split(",").map((x) => x.trim().split("/"));
export const THEMES = [
  { id: "mer", nom: "La mer et la plage", icone: "🌊", paires: P("Mouette/Goéland, Crabe/Homard, Marée/Vague, Bouée/Brassards, Parasol/Parapluie, Château de sable/Bonhomme de neige, Phare/Lampadaire, Voilier/Barque, Moule/Huître, Crème solaire/Après-soleil, Maillot de bain/Combinaison de plongée, Pédalo/Kayak, Cerf-volant/Drapeau, Méduse/Pieuvre, Seau/Arrosoir, Coquillage/Galet, Serviette de plage/Peignoir, Tongs/Espadrilles, Sirène/Fée, Pirate/Capitaine, Port/Digue, Ancre/Hameçon, Épuisette/Filet à papillons, Algue/Salade, Transat/Hamac, Surf/Skateboard") },
  { id: "cuisine", nom: "La cuisine", icone: "🍳", paires: P("Crêpe/Gaufre, Moutarde/Mayonnaise, Croissant/Pain au chocolat, Purée/Soupe, Raclette/Fondue, Confiture/Miel, Fourchette/Cuillère, Omelette/Œufs brouillés, Pizza/Quiche, Thé/Café, Glace/Yaourt, Frites/Chips, Four/Micro-ondes, Poêle/Casserole, Citron/Pamplemousse, Fraise/Framboise, Carotte/Radis, Saucisson/Jambon, Sel/Poivre, Couscous/Paella, Popcorn/Cacahuètes, Tablier/Bavoir, Ail/Oignon, Baguette/Brioche, Cornichon/Olive, Lasagnes/Gratin dauphinois") },
  { id: "normandie", nom: "La Normandie", icone: "🍎", paires: P("Camembert/Livarot, Cidre/Jus de pomme, Vache/Cheval, Pommier/Cerisier, Falaise/Dune, Teurgoule/Riz au lait, Colombages/Briques, Bocage/Forêt, Pluie/Brouillard, Ciré/Poncho, Tracteur/Moissonneuse, Chaumière/Manoir, Crème fraîche/Beurre, Clocher/Moulin, Tapisserie/Tableau, Viking/Chevalier, Ferme/Refuge, Marché/Brocante, Foin/Paille, Bottes de pluie/Sabots, Coquille Saint-Jacques/Bulot, Hippodrome/Manège, Dinosaure/Dragon, Fossile/Trésor, Poney/Âne, Pâturage/Potager, Tarte aux pommes/Compote") },
  { id: "fete", nom: "La fête", icone: "🎉", paires: P("Karaoké/Concert, Champagne/Limonade, Bougie/Lampe de poche, Gâteau d'anniversaire/Bûche de Noël, Confettis/Paillettes, Ballon/Bulle de savon, Feu d'artifice/Orage, Déguisement/Uniforme, Cadeau/Colis, Danse/Gymnastique, Guirlande/Rideau, Disc-jockey/Chef d'orchestre, Boîte de nuit/Salle de sport, Chapeau pointu/Diadème, Magicien/Clown, Barbecue/Pique-nique, Dominos/Échecs, Loterie/Devinette, Apéritif/Goûter, Playlist/Radio, Discours/Poème, Selfie/Miroir, Réveillon/Kermesse, Chorale/Fanfare, Masque/Lunettes de soleil, Fou rire/Hoquet, Limbo/Marelle") },
  { id: "objets", nom: "Les objets", icone: "🧳", paires: P("Clé/Cadenas, Montre/Réveil, Brosse à dents/Peigne, Oreiller/Doudou, Télécommande/Téléphone, Stylo/Pinceau, Valise/Sac à dos, Loupe/Jumelles, Aspirateur/Balai, Ascenseur/Escalator, Fauteuil/Canapé, Chaussettes/Gants, Écharpe/Col roulé, Vélo/Trottinette, Marteau/Tournevis, Fenêtre/Porte, Livre/Journal, Savon/Dentifrice, Sèche-cheveux/Ventilateur, Couette/Sac de couchage, Bouilloire/Cafetière, Tapis/Paillasson, Échelle/Tabouret, Ciseaux/Couteau, Enveloppe/Carte postale, Boussole/Thermomètre, Poubelle/Boîte aux lettres") },
  { id: "lieux", nom: "Les lieux", icone: "📍", paires: P("Casino/Cinéma, Gare/Aéroport, Camping/Hôtel, Bibliothèque/Librairie, Musée/Château, École/Bureau, Boulangerie/Fromagerie, Piscine/Patinoire, Zoo/Cirque, Montagne/Volcan, Île/Oasis, Désert/Banquise, Restaurant/Cantine, Grenier/Cave, Balcon/Terrasse, Jardin/Parc, Pont/Tunnel, Supermarché/Pharmacie, Coiffeur/Dentiste, Théâtre/Opéra, Autoroute/Piste cyclable, Rond-point/Carrefour, Mairie/Église, Stade/Gymnase, Igloo/Tente, Métro/Tramway, Labyrinthe/Grotte") },
  { id: "mariage", nom: "Le mariage", icone: "💐", paires: P("Alliance/Bracelet, Robe de mariée/Kimono, Bouquet/Couronne de fleurs, Témoin/Arbitre, Pièce montée/Pyramide, Faire-part/Carte de vœux, Dragées/Bonbons, Voile/Cape, Lune de miel/Croisière, Demande en mariage/Entretien d'embauche, Valse/Slow, Photographe/Peintre, Nœud papillon/Cravate, Plan de table/Puzzle, Cortège/Défilé, Costume/Pyjama, Livre d'or/Journal intime, Vin d'honneur/Pot de départ, Grains de riz/Pétales de roses, Belle-mère/Marraine, Cousin/Voisin, Invitation/Convocation, Serment/Secret, Baiser/Câlin, Fiançailles/Pendaison de crémaillère, Traiteur/Livreur, Talons hauts/Patins à roulettes") },
  { id: "nature", nom: "Les animaux et la nature", icone: "🦊", paires: P("Chat/Renard, Chien/Loup, Lapin/Écureuil, Poule/Canard, Abeille/Papillon, Escargot/Tortue, Hibou/Chauve-souris, Girafe/Autruche, Éléphant/Hippopotame, Panda/Koala, Moustique/Mouche, Araignée/Fourmi, Grenouille/Lézard, Perroquet/Paon, Hérisson/Cactus, Soleil/Lune, Arc-en-ciel/Aurore boréale, Neige/Grêle, Étoile filante/Comète, Rose/Tulipe, Champignon/Châtaigne, Rivière/Lac, Baleine/Requin, Mouton/Chèvre, Cygne/Flamant rose, Pingouin/Phoque, Marguerite/Tournesol") }
];
export const PAIRES = THEMES.flatMap((t) => t.paires.map(([a, b], i) => ({ id: t.id + i, a, b, theme: t.id })));
export const THEME = Object.fromEntries(THEMES.map((t) => [t.id, t]));

/* ---------- comparer des mots tapés sur un téléphone ---------- */
const VIDES = new Set("le la les l un une des du de d a au aux en et mon ma mes ce c est".split(" "));
export const nu = (t) => String(t).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const racine = (m) => (m.length > 3 ? m.replace(/(s|x)$/, "") : m);
const utiles = (t) => nu(t).split(" ").filter((m) => m && !VIDES.has(m)).map(racine);
function ecart(a, b) { // nombre de fautes de frappe ; deux lettres inversées comptent pour une
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/* « la mouete » vaut « Mouette » : articles, accents, pluriel et petites fautes sont pardonnés */
export function memeMot(essai, mot) {
  const a = utiles(essai).join(""), b = utiles(mot).join(""); if (!a || !b) return false;
  return a === b || ecart(a, b) <= (b.length >= 10 ? 2 : b.length >= 5 ? 1 : 0);
}
/* un indice ne doit pas contenir le mot de celui qui l'écrit, ni un de ses morceaux */
export function contient(texte, mot) { const t = utiles(texte); return memeMot(texte, mot) || utiles(mot).some((m) => m.length >= 3 && t.some((x) => x === m || (m.length >= 5 && x.startsWith(m)))); }
