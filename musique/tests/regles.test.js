import test from "node:test"; import assert from "node:assert/strict";
import { AIRS } from "../airs.js"; import { arrangementsDuNiveau } from "../partition.js";
import { Partie, creerManches, faireEquipes, comparer, attendus, variantes, auteurTrouve, distance, normaliser, propositions, DUREES, PALIERS } from "../regles.js";
export const graine = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const air = (id) => AIRS.find((a) => a.id === id), dit = (t, id) => comparer(t, attendus(air(id)));

test("réponse écrite : accents, articles, fautes, mots autour", () => {
  for (const [t, id] of [["lettre a elise", "elise"], ["la letre à Élise", "elise"], ["c'est la lettre à élise de Beethoven", "elise"], ["fur elise", "elise"], ["au claire de la lune", "auclair"], ["MARSEILLAISE", "marseillaise"], ["marseilaise", "marseillaise"], ["danube bleu", "danube"], ["beau danub bleu", "danube"],
    ["frere jaque", "frere"], ["jingle bell", "jingle"], ["vive le vent", "jingle"], ["5eme symphonie", "cinquieme"], ["symphonie n°5", "cinquieme"], ["joyeux aniversaire", "anniversaire"], ["pont d avignon", "avignon"], ["le lac des cignes", "cygnes"]]) {
    assert.equal(dit(t, id), "oui", t);
  }
  for (const [t, id] of [["", "elise"], ["le", "elise"], ["bonjour", "elise"], ["9e symphonie", "cinquieme"], ["5e symphonie", "ode"], ["symphonie n° 40", "cinquieme"], ["au clair de la lune", "clairlune"]]) assert.notEqual(dit(t, id), "oui", t);
  assert.equal(dit("lettre", "elise"), "presque"); assert.equal(dit("danube", "danube"), "presque"); assert.equal(dit("pizza", "danube"), "non");
});
test("aucun titre du catalogue n'est accepté pour un autre", () => {
  for (const a of AIRS) for (const b of AIRS) if (a !== b) for (const t of attendus(a)) assert.notEqual(comparer(t, attendus(b), b.pas), "oui", `« ${t} » accepté pour « ${b.titre} »`);
  for (const a of AIRS) for (const t of attendus(a)) assert.equal(comparer(t, attendus(a)), "oui", t);
});
test("auteurs et titres de fichiers", () => {
  assert.ok(auteurTrouve("betoven", air("elise")) === false); assert.ok(auteurTrouve("beethovn", air("elise"))); assert.ok(auteurTrouve("Mozart", air("turque"))); assert.ok(auteurTrouve("la marche turque de mozart", air("turque"))); assert.ok(!auteurTrouve("traditionnel", air("auclair"))); assert.ok(!auteurTrouve("Mozart", air("elise")));
  assert.deepEqual(variantes("Chanson d'été (Remastered 2011)"), ["Chanson d'été (Remastered 2011)", "Chanson d'été"]); assert.deepEqual(variantes("Le bal - Live 1998"), ["Le bal - Live 1998", "Le bal"]); assert.deepEqual(variantes("Simple"), ["Simple"]);
  assert.equal(distance("abcd", "abdc"), 1); assert.equal(distance("chat", "chien"), 3); assert.equal(normaliser("L'Œuvre n° 2 !"), "l oeuvre 2");
});
test("propositions : distinctes, une seule bonne", () => {
  const a = graine(3); for (const x of AIRS) { const p = propositions(x, AIRS, 6, a); assert.equal(p.choix.length, 6); assert.equal(new Set(p.choix).size, 6); assert.equal(p.choix[p.bonne], x.titre); assert.equal(p.choix.filter((t) => comparer(t, attendus(x)) === "oui").length, 1); }
});
const J = ["a", "b", "c", "d"], base = { nombre: 12, source: "airs", epreuve: "melange", niveau: 2, joueurs: J, airs: AIRS, pistes: [], arrangements: arrangementsDuNiveau(2) };
test("manches : pas de doublon, épreuves variées, maîtres du jeu à tour de rôle", () => {
  for (let s = 0; s < 60; s++) {
    const M = creerManches({ ...base, alea: graine(s) }); assert.equal(M.length, 12); assert.equal(new Set(M.map((m) => m.morceau.id)).size, 12); assert.deepEqual(M.slice(0, 4).map((m) => m.type), ["choix", "extrait", "buzzer", "ecrit"]);
    for (const m of M) { const a = air(m.morceau.id); assert.ok(a.dif <= 2); if (m.type === "ecrit") assert.notEqual(a.ecrit, false); assert.ok(m.arrangement); }
    assert.equal(new Set(M.filter((m) => m.dj).map((m) => m.dj)).size, 3);
    const F = creerManches({ ...base, source: "fredonne", alea: graine(s) }); assert.ok(F.every((m) => m.type === "fredonne" && new Set(m.idees.map((x) => x.id)).size === 3)); for (const j of J) assert.equal(F.filter((m) => m.dj === j).length, 3);
  }
  const pistes = Array.from({ length: 5 }, (_, i) => ({ id: "f" + i, titre: "Morceau " + "ABCDE"[i], auteur: "Moi" }));
  const P = creerManches({ ...base, source: "playlist", nombre: 8, pistes, alea: graine(1) }); assert.equal(P.filter((m) => m.morceau.source === "piste").length, 5, "les airs complètent une playlist trop courte");
  assert.equal(P.find((m) => m.type === "choix").choix.length, 4); const T = creerManches({ ...base, source: "tout", pistes, alea: graine(1) }); assert.ok(T.some((m) => m.type === "fredonne") && T.some((m) => m.morceau && m.morceau.source === "piste") && T.some((m) => m.morceau && m.morceau.source === "air"));
  assert.ok(creerManches({ ...base, nombre: 70, alea: graine(2) }).length === 70, "plus de manches que d'airs"); assert.equal(creerManches({ ...base, source: "playlist", alea: graine(2) }).length, 12, "playlist vide : on joue les airs");
});
const M = (type, plus) => ({ type, morceau: { id: "elise", source: "air", titre: "La Lettre à Élise", auteur: "Ludwig van Beethoven", alias: ["Für Elise"] }, choix: ["W", "La Lettre à Élise", "Y", "Z"], bonne: 1, arrangement: "boite", ...plus });
const jouer = (manches, plus) => { const p = new Partie({ joueurs: J, manches, alea: graine(1), chef: () => "a", ...plus }); p.demarrer(0); p.pret = true; return p; };
const ecoute = (p, t) => { p.tick(t); assert.equal(p.phase, "ecoute"); };

