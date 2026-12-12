/* Villers Boum ! — simulation pure et déterministe (aucun DOM, aucun Three.js, testable dans Node).
   step(etat, entrees, dt) fait avancer le jeu d'un pas et renvoie la liste des événements.
   Le rendu, les effets et les sons ne font que LIRE l'état et réagir aux événements.

   Coordonnées : une case (x, y) couvre [x, x+1[ × [y, y+1[ ; son centre est (x+0.5, y+0.5). y vers le bas.
   Directions : 0 aucune, 1 haut, 2 bas, 3 gauche, 4 droite.
   Entrées : { [idJoueur]: { dir: 0..4, bombes: nb de nouveaux appuis, action: nb de nouveaux appuis, immediat: true pour les bots
   (sans compensation du retard d'image) } }. Un crabe utilise les mêmes entrées (dir pour tourner, bombes pour lancer).

   État lu par l'affichage (en plus des grilles) :
     bombe b : x, y (case courante, entiers) ; pendant une glissade, px, py = centre flottant (absents sinon)
     s.alertes = [{x, y, t}]       cases qui vont tomber (t = secondes avant l'impact)
     s.lances = [{x0, y0, x, y, t, duree, par}]   bombes lancées par les crabes, en vol
     joueur p : p.crabe = {x, y, recharge} quand il est éliminé (x, y flottants sur l'anneau de murs extérieurs)
                p.absent (posé par le jeu : manette déconnectée), p.arriveTard (arrivé comme crabe)
     s.ordreMorts = [indices dans l'ordre d'élimination]

   Événements émis :
     {type:"partez"}                                        fin du compte à rebours
     {type:"pose", x, y, par}                               bombe posée
     {type:"pousse", x, y, par}                             bombe poussée (bonus pied), elle commence à glisser
     {type:"arret", x, y}                                   bombe qui glissait arrêtée au centre de sa case
     {type:"explosion", x, y, par, cases:[[x,y],…]}         une bombe explose (cases touchées par la flamme)
     {type:"bloc", x, y, sorte}                             un bloc finit de brûler ; sorte = bonus révélé ou -1
     {type:"bonus", qui, sorte, x, y}                       bonus ramassé
     {type:"bonusDetruit", x, y}                            bonus brûlé
     {type:"bonusLache", x, y, sorte}                       bonus perdu par un joueur éliminé
     {type:"mort", qui, par, chute?}                        par = index du poseur de la bombe (peut être qui), -1 si chute
     {type:"crabe", qui, absent?}                           le joueur éliminé (ou absent, ou arrivé tard) devient crabe
     {type:"lancer", par, x, y}                             un crabe lance une bombe vers la case (x, y)
     {type:"atterrissage", x, y, par}                       la bombe lancée touche le sol (mèche courte)
     {type:"mortSubite"}                                    début de la mort subite
     {type:"alerteChute", x, y}                             case annoncée (elle tombe dans R.ALERTE_CHUTE s)
     {type:"chute", x, y}                                   la case devient un mur
     {type:"arrivee", qui, crabe}                           joueur ajouté en cours de manche (ajouterJoueur)
     {type:"fin", gagnant}                                  gagnant = index, ou -1 si manche nulle            */
import { R } from "./regles.js";
import { genererArene, ordreChute, VIDE, MUR, BLOC, SORTES_BONUS } from "./arenes.js";

export const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
export const OPPOSE = [0, 2, 1, 4, 3];
const EPS = 1e-6;

