/* Format de tous les fichiers de ce dossier (niveau : "f" facile, "m" moyen, "c" corsé)
   choix      : [niveau, question, bonne réponse, fausse, fausse, fausse, explication]
   vraifaux   : [niveau, affirmation, vrai ou faux, explication]
   estimation : [niveau, question, valeur, unité, minimum, maximum, explication]
   ordre      : [niveau, consigne, [les quatre éléments DANS LE BON ORDRE], explication]
   intrus     : [niveau, question, l'intrus, autre, autre, autre, explication] */
export default {
  id: "geographie", nom: "Géographie", icone: "🌍",
  choix: [
    ["f", "Quelle est la capitale du Portugal ?", "Lisbonne", "Porto", "Madrid", "Coimbra", "Lisbonne s'étage sur des collines, tout près de l'embouchure du Tage."],
    ["f", "Quel fleuve traverse Paris ?", "La Seine", "La Loire", "Le Rhône", "La Garonne", "La Seine finit sa route dans la Manche, entre Le Havre et Honfleur."],
    ["f", "Dans quel pays se trouve la ville de Venise ?", "En Italie", "En Espagne", "En Grèce", "En Croatie", "À Venise, les canaux servent de rues : on s'y déplace à pied ou en bateau."],
    ["f", "Quel océan sépare l'Europe de l'Amérique du Nord ?", "L'Atlantique", "Le Pacifique", "L'océan Indien", "L'océan Austral", "L'Atlantique s'étend de l'Arctique jusqu'à l'océan Austral."],
    ["f", "Sur quel continent se trouve la ville du Caire ?", "L'Afrique", "L'Asie", "L'Europe", "L'Océanie", "Le Caire est au bord du Nil, en Afrique ; seul le Sinaï égyptien est en Asie."],
    ["f", "Quelles montagnes séparent la France de l'Espagne ?", "Les Pyrénées", "Les Alpes", "Le Jura", "Les Vosges", "Les Pyrénées s'étirent de l'Atlantique à la Méditerranée."],
    ["f", "Quel pays a la forme d'une botte ?", "L'Italie", "La Grèce", "La Norvège", "Le Portugal", "La botte italienne semble même donner un coup de pied dans la Sicile."],
    ["m", "Quelle est la capitale de l'Australie ?", "Canberra", "Sydney", "Melbourne", "Perth", "Canberra a été créée pour départager les deux rivales, Sydney et Melbourne."],
    ["m", "Quel détroit sépare l'Espagne du Maroc ?", "Gibraltar", "Le Bosphore", "Béring", "Messine", "À son point le plus étroit, le détroit de Gibraltar ne fait qu'environ 14 km."],
    ["m", "Dans quel pays se trouve le Kilimandjaro ?", "En Tanzanie", "Au Kenya", "En Éthiopie", "En Ouganda", "On le voit très bien depuis le Kenya, mais le sommet est en Tanzanie."],
    ["m", "Quelle grande ville est à cheval sur l'Europe et l'Asie ?", "Istanbul", "Athènes", "Le Caire", "Sofia", "Le détroit du Bosphore coupe Istanbul en deux, une rive sur chaque continent."],
    ["m", "De quel pays Reykjavik est-elle la capitale ?", "L'Islande", "La Norvège", "La Finlande", "Le Danemark", "Reykjavik veut dire « baie des fumées », à cause des vapeurs des sources chaudes."],
    ["m", "Quel fleuve traverse Vienne, Budapest et Belgrade ?", "Le Danube", "Le Rhin", "La Volga", "L'Elbe", "Né en Forêt-Noire, le Danube se jette dans la mer Noire."],
    ["m", "Quelle île a pour capitale La Valette ?", "Malte", "Chypre", "La Crète", "La Sicile", "La Valette porte le nom d'un grand maître de l'ordre des chevaliers de Malte."],
    ["c", "Quelle est la capitale du Bhoutan ?", "Thimphou", "Katmandou", "Dacca", "Vientiane", "Thimphou est nichée dans une vallée de l'Himalaya, à plus de 2 000 m d'altitude."],
    ["c", "Quel pays est entièrement entouré par l'Afrique du Sud ?", "Le Lesotho", "L'Eswatini", "Le Botswana", "Le Malawi", "Le Lesotho est enclavé en entier ; l'Eswatini touche aussi le Mozambique."],
    ["c", "Quel pays partage le lac Titicaca avec le Pérou ?", "La Bolivie", "Le Chili", "L'Équateur", "La Colombie", "La Bolivie n'a pas accès à la mer, mais sa marine navigue sur le lac Titicaca."],
    ["c", "Au bord de quelle mer se trouve la ville de Bakou ?", "La mer Caspienne", "La mer Noire", "La mer Égée", "La mer d'Aral", "Bakou est la capitale de l'Azerbaïdjan, sur la rive ouest de la Caspienne."],
    ["c", "Quelle est la préfecture de la Lozère ?", "Mende", "Rodez", "Aurillac", "Privas", "Rodez est en Aveyron, Aurillac dans le Cantal et Privas en Ardèche."],
    ["c", "Quel détroit sépare la Russie de l'Alaska ?", "Béring", "Magellan", "Davis", "Malacca", "Au milieu du détroit de Béring, deux petites îles voisines n'ont pas la même date."]
  ],
  vraifaux: [
    ["f", "Le Nil traverse l'Égypte.", true, "Presque tous les Égyptiens vivent près de ses rives, car le reste du pays est un désert."],
    ["f", "Bruxelles est la capitale des Pays-Bas.", false, "Bruxelles est la capitale de la Belgique ; celle des Pays-Bas est Amsterdam."],
    ["f", "Le mont Blanc se trouve dans les Alpes.", true, "Il domine Chamonix, côté français, et Courmayeur, côté italien."],
    ["m", "Rio de Janeiro est la capitale du Brésil.", false, "C'est Brasilia, une ville construite exprès et inaugurée en 1960."],
    ["m", "La Corse est plus proche de l'Italie que de la France continentale.", true, "Il y a moins de 100 km jusqu'à la Toscane, et environ 170 km jusqu'à la Côte d'Azur."],
    ["m", "Istanbul est la capitale de la Turquie.", false, "La capitale est Ankara depuis 1923."],
    ["c", "La France a une frontière terrestre avec le Brésil.", true, "Elle se trouve en Guyane, le long du fleuve Oyapock."],
    ["c", "Vancouver est la capitale de la Colombie-Britannique.", false, "C'est Victoria… qui se trouve sur l'île de Vancouver, mais pas dans la ville de Vancouver."],
    ["c", "La mer Morte est en réalité un lac.", true, "C'est un lac très salé, sans aucune sortie vers l'océan."]
  ],
  estimation: [
    ["f", "Combien d'étoiles y a-t-il sur le drapeau de l'Union européenne ?", 12, "étoiles", 1, 50, "Douze, symbole d'unité : ce nombre ne change pas quand un pays entre ou sort."],
    ["m", "Combien de kilomètres séparent Paris de Marseille, à vol d'oiseau ?", 660, "km", 200, 1200, "Environ 660 km à vol d'oiseau, et plutôt 775 km par la route."],
    ["c", "À quelle altitude se trouve le lac Titicaca ?", 3812, "m", 0, 6000, "Environ 3 812 m : on y navigue bien plus haut que la plupart des pistes de ski."],
    ["c", "Combien de pays ont une frontière terrestre avec l'Allemagne ?", 9, "pays", 1, 20, "Danemark, Pologne, Tchéquie, Autriche, Suisse, France, Luxembourg, Belgique et Pays-Bas."]
  ],
  ordre: [
    ["f", "Range ces villes du nord au sud", ["Lille", "Paris", "Lyon", "Marseille"], "C'est la route des vacances, avec ses bouchons, par les autoroutes A1, A6 et A7."],
    ["m", "Range ces capitales d'ouest en est", ["Lisbonne", "Madrid", "Rome", "Athènes"], "Lisbonne regarde l'Atlantique, Athènes la mer Égée."],
    ["c", "Range ces capitales du nord au sud", ["Oslo", "Copenhague", "Berlin", "Vienne"], "Oslo est à peu près à la latitude du sud du Groenland."],
    ["c", "Range ces capitales du nord au sud", ["Mexico", "Bogota", "Lima", "Santiago"], "L'équateur passe entre Bogota et Lima."]
  ],
  intrus: [
    ["f", "Laquelle de ces villes n'est pas la capitale d'un pays ?", "Barcelone", "Berlin", "Rome", "Vienne", "La capitale de l'Espagne est Madrid ; Barcelone est celle de la Catalogne."],
    ["f", "Lequel de ces pays n'est pas en Europe ?", "Le Pérou", "La Pologne", "La Suède", "L'Autriche", "Le Pérou est en Amérique du Sud ; les Incas y ont bâti le Machu Picchu."],
    ["m", "Laquelle de ces îles n'est pas en Méditerranée ?", "Madère", "La Sardaigne", "La Crète", "Chypre", "Madère, île portugaise, est dans l'océan Atlantique."],
    ["m", "Lequel de ces fleuves ne coule pas en France ?", "Le Pô", "Le Rhône", "La Garonne", "La Loire", "Le Pô traverse le nord de l'Italie, de Turin à l'Adriatique."],
    ["c", "Lequel de ces pays n'a pas d'accès à la mer ?", "Le Paraguay", "L'Uruguay", "L'Équateur", "Le Suriname", "En Amérique du Sud, seuls le Paraguay et la Bolivie n'ont pas de côte."]
  ]
};
