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

  /* départ et manche. La durée est un maximum : la médiane mesurée entre bots est dans CONCEPTION.md §4 */
  COMPTE_A_REBOURS: 3,
  INVINCIBLE_DEPART: 2,
  DUREE_MANCHE: (n) => Math.round(Math.min(132, 66 + 4 * n)),
  FIN_APRES_DERNIER: 1.5,      // délai avant de déclarer le vainqueur (morts simultanées)

  /* bonus pied : une bombe poussée glisse jusqu'au premier obstacle */
  VITESSE_GLISSE: 8,           // cases / s

  /* mort subite : à partir de cette part de la manche, les cases tombent en spirale de l'extérieur vers le centre */
  MORT_SUBITE: 0.45,           // part de la durée de manche écoulée au début de la mort subite
  ALERTE_CHUTE: 2,             // une case est annoncée ce temps avant de tomber
  CENTRE_RESTANT: 3,           // il reste un carré de CENTRE_RESTANT × CENTRE_RESTANT cases à la fin
  FINALE: 14,                  // la dernière case tombe ce temps avant la fin du chrono : les survivants s'expliquent au centre

  /* crabes : les éliminés tournent sur l'anneau des murs extérieurs et lancent des bombes vers l'intérieur */
  CRABE_VITESSE: 5,            // cases / s le long de l'anneau
  CRABE_RECHARGE: 8,           // temps entre deux lancers
  CRABE_RECHARGE_DEPART: 3,    // délai avant le premier lancer d'un nouveau crabe
  CRABE_PORTEE_LANCER: 6,      // distance du lancer (en cases, depuis le mur)
  CRABE_VOL: 2,                // durée du vol de la bombe lancée
  CRABE_MECHE: 1,              // mèche de la bombe une fois atterrie (courte : elle a été annoncée pendant le vol)
  CRABE_PORTEE_BOMBE: 2,       // portée de la flamme d'une bombe de crabe
  CRABE_RECHERCHE: 2,          // si la case visée est prise, on cherche une case libre jusqu'à cette distance

  /* arrivées et départs en cours de manche */
  ARRIVEE_MAX: 0.4,            // part de la manche pendant laquelle un nouveau joueur entre dans l'arène (sinon : crabe)
  ABSENCE_CRABE: 10,           // un joueur déconnecté s'endort, puis devient crabe au bout de ce temps

  /* points et partie */
  POINTS_PLACE: [5, 3, 2],     // 1er, 2e, 3e de la manche
  POINTS_EQUIPE: [4, 2, 1],    // en équipes : pour chaque membre de la 1re, 2e, 3e équipe
  POINTS_ELIMINATION: 1,       // par adversaire éliminé (mode couronne : par roi détrôné)
  MANCHES_PAR_PARTIE: 5,
  DUREE_PODIUM: 30,            // retour automatique à la salle d'attente après le podium final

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
    vitesse: 20,
    pied: 10
    // le bouclier (absorbe une explosion) ne tombe que de la cloche de l'église ; gant, crane, telecommande : V2 (CONCEPTION.md §3)
  },

  /* ---------- mécaniques des arènes (mecaniques.js) ---------- */
  /* la digue : une rafale annoncée pousse toutes les bombes posées */
  VENT_PREMIER: 7, VENT_ENTRE: [7, 10],
  VENT_ANNONCE: 2,             // les drapeaux claquent et les flèches défilent ce temps avant la rafale
  VENT_CASES: 3,               // une bombe est poussée d'au plus ce nombre de cases
  VENT_VITESSE: 6,
  VENT_DUREE: 0.9,             // durée d'affichage de la rafale (le vent ne fait rien d'autre que pousser à l'instant 0)
  /* le marché : tapis roulants */
  TAPIS_VITESSE: 1.4,
  /* les Vaches Noires : boue et éboulis */
  BOUE_FACTEUR: 0.55,          // vitesse d'un joueur dans la boue
  BOUE_PART: 1 / 40,           // flaques par case d'arène
  EBOULIS_PREMIER: 8, EBOULIS_ENTRE: [6, 9],
  EBOULIS_ANNONCE: 2.2,
  EBOULIS_PAR_CASES: 80,       // un éboulis (2 ou 3 rochers) pour ce nombre de cases
  EBOULIS_FOSSILE: 0.35,       // part des rochers tombés qui cachent un bonus
  /* l'église : la cloche sonne, des dragées tombent */
  CLOCHE_PREMIERE: 6, CLOCHE_ENTRE: [9, 12],
  CLOCHE_ANNONCE: 1.5,
  DRAGEE_CHUTE: 1.5,
  DRAGEES: (n) => Math.max(2, Math.min(9, Math.ceil(n / 3) + 1)),
  DRAGEE_BONUS: { portee: 20, bombe: 20, vitesse: 15, pied: 10, bouclier: 30 },
  TAUX_BONUS_EGLISE: 1 / 5,    // moins de bonus sous les cadeaux : ils tombent du ciel
  BOUCLIER_REPIT: 1.2,         // invincibilité juste après un bouclier cassé

  /* ---------- modes ---------- */
  MODES: [
    { id: "solo", nom: "Chacun pour soi", icone: "💥", regle: "Le dernier debout gagne la manche." },
    { id: "equipes", nom: "Équipes", icone: "🤝", regle: "On ne craint ni les flammes ni les bombes de ses équipiers." },
    { id: "couronne", nom: "La couronne", icone: "👑", regle: "Gardez-la 30 secondes. Touchez le roi pour la lui voler !" }
  ],
  EQUIPES: [
    { nom: "Les Mouettes", couleur: "#56B4E9", forme: "rond" },
    { nom: "Les Homards", couleur: "#D55E00", forme: "carre" },
    { nom: "Les Algues", couleur: "#009E73", forme: "triangle" },
    { nom: "Les Étoiles", couleur: "#F0E442", forme: "etoile" }
  ],
  COURONNE_DUREE: (n) => Math.min(120, 80 + 2 * n),
  COURONNE_CIBLE: 30,          // secondes de règne qui donnent la victoire immédiate
  COURONNE_VITESSE: 3.3,       // la couronne est lourde : vitesse maximale du porteur (un peu moins que la vitesse de base)
  COURONNE_CONTACT: 0.75,      // on vole la couronne en touchant le roi (distance entre les centres, en cases)
  COURONNE_ABRI: 1.8,          // après un vol, personne ne peut la reprendre pendant ce temps
  COURONNE_RETOUR: 3,          // un joueur éliminé revient au bout de ce temps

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
