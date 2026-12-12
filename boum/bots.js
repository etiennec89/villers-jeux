/* Villers Boum ! — bots simples (côté écran), pour remplir l'arène et tester à 20 joueurs.
   Ils fuient les flammes à venir et les cases qui vont tomber (mort subite), ramassent les bonus, cassent des blocs,
   posent des bombes près des autres joueurs seulement s'ils ont une échappatoire, poussent les bombes vers leurs
   adversaires quand ils ont le pied, et une fois éliminés jouent en crabe. Niveau 0 (maladroit) à 2 (solide). */
import { R } from "./regles.js";
import { VIDE, BLOC } from "./arenes.js";
import { arretGlisse, chutesAVenir, viseeCrabe, dirAnneau, longueurAnneau } from "./sim.js";

const V4 = [[0, -1, 1], [0, 1, 2], [-1, 0, 3], [1, 0, 4]]; // dx, dy, direction
const HORIZON_CHUTE = 5; // les bots anticipent les cases qui tombent dans moins de 5 s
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

/* carte des dangers : pour chaque case, temps avant qu'une flamme y passe (Infinity = sûr) ;
   C : temps avant que la case tombe (mort subite) */
function dangers(s, extra) {
  const D = new Float32Array(s.W * s.H).fill(Infinity), C = new Float32Array(s.W * s.H).fill(Infinity);
  const src = extra ? s.bombes.concat([extra]) : s.bombes;
  const bombes = src.map((b) => { const [x, y] = arretGlisse(s, b); return { x, y, t: Math.max(0, b.meche), zone: zone(s, x, y, b.portee) }; });
  for (const l of s.lances) bombes.push({ x: l.x, y: l.y, t: l.t + R.CRABE_MECHE, zone: zone(s, l.x, l.y, R.CRABE_PORTEE_BOMBE), lance: true });
  for (let i = 0; i < D.length; i++) if (s.flamme[i] > 0) D[i] = 0;
  // réactions en chaîne : une bombe dans la zone d'une autre explose au plus tard juste après elle
  for (let it = 0; it < 4; it++) for (const a of bombes) for (const b of bombes) {
    if (a !== b && !a.lance && a.zone.includes(b.y * s.W + b.x) && a.t + 0.1 < b.t) b.t = a.t + 0.1;
  }
  for (const b of bombes) for (const i of b.zone) if (b.t < D[i]) D[i] = b.t;
  for (const [i, t] of chutesAVenir(s, HORIZON_CHUTE)) { C[i] = Math.min(C[i], t); D[i] = Math.min(D[i], t); }
  return { D, C };
}

/* parcours en largeur depuis la case du bot ; renvoie distances et premiers pas */
function bfs(s, p, { D, C }, prudence) {
  const n = s.W * s.H, dist = new Int16Array(n).fill(-1), prem = new Int8Array(n);
  const [sx, sy] = [Math.floor(p.x), Math.floor(p.y)], s0 = sy * s.W + sx;
  const q = [s0]; dist[s0] = 0;
  const temps = (d) => d / p.vitesse;
  while (q.length) {
    const c = q.shift(), cx = c % s.W, cy = (c - cx) / s.W;
    for (const [dx, dy, dir] of V4) {
      const x = cx + dx, y = cy + dy, i = y * s.W + x;
      if (dist[i] >= 0 || s.cases[i] !== VIDE || s.bombeEn.has(i)) continue;
      const arrivee = temps(dist[c] + 1), depart = arrivee + temps(1);
      if (C[i] < Infinity && depart + prudence >= C[i]) continue; // la case sera tombée
      if (D[i] < Infinity && arrivee <= D[i] + 0.6 && depart + prudence >= D[i]) continue; // on y serait quand ça explose
      dist[i] = dist[c] + 1; prem[i] = c === s0 ? dir : prem[c]; q.push(i);
    }
  }
  return { dist, prem, s0 };
}

export function creerBot(niveau = 1) { return { niveau, but: -1, attente: 0, cible: -1 }; }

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
    if (s.joueurs.some((j) => j !== p && j.vivant && z.includes(Math.floor(j.y) * s.W + Math.floor(j.x)))) return dir;
  }
  return 0;
}

