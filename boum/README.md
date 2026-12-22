# Villers Boum ! — guide de développement

Le jeu de bombes en arène de villers-jeux. Les règles, les arènes et les choix techniques sont dans [CONCEPTION.md](CONCEPTION.md). Ce fichier explique comment le code est rangé et comment le tester.

## Lancer

```bash
# depuis la racine du dépôt
python -m http.server 8765
```

- Écran télé : <http://localhost:8765/boum/>
- Manette : `http://<ip-du-pc>:8765/boum/manette.html?r=CODE`. Le plus simple est de scanner le QR code affiché sur la télé.
- **Mode démo** : `boum/?demo=12&niveau=2` lance directement une manche avec 12 bots (niveaux 0 à 2). On peut y ajouter `&lieu=plage|digue|marche|falaises|casino|eglise`, `&mode=solo|equipes|couronne` et `&equipes=2..4`.
- **Robots** : un robot rend son prénom si le vrai joueur le choisit en salle d'attente. Une carte grisée (téléphone parti) se retire avec sa croix.
- `boum/?salle=ABCD` impose le code de salle, ce qui est pratique pour les tests.
- Son : tout est synthétisé (aucun fichier audio). Sur la télé, **M** coupe le son, **+** et **-** règlent le volume. Si la manche est lancée depuis un téléphone, un clic sur la télé est nécessaire une fois (message « Cliquez pour activer le son »). `VB.sons.cpt` (console) compte les sons joués et refusés.
- Au clavier : flèches + Espace, et Z Q S D + E pour un second joueur. Entrée lance la manche, Échap revient à la salle d'attente, F3 affiche la latence de chaque joueur.
- Pour essayer vite la fin de partie, dans la console : `VB.R.MANCHES_PAR_PARTIE = 1` (podium dès la fin de la manche) ou `VB.S.etat.chrono = VB.S.etat.duree / 2` (mort subite immédiate).

## Tester

```bash
cd boum
npm test                                   # tests de la simulation (Node, sans navigateur) : socle + règles V1 (tests/v1.test.js)
node outils/statistiques.mjs 2,8,20 tous solo 6 1   # durée médiane, morts par sa propre bombe, par arène (solo, equipes ou couronne)
node outils/partie-bots.mjs                # manches complètes entre bots : durée, mort subite, vainqueur, morts (suicides,
                                           # chutes, victimes des crabes), poussées, lancers, points, temps de calcul par pas
node outils/capture.mjs "http://127.0.0.1:8765/boum/index.html?demo=20" 12 demo.png "VB.S.etat.bombes.length"
node outils/e2e.mjs http://127.0.0.1:8765/boum/ ./captures   # télé + téléphone reliés par le vrai réseau (stick, bombe, bonus, crabe, test de latence)
node outils/e2e-suivant.mjs http://127.0.0.1:8765/boum/ ./captures   # appuis trop rapides en fin de manche, robots qui rendent leur prénom, équipes équilibrées
node outils/e2e-reconnexion.mjs http://127.0.0.1:8765/boum/ ./captures   # coupures : pc.close(), lien muet, téléphone gelé, pages rechargées, relais seul
node outils/e2e-multi.mjs http://127.0.0.1:8765/boum/ ./captures 6       # 6 téléphones (6 Chrome) qui rejoignent en même temps
node outils/serveur.mjs 8775                                  # serveur statique sans dépendance, à préférer à python pour les tests multi-téléphones
```

Pour les captures : `?lod=0|1|2` impose le niveau de détail des personnages, `?auto=0` coupe le déclassement automatique, `?hd` garde la pleine définition (sinon réduite en rendu logiciel). Dans la console, `VBrendu.stats()` donne les appels de dessin et les triangles de la dernière image.

Les outils `e2e*.mjs` pilotent un Chrome sans interface. Ils cherchent Chrome à l'emplacement Windows standard ; ailleurs, donnez son chemin dans la variable `CHROME` (le pilote commun est `outils/chrome.mjs`). Les tests réseau passent par le vrai Supabase de `kart/config.js` pour la signalisation, puis en WebRTC direct. Le serveur `python -m http.server` laisse tomber des fichiers quand 7 Chrome se connectent ensemble (file d'attente de 5 connexions) : avec 6 téléphones, utiliser `outils/serveur.mjs`. Le jeu n'a aucune dépendance ni étape de compilation : `package.json` ne sert qu'à `npm test`.