/* aléatoire reproductible stocké dans l'état (sérialisable) */
function alea(s) { s.rng = (s.rng + 0x6d2b79f5) >>> 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

function nouveauJoueur(j, i, x, y) {
  return { id: j.id, i, x: x + 0.5, y: y + 0.5, dir: 0, depl: 0, vitesse: R.VITESSE_BASE, bombesMax: R.BOMBES_DEPART, portee: R.PORTEE_DEPART,
    pouvoirs: {}, bonusPris: [], vivant: true, invincible: 0, tues: 0, mortPar: -1, histo: [], absent: false, absence: 0, crabe: null };
}

/* creerPartie([{id}], graine, { arene? }) → état d'une manche */
export function creerPartie(joueurs, graine = 1, opts = {}) {
  const ar = opts.arene || genererArene(joueurs.length, graine, opts);
  const { W, H } = ar;
  return {
    rng: (graine * 2654435761) >>> 0, tick: 0, temps: 0,
    phase: "decompte", chrono: R.COMPTE_A_REBOURS, duree: R.DUREE_MANCHE(joueurs.length), finDans: null, gagnant: null,
    W, H, cases: ar.cases, cache: ar.cache,
    bonus: new Int8Array(W * H).fill(-1), protBonus: new Float32Array(W * H),
    flamme: new Float32Array(W * H), flammeDe: new Int16Array(W * H).fill(-1),
    brule: new Float32Array(W * H),
    bombes: [], bombeEn: new Map(), idBombe: 1,
    ordreMorts: [], alertes: [], lances: [], ms: null,
    joueurs: joueurs.map((j, i) => nouveauJoueur(j, i, ...ar.departs[i]))
  };
}

const idx = (s, x, y) => y * s.W + x;
const dedans = (s, x, y) => x >= 0 && y >= 0 && x < s.W && y < s.H;
export const caseDe = (p) => [Math.floor(p.x), Math.floor(p.y)];

function passable(s, p, x, y) {
  if (!dedans(s, x, y)) return false;
  const i = idx(s, x, y);
  if (s.cases[i] !== VIDE) return false;
  const b = s.bombeEn.get(i);
  return !b || b.trav.includes(p.i);
}

/* Avance p dans la direction d d'au plus dist ; renvoie la distance parcourue.
   Le joueur reste toujours dans un couloir : pour tourner, il est d'abord recentré sur le couloir
   (aide aux virages), y compris vers le couloir voisin s'il est à moins de AIDE_VIRAGE. */
function avancer(s, p, d, dist) {
  const [dx, dy] = DIRS[d];
  const horiz = dx !== 0;
  let fait = 0;
  let q = horiz ? p.y : p.x; // coordonnée perpendiculaire au mouvement
  const cq = Math.floor(q) + 0.5, ecart = q - cq;
  if (Math.abs(ecart) > EPS) {
    const mc = Math.floor(horiz ? p.x : p.y);
    const couloirs = [[cq, Math.abs(ecart)], [cq + Math.sign(ecart), 1 - Math.abs(ecart)]];
    let cible = null;
    for (const [c, dc] of couloirs) {
      if (dc > R.AIDE_VIRAGE + EPS) continue;
      const lc = Math.floor(c);
      const ici = horiz ? [mc, lc] : [lc, mc];
      const iciOk = lc === Math.floor(q) || passable(s, p, ici[0], ici[1]);
      if (iciOk && passable(s, p, ici[0] + dx, ici[1] + dy)) { cible = [c, dc]; break; }
    }
    if (!cible) return 0;
    const pas = Math.min(dist, cible[1]);
    q += Math.sign(cible[0] - q) * pas;
    if (Math.abs(q - cible[0]) < EPS) q = cible[0];
    if (horiz) p.y = q; else p.x = q;
    fait += pas; dist -= pas;
    if (dist <= EPS || q !== cible[0]) return fait;
  }
  const m = horiz ? p.x : p.y, sens = horiz ? dx : dy;
  const cell = Math.floor(m), couloir = Math.floor(horiz ? p.y : p.x);
  const suivOk = horiz ? passable(s, p, cell + sens, couloir) : passable(s, p, couloir, cell + sens);
  const limite = cell + 0.5 + (suivOk ? sens : 0);
  let cibleM = m + sens * dist;
  cibleM = sens > 0 ? Math.min(cibleM, Math.max(m, limite)) : Math.max(cibleM, Math.min(m, limite));
  fait += Math.abs(cibleM - m);
  if (horiz) p.x = cibleM; else p.y = cibleM;
  return fait;
}

function chevauche(p, x, y) {
  const lim = 0.5 + R.HITBOX / 2;
  return Math.abs(p.x - (x + 0.5)) < lim && Math.abs(p.y - (y + 0.5)) < lim;
}

function placerBombe(s, b) {
  b.trav = s.joueurs.filter((j) => j.vivant && chevauche(j, b.x, b.y)).map((j) => j.i);
  s.bombes.push(b); s.bombeEn.set(idx(s, b.x, b.y), b);
  if (s.flamme[idx(s, b.x, b.y)] > 0) b.meche = Math.min(b.meche, R.DELAI_CHAINE);
}

function poserBombe(s, p, ev, immediat) {
  if (s.bombes.filter((b) => b.par === p.i).length >= p.bombesMax) return;
  const libre = (x, y) => { const i = idx(s, x, y); return s.cases[i] === VIDE && !s.bombeEn.has(i); };
  const passe = (!immediat && p.histo[0]) || [p.x, p.y]; // position d'il y a RETARD_POSE ticks (latence de l'image)
  let [x, y] = [Math.floor(passe[0]), Math.floor(passe[1])];
  if (!libre(x, y) || !chevauche(p, x, y)) [x, y] = caseDe(p);
  if (!libre(x, y)) return;
  placerBombe(s, { id: s.idBombe++, x, y, par: p.i, meche: R.MECHE, portee: p.portee });
  ev.push({ type: "pose", x, y, par: p.i });
}

function exploser(s, b, ev) {
  s.bombes.splice(s.bombes.indexOf(b), 1); s.bombeEn.delete(idx(s, b.x, b.y));
  const touchees = [[b.x, b.y]];
  const enflammer = (i) => { s.flamme[i] = R.FLAMME; s.flammeDe[i] = b.par; };
  enflammer(idx(s, b.x, b.y));
  for (let d = 1; d <= 4; d++) {
    const [dx, dy] = DIRS[d];
    for (let k = 1; k <= b.portee; k++) {
      const x = b.x + dx * k, y = b.y + dy * k, i = idx(s, x, y);
      if (!dedans(s, x, y) || s.cases[i] === MUR) break;
      if (s.cases[i] === BLOC) { if (s.brule[i] <= 0) s.brule[i] = R.FLAMME; enflammer(i); touchees.push([x, y]); break; }
      enflammer(i); touchees.push([x, y]);
      const autre = s.bombeEn.get(i);
      if (autre) { if (!b.sansChaine) autre.meche = Math.min(autre.meche, R.DELAI_CHAINE); break; } // bombe de crabe : pas de chaîne
      if (s.bonus[i] >= 0 && s.protBonus[i] <= 0) { s.bonus[i] = -1; ev.push({ type: "bonusDetruit", x, y }); break; }
    }
  }
  ev.push({ type: "explosion", x: b.x, y: b.y, par: b.par, cases: touchees });
}

function retirerBombe(s, b) { s.bombes.splice(s.bombes.indexOf(b), 1); s.bombeEn.delete(idx(s, b.x, b.y)); }

function appliquerBonus(p, k) {
  const sorte = SORTES_BONUS[k];
  if (sorte === "portee") p.portee = Math.min(R.PORTEE_MAX, p.portee + 1);
  else if (sorte === "bombe") p.bombesMax = Math.min(R.BOMBES_MAX, p.bombesMax + 1);
  else if (sorte === "vitesse") p.vitesse = Math.min(R.VITESSE_MAX, p.vitesse + R.VITESSE_BONUS);
  else p.pouvoirs[sorte] = true; // pied ; gant… : V2 (CONCEPTION.md §3)
  p.bonusPris.push(k);
}

/* ================= bonus pied : bombes qui glissent ================= */

/* une bombe qui glisse peut entrer dans (x, y) : case vide, sans bombe, sans bonus visible, sans joueur */
function libreGlisse(s, b, x, y) {
  if (!dedans(s, x, y)) return false;
  const i = idx(s, x, y);
  if (s.cases[i] !== VIDE || s.bonus[i] >= 0) return false;
  const autre = s.bombeEn.get(i);
  if (autre && autre !== b) return false;
  return !s.joueurs.some((j) => j.vivant && chevauche(j, x, y));
}

/* le joueur qui a le pied, collé contre une bombe au centre de sa case, la pousse dans sa direction */
function essayerPousser(s, p, ev) {
  if (!p.pouvoirs.pied || !p.dir) return;
  const [dx, dy] = DIRS[p.dir], [cx, cy] = caseDe(p);
  if (Math.abs(p.x - cx - 0.5) > 0.01 || Math.abs(p.y - cy - 0.5) > 0.01) return;
  const b = s.bombeEn.get(idx(s, cx + dx, cy + dy));
  if (!b || b.glisse || b.trav.includes(p.i) || !libreGlisse(s, b, b.x + dx, b.y + dy)) return;
  b.glisse = p.dir; b.px = b.x + 0.5; b.py = b.y + 0.5;
  ev.push({ type: "pousse", x: b.x, y: b.y, par: p.i });
}

function arreterBombe(b, ev) {
  delete b.glisse; delete b.px; delete b.py;
  ev.push({ type: "arret", x: b.x, y: b.y });
}

/* fait glisser b : elle passe de case en case tant que la suivante est libre, sinon s'arrête au centre de la sienne */
function glisser(s, b, dt, ev) {
  const [dx, dy] = DIRS[b.glisse];
  let reste = R.VITESSE_GLISSE * dt;
  while (reste > EPS) {
    const avant = (b.x + 0.5 - b.px) * dx + (b.y + 0.5 - b.py) * dy; // > 0 : le centre de la case est encore devant
    if (!libreGlisse(s, b, b.x + dx, b.y + dy)) {
      if (avant > EPS) {
        const pas = Math.min(reste, avant);
        b.px += dx * pas; b.py += dy * pas;
        if (avant - pas > EPS) return;
      }
      b.px = b.x + 0.5; b.py = b.y + 0.5; // obstacle apparu après le centre : on revient au centre
      arreterBombe(b, ev); return;
    }
    const pas = Math.min(reste, avant + 0.5); // jusqu'au bord de la case suivante
    b.px += dx * pas; b.py += dy * pas; reste -= pas;
    if (avant + 0.5 - pas <= EPS) {
      s.bombeEn.delete(idx(s, b.x, b.y));
      b.x += dx; b.y += dy;
      const i = idx(s, b.x, b.y);
      s.bombeEn.set(i, b);
      if (s.flamme[i] > 0) b.meche = Math.min(b.meche, R.DELAI_CHAINE);
    }
  }
}

/* case où s'arrêtera une bombe qui glisse (pour les bots) */
export function arretGlisse(s, b) {
  if (!b.glisse) return [b.x, b.y];
  const [dx, dy] = DIRS[b.glisse];
  let x = b.x, y = b.y;
  while (libreGlisse(s, b, x + dx, y + dy)) { x += dx; y += dy; }
  return [x, y];
}

/* ================= crabes : l'anneau des murs extérieurs ================= */
/* L'anneau passe par les centres des cases du bord. u = abscisse le long de l'anneau, dans le sens des aiguilles
   d'une montre, à partir du coin haut-gauche. Côtés : 0 haut, 1 droite, 2 bas, 3 gauche. */
const DIR_HORAIRE = [4, 2, 3, 1];          // direction de la manette qui fait avancer dans le sens horaire, par côté
const VERS_INTERIEUR = [[0, 1], [-1, 0], [0, -1], [1, 0]];

function anneau(s) {
  const Lx = s.W - 1, Ly = s.H - 1;
  return { Lx, Ly, P: 2 * (Lx + Ly), bornes: [0, Lx, Lx + Ly, 2 * Lx + Ly, 2 * (Lx + Ly)] };
}
/* côté qui contient u ; sens < 0 : on prend le côté qui se termine en u (utile dans les coins) */
function cote(s, u, sens = 1) {
  const { bornes } = anneau(s);
  for (let c = 0; c < 4; c++) if (sens > 0 ? u >= bornes[c] && u < bornes[c + 1] : u > bornes[c] && u <= bornes[c + 1]) return c;
  return sens > 0 ? 0 : 3;
}
export function posAnneau(s, u) {
  const { Lx, Ly, bornes } = anneau(s), c = cote(s, u), v = u - bornes[c];
  return [[0.5 + v, 0.5], [Lx + 0.5, 0.5 + v], [Lx + 0.5 - v, Ly + 0.5], [0.5, Ly + 0.5 - v]][c];
}
/* projette un point de l'arène sur le côté de l'anneau le plus proche */
export function uAnneau(s, x, y) {
  const { Lx, Ly, bornes } = anneau(s);
  const cx = Math.min(Lx, Math.max(0, x - 0.5)), cy = Math.min(Ly, Math.max(0, y - 0.5));
  const d = [cy, Lx - cx, Ly - cy, cx];
  const c = d.indexOf(Math.min(...d));
  return [cx, Lx + cy, bornes[2] + (Lx - cx), bornes[3] + (Ly - cy)][c] % bornes[4];
}

function devenirCrabe(s, p, ev, u, extra) {
  if (u == null) u = uAnneau(s, p.x, p.y);
  const [x, y] = posAnneau(s, u);
  p.crabe = { x, y, recharge: R.CRABE_RECHARGE_DEPART, u };
  ev.push(Object.assign({ type: "crabe", qui: p.i }, extra));
}

export const longueurAnneau = (s) => anneau(s).P;
/* direction de manette qui fait avancer un crabe placé en u dans le sens horaire (sens > 0) ou inverse */
export function dirAnneau(s, u, sens) { return sens > 0 ? DIR_HORAIRE[cote(s, u, 1)] : OPPOSE[DIR_HORAIRE[cote(s, u || anneau(s).P, -1)]]; }

/* case visée par un crabe placé en u : perpendiculairement à son côté, à CRABE_PORTEE_LANCER cases du mur */
export function viseeCrabe(s, u) {
  const c = cote(s, u), [x, y] = posAnneau(s, u), [ix, iy] = VERS_INTERIEUR[c], k = R.CRABE_PORTEE_LANCER;
  const bx = Math.floor(x) + ix * k, by = Math.floor(y) + iy * k;
  return [Math.min(s.W - 2, Math.max(1, bx)), Math.min(s.H - 2, Math.max(1, by))];
}

function bougerCrabe(s, p, e, dt, ev) {
  const cr = p.crabe, { P, bornes } = anneau(s);
  cr.recharge = Math.max(0, cr.recharge - dt);
  const d = p.absent ? 0 : e.dir || 0, pas = R.CRABE_VITESSE * dt;
  if (d) {
    const cAv = cote(s, cr.u, 1), cAr = cote(s, cr.u, -1);
    if (DIR_HORAIRE[cAv] === d) cr.u = Math.min(cr.u + pas, bornes[cAv + 1]) % P;     // s'arrête au coin
    else if (OPPOSE[DIR_HORAIRE[cAr]] === d) cr.u = Math.max((cr.u || P) - pas, bornes[cAr]);
    [cr.x, cr.y] = posAnneau(s, cr.u);
  }
  if (!p.absent && (e.bombes || 0) > 0 && cr.recharge <= 0) {
    const [x, y] = viseeCrabe(s, cr.u);
    s.lances.push({ x0: cr.x, y0: cr.y, x, y, t: R.CRABE_VOL, duree: R.CRABE_VOL, par: p.i });
    cr.recharge = R.CRABE_RECHARGE;
    ev.push({ type: "lancer", par: p.i, x, y });
  }
}

/* atterrissage : sur la case visée si elle est libre, sinon sur la case libre la plus proche (ordre fixe) */
function caseAtterrissage(s, x, y) {
  const libre = (cx, cy) => cx > 0 && cy > 0 && cx < s.W - 1 && cy < s.H - 1 && s.cases[idx(s, cx, cy)] === VIDE && !s.bombeEn.has(idx(s, cx, cy)) && s.bonus[idx(s, cx, cy)] < 0;
  for (let r = 0; r <= R.CRABE_RECHERCHE; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) + Math.abs(dy) !== r) continue;
      if (libre(x + dx, y + dy)) return [x + dx, y + dy];
    }
  }
  return null;
}

