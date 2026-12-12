// Manches complètes entre bots, sans navigateur : node outils/partie-bots.mjs
// Affiche durée, vainqueur, morts (suicides, chutes de la mort subite, victimes des crabes), poussées, points
// et temps de calcul par pas (simulation + bots, comme dans la boucle de la télé).
import { pathToFileURL } from "node:url"; import { dirname, join } from "node:path";
const base = pathToFileURL(join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..")).href;
const { creerPartie, step, pointsManche } = await import(base + "/sim.js");
const { creerBot, penserBot } = await import(base + "/bots.js");
const { R } = await import(base + "/regles.js");
let sansVainqueur = 0;
for (const [n, niv, graine] of [[2, 1, 3], [4, 1, 9], [8, 2, 13], [12, 1, 17], [20, 1, 25], [20, 0, 25], [20, 2, 31]]) {
  const s = creerPartie(Array.from({ length: n }, (_, i) => ({ id: "b" + i })), graine);
  const mem = s.joueurs.map(() => creerBot(niv));
  const c = { mort: 0, suicide: 0, tueChute: 0, tueCrabe: 0, pose: 0, pousse: 0, lancer: 0, bonus: 0 };
  let pire = 0, pas = 0, debutMS = null, t0 = performance.now(); const durees = [];
  for (let t = 0; t < 60 * 300 && s.phase !== "fin"; t++) {
    const a = performance.now();
    const e = {}; s.joueurs.forEach((p, i) => (e[p.id] = penserBot(s, p, mem[i])));
    const evs = step(s, e);
    if (s.phase === "jeu") { const d = performance.now() - a; durees.push(d); pire = Math.max(pire, d); pas++; }
    for (const ev of evs) {
      if (ev.type === "mort") { c.mort++; if (ev.chute) c.tueChute++; else if (ev.qui === ev.par) c.suicide++; else if (ev.par >= 0 && !s.joueurs[ev.par].vivant && ev.par !== ev.qui) c.tueCrabe++; }
      if (ev.type in c && ev.type !== "mort") c[ev.type]++;
      if (ev.type === "mortSubite") debutMS = s.temps - R.COMPTE_A_REBOURS;
    }
  }
  const ms = (performance.now() - t0) / Math.max(1, pas), med = durees.sort((x, y) => x - y)[durees.length >> 1] || 0;
  if (s.gagnant < 0) sansVainqueur++;
  const pts = pointsManche(s).map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([i, v]) => `#${i}:${v}`).join(" ");
  console.log(`N=${n} niv=${niv} fin à ${(s.temps - R.COMPTE_A_REBOURS).toFixed(0)}s/${s.duree}s` +
    ` mort subite ${debutMS != null ? "à " + debutMS.toFixed(0) + "s" : "non"} gagnant=${s.gagnant}` +
    ` | morts=${c.mort} suicides=${c.suicide} chutes=${c.tueChute} par crabes=${c.tueCrabe}` +
    ` | bombes=${c.pose} poussées=${c.pousse} lancers=${c.lancer} bonus=${c.bonus}` +
    ` | points ${pts} | ${ms.toFixed(3)} ms/pas (médiane ${med.toFixed(3)}, pire ${pire.toFixed(2)} ms)`);
}
console.log(sansVainqueur ? `${sansVainqueur} manche(s) sans vainqueur` : "Toutes les manches ont un vainqueur");
