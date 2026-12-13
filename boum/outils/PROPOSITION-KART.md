# Proposition pour Etienne : brancher le réseau v2 (`commun/net2.js`) dans le kart et l'atelier

> **Fait (13/12)** : le kart et l'atelier utilisent maintenant `commun/net2.js` (§ 4.1 à 4.6 appliqués : numéro de séquence, compteurs modulo 256, place gardée 2 min en salle d'attente, menus sur le canal fiable, tout fiable dans l'atelier). `kart/net.js` et `atelier/net.js` sont supprimés.

Villers Boum ! a un nouveau module réseau, `commun/net2.js`. Il remplace `kart/net.js` et `atelier/net.js` (deux copies identiques) et corrige les bugs ci-dessous. Rien dans `kart/` ni `atelier/` n'a été modifié : ce document décrit les changements à faire, avec les diffs.

## 1. Les bugs repérés dans le réseau actuel

| # | Où | Problème | Effet pour les joueurs |
|---|---|---|---|
| 1 | `kart/jeu.js:94` | `if (m.i !== s.lastI)` : `i` est un compteur d'appuis « objet ». Un paquet arrivé **dans le désordre** (canal non ordonné) porte un `i` plus ancien, donc différent de `lastI` : il déclenche un **faux appui** et fait revenir `lastI` en arrière, ce qui provoque un second faux appui au paquet suivant. | Un objet part tout seul, ou deux fois, surtout en Wi-Fi chargé. |
| 2 | `kart/net.js:97-121` | `tries` n'est **jamais remis à zéro**. Chaque connexion l'incrémente, et `if (tries < 4)` bloque les reconnexions : au bout de 3 ou 4 connexions (écran de veille, changement de Wi-Fi), le téléphone ne retente plus jamais en direct et reste en relais pour la soirée. | Latence de 100 ms ou plus, après quelques veilles du téléphone. |
| 3 | `kart/net.js:97-121` | L'**ancien canal** (`dc`) de l'ancienne connexion garde son `onclose` : quand `connect()` ferme l'ancien `pc`, son événement `close` (qui arrive plus tard) **relance une nouvelle reconnexion** et repasse l'affichage en « relais » alors que la nouvelle connexion marche. Chaque reconnexion en provoque une autre. | Connexions qui se défont et se refont, clignotement ⚡/📶. |
| 4 | `kart/net.js` (un seul `createDataChannel`) | Le canal est **non fiable** (`ordered: false, maxRetransmits: 0`) pour tout : les messages de menu (`char`, `kart`, `menu`) sont envoyés dessus et **peuvent se perdre** (le kart passe `true` pour « important », mais cela ne change que la limitation de débit en relais). | Un clic « C'EST PARTI » ou « choix du pilote » qui ne fait rien. |
| 5 | `kart/net.js` | Un téléphone muet depuis 12 s est retiré (`close`) ; `kart/jeu.js:60` **libère alors sa place** en salle d'attente (`G.slots[s] = null`). | Un téléphone qui se met en veille perd son numéro de joueur et son choix. |
| 6 | `kart/net.js` | Aucune détection d'un lien direct **mort sans fermeture** : si le téléphone change de Wi-Fi, le canal reste « open » pendant 30 s ou plus, les messages partent dans le vide. | Manette inerte pendant plusieurs secondes. |
| 7 | `kart/net.js` | Candidats ICE envoyés un par un, sans limite de débit : 20 téléphones qui arrivent ensemble dépassent les 40 messages/s de Supabase, des messages de signalisation sont jetés. | Quelques téléphones restent en relais. |
| 8 | `kart/manette.html:273` | Le paquet `in` ne porte pas de numéro de séquence : un paquet ancien arrivé en retard **écrase** l'état courant (direction, accélérateur). | Voiture qui hoquette. |

## 2. Ce que fait `net2.js`

- Deux canaux : **rapide** (`"d"`, non ordonné, sans renvoi) pour les entrées et le ping, **fiable** (`"c"`, ordonné) pour les menus. Le deuxième argument de `send` choisit : `send(m, true)` = fiable.
- Ping automatique chaque seconde, mesure d'aller-retour (médiane et p95 sur 30 mesures), pertes de ping, type de chemin ICE (`host` / `srflx` / `relay`) : `hub.info(pid)`.
- Reconnexion : détection d'un lien direct mort en 3,5 s (relais immédiat, nouvelle tentative directe), surveillance toutes les 500 ms, attente croissante remise à zéro quand le lien a tenu 5 s, reprise au retour de veille / du réseau, numéro de génération pour ignorer les réponses périmées, identifiant de session pour distinguer un « hello » de reconnexion d'une page rechargée.
- Fantômes : l'écran retire un téléphone muet depuis 8 s (`onLeave`), mais **le jeu garde la place** : le même `pid` qui revient (`onJoin`) retrouve son numéro.
- Débit limité vers Supabase (30 messages/s), candidats ICE regroupés.
- Testé de bout en bout : `boum/outils/e2e-reconnexion.mjs` (coupure de la connexion, lien silencieux, téléphone gelé, page rechargée, écran rechargé, relais seul) et `boum/outils/e2e-multi.mjs` (6 téléphones en même temps).

