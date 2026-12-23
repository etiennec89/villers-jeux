// Banque de 40 énigmes de la chasse au trésor. Textes originaux ; elles ne décrivent que ce que l'on voit dans la ville 3D,
// sauf quatre faits sûrs : le méridien de Greenwich passe à Villers, les Vaches Noires livrent des fossiles, l'église porte le nom
// de saint Martin, le Paléospace parle de dinosaures.
//   { id, nom (la solution), x, z (où chercher), zone, enigme, indices: [léger, net] }
import { lieuDe, BATIMENTS, OBJETS, ROSACE, TENNIS, DINO, VACHES, DIGUE, SCENE_PLAGE, bord, sDe } from "./plan.js";

const L = (id, dx = 0, dz = 0) => { const l = lieuDe(id); return [l.x + dx, l.z + dz]; };
const B = (x, d) => { const p = bord(sDe(x), d); return [p.x, p.z]; };
const devantBat = (id, d = 1.7) => { const b = BATIMENTS.find((q) => q.id === id && q.fixe); return [b.x + Math.sin(b.ry) * (b.p / 2 + d), b.z + Math.cos(b.ry) * (b.p / 2 + d)]; };
const S = (s, d) => { const p = bord(s, d); return [p.x, p.z]; };
const O = (id, dx = 0, dz = 0, n = 0) => { const o = OBJETS.filter((q) => q.id === id)[n]; return [o.x + dx, o.z + dz]; };

