/* Villers Boum ! — TOUTES les valeurs réglables du jeu (voir CONCEPTION.md).
   Les durées sont en secondes, les distances en cases. On règle ici, jamais en dur dans sim.js. */
export const R = {
  TICK: 1 / 60,                // pas de simulation fixe

  /* déplacement */
  VITESSE_BASE: 3.5,           // cases / s
  VITESSE_MAX: 7,
  VITESSE_BONUS: 0.5,
  AIDE_VIRAGE: 0.5,            // distance max (en case) au couloir pour être recentré automatiquement
  HITBOX: 0.7,                 // taille du joueur (sert à savoir quand il a quitté sa bombe)

  /* bombes */
  BOMBES_DEPART: 1,
  BOMBES_MAX: 6,
  PORTEE_DEPART: 2,
  PORTEE_MAX: 8,
  MECHE: 2.5,
  DELAI_CHAINE: 0.1,           // une bombe touchée explose ce temps après
  FLAMME: 0.5,                 // durée d'affichage et de danger des flammes
  RETARD_POSE: 4,              // en ticks : la bombe est posée là où était le joueur ~70 ms plus tôt (latence de l'image)

  /* départ et manche */
  COMPTE_A_REBOURS: 3,
  INVINCIBLE_DEPART: 2,
  DUREE_MANCHE: (n) => Math.min(240, 90 + 6 * n),
  FIN_APRES_DERNIER: 1.5,      // délai avant de déclarer le vainqueur (morts simultanées)

  /* arène */
  DENSITE_BLOCS: 0.65,         // part des cases libres occupées par un bloc destructible
  ZONE_DEPART: 2,              // cases dégagées dans chaque direction autour d'un point de départ
  TAUX_BONUS: 1 / 3,           // part des blocs qui cachent un bonus
  PROTECTION_BONUS: 1,         // un bonus révélé résiste aux flammes pendant ce temps
  BONUS_PERDUS_A_LA_MORT: 3,

  /* tirage des bonus (les poids n'ont pas besoin de faire 100) */
  BONUS: {
    portee: 25,
    bombe: 25,
    vitesse: 20
    // pied, gant, bouclier, crane, telecommande : à ajouter (CONCEPTION.md §3)
  },

  /* joueurs */
  MAX_JOUEURS: 32,
  COULEURS: ["#E69F00", "#56B4E9", "#009E73", "#F0E442", "#0072B2", "#D55E00", "#CC79A7", "#FFFFFF"],
  FORMES: ["rond", "carre", "triangle", "etoile"],
  // ordre d'attribution qui évite de mettre côte à côte orange/vermillon, vert/jaune, bleu/bleu ciel
  ORDRE_COULEURS: [0, 4, 2, 6, 1, 5, 3, 7]
};

/* taille d'arène (cases intérieures, impaires) en fonction du nombre de joueurs — CONCEPTION.md §4 */
export function tailleArene(n) {
  const impair = (v) => { const r = Math.round(v); return r % 2 ? r : (v >= r ? r + 1 : r - 1); };
  const A = n <= 2 ? 99 : n === 3 ? 120 : 143 + 23 * (n - 4);
  const lignes = Math.max(n <= 3 ? 9 : 11, impair(Math.sqrt(A / 1.9)));
  const colonnes = Math.max(lignes, impair(A / lignes));
  return { colonnes, lignes };
}
