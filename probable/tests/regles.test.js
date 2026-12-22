// node --test probable/tests/        (sans navigateur ; prénoms inventés)
import { test } from "node:test"; import assert from "node:assert/strict";
import * as R from "../regles.js"; import { QUESTIONS, POUR_LES_MARIES, DUEL_DES_MARIES, THEMES } from "../questions.js";
const suite = (g = 7) => () => (g = (g * 16807) % 2147483647) / 2147483647; // hasard rejouable
const G = ["a", "b", "c", "d", "e"], partie = (o = {}, n = 6, g = G) => R.creerPartie(g, n, { duels: "jamais", hasard: suite(), ...o });
const votes = (P, l) => Object.entries(l).forEach(([c, p]) => assert.ok(R.voter(P, c, p)));

test("150 questions, 30 par thème, sans doublon", () => {
  assert.equal(QUESTIONS.length, 150); for (const c of ["soiree", "vacances", "quotidien", "absurde", "mariage"]) { assert.ok(THEMES[c]); assert.equal(QUESTIONS.filter((q) => q.cat === c).length, 30); }
  const tout = [...QUESTIONS, ...POUR_LES_MARIES, ...DUEL_DES_MARIES], plat = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (const k of ["id", "texte", "titre"]) assert.equal(new Set(tout.map((q) => plat(q[k]))).size, tout.length, k);
  // deux questions trop proches : plus de la moitié des mots importants en commun
  const mots = QUESTIONS.map((q) => new Set(plat(q.texte).split(" ").filter((m) => m.length > 4)));
  for (let i = 0; i < mots.length; i++) for (let j = 0; j < i; j++) { const n = [...mots[i]].filter((m) => mots[j].has(m)).length; assert.ok(n < 3, QUESTIONS[i].texte + " / " + QUESTIONS[j].texte); }
});
test("chaque question commence par un infinitif, sans ponctuation finale, et tient à l'écran", () => {
  for (const q of [...QUESTIONS, ...POUR_LES_MARIES, ...DUEL_DES_MARIES]) {
    assert.match(q.texte, /^(se |s’|ne |y |en )?\p{Ll}+(er|ir|re|oir)\b/u, q.texte); assert.doesNotMatch(q.texte, /[?.!']$|'/, q.texte);
    assert.ok(q.texte.length <= 80, q.texte); assert.ok(q.titre.length <= 40, q.titre); assert.match(q.titre, /^\p{Lu}/u);
  }
});
test("élision", () => {
  assert.equal(R.de("arriver"), "d’arriver"); assert.equal(R.de("être"), "d’être"); assert.equal(R.de("hypnotiser"), "d’hypnotiser"); assert.equal(R.de("hésiter"), "d’hésiter"); assert.equal(R.de("hurler"), "de hurler"); assert.equal(R.de("danser"), "de danser");
  assert.equal(R.de("halluciner"), "d’halluciner"); assert.equal(R.de("haleter"), "de haleter"); assert.equal(R.de("haranguer la mer"), "de haranguer la mer"); assert.equal(R.de("y aller à pied"), "d’y aller à pied"); assert.equal(R.de("yodler"), "de yodler");
  assert.equal(R.phrase({ texte: "danser", duel: null }), "Qui est le plus susceptible de danser ?"); assert.match(R.phrase({ texte: "oublier", duel: ["a", "b"] }), /^Qui des deux est le plus susceptible d’oublier/);
});
test("idées des joueurs : formes acceptées, longueur, vide, doublons, limite", () => {
  for (const t of ["Perdre son vélo ?", "de perdre son vélo", "Qui est le plus susceptible de perdre son vélo ?", "qui est la plus susceptible de  perdre   son vélo…"]) assert.equal(R.nettoyerIdee(t), "perdre son vélo");
  assert.equal(R.nettoyerIdee("d'oublier l'heure"), "oublier l’heure"); assert.equal(R.nettoyerIdee("<b>rire</b>"), "<b>rire</b>"); assert.equal(R.nettoyerIdee("  ?? "), ""); assert.equal(R.nettoyerIdee(null), ""); assert.ok(Array.from(R.nettoyerIdee("é".repeat(400))).length <= R.MAX_IDEE); assert.equal(R.nettoyerIdee("ri" + "\u0336".repeat(30) + "re"), "ri\u0336\u0336re");
  const P = partie(); assert.equal(R.proposer(P, "a", "perdre son vélo"), "ok"); assert.equal(R.proposer(P, "b", "Perdre son velo !"), "deja"); assert.equal(R.proposer(P, "b", P.manches[2].texte), "deja"); assert.equal(R.proposer(P, "z", "marcher dehors"), "vide");
  for (let i = 1; i < R.MAX_IDEES; i++) assert.equal(R.proposer(P, "a", "idée numéro " + i), "ok"); assert.equal(R.proposer(P, "a", "encore une autre"), "trop");
});
test("une idée passe à la question suivante, sans allonger la partie, chacun son tour", () => {
  const P = partie({}, 5); R.ouvrirManche(P); R.proposer(P, "a", "manger la dune"); R.proposer(P, "a", "peindre la mer"); R.proposer(P, "b", "chasser le brouillard");
  R.suivante(P); assert.equal(R.ouvrirManche(P).texte, "manger la dune"); assert.equal(R.question(P).cat, "maison"); assert.equal(R.ouvrirManche(P).texte, "manger la dune"); // reprise de la télé : la même
  R.suivante(P); assert.equal(R.ouvrirManche(P).texte, "chasser le brouillard"); R.suivante(P); assert.equal(R.ouvrirManche(P).texte, "peindre la mer"); assert.equal(P.manches.length, 5);
  assert.equal(new Set(P.manches.map((m) => m.titre)).size, 5);
});
test("idées restantes : gardées pour la partie suivante, seulement si leur auteur joue", () => {
  const P = partie(); R.proposer(P, "a", "peindre la mer"); R.proposer(P, "b", "chasser le brouillard"); const Q = partie({}, 6, ["a", "c", "d"]); R.reporterIdees(Q, P.idees); assert.deepEqual(Q.idees, [{ par: "a", texte: "peindre la mer" }]); assert.equal(R.ouvrirManche(Q).texte, "peindre la mer"); R.reporterIdees(Q, undefined);
});
test("reprise : un joueur retiré de la salle n'est plus proposé, ni attendu, ni en duel", () => {
  let P = partie(); votes(P, { a: "e", b: "c", e: "a" }); R.parier(P, "e", 1); R.garderJoueurs(P, ["a", "b", "c", "d"]); assert.deepEqual(P.votes, { b: "c" }); assert.deepEqual(P.paris, {}); assert.deepEqual(R.candidats(P), ["a", "b", "c", "d"]); assert.equal(R.classement(P).length, 4); assert.equal(Object.keys(R.titres(P)).length, 4);
  P = partie({ duels: "toujours" }); const [x, y] = R.question(P).duel; votes(P, { [x]: y }); R.garderJoueurs(P, G.filter((c) => c !== x)); assert.equal(R.question(P).duel, null); assert.deepEqual(P.votes, {}); assert.ok(P.manches.every((m) => !m.duel || !m.duel.includes(x)));
  P = partie(); votes(P, { a: "e", b: "e", c: "e" }); R.depouiller(P); R.garderJoueurs(P, ["a", "b", "c", "d"]); assert.equal(P.resultat, null); assert.equal(P.scores.a, 150);
  P = partie(); votes(P, { a: "b", b: "b" }); R.depouiller(P); R.garderJoueurs(P, ["a", "b", "c", "d"]); assert.ok(P.resultat);
});
test("tirage : thème respecté, questions nouvelles d'abord, aucune répétition", () => {
  const vus = QUESTIONS.filter((q) => q.cat === "soiree").slice(0, 25).map((q) => q.id), P = partie({ theme: "soiree", vus }, 5);
  assert.ok(P.manches.every((m) => m.cat === "soiree" && !vus.includes(m.id))); const Q = partie({ theme: "tout" }, 20); assert.equal(new Set([...Q.manches, ...Q.reserve].map((m) => m.id)).size, 28); assert.equal(new Set(Q.manches.slice(0, 5).map((m) => m.cat)).size, 5);
  assert.equal(partie({ theme: "mariage" }, 20).manches.length, 20);
});
test("duels : un sur trois, chacun passe avant de repasser", () => {
  const P = partie({ duels: "parfois" }, 9); assert.deepEqual(P.manches.map((m) => !!m.duel), [0, 0, 1, 0, 0, 1, 0, 0, 1].map(Boolean));
  const Q = partie({ duels: "toujours" }, 10), n = {}; Q.manches.forEach((m) => { assert.notEqual(m.duel[0], m.duel[1]); m.duel.forEach((c) => { n[c] = (n[c] || 0) + 1; }); }); assert.deepEqual(Object.values(n), [4, 4, 4, 4, 4]);
});
test("clins d'œil : seulement si les prénoms sont connus", () => {
  const sans = partie({ duels: "parfois" }, 9); assert.ok(sans.manches.every((m) => !/^(couple|maries)/.test(m.id)));
  const P = partie({ duels: "parfois", couple: "Zelda et Marius", maries: ["b", "d"] }, 9); assert.ok(P.manches.some((m) => m.texte.includes("Zelda et Marius"))); assert.ok(!P.manches[0].texte.includes("Zelda"));
  const d = P.manches.find((m) => m.maries); assert.deepEqual(d.duel, ["b", "d"]); assert.ok(!partie({ duels: "parfois", couple: "Zelda et Marius", maries: ["b", "zz"] }, 9).manches.some((m) => m.maries)); assert.ok(!P.manches.some((m) => m.texte.includes("{")));
});
test("votes et paris refusés s'ils sont impossibles", () => {
  const P = partie(); assert.equal(R.voter(P, "z", "a"), false); assert.equal(R.voter(P, "a", "z"), false); assert.equal(R.voter(P, "a", "constructor"), false); assert.equal(R.parier(P, "a", 6), false); assert.equal(R.parier(P, "a", 1.5), false); assert.equal(R.parier(P, "a", "2"), false);
  assert.ok(R.voter(P, "a", "a")); assert.equal(R.aFini(P, "a"), false); assert.ok(R.parier(P, "a", 0)); assert.ok(R.aFini(P, "a"));
  const D = partie({ duels: "toujours" }), [x, y] = R.question(D).duel, autre = G.find((c) => c !== x && c !== y); assert.equal(R.voter(D, x, autre), false); assert.ok(R.voter(D, x, x)); assert.equal(R.parier(D, x, 1), false); assert.ok(R.aFini(D, x));
});
test("points : majorité, pari, égalité, unanimité, une voix chacun, personne", () => {
  let P = partie(); votes(P, { a: "b", b: "b", c: "b", d: "a", e: "a" }); R.parier(P, "b", 3); R.parier(P, "a", 1); let r = R.depouiller(P, suite());
  assert.deepEqual(r.tops, ["b"]); assert.deepEqual(r.gains, { a: 100, b: 150, c: 100, d: 0, e: 0 }); assert.deepEqual(P.scores, r.gains); assert.equal(P.stats.b.elus[0].voix, 3); assert.equal(r.ordre.length, 5); assert.equal(r.ordre[4].pour, "b");
  P = partie(); votes(P, { a: "b", b: "a", c: "b", d: "a" }); r = R.depouiller(P); assert.deepEqual(r.tops.sort(), ["a", "b"]); assert.equal(r.gains.a, 50); assert.equal(r.gains.e, 0); assert.equal(P.stats.a.elus.length, 0);
  P = partie(); votes(P, { a: "c", b: "c", c: "c", d: "c", e: "c" }); r = R.depouiller(P); assert.ok(r.unanime); assert.equal(r.gains.d, 150);
  P = partie(); votes(P, { a: "b", b: "c", c: "d" }); r = R.depouiller(P); assert.deepEqual(r.tops, []); assert.equal(r.gains.a, 0);
  P = partie(); R.parier(P, "a", 0); r = R.depouiller(P); assert.equal(r.total, 0); assert.equal(r.gains.a, 0); assert.deepEqual(r.ordre, []);
});
test("grande salle : à une voix près, un petit gain", () => {
  const g = Array.from({ length: 20 }, (_, i) => "j" + i), P = partie({}, 5, g); g.forEach((c) => R.voter(P, c, "j3")); R.parier(P, "j3", 19); R.parier(P, "j4", 1); R.parier(P, "j5", 2); const r = R.depouiller(P); assert.equal(r.gains.j3, 175); assert.equal(r.gains.j4, 175); assert.equal(r.gains.j5, 150); assert.equal(r.ordre.length, 20);
});
test("passer une question la remplace et vide les votes", () => { const P = partie(), t = R.question(P).texte; R.voter(P, "a", "b"); assert.ok(R.passer(P)); assert.notEqual(R.question(P).texte, t); assert.deepEqual(P.votes, {}); while (R.passer(P)); assert.equal(R.passer(P), false); });
test("des parties entières au hasard : un titre différent pour chacun, rien ne fuit en secret, objet JSON", () => {
  for (let t = 1; t <= 60; t++) {
    const h = suite(t * 31), g = Array.from({ length: 3 + (t % 18) }, (_, i) => "j" + i); let P = R.creerPartie(g, 10, { duels: ["jamais", "parfois", "toujours"][t % 3], theme: "tout", hasard: h });
    do { R.ouvrirManche(P); if (h() < 0.3) R.proposer(P, g[0], "inventer le numéro " + t + " " + P.i); for (const c of g) { const l = R.candidats(P); if (h() < 0.9) R.voter(P, c, l[Math.floor(h() * h() * l.length)]); R.parier(P, c, Math.floor(h() * 4)); } R.depouiller(P, h); P = JSON.parse(JSON.stringify(P)); } while (R.suivante(P));
    for (const secret of [true, false]) { const T = R.titres(P, { secret }); assert.equal(Object.keys(T).length, g.length); assert.equal(new Set(Object.values(T).map((x) => x.titre)).size, g.length); if (secret) assert.ok(!Object.values(T).some((x) => /Fan-club|Candidature/.test(x.titre))); }
    const l = R.classement(P); assert.ok(P.scores[l[0]] >= P.scores[l.at(-1)]); assert.equal(R.rang(P, l[0]), 1);
  }
});
