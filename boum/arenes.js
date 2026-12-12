/* Villers Boum ! — génération des arènes (pure, déterministe, sans DOM).
   Grille W×H avec un mur tout autour. Cases : VIDE, MUR (indestructible), BLOC (destructible).
   Les piliers sont aux coordonnées (paires, paires) ; les carrefours, aux (impaires, impaires). */
import { R, tailleArene } from "./regles.js";

export const VIDE = 0, MUR = 1, BLOC = 2;
export const SORTES_BONUS = ["portee", "bombe", "vitesse", "pied", "gant", "bouclier", "crane", "telecommande"];

export function rng(seed) { // mulberry32 : générateur reproductible
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function tirerBonus(alea, poids) {
  const ent = Object.entries(poids).filter(([, p]) => p > 0);
  const tot = ent.reduce((s, [, p]) => s + p, 0);
  let r = alea() * tot;
  for (const [k, p] of ent) { if ((r -= p) < 0) return SORTES_BONUS.indexOf(k); }
  return SORTES_BONUS.indexOf(ent[ent.length - 1][0]);
}

/* Points de départ : on part d'un coin puis on prend à chaque fois le carrefour le plus éloigné
   (distance de chemin = Manhattan entre carrefours, les piliers étant en quinconce). */
function pointsDepart(W, H, n, alea) {
  const cand = [];
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) cand.push([x, y]);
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

/* Arène dessinée à la main (tests, arènes spéciales) :
   "#" mur, "b" bloc, "." vide, "0".."9" point de départ du joueur n, "B" bloc cachant un bonus de portée. */
export function areneDepuisTexte(lignes) {
  const H = lignes.length, W = lignes[0].length;
  const cases = new Uint8Array(W * H), cache = new Int8Array(W * H).fill(-1), departs = [];
  lignes.forEach((l, y) => [...l].forEach((ch, x) => {
    const i = y * W + x;
    if (ch === "#") cases[i] = MUR;
    else if (ch === "b" || ch === "B") { cases[i] = BLOC; if (ch === "B") cache[i] = SORTES_BONUS.indexOf("portee"); }
    else if (/\d/.test(ch)) departs[+ch] = [x, y];
  }));
  return { W, H, cases, cache, departs };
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

/* genererArene(n, graine) → { W, H, cases, cache, departs }
   cases : Uint8Array W*H ; cache : Int8Array W*H (bonus caché sous un bloc, -1 sinon). */
export function genererArene(n, graine = 1, opts = {}) {
  const alea = rng(graine);
  const { colonnes, lignes } = tailleArene(Math.max(1, n));
  const W = colonnes + 2, H = lignes + 2;
  const cases = new Uint8Array(W * H), cache = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0)) cases[y * W + x] = MUR;
  }
  const departs = pointsDepart(W, H, Math.max(1, n), alea);
  const libre = new Uint8Array(W * H);
  for (const [sx, sy] of departs) {
    libre[sy * W + sx] = 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let k = 1; k <= R.ZONE_DEPART; k++) {
        const x = sx + dx * k, y = sy + dy * k;
        if (cases[y * W + x] === MUR) break;
        libre[y * W + x] = 1;
      }
    }
  }
  const poids = opts.bonus || R.BONUS;
  for (let i = 0; i < W * H; i++) {
    if (cases[i] !== VIDE || libre[i]) continue;
    if (alea() < (opts.densite ?? R.DENSITE_BLOCS)) {
      cases[i] = BLOC;
      if (alea() < R.TAUX_BONUS) cache[i] = tirerBonus(alea, poids);
    }
  }
  return { W, H, cases, cache, departs };
}
