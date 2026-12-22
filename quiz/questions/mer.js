export default {
  id: "mer", nom: "Mer et Normandie", icone: "⚓",
  choix: [
    ["f", "Quelle mer borde les plages de Deauville ?", "La Manche", "La mer du Nord", "La Méditerranée", "La mer Baltique", "Les Anglais l'appellent « the English Channel », bien sûr."],
    ["f", "Quel fromage porte le nom d'un village de l'Orne ?", "Le camembert", "Le roquefort", "Le munster", "Le brie", "La légende en attribue la recette à une fermière, Marie Harel."],
    ["f", "Quel astre joue le plus grand rôle dans les marées ?", "La Lune", "Mars", "Vénus", "L'étoile Polaire", "Le Soleil aide aussi : aligné avec la Lune, il donne les grandes marées."],
    ["f", "Quel animal marin a huit bras ?", "La pieuvre", "Le crabe", "L'étoile de mer", "La méduse", "Le crabe a dix pattes, pinces comprises."],
    ["f", "Sur un bateau, de quel côté est bâbord quand on regarde vers l'avant ?", "À gauche", "À droite", "Derrière", "Devant", "Astuce : le mot « batterie » commence à gauche, par « ba » comme bâbord."],
    ["f", "Quelle abbaye se dresse sur un rocher entouré par les grandes marées ?", "Le Mont-Saint-Michel", "Jumièges", "Cluny", "Fontevraud", "Il est en Normandie, à quelques pas de la Bretagne. Sujet sensible."],
    ["f", "Quel bâtiment guide les bateaux avec sa lumière ?", "Le phare", "La digue", "Le ponton", "L'écluse", "Chaque phare a son propre rythme d'éclats, pour qu'on le reconnaisse."],
    ["m", "Quelle broderie raconte la conquête de l'Angleterre par Guillaume ?", "La tapisserie de Bayeux", "La Dame à la licorne", "La tenture de l'Apocalypse", "La chasse au faucon", "On l'appelle tapisserie, mais c'est une broderie de laine sur toile de lin."],
    ["m", "Quel était le nom de code d'une plage du Débarquement ?", "Omaha", "Nevada", "Boston", "Chicago", "Il y en avait cinq : Utah, Omaha, Gold, Juno et Sword."],
    ["m", "Quel pont franchit la Seine entre Honfleur et Le Havre ?", "Le pont de Normandie", "Le pont de Tancarville", "Le pont de Brotonne", "Le pont d'Aquitaine", "Ce pont à haubans a été inauguré en 1995."],
    ["m", "À partir de quelle boisson distille-t-on le calvados ?", "Du cidre", "Du vin", "De la bière", "Du lait", "Il vieillit ensuite en fûts de chêne. À déguster avec modération."],
    ["m", "Quelle ville normande est célèbre pour son arche et son aiguille de craie ?", "Étretat", "Honfleur", "Granville", "Cabourg", "Monet a peint ces falaises de nombreuses fois."],
    ["m", "Quel nœud marin forme une boucle qui ne se resserre pas ?", "Le nœud de chaise", "Le nœud plat", "Le nœud coulant", "Le nœud de cabestan", "Le serpent sort du puits, fait le tour de l'arbre et retourne dans le puits."],
    ["m", "Quel coquillage était l'emblème des pèlerins de Compostelle ?", "La coquille Saint-Jacques", "La moule", "Le bulot", "La palourde", "C'est aussi l'une des grandes pêches de la baie de Seine."],
    ["c", "Quel chef viking a reçu en 911 les terres qui deviendront la Normandie ?", "Rollon", "Erik le Rouge", "Leif Erikson", "Knut le Grand", "Normandie veut dire « pays des hommes du Nord »."],
    ["c", "Comment s'appellent les falaises à fossiles entre Houlgate et Villers-sur-Mer ?", "Les Vaches Noires", "Les Moutons Blancs", "Les Chevaux Bruns", "Les Chèvres Grises", "Des blocs couverts d'algues, au pied, font penser à un troupeau."],
    ["c", "Quel méridien touche la côte française à Villers-sur-Mer ?", "Celui de Greenwich", "Celui de Paris", "Celui de Cadix", "Celui de Rome", "C'est là que le méridien zéro, venu d'Angleterre, entre en France."],
    ["c", "Combien mesure un mille marin ?", "1 852 m", "1 609 m", "1 000 m", "2 000 m", "1 609 m, c'est le mille terrestre des Anglais et des Américains."],
    ["c", "Quelle échelle mesure la force du vent en mer ?", "Beaufort", "Richter", "Celsius", "Mohs", "Elle va de 0, calme plat, à 12, ouragan."],
    ["c", "Quel écrivain s'est inspiré de Cabourg pour inventer Balbec ?", "Marcel Proust", "Gustave Flaubert", "Guy de Maupassant", "Françoise Sagan", "Il passait ses étés au Grand Hôtel de Cabourg."]
  ],
  vraifaux: [
    ["f", "Un homard devient rouge en cuisant.", true, "Vivant, il est plutôt bleu ; la chaleur libère un pigment rouge."],
    ["f", "Les méduses ont des arêtes.", false, "Ni arêtes, ni os, ni cerveau : elles sont surtout faites d'eau."],
    ["f", "Tribord est le côté droit du bateau quand on regarde vers l'avant.", true, "Et bâbord est à gauche."],
    ["m", "Dans la Manche, il y a en général deux marées hautes par jour.", true, "Elles sont séparées d'environ 12 h 25, donc décalées chaque jour."],
    ["m", "Une étoile de mer peut faire repousser un bras perdu.", true, "Cela lui prend plusieurs mois."],
    ["m", "La ville de Rouen est au bord de la mer.", false, "Elle est au bord de la Seine, assez profonde pour y accueillir de gros navires."],
    ["c", "La ville du Havre a été fondée sous François Ier.", true, "En 1517, pour remplacer des ports qui s'envasaient."],
    ["c", "Une huître creuse garde le même sexe toute sa vie.", false, "Elle peut en changer d'une saison à l'autre."],
    ["c", "Jeanne d'Arc est morte à Caen.", false, "Elle est morte à Rouen, en 1431."]
  ],
  estimation: [
    ["f", "Combien de bras a le plus souvent une étoile de mer ?", 5, "bras", 1, 30, "Cinq le plus souvent, mais certaines espèces en ont bien plus."],
    ["m", "En quelle année Guillaume a-t-il gagné la bataille de Hastings ?", 1066, "", 800, 1500, "Le duc de Normandie devient roi d'Angleterre à Noël de la même année."],
    ["c", "Combien de mètres de long mesure la tapisserie de Bayeux ?", 68, "m", 10, 200, "Environ 68 m : presque trois courts de tennis mis bout à bout."],
    ["c", "Combien de minutes séparent en moyenne deux marées hautes dans la Manche ?", 745, "minutes", 200, 1500, "Environ 12 h 25, soit 745 minutes."]
  ],
  ordre: [
    ["f", "Range ces animaux marins du plus petit au plus gros", ["La crevette grise", "La sardine", "Le dauphin", "La baleine bleue"], "Et la plus grosse mange du krill, proche cousin de la crevette."],
    ["m", "Range ces stations de la Côte Fleurie d'ouest en est", ["Cabourg", "Houlgate", "Villers-sur-Mer", "Deauville"], "Après Deauville viennent Trouville, puis Honfleur."],
    ["c", "Range ces vents du plus faible au plus fort", ["Légère brise", "Jolie brise", "Grand frais", "Tempête"], "Forces 2, 4, 7 et 10 sur l'échelle de Beaufort."],
    ["c", "Range ces évènements normands du plus ancien au plus récent", ["Rollon reçoit ses terres", "La bataille de Hastings", "Le procès de Jeanne d'Arc", "Le Débarquement"], "911, 1066, 1431 et 1944."]
  ],
  intrus: [
    ["f", "Lequel de ces animaux n'est pas un poisson ?", "Le dauphin", "La sole", "Le maquereau", "Le bar", "Le dauphin est un mammifère : il remonte respirer à la surface."],
    ["f", "Lequel ne se trouve pas sur un voilier ?", "Le pédalier", "Le mât", "La coque", "Le gouvernail", "Le pédalier est sur le vélo, garé sur la digue."],
    ["m", "Lequel de ces départements n'est pas en Normandie ?", "La Sarthe", "Le Calvados", "L'Orne", "L'Eure", "La Sarthe est dans les Pays de la Loire. Les autres : Manche et Seine-Maritime."],
    ["m", "Lequel de ces coquillages n'a pas deux coquilles ?", "Le bulot", "La moule", "L'huître", "La coque", "Le bulot a une seule coquille en spirale, comme un escargot."],
    ["c", "Laquelle de ces villes n'est pas en Normandie ?", "Saint-Malo", "Granville", "Dieppe", "Cherbourg", "Saint-Malo est en Bretagne, en Ille-et-Vilaine."]
  ]
};
