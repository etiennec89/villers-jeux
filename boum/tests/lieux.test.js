/* Tests des lieux (vent, tapis, boue, éboulis, portes, cloche), des modes (équipes, couronne) et des bots qui y jouent.
   node --test tests/   (depuis le dossier boum/) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { R } from "../regles.js";
import { genererArene, areneDepuisTexte, departsParEquipe, estTapis, LIEUX, SOL, VIDE, MUR, BLOC, SORTES_BONUS } from "../arenes.js";
import { creerPartie, step, classement, classementEquipes, pointsManche, ajouterJoueur, ouExplosera, empreinte } from "../sim.js";
import { sortiePorte } from "../mecaniques.js";
import { creerBot, penserBot } from "../bots.js";
import { jouerManche } from "../outils/statistiques.mjs";

const HAUT = 1, BAS = 2, GAUCHE = 3, DROITE = 4, BOUCLIER = SORTES_BONUS.indexOf("bouclier");
function partie(lignes, n, lieu, opts = {}) {
  const s = creerPartie(Array.from({ length: n }, (_, i) => ({ id: "j" + i, equipe: opts.equipes && opts.equipes[i] })), 1, { arene: areneDepuisTexte(lignes, { lieu }), mode: opts.mode });
  s.phase = "jeu"; s.chrono = 999; s.duree = 1000; // pas de compte à rebours ni de mort subite
  return s;
}
function jouer(s, ticks, entrees = () => ({})) { const ev = []; for (let t = 0; t < ticks; t++) ev.push(...step(s, entrees(t))); return ev; }
const secondes = (x) => Math.round(x / R.TICK);
function bombe(s, x, y, par = 0, meche = 99) { const b = { id: s.idBombe++, x, y, par, meche, portee: 2, trav: [] }; s.bombes.push(b); s.bombeEn.set(y * s.W + x, b); return b; }
const bruler = (s, x, y, par) => { const i = y * s.W + x; s.flamme[i] = R.FLAMME; s.flammeDe[i] = par; };

/* ================= génération ================= */
test("chaque lieu : arène valable de 1 à 32 joueurs, reproductible, départs hors des sols spéciaux", () => {
  for (const { id } of LIEUX) for (const n of [1, 2, 3, 4, 8, 13, 20, 32]) {
    const a = genererArene(n, 7 + n, { lieu: id });
    assert.equal(a.lieu, id); assert.equal(new Set(a.departs.map(String)).size, n, id + " départs distincts");
    for (const [x, y] of a.departs) { assert.equal(a.cases[y * a.W + x], VIDE); assert.equal(a.sol[y * a.W + x], 0, id + " départ sur sol normal"); }
    for (let i = 0; i < a.sol.length; i++) if (estTapis(a.sol[i]) || a.sol[i] === SOL.TELE) assert.equal(a.cases[i], VIDE, id + " tapis et portes dégagés");
    const b = genererArene(n, 7 + n, { lieu: id });
    assert.deepEqual([a.cases, a.sol, a.cache], [b.cases, b.sol, b.cache]);
  }
});

test("marché : les tapis forment une boucle fermée ; casino : les portes vont par deux ; falaises : il y a de la boue", () => {
  for (const n of [2, 4, 8, 20, 32]) {
    const m = genererArene(n, 3, { lieu: "marche" }), D = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
    const depart = m.sol.findIndex(estTapis); let i = depart, k = 0;
    do { const [dx, dy] = D[m.sol[i]]; i += dy * m.W + dx; assert.ok(estTapis(m.sol[i]), "le tapis débouche sur un tapis"); } while (i !== depart && ++k < 500);
    assert.equal(i, depart);
    const c = genererArene(n, 3, { lieu: "casino" });
    assert.ok(c.portes.length >= 1);
    for (const [a, b] of c.portes) { assert.notEqual(a, b); assert.equal(sortiePorte(c, a), b); assert.equal(sortiePorte(c, b), a); }
    assert.equal([...c.sol].filter((v) => v === SOL.TELE).length, 2 * c.portes.length);
    assert.ok([...genererArene(n, 3, { lieu: "falaises" }).sol].filter((v) => v === SOL.BOUE).length >= 6);
  }
});