## Organisation du code

| Fichier | Rôle | Règle |
|---|---|---|
| `regles.js` | Toutes les valeurs réglables | Aucune valeur de réglage en dur ailleurs |
| `arenes.js` | Génération des arènes (aussi `areneDepuisTexte` pour les tests) | Pur, déterministe |
| `sim.js` | Simulation : `step(etat, entrees, dt)` renvoie les événements ; aussi `ajouterJoueur`, `classement`, `pointsManche` (contrat complet : CONCEPTION.md §11) | **Aucun DOM ni Three.js**, déterministe, testé |
| `bots.js` | Joueurs automatiques | Lit l'état, renvoie une entrée comme un joueur |
| `rendu.js` | Affichage Three.js : caméra, calques (« c'est moi »), bombes, bonus, blocs, mort subite, crabes, personnages et niveaux de détail ; `ajouterJoueur`, `precharger`, `gel` (arrêt sur image), `stats()` | **Lit** l'état, ne l'écrit jamais |
| `mecaniques.js` | Mécaniques des arènes : vent, tapis roulants, boue et éboulis, téléporteurs, cloche et dragées | Pur, déterministe, testé (`tests/lieux.test.js`) |
| `decors.js` | Les six arènes construites par code : sol, piliers, blocs, fond, lumière (`construireDecor`) | InstancedMesh et textures canvas ; objets de `commun/modeles/` facultatifs |
| `rendu-lieux.js` | Ce qui bouge dans une arène : tapis, boue, portes, vent, cloche, pétales, couronne, bulle de protection | **Lit** l'état, réagit aux événements |
| `vignettes/` | Images des arènes pour la salle d'attente (captures du jeu) | À refaire si un décor change |
| `persos.js` | Pilotes du kart en personnages debout : « cuisson » en maillage à squelette rigide (4 ou 5 appels de dessin), animation debout codée, niveaux de détail | Importe `../kart/pilots.js` sans le modifier |
| `effets.js` | Particules (un seul `THREE.Points`), flammes case par case, débris, tremblement, flash, arrêt sur image | Réagit aux événements, n'écrit jamais l'état |
| `jeu.js` | Écran télé : salle d'attente, boucle à 60 Hz, manettes, clavier, interface, sons, partie en `R.MANCHES_PAR_PARTIE` manches et podium final (`#podium`) ; fait entrer en cours de manche les téléphones qui rejoignent et endort (`p.absent`) ceux qui se déconnectent | Passe les entrées à `sim.js` et affiche ; appelle `sons.evenements()` à chaque pas |
| `sons.js` | Bruitages synthétisés (Web Audio), mèche partagée, spatialisation stéréo, limitation des voix, musique adaptative, déverrouillage du son | **Lit** les événements, n'écrit jamais l'état ; s'appuie sur `window.Sound` sans le modifier ; testé avec un faux contexte audio |
| `manette.html` | Téléphone : choix du personnage, stick à 4 directions, bouton bombe | |
| `amis.js` | Liste des personnages | |
| `../commun/net2.js` | Réseau v2 : canal rapide + canal fiable, ping, reconnexion | Partagé, à proposer au kart et à l'atelier |

Le jeu réutilise des fichiers du kart sans les copier : `../kart/vendor/three.module.min.js`, `../kart/vendor/supabase.js`, `../kart/config.js`, `../kart/music.js` et les portraits `../kart/persos/`.

## Protocole manette ↔ télé

Toutes ces données passent par `Net2Hub` / `Net2Link`, sur le canal de salle `villersboum-CODE`.

| Sens | Message | Canal |
|---|---|---|
| tél → télé | `{t:"in", q, h, b, x}` : numéro de séquence, direction tenue (0 à 4), compteur d'appuis bombe (ou « lancer » du crabe), compteur d'appuis action. Envoyé à chaque changement, puis toutes les 50 ms tant qu'une direction est tenue, et toutes les 250 ms au repos. Un appui est renvoyé 2 fois (+30 ms, +90 ms) | rapide |
| tél → télé | `{t:"join", char, nom}`, `{t:"quitter"}`, `{t:"ou"}` (où suis-je ?), `{t:"go"}` (lancer, chef seulement) | fiable |
| tél → télé | `{t:"equipe"}` (changer d'équipe, dans la salle), `{t:"reglage", cle, v}` (`lieu`, `mode` ou `equipes`, chef seulement) | fiable |
| télé → tél | en plus dans `moi` : `mode`, `equipe` (nom), `reg` (réglages), `retour` (secondes avant de revenir), `roi`, `regne` | fiable |
| tél → télé | `{t:"tap", n}` : appui du test de latence « toucher → télé » (la télé allume un carré blanc et répond `tapack`) | rapide |
| télé → tél | `{t:"moi", numero, couleur, forme, nom, char, phase, enJeu, vivant, chef, score, pris, crabe, recharge, portee, bombesMax, vitesse, vitesseNiv, pouvoirs}`. `crabe` : le joueur éliminé est un crabe ; `recharge` : secondes avant le prochain lancer du crabe (0 = prêt), la manette décompte seule entre deux messages ; `pouvoirs` : `{pied:true…}`. Renvoyé à chaque changement (comparaison toutes les 250 ms, 4 par seconde au plus et par joueur) | fiable |
| télé → tél | `{t:"moi", nouveau:true, phase, pris}` : la télé ne connaît pas ce téléphone (écran rechargé). La manette se réinscrit seule avec le choix gardé dans `localStorage` | fiable |
| télé → tél | `{t:"buzz", p}` : motif de vibration, accompagné d'un flash à l'écran (blanc = pose, vert = bonus, rouge = mort) | rapide |
| télé → tél | `{t:"pris", pris}` : personnage déjà choisi par quelqu'un d'autre | fiable |
| télé → tél | `{t:"test", on}` : active / désactive l'écran du test de latence ; `{t:"tapack", n}` : accusé d'un `tap` | fiable / rapide |
| les deux | `{t:"ping", id, t0, rtt, rk}` / `{t:"pong", id, t0}` : gérés dans `net2.js`. Le téléphone annonce son dernier aller-retour (`rtt`, mesure `rk`), la télé en garde 30 et calcule médiane, p95 et pertes (trous dans `id`) | rapide |

Un joueur éliminé devient crabe et garde exactement les mêmes messages : `h` le fait tourner sur l'anneau de murs, `b` lance une bombe (l'état du crabe est dans `p.crabe`, voir CONCEPTION.md §11). Un téléphone qui rejoint pendant une manche entre dans l'arène pendant les premiers 40 % (sinon en crabe) ; s'il se déconnecte, son personnage s'endort, puis devient crabe au bout de 10 s.

Côté télé, un paquet `in` dont le numéro de séquence est périmé est ignoré. Les appuis se comptent par différence des compteurs (`(cnt - dernier) & 255`) : un paquet perdu ne fait donc jamais perdre un appui.

### Réseau (`commun/net2.js`) : ce qui se passe quand ça coupe
- Le téléphone surveille son lien toutes les 500 ms. Canal fermé, `pc.close()`, ou plus rien reçu en direct depuis 3,5 s : il passe en **relais** tout de suite (le jeu continue, plus lent) et relance une connexion directe (attente 300 ms, puis 1 s, 2 s… 6 s ; remise à zéro quand le lien a tenu 5 s). Il se reconnecte aussi au retour de veille, au retour du réseau et à la restauration de la page.
- Chaque tentative a un numéro de génération `g` : la réponse ou les candidats ICE d'une tentative abandonnée sont ignorés. Chaque chargement de la manette a un identifiant de session `sid` : un `hello` de la même session (relais Supabase reconnecté) garde le lien direct ; une autre session (page rechargée) repart de zéro.
- La télé retire un téléphone muet depuis 8 s (`onLeave`, `connecte = false`) mais **garde la place** : le même `pid` qui revient reprend son numéro, sa couleur et son score. `onJoin(pid, nouvelle)` : `nouvelle` = vrai si les compteurs de la manette ont redémarré (la télé remet `lastQ` et `lastB` à zéro).
- En salle d'attente, un fantôme (téléphone parti) libère son personnage si un autre téléphone le choisit.
- Test de latence : touche **F3** puis **T** (ou `?test=latence` sur la télé) ; la manette affiche un écran de test (aussi avec `manette.html?r=CODE&test=latence`).

