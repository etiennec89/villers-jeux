/* Les Mariés : 120 questions originales, tendres et jamais indiscrètes.
   Elles valent pour n'importe quel duo de la soirée : aucune n'affirme quoi que ce soit sur de vraies personnes.
   Trous : {s} la vedette dont on parle, {a} et {b} les deux vedettes. « de {s} » et « que {s} » s'élident tout seuls.
   Règles d'écriture : ne rien accorder avec une personne (« en premier », pas « le premier ») ; rien sur le physique, l'argent, la
   santé, la famille à venir ou l'intimité ; chaque texte doit aussi se lire dans l'album : « c'est X qui … », « … : réponse ».
   DUO = pour tout le monde ; COUPLE = seulement si l'option « Le duo : un couple » est choisie. */

/* « Qui de vous deux… ? » : les vedettes désignent l'une des deux */
const DEUX_DUO = [
  "chante le plus fort sous la douche", "perd ses clés le plus souvent", "rit en premier à ses propres blagues", "arrive en retard aux rendez-vous",
  "raconte le mieux les histoires", "se trompe de chemin même avec un GPS", "emporte trois valises pour un week-end", "danse sans se soucier du rythme",
  "pique des frites dans l’assiette des autres", "connaît par cœur les génériques de dessins animés", "répond aux messages le lendemain", "a besoin d’un mouchoir devant un film de Noël",
  "triche un tout petit peu aux jeux de société", "entre dans l’eau froide sans hésiter", "parle aux mouettes", "s’endort pendant le film, puis demande la fin",
  "prend les meilleures photos", "mange le dernier biscuit sans rien dire", "lit la notice avant de monter un meuble", "dit « j’arrive » en étant encore en pyjama",
  "ramasse trop de coquillages sur la plage", "survivrait le plus longtemps sur une île déserte", "ferait le meilleur discours improvisé", "garde tout, « au cas où »",
  "met de la musique dès le réveil", "se lève en premier le dimanche", "commande toujours la même chose au restaurant", "goûte dans le plat avant tout le monde",
  "adopterait tous les chiens de la digue", "a toujours un en-cas caché dans son sac", "gagnerait une course de voitures à pédales", "retient tous les anniversaires",
  "rapporte le plus de sable à la maison", "négocie le mieux à la brocante", "invente des mots pour gagner au jeu de lettres", "oublie où la voiture est garée",
  "connaît le prénom de tous les commerçants", "se lance dans une langue étrangère avec trois mots de vocabulaire", "garde son calme quand le vent emporte le parasol", "construirait le plus beau château de sable"
];
const DEUX_COUPLE = [
  "a proposé le premier rendez-vous", "garde toute la couette pour soi", "choisit le film et s’endort avant le générique", "range le lave-vaisselle « de la bonne façon »",
  "a conquis toute la belle-famille en un seul repas", "décide en secret du menu de la semaine", "annonce « on part dans cinq minutes » une demi-heure à l’avance", "laisse toutes les lumières allumées",
  "s’occupe le mieux des plantes", "commente tout le film à voix haute", "aurait le fou rire en plein discours officiel", "prépare les vacances six mois à l’avance",
  "imite l’autre à la perfection", "retrouve toujours ce que l’autre cherche", "prépare le meilleur petit déjeuner au lit", "a toujours froid et réclame un plaid",
  "fait la paix en premier après une petite bouderie", "garde les tickets de cinéma et les petits mots", "occupe le plus de place dans l’armoire", "ouvre la danse pendant que l’autre cherche ses chaussures",
  "chante en voiture, vitres ouvertes", "raconte le mieux l’histoire de la rencontre", "envoie le plus de cœurs par message", "goûterait tous les gâteaux avant d’en choisir un"
];