function avancerLances(s, dt, ev) {
  for (const l of s.lances.slice()) {
    l.t -= dt;
    if (l.t > 0) continue;
    s.lances.splice(s.lances.indexOf(l), 1);
    const c = caseAtterrissage(s, l.x, l.y);
    if (!c) continue; // aucune place : la bombe se perd dans les décombres
    placerBombe(s, { id: s.idBombe++, x: c[0], y: c[1], par: l.par, meche: R.CRABE_MECHE, portee: R.CRABE_PORTEE_BOMBE, sansChaine: true });
    ev.push({ type: "atterrissage", x: c[0], y: c[1], par: l.par });
  }
}

/* ================= élimination ================= */
function eliminer(s, p, par, ev) {
  p.vivant = false; p.mortPar = par; p.dir = 0; p.mortTick = s.tick;
  s.ordreMorts.push(p.i);
  // il lâche quelques bonus sur des cases libres au hasard
  const libres = [];
  for (let i = 0; i < s.W * s.H; i++) if (s.cases[i] === VIDE && !s.bombeEn.has(i) && s.bonus[i] < 0 && s.flamme[i] <= 0) libres.push(i);
  for (let n = 0; n < R.BONUS_PERDUS_A_LA_MORT && p.bonusPris.length && libres.length; n++) {
    const k = p.bonusPris.splice(Math.floor(alea(s) * p.bonusPris.length), 1)[0];
    const i = libres.splice(Math.floor(alea(s) * libres.length), 1)[0];
    s.bonus[i] = k; s.protBonus[i] = R.PROTECTION_BONUS;
    ev.push({ type: "bonusLache", x: i % s.W, y: Math.floor(i / s.W), sorte: k });
  }
}

