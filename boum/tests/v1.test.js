/* Tests des règles V1 : pied, mort subite, crabes, points, arrivée en cours de manche, absence.
   node --test tests/   (depuis le dossier boum/) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { R } from "../regles.js";
import { genererArene, areneDepuisTexte, ordreChute, VIDE, MUR, BLOC, SORTES_BONUS } from "../arenes.js";
import { creerPartie, step, classement, pointsManche, ajouterJoueur, posAnneau, viseeCrabe, longueurAnneau, arretGlisse, empreinte } from "../sim.js";
import { creerBot, penserBot } from "../bots.js";

const HAUT = 1, BAS = 2, GAUCHE = 3, DROITE = 4;
function partie(lignes, n) {
  const s = creerPartie(Array.from({ length: n }, (_, i) => ({ id: "j" + i })), 1, { arene: areneDepuisTexte(lignes) });
  s.phase = "jeu"; s.chrono = 999; // on saute le compte à rebours ; pas de mort subite
  return s;
}
function jouer(s, ticks, entrees = () => ({})) { const ev = []; for (let t = 0; t < ticks; t++) ev.push(...step(s, entrees(t))); return ev; }
const secondes = (x) => Math.round(x / R.TICK);
function bombe(s, x, y, par = 0, meche = 99) {
  const b = { id: s.idBombe++, x, y, par, meche, portee: 2, trav: [] };
  s.bombes.push(b); s.bombeEn.set(y * s.W + x, b); return b;
}
const tuer = (s, p) => { const i = Math.floor(p.y) * s.W + Math.floor(p.x); s.flamme[i] = R.FLAMME; s.flammeDe[i] = -1; };

/* ================= pied ================= */
test("pied : marcher contre une bombe la pousse, elle glisse jusqu'au mur et s'arrête au centre", () => {
  const s = partie(["##########", "#0.......#", "##########"], 1);
  const p = s.joueurs[0], b = bombe(s, 3, 1);
  p.pouvoirs.pied = true;
  const ev = jouer(s, secondes(0.4), () => ({ j0: { dir: DROITE } }));
  const pousse = ev.find((e) => e.type === "pousse");
  assert.deepEqual(pousse, { type: "pousse", x: 3, y: 1, par: 0 });
  assert.ok(Number.isInteger(b.x) && b.px != null && b.py === 1.5, "pendant la glissade : case entière et position flottante");
  const ev2 = jouer(s, secondes(1));
  assert.deepEqual(ev2.find((e) => e.type === "arret"), { type: "arret", x: 8, y: 1 });
  assert.equal(b.x, 8); assert.equal(b.px, undefined); assert.equal(s.bombeEn.get(1 * s.W + 8), b);
  assert.equal(s.bombeEn.size, 1);
});

test("pied : vitesse de glisse et arrêt devant un bloc, un bonus, une bombe ou un joueur", () => {
  for (const [obst, xArret] of [["bloc", 5], ["bonus", 5], ["bombe", 5], ["joueur", 5]]) {
    const s = obst === "joueur" ? partie(["##########", "#0....1..#", "##########"], 2) : partie(["##########", "#0.......#", "##########"], 1);
    if (obst === "bloc") s.cases[1 * s.W + 6] = BLOC;
    if (obst === "bonus") s.bonus[1 * s.W + 6] = 0;
    if (obst === "bombe") bombe(s, 6, 1);
    const b = bombe(s, 2, 1);
    s.joueurs[0].pouvoirs.pied = true;
    const ev = jouer(s, 1, () => ({ j0: { dir: DROITE } }));
    assert.ok(ev.some((e) => e.type === "pousse"), obst);
    jouer(s, 1);
    assert.ok(Math.abs(b.px - (2.5 + 2 * R.VITESSE_GLISSE * R.TICK)) < 1e-9, "8 cases/s");
    jouer(s, secondes(1));
    assert.equal(b.x, xArret, obst); assert.equal(b.glisse, undefined);
  }
});

