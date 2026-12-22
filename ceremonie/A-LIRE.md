# La cérémonie

Un mariage à l'église en trois minutes, à regarder ensemble : `ceremonie/index.html` (télé) et `ceremonie/manette.html` (téléphones, facultatifs).

- **Télé** : choisir deux amis et leur tenue, puis regarder. Espace : pause. → : passer. ← : revenir. L : livre d'or (✕ efface un mot).
- **Téléphones** : choisir sa chaise, allumer une bougie, écrire un petit mot (140 signes, trois par personne), puis pétales, bulles et cloche à la sortie.
- **Prénoms privés** : aucun dans ces fichiers. Ils viennent de `commun/mariage.js` ; sans eux, la télé ne propose personne.
- **Ton** : tendre et respectueux de la foi. L'humour reste chez les invités. Le célébrant est inventé, ce n'est aucun des amis.

| Fichier | Rôle |
|---|---|
| `regles.js` | déroulé, textes, places, livre d'or (logique pure, testée) |
| `spectacle.js` | mise en scène et caméra |
| `scene.js` | `creerInterieur()` et `decorerParvis()`, réutilisables ailleurs (mode d'emploi en tête) |
| `personnages.js` | tenues, célébrant, gestes |
| `musique.js` | orgue et cloches fabriqués sur place, trois airs composés pour ce jeu |

Tests : `node --test ceremonie/tests/regles.test.js`, puis `node ceremonie/tests/e2e.mjs [dossier des captures]` (une télé, deux téléphones).

Modèles : `outils/ville/monuments_eglise.py` (dehors) et `outils/ville/monuments_eglise_interieur.py` (dedans, chaise, bouquet, décor de fête).

**Crédits** : l'église a été regardée sur des photos de Wikimedia Commons de Doalex, Pymouss, GFreihalter et René Hourdry (CC BY-SA).
Aucune n'est copiée ni utilisée comme image. Vitraux, orgue, textes et musique sont des créations.