function mourir(s, p, par, ev, chute) {
  if (par >= 0 && par !== p.i) s.joueurs[par].tues++;
  ev.push(chute ? { type: "mort", qui: p.i, par, chute: true } : { type: "mort", qui: p.i, par });
  eliminer(s, p, par, ev);
  devenirCrabe(s, p, ev);
}

/* ================= mort subite ================= */
function demarrerMortSubite(s, ev) {
  const ordre = ordreChute(s.W, s.H).filter((i) => s.cases[i] !== MUR);
  const fenetre = Math.max(0, s.chrono - R.ALERTE_CHUTE - 0.5); // la dernière case tombe une demi-seconde avant la fin
  s.ms = { ordre, k: 0, debut: s.temps, pas: ordre.length > 1 ? fenetre / (ordre.length - 1) : 0 };
  ev.push({ type: "mortSubite" });
}

function chute(s, x, y, ev) {
  const i = idx(s, x, y), b = s.bombeEn.get(i);
  if (b) retirerBombe(s, b);
  s.cases[i] = MUR; s.bonus[i] = -1; s.cache[i] = -1; s.brule[i] = 0; s.flamme[i] = 0; s.flammeDe[i] = -1;
  ev.push({ type: "chute", x, y });
  for (const p of s.joueurs) if (p.vivant) { const [px, py] = caseDe(p); if (px === x && py === y) mourir(s, p, -1, ev, true); }
}

