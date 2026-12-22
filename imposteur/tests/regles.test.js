// node --test imposteur/tests/regles.test.js
import test from "node:test"; import assert from "node:assert/strict";
import { PAIRES, THEMES, memeMot, contient, nu } from "../mots.js";
import * as R from "../regles.js";
/* hasard reproductible */
const graine = (g) => () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; };
const gens = (n) => Array.from({ length: n }, (_, i) => "j" + i);
/* joue une partie entière avec des joueurs automatiques ; voir(E) est appelé à chaque état */
function jouer(n, options, g, voir = () => {}) {
  const a = graine(g), E = R.creerPartie(gens(n), options); let pas = 0;
  while (E.phase !== "fin") {
    assert.ok(++pas < 2000, "la partie se termine"); voir(E); const M = E.M, autre = (c) => { const l = E.joueurs.filter((x) => x !== c); return l[Math.floor(a() * l.length)]; };
    for (const c of E.joueurs) {
      if (a() < 0.1) continue; // celui-là ne répond pas : le minuteur fera le reste
      if (E.phase === "donne") R.message(E, c, { t: "vu" });
      if (E.phase === "parole") { if (E.options.indices === "ecrit") R.message(E, c, { t: "indice", n: M.indices[c].length, texte: "indice " + E.manche }); R.message(E, c, { t: "mimique", pour: R.parleur(E), v: a() < 0.5 ? "colle" : "louche" }); }
      if (E.phase === "debat") { R.message(E, c, { t: "accuse", pour: autre(c) }); R.message(E, c, { t: "pret", p: "debat" }); }
      if (E.phase === "vote") R.message(E, c, { t: "vote", n: E.n, pour: R.melanger(E.joueurs.filter((x) => x !== c), a).slice(0, M.nb) });
      if (E.phase === "departage") R.message(E, c, { t: "vote", n: E.n, pour: [M.candidats.filter((x) => x !== c)[0]] });
      if (E.phase === "rattrapage") { R.message(E, c, { t: "texte", texte: a() < 0.5 ? M.mot : "aucune idée" }); R.message(E, c, { t: "choix", choix: autre(c) }); }
      voir(E);
    }
    R.suite(E, a);
  }
  voir(E); return E;
}

test("200 paires au moins, sans doublon, courtes, et distinguables", () => {
  assert.ok(PAIRES.length >= 200, String(PAIRES.length)); assert.ok(THEMES.length >= 7);
  const mots = PAIRES.flatMap((p) => [p.a, p.b]), vus = new Set();
  for (const m of mots) { assert.ok(m && m.length <= 24, m); assert.ok(!vus.has(nu(m)), "en double : " + m); vus.add(nu(m)); }
  for (const p of PAIRES) { assert.ok(!memeMot(p.a, p.b), p.a + " ~ " + p.b); assert.ok(memeMot(p.a, p.a) && memeMot("les " + p.b.toUpperCase(), p.b), p.b); }
});
test("le mot deviné : articles, accents, pluriels et petites fautes pardonnés", () => {
  for (const [t, m] of [["la mouete", "Mouette"], ["MOUETTES", "Mouette"], ["une huitre", "Huître"], ["oeufs brouilles", "Œufs brouillés"], ["feu dartifice", "Feu d'artifice"], ["un croisant", "Croissant"]]) assert.ok(memeMot(t, m), t);
  for (const [t, m] of [["", "Mouette"], ["goéland", "Mouette"], ["thym", "Thé"], ["lune", "Dune"], ["le", "Lac"]]) assert.ok(!memeMot(t, m), t);
  assert.ok(contient("un beau château", "Château de sable") && contient("tartes", "Tarte aux pommes") && contient("mouettes", "Mouette")); assert.ok(!contient("ça vole", "Mouette") && !contient("de la mer", "Salle de sport"));
});
test("les intrus restent minoritaires", () => { for (let n = 3; n <= 16; n++) assert.ok(R.nbIntrus(n) >= 1 && R.nbIntrus(n) * 3 <= n, n + " joueurs"); });

