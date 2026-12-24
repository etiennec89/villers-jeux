/* Les huit services de la crêperie et les deux cuisines du duel. Une case = un caractère :
   .  sol            #  plan de travail     (espace) rien, on ne passe pas
   P  jatte de pâte  B  billig              K  planche (couper, plier)     A  assiettes propres
   S  comptoir       R  assiettes sales     V  évier                       T  poubelle
   1 à 9 : bacs, dans l'ordre de « ingredients »
   b, k : billig et planche seulement à partir de 3 cuistots ; v : second évier à partir de 5 ; o : passage à partir de 4 (sinon plan)
   ~ ^ sols couverts par la marée    = soufflet du camion : ils disparaissent selon « coupures » (secondes) */
export const NIVEAUX = [
  {
    id: "fournee", nom: "Première fournée", lieu: "Le Mermoz, la salle", decor: "salle", heure: "matin", guide: true,
    astuce: "Suis la flèche à ta couleur",
    ingredients: ["sucre", "citron"], recettes: [["sucre"], ["sucre", "citron"]], cadence: 25, patience: 80, repere: [420, 840, 1210, 1480],
    plan: [
      "#1#2##bA##",
      "#........S",
      "P........S",
      "#..#kK#..T",
      "B........R",
      "#........#",
      "##B#b##V##"]
  },
  {
    id: "vent", nom: "Avis de coup de vent", lieu: "La terrasse du Mermoz", decor: "terrasse", heure: "vent", ventDir: 1,
    astuce: "Le vent éteint les billigs : mets-toi devant, ou rallume avec le bouton bleu",
    ingredients: ["sucre", "citron", "chocolat"], recettes: [["sucre"], ["chocolat"], ["sucre", "citron"]], cadence: 24, patience: 72, repere: [280, 580, 970, 1260],
    vents: [28, 58, 88, 118],
    plan: [
      "#B#B#b#P###",
      "#.........S",
      "1.........S",
      "#..##o##..T",
      "2.........R",
      "3.........#",
      "##K#k##A#V#"]
  },
  {
    id: "mouette", nom: "La mouette a l'œil", lieu: "Le Mermoz, côté plage", decor: "terrasse", heure: "midi",
    astuce: "Cours vers la mouette pour la chasser avant qu'elle ne picore",
    ingredients: ["sucre", "chocolat", "fraise"], recettes: [["sucre"], ["chocolat"], ["chocolat", "fraise"], ["sucre", "fraise"]], cadence: 25, patience: 74, repere: [410, 840, 1200, 1460],
    mouettes: [22, 44, 66, 84, 102, 120, 134],
    plan: [
      "#1#2#3##P##",
      "#.........#",
      "K....B....S",
      "#....B....S",
      "k....b....T",
      "#.........R",
      "##A##K##V##"]
  },
  {
    id: "maree", nom: "Marée montante", lieu: "Le ponton du Mermoz", decor: "ponton", heure: "midi",
    astuce: "Quand l'eau coupe la cuisine, fais passer par le plan du milieu… ou lance !",
    ingredients: ["sucre", "citron", "caramel"], recettes: [["caramel"], ["sucre"], ["sucre", "citron"]], cadence: 26, patience: 80, repere: [280, 530, 870, 1170],
    coupures: { "~": { debut: 26, haut: 15, bas: 21, peau: "eau" } },
    plan: [
      "#P#B#   #A#K##",
      "#....~~~.....S",
      "1....~~~.....S",
      "#.....#......T",
      "2....~~~.....R",
      "#....~~~.....#",
      "#3#Bb   k##V##"]
  },
  {
    id: "car", nom: "Un car de touristes", lieu: "Le Mermoz, un soir d'été", decor: "salle", heure: "soir",
    astuce: "Tout le car commande la même crêpe : préparez-la en série",
    ingredients: ["caramel", "pomme", "jambon", "fromage"], recettes: [["caramel"], ["caramel", "pomme"], ["jambon", "fromage"], ["fromage"]], cadence: 27, patience: 76, repere: [270, 650, 1250, 1600],
    cars: [30, 70, 108], mouettes: [90],
    plan: [
      "#1#2#P#3#4##",
      "#..........S",
      "B..........S",
      "#..#K##k#..S",
      "B..........T",
      "b..........R",
      "###A##K##Vv#"]
  },
  {
    id: "camion", nom: "Le camion qui se dédouble", lieu: "Le camion du Mermoz", decor: "camion", heure: "matin",
    astuce: "Le camion s'ouvre en deux : lance les ingrédients par-dessus la route",
    ingredients: ["chocolat", "fraise", "sucre"], recettes: [["chocolat"], ["sucre"], ["chocolat", "fraise"]], cadence: 27, patience: 82, repere: [190, 490, 700, 1030],
    coupures: { "=": { debut: 24, haut: 13, bas: 21, peau: "route" } }, virages: [14, 45, 78, 112, 138],
    plan: [
      "#P#1#  ##A##",
      "2....==....S",
      "#....==....S",
      "3....==....T",
      "#....==....R",
      "#B#Bb  K#kV#"]
  },
  {
    id: "grandes", nom: "Grandes marées", lieu: "Les trois îlots", decor: "ponton", heure: "soir", ventDir: -1,
    astuce: "Deux marées, jamais en même temps : passe quand la voie est libre",
    ingredients: ["sucre", "citron", "caramel", "pomme"], recettes: [["sucre", "citron"], ["caramel"], ["caramel", "pomme"]], cadence: 29, patience: 88, repere: [130, 260, 640, 960],
    coupures: { "~": { debut: 20, haut: 12, bas: 24, peau: "eau" }, "^": { debut: 38, haut: 12, bas: 24, peau: "eau" } }, mouettes: [50, 95, 125],
    plan: [
      "#P#1  #K#  A###",
      "2...~~...^^...S",
      "#...~~...^^...S",
      "3...~~...^^...T",
      "4...~~...^^...R",
      "#...~~...^^...#",
      "#B#B  bk#  #VK#"]
  },
  {
    id: "coupdefeu", nom: "Le grand coup de feu", lieu: "La fête de la digue", decor: "ponton", heure: "nuit", ventDir: 1,
    astuce: "Marée, vent, mouette et touristes : criez-vous dessus gentiment",
    ingredients: ["sucre", "chocolat", "fraise", "jambon", "fromage", "oeuf"], recettes: [["sucre"], ["chocolat", "fraise"], ["jambon", "fromage"], ["jambon", "fromage", "oeuf"]], cadence: 29, patience: 88, repere: [240, 510, 960, 1420],
    coupures: { "~": { debut: 34, haut: 12, bas: 26, peau: "eau" } }, vents: [22, 66, 104], mouettes: [48, 84, 126], cars: [56, 112],
    plan: [
      "#1P2#3  #4#5#6#",
      "B.....~~......S",
      "#.....~~......S",
      "B.............S",
      "b.....~~......T",
      "#.....~~......R",
      "##K#A#  #k#KVv#"]
  }
];

