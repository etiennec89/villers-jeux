# Reprise de la branche `contributions`

Salut Etienne ! Cette branche ajoute un nouveau jeu (**Villers Boum !**), un vrai menu d'accueil et quelques réglages du kart. Elle part de ton dernier commit de `main` (`9794290`, les pistes élaborées) et n'a aucun conflit avec lui. Ce document résume ce qui a changé, ce qui touche ton code, et comment la mettre sur `main`.

## En bref

| Quoi | Où |
|---|---|
| 💣 **Villers Boum !** : jeu d'arène à bombes, 2 à 32 joueurs + bots, mort subite, crabes, pilotes 3D debout, son synthétisé, réseau v2 | `boum/` (nouveau dossier) |
| **Menu d'accueil** : grandes tuiles au clavier (flèches + Entrée, ou 1, 2, 3), dernier jeu mis en avant, jeux à venir | `index.html` |
| **Bouton « ⌂ Menu des jeux »** sur chaque écran télé (Échap depuis la salle d'attente, touche Origine avec confirmation en partie) | `commun/menu.js` |
| **Un seul scan pour la soirée** : QR code sur l'accueil, même code de salle pour tous les jeux, les téléphones suivent la télé (menu ↔ jeux) | `commun/salon.js`, `manette.html` |
| **Réseau v2** : canal rapide + canal fiable, reconnexion sans limite, mesure de latence (utilisé par Boum seulement) | `commun/net2.js` |
| **Kart** : contre-braquage, objets de rattrapage, chargement avant l'intro, karts plus légers à dessiner | `kart/jeu.js` |
| README à jour, `.gitignore` (dossier local `.claude/`) | racine |

## Mettre la branche sur `main`

`main` n'a pas bougé depuis le départ de la branche : la fusion est une simple avance rapide.

```bash
git fetch origin
git checkout main
git merge --ff-only origin/contributions   # ou la branche de la pull request
git push origin main                         # GitHub Pages republie le site
```

Ta branche `ccr-66cf7d48-g6ons5` (Boussole) ne touche que `boussole/` : elle se fusionne sans conflit, avant ou après. Pour l'ajouter au menu, copie un bloc `<a class="jeu …">` dans `index.html` (avec son `data-jeu`, sa touche et ses couleurs `--fond/--ombre/--encre`), et ajoute sur l'écran télé de la Boussole `<script src="../commun/menu.js" data-jeu="boussole"></script>` (voir l'en-tête de `commun/menu.js` pour `VILLERS_ETAT`, facultatif).

## Ce qui touche ton code

Tout le reste est nouveau. Dans `kart/` et `atelier/`, seules ces lignes changent :

**`kart/jeu.js`**
1. **Contre-braquage en dérapage** (`want` dans `stepKart`) : braquer à l'opposé ouvre plus franchement la courbe (`0.82` au lieu de `0.6` pour `t < 0`), jusqu'à aller presque droit, sans sortir du dérapage. Vérifié en simulation : intérieur 1,28 rad/s, neutre ≈ 0,7, contre-braquage ≈ −0,1.
2. **Objets de rattrapage** (`pickItem` et `TABLE`) : la place compte davantage (`placeF * 0.9` au lieu de `0.55`) et la fusée pèse 20 au lieu de 12 pour le dernier. Bons objets (fusée, étoile, turbos, éclair, bleu, géant) : 4e ≈ 20 %, 6e ≈ 35 %, 8e ≈ 54 % (fusée ≈ 11 %).
3. **Lag au démarrage** : `prepareRace()`, appelée à la fin de `startRace`, attend les pilotes 3D (5 s au plus), compile les shaders (`compileAsync`), y compris ceux des objets et des étincelles, puis dessine une fois toute la scène pour envoyer géométries et textures au GPU. Pendant ce temps l'écran est noir avec le titre du circuit (`G.loading`), et l'intro démarre ensuite sans à-coups. Sur un GPU Intel, le gel de 3,4 s au lancement et les saccades de l'intro disparaissent.
4. **Karts plus légers** : `mergeStatic()` fusionne les pièces fixes qui partagent un matériau (carrosserie et chaque roue). Un kart passe de 85-120 à 45-60 objets dessinés, soit environ 930 → 675 appels de dessin sur la grille de départ. Le volant, la flamme, le pilote et la rotation des roues ne sont pas touchés.
5. `window.VILLERS_ETAT` (pour le bouton Menu). `VK_sim` coupe le chargement, donc tes tests restent valables.

Les pièces (+0,7 % de vitesse max par pièce, 10 au plus) existaient déjà : rien n'a changé là.

Pour annuler un point, chaque changement est isolé dans les commits « Menu des jeux et réglages du kart » et « Kart : le dérapage calcule de nouveau… ».

**`kart/index.html`, `atelier/index.html`** : `<script src="../commun/salon.js">` puis `<script src="../commun/menu.js" …>` (et `VILLERS_ETAT` dans l'atelier). Si un dossier est déployé seul, les scripts manquent et rien ne casse.

**Code de salle** (`kart/jeu.js`, `atelier/index.html`) : `room` prend d'abord `VillersSalon.code()`, le code de la soirée (gardé dans le `sessionStorage` de l'onglet, `?salle=ABCD` pour l'imposer), puis l'ancien `vk_room` / `at_room`.

**`kart/manette.html`, `atelier/joueur.html`** : une ligne, `<script src="../commun/salon.js" data-manette="kart|atelier">`. Elle écoute le canal `villers-salon-CODE` et ouvre la manette du jeu que la télé annonce. Test : `node boum/outils/e2e-salon.mjs http://127.0.0.1:8775/` (menu → Boum → menu → Kart → Atelier → menu).

**Fichiers du kart réutilisés par Boum, sans copie** : `kart/vendor/`, `kart/config.js`, `kart/music.js`, `kart/persos/`, `kart/pilotes/` et `kart/pilots.js`. Si tu changes leur interface, `cd boum && npm test` puis `?demo=8` le diront vite.

## Tester

```bash
python -m http.server 8765          # à la racine ; ouvrir http://localhost:8765
cd boum && npm test                 # 43 tests de la simulation, quelques secondes
node outils/partie-bots.mjs         # manches complètes entre bots (morts, suicides, temps de calcul)
node outils/e2e.mjs http://127.0.0.1:8765/boum/ <dossier>            # télé + téléphone dans Chrome sans interface
node outils/e2e-multi.mjs http://127.0.0.1:8775/boum/ <dossier> 6    # 6 téléphones (lancer d'abord : node outils/serveur.mjs 8775)
```

Essai rapide sans téléphone : `boum/?demo=12&niveau=2` lance une manche de 12 bots. `VB.S.etat.chrono = VB.S.etat.duree / 2` dans la console déclenche la mort subite.

## Se repérer dans Villers Boum !

- [`boum/README.md`](boum/README.md) : rôle de chaque fichier, protocole manette ↔ télé, comportement en cas de coupure.
- [`boum/CONCEPTION.md`](boum/CONCEPTION.md) : règles et valeurs, taille des arènes selon le nombre de joueurs, réseau, rendu, contrat de données entre simulation, rendu et son (§11).
- Règle d'or : `sim.js` est pure et déterministe (pas de DOM), toutes les valeurs de réglage sont dans `regles.js`, et `rendu.js` / `sons.js` lisent l'état sans jamais l'écrire.

## Pas encore vérifié en vrai

Tout a été testé dans Chrome sans interface, sur un seul PC. À essayer lors d'une vraie soirée :
- le ressenti des commandes et la latence en Wi-Fi avec de vrais téléphones (iPhone compris : pas de plein écran pour une page web) ;
- la baisse automatique de détail des personnages sur la télé ;
- le kart : contre-braquage et objets de rattrapage, en main.

## Idées pour la suite

- **Les téléphones qui suivent la télé** quand on change de jeu (aujourd'hui, chaque jeu a sa salle : il faut rescanner).
- **Passer le kart et l'atelier sur `commun/net2.js`** : [`boum/outils/PROPOSITION-KART.md`](boum/outils/PROPOSITION-KART.md) liste 8 bugs réseau trouvés dans le kart (dont la fausse pression d'objet sur un paquet en retard, `kart/jeu.js:95` sur cette branche (94 sur `main`), et les tentatives de reconnexion jamais remises à zéro, `kart/net.js`) avec les correctifs.
- **Le plus probable** et **L'imposteur** sont annoncés « bientôt » dans le menu.
- Boum : arènes V2 (Vaches Noires, Honfleur, Haras, Fête foraine, Cidrerie) décrites dans `CONCEPTION.md`.
