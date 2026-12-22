// Statistiques de manches entre bots, sans navigateur, réparties sur les cœurs de la machine (moins d'une minute).
// node outils/statistiques.mjs [effectifs=2,4,8,20,32] [lieux=tous] [mode=solo|equipes|couronne] [manches=8] [niveau=1]
// Pour chaque effectif et chaque lieu : durée médiane, moment où la moitié des joueurs est éliminée, part de joueurs tués par
// leur propre bombe (dont « seul » : sans qu'aucun voisin n'ait posé, poussé ou lancé quoi que ce soit autour ; le reste, ce sont
// des joueurs piégés), part tuée par le décor (éboulis, hors mort subite), manches nulles.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"; import { availableParallelism } from "node:os";
import { creerPartie, step } from "../sim.js"; import { creerBot, penserBot } from "../bots.js"; import { R } from "../regles.js"; import { LIEUX } from "../arenes.js";

export function jouerManche({ n, lieu, mode, graine, niveau, equipes = 2 }) {
  const s = creerPartie(Array.from({ length: n }, (_, i) => ({ id: "b" + i, equipe: mode === "equipes" ? i % equipes : undefined })), graine, { lieu, mode });
  const mem = s.joueurs.map((_, i) => creerBot(niveau, graine * 97 + i));
  const r = { n, lieu, duree: 0, demi: null, suicides: 0, decor: 0, morts: 0, seuls: 0, nulle: false, ms: false, ev: {} };
  const gestes = [];
  while (s.phase !== "fin") {
    const e = {}; s.joueurs.forEach((p, i) => (e[p.id] = penserBot(s, p, mem[i])));
    for (const x of step(s, e)) {
      if (x.type === "pose" || x.type === "pousse" || x.type === "atterrissage") gestes.push([s.tick, x.x, x.y, x.par]);
      r.ev[x.type] = (r.ev[x.type] || 0) + 1;
      if (x.type === "mort") { r.morts++; if (x.par === x.qui) {
        const p = s.joueurs[x.qui]; r.suicides++;
        if (!gestes.some(([t, gx, gy, par]) => par !== x.qui && t >= s.tick - 220 && Math.abs(gx - p.x) + Math.abs(gy - p.y) < 9)) r.seuls++;
      } if (x.chute && !s.ms) r.decor++; if (r.morts === Math.ceil(n / 2)) r.demi = s.temps - R.COMPTE_A_REBOURS; }
      if (x.type === "mortSubite") r.ms = true;
    }
  }
  r.duree = s.temps - R.COMPTE_A_REBOURS; r.nulle = s.gagnant < 0; r.regne = Math.max(...s.joueurs.map((p) => p.regne));
  return r;
}
export const mediane = (l) => { const t = l.filter((x) => x != null).sort((a, b) => a - b); return t.length ? t[t.length >> 1] : 0; };

if (!isMainThread && workerData && workerData.stat) for (const t of workerData.taches) parentPort.postMessage(jouerManche(t));
else if (isMainThread && process.argv[1] && process.argv[1].endsWith("statistiques.mjs")) {
  const [eff = "2,4,8,20,32", lx = "tous", mode = "solo", nb = "8", niveau = "1"] = process.argv.slice(2);
  const lieux = lx === "tous" ? LIEUX.map((l) => l.id) : lx.split(","), taches = [];
  for (const n of eff.split(",").map(Number)) for (const lieu of lieux) for (let k = 0; k < +nb; k++) taches.push({ n, lieu, mode, graine: 100 + k, niveau: +niveau });
  taches.sort((a, b) => b.n - a.n); // les plus longues d'abord, distribuées tour à tour
  const T = Math.min(8, Math.max(2, availableParallelism() - 2)), res = [];
  await Promise.all(Array.from({ length: T }, (_, w) => new Promise((ok, ko) => {
    const wk = new Worker(new URL(import.meta.url), { workerData: { stat: true, taches: taches.filter((_, i) => i % T === w) } });
    wk.on("message", (m) => res.push(m)); wk.on("exit", ok); wk.on("error", ko);
  })));
  const ligne = (l, titre) => { const pc = (f) => (100 * l.reduce((a, r) => a + f(r), 0) / l.length).toFixed(0).padStart(3) + " %", d = l.map((r) => r.duree);
    console.log(`${titre.padEnd(18)} médiane ${mediane(d).toFixed(0).padStart(4)} s  [${Math.min(...d).toFixed(0)} à ${Math.max(...d).toFixed(0)}]  moitié éliminée ${mediane(l.map((r) => r.demi)).toFixed(0).padStart(3)} s  propre bombe ${pc((r) => r.suicides / r.n)} (seul ${pc((r) => r.seuls / r.n)})  décor ${pc((r) => r.decor / r.n)}  mort subite ${pc((r) => r.ms)}  nulles ${pc((r) => r.nulle)}${mode === "couronne" ? "  règne max " + mediane(l.map((r) => r.regne)).toFixed(0) + " s" : ""}`); };
  for (const n of eff.split(",").map(Number)) {
    for (const lieu of lieux) ligne(res.filter((r) => r.n === n && r.lieu === lieu), `N=${n} ${lieu}`);
    if (lieux.length > 1) ligne(res.filter((r) => r.n === n), `N=${n} TOUS`);
  }
}