/* Duel : deux cuisines identiques côte à côte, plus compactes pour rester lisibles à 4 mètres. */
export const DUELS = [
  {
    id: "duel-digue", nom: "Duel au Mermoz", lieu: "Les deux cuisines du Mermoz", decor: "salle", heure: "midi",
    astuce: "Quatre services d'affilée envoient la mouette chez les voisins",
    ingredients: ["sucre", "citron", "chocolat"], recettes: [["sucre"], ["chocolat"], ["sucre", "citron"]], cadence: 24, patience: 72, repere: [390, 750, 1100, 1350],
    plan: [
      "#1#2#3#P#",
      "B.......S",
      "#.......S",
      "B..#k#..T",
      "b.......R",
      "#.......#",
      "##K#A#V##"]
  },
  {
    id: "duel-vent", nom: "Duel dans la tempête", lieu: "Les deux terrasses", decor: "digue", heure: "vent", ventDir: 1,
    astuce: "Même vent pour tout le monde, et quatre services d'affilée envoient la mouette en face",
    ingredients: ["caramel", "fraise", "chocolat"], recettes: [["caramel"], ["chocolat"], ["chocolat", "fraise"]], cadence: 25, patience: 74, repere: [380, 690, 1090, 1480],
    vents: [30, 64, 100], cars: [80],
    plan: [
      "#BP#B#b##",
      "1.......S",
      "#.......S",
      "2..#A#..T",
      "#.......R",
      "3.......#",
      "##K#k#V##"]
  }
];
