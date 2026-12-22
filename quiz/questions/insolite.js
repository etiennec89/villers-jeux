export default {
  id: "insolite", nom: "Insolite", icone: "🤯",
  choix: [
    ["f", "Combien de bosses a un dromadaire ?", "Une", "Deux", "Trois", "Aucune", "C'est le chameau de Bactriane qui en a deux."],
    ["f", "Quel oiseau ne vole pas mais nage très bien ?", "Le manchot", "La mouette", "Le canard", "La cigogne", "Sous l'eau, ses ailes lui servent de nageoires."],
    ["f", "Quel animal bouge ses deux yeux séparément ?", "Le caméléon", "La tortue", "Le hérisson", "Le castor", "Il peut surveiller un moucheron devant et un ennemi derrière."],
    ["f", "Quel animal d'Australie dort une bonne partie de la journée dans un eucalyptus ?", "Le koala", "Le kangourou", "Le wallaby", "L'émeu", "Ses feuilles préférées nourrissent très peu : autant faire la sieste."],
    ["f", "Dans quelle ville se trouve la célèbre tour penchée ?", "Pise", "Florence", "Naples", "Milan", "Elle a commencé à pencher pendant sa construction, car le sol est mou."],
    ["f", "Dans quel pays se bat-on à coups de tomates pendant la Tomatina ?", "En Espagne", "En Grèce", "Au Mexique", "Au Portugal", "La fête a lieu fin août à Buñol, près de Valence."],
    ["f", "En France, que colle-t-on dans le dos des gens le 1er avril ?", "Un poisson en papier", "Une plume", "Une crêpe", "Un trèfle", "La blague est réussie quand la personne le garde toute la journée."],
    ["m", "De quelle couleur est la peau d'un ours polaire, sous ses poils ?", "Noire", "Blanche", "Rose", "Grise", "Et ses poils sont en réalité transparents, pas blancs."],
    ["m", "Avec quelle partie du corps un papillon goûte-t-il une fleur en s'y posant ?", "Ses pattes", "Ses ailes", "Ses yeux", "Son dos", "Il a des récepteurs du goût au bout des pattes."],
    ["m", "Quel fruit sent si fort qu'il est interdit dans certains hôtels d'Asie ?", "Le durian", "Le litchi", "La papaye", "Le mangoustan", "Ses amateurs l'appellent pourtant le roi des fruits."],
    ["m", "Quel mammifère pond des œufs ?", "L'ornithorynque", "Le castor", "La loutre", "Le tatou", "Bec de canard, queue de castor : les premiers savants ont cru à une blague."],
    ["m", "De quelle couleur est le sang d'une pieuvre ?", "Bleu", "Vert", "Rouge", "Jaune", "Il transporte l'oxygène grâce au cuivre, alors que le nôtre utilise du fer."],
    ["m", "Quelle plante referme ses feuilles sur les insectes ?", "La dionée", "L'ortie", "Le lierre", "La fougère", "Il faut en général deux contacts rapprochés sur ses poils pour qu'elle se referme."],
    ["m", "Comment s'appelle la peur des araignées ?", "L'arachnophobie", "La claustrophobie", "L'agoraphobie", "L'hydrophobie", "Les araignées, elles, préfèrent aussi garder leurs distances."],
    ["c", "Quel animal fait des crottes en forme de cube ?", "Le wombat", "Le tapir", "Le paresseux", "Le fourmilier", "Pratique : elles ne roulent pas quand il marque son territoire."],
    ["c", "Comment s'appelle l'embout rigide d'un lacet ?", "Un ferret", "Un œillet", "Une fibule", "Une goupille", "L'œillet, c'est le trou dans lequel on le passe."],
    ["c", "Quelle est la passion d'un cruciverbiste ?", "Les mots croisés", "Les croisières", "Les crustacés", "Les vitraux", "Son nom vient du latin crux, la croix, et verbum, le mot."],
    ["c", "Quel pays a un drapeau qui n'est ni un rectangle ni un carré ?", "Le Népal", "Le Bhoutan", "Le Sri Lanka", "Le Qatar", "Il est formé de deux triangles l'un au-dessus de l'autre."],
    ["c", "Comment s'appelle le signe « & » ?", "L'esperluette", "L'arobase", "Le tilde", "La cédille", "Il dessine les deux lettres du mot latin « et »."],
    ["c", "Comment s'appelle l'odeur de la terre après la pluie ?", "Le pétrichor", "Le serein", "L'humus", "Le grésil", "Elle vient d'huiles végétales et de bactéries du sol."]
  ],
  vraifaux: [
    ["f", "Les flamants roses naissent roses.", false, "Ils naissent gris ; leur couleur vient des pigments de leur nourriture."],
    ["f", "Quand elle a peur, l'autruche plonge la tête dans le sable.", false, "Elle s'enfuit en courant, ou se couche le cou contre le sol."],
    ["f", "Des loutres de mer se tiennent parfois la patte en dormant.", true, "Elles s'enroulent aussi dans des algues pour ne pas dériver."],
    ["m", "Le cœur d'une crevette se trouve près de sa tête.", true, "Tête et thorax sont réunis sous la même carapace, et le cœur est dessous."],
    ["m", "Le rouge de la cape énerve le taureau.", false, "Il distingue mal le rouge : ce sont les mouvements qui l'attirent."],
    ["m", "Les empreintes digitales des koalas ressemblent aux nôtres.", true, "Même au microscope, elles se confondent facilement."],
    ["c", "Il existe des escargots poilus.", true, "Leur coquille porte de petits poils, surtout quand ils sont jeunes."],
    ["c", "Les bananes sont très légèrement radioactives.", true, "À cause du potassium. Aucun danger, même avec un régime entier."],
    ["c", "Depuis la Lune, on voit la Grande Muraille de Chine à l'œil nu.", false, "Elle est longue, mais bien trop étroite pour être vue de si loin."]
  ],
  estimation: [
    ["f", "Si on additionne toutes les faces d'un dé classique, on trouve combien ?", 21, "points", 6, 60, "1 + 2 + 3 + 4 + 5 + 6 = 21, et deux faces opposées font toujours 7."],
    ["m", "Combien de cartes y a-t-il dans un jeu classique, sans les jokers ?", 52, "cartes", 20, 100, "Autant que de semaines dans l'année, pour 13 cartes par couleur."],
    ["c", "Combien de secondes y a-t-il dans une heure et demie ?", 5400, "secondes", 1000, 20000, "90 minutes de 60 secondes."],
    ["c", "Combien de mois une éléphante attend-elle son petit ?", 22, "mois", 2, 40, "Environ 22 mois, et le nouveau-né pèse déjà une centaine de kilos."]
  ],
  ordre: [
    ["f", "Range du plus lent au plus rapide", ["Un escargot", "Une tortue terrestre", "Un humain qui court", "Un guépard"], "L'escargot avance de quelques mètres par heure."],
    ["m", "Range ces mamans, de la grossesse la plus courte à la plus longue", ["La souris", "La chatte", "La femme", "L'éléphante"], "Environ 3 semaines, 2 mois, 9 mois et 22 mois."],
    ["c", "Range ces inventions de la plus ancienne à la plus récente", ["La roue", "Le papier", "Les lunettes de vue", "L'ampoule électrique"], "Les lunettes apparaissent en Italie, à la fin du XIIIe siècle."],
    ["c", "Range ces mesures anglaises de la plus petite à la plus grande", ["Le pouce", "Le pied", "Le yard", "Le mille"], "12 pouces font un pied, 3 pieds un yard, et 1 760 yards un mille."]
  ],
  intrus: [
    ["f", "Lequel de ces animaux ne pond pas d'œufs ?", "Le lapin", "La poule", "La tortue", "Le crocodile", "Et ce ne sont donc pas les lapins qui livrent les œufs de Pâques. En principe."],
    ["f", "Lequel de ces animaux n'a jamais existé ?", "La licorne", "Le narval", "L'okapi", "Le dodo", "La longue dent torsadée du narval a longtemps été vendue comme corne de licorne."],
    ["m", "Lequel de ces objets ne mesure rien ?", "Le kaléidoscope", "Le baromètre", "L'altimètre", "Le chronomètre", "Il crée des dessins avec des miroirs : inutile, donc indispensable."],
    ["m", "Lequel de ces animaux ne vit pas à l'état sauvage en Australie ?", "Le lama", "Le kangourou", "Le wombat", "Le koala", "Le lama vient des Andes, en Amérique du Sud."],
    ["c", "Lequel de ces mots ne désigne pas un chapeau ?", "Le brodequin", "Le panama", "Le canotier", "Le bicorne", "Le brodequin est une chaussure montante, à lacets."]
  ]
};
