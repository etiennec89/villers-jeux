/* Villers Boum ! — bots simples (côté écran), pour remplir l'arène et tester à 20 joueurs.
   Ils fuient les flammes à venir et les cases qui vont tomber (mort subite, éboulis), ramassent les bonus, cassent des blocs,
   posent des bombes près des autres joueurs seulement s'ils ont une échappatoire, poussent les bombes vers leurs
   adversaires quand ils ont le pied, et une fois éliminés jouent en crabe. Niveau 0 (maladroit) à 2 (solide).
   Ils connaissent les lieux : bombes déplacées par le vent ou les tapis (ouExplosera), boue, portes du casino, dragées.
   Ils connaissent les modes : pas d'attaque contre un équipier ; course à la couronne, fuite quand ils la portent. */
import { R } from "./regles.js";
import { VIDE, BLOC, SOL, estTapis, rng } from "./arenes.js";
import { arretGlisse, ouExplosera, chutesAVenir, viseeCrabe, dirAnneau, longueurAnneau, allies } from "./sim.js";
import { sortiePorte } from "./mecaniques.js";

const V4 = [[0, -1, 1], [0, 1, 2], [-1, 0, 3], [1, 0, 4]]; // dx, dy, direction
const HORIZON_CHUTE = 5; // les bots anticipent les cases qui tombent dans moins de 5 s
const PATIENCE = 2.5, OUBLI = 4; // secondes : au bout de PATIENCE sur la même case, un bot bouge ; il évite OUBLI s un endroit où poser est trop risqué
const CONSTANCE = 3; // préférence pour le but déjà choisi
const DANGER_PROCHE = R.MECHE + R.CRABE_VOL + R.CRABE_MECHE; // au-delà, une menace n'est pas encore urgente

/* zone d'une explosion en croix depuis (x, y) */
function zone(s, x, y, portee) {
  const z = [y * s.W + x];
  for (const [dx, dy] of V4) for (let k = 1; k <= portee; k++) {
    const cx = x + dx * k, cy = y + dy * k;
    if (cx < 0 || cy < 0 || cx >= s.W || cy >= s.H) break;
    const c = s.cases[cy * s.W + cx];
    if (c !== VIDE) break;
    z.push(cy * s.W + cx);
  }
  return z;
}

/* carte des dangers (extra : bombes imaginaires à ajouter) : pour chaque case, temps avant qu'une flamme y passe (Infinity = sûr) ;
   C : temps avant que la case tombe (mort subite, éboulis).
   moi : ses équipiers ne le blessent pas, leurs bombes ne comptent que si elles en déclenchent une autre */
function dangers(s, extra, moi) {
  const D = new Float32Array(s.W * s.H).fill(Infinity), C = new Float32Array(s.W * s.H).fill(Infinity);
  const src = extra ? s.bombes.concat(extra) : s.bombes, bombes = [];
  for (const b of src) {
    const amie = moi && allies(s, moi, s.joueurs[b.par]);
    for (const [x, y] of ouExplosera(s, b)) bombes.push({ x, y, t: Math.max(0, b.meche), zone: zone(s, x, y, b.portee), amie });
  }
  for (const l of s.lances) bombes.push({ x: l.x, y: l.y, t: l.t + R.CRABE_MECHE, zone: zone(s, l.x, l.y, R.CRABE_PORTEE_BOMBE), lance: true, amie: moi && allies(s, moi, s.joueurs[l.par]) });
  for (let i = 0; i < D.length; i++) if (s.flamme[i] > 0 && !(moi && s.flammeDe[i] >= 0 && allies(s, moi, s.joueurs[s.flammeDe[i]]))) D[i] = 0;
  // réactions en chaîne : une bombe dans la zone d'une autre explose au plus tard juste après elle
  for (let it = 0; it < 4; it++) for (const a of bombes) for (const b of bombes) {
    if (a !== b && !a.lance && a.t + 0.1 < b.t && a.zone.includes(b.y * s.W + b.x)) b.t = a.t + 0.1;
  }
  for (const b of bombes) if (!b.amie) for (const i of b.zone) if (b.t < D[i]) D[i] = b.t;
  for (const [i, t] of chutesAVenir(s, HORIZON_CHUTE)) { C[i] = Math.min(C[i], t); D[i] = Math.min(D[i], t); }
  return { D, C };
}

const bombeBloque = (s, p, i) => { const b = s.bombeEn.get(i); return !!b && !allies(s, p, s.joueurs[b.par]); };