/* ================= la digue ================= */
test("digue : la rafale est annoncée 2 s avant, pousse les bombes de 3 cases au plus et s'arrête aux obstacles", () => {
  const s = partie(["############", "#0.........#", "#..........#", "#..........#", "############"], 1, "digue");
  s.vent.t = 2.5; s.vent.dir = DROITE;
  const a = bombe(s, 2, 2), b = bombe(s, 9, 3), c = bombe(s, 6, 3); s.cases[3 * s.W + 8] = BLOC;
  assert.deepEqual(ouExplosera(s, a)[0], [5, 2], "prévision : la bombe sera poussée");
  const ev = jouer(s, secondes(2.5) + 1), iA = ev.findIndex((e) => e.type === "ventAnnonce"), iR = ev.findIndex((e) => e.type === "rafale");
  assert.ok(iA >= 0 && iR > iA && ev[iR].dir === DROITE);
  jouer(s, secondes(1));
  assert.deepEqual([a.x, a.y], [5, 2], "trois cases"); assert.deepEqual([b.x, c.x], [10, 7], "arrêt au mur et au bloc");
  assert.ok(!a.glisse && a.px === undefined && a.reste === undefined, "au repos, sans reste de glissade");
  assert.equal(s.joueurs[0].x, 1.5, "les joueurs ne sont pas poussés");
  assert.ok(s.vent.t > R.VENT_ENTRE[0] - 2 && s.vent.dir >= 1 && s.vent.dir <= 4, "la suivante est déjà tirée");
});

test("digue : deux bombes en file ne se rentrent pas dedans", () => {
  const s = partie(["############", "#0.........#", "#..........#", "############"], 1, "digue");
  s.vent.t = 0.01; s.vent.dir = DROITE; const a = bombe(s, 8, 2), b = bombe(s, 6, 2);
  jouer(s, secondes(1.5));
  assert.notEqual(a.x, b.x); assert.equal(a.x, 10); assert.equal(s.bombeEn.size, 2);
});

/* ================= le marché ================= */
test("marché : le tapis emporte un joueur immobile, aide dans son sens, freine à contresens, laisse traverser", () => {
  const g = ["############", "#0>>>>>>>>>#", "#..........#", "############"];
  const x = (dir, depart = 3.5) => { const s = partie(g, 1, "marche"); s.joueurs[0].x = depart; jouer(s, secondes(1), () => ({ j0: { dir } })); return s.joueurs[0].x - depart; };
  assert.ok(Math.abs(x(0) - R.TAPIS_VITESSE) < 0.05, "immobile : " + x(0));
  assert.ok(Math.abs(x(DROITE) - R.TAPIS_VITESSE - R.VITESSE_BASE) < 0.1, "dans le sens : " + x(DROITE));
  assert.ok(Math.abs(x(GAUCHE, 8.5) + R.VITESSE_BASE - R.TAPIS_VITESSE) < 0.1, "à contresens : " + x(GAUCHE, 8.5));
  const s = partie(g, 1, "marche"); s.joueurs[0].x = 3.5; jouer(s, 12, () => ({ j0: { dir: BAS } }));
  assert.equal(s.joueurs[0].x, 3.5, "traverser ne dévie pas"); assert.ok(s.joueurs[0].y > 2);
});

test("marché : une bombe suit le tapis, tourne au coin, et la prévision tombe juste", () => {
  const s = partie(["#########", "#0......#", "#..>>v..#", "#..^#v..#", "#..^<<..#", "#.......#", "#########"], 1, "marche");
  const b = bombe(s, 3, 2, 0, 2.5), prevu = ouExplosera(s, b).map(String);
  const ex = jouer(s, secondes(2.6)).find((e) => e.type === "explosion");
  assert.ok(ex && ex.x === 5 && ex.y >= 3, `explosion en ${ex.x},${ex.y}`);
  assert.ok(prevu.includes(ex.x + "," + ex.y), prevu.join(" / "));
  // bloquée par un joueur : elle attend derrière lui, sans événement d'arrêt à répétition
  const t = partie(["########", "#.>>>>.#", "#0.....#", "########"], 1, "marche"), c = bombe(t, 2, 1); t.cases[1 * t.W + 5] = BLOC;
  const ev = jouer(t, secondes(4));
  assert.equal(c.x, 4); assert.ok(!ev.some((e) => e.type === "arret"));
});

