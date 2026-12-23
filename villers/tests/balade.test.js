// Les règles de la balade, sans navigateur : node --test villers/tests/
import test from "node:test"; import assert from "node:assert/strict";
import { grouper, cadres, plusProche, REGLAGES } from "../vues.js";
import { creerVote, voter, etatVote, DUREE } from "../vote.js";
import * as CH from "../chasse.js"; import { ENIGMES } from "../enigmes.js"; import * as AM from "../ammonites.js";
import { LIEUX } from "../plan.js"; import { JEUX, icone } from "../jeux.js"; import { atteignable, placeProche, libre } from "../collisions.js";

const P = (cle, x, z = 0) => ({ cle, x, z }), memoire = () => { const m = new Map(); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; return m; };

test("écran partagé : une vue ensemble, deux séparés, sans clignoter entre 24 et 36 m", () => {
  let v = grouper([P("a", 0), P("b", 20)]); assert.equal(v.groupes.length, 1);
  v = grouper([P("a", 0), P("b", 30)], v.groupes); assert.equal(v.groupes.length, 1, "on reste ensemble jusqu'à 36 m");
  v = grouper([P("a", 0), P("b", 40)], v.groupes); assert.equal(v.groupes.length, 2);
  v = grouper([P("a", 0), P("b", 30)], v.groupes); assert.equal(v.groupes.length, 2, "on ne se retrouve qu'à 24 m");
  v = grouper([P("a", 0), P("b", 23)], v.groupes); assert.equal(v.groupes.length, 1);
});
test("quatre vues au plus, tout le monde est compté, les vues gardent leur numéro", () => {
  const l = Array.from({ length: 16 }, (_, i) => P("j" + i, (i % 7) * 60, i)); const v = grouper(l); assert.equal(v.groupes.length, REGLAGES.max); assert.equal(v.groupes.flatMap((g) => g.cles).length + v.dehors.length, 16);
  assert.ok(Math.min(...v.groupes.map((g) => g.cles.length)) >= 2, "les plus gros groupes d'abord"); const w = grouper(l, v.groupes); assert.deepEqual(w.groupes.map((g) => [g.id, [...g.cles].sort()]), v.groupes.map((g) => [g.id, [...g.cles].sort()]));
  const d = l.find((p) => p.cle === v.dehors[0]); assert.ok(plusProche(v.groupes, d).d > 0);
});
test("les cadres remplissent l'écran sans se chevaucher", () => {
  for (let n = 1; n <= 4; n++) { const g = Array.from({ length: n }, (_, i) => ({ id: i, cles: ["c" + i] })), c = Object.values(cadres(g)); assert.equal(c.length, n); assert.ok(Math.abs(c.reduce((s, r) => s + r.l * r.h, 0) - 1) < 1e-9); for (const a of c) for (const b of c) if (a !== b) assert.ok(a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y); }
});
test("vote : majorité, refus, temps écoulé, joueur parti", () => {
  const n = () => creerVote({ lieu: "cafe", jeu: "probable", nom: "x", par: "a", t: 0 }), qui = ["a", "b", "c", "d"]; let v = n(); assert.equal(etatVote(v, qui, 1), null); assert.equal(etatVote(v, ["a"], 0), "oui", "seul, on y va");
  voter(v, "b", true); assert.equal(etatVote(v, qui, 2), null, "deux sur quatre ne suffisent pas"); assert.equal(etatVote(v, qui, DUREE), "oui", "à la fin, plus de oui que de non"); voter(v, "c", true); assert.equal(etatVote(v, qui, 2), "oui");
  v = n(); voter(v, "b", false); voter(v, "c", false); assert.equal(etatVote(v, qui, 2), "non"); v = n(); voter(v, "b", false); assert.equal(etatVote(v, qui, DUREE), "non", "égalité : non"); assert.equal(etatVote(n(), [], 1), "non");
});
test("chaque lieu à jeu a son nom et son icône ; tous les lieux s'atteignent à pied", () => { for (const l of LIEUX) { if (l.jeu) assert.ok(JEUX[l.jeu], l.id + " → " + l.jeu); assert.notEqual(icone(l), "📍", l.id); assert.ok(placeProche(l.x, l.z, 3), l.id); } for (const j of Object.keys(JEUX)) assert.ok(LIEUX.some((l) => l.jeu === j), j + " n'a pas de lieu"); });
test("40 énigmes : uniques, deux indices, cachette où l'on peut marcher", () => {
  assert.equal(ENIGMES.length, 40); assert.equal(new Set(ENIGMES.map((e) => e.id)).size, 40); assert.equal(new Set(ENIGMES.map((e) => e.enigme)).size, 40);
  for (const e of ENIGMES) { assert.equal(e.indices.length, 2, e.id); assert.ok(e.enigme.length < 260, e.id); assert.ok(placeProche(e.x, e.z, 2.4), e.id + " : hors d'atteinte"); }
});
test("12 parcours : autant d'étapes que de lettres, longueur du genre, pas de mot tout fait", () => {
  assert.equal(CH.PARCOURS.length, 12); for (const g of ["court", "moyen", "long"]) assert.equal(CH.PARCOURS.filter((p) => p.genre === g).length, 4);
  for (const p of CH.PARCOURS) { assert.equal(p.etapes.length, p.mot.length, p.titre); assert.equal(new Set(p.etapes.map((e) => e.id)).size, p.etapes.length); const l = CH.demarrer(p, 0).lettres; assert.notEqual(l.join(""), p.mot); assert.deepEqual([...l].sort(), [...p.mot].sort()); assert.ok(p.longueur < 2800); assert.deepEqual(CH.valider(p).erreurs, [], p.titre); assert.ok(placeProche(p.coffre.x, p.coffre.z, 3)); }
});
test("une chasse du départ au coffre, avec indices et mauvais mot", () => {
  const p = CH.PARCOURS[0], c = CH.demarrer(p, 100, 2); assert.equal(CH.etape(c), p.etapes[2]); assert.equal(CH.demanderIndice(c, 110), false, "trop tôt"); assert.equal(CH.demanderIndice(c, 121), true); assert.equal(CH.aides(c).textes.length, 1);
  assert.equal(CH.chercher(c, { x: CH.etape(c).x + 9, z: CH.etape(c).z }, "a", 122), null); assert.equal(CH.chercher(c, CH.etape(c), "a", 122).gain, 90); for (let i = 1; i < p.etapes.length; i++) assert.ok(CH.chercher(c, CH.etape(c), "b", 130)); assert.equal(c.phase, "mot"); assert.equal(CH.cible(c), null);
  assert.equal(CH.essayerMot(c, "ZZZZ"), false); assert.equal(CH.essayerMot(c, p.mot.toLowerCase()), true); assert.equal(CH.ouvrir(c, { x: 0, z: 0 }, "b", 140), false); assert.equal(CH.ouvrir(c, p.coffre, "b", 140), true); assert.equal(c.points, 90 + 100 * (p.etapes.length - 1) - 5 + 100); assert.equal(c.phase, "fini");
  const d = CH.demarrer(p, 0); [21, 46, 76, 106].forEach((t) => assert.ok(CH.demanderIndice(d, t))); assert.ok(CH.aides(d).chaleur && CH.aides(d).plan); assert.equal(CH.attente(d, 200), null); assert.deepEqual([200, 100, 50, 20, 2].map(CH.temperature), ["glacial", "froid", "tiède", "chaud", "brûlant"]);
});
test("équipes : tout le monde a la sienne, à un joueur près", () => { for (let n = 1; n <= 16; n++) { const r = CH.repartir(Array.from({ length: n }, (_, i) => "j" + i)); assert.equal(r.flat().length, n); assert.ok(r.length <= CH.EQUIPES.length); assert.ok(Math.max(...r.map((e) => e.length)) - Math.min(...r.map((e) => e.length)) <= 1); } });
test("chasse maison : gardée, relue, et les fichiers abîmés sont expliqués", () => {
  const e = (x) => ({ nom: "Ici", enigme: "Où suis-je ?", indices: ["a", "", "trop"], x, z: 2 }), c = { titre: "La nôtre", mot: "été", etapes: [e(-30), e(-20), e(-10)], coffre: { x: -34, z: 0, nom: "La rosace" }, final: "Bravo" }, m = memoire();
  assert.deepEqual(CH.valider(c).erreurs, []); assert.equal(CH.valider(c).chasse.mot, "ETE"); assert.equal(CH.valider(c).chasse.etapes[0].indices.length, 1); assert.equal(CH.maChasse(), null); assert.ok(CH.ecrireChasses({ liste: [{}, c], choisie: 1 })); assert.equal(CH.maChasse().titre, "La nôtre");
  assert.equal(CH.valider({ ...c, mot: "deux" }).erreurs.length, 1); assert.equal(CH.valider({ ...c, coffre: null }).erreurs.length, 1); assert.equal(CH.valider({ ...c, etapes: [{ x: 9999, z: 0, enigme: "<b>" }], mot: "" }).erreurs.length, 1); for (const x of [null, 3, "x", [], { etapes: "x" }, { etapes: [null] }]) assert.ok(CH.valider(x).erreurs.length); m.set("villers_chasses", "{abîmé"); assert.deepEqual(CH.lireChasses(), { liste: [], choisie: 0 }); delete globalThis.localStorage;
  const t = CH.demarrer(CH.valider({ ...c, mot: "" }).chasse, 0); for (let i = 0; i < 3; i++) CH.chercher(t, CH.etape(t), "a", 1); assert.equal(t.phase, "coffre", "sans mot, on file au coffre");
});
test("30 ammonites à chaque tour, atteignables, à l'écart les unes des autres, gardées", () => {
  for (const tour of [0, 1, 2, 3, 4]) { const l = AM.cachettes(tour); assert.equal(l.length, AM.NOMBRE, "tour " + tour); for (const a of l) { assert.ok(libre(a.x, a.z, 0.4) && atteignable(a.x, a.z)); assert.ok(l.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 20)); } }
  assert.notDeepEqual(AM.cachettes(0), AM.cachettes(1)); assert.deepEqual(AM.cachettes(2), AM.cachettes(2)); memoire(); const l = AM.cachettes(0), e = AM.lire(); assert.equal(AM.ramasser(e, l, l[4], "ami"), 4); assert.equal(AM.ramasser(e, l, l[4], "ami"), -1); AM.ecrire(e); assert.deepEqual(AM.lire().vues, [4]); assert.deepEqual(AM.tourSuivant(e), { tour: 1, vues: [], qui: { ami: 1 } }); delete globalThis.localStorage;
});