/* choix multiples sur une vedette : elle répond pour elle, l'autre doit deviner */
const CHOIX_DUO = [
  ["le petit déjeuner parfait de {s}", "Des tartines de confiture", "Un croissant encore tiède", "Du salé, avec des œufs", "Un café et rien d’autre"],
  ["la glace que {s} choisit sur la digue", "Vanille, valeur sûre", "Chocolat, toujours", "Un sorbet aux fruits", "Le parfum le plus bizarre"],
  ["l’excuse préférée de {s} en cas de retard", "« Je cherchais mes clés »", "« Il y avait du monde »", "« J’étais déjà en route »", "Aucune : un grand sourire"],
  ["le super-pouvoir que {s} choisirait", "Voler", "Devenir invisible", "Arrêter le temps", "Parler aux animaux"],
  ["la première chose que {s} fait en arrivant à la plage", "Courir dans l’eau", "Dérouler sa serviette", "Chercher des coquillages", "Demander l’heure du goûter"],
  ["la place préférée de {s} en voiture", "Au volant", "Copilote, pour la musique", "À l’arrière, pour dormir", "Près des biscuits"],
  ["le rôle de {s} pendant un déménagement", "Porter le canapé", "Diriger les opérations", "Étiqueter chaque carton", "Commander les pizzas"],
  ["l’animal qui a le même caractère que {s}", "Un chat indépendant", "Un chien enthousiaste", "Une mouette bavarde", "Un crabe malicieux"],
  ["la réaction de {s} devant une araignée", "Un cri, puis la fuite", "Un verre et une feuille", "Lui donner un prénom", "Appeler du renfort"],
  ["la soirée idéale de {s}", "Un dîner entre amis", "Un film sous un plaid", "Danser jusqu’au matin", "Un jeu de société acharné"],
  ["le talent caché que {s} aimerait avoir", "Jouer du piano", "Danser le tango", "Faire de la magie", "Cuisiner comme un chef"],
  ["le plat que {s} pourrait manger tous les jours", "Des pâtes", "Du fromage", "Des crêpes", "Des moules-frites"],
  ["la saison préférée de {s}", "Le printemps", "L’été", "L’automne", "L’hiver"],
  ["la réaction de {s} après une défaite aux cartes", "Un calme royal", "Une revanche immédiate", "Une enquête sur les tricheurs", "Un grand éclat de rire"],
  ["le moyen de transport rêvé de {s}", "Un voilier", "Une montgolfière", "Un vieux cabriolet", "Un vélo avec un panier"],
  ["ce que {s} commande en terrasse", "Un café serré", "Un chocolat chaud", "Un jus de pomme du coin", "Une grande carafe d’eau"],
  ["le numéro de {s} dans un cirque", "Le trapèze", "Le nez rouge", "Le dressage de puces", "La barbe à papa"],
  ["la chanson que {s} lance au karaoké", "Un slow très sérieux", "Un tube des années 80", "Un chant de marins", "Un générique de dessin animé"],
  ["la cachette de {s} à cache-cache", "Un rideau, pieds visibles", "Sous la table", "Au fond d’un placard", "Mystère depuis deux heures"],
  ["le souvenir que {s} rapporte de vacances", "Un aimant pour le frigo", "Un bocal de sable", "Cinq cents photos", "Une spécialité à manger"]
];
const CHOIX_COUPLE = [
  ["la tâche de la maison que {s} préfère", "Faire la cuisine", "La vaisselle en musique", "Plier le linge", "Superviser du canapé"],
  ["le rendez-vous idéal de {s}", "Un pique-nique face à la mer", "Un petit restaurant", "Un musée, puis un goûter", "Une balade sans plan"],
  ["la première danse rêvée de {s}", "Une valse", "Un rock endiablé", "Un slow presque immobile", "Une chorégraphie secrète"],
  ["le voyage de noces rêvé de {s}", "Une île au soleil", "La route, sans programme", "Une cabane à la montagne", "Un tour des fromages"],
  ["le moment préféré de {s} dans un mariage", "La cérémonie", "Les discours", "Le buffet", "La piste de danse"],
  ["le gâteau de mariage rêvé de {s}", "Une pièce montée", "Un mur de macarons", "Un fraisier géant", "Une tour de fromages"],
  ["ce que {s} fait quand l’autre cuisine", "Goûter toutes les cinq minutes", "Donner des conseils", "Mettre la table", "Disparaître discrètement"],
  ["le petit mot que {s} laisserait sur le frigo", "« Bonne journée ! »", "« Plus de lait »", "Un dessin", "Un rébus incompréhensible"],
  ["le cadeau qui fait fondre {s}", "Des fleurs", "Un livre bien choisi", "Une surprise faite main", "Un départ improvisé"],
  ["le dimanche parfait de {s}", "Une grasse matinée", "Le marché, puis à table", "Une longue randonnée", "Rien, mais avec sérieux"],
  ["la première phrase de {s} au réveil", "« Bonjour ! », en chantant", "« Quelle heure est-il ? »", "« Café… »", "Rien avant dix heures"],
  ["le surnom que {s} accepterait en public", "Mon canard", "Mon trésor", "Mon petit chou", "Aucun, jamais"],
  ["ce que {s} regarde en premier dans un logement", "La cuisine", "La vue", "La place pour les livres", "Le coin du canapé"],
  ["la méthode de {s} pour choisir un film", "Trois bandes-annonces", "Au hasard", "Une liste bien tenue", "Laisser choisir, puis râler"]
];

/* réponse libre : les deux écrivent, le public juge si c'est la même chose */
const LIBRE_DUO = [
  "la qualité numéro un de {s}", "le mot que {s} dit beaucoup trop souvent", "la chanson qui fait danser {s} à coup sûr", "le plat que {s} réussit le mieux",
  "l’objet que {s} perd tout le temps", "la ville où {s} aimerait vivre pendant un an", "le dessert auquel {s} ne résiste jamais", "le film que {s} connaît par cœur",
  "le sujet dont {s} peut parler pendant des heures", "le jeu où {s} gagne presque toujours", "l’animal que {s} serait dans une autre vie", "l’endroit du plus grand fou rire de {a} et {b}",
  "l’aliment que {s} refuse de partager", "le mot qui résume le mieux {a} et {b}", "l’instrument que {s} jouerait dans un orchestre"
];
const LIBRE_COUPLE = [
  "le lieu de la toute première rencontre", "le menu du premier repas partagé", "la destination du premier voyage à deux", "la chanson de {a} et {b}",
  "le petit geste de {s} qui fait toujours plaisir", "le dernier film regardé à deux", "l’habitude de {s} qui fait toujours sourire"
];

const faire = (genre, prefixe, l, couple) => l.map((x, i) => ({ id: prefixe + (i + 1), genre, couple, texte: Array.isArray(x) ? x[0] : x, ...(Array.isArray(x) ? { choix: x.slice(1) } : {}) }));
export const QUESTIONS = [...faire("deux", "dd", DEUX_DUO, false), ...faire("deux", "dc", DEUX_COUPLE, true), ...faire("choix", "cd", CHOIX_DUO, false), ...faire("choix", "cc", CHOIX_COUPLE, true), ...faire("libre", "ld", LIBRE_DUO, false), ...faire("libre", "lc", LIBRE_COUPLE, true)];
export const GENRES = { deux: { nom: "Qui de vous deux ?", icone: "👉" }, choix: { nom: "Le test de l’autre", icone: "🔍" }, libre: { nom: "Mot pour mot", icone: "✍️" } };
