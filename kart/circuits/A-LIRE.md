# Un circuit, un fichier

Chaque circuit du menu a son fichier ici (`honfleur.js`, `bocage.js`, `neiges.js`, `merveille.js`, `nocturne.js`). Le Tour de Villers suit le même modèle dans `../villers.js`.

- **Changer le menu** : liste `AU_MENU` dans `../tracks.js`.
- **La réserve** : les douze circuits d'avant sont toujours là, jouables avec `kart/?tous=1`. Pour en remettre un au menu, ajouter son nom à `AU_MENU`.
- **Ajouter un circuit** : créer le fichier, l'ajouter à `liste.js` et à `AU_MENU`, puis refaire son image : `GPU=1 node outils/tests-kart/vignettes.mjs <nom>`.

## La fiche (export par défaut)

| Champ | Sens |
|---|---|
| `id, name, emoji, mot, music` | nom de code, nom affiché, une phrase courte pour le menu, musique (`music.js`, `orchestre.js`) |
| `type` | `closed` (3 tours) ou `p2p` (une seule descente en 3 sections, longueur `p2pLen`) |
| `path` | `[longueur, virage en degrés, pente à la fin, genre, largeur]` ; la boucle se referme toute seule, donc viser environ ±360° au total et revenir près du départ |
| genres | `ramp` tremplin, `bump` bosse, `loop`, `cork` vrille, `helix` spirale, `pont` rivière dessous, `tunnel`, `salle` bâtiment traversé, `mur` montée raide, `bateau`, `vide` saut au-dessus de l'eau, `plongee` sous l'eau, `raccourci` bas-côté élargi à l'intérieur du virage |
| `lenK` | longueur du tour : 1 = 1 800 m |
| `w, elargi, bas` | largeur (`w` × 1,5 = mètres ; 13 à 15 sur les circuits du menu, pour une dizaine de karts de front ; la taille des karts est `TAILLE` dans `../jeu.js`), élargissement en ligne droite (0,34 par défaut), largeur du bas-côté (3,2 m) |
| `slopeK, bank, penche(r, i, segs)` | force des pentes, des virages relevés |
| `piste` | revêtement `{ base, motif, rive, axe, fleche }` ; motifs : dalles, paves, terre, glace, basalte, bitume, planches |
| `points` | à la place de `path`, un tracé posé sur un plan : `[x, z, rayon du virage, hauteur, { l: largeur, g: genre }]` (voir `grandtour-trace.js`) |
| `tours, arrivee` | nombre de tours (3 par défaut) ; fraction du tour où se trouve l'arrivée du dernier tour, si elle n'est pas au départ |
| `sols` | revêtement de certains tronçons : `[premier, dernier, piste]` |
| `cotes` | couleur du bas-côté de certains tronçons : `[premier, dernier, couleur, couleur]` |
| `bords` | bordure de certains tronçons à la place de la rambarde : `[premier, dernier, { h, e, c, dessus, dessin(g, l, h), long }]` |
| `lumiere, horizon, genre` | soleil et ciel, silhouette au loin, matière du sol (voir `../rendu.js`) |
| `envols` | tremplins de vol, en fraction du tour |
| `abords` | objets au bord de la route (format de `THEMES`, `../abords.js`) ; `ajouterObjets()` pour en fabriquer |
| `tunnel, salle` | styles de `../galeries.js` |
| `eauCouleur, eauPont, pierre, navire, mouettes, sansFleurs, night, ice, fixed, obst` | détails |
| `vignette` | point de vue de l'image du menu : `[fraction du tour, recul, côté, hauteur]` |

## `creer(K)` : ce que le circuit fait lui-même

`K` donne la piste (`n, px, py, pz, tx, tz, nx, nz, ry, HW, HB, HB0, segs, marks, SPACING, groundY, at(i, côté, hauteur), near(x, z, rayon)`). Tout ce qu'il rend est facultatif :

- `hauteur(x, z, i, d, h)` : le sol (`i` = point de piste le plus proche, `d` = distance, `h` = hauteur ordinaire).
- `teinter(x, z, h, pente, couleur)` : sa couleur.
- `sol(x, z)` : hauteur où poser un objet, si elle diffère du terrain.
- `aLeau(x, z)`, `sansTribune(i, côté)` : endroits à laisser libres.
- `journee(u)` : la lumière selon l'avancée de la course (0 à 1), format de `heureDuJour()` dans `../rendu.js` ; `tour(k, t)` : prévient que le premier joueur entame le tour k (le décor peut changer) ; `sansPanneau(x, z)`, `sansFanion(i)`.
- `accelerateurs, pieces` : `[{ s, d }]` en plus.
- `plage(s, d)` : 0 normal, 1 bas-côté roulant à pleine vitesse, 2 très lent ; avec `ouverte(dans)`, `baieS`, `annonce` pour un raccourci qui s'ouvre et se ferme.
- `decorer(D)` : construit le décor (`D.group, D.anim, D.at, D.R, D.terrainH, D.frame, D.posAt, D.clear`) et rend `{ monuments, reserves, obstacles }` ; un obstacle : `{ s, d, m, r, bouge: (t) => ({ s, d, h, cap, actif, visible }) }`.

## Ce qui fait un bon circuit

1. **Un lieu reconnaissable en une image**, visible depuis la piste, et **un moment fort** qu'on raconte après.
2. Un décor **dense et proche** : la rue, les murs, les arbres donnent la vitesse. Pas de grand sol vide au premier plan.
3. **Trois ou quatre ambiances dans un tour** (revêtement, largeur, bordure, lumière), pour savoir toujours où l'on est.
4. Du rythme : une ligne droite pour doubler, un enchaînement à déraper, un saut, un choix de trajectoire.
5. Règles d'Etienne : aucun mur ne coupe la piste, la caméra montre toujours le kart, une course dure 2 min 30 à 3 min 30.

## Vérifier

Depuis `outils/tests-kart/`, avec `GPU=1` (et `CARTE=forte` sur un PC à deux cartes graphiques) ; `<nom>` = nom du circuit :
`vues.mjs <nom> ciel 0 0.25 0.5 0.75`, `moments.mjs <nom>:1:course:20`, `kt80.js <nom>` (rien en travers), `kt58.js <nom>` (décor), `kt81.js <nom>` (huit trajectoires), `kt2.js <nom>` (durée), `kt52.js <nom>` (caméra), `bords.mjs <nom>` (caméra le long des murs), `fluidite.mjs <nom> 4` (temps par image).