test("marché : le pied pousse une bombe posée sur un tapis", () => {
  const s = partie(["##########", "#0.......#", "#.<<<<<..#", "#........#", "##########"], 1, "marche");
  const p = s.joueurs[0]; p.pouvoirs.pied = true; p.x = 4.5; p.y = 1.5; const b = bombe(s, 4, 2); b.portee = 1;
  const ev = jouer(s, 2, () => ({ j0: { dir: BAS } }));
  assert.ok(ev.some((e) => e.type === "pousse")); jouer(s, secondes(0.5)); assert.equal(b.y, 3);
});

/* ================= les Vaches Noires ================= */
test("falaises : la boue ralentit", () => {
  const s = partie(["##########", "#0~~~~~~~#", "##########"], 1, "falaises"); s.prochain = 99; s.joueurs[0].x = 2.5;
  jouer(s, secondes(1), () => ({ j0: { dir: DROITE } }));
  assert.ok(Math.abs(s.joueurs[0].x - 2.5 - R.VITESSE_BASE * R.BOUE_FACTEUR) < 0.05);
});

test("falaises : l'éboulis est annoncé, élimine qui reste dessous et laisse un rocher destructible, sans enfermer personne", () => {
  const g = ["#########", "#0......#", "#.......#", "#.......#", "#......1#", "#########"];
  const s = partie(g, 2, "falaises"); s.prochain = 0.01;
  const a = jouer(s, 2).filter((e) => e.type === "alerteEboulis");
  assert.ok(a.length >= 1 && a.length <= 3);
  for (const e of s.eboulis) { assert.ok(e.t > R.EBOULIS_ANNONCE - 0.1); assert.equal(s.cases[e.y * s.W + e.x], VIDE); }
  s.eboulis = [{ x: 1, y: 1, t: 0.5, duree: 1 }, { x: 4, y: 3, t: 0.5, duree: 1 }];
  const ev = jouer(s, secondes(0.6));
  assert.ok(ev.some((e) => e.type === "mort" && e.qui === 0 && e.chute && e.par === -1));
  assert.deepEqual(ev.find((e) => e.type === "eboulis" && e.x === 4), { type: "eboulis", x: 4, y: 3, bloc: true });
  assert.equal(s.cases[3 * s.W + 4], BLOC); assert.equal(s.cases[1 * s.W + 1], BLOC);
  // cul-de-sac : le rocher qui boucherait la seule sortie s'effrite
  const t = partie(["#####", "#0..#", "#####"], 1, "falaises"); t.prochain = 99; t.eboulis = [{ x: 2, y: 1, t: 0.01, duree: 1 }];
  assert.equal(jouer(t, 2).find((e) => e.type === "eboulis").bloc, false); assert.equal(t.cases[1 * t.W + 2], VIDE);
});

/* ================= le casino ================= */
test("casino : une porte mène à sa jumelle, sans aller-retour, et se referme quand l'autre tombe", () => {
  const s = partie(["###########", "#0.T.....1#", "#.........#", "#.....T...#", "###########"], 2, "casino"), p = s.joueurs[0];
  const ev = jouer(s, secondes(0.7), () => ({ j0: { dir: DROITE } }));
  assert.deepEqual(ev.filter((e) => e.type === "teleporte"), [{ type: "teleporte", qui: 0, x0: 3, y0: 1, x: 6, y: 3 }], "une seule fois");
  assert.ok(p.x > 6.4 && p.y === 3.5, "il ressort et continue sur sa lancée : " + p.x);
  jouer(s, secondes(0.6), () => ({ j0: { dir: GAUCHE } }));
  assert.equal(p.y, 1.5, "il repasse dans l'autre sens après avoir quitté la porte");
  const t = partie(["##########", "#T.0....T#", "##########"], 1, "casino"); t.duree = 100; t.chrono = 100 * (1 - R.MORT_SUBITE);
  const ev2 = jouer(t, secondes(40)); assert.ok(ev2.some((e) => e.type === "porteFermee")); assert.equal(t.portes.length, 0);
});

