/* Villers Boum ! — génération des arènes (pure, déterministe, sans DOM).
   Grille W×H avec un mur tout autour. Cases : VIDE, MUR (indestructible), BLOC (destructible).
   Les piliers sont aux coordonnées (paires, paires) ; les carrefours, aux (impaires, impaires).
   Chaque lieu ajoute un « sol » spécial (grille « sol ») dont mecaniques.js donne l'effet. */
import { R, tailleArene } from "./regles.js";

export const VIDE = 0, MUR = 1, BLOC = 2;
export const SORTES_BONUS = ["portee", "bombe", "vitesse", "pied", "gant", "bouclier", "crane", "telecommande"];

/* sols spéciaux : 1 à 4 = tapis roulant (même code que les directions : haut, bas, gauche, droite) */
export const SOL = { NORMAL: 0, BOUE: 5, TELE: 6 };
export const estTapis = (v) => v >= 1 && v <= 4;

/* les lieux de Villers : un décor (decors/<id>.js) et une mécanique simple chacun */
export const LIEUX = [
  { id: "plage", nom: "La plage", icone: "🏖️", regle: "L'arène classique : du sable, des cabines et vos bombes." },
  { id: "digue", nom: "La digue", icone: "💨", regle: "Gare aux rafales : le vent pousse les bombes !" },
  { id: "marche", nom: "Le marché", icone: "🍎", regle: "Les tapis roulants emportent joueurs et bombes." },
  { id: "falaises", nom: "Les Vaches Noires", icone: "🪨", regle: "La boue ralentit, et fuyez l'ombre des éboulis !" },
  { id: "casino", nom: "Le casino de nuit", icone: "🎲", regle: "Même symbole, même porte : les cercles téléportent." },
  { id: "eglise", nom: "La place de l'église", icone: "🔔", regle: "La cloche sonne ? Des dragées bonus tombent du ciel !" }
];
export const LIEU = Object.fromEntries(LIEUX.map((l) => [l.id, l]));

export function rng(seed) { // mulberry32 : générateur reproductible
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function tirerBonus(alea, poids) {
  const ent = Object.entries(poids).filter(([, p]) => p > 0);
  const tot = ent.reduce((s, [, p]) => s + p, 0);
  let r = alea() * tot;
  for (const [k, p] of ent) { if ((r -= p) < 0) return SORTES_BONUS.indexOf(k); }
  return SORTES_BONUS.indexOf(ent[ent.length - 1][0]);
}

/* Points de départ : on part d'un coin puis on prend à chaque fois le carrefour le plus éloigné
   (distance de chemin = Manhattan entre carrefours, les piliers étant en quinconce).
   interdit(x, y) écarte les carrefours occupés par un sol spécial. */
function pointsDepart(W, H, n, alea, interdit = () => false) {
  const cand = [];
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) if (!interdit(x, y)) cand.push([x, y]);
  const coins = [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2]];
  const choisis = [];
  for (let i = 0; i < Math.min(n, 4); i++) choisis.push(coins[i]);
  while (choisis.length < n && choisis.length < cand.length) {
    let best = null, bestD = -1;
    for (const c of cand) {
      if (choisis.some((s) => s[0] === c[0] && s[1] === c[1])) continue;
      let d = Infinity;
      for (const s of choisis) d = Math.min(d, Math.abs(s[0] - c[0]) + Math.abs(s[1] - c[1]));
      d += alea() * 0.5; // départage au hasard
      if (d > bestD) { bestD = d; best = c; }
    }
    choisis.push(best);
  }
  // attribution au hasard des places
  for (let i = choisis.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [choisis[i], choisis[j]] = [choisis[j], choisis[i]]; }
  return choisis.slice(0, n);
}

/* en équipes : les équipiers partent du même côté. equipes[i] = équipe du joueur i ; renvoie les départs dans l'ordre des joueurs */
export function departsParEquipe(departs, equipes, W, H) {
  const ancres = [[0, H / 2], [W, H / 2], [W / 2, 0], [W / 2, H]], nb = new Set(equipes).size;
  if (nb > 2) ancres.splice(0, 4, [0, 0], [W, H], [W, 0], [0, H]);
  const libres = departs.slice(), res = new Array(equipes.length);
  // chacune son tour, chaque équipe prend la place libre la plus proche de son coin
  const files = [0, 1, 2, 3].map((e) => equipes.map((x, i) => (x === e ? i : -1)).filter((i) => i >= 0));
  while (files.some((f) => f.length)) for (let e = 0; e < 4; e++) {
    const i = files[e].shift(); if (i == null) continue;
    let k = 0, dk = Infinity;
    libres.forEach(([x, y], q) => { const d = Math.abs(x - ancres[e][0]) + Math.abs(y - ancres[e][1]); if (d < dk) { dk = d; k = q; } });
    res[i] = libres.splice(k, 1)[0];
  }
  return res;
}

