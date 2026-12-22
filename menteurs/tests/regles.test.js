// Règles du Dico des menteurs. node --test menteurs/tests/
import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../regles.js"; import { ENTREES } from "../contenu/index.js"; import { AMORCES } from "../amorces.js";

const hasard = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;
const E = { id: "x", cat: "rare", titre: "Machin", trou: false, vraie: "Petit bateau de pêche", cles: "bateau/barque pech*", leurres: ["Grand chapeau de paille", "Danse des moissons"] };
const jeu = (n, tours = 2) => { const c = Array.from({ length: n }, (_, i) => "j" + i), p = R.creerPartie(c, Array.from({ length: tours }, () => E)); p.phase = "ecrire"; return p; };
const IDEES = ["Gâteau aux noix", "Tempête de sable", "Vieux tambour fêlé", "Clé de grenier", "Oncle bavard", "Marmite percée", "Sentier boueux", "Cri du hibou", "Rideau de douche", "Bonnet pointu", "Facture oubliée", "Voisin musicien", "Cerise confite", "Échelle courte", "Moustache postiche", "Horloge arrêtée"];
const vraie = (p) => p.options.findIndex((o) => o.genre === "vraie");

test("proches : ordre, accents, pluriels et fautes de frappe ; mais pas deux idées différentes", () => {
  for (const [a, b] of [["Un petit chat noir", "petits chats noirs"], ["Pluie fine", "de la fine pluie !"], ["Bateau de peche", "bâteau de pêche"], ["Un mouton", "Moutton"], ["Œuf dur", "des oeufs durs"]]) assert.ok(R.proches(a, b), a + " / " + b);
  for (const [a, b] of [["Marchand de poissons", "Marchand de boissons"], ["10 jours", "12 jours"], ["Petit bateau de pêche", "Petit bateau de course"], ["Un chat", "Un chien"], ["", "chat"], ["Qui voit la nuit", "Qui mange la nuit"]]) assert.ok(!R.proches(a, b), a + " / " + b);
});
test("trop proche de la vraie : mêmes mots, paraphrase par les clés, vraie réponse noyée dans une phrase", () => {
  for (const t of ["petit bateau de peche", "Barque pour pêcher", "C'est un petit bateau de pêche normand tout bleu"]) assert.ok(R.tropProche(t, E), t);
  for (const t of ["Petit chapeau de pêcheur", "Bateau à voile", "Canne à pêche"]) assert.ok(!R.tropProche(t, E), t);
  assert.ok(!R.clesPresentes("Un oreiller", "or") && R.clesPresentes("De l'or", "or") && R.clesPresentes("des ors", "or"));
});
test("nettoyer et habiller : même habit pour tous, rien d'invisible, longueur bornée", () => {
  const d = (t) => R.habiller(t, true);
  for (const t of ["un petit Chapeau", "Petit Chapeau.", "  petit   Chapeau !!! ", "« petit Chapeau »", "c'est un petit Chapeau 🎩🎩", "- petit Chapeau"]) assert.equal(d(t), "Petit Chapeau.", t);
  assert.equal(d("PETIT CHAPEAU"), "Petit chapeau."); assert.equal(d("l'eau d'un puits"), "Eau d’un puits."); assert.equal(R.habiller("une porte", false), "Une porte.");
  assert.equal(d("rouge,vert ,bleu"), "Rouge, vert, bleu."); assert.equal(d("pèse 3,5 kilos"), "Pèse 3,5 kilos.");
  assert.equal(R.nettoyer("a\u202Eb\u200Bc\u0007d\ne"), "abcd e"); assert.ok(R.nettoyer("z" + "\u0301".repeat(60)).length <= 3); assert.equal(R.nettoyer({}), "");
  assert.equal(Array.from(R.nettoyer("é".repeat(400))).length, R.MAX_TEXTE); assert.equal(R.nettoyer("<img src=x onerror=alert(1)>"), "<img src=x onerror=alert(1)>"); // le texte reste du texte : l'écran l'affiche tel quel
  assert.ok(!R.valable("!!") && !R.valable("🎩") && R.valable("Os"));
});
test("tirage : thèmes en alternance, jamais deux fois la même, les jamais vues d'abord", () => {
  const a = hasard(3), t = R.tirer(ENTREES, 10, { alea: a }); assert.equal(t.length, 10); assert.equal(new Set(t.map((e) => e.id)).size, 10); assert.equal(new Set(t.slice(0, 5).map((e) => e.cat)).size, 5);
  const N = ENTREES.filter((e) => e.cat === "normand"), vus = N.slice(0, N.length - 3).map((e) => e.id), u = R.tirer(ENTREES, 4, { theme: "normand", vus, alea: a });
  assert.ok(u.every((e) => e.cat === "normand")); assert.deepEqual(u.slice(0, 3).map((e) => vus.includes(e.id)), [false, false, false]); assert.equal(u[3].id, vus[0], "ensuite la plus ancienne");
});
test("proposer : proche refusée, doublon à confirmer, vide, modifier, joueur inconnu", () => {
  const p = jeu(3);
  assert.equal(R.proposer(p, E, "j0", "une barque de pêche"), "proche"); assert.ok(!R.aEcrit(p, "j0")); assert.equal(R.proposer(p, E, "j0", "Vieux tambour"), "ok");
  assert.equal(R.proposer(p, E, "j1", "un vieux tambour !"), "doublon"); assert.ok(!R.aEcrit(p, "j1")); assert.equal(R.proposer(p, E, "j1", "un vieux tambour !", true), "ok");
  assert.equal(R.proposer(p, E, "j2", " ?! "), "vide"); assert.equal(R.proposer(p, E, "pirate", "salut"), null); assert.equal(R.proposer(p, E, "j2", null), "vide");
  assert.ok(R.modifier(p, "j0")); assert.ok(!R.aEcrit(p, "j0")); assert.equal(p.brouillons.j0, "Vieux tambour");
});
test("préparer le vote : brouillons repris, doublons fusionnés, leurres pour les petits groupes, une seule vraie", () => {
  const p = jeu(3); R.proposer(p, E, "j0", "Vieux tambour"); R.brouillon(p, "j1", "le vieux tambour"); R.brouillon(p, "j2", "petit bateau de pêche");
  R.preparerVote(p, E, hasard(5)); const g = (x) => p.options.filter((o) => o.genre === x);
  assert.equal(g("vraie").length, 1); assert.equal(g("mensonge").length, 1); assert.deepEqual(g("mensonge")[0].auteurs, ["j0", "j1"]); assert.equal(g("leurre").length, 2); assert.ok(p.options.every((o) => /^\p{Lu}.*\.$/u.test(o.texte)));
  assert.ok(!R.choixPour(p, "j0").some((c) => c.texte === "Vieux tambour.")); assert.deepEqual(Object.keys(R.choixPour(p, "j2")[0]), ["i", "texte"], "rien ne trahit la vraie dans ce qui part au téléphone");
  const q = jeu(16); q.joueurs.forEach((c, i) => assert.equal(R.proposer(q, E, c, IDEES[i]), "ok", IDEES[i])); R.preparerVote(q, E); assert.equal(q.options.length, 17);
  const v = jeu(4); R.preparerVote(v, E); assert.equal(v.options.length, 3, "personne n'a écrit : la vraie et deux leurres");
  const l = jeu(3); R.proposer(l, E, "j0", "grand chapeau en paille"); R.preparerVote(l, E); assert.equal(l.options.filter((o) => /chapeau/.test(o.texte)).length, 1, "un leurre déjà inventé par un joueur n'est pas ajouté");
});
test("la vraie réponse est placée au hasard", () => { const n = [0, 0, 0, 0, 0], a = hasard(9); for (let k = 0; k < 2000; k++) { const p = jeu(4); ["j0", "j1", "j2", "j3"].forEach((c, i) => R.proposer(p, E, c, IDEES[i])); R.preparerVote(p, E, a); n[vraie(p)]++; } assert.ok(n.every((x) => x > 320 && x < 480), n.join()); });
test("votes et points : +100 la vraie, +50 par ami piégé, pas pour soi, double au dernier tour", () => {
  const p = jeu(4); ["j0", "j1", "j2", "j3"].forEach((c, i) => R.proposer(p, E, c, IDEES[i])); R.preparerVote(p, E, hasard(2)); const de = (c) => p.options.findIndex((o) => o.auteurs.includes(c));
  assert.ok(!R.voter(p, "j0", de("j0"))); for (const x of [99, -1, "0", null, 1.5]) assert.ok(!R.voter(p, "j0", x));
  assert.ok(R.voter(p, "j0", de("j1")) && R.voter(p, "j0", vraie(p))); R.voter(p, "j1", de("j0")); R.voter(p, "j2", de("j0")); R.voter(p, "j3", de("j1"));
  const et = R.depouiller(p); assert.deepEqual(p.scores, { j0: 200, j1: 50, j2: 0, j3: 0 }); assert.deepEqual(et.map((e) => e.type), ["rates", "piege", "piege", "vraie"]); assert.deepEqual(et[2].l, [de("j0")], "le plus gros piège juste avant la vraie");
  assert.equal(p.stats.j0.pieges, 2); assert.equal(p.stats.j2.pieds, 1);
  p.phase = "applaudir"; assert.ok(!R.applaudir(p, "j1", de("j1")) && !R.applaudir(p, "j1", vraie(p))); for (let i = 0; i < 9; i++) R.applaudir(p, "j1", de("j0")); assert.equal(p.options[de("j0")].bravos, R.BRAVOS); for (let i = 0; i < 5; i++) R.applaudir(p, "j0", de("j3"));
  assert.equal(R.remettrePrix(p).length, 2, "égalité : prix partagé"); assert.equal(p.scores.j0, 250); assert.equal(p.scores.j3, 50);
  assert.ok(R.suivant(p)); assert.equal(R.facteur(p), 2); assert.deepEqual(p.options, []); p.phase = "ecrire"; R.proposer(p, E, "j0", IDEES[0]); R.preparerVote(p, E); R.voter(p, "j3", vraie(p)); R.depouiller(p); assert.equal(p.scores.j3, 250); assert.ok(!R.suivant(p));
});
test("co-auteurs : chacun touche les points et aucun ne peut voter pour le mensonge partagé ; un vote sur un leurre ne profite à personne", () => {
  const p = jeu(3); R.proposer(p, E, "j0", "Vieux tambour"); R.proposer(p, E, "j1", "vieux tambour", true); R.preparerVote(p, E, hasard(4)); const i = p.options.findIndex((o) => o.auteurs.length === 2);
  assert.ok(!R.voter(p, "j1", i)); R.voter(p, "j2", i); R.voter(p, "j0", p.options.findIndex((o) => o.genre === "leurre")); R.depouiller(p); assert.deepEqual(p.scores, { j0: 50, j1: 50, j2: 0 });
});
test("révélation à 16 : au plus 8 étapes, chaque réponse montrée une fois", () => {
  const p = jeu(16); p.joueurs.forEach((c, i) => R.proposer(p, E, c, IDEES[i])); R.preparerVote(p, E, hasard(6)); p.joueurs.forEach((c, i) => R.voter(p, c, p.options.findIndex((o) => o.auteurs.includes("j" + ((i + 1) % 12))) % 17)); const et = R.depouiller(p);
  assert.ok(et.length <= 8, String(et.length)); assert.deepEqual(et.flatMap((e) => e.l).sort((a, b) => a - b), p.options.map((_, i) => i)); assert.equal(et.at(-1).type, "vraie");
});
test("fin : égalités, un titre pour chacun, état sérialisable", () => {
  const p = jeu(5); Object.assign(p.scores, { j0: 300, j1: 300, j2: 100, j3: 0, j4: 0 }); p.stats.j1.pieges = 4; p.stats.j0.vraies = 3; p.stats.j2.vraies = 3; p.stats.j0.bravos = 9;
  const t = R.titres(p); assert.equal(Object.keys(t).length, 5); assert.match(t.j1, /Fabrique à bobards : 4/); assert.match(t.j0, /Détecteur/); assert.match(t.j2, /Détecteur/); assert.notEqual(t.j3, t.j4);
  assert.equal(R.titreFinal(p, (c) => c.toUpperCase()), "J1 et J0, as du mensonge !"); assert.match(R.titreFinal(jeu(3), String), /honnêtes/); assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
});
test("phrase en l'air : un début de « Panne d'idée ? » jamais complété n'est pas une réponse, ni envoyé ni repris à la fin du temps", () => {
  for (const l of Object.values(AMORCES)) for (const a of l) assert.ok(R.enSuspens(a), a);
  for (const t of ["Danse des", "Un outil à", "Panier de l'"]) assert.ok(R.enSuspens(t), t); for (const t of ["Celui qui en a", "Peur de tout", "Un droit", "Gardien de nuit", "Là-bas", "Panier percé"]) assert.ok(!R.enSuspens(t), t);
  const p = jeu(3); assert.equal(R.proposer(p, E, "j0", "Peur de "), "suspens"); assert.ok(!R.aEcrit(p, "j0")); R.brouillon(p, "j1", "Petit outil qui sert à "); R.brouillon(p, "j2", "Peur de la pluie"); R.preparerVote(p, E);
  assert.deepEqual(p.options.filter((o) => o.genre === "mensonge").map((o) => o.texte), ["Peur de la pluie."]);
});
test("habiller : guillemets et parenthèses refermés après le nettoyage du bout", () => {
  assert.equal(R.habiller("un récit avec des « si »", true), "Récit avec des « si »."); assert.equal(R.habiller("fromage (très vieux)", true), "Fromage (très vieux)."); assert.equal(R.habiller("« petit chapeau »", true), "Petit chapeau."); assert.equal(R.habiller("sourire :)", true), "Sourire.");
});
test("meneurs : personne à zéro, tous les ex æquo sinon", () => {
  const p = jeu(4); assert.deepEqual(R.meneurs(p), []); p.scores.j1 = 50; assert.deepEqual(R.meneurs(p), ["j1"]); p.scores.j3 = 50; assert.deepEqual(R.meneurs(p), ["j1", "j3"]);
});
test("titres et mentions valables pour toutes et tous", () => {
  const p = jeu(16), t = Object.values(R.titres(p)); assert.equal(new Set(t).size, 16); for (const x of [...t, R.titreFinal({ ...p, scores: { ...p.scores, j0: 9 } }, () => "Lucie")]) assert.ok(!/menteur\b|discret\b|inventeur|correcteur|conteur|baratineur|\bami\b/i.test(x), x);
});