/* ================= la place de l'église ================= */
test("église : la cloche annoncée fait tomber des dragées qui deviennent des bonus", () => {
  const s = partie(["###########", "#0.......1#", "#.........#", "#.........#", "###########"], 2, "eglise"); s.cloche.t = R.CLOCHE_ANNONCE + 0.1;
  const ev = jouer(s, secondes(R.CLOCHE_ANNONCE + 0.15));
  assert.ok(ev.findIndex((e) => e.type === "clocheAnnonce") < ev.findIndex((e) => e.type === "cloche"));
  assert.equal(s.dragees.length, R.DRAGEES(2));
  const cibles = s.dragees.map((d) => d.y * s.W + d.x), ev2 = jouer(s, secondes(R.DRAGEE_CHUTE * 1.35));
  assert.equal(ev2.filter((e) => e.type === "dragee").length, cibles.length);
  for (const i of cibles) assert.ok(s.bonus[i] >= 0 || ev2.some((e) => e.type === "bonus"));
});

test("bouclier : il absorbe une explosion, laisse un court répit, puis plus rien", () => {
  const s = partie(["#######", "#0...1#", "#######"], 2, "eglise"), p = s.joueurs[0]; s.cloche.t = 99;
  s.bonus[1 * s.W + 2] = BOUCLIER; jouer(s, secondes(0.4), () => ({ j0: { dir: DROITE } }));
  assert.ok(p.pouvoirs.bouclier);
  bruler(s, Math.floor(p.x), 1, 1); const ev = jouer(s, 2);
  assert.ok(ev.some((e) => e.type === "bouclier" && e.qui === 0) && p.vivant && !p.pouvoirs.bouclier && p.invincible > 1);
  jouer(s, secondes(R.BOUCLIER_REPIT + 0.1)); bruler(s, Math.floor(p.x), 1, 1); jouer(s, 1); assert.ok(!p.vivant);
});

/* ================= équipes ================= */
test("équipes : la flamme et la bombe d'un équipier sont sans danger, les siennes et celles des autres non", () => {
  const s = partie(["#########", "#0.1.2.3#", "#.......#", "#########"], 4, "plage", { mode: "equipes", equipes: [0, 0, 1, 1] }), [a, b] = s.joueurs;
  bruler(s, 1, 1, 1); jouer(s, 1); assert.ok(a.vivant, "flamme alliée");
  bombe(s, 2, 1, 1); jouer(s, secondes(0.5), () => ({ j0: { dir: DROITE } })); assert.ok(a.x > 3, "on enjambe la bombe d'un équipier");
  bruler(s, 4, 1, 0); s.flammeAvant[1 * s.W + 4] = 2; b.x = 4.5; jouer(s, 1);
  assert.ok(!b.vivant && b.mortPar === 2, "la flamme ennemie recouverte par une alliée blesse toujours");
  assert.equal(s.joueurs[2].tues, 1); bruler(s, Math.floor(a.x), 1, 0); jouer(s, 1); assert.ok(!a.vivant, "sa propre flamme");
  const fin = jouer(s, secondes(R.FIN_APRES_DERNIER + 0.1)).find((e) => e.type === "fin");
  assert.equal(fin.equipe, 1); assert.equal(s.joueurs[fin.gagnant].equipe, 1);
  assert.deepEqual(classementEquipes(s).map((e) => [e.equipe, e.rang]), [[1, 1], [0, 2]]);
  assert.deepEqual(pointsManche(s), [R.POINTS_EQUIPE[1], R.POINTS_EQUIPE[1], R.POINTS_EQUIPE[0] + 1, R.POINTS_EQUIPE[0]]);
});

test("équipes : les équipiers partent du même côté", () => {
  const a = genererArene(8, 5), d = departsParEquipe(a.departs, [0, 1, 0, 1, 0, 1, 0, 1], a.W, a.H);
  assert.equal(new Set(d.map(String)).size, 8);
  const moy = (e) => d.filter((_, i) => i % 2 === e).reduce((t, [x]) => t + x, 0) / 4;
  assert.ok(moy(0) + 6 < moy(1), `${moy(0)} / ${moy(1)}`);
});