/* Arène dessinée à la main (tests, arènes spéciales) :
   "#" mur, "b" bloc, "." vide, "0".."9" point de départ du joueur n, "B" bloc cachant un bonus de portée,
   "^" "v" "<" ">" tapis roulant, "~" boue, "T" et "U" téléporteurs (deux par lettre).
   opts.lieu : mécanique à activer (digue, marche, falaises, casino, eglise). */
export function areneDepuisTexte(lignes, opts = {}) {
  const H = lignes.length, W = lignes[0].length;
  const cases = new Uint8Array(W * H), cache = new Int8Array(W * H).fill(-1), sol = new Uint8Array(W * H), departs = [], portes = { T: [], U: [] };
  lignes.forEach((l, y) => [...l].forEach((ch, x) => {
    const i = y * W + x;
    if (ch === "#") cases[i] = MUR;
    else if (ch === "b" || ch === "B") { cases[i] = BLOC; if (ch === "B") cache[i] = SORTES_BONUS.indexOf("portee"); }
    else if ("^v<>".includes(ch)) sol[i] = "^v<>".indexOf(ch) + 1;
    else if (ch === "~") sol[i] = SOL.BOUE;
    else if (portes[ch]) { sol[i] = SOL.TELE; portes[ch].push(i); }
    else if (/\d/.test(ch)) departs[+ch] = [x, y];
  }));
  return { W, H, cases, cache, departs, sol, portes: Object.values(portes).filter((p) => p.length === 2), lieu: opts.lieu || "plage" };
}

/* Ordre de chute de la mort subite : toutes les cases intérieures sauf le carré central de reste × reste,
   anneau par anneau de l'extérieur vers le centre (l'anneau d est à d cases du carré central), et dans chaque
   anneau dans le sens des aiguilles d'une montre en partant du coin haut-gauche : l'arène se referme en spirale.
   Sur une arène allongée, les bouts tombent d'abord, puis les anneaux complets. Calcul entier, sans trigonométrie. */
export function ordreChute(W, H, reste = R.CENTRE_RESTANT) {
  const cx = Math.floor((W - 1) / 2), cy = Math.floor((H - 1) / 2), r0 = Math.floor((reste - 1) / 2);
  const bx0 = cx - r0, bx1 = bx0 + reste - 1, by0 = cy - r0, by1 = by0 + reste - 1; // carré central
  const cases = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const d = Math.max(bx0 - x, x - bx1, by0 - y, y - by1);
    if (d <= 0) continue;
    const x0 = bx0 - d, x1 = bx1 + d, y0 = by0 - d, y1 = by1 + d, lx = x1 - x0, ly = y1 - y0;
    const u = y === y0 ? x - x0 : x === x1 ? lx + (y - y0) : y === y1 ? lx + ly + (x1 - x) : 2 * lx + ly + (y1 - y);
    cases.push([d, u, y * W + x]);
  }
  cases.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  return cases.map((c) => c[2]);
}

