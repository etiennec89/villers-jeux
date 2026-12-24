# Les jeux de Villers

Des jeux de soirée à jouer à plusieurs : le jeu s'affiche sur un **grand écran** (un ordinateur branché à la télé) et chacun joue avec **son téléphone comme manette**. On scanne un QR code une seule fois, il n'y a rien à installer.

## Les jeux

| Jeu | Joueurs | En deux mots |
|---|---|---|
| 🏎️ [**Villers Kart**](kart/) | 1 à 4, plus des robots | Course en 3D sur six circuits normands, du Grand Tour de la vraie ville de Villers au Mont-Saint-Michel, objets de la plage normande, dérapages et turbos |
| 💣 [**Villers Boum !**](boum/) | 2 à 32, plus des robots | Arène à bombes : six décors, équipes, couronne, et les éliminés reviennent en crabes |
| 🥊 [**La Bagarre des Cabines**](bagarre/) | 2 à 8, plus des robots | On se trempe à coups de frite et de seau d'eau, on s'abrite derrière son bouclier, et BAM ! à la mer |
| 🎓 [**Le Grand Quiz de la Digue**](quiz/) | 2 à 24 | Huit épreuves, 420 questions, seul ou en équipe |
| ☕ [**Le Plus probable**](probable/) | 3 à 20 | « Qui est le plus susceptible de… ? » : votes, paris et duels |
| 🎨 [**L'Atelier de Villers**](atelier/) | 2 à 20 | Un mot, tout le monde dessine, puis on note |
| 🗺️ [**Balade à Villers**](villers/) | 1 à 16 | La ville en 3D, à pied ou à vélo : chasse au trésor, ammonites cachées, et chaque lieu ouvre un jeu |
| 🎺 [**Blind test de la plage**](musique/) | 2 à 24 | YouTube, vos fichiers, le fredonnage ou des airs classiques |
| 🎭 [**L'Imposteur**](imposteur/) | 3 à 16 | Tout le monde a le même mot, sauf un |
| 📖 [**Le Dico des menteurs**](menteurs/) | 3 à 16 | Inventer une fausse réponse et la faire croire aux autres |
| 🎯 [**Pétanque sur la digue**](petanque/) | 1 à 12, plus des robots | On lance avec le bras, téléphone en main, ou d'un geste du doigt ; la tribune parie |
| 🎾 [**Le tennis de la rue des Tennis**](tennis/) | 1 à 8, plus des robots | Le court à sa vraie place ; simple, double, ou « roi du court » à partir de cinq |
| 🎣 [**La pêche en Hobie Cat**](peche/) | 1 à 8, plus des robots | Chacun son catamaran : trouver les bancs, ferrer quand le téléphone vibre, mouliner sans casser la ligne |
| 🐟 [**La pêche au trémail**](tremail/) | 1 à 8, plus des robots | Les pieds dans l'eau, chacun son filet : taper pile au bon moment, éviter les pièges, remonter le filet le premier |
| ⛵ [**La régate de Villers**](regate/) | 1 à 8, plus des robots | Trois parcours de bouées devant la digue, écran partagé, vent, risées et seaux d'eau |
| 🥞 [**Coup de feu au Mermoz**](creperie/) | 1 à 8, plus des robots | Tous en cuisine, avec la marée et les mouettes |
| 🏖️ [**Les Jeux de la plage**](plage/) | 1 à 20, plus des robots | Un tournoi de petites épreuves sur le sable, au hasard ou au choix parmi huit |
| 💐 [**Les Mariés**](maries/) | 4 à 24 | Un duo vedette répond en secret, les invités parient |
| 🔔 [**La cérémonie**](ceremonie/) | jusqu'à 34 invités | Un mariage à l'église en trois minutes, avec livre d'or |

## Jouer en ligne

1. Ouvrir le site sur l'ordinateur branché à la télé, passer en plein écran (F11) et cliquer une fois dans la page pour activer le son.
2. Chacun scanne le QR code du menu. Le code reste le même toute la soirée : les téléphones suivent la télé d'un jeu à l'autre.
3. Choisir un jeu à la télé (flèches et Entrée, souris) ou **depuis un téléphone**. Échap ramène au menu depuis une salle d'attente.

Les téléphones peuvent être sur un autre réseau que la télé, en 4G par exemple. S'ils affichent « relais », la connexion directe n'a pas marché : on joue quand même, avec un peu plus de retard.

## Jouer sans Internet

Un ordinateur peut tout servir lui-même : double-clic sur `serveur/Lancer Villers Jeux.bat`, puis on scanne le QR code de la télé. S'il n'y a pas de Wi-Fi sur place, l'ordinateur peut en créer un. Tout est expliqué dans **[serveur/README.md](serveur/README.md)**. C'est aussi la façon la plus réactive de jouer. Seul le blind test avec YouTube a besoin d'Internet.

## Les petits plus

- **Changer les visages** : le bouton « Personnages » du menu passe des nouveaux aux anciens, pour tous ou ami par ami. Détails dans [AGENTS.md](AGENTS.md#changer-les-visages).
- **Écrire sa chasse au trésor** : `villers/editeur.html` place les étapes sur le plan et garde les énigmes, `villers/feuille.html` imprime le plan de l'organisateur et les billets à cacher.
- **Clins d'œil privés** : ils viennent d'un fichier `.env` qui n'est **jamais** dans ce dépôt public (modèle : [.env.example](.env.example)). Avec le serveur local, le poser à la racine. Sur le site en ligne, le charger par « Fichier privé », en bas du menu : il reste dans ce navigateur.

## Modifier le projet

Le site est 100 % statique (HTML, CSS, JavaScript) : on modifie un fichier et on recharge la page. Il faut un serveur local, car les modules ne se chargent pas depuis `file://` :

```bash
node serveur/serveur.mjs          # recommandé : relie aussi les téléphones, sans Internet
python -m http.server 8000        # suffit pour regarder les pages
```

| À lire | Pour |
|---|---|
| [CHANGELOG.md](CHANGELOG.md) | savoir ce qui a changé |
| [REPRISE.md](REPRISE.md) | récupérer le projet, revenir en arrière, ce qui a changé dans le code |
| [ARCHITECTURE.md](ARCHITECTURE.md) | comprendre les dossiers et le réseau, ajouter un jeu |
| [CLAUDE.md](CLAUDE.md), [AGENTS.md](AGENTS.md) | règles du projet, pour les personnes comme pour les agents |
| [outils/README.md](outils/README.md) | fabriquer personnages et décors, tester le kart |

- Travailler sur une branche, puis ouvrir une pull request : **pousser sur `main` publie le site** (GitHub Pages).
- Textes, commentaires et messages de commit en français.
- Ajouter une ligne dans `CHANGELOG.md` pour chaque changement visible.
- Pour changer les amis, suivre la liste « Ajouter un personnage » de `CLAUDE.md`.

## Crédits

- 3D : [Three.js](https://threejs.org/), livré dans `kart/vendor/`. Mise en relation des téléphones : Supabase Realtime, sans table ni donnée enregistrée.
- La ville de Villers : maisons, rues, terrains et relief © [IGN](https://geoservices.ign.fr/) (BD TOPO, Parcellaire Express, LiDAR HD, BD ORTHO), licence ouverte Etalab 2.0. Quelques lieux repérés avec [OpenStreetMap](https://www.openstreetmap.org/copyright) (© les contributeurs, ODbL).
- L'église Saint-Martin a été modelée en regardant des photos de Wikimedia Commons de Doalex, Pymouss, GFreihalter et René Hourdry (CC BY-SA). Aucune photo n'est dans le dépôt.
- Jeux, personnages, décors et textes : créations originales.
