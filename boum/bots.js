/* Villers Boum ! — bots simples (côté écran), pour remplir l'arène et tester à 20 joueurs.
   Ils fuient les flammes à venir, ramassent les bonus, cassent des blocs et posent des bombes près des
   autres joueurs, seulement s'ils ont une échappatoire. Niveau 0 (maladroit) à 2 (solide). */
import { VIDE } from "./arenes.js";

const V4 = [[0, -1, 1], [0, 1, 2], [-1, 0, 3], [1, 0, 4]]; // dx, dy, direction

/* carte des dangers : pour chaque case, temps avant qu'une flamme y passe (Infinity = sûr) */
function dangers(s, extra) {
  const D = new Float32Array(s.W * s.H).fill(Infinity);
  const bombes = (extra ? s.bombes.concat([extra]) : s.bombes).map((b) => ({ x: b.x, y: b.y, portee: b.portee, t: Math.max(0, b.meche), zone: [] }));
  for (let i = 0; i < D.length; i++) if (s.flamme[i] > 0) D[i] = 0;
  for (const b of bombes) {
    b.zone.push(b.y * s.W + b.x);
    for (const [dx, dy] of V4) for (let k = 1; k <= b.portee; k++) {
      const x = b.x + dx * k, y = b.y + dy * k, c = s.cases[y * s.W + x];
      if (c !== VIDE) break;
      b.zone.push(y * s.W + x);
    }
  }
  // réactions en chaîne : une bombe dans la zone d'une autre explose au plus tard juste après elle
  for (let it = 0; it < 4; it++) for (const a of bombes) for (const b of bombes) {
    if (a !== b && a.zone.includes(b.y * s.W + b.x) && a.t + 0.1 < b.t) b.t = a.t + 0.1;
  }
  for (const b of bombes) for (const i of b.zone) if (b.t < D[i]) D[i] = b.t;
  return D;
}

/* parcours en largeur depuis la case du bot ; renvoie distances et premiers pas */
function bfs(s, p, D, prudence) {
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
      if (D[i] < Infinity && arrivee <= D[i] + 0.6 && depart + prudence >= D[i]) continue; // on y serait quand ça explose
      dist[i] = dist[c] + 1; prem[i] = c === s0 ? dir : prem[c]; q.push(i);
    }
  }
  return { dist, prem, s0 };
}

export function creerBot(niveau = 1) { return { niveau, but: -1, attente: 0, cible: -1 }; }

export function penserBot(s, p, m) {
  if (!p.vivant || s.phase !== "jeu") return { dir: 0, bombes: 0 };
  if (m.attente > 0) { m.attente--; return { dir: m.dirPrec || 0, bombes: 0 }; }
  m.attente = [6, 3, 1][m.niveau] || 2; // temps de réaction
  const D = dangers(s), prudence = [0.05, 0.25, 0.4][m.niveau];
  const { dist, prem, s0 } = bfs(s, p, D, prudence);
  const aller = (i) => (m.dirPrec = i === s0 ? 0 : prem[i]);

  // 1. en danger : vers la case sûre la plus proche
  if (D[s0] < Infinity) {
    let best = -1;
    for (let i = 0; i < dist.length; i++) if (dist[i] >= 0 && D[i] === Infinity && (best < 0 || dist[i] < dist[best])) best = i;
    return { dir: best >= 0 ? aller(best) : (m.dirPrec = 0), bombes: 0 };
  }
  // 2. poser une bombe si c'est utile et qu'on peut s'enfuir
  const voisinBloc = V4.some(([dx, dy]) => s.cases[s0 + dy * s.W + dx] === 2);
  const voisinJoueur = s.joueurs.some((j) => j !== p && j.vivant && Math.abs(j.x - p.x) + Math.abs(j.y - p.y) < 2.2);
  const mesBombes = s.bombes.filter((b) => b.par === p.i).length;
  if ((voisinBloc || voisinJoueur) && mesBombes < p.bombesMax && !s.bombeEn.has(s0) && Math.random() < [0.3, 0.7, 0.9][m.niveau]) {
    const hyp = { x: s0 % s.W, y: Math.floor(s0 / s.W), portee: p.portee, meche: 2.5 };
    const D2 = dangers(s, hyp), r = bfs(s, p, D2, prudence + 0.2);
    let ok = false;
    for (let i = 0; i < r.dist.length; i++) if (r.dist[i] > 0 && D2[i] === Infinity && r.dist[i] / p.vitesse < 2.5 - 0.5) { ok = true; break; }
    if (ok) { m.but = -1; m.dirPrec = 0; return { dir: 0, bombes: 1, immediat: true }; }
  }
  // 3. bonus visible proche, sinon une case à côté d'un bloc ou d'un joueur, sinon au hasard
  let best = -1, bestS = -Infinity;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] < 0 || D[i] < Infinity) continue;
    let sc = -dist[i];
    if (s.bonus[i] >= 0) sc += 12;
    else if (V4.some(([dx, dy]) => s.cases[i + dy * s.W + dx] === 2)) sc += 4;
    if (m.niveau > 0) for (const j of s.joueurs) if (j !== p && j.vivant && Math.abs(Math.floor(j.x) - i % s.W) + Math.abs(Math.floor(j.y) - Math.floor(i / s.W)) <= 1) sc += 3;
    sc += Math.random() * 2;
    if (sc > bestS) { bestS = sc; best = i; }
  }
  if (best < 0 || best === s0) return { dir: (m.dirPrec = 0), bombes: 0 };
  return { dir: aller(best), bombes: 0 };
}
