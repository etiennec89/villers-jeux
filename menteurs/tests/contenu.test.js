// Contenu du Dico : nombre, forme, leurres. node --test menteurs/tests/
import test from "node:test"; import assert from "node:assert/strict";
import { ENTREES, PAR_ID, THEMES } from "../contenu/index.js";
import { habiller, tropProche, proches, MAX_TEXTE, nettoyer } from "../regles.js";

test("au moins 200 entrées, identifiants uniques, chaque thème bien garni", () => {
  assert.ok(ENTREES.length >= 200, String(ENTREES.length)); assert.equal(Object.keys(PAR_ID).length, ENTREES.length);
  for (const c in THEMES) assert.ok(ENTREES.filter((e) => e.cat === c).length >= 40, c + " " + ENTREES.filter((e) => e.cat === c).length);
  const t = ENTREES.map((e) => e.titre); assert.equal(new Set(t).size, t.length);
});
test("forme : textes courts, un seul trou, deux leurres, rien qui trahisse la vraie réponse", () => {
  const pb = [];
  for (const e of ENTREES) {
    if (e.trou !== (e.titre.split("___").length === 2)) pb.push(e.id + " : trou"); if (!THEMES[e.cat] || !e.nature || e.leurres.length !== 2) pb.push(e.id + " : champs");
    if (e.titre.length > 150) pb.push(e.id + " : titre long " + e.titre.length); if (e.plus.length > 110) pb.push(e.id + " : note longue");
    for (const x of [e.vraie, ...e.leurres]) { if (!x || x.length > 62 || nettoyer(x) !== x || x[0] !== x[0].toUpperCase()) pb.push(e.id + " : " + x); if (!/^[\p{Lu}\d].*\.$/u.test(habiller(x, !e.trou))) pb.push(e.id + " habillé : " + habiller(x, !e.trou)); }
  }
  assert.deepEqual(pb, []);
});
test("la vraie réponse est reconnue par ses clés ; les leurres n'y ressemblent pas et diffèrent entre eux", () => {
  const pb = [];
  for (const e of ENTREES) {
    if (!tropProche(e.vraie, { ...e, vraie: "zzz" })) pb.push(e.id + " : clés « " + e.cles + " » ne reconnaissent pas « " + e.vraie + " »");
    for (const l of e.leurres) if (tropProche(l, e)) pb.push(e.id + " : leurre trop proche « " + l + " »");
    if (proches(...e.leurres)) pb.push(e.id + " : leurres jumeaux");
  }
  assert.deepEqual(pb, []);
});
test("les longueurs ne trahissent pas la vraie : sur l'ensemble, elle n'est ni la plus longue ni la plus courte à coup sûr", () => {
  let long = 0, court = 0; for (const e of ENTREES) { const l = e.leurres.map((x) => x.length); if (e.vraie.length > Math.max(...l)) long++; if (e.vraie.length < Math.min(...l)) court++; }
  assert.ok(long / ENTREES.length < 0.5, "la plus longue : " + long); assert.ok(court / ENTREES.length < 0.6, "la plus courte : " + court); assert.ok(MAX_TEXTE >= 60);
});
test("typographie : aucun signe qu'un joueur ne taperait pas (guillemets, &, parenthèses), il trahirait le Dico", () => {
  assert.deepEqual(ENTREES.flatMap((e) => [e.vraie, ...e.leurres]).filter((x) => /[«»“”"&()[\];:…–—]/.test(x)), []);
});
/* relecture : autres réponses exactes, à refuser comme la vraie, sinon un ami « piégé » aurait en fait raison ; et mensonges naturels, à laisser passer */
const par = (t) => ENTREES.find((e) => e.titre.startsWith(t));
test("les autres réponses exactes sont refusées", () => {
  for (const [t, x] of [["Coquecigrue", "Oiseau imaginaire"], ["Bélître", "Un mendiant"], ["Blatérer", "Crier comme un bélier"], ["Viatique", "Communion donnée aux mourants"], ["Cuistre", "Valet de collège"], ["Boujou", "Bonjour"], ["Moque", "Une mouche"], ["Vignot", "Ajonc épineux"], ["Locher", "Vaciller"], ["Bourdelot", "Poire cuite dans une pâte"], ["Loure", "Danse lente"],
    ["Réticule", "Croix dans un viseur"], ["Poulaine", "Toilettes d'un navire"], ["Vinaigrette", "Petit flacon de sels"], ["Pour rester ensemble", "S'enroulent dans les algues"], ["Selon une loi anglaise", "Les baleines"], ["Quand il fait très chaud", "Penche un peu"], ["En Suisse", "Perroquet"], ["Le 3 septembre 1967", "Circuler à droite"], ["Au Japon, on vend", "En forme de cœur"], ["La pieuvre", "Coeurs"], ["La planète Vénus", "Faire un tour sur elle-même"]])
    assert.ok(tropProche(x, par(t)), t + " / " + x);
});
test("les mensonges naturels passent", () => {
  for (const [t, x] of [["L’ouvre-boîte", "Après un pique-nique raté"], ["En 1896", "Vingt-quatre heures"], ["Esperluette", "Petit geste de la main et du pied"], ["Esperluette", "Lettre d'amour très courte"], ["Au Japon, à la Saint-Valentin", "On mange du chocolat blanc"]]) assert.ok(par(t) && !tropProche(x, par(t)), t + " / " + x);
});
test("faits corrigés à la relecture : plus de formulation inexacte", () => {
  const tout = ENTREES.map((e) => e.titre + " " + e.vraie + " " + e.leurres.join(" ")).join("\n");
  assert.ok(!/Vénus, une journée/.test(tout), "le jour solaire de Vénus est plus court que son année : c'est sa rotation qui est plus longue"); assert.ok(!/évanouis|marmites/.test(tout), "leurres qui étaient de vrais sens de vinaigrette et de cuistre");
  assert.equal(par("La crevette").nature, "proverbe mexicain"); assert.ok(!/propose ses instructions/.test(tout), "distributeur du Vatican : au passé");
});