function avancerMortSubite(s, dt, ev) {
  const ms = s.ms;
  while (ms.k < ms.ordre.length && s.temps - ms.debut >= ms.k * ms.pas - EPS) {
    const i = ms.ordre[ms.k++], x = i % s.W, y = Math.floor(i / s.W);
    s.alertes.push({ x, y, t: R.ALERTE_CHUTE });
    ev.push({ type: "alerteChute", x, y });
  }
  for (const a of s.alertes.slice()) {
    a.t -= dt;
    if (a.t <= EPS) { s.alertes.splice(s.alertes.indexOf(a), 1); chute(s, a.x, a.y, ev); }
  }
}

/* cases qui vont tomber dans moins de horizon secondes : [[indice, temps avant l'impact]] (pour les bots) */
export function chutesAVenir(s, horizon) {
  const res = s.alertes.map((a) => [idx(s, a.x, a.y), a.t]);
  const ms = s.ms;
  if (!ms) return res;
  for (let k = ms.k; k < ms.ordre.length; k++) {
    const t = ms.debut + k * ms.pas + R.ALERTE_CHUTE - s.temps;
    if (t > horizon) break;
    res.push([ms.ordre[k], t]);
  }
  return res;
}

/* ================= arrivées et absences ================= */

/* case de départ libre et sûre la plus éloignée des joueurs vivants, ou null */
function placeLibre(s) {
  const n = s.W * s.H, danger = new Uint8Array(n);
  for (const b of s.bombes) {
    danger[idx(s, b.x, b.y)] = 1;
    for (let d = 1; d <= 4; d++) for (let k = 1; k <= b.portee; k++) {
      const x = b.x + DIRS[d][0] * k, y = b.y + DIRS[d][1] * k;
      if (!dedans(s, x, y) || s.cases[idx(s, x, y)] !== VIDE) break;
      danger[idx(s, x, y)] = 1;
    }
  }
  for (const l of s.lances) for (let dy = -R.CRABE_RECHERCHE - R.CRABE_PORTEE_BOMBE; dy <= R.CRABE_RECHERCHE + R.CRABE_PORTEE_BOMBE; dy++)
    for (let dx = -R.CRABE_RECHERCHE - R.CRABE_PORTEE_BOMBE; dx <= R.CRABE_RECHERCHE + R.CRABE_PORTEE_BOMBE; dx++)
      if (dedans(s, l.x + dx, l.y + dy)) danger[idx(s, l.x + dx, l.y + dy)] = 1;
  const libre = (i) => s.cases[i] === VIDE && !s.bombeEn.has(i) && !danger[i] && s.flamme[i] <= 0;
  let best = null, bestD = -1;
  for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) {
    const i = idx(s, x, y);
    if (!libre(i) || s.bonus[i] >= 0) continue;
    if (![1, 2, 3, 4].some((d) => libre(idx(s, x + DIRS[d][0], y + DIRS[d][1])))) continue; // une sortie au moins
    let dmin = Infinity;
    for (const p of s.joueurs) if (p.vivant) dmin = Math.min(dmin, Math.abs(p.x - x - 0.5) + Math.abs(p.y - y - 0.5));
    if (dmin > bestD) { bestD = dmin; best = [x, y]; }
  }
  return best;
}

