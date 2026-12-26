# Journal des changements

Ce qui change pour les joueurs et pour ceux qui codent, du plus récent au plus ancien. Le détail est dans `git log`.

**Règle :** chaque commit qui change quelque chose de visible ajoute une ligne sous « En cours », dans la bonne rubrique, avec qui l'a fait. À la mise en ligne sur `main`, « En cours » prend la date du jour. Jamais d'information privée ici (dépôt public).

Rubriques : **Nouveau** · **Mieux** · **Corrigé** · **Technique** · **À savoir**

## 26/12/2026 : la vraie ville, quatre nouveaux jeux, menu en trois parties, pistes plus larges

### Nouveau
- **Sept nouveaux personnages** : Alice, Blandine, Juliette, Arnaud C., Solène, Thomas et Emeric, dans tous les jeux. Cela fait 41 amis, plus Calvin. *(Etienne, 24/12)*
- **Bouton « maison » sur les deux premiers téléphones connectés** : ils ramènent tout le monde au menu des jeux sans aller à l'ordinateur, avec une confirmation. Si l'un des deux part plus de deux minutes, le suivant prend le relais ; il retrouve son bouton en revenant. *(Etienne, 24/12)*
- **Retour à la balade** : un jeu ouvert depuis la Balade à Villers y ramène, à l'endroit exact où l'on était, sur la télé comme sur le téléphone. *(Etienne, 23/12)*
- **Balade : la vraie ville de Villers-sur-Mer**, à l'échelle 1. Les 2 300 vraies maisons (contour, hauteur, toit), les vraies rues avec leurs plaques, les jardins, haies et clôtures, le relief, les étangs du marais, la voie ferrée, la digue et ses descentes. Église, place, mairie, casino, office de tourisme, gare, Paléospace et falaises sont à leur vraie place. *(Etienne, 23/12)*
- **Balade, nouveaux lieux** : Le Mermoz et sa véranda, le dinosaure de verdure dans les jardins de l'office de tourisme, le 9 rue de Strasbourg, le court de la rue des Tennis, le centre nautique. *(Etienne, 23/12)*
- **Balade, le plan sur le téléphone** : « Le centre » ou « Toute la ville », avec le nom des rues ; on touche un lieu puis « Y aller ». *(Etienne, 23/12)*
- **Kart, « Le Grand Tour de Villers »** : la course dans la vraie ville, à sa vraie place : départ au 9 rue de Strasbourg, office de tourisme et son dinosaure, mairie, kiosque, église, raccourci vers le domaine du manoir, marais, rue des Tennis, casino, digue, arrivée sur la plage. 4 tours d'une minute, du lever au coucher du soleil. Le mariage avance à chaque tour : l'église, le cocktail, le dîner, la fête et son feu d'artifice. S'ouvre aussi depuis la Balade (9 rue de Strasbourg). L'ancien Tour de Villers reste en réserve (`kart/?tous=1`). *(Etienne, 23/12)*
- **Coup de feu au Mermoz** : la cuisine à plusieurs se passe maintenant au restaurant Le Mermoz : la salle et sa véranda face à la mer, la terrasse sous les stores vert et blanc, le ponton et le camion de la maison. *(Etienne, 23/12)*
- **Nouveau jeu, le tennis de la rue des Tennis** : le court à sa vraie place, entouré des vraies maisons. On vise avec le stick et on frappe quand l'anneau se referme sur la balle ; lobs, amortis, smashs. Seul contre un robot, en simple, en double, ou « roi du court » de 5 à 8. *(Etienne, 24/12)*
- **Nouveau jeu, la régate de Villers** : trois parcours de bouées devant la digue, écran partagé jusqu'à huit, vent, risées, turbo et seaux d'eau. *(Etienne, 24/12)*
- **Nouveau jeu, la pêche en Hobie Cat** : chacun son catamaran devant la vraie plage. On va sur un banc, on ferre quand le téléphone vibre, puis on mouline en gardant la ligne dans le vert. Le panier le plus lourd gagne. *(Etienne, 24/12)*
- **Nouveau jeu, la pêche au trémail** : à marée basse, chacun son filet. On tape pile quand le poisson se prend dedans, plusieurs fois pour un gros, et on laisse passer les petits, les crabes et le phoque qui troue les filets. Entre deux marées, le plus rapide à remonter son filet gagne un bonus. *(Etienne, 24/12)*

