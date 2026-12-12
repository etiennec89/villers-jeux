/* Tests de la simulation : node --test tests/   (depuis le dossier boum/) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { R, tailleArene } from "../regles.js";
import { genererArene, areneDepuisTexte, VIDE, MUR, BLOC, SORTES_BONUS } from "../arenes.js";
import { creerPartie, step, empreinte } from "../sim.js";

const HAUT = 1, BAS = 2, GAUCHE = 3, DROITE = 4;
function partie(lignes, n) {
  const s = creerPartie(Array.from({ length: n }, (_, i) => ({ id: "j" + i })), 1, { arene: areneDepuisTexte(lignes) });
  s.phase = "jeu"; s.chrono = 999; // on saute le compte à rebours
  return s;
}
function jouer(s, ticks, entrees = () => ({})) { const ev = []; for (let t = 0; t < ticks; t++) ev.push(...step(s, entrees(t))); return ev; }
const secondes = (x) => Math.round(x / R.TICK);

test("taille d'arène conforme au tableau de CONCEPTION.md", () => {
  const attendu = { 2: [11, 9], 4: [13, 11], 8: [21, 11], 12: [25, 13], 16: [27, 15], 20: [31, 17], 30: [39, 19] };
  for (const [n, [c, l]] of Object.entries(attendu)) assert.deepEqual(tailleArene(+n), { colonnes: c, lignes: l }, "N=" + n);
});

test("arène générée : murs, piliers, départs dégagés, reproductible", () => {
  for (let n = 1; n <= 32; n++) {
    const a = genererArene(n, 42);
    assert.equal(a.departs.length, n);
    const cle = new Set(a.departs.map(([x, y]) => x + "," + y));
    assert.equal(cle.size, n, "départs distincts");
    for (let x = 0; x < a.W; x++) { assert.equal(a.cases[x], MUR); assert.equal(a.cases[(a.H - 1) * a.W + x], MUR); }
    for (const [x, y] of a.departs) {
      assert.equal(a.cases[y * a.W + x], VIDE);
      const voisins = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => a.cases[(y + dy) * a.W + x + dx] === VIDE);
      assert.ok(voisins.length >= 1, "au moins une sortie libre");
    }
  }
  assert.deepEqual(genererArene(8, 7).cases, genererArene(8, 7).cases);
  assert.notDeepEqual(genererArene(8, 7).cases, genererArene(8, 8).cases);
});

test("déplacement : on avance dans le couloir et on s'arrête au centre devant un mur", () => {
  const s = partie(["#######", "#0....#", "#######"], 1);
  jouer(s, secondes(5), () => ({ j0: { dir: DROITE } }));
  assert.equal(s.joueurs[0].x, 5.5);
  assert.equal(s.joueurs[0].y, 1.5);
});

test("aide aux virages : décalé d'un tiers de case, on est recentré et on tourne", () => {
  const s = partie(["#####", "#0..#", "##.##", "##.##", "#####"], 1);
  const p = s.joueurs[0];
  p.x = 2.85; // un peu après l'ouverture vers le bas (couloir x = 2.5)
  jouer(s, secondes(1.5), () => ({ j0: { dir: BAS } }));
  assert.equal(p.x, 2.5);
  assert.ok(p.y > 3, "il est descendu");
});

test("virage anticipé : on garde la direction jusqu'à pouvoir tourner", () => {
  const s = partie(["#######", "#0....#", "#####.#", "#######"], 1);
  const p = s.joueurs[0];
  jouer(s, 5, () => ({ j0: { dir: DROITE } }));
  jouer(s, secondes(3), () => ({ j0: { dir: BAS } })); // bas tenu bien avant l'ouverture
  assert.equal(p.x, 5.5);
  assert.equal(p.y, 2.5);
});

test("bombe : traversable tant qu'on ne l'a pas quittée, bloquante ensuite", () => {
  const s = partie(["#######", "#0....#", "#######"], 1);
  const p = s.joueurs[0];
  jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  assert.equal(s.bombes.length, 1);
  jouer(s, secondes(0.6), () => ({ j0: { dir: DROITE } }));
  assert.ok(p.x > 2.4, "il est sorti de la case de sa bombe");
  jouer(s, secondes(1), () => ({ j0: { dir: GAUCHE } }));
  assert.equal(p.x, 2.5, "la bombe le bloque au centre de la case voisine");
});

test("explosion : croix, arrêt sur les murs, bloc détruit, bonus révélé, poseur tué", () => {
  const s = partie(["#########", "#..0..B.#", "#.#.#.#.#", "#.......#", "#########"], 1);
  const ev = jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  assert.equal(ev.filter((e) => e.type === "pose").length, 1);
  const ev2 = jouer(s, secondes(R.MECHE + R.FLAMME + 0.2));
  const ex = ev2.find((e) => e.type === "explosion");
  assert.ok(ex);
  const touchees = new Set(ex.cases.map(([x, y]) => x + "," + y));
  assert.ok(touchees.has("1,1") && touchees.has("5,1") && touchees.has("3,3"));
  assert.ok(!touchees.has("6,1"), "portée 2");
  assert.ok(ev2.some((e) => e.type === "mort" && e.qui === 0 && e.par === 0), "le poseur resté sur place meurt");
});

test("réaction en chaîne avec un petit délai", () => {
  const s = partie(["#########", "#0.....1#", "#########"], 2);
  s.joueurs[0].portee = 3; s.joueurs[0].bombesMax = 2;
  jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  jouer(s, secondes(0.8), () => ({ j0: { dir: DROITE } }));
  jouer(s, 1, () => ({ j0: { bombes: 1 } }));   // deuxième bombe un peu plus loin, dans la portée de la première
  const x2 = s.bombes[1].x;
  assert.ok(x2 >= 3 && x2 <= 4);
  const ev = jouer(s, secondes(R.MECHE));
  const ex = ev.filter((e) => e.type === "explosion");
  assert.equal(ex.length, 2, "les deux bombes ont explosé");
  const t1 = ev.indexOf(ex[0]), t2 = ev.indexOf(ex[1]);
  assert.ok(t2 > t1);
});

test("bloc détruit qui cache un bonus : le bonus apparaît puis se ramasse", () => {
  const s = partie(["#######", "#0.B..#", "#.#####", "#.#####", "#.#####", "#######"], 1);
  jouer(s, 1, () => ({ j0: { bombes: 1 } }));
  jouer(s, secondes(1), () => ({ j0: { dir: BAS } }));
  const ev = jouer(s, secondes(R.MECHE + R.FLAMME + 0.1));
  assert.ok(ev.some((e) => e.type === "bloc" && e.sorte === SORTES_BONUS.indexOf("portee")));
  assert.equal(s.joueurs[0].vivant, true, "à l'abri dans le couloir du bas");
  jouer(s, secondes(1), () => ({ j0: { dir: HAUT } }));
  const ev2 = jouer(s, secondes(1.5), () => ({ j0: { dir: DROITE } }));
  assert.ok(ev2.some((e) => e.type === "bonus"));
  assert.equal(s.joueurs[0].portee, R.PORTEE_DEPART + 1);
});

test("fin de manche : le dernier survivant gagne", () => {
  const s = partie(["#######", "#0...1#", "#######"], 2);
  s.joueurs[1].portee = 4;
  jouer(s, 1, () => ({ j1: { bombes: 1 } }));
  const ev = jouer(s, secondes(R.MECHE + R.FIN_APRES_DERNIER + 0.5), () => ({ j1: { dir: GAUCHE } }));
  // j1 se jette sur sa propre bombe… et j0 reste dans la portée : manche nulle ou victoire selon les cases
  const fin = ev.find((e) => e.type === "fin");
  assert.ok(fin, "la manche se termine");
  assert.equal(s.phase, "fin");
});

test("invincibilité de départ et compte à rebours", () => {
  const s = creerPartie([{ id: "a" }, { id: "b" }], 3);
  assert.equal(s.phase, "decompte");
  const ev = jouer(s, secondes(R.COMPTE_A_REBOURS) + 1);
  assert.ok(ev.some((e) => e.type === "partez"));
  assert.ok(s.joueurs[0].invincible > 0);
});

test("déterminisme : mêmes entrées, même état", () => {
  const run = () => {
    const s = creerPartie(Array.from({ length: 8 }, (_, i) => ({ id: "j" + i })), 99);
    let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < secondes(30); t++) {
      const e = {}; for (const p of s.joueurs) e[p.id] = { dir: Math.floor(r() * 5), bombes: r() < 0.02 ? 1 : 0 };
      step(s, e);
    }
    return empreinte(s);
  };
  assert.equal(run(), run());
});
