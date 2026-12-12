# Villers Boum ! — guide de développement

Le jeu de bombes en arène de villers-jeux. Les règles, les arènes et les choix techniques sont dans [CONCEPTION.md](CONCEPTION.md). Ce fichier explique comment le code est rangé et comment le tester.

## Lancer

```bash
# depuis la racine du dépôt
python -m http.server 8765
```

- Écran télé : <http://localhost:8765/boum/>
- Manette : `http://<ip-du-pc>:8765/boum/manette.html?r=CODE`. Le plus simple est de scanner le QR code affiché sur la télé.
- **Mode démo** : `boum/?demo=12&niveau=2` lance directement une manche avec 12 bots (niveaux 0 à 2).
- `boum/?salle=ABCD` impose le code de salle, ce qui est pratique pour les tests.
- Son : tout est synthétisé (aucun fichier audio). Sur la télé, **M** coupe le son, **+** et **-** règlent le volume. Si la manche est lancée depuis un téléphone, un clic sur la télé est nécessaire une fois (message « Cliquez pour activer le son »). `VB.sons.cpt` (console) compte les sons joués et refusés.
- Au clavier : flèches + Espace, et Z Q S D + E pour un second joueur. Entrée lance la manche, Échap revient à la salle d'attente, F3 affiche la latence de chaque joueur.
- Pour essayer vite la fin de partie, dans la console : `VB.R.MANCHES_PAR_PARTIE = 1` (podium dès la fin de la manche) ou `VB.S.etat.chrono = VB.S.etat.duree / 2` (mort subite immédiate).

## Tester

```bash
cd boum
npm test                                   # tests de la simulation (Node, sans navigateur) : socle + règles V1 (tests/v1.test.js)
node outils/partie-bots.mjs                # manches complètes entre bots : durée, mort subite, vainqueur, morts (suicides,
                                           # chutes, victimes des crabes), poussées, lancers, points, temps de calcul par pas
node outils/capture.mjs "http://127.0.0.1:8765/boum/index.html?demo=20" 12 demo.png "VB.S.etat.bombes.length"
node outils/e2e.mjs http://127.0.0.1:8765/boum/ ./captures   # télé + téléphone reliés par le vrai réseau
```

Pour les captures : `?lod=0|1|2` impose le niveau de détail des personnages, `?auto=0` coupe le déclassement automatique, `?hd` garde la pleine définition (sinon réduite en rendu logiciel). Dans la console, `VBrendu.stats()` donne les appels de dessin et les triangles de la dernière image.

Les deux derniers outils pilotent un Chrome sans interface. Ils cherchent Chrome à l'emplacement Windows standard ; ailleurs, donnez son chemin dans la variable `CHROME`. Le jeu n'a aucune dépendance ni étape de compilation : `package.json` ne sert qu'à `npm test`.

## Organisation du code

| Fichier | Rôle | Règle |
|---|---|---|
| `regles.js` | Toutes les valeurs réglables | Aucune valeur de réglage en dur ailleurs |
| `arenes.js` | Génération des arènes (aussi `areneDepuisTexte` pour les tests) | Pur, déterministe |
| `sim.js` | Simulation : `step(etat, entrees, dt)` renvoie les événements ; aussi `ajouterJoueur`, `classement`, `pointsManche` (contrat complet : CONCEPTION.md §11) | **Aucun DOM ni Three.js**, déterministe, testé |
| `bots.js` | Joueurs automatiques | Lit l'état, renvoie une entrée comme un joueur |
| `rendu.js` | Affichage Three.js : caméra, calques (« c'est moi »), bombes, bonus, blocs, mort subite, crabes, personnages et niveaux de détail ; `ajouterJoueur`, `precharger`, `gel` (arrêt sur image), `stats()` | **Lit** l'état, ne l'écrit jamais |
| `decors.js` | Arène « Plage et cabines » construite par code (sable, cabines rayées, châteaux de sable, parasols, mer) | InstancedMesh et textures canvas |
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
| tél → télé | `{t:"in", q, h, b, x}` : numéro de séquence, direction tenue (0 à 4), compteur d'appuis bombe, compteur d'appuis action. Envoyé à chaque changement, puis toutes les 50 ms tant qu'une direction est tenue, et toutes les 250 ms au repos | rapide |
| tél → télé | `{t:"join", char, nom}`, `{t:"quitter"}`, `{t:"ou"}` (où suis-je ?), `{t:"go"}` (lancer, chef seulement) | fiable |
| télé → tél | `{t:"moi", numero, couleur, forme, nom, char, phase, enJeu, vivant, chef, score, pris}` | fiable |
| télé → tél | `{t:"buzz", p}` : motif de vibration, accompagné d'un flash à l'écran | rapide |
| télé → tél | `{t:"pris", pris}` : personnage déjà choisi par quelqu'un d'autre | fiable |
| les deux | `{t:"ping"}` / `{t:"pong"}` : gérés dans `net2.js` | rapide |

Un joueur éliminé devient crabe et garde exactement les mêmes messages : `h` le fait tourner sur l'anneau de murs, `b` lance une bombe (l'état du crabe est dans `p.crabe`, voir CONCEPTION.md §11). Un téléphone qui rejoint pendant une manche entre dans l'arène pendant les premiers 40 % (sinon en crabe) ; s'il se déconnecte, son personnage s'endort, puis devient crabe au bout de 10 s.

Côté télé, un paquet `in` dont le numéro de séquence est périmé est ignoré. Les appuis se comptent par différence des compteurs (`(cnt - dernier) & 255`) : un paquet perdu ne fait donc jamais perdre un appui.