/* ================= couronne ================= */
test("couronne : on la ramasse, on règne, on la vole au contact, elle tombe avec son roi", () => {
  const s = partie(["###########", "#0.......1#", "#.........#", "#.......2.#", "###########"], 3, "plage", { mode: "couronne" }), [a, b, c] = s.joueurs;
  assert.deepEqual([s.couronne.x, s.couronne.y, s.couronne.porteur], [5, 2, -1]);
  a.x = 5.5; a.y = 2.5; const ev = jouer(s, secondes(1)); assert.ok(ev.some((e) => e.type === "couronne" && e.qui === 0 && e.vole === undefined));
  assert.ok(Math.abs(a.regne - 1) < 0.1);
  b.x = 5.9; b.y = 2.5; assert.ok(!jouer(s, 5).some((e) => e.type === "couronne"), "à l'abri juste après la prise");
  const vol = jouer(s, secondes(R.COURONNE_ABRI)).find((e) => e.type === "couronne"); assert.deepEqual([vol.qui, vol.vole], [1, 0]);
  a.x = 1.5; bruler(s, Math.floor(b.x), 2, 2); const m = jouer(s, 2);
  assert.ok(m.some((e) => e.type === "couronneTombe" && e.de === 1)); assert.equal(s.couronne.porteur, -1); assert.equal(c.tues, 1, "détrôner compte");
  assert.ok(!m.some((e) => e.type === "crabe") && b.retour > 0);
  assert.ok(jouer(s, secondes(R.COURONNE_RETOUR + 0.1)).some((e) => e.type === "retour" && e.qui === 1)); assert.ok(b.vivant && b.invincible > 0);
  c.regne = R.COURONNE_CIBLE; const fin = jouer(s, secondes(R.FIN_APRES_DERNIER + 0.1)).find((e) => e.type === "fin");
  assert.equal(fin.gagnant, 2); assert.equal(classement(s)[0].i, 2); assert.equal(pointsManche(s)[2], R.POINTS_PLACE[0] + 1);
});

test("couronne : le roi est ralenti, un absent ne la garde pas, un nouveau venu entre toujours en jeu", () => {
  const s = partie(["###############", "#0...........1#", "###############"], 2, "plage", { mode: "couronne" }), a = s.joueurs[0];
  a.x = s.couronne.x + 0.5; a.vitesse = 7; jouer(s, 1); const x = a.x; jouer(s, secondes(0.5), () => ({ j0: { dir: GAUCHE } }));
  assert.ok(Math.abs(x - a.x - R.COURONNE_VITESSE * 0.5) < 0.1);
  a.absent = true; jouer(s, secondes(R.ABSENCE_CRABE + 0.2)); assert.ok(!a.vivant && !a.crabe && s.couronne.porteur < 0);
  a.absent = false; jouer(s, secondes(1)); assert.ok(a.vivant, "sa manette revient, il aussi");
  const t = creerPartie([{ id: "a" }, { id: "b" }], 3, { mode: "couronne" }); t.phase = "jeu"; t.chrono = 5; ajouterJoueur(t, { id: "c" }); assert.ok(t.joueurs[2].vivant);
});

/* ================= déterminisme et bots ================= */
test("déterminisme : même graine, même partie, dans chaque lieu et chaque mode", () => {
  for (const { id: lieu } of LIEUX) for (const mode of ["solo", "equipes", "couronne"]) {
    const run = () => {
      const s = creerPartie(Array.from({ length: 6 }, (_, i) => ({ id: "j" + i, equipe: i % 3 })), 41, { lieu, mode }), mem = s.joueurs.map((_, i) => creerBot(1, i));
      for (let t = 0; t < secondes(25) && s.phase !== "fin"; t++) { const e = {}; s.joueurs.forEach((p, i) => (e[p.id] = penserBot(s, p, mem[i]))); step(s, e); }
      return empreinte(s);
    };
    assert.equal(run(), run(), lieu + " " + mode);
  }
});