test("pied : sans le bonus, on reste bloqué ; contre un obstacle immédiat, rien ne bouge", () => {
  const s = partie(["##########", "#0.......#", "##########"], 1);
  const b = bombe(s, 2, 1);
  assert.ok(!jouer(s, secondes(0.5), () => ({ j0: { dir: DROITE } })).some((e) => e.type === "pousse"));
  s.joueurs[0].pouvoirs.pied = true; s.cases[1 * s.W + 3] = BLOC;
  assert.ok(!jouer(s, secondes(0.5), () => ({ j0: { dir: DROITE } })).some((e) => e.type === "pousse"));
  assert.equal(b.x, 2);
});

test("pied : la bombe poussée explose là où elle s'est arrêtée ; arretGlisse prévoit l'arrêt", () => {
  const s = partie(["##########", "#0.......#", "##########"], 1);
  const b = bombe(s, 2, 1, 0, 1);
  s.joueurs[0].pouvoirs.pied = true;
  jouer(s, 1, () => ({ j0: { dir: DROITE } }));
  assert.deepEqual(arretGlisse(s, b), [8, 1]);
  const ev = jouer(s, secondes(1.2));
  assert.equal(ev.find((e) => e.type === "explosion").x, 8);
  assert.ok(s.joueurs[0].vivant);
});

test("le pied fait partie du tirage des bonus", () => {
  assert.equal(R.BONUS.pied, 10);
  const a = genererArene(20, 5), k = SORTES_BONUS.indexOf("pied");
  assert.ok([...a.cache].includes(k));
});

/* ================= mort subite ================= */
test("ordre de chute : de l'extérieur vers le centre, il reste 3×3 cases", () => {
  const W = 33, H = 19, o = ordreChute(W, H);
  assert.equal(o.length, (W - 2) * (H - 2) - 9);
  assert.equal(new Set(o).size, o.length);
  const cx = 16, cy = 9, d = (i) => Math.max(Math.abs(i % W - cx), Math.abs(Math.floor(i / W) - cy));
  for (let k = 1; k < o.length; k++) assert.ok(d(o[k]) <= d(o[k - 1]), "jamais plus loin du centre que la précédente");
  assert.equal(d(o[o.length - 1]), 2, "les dernières entourent le carré central");
  // spirale : dans un anneau, deux cases successives sont voisines
  const anneau = o.filter((i) => d(i) === 5);
  for (let k = 1; k < anneau.length; k++) { const a = anneau[k - 1], b = anneau[k]; assert.equal(Math.abs(a % W - b % W) + Math.abs(Math.floor(a / W) - Math.floor(b / W)), 1); }
});

test("mort subite : cases annoncées 2 s avant, mur, joueur tué ; à la fin il reste le centre", () => {
  const s = creerPartie([{ id: "a" }, { id: "b" }], 4);
  s.phase = "jeu"; s.chrono = s.duree * R.MORT_SUBITE + 0.05;
  for (const p of s.joueurs) p.invincible = 999; // l'invincibilité ne protège pas d'une chute
  const ev = jouer(s, 10);
  assert.ok(ev.some((e) => e.type === "mortSubite"));
  const a = ev.find((e) => e.type === "alerteChute");
  assert.ok(a.x === 1 || a.y === 1 || a.x === s.W - 2 || a.y === s.H - 2, "on commence par le bord");
  assert.deepEqual([s.alertes[0].x, s.alertes[0].y], [a.x, a.y]);
  assert.ok(s.alertes[0].t <= R.ALERTE_CHUTE && s.alertes[0].t > R.ALERTE_CHUTE - 0.2);
  const tout = jouer(s, secondes(R.ALERTE_CHUTE));
  assert.ok(tout.some((e) => e.type === "chute" && e.x === a.x && e.y === a.y));
  assert.equal(s.cases[a.y * s.W + a.x], MUR);
  const fin = [];
  for (let t = 0; t < secondes(s.duree) && s.phase !== "fin"; t++) fin.push(...step(s, {}));
  const morts = tout.concat(fin).filter((e) => e.type === "mort");
  assert.equal(morts.length, 1, "un joueur immobile dans un coin est tué par la chute");
  assert.ok(morts[0].chute && morts[0].par === -1);
  const f = fin.find((e) => e.type === "fin");
  assert.equal(f.gagnant, 1 - morts[0].qui, "l'autre gagne");
  assert.deepEqual(s.ordreMorts, [morts[0].qui]);
});