### Mieux
- **Menu en trois parties** : d'abord les gros jeux (Villers Kart et Balade à Villers), en grand ; puis le dossier « Mini-jeux » et le dossier « Bonus » (les jeux du mariage), qui s'ouvrent. Sur le téléphone, les mêmes trois titres ; toucher un jeu ouvre son dossier sur la télé. *(Etienne, 26/12)*
- **Kart : des pistes plus grandes et des karts plus petits**, sur les six circuits. Les routes sont 25 à 30 % plus larges, les karts 30 % plus petits, et la caméra plus haute laisse voir la route loin devant. Les seaux à objets suivent. *(Etienne, 26/12)*
- **La Villa Georges d'après les photos**, dans la balade et le kart : brique rayée rouge et jaune, tourelle ronde à toit d'ardoise, consoles blanches. Dans la balade, on visite son jardin : allée de gravier, mur blanc et platanes taillés, grand rosier rose, rosiers, pâquerettes. *(Etienne, 24/12)*
- **Kart, Grand Tour : le manoir est devenu l'ancien haras des photos** : grandes écuries à pignon et balcon, bâtiment au porche d'ardoise, manoir à colombages, longue grange, puits, cour de gravier rosé, prés à barrières brunes et allée de grands arbres. Le raccourci traverse la salle du dîner, avec ses poutres, ses lustres et ses tables. *(Etienne, 24/12)*
- **Menu** : des noms courts sur les 19 tuiles, lisibles de loin ; le nom entier s'affiche au-dessus. *(24/12)*
- **Chasse au trésor** : les 40 énigmes et les ammonites sont réécrites pour la vraie ville. *(Etienne, 23/12)*

### Corrigé
- **Lucarnes de la ville** : leurs vitres étaient restées blanches. *(24/12)*
- **Reprise d'une partie** : si la télé rechargeait la page deux fois de suite, la partie interrompue était perdue. *(23/12)*

### Technique
- `commun/plein-air/` : le socle des jeux de plein air. `villers/quartier.js` : un morceau de la vraie ville à poser dans n'importe quel jeu. *(24/12)*
- Les tests de navigateur marchent aussi avec Edge, sans installer Chrome. *(23/12)*
- Ville : données ouvertes de l'IGN (BD TOPO, cadastre, LiDAR HD, BD ORTHO) dans `villers/donnees.js`, refaites par `villers/outils/reel.mjs`. *(23/12)*
- Kart : un circuit peut suivre un vrai plan (`points`), choisir son nombre de tours (`tours`), finir ailleurs qu'au départ (`arrivee`), changer de lumière et de décor en course (`journee`, `tour`). Voir `kart/circuits/A-LIRE.md`. *(23/12)*

## 23/12/2026 : pétanque avec le bras, bouclier et BAM !, kart plus maniable

### Nouveau
- **Pétanque, lancer avec le bras** : le pouce posé sur l'écran, on tourne le téléphone pour viser et on balance le bras pour lancer, les yeux sur la télé. La boule part toute seule en fin d'élan : garder le téléphone bien en main ! Le jeu apprend l'élan habituel de chacun. *(Aurel, 23/12)*
- **Pétanque, trois façons de lancer** au choix sur chaque téléphone : Bras, Glisser (un coup sec du doigt vers le haut, sans regarder) ou Précis (le plan du terrain, comme avant). *(Aurel, 23/12)*
- **Les Jeux de la plage, épreuves « Au choix »** : on touche celles qu'on veut, dans l'ordre où on veut les jouer, sur la télé ou sur le téléphone du premier joueur. *(Aurel, 23/12)*
- **Bagarre, un bouton Bouclier** : on le garde appuyé, un grand parasol aux couleurs du joueur le protège et rétrécit en s'usant. Au clavier : Retour arrière (flèches) ou C (ZQSD). *(Aurel, 23/12)*
- **Bagarre, « BAM ! »** : un vrai coup sur une « éponge » (9 gouttes) fige l'image et l'expédie hors de l'écran. Seuls le bouclier et l'esquive en protègent. *(Aurel, 23/12)*

### Mieux
- **Kart, conduite** : direction plus calme, et dérapage qui épouse le virage. Plus besoin de contre-braquer pour ne pas partir à angle droit. *(Aurel, 23/12)*

### Corrigé
- **Salles d'attente** : le compte à rebours passait sous les réglages dans cinq jeux (Balade, pétanque, Imposteur, crêperie, menteurs). Il se pose maintenant toujours au-dessus, et les portraits rétrécissent quand la place manque. *(Aurel, 23/12)*

### Technique
- **Kit des salles** : une option peut accepter plusieurs valeurs (`plusieurs: true`) et n'apparaître que dans certains cas (`si`). Exemple dans `plage/jeu.js`. *(Aurel, 23/12)*
- **Tests** : `node accueil/salles.mjs` vérifie que rien ne se recouvre dans les salles d'attente ; `outils/tests-kart/conduite.mjs` mesure la maniabilité du kart. *(Aurel, 23/12)*