/* ================= LE SECRET ================= */
const AVANT = ["donne", "parole", "debat", "vote", "departage", "projecteur", "rattrapage"];
test("avant la vérité, la télé ne sait ni mot ni rôle, et chaque téléphone ne reçoit que son mot", () => {
  let etats = 0;
  for (const intrus of ["surprise", "voisin", "mouette"]) for (const indices of ["voix", "ecrit"]) for (let n = 3; n <= 16; n++) jouer(n, { intrus, indices, manches: 2 }, n * 7 + 1, (E) => {
    const M = E.M; if (!M || !AVANT.includes(E.phase)) return; etats++;
    const essais = M.essais; if (Object.values(essais).includes(M.mot)) { const t = JSON.stringify(R.publique(E)); assert.ok(!t.includes(M.mot), "un mot deviné reste secret jusqu'à la vérité"); }
    const p = JSON.stringify(R.publique(E)); assert.ok(!p.includes(JSON.stringify(M.mot).slice(1, -1)) && !p.includes(M.voisin), "mot sur la télé en phase " + E.phase);
    for (const r of ["bande", "imposteur", "mouette"]) if (!["projecteur", "rattrapage"].includes(E.phase)) assert.ok(!p.includes(r), "rôle sur la télé en phase " + E.phase);
    for (const c of E.joueurs) {
      const v = R.vuePour(E, c, 0), t = JSON.stringify(v), sien = M.roles[c] === "bande" ? M.mot : M.roles[c] === "imposteur" ? M.voisin : null;
      for (const mot of [M.mot, M.voisin]) if (mot !== sien && !(E.phase === "rattrapage" && M.essais[c] === mot)) assert.ok(!t.includes(mot), E.phase + " : mot d'un autre envoyé à " + c + " (" + M.roles[c] + ")");
      if (["donne", "parole", "debat", "vote", "departage"].includes(E.phase)) assert.equal(v.mot, sien);
    }
  });
  assert.ok(etats > 5000, String(etats));
});
test("l'imposteur ne reçoit rien qui le distingue de la bande", () => {
  const E = R.creerPartie(gens(8), { intrus: "voisin" }), a = graine(4); R.suite(E, a);
  const forme = (c) => { const v = R.vuePour(E, c, 0); delete v.dansCombien; delete v.aToi; delete v.cles; delete v.fini; delete v.mimique; v.mot = typeof v.mot; return JSON.stringify(v); };
  while (["donne", "parole", "debat", "vote"].includes(E.phase)) { assert.equal(new Set(E.joueurs.map(forme)).size, 1, E.phase); R.suite(E, a); }
});
test("ce que la télé garde en mémoire ne contient pas la manche en cours", () => jouer(6, { manches: 2 }, 5, (E) => { if (E.M && AVANT.includes(E.phase)) { const t = JSON.stringify(R.memoire(E)); assert.ok(!t.includes(E.M.mot) && !t.includes(E.M.voisin) && !/imposteur|mouette/.test(t)); assert.equal(R.memoire(E).manche, E.manche - 1); assert.deepEqual(R.memoire(E).utilises, E.utilises.slice(0, -1)); } }));
test("un indice écrit ne peut pas contenir son mot ; écrire celui des autres n'apprend rien", () => {
  const E = R.creerPartie(gens(5), { indices: "ecrit", intrus: "voisin" }), a = graine(9); R.suite(E, a, { id: "x", a: "Mouette", b: "Goéland", theme: "mer" });
  const M = E.M, imp = E.joueurs.find((c) => M.roles[c] === "imposteur"), bon = E.joueurs.find((c) => M.roles[c] === "bande");
  assert.equal(R.message(E, bon, { t: "indice", n: 0, texte: "des " + M.mot }), "contient"); assert.equal(R.message(E, imp, { t: "indice", n: 0, texte: M.voisin }), "contient");
  assert.equal(R.message(E, imp, { t: "indice", n: 0, texte: M.mot }), true); assert.equal(R.message(E, bon, { t: "indice", n: 0, texte: "x".repeat(80) }), true); assert.equal(M.brouillons[bon].length, R.MAX_INDICE);
  assert.ok(!JSON.stringify(R.publique(E)).includes(M.mot), "un brouillon ne s'affiche pas");
});

/* ================= ORDRE ET ROLES ================= */
test("la Mouette n'ouvre jamais, et l'ouverture tourne", () => {
  for (const n of [3, 5, 8, 16]) for (let g = 1; g < 30; g++) { const E = jouer(n, { intrus: "mouette", manches: n }, g, (E) => { if (E.M) assert.notEqual(E.M.roles[E.M.ordre[0]], "mouette"); }); const d = E.joueurs.map((c) => E.stats[c].debuts); assert.ok(Math.max(...d) <= 5, n + " joueurs : " + d); }
});
test("voir passer le tour de celui qui n'a jamais ouvert ne le dénonce pas comme Mouette", () => {
  const l = gens(4), stats = Object.fromEntries(l.map((c) => [c, { debuts: 1, rangs: 0 }])); stats.j0.debuts = 0; const roles = { j0: "bande", j1: "bande", j2: "bande", j3: "imposteur" }, a = graine(5);
  let lui = 0; for (let i = 0; i < 1000; i++) if (R.ordreDeParole(l, roles, stats, a)[0] === "j0") lui++; assert.ok(lui > 650 && lui < 900, "le plus souvent lui, mais pas toujours : " + lui);
  roles.j0 = "mouette"; for (let i = 0; i < 200; i++) assert.notEqual(R.ordreDeParole(l, roles, stats, a)[0], "j0");
});
test("les rôles tournent, et chaque manche a le bon nombre d'intrus", () => {
  const E = jouer(8, { manches: 40 }, 3, (E) => { if (E.M) assert.equal(Object.values(E.M.roles).filter((r) => r !== "bande").length, 2); });
  const l = E.joueurs.map((c) => E.stats[c].intrus); assert.ok(Math.min(...l) >= 5 && Math.max(...l) <= 15, String(l)); assert.equal(new Set(E.utilises).size, 40);
});
test("surprise avec plusieurs intrus : il y a toujours au moins un imposteur", () => { for (let g = 1; g < 60; g++) { const E = R.creerPartie(gens(6 + (g % 11)), {}); R.suite(E, graine(g)); assert.ok(Object.values(E.M.roles).includes("imposteur")); } });
test("jouer plus de manches qu'il n'y a de paires ne bloque pas", () => { const E = R.creerPartie(gens(3), {}, { manche: 1, utilises: PAIRES.map((p) => p.id) }); R.suite(E, graine(1)); assert.equal(E.phase, "donne"); });

