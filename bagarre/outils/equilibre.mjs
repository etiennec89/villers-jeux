// Équilibre des six styles : tournois de bots, tous de même niveau. node bagarre/outils/equilibre.mjs [matchs] [graine] [niveau]
// Affiche le taux de victoire par style (duels), la durée des matchs et la force par scène.
import { creerPartie, avancer } from "../sim.js"; import { creerBot } from "../bots.js"; import { STYLES, classer } from "../regles.js"; import { SCENES } from "../scenes.js"; import { pathToFileURL } from "node:url";
export function duel(a, b, scene, graine, niveau = "malin", o = {}) {
  const E = creerPartie({ joueurs: [{ cle: "a", style: a }, { cle: "b", style: b }], scene, graine, mode: "vies", vies: 3, duree: 240, compte: 0, ...o });
  const B = E.F.map((_, i) => creerBot(niveau, graine * 31 + i * 977)); while (E.phase !== "fini") avancer(E, B.map((q, i) => q.penser(E, i)));
  const r = classer(E); return { gagnant: r[0].rang === r[1].rang ? -1 : r[0].i, tics: E.tic, E };
}
/* n matchs ; chaque paire de styles différents revient autant que possible, des deux côtés */
export function tournoi(n, graine = 1, niveau = "malin") {
  const V = {}, J = {}, face = {}; STYLES.forEach((s) => { V[s.id] = J[s.id] = 0; }); let tics = 0, chutes = 0; const paires = [];
  STYLES.forEach((a, i) => STYLES.forEach((b, k) => { if (i !== k) paires.push([a.id, b.id]); }));
  for (let m = 0; m < n; m++) { const [a, b] = paires[m % paires.length], r = duel(a, b, SCENES[(m + Math.floor(m / paires.length)) % SCENES.length].id, graine * 1000 + m, niveau); J[a]++; J[b]++; tics += r.tics; chutes += r.E.F[0].chutes + r.E.F[1].chutes; const k = a + ">" + b; face[k] = face[k] || [0, 0]; face[k][1]++; if (r.gagnant < 0) { V[a] += 0.5; V[b] += 0.5; face[k][0] += 0.5; } else { V[[a, b][r.gagnant]]++; if (!r.gagnant) face[k][0]++; } }
  return { taux: Object.fromEntries(STYLES.map((s) => [s.id, V[s.id] / J[s.id]])), J, duree: tics / n / 60, chutes: chutes / n, face };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = +(process.argv[2] || 200), g = +(process.argv[3] || 1), niv = process.argv[4] || "malin", t0 = Date.now(), r = tournoi(n, g, niv);
  console.log(`${n} duels, bots « ${niv} », ${((Date.now() - t0) / 1000).toFixed(1)} s ; durée moyenne ${r.duree.toFixed(0)} s, ${r.chutes.toFixed(1)} baignades par match`);
  for (const s of STYLES) console.log(`  ${s.nom.padEnd(10)} ${(r.taux[s.id] * 100).toFixed(1)} %   (${r.J[s.id]} matchs)`);
}