/* temps pour passer de la case c à sa voisine dans la direction dir (boue, tapis, couronne) */
function pasDe(s, p, c, dir) {
  let v = s.couronne && s.couronne.porteur === p.i ? Math.min(p.vitesse, R.COURONNE_VITESSE) : p.vitesse;
  const sol = s.sol[c];
  if (sol === SOL.BOUE) v *= R.BOUE_FACTEUR;
  else if (sol === dir) v += R.TAPIS_VITESSE;
  else if (estTapis(sol) && (sol > 2) === (dir > 2)) v -= R.TAPIS_VITESSE;
  return 1 / v;
}

/* parcours en largeur depuis la case du bot ; renvoie distances (en cases), temps de trajet et premiers pas.
   Une porte de casino fait continuer depuis sa jumelle. bloque : case tenue pour infranchissable. */
function bfs(s, p, { D, C }, prudence, bloque = -1) {
  const n = s.W * s.H, dist = new Int16Array(n).fill(-1), prem = new Int8Array(n), T = new Float32Array(n);
  const [sx, sy] = [Math.floor(p.x), Math.floor(p.y)], s0 = sy * s.W + sx;
  const q = [s0]; dist[s0] = 0;
  for (let tete = 0; tete < q.length; tete++) {
    const c = q[tete], cx = c % s.W, cy = (c - cx) / s.W;
    for (const [dx, dy, dir] of V4) {
      const x = cx + dx, y = cy + dy, i = y * s.W + x;
      if (dist[i] >= 0 || s.cases[i] !== VIDE || i === bloque || bombeBloque(s, p, i)) continue;
      const arrivee = T[c] + pasDe(s, p, c, dir), depart = arrivee + 1 / p.vitesse;
      if (C[i] < Infinity && depart + prudence >= C[i]) continue; // la case sera tombée
      if (D[i] < Infinity && arrivee <= D[i] + 0.6 && depart + prudence >= D[i]) continue; // on y serait quand ça explose
      dist[i] = dist[c] + 1; T[i] = arrivee; prem[i] = c === s0 ? dir : prem[c];
      const j = s.sol[i] === SOL.TELE ? sortiePorte(s, i) : -1;
      if (j < 0) { q.push(i); continue; }
      if (dist[j] >= 0 || s.cases[j] !== VIDE || (D[j] < Infinity && arrivee <= D[j] + 0.6 && depart + prudence >= D[j])) { dist[i] = -2; continue; } // sortie dangereuse : on n'entre pas
      dist[j] = dist[i]; T[j] = arrivee; prem[j] = prem[i]; q.push(j);
    }
  }
  return { dist, T, prem, s0 };
}

/* creerBot(niveau, graine?) : avec une graine, le bot est reproductible (mesures et tests).
   but : case où il va ; ici, depuis : case occupée et instant d'arrivée ; refus : cases où il a renoncé à poser (jusqu'à quand il les évite) */
export function creerBot(niveau = 1, graine) { return { niveau, but: -1, attente: 0, ici: -1, depuis: 0, refus: new Map(), alea: graine == null ? Math.random : rng(graine) }; }

/* pied : une bombe voisine qui, poussée, s'arrêterait loin de nous (et, si cible, à portée d'un adversaire) */
function coupDePied(s, p, s0, cible = true) {
  if (!p.pouvoirs.pied) return 0;
  const sx = s0 % s.W, sy = Math.floor(s0 / s.W);
  for (const [dx, dy, dir] of V4) {
    const b = s.bombeEn.get(s0 + dy * s.W + dx);
    if (!b || b.glisse || b.trav.includes(p.i)) continue;
    const [ax, ay] = arretGlisse(s, Object.assign({}, b, { glisse: dir }));
    if (ax === b.x && ay === b.y) continue;
    if (Math.abs(ax - sx) + Math.abs(ay - sy) <= b.portee) continue; // elle nous soufflerait
    if (!cible) return dir;
    const z = zone(s, ax, ay, b.portee);
    if (s.joueurs.some((j) => j !== p && j.vivant && !allies(s, p, j) && z.includes(Math.floor(j.y) * s.W + Math.floor(j.x)))) return dir;
  }
  return 0;
}

