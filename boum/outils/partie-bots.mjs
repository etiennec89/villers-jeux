// Manches complètes entre bots, sans navigateur : node outils/partie-bots.mjs
// Affiche durée, vainqueur, morts (dont suicides), bombes, bonus et temps de calcul.
import { pathToFileURL } from "node:url"; import { dirname, join } from "node:path";
const base = pathToFileURL(join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..")).href;
const { creerPartie, step } = await import(base + "/sim.js");
const { creerBot, penserBot } = await import(base + "/bots.js");
for (const [n, niv] of [[4,1],[8,2],[20,1],[20,0]]) {
  const s = creerPartie(Array.from({length:n},(_,i)=>({id:"b"+i})), 5+n);
  const mem = s.joueurs.map(()=>creerBot(niv));
  let morts=[], poses=0, bonus=0, t0=performance.now();
  for (let t=0;t<60*300 && s.phase!=="fin";t++){
    const e={}; s.joueurs.forEach((p,i)=>e[p.id]=penserBot(s,p,mem[i]));
    for (const ev of step(s,e)) { if(ev.type==="mort") morts.push([+(s.temps).toFixed(1), ev.qui===ev.par?"suicide":"tué"]); if(ev.type==="pose")poses++; if(ev.type==="bonus")bonus++; }
  }
  const sui = morts.filter(m=>m[1]==="suicide").length;
  console.log(`N=${n} niv=${niv} fin à ${s.temps.toFixed(0)}s gagnant=${s.gagnant} morts=${morts.length} (suicides ${sui}) bombes=${poses} bonus=${bonus} 1re mort=${morts[0]?.[0]}s cpu=${(performance.now()-t0).toFixed(0)}ms`);
}
