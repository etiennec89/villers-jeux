// Tour de Villers : le raccourci de la baie fait gagner du temps à marée basse et en fait perdre à marée haute. Usage : node raccourci.mjs
import { ouvrir, kart, bilan } from "./outil.mjs";
const t0 = Date.now(), nav = await ouvrir(), tv = await kart(nav), pb = [];
await tv.ev(() => { window.VK_autopilot = true; VK.track = 12; VK_start(true); VK_sim(0.1); });
const passer = (cible, heure) => tv.ev(([cible, heure]) => { const T = VK.T, k = VK.karts.find((q) => q.human === 0), a = T.baieS - 20, b = a + 196; VK.karts.forEach((q) => { if (q !== k) { q.dist = k.dist; q.d = -10; q.gel = 999; } });
  Object.assign(k, { dist: a, s: a, d: cible ? 11 : 0, psi: 0, v: 38, item: null, roulette: 0, boost: 0, spin: 0, driftDir: 0, h: 0, air: false }); VK.t = heure; let t = 0, noye = 0, dmax = 0, ouv = 0;
  while (k.dist < b && t < 30) { const x = k.dist - a, but = cible && x > 14 && x < 150 ? cible : cible ? 11 : 0; k.item = null; k.roulette = 0; k.spin = 0; k.psi = Math.atan2(but - k.d, 16); VK_sim(1 / 60); t += 1 / 60; noye += k.noye ? 1 / 60 : 0; dmax = Math.max(dmax, k.d); ouv += T.ouverte() ? 1 / 60 : 0; }
  return { t: +t.toFixed(2), noye: +noye.toFixed(2), dmax: +dmax.toFixed(1), v: Math.round(k.v), ouvert: +ouv.toFixed(1) }; }, [cible, heure]);
const route = await passer(0, 39), basse = await passer(30, 39), haute = await passer(30, 18); console.log("par la route", route, "\ncoupé à marée basse", basse, "\ncoupé à marée haute", haute);
if (!(basse.t < route.t - 0.4)) pb.push("le raccourci ne fait pas gagner de temps à marée basse"); if (!(haute.t > route.t + 0.4)) pb.push("le raccourci n'est pas pénalisé à marée haute"); if (basse.noye) pb.push("noyé à marée basse");
// l'annonce ne ment jamais : quand elle dit de couper, le sable reste sec jusqu'à la sortie
const an = await tv.ev(() => { const T = VK.T; let ouv = 0, faux = 0; for (let t = 0; t < 40; t += 0.25) { T.update(200 + t); if (!T.ouverte(2)) continue; ouv++; let n = 0; for (let u = 2; u <= 7; u += 0.5) { T.update(200 + t + u); for (let s = T.baieS; s < T.baieS + 156; s += 6) for (const d of [14, 20, 26, 31]) if (T.plage(s, d) === 2) n++; } if (n) faux++; } return { ouvert: Math.round(ouv / 1.6) + " % du temps", faux }; });
console.log("annonce", an); if (an.faux) pb.push("l'annonce invite à couper alors que la mer remonte"); if (parseInt(an.ouvert) < 30) pb.push("raccourci trop rarement ouvert");
await bilan(nav, pb, t0);
