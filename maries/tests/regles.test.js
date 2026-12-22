// node --test maries/tests/regles.test.js
import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../regles.js"; import { QUESTIONS } from "../questions.js";
const simple = (t) => t.replace(/\u00a0/g, " ");
const nom = (c) => ({ a: "Zelda", b: "Marius", i1: "Ubald", i2: "Prune", i3: "Oscar" }[c] || c);
const suite = () => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const partie = (o = {}) => R.creerPartie({ joueurs: ["a", "b", "i1", "i2", "i3"], duo: ["a", "b"], n: 9, couple: true, hasard: suite(), ...o });
const forcer = (P, id, sujet) => { P.questions[P.i] = { ...QUESTIONS.find((q) => q.id === id), sujet }; };

test("120 questions, toutes différentes, courtes et bien formées", () => {
  assert.equal(QUESTIONS.length, 120); assert.equal(new Set(QUESTIONS.map((q) => q.texte)).size, 120); assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 120);
  for (const q of QUESTIONS) { assert.ok(q.texte.length <= 72, q.texte); assert.ok(!/['?]|\.$/.test(q.texte), "apostrophe droite ou ponctuation : " + q.texte); if (q.genre === "choix") { assert.equal(new Set(q.choix).size, 4); q.choix.forEach((c) => assert.ok(c.length <= 32 && !/'/.test(c), c)); assert.match(q.texte, /\{s\}/); } if (q.genre === "deux") assert.doesNotMatch(q.texte, /\{/); }
  for (const g of ["deux", "choix", "libre"]) assert.ok(QUESTIONS.filter((q) => q.genre === g && !q.couple).length >= 15);
});
test("élision des prénoms", () => {
  assert.equal(R.remplir("le mot que {s} dit à la mère de {a}", { s: "Alix", a: "Zelda" }), "le mot qu’Alix dit à la mère de Zelda"); assert.equal(R.remplir("la saison de {s}", { s: "Émile" }), "la saison d’Émile");
  assert.equal(R.remplir("la glace de {s}", { s: "Yann" }), "la glace de Yann"); assert.equal(R.remplir("la glace de {s}", { s: "Yves" }), "la glace d’Yves"); assert.equal(R.remplir("{a} et {b}", { a: "{b}{x}", b: "Prune" }), "{b}{x} et Prune", "un prénom piégé reste tel quel");
  const P = partie(); forcer(P, "cd1", "b"); assert.equal(simple(R.phrase(P, R.question(P), nom)), "Le petit déjeuner parfait de Marius ?"); forcer(P, "dd1"); assert.equal(simple(R.phrase(P, R.question(P), nom)), "Qui de vous deux chante le plus fort sous la douche ?");
});
test("tirage : variété, sujets alternés, finale « qui de vous deux », rien pour couple entre amis, déjà vues à la fin", () => {
  for (const n of [6, 9, 12]) { const P = partie({ n }); assert.equal(P.questions.length, n); assert.equal(new Set([...P.questions, ...P.reserve].map((q) => q.id)).size, n + 6); assert.equal(P.questions[n - 1].genre, "deux"); assert.ok(P.questions.some((q) => q.genre === "libre")); const s = P.questions.filter((q) => q.sujet).map((q) => q.sujet); assert.ok(Math.abs(s.filter((x) => x === "a").length - s.filter((x) => x === "b").length) <= 1); }
  assert.ok(partie({ couple: false, n: 12 }).questions.every((q) => !q.couple));
  const P = partie(), vus = P.questions.map((q) => q.id), Q = partie({ vus }); assert.ok(Q.questions.every((q) => !vus.includes(q.id)));
});
test("qui de vous deux : accord, points, série", () => {
  const P = partie(); forcer(P, "dd1"); assert.equal(R.repondre(P, "i1", "a"), false); assert.equal(R.repondre(P, "a", "i1"), false); assert.equal(R.parier(P, "a", { accord: true }), false);
  assert.ok(R.repondre(P, "a", "b")); assert.ok(R.repondre(P, "b", "b")); assert.ok(R.parier(P, "i1", { accord: true })); assert.equal(R.aFini(P, "i1"), false); assert.ok(R.parier(P, "i1", { rep: "b" })); assert.ok(R.aFini(P, "i1")); R.parier(P, "i2", { accord: false, rep: "b" });
  const r = R.reveler(P); assert.equal(r.accord, true); assert.deepEqual([r.gains.i1, r.gains.i2, r.gains.i3], [150, 50, 0]); assert.equal(P.stats.i1.seul, 1); assert.equal(R.complicite(P), 100);
  R.suivante(P); assert.deepEqual([P.reponses, P.paris, P.resultat], [{}, {}, null]); forcer(P, "dd2"); R.repondre(P, "a", "a"); R.repondre(P, "b", "b"); R.parier(P, "i1", { accord: false, rep: "a" });
  const r2 = R.reveler(P); assert.equal(r2.accord, false); assert.equal(r2.verite, null); assert.equal(r2.gains.i1, 125); assert.equal(R.complicite(P), 50); assert.equal(simple(R.souvenir(P, P.bilan[1], nom)), "tout le monde veut le titre : qui perd ses clés le plus souvent ?");
});
test("choix : la vérité est la réponse de la vedette concernée ; dernière question double", () => {
  const P = partie({ n: 6 }); P.i = 5; forcer(P, "cd13", "b"); assert.equal(R.repondre(P, "a", 4), false); R.repondre(P, "a", 0); R.repondre(P, "b", 1); R.parier(P, "i1", { accord: false, rep: 1 }); R.parier(P, "i2", { accord: true, rep: 0 });
  const r = R.reveler(P); assert.equal(r.verite, 1); assert.equal(r.gains.i1, 400); assert.equal(r.gains.i2, 0); assert.equal(simple(R.souvenir(P, P.bilan[0], nom)), "la saison préférée de Marius, c’est « l’été », et Zelda l’apprend ce soir.");
});
test("réponse libre : mot pour mot, jury, égalité pour le duo", () => {
  assert.equal(R.plat("La tarte aux pommes !"), R.plat("tarte pomme")); assert.notEqual(R.plat("Rome"), R.plat("Lyon")); assert.equal(R.plat("Le"), "le"); assert.equal(R.plat("🙂"), "🙂");
  const P = partie(); forcer(P, "ld7", "a"); assert.equal(R.repondre(P, "a", "   "), false); R.repondre(P, "a", "Les crêpes"); R.repondre(P, "b", "crepe"); assert.equal(R.besoinJury(P), false); assert.equal(R.reveler(P).accord, true); R.suivante(P);
  forcer(P, "ld7", "a"); R.repondre(P, "a", "Glace"); R.repondre(P, "b", "Un sorbet"); assert.ok(R.besoinJury(P)); R.parier(P, "i1", { accord: true, rep: "x" }); assert.ok(R.aFini(P, "i1")); assert.equal(R.juger(P, "a", true), false); R.juger(P, "i1", true); R.juger(P, "i2", false);
  const r = R.reveler(P); assert.equal(r.accord, true); assert.deepEqual(r.jury, { oui: 1, non: 1 }); assert.deepEqual([r.gains.i1, r.gains.i2], [150, 0]); assert.match(simple(R.souvenir(P, P.bilan.at(-1), nom)), /« Glace », alias « Un sorbet » : le public a tranché\.$/); assert.doesNotMatch(R.souvenir(P, P.bilan[0], nom), /alias/);
  R.suivante(P); forcer(P, "ld7", "a"); R.repondre(P, "a", "Glace"); R.repondre(P, "b", "Tarte"); assert.equal(R.reveler(P).accord, false, "personne n’a jugé : pas d’accord");
});
test("vedette absente : question blanche", () => { const P = partie(); forcer(P, "dd1"); R.repondre(P, "a", "a"); R.parier(P, "i1", { accord: true, rep: "a" }); const r = R.reveler(P); assert.equal(r.complet, false); assert.deepEqual(r.absents, ["b"]); assert.equal(P.scores.i1, 0); assert.equal(P.manques, 1); assert.equal(R.complicite(P), null); assert.ok(R.verdict(P).titre); });
test("partie entière au hasard : album lisible, titres distincts, classement sans les vedettes", () => {
  for (let k = 1; k < 40; k++) {
    let x = k * 7919; const h = () => (x = (x * 16807) % 2147483647) / 2147483647, inv = Array.from({ length: 2 + (k % 21) }, (_, i) => "i" + i), P = R.creerPartie({ joueurs: ["a", ...inv, "b"], duo: ["a", "b"], n: [6, 9, 12][k % 3], couple: k % 2, hasard: h });
    for (;;) { const q = R.question(P), rep = () => (q.genre === "deux" ? P.duo[h() < 0.5 ? 0 : 1] : q.genre === "choix" ? Math.floor(h() * 4) : ["Rome", "Lyon"][h() < 0.5 ? 0 : 1]); P.duo.forEach((c) => assert.ok(R.repondre(P, c, rep()))); inv.forEach((c) => { R.parier(P, c, { accord: h() < 0.5, rep: rep() }); if (R.besoinJury(P)) R.juger(P, c, h() < 0.5); }); R.reveler(P); if (R.derniere(P)) break; R.suivante(P); }
    const A = R.album(P, nom); assert.equal(A.length, 6); A.forEach((s) => assert.doesNotMatch(s.texte, /undefined|\{|null/)); const T = R.titres(P); assert.equal(new Set(Object.values(T)).size, inv.length); assert.ok(!T.a && !R.classement(P).includes("b")); const c = R.complicite(P); assert.ok(c >= 0 && c <= 100);
  }
});
test("livre d’or : texte nettoyé, une seule version par personne, duo au hasard", () => {
  const P = partie(); assert.equal(R.ecrireMot(P, "i1", " \n "), false); assert.equal(R.ecrireMot(P, "zz", "coucou"), false); R.ecrireMot(P, "i1", "Vive\nle  duo\u202e !"); assert.equal(P.mots.i1, "Vive le duo !"); R.ecrireMot(P, "i1", "é".repeat(300)); assert.equal(P.mots.i1.length, 140);
  assert.equal(R.nettoyer("z" + "\u0301\u0302\u0303".repeat(20) + "o", 40).match(/\p{M}/gu).length <= 2, true, "accents empilés"); assert.equal(R.nettoyer("\u200c\u2060\ufeff", 40), ""); assert.equal(R.nettoyer("Bravo ❤️ 1️⃣ 👩‍🍳 é", 40), "Bravo ❤️ 1️⃣ 👩‍🍳 é");
  const d = R.duoAuHasard(["a", "b", "i1"]); assert.equal(new Set(d).size, 2); assert.deepEqual(JSON.parse(JSON.stringify(P)), P);
});