## 3. Brancher `net2.js` : table de correspondance

| Avant (`net.js`) | Après (`net2.js`) |
|---|---|
| `<script src="net.js">` | `<script src="../commun/net2.js">` (GitHub Pages sert tout le dépôt, `../commun/` fonctionne) |
| `window.KartHub(room, h, opt)` | `window.Net2Hub(room, h, opt)` |
| `window.KartLink(room, pid, h, opt)` | `window.Net2Link(room, pid, h, opt)` |
| option `reliable: true` (atelier) | supprimée : on choisit message par message |
| `hub.sendTo(pid, m)` | `hub.send(pid, m, fiable)` |
| `hub.isDirect(pid)` | `hub.direct(pid)` |
| `h.onJoin(pid)` | inchangé (2e argument `nouvelle`, voir § 5) |
| `h.onLink(pid, mode)` | inchangé |
| `link.send(m, important)` | `link.send(m, fiable)` : **même position, sens voisin** |
| `link.rejoin()` | inchangé |

Règle pour choisir `fiable` : **menus, choix, messages ponctuels = `true`** ; **état qui se répète (entrées, `hud`, `buzz`) = `false`**.

## 4. Diffs proposés

### 4.1 `kart/index.html` et `kart/manette.html`, `atelier/index.html` et `atelier/joueur.html`

```diff
-<script src="net.js"></script>
+<script src="../commun/net2.js"></script>
```
Puis supprimer `kart/net.js` et `atelier/net.js` quand tout est vérifié.

### 4.2 `kart/jeu.js` : le hub (lignes 56-63)

```diff
-const hub = window.KartHub(room, {
+const hub = window.Net2Hub(room, {
   onStatus: (st) => status(...),
-  onJoin: (pid) => join(pid),
-  onLeave: (pid) => { const s = G.slots.findIndex((x) => x && x.pid === pid); if (s >= 0 && G.phase === "lobby") { G.slots[s] = null; lobbyRender(); pushLobby(); } else if (s >= 0) G.slots[s].gone = true; },
+  onJoin: (pid, nouvelle) => { join(pid); const s = G.slots.find((x) => x && x.pid === pid); if (s && nouvelle) { s.lastI = undefined; s.lastQ = null; } },
+  // un téléphone qui disparaît garde sa place (même pid = même joueur) ; en salle d'attente elle n'est libérée qu'après 2 minutes
+  onLeave: (pid) => { const s = G.slots.findIndex((x) => x && x.pid === pid); if (s < 0) return; G.slots[s].gone = true;
+    if (G.phase === "lobby") { lobbyRender(); clearTimeout(G.slots[s].libere); G.slots[s].libere = setTimeout(() => { const x = G.slots[s]; if (x && x.gone && G.phase === "lobby") { G.slots[s] = null; lobbyRender(); pushLobby(); } }, 120000); } },
   onMsg: (pid, m) => onPhone(pid, m),
   onLink: (pid, mode) => { ... }
 });
```
Dans `join(pid)`, quand le slot existe déjà : `clearTimeout(G.slots[i].libere);` avant `G.slots[i].gone = false;`.

### 4.3 `kart/jeu.js` : envois (remplacer chaque `hub.sendTo`)

```diff
-hub.sendTo(pid, { t: "full", why: "..." });                     // 66, 68, 221
+hub.send(pid, { t: "full", why: "..." }, true);
-hub.sendTo(pid, { t: "toast", txt: "Déjà pris !" });            // 100
+hub.send(pid, { t: "toast", txt: "Déjà pris !" }, true);
-hub.sendTo(s.pid, { t: "lobby", ... });                         // 79 (pushLobby)
+hub.send(s.pid, { t: "lobby", ... }, true);
-function buzz(k, p) { ... hub.sendTo(s.pid, { t: "buzz", p }); } // 694
+function buzz(k, p) { ... hub.send(s.pid, { t: "buzz", p }, false); }
-hub.sendTo(s.pid, { t: "hud", ... });                           // 1241, 1289
+hub.send(s.pid, { t: "hud", ... }, false);
```
(Le `hud` de fin de course, ligne 1289, qui annonce `results`, doit être `true` : c'est un changement d'écran qui ne doit pas se perdre.)

