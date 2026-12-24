// Bout en bout d'un jeu de plein air : une télé, deux téléphones et deux robots (vrais navigateurs, serveur local, jamais Supabase), de la salle au podium.
//   GPU=1 node commun/plein-air/tests/e2e.mjs tennis|regate|peche|tremail [dossier des captures] [port]
import { spawn } from "node:child_process"; import { join } from "node:path"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { page, wait, fermerTout } from "../../../boum/outils/chrome.mjs";
const jeu = process.argv[2] || "tennis", dir = process.argv[3], port = process.argv[4] || "8947", racine = fileURLToPath(new URL("../../../", import.meta.url)), base = "http://localhost:" + port + "/" + jeu + "/"; if (dir) mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [join(racine, "serveur/serveur.mjs"), port, "--silencieux"], { stdio: "ignore" }); await wait(900);
let nb = 0, rates = 0; const t0 = Date.now(), verif = (nom, ok, d = "") => { nb++; if (!ok) rates++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "") + "  [" + Math.round((Date.now() - t0) / 1000) + " s]"); return ok; };
const attendre = async (p, x, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await p.ev(`(()=>{try{return !!(${x})}catch(e){return false}})()`)) return true; await wait(80); } return false; };
const shot = async (p, f) => { if (dir) await p.shot(f); }, taille = (p, w, h, mobile, dsf = 1) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
const centre = (p, css) => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e)return null;if(!e.closest(".v-stick"))e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
const clic = async (p, css, ms = 60) => { const c = await centre(p, css); if (!c) throw new Error(p.nom + " : introuvable " + css); await p.toucher("touchStart", [c]); await wait(ms); await p.toucher("touchEnd", []); await wait(60); };
const S = "VILLERS_SALLE", E = "AIR.E", vue = { tremail: "filet" }[jeu] || "stick", A = vue === "filet" ? ".gros" : ".v-stick .btn.a", ouverte = `document.querySelector(".v-app .zone").dataset.ecran.startsWith("vue:${vue}")`;
/* ce que chaque jeu doit montrer : le stick agit, le bouton agit */
const PROPRE = {
  tennis: { stick: `Math.abs(${E}.F[0].but?.[0] ?? 0) >= 0`, avant: `${E}.serveur=0;${E}.phase="service";${E}.tp=0;${E}.lance=null;1`, bouton: `${E}.lance || ${E}.phase==="echange"` },
  regate: { stick: `Math.abs(${E}.F[0].barre) > 0.2`, avant: `${E}.F[0].jauge=1;1`, bouton: `${E}.F[0].boost > 0` },
  peche: { stick: `Math.hypot(${E}.F[0].vx, ${E}.F[0].vz) > 0.5`, avant: `(()=>{const f=${E}.F[0],b=${E}.bancs[0];f.x=b.x;f.z=b.z;return 1})()`, bouton: `${E}.F[0].etat !== "vogue"` },
  tremail: { avant: `${E}.t=9;1`, bouton: `${E}.F[0].coups > 0` }
}[jeu];
try {
  const tv = await page(base + "?salle=PLEN&vite=1&graine=11", { nom: "TV", dir }); await taille(tv, 1920, 1080, false); verif("la télé affiche la salle", await attendre(tv, `document.querySelector("#v-code").textContent === "PLEN"`));
  const T = []; for (const [i, ami] of ["lucie", "pierre"].entries()) { const t = await page(base + "manette.html?r=PLEN&j=" + (i + 1), { mobile: true, nom: "TEL" + (i + 1), dir }); await taille(t, 390, 844, true, 2); await attendre(t, `document.querySelector("[data-ami=${ami}]")`); await clic(t, `[data-ami=${ami}]`); await attendre(tv, `${S}.joueurs.length === ${i + 1}`); T.push(t); }
  verif("deux joueurs dans la salle", (await tv.ev(`${S}.joueurs.map(j=>j.char).join()`)) === "lucie,pierre"); await tv.ev(`${S}.ajouterBot();${S}.ajouterBot();1`); await shot(tv, jeu + "-salle.jpg");
  await attendre(T[0], `!document.querySelector("#v-lancer").disabled`); await clic(T[0], "#v-lancer"); verif("la manette arrive sur les deux téléphones", (await Promise.all(T.map((t) => attendre(t, ouverte, 20000)))).every(Boolean)); await Promise.all(T.map((t) => taille(t, ...(vue === "stick" ? [844, 390] : [390, 844]), true, 2))); await wait(300);
  await shot(tv, jeu + "-regle.jpg"); await shot(T[0], jeu + "-tel.jpg"); for (const t of T) await clic(t, A); verif("tous prêts : la partie démarre", await attendre(tv, `AIR.G.etape === "jeu"`, 8000)); await wait(500);
  if (PROPRE.stick) { await T[0].toucher("touchStart", [{ x: 180, y: 240, id: 1 }]); await T[0].toucher("touchMove", [{ x: 235, y: 240, id: 1 }]); verif("le stick agit", await attendre(tv, PROPRE.stick, 4000)); verif("la télé lit le stick", await attendre(tv, `AIR.G.J[0].d.x > 0.5`, 2000)); await T[0].toucher("touchEnd", []); }
  await tv.ev(PROPRE.avant); await wait(vue === "stick" ? 400 : 100); for (let k = 0; k < 4 && !(await tv.ev(`!!(${PROPRE.bouton})`)); k++) { await clic(T[0], A); await wait(120); } verif("le bouton agit", await attendre(tv, PROPRE.bouton, 1500)); await shot(tv, jeu + "-jeu.jpg"); await shot(T[0], jeu + "-tel-jeu.jpg");
  // un téléphone recharge sa page : un robot tient sa place, puis il la reprend
  await T[1].send("Page.navigate", { url: "about:blank" }); verif("un robot garde la place du téléphone parti", await attendre(tv, `!${S}.joueurs[1].connecte`, 25000)); await T[1].send("Page.navigate", { url: base + "manette.html?r=PLEN&j=2" }); verif("il revient et retrouve sa manette", (await attendre(T[1], ouverte, 15000)) && (await attendre(tv, `${S}.joueurs[1].connecte`, 5000)));
  // la télé recharge : on reprend
  await wait(2500); const memo = await tv.ev("AIR.G.memoT != null"); await tv.send("Page.reload"); await wait(1500); verif("la télé rechargée propose de reprendre", memo && await attendre(tv, `${S}.joueurs.length >= 2`, 8000)); verif("la partie reprend", (await tv.ev(`${S}.reprendre()`)) === true && await attendre(tv, `AIR.G && AIR.G.etape === "jeu"`, 25000));
  await tv.ev("window.AIR_VITE = 14; 1"); verif("la partie va jusqu'au podium", await attendre(tv, `${S}.phase === "resultats"`, 90000)); await wait(1500); await shot(tv, jeu + "-podium.jpg"); verif("le téléphone montre le résultat", await attendre(T[0], `/vue:resultat|resultat/.test(document.querySelector(".v-app .zone").dataset.ecran)`, 4000), await T[0].ev(`document.querySelector(".v-app .zone").dataset.ecran`));
  const er = [tv, ...T].flatMap((p) => p.erreurs); verif("aucune erreur dans les pages", !er.length, er.join(" | ").slice(0, 600));
} catch (e) { verif("le scénario va au bout", false, e.stack); }
console.log(rates ? rates + " échec(s) sur " + nb : "Tout va bien : " + nb + " vérifications"); await fermerTout(); srv.kill(); process.exit(rates ? 1 : 0);