test("mort subite en solo : à la fin du chrono, toutes les cases sauf le carré central sont des murs", () => {
  const s = creerPartie([{ id: "a" }], 4);
  s.phase = "jeu"; s.chrono = s.duree * R.MORT_SUBITE + 0.05;
  const cx = Math.floor((s.W - 1) / 2), cy = Math.floor((s.H - 1) / 2);
  s.joueurs[0].x = cx + 0.5; s.joueurs[0].y = cy + 0.5;
  while (s.phase !== "fin") step(s, {});
  for (let y = 1; y < s.H - 1; y++) for (let x = 1; x < s.W - 1; x++) {
    const centre = Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1;
    if (!centre) assert.equal(s.cases[y * s.W + x], MUR, `${x},${y}`);
  }
  assert.ok(s.joueurs[0].vivant, "au centre, on survit");
});

test("mort subite : la dernière case tombe FINALE secondes avant la fin du chrono (duel au centre)", () => {
  const s = creerPartie([{ id: "a" }], 2);
  s.phase = "jeu"; s.chrono = s.duree * R.MORT_SUBITE + 0.01;
  s.joueurs[0].x = Math.floor((s.W - 1) / 2) + 0.5; s.joueurs[0].y = Math.floor((s.H - 1) / 2) + 0.5; // au centre
  let derniere = null;
  while (s.phase !== "fin") for (const e of step(s, {})) if (e.type === "chute") derniere = s.chrono;
  assert.ok(Math.abs(derniere - R.FINALE) < 0.1, "dernière chute " + derniere);
  assert.ok(s.joueurs[0].vivant);
});

test("mort subite : une chute détruit bombe, bonus et bloc", () => {
  const s = creerPartie([{ id: "a" }, { id: "b" }], 4);
  s.phase = "jeu"; s.chrono = s.duree * R.MORT_SUBITE + 0.01;
  s.joueurs.forEach((p) => { p.x = 7.5; p.y = 5.5; p.invincible = 999; });
  jouer(s, 2);
  const [i1, i2, i3] = s.ms.ordre;
  s.cases[i1] = VIDE; bombe(s, i1 % s.W, Math.floor(i1 / s.W));
  s.cases[i2] = VIDE; s.bonus[i2] = 0;
  s.cases[i3] = BLOC;
  jouer(s, secondes(R.ALERTE_CHUTE + 3 * s.ms.pas + 0.1));
  for (const i of [i1, i2, i3]) assert.equal(s.cases[i], MUR);
  assert.equal(s.bombes.length, 0); assert.equal(s.bonus[i2], -1);
});

test("fin du chrono avec plusieurs survivants : départage aux éliminations puis aux bonus", () => {
  const s = partie(["#######", "#0.1.2#", "#######"], 3);
  s.chrono = 0.01; s.duree = 1000; // pas de mort subite
  s.joueurs[0].tues = 1; s.joueurs[1].tues = 2; s.joueurs[2].tues = 2;
  s.joueurs[1].bonusPris = [0]; s.joueurs[2].bonusPris = [0, 1];
  const ev = jouer(s, 2);
  assert.deepEqual(ev.find((e) => e.type === "fin"), { type: "fin", gagnant: 2 });
  assert.deepEqual(classement(s), [{ i: 2, rang: 1 }, { i: 1, rang: 2 }, { i: 0, rang: 3 }]);
  // égalité parfaite en tête : manche nulle
  const t = partie(["#######", "#0.1..#", "#######"], 2);
  t.chrono = 0.01; t.duree = 1000;
  assert.equal(jouer(t, 2).find((e) => e.type === "fin").gagnant, -1);
});

