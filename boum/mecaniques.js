/* Villers Boum ! — la mécanique propre à chaque lieu (pure, déterministe, sans DOM). sim.js l'appelle à chaque pas.

   digue     rafale de vent annoncée : toutes les bombes posées glissent de VENT_CASES cases au plus
               s.vent = { dir, t, souffle }        direction de la PROCHAINE rafale, temps avant elle, temps d'affichage restant
               événements ventAnnonce {dir}, rafale {dir}
   marche    tapis roulants (s.sol = 1 à 4) : ils emportent les joueurs et les bombes, sans événement
   falaises  boue (s.sol = SOL.BOUE) : on y marche lentement ; éboulis annoncés par une ombre
               s.eboulis = [{x, y, t}], s.prochain = temps avant le suivant
               événements alerteEboulis {x, y}, eboulis {x, y, bloc}   (bloc : le rocher reste, on peut le faire sauter)
   casino    portes (s.portes = [[i, j], …]) : entrer au centre d'une porte fait sortir par l'autre
               événements teleporte {qui, x0, y0, x, y}, porteFermee {x, y}
   eglise    la cloche sonne, des dragées tombent puis deviennent des bonus
               s.cloche = { t }, s.dragees = [{x, y, t, duree, sorte}]
               événements clocheAnnonce, cloche, dragee {x, y, sorte} (elle touche le sol)

   Le module reçoit de sim.js les outils qui touchent aux bombes et aux joueurs (pas d'import croisé). */
import { R } from "./regles.js";
import { VIDE, BLOC, SOL, estTapis, tirerBonus } from "./arenes.js";

const DIRS = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
const idx = (s, x, y) => y * s.W + x;
const entre = (alea, [a, b]) => a + alea * (b - a);

export function initMecanique(s) {
  if (s.lieu === "digue") s.vent = { dir: 0, t: R.VENT_PREMIER, souffle: 0, annonce: false };
  if (s.lieu === "falaises") { s.eboulis = []; s.prochain = R.EBOULIS_PREMIER; }
  if (s.lieu === "eglise") { s.cloche = { t: R.CLOCHE_PREMIERE, annonce: false }; s.dragees = []; }
}
/* premier tirage du vent : après la création de l'état, avec l'aléatoire de l'état */
export function tirerVent(s, alea) { if (s.vent) s.vent.dir = 1 + Math.floor(alea(s) * 4); }

/* facteur de vitesse d'un joueur sur sa case */
export const facteurSol = (s, p) => (s.sol[idx(s, Math.floor(p.x), Math.floor(p.y))] === SOL.BOUE ? R.BOUE_FACTEUR : 1);

/* ================= tapis ================= */
/* un joueur immobile, ou qui marche dans l'axe du tapis, est emporté ; celui qui le traverse n'est pas gêné */
export function porterJoueur(s, p, dt, avancer) {
  const d = s.sol[idx(s, Math.floor(p.x), Math.floor(p.y))];
  if (!estTapis(d)) return;
  const horiz = d > 2, perp = p.dir && (p.dir > 2) !== horiz;
  if (!perp) avancer(s, p, d, R.TAPIS_VITESSE * dt);
}
/* une bombe au repos sur un tapis part vers la case suivante ; arrivée au centre, elle s'arrête puis repart (sim.glisser) */
export function porterBombes(s, libreGlisse) {
  for (const b of s.bombes) {
    if (b.glisse) continue;
    const d = s.sol[idx(s, b.x, b.y)];
    if (!estTapis(d) || !libreGlisse(s, b, b.x + DIRS[d][0], b.y + DIRS[d][1])) continue;
    b.glisse = d; b.reste = 1; b.vg = R.TAPIS_VITESSE; b.tapis = true; b.px = b.x + 0.5; b.py = b.y + 0.5;
  }
}

/* ================= portes du casino ================= */
export function sortiePorte(s, i) { for (const [a, b] of s.portes) { if (a === i) return b; if (b === i) return a; } return -1; }
export function passerPortes(s, ev) {
  for (const p of s.joueurs) {
    if (!p.vivant) continue;
    const cx = Math.floor(p.x), cy = Math.floor(p.y), i = idx(s, cx, cy);
    if (s.sol[i] !== SOL.TELE) { p.porte = -1; continue; }
    if (p.porte === i || Math.abs(p.x - cx - 0.5) > 0.15 || Math.abs(p.y - cy - 0.5) > 0.15) continue;
    const j = sortiePorte(s, i); if (j < 0) continue;
    const x = j % s.W, y = Math.floor(j / s.W);
    p.x = x + 0.5; p.y = y + 0.5; p.porte = j; p.histo.length = 0; // il faut quitter la porte d'arrivée pour repasser
    ev.push({ type: "teleporte", qui: p.i, x0: cx, y0: cy, x, y });
  }
}
/* la mort subite mange une porte : sa jumelle se ferme aussi */
export function fermerPorte(s, i, ev) {
  const j = sortiePorte(s, i); if (j < 0) return;
  s.portes = s.portes.filter((p) => !p.includes(i)); s.sol[i] = s.sol[j] = SOL.NORMAL;
  ev.push({ type: "porteFermee", x: j % s.W, y: Math.floor(j / s.W) });
}

