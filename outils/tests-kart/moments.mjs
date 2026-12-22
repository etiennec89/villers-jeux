// Captures de moments de course : GPU=1 node moments.mjs <liste>      ex. : node moments.mjs 0:1:course,9:4:derapage,4:1:turbo
// Chaque élément : circuit:joueurs:moment[:secondes de course] ; moments : course, derapage, turbo, saut, choc, depart, intro, arrivee, resultats.
// Les fichiers vont dans SORTIE sous le nom « <PREFIXE>circuit_joueurs_moment.jpg ». RACINE = autre copie du site, pour comparer. ADRESSE = suite de l'adresse (ex. ?anciens=1).
import { ouvrir, wait, args, kart } from "./outil.mjs";
const nav = await ouvrir(), P = process.env.PREFIXE || "", tv = await nav.onglet("kart/index.html" + (process.env.ADRESSE || ""), { l: 1600, h: 900 }); await tv.attendre(() => !!window.VK_kb);
await tv.ev(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); await tv.ev(() => { window.VK_sansBaisse = !0; window.VK_autopilot = true; let s = 4242; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; VK_want(4); for (let i = 0; i < 4; i++) VK.slots[i] = { pid: "clavier" + i, kb: true, char: ["astrid", "luc", "judith", "simon"][i], step: 3, cfg: { b: ["classique", "bolide", "buggy", "savon"][i], w: ["standard", "standard", "monstre", "bois"][i], g: "delta" }, input: {} }; });
for (const e of (args[0] || "0:1:course").split(",")) { const [t, n, quoi, sec] = e.split(":");
  await tv.ev(([t, n]) => { VK.pause = false; VK.want = n; VK.track = t; VK_start(true); }, [+t, +n]); await tv.attendre(() => !VK.loading, undefined, 90000);
  if (quoi === "intro") await wait(4200);
  else if (quoi === "depart") { await tv.ev(() => { document.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", key: "Enter", bubbles: true })); }); await wait(3300 + 100 * (+sec || 0)); }
  else { await tv.ev(([quoi, sec]) => { VK_sim(sec || (quoi === "arrivee" || quoi === "resultats" ? 1 : 14), true); const k = VK.karts.find((x) => x.human === 0), ok = { course: () => true, derapage: () => k.driftDir && k.charge > 1.2, turbo: () => k.boost > 0.7, saut: () => k.air && k.h > 1.5, choc: () => k.spin > 0.8, arrivee: () => k.finished, resultats: () => VK.karts.filter((q) => q.human >= 0).every((q) => q.finished) }[quoi]; let g = 0; while (!ok() && g++ < 5200) VK_sim(0.05, true); }, [quoi, +sec || 0]); await wait({ course: 1600, derapage: 260, turbo: 330, saut: 160, choc: 200, arrivee: 1700, resultats: 8500 }[quoi] || 900); }
  await tv.ev(() => { if (VK.phase !== "results") VK.pause = true; }); await wait(120); console.log(await tv.photo(P + t + "_" + n + "_" + quoi + ".jpg")); await tv.ev(() => { VK.pause = false; }); }
await nav.fermer(); process.exit(0);