/* ---------- sols spéciaux de chaque lieu ---------- */
/* marché : un anneau de tapis à deux cases du bord (sens horaire) ; un second, en sens inverse, dans les grandes arènes */
function poserTapis(W, H, sol) {
  for (let k = 3, sens = 1; H - 1 - 2 * k >= 2 && k <= 7; k += 4, sens = -sens) {
    const x0 = k, x1 = W - 1 - k, y0 = k, y1 = H - 1 - k;
    if (k > 3 && y1 - y0 < 4) break;
    for (let x = x0; x <= x1; x++) { sol[y0 * W + x] = sens > 0 ? 4 : 3; sol[y1 * W + x] = sens > 0 ? 3 : 4; }
    for (let y = y0; y <= y1; y++) { sol[y * W + x1] = sens > 0 ? 2 : 1; sol[y * W + x0] = sens > 0 ? 1 : 2; }
    // coins : on entre par un côté et on repart par l'autre
    if (sens > 0) { sol[y0 * W + x0] = 4; sol[y0 * W + x1] = 2; sol[y1 * W + x1] = 3; sol[y1 * W + x0] = 1; }
    else { sol[y0 * W + x0] = 2; sol[y0 * W + x1] = 3; sol[y1 * W + x1] = 1; sol[y1 * W + x0] = 4; }
  }
}
/* falaises : flaques de boue de 4 à 7 cases voisines */
function poserBoue(W, H, sol, cases, alea) {
  const nb = Math.max(2, Math.round((W - 2) * (H - 2) * R.BOUE_PART));
  for (let k = 0; k < nb; k++) {
    let x = 1 + 2 * Math.floor(alea() * ((W - 1) / 2)), y = 1 + 2 * Math.floor(alea() * ((H - 1) / 2));
    for (let n = 4 + Math.floor(alea() * 4), essais = 0; n > 0 && essais < 30; essais++) {
      const i = y * W + x;
      if (cases[i] !== MUR && !sol[i]) { sol[i] = SOL.BOUE; n--; }
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(alea() * 4)], nx = x + dx, ny = y + dy;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && cases[ny * W + nx] !== MUR) { x = nx; y = ny; }
    }
  }
}
/* casino : paires de portes symétriques par rapport au centre, réparties sur une ellipse */
function poserPortes(W, H, sol, n) {
  const nb = n <= 4 ? 1 : n <= 12 ? 2 : n <= 20 ? 3 : 4, cx = (W - 1) / 2, cy = (H - 1) / 2, portes = [];
  const impair = (v) => 2 * Math.round((v - 1) / 2) + 1;
  for (let k = 0; k < nb; k++) {
    const a = Math.PI * ((k + 0.5) / nb - 0.5) + (nb === 1 ? 0 : 0.18);
    const x = Math.max(3, Math.min(W - 4, impair(cx + Math.cos(a) * (W / 2 - 3)))), y = Math.max(3, Math.min(H - 4, impair(cy + Math.sin(a) * (H / 2 - 3))));
    const i = y * W + x, j = (H - 1 - y) * W + (W - 1 - x);
    if (sol[i] || sol[j] || i === j) continue;
    sol[i] = sol[j] = SOL.TELE; portes.push([i, j]);
  }
  return portes;
}

/* genererArene(n, graine, { lieu }) → { W, H, cases, cache, departs, sol, portes, lieu }
   cases : Uint8Array W*H ; cache : Int8Array W*H (bonus caché sous un bloc, -1 sinon) ; sol : Uint8Array W*H (SOL, tapis). */
export function genererArene(n, graine = 1, opts = {}) {
  const alea = rng(graine), lieu = LIEU[opts.lieu] ? opts.lieu : "plage";
  const { colonnes, lignes } = tailleArene(Math.max(1, n));
  const W = colonnes + 2, H = lignes + 2;
  const cases = new Uint8Array(W * H), cache = new Int8Array(W * H).fill(-1), sol = new Uint8Array(W * H);
  let portes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0)) cases[y * W + x] = MUR;
  }
  if (lieu === "marche") poserTapis(W, H, sol);
  if (lieu === "casino") portes = poserPortes(W, H, sol, n);
  const departs = pointsDepart(W, H, Math.max(1, n), alea, (x, y) => sol[y * W + x] !== 0);
  if (lieu === "falaises") poserBoue(W, H, sol, cases, alea);
  const libre = new Uint8Array(W * H);
  const degager = (sx, sy, portee) => {
    libre[sy * W + sx] = 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= portee; k++) {
      const x = sx + dx * k, y = sy + dy * k;
      if (cases[y * W + x] === MUR) break;
      libre[y * W + x] = 1;
    }
  };
  for (const [sx, sy] of departs) { degager(sx, sy, R.ZONE_DEPART); if (sol[sy * W + sx] === SOL.BOUE) sol[sy * W + sx] = 0; }
  for (const paire of portes) for (const i of paire) degager(i % W, Math.floor(i / W), 1);
  for (let i = 0; i < W * H; i++) if (estTapis(sol[i]) || sol[i] === SOL.BOUE && alea() < 0.6) libre[i] = 1;
  const poids = opts.bonus || R.BONUS, taux = lieu === "eglise" ? R.TAUX_BONUS_EGLISE : R.TAUX_BONUS;
  for (let i = 0; i < W * H; i++) {
    if (cases[i] !== VIDE || libre[i]) continue;
    if (alea() < (opts.densite ?? R.DENSITE_BLOCS)) {
      cases[i] = BLOC;
      if (alea() < taux) cache[i] = tirerBonus(alea, poids);
    }
  }
  return { W, H, cases, cache, departs, sol, portes, lieu };
}