### 4.4 `kart/jeu.js:94` : le faux appui sur paquet désordonné

```diff
   if (m.t === "in") {
-    s.input = m;
-    if (m.i !== s.lastI) { s.lastI = m.i; s.itemPress = true; }
-    if (m.tk !== undefined && m.tk !== s.lastTk) { if (s.lastTk !== undefined) s.trickPress = true; s.lastTk = m.tk; }
+    // paquet en retard ou en double : ignoré (numéro de séquence q, comparaison signée modulo 256)
+    if (m.q !== undefined && s.lastQ != null) { const dq = (m.q - s.lastQ) & 255; if (dq === 0 || dq > 127) return; }
+    s.lastQ = m.q; s.input = m;
+    // un appui = le compteur a avancé de 1 à 127 (modulo 256). Un compteur plus ancien (désordre) ne fait jamais d'appui
+    const di = (m.i - s.lastI) & 255;
+    if (s.lastI === undefined) s.lastI = m.i;                       // premier paquet de la session : on cale, sans appui
+    else if (di >= 1 && di <= 127) { s.lastI = m.i; s.itemPress = true; }
+    if (m.tk !== undefined) {
+      if (s.lastTk === undefined) s.lastTk = m.tk;
+      else { const dt = (m.tk - s.lastTk) & 255; if (dt >= 1 && dt <= 127) { s.lastTk = m.tk; s.trickPress = true; } }
+    }
     return;
   }
```
Et à l'initialisation du slot (ligne 69) : `lastI: undefined` à la place de `lastI: 0` (sinon un téléphone rechargé dont le compteur repart de 0 donnerait un faux appui, ou serait ignoré).

Remarque : le compteur `i` (comme `tk`) est un entier qui grandit sans limite côté manette : `& 255` reste correct, mais on peut aussi le borner (`inp.i = (inp.i + 1) & 255`).

### 4.5 `kart/manette.html` : numéro de séquence et canal rapide

```diff
-const inp = { t: "in", s: 0, y: 0, a: 0, b: 0, d: 0, i: 0, ih: 0, tk: 0, auto: S.auto ? 1 : 0 };
+const inp = { t: "in", q: 0, s: 0, y: 0, a: 0, b: 0, d: 0, i: 0, ih: 0, tk: 0, auto: S.auto ? 1 : 0 };
 ...
 function send(important) {
   const now = performance.now();
   if (!important && now - lastSend < 33) { ... return; }
-  lastSend = now; if (link) link.send(Object.assign({}, inp), important);
+  lastSend = now; inp.q = (inp.q + 1) & 255;
+  if (link) link.send(Object.assign({}, inp), false);   // toujours le canal rapide : les compteurs i/tk et l'état complet suffisent
 }
```
Les autres `link.send(..., true)` de `manette.html` (lignes 139, 192, 207, 225, 228, 229, 237, 243, 244) passent déjà `true` : ils deviennent automatiquement **fiables**. Il suffit de brancher les rappels :

```diff
-  link = window.KartLink(room, pid, {
+  link = window.Net2Link(room, pid, {
     onStatus: ...,
     onLink: ...,
+    onRtt: (ms) => { S.rtt = ms; },     // facultatif : afficher la latence
     onMsg: ...
-  });
+  }, { prefix: "villerskart-" });
```
(`prefix` : garder le préfixe d'avant, `villerskart-` pour le kart, `atelier-` pour l'atelier, sinon les salles ne se retrouvent plus.)

### 4.6 `atelier/index.html` et `atelier/joueur.html`

```diff
-const hub = window.KartHub(room, {
+const hub = window.Net2Hub(room, {
 ...
-}, { prefix: "atelier-", reliable: true });
+}, { prefix: "atelier-" });
```
Dans l'atelier **tout est fiable** (dessins, votes, mots) : remplacer `hub.sendTo(pid, m)` par `hub.send(pid, m, true)` et `link.send(m, ...)` par `link.send(m, true)`. Le `onLeave` d'`atelier/index.html:133` est déjà correct (il garde le joueur en `gone` quand son identité est connue) ; ajouter `onLeave` → `diffuser` si l'affichage dépend de `gone`.

Les dessins (plusieurs dizaines de ko) passent par le découpage de `net2.js` (morceaux de 12 000 caractères, canal fiable) : rien à changer.

