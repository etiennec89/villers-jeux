/* Le tennis de la rue des Tennis — règles, trajectoires et robots. Sans DOM, testé par node --test tennis/tests/regles.test.js.
   Repère : x vers la droite de l'écran, z vers la caméra ; le filet est en z = 0. Équipe 0 en bas (z > 0), équipe 1 en haut (z < 0).
   La balle : { x, y, z, vx, vy, vz }, en mètres et en secondes, avec la vraie pesanteur ; rebond de 0,74.
   Dès qu'un coup part, tout le vol est calculé d'avance (E.vol) : chacun sait où courir, et le bon moment pour frapper est connu au centième. */
export const DT = 1 / 60, G = 9.8, COURT = { l: 4.115, L: 5.485, p: 11.885, service: 6.4, filet: 0.95 }, BALLE = 0.08;
export const PARFAIT = 0.08, BIEN = 0.17, JUSTE = 0.3, ALLONGE = 1.35, PORTEE = 2.2, VITESSE = 6.4;
export const POINTS = ["0", "15", "30", "40"];
const rnd = (E) => { E.graine = (E.graine + 0x6d2b79f5) >>> 0; let t = E.graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (E) => (rnd(E) + rnd(E) + rnd(E) - 1.5) * 1.15, borne = (v, a, b) => (v < a ? a : v > b ? b : v), sg = (eq) => (eq ? -1 : 1);

/* ---------- la partie ---------- */
/** Combien de monde sur le court : 1 → simple contre un robot, 2 → simple, 3 → double avec un robot, 4 → double, 5 et plus → le roi du court. */
export const completer = (n) => (n <= 2 ? 2 : Math.max(4, n));
export function creer(n, { jeux = 3, niveau = 1, graine = 1, aide = true } = {}, memo = null) {
  const E = { n, graine: graine >>> 0, niveau, aide, evts: [], fini: false, t: 0, F: Array.from({ length: n }, (_, i) => ({ i, eq: -1, x: 0, z: 0, vx: 0, vz: 0, geste: 0, tGeste: 9, bloque: 0, points: 0, gagnes: 0, beaux: 0, joues: 0 })),
    roi: n > 4, double: n > 2, jeux: +jeux, score: [0, 0], manche: [0, 0], file: [], serie: 0, serveur: 0, tourService: 0, phase: "place", tp: 0, vol: null, balle: { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0 }, echange: 0, record: 0, faute: 0, numJeu: 0 };
  E.total = E.roi ? Math.round(n * [0, 0, 0.75, 1, 1, 1.5][E.jeux] || n) : 0;
  if (memo) { E.F.forEach((f, i) => Object.assign(f, memo.F[i])); E.manche = memo.manche.slice(); E.numJeu = memo.numJeu; E.record = memo.record; }
  const ordre = E.F.map((f) => f.i); if (E.roi) { for (let i = n - 1; i > 0; i--) { const k = Math.floor(rnd(E) * (i + 1)); [ordre[i], ordre[k]] = [ordre[k], ordre[i]]; } }
  // en double, les deux premiers arrivés ne jouent pas forcément ensemble : 1 et 3 contre 2 et 4, pour que robots et humains se mélangent
  E.eq = E.double ? [[ordre[0], ordre[2]], [ordre[1], ordre[3]]] : [[0], [1]]; E.file = ordre.slice(4); nouveauJeu(E, true); return E;
}
export const memo = (E) => ({ F: E.F.map(({ points, gagnes, beaux, joues }) => ({ points, gagnes, beaux, joues })), manche: E.manche, numJeu: E.numJeu, record: E.record });
const dit = (E, t, plus) => E.evts.push({ t, ...plus });
function nouveauJeu(E, premier) {
  E.F.forEach((f) => { f.eq = -1; }); E.eq.forEach((q, e) => q.forEach((i) => { E.F[i].eq = e; E.F[i].joues++; }));
  E.score = [0, 0]; E.nbPoints = 0; const eq = E.numJeu % 2; E.equipeService = eq; const q = E.eq[eq]; E.serveur = q[Math.floor(E.numJeu / 2) % q.length]; placer(E, premier); dit(E, "jeu", { serveur: E.serveur });
}
/** Tout le monde à sa place avant un service. */
function placer(E, net) {
  E.phase = "place"; E.tp = 0; E.vol = null; E.echange = 0; E.faute = 0; E.cible = -1; const S = E.F[E.serveur], droite = (E.nbPoints || 0) % 2 === 0; E.cote = droite ? 1 : -1; // côté du service, vu du serveur
  const s = sg(S.eq); S.but = [s * E.cote * 1.3, s * (COURT.p + 0.35)]; const adv = E.eq[1 - S.eq]; E.receveur = adv[(E.nbPoints || 0) % adv.length];
  const R = E.F[E.receveur]; R.but = [s * E.cote * -2.9, -s * (COURT.p + 0.5)];
  for (const f of E.F) { if (f.eq < 0) { const k = E.file.indexOf(f.i); f.but = [-7.75, -3.6 + k * 1.7]; } else if (f !== S && f !== R) f.but = f.eq === S.eq ? [-S.but[0] * 1.9, s * 3.6] : [-R.but[0] * 0.8, -s * 5.2]; f.geste = 0; f.arme = null; if (net) { f.x = f.but[0]; f.z = f.but[1]; f.vx = f.vz = 0; } }
  E.lance = null;
}
const large = (E) => (E.double ? COURT.L : COURT.l);

/* ---------- le vol de la balle ---------- */
/** Tout le vol jusqu'au second rebond : [x, y, z] tous les 1/60 s ; rebonds = indices ; filet = indice où la balle tape le filet. */
export function voler(b, maxi = 6) {
  const P = [], v = { ...b, filet: -1, rebonds: [], P }; let { x, y, z, vx, vy, vz } = b;
  for (let k = 0; k < maxi * 60; k++) {
    P.push([x, y, z]); const z0 = z; vy -= G * DT; x += vx * DT; y += vy * DT; z += vz * DT;
    if (z0 * z <= 0 && z0 !== 0 && v.filet < 0 && !v.rebonds.length && y < COURT.filet + 0.06 && Math.abs(x) < 6.2) { v.filet = P.length; z = Math.sign(z0) * 0.12; vz *= -0.08; vx *= 0.2; vy = Math.min(vy, 0); }
    if (y < BALLE) { y = BALLE; vy = Math.abs(vy) * 0.74; vx *= 0.8; vz *= 0.8; v.rebonds.push(P.length); if (v.rebonds.length > 1 || (v.filet >= 0 && v.rebonds.length)) { P.push([x, y, z]); break; } }
  }
  v.fin = P.length - 1; return v;
}
/** Vitesse de départ pour tomber en (tx, tz) après T secondes ; T s'allonge si la balle ne passe pas le filet. */
export function viser(b, tx, tz, T, dur = false) {
  for (let k = 0; k < 40; k++, T += 0.05) { const vy = (BALLE - b.y + 0.5 * G * T * T) / T, vx = (tx - b.x) / T, vz = (tz - b.z) / T, u = Math.abs(b.z) / (Math.abs(tz - b.z) || 1), t = u * T, y = b.y + vy * t - 0.5 * G * t * t; if (dur || b.z * tz > 0 || y > COURT.filet + 0.22) return { x: b.x, y: b.y, z: b.z, vx, vy, vz, T }; }
  return { ...b, vx: 0, vy: 3, vz: 0, T };
}
/** Le meilleur endroit où ce joueur peut frapper : { k (indice du vol), x, z, retard } ; retard ≤ 0 = il y sera à temps. */
export function rencontre(E, f, depuis = E.k) {
  const v = E.vol; if (!v) return null; const s = sg(f.eq), reb = v.rebonds[0] ?? v.fin, auFilet = Math.abs(f.z) < 6.6, cloche = v.vy > 7.5; let mieux = null; // un lob se guette pour le smash
  for (let k = depuis; k <= v.fin; k += 1) {
    const [x, y, z] = v.P[k]; if (z * s < 0.35 || y > 2.75 || y < 0.12) continue; const volee = k < reb; if (volee && (E.service || (!auFilet && y < 1.7))) continue; if (v.rebonds.length > 1 && k >= v.rebonds[1]) break;
    const px = x + (f.x < x ? -0.55 : 0.55), pz = z + s * 0.35, d = Math.max(0, Math.hypot(px - f.x, pz - f.z) - 0.35), dispo = (k - depuis) * DT, retard = d / VITESSE - dispo;
    const note = Math.max(0, retard) * 30 + Math.abs(y - (cloche || y > 1.7 ? 2.2 : 0.95)) * 0.8 + (volee ? 0.3 : 0) + dispo * 0.35; if (!mieux || note < mieux.note) mieux = { note, k, x: px, z: pz, bx: x, by: y, bz: z, retard };
  }
  return mieux;
}
/** Une balle part : on calcule le vol, et on choisit qui doit la jouer en face. */
function partir(E, b, eq, service) {
  E.balle = b; E.vol = voler(b); E.k = 0; E.dernier = eq; E.service = service; E.rebondi = false; choisir(E);
}
function choisir(E) {
  const eq = 1 - E.dernier; let mieux = null; for (const i of E.service ? [E.receveur] : E.eq[eq]) { const f = E.F[i], r = rencontre(E, f, 0); f.but = null; if (r && (!mieux || r.note < mieux.r.note)) mieux = { i, r }; }
  E.cible = mieux ? mieux.i : E.eq[eq][0]; const f = E.F[E.cible]; f.r = mieux ? mieux.r : null; f.arme = null; f.rate = 0; E.moment = f.r ? f.r.k : E.vol.fin; if (f.r) dit(E, "arrive", { i: E.cible, dans: f.r.k * DT });
  for (const q of E.F) { q.robot = null; if (q.eq >= 0 && q.i !== E.cible) q.but = base(E, q); }
}
/** Où se replacer pendant l'échange. */
function base(E, f) { const s = sg(f.eq); if (!E.double) return [E.balle.x * 0.12, s * 10.6]; const p = E.F[E.eq[f.eq].find((i) => i !== f.i)], g = f.x < p.x || (f.x === p.x && f.i < p.i) ? -1 : 1; return [g * 2.7, s * (Math.abs(f.z) < 7 ? 4.2 : 10.2)]; }

/* ---------- frapper ---------- */
/** qualité 3 parfait, 2 bien, 1 juste ; e = entrée du joueur ; doux = lob ou amorti (bouton B). */
export function coup(E, f, qualite, e, doux) {
  const s = sg(f.eq), L = large(E), smash = f.r.by > 1.75 && !doux, ampl = qualite === 3 ? L * 0.86 : qualite === 2 ? L * 0.8 : L * 0.72, bruit = [0, 1.55, 0.62, 0.18][qualite], P = E.vol.P[Math.min(E.k, E.vol.fin)];
  const vers = -(e.z || 0) * s; // 1 : loin, −1 : court (le stick pointe vers l'endroit de l'écran où l'on veut envoyer la balle)
  let tx = (e.x || 0) * ampl + (Math.abs(e.x || 0) < 0.15 ? -f.x * 0.2 : 0), prof = 8.6 + (vers > 0 ? vers * 2.2 : vers * 2.8), T = [0, 1.5, 1.22, 1.0][qualite];
  let genre = "coup"; if (doux) { if (vers < -0.2 || (Math.abs(f.z) < 6 && vers < 0.35)) { genre = "amorti"; prof = 2.6; T = 0.95 + Math.abs(f.z) * 0.035; } else { genre = "lob"; prof = 9.6; T = 2.15; } } else if (smash) { genre = "smash"; T = qualite === 1 ? 1 : 0.62; prof = 7.6 + vers * 1.5; } else if (Math.abs(f.z) < 6 && E.k < (E.vol.rebonds[0] ?? 0)) { genre = "volee"; T *= 0.72; }
  tx += gauss(E) * bruit * 1.5; prof += gauss(E) * bruit * 1.7; const b = { x: P[0], y: Math.max(0.3, P[1]), z: P[2] }, dur = qualite === 1 && !doux && rnd(E) < 0.14;
  const but = viser(b, tx, -s * prof, dur ? T * 0.6 : T, dur); E.echange++; f.geste = f.r.bx > f.x === s > 0 ? 1 : 2; if (smash) f.geste = 3; f.tGeste = 0; f.arme = null; f.but = null; if (qualite === 3) f.beaux++;
  dit(E, "frappe", { i: f.i, q: qualite, genre, x: b.x, y: b.y, z: b.z }); partir(E, but, f.eq, false);
}
/** Le joueur appuie : trop tôt, il fouette l'air ; dans la fenêtre, le coup part au moment où la balle arrive. */
function appuyer(E, f, e, doux) {
  if (f.bloque > 0 || f.arme) return; const ecart = (E.moment - E.k) * DT; if (!f.r || ecart > JUSTE) { if (ecart > 1.1 && f.r) return; f.geste = 4; f.tGeste = 0; f.bloque = 0.42; dit(E, "vent", { i: f.i }); return; }
  const a = Math.abs(ecart), q = a <= PARFAIT ? 3 : a <= BIEN ? 2 : 1; if (ecart <= 0) return toucher(E, f, q, e, doux); f.arme = { q, doux, tot: ecart > 0 }; f.geste = 5; f.tGeste = 0;
}
function toucher(E, f, q, e, doux) {
  const P = E.vol.P[Math.min(E.k, E.vol.fin)], d = Math.hypot(P[0] - f.x, P[2] - f.z); if (d > PORTEE) { f.geste = 4; f.tGeste = 0; f.arme = null; f.bloque = 9; dit(E, "loin", { i: f.i }); return; }
  coup(E, f, d > ALLONGE ? Math.max(1, q - 1) : q, e, doux);
}

/* ---------- un pas de jeu ---------- */
export function avancer(E, entrees) {
  E.evts.length = 0; if (E.fini) return; E.t += DT; E.tp += DT;
  for (const f of E.F) { const e = entrees[f.i] || {}; f.tGeste += DT; f.bloque = Math.max(0, f.bloque - DT); bouger(E, f, e); }
  const S = E.F[E.serveur], es = entrees[E.serveur] || {};
  if (E.phase === "place") { if (E.tp > 0.5 && E.F.every((f) => f.eq < 0 || Math.hypot(f.x - f.but[0], f.z - f.but[1]) < 0.5) || E.tp > 3) { E.phase = "service"; E.tp = 0; dit(E, "service", { i: E.serveur, second: E.faute === 1 }); } }
  else if (E.phase === "service") { // 1er appui : on lance la balle ; 2e appui : on frappe quand elle est tout en haut
    if (!E.lance) { E.balle = { x: S.x + sg(S.eq) * 0.35, y: 1.05, z: S.z - sg(S.eq) * 0.3 }; if ((es.a || es.b) && E.tp > 0.15 || E.tp > 9) { E.lance = { t: 0, auto: E.tp > 9 }; S.geste = 6; S.tGeste = 0; dit(E, "lance", { i: S.i }); } }
    else { const l = E.lance; l.t += DT; E.balle.y = 1.05 + 7.2 * l.t - 0.5 * G * 1.35 * l.t * l.t; const haut = SOMMET, ecart = l.t - haut; if ((es.a || es.b) && l.t > 0.2 || (l.auto && ecart > -0.03)) servir(E, S, es, l.auto ? 0.12 : Math.abs(ecart), !!es.b); else if (E.balle.y < 1) { E.lance = null; E.tp = 0; S.geste = 0; } }
  } else if (E.phase === "echange") jouer(E, entrees);
  else if (E.phase === "fin" && E.tp > (E.pause || 1.9)) suite(E);
}
export const SOMMET = 7.2 / (G * 1.35); // instant où la balle du service est au plus haut
function servir(E, S, e, ecart, doux) {
  const q = ecart <= 0.06 ? 3 : ecart <= 0.14 ? 2 : 1, s = sg(S.eq), second = E.faute === 1, bruit = [0, 1.15, 0.45, 0.2][q] * (second ? 0.55 : 1), dedans = -s * E.cote; // le carré de service est en diagonale
  const large = borne(0.5 + 0.5 * dedans * (e.x || 0), 0, 1), tx = dedans * (0.6 + large * 3.0) + gauss(E) * bruit, tz = -s * (5.5 + gauss(E) * bruit); const b = { x: S.x + s * 0.25, y: 2.55, z: S.z - s * 0.5 };
  S.geste = 7; S.tGeste = 0; E.phase = "echange"; E.tp = 0; E.lance = null; if (q === 3) S.beaux++; dit(E, "frappe", { i: S.i, q, genre: "service", x: b.x, y: b.y, z: b.z }); partir(E, viser(b, tx, tz, doux ? 1.3 : [0, 1.15, 0.92, 0.74][q] * (second ? 1.12 : 1)), S.eq, true);
}
function jouer(E, entrees) {
  E.k++; const v = E.vol, P = v.P[Math.min(E.k, v.fin)], a = v.P[Math.max(0, Math.min(E.k, v.fin) - 1)]; E.balle = { x: P[0], y: P[1], z: P[2], vx: (P[0] - a[0]) / DT, vz: (P[2] - a[2]) / DT };
  if (E.k === v.filet) { dit(E, "filet", { x: P[0], y: P[1] }); if (!E.service) return point(E, 1 - E.dernier, "filet"); return faute(E, "filet"); }
  if (E.k === v.rebonds[0]) { E.rebondi = true; const dehors = jugeDehors(E, P[0], P[2]); dit(E, "rebond", { x: P[0], z: P[2], dehors }); if (dehors) return E.service ? faute(E, "dehors") : point(E, 1 - E.dernier, "dehors"); }
  const f = E.F[E.cible], e = entrees[E.cible] || {};
  if (f.arme && E.k >= E.moment) return toucher(E, f, f.arme.q, e, f.arme.doux); if (f.arme) { /* le coup est armé : il part tout seul */ } else if (e.a || e.b) { appuyer(E, f, e, !e.a && !!e.b); if (E.k === 0) return; }
  if (E.k >= v.fin) point(E, E.dernier, E.service ? "ace" : "gagnant");
}
export function jugeDehors(E, x, z) { const m = BALLE * 0.7; if (E.service) { const s = sg(E.dernier), dedans = -s * E.cote; return z * s > 0 || Math.abs(z) > COURT.service + m || x * dedans < -m || Math.abs(x) > COURT.l + m; } return z * sg(E.dernier) > 0 || Math.abs(z) > COURT.p + m || Math.abs(x) > large(E) + m; }
function faute(E, cause) { if (E.faute) return point(E, 1 - E.dernier, "double faute"); E.phase = "fin"; E.tp = 0; E.pause = 1.1; E.seconde = true; dit(E, "faute", { i: E.serveur, cause }); }
export const libelle = (E) => (E.score[0] === 3 && E.score[1] === 3 ? "Balle décisive !" : POINTS[E.score[E.equipeService]] + " – " + POINTS[E.score[1 - E.equipeService]]);
function point(E, eq, cause) {
  E.phase = "fin"; E.tp = 0; E.pause = 2; E.record = Math.max(E.record, E.echange); E.score[eq]++; E.nbPoints++; E.eq[eq].forEach((i) => { E.F[i].points++; }); E.gagnant = eq; dit(E, "point", { eq, cause, qui: E.eq[eq].slice(), par: cause === "ace" || cause === "gagnant" ? null : E.eq[1 - eq].slice(), echange: E.echange });
  if (E.score[eq] >= 4) { // un point décisif à 40-40, pour que ça tourne
    E.manche[eq]++; E.numJeu++; E.jeuFini = eq; E.pause = 3.4; E.eq[eq].forEach((i) => { E.F[i].gagnes++; }); const fin = E.roi ? E.numJeu >= E.total : E.manche[eq] >= E.jeux; dit(E, "gagne", { eq, qui: E.eq[eq].slice(), manche: E.manche.slice(), fin }); E.fin = fin;
  } else dit(E, "score", { texte: libelle(E), decisif: E.score[0] === 3 && E.score[1] === 3 });
}
function suite(E) {
  if (E.fin) { E.fini = true; return; }
  if (E.seconde) { E.seconde = false; const s = E.cote; placer(E); E.cote = s; E.faute = 1; return; }
  if (E.jeuFini != null) { const g = E.jeuFini; E.jeuFini = null; if (E.roi) tourner(E, g); return nouveauJeu(E); }
  placer(E);
}
/** Le roi du court : les gagnants restent (trois jeux de suite au plus), les perdants vont au bout de la file. */
function tourner(E, g) {
  const sorts = E.eq[1 - g].slice(); E.serie = E.roiEq === E.eq[g].join() ? E.serie + 1 : 1; E.roiEq = E.eq[g].join(); if (E.serie >= 3) { sorts.push(...E.eq[g]); E.serie = 0; E.roiEq = ""; E.eq[g] = []; }
  E.file.push(...sorts.sort((a, b) => E.F[a].joues - E.F[b].joues)); for (const e of [0, 1]) if (e !== g || !E.eq[e].length) E.eq[e] = E.file.splice(0, 2); dit(E, "rotation", { entrent: E.eq[1 - g].slice(), restent: E.eq[g].slice() });
}
function bouger(E, f, e) {
  let vx = 0, vz = 0; const vers = (x, z, v) => { const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz); if (d < 0.06) return; const q = Math.min(v, d / 0.12); vx = dx / d * q; vz = dz / d * q; };
  const joue = E.phase === "echange" && f.eq >= 0, cible = joue && E.cible === f.i, stick = Math.hypot(e.x || 0, e.z || 0);
  if (f.eq < 0 || !joue) { if (f.but) vers(f.but[0], f.but[1], E.phase === "fin" ? 2.6 : 5); if (E.phase === "service" && f.i === E.serveur && !E.lance && Math.abs(e.x || 0) > 0.3) { const s = sg(f.eq); f.but[0] = borne(f.but[0] + e.x * DT * 2.4, ...(s * E.cote > 0 ? [0.3, 3.9] : [-3.9, -0.3])); } }
  else if (cible && f.r) { if (E.aide) vers(f.r.x, f.r.z, VITESSE); else if (stick > 0.15) { vx = e.x * VITESSE; vz = e.z * VITESSE; } else if (Math.hypot(f.r.x - f.x, f.r.z - f.z) < 1.4) vers(f.r.x, f.r.z, VITESSE); if (f.bloque > 8) vx = vz = 0; }
  else if (!cible) { if (stick > 0.2) { vx = e.x * VITESSE * 0.85; vz = e.z * VITESSE * 0.85; } else { const b = base(E, f); vers(b[0], b[1], 3.9); } }
  const k = 1 - Math.exp(-DT * 13); f.vx += (vx - f.vx) * k; f.vz += (vz - f.vz) * k; f.x = borne(f.x + f.vx * DT, -8.2, 8.2); f.z += f.vz * DT; if (f.eq >= 0) { const s = sg(f.eq); f.z = s * borne(f.z * s, 0.7, 16.2); }
}