/* ================= mécaniques à minuterie ================= */
/* o = { alea, libreGlisse, retirerBombe, toucher } fournis par sim.js */
export function avancerMecanique(s, dt, ev, o) {
  if (s.vent) avancerVent(s, dt, ev, o);
  if (s.eboulis) avancerEboulis(s, dt, ev, o);
  if (s.cloche) avancerCloche(s, dt, ev, o);
}

function avancerVent(s, dt, ev, o) {
  const v = s.vent;
  v.souffle = Math.max(0, v.souffle - dt); v.t -= dt;
  if (!v.annonce && v.t <= R.VENT_ANNONCE) { v.annonce = true; ev.push({ type: "ventAnnonce", dir: v.dir }); }
  if (v.t > 0) return;
  const [dx, dy] = DIRS[v.dir];
  // les bombes les plus en avant partent d'abord ; une bombe collée derrière une autre reste donc bloquée comme par un mur
  for (const b of s.bombes.slice().sort((a, c) => (c.x - a.x) * dx + (c.y - a.y) * dy || a.id - c.id)) {
    if (b.glisse || !o.libreGlisse(s, b, b.x + dx, b.y + dy)) continue;
    b.glisse = v.dir; b.reste = R.VENT_CASES; b.vg = R.VENT_VITESSE; b.px = b.x + 0.5; b.py = b.y + 0.5;
  }
  ev.push({ type: "rafale", dir: v.dir });
  v.souffle = R.VENT_DUREE; v.annonce = false; v.t = entre(o.alea(s), R.VENT_ENTRE); v.dir = 1 + Math.floor(o.alea(s) * 4);
}

/* une case où un rocher peut tomber : vide, sans bonus, hors du trajet déjà annoncé et pas sur la couronne */
function cibleRocher(s, i) {
  return s.cases[i] === VIDE && s.bonus[i] < 0 && !s.eboulis.some((e) => idx(s, e.x, e.y) === i) && !(s.couronne && s.couronne.porteur < 0 && idx(s, s.couronne.x, s.couronne.y) === i);
}
function avancerEboulis(s, dt, ev, o) {
  s.prochain -= dt;
  if (s.prochain <= 0 && !s.ms) {
    s.prochain = entre(o.alea(s), R.EBOULIS_ENTRE);
    const nb = Math.max(1, Math.round((s.W - 2) * (s.H - 2) / R.EBOULIS_PAR_CASES)), libres = [];
    for (let i = 0; i < s.cases.length; i++) if (cibleRocher(s, i)) libres.push(i);
    for (let k = 0; k < nb && libres.length; k++) {
      const c = libres[Math.floor(o.alea(s) * libres.length)], [dx, dy] = DIRS[o.alea(s) < 0.5 ? 2 : 4];
      for (let q = 0; q < 3; q++) { // 2 ou 3 rochers en ligne
        const x = c % s.W + dx * q, y = Math.floor(c / s.W) + dy * q;
        if (x >= s.W - 1 || y >= s.H - 1 || !cibleRocher(s, idx(s, x, y))) break;
        const t = R.EBOULIS_ANNONCE + q * 0.12;
        s.eboulis.push({ x, y, t, duree: t }); ev.push({ type: "alerteEboulis", x, y });
      }
    }
  }
  for (const e of s.eboulis.slice()) {
    e.t -= dt; if (e.t > 0) continue;
    s.eboulis.splice(s.eboulis.indexOf(e), 1);
    const i = idx(s, e.x, e.y); if (s.cases[i] !== VIDE) continue;
    const b = s.bombeEn.get(i); if (b) o.retirerBombe(s, b);
    for (const p of s.joueurs) if (p.vivant && p.invincible <= 0 && Math.floor(p.x) === e.x && Math.floor(p.y) === e.y) o.toucher(s, p, -1, ev, true);
    // le rocher reste en place, sauf s'il enfermait quelqu'un ou s'il recouvrait un bonus, la couronne ou un joueur (il s'effrite)
    const occupe = s.bonus[i] >= 0 || s.couronne && s.couronne.porteur < 0 && idx(s, s.couronne.x, s.couronne.y) === i || s.joueurs.some((p) => p.vivant && Math.abs(p.x - e.x - 0.5) < 0.85 && Math.abs(p.y - e.y - 0.5) < 0.85);
    const enferme = DIRS.slice(1).some(([dx, dy]) => {
      const x = e.x + dx, y = e.y + dy;
      return s.cases[idx(s, x, y)] === VIDE && !DIRS.slice(1).some(([ax, ay]) => (x + ax !== e.x || y + ay !== e.y) && s.cases[idx(s, x + ax, y + ay)] === VIDE);
    });
    const bloc = !occupe && !enferme;
    if (bloc) { s.cases[i] = BLOC; s.brule[i] = 0; s.flamme[i] = 0; s.flammeDe[i] = -1; if (o.alea(s) < R.EBOULIS_FOSSILE) s.cache[i] = tirerBonus(() => o.alea(s), R.BONUS); }
    ev.push({ type: "eboulis", x: e.x, y: e.y, bloc });
  }
}

