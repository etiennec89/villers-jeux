// Coût de rendu d'une image, appels de dessin et triangles à 1, 2 et 4 joueurs : GPU=1 node fluidite.mjs [pistes] [joueurs]   (SANS_VSYNC=1 sature certaines cartes Intel : le contexte est perdu et tout tombe à 0)
// Images en 1920×1080, qualité automatique bloquée. Hasard fixé (mêmes robots, même course), trois moments par course ; pour chacun, on garde
// le dixième le plus rapide de 60 images, ce qui écarte le bruit des autres programmes. RACINE = autre copie du site, pour comparer.
import { ouvrir, wait, args, pistes, kart } from "./outil.mjs";
const nav = await ouvrir(), tv = await kart(nav, { l: 1920, h: 1080, joueurs: 0 });
await tv.ev(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); await tv.ev(() => { window.VK_sansBaisse = !0; window.VK_autopilot = true; VK_want(4); for (let i = 0; i < 4; i++) { VK.slots[i] = { pid: "clavier" + i, kb: true, char: ["astrid", "luc", "judith", "simon"][i], step: 3, cfg: { b: ["classique", "bolide", "buggy", "savon"][i], w: "standard", g: "delta" }, input: {} }; } });
const moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
for (const t of pistes(args[0] || "0,9")) for (const n of (args[1] || "1,2,4").split(",").map(Number)) { const ms = [], ap = [], tri = [];
  await tv.ev(([t, n]) => { let s = 99 + t; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; sessionStorage.clear(); VK.equipe = null; VK.want = n; VK.track = t; VK_start(true); }, [t, n]); await tv.attendre(() => !VK.loading, undefined, 90000);
  for (const sec of [6, 14, 14]) { await tv.ev((x) => { VK_sim(x); }, sec); await wait(700);
    const r = await tv.ev(() => new Promise((ok) => { const R = VK_renderer, gl = R.getContext(), px = new Uint8Array(4), I = R.info, rendre = R.render, d = []; let debut = null, a = 0; I.autoReset = false; R.render = function (s, c) { if (debut == null) debut = performance.now(); rendre.call(R, s, c); };
      const f = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (debut != null) d.push([performance.now() - debut, I.render.calls, I.render.triangles]); debut = null; I.reset(); // readPixels attend la fin du dessin
        if (++a < 60) requestAnimationFrame(f); else { R.render = rendre; I.autoReset = true; d.shift(); const s = d.map((x) => x[0]).sort((x, y) => x - y); ok([s[Math.floor(s.length * 0.1)], d.reduce((x, y) => x + y[1], 0) / d.length, d.reduce((x, y) => x + y[2], 0) / d.length]); } }; requestAnimationFrame(f); }));
    ms.push(r[0]); ap.push(r[1]); tri.push(r[2]); }
  console.log("circuit", t, "|", n, "joueur(s) | dessin", moy(ms).toFixed(1), "ms (" + ms.map((x) => x.toFixed(1)).join(" ") + ") | appels", Math.round(moy(ap)), "| triangles", Math.round(moy(tri) / 1000) + " k");
}
await nav.fermer(); process.exit(0);
