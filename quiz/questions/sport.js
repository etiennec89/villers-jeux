export default {
  id: "sport", nom: "Sport", icone: "🏅",
  choix: [
    ["f", "Combien de joueurs par équipe débutent un match de football ?", "Onze", "Dix", "Douze", "Neuf", "Dix joueurs de champ et un gardien."],
    ["f", "Dans quel sport marque-t-on des paniers ?", "Le basket", "Le handball", "Le volley", "Le rugby", "En 1891, on jouait vraiment avec des paniers à fruits accrochés au mur."],
    ["f", "Dans quelle ville se joue le tournoi de Roland-Garros ?", "Paris", "Nice", "Lyon", "Monaco", "Le stade porte le nom d'un aviateur, pas d'un joueur de tennis."],
    ["f", "Quelle couleur porte le premier du classement général du Tour de France ?", "Le jaune", "Le vert", "Le bleu", "Le rose", "Le journal qui organisait la course était imprimé sur du papier jaune."],
    ["f", "Combien d'anneaux compte le symbole olympique ?", "Cinq", "Quatre", "Six", "Sept", "Cinq anneaux entrelacés, pour l'union des continents."],
    ["f", "Quel sport se pratique avec une raquette et un volant ?", "Le badminton", "Le squash", "Le tennis de table", "Le padel", "Le volant est fait de plumes ou de plastique."],
    ["f", "Dans quel sport gagne-t-on en projetant l'adversaire sur le dos, en kimono ?", "Le judo", "La boxe", "L'escrime", "Le karaté", "Une projection parfaite vaut « ippon » et arrête le combat."],
    ["m", "Combien de joueurs d'une équipe de handball sont sur le terrain, gardien compris ?", "Sept", "Six", "Huit", "Neuf", "Six joueurs de champ et un gardien."],
    ["m", "Dans quel ordre se déroule un triathlon classique ?", "Natation, vélo, course", "Vélo, natation, course", "Course, natation, vélo", "Natation, course, vélo", "On nage d'abord, tant que tout le monde est encore frais."],
    ["m", "Dans quel pays le judo est-il né ?", "Au Japon", "En Chine", "En Corée", "En Thaïlande", "Jigoro Kano l'a fondé à Tokyo en 1882."],
    ["m", "Au tennis, que dit-on quand le score est de 40 partout ?", "Égalité", "Avantage", "Jeu blanc", "Manche", "Il faut alors deux points d'écart pour gagner le jeu."],
    ["m", "Au golf, comment appelle-t-on un trou joué en un coup de moins que le par ?", "Un birdie", "Un bogey", "Un eagle", "Un albatros", "L'eagle vaut deux coups de moins, le bogey un coup de plus."],
    ["m", "Dans quel sport balaie-t-on la glace devant une pierre ?", "Le curling", "Le hockey", "Le bobsleigh", "La luge", "Balayer réchauffe un peu la glace : la pierre glisse plus loin."],
    ["m", "Où ont eu lieu les premiers Jeux olympiques modernes, en 1896 ?", "À Athènes", "À Paris", "À Londres", "À Rome", "Paris a accueilli les suivants, en 1900."],
    ["c", "Quel Français a relancé les Jeux olympiques à la fin du XIXe siècle ?", "Pierre de Coubertin", "Jules Rimet", "Henri Desgrange", "Roland Garros", "Jules Rimet a lancé la Coupe du monde de football, Henri Desgrange le Tour de France."],
    ["c", "À quelle hauteur est fixé un panier de basket ?", "3,05 m", "2,80 m", "3,25 m", "3,50 m", "Soit dix pieds, la hauteur du balcon où il fut accroché la première fois."],
    ["c", "Combien de points vaut un drop réussi au rugby à XV ?", "Trois", "Deux", "Un", "Cinq", "Comme une pénalité ; un essai vaut cinq points."],
    ["c", "Combien d'épreuves compte l'heptathlon ?", "Sept", "Cinq", "Huit", "Dix", "« Hepta » veut dire sept en grec ; il se dispute sur deux jours."],
    ["c", "Avec combien de billes joue-t-on au billard français ?", "Trois", "Deux", "Huit", "Quinze", "Il n'y a pas de trous : il faut toucher les deux autres billes."],
    ["c", "Quelle course à la voile fait le tour du monde en solitaire et sans escale ?", "Le Vendée Globe", "La Route du Rhum", "La Solitaire du Figaro", "La Transat Jacques Vabre", "Le départ et l'arrivée sont aux Sables-d'Olonne."]
  ],
  vraifaux: [
    ["f", "Au football, le gardien peut prendre le ballon à la main dans sa surface.", true, "Sauf, notamment, si un coéquipier lui fait une passe volontaire du pied."],
    ["f", "Le basket se joue avec un ballon ovale.", false, "Le ballon ovale, c'est au rugby."],
    ["f", "Le Tour de France est une course à vélo.", true, "Sa première édition date de 1903."],
    ["m", "Au volley-ball, chaque équipe a six joueurs sur le terrain.", true, "Six en salle, et deux seulement au beach-volley."],
    ["m", "Une partie de pétanque se gagne en 21 points.", false, "Elle se gagne en 13 points. Et sans discuter la mesure."],
    ["m", "Au rugby, on a le droit de passer le ballon à la main vers l'avant.", false, "La passe à la main se fait à plat ou en arrière ; au pied, on peut aller vers l'avant."],
    ["c", "Les Jeux olympiques antiques se déroulaient à Olympie.", true, "Ils avaient lieu tous les quatre ans, en l'honneur de Zeus."],
    ["c", "Au tennis, on peut gagner une manche 6 jeux à 5.", false, "Il faut deux jeux d'écart, 7-5, ou passer par le jeu décisif."],
    ["c", "Au golf, le meilleur score est le plus petit.", true, "On compte les coups : moins on en joue, mieux c'est."]
  ],
  estimation: [
    ["f", "Combien de minutes dure un match de football, sans les arrêts de jeu ?", 90, "minutes", 20, 200, "Deux mi-temps de 45 minutes."],
    ["m", "Quelle est la longueur d'un marathon, en mètres ?", 42195, "m", 20000, 60000, "42,195 km : la distance des Jeux de Londres en 1908, devenue la règle."],
    ["c", "Aux fléchettes, à combien de centimètres de la cible lance-t-on ?", 237, "cm", 100, 400, "2,37 m au sol entre la ligne de lancer et la face de la cible."],
    ["c", "Quelle est la hauteur du filet de tennis en son milieu ?", 91, "cm", 30, 200, "Environ 91 cm au centre, et 1,07 m aux poteaux."]
  ],
  ordre: [
    ["f", "Range ces balles et ballons du plus petit au plus gros", ["Balle de ping-pong", "Balle de tennis", "Ballon de handball", "Ballon de basket"], "4 cm de diamètre pour la première, environ 24 cm pour le dernier."],
    ["m", "Range ces ceintures de judo, du débutant au plus avancé", ["Blanche", "Jaune", "Verte", "Noire"], "L'orange se place entre la jaune et la verte."],
    ["c", "Au golf, range ces scores du meilleur au moins bon", ["Eagle", "Birdie", "Par", "Bogey"], "Deux coups sous le par, un sous le par, le par, un au-dessus."],
    ["c", "Range ces Jeux olympiques d'été du plus ancien au plus récent", ["Mexico", "Moscou", "Barcelone", "Pékin"], "1968, 1980, 1992 et 2008."]
  ],
  intrus: [
    ["f", "Lequel de ces sports se joue sans raquette ?", "Le handball", "Le tennis", "Le badminton", "Le squash", "Le handball se joue à la main, comme son nom allemand l'indique."],
    ["f", "Lequel ne se pratique ni sur la neige ni sur la glace ?", "Le judo", "Le ski de fond", "Le patinage artistique", "Le bobsleigh", "Le judo se pratique sur un tatami, heureusement pour les chutes."],
    ["m", "Laquelle n'est pas une arme de l'escrime sportive ?", "La dague", "L'épée", "Le fleuret", "Le sabre", "Seul le sabre permet de toucher avec le tranchant."],
    ["m", "Lequel n'est pas une épreuve d'athlétisme ?", "L'aviron", "Le saut à la perche", "Le lancer du javelot", "Le triple saut", "L'aviron se pratique sur l'eau, en avançant à reculons."],
    ["c", "Lequel de ces lancers ne fait pas partie du décathlon ?", "Le marteau", "Le disque", "Le poids", "Le javelot", "Les dix épreuves comptent trois lancers : poids, disque et javelot."]
  ]
};