/* ajouterJoueur(etat, {id}) → événements. Pendant les premiers ARRIVEE_MAX de la manche, le joueur entre sur une case
   libre et sûre ; sinon (ou s'il n'y a pas de place) il commence comme crabe. Le nouveau joueur est le dernier de etat.joueurs. */
export function ajouterJoueur(s, j) {
  const i = s.joueurs.length, ev = [];
  const ecoule = s.phase === "decompte" ? 0 : s.duree - s.chrono;
  const place = s.phase !== "fin" && !s.ms && ecoule <= s.duree * R.ARRIVEE_MAX ? placeLibre(s) : null;
  const p = nouveauJoueur(j, i, ...(place || [Math.floor(s.W / 2), Math.floor(s.H / 2)]));
  s.joueurs.push(p);
  ev.push({ type: "arrivee", qui: i, crabe: !place });
  if (place) { if (s.phase === "jeu") p.invincible = R.INVINCIBLE_DEPART; }
  else { p.vivant = false; p.arriveTard = true; devenirCrabe(s, p, ev, (i * 0.381966 * anneau(s).P) % anneau(s).P); }
  return ev;
}

/* ================= classement et points ================= */

/* classement(etat) → [{i, rang}] du premier au dernier. Survivants d'abord (départage : éliminations, puis bonus),
   puis les éliminés du dernier au premier (morts au même pas = ex æquo). Les arrivés en crabe ne sont pas classés. */
