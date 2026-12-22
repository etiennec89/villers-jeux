# Villers Boum ! — document de conception

Jeu de soirée **original** de bombes en arène : la télé affiche l'arène, chaque joueur joue avec son téléphone, de 2 à 32 joueurs. Les personnages sont les amis de Villers, déjà modélisés en 3D pour Villers Kart.

> Le genre existe, mais on n'en reprend ni nom, ni personnage, ni graphisme, ni son, ni niveau. Les arènes, les règles détaillées et les idées propres (marée, fossiles, mouette…) sont les nôtres.

Le statut de chaque élément est indiqué entre crochets : **[V1]** pour la première version jouable, **[V2]** pour la suite, **[Idée]** pour ce qui reste à tester. **[V1, fait]** : implémenté dans `sim.js` et couvert par les tests.

Les valeurs numériques sont des réglages de départ, à ajuster en jouant. Elles sont toutes regroupées dans `regles.js` (voir plus bas).

---

## 1. Les trois piliers

1. **Réactivité.** Le contrôle doit paraître instantané et juste. On ne meurt jamais à cause du réseau ou d'un coin de mur.
2. **Lisible à 20 joueurs.** Chacun se retrouve en moins d'une seconde sur la télé.
3. **Personne ne s'ennuie.** Les éliminés continuent de jouer, et une partie dure 10 à 15 minutes.

---

## 2. Règles de base

### Déplacement [V1]
- Déplacement libre, calé sur les allées de la grille. Vitesse de base 3,5 cases/s, maximum 7.
- Hitbox de 70 % d'une case.
- **Aide aux virages** : quand un virage est demandé et que le joueur est à moins de 0,4 case du centre de l'intersection, il est recentré sur l'axe et tourne.
- **Mémoire de direction** : une direction demandée reste en attente 150 ms, jusqu'à ce qu'elle devienne possible.
- Pousser contre un mur fait glisser le joueur le long du mur s'il y a une ouverture proche ; sinon il reste immobile, sans à-coups.
- Les collisions sont testées axe par axe. Pas de diagonale : le stick n'a que 4 directions.

### Bombes et flammes [V1]
- Départ avec **1 bombe** et une **portée de 2**.
- **Mèche : 2,5 s.** La bombe pulse de plus en plus vite et flashe pendant les 0,5 dernière seconde.
- Explosion en croix, flammes visibles 0,5 s. Chaque bras s'arrête au premier bloc et le détruit.
- **Réaction en chaîne** : une bombe touchée par une flamme explose 0,1 s plus tard.
- On peut traverser **sa propre bombe** tant qu'on n'en est pas sorti. Ensuite, elle bloque tout le monde.
- Une seule bombe par case. La bombe est posée sur la case où se trouvait le joueur environ 70 ms plus tôt, pour compenser le retard de l'affichage.
- Les cases sur le point d'exploser sont légèrement surlignées.
- Les flammes détruisent les bonus visibles, sauf pendant la seconde qui suit leur apparition.

### Départ [V1]
- Invincibilité de 2 s (le personnage clignote), avec un compte à rebours 3-2-1 sur la télé et les téléphones.
- Le point de départ et les 2 cases dans chaque direction sont dégagés.

---

## 3. Bonus

Un bloc destructible sur trois cache un bonus. Quand un joueur meurt, il lâche jusqu'à 3 de ses bonus au hasard.

| Bonus | Effet | Max | Fréquence | Statut |
|---|---|---|---|---|
| Portée | +1 case | 8 | 25 % | V1 |
| Bombe | +1 bombe simultanée | 6 | 25 % | V1 |
| Vitesse | +0,5 case/s | 7 | 20 % | V1 |
| Pied | Marcher contre une bombe la pousse : elle glisse à 8 cases/s jusqu'au premier obstacle (mur, bloc, bombe, joueur, bonus visible) et s'arrête au centre de sa case | — | 10 % | V1, fait |
| Gant | Ramasser et lancer une bombe à 3 cases | — | 5 % | V2 |
| Bouclier | Absorbe une explosion, dure 8 s au maximum | 1 | 5 % | V2 |
| Crâne | Malédiction de 10 s, transmise par contact | — | 5 % | V2 |
| Télécommande | Faire exploser ses bombes à volonté (sinon elles partent après 6 s) | — | 1 par arène | V2 |

- **Malédictions** : commandes inversées, pose de bombes automatique, impossible de poser, mèche de 1 s, vitesse extrême, portée minimale. Le téléphone affiche la malédiction et le temps restant. Aucune malédiction pendant l'invincibilité.
- **À éviter** : la bombe qui traverse les blocs (on ne la met pas), et le cumul portée max + télécommande sans limite.

