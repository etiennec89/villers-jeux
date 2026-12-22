# Guide pour les agents (Codex, Claude Code et les autres)

Point d'entrée unique pour tout agent de code qui travaille ici. À lire dans cet ordre :

1. **[CLAUDE.md](CLAUDE.md)** : règles d'Etienne, structure, personnages, tests. Elles valent pour tous les agents.
2. **[ARCHITECTURE.md](ARCHITECTURE.md)** : contrat des jeux (réseau, kit commun, budgets, charte).
3. **[CHANGELOG.md](CHANGELOG.md)** : ce qui a changé récemment.

En cas de contradiction : la demande de la personne qui te parle, puis `CLAUDE.md`, puis `ARCHITECTURE.md`.

## L'essentiel

- Répondre, commenter et enregistrer **en français**. Questions sous forme de choix.
- Site 100 % statique, sans étape de fabrication : ce qui est dans le dépôt est ce qui est en ligne. Aucun paquet à installer.
- **Dépôt public** : aucun prénom présenté comme un couple, aucune date, aucun lieu privé. Ces valeurs viennent de `.env` par `commun/mariage.js`. Ne jamais afficher le contenu de `.env` ni des `config.js`.
- **Tout est original** : pas de personnage, nom, niveau, musique ou habillage repris d'un jeu existant.
- Rien à acheter, sons doux, humour bienveillant.

## Avant de modifier

- `git pull`, puis `git status` : quelqu'un d'autre travaille peut-être sur le même dossier. Reste dans le dossier du jeu concerné.
- `commun/` et `kart/vendor/` servent à tous les jeux : garder les fonctions existantes.
- Un fichier `A-LIRE-….md` dans un dossier est une demande en attente : la traiter, puis le supprimer.

## Avant de rendre

- Lancer les tests du dossier touché (`node --test <jeu>/tests/*.test.js`, `npm test` dans `boum/`), puis regarder de vraies captures : `GPU=1 node boum/outils/capture.mjs <adresse> <secondes> <sortie.png>`.
- Après un changement dans `commun/`, `accueil/` ou `manette.html` : `GPU=1 node accueil/tournee.mjs`, qui ouvre tous les jeux à la suite.
- Ajouter une ligne sous « En cours » dans `CHANGELOG.md`.
- Dire franchement ce qui n'a pas été testé.
- Pousser sur `main` publie le site : ne le faire que si la personne l'a demandé.

## Changer les visages

Chaque ami a deux versions 3D : le nouvel avatar (`commun/avatars/`) et l'ancien modèle (`kart/pilotes/<id>.glb`).

| Pour | Faire |
|---|---|
| Changer pour tout le monde | `PAR_DEFAUT = "anciens"` dans `commun/avatars/choix.js` |
| Changer un seul ami | `PAR_AMI = { lucie: "anciens" }` dans le même fichier |
| Changer sur une seule télé, sans code | bouton « Personnages » du menu d'accueil |
| Essayer une fois | `?anciens=1` (ou `?anciens=0`) à la fin de l'adresse d'un jeu |
| Retoucher un nouvel avatar (cheveux, tenue, lunettes, objet) | sa fiche dans `commun/avatars/fiches.js`, puis `GPU=1 node outils/avatars/planche.mjs portraits` |

Ne pas supprimer les anciens modèles : ils servent aussi de secours si un avatar ne se charge pas.