const E = [
  // ---- la place de l'Église
  ["cloche", "Le grand portail de l'église", "place", L("eglise"), "Je suis de bois sous une dentelle de pierre. On me pousse à deux, et là-haut ma voisine de bronze prévient toute la ville.", "Cherche la plus haute tour de la ville.", "Les deux battants sont au pied du clocher, rue de l'Église."],
  ["chien", "Le chien de la place", "place", O("chien", 1.1, 0.4), "Je garde la place sans jamais aboyer, et je n'ai pas bougé d'une patte depuis ce matin.", "Je suis roux, tout près du clocher.", "Il attend au coin du parvis, côté marché."],
  ["croissant", "La boulangerie", "place", devantBat("boulangerie"), "Lune du matin, on me trempe dans le café. Juste à côté du café, d'ailleurs, on me sort du four.", "Suis l'odeur du beurre, derrière l'église.", "C'est la boulangerie, rue du Général de Gaulle, entre le café et le fleuriste."],
  ["bouquet", "Le fleuriste de la place", "place", devantBat("fleuriste"), "Chez moi, tout le monde prend l'eau et personne ne se plaint. On m'achète quand on a oublié une date.", "Une vitrine pleine de couleurs, rue du Général de Gaulle.", "C'est la boutique voisine de la boulangerie."],
  ["halle", "Le marché couvert", "place", L("marche"), "J'ai un grand toit et pas de murs. Les poireaux y entrent sans frapper.", "Des poutres de bois, un toit rouge.", "Au sud de l'église, on lit mon nom sur le fronton."],
  ["lettres", "La boîte aux lettres", "place", O("boite_lettres", 1.2, 0.6), "Je mange du papier toute la journée et je n'ai jamais rien lu.", "Je suis jaune et j'ai une grande bouche.", "Rue du Général de Gaulle, tout près du café."],
  ["chevet", "Derrière l'église", "place", [21.5, 0], "Tout le monde photographie mon visage. Toi, viens plutôt voir ma nuque.", "Fais le tour du plus grand bâtiment de la place.", "Du côté opposé au portail, là où les murs s'arrondissent."],
  ["livre", "La librairie", "place", L("librairie"), "J'ai mille dos et je n'ai mal nulle part. On m'ouvre pour voyager sans quitter son transat.", "Une boutique au nord de l'église.", "Cherche la vitrine de la librairie, rue de l'Armistice, près du kiosque."],
  ["pinceau", "L'atelier de l'artiste", "place", L("atelier"), "Ici, on a le droit de faire des taches, et même de les signer.", "Une villa qui sent la peinture, un peu plus haut que l'église.", "L'atelier est au nord-ouest de l'église, pas loin du kiosque."],
  ["velo", "Le vélo de la place", "place", O("velo", 1, 0.8), "J'ai deux roues, une sonnette et un propriétaire qui a disparu au café.", "Pas de moteur, juste des mollets.", "Je suis garé derrière l'église, côté rue du Général de Gaulle."],
  ["fanfare", "Le kiosque à musique", "place", L("kiosque"), "J'ai un chapeau, des colonnes et pas de portes. Quand on me remplit de cuivres, toute la place tape du pied.", "Il lui faut un orchestre.", "Juste au nord de l'église."],
  ["fleches", "Le poteau indicateur de l'église", "place", O("panneau_direction", -1.2, 1.4, 0), "Je montre le chemin à tout le monde et je n'y vais jamais.", "J'ai plusieurs bras et aucune main.", "Au coin du parvis de l'église, près du chien."],
  // ---- le centre
  ["moteur", "Le garage", "centre", L("garage"), "Des piles de pneus, un damier, deux portes grandes ouvertes : ici, on ne vient pas pour marcher.", "Vroum.", "Au sud-est de l'église, rue du Général de Gaulle, un fronton rouge avec mon nom."],
  ["echarpe", "La mairie", "centre", L("mairie"), "On y dit oui devant une écharpe à trois couleurs, et on y demande aussi des poubelles.", "Bleu, blanc, rouge.", "Rue du Général de Gaulle, en descendant vers la mer."],
  ["chevaux", "Le manège", "centre", L("manege"), "Mes chevaux galopent toute la journée et n'arrivent jamais.", "Ça tourne et c'est rayé de rouge.", "Rue du Maréchal Leclerc, juste avant l'office de tourisme."],
  ["plans", "L'office de tourisme", "centre", L("office"), "Tu es perdu ? Moi, je vis de ceux qui le sont.", "On y distribue des plans de la ville.", "Place Jean Mermoz, en allant vers la mer."],
  ["verdure", "Le dinosaure de verdure", "centre", [DINO.x + 6.2, DINO.z + 6.6], "Je suis le seul monstre de la ville que l'on arrose et que l'on coiffe au sécateur.", "J'ai un long cou et des feuilles partout.", "Dans le jardin, devant l'office de tourisme."],
  ["rosace", "Le milieu de la rosace", "centre", [ROSACE.x, ROSACE.z], "Je suis une fleur que personne n'arrose. Les gens marchent sur mes huit pétales et les chiens s'y donnent rendez-vous.", "Baisse les yeux, je suis dessinée au sol.", "Place Jean Mermoz, devant le dinosaure de verdure."],
  ["billig", "La terrasse du Mermoz", "centre", L("creperie"), "Je naquis ronde sur une plaque noire. On me plie en quatre pour me consoler.", "Beurre-sucre, ou complète ?", "Au Mermoz, le grand immeuble blanc aux volets verts qui regarde la mer."],
  // ---- la digue
  ["dome", "Le casino", "digue", L("casino"), "Sous ma coupole verte, le hasard a mis son nœud papillon.", "Faites vos jeux.", "Un grand palais blanc, place du Lieutenant Fanneau."],
  ["cochonnet", "Le boulodrome", "digue", L("boulodrome"), "On s'y dispute au millimètre pour un tout petit rond en bois.", "Tu tires ou tu pointes ?", "Du sable bien ratissé, tout près du casino."],
  ["meridien", "Le belvédère du méridien", "digue", L("meridien"), "Ici, tu peux avoir un pied à l'est et un pied à l'ouest sans faire le grand écart.", "La ligne zéro passe par là, tout droit venue de Greenwich.", "Un globe bleu au bout de la digue, à l'est du casino."],
  ["durenne", "La villa Durenne", "digue", L("durenne"), "Grande dame de la digue, j'ai une tourelle pointue et je regarde passer les siècles et les gaufres.", "Une villa plus noble que les autres, face à la mer.", "Sur la digue, avant le casino quand on vient des jardins."],
  ["glace", "Le marchand de glaces des jardins", "digue", B(44, -5.6), "Plus il fait chaud, plus il y a la queue, et moins j'ai le temps de fondre.", "Deux boules, ou trois ?", "Sur la digue, devant la place Jean Mermoz."],
  ["sorbet", "Le marchand de glaces du casino", "digue", B(330, -5.6), "Je roule sans moteur, je chante sans voix, et j'habille les pulls en vanille.", "Un chariot rayé sur la digue.", "Sur la promenade, juste devant le casino."],
  ["ouest", "Le bout ouest de la digue", "digue", S(DIGUE.s0 + 6, -6), "Ici finit la promenade, et les falaises commencent à se montrer. Demi-tour, ou grandes bottes ?", "Marche avec la mer à ta droite.", "Au bout de la bande de brique, du côté des voiliers."],
  // ---- la plage
  ["cabines", "La rangée de cabines", "plage", B(115, 5.6), "Nous sommes une famille de petites maisons bavardes : bleue, jaune, rouge, verte, rose. On se déshabille chez nous sans nous connaître.", "Chacune a son pignon et ses rayures.", "Au pied de la digue, entre les châteaux de sable et le filet de volley."],
  ["chateau", "Les châteaux de sable", "plage", L("chateaux"), "J'ai des tours et des douves, et pourtant ma reine s'appelle la marée.", "Le maçon a un seau et une pelle.", "Sur le sable, un peu à l'est de la place Jean Mermoz."],
  ["filet", "Le filet de volley", "plage", S(SCENE_PLAGE.volley, 15.5), "J'ai plein de trous et pourtant je sers à arrêter les choses.", "Trois touches, et par-dessus.", "Sur le sable, au bout de l'avenue de la République."],
  ["voiles", "Les petits voiliers sur le sable", "plage", B(-478, 14), "Une petite flotte à sec, qui rêve du large en se dorant la coque.", "Ce sont des bateaux à voile, pour les enfants.", "Sur le sable, à l'ouest, devant le centre nautique."],
  ["estrade", "L'estrade de la plage", "plage", L("ponton"), "On y monte pour se bousculer et on en redescend plein de sable.", "Des fanions, deux parasols jaunes.", "Sur le sable, à l'ouest de la place Jean Mermoz."],
  ["barque", "La barque de l'ouest", "plage", B(-84, 15.6), "J'ai un nez, un ventre, et pas de jambes. Quand la mer me laisse tomber, je dors sur le côté.", "Je sens le goudron et le maquereau.", "Sur le sable, à l'ouest de l'estrade, tout près de la digue."],
  ["epi", "L'épi de bois des jardins", "plage", S(sDe(62) + 2, 27), "Peigne géant planté dans le sable, je coiffe les vagues à marée haute.", "Ce sont des pieux alignés qui filent vers l'eau.", "L'épi qui part juste devant la place Jean Mermoz."],
  // ---- les bouts du monde
  ["fossile", "L'ammonite géante des Vaches Noires", "falaises", O("ammonite", 2, -1.4), "Je suis roulée comme un croissant et bien plus vieille que ta grand-mère. Le jour où la mer m'a oubliée, il n'y avait personne pour me chercher.", "Va voir où la falaise tombe en morceaux.", "Une énorme spirale, au pied des Vaches Noires."],
  ["vaches", "Les Vaches Noires", "falaises", L("falaises"), "Troupeau immobile au bord de l'eau, nous n'avons jamais donné une goutte de lait.", "Rien à voir avec les prés, tout à voir avec les rochers.", "Au pied des falaises sombres, tout à l'ouest de la plage."],
  ["banc", "Le banc du sentier des hauteurs", "falaises", L("belvedere"), "On monte longtemps pour s'asseoir sur moi, et personne ne regarde ce que je suis : on regarde derrière.", "Prends le sentier de l'ouest.", "Au-dessus de la plage, entre la rue Alfred Feine et les Vaches Noires."],
  ["dino", "Le grand dinosaure fleuri", "marais", O("dinosaure", 9.5, 1, 1), "Je mesure une maison, je porte des fleurs, et mon petit ne me quitte pas.", "Mon espèce a disparu, pas moi.", "Tout à l'est, à côté d'un musée."],
  ["musee", "Le Paléospace", "marais", L("paleospace"), "J'héberge de très vieux locataires qui ont perdu la peau mais gardé les os.", "C'est un musée, au bord du marais.", "Tout à l'est de la ville, près du grand dinosaure."],
  ["tennis", "Le court de tennis", "est", [TENNIS.x + 10.6, TENNIS.z + 9.5], "Chez moi, l'amour vaut zéro et l'on crie quand on sert.", "Une petite balle jaune, un filet, des lignes blanches.", "Le court en terre battue, dans la rue qui porte son nom."],
  ["gare", "La gare", "marais", L("gare"), "Tous ceux qui m'aiment sont en train de partir ou d'arriver.", "Quai, valise, sandwich.", "Tout au sud-est, avenue de la Brigade Piron."]
];
export const ENIGMES = E.map(([id, nom, zone, [x, z], enigme, ...indices]) => ({ id, nom, zone, x: +x.toFixed(1), z: +z.toFixed(1), enigme, indices }));
export const ENIGME = Object.fromEntries(ENIGMES.map((e) => [e.id, e]));
// repères utiles à l'éditeur : quelques bêtes qui bougent peu
export const TROUPEAU = VACHES.map((v) => [v.x, v.z]);
