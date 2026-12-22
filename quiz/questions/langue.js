export default {
  id: "langue", nom: "Langue française", icone: "✒️",
  choix: [
    ["f", "Quel est le pluriel de « cheval » ?", "Des chevaux", "Des chevals", "Des chevaus", "Des chevales", "Mais on écrit des bals, des carnavals et des festivals."],
    ["f", "Que veut dire « donner sa langue au chat » ?", "Renoncer à deviner", "Garder un secret", "Parler trop", "Dire du mal", "Au XVIIe siècle, on disait plutôt « jeter sa langue aux chiens »."],
    ["f", "Que veut dire « poser un lapin » à quelqu'un ?", "Ne pas venir au rendez-vous", "Lui faire un cadeau", "Lui faire peur", "Le battre aux cartes", "Le lapin, lui, n'a rien demandé."],
    ["f", "Combien y a-t-il de voyelles dans l'alphabet, en comptant le y ?", "Six", "Cinq", "Sept", "Huit", "A, e, i, o, u et y."],
    ["f", "Quel mot est bien écrit ?", "Langage", "Language", "Langaje", "Languaje", "« Language », avec un u, c'est de l'anglais."],
    ["f", "Complète le proverbe : « Qui vole un œuf vole un… »", "Bœuf", "Veau", "Coq", "Poulet", "Les petits vols mèneraient aux grands… et la rime aide à retenir."],
    ["f", "Que veut dire « il pleut des cordes » ?", "Il pleut très fort", "Il pleut un peu", "Il grêle", "Il va faire beau", "De loin, les traits de pluie ressemblent à des cordes tendues."],
    ["m", "Comment appelle-t-on deux mots de sens contraire ?", "Des antonymes", "Des synonymes", "Des homonymes", "Des acronymes", "« Grand » et « petit » sont des antonymes."],
    ["m", "Comment appelle-t-on un mot qui se lit dans les deux sens ?", "Un palindrome", "Une anagramme", "Un pléonasme", "Un néologisme", "« Radar » et « ressasser » en sont de bons exemples."],
    ["m", "Lequel de ces noms prend un x au pluriel ?", "Caillou", "Clou", "Trou", "Verrou", "Comme bijou, chou, genou, hibou, joujou et pou."],
    ["m", "Que veut dire « tomber dans les pommes » ?", "S'évanouir", "Tomber amoureux", "Faire une bonne affaire", "Se tromper", "Les pommes n'y sont sans doute pour rien : l'origine est discutée."],
    ["m", "Lequel de ces verbes est du troisième groupe ?", "Prendre", "Finir", "Chanter", "Choisir", "Finir et choisir font « -issons » : ils sont du deuxième groupe."],
    ["m", "De quelle langue vient le mot « piano » ?", "De l'italien", "De l'allemand", "Du latin", "Du russe", "Abrégé de « pianoforte » : doux et fort, selon la force du doigt."],
    ["m", "Comment s'écrit le magasin où l'on achète des vis ?", "Quincaillerie", "Quinquaillerie", "Quincallerie", "Kincaillerie", "On y trouve aussi des clous… qui prennent un s au pluriel."],
    ["c", "Quelle figure de style trouve-t-on dans « cette obscure clarté » ?", "Un oxymore", "Une litote", "Une hyperbole", "Une métonymie", "Corneille y réunit deux mots opposés, dans « Le Cid »."],
    ["c", "Que veut dire « abscons » ?", "Difficile à comprendre", "Souvent absent", "Très impoli", "Sans importance", "Comme une notice de meuble traduite trois fois."],
    ["c", "Lequel de ces noms est féminin ?", "Ébène", "Pétale", "Tentacule", "Haltère", "On dit une ébène, mais un pétale, un tentacule et un haltère."],
    ["c", "Que fait-on quand on emploie une litote ?", "On dit peu pour suggérer beaucoup", "On exagère beaucoup", "On répète le même son", "On invente un mot", "« Ce n'est pas mauvais » pour dire que c'est délicieux, par exemple."],
    ["c", "De quelle langue viennent les mots « algèbre » et « chiffre » ?", "De l'arabe", "Du grec", "Du turc", "De l'hébreu", "« Chiffre » vient d'un mot arabe qui voulait dire « vide », donc zéro."],
    ["c", "Qu'est-ce qu'un capharnaüm ?", "Un grand désordre", "Un grand chapeau", "Un remède ancien", "Un marin bavard", "Le mot vient du nom d'une ville de Galilée où la foule se pressait."]
  ],
  vraifaux: [
    ["f", "L'alphabet français compte 26 lettres.", true, "26 lettres, sans compter les accents ni la cédille."],
    ["f", "« Avoir un chat dans la gorge » veut dire avoir très faim.", false, "Cela veut dire être enroué."],
    ["f", "Le pluriel de « festival » est « festivaux ».", false, "On écrit des festivals, comme des carnavals et des bals."],
    ["m", "Dans « oiseau », aucune voyelle ne se prononce comme dans l'alphabet.", true, "« Oi » fait « wa » et « eau » fait « o » : cinq voyelles, deux surprises."],
    ["m", "« Parmi » s'écrit avec un s à la fin.", false, "Parmi ne prend jamais de s, contrairement à hormis."],
    ["m", "Le mot « kayak » se lit pareil dans les deux sens.", true, "C'est un palindrome, emprunté à la langue des Inuits."],
    ["c", "« Amour » et « délice » peuvent devenir féminins au pluriel.", true, "De belles amours, de grandes délices : « orgue » fait souvent pareil."],
    ["c", "« Nonobstant » veut dire « à cause de ».", false, "Il veut dire « malgré »."],
    ["c", "À l'origine, un magasin « achalandé » a beaucoup de clients.", true, "Un chaland était un client ; l'idée de rayons bien remplis est venue ensuite."]
  ],
  estimation: [
    ["f", "Combien de lettres y a-t-il dans « anticonstitutionnellement » ?", 25, "lettres", 5, 40, "25 lettres, et très peu d'occasions de le placer dans une conversation."],
    ["m", "Combien de vers compte un sonnet ?", 14, "vers", 2, 40, "Deux strophes de quatre vers, puis deux de trois."],
    ["c", "En quelle année l'Académie française a-t-elle été fondée ?", 1635, "", 1400, 1900, "Par le cardinal de Richelieu, sous Louis XIII."],
    ["c", "Combien de fauteuils y a-t-il à l'Académie française ?", 40, "fauteuils", 5, 120, "Quarante, et ceux qui les occupent sont surnommés les immortels."]
  ],
  ordre: [
    ["f", "Range ces mots dans l'ordre alphabétique", ["Cabane", "Camping", "Canard", "Carotte"], "C'est la troisième lettre qui décide : b, m, n, r."],
    ["m", "Range ces mots dans l'ordre alphabétique", ["Mer", "Merci", "Mérite", "Merle"], "Le mot le plus court passe d'abord, puis c, i et l."],
    ["c", "Range ces écrivains du plus ancien au plus récent", ["Rabelais", "Molière", "Voltaire", "Zola"], "XVIe, XVIIe, XVIIIe et XIXe siècle."],
    ["c", "Range ces durées de la plus courte à la plus longue", ["Un lustre", "Une décennie", "Un siècle", "Un millénaire"], "Un lustre dure cinq ans. « Il y a des lustres », c'est donc long, mais pas tant."]
  ],
  intrus: [
    ["f", "Lequel de ces mots n'est pas un verbe ?", "Maison", "Courir", "Manger", "Dormir", "Maison est un nom : on peut mettre « une » devant."],
    ["f", "Lequel de ces mots n'est pas un adjectif ?", "Rapidement", "Rapide", "Joli", "Grand", "Rapidement est un adverbe : il ne s'accorde jamais."],
    ["m", "Lequel n'est pas une conjonction de coordination ?", "Avec", "Mais", "Donc", "Car", "Mais, ou, et, donc, or, ni, car : « avec » est une préposition."],
    ["m", "Lequel de ces mots ne vient pas de l'anglais ?", "Kiosque", "Parking", "Football", "Week-end", "Kiosque vient du persan, par le turc."],
    ["c", "Lequel de ces mots est mal écrit ?", "Aggrandir", "Aggraver", "Agrafe", "Apercevoir", "Agrandir prend un seul g, alors qu'aggraver en prend deux."]
  ]
};
