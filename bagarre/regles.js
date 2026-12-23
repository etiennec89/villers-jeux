/* La Bagarre des Cabines — règles et réglages (logique pure, sans DOM).
   Unités : mètres, secondes ; durées d'action en « tics » de 1/60 s. y monte, x va vers la droite.
   On ne se blesse pas : on se TREMPE (0 = sec, TREMPE_MAX = éponge). Plus on est trempé, plus on glisse loin. */
export const TICS = 60, DT = 1 / TICS;
export const TREMPE_MAX = 200, GOUTTES = 10; // la jauge affiche 10 gouttes, jamais un chiffre
export const MIN = 2, MAX = 8;

export const PHYS = {
  l: 0.42, h: 1.65,                 // demi-largeur et hauteur d'un joueur
  g: 40, chute: 16.5, chuteRapide: 25,
  course: 8.2, accSol: 95, freinSol: 70, accAir: 42, freinAir: 9,
  saut: 15.8, sautAir: 14, sautCourt: 0.5, // relâcher « Sauter » pendant la montée coupe l'élan
  traineeVol: 0.988, gVol: 0.72             // un joueur éjecté vole un peu plus longtemps
};

/* Tolérances. Elles s'allongent avec la latence mesurée de chaque joueur (voir compensation) : à 150 ms, un saut demandé
   « au bord » sur l'image que voit le joueur arrive 9 tics trop tard, le jeu l'accepte quand même. */
export const TOL = {
  bord: 7,          // sauter juste après avoir quitté le bord
  tampon: 9,        // appui mémorisé avant l'atterrissage ou la fin d'un geste
  compMax: 10,      // compensation de latence, plafonnée (167 ms)
  gardeTardive: 2,  // garde acceptée pendant l'arrêt sur impact (+ latence du joueur)
  annonceMax: 5     // allongement des gros coups quand la soirée a de la latence, identique pour tous
};
/* ms = aller simple téléphone → télé */
export const compensation = (ms) => Math.max(0, Math.min(TOL.compMax, Math.round((ms || 0) * TICS / 1000)));
export const allongement = (listeMs) => { const l = listeMs.filter((v) => v > 0).sort((a, b) => a - b); return l.length ? Math.min(TOL.annonceMax, Math.round(l[Math.floor((l.length - 1) * 0.75)] * TICS / 1000 * 0.7)) : 0; };

/* av = annonce, act = coup actif, ap = récupération (tics) ; boîte (x vers l'avant, y depuis les pieds, demi-tailles l et h) ;
   eau = trempage ajouté ; élan donné = base + gain × trempage ; ang en degrés */
export const COUPS = {
  neutre:    { arme: "frite",  av: 5,  act: 4,  ap: 8,  x: 0.95, y: 0.95, l: 0.8,  h: 0.5,  eau: 4,  base: 4.6, gain: 0.022, ang: 32 },
  cote:      { arme: "frite",  av: 16, act: 5,  ap: 17, x: 1.25, y: 0.9,  l: 1.05, h: 0.65, eau: 13, base: 8,   gain: 0.2, ang: 36, elan: 5.5, gros: true },
  haut:      { arme: "seau",   av: 10, act: 6,  ap: 15, x: 0.15, y: 2.15, l: 1.05, h: 0.85, eau: 10, base: 8.5, gain: 0.16, ang: 84 },
  bas:       { arme: "ballon", av: 11, act: 5,  ap: 15, x: 0,    y: 0.4,  l: 1.75, h: 0.5,  eau: 9,  base: 8,   gain: 0.135, ang: 58, deux: true },
  airNeutre: { arme: "frite",  av: 4,  act: 10, ap: 8,  x: 0.1,  y: 0.85, l: 1.05, h: 0.9,  eau: 6,  base: 5.6, gain: 0.075, ang: 45, deux: true },
  airCote:   { arme: "frite",  av: 9,  act: 5,  ap: 13, x: 1.15, y: 0.9,  l: 1,    h: 0.65, eau: 11, base: 7.6, gain: 0.172, ang: 38 },
  airHaut:   { arme: "seau",   av: 6,  act: 8,  ap: 14, x: 0,    y: 1.85, l: 0.85, h: 0.85, eau: 7,  base: 7,   gain: 0.115, ang: 82, jet: 15 },
  airBas:    { arme: "ballon", av: 12, act: 8,  ap: 15, x: 0.1,  y: -0.2, l: 0.75, h: 0.65, eau: 11, base: 7,   gain: 0.14,  ang: -72, gros: true }
};
export const GARDE = { max: 100, use: 0.42, recharge: 0.5, parEau: 2.1, parfaite: 8, casse: 80 };
/* « BAM ! » : un vrai coup sur un joueur devenu éponge (9 gouttes) l'expédie hors de l'écran. Le bouclier et l'esquive en protègent. */
export const BAM = { gouttes: 9, elan: 16, fois: 1.6, min: 56, gel: 24 };
export const ROULADE = { duree: 21, invul: 14, v: 13, repos: 16 };
export const ESQUIVE = { duree: 20, invul: 13, v: 11.5 };
export const HISSE = 13, RETOUR = 70, BOUEE = 170, INVUL_RETOUR = 80;

