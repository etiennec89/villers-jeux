// Tournée : la télé ouvre chaque jeu du menu pour de vrai, un téléphone la suit de jeu en jeu sans rescanner. Sans Internet.
// GPU=1 node accueil/tournee.mjs [dossier des captures] [jeu,jeu…]   (environ une minute)
import { page, wait, fermerTout } from "../boum/outils/chrome.mjs"; import { creerServeur } from "../serveur/serveur.mjs"; import fs from "node:fs";
const dir = process.argv[2] || ".", s = await creerServeur({ port: 8874, journal: null }), base = `http://127.0.0.1:${s.port}/`; let echecs = 0;
const boite = {}; new Function("window", fs.readFileSync(new URL("jeux.js", import.meta.url), "utf8"))(boite);
const jeux = boite.VILLERS_JEUX.filter((j) => (process.argv[3] ? process.argv[3].split(",").includes(j.id) : j.pret));
const verif = (nom, ok, d = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "")); if (!ok) echecs++; };
const attendre = async (p, x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.ev(x)) return Date.now() - t || 1; } catch { /* page en cours de changement */ } await wait(120); } return 0; };
const garde = setTimeout(() => { console.log("trop long : arrêt"); fermerTout(); process.exit(1); }, 170000);
const init = `(() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes("/api/env") ? Promise.resolve(new Response("{}", { headers: { "content-type": "application/json" } })) : f(u, o); })()`; // rien de privé dans un essai
try {
  const [tv, tel] = await Promise.all([page("about:blank", { dir, init, nom: "TV" }), page("about:blank", { dir, init, mobile: true, nom: "TEL" })]);
  await tv.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); await tel.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await tv.send("Page.navigate", { url: base + "?sobre=1" }); await attendre(tv, `/^[A-Z]{4}$/.test(document.getElementById("code").textContent)`); const code = await tv.ev(`document.getElementById("code").textContent`);
  await tel.send("Page.navigate", { url: base.replace("127.0.0.1", "localhost") + "manette.html?r=" + code }); await attendre(tel, `!document.getElementById("menu").hidden`);
  for (const j of jeux) {
    const avant = tv.erreurs.length + tel.erreurs.length; await tv.ev(`setTimeout(() => VillersSalon.aller("${j.id}"), 30)`);
    const a = await attendre(tv, `location.pathname.startsWith("/${j.id}/") && document.readyState === "complete"`), b = await attendre(tel, `location.pathname.startsWith("/${j.id}/") && new URLSearchParams(location.search).get("r") === "${code}"`);
    // le téléphone est entré : liste des amis à choisir, ou joueur déjà reconnu
    const c = b && await attendre(tel, `document.readyState === "complete" && document.body.innerText.trim().length > 12 && document.querySelectorAll("button, canvas").length > 0`), memeSalle = await attendre(tv, `document.body.innerHTML.includes("${code}")`, 6000);
    const er = [...tv.erreurs, ...tel.erreurs].slice(avant); verif(j.nom, a && b && c && memeSalle && !er.length, `télé ${a} ms, téléphone ${b} ms` + (c ? "" : ", manette vide") + (memeSalle ? "" : ", code de salle absent") + (er.length ? " | " + er.join(" | ").slice(0, 200) : ""));
    if (process.argv[2]) { await wait(500); await Promise.all([tv.shot(`t-${j.id}-tv.png`), tel.shot(`t-${j.id}-tel.png`)]); }
  }
  await tv.ev(`setTimeout(() => VillersSalon.aller("menu"), 30)`); verif("retour au menu", await attendre(tv, `document.querySelectorAll(".jeu").length >= 4`) && await attendre(tel, `location.pathname === "/manette.html"`));
} finally { clearTimeout(garde); fermerTout(); }
console.log(echecs ? `TOURNÉE ÉCHEC (${echecs})` : "TOURNÉE OK"); process.exit(echecs ? 1 : 0);