## 23/12/2026 : six circuits redessinés

### Nouveau
- **Kart, six circuits au lieu de treize**, redessinés un par un avec chacun son moment fort : Tour de Villers, Port d'Honfleur, Le Bocage, Station des neiges, Mont-Saint-Michel et Villers by night. *(Aurel, 23/12)*

### Mieux
- **Kart, la route** : plus étroite, avec un revêtement et des bordures qui changent en chemin, et un décor bien plus proche. *(Aurel, 23/12)*
- **Kart, choix du circuit** : six grandes images, avec le moment fort de chaque circuit. *(Aurel, 23/12)*
- **Lancer Villers Jeux** : la télé s'ouvre dans sa propre fenêtre Chrome, sur la carte graphique puissante du PC, sans rien régler. *(Aurel, 23/12)*

### Corrigé
- **Kart, le portique** de départ et d'arrivée : son texte se lit enfin, il était collé sur les côtés. *(Aurel, 23/12)*
- **Kart, la caméra** : quand on longe un mur, un store, une enseigne ou un talus de neige ne cache plus le kart. *(Aurel, 23/12)*

### Technique
- **Kart** : un fichier par circuit dans `kart/circuits/` (mode d'emploi : `A-LIRE.md`) ; les images du menu portent le nom du circuit. *(Aurel, 23/12)*

### À savoir
- **Kart, les anciens circuits** sont en réserve, pas supprimés : `kart/?tous=1` les montre tous. Pour en remettre un au menu, ajouter son nom à la liste `AU_MENU` dans `kart/tracks.js`. *(Aurel, 23/12)*

## 22/12/2026, dans la nuit : le kart dans Villers

### Nouveau
- **Kart, « Tour de Villers »** : 13e circuit, dans la ville (église, digue, casino, plage, Vaches Noires, marais), avec sa musique et un raccourci par le sable à marée basse. *(Aurel, 22/12)*

### Mieux
- **Kart, les décors** : manège, phare, belvédères, dinosaure et marché couvert sur Plage, Falaises et Haras ; les enseignes des tunnels se lisent enfin. *(Aurel, 22/12)*

### Corrigé
- **Kart** : si la carte graphique décroche, la course se met en pause et repart seule au lieu de continuer sur un écran blanc. *(Aurel, 22/12)*

## 22/12/2026, au soir : relecture de tous les jeux

### Mieux
- **Kart, la course** : peloton plus serré et plus de dépassements ; les vitesses s'appellent Brise, Bon vent, Grand vent et Tempête. *(Aurel, 22/12)*
- **Kart, l'image** : décor et karts allégés de loin en écran partagé, port et tunnels plus clairs, vignettes des 12 circuits refaites. *(Aurel, 22/12)*

### Corrigé
- **Kart, la caméra** : le kart reste entier à l'écran dans les virages relevés, à l'arrivée et derrière les obstacles ; après un choc il palpite au lieu de disparaître ; plus d'erreur quand on change vite de circuit. *(Aurel, 22/12)*
- **Blind test** : une petite coupure de YouTube ne fait plus sauter le morceau, titres en japonais ou en russe trouvables, lecteur toujours visible, textes longs jamais coupés. *(Aurel, 22/12)*
- **Grand Quiz** : les réponses de la dernière seconde comptent, ex æquo justes au podium, touches affichées pour miser et parier au clavier, 9 s pour les vrai ou faux. *(Aurel, 22/12)*
- **L'Imposteur** : double appui sans effet, indice et vote envoyés à la fin du minuteur, orateur sans réseau vite passé, mots jamais répétés dans la soirée. *(Aurel, 22/12)*
- **Crêperie** : les robots et les flèches d'aide ne restent plus bloqués dans une cuisine en désordre, début de service plus vif, prénom affiché quand on se perd. *(Aurel, 22/12)*
- **Pétanque** : le cochonnet ne s'envole plus, les robots jouent plus juste, le ruban ne sort que si le point est disputé, partie courte en 5 points. *(Aurel, 22/12)*
- **Les Mariés** : les vedettes apparaissent toujours, une réponse écrite mais pas validée compte, le livre d'or attend ceux qui écrivent encore. *(Aurel, 22/12)*
- **Les Jeux de la plage** : mêmes chances pour tous à 20 joueurs, reprise à l'épreuve suivante si la télé est rechargée. *(Aurel, 22/12)*
- **Le Dico des menteurs** : faits corrigés, réponses vraies plus jamais comptées comme mensonges, dernières lettres gardées à la fin du temps, thèmes Oubliés et Proverbes. *(Aurel, 22/12)*
- **Le Plus probable** : doubles appuis ignorés, égalités et prénoms longs lisibles, idées gardées d'une partie à l'autre. *(Aurel, 22/12)*
- **Balade à Villers** : la caméra ne reste plus dans les maisons, plus de murs invisibles, halle du marché ouverte, noms lisibles à douze, chasses maison toujours faisables. *(Aurel, 22/12)*
- **Boum** : personnages 3D conservés toute la soirée, robots plus vifs, équipes équilibrées, plus de manche nulle à la fin du chrono, podium complet même à 32, un appui trop rapide ne saute plus les résultats. *(Aurel, 22/12)*
- **Podium** : au-delà de 21 joueurs, les derniers n'étaient pas affichés. *(Aurel, 22/12)*

### Technique
- Le modèle des informations privées s'appelle maintenant `.env.example`. *(Aurel, 22/12)*

## 22/12/2026

### Nouveau
- **Les Jeux de la plage** : un tournoi de huit épreuves (marée, course en sac, chars à voile, ricochets…) ; 1 à 20 joueurs et robots. *(Aurel, 22/12)*
- **Balade à Villers** : la ville en 3D à plusieurs, à pied ou à vélo ; un vote ouvre le jeu de chaque lieu ; chasse au trésor (12 parcours, 40 énigmes), 30 ammonites cachées ; 1 à 16 joueurs. *(Aurel, 22/12)*
- **Écrire sa propre chasse au trésor** : `villers/editeur.html` (étapes sur le plan, énigmes), puis plan et billets à imprimer. *(Aurel, 22/12)*
- **Les Mariés** : un duo vedette répond en secret, les invités parient ; 120 questions, album et livre d'or en image ; 4 à 24 joueurs. *(Aurel, 22/12)*
- **Coup de feu à la crêperie** : cuisine à plusieurs, 8 services (marée, mouette, vent, car de touristes…), mode deux cuisines ; 1 à 8 joueurs et robots. *(Aurel, 22/12)*
- **Pétanque sur la digue** : trois terrains, on lance la boule du doigt, la tribune parie ; 1 à 12 joueurs et robots. *(Aurel, 22/12)*
- **Le Dico des menteurs** : invente une fausse réponse, trouve la vraie, piège tes amis ; 260 mots et anecdotes ; 3 à 16 joueurs. *(Aurel, 22/12)*
- **La cérémonie** : un mariage à l'église de Villers en trois minutes ; chacun a sa chaise, sa bougie, un mot pour le livre d'or, des pétales et la cloche. *(Aurel, 22/12)*
- **Nouveau menu** : la ville en 3D derrière les jeux, et la caméra file vers le lieu de chaque jeu. *(Aurel, 22/12)*
- **Le téléphone sert de télécommande au menu** : on y choisit un jeu et on le lance sur la télé. *(Aurel, 22/12)*
- **Choix des visages** : bouton « Personnages » du menu, pour tout le monde ou ami par ami ; portraits, avatars en 3D et téléphones suivent. *(Aurel, 22/12)*
- **Blind test de la plage** : avec YouTube (lecteur officiel, visible dans la régie), vos fichiers, le fredonnage ou 24 airs classiques ; 2 à 24 joueurs. *(Aurel, 22/12)*
- **L'Imposteur** : un mot secret, un ou plusieurs intrus, débat et vote ; plus de 200 paires de mots ; 3 à 16 joueurs. *(Aurel, 22/12)*
- **Le Plus probable** : 150 questions, votes secrets ou montrés, paris, duels, titres ; 3 à 20 joueurs. *(Aurel, 22/12/2026)*
- **Le Grand Quiz de la Digue** : huit épreuves, 420 questions, buzzers justes même avec du retard réseau ; 2 à 24 joueurs. *(Aurel, 22/12)*
- **La Bagarre des Cabines** : jeu de plateformes sur la digue, 6 styles, 5 scènes ; 2 à 8 joueurs et robots. *(Aurel, 22/12)*
- **Personnages simplifiés** pour 34 amis : expressions, objets fétiches, créateur d'avatar pour les invités. *(Aurel, 22/12)*
- **Boum** : cinq nouvelles arènes (digue, marché, falaises, casino, église), modes équipes et couronne. *(Aurel, 22/12)*
- **Jouer sans Internet** : l'ordinateur sert les jeux aux téléphones du même Wi-Fi (`serveur/`, double-clic sur `Lancer Villers Jeux.bat`). *(Aurel, 22/12)*

### Mieux
- **Kart, la course** : départ aux trois feux avec jauge, trois paliers de turbo en dérapage, figures sur les tremplins, objets originaux de la plage normande (camembert, boule de pétanque, mouette, mascaret…). *(Aurel, 22/12)*
- **Kart, l'image** : karts arrondis, bords de piste garnis, podium, icônes redessinées sur la télé et le téléphone. *(Aurel, 22/12)*
- **Bagarre des Cabines**, relue : un téléphone muet est remplacé par un robot, égalités départagées au plus sec, préparation lisible téléphone couché. *(Aurel, 22/12)*
- **L'église Saint-Martin** refaite d'après de vraies photos, dehors (la grande tour carrée) et dedans. *(Aurel, 22/12)*
- **Kart** : salle d'attente, choix du circuit et résultats refaits, décors allégés, ciel, ombres et eau, bouton « Commencer sans attendre ». *(Aurel, 22/12)*
- **Atelier** : écrans agrandis, classement final, galerie des dessins, 62 mots de plus. *(Aurel, 22/12)*

### Corrigé
- **Bagarre des Cabines** : coups échangés équitables, bouée qui ne dépose plus au-dessus de l'eau. *(Aurel, 22/12)*
- **Grand Quiz** : buzzers justes après la mise en veille d'un téléphone, huit questions ou explications corrigées, textes longs jamais coupés. *(Aurel, 22/12)*
- **Salles d'attente** : les réglages ne cachent plus le QR code. *(Aurel, 22/12)*
- **Kart** : départ du chef, places jamais libérées, téléphone qui arrive en pleine course, robots qui changeaient pendant un Grand Prix. *(Aurel, 22/12)*
- **Atelier** : un joueur parti ne bloque plus la partie. *(Aurel, 22/12)*

### Technique
- Boussole fusionnée (`boussole/`) ; maquettes en briques et lisses déplacées dans la branche `lego`. *(Etienne, 22/12)*
- Essai « tournée » (`accueil/tournee.mjs`) : ouvre tous les jeux, un téléphone suit la télé. *(Aurel, 22/12)*
- `README.md`, `REPRISE.md`, `ARCHITECTURE.md` et `outils/README.md` remis à jour. *(Aurel, 22/12)*
- Kit commun aux nouveaux jeux (`commun/partie.js`, `commun/manette-kit.js`), règles dans `ARCHITECTURE.md`, 83 décors 3D. *(Aurel, 22/12)*
- QR code dessiné sur place : plus de service extérieur dans le kart, Boum et les nouveaux jeux. *(Aurel, 22/12)*
- Fusion du travail d'Etienne : réseau v2 pour le kart et l'atelier, 12 pilotes, maquettes. *(Aurel, 22/12)*

### À savoir
- **On peut garder les anciens visages** : voir « Changer les visages » dans `AGENTS.md`. Les anciens modèles 3D restent dans `kart/pilotes/`.
- Les informations privées ne sont plus dans le code : elles viennent d'un fichier `.env` non enregistré (modèle : `.env.example`).
- Rien n'a encore été essayé sur de vrais téléphones ni sur une vraie télé.

## 21/12/2026
- **Nouveau** : maquettes de karts en briques, de karts lisses et de personnages en trois styles. *(Etienne)*

## 17 au 20/12/2026
- **Nouveau** : Théo, Antoine, Clément et Christelle. *(Etienne)*
- **Technique** : `CLAUDE.md`, fabrication des pilotes 3D, tests du kart. *(Etienne)*

## 13/12/2026
- **Nouveau** : Mélissa, Julie, Jérôme, Noa, Pierre, Nanny, Tata Nkoko et César. *(Etienne)*
- **Nouveau** : un seul scan pour la soirée, les téléphones suivent la télé d'un jeu à l'autre. *(Aurel)*
- **Technique** : réseau v2 (`commun/net2.js`), reconnexion et place gardée. *(Aurel et Etienne)*

## 12/12/2026
- **Nouveau** : Villers Boum !, 2 à 32 joueurs et robots, mort subite, crabes. *(Aurel)*
- **Nouveau** : menu d'accueil des jeux et bouton « Menu des jeux ». *(Aurel)*
- **Mieux** : pistes du kart enrichies : anti-gravité, montées en mur, tunnels. *(Etienne)*

## 9 et 10/12/2026
- **Nouveau** : Villers Kart et L'Atelier de Villers, 22 pilotes en 3D, montures et Calvin le robot. *(Etienne)*