---

## 4. Arène et nombre de joueurs

### Taille [V1]
Surface visée : `A = 143 + 23·(N−4)` cases (environ 99 à 120 pour N ≤ 3). Nombre de lignes : l'impair le plus proche de `√(A/1,9)`. Colonnes : l'impair le plus proche de `A/lignes`.

Des piliers indestructibles occupent les cases (x impair, y impair). Une case mesure au moins 44 px à l'écran, ce qui fixe le maximum à 32 joueurs par arène.

| Joueurs | Grille | Case (1080p) | Durée de manche |
|---|---|---|---|
| 2 | 11×9 | 96 px | 100 s |
| 4 | 13×11 | 84 px | 115 s |
| 8 | 21×11 | 84 px | 140 s |
| 12 | 25×13 | 71 px | 160 s |
| 16 | 27×15 | 62 px | 185 s |
| 20 | 31×17 | 54 px | 210 s |
| 30 | 39×19 | 47 px | 240 s |

- Environ 65 % des cases libres sont des blocs destructibles.
- **Points de départ** : chacun est placé le plus loin possible des autres (distance mesurée par le chemin réel), avec au moins 6 cases entre deux voisins. Une symétrie miroir est utilisée quand c'est possible, et les places sont tirées au hasard.
- **Plus de 32 joueurs** [V2] : manches de qualification de 16 joueurs au maximum, puis une finale. Pas de caméra qui dézoome.

### Manche et partie [V1, fait]
- Durée d'une manche : `T = min(240, 90 + 6N)` secondes.
- **Mort subite à T/2** : les cases deviennent des murs en spirale, de l'extérieur vers le centre (sur une arène allongée, les deux bouts d'abord, puis des anneaux complets), chaque case étant annoncée 2 s à l'avance. Le rythme est constant, case par case, réglé pour que la dernière tombe une demi-seconde avant la fin du chrono : il reste 3×3 cases au centre. Une case qui tombe tue le joueur qui s'y trouve (même invincible) et détruit bombe, bonus et bloc.
- Si plusieurs joueurs survivent à la fin, le départage se fait au nombre d'éliminations, puis au nombre de bonus. Si tout le monde meurt en même temps (au même pas de simulation), la manche est nulle ; sinon le dernier éliminé gagne.
- Classement d'une manche : les survivants (départagés comme ci-dessus), puis les éliminés du dernier au premier ; des ex æquo partagent la même place. Points : 1er 5, 2e 3, 3e 2, plus 1 par élimination (y compris celles faites en crabe).
- En équipes comme en couronne, la fin du chrono désigne presque toujours un vainqueur : à égalité de survivants, on compare les éliminations, puis les bonus, puis les blocs cassés de l'équipe ; la couronne se joue au dixième de seconde.
- « Suivant » (Entrée ou premier téléphone) est ignoré 2,2 s après la fin d'une manche et 1,5 s après l'arrivée du podium : un pouce qui martelait BOUM ne saute pas les résultats.
- Une partie compte `R.MANCHES_PAR_PARTIE` manches (5 par défaut), puis un podium final et le retour à la salle d'attente.

---

## 5. Les éliminés restent dans le jeu

- **Revanche depuis le bord** [V1, fait] : l'éliminé devient un **crabe** qui se déplace sur l'anneau des murs extérieurs, avec la même manette (le stick fait avancer le long du côté ; il s'arrête dans les coins, où l'autre direction prend le relais). Toutes les 8 s (3 s pour le premier lancer), le bouton bombe lance une bombe vers l'intérieur, perpendiculairement à son côté, à 6 cases du mur. Elle atterrit 2 s plus tard sur la case visée, ou sur la case libre la plus proche (2 cases au plus), puis se comporte comme une bombe normale avec une mèche de 1 s et une portée de 2. Ces bombes ne déclenchent pas de chaîne. Les éliminations par un crabe lui sont créditées.
- **Retour en jeu** [V2] : le crabe qui élimine un survivant revient dans l'arène, au plus une fois par manche.
- **Paris** [V2] : depuis le téléphone, on parie sur le vainqueur. Un pari gagnant donne un bonus au départ de la manche suivante.
- **Vote des éliminés** [Idée] : la météo de la manche suivante. La pluie allonge la mèche de 50 %, le vent pousse les bombes.
- **Arrivée en cours de partie** [V1, fait] : pendant les premiers 40 % de la manche, sur la case libre et sûre la plus éloignée des autres (2 s d'invincibilité) ; après, comme crabe (il n'est alors pas classé dans la manche).
- **Déconnexion** [V1, fait] : le personnage s'endort (« zzz ») pendant 10 s, puis devient crabe (compté comme éliminé). Un joueur qui revient dans les 2 minutes reprend sa place.

