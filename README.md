# Les jeux de Villers

Des jeux de soirée à jouer à plusieurs : le jeu tourne sur un **grand écran** (ordinateur branché à une télé ou à un vidéoprojecteur) et chaque joueur se sert de **son téléphone comme manette**, en scannant un QR code. Il n'y a rien à installer.

| Jeu | Dossier | En deux mots |
|---|---|---|
| 🏎️ **Villers Kart** | [`kart/`](kart/) | Course de karts en 3D, de 1 à 4 joueurs plus des bots (8 karts), 12 circuits, objets, dérapages et turbos. Les pilotes sont les amis, modélisés en 3D. |
| 💣 **Villers Boum !** | [`boum/`](boum/) | Jeu d'arène à bombes, de 2 à 32 joueurs plus des bots : on pose des bombes, on casse les cabines, on ramasse les bonus, et les éliminés reviennent en crabes. Ultra réactif. |
| 🎨 **L'Atelier de Villers** | [`atelier/`](atelier/) | Jeu de dessin jusqu'à 20 joueurs : un joueur tiré au sort choisit un mot, tout le monde le dessine sur son téléphone, puis chacun note les dessins des autres de façon anonyme. |

La page d'accueil ([`index.html`](index.html)) présente les jeux en grandes tuiles, au clavier (flèches + Entrée, ou 1, 2, 3). Dans chaque jeu, le bouton « ⌂ Menu des jeux » (ou Échap depuis la salle d'attente) y ramène.

Les règles détaillées, les commandes et les solutions en cas de problème se trouvent dans le mode d'emploi de chaque jeu : [`kart/LISEZ-MOI.txt`](kart/LISEZ-MOI.txt), [`atelier/LISEZ-MOI.txt`](atelier/LISEZ-MOI.txt) et [`boum/README.md`](boum/README.md) (avec sa conception complète dans [`boum/CONCEPTION.md`](boum/CONCEPTION.md)).

---

## Jouer

1. Ouvrez le site sur l'ordinateur branché à l'écran, passez en plein écran (F11) et cliquez une fois dans la page pour activer le son.
2. Chaque joueur scanne **une seule fois** le QR code de la page d'accueil (ou ouvre `manette.html` et tape le code). Le code reste le même toute la soirée : quand la télé change de jeu ou revient au menu, les téléphones ouvrent tout seuls la bonne manette (`commun/salon.js`).
3. Choisissez un jeu sur la télé, puis suivez les instructions à l'écran.

Les téléphones n'ont pas besoin d'être sur le même Wi-Fi que la télé, puisque le site est en ligne : la connexion passe par Internet (signalisation Supabase), en direct quand c'est possible, sinon relayée par Supabase (un peu plus de latence, indiquée « relais » sur la manette). Le même Wi-Fi n'est nécessaire que pour un serveur lancé en local.

Villers Kart se joue aussi au clavier, sans téléphone : les flèches pour conduire, Espace pour déraper, X pour utiliser l'objet.

## Lancer le projet en local

Le projet est un site **100 % statique** (HTML, CSS et JavaScript, sans étape de compilation). Les modules ES ne se chargent pas depuis `file://`, il faut donc passer par un petit serveur HTTP :

```bash
# à la racine du dépôt
python -m http.server 8000
# ou : npx serve .
```

Ouvrez ensuite <http://localhost:8000>.

**Tester seul sur un ordinateur :** ouvrez l'écran de jeu dans un onglet et la manette dans un autre (`kart/manette.html`, `boum/manette.html` ou `atelier/joueur.html`), en saisissant le code de la salle. Les échanges passent alors par le Realtime de Supabase. Si `SUPABASE_URL` est vide dans `config.js`, ils passent par `BroadcastChannel`, entre onglets du même navigateur.

**Tester avec un vrai téléphone :** le téléphone doit pouvoir joindre le serveur, donc être sur le même réseau Wi-Fi. Ouvrez l'adresse IP locale de l'ordinateur (par exemple `http://192.168.1.20:8000`).

## Comment ça marche

```
 Téléphone (manette)                         Grand écran (jeu)
 kart/manette.html     ──┐               ┌── kart/index.html  + jeu.js
 atelier/joueur.html   ──┤               ├── atelier/index.html
                         │               │
                         ▼               ▼
          1. Signalisation : Supabase Realtime (sans table)
          2. Connexion directe WebRTC (DataChannel), faible latence
             └─ si elle échoue : les messages passent par le canal Supabase
```

