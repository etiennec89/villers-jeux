/* Villers Boum ! — simulation pure et déterministe (aucun DOM, aucun Three.js, testable dans Node).
   step(etat, entrees, dt) fait avancer le jeu d'un pas et renvoie la liste des événements.
   Le rendu, les effets et les sons ne font que LIRE l'état et réagir aux événements.

   Coordonnées : une case (x, y) couvre [x, x+1[ × [y, y+1[ ; son centre est (x+0.5, y+0.5). y vers le bas.
   Directions : 0 aucune, 1 haut, 2 bas, 3 gauche, 4 droite.
   Entrées : { [idJoueur]: { dir: 0..4, bombes: nb de nouveaux appuis, action: nb de nouveaux appuis, immediat: true pour les bots
   (sans compensation du retard d'image) } }

   Événements émis :
     {type:"partez"}                                        fin du compte à rebours
     {type:"pose", x, y, par}                               bombe posée
     {type:"explosion", x, y, par, cases:[[x,y],…]}         une bombe explose (cases touchées par la flamme)
     {type:"bloc", x, y, sorte}                             un bloc finit de brûler ; sorte = bonus révélé ou -1
     {type:"bonus", qui, sorte, x, y}                       bonus ramassé
     {type:"bonusDetruit", x, y}                            bonus brûlé
     {type:"bonusLache", x, y, sorte}                       bonus perdu par un joueur éliminé
     {type:"mort", qui, par}                                par = index du poseur de la bombe (peut être qui)
     {type:"fin", gagnant}                                  gagnant = index, ou -1 si manche nulle            */
import { R } from "./regles.js";
import { genererArene, VIDE, MUR, BLOC, SORTES_BONUS } from "./arenes.js";

export const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
export const OPPOSE = [0, 2, 1, 4, 3];
const EPS = 1e-6;

/* aléatoire reproductible stocké dans l'état (sérialisable) */
function alea(s) { s.rng = (s.rng + 0x6d2b79f5) >>> 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/* creerPartie([{id}], graine, { arene? }) → état d'une manche */
export function creerPartie(joueurs, graine = 1, opts = {}) {
  const ar = opts.arene || genererArene(joueurs.length, graine, opts);
  const { W, H } = ar;
  const s = {
    rng: (graine * 2654435761) >>> 0, tick: 0, temps: 0,
    phase: "decompte", chrono: R.COMPTE_A_REBOURS, duree: R.DUREE_MANCHE(joueurs.length), finDans: null, gagnant: null,
    W, H, cases: ar.cases, cache: ar.cache,
    bonus: new Int8Array(W * H).fill(-1), protBonus: new Float32Array(W * H),
    flamme: new Float32Array(W * H), flammeDe: new Int16Array(W * H).fill(-1),
    brule: new Float32Array(W * H),
    bombes: [], bombeEn: new Map(), idBombe: 1,
    joueurs: joueurs.map((j, i) => {
      const [x, y] = ar.departs[i];
      return { id: j.id, i, x: x + 0.5, y: y + 0.5, dir: 0, depl: 0, vitesse: R.VITESSE_BASE, bombesMax: R.BOMBES_DEPART, portee: R.PORTEE_DEPART,
        pouvoirs: {}, bonusPris: [], vivant: true, invincible: 0, tues: 0, mortPar: -1, histo: [] };
    })
  };
  return s;
}

const idx = (s, x, y) => y * s.W + x;
export const caseDe = (p) => [Math.floor(p.x), Math.floor(p.y)];

function passable(s, p, x, y) {
  if (x < 0 || y < 0 || x >= s.W || y >= s.H) return false;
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

function poserBombe(s, p, ev, immediat) {
  if (s.bombes.filter((b) => b.par === p.i).length >= p.bombesMax) return;
  const libre = (x, y) => { const i = idx(s, x, y); return s.cases[i] === VIDE && !s.bombeEn.has(i); };
  const passe = (!immediat && p.histo[0]) || [p.x, p.y]; // position d'il y a RETARD_POSE ticks (latence de l'image)
  let [x, y] = [Math.floor(passe[0]), Math.floor(passe[1])];
  if (!libre(x, y) || !chevauche(p, x, y)) [x, y] = caseDe(p);
  if (!libre(x, y)) return;
  const b = { id: s.idBombe++, x, y, par: p.i, meche: R.MECHE, portee: p.portee, trav: s.joueurs.filter((j) => j.vivant && chevauche(j, x, y)).map((j) => j.i) };
  s.bombes.push(b); s.bombeEn.set(idx(s, x, y), b);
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
      if (s.cases[i] === MUR) break;
      if (s.cases[i] === BLOC) { if (s.brule[i] <= 0) s.brule[i] = R.FLAMME; enflammer(i); touchees.push([x, y]); break; }
      enflammer(i); touchees.push([x, y]);
      const autre = s.bombeEn.get(i);
      if (autre) { autre.meche = Math.min(autre.meche, R.DELAI_CHAINE); break; }
      if (s.bonus[i] >= 0 && s.protBonus[i] <= 0) { s.bonus[i] = -1; ev.push({ type: "bonusDetruit", x, y }); break; }
    }
  }
  ev.push({ type: "explosion", x: b.x, y: b.y, par: b.par, cases: touchees });
}

