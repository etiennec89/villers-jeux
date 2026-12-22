export default {
  id: "histoire", nom: "Histoire", icone: "🏰",
  choix: [
    ["f", "En quelle année la Bastille a-t-elle été prise ?", "1789", "1715", "1815", "1848", "Le 14 juillet 1789, les Parisiens y cherchaient surtout de la poudre pour leurs fusils."],
    ["f", "Quel roi de France était surnommé le Roi-Soleil ?", "Louis XIV", "Louis XVI", "François Ier", "Henri IV", "Louis XIV avait choisi le soleil comme emblème et fait agrandir Versailles."],
    ["f", "Quel peuple a construit les pyramides de Gizeh ?", "Les Égyptiens", "Les Romains", "Les Grecs", "Les Aztèques", "Elles ont environ 4 500 ans et servaient de tombeaux aux pharaons."],
    ["f", "Qui a été sacré empereur des Français en 1804 ?", "Napoléon Ier", "Louis XVIII", "Charlemagne", "Napoléon III", "La cérémonie a eu lieu à Notre-Dame de Paris, le 2 décembre 1804."],
    ["f", "Quelle héroïne a aidé à libérer Orléans en 1429 ?", "Jeanne d'Arc", "Aliénor d'Aquitaine", "Catherine de Médicis", "Jeanne Hachette", "C'est de là que vient son surnom, la Pucelle d'Orléans."],
    ["f", "Quel navigateur a traversé l'Atlantique en 1492 ?", "Christophe Colomb", "Vasco de Gama", "Magellan", "Jacques Cartier", "Il cherchait une route vers l'Asie et a touché terre aux Bahamas."],
    ["f", "Quelle ville romaine a été ensevelie par le Vésuve en 79 ?", "Pompéi", "Carthage", "Ravenne", "Syracuse", "Les cendres ont conservé les rues, les fresques et même des pains dans les fours."],
    ["m", "Quel roi a signé l'édit de Nantes en 1598 ?", "Henri IV", "Louis XIII", "Henri III", "François Ier", "Cet édit accordait des droits aux protestants et apaisait les guerres de Religion."],
    ["m", "Quelle défaite a mis fin au règne de Napoléon en 1815 ?", "Waterloo", "Austerlitz", "Iéna", "Wagram", "Waterloo est en Belgique ; les trois autres batailles sont des victoires."],
    ["m", "Quel ministre a porté l'abolition de la peine de mort en 1981 ?", "Robert Badinter", "Simone Veil", "Gaston Defferre", "Jack Lang", "Avocat devenu garde des Sceaux, il a défendu la loi devant l'Assemblée."],
    ["m", "Qui a développé l'imprimerie à caractères mobiles en Europe vers 1450 ?", "Gutenberg", "Galilée", "Denis Papin", "Copernic", "Son livre le plus célèbre est une Bible imprimée à Mayence."],
    ["m", "Quel traité a été signé dans la galerie des Glaces en 1919 ?", "Le traité de Versailles", "Le traité de Rome", "Le traité de Verdun", "Le traité de Maastricht", "Il a réglé la paix avec l'Allemagne après la Première Guerre mondiale."],
    ["m", "Dans quelle ville la plupart des rois de France ont-ils été sacrés ?", "Reims", "Paris", "Chartres", "Tours", "La tradition rappelle le baptême de Clovis, célébré à Reims."],
    ["m", "Quel chef gaulois s'est rendu à César après le siège d'Alésia ?", "Vercingétorix", "Ambiorix", "Clovis", "Dumnorix", "Il avait réuni de nombreux peuples gaulois en 52 avant notre ère."],
    ["c", "Quelle dynastie régnait en France juste avant les Capétiens ?", "Les Carolingiens", "Les Mérovingiens", "Les Valois", "Les Bourbons", "Hugues Capet leur succède en 987. Leur nom vient de Carolus, Charles en latin."],
    ["c", "Quelle ordonnance de 1539 impose le français dans les actes de justice ?", "Villers-Cotterêts", "Blois", "Moulins", "Orléans", "Signée par François Ier. Un Villers, mais pas celui de la plage !"],
    ["c", "Quelle femme a régné comme pharaon et lancé une expédition vers Pount ?", "Hatchepsout", "Cléopâtre", "Néfertiti", "Néfertari", "Son grand temple de Deir el-Bahari raconte ce voyage en images."],
    ["c", "Qui dirigeait au départ l'expédition du premier tour du monde (1519-1522) ?", "Magellan", "Vasco de Gama", "James Cook", "Francis Drake", "Tué aux Philippines, il n'a pas fini le voyage : Elcano a ramené le navire."],
    ["c", "Quel ministre de Louis XIV a développé la marine et les manufactures ?", "Colbert", "Mazarin", "Turgot", "Necker", "Colbert voulait que la France exporte plus qu'elle n'importe."],
    ["c", "Selon la tradition, de quelle cité venaient les fondateurs de Carthage ?", "Tyr", "Athènes", "Corinthe", "Alexandrie", "La légende attribue la fondation à la reine Didon, venue de Phénicie."]
  ],
  vraifaux: [
    ["f", "Charlemagne a été couronné empereur en l'an 800.", true, "Le pape l'a couronné à Rome, le jour de Noël."],
    ["f", "La Première Guerre mondiale a commencé en 1939.", false, "Elle a commencé en 1914 ; 1939 est le début de la Seconde."],
    ["f", "Cléopâtre était reine de Grèce.", false, "Elle régnait sur l'Égypte, dans une dynastie d'origine macédonienne."],
    ["m", "Les Françaises ont voté pour la première fois en 1945.", true, "Le droit leur a été accordé en 1944 ; elles votent aux municipales d'avril 1945."],
    ["m", "La tour Eiffel a été construite pour l'Exposition universelle de 1889.", true, "Elle devait être démontée au bout de vingt ans : la radio l'a sauvée."],
    ["m", "La guerre de Cent Ans a duré exactement cent ans.", false, "On la compte de 1337 à 1453 : 116 ans, avec de longues trêves."],
    ["c", "Des Vikings ont atteint l'Amérique avant Christophe Colomb.", true, "On a retrouvé leur campement à L'Anse aux Meadows, sur l'île de Terre-Neuve."],
    ["c", "Marie-Antoinette est née à Versailles.", false, "Elle est née à Vienne, fille de l'impératrice Marie-Thérèse d'Autriche."],
    ["c", "L'Empire romain d'Occident est tombé avant celui d'Orient.", true, "476 pour l'Occident, 1453 pour l'Orient : près de mille ans d'écart."]
  ],
  estimation: [
    ["f", "En quelle année un humain a-t-il marché sur la Lune pour la première fois ?", 1969, "", 1900, 2000, "Neil Armstrong y pose le pied en juillet 1969, lors de la mission Apollo 11."],
    ["m", "En quelle année les États-Unis ont-ils déclaré leur indépendance ?", 1776, "", 1600, 1900, "La Déclaration d'indépendance est adoptée le 4 juillet 1776."],
    ["c", "Pendant combien d'années Louis XIV a-t-il été roi ?", 72, "ans", 10, 100, "De 1643 à 1715 : il est devenu roi avant ses cinq ans."],
    ["c", "En quelle année les Ottomans ont-ils pris Constantinople ?", 1453, "", 1000, 1700, "La prise de la ville par Mehmed II marque la fin de l'Empire byzantin."]
  ],
  ordre: [
    ["f", "Range ces périodes de la plus ancienne à la plus récente", ["L'Antiquité", "Le Moyen Âge", "La Renaissance", "La Révolution française"], "Le Moyen Âge dure à lui seul environ mille ans."],
    ["m", "Range ces rois du plus ancien au plus récent", ["Saint Louis", "François Ier", "Henri IV", "Louis XIV"], "XIIIe, XVIe, fin du XVIe et XVIIe siècle."],
    ["c", "Range ces batailles de la plus ancienne à la plus récente", ["Hastings", "Azincourt", "Marignan", "Austerlitz"], "1066, 1415, 1515 et 1805."],
    ["c", "Range ces inventions de la plus ancienne à la plus récente", ["L'imprimerie de Gutenberg", "La machine à vapeur de Watt", "Le téléphone de Bell", "Le cinématographe Lumière"], "Vers 1450, vers 1770, 1876 et 1895."]
  ],
  intrus: [
    ["f", "Lequel n'a jamais été roi de France ?", "Jules César", "Louis XIII", "Henri II", "Charles X", "Jules César était romain, et il n'a jamais été roi… ni même empereur."],
    ["f", "Lequel n'était pas un pharaon ?", "Hannibal", "Toutânkhamon", "Ramsès II", "Khéops", "Hannibal était un général de Carthage, célèbre pour ses éléphants dans les Alpes."],
    ["m", "Lequel n'a pas été président de la Ve République ?", "Vincent Auriol", "Georges Pompidou", "Valéry Giscard d'Estaing", "François Mitterrand", "Vincent Auriol a présidé la IVe République, de 1947 à 1954."],
    ["m", "Laquelle de ces batailles n'est pas une victoire de Napoléon ?", "Trafalgar", "Austerlitz", "Iéna", "Friedland", "À Trafalgar, en 1805, l'amiral Nelson bat la flotte franco-espagnole."],
    ["c", "Lequel ne fait pas partie des Sept Merveilles du monde antique ?", "Le Colisée de Rome", "Le colosse de Rhodes", "Le phare d'Alexandrie", "Les jardins de Babylone", "La liste a été dressée par des Grecs, bien avant la construction du Colisée."]
  ]
};
