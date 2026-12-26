# Architecture et règles communes

Ce document sert à tous ceux qui ajoutent un jeu ou retouchent l'existant (humains et agents). Il complète `CLAUDE.md`.

## L'idée

Une soirée entre amis à Villers-sur-Mer. La **télé** (ou l'ordi) affiche le jeu, chaque **téléphone** est une manette. On scanne **une seule fois** ; les téléphones suivent la télé d'un jeu à l'autre. Le fil rouge est la ville : on se promène dans un Villers en 3D (`villers/`) et les lieux ouvrent les jeux.

Des clins d'œil privés (fête, mariage) sont cachés dans les jeux. **Prénoms, date et lieu ne sont jamais dans le dépôt, qui est public** : ils viennent du fichier `.env` (modèle `.env.example`), lus par le serveur local et exposés par `commun/mariage.js`. Sans eux, les clins d'œil restent neutres. Ne jamais les écrire dans le code, les textes, les tests, les noms de fichiers ou les messages de commit ; les tests utilisent une date et des prénoms inventés.

## Contraintes

- Site **100 % statique**, sans étape de construction, sans dépendance à installer, en français. Doit marcher sur GitHub Pages **et** hors ligne depuis le serveur local (`serveur/`). Aucune ressource externe indispensable : toute police ou image distante a un repli local.
- Three.js r160 : `kart/vendor/three.module.min.js` (et `GLTFLoader.js`, `BufferGeometryUtils.js`, `meshopt_decoder.module.js`). Ne pas en ajouter une autre copie.
- **Créations originales** : pas de personnage, marque, niveau, musique ni image d'un jeu ou d'une œuvre existants, même renommés.
- Humour bienveillant : ce sont de vrais amis, avec une grand-mère et un bébé dans la liste. Rien de sexuel, d'humiliant, ni sur le physique, l'argent ou la santé.
- Sons doux. Texte lisible à 4 mètres sur la télé (corps ≥ 24 px en 1080p). Zones tactiles ≥ 48 px. Contraste AA.
- Télé modeste : viser 60 i/s sur un GPU intégré en 1080p. Repères : < 300 appels de dessin, < 400 000 triangles, `InstancedMesh` et géométries fusionnées, une seule lumière à ombre, `setPixelRatio(min(devicePixelRatio, 1.5))`, baisse automatique de qualité si l'image dépasse 24 ms.
- Un téléphone peut se mettre en veille, perdre le réseau, recharger la page : le joueur retrouve sa place, son personnage et l'écran en cours.
- Le secret d'un joueur (mot, rôle, vote) ne part **que** vers son téléphone, jamais à l'écran ni à tous.

## Dossiers

| Dossier | Rôle |
|---|---|
| `commun/net2.js` | réseau : `Net2Hub` (télé), `Net2Link` (téléphone) ; transport serveur local, Supabase ou BroadcastChannel |
| `index.html`, `accueil/` | le menu ; `accueil/jeux.js` est la **seule liste des jeux** (nom, joueurs, lieu de la ville, `pret`, `groupe` : « gros » visible à l'ouverture, « mini » ou « bonus » rangé dans un dossier de `VILLERS_DOSSIERS`) |
| `commun/salon.js` | un seul scan pour la soirée ; tables `PAGES` et `ECRANS` ; télécommande du menu ; la télé envoie son choix de visages aux téléphones |
| `accueil/maison.mjs` | essai du bouton « maison » avec trois téléphones : seuls les deux premiers connectés l'ont (`registre()` de `commun/salon.js`, message `chefs` de la télé ; relais après 2 min d'absence) |
| `accueil/retour.mjs` | essai du bouton « maison » des téléphones et du retour à la balade (`VillersSalon.rentrer()`, `aller(jeu, "villers")`) |
| `commun/menu.js` | bouton « Menu des jeux » sur la télé ; le jeu définit `window.VILLERS_ETAT` |
| `commun/partie.js` | kit **télé** : salle d'attente, joueurs, reconnexion, bots |
| `commun/manette-kit.js` | kit **téléphone** : code, choix du personnage, reconnexion, affichage des vues, stick |
| `commun/style.css` | charte graphique commune |
| `commun/qr.js` | QR code dessiné sur place, sans Internet |
| `commun/horloge.js` | date des appuis et arbitre des buzzers, juste malgré le retard du réseau |
| `commun/amis.js` | la liste des amis (id, nom, portrait) |
| `commun/avatars/` | personnages 3D simplifiés (`avatar.js`, une fiche par ami dans `fiches.js`), portraits, choix nouveaux ou anciens visages (`choix.js`), créateur d'avatar (`createur.html`) |
| `commun/mariage.js` | clins d'œil privés : lit les valeurs fournies par le `.env`, calcule le compte à rebours ; neutre sans elles |
| `commun/modeles/` | décors 3D `.glb` (Blender) ; `commun/modeles/catalogue.js` les liste et les charge |
| `outils/ville/` | scripts Blender qui fabriquent ces décors |
| `serveur/` | serveur local (Node, sans dépendance) et partage Wi-Fi |
| `villers/` | la ville en 3D (`monde.js`, `plan.js`), la balade à plusieurs, la chasse au trésor et son atelier (`editeur.html`, `feuille.html`). Maisons : `batir.js` (murs, toits) et `facades.js` (matières), partagés avec le kart ; `villa.js` (la Villa Georges, petites formes réutilisables), `jardin.js` (son jardin). Le haras du Grand Tour est dans `kart/circuits/grandtour-haras.js` |
| `kart/`, `boum/`, `atelier/` | jeux d'origine, avec leur propre salle d'attente |
| `bagarre/`, `quiz/`, `probable/`, `musique/`, `imposteur/`, `menteurs/`, `petanque/`, `creperie/`, `plage/`, `maries/`, `ceremonie/` | jeux sur le kit commun |
| `tennis/`, `regate/`, `peche/`, `tremail/` | jeux de plein air : `commun/plein-air/` (`jeu.js` déroule la partie, `vue.js` dessine, `ami.js` les personnages) ; dans chaque dossier, `regles.js` (pur, testé), `scene.js` (image), `jeu.js` (affichages) |

Personnages 3D dans un jeu : passer par `boum/persos.js` (corps animé) ou `commun/avatars/avatar.js`. Portraits : `portrait()` du kit. Les deux respectent le choix des visages, il n'y a rien à faire de plus.

## Contrat du kit (télé)

`commun/partie.js` est un module ES. La page charge d'abord, en scripts classiques : `../kart/config.js`, `../kart/vendor/supabase.js`, `../commun/net2.js`, `../commun/salon.js`, `../commun/menu.js` (avec `data-jeu="<jeu>"`).

```js
import { creerSalle } from "../commun/partie.js";
const salle = creerSalle({
  jeu: "probable",            // identifiant = nom du dossier ; préfixe réseau « villers-<jeu>- »
  titre: "Le plus probable", accroche: "Qui est le plus susceptible de… ?",
  min: 3, max: 20,
  bots: false,                // true : boutons « + bot » et joueurs clavier dans la salle d'attente
  options: [{ id: "manches", nom: "Manches", valeurs: [5, 10, 15], defaut: 10 }],
  sur: {
    lancer(joueurs, options) {},   // le chef ou la touche Entrée lance la partie
    message(j, m) {},              // message d'un téléphone (objet JSON, déjà vérifié comme objet)
    entree(j, e) {},               // manette « stick » : e = { x, y, a, b } ; a et b = nombre d'appuis nouveaux
    arrivee(j) {}, depart(j) {},   // un joueur (re)vient ou perd le réseau pendant la partie
    retour() {}                    // retour à la salle d'attente : tout arrêter
  }
});
salle.joueurs            // [{ cle, type: "tel"|"clavier"|"bot", char, nom, img, couleur, numero, connecte, score, d: {} }]
salle.actifs()           // ceux de la partie en cours, dans l'ordre
salle.vue(j, v)          // ce que le téléphone de j doit afficher ; renvoyé tout seul s'il se reconnecte
salle.vueTous(v | (j) => v)
salle.envoyer(j, m)      // message ponctuel, canal fiable
salle.vibrer(j, motif)
salle.phase              // "salle" | "jeu" | "resultats"
salle.resultats({ classement: [{ cle, points, note }], titre })  // podium commun, puis « Rejouer » ou « Changer de jeu »
salle.finir()            // retour à la salle d'attente
salle.chef()             // premier téléphone connecté
```

Les identifiants `cle` restent les mêmes si le téléphone recharge. Un nouveau joueur qui arrive pendant une partie attend la suivante (vue « attente » fournie par le kit).

## Contrat du kit (téléphone)

```js
import { creerManette, el } from "../commun/manette-kit.js";
creerManette({
  jeu: "probable", titre: "Le plus probable",
  orientation: "portrait",         // ou "paysage" (stick)
  vues: {                          // une fonction par type de vue ; v = l'objet passé à salle.vue()
    vote(zone, v, envoyer) { zone.append(el("button", { onclick: () => envoyer({ t: "vote", pour: "astrid" }) }, "Astrid")); },
    stick: "stick"                 // vue fournie par le kit : v = { type: "stick", a: "Sauter", b: "Klaxon", info: "…" }
  }
});
```

Une vue est un objet `{ type, ... }`. Le kit la redessine quand elle change, garde le texte en cours de frappe et la position de défilement, et gère seul : code de salle, choix du personnage (déjà pris = grisé), invité, changement de personnage, veille, vibration, plein écran, latence.

## Précisions sur le kit

- Le mode d'emploi complet est en tête de `commun/partie.js` et `commun/manette-kit.js` ; l'exemple à copier est `commun/kit/demo.html` et `demo-manette.html`.
- Télé : `../commun/style.css` dans le `<head>`, puis les scripts classiques cités plus haut. Téléphone : `../kart/config.js`, `../kart/vendor/supabase.js`, `../commun/net2.js`, `../commun/salon.js` avec `data-manette="<jeu>"`.
- `entree(j, e)` : `y` est positif vers le **bas** ; `e.ta` et `e.tb` valent vrai tant que le bouton est tenu.
- Donner une `cle` différente à chaque question : elle revient avec la réponse, ce qui écarte les réponses tardives.
- Le kit ne joue pas à la place des bots : c'est au jeu de le faire.
- `commun/horloge.js` date les appuis sur le téléphone : un buzzer reste juste même avec une connexion lente.
- Serveur local pour jouer et pour tester : `node serveur/serveur.mjs <port> --silencieux`. Il remplace Supabase ; prendre un port différent par test.

## Ajouter un jeu

1. Un dossier avec `index.html` (télé), `manette.html` (téléphone), `jeu.js`, `regles.js` (logique pure, sans DOM, testable) et `tests/` (`node --test`).
2. L'ajouter dans `commun/salon.js` (`PAGES`, `ECRANS`), `manette.html` (`NOMS`) et `accueil/jeux.js`, avec une vignette 480 × 270 dans `accueil/vignettes/<jeu>.webp`. `pret: false` le cache du menu ; `?tout=1` montre tout.
3. Pour l'ouvrir depuis la balade : un lieu dans `villers/plan.js` et une invitation dans `villers/jeux.js`.
4. Un test de bout en bout avec de vrais Chrome (`boum/outils/chrome.mjs`), puis `node accueil/tournee.mjs`.

## Repère du Villers 3D

Origine = l'église Saint-Martin. `x` vers l'est, `z` vers le sud (la mer est vers `-z`), `y` en haut, unité = mètre du jeu. Les distances réelles sont réduites (×0,5 au centre, davantage pour les lieux éloignés) pour qu'une traversée à pied reste courte. Les modèles ont leur base à `y = 0`, leur façade principale vers `+z` et leur origine au centre de la base.

Données de rues : © les contributeurs d'OpenStreetMap (ODbL), à créditer dans la page `villers/`.

## Tester

| Quoi | Commande | Durée |
|---|---|---|
| Règles d'un jeu | `node --test <jeu>/tests/*.test.js` (`*.test.mjs` pour la crêperie et le serveur, `npm test` dans `boum/`) | quelques secondes |
| Rien ne se recouvre dans les salles d'attente | `node accueil/salles.mjs <dossier>` | environ 1 min |
| Un jeu en entier, télé et téléphones simulés | `node <jeu>/tests/e2e.mjs` (`villers/tests/e2e-balade.mjs` pour la balade) | environ 1 min |
| Les cas limites d'un jeu (double appui, noms hostiles, minuteur à zéro, télé rechargée, salle pleine) | `node <jeu>/tests/limites.mjs` quand il existe (`quiz/tests/e2e-limites.mjs`, `musique/tests/e2e-autres.mjs`) | 1 à 2 min |
| Le menu | `node accueil/essai.mjs` | 1 min |
| Les collisions de la ville, si un modèle de bâtiment change | relancer `node villers/outils/empreintes.mjs` | quelques secondes |
| **Tous les jeux à la suite, un téléphone suit la télé** | `node accueil/tournee.mjs [dossier] [jeu,jeu…]` | 1 min |
| Le kart | voir `outils/README.md` | 1 à 3 min |

Après un changement dans `commun/`, lancer la tournée : elle ouvre chaque jeu pour de vrai et signale la moindre erreur.

- Sans dépendance : `node boum/outils/serveur.mjs <port> .` puis `boum/outils/capture.mjs` et `chrome.mjs`. Rendu logiciel par défaut (lent) ; `GPU=1` devant la commande utilise la vraie carte graphique, à préférer pour les captures 3D et pour juger la fluidité.
- Un script de mesure ou de test vise une minute au plus ; ce qui est indépendant tourne en parallèle.