/* ================= VOTE ET POINTS ================= */
/* pose une situation connue : a b c d e, un intrus */
function table(role = "imposteur", n = 5) { const E = R.creerPartie(gens(n), {}); R.suite(E, graine(2), { id: "x", a: "Phare", b: "Lampadaire", theme: "mer" }); E.joueurs.forEach((c, i) => { E.M.roles[c] = i ? "bande" : role; }); while (E.phase !== "vote") R.suite(E, graine(2)); return E; }
const voter = (E, o) => { for (const c in o) assert.equal(R.message(E, c, { t: "vote", n: E.n, pour: [].concat(o[c]) }), true, c); };
const finir = (E) => { while (E.phase !== "verite") R.suite(E, graine(2)); };
test("dépouillement : les plus cités, et les ex æquo à départager", () => {
  assert.deepEqual(R.depouiller({ a: ["x"], b: ["x"], c: ["y"] }, 1).elus, ["x"]); assert.deepEqual(R.depouiller({}, 1).elus, []);
  const d = R.depouiller({ a: ["x", "y"], b: ["x", "z"] }, 2); assert.deepEqual([d.elus, d.exaequo, d.reste], [["x"], ["y", "z"], 1]);
});
test("intrus démasqué : points à ceux qui l'ont vu, coup de filet, et rattrapage", () => {
  const E = table(); voter(E, { j0: "j1", j1: "j0", j2: "j0", j3: "j0", j4: "j1" }); R.suite(E); assert.equal(E.phase, "projecteur"); assert.equal(R.publique(E).projecteur.role, null); R.suite(E); assert.equal(R.publique(E).projecteur.role, "imposteur"); R.suite(E);
  assert.equal(E.phase, "rattrapage"); assert.equal(R.vuePour(E, "j0").type, "texte"); assert.equal(R.vuePour(E, "j1").type, "bravo"); R.message(E, "j0", { t: "texte", texte: "le " + E.M.mot }); R.message(E, "j1", { t: "choix", choix: "j4" }); R.message(E, "j2", { t: "choix", choix: "j4" });
  R.suite(E); assert.equal(E.phase, "verite"); assert.deepEqual(E.points, { j0: 2, j1: 3, j2: 3, j3: 3, j4: 2 });
});
test("intrus passé entre les gouttes : la Mouette gagne un point de plus", () => {
  for (const [r, pts] of [["imposteur", 3], ["mouette", 4]]) { const E = table(r); voter(E, { j0: "j1", j2: "j1", j3: "j1", j4: "j0" }); finir(E); assert.deepEqual(E.points, { j0: pts, j1: 0, j2: 0, j3: 0, j4: 2 }); assert.equal(E.stats.j1.soupcons, 1); }
});
test("égalité : départage, puis le doute profite aux suspects", () => {
  const E = table(); voter(E, { j0: "j1", j1: "j0", j2: "j0", j3: "j1" }); R.suite(E); assert.equal(E.phase, "departage"); assert.equal(R.message(E, "j2", { t: "vote", n: E.n, pour: ["j3"] }), false, "seulement un ex æquo");
  assert.ok(!R.vuePour(E, "j0").cles.includes("j0")); voter(E, { j2: "j0", j3: "j1" }); R.suite(E); assert.deepEqual(E.M.suspects, []); assert.equal(R.publique(E).projecteur.cle, null); R.suite(E); assert.equal(E.phase, "verite"); assert.equal(E.points.j0, 3);
});
test("personne ne vote : la partie continue", () => { const E = table(); R.suite(E); assert.equal(E.phase, "projecteur"); R.suite(E); assert.equal(E.phase, "verite"); });
test("votes refusés : soi-même, un inconnu, trop de noms, en retard", () => { const E = table("imposteur", 8), n = E.n; for (const pour of [["j1", "j2", "j3"], ["j1"], ["j1", "j1"], ["j0", "j1"], ["zz", "j1"], "j1", null]) assert.equal(R.message(E, "j0", { t: "vote", n, pour }), false); assert.equal(R.message(E, "j0", { t: "vote", n: n - 1, pour: ["j1", "j2"] }), false); assert.equal(R.message(E, "j0", { t: "vote", n, pour: ["j1", "j2"] }), true); });
test("un téléphone absent ne bloque personne", () => { const E = table(); voter(E, { j0: "j1", j1: "j0", j2: "j0", j3: "j0" }); assert.equal(R.complet(E), false); assert.equal(R.complet(E, (c) => c !== "j4"), true); assert.equal(R.complet(E, () => false), false); });
test("des messages farfelus ne cassent rien", () => { const a = graine(8); jouer(7, { indices: "ecrit", manches: 2 }, 8, (E) => { for (const m of [null, 3, [], {}, { t: "vote" }, { t: "accuse", pour: {} }, { t: "indice", n: 0, texte: { x: 1 } }, { t: "texte", texte: 7 }, { t: "choix", choix: "__proto__" }, { t: "pret", p: "??" }, { t: "mimique", pour: "constructor", v: "colle" }]) if (a() < 0.3) R.message(E, "j1", m); assert.equal(R.message(E, "intrus", { t: "vu" }), false); }); });
test("classement trié, une note pour chacun, durée raisonnable", () => {
  const E = jouer(8, { manches: 3 }, 12), c = R.classement(E); assert.equal(c.length, 8); assert.ok(c.every((x, i) => x.note && (!i || x.points <= c[i - 1].points)));
  for (const n of [3, 8, 16]) { let s = 0, avant = null; jouer(n, { manches: 3 }, 6, (E) => { if (E.n !== avant) { avant = E.n; s += R.duree(E); } }); assert.ok(s / 60 < 30, n + " joueurs : " + Math.round(s / 60) + " min au plus long"); }
});

