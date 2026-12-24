// Planches de contrôle et portraits des avatars.
//   GPU=1 node outils/avatars/planche.mjs planche <dossier> "ids=…&vues=0,-35&cadre=corps" [nom]    → <nom>.png
//   GPU=1 node outils/avatars/planche.mjs toutes <dossier>        → planche-1.png à planche-4.png (portrait, face, trois quarts)
//   GPU=1 node outils/avatars/planche.mjs portraits [id,id…]      → commun/avatars/portraits/<id>.webp (tous, ou seulement ceux qu'on nomme)
//   GPU=1 node outils/avatars/planche.mjs portraits-anciens       → commun/avatars/portraits-anciens/<id>.webp (anciens modèles, pour les comparer dans le menu)
import { ouvrir } from "../tests-kart/outil.mjs"; import { writeFileSync } from "node:fs"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
const [mode = "toutes", dir = ".", params = "", nom = "planche"] = process.argv.slice(2), nav = await ouvrir();
const tous = "alice alix amance anais anatole antoine arnaud arnaudc astrid aurelien benoit blandine cesar christelle clement cyprien dorian emeric etienne guillaume guillaumep ihab jerome judith julie juliette luc lucie malcolm melissa nanny noa pierre ranto simon solene tatankoko theo theophane thomas vinciane".split(" "), ids = mode.startsWith("portraits") && dir !== "." ? dir.split(",") : tous;
const garde = setTimeout(async () => { console.log("trop long : arrêt"); await nav.fermer(); process.exit(1); }, 75000); garde.unref(); // ne laisse jamais un Chrome derrière lui
try {
  const p = await nav.onglet("about:blank", { l: 1560, h: 860 });
  const photo = async (par, f) => { await p.aller("outils/avatars/planche.html?" + par); await p.attendre(() => window.pret === true, undefined, 60000); const t = await p.ev(() => { const r = document.getElementById("p").getBoundingClientRect(); return [r.width, r.height]; }); await p.taille(t[0], t[1]); const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(dir, f), Buffer.from(r.result.data, "base64")); console.log(f, JSON.stringify(await p.ev(() => window.tri)), JSON.stringify(await p.ev(() => window.erreurs))); };
  if (mode === "planche") await photo(params, nom + ".png");
  if (mode === "toutes") for (let i = 0; i * 12 < ids.length; i++) await photo("ids=" + ids.slice(i * 12, i * 12 + 12) + (params ? "&" + params : ""), `${nom}-${i + 1}.png`);
  if (mode.startsWith("portraits")) { const vieux = mode === "portraits-anciens"; await p.aller("outils/avatars/planche.html?ids=alix&anciens=" + (vieux ? 1 : 0)); await p.attendre(() => window.pret === true); const d = fileURLToPath(new URL(`../../commun/avatars/${mode}/`, import.meta.url)); for (const id of ids) { const u = await p.ev((i) => window.portrait(i), id); writeFileSync(join(d, id + ".webp"), Buffer.from(u.split(",")[1], "base64")); } console.log("portraits", ids.length); }
} finally { await nav.fermer(); }
process.exit(0);
