# La soirée sans Internet : le guide

L'ordinateur branché à la télé fait tout : il affiche les jeux et relie les téléphones. **Aucun Internet n'est nécessaire.** Il faut seulement que l'ordinateur et les téléphones soient **sur le même Wi-Fi**.

## Avant la soirée (une seule fois, 5 minutes)

1. Installer **Node.js** sur l'ordinateur : [nodejs.org](https://nodejs.org), version « LTS », puis « Suivant » jusqu'au bout. C'est gratuit.
2. Faire un essai complet chez soi avec un téléphone (plan A ci-dessous).
3. La première fois, Windows demande si « Node.js » peut utiliser le réseau : cocher **Réseaux privés et Réseaux publics**, puis **Autoriser**.

## Plan A : tout le monde sur le Wi-Fi de la maison

C'est le plus simple, à essayer en premier. Le Wi-Fi peut très bien ne pas avoir Internet.

1. Connecter l'ordinateur au Wi-Fi (ou à la box par câble) et le brancher à la télé.
2. Dans le dossier `serveur`, double-cliquer sur **Lancer Villers Jeux**. Une fenêtre noire s'ouvre, puis les jeux dans le navigateur. Touche **F11** pour le plein écran.
3. **Laisser la fenêtre noire ouverte** (on peut la réduire).
4. Chacun connecte son téléphone **au même Wi-Fi**, puis scanne le QR code de la télé avec l'appareil photo.
5. C'est tout : les téléphones suivent la télé d'un jeu à l'autre, sans rescanner.

Le QR ne passe pas ? Taper dans le navigateur du téléphone l'adresse affichée dans la fenêtre noire, par exemple `http://192.168.1.20:8080/`. Le téléphone trouve la télé tout seul.

## Plan B : l'ordinateur crée le Wi-Fi

Quand il n'y a pas de Wi-Fi commun, ou que celui du lieu empêche les appareils de se parler.

1. Dans le dossier `serveur`, double-cliquer sur **Partager le Wi-Fi**, lire, puis taper `OUI`.
2. Le nom du réseau, le mot de passe et un QR code s'affichent. Chaque téléphone scanne ce QR code pour rejoindre le Wi-Fi.
3. Double-cliquer sur **Lancer Villers Jeux**, puis scanner le QR code de la télé. S'il tournait déjà, la télé change son QR code toute seule.

À savoir :

- Windows accepte **8 téléphones** au plus sur son partage. Au-delà, prendre le plan A ou C.
- Windows ne partage que s'il a **déjà** une connexion (Wi-Fi, câble, ou téléphone branché en USB). S'il n'en a aucune, le script le dit : passer au plan C.
- Les téléphones profitent de la connexion de l'ordinateur : attention si c'est un forfait limité.
- Sans téléphone connecté pendant quelques minutes, Windows éteint ce Wi-Fi. Il suffit de relancer.
- Pour l'éteindre à la fin : Paramètres > Réseau et Internet > Point d'accès mobile.

## Plan C : un téléphone crée le Wi-Fi

En pleine nature, sans box ni connexion.

1. Sur **un** téléphone, allumer le partage :
   - iPhone : Réglages > Partage de connexion > Autoriser d'autres utilisateurs. Rester sur cette page le temps que tout le monde se connecte.
   - Android : Paramètres > Réseau et Internet > Point d'accès Wi-Fi.
2. Connecter à ce Wi-Fi **l'ordinateur** et **les autres téléphones**.
3. Double-cliquer sur **Lancer Villers Jeux** et scanner le QR code de la télé. Le téléphone qui partage peut généralement jouer aussi.

Les jeux passent directement de l'ordinateur aux téléphones : presque rien n'est pris sur le forfait. Le nombre d'appareils est limité par le téléphone (souvent 5 sur iPhone, 8 à 10 sur Android). Certains Android empêchent les appareils connectés de se parler : essayer alors avec un autre téléphone.

## Plan D : par Internet

Rien à installer, mais tout le monde a besoin d'Internet (Wi-Fi ou 4G, pas forcément le même).

1. Sur l'ordinateur : <https://etiennec89.github.io/villers-jeux/>
2. Scanner le QR code affiché.

Ne pas mélanger : si la télé est ouverte par le plan D, les téléphones doivent aussi venir du QR code du plan D.

## Dépannage

**Le téléphone tourne dans le vide ou dit « site inaccessible »**