export function penserBot(s, p, m) {
  if (s.phase !== "jeu") return { dir: 0, bombes: 0 };
  if (!p.vivant) return p.crabe ? penserCrabe(s, p, m) : { dir: 0, bombes: 0 };
  if (m.attente > 0) { m.attente--; return { dir: m.dirPrec || 0, bombes: 0 }; }
  m.attente = [6, 3, 1][m.niveau] || 2; // temps de réaction
  const alea = m.alea || Math.random;
  const Z = dangers(s, null, p), D = Z.D, prudence = [0.1, 0.25, 0.35][m.niveau];
  let { dist, T, prem, s0 } = bfs(s, p, Z, prudence);
  const aller = (i) => (m.dirPrec = i === s0 ? 0 : prem[i]);
  if (m.ici !== s0) { m.ici = s0; m.depuis = s.temps; }
  const lasse = s.temps - m.depuis > PATIENCE; // trop longtemps sur place : il ose davantage, ou va voir ailleurs
  const adversaires = s.joueurs.filter((j) => j !== p && j.vivant && !allies(s, p, j));
  const roi = s.couronne ? s.couronne.porteur : -1, regne = roi === p.i;

  // un abri sans autre sortie sûre est un piège : il suffit qu'un voisin pose une bombe devant
  const sorties = (i) => { let n = 0; for (const [dx, dy] of V4) { const k = i + dy * s.W + dx; if (s.cases[k] === VIDE && !bombeBloque(s, p, k) && D[k] === Infinity) n++; } return n; };
  const piege = m.niveau > 0 ? [1.4, 0.35, 0, 0, 0] : [0, 0, 0, 0, 0];

  // 1. en danger (explosion ou chute dans peu de temps) : vers la case sûre la plus proche, sinon on éloigne la bombe du pied,
  //    sinon vers la case qui explosera le plus tard
  if (D[s0] < DANGER_PROCHE) {
    const refuge = () => {
      let best = -1, bt = Infinity;
      for (let i = 0; i < dist.length; i++) if (dist[i] >= 0 && D[i] === Infinity) { const c = T[i] + (estTapis(s.sol[i]) ? 0.8 : 0) + (T[i] < bt ? piege[sorties(i)] : 0); if (c < bt) { bt = c; best = i; } }
      return best;
    };
    let best = refuge();
    if (best < 0 && prudence > 0.06) { ({ dist, T, prem } = bfs(s, p, Z, 0.05)); best = refuge(); } // on tente de justesse
    if (best >= 0) return { dir: aller(best), bombes: 0 };
    const pied = coupDePied(s, p, s0, false); if (pied) return { dir: (m.dirPrec = pied), bombes: 0 };
    for (let i = 0; i < dist.length; i++) if (dist[i] >= 0 && D[i] > D[s0] + 0.3 && (best < 0 || D[i] > D[best])) best = i;
    return { dir: best >= 0 ? aller(best) : (m.dirPrec = 0), bombes: 0 };
  }
  // 2. pousser une bombe vers un adversaire (bonus pied)
  const pied = m.niveau > 0 || alea() < 0.5 ? coupDePied(s, p, s0) : 0;
  if (pied) return { dir: (m.dirPrec = pied), bombes: 0 };
  // 3. poser une bombe si c'est utile et qu'on peut s'enfuir
  const voisinBloc = V4.some(([dx, dy]) => s.cases[s0 + dy * s.W + dx] === BLOC);
  const zoneIci = adversaires.length && adversaires.length <= 3 ? zone(s, s0 % s.W, Math.floor(s0 / s.W), p.portee) : null; // fin de manche : on vise aussi de loin
  const voisinJoueur = adversaires.some((j) => Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 2.2 || zoneIci && zoneIci.includes(Math.floor(j.y) * s.W + Math.floor(j.x)));
  const mesBombes = s.bombes.filter((b) => b.par === p.i).length;
  const envie = regne ? [0.1, 0.2, 0.3][m.niveau] : [0.3, 0.7, 0.9][m.niveau]; // le roi préfère fuir
  if ((voisinBloc || voisinJoueur) && mesBombes < p.bombesMax && !s.bombeEn.has(s0) && s.flamme[s0] <= 0 && alea() < envie) {
    const hyp = { x: s0 % s.W, y: Math.floor(s0 / s.W), portee: p.portee, meche: R.MECHE, par: p.i };
    // prudence : un voisin peut poser une bombe au même moment et couper la fuite ; on ne pose que s'il reste un abri même dans ce cas
    const finale = s.ms && adversaires.length <= 3; // au centre, il faut bien se lancer
    const mefiance = !finale && !lasse && alea() < [0, 0.85, 1][m.niveau] ? adversaires.filter((j) => Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 6) : [];
    const abri = (Z2, bloques) => {
      const r = bfs(s, p, Z2, prudence + 0.2, bloques);
      for (let i = 0; i < r.dist.length; i++) if (r.dist[i] > 0 && Z2.D[i] === Infinity && r.T[i] < R.MECHE - 0.5) return true;
      return false;
    };
    const Z2 = dangers(s, [hyp], p);
    if (abri(Z2) && mefiance.every((j) => { const x = Math.floor(j.x), y = Math.floor(j.y); return abri(dangers(s, [hyp, { x, y, portee: j.portee, meche: R.MECHE, par: p.i }], p), y * s.W + x); })) { m.but = -1; m.dirPrec = 0; return { dir: 0, bombes: 1, immediat: true }; }
    m.refus.set(s0, s.temps + OUBLI); // rien de sûr ici : inutile d'y rester pour les blocs
  }
  // 4. bonus visible proche (ou dragée qui tombe), sinon une case à côté d'un bloc ou d'un joueur, sinon au hasard ;
  //    pendant la mort subite, on se rapproche du centre ; mode couronne : vers la couronne, ou loin des autres si on la porte
  const cx = (s.W - 1) / 2, cy = (s.H - 1) / 2, dragees = s.dragees && s.dragees.length ? new Set(s.dragees.map((d) => d.y * s.W + d.x)) : null;
  let best = -1, bestS = -Infinity;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < 0 || D[i] < Infinity || lasse && i === s0) continue;
    const x = i % s.W, y = Math.floor(i / s.W);
    let sc = -T[i] * 3.5;
    if (s.bonus[i] >= 0) sc += 12;
    else if (dragees && dragees.has(i)) sc += 11;
    else if (!regne && !(m.refus.get(i) > s.temps) && V4.some(([dx, dy]) => s.cases[i + dy * s.W + dx] === BLOC)) sc += 4;
    if (estTapis(s.sol[i])) sc -= 2;
    if (s.bombes.length && dist[i] < 6) sc -= piege[sorties(i)] * 4;
    if (regne) { let d = 99; for (const j of adversaires) d = Math.min(d, Math.abs(j.x - x) + Math.abs(j.y - y)); sc += Math.min(6, d) * 2; }
    else if (m.niveau > 0) for (const j of adversaires) if (Math.abs(Math.floor(j.x) - x) + Math.abs(Math.floor(j.y) - y) <= 1) sc += j.i === roi ? (Math.floor(j.x) === x && Math.floor(j.y) === y ? 22 : 14) : 3;
    if (s.couronne && roi < 0 && s.couronne.x === x && s.couronne.y === y) sc += 25;
    if (s.ms) sc -= 1.5 * Math.max(Math.abs(x - cx), Math.abs(y - cy));
    sc += alea() * 2 + (i === m.but ? CONSTANCE : 0); // il garde son but : sinon il tremblerait entre deux endroits qui se valent
    if (sc > bestS) { bestS = sc; best = i; }
  }
  m.but = best === s0 ? -1 : best;
  if (best < 0 || best === s0) return { dir: (m.dirPrec = 0), bombes: 0 };
  return { dir: aller(best), bombes: 0 };
}

