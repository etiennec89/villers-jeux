export default {
  id: "enfants", nom: "Pour les enfants", icone: "🪁",
  choix: [
    ["f", "Comment s'appelle le petit de la vache ?", "Le veau", "Le poulain", "L'agneau", "Le chevreau", "Le poulain est le petit de la jument, l'agneau celui de la brebis."],
    ["f", "Quelles peintures mélange-t-on pour faire du vert ?", "Bleu et jaune", "Rouge et jaune", "Bleu et rouge", "Noir et blanc", "Rouge et jaune donnent de l'orange, bleu et rouge du violet."],
    ["f", "Combien y a-t-il de jours dans une semaine ?", "Sept", "Cinq", "Six", "Huit", "Lundi, mardi, mercredi, jeudi, vendredi, samedi et dimanche."],
    ["f", "Quel animal fait « coin-coin » ?", "Le canard", "La vache", "Le mouton", "La chouette", "On dit que le canard cancane."],
    ["f", "Combien de côtés a un triangle ?", "Trois", "Quatre", "Cinq", "Six", "Trois côtés et trois angles, comme son nom le dit."],
    ["f", "Quelle héroïne apporte une galette à sa grand-mère ?", "Le Petit Chaperon rouge", "Cendrillon", "Blanche-Neige", "Boucle d'or", "Avec la galette, il y avait un petit pot de beurre."],
    ["f", "En quelle saison les feuilles de beaucoup d'arbres tombent-elles ?", "En automne", "Au printemps", "En été", "En hiver", "Les sapins, eux, gardent leurs aiguilles toute l'année."],
    ["m", "Que perd Cendrillon en quittant le bal ?", "Sa pantoufle", "Sa couronne", "Sa bague", "Son manteau", "Le prince la fait essayer à tout le royaume."],
    ["m", "Quel animal construit des barrages sur les rivières ?", "Le castor", "La loutre", "Le hérisson", "Le blaireau", "Ses grandes dents orange poussent toute sa vie."],
    ["m", "Où vivent les abeilles d'un apiculteur ?", "Dans une ruche", "Dans un terrier", "Dans une niche", "Dans un clapier", "Le clapier est pour les lapins, la niche pour le chien."],
    ["m", "Combien de pattes a une fourmi ?", "Six", "Huit", "Quatre", "Dix", "Comme tous les insectes."],
    ["m", "Avec quoi le petit cochon le plus malin construit-il sa maison ?", "Des briques", "De la paille", "Du bois", "Du sable", "Le loup a beau souffler, elle ne bouge pas."],
    ["m", "Comment s'appelle le petit de la biche ?", "Le faon", "Le chevreau", "Le marcassin", "Le poulain", "On écrit « faon », mais on prononce « fan »."],
    ["m", "Combien y a-t-il de minutes dans deux heures ?", "120", "100", "60", "200", "Une heure dure 60 minutes, donc deux fois 60."],
    ["c", "Comment s'appelle le petit du sanglier ?", "Le marcassin", "Le faon", "Le levraut", "Le porcelet", "Il porte des rayures pour se cacher dans les herbes."],
    ["c", "Qui a écrit la fable « Le Corbeau et le Renard » en français ?", "Jean de La Fontaine", "Charles Perrault", "Jacob Grimm", "Hans Christian Andersen", "Il s'est inspiré des fables d'Ésope, un auteur grec."],
    ["c", "Quel dinosaure avait trois cornes sur la tête ?", "Le tricératops", "Le diplodocus", "Le stégosaure", "Le vélociraptor", "Son nom veut dire « face à trois cornes », en grec."],
    ["c", "Comment appelle-t-on une figure à six côtés ?", "Un hexagone", "Un pentagone", "Un octogone", "Un losange", "On surnomme la France « l'Hexagone », à cause de sa forme."],
    ["c", "Dans le conte de Perrault, combien de temps dort la Belle au bois dormant ?", "Cent ans", "Un an", "Sept ans", "Mille ans", "Et elle se réveille sans avoir mal au dos."],
    ["c", "Comment s'appelle la femelle du sanglier ?", "La laie", "La truie", "La hase", "La biche", "La hase est la femelle du lièvre, la truie celle du porc."]
  ],
  vraifaux: [
    ["f", "La baleine est un mammifère.", true, "Elle respire à la surface et allaite son petit."],
    ["f", "Un carré a cinq côtés.", false, "Il en a quatre, tous de la même longueur."],
    ["f", "Le nez de Pinocchio s'allonge quand il ment.", true, "Ce pantin de bois est né sous la plume de l'Italien Carlo Collodi."],
    ["m", "Le cri du cochon s'appelle le hennissement.", false, "Le cochon grogne ; c'est le cheval qui hennit."],
    ["m", "La Terre tourne autour du Soleil.", true, "Elle met un an pour faire le tour."],
    ["m", "Une année bissextile compte 366 jours.", true, "Le jour en plus est le 29 février."],
    ["c", "Des hommes préhistoriques ont chassé des tyrannosaures.", false, "Le tyrannosaure avait disparu depuis plus de 60 millions d'années."],
    ["c", "Le kangourou est un marsupial.", true, "Son petit grandit dans une poche, sur le ventre de sa mère."],
    ["c", "Le requin est un mammifère.", false, "C'est un poisson, avec un squelette en cartilage."]
  ],
  estimation: [
    ["f", "Combien de doigts ont trois personnes, en ne comptant que les mains ?", 30, "doigts", 5, 100, "Dix doigts chacune, trois fois dix."],
    ["m", "Combien de jours durent juillet et août ensemble ?", 62, "jours", 20, 120, "31 jours chacun. Et ça passe toujours trop vite."],
    ["c", "Combien de secondes y a-t-il dans dix minutes ?", 600, "secondes", 60, 2000, "60 secondes par minute, dix fois."],
    ["c", "Combien de pattes ont ensemble cinq araignées et cinq fourmis ?", 70, "pattes", 10, 150, "5 × 8 pour les araignées, 5 × 6 pour les fourmis : 40 + 30."]
  ],
  ordre: [
    ["f", "Range ces repas dans l'ordre de la journée", ["Le petit déjeuner", "Le déjeuner", "Le goûter", "Le dîner"], "À la plage, le goûter peut commencer beaucoup plus tôt."],
    ["m", "Remets la vie du papillon dans l'ordre", ["L'œuf", "La chenille", "La chrysalide", "Le papillon"], "Dans la chrysalide, tout son corps se transforme."],
    ["c", "Range du plus petit au plus grand", ["Trois dizaines", "Une demi-centaine", "Cinq douzaines", "Sept dizaines"], "30, 50, 60 et 70."],
    ["c", "Range du plus petit au plus grand", ["Un quart", "Un tiers", "Un demi", "Trois quarts"], "Coupe un gâteau : en trois, les parts sont plus grosses qu'en quatre."]
  ],
  intrus: [
    ["f", "Lequel ne pousse pas sur un arbre ?", "La carotte", "La cerise", "La pomme", "La poire", "La carotte est une racine : elle pousse sous la terre."],
    ["f", "Lequel de ces animaux ne vole pas ?", "Le cochon", "L'hirondelle", "La coccinelle", "La mouette", "Quand les cochons voleront, on fera une autre question."],
    ["m", "Lequel n'est pas un bébé animal ?", "La jument", "Le poulain", "L'agneau", "Le chiot", "La jument est la maman du poulain."],
    ["m", "Lequel de ces nombres n'est pas pair ?", "17", "8", "24", "36", "On ne peut pas partager 17 billes en deux tas égaux."],
    ["c", "Lequel de ces animaux n'était pas un dinosaure ?", "Le mammouth", "Le diplodocus", "Le stégosaure", "Le tyrannosaure", "Le mammouth était un mammifère, cousin de l'éléphant."]
  ]
};