function appliquerBonus(p, k) {
  const sorte = SORTES_BONUS[k];
  if (sorte === "portee") p.portee = Math.min(R.PORTEE_MAX, p.portee + 1);
  else if (sorte === "bombe") p.bombesMax = Math.min(R.BOMBES_MAX, p.bombesMax + 1);
  else if (sorte === "vitesse") p.vitesse = Math.min(R.VITESSE_MAX, p.vitesse + R.VITESSE_BONUS);
  else p.pouvoirs[sorte] = true; // pied, gant… : effets à implémenter (CONCEPTION.md §3)
  p.bonusPris.push(k);
}

function mourir(s, p, par, ev) {
  p.vivant = false; p.mortPar = par; p.dir = 0;
  if (par >= 0 && par !== p.i) s.joueurs[par].tues++;
  ev.push({ type: "mort", qui: p.i, par });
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

export function step(s, entrees = {}, dt = R.TICK) {
  const ev = [];
  s.tick++; s.temps += dt;
  if (s.phase === "fin") return ev;
  if (s.phase === "decompte") {
    s.chrono -= dt;
    if (s.chrono <= 0) { s.phase = "jeu"; s.chrono = s.duree; for (const p of s.joueurs) p.invincible = R.INVINCIBLE_DEPART; ev.push({ type: "partez" }); }
    return ev;
  }

  /* 1. entrées et déplacements */
  for (const p of s.joueurs) {
    if (!p.vivant) continue;
    const e = entrees[p.id] || {};
    if (e.dir != null) p.dir = e.dir;
    p.histo.push([p.x, p.y]); if (p.histo.length > R.RETARD_POSE + 1) p.histo.shift();
    for (let n = 0; n < (e.bombes || 0); n++) poserBombe(s, p, ev, e.immediat);
    if (p.dir) {
      const dist = p.vitesse * dt;
      if (avancer(s, p, p.dir, dist) > EPS) p.depl = p.dir;
      else if (p.depl && p.depl !== p.dir && p.depl !== OPPOSE[p.dir]) avancer(s, p, p.depl, dist); // virage anticipé : on continue jusqu'à pouvoir tourner
    }
  }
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
  /* 4. bombes (les explosions de ce pas allument les flammes ; les chaînes partent DELAI_CHAINE plus tard) */
  for (const b of s.bombes.slice()) { b.meche -= dt; if (b.meche <= 0) exploser(s, b, ev); }

  /* 5. morts, puis bonus ramassés */
  for (const p of s.joueurs) {
    if (!p.vivant) continue;
    if (p.invincible > 0) p.invincible = Math.max(0, p.invincible - dt);
    const i = idx(s, ...caseDe(p));
    if (s.flamme[i] > 0 && p.invincible <= 0) { mourir(s, p, s.flammeDe[i], ev); continue; }
    if (s.bonus[i] >= 0) { const k = s.bonus[i]; s.bonus[i] = -1; appliquerBonus(p, k); ev.push({ type: "bonus", qui: p.i, sorte: k, x: i % s.W, y: Math.floor(i / s.W) }); }
  }

  /* 6. fin de manche */
  s.chrono -= dt;
  const vivants = s.joueurs.filter((p) => p.vivant);
  const fini = s.joueurs.length >= 2 ? vivants.length <= 1 : vivants.length === 0;
  if (fini && s.finDans == null) s.finDans = R.FIN_APRES_DERNIER;
  if (s.finDans != null) s.finDans -= dt;
  if ((s.finDans != null && s.finDans <= 0) || s.chrono <= 0) {
    // TODO (agent jeu) : mort subite à la moitié du temps au lieu d'une manche nulle au chrono (CONCEPTION.md §4)
    const v = s.joueurs.filter((p) => p.vivant);
    s.gagnant = v.length === 1 && s.joueurs.length >= 2 ? v[0].i : -1;
    s.phase = "fin"; ev.push({ type: "fin", gagnant: s.gagnant });
  }
  return ev;
}

/* empreinte de l'état, pour vérifier le déterminisme dans les tests */
export function empreinte(s) {
  let h = 2166136261;
  const mix = (v) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) >>> 0; };
  s.joueurs.forEach((p) => { mix(p.x); mix(p.y); mix(p.vivant ? 1 : 0); mix(p.portee); mix(p.bombesMax); });
  s.bombes.forEach((b) => { mix(b.x); mix(b.y); mix(b.meche); });
  for (let i = 0; i < s.cases.length; i++) { mix(s.cases[i]); mix(s.bonus[i]); }
  return h;
}