/* ================= RELECTURE ================= */
test("textes hostiles : sens retourné, invisibles, accents empilés, emoji coupé", () => {
  assert.equal(R.propre("  a\n\tb\u202Ec\u0000\u200B ", 24), "a bc"); assert.equal(R.propre("\u200B\u2060\uFEFF", 24), ""); assert.equal(R.propre(null, 9), "");
  assert.equal(R.propre("🦀".repeat(40), 24), "🦀".repeat(24)); assert.ok(R.propre("e" + "\u0301".repeat(50), 60).length <= 3); assert.equal(R.propre("a\ud83e", 9), "a"); assert.equal(R.propre("<b>Été</b>", 24), "<b>Été</b>");
  const E = R.creerPartie(gens(3), { indices: "ecrit" }); R.suite(E, graine(3)); assert.equal(R.message(E, "j0", { t: "indice", n: 0, texte: "\u200B\u202E" }), false, "un indice invisible n'est pas un indice");
});
test("un orateur sans réseau ne fait pas patienter tout son tour ; présent, on l'attend", () => {
  for (const [indices, ms] of [["voix", 8000], ["ecrit", 4000]]) {
    const E = R.creerPartie(gens(5), { indices }); R.suite(E, graine(2)); R.suite(E, graine(2)); const q = R.parleur(E); assert.equal(E.phase, "parole");
    assert.equal(R.patience(E), null); assert.equal(R.patience(E, (c) => c !== q, 0), ms); assert.equal(R.patience(E, (c) => c !== q, 60000), 900); assert.equal(R.patience(E, () => false), null, "tout le monde coupé : le minuteur suffit"); assert.equal(R.patience(E, (c) => c === q), null);
  }
  const E = table(); assert.equal(R.patience(E), null); voter(E, { j0: "j1", j1: "j0", j2: "j0", j3: "j0", j4: "j0" }); assert.equal(R.patience(E), 800);
});
test("une nouvelle partie évite les mots déjà joués dans la soirée", () => {
  const libres = PAIRES.slice(0, 5).map((p) => p.id), deja = PAIRES.slice(5).map((p) => p.id);
  for (let g = 1; g < 40; g++) { const E = R.creerPartie(gens(4), {}, { utilises: deja }); assert.equal(E.phase, "regles"); R.suite(E, graine(g)); assert.ok(libres.includes(E.utilises.at(-1))); }
});
test("l'imposteur démasqué revoit son mot, jamais celui de la bande", () => { const E = table(); voter(E, { j1: "j0", j2: "j0" }); while (E.phase !== "rattrapage") R.suite(E); const v = R.vuePour(E, "j0"); assert.equal(v.mot, E.M.voisin); assert.ok(!v.texte.includes(E.M.voisin) && !JSON.stringify(v).includes(E.M.mot), "son mot reste sous la carte masquée"); });