### 4.7 Si Etienne préfère **ne pas** adopter `net2.js` tout de suite : correctifs minimaux de `kart/net.js`

À appliquer à l'identique dans `atelier/net.js`.

```diff
   window.KartLink = function (room, pid, h, opt) {
     opt = opt || {};
-    let pc = null, dc = null, tries = 0;
+    let pc = null, dc = null, tries = 0, openedAt = 0;
 ...
     async function connect() {
       if (!window.RTCPeerConnection) return;
       tries++;
-      try { if (pc) pc.close(); } catch (e) { /* */ }
-      pc = new RTCPeerConnection({ iceServers: ICE });
-      dc = pc.createDataChannel("k", ...);
+      const old = pc; pc = null; dc = null; try { if (old) old.close(); } catch (e) { /* */ }   // l'ancien ne doit plus rien déclencher
+      const me = new RTCPeerConnection({ iceServers: ICE }); pc = me;
+      const mine = me.createDataChannel("k", ...); dc = mine;
       const un = unpacker((m) => h.onMsg && h.onMsg(m));
-      dc.onmessage = (ev) => un(ev.data);
-      dc.onopen = () => h.onLink && h.onLink("direct");
-      dc.onclose = () => { h.onLink && h.onLink("relais"); if (tries < 4) setTimeout(connect, 2500); };
-      pc.onicecandidate = ...
+      mine.onmessage = (ev) => { if (pc === me) un(ev.data); };
+      mine.onopen = () => { if (pc !== me) return; tries = 0; openedAt = Date.now(); h.onLink && h.onLink("direct"); };   // bug 2 : on remet à zéro
+      mine.onclose = () => { if (pc !== me) return; h.onLink && h.onLink("relais"); setTimeout(() => { if (pc === me) connect(); }, Math.min(2500 * Math.max(1, tries), 15000)); };   // bug 3 : seulement le canal courant
+      me.onicecandidate = (e) => { if (e.candidate && pc === me) ch.send(...); };
       ...
-      setTimeout(() => { if ((!dc || dc.readyState !== "open") && tries < 3) connect(); }, 7000);
+      setTimeout(() => { if (pc === me && mine.readyState !== "open") connect(); }, 7000 + 1500 * Math.min(tries, 5));   // sans limite, en espaçant
     }
```
Pour le bug 4 (menus sur canal non fiable), côté téléphone et côté écran : créer un second `createDataChannel("c", { ordered: true })` et envoyer dessus les messages marqués « important ». C'est exactement ce que fait `net2.js` ; si on veut cette correction, autant adopter `net2.js` en entier.

## 5. Ordre de migration conseillé (sans risque)

1. **Atelier d'abord** (pas de temps réel) : § 4.1, 4.6. Vérifier avec 3 téléphones.
2. **Kart** : § 4.1 à 4.5, un téléphone puis quatre. Jouer une course complète, puis :
   - mettre un téléphone en veille 15 s et le réveiller : il doit retrouver son numéro de joueur et son pilote ;
   - recharger la page d'un téléphone en salle d'attente et en course ;
   - couper le Wi-Fi d'un téléphone 5 s.
3. Surveiller le tableau de latence (touche F3 dans Villers Boum ! ; pour le kart, une ligne par téléphone à ajouter avec `hub.info(pid)` : lien, `cand`, `med`, `p95`, `perte`).

`hub.onJoin(pid, nouvelle)` : `nouvelle` vaut `true` quand c'est une nouvelle session du téléphone (premier contact, page rechargée, écran rechargé). Dans ce cas il faut **remettre à zéro les compteurs de séquence** (`lastQ`, `lastI`, `lastTk`) puisque ceux de la manette repartent de 0. C'est la raison de la ligne ajoutée au § 4.2.

## 6. Points d'attention

- `net2.js` n'utilise que ce que le kart utilise déjà : `window.CONFIG`, `window.supabase`, `RTCPeerConnection`, `BroadcastChannel`. Pas de dépendance.
- Le test automatique du réseau (`boum/outils/e2e-*.mjs`) pilote de vrais Chrome sans interface ; il demande `boum/outils/chrome.mjs`. Les pages du kart n'exposent pas encore `window.VB` / `VBHub` : pour réutiliser les scénarios, exposer `window.KH = hub` et `window.KM = { link, pid }`.
- Le relais Supabase reste un secours : en mode relais, un message fiable n'est ni ordonné ni acquitté (comme avant). Pour la soirée, le jeu doit signaler le relais à l'écran (colonne « Lien » de F3, pastille 📶 sur la manette).
