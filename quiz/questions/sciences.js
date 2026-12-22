export default {
  id: "sciences", nom: "Sciences et nature", icone: "🔬",
  choix: [
    ["f", "Quelle planète est célèbre pour ses grands anneaux ?", "Saturne", "Mars", "Vénus", "Mercure", "Ses anneaux sont faits d'innombrables morceaux de glace et de roche."],
    ["f", "De quoi les plantes vertes ont-elles besoin pour la photosynthèse ?", "De lumière", "De bruit", "De vent", "De sel", "Avec la lumière, l'eau et le gaz carbonique, elles fabriquent leurs sucres."],
    ["f", "À quelle température l'eau pure gèle-t-elle au niveau de la mer ?", "0 °C", "10 °C", "4 °C", "100 °C", "L'échelle Celsius a été calée sur l'eau : 0 pour la glace, 100 pour l'ébullition."],
    ["f", "Quel organe fait circuler le sang dans le corps ?", "Le cœur", "Le foie", "L'estomac", "Le poumon", "Le cœur bat autour de 100 000 fois par jour."],
    ["f", "Comment appelle-t-on un animal qui se nourrit de plantes ?", "Un herbivore", "Un carnivore", "Un insectivore", "Un piscivore", "La vache, le lapin et le cheval sont des herbivores."],
    ["f", "Quel insecte fabrique le miel que l'on étale sur ses tartines ?", "L'abeille", "La guêpe", "La fourmi", "La libellule", "Elle transforme le nectar des fleurs et le range dans des alvéoles de cire."],
    ["f", "Quel gaz de l'air est indispensable à notre respiration ?", "L'oxygène", "L'hélium", "L'hydrogène", "Le néon", "Il ne représente pourtant qu'environ un cinquième de l'air."],
    ["m", "Quelle planète est la plus proche du Soleil ?", "Mercure", "Vénus", "Mars", "La Terre", "Mercure fait le tour du Soleil en 88 jours seulement."],
    ["m", "Quel est le symbole chimique de l'or ?", "Au", "Ag", "Or", "Fe", "Au vient du latin aurum ; Ag est l'argent et Fe le fer."],
    ["m", "Combien de pattes a une araignée ?", "Huit", "Six", "Dix", "Douze", "Huit pattes, comme les scorpions : ce sont des arachnides, pas des insectes."],
    ["m", "Comment appelle-t-on un scientifique qui étudie les volcans ?", "Un volcanologue", "Un sismologue", "Un géomètre", "Un météorologue", "On dit aussi vulcanologue, du nom de Vulcain, dieu romain du feu."],
    ["m", "Quel arbre produit des glands ?", "Le chêne", "Le hêtre", "L'érable", "Le châtaignier", "Les geais en enterrent beaucoup, en oublient… et plantent ainsi des chênes."],
    ["m", "Quel gaz est le plus abondant dans l'air ?", "L'azote", "L'oxygène", "Le gaz carbonique", "L'argon", "L'azote représente environ 78 % de l'air que nous respirons."],
    ["m", "Quel mammifère vole vraiment, en battant des ailes ?", "La chauve-souris", "L'écureuil volant", "Le lémur volant", "Le phalanger volant", "Les trois autres ne font que planer d'arbre en arbre."],
    ["c", "Quelle particule de l'atome porte une charge négative ?", "L'électron", "Le proton", "Le neutron", "Le photon", "Le proton est positif, le neutron est neutre."],
    ["c", "Quel os de l'oreille porte le nom d'un accessoire de cavalier ?", "L'étrier", "L'enclume", "Le marteau", "L'atlas", "L'étrier mesure environ 3 mm : c'est l'un des plus petits os du corps."],
    ["c", "Qui a découvert la pénicilline en 1928 ?", "Alexander Fleming", "Louis Pasteur", "Marie Curie", "Robert Koch", "Une moisissure avait contaminé une de ses cultures de bactéries."],
    ["c", "Quelle est la formule chimique du sel de table ?", "NaCl", "KCl", "NaOH", "CaCO₃", "C'est du chlorure de sodium : un atome de sodium pour un atome de chlore."],
    ["c", "Quelle unité mesure la résistance électrique ?", "L'ohm", "Le volt", "L'ampère", "Le watt", "Elle porte le nom du physicien allemand Georg Ohm."],
    ["c", "Autour de quelle planète tourne la lune Titan ?", "Saturne", "Jupiter", "Uranus", "Neptune", "Titan a une atmosphère épaisse et des lacs de méthane liquide."]
  ],
  vraifaux: [
    ["f", "Le Soleil est une étoile.", true, "Il paraît énorme parce qu'il est bien plus proche que les autres."],
    ["f", "La Lune produit sa propre lumière.", false, "Elle ne fait que renvoyer celle du Soleil."],
    ["f", "Les poissons respirent grâce à des branchies.", true, "Les branchies captent l'oxygène dissous dans l'eau."],
    ["m", "Les champignons sont des plantes.", false, "Ils forment un règne à part, et sont plus proches des animaux que des plantes."],
    ["m", "Un cerf perd ses bois chaque année.", true, "Ils tombent à la fin de l'hiver et repoussent en quelques mois."],
    ["m", "Le son voyage plus vite que la lumière.", false, "C'est l'inverse : voilà pourquoi on voit l'éclair avant d'entendre le tonnerre."],
    ["c", "Vénus met plus de temps à tourner sur elle-même qu'autour du Soleil.", true, "243 jours pour un tour sur elle-même, 225 pour un tour du Soleil."],
    ["c", "Le diamant et le graphite des crayons sont faits du même élément.", true, "Tous deux sont du carbone, mais les atomes n'y sont pas rangés pareil."],
    ["c", "Les vitres anciennes sont plus épaisses en bas car le verre a coulé.", false, "Le verre ne coule pas : ces vitres étaient déjà irrégulières à la fabrication."]
  ],
  estimation: [
    ["f", "Combien de dents a un adulte, dents de sagesse comprises ?", 32, "dents", 10, 60, "32 au complet, contre 20 dents de lait chez l'enfant."],
    ["m", "Combien d'os compte en général le squelette d'un adulte ?", 206, "os", 50, 500, "206 en général. Un bébé en a davantage, car certains se soudent en grandissant."],
    ["c", "En combien de jours Mars fait-elle le tour du Soleil ?", 687, "jours", 100, 1500, "Une année sur Mars dure presque deux années terrestres."],
    ["c", "Combien de chromosomes contient en général une cellule humaine ?", 46, "chromosomes", 4, 100, "23 paires : une moitié vient de la mère, l'autre du père."]
  ],
  ordre: [
    ["f", "Range ces animaux du plus petit au plus grand", ["La fourmi", "La souris", "Le cheval", "L'éléphant"], "Et pourtant, la fourmi porte plusieurs fois son propre poids."],
    ["m", "Range ces planètes de la plus proche à la plus éloignée du Soleil", ["Vénus", "La Terre", "Mars", "Jupiter"], "Mercure passe avant Vénus ; Saturne, Uranus et Neptune suivent Jupiter."],
    ["c", "Range ces périodes de la plus ancienne à la plus récente", ["Le Cambrien", "Le Carbonifère", "Le Jurassique", "Le Crétacé"], "Le Crétacé se termine il y a 66 millions d'années, avec la fin des grands dinosaures."],
    ["c", "Range ces atomes du plus léger au plus lourd", ["L'hydrogène", "L'hélium", "Le carbone", "Le fer"], "Numéros atomiques 1, 2, 6 et 26."]
  ],
  intrus: [
    ["f", "Lequel de ces animaux n'est pas un insecte ?", "L'araignée", "La fourmi", "Le papillon", "La coccinelle", "Les insectes ont six pattes ; l'araignée en a huit."],
    ["f", "Lequel de ces astres n'est pas une planète ?", "La Lune", "Mars", "Neptune", "Uranus", "La Lune est un satellite : elle tourne autour de la Terre."],
    ["m", "Lequel de ces animaux n'est pas un mammifère ?", "Le manchot", "Le dauphin", "La chauve-souris", "L'ornithorynque", "Le manchot est un oiseau : il a des plumes et pond des œufs."],
    ["m", "Lequel de ces éléments n'est pas un métal ?", "Le soufre", "Le fer", "Le cuivre", "Le zinc", "Le soufre est un solide jaune que l'on trouve près des volcans."],
    ["c", "Laquelle de ces roches ne vient pas d'un magma ?", "Le calcaire", "Le basalte", "Le granite", "L'obsidienne", "Le calcaire se forme surtout au fond de l'eau, à partir de coquilles."]
  ]
};