export function classement(s) {
  const vivants = s.joueurs.filter((p) => p.vivant)
    .sort((a, b) => b.tues - a.tues || b.bonusPris.length - a.bonusPris.length || a.i - b.i);
  const morts = s.ordreMorts.slice().reverse().map((i) => s.joueurs[i]);
  const liste = vivants.concat(morts), res = [];
  const egal = (a, b) => a.vivant ? b.vivant && a.tues === b.tues && a.bonusPris.length === b.bonusPris.length : !b.vivant && a.mortTick === b.mortTick;
  liste.forEach((p, k) => res.push({ i: p.i, rang: k > 0 && egal(liste[k - 1], p) ? res[k - 1].rang : k + 1 }));
  return res;
}

const participants = (s) => s.joueurs.filter((p) => !p.arriveTard).length;

/* points de la manche par joueur (indices de etat.joueurs) : place (1er, 2e, 3e) + éliminations */
export function pointsManche(s) {
  const pts = s.joueurs.map((p) => p.tues * R.POINTS_ELIMINATION);
  if (participants(s) >= 2) for (const { i, rang } of classement(s)) pts[i] += R.POINTS_PLACE[rang - 1] || 0;
  return pts;
}

function determinerGagnant(s) {
  if (participants(s) < 2) return -1;
  const c = classement(s);
  return c.length && (c.length === 1 || c[1].rang > 1) ? c[0].i : -1;
}

