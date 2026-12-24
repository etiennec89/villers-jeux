# Villers Jeux — notes pour Claude Code

Jeux web d'Etienne pour ses amis à Villers-sur-Mer. L'écran télé (ou l'ordi) affiche le jeu ; chaque joueur se sert de son téléphone comme manette (lien / QR code). Hébergé sur GitHub Pages (`etiennec89/villers-jeux`, branche `main`), salles en ligne via Supabase Realtime + WebRTC.

Répondre en **français**.

Lire aussi `ARCHITECTURE.md` (règles communes, kit des nouveaux jeux). **À chaque changement visible, ajouter une ligne sous « En cours » dans `CHANGELOG.md`.** `AGENTS.md` est la porte d'entrée des autres agents (Codex…) et explique comment revenir aux anciens visages. **Infos privées** (mariage) : uniquement dans `.env`, jamais dans le dépôt.

## Règles d'Etienne (à respecter à chaque changement)

- Poser les questions sous forme de **choix**. Quand la demande est claire, **tout finir et publier** sans revenir demander une validation.
- **Tester soi-même** avant de livrer, et montrer des captures (personnages, circuits, manette).
- **Personnages et décors originaux uniquement** (pas de personnages ou marques existants).
- Sons **pas forts**.
- Kart : la caméra montre **toujours** le kart ; **aucun mur ne coupe la piste** ; une course dure **2 min 30 à 3 min 30** (le Grand Tour de Villers : 4 tours d'une minute, demandé par Etienne).
- **Ne rien acheter**, aucune API payante.
- **Garder** le dépôt GitHub, Supabase et l'adresse du lien / QR code.
- `kart/config.js` et `atelier/config.js` contiennent la vraie config Supabase : **les garder tels quels dans le dépôt**. Pour tester en local sans Supabase, utiliser une copie où le fichier vaut `window.CONFIG={};` (mode local par BroadcastChannel).
- Commits en français, puis `git push origin main` (GitHub Pages republie tout seul).

## Structure

| Dossier | Contenu |
|---|---|
| `index.html` | Menu d'accueil des jeux (tuiles, clavier) |
| `kart/` | **Villers Kart** : `jeu.js` (écran télé, circuits, course), `manette.html` (téléphone), `pilots.js` (pilotes 3D), `galeries.js` (tunnels, salles), `rendu.js` (qualité, ombres), `fusion.js` (décor groupé, allégé de loin), `carrosserie.js` (karts), `objets.js` et `icones.js` (objets), `abords.js` (bords de piste), `circuits/` (un fichier par circuit, mode d'emploi dans `circuits/A-LIRE.md`), `circuits/grandtour*.js` (**le Grand Tour de Villers** : la vraie ville, 4 tours, du matin au soir ; `outils/ville/extraire.mjs` refait `grandtour-ville.js`), `villers.js` (l'ancien Tour de Villers, en réserve), `tracks.js` (moteur, liste `AU_MENU` des six circuits proposés, les douze anciens en réserve : `kart/?tous=1`), `formes.js` (formes communes), `music.js`, `persos/` (portraits .webp), `pilotes/` (modèles .glb), `vendor/` (Three.js r160) |
| `atelier/` | **L'Atelier de Villers** : `index.html` (écran), `joueur.html` (téléphone), `persos/` (portraits plus petits) |
| `boum/` | **Villers Boum !** (bomberman, contribution d'Aurel) : voir `REPRISE.md` et `boum/outils/` ; `npm test` (66 tests) |
| `bagarre/` | **La Bagarre des Cabines** : plateformes sur la digue, 2 à 8 joueurs |
| `quiz/` | **Le Grand Quiz de la Digue** : 8 épreuves, 420 questions |
| `probable/` | **Le Plus probable** : votes, paris, duels |
| `musique/` | **Blind test de la plage** (YouTube officiel, fichiers, fredonne, airs classiques) ; `regie.html` = fenêtre de l'hôte |
| `imposteur/` | **L'Imposteur** : mot secret, débat, vote ; 3 à 16 joueurs |
| `ceremonie/` | **La cérémonie** : mariage à l'église (12 chapitres, livre d'or), voir `ceremonie/A-LIRE.md` |
| `accueil/` | Le menu : `jeux.js` = la seule liste des jeux (mettre `pret: true` pour en montrer un), essais : `node accueil/essai.mjs`, et `node accueil/tournee.mjs` (ouvre chaque jeu, un téléphone suit) à lancer après tout changement commun |
| `villers/` | **Balade à Villers** : la ville (`monde.js`, décor des autres jeux) et la promenade à plusieurs (`balade.js`), chasse au trésor, `editeur.html` + `feuille.html` (chasse maison), `visite.html` (visite solo) |
| `maries/` | **Les Mariés** : 120 questions, album, livre d'or |
| `creperie/` | **Coup de feu au Mermoz** : cuisine à plusieurs, 8 services |
| `petanque/` | **Pétanque sur la digue** : physique, robots, 3 terrains |
| `tennis/` | **Le tennis de la rue des Tennis** : simple, double, roi du court ; vrai court, vraies maisons |
| `regate/` | **La régate de Villers** : voiliers, vent, risées, 3 parcours, écran partagé jusqu'à 8 |
| `peche/` | **La pêche en Hobie Cat** : bancs de poissons, ferrage, tension de la ligne ; poissons dans `commun/plein-air/poissons.js` et `especes.js` |
| `tremail/` | **La pêche au trémail** : jeu de rythme, un seul bouton, tapes datées à l'heure de la télé (`commun/horloge.js`) |
| `menteurs/` | **Le Dico des menteurs** : 260 entrées |
| `plage/` | **Les Jeux de la plage** : tournoi de 8 petites épreuves |
| `serveur/` | Serveur local pour jouer sans Internet (`Lancer Villers Jeux.bat`) |
| `commun/plein-air/` | Le socle du tennis, de la régate, de la pêche et du trémail : déroulement (`jeu.js`), image (`vue.js`), personnages (`ami.js`), bateaux ; test de bout en bout : `GPU=1 node commun/plein-air/tests/e2e.mjs tennis` |
| `commun/` | `net2.js` (réseau v2 : canal rapide « d » + canal fiable « c », préfixes `villerskart-` / `atelier-`), `menu.js` (bouton Menu des jeux) |
| `outils/` | Outils de fabrication des pilotes 3D, tests du kart et maquettes : voir `outils/README.md` |

Boum réutilise sans copie `kart/vendor/`, `kart/config.js`, `kart/music.js`, `kart/persos/`, `kart/pilotes/` et `kart/pilots.js`.

## Ajouter un personnage (ami)

Liste des personnages, à garder dans le même ordre partout :
1. `kart/jeu.js` → tableau `PEOPLE` : `["id", "Nom", "#couleur"]`
2. `kart/manette.html` → `PEOPLE` : `["id","Nom"]`
3. `atelier/index.html` et `atelier/joueur.html` → `PEOPLE`
4. `boum/amis.js` → `AMIS`, et `commun/amis.js` (même ordre, vérifié par `node --test commun/kit/tests/`)
5. `kart/pilots.js` → ensemble `PILOTS` (sinon pas de modèle 3D, seulement le portrait)

6. `commun/avatars/fiches.js` → la fiche du nouvel avatar, puis `GPU=1 node outils/avatars/planche.mjs portraits` pour son portrait

Fichiers : `kart/persos/<id>.webp` (buste détouré 622×680), `atelier/persos/<id>.webp` (311×340), `kart/pilotes/<id>.glb` (modèle 3D compressé meshopt). Fabrication du modèle : `outils/pilotes/` (Blender + visage MediaPipe).

42 personnages (Astrid … Emeric, plus Calvin le robot). Les sept derniers n'existent qu'en style actuel (`SANS_ANCIEN`, `commun/avatars/choix.js`). César est un bébé (proportions de bébé, barboteuse jaune).

## Tester

- Serveur local : `node serveur/serveur.mjs 8765` puis `http://localhost:8765` ; il remplace Supabase, aucune config à changer.
- **Après tout changement dans `commun/`** : `node accueil/tournee.mjs` (chaque jeu s'ouvre, un téléphone suit). Tableau complet des tests dans `ARCHITECTURE.md`.
- **Tests rapides** quand on ajoute seulement des personnages ou qu'on touche à la manette : `outils/tests-kart/kquick.sh id1,id2,...` (manette + course, pilotes en jeu, Boum debout/marche + `npm test`, atelier), en parallèle, ~1 min 30.
- **Tests complets** seulement quand on touche aux circuits ou aux règles : caméra (`kt52`, et `bords.mjs` le long des murs), incohérences (`kt58`), balayage géométrique (`kt80`), pilotes test par voie (`kt81`), durée des courses (`kt2`), raccourci de la baie (`raccourci.mjs`), volume (`kt65`), décor qui change à chaque tour (`actes.mjs grandtour 4@0.36`). Un circuit se donne par son nom (`node kt80.js honfleur`) ; `TOUS=1` ajoute la réserve.
- Crochets de test dans le jeu : `VK_want`, `VK_kb`, `VK_start`, `VK_sim(secondes)`, `VK.aerial` (caméra forcée), `VK_lanes`.

## En attente / idées

- `boussole/` (**Boussole**, d'un ami) : fusionnée par Etienne, s'ouvre à l'adresse `boussole/`, pas de tuile au menu.
- Karts et personnages en briques ou « lisses » : retirés de `main` par Etienne, gardés dans la branche `lego`.
- Idée **style Lego** (personnages, circuits en tuiles, éditeur de circuits) et **map de Villers-sur-Mer** : maquettes dans `outils/maquettes/` (`maquette.html?v=perso|circuit|villers|detail|rue`, `rue2.html` = place de l'Église refaite d'après une photo Street View, caméra calée sur la photo).
- Etienne a des planches face/profil/dos (PDF) de Théo, Antoine, Clément et Christelle, gardées de côté pour plus tard.
