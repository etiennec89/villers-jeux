# Outils (personnages, décors, tests du kart, maquettes)

| Dossier | Sert à | Il faut |
|---|---|---|
| `tests-kart/` | tester le kart et l'Atelier | Node et Chrome, rien à installer |
| `avatars/` | fabriquer les nouveaux personnages et leurs portraits | Blender, Node et Chrome |
| `ville/` | fabriquer les décors de Villers et l'église | Blender |
| `pilotes/` | fabriquer un ancien modèle à partir d'une photo | Blender, Python, playwright |
| `maquettes/` | essais de style | playwright pour les captures |

Les scripts de `pilotes/` et de `maquettes/` viennent de l'environnement cloud où ils ont été écrits : beaucoup de chemins sont en dur (`/home/claude/...`, `/tmp/...`), à adapter avant de les lancer.

## `avatars/` : les nouveaux personnages

- Un ami = une fiche dans `commun/avatars/fiches.js` (cheveux, tenue, lunettes, objet). La modifier suffit, aucun modèle à refaire.
- Portraits : `GPU=1 node outils/avatars/planche.mjs portraits`. Portraits des anciens modèles : même commande avec `portraits-anciens`.
- Nouvelles pièces (une coiffure, un accessoire) : `fabrique.py`, `pieces.py`, `corps.py` et `tetes.py`, dans Blender, écrivent `commun/avatars/pieces.glb`.

## `ville/` : les décors

- `decors_*.py` (maisons, commerces, plage, nature…) et `monuments_*.py` (église dehors et dedans, mairie, fête…) fabriquent les `.glb` de `commun/modeles/`. L'usage est en tête de chaque script.
- Le catalogue à utiliser dans les jeux est `commun/modeles/catalogue.js`.

## `pilotes/` : fabriquer un ancien modèle à partir d'une photo

Il faut Python 3 avec numpy, Pillow et opencv, **Blender 4+** (gratuit), `npm i playwright` et `npx @gltf-transform/cli`.

1. **Portrait** : `portraits.py <repères.json> "<image source avec {}>" source=id ...` détoure un buste 622×680 dans `kart/persos/<id>.webp` (à partir d'une image pleine pied et des repères du visage).
2. **Repères du visage** : `fm.html` (MediaPipe Face Mesh, 478 points) ouvert par `kfm.js "?dir=...&ext=...&ids=..." sortie.json` dans Chrome sans interface. Les fichiers MediaPipe ne sont pas dans le dépôt : `npm i @mediapipe/face_mesh` et copier le dossier à côté de `fm.html` sous le nom `fm/`. Les repères des portraits sont fusionnés dans `landmarks.json`.
3. **Tenue** : une entrée par personnage dans `looks.json` (coiffure `court` / `boucles` / `long` / `chignon` / `ras`, couleur des cheveux, lunettes, haut `veste` / `pull` / `chemise` / `barboteuse`, motifs `fleurs` / `tricot` / `rayuresV`, accessoires, `bebe`, `fem`…).
4. **Modèle** : `blender -b -P build_pilot.py -- <id>` (via `runall.sh id1 id2 …`, 2 en parallèle). `build_pilot.py` construit la tête à partir de la photo et des repères, puis exécute `build_body.py` pour le corps, les vêtements et les articulations nommées que `kart/pilots.js` anime (`bassin`, `torse`, `tete`, `epaule_L/R`, `coude`, `poignet`, `doigts`, `pouce`, `hanche`, `genou`, `cheville`, `paupiere_L/R`…).
5. **Compression** : `compress.sh <ids>` (meshopt), puis copier dans `kart/pilotes/`.

Astuce couleurs de cheveux : le script éclaircit la couleur (×1,3). Pour un blond, partir d'une teinte assez foncée (ex. `#b08a4c`), sinon le résultat tourne au jaune-vert.

## `tests-kart/`

`node outils/tests-kart/<test>.js`, avec `GPU=1` devant pour la vraie carte graphique. Chaque test lance son serveur et son Chrome, sans jamais utiliser Supabase. `SORTIE=<dossier>` choisit où vont les captures, `RACINE=<dossier>` teste une autre copie du site.

- `kquick.sh id1,id2,…` : tests rapides en parallèle (`kq_phone.js` manette + course, `kmine.js` pilotes en jeu caméra rapprochée, `kstand.js` Boum debout/marche, `katl.js` atelier, `npm test` de Boum).
- `kturn.js` (rotation 8 angles), `kclose.js` (gros plans de la tête), `kgal.js` (galerie).
- Tests complets : `kt52` caméra, `bords.mjs` caméra quand le kart longe les murs, `conduite.mjs` maniabilité (angle pris et sorties de piste, avec un pilote qui réagit comme un humain), `kt58` incohérences, `kt80` balayage géométrique, `kt81` pilotes par voie, `kt2` courses, `kt65` tenue/volume, `kshot` captures (`AER=1` vue aérienne), `kperf` coût d'une image.
- `moments.mjs 0:1:course,9:1:derapage` : captures de moments choisis (circuit:joueurs:moment).
- **Circuits** : par numéro du menu ou par nom (`honfleur`, `bocage`…) ; `TOUS=1` ajoute la réserve. `CARTE=forte` : la carte graphique puissante d'un PC qui en a deux (sans cela, Chrome prend la petite, celle qu'il faut pour juger de la fluidité chez les autres).
- `mesures.mjs` : dépassements, écarts et durée des courses, au hasard fixé. `fluidite.mjs` : temps d'une image à 1, 2 et 4 joueurs.
- `vues.mjs` : captures d'endroits choisis d'un circuit. `raccourci.mjs` : temps gagné par le raccourci de la baie, et annonce de la marée toujours juste.
- Sur un PC à deux cartes graphiques, ne pas lancer `fluidite.mjs` avec `SANS_VSYNC=1` : Chrome peut perdre la carte graphique.
- `outil.mjs` et `navigateur.js` : la partie commune aux tests.

## `maquettes/`

- `maquette.html?v=perso|circuit|villers|detail|rue` : esquisses du style Lego (rendu par `kmaq.js`).
- `rue2.html` : la place de l'Église de Villers refaite en Lego, avec la caméra calée sur une photo Street View (positions données en pixels de la photo, fonctions `At`, `G`) ; rendu par `krue.js`.
