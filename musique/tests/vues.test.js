import test from "node:test"; import assert from "node:assert/strict";
import { AIRS } from "../airs.js"; import { arrangementsDuNiveau } from "../partition.js"; import { Partie, creerManches, faireEquipes } from "../regles.js"; import { vuePour } from "../vues.js";
const graine = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test("aucun titre ne part vers un téléphone avant la révélation, sauf au DJ, au fredonneur, et à tous pendant le vote", () => {
  const vues = new Set();
  for (let s = 1; s < 160; s++) {
    const a = graine(s * 7919), js = ["a", "b", "c", "d", "e"], p = new Partie({ joueurs: js, chef: () => "a", juge: ["tournant", "chef", "vote"][s % 3], equipes: s % 2 ? faireEquipes(js, 2, a) : {}, manches: creerManches({ nombre: 8, source: ["airs", "tout", "fredonne"][s % 3], epreuve: "melange", niveau: 3, joueurs: js, airs: AIRS, pistes: [], arrangements: arrangementsDuNiveau(3), alea: a }) });
    let t = 0; p.demarrer(0);
    while (p.phase !== "fin") {
      t += 400; p.pret = true; p.tick(t); if (a() < 0.12) p.buzz(js[Math.floor(a() * 5)], t); if (a() < 0.1) p.message(p.dj, { t: "juge", ok: a() < 0.5, m: p.i }, t); if (a() < 0.4 && p.manche) p.message(js[Math.floor(a() * 5)], { t: "rep", i: Math.floor(a() * 6), m: p.i }, t);
      const m = p.manche; for (const c of js) {
        const v = vuePour(p, c, { nom: (x) => "Joueur " + x, chef: "a", fin: 1 }), txt = JSON.stringify(v); assert.ok(v && v.type && v.cle !== undefined); vues.add(v.type); assert.ok(!("bonne" in v) && !txt.includes("\"bonne\""));
        if (!m || !["annonce", "secret", "ecoute", "parole"].includes(p.phase) || c === p.dj && p.phase !== "annonce") continue;
        const titre = (m.morceau || {}).titre; if (titre && !v.choix) assert.ok(!txt.includes(JSON.stringify(titre).slice(1, -1)), p.phase + " " + m.type + " : " + txt);
        if (v.choix) assert.ok(!v.trouve || p.trouve[c]);
      }
    }
  }
  for (const v of ["reponses", "ecrire", "buzzer", "dj", "juge", "parle", "vote", "secret", "revele", "points", "equipe", "attente"]) assert.ok(vues.has(v), "vue jamais vue : " + v);
});