1. Est-il sur **le même Wi-Fi** que l'ordinateur ? Couper la 4G/5G quelques instants pour en être sûr, et couper le **VPN** s'il y en a un.
2. La fenêtre noire est-elle toujours ouverte ?
3. L'adresse commence-t-elle bien par `http://` (et non `https://`) ? Si le navigateur prévient que le site n'est « pas sécurisé », continuer : la page vient de l'ordinateur d'à côté.
4. **Pare-feu Windows** : menu Démarrer, taper « Autoriser une application via le Pare-feu Windows », puis « Modifier les paramètres ». Trouver **Node.js JavaScript Runtime** et cocher **Privé** et **Public**. S'il n'y est pas : « Autoriser une autre application » > Parcourir > `C:\Program Files\nodejs\node.exe`. Ne pas désactiver tout le pare-feu.
5. **Réseau invité, hôtel, camping, école** : ces Wi-Fi empêchent souvent les appareils de se parler (« isolation »). Rien à régler de notre côté : passer au plan B ou C. Avec une box, utiliser le Wi-Fi normal, pas le Wi-Fi « invité ».

**Le téléphone dit « Pas d'Internet » et veut quitter le Wi-Fi** : c'est normal. Choisir « Rester connecté » ou « Utiliser ce réseau quand même ». S'il repart tout seul sur la 4G, couper les données mobiles pendant la partie.

**« Le serveur des jeux ne répond plus » sur la télé** : la fenêtre noire a été fermée. Relancer **Lancer Villers Jeux** : la télé et les téléphones reviennent tout seuls, sans rescanner.

**Un téléphone s'est endormi ou a perdu le Wi-Fi** : rouvrir la page. Le joueur retrouve sa place et son personnage.

**« Le port 8080 est déjà pris »** : le serveur en prend un autre tout seul. Rien à faire, le QR code est juste.

**La fenêtre affiche plusieurs adresses** : la télé utilise la première. Si le QR code ne marche pas, taper une des autres.

**La manette affiche « relais »** : tout va bien, les messages passent par l'ordinateur au lieu d'aller droit à la page de la télé. En local, la différence ne se sent pas.

**Le kart rame** : beaucoup de portables ont deux cartes graphiques, et Chrome choisit souvent la petite. **Lancer Villers Jeux** ouvre donc la télé dans une fenêtre Chrome à part, sur la carte puissante. Pour vérifier, ouvrir `chrome://gpu` dans cette fenêtre et chercher la ligne `GL_RENDERER` : elle doit nommer la carte puissante (NVIDIA ou AMD), pas « Intel ».

- Pour jouer dans le Chrome habituel, le réglage est dans **Windows**, pas dans Chrome : Paramètres > Système > Affichage > Graphiques, ajouter Chrome, Options, « Hautes performances », puis fermer et rouvrir Chrome.
- L'option de Chrome « Utiliser l'accélération graphique si disponible » doit rester activée, mais elle ne choisit pas la carte.
- Brancher le PC sur le secteur : sur batterie, Windows bride la carte.
- Pour garder son navigateur habituel avec le lanceur : `set VILLERS_NAVIGATEUR=normal` avant `node serveur/serveur.mjs --ouvrir`.

**Les téléphones répondent mal** : rapprocher l'ordinateur de la box, brancher l'ordinateur par câble si possible, fermer les téléchargements et les vidéos.

---

## Pour ceux qui codent

```
node serveur/serveur.mjs [port] [--ouvrir] [--silencieux]
node --test serveur/tests/*.test.mjs
node boum/outils/e2e-local.mjs <dossier des captures>     # vrais Chrome, serveur coupé puis relancé, latence du relais
```

| Fichier | Rôle |
|---|---|
| `navigateur.mjs` | ouvre la télé, sur la carte graphique puissante sous Windows |
| `serveur.mjs` | fichiers du site, `/api/villers`, `/api/env`, salles WebSocket sur `/ws` (protocole décrit en tête du fichier) |
| `websocket.mjs` | WebSocket (RFC 6455) sans dépendance |
| `adresses.mjs` | adresses du réseau, sans les cartes virtuelles ni les VPN |
| `env.mjs` | lit `.env` et ne laisse passer que les clés prévues |
| `partage-wifi.ps1`, `qr-wifi.mjs` | point d'accès Windows et son QR code ; le mot de passe n'est écrit nulle part |

Côté navigateur, tout est dans `commun/net2.js` et `commun/salon.js` : si la page vient de ce serveur, ils l'utilisent ; sinon Supabase ; sinon les onglets d'un même navigateur. Le serveur ne sert ni les fichiers cachés (`.env`, `.git`), ni les pages d'un autre site, et n'enregistre rien. Il est fait pour un réseau de confiance : ne pas l'exposer sur Internet.