export function penserBot(s, p, m) {
  if (s.phase !== "jeu") return { dir: 0, bombes: 0 };
  if (!p.vivant) return p.crabe ? penserCrabe(s, p, m) : { dir: 0, bombes: 0 };
  if (m.attente > 0) { m.attente--; return { dir: m.dirPrec || 0, bombes: 0 }; }
  m.attente = [6, 3, 1][m.niveau] || 2; // temps de réaction
  const Z = dangers(s), D = Z.D, prudence = [0.05, 0.25, 0.4][m.niveau];
  const { dist, prem, s0 } = bfs(s, p, Z, prudence);
  const aller = (i) => (m.dirPrec = i === s0 ? 0 : prem[i]);

  // 1. en danger (explosion ou chute dans peu de temps) : vers la case sûre la plus proche, sinon on éloigne la bombe du pied
  if (D[s0] < DANGER_PROCHE) {
    let best = -1;
    for (let i = 0; i < dist.length; i++) if (dist[i] >= 0 && D[i] === Infinity && (best < 0 || dist[i] < dist[best])) best = i;
    if (best >= 0) return { dir: aller(best), bombes: 0 };
    return { dir: (m.dirPrec = coupDePied(s, p, s0, false)), bombes: 0 };
  }
  // 2. pousser une bombe vers un adversaire (bonus pied)
  const pied = m.niveau > 0 || Math.random() < 0.5 ? coupDePied(s, p, s0) : 0;
  if (pied) return { dir: (m.dirPrec = pied), bombes: 0 };
  // 3. poser une bombe si c'est utile et qu'on peut s'enfuir
  const voisinBloc = V4.some(([dx, dy]) => s.cases[s0 + dy * s.W + dx] === BLOC);
  const voisinJoueur = s.joueurs.some((j) => j !== p && j.vivant && Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 2.2);
  const mesBombes = s.bombes.filter((b) => b.par === p.i).length;
  if ((voisinBloc || voisinJoueur) && mesBombes < p.bombesMax && !s.bombeEn.has(s0) && Math.random() < [0.3, 0.7, 0.9][m.niveau]) {
    const hyp = { x: s0 % s.W, y: Math.floor(s0 / s.W), portee: p.portee, meche: R.MECHE };
    const Z2 = dangers(s, hyp), r = bfs(s, p, Z2, prudence + 0.2);
    let ok = false;
    for (let i = 0; i < r.dist.length; i++) if (r.dist[i] > 0 && Z2.D[i] === Infinity && r.dist[i] / p.vitesse < R.MECHE - 0.5) { ok = true; break; }
    if (ok) { m.but = -1; m.dirPrec = 0; return { dir: 0, bombes: 1, immediat: true }; }
  }
  // 4. bonus visible proche, sinon une case à côté d'un bloc ou d'un joueur, sinon au hasard ;
  //    pendant la mort subite, on se rapproche du centre
  const cx = (s.W - 1) / 2, cy = (s.H - 1) / 2;
  let best = -1, bestS = -Infinity;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < 0 || D[i] < Infinity) continue;
    let sc = -dist[i];
    if (s.bonus[i] >= 0) sc += 12;
    else if (V4.some(([dx, dy]) => s.cases[i + dy * s.W + dx] === BLOC)) sc += 4;
    if (m.niveau > 0) for (const j of s.joueurs) if (j !== p && j.vivant && Math.abs(Math.floor(j.x) - i % s.W) + Math.abs(Math.floor(j.y) - Math.floor(i / s.W)) <= 1) sc += 3;
    if (s.ms) sc -= 1.5 * Math.max(Math.abs(i % s.W - cx), Math.abs(Math.floor(i / s.W) - cy));
    sc += Math.random() * 2;
    if (sc > bestS) { bestS = sc; best = i; }
  }
  if (best < 0 || best === s0) return { dir: (m.dirPrec = 0), bombes: 0 };
  return { dir: aller(best), bombes: 0 };
}

/* crabe : se placer sur l'anneau en face d'un survivant, à la bonne distance, et lancer */
function penserCrabe(s, p, m) {
  if (m.attente > 0) { m.attente--; return { dir: m.dirPrec || 0, bombes: 0 }; }
  m.attente = [8, 4, 2][m.niveau] || 4;
  const cr = p.crabe, P = longueurAnneau(s);
  const vivants = s.joueurs.filter((j) => j.vivant);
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
    const lancer = cr.recharge <= 0 && best.ecart <= 2 && Math.random() < [0.4, 0.8, 1][m.niveau];
    return { dir: (m.dirPrec = 0), bombes: lancer ? 1 : 0 };
  }
  return { dir: (m.dirPrec = dirAnneau(s, cr.u, delta > 0 ? 1 : -1)), bombes: 0 };
}