/* ---------- robots ---------- */
const ROBOTS = [{ err: 0.21, oubli: 0.1, vise: 0.35 }, { err: 0.145, oubli: 0.035, vise: 0.6 }, { err: 0.1, oubli: 0.015, vise: 0.9 }];
export function piloter(E, i) {
  const f = E.F[i], N = ROBOTS[E.niveau] || ROBOTS[1], e = { x: 0, z: 0, a: 0, b: 0 }; if (f.eq < 0) return e;
  if (E.phase === "service" && E.serveur === i) { if (!f.robot || f.robot.t !== "s") f.robot = { t: "s", attente: 0.5 + rnd(E) * 0.7, ecart: gauss(E) * N.err * 0.55, x: rnd(E) * 2 - 1 }; if (!E.lance) e.a = E.tp > f.robot.attente ? 1 : 0; else { e.x = f.robot.x; e.a = E.lance.t >= SOMMET + f.robot.ecart ? 1 : 0; } return e; }
  if (E.phase !== "echange" || E.cible !== i || !f.r || f.arme) return e;
  if (!f.robot || f.robot.t !== "c") { const libre = E.eq[1 - f.eq].reduce((a, k) => a + E.F[k].x, 0) / E.eq[1 - f.eq].length; f.robot = { t: "c", oubli: rnd(E) < N.oubli * (1 + E.echange * 0.06), ecart: gauss(E) * N.err, x: rnd(E) < N.vise ? -Math.sign(libre || 1) * (0.45 + rnd(E) * 0.5) : rnd(E) * 1.4 - 0.7, z: rnd(E) * 1.1 - 0.35, doux: rnd(E) < 0.1 }; }
  const r = f.robot; if (r.oubli) return e; e.x = r.x; e.z = -sg(f.eq) * r.z; if ((E.moment - E.k) * DT <= Math.max(0, r.ecart) + DT / 2 && (r.ecart >= 0 || (E.k - E.moment) * DT >= -r.ecart)) { if (r.doux) e.b = 1; else e.a = 1; } return e;
}
/* ---------- à la fin ---------- */
export function resultat(E) {
  const cle = (f) => (E.roi ? f.gagnes * 1000 + f.points : f.eq >= 0 ? E.manche[f.eq] * 1000 + f.points : 0);
  return E.F.map((f) => ({ i: f.i, c: cle(f), points: E.roi ? f.gagnes : E.manche[f.eq], note: f.points + (f.points > 1 ? " échanges gagnés" : " échange gagné") + (f.beaux ? " · " + f.beaux + (f.beaux > 1 ? " coups parfaits" : " coup parfait") : "") })).sort((a, b) => b.c - a.c);
}