/* Six styles, attribuables à n'importe quel ami. Les multiplicateurs sont réglés par outils/equilibre.mjs. */
export const STYLES = [
  { id: "rapide", nom: "Rapide", icone: "💨", phrase: "Court partout, tape vite", plus: "4 coups de frite d'affilée",
    poids: 0.9, course: 1.16, saut: 1.02, sauts: 1, force: 0.92, eau: 0.93, av: 0.88, garde: 1, suite: 4 },
  { id: "costaud", nom: "Costaud", icone: "🪨", phrase: "Lent, mais ça déménage", plus: "ses gros coups ne s'arrêtent pas",
    poids: 1.08, course: 0.88, saut: 0.96, sauts: 1, force: 1.02, eau: 1.02, av: 1.08, garde: 1.05, suite: 3, tetu: true },
  { id: "lanceur", nom: "Lanceur", icone: "🏐", phrase: "Arrose de loin", plus: "Taper sans bouger lance un ballon",
    poids: 1.02, course: 1, saut: 1.02, sauts: 1, force: 1.06, eau: 1.06, av: 0.95, garde: 1, suite: 3, lance: true },
  { id: "acrobate", nom: "Acrobate", icone: "🤸", phrase: "Vit dans les airs", plus: "triple saut",
    poids: 0.93, course: 1.06, saut: 1.05, sauts: 2, force: 1, eau: 1.01, av: 0.95, garde: 0.9, suite: 3, air: 1.1 },
  { id: "defenseur", nom: "Défenseur", icone: "⛱️", phrase: "Son parasol renvoie tout", plus: "bonne garde = éclaboussure",
    poids: 1.05, course: 0.96, saut: 1, sauts: 1, force: 1.01, eau: 1, av: 0.98, garde: 1.5, suite: 3, riposte: true },
  { id: "farceur", nom: "Farceur", icone: "🧼", phrase: "Sème des savons partout", plus: "Bas + Taper pose un savon",
    poids: 1, course: 1.06, saut: 1.02, sauts: 1, force: 1, eau: 1.02, av: 0.97, garde: 1, suite: 3, savon: true }
];
/* table sans prototype : un message bricolé (« constructor », « __proto__ »…) ne correspond jamais à une entrée */
export const table = (l) => Object.assign(Object.create(null), Object.fromEntries(l.map((s) => [s.id, s])));
export const STYLE = table(STYLES);

export const OBJETS = {
  serviette: { nom: "Serviette", auto: true, effet: "te sèche" },
  glace: { nom: "Glace", auto: true, effet: "vitesse et sauts" },
  pasteque: { nom: "Pastèque", effet: "se lance fort" },
  bombe: { nom: "Bombe à eau", effet: "éclabousse large" },
  crabe: { nom: "Crabe", effet: "pince tout le monde" }
};
export const POIDS_OBJETS = [["serviette", 3], ["glace", 2], ["pasteque", 3], ["bombe", 4], ["crabe", 2]];

export const NIVEAUX = ["tranquille", "malin", "redoutable"];
export const EQUIPES = [{ nom: "Les Bleus", couleur: "#2f7de1" }, { nom: "Les Rouges", couleur: "#e2453c" }];