/* ================= crabes ================= */
test("crabe : l'éliminé devient crabe sur l'anneau de murs et s'y déplace, en s'arrêtant aux coins", () => {
  const s = partie(["#########", "#0.....1#", "#.#.#.#.#", "#.....2.#", "#########"], 3);
  tuer(s, s.joueurs[0]);
  const ev = jouer(s, 1);
  assert.ok(ev.some((e) => e.type === "crabe" && e.qui === 0));
  const c = s.joueurs[0].crabe;
  assert.ok(c && c.y === 0.5 && c.x === 1.5 && c.recharge > 0, JSON.stringify(c));
  jouer(s, secondes(3), () => ({ j0: { dir: DROITE } }));
  assert.deepEqual([c.x, c.y], [s.W - 0.5, 0.5], "bloqué dans le coin haut-droit");
  jouer(s, secondes(0.4), () => ({ j0: { dir: BAS } }));
  assert.equal(c.x, s.W - 0.5); assert.ok(c.y > 1.5, "descend le côté droit");
  jouer(s, secondes(0.2), () => ({ j0: { dir: GAUCHE } }));
  assert.equal(c.x, s.W - 0.5, "gauche ne fait rien sur le côté droit (hors coin)");
  jouer(s, secondes(5), () => ({ j0: { dir: HAUT } }));
  jouer(s, secondes(5), () => ({ j0: { dir: GAUCHE } }));
  jouer(s, secondes(5), () => ({ j0: { dir: BAS } }));
  assert.deepEqual([c.x, c.y], [0.5, s.H - 0.5], "fait le tour par le haut et la gauche");
});

test("crabe : lancer toutes les 8 s, atterrissage 2 s plus tard, mèche courte, élimination créditée, pas de chaîne", () => {
  const s = partie(["###########", "#0........#", "#.........#", "#.........#", "#.........#", "#.........#", "#.........#", "#......312#", "###########"], 4);
  const [crabe, cible, autre] = s.joueurs;
  tuer(s, crabe); jouer(s, 1);
  crabe.crabe.recharge = 0;
  crabe.crabe.u = 4; [crabe.crabe.x, crabe.crabe.y] = posAnneau(s, 4); // en haut, colonne 4
  const [vx, vy] = viseeCrabe(s, 4);
  assert.deepEqual([vx, vy], [4, R.CRABE_PORTEE_LANCER]);
  cible.x = vx + 0.5; cible.y = vy + 0.5;
  const temoin = bombe(s, vx + 1, vy, 2, 50);
  const ev = jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  assert.deepEqual(ev.find((e) => e.type === "lancer"), { type: "lancer", par: 0, x: vx, y: vy });
  assert.equal(s.lances.length, 1);
  const l = s.lances[0];
  assert.deepEqual([l.x0, l.y0, l.x, l.y, l.duree, l.par], [4.5, 0.5, vx, vy, R.CRABE_VOL, 0]);
  assert.equal(crabe.crabe.recharge, R.CRABE_RECHARGE);
  assert.ok(!jouer(s, 1, () => ({ j0: { bombes: 1 } })).some((e) => e.type === "lancer"), "recharge en cours");
  const ev2 = jouer(s, secondes(R.CRABE_VOL));
  assert.deepEqual(ev2.find((e) => e.type === "atterrissage"), { type: "atterrissage", x: vx, y: vy, par: 0 });
  assert.equal(s.lances.length, 0);
  const b = s.bombeEn.get(vy * s.W + vx);
  assert.ok(b && b.meche <= R.CRABE_MECHE && b.par === 0);
  const ev3 = jouer(s, secondes(R.CRABE_MECHE + 0.1));
  assert.ok(ev3.some((e) => e.type === "mort" && e.qui === 1 && e.par === 0));
  assert.equal(crabe.tues, 1, "élimination créditée au crabe");
  assert.ok(temoin.meche > 40, "la bombe voisine n'est pas déclenchée");
  assert.ok(autre.vivant);
  assert.ok(jouer(s, secondes(R.CRABE_RECHARGE)).length >= 0 && crabe.crabe.recharge === 0);
});

