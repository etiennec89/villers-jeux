// Le bouton « maison » du téléphone et le retour à la balade, avec de vrais navigateurs, sans Internet (environ 40 s).
// node accueil/retour.mjs [dossier des captures]
import { page, wait, fermerTout } from "../boum/outils/chrome.mjs"; import { creerServeur } from "../serveur/serveur.mjs";
const dir = process.argv[2] || ".", s = await creerServeur({ port: 8881, journal: null }), base = `http://127.0.0.1:${s.port}/`; let echecs = 0;
const verif = (nom, ok) => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom); if (!ok) echecs++; };
const attendre = async (p, x, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.ev(x)) return true; } catch { /* page en cours de changement */ } await wait(150); } return false; };
const garde = setTimeout(() => { console.log("trop long : arrêt"); fermerTout(); process.exit(1); }, 110000);
const ici = (d) => `location.pathname === "/${d}" && document.readyState === "complete"`, maison = `(document.getElementById("vs-maison") || { click() {} }).click()`, choisir = (t) => `[...document.querySelectorAll("#vs-voile button")].find((b) => b.textContent.includes("${t}")).click()`;
try {
  const [tv, tel] = await Promise.all([page("about:blank", { dir, nom: "TV" }), page("about:blank", { dir, mobile: true, nom: "TEL" })]);
  await tv.send("Page.navigate", { url: base + "quiz/?salle=RTVA" }); await attendre(tv, ici("quiz/")); await tel.send("Page.navigate", { url: base.replace("127.0.0.1", "localhost") + "quiz/manette.html?r=RTVA" });
  verif("le téléphone a son bouton maison", await attendre(tel, `!!document.getElementById("vs-maison")`)); await wait(1200);
  await tel.ev(maison); verif("on demande confirmation, sans parler de la balade", await tel.ev(`!document.getElementById("vs-voile").hidden && !document.getElementById("vs-voile").textContent.includes("balade")`)); if (process.argv[2]) await tel.shot("retour-1.png");
  await tel.ev(choisir("Menu des jeux")); verif("la télé revient au menu", await attendre(tv, ici(""))); verif("le téléphone suit au menu", await attendre(tel, ici("manette.html")));
  // depuis la balade
  await tv.send("Page.navigate", { url: base + "villers/?salle=RTVA&qualite=3" }); await attendre(tv, `window.VB && !!VB.ville`, 60000); await attendre(tel, ici("villers/manette.html"));
  await tv.ev(`VB.salle.ajouterClavier && VB.salle.ajouterClavier()`); await tel.ev(`(document.querySelector("[data-char], .v-ami, .v-choix-ami") || { click() {} }).click()`); await wait(900);
  await tv.ev(`VB.salle.lancer()`); const joue = await attendre(tv, `VB.salle.phase === "jeu" && !!VB.G && VB.M.liste.length > 0`); verif("la balade démarre", joue);
  await tv.ev(`(() => { const m = VB.M.liste[0]; VB.aller(m.cle, 60, -110); })()`); verif("la balade retient l'endroit", await attendre(tv, `(sessionStorage.villers_partie_villers_RTVA || "").includes("[60,-110]")`)); const ou = JSON.parse(await tv.ev(`JSON.stringify(VB.M.liste.map((m) => [m.x, m.z])[0])`));
  await tv.ev(`setTimeout(() => VillersSalon.aller("quiz", "villers"), 20)`); await attendre(tv, ici("quiz/")); await attendre(tel, ici("quiz/manette.html"));
  verif("la télé propose « Retour à la balade »", await attendre(tv, `document.getElementById("villers-menu") && document.getElementById("villers-menu").textContent.includes("balade")`)); await wait(1200);
  await tel.ev(maison); verif("le téléphone propose la balade", await tel.ev(`document.getElementById("vs-voile").textContent.includes("balade")`)); if (process.argv[2]) await tel.shot("retour-2.png");
  await tel.ev(choisir("balade")); verif("la télé revient dans la balade", await attendre(tv, `location.pathname === "/villers/"`)); await attendre(tv, `window.VB && !!VB.ville`, 60000);
  verif("la balade reprend toute seule", await attendre(tv, `VB.salle.phase === "jeu" && !!VB.G && VB.M.liste.length > 0`)); const la = JSON.parse(await tv.ev(`JSON.stringify(VB.M.liste.map((m) => [m.x, m.z])[0])`) || "[999,999]");
  verif(`au même endroit (${ou.map(Math.round)} → ${la.map(Math.round)})`, Math.hypot(ou[0] - la[0], ou[1] - la[1]) < 6);
  if (echecs) console.log(await tv.ev(`JSON.stringify({ phase: VB.salle.phase, G: !!VB.G, l: VB.M && VB.M.liste.length, j: VB.salle.joueurs.map((j) => [j.cle, j.connecte]), s: sessionStorage.villers_partie_villers_RTVA, u: location.href })`));
  verif("aucune erreur", !tv.erreurs.length && !tel.erreurs.length);
} finally { clearTimeout(garde); fermerTout(); }
console.log(echecs ? `RETOUR ÉCHEC (${echecs})` : "RETOUR OK"); process.exit(echecs ? 1 : 0);