test("bots : dans chaque lieu, presque aucun ne se fait sauter tout seul ni surprendre par le décor", () => {
  for (const { id: lieu } of LIEUX) {
    let joueurs = 0, seuls = 0, decor = 0, nulles = 0, poses = 0;
    for (let k = 0; k < 4; k++) { const r = jouerManche({ n: 6, lieu, mode: "solo", graine: 900 + k, niveau: 1 }); joueurs += 6; seuls += r.seuls; decor += r.decor; nulles += r.nulle; poses += r.ev.pose; }
    assert.ok(seuls / joueurs <= 0.09, `${lieu} : ${seuls} bots sur ${joueurs} se sont fait sauter seuls`);
    assert.ok(decor / joueurs <= 0.09, `${lieu} : ${decor} écrasés`); assert.ok(nulles <= 1, lieu + " manches nulles"); assert.ok(poses > 70, lieu + " : ils jouent vraiment");
  }
});

test("bots : ils utilisent les portes, courent après les dragées et se disputent la couronne", () => {
  const c = jouerManche({ n: 6, lieu: "casino", mode: "solo", graine: 5, niveau: 1 }); assert.ok(c.ev.teleporte >= 3, "portes : " + c.ev.teleporte);
  const e = jouerManche({ n: 6, lieu: "eglise", mode: "solo", graine: 5, niveau: 1 }); assert.ok(e.ev.cloche >= 2 && e.ev.bonus >= 8);
  const k = jouerManche({ n: 6, lieu: "plage", mode: "couronne", graine: 5, niveau: 1 }); assert.ok(k.ev.couronne >= 3, "changements de roi : " + k.ev.couronne);
});

/* ================= relecture ================= */
test("fin du chrono en équipes et en couronne : une petite différence suffit à désigner un vainqueur", () => {
  const s = partie(["#######", "#0...1#", "#######"], 2, "plage", { mode: "equipes", equipes: [0, 1] });
  s.joueurs[1].blocs = 3; assert.deepEqual(classementEquipes(s).map((e) => [e.equipe, e.rang]), [[1, 1], [0, 2]]);
  s.joueurs[0].bonusPris.push(0); s.chrono = 0.01; assert.equal(jouer(s, 1).find((e) => e.type === "fin").equipe, 0, "les bonus comptent avant les blocs");
  const t = partie(["#######", "#0...1#", "#######"], 2, "plage", { mode: "couronne" });
  t.joueurs[0].regne = 12.2; t.joueurs[1].regne = 12.7; t.chrono = 0.01; assert.equal(jouer(t, 1).find((e) => e.type === "fin").gagnant, 1);
});

test("éboulis : un rocher n'ensevelit jamais la couronne tombée par terre", () => {
  const s = partie(["#######", "#0...1#", "#.....#", "#.....#", "#######"], 2, "falaises", { mode: "couronne" }), { x, y } = s.couronne;
  s.eboulis.push({ x, y, t: 0.01, duree: 1 }); const e = jouer(s, 2).find((v) => v.type === "eboulis");
  assert.ok(e && !e.bloc); assert.equal(s.cases[y * s.W + x], VIDE);
});

test("bots : ils ne restent pas plantés sur place", () => {
  let pas = 0, fige = 0;
  for (const [lieu, mode] of [["plage", "equipes"], ["digue", "equipes"], ["eglise", "solo"], ["falaises", "couronne"]]) {
    const s = creerPartie(Array.from({ length: 8 }, (_, i) => ({ id: "b" + i, equipe: i % 2 })), 3, { lieu, mode }), mem = s.joueurs.map((_, i) => creerBot(2, 300 + i)), ici = s.joueurs.map(() => [-1, 0]);
    while (s.phase !== "fin") {
      const e = {}; s.joueurs.forEach((p, i) => (e[p.id] = penserBot(s, p, mem[i]))); step(s, e); if (s.phase !== "jeu") continue;
      s.joueurs.forEach((p, i) => { if (!p.vivant) return; pas++; const c = Math.floor(p.y) * s.W + Math.floor(p.x); if (c !== ici[i][0]) ici[i] = [c, 0]; else if (++ici[i][1] > secondes(3)) fige++; });
    }
  }
  assert.ok(fige / pas < 0.01, `${(100 * fige / pas).toFixed(1)} % du temps sans changer de case`);
});