/* ================= pas de simulation ================= */
export function step(s, entrees = {}, dt = R.TICK) {
  const ev = [];
  s.tick++; s.temps += dt;
  if (s.phase === "fin") return ev;
  if (s.phase === "decompte") {
    s.chrono -= dt;
    if (s.chrono <= 0) { s.phase = "jeu"; s.chrono = s.duree; for (const p of s.joueurs) p.invincible = R.INVINCIBLE_DEPART; ev.push({ type: "partez" }); }
    return ev;
  }

  /* 1. entrées et déplacements (les crabes tournent sur l'anneau) */
  for (const p of s.joueurs) {
    const e = entrees[p.id] || {};
    if (!p.vivant) { if (p.crabe) bougerCrabe(s, p, e, dt, ev); continue; }
    if (p.absent) { // manette déconnectée : le personnage s'endort, puis devient crabe
      p.dir = 0; p.absence += dt;
      if (p.absence >= R.ABSENCE_CRABE) { eliminer(s, p, -1, ev); devenirCrabe(s, p, ev, null, { absent: true }); }
      continue;
    }
    p.absence = 0;
    if (e.dir != null) p.dir = e.dir;
    p.histo.push([p.x, p.y]); if (p.histo.length > R.RETARD_POSE + 1) p.histo.shift();
    for (let n = 0; n < (e.bombes || 0); n++) poserBombe(s, p, ev, e.immediat);
    if (p.dir) {
      const dist = p.vitesse * dt;
      if (avancer(s, p, p.dir, dist) > EPS) p.depl = p.dir;
      else if (p.depl && p.depl !== p.dir && p.depl !== OPPOSE[p.dir]) avancer(s, p, p.depl, dist); // virage anticipé : on continue jusqu'à pouvoir tourner
      essayerPousser(s, p, ev);
    }
  }
  /* 1b. bombes qui glissent */
  for (const b of s.bombes) if (b.glisse) glisser(s, b, dt, ev);

  /* 2. on ne traverse sa bombe que tant qu'on ne l'a pas quittée */
  for (const b of s.bombes) b.trav = b.trav.filter((i) => { const j = s.joueurs[i]; return j.vivant && chevauche(j, b.x, b.y); });

  /* 3. flammes et blocs qui brûlent */
  for (let i = 0; i < s.W * s.H; i++) {
    if (s.flamme[i] > 0) { s.flamme[i] -= dt; if (s.flamme[i] <= 0) { s.flamme[i] = 0; s.flammeDe[i] = -1; } }
    if (s.protBonus[i] > 0) s.protBonus[i] = Math.max(0, s.protBonus[i] - dt);
    if (s.brule[i] > 0) {
      s.brule[i] -= dt;
      if (s.brule[i] <= 0) {
        s.brule[i] = 0; s.cases[i] = VIDE;
        const k = s.cache[i]; s.cache[i] = -1;
        if (k >= 0) { s.bonus[i] = k; s.protBonus[i] = R.PROTECTION_BONUS; }
        ev.push({ type: "bloc", x: i % s.W, y: Math.floor(i / s.W), sorte: k });
      }
    }
  }
  /* 4. bombes (les explosions de ce pas allument les flammes ; les chaînes partent DELAI_CHAINE plus tard),
        bombes lancées par les crabes, puis mort subite */
  for (const b of s.bombes.slice()) { b.meche -= dt; if (b.meche <= 0) exploser(s, b, ev); }
  avancerLances(s, dt, ev);
  if (!s.ms && s.duree - s.chrono >= s.duree * R.MORT_SUBITE) demarrerMortSubite(s, ev);
  if (s.ms) avancerMortSubite(s, dt, ev);

  /* 5. morts, puis bonus ramassés */
  for (const p of s.joueurs) {
    if (!p.vivant) continue;
    if (p.invincible > 0) p.invincible = Math.max(0, p.invincible - dt);
    const i = idx(s, ...caseDe(p));
    if (s.flamme[i] > 0 && p.invincible <= 0) { mourir(s, p, s.flammeDe[i], ev); continue; }
    if (s.bonus[i] >= 0) { const k = s.bonus[i]; s.bonus[i] = -1; appliquerBonus(p, k); ev.push({ type: "bonus", qui: p.i, sorte: k, x: i % s.W, y: Math.floor(i / s.W) }); }
  }

  /* 6. fin de manche : dernier survivant, ou fin du chrono (départage dans classement) */
  s.chrono -= dt;
  const vivants = s.joueurs.filter((p) => p.vivant).length;
  const fini = participants(s) >= 2 ? vivants <= 1 : vivants === 0;
  if (fini && s.finDans == null) s.finDans = R.FIN_APRES_DERNIER;
  else if (!fini) s.finDans = null; // un joueur est arrivé entre-temps
  if (s.finDans != null) s.finDans -= dt;
  if ((s.finDans != null && s.finDans <= 0) || s.chrono <= 0) {
    s.gagnant = determinerGagnant(s);
    s.phase = "fin"; ev.push({ type: "fin", gagnant: s.gagnant });
  }
  return ev;
}

/* empreinte de l'état, pour vérifier le déterminisme dans les tests */
export function empreinte(s) {
  let h = 2166136261;
  const mix = (v) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) >>> 0; };
  s.joueurs.forEach((p) => { mix(p.x); mix(p.y); mix(p.vivant ? 1 : 0); mix(p.portee); mix(p.bombesMax); if (p.crabe) { mix(p.crabe.x); mix(p.crabe.y); } });
  s.bombes.forEach((b) => { mix(b.x); mix(b.y); mix(b.meche); });
  s.lances.forEach((l) => { mix(l.x); mix(l.y); mix(l.t); });
  for (let i = 0; i < s.cases.length; i++) { mix(s.cases[i]); mix(s.bonus[i]); }
  return h;
}
