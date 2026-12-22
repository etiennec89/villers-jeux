// Banc d'essai : le bot joue chaque niveau à 1, 2, 4 et 8. node creperie/tests/banc.mjs [délai] [niveau]
import { creerEtat, entree, avancer, seuils, etoiles, DT } from "../regles.js"; import { NIVEAUX, DUELS } from "../niveaux.js"; import { creerBot, jouerBot } from "../bot.js";
export function partie(niveau, n, graine = 1, opt = {}) {
  const e = creerEtat({ niveau, chefs: Array.from({ length: n }, (_, k) => ({ cle: "c" + k })), graine }), bots = new Map(e.chefs.map((c) => [c.cle, creerBot(opt)])); const cpt = {};
  while (!e.fini) { for (const c of e.chefs) entree(e, c.cle, jouerBot(e, c, bots, DT)); avancer(e); for (const v of e.ev) cpt[v.n] = (cpt[v.n] || 0) + 1; if (opt.voir) opt.voir(e, bots); }
  e.cpt = cpt; return e;
}
if (process.argv[1] && process.argv[1].endsWith("banc.mjs") && process.argv[2] !== "reperes") {
  const delai = +(process.argv[2] || 0.22), seul = process.argv[3];
  [...NIVEAUX, ...DUELS].forEach((N, k) => { if (seul != null && +seul !== k) return; for (const n of [1, 2, 4, 8]) { const r = [1, 2, 3].map((g) => partie(k < 8 ? k : N, n, g, { delai })); const s = seuils(N, n); console.log(String(k + 1).padStart(2), N.id.padEnd(11), "n=" + n, "étoiles", r.map((e) => etoiles(e)).join(""), "score", r.map((e) => e.score).join("/").padEnd(14), "seuils", s.join("/").padEnd(12), "servies", r.map((e) => e.servies + "/" + e.demandees).join(" "), "perdues", r[0].ratees, "brûlées", r[0].brulees, "volées", r[0].volees, "ouste", r[0].cpt.ouste || 0, "refus", r[0].cpt.refus || 0, "lancers", r[0].cpt.lancer || 0, "rien", r[0].cpt.rien || 0); } });
}
// node creperie/tests/banc.mjs reperes : recalcule la ligne « repere » de chaque niveau (médiane du bot sur 5 graines), à recopier dans niveaux.js
if (process.argv[2] === "reperes") { const med = (l) => l.sort((a, b) => a - b)[l.length >> 1]; [...NIVEAUX, ...DUELS].forEach((N, k) => console.log(N.id, JSON.stringify([1, 2, 4, 8].map((n) => Math.round(med([1, 2, 3, 4, 5].map((g) => partie(k < 8 ? k : N, n, g).score)) / 10) * 10)))); process.exit(0); }