test("crabe : si la case visée est prise, la bombe atterrit sur une case libre voisine", () => {
  const s = partie(["#########", "#0......#", "#.......#", "#.......#", "#.......#", "#.......#", "#.......#", "#.....21#", "#########"], 3);
  tuer(s, s.joueurs[0]); jouer(s, 1);
  const cr = s.joueurs[0].crabe; cr.recharge = 0; cr.u = 3; [cr.x, cr.y] = posAnneau(s, 3);
  const [vx, vy] = viseeCrabe(s, 3);
  s.cases[vy * s.W + vx] = BLOC;
  jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  const ev = jouer(s, secondes(R.CRABE_VOL));
  const at = ev.find((e) => e.type === "atterrissage");
  assert.equal(Math.abs(at.x - vx) + Math.abs(at.y - vy), 1);
});

/* ================= points ================= */
test("points : 1er 5, 2e 3, 3e 2, +1 par élimination ; classement par ordre d'élimination", () => {
  const s = partie(["#########", "#0.1.2.3#", "#########"], 4);
  const mort = (i, tick) => { const p = s.joueurs[i]; p.vivant = false; p.mortTick = tick; s.ordreMorts.push(i); };
  mort(3, 10); mort(2, 20); mort(1, 30);
  s.joueurs[0].tues = 2; s.joueurs[3].tues = 1;
  assert.deepEqual(classement(s).map((c) => c.i), [0, 1, 2, 3]);
  assert.deepEqual(pointsManche(s), [7, 3, 2, 1]);
  // deux morts au même instant : ex æquo
  const t = partie(["#########", "#0.1.2.3#", "#########"], 4);
  [[3, 10], [2, 20], [1, 20]].forEach(([i, k]) => { const p = t.joueurs[i]; p.vivant = false; p.mortTick = k; t.ordreMorts.push(i); });
  assert.deepEqual(pointsManche(t), [5, 3, 3, 0]);
});

/* ================= arrivée en cours de manche ================= */
test("arrivée en cours de manche : place libre et sûre avant 40 %, crabe après", () => {
  const s = creerPartie([{ id: "a" }, { id: "b" }], 6);
  s.phase = "jeu"; s.chrono = s.duree * 0.9;
  const pa = s.joueurs[0];
  bombe(s, Math.floor(pa.x), Math.floor(pa.y), 0, 2);
  const ev = ajouterJoueur(s, { id: "c" });
  const p = s.joueurs[2];
  assert.deepEqual(ev[0], { type: "arrivee", qui: 2, crabe: false });
  assert.equal(p.id, "c"); assert.ok(p.vivant && p.invincible > 0);
  const i = Math.floor(p.y) * s.W + Math.floor(p.x);
  assert.equal(s.cases[i], VIDE); assert.ok(!s.bombeEn.has(i));
  assert.ok(Math.abs(p.x - pa.x) + Math.abs(p.y - pa.y) > 3, "loin des autres");
  jouer(s, 10, () => ({ c: { dir: DROITE } }));
  // après 40 % : crabe, et la manche ne s'arrête pas pour autant
  s.chrono = s.duree * 0.5;
  const ev2 = ajouterJoueur(s, { id: "d" });
  const q = s.joueurs[3];
  assert.ok(!q.vivant && q.crabe && q.arriveTard);
  assert.ok(ev2.some((e) => e.type === "crabe" && e.qui === 3));
  assert.ok(!s.ordreMorts.includes(3));
  assert.ok(!classement(s).some((c) => c.i === 3), "pas classé");
});

test("arrivée : un joueur seul plus un crabe arrivé tard, la manche continue", () => {
  const s = partie(["#######", "#0....#", "#######"], 1);
  s.duree = 100; s.chrono = 10;
  ajouterJoueur(s, { id: "x" });
  jouer(s, secondes(3));
  assert.equal(s.phase, "jeu");
});