test("quatre choix : une seule réponse, points au temps, fin dès que tous ont répondu", () => {
  const p = jouer([M("choix"), M("choix")]); p.pret = false; p.tick(5000); assert.equal(p.phase, "annonce", "on attend que le son soit prêt"); p.pret = true; ecoute(p, 6000);
  assert.deepEqual(p.message("a", { t: "rep", m: 0, i: 1 }, 6500), { t: "note" }); assert.equal(p.message("a", { t: "rep", m: 0, i: 2 }, 6600), null); p.message("b", { t: "rep", m: 0, i: 1 }, 16000); p.message("c", { t: "rep", m: 0, i: 0 }, 17000);
  assert.equal(p.message("d", { t: "rep", m: 1, i: 1 }, 17000), null, "mauvaise manche"); assert.equal(p.message("d", { t: "rep", m: 0, i: 9 }, 17000), null); p.tick(17500); assert.equal(p.phase, "ecoute"); p.message("d", { t: "rep", m: 0, i: 1 }, 18000); p.tick(18800);
  assert.equal(p.phase, "revele"); assert.deepEqual(p.points, { a: 10, b: 8, c: 0, d: 7 }); assert.equal(p.stats.a.eclair, 500);
  assert.equal(p.message("b", { t: "suite" }, 21000), null); assert.equal(p.phase, "revele"); p.message("a", { t: "suite" }, 21000); assert.equal(p.phase, "annonce"); assert.equal(p.i, 1);
  p.pret = true; ecoute(p, 30000); p.tick(30000 + DUREES.choix); assert.equal(p.phase, "revele", "personne ne répond : ça passe tout seul"); p.tick(60000); assert.equal(p.phase, "fin");
});
test("extrait : paliers, une réponse par palier, pas deux fois la même", () => {
  const p = jouer([M("extrait")]); ecoute(p, 4000); p.message("a", { t: "rep", m: 0, i: 1 }, 5000); p.message("b", { t: "rep", m: 0, i: 0 }, 5000); p.tick(4000 + PALIERS[0].son + 4800); assert.equal(p.palier, 1); assert.equal(p.points.a, 10); assert.equal(p.points.b, 0);
  let t = p.debut + 100; assert.equal(p.message("a", { t: "rep", m: 0, i: 0 }, t), null, "déjà trouvé"); assert.equal(p.message("b", { t: "rep", m: 0, i: 0 }, t), null, "déjà essayé"); p.message("b", { t: "rep", m: 0, i: 1 }, t); p.message("c", { t: "rep", m: 0, i: 1 }, t); p.message("d", { t: "rep", m: 0, i: 3 }, t);
  p.tick(t + 800); assert.equal(p.palier, 2); p.tick(p.fin); assert.equal(p.palier, 3); p.message("d", { t: "rep", m: 0, i: 1 }, p.debut + 10); p.tick(p.fin); assert.equal(p.phase, "revele"); assert.deepEqual(p.points, { a: 10, b: 7, c: 7, d: 2 });
});
test("réponse écrite : essais libres, bonus auteur une seule fois", () => {
  const p = jouer([M("ecrit")]); ecoute(p, 4000); assert.equal(p.message("a", { t: "ecrit", m: 0, texte: "lettre" }, 5000).v, "presque"); assert.equal(p.message("a", { t: "ecrit", m: 0, texte: "Beethoven" }, 5500).v, "auteur"); assert.equal(p.message("a", { t: "ecrit", m: 0, texte: "beethoven" }, 5600).v, "non");
  assert.equal(p.message("a", { t: "ecrit", m: 0, texte: "letre a elise" }, 6000).v, "oui"); assert.equal(p.points.a, 13); assert.equal(p.message("b", { t: "ecrit", m: 0, texte: "la lettre à Élise de Beethoven" }, 6000).v, "oui"); assert.equal(p.points.b, 13); assert.equal(p.message("c", { t: "ecrit", m: 0, texte: "  " }, 6000), null);
});
test("buzzer avec DJ : raté, la musique reprend, puis trouvé", () => {
  const p = jouer([M("buzzer", { dj: "d" })]); ecoute(p, 4000); assert.equal(p.dj, "d"); assert.ok(!p.buzz("d", 5000)); assert.ok(p.buzz("b", 6000, 1900)); assert.ok(!p.buzz("c", 6001)); assert.equal(p.message("a", { t: "juge", m: 0, ok: true }, 7000), null); p.message("d", { t: "juge", m: 0, ok: false }, 8000);
  assert.equal(p.phase, "ecoute"); assert.equal(p.points.b, 0, "jamais sous zéro"); assert.equal(p.fin, 8000 + 33000); assert.ok(!p.buzz("b", 9000)); assert.ok(p.buzz("c", 9000)); p.message("d", { t: "juge", m: 0, ok: true }, 9500); assert.equal(p.phase, "revele"); assert.deepEqual(p.points, { a: 0, b: 0, c: 10, d: 3 });
});
test("buzzer : DJ muet ou parti, le vote prend le relais ; égalité au joueur ; raté = 1 point aux autres", () => {
  let p = jouer([M("buzzer", { dj: "d" })]); ecoute(p, 4000); p.buzz("b", 5000); p.presence("d", false, 5100); p.tick(8000); assert.equal(p.phase, "vote"); p.message("a", { t: "vote", m: 0, ok: true }, 8100); assert.equal(p.message("b", { t: "vote", m: 0, ok: true }, 8100), null); p.message("c", { t: "vote", m: 0, ok: false }, 8200); assert.equal(p.phase, "revele"); assert.equal(p.points.b, 10);
  p = jouer([M("buzzer", { dj: "d" })], { juge: "vote", points: { b: 5 } }); ecoute(p, 4000); assert.equal(p.dj, null); p.buzz("b", 5000); p.message("b", { t: "dit", m: 0 }, 6000); assert.equal(p.phase, "vote"); for (const c of ["a", "c", "d"]) p.message(c, { t: "vote", m: 0, ok: false }, 7000); assert.equal(p.phase, "revele"); assert.deepEqual(p.points, { a: 1, b: 3, c: 1, d: 1 });
  p = jouer([M("buzzer", { dj: "d" })], { juge: "chef" }); ecoute(p, 4000); assert.equal(p.dj, "a"); for (const c of ["b", "c", "d"]) { p.buzz(c, p.debut + 1000); p.message("a", { t: "juge", m: 0, ok: false }, p.debut + 1500); } assert.equal(p.phase, "revele", "plus personne ne peut buzzer");
});
test("fredonne : choix secret, choix automatique, titre libre, fredonneur parti", () => {
  const idees = [M("x").morceau, { id: "ode", titre: "L'Hymne à la joie", auteur: "" }, { id: "jingle", titre: "Jingle Bells", auteur: "" }], f = () => ({ type: "fredonne", dj: "c", idees, morceau: null });
  let p = jouer([f()]); p.tick(4000); assert.equal(p.phase, "secret"); assert.equal(p.message("a", { t: "secret", m: 0, i: 1 }, 4100), null); assert.equal(p.phase, "secret"); p.message("c", { t: "secret", m: 0, i: 1 }, 4200); assert.equal(p.manche.morceau.id, "ode"); p.buzz("a", 9000); p.message("c", { t: "juge", m: 0, ok: true }, 9900); assert.deepEqual(p.points, { a: 10, b: 0, c: 5, d: 0 });
  p = jouer([f()]); p.tick(4000); p.tick(4000 + DUREES.secret); assert.equal(p.phase, "ecoute"); assert.equal(p.manche.morceau.id, "elise"); p = jouer([f()]); p.tick(4000); p.message("c", { t: "secret", m: 0, texte: "  Ma chanson   à moi " }, 4100); assert.equal(p.manche.morceau.titre, "Ma chanson à moi");
  p = jouer([f()]); p.tick(4000); p.presence("c", false, 4100); p.tick(40000); assert.equal(p.phase, "revele"); assert.ok(p.annulee);
});
test("équipes : équilibrées, moyenne, ex æquo au même rang", () => {
  const e = faireEquipes(["a", "b", "c", "d", "e"], 2, graine(4)); assert.ok([2, 3].includes(Object.values(e).filter((x) => x === 0).length));
  const p = new Partie({ joueurs: J, manches: [M("choix")], equipes: { a: 0, b: 0, c: 1, d: 1 }, points: { a: 10, b: 5, c: 9, d: 7 } }); p.demarrer(0); assert.equal(p.phase, "equipes"); assert.equal(p.scoreEquipe(0), 7.5); assert.equal(p.tableauEquipes()[0].n, 1); const c = p.classement(); assert.deepEqual(c.map((x) => x.cle), ["c", "d", "a", "b"]); assert.deepEqual(c.map((x) => x.rang), [1, 1, 3, 3]);
  const q = new Partie({ joueurs: J, manches: [], points: { a: 3, b: 9, c: 9, d: 1 } }); assert.deepEqual(q.classement().map((x) => x.rang), [1, 1, 3, 4]);
});
test("coupure de la musique : ni le chrono ni les points n'en souffrent", () => {
  const p = jouer([M("choix"), M("buzzer", { dj: "d" })]); ecoute(p, 4000); p.message("a", { t: "rep", m: 0, i: 1 }, 6000); p.geler(6500); p.tick(60000); assert.equal(p.phase, "ecoute"); p.message("b", { t: "rep", m: 0, i: 1 }, 16500); p.degeler(16500);
  p.message("c", { t: "rep", m: 0, i: 1 }, 17000); p.message("d", { t: "rep", m: 0, i: 0 }, 17100); p.tick(18000); assert.equal(p.phase, "revele"); assert.deepEqual([p.points.a, p.points.b, p.points.c], [10, 9, 9]); assert.equal(p.stats.c.eclair, 3000);
  p.tick(30000); p.pret = true; ecoute(p, 40000); p.geler(41000); p.degeler(49000); p.buzz("c", 50000); p.message("d", { t: "juge", m: 1, ok: true }, 51000); assert.equal(p.stats.c.eclair, 2000);
});
test("fredonneur dont le téléphone se met en veille : son temps lui est rendu", () => {
  const p = jouer([{ type: "fredonne", dj: "d", idees: [{ id: "x", titre: "X" }], morceau: null }]); p.tick(4000); p.message("d", { t: "secret", m: 0, i: 0 }, 5000); assert.equal(p.phase, "ecoute"); const fin = p.fin;
  p.presence("d", false, 6000); assert.equal(p.fin, 18000); p.presence("d", true, 9000); assert.equal(p.fin, fin); p.presence("d", false, 10000); p.presence("d", false, 11000); p.presence("d", true, 12000); assert.equal(p.fin, fin); p.presence("d", false, 13000); p.tick(25000); assert.equal(p.phase, "revele");
});
test("titres sans lettres latines, sigles, points d'exclamation dans un nom", () => {
  for (const [t, titre] of [["калинка", "Калинка"], ["さくら", "さくら"], ["ymca", "Y.M.C.A."], ["Y M C A", "YMCA"], ["pink", "P!nk"], ["kesha", "Ke$ha"], ["encore", "Encore !"]]) assert.equal(comparer(t, [titre]), "oui", t); assert.equal(comparer("ふるさと", ["さくら"]), "non");
  const l = ["さくら", "ふるさと", "かごめ", "Калинка"].map((titre, i) => ({ id: "k" + i, titre, source: "piste", auteur: "", cat: null })), q = propositions(l[0], l, 4, graine(4)); assert.equal(q.choix.length, 4); assert.equal(q.choix[q.bonne], "さくら");
});
test("télé rechargée : un joueur arrivé entre-temps reçoit une équipe", () => {
  const p = new Partie({ joueurs: ["a", "b", "c", "d", "e"], manches: [M("choix")], equipes: { a: 0, b: 1, c: 0, d: 1 } }); assert.ok([0, 1].includes(p.equipes.e)); assert.equal(p.tableauEquipes().length, 2); assert.equal(p.classement().length, 5);
});
test("500 parties au hasard : jamais bloquées, jamais de score négatif", () => {
  for (let s = 0; s < 500; s++) {
    const a = graine(s + 1000), n = 2 + Math.floor(a() * 23), js = Array.from({ length: n }, (_, i) => "j" + i), source = ["airs", "fredonne", "tout"][s % 3];
    const p = new Partie({ joueurs: js, manches: creerManches({ ...base, nombre: 8, source, joueurs: js, alea: a }), juge: ["tournant", "chef", "vote"][Math.floor(a() * 3)], equipes: a() < 0.4 ? faireEquipes(js, 2 + Math.floor(a() * 3), a) : {}, chef: () => "j0" }); let t = 0; p.demarrer(0);
    while (p.phase !== "fin" && t < 3.6e6) { t += 250; p.pret = true; p.tick(t); const c = js[Math.floor(a() * n)], r = a();
      if (r < 0.05) p.presence(c, a() < 0.6, t); else if (r < 0.1) p.buzz(c, t); else if (r < 0.7) p.message(c, [{ t: "rep", i: Math.floor(a() * 7) }, { t: "juge", ok: a() < 0.5 }, { t: "vote", ok: a() < 0.5 }, { t: "ecrit", texte: "la marseillaise" }, { t: "secret", i: 1 }, { t: "dit" }, { t: "suite" }, { t: "juge", ok: "oui" }, { t: "rep", i: "x" }].map((m) => ({ m: p.i, ...m }))[Math.floor(a() * 9)], t);
      assert.ok(js.every((c) => p.points[c] >= 0 && Number.isFinite(p.points[c]))); }
    assert.equal(p.phase, "fin", "partie " + s); assert.ok(t < 8 * 150000, "trop longue : " + t); JSON.stringify(p.memoire());
  }
});
