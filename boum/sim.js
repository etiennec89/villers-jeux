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
     s.lieu, s.sol, s.portes, s.vent, s.eboulis, s.cloche, s.dragees : mécanique du lieu (voir mecaniques.js)
     s.mode = "solo" | "equipes" | "couronne" ; joueur p : p.equipe (0 à 3, équipes seulement), s.equipeGagnante à la fin
     mode couronne : s.couronne = {x, y, porteur} (porteur = -1 si elle est par terre), p.regne = secondes avec la couronne,
                     p.retour = secondes avant de revenir en jeu (joueur éliminé : pas de crabe dans ce mode)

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
     {type:"bouclier", qui, x, y}                           le bouclier a absorbé une explosion ou un rocher
     {type:"couronne", qui, x, y, vole?}                    un joueur ramasse la couronne, ou la vole au joueur « vole » en le touchant
     {type:"couronneTombe", x, y, de}                       elle tombe (son porteur vient d'être éliminé)
     {type:"retour", qui, x, y}                             mode couronne : un éliminé revient en jeu
     {type:"fin", gagnant, equipe?}                         gagnant = index, ou -1 si manche nulle
     et ceux des lieux : ventAnnonce, rafale, alerteEboulis, eboulis, teleporte, porteFermee, clocheAnnonce, cloche, dragee */
import { R } from "./regles.js";
import { genererArene, ordreChute, departsParEquipe, VIDE, MUR, BLOC, SORTES_BONUS } from "./arenes.js";
import { initMecanique, tirerVent, facteurSol, porterJoueur, porterBombes, passerPortes, fermerPorte, avancerMecanique, eboulisAVenir, casesExplosion } from "./mecaniques.js";

export const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
export const OPPOSE = [0, 2, 1, 4, 3];
const EPS = 1e-6;

/* aléatoire reproductible stocké dans l'état (sérialisable) */
function alea(s) { s.rng = (s.rng + 0x6d2b79f5) >>> 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

function nouveauJoueur(j, i, x, y) {
  return { id: j.id, i, x: x + 0.5, y: y + 0.5, dir: 0, depl: 0, vitesse: R.VITESSE_BASE, bombesMax: R.BOMBES_DEPART, portee: R.PORTEE_DEPART,
    pouvoirs: {}, bonusPris: [], vivant: true, invincible: 0, tues: 0, mortPar: -1, histo: [], absent: false, absence: 0, crabe: null,
    equipe: j.equipe ?? -1, porte: -1, regne: 0, retour: null, blocs: 0 };
}

/* creerPartie([{id, equipe?}], graine, { lieu?, mode?, arene? }) → état d'une manche (arene : arène toute faite, pour les tests) */
export function creerPartie(joueurs, graine = 1, opts = {}) {
  const ar = opts.arene || genererArene(joueurs.length, graine, opts);
  const { W, H } = ar, mode = opts.mode || "solo";
  const departs = mode === "equipes" && ar.departs.length === joueurs.length ? departsParEquipe(ar.departs, joueurs.map((j) => j.equipe ?? 0), W, H) : ar.departs;
  const s = {
    lieu: ar.lieu || "plage", sol: ar.sol || new Uint8Array(W * H), portes: ar.portes || [], mode, couronne: null,
    rng: (graine * 2654435761) >>> 0, tick: 0, temps: 0,
    phase: "decompte", chrono: R.COMPTE_A_REBOURS, duree: mode === "couronne" ? R.COURONNE_DUREE(joueurs.length) : R.DUREE_MANCHE(joueurs.length), finDans: null, gagnant: null,
    W, H, cases: ar.cases, cache: ar.cache,
    bonus: new Int8Array(W * H).fill(-1), protBonus: new Float32Array(W * H),
    flamme: new Float32Array(W * H), flammeDe: new Int16Array(W * H).fill(-1),
    flammeAvant: new Int16Array(W * H).fill(-1), // auteur de la flamme encore vive que la dernière a recouverte (équipes)
    brule: new Float32Array(W * H),
    bombes: [], bombeEn: new Map(), idBombe: 1,
    ordreMorts: [], alertes: [], lances: [], ms: null,
    joueurs: joueurs.map((j, i) => nouveauJoueur(j, i, ...departs[i]))
  };
  initMecanique(s); tirerVent(s, alea);
  if (mode === "couronne") poserCouronne(s, Math.floor((W - 1) / 2), Math.floor((H - 1) / 2));
  return s;
}

/* deux joueurs de la même équipe (jamais soi-même : on n'est pas à l'abri de ses propres bombes) */
export const allies = (s, a, b) => s.mode === "equipes" && a !== b && a.equipe >= 0 && a.equipe === b.equipe;

const idx = (s, x, y) => y * s.W + x;
const dedans = (s, x, y) => x >= 0 && y >= 0 && x < s.W && y < s.H;
export const caseDe = (p) => [Math.floor(p.x), Math.floor(p.y)];

function passable(s, p, x, y) {
  if (!dedans(s, x, y)) return false;
  const i = idx(s, x, y);
  if (s.cases[i] !== VIDE) return false;
  const b = s.bombeEn.get(i);
  return !b || b.trav.includes(p.i) || allies(s, p, s.joueurs[b.par]); // on enjambe les bombes de ses équipiers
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
  const enflammer = (i) => { if (s.flamme[i] > 0 && s.flammeDe[i] !== b.par) s.flammeAvant[i] = s.flammeDe[i]; s.flamme[i] = R.FLAMME; s.flammeDe[i] = b.par; };
  enflammer(idx(s, b.x, b.y));
  for (let d = 1; d <= 4; d++) {
    const [dx, dy] = DIRS[d];
    for (let k = 1; k <= b.portee; k++) {
      const x = b.x + dx * k, y = b.y + dy * k, i = idx(s, x, y);
      if (!dedans(s, x, y) || s.cases[i] === MUR) break;
      if (s.cases[i] === BLOC) { if (s.brule[i] <= 0) { s.brule[i] = R.FLAMME; s.joueurs[b.par].blocs++; } enflammer(i); touchees.push([x, y]); break; }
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

/* le joueur qui a le pied, collé contre une bombe au centre de sa case, la pousse dans sa direction
   (une bombe emportée par un tapis se pousse aussi : elle est recalée au centre de sa case) */
function essayerPousser(s, p, ev) {
  if (!p.pouvoirs.pied || !p.dir) return;
  const [dx, dy] = DIRS[p.dir], [cx, cy] = caseDe(p);
  if (Math.abs(p.x - cx - 0.5) > 0.01 || Math.abs(p.y - cy - 0.5) > 0.01) return;
  const b = s.bombeEn.get(idx(s, cx + dx, cy + dy));
  if (!b || (b.glisse && !b.tapis) || b.trav.includes(p.i) || !libreGlisse(s, b, b.x + dx, b.y + dy)) return;
  b.glisse = p.dir; b.px = b.x + 0.5; b.py = b.y + 0.5; delete b.reste; delete b.vg; delete b.tapis;
  ev.push({ type: "pousse", x: b.x, y: b.y, par: p.i });
}

function arreterBombe(b, ev) {
  const tapis = b.tapis;
  delete b.glisse; delete b.px; delete b.py; delete b.reste; delete b.vg; delete b.tapis;
  if (!tapis) ev.push({ type: "arret", x: b.x, y: b.y });
}

/* fait glisser b : elle passe de case en case tant que la suivante est libre, sinon s'arrête au centre de la sienne.
   b.reste (facultatif) : nombre de cases qu'il lui reste à parcourir ; b.vg : sa vitesse (vent, tapis) */
function glisser(s, b, dt, ev) {
  const [dx, dy] = DIRS[b.glisse];
  let reste = (b.vg || R.VITESSE_GLISSE) * dt;
  while (reste > EPS) {
    const avant = (b.x + 0.5 - b.px) * dx + (b.y + 0.5 - b.py) * dy; // > 0 : le centre de la case est encore devant
    if (b.reste === 0 || !libreGlisse(s, b, b.x + dx, b.y + dy)) {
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
      b.x += dx; b.y += dy; if (b.reste != null) b.reste--;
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
  let x = b.x, y = b.y, reste = b.reste ?? Infinity;
  while (reste-- > 0 && libreGlisse(s, b, x + dx, y + dy)) { x += dx; y += dy; }
  return [x, y];
}

/* cases où la bombe b peut se trouver quand elle explosera : glissade, vent et tapis annoncés (pour les bots) */
export const ouExplosera = (s, b) => casesExplosion(s, b, libreGlisse);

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
  const roi = s.couronne && s.couronne.porteur === p.i;
  if (par >= 0 && par !== p.i && !allies(s, p, s.joueurs[par]) && (s.mode !== "couronne" || roi)) s.joueurs[par].tues++; // couronne : seul le roi détrôné compte
  ev.push(chute ? { type: "mort", qui: p.i, par, chute: true } : { type: "mort", qui: p.i, par });
  eliminer(s, p, par, ev);
  if (s.mode === "couronne") { p.retour = R.COURONNE_RETOUR; if (roi) lacherCouronne(s, p, ev); }
  else devenirCrabe(s, p, ev);
}
/* une flamme ou un rocher atteint p : son bouclier l'absorbe s'il en a un */
function toucher(s, p, par, ev, chute) {
  if (p.pouvoirs.bouclier) {
    delete p.pouvoirs.bouclier; p.invincible = R.BOUCLIER_REPIT;
    ev.push({ type: "bouclier", qui: p.i, x: Math.floor(p.x), y: Math.floor(p.y) });
  } else mourir(s, p, par, ev, chute);
}
/* auteur de la flamme qui blesse p sur la case i, ou null : celles des équipiers ne comptent pas */
function flammeEnnemie(s, p, i) {
  if (s.flamme[i] <= 0) return null;
  for (const par of [s.flammeDe[i], s.flammeAvant[i]]) if (par < 0 || !allies(s, p, s.joueurs[par])) { if (par >= 0 || s.flammeDe[i] < 0) return par; }
  return null;
}

/* ================= mode couronne ================= */
/* la couronne se pose sur la case libre (sans mur ni bloc) la plus proche de (x, y) */
function poserCouronne(s, x, y) {
  let best = null, bd = Infinity;
  for (let j = 1; j < s.H - 1; j++) for (let i = 1; i < s.W - 1; i++) {
    const d = Math.abs(i - x) + Math.abs(j - y);
    if (s.cases[idx(s, i, j)] === VIDE && d < bd) { bd = d; best = [i, j]; }
  }
  s.couronne = { x: best[0], y: best[1], porteur: -1, libre: 0, abri: 0 };
}
function lacherCouronne(s, p, ev) {
  const [x, y] = caseDe(p);
  poserCouronne(s, x, y); s.couronne.libre = R.FLAMME; // le temps que les flammes s'éteignent
  ev.push({ type: "couronneTombe", x: s.couronne.x, y: s.couronne.y, de: p.i });
}
function avancerCouronne(s, dt, ev) {
  const c = s.couronne;
  c.libre = Math.max(0, c.libre - dt);
  if (c.porteur >= 0) {
    const p = s.joueurs[c.porteur];
    if (!p.vivant) lacherCouronne(s, p, ev);
    else {
      p.regne += dt; c.x = Math.floor(p.x); c.y = Math.floor(p.y); c.abri = Math.max(0, c.abri - dt);
      const v = c.abri <= 0 && p.invincible <= 0 && s.joueurs.find((j) => j !== p && j.vivant && !j.absent && Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < R.COURONNE_CONTACT);
      if (v) { c.porteur = v.i; c.abri = R.COURONNE_ABRI; ev.push({ type: "couronne", qui: v.i, x: Math.floor(v.x), y: Math.floor(v.y), vole: p.i }); }
    }
  } else if (c.libre <= 0) {
    const p = s.joueurs.filter((j) => j.vivant && !j.absent && Math.floor(j.x) === c.x && Math.floor(j.y) === c.y)
      .sort((a, b) => Math.hypot(a.x - c.x - 0.5, a.y - c.y - 0.5) - Math.hypot(b.x - c.x - 0.5, b.y - c.y - 0.5) || a.i - b.i)[0];
    if (p) { c.porteur = p.i; c.abri = R.COURONNE_ABRI; ev.push({ type: "couronne", qui: p.i, x: c.x, y: c.y }); }
  }
  for (const p of s.joueurs) { // les éliminés reviennent (bonus perdus en partie : voir eliminer)
    if (p.vivant || p.retour == null || p.absent) continue;
    if ((p.retour -= dt) > 0) continue;
    const place = placeLibre(s); if (!place) { p.retour = 0.2; continue; }
    p.x = place[0] + 0.5; p.y = place[1] + 0.5; p.vivant = true; p.retour = null; p.absence = 0; p.histo.length = 0; p.depl = 0; p.porte = -1;
    p.invincible = R.INVINCIBLE_DEPART;
    const k = s.ordreMorts.lastIndexOf(p.i); if (k >= 0) s.ordreMorts.splice(k, 1);
    ev.push({ type: "retour", qui: p.i, x: place[0], y: place[1] });
  }
}

/* ================= mort subite ================= */
function demarrerMortSubite(s, ev) {
  const ordre = ordreChute(s.W, s.H).filter((i) => s.cases[i] !== MUR);
  const fenetre = Math.max(0, s.chrono - R.ALERTE_CHUTE - R.FINALE); // la dernière case tombe FINALE secondes avant la fin
  s.ms = { ordre, k: 0, debut: s.temps, pas: ordre.length > 1 ? fenetre / (ordre.length - 1) : 0 };
  ev.push({ type: "mortSubite" });
}

function chute(s, x, y, ev) {
  const i = idx(s, x, y), b = s.bombeEn.get(i);
  if (b) retirerBombe(s, b);
  fermerPorte(s, i, ev); s.sol[i] = 0;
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

/* cases qui vont tomber dans moins de horizon secondes, éboulis compris : [[indice, temps avant l'impact]] (pour les bots) */
export function chutesAVenir(s, horizon) {
  const res = s.alertes.map((a) => [idx(s, a.x, a.y), a.t]).concat(eboulisAVenir(s));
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
  for (const [i] of eboulisAVenir(s)) danger[i] = 1;
  for (const b of s.bombes) for (const [bx, by] of ouExplosera(s, b).concat([[b.x, b.y]])) {
    danger[idx(s, bx, by)] = 1;
    for (let d = 1; d <= 4; d++) for (let k = 1; k <= b.portee; k++) {
      const x = bx + DIRS[d][0] * k, y = by + DIRS[d][1] * k;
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
    if (!libre(i) || s.bonus[i] >= 0 || s.sol[i] || (s.couronne && s.couronne.porteur < 0 && s.couronne.x === x && s.couronne.y === y)) continue;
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
  const place = s.phase !== "fin" && !s.ms && (s.mode === "couronne" || ecoule <= s.duree * R.ARRIVEE_MAX) ? placeLibre(s) : null;
  const p = nouveauJoueur(j, i, ...(place || [Math.floor(s.W / 2), Math.floor(s.H / 2)]));
  s.joueurs.push(p);
  ev.push({ type: "arrivee", qui: i, crabe: !place });
  if (place) { if (s.phase === "jeu") p.invincible = R.INVINCIBLE_DEPART; }
  else if (s.mode === "couronne") { p.vivant = false; p.retour = 1; } // pas de place pour l'instant : il entre dès que possible
  else { p.vivant = false; p.arriveTard = true; devenirCrabe(s, p, ev, (i * 0.381966 * anneau(s).P) % anneau(s).P); }
  return ev;
}

/* ================= classement et points ================= */

const departage = (a, b) => b.tues - a.tues || b.bonusPris.length - a.bonusPris.length || b.blocs - a.blocs;
/* classement(etat) → [{i, rang}] du premier au dernier. Survivants d'abord (départage : éliminations, bonus, puis blocs cassés),
   puis les éliminés du dernier au premier (morts au même pas : même départage). Les arrivés en crabe ne sont pas classés.
   Mode couronne : au temps de règne (au dixième de seconde), puis aux rois détrônés. */
export function classement(s) {
  if (s.mode === "couronne") {
    const regne = (p) => Math.round(p.regne * 10), l = s.joueurs.slice().sort((a, b) => regne(b) - regne(a) || b.tues - a.tues || a.i - b.i), r = [];
    l.forEach((p, k) => r.push({ i: p.i, rang: k > 0 && regne(l[k - 1]) === regne(p) && l[k - 1].tues === p.tues ? r[k - 1].rang : k + 1 }));
    return r;
  }
  const vivants = s.joueurs.filter((p) => p.vivant)
    .sort((a, b) => departage(a, b) || a.i - b.i);
  const morts = s.ordreMorts.map((i) => s.joueurs[i]).sort((a, b) => b.mortTick - a.mortTick || departage(a, b) || a.i - b.i);
  const liste = vivants.concat(morts), res = [];
  const egal = (a, b) => a.vivant === b.vivant && (a.vivant || a.mortTick === b.mortTick) && departage(a, b) === 0;
  liste.forEach((p, k) => res.push({ i: p.i, rang: k > 0 && egal(liste[k - 1], p) ? res[k - 1].rang : k + 1 }));
  return res;
}

const participants = (s) => s.joueurs.filter((p) => !p.arriveTard).length;

/* classementEquipes(etat) → [{equipe, vivants, tues, rang}] : équipes encore debout d'abord (au nombre de survivants),
   puis les autres dans l'ordre inverse de leur disparition ; à égalité : éliminations, bonus, blocs cassés (comme en solo) */
export function classementEquipes(s) {
  const somme = (m, f) => m.reduce((a, p) => a + f(p), 0);
  const eq = [...new Set(s.joueurs.filter((p) => !p.arriveTard).map((p) => p.equipe))].map((e) => {
    const m = s.joueurs.filter((p) => p.equipe === e);
    return { equipe: e, vivants: m.filter((p) => p.vivant).length, tues: somme(m, (p) => p.tues), bonus: somme(m, (p) => p.bonusPris.length), blocs: somme(m, (p) => p.blocs), fin: Math.max(0, ...m.map((p) => p.mortTick || 0)) };
  });
  const cmp = (a, b) => (b.vivants > 0) - (a.vivants > 0) || (a.vivants ? b.vivants - a.vivants : b.fin - a.fin) || b.tues - a.tues || b.bonus - a.bonus || b.blocs - a.blocs;
  eq.sort((a, b) => cmp(a, b) || a.equipe - b.equipe);
  eq.forEach((e, k) => { e.rang = k > 0 && cmp(eq[k - 1], e) === 0 ? eq[k - 1].rang : k + 1; });
  return eq;
}

/* points de la manche par joueur (indices de etat.joueurs) : place (1er, 2e, 3e) ou place de l'équipe, + éliminations */
export function pointsManche(s) {
  const pts = s.joueurs.map((p) => p.tues * R.POINTS_ELIMINATION);
  if (s.mode === "equipes") { for (const e of classementEquipes(s)) for (const p of s.joueurs) if (p.equipe === e.equipe) pts[p.i] += R.POINTS_EQUIPE[e.rang - 1] || 0; return pts; }
  if (s.mode === "couronne") { for (const { i, rang } of classement(s)) if (s.joueurs[i].regne >= 1) pts[i] += R.POINTS_PLACE[rang - 1] || 0; return pts; }
  if (participants(s) >= 2) for (const { i, rang } of classement(s)) pts[i] += R.POINTS_PLACE[rang - 1] || 0;
  return pts;
}

function determinerGagnant(s) {
  if (participants(s) < 2) return -1;
  if (s.mode === "equipes") {
    const [a, b] = classementEquipes(s); if (b && b.rang === a.rang) return -1;
    s.equipeGagnante = a.equipe; // le portrait du vainqueur : le meilleur de l'équipe
    return classement(s).find(({ i }) => s.joueurs[i].equipe === a.equipe).i;
  }
  if (s.mode === "couronne" && !s.joueurs.some((p) => p.regne >= 1)) return -1;
  const c = classement(s);
  return c.length && (c.length === 1 || c[1].rang > 1) ? c[0].i : -1;
}

/* ================= pas de simulation ================= */
const OUTILS = { alea, libreGlisse, retirerBombe, toucher };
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
      if (p.absence >= R.ABSENCE_CRABE) {
        eliminer(s, p, -1, ev);
        if (s.mode === "couronne") p.retour = 0.5; // il reviendra en jeu avec sa manette
        else devenirCrabe(s, p, ev, null, { absent: true });
      } else porterJoueur(s, p, dt, avancer);
      continue;
    }
    p.absence = 0;
    if (e.dir != null) p.dir = e.dir;
    p.histo.push([p.x, p.y]); if (p.histo.length > R.RETARD_POSE + 1) p.histo.shift();
    for (let n = 0; n < (e.bombes || 0); n++) poserBombe(s, p, ev, e.immediat);
    if (p.dir) {
      const roi = s.couronne && s.couronne.porteur === p.i;
      const dist = (roi ? Math.min(p.vitesse, R.COURONNE_VITESSE) : p.vitesse) * facteurSol(s, p) * dt;
      if (avancer(s, p, p.dir, dist) > EPS) p.depl = p.dir;
      else if (p.depl && p.depl !== p.dir && p.depl !== OPPOSE[p.dir]) avancer(s, p, p.depl, dist); // virage anticipé : on continue jusqu'à pouvoir tourner
      essayerPousser(s, p, ev);
    }
    porterJoueur(s, p, dt, avancer);
  }
  if (s.portes.length) passerPortes(s, ev);
  /* 1b. bombes qui glissent (pied, vent, tapis) */
  if (s.lieu === "marche") porterBombes(s, libreGlisse);
  for (const b of s.bombes) if (b.glisse) glisser(s, b, dt, ev);

  /* 2. on ne traverse sa bombe que tant qu'on ne l'a pas quittée */
  for (const b of s.bombes) b.trav = b.trav.filter((i) => { const j = s.joueurs[i]; return j.vivant && chevauche(j, b.x, b.y); });

  /* 3. flammes et blocs qui brûlent */
  for (let i = 0; i < s.W * s.H; i++) {
    if (s.flamme[i] > 0) { s.flamme[i] -= dt; if (s.flamme[i] <= 0) { s.flamme[i] = 0; s.flammeDe[i] = s.flammeAvant[i] = -1; } }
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
  avancerMecanique(s, dt, ev, OUTILS);
  if (s.mode !== "couronne" && !s.ms && s.duree - s.chrono >= s.duree * R.MORT_SUBITE) demarrerMortSubite(s, ev);
  if (s.ms) avancerMortSubite(s, dt, ev);

  /* 5. morts, puis bonus ramassés */
  for (const p of s.joueurs) {
    if (!p.vivant) continue;
    if (p.invincible > 0) p.invincible = Math.max(0, p.invincible - dt);
    const i = idx(s, ...caseDe(p));
    const par = p.invincible <= 0 ? flammeEnnemie(s, p, i) : null;
    if (par != null) { toucher(s, p, par, ev); if (!p.vivant) continue; }
    if (s.bonus[i] >= 0) { const k = s.bonus[i]; s.bonus[i] = -1; appliquerBonus(p, k); ev.push({ type: "bonus", qui: p.i, sorte: k, x: i % s.W, y: Math.floor(i / s.W) }); }
  }

  /* 6. fin de manche : dernier survivant, ou fin du chrono (départage dans classement) */
  s.chrono -= dt;
  const vivants = s.joueurs.filter((p) => p.vivant).length;
  if (s.couronne) avancerCouronne(s, dt, ev);
  const camps = s.mode === "equipes" && new Set(s.joueurs.filter((p) => !p.arriveTard).map((p) => p.equipe)).size >= 2;
  const fini = s.mode === "couronne" ? s.joueurs.some((p) => p.regne >= R.COURONNE_CIBLE)
    : camps ? new Set(s.joueurs.filter((p) => p.vivant).map((p) => p.equipe)).size <= 1
      : participants(s) >= 2 ? vivants <= 1 : vivants === 0;
  if (fini && s.finDans == null) s.finDans = R.FIN_APRES_DERNIER;
  else if (!fini) s.finDans = null; // un joueur est arrivé entre-temps
  if (s.finDans != null) s.finDans -= dt;
  if ((s.finDans != null && s.finDans <= 0) || s.chrono <= 0) {
    s.gagnant = determinerGagnant(s);
    s.phase = "fin"; ev.push(s.equipeGagnante != null ? { type: "fin", gagnant: s.gagnant, equipe: s.equipeGagnante } : { type: "fin", gagnant: s.gagnant });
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
  if (s.vent) { mix(s.vent.t); mix(s.vent.dir); }
  if (s.couronne) { mix(s.couronne.x); mix(s.couronne.porteur); s.joueurs.forEach((p) => mix(p.regne)); }
  return h;
}
