// Maniabilité vue du joueur (les robots corrigent tout, ils ne disent rien du ressenti). Usage : node conduite.mjs [circuits]
// Pour chaque circuit : angle pris en ligne droite manche à fond, puis dérapages dans de vrais virages, manche neutre / à moitié / à fond, SANS contre-braquer.
// Un bon réglage : 15 à 30° en 0,5 s de manche ; en virage, le dérapage manche neutre suit la route (écart faible) et manche à fond reste sous 55°.
import { ouvrir, args, pistes, kart } from "./outil.mjs";
const nav = await ouvrir(), tv = await kart(nav, { l: 640, h: 360 });
for (const t of pistes(args[0])) {
  await tv.ev((t) => VK_modeles(t).then(() => 1), t); await tv.ev((t) => { VK.track = t; window.VK_autopilot = true; VK_start(true); }, t); await tv.attendre(() => !VK.loading, undefined, 60000);
  console.log(await tv.ev(() => { VK_sim(5); VK.pause = true; const T = VK.T, k = VK.karts.find((q) => q.human === 0), sl = VK.slots[0], DEG = 57.3; window.VK_autopilot = false; window.VK_simule = true; sl.kb = false; sl.gone = false; sl.vu = 1e15;
    const autres = VK.karts.filter((q) => q !== k), ecarte = () => autres.forEach((q) => { q.d = 999; q.fall = 0; q.v = 0; });
    const ky = (s) => { let a = 0; for (let q = 0; q <= 24; q += 4) a += T.kyAt(T.wrapS(s + q)); return a / 7; };
    const essai = (s, cmd, duree) => { Object.assign(k, { s: T.wrapS(s), dist: s, d: 0, psi: 0, v: 33, h: 0, vh: 0, air: false, spin: 0, boost: 0, rocket: 0, driftDir: 0, dArm: true, dPrev: false, steerS: 0, turnNow: 0, fall: 0, slip: 0, charge: 0, wallN: 0, coins: 0, item: null, roulette: 0, ink: 0, shrink: 0 }); let mx = 0, bord = null, x = 0;
      const obs = T.obstacles.splice(0), boites = T.boxes.splice(0);
      for (; x < duree; x += 1 / 60) { sl.input = Object.assign({ s: 0, a: 1, b: 0, d: 0 }, cmd); ecarte(); VK_sim(1 / 60); if (Math.abs(k.psi) > Math.abs(mx)) mx = k.psi; if (bord == null && Math.abs(k.d) > T.halfAt(k.s)) bord = +x.toFixed(2); if (k.air || k.fall > 0) break; }
      T.obstacles.push(...obs); T.boxes.push(...boites); return { deg: Math.round(mx * DEG), d: +k.d.toFixed(1), bord }; };
    const plat = (s) => !(T.gapAt && [0, 10, 20, 40, 60].some((q) => T.gapAt(T.wrapS(s + q)))); const droit = [], virage = [];
    for (let s = 60; s < T.LL - 90; s += 12) { if (!plat(s)) continue; const a = Math.abs(ky(s)) * 33, b = Math.abs(ky(s + 24)) * 33; if (a < 0.05 && b < 0.05) droit.push(s); if (a > 0.42 && b > 0.42 && Math.sign(ky(s)) === Math.sign(ky(s + 24))) virage.push(s); }
    const pris = (l, n) => Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.floor(i * l.length / Math.min(n, l.length))]), moy = (l) => Math.round(l.reduce((a, b) => a + b, 0) / (l.length || 1));
    const D = pris(droit, 4), V = pris(virage, 6), res = (nom, l) => `${nom} : ${moy(l.map((r) => Math.abs(r.deg)))}° (max ${Math.max(0, ...l.map((r) => Math.abs(r.deg)))}°), hors route ${l.filter((r) => r.bord != null).length}/${l.length}`;
    /* ky > 0 : la route fuit vers la gauche du kart, on braque à l’opposé */ const vir = (nom, m, d) => res(nom, V.map((s) => essai(s, { s: -m * Math.sign(ky(s)), d }, 1.4)));
    return [T.def.id, res("droit, à fond 0,5 s", D.map((s) => essai(s, { s: 1 }, 0.5))), res("droit, mi-manche 0,5 s", D.map((s) => essai(s, { s: 0.5 }, 0.5))), res("droit, dérapage à fond 1 s", D.map((s) => essai(s, { s: 1, d: 1 }, 1))), vir("virage, manche à moitié", 0.5, 0), vir("virage, manche à fond", 1, 0), vir("virage, dérapage puis manche relâchée", 0.37, 1), vir("virage, dérapage à fond", 1, 1)].join("\n   "); }));
}
await nav.fermer(); process.exit(0);
