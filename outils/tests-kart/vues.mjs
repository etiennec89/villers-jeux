// Vues choisies d'un circuit, sans course : GPU=1 node vues.mjs <piste> <vue> [vue…]   vue = fraction du tour[:recul:côté:hauteur[:visée devant]]
// ou « m:eglise » (un bâtiment posé par abords.js, vu de face) ou « ciel[:hauteur] » (tout le circuit, vu d'en haut). T0=<secondes> fixe l'heure du décor (marée). ADRESSE = suite de l'adresse. Fichiers dans SORTIE.
// Toutes les vues sont aussi réunies dans planche.jpg.
import { ouvrir, wait, args, pistes, RESERVE } from "./outil.mjs"; import { readFileSync } from "node:fs";
const fichiers = [], nav = await ouvrir(), t = pistes(args[0])[0], tv = await nav.onglet("kart/index.html" + (process.env.ADRESSE || RESERVE), { l: +(process.env.L || 1280), h: +(process.env.H || 720) }); await tv.attendre(() => !!window.VK_kb);
await tv.ev((t) => { window.VILLERS_MARIAGE && VILLERS_MARIAGE.definir({}); window.VK_sansBaisse = true; window.VK_autopilot = true; VK_want(1); VK_kb(); return VK_modeles(t).then(() => 1); }, t);
await tv.ev((t) => { VK.track = t; VK_start(true); VK_sim(0.1); }, t); await tv.attendre(() => !VK.loading, undefined, 60000);
await tv.ev((T0) => { ["#hud", "#titlecard", "#lights", "#skip", "#count", "#status", "#mute"].forEach((q) => { const e = document.querySelector(q); if (e) e.style.visibility = "hidden"; }); if (T0) VK.t = +T0; }, process.env.T0 || 0);
for (const [k, v] of args.slice(1).entries()) {
  await tv.ev((v) => { const T = VK.T, q = v.split(":"), n = q.map(Number); if (q[0] === "ciel") { VK_scene.fog.near = 5000; VK_scene.fog.far = 9000; const h = n[1] || 560; VK.aerial = [-h * 0.55, h, 0, 20, 0, 0]; return; }
    if (q[0] === "m") { const m = T.abords.lieux[q[1]]; if (!m) { VK.aerial = [0, 300, 0, 0, 0, 0]; return; } const [x, y, z, a, r] = m; VK.aerial = [x + Math.sin(a + 0.35) * (r * 1.2 + 26), y + 12, z + Math.cos(a + 0.35) * (r * 1.2 + 26), x, y + 5, z]; return; }
    const s = T.wrapS(n[0] * T.LL), a = T.posAt(T.wrapS(s - (n[1] || 14)), n[2] || 0, n[3] || 6), b = T.posAt(T.wrapS(s + (n[4] || 16)), 0, 1.5); VK.aerial = [a.x, a.y, a.z, b.x, b.y, b.z]; }, v);
  await wait(k ? 500 : 1500); fichiers.push(await tv.photo((process.env.PREFIXE || "v") + t + "_" + k + ".jpg")); }
{ const c = Math.min(3, fichiers.length), l = Math.ceil(fichiers.length / c), p = await nav.onglet("about:blank", { l: 640 * c, h: 360 * l }); await p.ev((im) => { document.body.style.cssText = "margin:0;font-size:0"; document.body.innerHTML = im.map((s) => `<img src="${s}" style="width:640px;height:360px">`).join(""); }, fichiers.map((f) => "data:image/jpeg;base64," + readFileSync(f).toString("base64"))); await wait(400); console.log(await p.photo((process.env.PREFIXE || "") + "planche.jpg")); }
await nav.fermer(); process.exit(0);
