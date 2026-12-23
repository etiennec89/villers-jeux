// Photos de contrôle et mesures : GPU=1 node villers/outils/captures.mjs <dossier> [nom,nom…] [largeur] [hauteur]
import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs"; import { VUES } from "./vues.mjs";
const [dir = ".", choix = "", L = "1920", H = "1080"] = process.argv.slice(2), port = 8900 + process.pid % 900, racine = fileURLToPath(new URL("../../", import.meta.url)); mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [racine + "boum/outils/serveur.mjs", String(port), racine], { stdio: "ignore" }); await wait(500);
setTimeout(() => { console.log("trop long : arrêt"); fermerTout(); srv.kill(); process.exit(2); }, 100000).unref(); // un Chrome qui ne répond plus ne doit pas rester ouvert
try {
  const p = await page(`http://127.0.0.1:${port}/villers/visite.html?perso=lucie&nu=1&qualite=${process.env.QUALITE || 0}`, { dir, argsChrome: ["--hide-scrollbars"] }); await p.send("Emulation.setDeviceMetricsOverride", { width: +L, height: +H, deviceScaleFactor: 1, mobile: false });
  const t0 = Date.now(); for (let i = 0; i < 120 && !p.erreurs.length && !(await p.ev("!!(window.VV && VV.pret)")); i++) await wait(250); console.log("prêt en", Date.now() - t0, "ms", await p.ev("(() => { const g = VV.ville.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })()"));
  await p.ev("VV.ville.redimensionner()");
  for (const [nom, [pos, vers, h, m]] of Object.entries(VUES)) { if (choix && choix !== "tout" && !choix.split(",").includes(nom)) continue; const r = await p.ev(`(VV.ville.heure(${h}, "${m || "beau"}"), VV.ville.maj(3), JSON.stringify({ ...VV.vue(${JSON.stringify(pos)}, ${JSON.stringify(vers)}), image: VV.mesurer(20) }))`); await p.shot(nom + ".png"); console.log(nom.padEnd(12), r); }
  if (p.erreurs.length) { console.log("ERREURS", p.erreurs.length); process.exitCode = 1; } p.fermer();
} finally { fermerTout(); srv.kill(); }
process.exit();
