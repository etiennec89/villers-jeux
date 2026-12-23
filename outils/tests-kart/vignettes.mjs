// Refait les images du choix du circuit (kart/vignettes/) avec le rendu actuel : GPU=1 node vignettes.mjs [pistes]   (à relancer quand un circuit change)
import { ouvrir, wait, args, pistes, RACINE, RESERVE } from "./outil.mjs"; import { copyFileSync } from "node:fs"; import { join } from "node:path";
const VUE = { celeste: [0.985, 45, 26, 22], villers: [0.02, 34, 9, 17] }; // réglages par circuit : [fraction du tour, recul, côté, hauteur]
Object.assign(VUE, JSON.parse(process.env.VUE || "{}"));
const nav = await ouvrir(), tv = await nav.onglet("kart/index.html" + RESERVE, { l: 560, h: 420 }); await tv.attendre(() => !!window.VK_kb); await tv.ev(() => VK_modeles().then(() => 1)); await tv.ev(() => { VK_want(1); VK_kb(); window.VK_autopilot = true; });
for (const t of pistes(args[0])) {
  await tv.ev((t) => { VK.track = t; VK_start(true); }, t); await tv.attendre(() => !VK.loading, undefined, 60000); const id = await tv.ev(() => VK.T.def.id);
  await tv.ev((v) => { VK_sim(0.2); ["#hud", "#titlecard", "#lights", "#skip", "#count", "#status", "#mute"].forEach((q) => { const e = document.querySelector(q); if (e) e.style.visibility = "hidden"; }); document.querySelectorAll("a, button").forEach((e) => (e.style.visibility = "hidden"));
    const T = VK.T, s = T.wrapS(v[0] * T.LL), U = T.frame(s).U, a = T.posAt(T.wrapS(s - v[1]), v[2], v[3]), b = T.posAt(T.wrapS(s + 40), 0, 0); VK.aerial = [a.x, a.y, a.z, b.x, b.y, b.z]; }, VUE[id] || await tv.ev(() => VK.T.def.vignette) || [0.035, 24, 20, 15]);
  await wait(700); { const f = await tv.photo(id + ".jpg"); if (!process.env.ESSAI) copyFileSync(f, join(RACINE, "kart/vignettes", id + ".jpg")); }; await tv.ev(() => { VK.aerial = null; });
}
await nav.fermer(); process.exit(0);
