// Les avatars dans les vrais jeux : captures et mesures (Chrome à fermer tout seul, moins d'une minute par jeu).
//   GPU=1 node outils/avatars/essai-jeux.mjs kart|boum <dossier> [anciens]
import { ouvrir, wait } from "../tests-kart/outil.mjs"; import { writeFileSync } from "node:fs"; import { join } from "node:path";
const [jeu = "kart", dir = ".", anciens = ""] = process.argv.slice(2), nav = await ouvrir(), sfx = anciens ? "-anciens" : "";
const mesure = (r) => `new Promise((ok) => { const R = ${r}; const ts = [], cs = []; let tr = 0; const f = (t) => { ts.push(t); cs.push(R().calls); tr = Math.max(tr, R().triangles); if (ts.length < 150) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); ok({ ms_median: +d[d.length >> 1].toFixed(1), ms_95: +d[Math.floor(d.length * .95)].toFixed(1), appels: Math.max(...cs), triangles: tr }); } }; requestAnimationFrame(f); })`;
const garde = setTimeout(async () => { console.log("trop long : arrêt"); await nav.fermer(); process.exit(1); }, 75000); garde.unref(); // ne laisse jamais un Chrome derrière lui
try {
  const p = await nav.onglet("about:blank", { l: 1280, h: 720 }), photo = async (n) => { const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(dir, n + sfx + ".png"), Buffer.from(r.result.data, "base64")); };
  if (jeu === "kart") {
    await p.aller("kart/" + (anciens ? "?anciens=1" : "")); await p.attendre(() => !!window.VK_start); await wait(800);
    await p.ev(() => { VK_want(1); VK_kb(); VK.slots[0].char = "etienne"; VK.track = 0; VK_start(true); VK_sim(0.1); window.VK_autopilot = true; });
    await p.attendre(() => VK.karts.length && VK.karts.every((k) => k.mesh.userData.pil || k.mesh.userData.cal), undefined, 30000); await wait(1500); await photo("kart-depart");
    const vue = (n, d, h, cote = 0) => p.ev(([n, d, h, c]) => { window.suivi = (window.suivi || 0) + 1; const id = window.suivi, pas = () => { if (window.suivi !== id) return; requestAnimationFrame(pas); const k = VK.karts[n], m = k.mesh; m.updateMatrixWorld(true); const V = VK_THREE.Vector3, F = new V(1, 0, 0).transformDirection(m.matrixWorld), Z = new V(0, 0, 1).transformDirection(m.matrixWorld), o = m.position.clone(), c0 = o.clone().addScaledVector(F, d).addScaledVector(Z, c); VK.aerial = [c0.x, c0.y + h, c0.z, o.x, o.y + 2.6, o.z]; }; pas(); }, [n, d, h, cote]);
    await vue(0, 9, 4.2, 3); await wait(300); await photo("kart-face-depart"); await p.ev(() => { window.suivi++; VK.aerial = null; });
    await wait(5000); console.log("course", JSON.stringify(await p.ev(mesure("() => VK_renderer.info.render")))); await photo("kart-dos");
    const n = await p.ev(() => VK.karts.length); console.log("karts", n, await p.ev(() => VK.karts.map((k) => k.id || (k.p && k.p.id) || k.n).join()));
    await p.ev(() => { window.arret = () => { VK.karts.forEach((k) => { if (k.human < 0) { k.finished = true; k.v = 0; } }); requestAnimationFrame(arret); }; arret(); }); await wait(1200);
    const rang = await p.ev(() => VK.karts.map((k, i) => [k.place, i, k.human]).filter((x) => x[2] < 0).sort((a, b) => a[0] - b[0]).map((x) => x[1])); for (const r of [0, 1, 6]) { await vue(rang[r], 6.2, 3.6, 2.2); await wait(700); await photo("kart-arrivee-" + (r + 1)); }
  } else {
    await p.aller("boum/?demo=8&niveau=2" + (anciens ? "&anciens=1" : "")); await wait(9000); await photo("boum-8"); const r = '() => { const R = window.VBrendu && VBrendu.renderer; return R ? R.info.render : { calls: -1, triangles: -1 }; }';
    console.log("boum 8", JSON.stringify(await p.ev(mesure(r))));
    await p.aller("boum/?demo=20&niveau=2" + (anciens ? "&anciens=1" : "")); await wait(9000); await photo("boum-20"); console.log("boum 20", JSON.stringify(await p.ev(mesure(r))));
  }
  console.log("erreurs", JSON.stringify([...new Set(p.erreurs)].slice(0, 6)));
} finally { await nav.fermer(); }
process.exit(0);