- **Réseau** : Villers Boum ! utilise `commun/net2.js`, une version 2 du réseau (canal rapide sans renvoi pour les commandes + canal fiable pour les menus, reconnexion automatique, mesure de latence). Le kart et l'atelier utilisent encore leur `net.js` ; la migration est décrite dans [`boum/outils/PROPOSITION-KART.md`](boum/outils/PROPOSITION-KART.md).
- **Réseau (kart, atelier)** : `net.js` établit la connexion. Les messages trop gros sont découpés puis réassemblés. Si une manette indique « relais » au lieu de « direct », c'est que la connexion directe a échoué et que les messages passent par Supabase : le jeu fonctionne quand même, avec un peu plus de latence.
- **3D** : [Three.js](https://threejs.org/), livré dans `kart/vendor/` sans CDN ni npm. Les pilotes sont des fichiers `.glb` compressés avec meshopt.
- **Audio** : `orchestre.js` et `music.js` jouent la musique à partir d'échantillons d'instruments (`sons/`, listés dans `sons/manifest.json`).
- **Supabase** : seul le Realtime est utilisé. Le jeu ne crée aucune table et n'enregistre aucune donnée.

## Arborescence

```
.
├── index.html            Accueil : menu des jeux (tuiles, navigation au clavier), QR code de la soirée
├── manette.html          Page « salon » du téléphone : attend que la télé choisisse un jeu
├── commun/               Fichiers partagés entre les jeux
│   ├── menu.js           Bouton « Menu des jeux » sur chaque écran télé
│   ├── salon.js          Un seul scan pour la soirée : les téléphones suivent la télé d'un jeu à l'autre
│   └── net2.js           Réseau v2 (utilisé par Villers Boum !)
├── .nojekyll             Le site est servi tel quel par GitHub Pages
├── kart/                 Villers Kart
│   ├── index.html        Écran principal (grand écran)
│   ├── manette.html      Manette sur téléphone (à l'horizontale)
│   ├── jeu.js            Boucle de jeu : course, écran partagé, bots, objets, caméra
│   ├── tracks.js         Les circuits : tracés, loopings, ponts, décors
│   ├── portart.js        Décors détaillés du Port d'Honfleur
│   ├── pilots.js         Chargement et animation des pilotes 3D (pilotes/*.glb)
│   ├── robots.js         Robots Wandercraft : montures Eve, Atalante et pilote Calvin
│   ├── pilotes.html      Aperçu d'un pilote : pilotes.html?p=etienne
│   ├── robots.html       Aperçu d'un robot : robots.html?m=eve|atalante|calvin
│   ├── glb.html          Aperçu brut d'un fichier .glb : glb.html?p=etienne
│   ├── persos/           Portraits (.webp)
│   ├── pilotes/          Modèles 3D des pilotes (.glb)
│   ├── vignettes/        Vignettes des circuits
│   ├── sons/             Échantillons d'instruments
│   └── vendor/           three.js, GLTFLoader, meshopt, supabase-js
├── boum/                 Villers Boum ! (voir boum/README.md)
│   ├── index.html  jeu.js    Écran télé : salle d'attente, boucle à 60 Hz, interface
│   ├── manette.html          Manette sur téléphone : stick, bouton bombe, mode crabe
│   ├── sim.js  regles.js  arenes.js  bots.js   Simulation pure et testée (node --test)
│   ├── rendu.js  persos.js  effets.js  decors.js  sons.js   Affichage 3D et son
│   ├── tests/  outils/       Tests unitaires, tests navigateur (e2e), parties de bots
│   └── CONCEPTION.md         Règles, valeurs, réseau, architecture
└── atelier/              L'Atelier de Villers
    ├── index.html        Écran principal : salle d'attente, roue, galerie, podium
    ├── joueur.html       Page joueur sur téléphone : choix du mot, dessin, vote
    ├── mots.js           Liste d'idées de mots
    ├── persos/  sons/  vendor/
    └── config.js  net.js  orchestre.js  music.js
```

## Configuration

Chaque jeu a son propre `config.js` (les deux fichiers sont identiques aujourd'hui) :

```js
window.CONFIG = {
  SUPABASE_URL: "https://<projet>.supabase.co",
  SUPABASE_KEY: "<clé publishable>",
  ADMIN_PASS: "..."
};
```

- La clé `publishable` de Supabase est faite pour être publique, ce n'est pas un secret.
- Si le Realtime ne se connecte pas, vérifiez dans Supabase → *Project Settings* → *Realtime* que l'accès public aux canaux est autorisé.

## Mise en ligne

- **GitHub Pages** : le fichier `.nojekyll` indique que le dépôt est servi tel quel. Un push sur la branche publiée suffit à mettre le site à jour.
- **Netlify** (autre option, décrite dans les `LISEZ-MOI.txt`) : glissez le dossier `kart/` ou `atelier/` sur Netlify (*Add new site* → *Deploy manually*). Chaque dossier est autonome et peut être déployé seul.

## Contribuer

- Travaillez sur une branche, jamais directement sur `main`, puis ouvrez une pull request.
- **Fichiers en double** : chaque jeu est autonome, donc plusieurs fichiers existent dans les deux dossiers. `net.js`, `orchestre.js`, `config.js`, `vendor/supabase.js` et `sons/` sont identiques dans `kart/` et `atelier/`. Une correction faite dans l'un doit être reportée dans l'autre. `music.js`, lui, est propre à chaque jeu.
- Villers Boum ! réutilise des fichiers du kart sans les copier (`kart/vendor/`, `kart/config.js`, `kart/music.js`, `kart/persos/`, `kart/pilotes/`, `kart/pilots.js`) : un changement de ces fichiers peut le toucher. `cd boum && npm test` vérifie la simulation en quelques secondes.
- Pas de dépendances ni de build : on modifie les fichiers et on recharge la page. Pensez à vider le cache, ou faites Ctrl+F5, après avoir modifié un module.
- Avant de proposer une modification de Villers Kart, testez-la au clavier sur au moins un circuit et avec une manette dans un second onglet.
- Les textes du jeu et les messages de commit sont rédigés en français.