/* répartit les joueurs en deux équipes : humains en alternance, puis les bots là où il manque du monde */
export function repartir(joueurs) {
  const n = [0, 0], h = [0, 0], eq = {};
  const poser = (j, e) => { eq[j.cle] = e; n[e]++; if (j.type !== "bot") h[e]++; };
  joueurs.filter((j) => j.type !== "bot").forEach((j) => poser(j, h[0] <= h[1] ? 0 : 1));
  joueurs.filter((j) => j.type === "bot").forEach((j) => poser(j, n[0] <= n[1] ? 0 : 1));
  return joueurs.map((j) => eq[j.cle]);
}
/* Couleurs du match : chacun garde la sienne si elle se distingue nettement des précédentes, sinon la teinte libre la plus différente. */
const TEINTES = ["#e8323c", "#1f86e0", "#ffc21f", "#23a455", "#ff7ac0", "#7b45c9", "#ff8a1f", "#12c4c4", "#20304a", "#b9e02c"];
const rvb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function ecartCouleur(a, b) { const p = rvb(a), q = rvb(b), m = (p[0] + q[0]) / 2, d = p.map((v, i) => v - q[i]); return Math.sqrt((2 + m / 256) * d[0] ** 2 + 4 * d[1] ** 2 + (2 + (255 - m) / 256) * d[2] ** 2); } // distance pondérée par la sensibilité de l'œil
export function couleursDistinctes(liste, seuil = 190) {
  const r = [], loin = (c) => Math.min(9999, ...r.map((x) => ecartCouleur(x, c)));
  for (const c of liste) { const ok = /^#[0-9a-f]{6}$/i.test(c || ""); r.push(ok && loin(c) >= seuil ? c : TEINTES.reduce((m, t) => (loin(t) > loin(m) ? t : m))); }
  return r;
}

export const gouttes = (trempe) => Math.max(0, Math.min(GOUTTES, Math.ceil(trempe / TREMPE_MAX * GOUTTES - 1e-9)));
export const etatTrempe = (trempe) => { const g = gouttes(trempe); return g === 0 ? "sec" : g <= 3 ? "humide" : g <= 6 ? "mouillé" : g <= 8 ? "trempé" : "éponge"; };

/* points d'un joueur en mode temps : +1 par adversaire mis à l'eau, −1 par baignade (un plongeon tout seul coûte aussi) */
export const points = (f) => f.pousses - f.chutes;

/* Classement final. Renvoie [{ i, rang, points }] ; les ex æquo partagent leur rang.
   Vies : le plus de vies, puis le plus sec (temps limite), puis l'ordre d'élimination. Temps : points, puis prolongation. Équipes : l'équipe d'abord. */
export function classer(E) {
  const cleF = (f) => (E.mode === "vies" ? [f.vies > 0 ? 1e6 + f.vies * 1000 : f.sorti, f.vies > 0 ? -f.trempe : 0] : [points(f), f.bonus || 0]);
  const cmp = (a, b) => b[0] - a[0] || b[1] - a[1];
  if (E.equipes) {
    const tot = [0, 1].map((e) => { const l = E.F.filter((f) => f.eq === e), v = l.filter((f) => f.vies > 0); return E.mode === "vies" ? [l.reduce((s, f) => s + Math.max(0, f.vies), 0) * 1e6 + Math.max(0, ...l.map((f) => (f.vies > 0 ? 0 : f.sorti))), v.length ? -v.reduce((s, f) => s + f.trempe, 0) / v.length : 0] : [l.reduce((s, f) => s + points(f), 0), Math.max(0, ...l.map((f) => f.bonus || 0))]; });
    const c = cmp(tot[0], tot[1]);
    return E.F.map((f, i) => ({ i, rang: c === 0 ? 1 : (c < 0) === (f.eq === 0) ? 1 : 2, points: E.mode === "vies" ? f.vies : points(f) }))
      .sort((a, b) => a.rang - b.rang || cmp(cleF(E.F[a.i]), cleF(E.F[b.i])) || a.i - b.i);
  }
  const l = E.F.map((f, i) => ({ i, k: cleF(f), points: E.mode === "vies" ? f.vies : points(f) })).sort((a, b) => cmp(a.k, b.k) || a.i - b.i);
  l.forEach((r, n) => { r.rang = n && cmp(l[n - 1].k, r.k) === 0 ? l[n - 1].rang : n + 1; });
  return l.map(({ i, rang, points: p }) => ({ i, rang, points: p }));
}

/* une petite médaille pour chacun, à partir des compteurs du match : tout le monde repart avec quelque chose */
export function medailles(E) {
  const F = E.F, prises = new Set(), notes = F.map(() => "");
  const tiroir = [
    ["Champion du seau", (f) => f.stats.haut], ["Roi de la frite", (f) => f.stats.frite], ["As du ballon", (f) => f.stats.ballon],
    ["Parasol en béton", (f) => f.stats.gardes], ["Meilleur client de la mer", (f) => f.chutes], ["Mouette en chef", (f) => f.stats.mouette],
    ["Toujours en l'air", (f) => f.stats.air], ["Marathon des planches", (f) => f.stats.course]
  ];
  for (const [nom, val] of tiroir) {
    let b = -1; F.forEach((f, i) => { if (!prises.has(i) && val(f) > 0 && (b < 0 || val(f) > val(F[b]))) b = i; });
    if (b >= 0) { prises.add(b); notes[b] = nom; }
  }
  return notes.map((n) => n || "Très bien peigné");
}

/* ---------- entrées ----------
   Manette de Villers → tic de simulation. x au taquet dès 80 % de la course du stick (on court à fond sans forcer), y vers le haut. */
export const formerStick = (x, y) => { const f = (v) => { const a = Math.abs(v || 0); return a < 0.12 ? 0 : Math.sign(v) * Math.min(1, a * 1.25); }; return { x: f(x), y: -f(y) || 0 }; };
/* Le kit ne compte que deux boutons (a, b). La manette de la Bagarre en a trois : b reçoit 1 par « Taper » et 16 par « Action ».
   Les compteurs du kit étant additifs, un paquet perdu est rattrapé par le suivant sans confondre les deux. */
export const PAR_ACTION = 16, TENU_BOUCLIER = 4; // « Bouclier » compte comme une Action, avec ce bit en plus dans les boutons tenus
export const separer = (b) => ({ t: b & 15, a: b >> 4 });

/* ---------- résultats pour le podium du kit ----------
   Le kit donne le même rang à deux joueurs voisins qui ont les mêmes points : chaque texte ou nombre rendu ici respecte donc classer().
   tenu[i] = durée (tics) jouée avant d'être éliminé, en mode vies. */
export function tableau(E, tenu = []) {
  const notes = medailles(E), l = classer(E), premiers = l.filter((r) => r.rang === 1);
  if (E.equipes) {
    const tot = [0, 1].map((e) => E.F.reduce((s, f) => s + (f.eq === e ? (E.mode === "vies" ? f.vies : points(f)) : 0), 0)), nul = premiers.length === E.F.length;
    if (!nul) { const g = E.F[premiers[0].i].eq; if (tot[g] <= tot[1 - g]) tot[g] = tot[1 - g] + 1; } // point en or de la prolongation
    return l.map(({ i, rang }) => ({ i, rang, points: tot[E.F[i].eq], note: notes[i] }));
  }
  const or = E.mode === "temps" && l.length > 1 && premiers.length < E.F.length && l.some((r) => r.rang > 1 && r.points === l[0].points) ? 1 : 0;
  let avant = null, rangAvant = 0, viesAvant = 0; return l.map(({ i, rang, points: p }) => {
    let v = p + (rang === 1 ? or : 0);
    if (E.mode === "vies") { if (E.F[i].vies > 0) { v = p + (p > 1 ? " vies" : " vie") + (p === viesAvant && rang > 1 ? ", plus trempé" : ""); viesAvant = p; } else { let s = Math.round((tenu[i] || 0) / TICS); if (avant != null && rang === rangAvant) s = avant; else if (avant != null && s >= avant) s = Math.max(0, avant - 1); avant = s; v = "tenu " + s + " s"; } }
    rangAvant = rang; return { i, rang, points: v, note: notes[i] };
  });
}

/* petit générateur aléatoire à graine, dans l'état : même graine + mêmes entrées = même match */
export function alea(E) { let t = (E.graine = (E.graine + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
