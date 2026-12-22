// node --test ceremonie/tests/regles.test.js        prénoms et date inventés ; le .env n'est jamais lu
import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../regles.js";
const AMIS = Object.fromEntries(["zoe", "marius", "ada", "leon", "iris"].map((id) => [id, { id, nom: id[0].toUpperCase() + id.slice(1) }]));
const M = { actif: true, prenoms: ["Zélie", "Marius"], ids: ["zoe", "marius"] };

test("la cérémonie dure entre 2 et 3 minutes, et chaque phrase a le temps d'être lue", () => {
  const d = R.dureeTotale(); assert.ok(d >= 120 && d <= 180, d + " s");
  for (const c of R.CHAPITRES) c.dire.forEach((x, i) => { const fin = c.dire[i + 1] ? c.dire[i + 1].t : c.duree, dispo = fin - x.t; assert.ok(dispo >= Math.max(1.6, x.texte.length / 19), `${c.id} : ${dispo} s pour « ${x.texte} »`); });
});
test("ordre du déroulé : rien ne manque", () => { assert.deepEqual(R.CHAPITRES.map((c) => c.id), ["cloches", "portes", "entree", "accueil", "lecture", "consentements", "alliances", "benediction", "signature", "sortie", "volee", "photo"]); });
test("aucune formule de la liturgie officielle", () => {
  const t = R.CHAPITRES.flatMap((c) => c.dire.map((x) => x.texte)).join(" ").toLowerCase();
  for (const f of ["reçois cette alliance", "signe de mon amour", "tous les jours de ma vie", "tous les jours de notre vie", "je te reçois", "ce que dieu a uni", "pour le meilleur", "l’amour prend patience", "je vous déclare", "mari et femme"]) assert.ok(!t.includes(f), f);
});
test("avancer, pause, passer, revenir, fin", () => {
  const D = R.creerDeroule(); assert.equal(R.avancer(D, 5), 0); assert.equal(D.i, 0); assert.equal(R.avancer(D, 7), 1); assert.equal(R.chapitre(D).id, "portes"); assert.ok(Math.abs(D.t - 1) < 1e-9);
  D.pause = true; assert.equal(R.avancer(D, 100), 0); D.pause = false; assert.equal(R.avancer(D, NaN), 0); assert.equal(R.avancer(D, -4), 0);
  assert.ok(R.passer(D)); assert.equal(D.t, 0); D.t = 5; R.revenir(D); assert.equal(R.chapitre(D).id, "entree"); assert.equal(D.t, 0); R.revenir(D); assert.equal(R.chapitre(D).id, "portes");
  assert.equal(R.avancer(D, 1000), 10); assert.ok(D.fin); assert.equal(R.avancer(D, 1), 0); assert.equal(R.passer(D), false); assert.ok(Math.abs(R.progression(D) - 1) < 1e-9);
  assert.equal(R.creerDeroule(99).i, 11); assert.equal(R.creerDeroule(-3).i, 0);
});
test("réplique du moment", () => { const D = R.creerDeroule(R.numero("lecture")); assert.equal(R.replique(D), null); D.t = 8; assert.equal(R.replique(D).n, 1); assert.equal(R.replique(D).qui, "L"); D.t = 11; assert.equal(R.replique(D).qui, "bebe"); });
test("noms : ceux du .env seulement pour son couple, sinon les amis, sinon « les mariés »", () => {
  assert.equal(R.nomsDuCouple(["zoe", "marius"], AMIS, M).couple, "Zélie et Marius"); assert.equal(R.nomsDuCouple(["ada", "leon"], AMIS, M).couple, "Ada et Leon"); assert.equal(R.nomsDuCouple(["zoe", "marius"], AMIS, { actif: false }).couple, "Zoe et Marius");
  assert.equal(R.nomsDuCouple([null, null], AMIS, null).couple, "les mariés"); assert.equal(R.remplir("la joie de {A} et de {B} !", { A: "Ada", B: "Leon" }), "la joie d’Ada et de Leon\u00a0!");
  for (const c of R.CHAPITRES) for (const x of c.dire) assert.ok(!/[{}]/.test(R.remplir(x.texte, R.nomsDuCouple(["ada", "leon"], AMIS, null))));
});
test("couple proposé d'office seulement par le .env", () => {
  assert.deepEqual(R.couplePropose(M, AMIS), ["zoe", "marius"]); assert.deepEqual(R.couplePropose({ actif: false, ids: ["zoe", "marius"] }, AMIS), [null, null]); assert.deepEqual(R.couplePropose({ ...M, ids: ["zoe", "inconnu"] }, AMIS), [null, null]); assert.deepEqual(R.couplePropose(undefined, AMIS), [null, null]);
  let c = R.choisir([null, null], "ada"); c = R.choisir(c, "leon"); assert.ok(R.coupleValable(c, AMIS)); c = R.choisir(c, "iris"); assert.deepEqual(c, ["ada", "iris"]); c = R.choisir(c, "ada"); assert.deepEqual(c, [null, "iris"]); assert.ok(!R.coupleValable(c, AMIS)); assert.ok(!R.coupleValable(["ada", "ada"], AMIS)); assert.ok(!R.coupleValable(["cesar", "ada"], { ...AMIS, cesar: { id: "cesar" } })); // un bébé reste sur les bancs
});
test("places : une seule par personne, jamais deux sur la même chaise", () => {
  const p = {}; assert.ok(R.prendrePlace(p, "j1", 4)); assert.ok(!R.prendrePlace(p, "j2", 4)); assert.ok(R.prendrePlace(p, "j1", 9)); assert.deepEqual(p, { 9: "j1" }); assert.ok(R.prendrePlace(p, "j2", 4));
  for (const n of [-1, 1.5, "3", null, R.PLACES_TEL, NaN]) assert.ok(!R.prendrePlace(p, "j3", n)); assert.equal(R.placeDe(p, "j2"), 4); R.quitterPlace(p, "j2"); assert.equal(R.placeDe(p, "j2"), null);
});
test("asseoir : chacun à sa place, les mariés ailleurs, personne en double", () => {
  const p = { 9: "j1", 0: "j3" }, r = R.asseoir(p, [{ cle: "j1", char: "ada" }, { cle: "j2", char: null }, { cle: "j3", char: "zoe" }], Object.keys(AMIS), ["zoe", "marius"], 4);
  assert.equal(r[9].char, "ada"); const l = Object.values(r); assert.equal(l.length, 4); assert.ok(!l.some((x) => ["zoe", "marius"].includes(x.char))); assert.equal(new Set(l.map((x) => x.char)).size, 4); assert.ok(l.some((x) => x.cle === "j2"));
  const foule = R.asseoir({}, Array.from({ length: 60 }, (_, i) => ({ cle: "x" + i, char: null })), [], [null, null], 60); assert.equal(Object.keys(foule).length, R.PLACES_TEL); assert.equal(new Set(R.ORDRE).size, R.PLACES_TEL);
});
test("livre d'or : texte nettoyé, limité, effaçable", () => {
  assert.equal(R.nettoyerMot("  Vive \n\n les\u202e mariés\u0007 ! "), "Vive les mariés !"); assert.equal(Array.from(R.nettoyerMot("💐".repeat(300))).length, R.MAX_MOT); assert.equal(R.nettoyerMot(null), ""); assert.equal(R.nettoyerMot("<b>gras</b>"), "<b>gras</b>"); // gardé tel quel, affiché en texte
  const L = R.creerLivre(), a = { cle: "j1", nom: "Ada" }; assert.equal(R.ecrire(L, a, "   ").raison, "vide"); for (let i = 0; i < R.MOTS_PAR_PERSONNE; i++) assert.ok(R.ecrire(L, a, "mot " + i).ok); assert.equal(R.ecrire(L, a, "encore").raison, "assez");
  assert.ok(R.effacer(L, 2)); assert.ok(!R.effacer(L, 2)); assert.ok(R.ecrire(L, a, "encore").ok); assert.equal(new Set(L.mots.map((m) => m.id)).size, 3); for (let i = 0; i < 80; i++) R.ecrire(L, { cle: "k" + i, nom: "K" }, "bravo"); assert.equal(L.mots.length, R.MOTS_MAX); assert.equal(R.ecrire(L, { cle: "z" }, "x").raison, "plein"); R.toutEffacer(L); assert.equal(L.mots.length, 0);
});
test("gestes : seulement à la fête, et pas en rafale", () => { const v = {}; assert.ok(!R.gesteAccepte(v, "a", "petales", 0, false)); assert.ok(R.gesteAccepte(v, "a", "petales", 0, true)); assert.ok(!R.gesteAccepte(v, "a", "bulles", 50, true)); assert.ok(R.gesteAccepte(v, "b", "bulles", 50, true)); assert.ok(R.gesteAccepte(v, "a", "cloche", 130, true)); assert.ok(!R.gesteAccepte(v, "a", "autre", 900, true)); });
