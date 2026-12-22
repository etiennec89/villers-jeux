export default {
  id: "cuisine", nom: "Cuisine", icone: "🍳",
  choix: [
    ["f", "Avec quel fruit fait-on le cidre ?", "La pomme", "Le raisin", "La cerise", "La prune", "Il faut plusieurs variétés, douces, amères et acidulées, pour l'équilibre."],
    ["f", "Quel est l'ingrédient principal du guacamole ?", "L'avocat", "La courgette", "Le petit pois", "Le concombre", "Un filet de citron vert l'empêche de noircir trop vite."],
    ["f", "De quel pays vient la pizza margherita ?", "D'Italie", "De Grèce", "D'Espagne", "Du Portugal", "Tomate, mozzarella et basilic : les couleurs du drapeau italien."],
    ["f", "Quel fruit devient un pruneau en séchant ?", "La prune", "Le raisin", "L'abricot", "La figue", "Il faut environ 3 kg de prunes fraîches pour 1 kg de pruneaux."],
    ["f", "Quel est l'ingrédient indispensable d'une omelette ?", "L'œuf", "La farine", "Le lait", "La pomme de terre", "Tout le reste est de la garniture, et un sujet de dispute en famille."],
    ["f", "Quel légume fait pleurer quand on le coupe ?", "L'oignon", "La carotte", "Le navet", "La courgette", "Coupé, il libère un gaz irritant qui fait réagir les yeux."],
    ["f", "Qu'obtient-on en battant longtemps de la crème de lait ?", "Du beurre", "Du yaourt", "Du flan", "De la compote", "D'abord de la crème fouettée, puis le gras se sépare et forme le beurre."],
    ["m", "Quelle épice donne sa couleur dorée à la paella ?", "Le safran", "La cannelle", "Le poivre", "Le cumin", "Il se récolte à la main, trois filaments par fleur de crocus."],
    ["m", "Quel plat japonais est fait de tranches de poisson cru sans riz ?", "Le sashimi", "Le maki", "Le tempura", "Le ramen", "Avec du riz vinaigré, on parle de sushi."],
    ["m", "Avec quelle céréale fait-on la polenta ?", "Le maïs", "Le blé", "Le riz", "L'orge", "C'est de la semoule de maïs, cuite longtemps en remuant."],
    ["m", "Quelle ville est célèbre pour sa bouillabaisse ?", "Marseille", "Bordeaux", "Brest", "Lyon", "À l'origine, les pêcheurs y cuisaient les poissons qu'ils n'avaient pas vendus."],
    ["m", "À quoi sert un chinois en cuisine ?", "À filtrer", "À râper", "À hacher", "À peser", "C'est une passoire en cône, très fine, pour des sauces bien lisses."],
    ["m", "Quelle sauce réunit basilic, pignons, ail, fromage et huile d'olive ?", "Le pesto", "L'aïoli", "La tapenade", "La béarnaise", "La recette la plus connue vient de Gênes, en Italie."],
    ["m", "Quel fromage met-on dans la tartiflette ?", "Le reblochon", "Le roquefort", "Le brie", "Le cantal", "Pommes de terre, lardons, oignons et reblochon : un plat de Savoie."],
    ["c", "Quelle herbe parfume la sauce béarnaise ?", "L'estragon", "Le basilic", "La coriandre", "L'aneth", "Malgré son nom, la béarnaise a été créée en région parisienne."],
    ["c", "Quelle sauce obtient-on en ajoutant du fromage à une béchamel ?", "La sauce Mornay", "La sauce hollandaise", "La sauce ravigote", "La sauce gribiche", "On la retrouve sur les gratins et les croque-monsieur."],
    ["c", "Que veut dire « blanchir » un légume ?", "L'ébouillanter un court instant", "Le peler à vif", "Le cuire dans du lait", "Le rouler dans la farine", "Cela fixe la couleur ou enlève de l'amertume avant la vraie cuisson."],
    ["c", "Quelle épice est l'écorce d'un arbre ?", "La cannelle", "La muscade", "Le clou de girofle", "Le poivre", "La muscade est une graine, le clou de girofle un bouton de fleur."],
    ["c", "Avec quelle farine fait-on les galettes bretonnes salées ?", "Le sarrasin", "Le seigle", "La châtaigne", "L'épeautre", "On l'appelle aussi blé noir, mais le sarrasin n'est pas une céréale."],
    ["c", "Quel dessert italien porte un nom qui veut dire « remonte-moi » ?", "Le tiramisu", "La panna cotta", "Le panettone", "La cassata", "Le café et le cacao y sont sans doute pour quelque chose."]
  ],
  vraifaux: [
    ["f", "Pour un botaniste, la tomate est un fruit.", true, "Elle vient d'une fleur et contient des graines, comme la courgette et l'aubergine."],
    ["f", "Le chocolat est fabriqué à partir de fèves de cacao.", true, "Elles poussent dans de grosses cabosses, sur le tronc du cacaoyer."],
    ["f", "Les sushis sont une spécialité mexicaine.", false, "Ils viennent du Japon."],
    ["m", "Le roquefort est fait avec du lait de chèvre.", false, "Il est fait avec du lait de brebis et affiné dans des caves naturelles."],
    ["m", "La pomme de terre est originaire d'Amérique.", true, "Elle était cultivée dans les Andes bien avant d'arriver en Europe."],
    ["m", "Le wasabi est une algue.", false, "C'est une plante de la famille de la moutarde et du radis."],
    ["c", "Le poivre noir et le poivre blanc viennent de la même plante.", true, "Le blanc est un grain mûr dont on a retiré l'enveloppe."],
    ["c", "La recette de la crème chantilly contient des blancs d'œufs.", false, "Seulement de la crème et du sucre, bien fouettés et bien froids."],
    ["c", "La noix de cajou pousse au bout d'un fruit coloré.", true, "Ce fruit s'appelle la pomme de cajou, et la noix pend dessous."]
  ],
  estimation: [
    ["f", "À quelle température l'eau bout-elle au niveau de la mer ?", 100, "°C", 40, 200, "En haute montagne, elle bout plus tôt et les pâtes cuisent moins bien."],
    ["m", "Combien de millilitres contient une bouteille de vin classique ?", 750, "ml", 100, 2000, "75 centilitres, soit six verres d'environ 12 centilitres."],
    ["c", "Combien de bouteilles classiques contient un nabuchodonosor ?", 20, "bouteilles", 2, 40, "15 litres au total : mieux vaut être plusieurs, surtout pour la porter."],
    ["c", "Combien pèse à peu près un litre de lait ?", 1030, "g", 500, 1500, "Environ 1 030 g : un peu plus lourd que l'eau."]
  ],
  ordre: [
    ["f", "Remets les étapes de la crêpe dans l'ordre", ["Mélanger la pâte", "La verser dans la poêle", "Retourner la crêpe", "La manger"], "Certains sautent la troisième étape. On les reconnaît aux crêpes ratées."],
    ["m", "Range ces cuissons de la viande, de la moins à la plus cuite", ["Bleu", "Saignant", "À point", "Bien cuit"], "Un steak bleu est à peine saisi sur chaque face."],
    ["c", "Range ces bouteilles de la plus petite à la plus grande", ["La demie", "La bouteille classique", "Le magnum", "Le jéroboam"], "Un magnum vaut deux bouteilles, un jéroboam de champagne en vaut quatre."],
    ["c", "Remets dans l'ordre la fabrication du chocolat", ["Fermenter les fèves", "Les torréfier", "Les broyer en pâte", "Mouler la tablette"], "Sans la fermentation, les fèves n'auraient presque pas de goût de chocolat."]
  ],
  intrus: [
    ["f", "Lequel n'est pas un fromage ?", "Le chorizo", "Le brie", "L'emmental", "Le camembert", "Le chorizo est une saucisse espagnole au piment doux ou fort."],
    ["f", "Lequel de ces fruits n'est pas un agrume ?", "Le melon", "Le citron", "L'orange", "Le pamplemousse", "Le melon est un cousin du concombre et de la courge."],
    ["m", "Lequel n'est pas une sorte de pâtes ?", "Le risotto", "Les farfalles", "Les penne", "Les tagliatelles", "Le risotto se prépare avec du riz rond."],
    ["m", "Lequel de ces légumes ne pousse pas sous la terre ?", "L'épinard", "La carotte", "Le navet", "Le panais", "De l'épinard, on mange les feuilles ; des trois autres, les racines."],
    ["c", "Lequel de ces fromages n'est pas au lait de vache ?", "L'ossau-iraty", "Le comté", "Le munster", "Le saint-nectaire", "L'ossau-iraty est un fromage de brebis du Béarn et du Pays basque."]
  ]
};
