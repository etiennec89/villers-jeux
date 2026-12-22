// Temps d'image, appels de dessin et triangles à 1, 2 et 4 joueurs : GPU=1 SANS_VSYNC=1 node fluidite.mjs [pistes] [joueurs] [secondes]
// Images en 1920×1080, qualité automatique bloquée (on mesure le vrai coût). RACINE = autre copie du site pour comparer.
import { ouvrir, wait, args, pistes, kart } from "./outil.mjs";
const nav = await ouvrir(), tv = await kart(nav, { l: 1920, h: 1080, joueurs: 0 });
await tv.ev(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); await tv.ev(() => { window.VK_sansBaisse = !0; window.VK_autopilot = true; VK_want(4); for (let i = 0; i < 4; i++) { VK.slots[i] = { pid: "clavier" + i, kb: true, char: ["astrid", "luc", "judith", "simon"][i], step: 3, cfg: { b: ["classique", "bolide", "buggy", "savon"][i], w: "standard", g: "delta" }, input: {} }; } });
for (const t of pistes(args[0] || "9")) for (const n of (args[1] || "1,2,4").split(",").map(Number)) {
  await tv.ev(([t, n]) => { VK.want = n; VK.track = t; VK_start(true); }, [t, n]); await tv.attendre(() => !VK.loading, undefined, 90000);
  await tv.ev(() => { VK_sim(4); }); await wait(900);
  const r = await tv.ev((sec) => new Promise((ok) => { const I = VK_renderer.info; I.autoReset = false; const d = [], c = [], tr = []; let av = performance.now(); const t0 = av; I.reset();
    const f = () => { const x = performance.now(); d.push(x - av); av = x; c.push(I.render.calls); tr.push(I.render.triangles); I.reset(); if (x - t0 < sec * 1000) requestAnimationFrame(f); else { I.autoReset = true; d.shift(); c.shift(); tr.shift(); const s = d.slice().sort((a, b) => a - b), m = (l) => l.reduce((a, b) => a + b, 0) / l.length; ok({ moy: m(d), med: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], appels: Math.round(m(c)), tri: Math.round(m(tr) / 1000), pr: VK_renderer.getPixelRatio() }); } }; requestAnimationFrame(f); }), +(args[2] || 5));
  console.log("circuit", t, "|", n, "joueur(s) | moyenne", r.moy.toFixed(1), "ms | médiane", r.med.toFixed(1), "| 95 %", r.p95.toFixed(1), "| appels", r.appels, "| triangles", r.tri + " k | définition", r.pr.toFixed(2));
}
await nav.fermer(); process.exit(0);
