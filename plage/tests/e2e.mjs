/* node plage/tests/e2e.mjs [dossier captures] [port=8813]
   Une télé et quatre téléphones (vrais Chrome, vrais gestes) : salle d'attente → deux épreuves → podium, avec un téléphone rechargé
   en pleine partie. Le script lance et arrête son serveur. Délai absolu : 100 secondes. */
import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs");
const dir = process.argv[2], port = +(process.argv[3] || 8813), racine = fileURLToPath(new URL("../../", import.meta.url)), base = `http://127.0.0.1:${port}/`; if (dir) mkdirSync(dir, { recursive: true });
const pages = [], debut = Date.now(); let serveur; const fermer = () => { pages.forEach((p) => p.fermer()); fermerTout(); serveur?.kill(); };
const limite = setTimeout(() => { console.error("ÉCHEC : délai de 100 secondes dépassé."); fermer(); process.exit(1); }, 100000);
const erreurs = () => { const e = pages.flatMap((p) => p.erreurs.map((x) => p.nom + " : " + x)); assert.equal(e.length, 0, e.join("\n")); };
async function attendre(p, expr, ms = 12000) { const t = Date.now(); while (Date.now() - t < ms) { erreurs(); if (await p.ev(expr)) return; await wait(40); } throw new Error(p.nom + ", délai : " + expr); }
async function toucher(p, css) { const r = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e||e.disabled)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,d=document.elementFromPoint(x,y);return{x,y,h:r.height,ok:!!d&&(d===e||e.contains(d))}})()`); assert.ok(r && r.ok, p.nom + " : " + css + " absent ou recouvert"); assert.ok(r.h >= 48, css + " trop petit"); await p.toucher("touchStart", [r]); await p.toucher("touchEnd", []); }
const photo = async (p, n) => { if (dir) await p.shot(n + ".png"); };
// aucun renseignement privé dans les captures, même si le serveur local en fournit ; les erreurs avalées par le kit sont gardées
const neutre = `(()=>{const f=window.fetch;window.fetch=(u,...a)=>/api\\/env/.test(String(u?.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);window.__e=[];const c=console.error;console.error=(...a)=>{window.__e.push(a.map(String).join(' '));c(...a);};})()`;
const V = "(window.VILLERS_MANETTE?.S.etat?.vue?.type)";
try {
  try { await fetch(base); throw new Error("Port déjà occupé : " + port); } catch (e) { if (e.message.startsWith("Port")) throw e; }
  serveur = spawn(process.execPath, ["serveur/serveur.mjs", String(port), "--silencieux"], { cwd: racine, windowsHide: true, stdio: "ignore" });
  for (let i = 0; ; i++) { if (i > 100) throw new Error("Serveur indisponible"); try { if ((await fetch(base)).ok) break; } catch { /* démarrage */ } await wait(50); }
  const tv = await page(base + "plage/index.html?salle=SABL&vite=1&graine=5&epreuves=maree,volley", { dir, nom: "Télé", init: neutre }); pages.push(tv); await tv.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await attendre(tv, 'window.PLAGE && VILLERS_SALLE.phase === "salle"');
  const tels = []; for (let i = 0; i < 4; i++) {
    const t = await page(base + "plage/manette.html?r=SABL&j=" + (i + 1), { dir, mobile: true, nom: "Téléphone " + (i + 1), init: neutre }); pages.push(t); tels.push(t); const pt = i === 3;
    await t.send("Emulation.setDeviceMetricsOverride", { width: pt ? 390 : 844, height: pt ? 844 : 390, deviceScaleFactor: 2, mobile: true }); await attendre(t, 'document.querySelectorAll("[data-ami]:not(:disabled)").length > 3');
    const id = await t.ev(`document.querySelectorAll("[data-ami]:not(:disabled)")[${i * 3}].getAttribute("data-ami")`); await toucher(t, `[data-ami="${id}"]`); await attendre(tv, `VILLERS_SALLE.joueurs.length === ${i + 1}`);
  }
  await photo(tv, "e2e-salle"); await toucher(tels[0], "#v-lancer");
  let recharge = false, bouge = false; const pid = await tels[1].ev("VILLERS_MANETTE.pid");
  for (let k = 0; k < 2; k++) {
    await attendre(tv, `PLAGE.etat?.k === ${k} && PLAGE.etat.etape === "regle"`, 30000); if (!k) await photo(tv, "e2e-regle");
    for (const [i, t] of tels.entries()) { await attendre(t, `${V} === "regle" && document.querySelector("#pret:not(:disabled)")`); if (!k && i % 3 === 0) await photo(t, "e2e-tel-regle-" + i); await toucher(t, "#pret"); }
    await attendre(tv, 'PLAGE.etat.etape === "jeu"'); await Promise.all(tels.map((t) => attendre(t, `${V} === "stick" && document.querySelector(".v-stick .btn.a")`)));
    // vrais pouces : stick à gauche poussé vers la droite, bouton à droite
    const t = tels[0], x0 = await tv.ev("PLAGE.G.E.F[0].x"); await t.toucher("touchStart", [{ x: 200, y: 230, id: 1 }]); await t.toucher("touchMove", [{ x: 262, y: 230, id: 1 }]);
    await attendre(tv, "Math.hypot(PLAGE.G.J[0].d.x, PLAGE.G.J[0].d.z) > 0.8"); await wait(250); assert.notEqual(await tv.ev("PLAGE.G.E.F[0].x"), x0, "le joueur 1 se déplace"); bouge = true; if (!k) await photo(t, "e2e-tel-stick");
    const a = await t.ev("VILLERS_MANETTE.etatPad.a"); await t.toucher("touchStart", [{ x: 262, y: 230, id: 1 }, { x: 740, y: 280, id: 2 }]); await t.toucher("touchEnd", []); assert.equal(await t.ev("VILLERS_MANETTE.etatPad.a"), (a + 1) & 255);
    await attendre(tv, "Math.hypot(PLAGE.G.J[0].d.x, PLAGE.G.J[0].d.z) === 0");
    if (!recharge) { await tels[1].send("Page.reload"); await attendre(tv, "!PLAGE.G.J[1].connecte || PLAGE.G.J[1].connecte", 500); await attendre(tels[1], `${V} === "stick" && document.querySelector(".v-stick")`); assert.equal(await tels[1].ev("VILLERS_MANETTE.pid"), pid, "même identité"); assert.equal(await tv.ev("VILLERS_SALLE.joueurs.length"), 4, "pas de doublon"); await attendre(tv, "PLAGE.G.J[1].connecte"); recharge = true; }
    if (k) await photo(tv, "e2e-volley"); await attendre(tv, 'PLAGE.etat?.etape === "scores"', 40000); await Promise.all(tels.map((x) => attendre(x, `${V} === "bilan"`)));
    const T = await tv.ev("PLAGE.etat.totaux"); assert.equal(T.length, 4); assert.ok(T.every((x) => x > 0)); if (!k) { await wait(500); await photo(tv, "e2e-scores"); await photo(tels[0], "e2e-tel-bilan"); await photo(tels[3], "e2e-tel-bilan-portrait"); } else assert.ok(T.reduce((s, x) => s + x) >= 20, "finale comptée double : " + T);
  }
  await attendre(tv, 'VILLERS_SALLE.phase === "resultats" && (document.querySelector(".v-podium") || document.querySelector(".v-marche"))', 15000); await wait(1200); await photo(tv, "e2e-podium"); assert.ok(recharge && bouge);
  await tv.ev('[...document.querySelectorAll("button")].find((b) => /Rejouer/.test(b.textContent)).click()'); await attendre(tv, 'PLAGE.etat?.k === 0 && PLAGE.etat.etape === "regle" && PLAGE.etat.totaux.every((x) => x === 0)', 8000); await attendre(tels[2], `${V} === "regle"`); erreurs();
  for (const p of pages) assert.deepEqual(await p.ev("window.__e"), [], p.nom + " : erreurs dans la console");
  console.log(`JEUX DE LA PLAGE OK : 4 téléphones, 2 épreuves, stick et bouton tactiles, reprise après rechargement, podium, rejouer (${Math.round((Date.now() - debut) / 1000)} s).`);
} catch (e) { console.error("JEUX DE LA PLAGE ÉCHEC :", e.stack); process.exitCode = 1; if (dir && pages[0]) await pages[0].shot("e2e-echec.png").catch(() => {}); }
finally { clearTimeout(limite); fermer(); }