---

## 6. Modes

- **Chacun pour soi** [V1].
- **Équipes** [fait] : 2 à 4 équipes équilibrées toutes seules, reconnaissables à leur couleur **et** à leur forme (rond, carré, triangle, étoile). On ne craint ni les flammes ni les bombes de ses équipiers.
- **La couronne** [fait] : elle est posée au milieu ; il faut la garder 30 s en tout. On la vole en touchant le roi, et un joueur éliminé revient au bout de 3 s.
- **Roi de la colline**, **Chasse aux fossiles** [V2].
- **Réglages soirée** : durée, fréquence des bonus, mort subite oui/non.

---

## 7. Arènes (thèmes de Villers et de la région)

Chaque arène est construite par code, sur le modèle de `kart/tracks.js` et `kart/portart.js`, et n'a qu'un seul type de piège.

**Jouables** (`arenes.js`, choix dans la salle d'attente ou au hasard) : **la plage**, **la digue** (rafales de vent annoncées), **le marché** (tapis roulants), **les Vaches Noires** (boue qui ralentit, éboulis annoncés par une ombre), **le casino de nuit** (portes par paires de symboles), **la place de l'église** (cloche annoncée, puis une pluie de dragées).

Idées de départ, gardées pour la suite :

| Arène | Blocs indestructibles | Blocs destructibles | Piège | Statut |
|---|---|---|---|---|
| **Plage et cabines** | Cabines rayées | Châteaux de sable, parasols | **La marée monte** et sert de mort subite. L'eau éteint les flammes et fait dériver les bombes | V1 |
| **Falaises des Vaches Noires** | Rochers noirs | Argile qui cache des **fossiles** (ammonites, dents de dinosaure) | Éboulements annoncés par une ombre | V2 |
| **Port d'Honfleur** | Maisons à colombages | Casiers, tonneaux | Pont-levis qui coupe l'arène | V2 |
| **Haras** | Barrières, abreuvoirs | Bottes de foin | Chevaux au galop, annoncés par le bruit des sabots | V2 |
| **Fête foraine** | Stands | Caisses de ballons | Tapis roulants | V2 |
| **Cidrerie** | Pressoirs, pommiers | Tonneaux | Tonneaux explosifs, qui déclenchent des chaînes | V2 |

Idée propre à notre jeu : **la mouette voleuse** [Idée]. Elle suit le joueur en tête et lui vole un bonus s'il reste immobile.

---

## 8. Lisibilité sur la télé

- **8 couleurs** sûres pour les daltoniens (palette Okabe-Ito) : orange #E69F00, bleu ciel #56B4E9, vert #009E73, jaune #F0E442, bleu #0072B2, vermillon #D55E00, violet #CC79A7, blanc.
- **Au-delà de 8 joueurs**, on combine couleur × forme du badge (rond, carré, triangle, étoile) × numéro. Deux joueurs aux couleurs proches ne partent jamais côte à côte (orange/vermillon, vert/jaune, bleu/bleu ciel).
- Chaque joueur a un **anneau de couleur au sol** et une **pastille portrait** au-dessus de la tête. Les noms complets n'apparaissent que lorsqu'il reste 8 joueurs ou moins.
- Les bombes prennent la couleur de leur propriétaire. Le danger (mèche, flammes) n'utilise jamais une couleur de joueur.
- **« C'est moi »** : au début de chaque manche, pendant 3 s, l'arène s'assombrit sauf les personnages, qui sont entourés d'un anneau pulsant, et les téléphones clignotent. Le bouton « Où suis-je ? » du téléphone relance l'effet.
- **Interface** : l'arène doit être la plus grande possible. Les portraits sont dans deux bandes en haut de l'écran, de part et d'autre du chrono : une rangée jusqu'à 10 joueurs, deux au-delà (grisés quand le joueur est éliminé, avec ses éliminations, et ses bonus tant qu'il y a la place). Les messages (« X a soufflé Y ») tiennent sur une seule ligne fine en bas, 3 au plus. L'arène étant plus large que haute, des colonnes sur les côtés lui prenaient environ 22 % de la largeur ; les bandes ne prennent qu'environ 12 % de la hauteur.

---

## 9. Réactivité et réseau

### Constat (audit de `kart/net.js` et `kart/manette.html`)
- Entre le doigt sur le téléphone et l'image sur la télé, il faut compter environ 70 à 130 ms avec la télé en mode jeu, 150 à 250 ms sinon. **La télé et l'affichage pèsent plus lourd que le réseau.**
- Le PC de la télé est déjà le serveur. Un serveur local à part n'apporterait rien à la latence, et un serveur local en HTTP ferait même perdre des fonctions du téléphone (l'écran qui reste allumé, par exemple).

### Protocole de la manette [V1]
- **Canal rapide** (non ordonné, sans renvoi automatique) : à chaque changement, puis toutes les 50 ms tant qu'une direction est tenue, et 4 fois par seconde au repos. On envoie à chaque fois l'**état complet** :
  `{t:"in", q:seq, h:direction(0-4), b:compteurBombes, x:compteurAction, ts}`
  - `q` permet d'ignorer les paquets arrivés en retard (comparaison signée modulo 256).
  - Les compteurs permettent de **ne jamais perdre un appui**, même si un paquet est perdu. Côté télé : `nouveaux = (cnt - dernier) & 255`, pris en compte s'il est entre 1 et 127.
- **Canal fiable** (ordonné) : lobby, choix du personnage, menus.
- **Ping** chaque seconde. La télé répond immédiatement, et un tableau de latence par joueur s'affiche avec la touche F3 (latence médiane, pires cas, pertes, lien direct ou relais).
- Le **relais Supabase** reste un mode de secours et doit être signalé clairement à l'écran.

### Manette tactile [V1]
- En paysage. Un **stick à 4 directions** apparaît là où le pouce se pose, sur la moitié gauche de l'écran. Il a une petite zone morte, une hystérésis entre les axes, et suit le pouce quand celui-ci s'éloigne.
- **Toute la moitié droite = BOMBE**, déclenchée au contact du doigt (`pointerdown`). Un petit bouton « action » (pied, gant…) est placé en haut à droite.
- Le fond du téléphone prend la couleur du joueur, avec son portrait et son numéro. Vibrations sur Android uniquement (l'iPhone ne vibre pas depuis une page web) : on prévoit donc aussi un flash à l'écran.
- Réglages du stick (en fonction de la hauteur de l'écran) : zone morte de 4 % (10 à 18 px), plus étroite une fois la direction prise ; changement d'axe seulement si l'autre domine de 30 % ; rayon de suivi de 14 % (40 à 64 px). Le bouton reste dans l'anneau, la flèche active s'allume. Un doigt qui disparaît (appel, notification, perte de focus) relâche toujours la direction. Un appui bombe est renvoyé 2 fois juste après.
- Zones sûres (`env(safe-area-inset-*)`) pour l'encoche et les coins arrondis ; écran « Tournez le téléphone » en portrait ; plein écran et écran allumé (`wakeLock`) demandés au geste ; pas de zoom, de défilement ni de menu contextuel. L'iPhone n'a pas de plein écran pour une page web : la manette suggère « Sur l'écran d'accueil ».
- Flash à l'écran en plus de la vibration : blanc (pose), vert (bonus), rouge (mort).
- On reprend ce qui marche déjà dans `kart/manette.html` : `touch-action:none`, le suivi de chaque doigt, le maintien de l'écran allumé et le plein écran.

### Boucle de jeu sur la télé [V1]
- Simulation à **pas fixe de 60 Hz**, déterministe, pilotée uniquement par les entrées. L'affichage, par `requestAnimationFrame`, **interpole** entre les deux derniers états, ce qui reste fluide sur une télé 120 Hz.

### Conseils pour le jour J
Télé en **mode jeu**, PC relié en **Ethernet**, routeur **Wi-Fi 5 GHz** près de la télé (sans isolation des clients), navigateur au premier plan, GPU dédié activé.

### Fiabilité du réseau [V1] (`commun/net2.js`)
- **Surveillance du lien** : un lien direct qui ne reçoit plus rien pendant 3,5 s est tenu pour mort (ICE peut mettre 30 s à s'en apercevoir) : relais tout de suite, nouvelle tentative directe, retour en direct quand elle réussit. Mesures sur 7 Chrome en local : `pc.close()` côté téléphone, retour en direct en moins d'une seconde ; lien muet sans événement de fermeture, détecté en 2,8 s puis direct de nouveau en 1,8 s.
- **Place du joueur** : le téléphone garde le même `pid` (`localStorage`). L'écran retire un fantôme au bout de 8 s mais **garde la place** (numéro, couleur, score) ; le même `pid` qui revient retrouve son numéro, même après une veille de 10 s ou un rechargement de la page. Si c'est l'écran qui est rechargé, il répond `moi{nouveau:true}` et la manette se réinscrit seule.
- **Compteurs** : quand une manette redémarre (page rechargée), ses compteurs `q` et `b` repartent de 0 ; l'écran les remet à zéro (`onJoin(pid, nouvelle)`) pour ne ni ignorer ses paquets ni compter de faux appuis.
- **Signalisation** : débit limité à 30 messages/s vers Supabase, candidats ICE regroupés, numéro de génération pour chaque tentative : 6 téléphones qui rejoignent en même temps finissent tous en direct en 5 à 7 s.
- **Messages de menu** sur le canal fiable (ordonné), entrées sur le canal rapide.
- **Mesure** : F3 montre par téléphone le lien (direct ou relais), le chemin ICE (`host` = réseau local, `srflx` = via la box, `relay`), l'aller-retour médian et p95 sur les 30 dernières mesures, et les pertes (pings et entrées). **Test toucher → télé** : touche T dans F3 ou `?test=latence` ; un appui allume un carré blanc sur la manette et un carré sur la télé, pour filmer les deux écrans au ralenti (la manette affiche aussi l'aller-retour mesuré).

### Mode crabe sur la manette [V1]
Quand le joueur est éliminé, la télé envoie `moi{crabe:true, recharge}`. Le même stick déplace le crabe ; le gros bouton devient **LANCER**, entouré d'un anneau qui se remplit pendant la recharge (la manette décompte seule entre deux messages, la télé n'en envoie que quand l'état change). Les entrées restent les mêmes messages `in`. Le crabe avance sur l'anneau des murs : la manette envoie la même direction, c'est `sim.js` qui la lit le long du mur ; `entree.bombes` sert de lancer, et la recharge (8 s) s'affiche en secondes dans le bouton. Un téléphone déconnecté endort son personnage (`p.absent`) puis il devient crabe au bout de 10 s ; s'il revient avant, il reprend le même joueur (même `pid`), et un téléphone qui rejoint en cours de manche reçoit sa manette dès que `synchroniserJoueurs` l'a placé. La manette affiche aussi les bonus du joueur (portée 🔥, bombes 💣, vitesse 👟, pouvoirs comme le pied 🦶) et sa latence.

### Bugs repérés dans le réseau actuel, à proposer à Etienne
- `kart/jeu.js:94` : `m.i !== s.lastI`. Un paquet arrivé dans le désordre déclenche un faux appui sur « objet ».
- `kart/net.js:97-121` : `tries` n'est jamais remis à zéro, donc au bout d'environ 4 connexions le téléphone ne se reconnecte plus ; l'ancien canal relance une reconnexion parasite.
- Les messages de menu passent par le canal non fiable et peuvent être perdus.
→ Corrigé dans `commun/net2.js`. Le plan de branchement, avec les diffs, est dans `outils/PROPOSITION-KART.md`.

---

## 10. Graphismes et sons

### Rendu [V1, fait]
- **Three.js**, caméra en perspective resserrée (champ de vision de 28°) inclinée à 58°, cadrée sur l'espace que l'interface laisse vraiment libre : `jeu.js` mesure les bandes de portraits, le chrono et la ligne de messages (`recadrer()`), `rendu.cadrage()` recule la caméra jusqu'à ce que l'arène y tienne, puis la centre dans cet espace par un décalage d'image (`setViewOffset`).
- Une `InstancedMesh` par type d'objet (cabines par couleur, toits, châteaux, parasols, bombes, bandes de couleur des bombes, flammes, bonus par sorte, ombres, anneaux, crabes…) ; un seul objet `THREE.Points` pour toutes les particules (alpha prémultiplié : la même réserve sert aux étincelles lumineuses et à la fumée) ; une seule `InstancedMesh` pour les débris ; pas d'ombres calculées (taches au sol) ; une lumière d'ambiance et une lumière directionnelle. Tout ce qui est créé pour une manche est libéré (`dispose`) au début de la suivante.
- Mesures (Chrome, `VBrendu.stats()`) : 8 joueurs ≈ 95 appels de dessin et 290 000 triangles ; 20 joueurs ≈ 175 appels et 395 000 triangles ; 32 joueurs ≈ 65 appels et 105 000 triangles.
- **Rendu logiciel** (Chrome sans interface des tests) : la définition est réduite automatiquement (`?hd` pour la garder).
- Arène **Plage et cabines** construite par code (`decors.js`) : sable en damier discret, cabines rayées (piliers et rangée du fond), palissades de planches sur les côtés, dune basse devant (ne cache jamais les joueurs), mer animée et écume au fond, serviettes autour. Blocs destructibles : châteaux de sable et parasols (rayés rouge ou bleu). Pendant la mort subite, les cases annoncées montrent une ombre cerclée de rouge qui grossit, puis un gros pâté de sable tombe du ciel et s'écrase.

### Personnages [V1, fait]
- `persos.js` réutilise `kart/pilotes/*.glb` via `kart/pilots.js` (sans le modifier) et les **« cuit »** : pour chaque ami, toutes les pièces d'une même matière sont fusionnées en un maillage à squelette rigide (chaque sommet suit son articulation à 100 %). Un pilote passe d'environ 35 appels de dessin à **4 ou 5**, avec les mêmes articulations.
- Mode debout animé par code (`poserDebout`) : attente (respiration, regard), marche orientée dans le sens du déplacement (hanches, genoux et bras en contre-phase), pose de bombe (bras qui plaque la bombe, petite flexion), coup de pied (bombe poussée), cri de joie après une élimination, salut pendant le compte à rebours, touché (pose « spin » : bras qui moulinent, étoiles), victoire (pose « win »), endormi (manette déconnectée). Immobile, le personnage se tourne vers la caméra pour montrer son visage.
- Mort façon dessin animé : il tourne sur place avec les étoiles, est éjecté en tournoyant, puis disparaît dans un « pouf » ; il réapparaît en **crabe** à sa couleur, perché sur le mur qu'il longe, avec son portrait au-dessus. Les bombes des crabes volent en arc vers une cible marquée au sol.
- Trois niveaux de détail : modèle complet jusqu'à 8 joueurs ; allégé de 9 à 20 (sans doigts, paupières, semelles ni boutons, visage et cheveux simplifiés par regroupement de sommets : environ 15 000 triangles) ; au-delà de 20, ou sans modèle (Calvin, invités), une carte portrait debout à la couleur du joueur avec son numéro. Le jeu baisse le niveau tout seul si l'image dépasse 20 ms en moyenne (`?lod=` impose un niveau, `?auto=0` coupe le déclassement).
- Baisse automatique : seulement si l'image dépasse 24 ms (davantage sur une télé à 30 Hz, dont la cadence est mesurée au démarrage). Aux manches suivantes, le jeu retente un cran au-dessus, trois fois au plus : un ralentissement passager ne prive pas toute la soirée des personnages 3D.
- Les modèles sont préchargés et cuits dès la salle d'attente (`rendu.precharger`).
- Lisibilité : personnages de 1,75 case de haut, anneau de couleur au sol, pastille portrait + numéro dans sa forme au-dessus de la tête, nom complet quand il reste 8 joueurs ou moins. « C'est moi » : pendant le compte à rebours, l'arène est dessinée puis assombrie par un voile, et les personnages (calque 1) sont dessinés par-dessus avec des anneaux et des ondes qui pulsent.

### Effets qui rendent le jeu jouissif
- **[V1, fait]** (`effets.js`) :
  - bombe qui pulse de plus en plus vite, flashe à la fin, étincelle de mèche, cases menacées hachurées de rouge pendant la dernière seconde ;
  - explosion en croix qui se propage case par case (40 ms par case) : gaine rouge-orangé et cœur jaune vif, lueur au sol, étincelles et fumée ;
  - flash à l'écran ;
  - **arrêt sur image de 60 ms** à chaque mort (la boucle de `jeu.js` gèle la simulation, pas l'affichage) ;
  - tremblement d'écran dosé (0,15 case au maximum) ;
  - mort façon dessin animé (étoiles, éjection, « pouf ») ;
  - bandeau « X a soufflé Y » avec les portraits (les noms des joueurs deviennent des puces portrait) ;
  - débris des blocs, bonus qui apparaissent avec un rebond (icône lisible par sorte), bombe qui s'écrase quand on la pose, confettis et gros plan sur le vainqueur en fin de manche ;
  - annonce « MORT SUBITE ! ».
- **[V2]** :
  - **ralenti** sur le dernier survivant ;
  - son qui monte d'un ton à chaque maillon d'une réaction en chaîne.

### Son [V1, fait]
Tout le son vient de `sons.js` : **synthèse Web Audio uniquement**, aucun fichier audio, aucun jingle ni mélodie repris d'un autre jeu. Le module réutilise le contexte audio et les thèmes de `kart/music.js` (`window.Sound`, jamais modifié) et reçoit les événements de la simulation par `sons.evenements(evts, { W, etat })`, appelé à chaque pas depuis `traiter()`.

**Bruitages** (un son par type d'événement, tous ajustés à la main) :

| Événement | Son |
|---|---|
| `pose` | « thunk » grave (sinus qui chute + clic filtré) |
| mèche | **une seule boucle partagée** : crépitement d'étincelles et sifflement qui montent avec le nombre de bombes et la plus courte mèche, placés à gauche ou à droite selon la bombe la plus proche de l'explosion |
| fin de mèche | bips de plus en plus aigus à 0,9 / 0,6 / 0,4 / 0,25 / 0,12 s, une cadence minimale évite la bouillie |
| `explosion` | grondement filtré + coup grave + claquement ; **la hauteur monte d'un cran et demi (en demi-tons) à chaque explosion qui suit la précédente de moins de 150 ms**, jusqu'à une octave |
| `bloc` | craquement de bois et petits éclats ; si un bonus est révélé, tintement en plus |
| `bonus` | un son par sorte : portée (arpège qui monte), bombe (deux « bloops »), vitesse (balayage rapide), pied (« boing »), gant, bouclier, crâne, télécommande |
| `bonusDetruit`, `bonusLache` | grésillement qui s'éteint ; petit « plop » |
| `mort` | cri de dessin animé (dent de scie à deux formants, vibrato), puis petites étoiles |
| compte à rebours | 3, 2, 1 de plus en plus aigus ; `partez` : « BOUM ! » grave et accord de cuivres |
| dernier survivant | montée de tension : souffle qui monte et battements de cœur, une fois par manche |
| `fin` | fanfare courte (vainqueur) ou notes qui retombent (manche nulle) ; le podium (applaudissements et arpège) arrive avec le classement |
| à venir | `pousse` (frottement), `arret`, `mortSubite` (sirène + bascule musicale), `alerteChute` (sifflement descendant, cadencé), `chute` (impact sourd), `crabe` (cliquetis), `lancer` (sifflement), `atterrissage`. Les événements encore inconnus sont comptés, jamais bloquants |

**Spatialisation** : chaque son passe par un `StereoPannerNode` réglé selon la position x de l'événement dans l'arène (largeur `W` de l'état) ; les sons sans position (compte à rebours, victoire) restent au centre.

**Limitation**, pour rester propre à 20 joueurs et 30 bombes :
- un même son du même côté de l'arène à moins de 30 ms d'écart est ignoré ;
- plafond par type sur 100 ms (par exemple 4 poses, 6 explosions) et cadence minimale pour les sons d'ambiance (`alerteChute`, `pousse`, bips) ;
- 24 voix simultanées pour les sons courants ; les explosions disposent de 12 voix de réserve et les morts et jingles de manche de 24 : ils sont toujours joués ;
- priorité 4 : morts et jingles de manche ; 3 : explosions ; 2 : événements importants ; 1 : ambiance, sacrifiée la première ;
- volume maître réglable (`sons.volume(v)`, mémorisé ; touches **+**, **-** et **M** (muet) sur la télé).

**Musique adaptative** : thème par manche (plage, falaises, haras, port) ; `menu` dans la salle d'attente. À la mort subite : sirène, bascule vers le thème `volcan` et accélération progressive du tempo de ×1 à **×1,25** en 22 s (`Sound._A().tempoMul`) ; retour à ×1 à la fin de la manche et à chaque nouvelle manche.

**Déverrouillage** : le navigateur interdit le son tant qu'il n'y a pas eu de geste sur la page de la télé. `sons.js` écoute le premier clic, toucher ou touche ; tant que le son est bloqué (par exemple si la manche est lancée depuis un téléphone), un petit message « ♪ Cliquez pour activer le son » apparaît en bas de l'écran télé et les sons ne sont pas mis en file (sinon ils partiraient tous d'un coup au déblocage). La musique, elle, est déjà en attente et démarre au premier clic.

**Vérification** : `tests/sons.test.js` (faux contexte audio, dans Node) couvre le dédoublonnage, la chaîne, la saturation à 30 bombes, la mèche partagée, le tempo de la mort subite et le déverrouillage ; `window.VB.sons.cpt` donne en direct le nombre de sons joués, refusés et pourquoi.
- Aucun son sous licence non libre. Les instruments de la musique sont déjà crédités dans `kart/sons/CREDITS.txt`.

---

## 11. Architecture du code

```
boum/
  index.html      écran télé : lobby, partie, scores
  manette.html    téléphone
  regles.js       TOUTES les constantes réglables (vitesses, mèche, bonus, tailles…)
  sim.js          simulation pure : état + entrées → état suivant. Aucun DOM, aucun Three.js
  arenes.js       génération des arènes (grille, points de départ, blocs, bonus cachés)
  rendu.js        Three.js : lit l'état, n'écrit JAMAIS dedans
  decors.js       arène « Plage et cabines » construite par code (InstancedMesh, textures canvas)
  effets.js       particules, flammes case par case, débris, tremblement, flash, arrêts sur image (abonné aux événements de sim)
  sons.js         bruitages synthétisés et musique adaptative (abonné aux événements de sim)
  persos.js       adaptation des pilotes en personnages debout (marche, mort…)
  tests/          tests de sim.js (Node, sans navigateur)
commun/
  net2.js         réseau corrigé (deux canaux, numéros de séquence, ping), partagé à terme par les jeux
```

**Contrat entre les modules** (pour que plusieurs agents puissent travailler en parallèle sans se gêner) :
- `sim.step(etat, entrees, dt)` renvoie `evenements[]` (par exemple `{type:"explosion", cases, par}`, `{type:"mort", qui, par}`, `{type:"bonus", qui, sorte}`).
- `rendu`, `effets` et `sons` ne font que **lire l'état** et **réagir aux événements**. Aucun d'eux ne modifie l'état du jeu.
- `sim.js` est déterministe (générateur aléatoire avec graine), et testable en Node sans navigateur.

**État et événements des règles V1** (noms fixés : le rendu, les effets et les sons les lisent) :

| Règle | État lu par l'affichage | Événements |
|---|---|---|
| Pied | bombe `b.x, b.y` = case courante (entiers) ; pendant la glissade, `b.px, b.py` = centre flottant (absents sinon) | `{type:"pousse", x, y, par}` au départ, `{type:"arret", x, y}` à l'arrêt |
| Mort subite | `s.alertes = [{x, y, t}]` (t = secondes avant l'impact) ; à l'impact la case devient `MUR` dans `s.cases` | `{type:"mortSubite"}`, `{type:"alerteChute", x, y}`, `{type:"chute", x, y}`, puis `{type:"mort", qui, par:-1, chute:true}` pour un joueur écrasé |
| Crabes | `p.crabe = {x, y, recharge}` (x, y flottants sur l'anneau de murs ; recharge = secondes avant le prochain lancer, 0 = prêt) ; `s.lances = [{x0, y0, x, y, t, duree, par}]` bombes en vol | `{type:"crabe", qui, absent?}`, `{type:"lancer", par, x, y}`, `{type:"atterrissage", x, y, par}` |
| Arrivée, absence | `p.absent` (posé par `jeu.js` quand la manette est déconnectée), `p.absence` (secondes), `p.arriveTard` | `{type:"arrivee", qui, crabe}` |
| Fin | `s.ordreMorts = [indices dans l'ordre d'élimination]` | `{type:"fin", gagnant}` |

Fonctions exportées par `sim.js` en plus de `creerPartie`, `step` et `empreinte` : `ajouterJoueur(etat, {id})` (renvoie ses événements ; le nouveau joueur est le dernier de `etat.joueurs`), `classement(etat)` → `[{i, rang}]`, `pointsManche(etat)` → points par joueur, et pour les bots `arretGlisse`, `chutesAVenir`, `posAnneau`, `uAnneau`, `viseeCrabe`, `dirAnneau`, `longueurAnneau`. `arenes.js` exporte `ordreChute(W, H)`. Un rendu qui sait ajouter un joueur en cours de manche peut exposer `rendu.ajouterJoueur(i, info)` ; sinon `jeu.js` rappelle `rendu.nouvelleManche`.

---

## 12. Plan de fabrication

1. **Socle (V0)** : `regles.js`, `sim.js` avec ses tests, `arenes.js` (arène simple), un rendu Three.js minimal en cubes, la manette et `net2.js`. On peut déjà jouer, y compris au clavier.
2. **En parallèle, chaque agent sur sa propre branche** :
   - **Jeu** : tous les bonus V1, mort subite, crabes, points, lobby et enchaînement des manches. *Fait : pied, mort subite, crabes, points et partie avec podium, arrivées et déconnexions en cours de manche, bots qui poussent, fuient les chutes et jouent en crabe.*
   - **Graphismes** : personnages debout à partir des pilotes, arène Plage et cabines, effets V1, interface et lisibilité à 20 joueurs.
   - **Son** : bruitages et musique adaptative.
   - **Manette et réseau** : stick flottant, ping et tableau F3, reconnexion.
3. **Intégration et tests** : bots pour simuler 20 joueurs, mesure de la fluidité, puis vraie partie entre amis.
4. **V2** : arènes supplémentaires, équipes, paris, gant, bouclier, crâne, ralenti final.