function avancerCloche(s, dt, ev, o) {
  const c = s.cloche; c.t -= dt;
  if (!c.annonce && c.t <= R.CLOCHE_ANNONCE && !s.ms) { c.annonce = true; ev.push({ type: "clocheAnnonce" }); }
  if (c.t <= 0) {
    c.t = entre(o.alea(s), R.CLOCHE_ENTRE); c.annonce = false;
    if (!s.ms) {
      ev.push({ type: "cloche" });
      const libres = [];
      for (let i = 0; i < s.cases.length; i++) if (s.cases[i] === VIDE && s.bonus[i] < 0 && !s.dragees.some((d) => idx(s, d.x, d.y) === i)) libres.push(i);
      for (let k = R.DRAGEES(s.joueurs.filter((p) => p.vivant).length); k > 0 && libres.length; k--) {
        const i = libres.splice(Math.floor(o.alea(s) * libres.length), 1)[0], t = R.DRAGEE_CHUTE * (0.8 + 0.5 * o.alea(s));
        s.dragees.push({ x: i % s.W, y: Math.floor(i / s.W), t, duree: t, sorte: tirerBonus(() => o.alea(s), R.DRAGEE_BONUS) });
      }
    }
  }
  for (const d of s.dragees.slice()) {
    d.t -= dt; if (d.t > 0) continue;
    s.dragees.splice(s.dragees.indexOf(d), 1);
    const i = idx(s, d.x, d.y);
    if (s.cases[i] !== VIDE || s.bonus[i] >= 0) continue; // la place a été prise entre-temps
    s.bonus[i] = d.sorte; s.protBonus[i] = R.PROTECTION_BONUS;
    ev.push({ type: "dragee", x: d.x, y: d.y, sorte: d.sorte });
  }
}

/* ================= prévision (bots, placement des arrivants) ================= */
/* cases où la bombe b peut se trouver quand elle explosera (la plus probable d'abord), d'après ce qui est annoncé */
export function casesExplosion(s, b, libreGlisse) {
  let x = b.x, y = b.y, meche = Math.max(0, b.meche ?? R.MECHE);
  const glisser = (d, reste) => { const [dx, dy] = DIRS[d]; while (reste-- > 0 && libreGlisse(s, b, x + dx, y + dy)) { x += dx; y += dy; } };
  if (b.glisse && !b.tapis) glisser(b.glisse, b.reste ?? 99);
  const res = [[x, y]];
  if (s.vent && s.vent.t < meche) { glisser(s.vent.dir, Math.min(R.VENT_CASES, Math.ceil((meche - s.vent.t) * R.VENT_VITESSE))); res.unshift([x, y]); }
  if (s.lieu === "marche") {
    let n = meche * R.TAPIS_VITESSE + (b.tapis ? Math.abs(b.px - b.x - 0.5) + Math.abs(b.py - b.y - 0.5) : 0);
    for (; n > 0.4; n--) {
      const d = s.sol[idx(s, x, y)]; if (!estTapis(d)) break;
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
      if (!libreGlisse(s, b, nx, ny)) break;
      x = nx; y = ny; res.unshift([x, y]);
    }
    res.length = Math.min(res.length, 3); // la case prévue et les deux d'avant (un joueur peut retarder la bombe)
  }
  return res;
}
/* rochers annoncés : [[indice, temps avant l'impact]] */
export const eboulisAVenir = (s) => (s.eboulis || []).map((e) => [idx(s, e.x, e.y), Math.max(0, e.t)]);
