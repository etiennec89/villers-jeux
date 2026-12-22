# Reprise du projet, pour Etienne

Salut Etienne ! Tout le travail d'Aurel est maintenant sur `main`. Il est fusionné avec tes commits du 22/12 au soir (`7ee56e2`) : la Boussole est là, et tes essais Lego et lisses restent dans ta branche `lego`. État au 22/12/2026.

## En bref

- **Un nouveau menu**, avec Villers en 3D en fond. Un téléphone peut choisir et lancer le jeu.
- **12 nouveautés à jouer**, en plus du kart, de l'Atelier et de Boum : la liste est dans [README.md](README.md).
- **De nouveaux personnages simplifiés**. Si tu préfères les anciens, voir juste en dessous.
- **Le kart** : départ aux feux, objets de la plage normande, circuits et karts redessinés.
- **On peut jouer sans Internet**, avec un ordinateur comme serveur : [serveur/README.md](serveur/README.md).
- **Le détail** de ce qui change est dans [CHANGELOG.md](CHANGELOG.md).

## Les nouveaux visages ne te plaisent pas ?

Rien n'est supprimé, tes modèles et tes portraits sont toujours là.

- Pour essayer : menu, bouton **« Personnages »**, puis « anciens », pour tous ou ami par ami.
- Pour l'imposer à tout le monde : écrire `PAR_DEFAUT = "anciens"` dans [commun/avatars/choix.js](commun/avatars/choix.js).

## Récupérer le projet

```bash
git checkout main
git pull
```

Si tu as des changements pas encore envoyés, fais d'abord un commit, puis `git pull --no-rebase`. En cas de conflit, demande à Claude Code de fusionner en gardant les deux.

Pour jouer chez toi, double-clique sur `serveur/Lancer Villers Jeux.bat` (il faut [Node.js](https://nodejs.org), gratuit). Le menu s'ouvre et les téléphones du même Wi-Fi peuvent jouer.

## Revenir à l'ancien site

L'ancienne version complète est le commit `7ee56e2`. Si quelque chose ne va pas, demande à Claude Code : « remets le site comme au commit 7ee56e2, avec un nouveau commit, sans effacer l'historique ». On pourra ainsi retrouver la nouvelle version ensuite. Jamais de `git push --force`.

L'adresse du site, le QR code, Supabase et les `config.js` n'ont pas changé.

## Ce qui touche ton code

| Où | Quoi |
|---|---|
| `kart/jeu.js`, `kart/tracks.js` | règles, départ, caméra, objets et circuits retouchés ; le rendu, les objets, les karts et les abords sont maintenant dans `rendu.js`, `objets.js`, `carrosserie.js`, `abords.js` et `formes.js` |
| `kart/pilots.js` | charge le nouvel avatar ou l'ancien modèle, selon le choix |
| `kart/manette.html` | jauge de départ, nouvelles icônes |
| `atelier/` | écrans agrandis, classement final, galerie ; un joueur parti ne bloque plus la partie |
| `index.html` | remplacé par le nouveau menu ; la liste des jeux est dans `accueil/jeux.js` |
| `outils/tests-kart/` | tes tests marchent maintenant sans playwright ni chemins à adapter ; `srv.sh` n'est plus nécessaire |

La Boussole s'ouvre à l'adresse `boussole/`, mais n'a pas encore de tuile. Pour l'ajouter au menu : une ligne dans `accueil/jeux.js`, puis le dossier dans `commun/salon.js` et `manette.html` (voir « Ajouter un jeu » dans [ARCHITECTURE.md](ARCHITECTURE.md)).

## Les infos privées

Les prénoms, la date et le lieu ne sont **plus dans le code**, car le dépôt est public. Ils viennent d'un fichier `.env` qu'Aurel te donne en privé. Pose-le à la racine du projet, ou charge-le sur le site par « Fichier privé », en bas du menu. Sans lui, tout marche, les clins d'œil restent simplement neutres. **Ne l'envoie jamais sur GitHub.**

## Pas encore vérifié

- **De vrais téléphones**, iPhone compris, et le Wi-Fi d'une vraie soirée. Tout a été testé dans Chrome, avec des téléphones simulés.
- **Les sons** : personne ne les a écoutés.
- **Une télé modeste** : la balade à quatre vues et le kart à quatre joueurs sont les plus gourmands.
- **Le Dico des menteurs** : les 260 entrées ont été relues une par une, mais surtout de mémoire ; une trentaine seulement ont été vérifiées en ligne.

## Encore en chantier

- Kart : fluidité à 2 et 4 joueurs.
- Relecture de la balade, de Boum et du kart : Aurel continue sur la branche `contributions`.
- Un circuit de kart dans les rues de Villers.