/* crabe : se placer sur l'anneau en face d'un survivant, à la bonne distance, et lancer */
function penserCrabe(s, p, m) {
  if (m.attente > 0) { m.attente--; return { dir: m.dirPrec || 0, bombes: 0 }; }
  m.attente = [8, 4, 2][m.niveau] || 4;
  const cr = p.crabe, P = longueurAnneau(s), alea = m.alea || Math.random;
  const vivants = s.joueurs.filter((j) => j.vivant && !allies(s, p, j));
  if (!vivants.length) return { dir: (m.dirPrec = 0), bombes: 0 };
  // pour chaque survivant et chaque côté, la position de l'anneau d'où le lancer tombe au plus près de lui
  let best = null;
  for (const j of vivants) {
    const jx = Math.floor(j.x), jy = Math.floor(j.y);
    for (const u of [jx, s.W - 1 + jy, 2 * (s.W - 1) + s.H - 1 - jx, P - jy]) {
      const uu = ((u % P) + P) % P, [vx, vy] = viseeCrabe(s, uu);
      const ecart = Math.abs(vx - jx) + Math.abs(vy - jy);
      const trajet = Math.abs(((uu - cr.u + P * 1.5) % P) - P / 2);
      const cout = ecart + trajet * 0.15;
      if (!best || cout < best.cout) best = { u: uu, ecart, cout };
    }
  }
  const delta = ((best.u - cr.u + P * 1.5) % P) - P / 2;
  if (Math.abs(delta) < 1.5) m.attente = 0; // près du but : on ajuste à chaque pas pour ne pas le dépasser
  if (Math.abs(delta) < 0.3) {
    const lancer = cr.recharge <= 0 && best.ecart <= 2 && alea() < [0.4, 0.8, 1][m.niveau];
    return { dir: (m.dirPrec = 0), bombes: lancer ? 1 : 0 };
  }
  return { dir: (m.dirPrec = dirAnneau(s, cr.u, delta > 0 ? 1 : -1)), bombes: 0 };
}
