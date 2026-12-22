// Mesures du dynamisme sur des courses simulées (8 pilotes automatiques) : GPU=1 node mesures.mjs [pistes] [graines]
// dépassements par minute, écart premier-dernier, temps passé seul (plus de 3 s de tout le monde), durée entre deux événements d'un pilote, durée des courses.
// RACINE = autre copie du site, pour comparer avant et après. Le hasard, le pilote et l’heure du décor sont fixés : le même code donne les mêmes courses (parfois une variante sur les premiers circuits de la liste).
import { ouvrir, args, pistes, kart } from "./outil.mjs";
const graines = +(args[1] || 2), t0 = Date.now(), nav = await ouvrir(), tv = await kart(nav), tot = [];
for (const t of pistes(args[0])) for (let g = 1; g <= graines; g++) {
  const r = await tv.ev(([t, g]) => {
    let s = g * 7919 + t * 104729 + 1; const vrai = Math.random; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    try {
      VK.gpRace = 0; VK.equipe = null; VK.track = t; VK.t = 0; Object.assign(VK.slots[0], { char: "astrid", cfg: { b: "classique", w: "standard", g: "delta" }, gone: false }); VK_start(true); VK.slots[0].gone = true; VK_sim(0.1);
      const K = VK.karts, pas = 0.1, seuls = K.map(() => 0), der = K.map(() => 0), ec = [], av = K.map((k) => ({ pl: k.place, b: 0, s: 0, it: null, a: false })); let dep = 0, n = 0, course = 0, tete = 0, lead = null; K.forEach((k) => { k.human = -1; });
      const parType = { depasse: 0, turbo: 0, choc: 0, objet: 0, saut: 0 };
      while (VK.phase === "race" && VK.raceT < 400 && !K.every((k) => k.finished)) { VK_sim(pas); const enc = K.filter((k) => !k.finished); course += enc.length * pas; if (K.some((k) => k.finished)) { if (enc.length === 0) break; continue; } n++;
        const o = K.slice().sort((a, b) => b.dist - a.dist), vm = K.reduce((a, k) => a + Math.max(8, k.v), 0) / 8; ec.push((o[0].dist - o[7].dist) / vm); if (lead && lead !== o[0]) tete++; lead = o[0];
        K.forEach((k, i) => { const q = av[i], pr = Math.min(...K.filter((x) => x !== k).map((x) => Math.abs(x.dist - k.dist))) / Math.max(12, k.v); if (pr > 3) seuls[i] += pas;
          const e = []; if (k.place < q.pl) { dep += q.pl - k.place; e.push("depasse"); } if (k.boost > 0 && !(q.b > 0)) e.push("turbo"); if (k.spin > 0 && !(q.s > 0)) e.push("choc"); if (k.item && !q.it) e.push("objet"); if (k.rampAir && !q.a) e.push("saut");
          e.forEach((x) => parType[x]++); if (e.length) der[i]++; Object.assign(q, { pl: k.place, b: k.boost, s: k.spin, it: k.item, a: k.rampAir }); }); }
      const f = K.map((k) => k.finishTime || 999).sort((a, b) => a - b), dur = n * pas;
      return { t, g, id: VK.T.def.id, depMin: dep / dur * 60, tete: tete / dur * 60, ecart: ec.reduce((a, b) => a + b, 0) / ec.length, ecartFin: f[7] - f[0], seul: seuls.reduce((a, b) => a + b, 0) / 8 / dur * 100, evt: dur * 8 / der.reduce((a, b) => a + b, 0), premier: f[0], dernier: f[7], parMin: Object.fromEntries(Object.entries(parType).map(([k, v]) => [k, +(v / 8 / dur * 60).toFixed(1)])) };
    } finally { Math.random = vrai; }
  }, [t, g]);
  tot.push(r); const x = (v, d = 1) => v.toFixed(d).padStart(6);
  console.log(String(r.t).padStart(2), r.id.padEnd(9), "dép/min", x(r.depMin), "| tête/min", x(r.tete), "| écart moyen", x(r.ecart), "s | à l'arrivée", x(r.ecartFin), "s | seul", x(r.seul), "% | évén. toutes les", x(r.evt), "s | premier", x(r.premier), "dernier", x(r.dernier), JSON.stringify(r.parMin));
}
const m = (k) => (tot.reduce((a, r) => a + r[k], 0) / tot.length).toFixed(1);
console.log("MOYENNE dép/min", m("depMin"), "| tête/min", m("tete"), "| écart", m("ecart"), "| arrivée", m("ecartFin"), "| seul", m("seul"), "% | évén.", m("evt"), "s | premier", Math.min(...tot.map((r) => r.premier)).toFixed(0) + "–" + Math.max(...tot.map((r) => r.premier)).toFixed(0), "| dernier max", Math.max(...tot.map((r) => r.dernier)).toFixed(0), "| " + ((Date.now() - t0) / 1000).toFixed(0) + " s");
await nav.fermer(); process.exit(0);