/* ================= absence ================= */
test("absence : le joueur s'arrête, devient crabe après 10 s ; s'il revient avant, il reprend", () => {
  const s = partie(["#########", "#0.....1#", "#########"], 2);
  const p = s.joueurs[0];
  p.absent = true;
  jouer(s, secondes(R.ABSENCE_CRABE - 1), () => ({ j0: { dir: DROITE, bombes: 1 } }));
  assert.equal(p.x, 1.5); assert.equal(s.bombes.length, 0); assert.ok(p.vivant);
  p.absent = false; jouer(s, 1); p.absent = true;
  jouer(s, secondes(R.ABSENCE_CRABE - 1));
  assert.ok(p.vivant, "le compteur repart de zéro au retour");
  const ev = jouer(s, secondes(1.1));
  assert.ok(!p.vivant && p.crabe);
  assert.ok(ev.some((e) => e.type === "crabe" && e.qui === 0 && e.absent));
  assert.ok(!ev.some((e) => e.type === "mort"));
  assert.deepEqual(s.ordreMorts, [0]);
  const fin = jouer(s, secondes(R.FIN_APRES_DERNIER + 0.1)).find((e) => e.type === "fin");
  assert.equal(fin.gagnant, 1);
});

/* ================= bots ================= */
test("bots : poussent une bombe vers un adversaire, fuient une case annoncée, jouent en crabe", () => {
  // pied : bombe entre le bot et un adversaire au bout du couloir
  const s = partie(["###########", "#0.......1#", "###########"], 2);
  const b = bombe(s, 2, 1, 1, 99); s.joueurs[0].pouvoirs.pied = true;
  const m = creerBot(2);
  let pousse = false;
  for (let t = 0; t < 30 && !pousse; t++) pousse = step(s, { j0: penserBot(s, s.joueurs[0], m) }).some((e) => e.type === "pousse");
  assert.ok(pousse, "le bot pousse la bombe"); assert.ok(b.glisse);
  // mort subite : il quitte une case annoncée
  const t = partie(["#######", "#0....#", "#.#.#.#", "#.....#", "#######"], 1);
  t.alertes.push({ x: 1, y: 1, t: 1.5 });
  const mb = creerBot(1);
  for (let k = 0; k < secondes(1); k++) step(t, { j0: penserBot(t, t.joueurs[0], mb) });
  assert.ok(Math.floor(t.joueurs[0].x) !== 1 || Math.floor(t.joueurs[0].y) !== 1, "il a quitté la case");
  // crabe : il se place et lance vers un survivant
  const c = partie(["###########", "#0........#", "#.........#", "#.........#", "#.........#", "#.........#", "#.........#", "#.....1..2#", "###########"], 3);
  tuer(c, c.joueurs[0]); jouer(c, 1); c.joueurs[0].crabe.recharge = 0;
  const mc = creerBot(2); let lance = false;
  for (let k = 0; k < secondes(8) && !lance; k++) lance = step(c, { j0: penserBot(c, c.joueurs[0], mc) }).some((e) => e.type === "lancer");
  assert.ok(lance, "le crabe lance");
  const l = c.lances[0];
  assert.ok(Math.abs(l.x - 6) + Math.abs(l.y - 7) <= 2, "près de la cible");
});

test("déterminisme avec pied, crabes, arrivées et mort subite", () => {
  const run = () => {
    const s = creerPartie(Array.from({ length: 6 }, (_, i) => ({ id: "j" + i })), 77);
    let seed = 3; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    s.joueurs.forEach((p) => (p.pouvoirs.pied = true));
    for (let t = 0; t < secondes(140) && s.phase !== "fin"; t++) {
      if (t === secondes(20)) ajouterJoueur(s, { id: "tard" });
      const e = {}; for (const p of s.joueurs) e[p.id] = { dir: Math.floor(r() * 5), bombes: r() < 0.03 ? 1 : 0 };
      step(s, e);
    }
    return [empreinte(s), s.ordreMorts.join(), longueurAnneau(s)];
  };
  assert.deepEqual(run(), run());
});
