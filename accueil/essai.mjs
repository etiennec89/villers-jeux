// Essai du menu d'accueil : tuiles, clavier, télécommande du téléphone, choix des visages. Sans Internet.
// GPU=1 node accueil/essai.mjs [dossier des captures]   (environ une minute, un ordinateur au repos)
import { page, wait, fermerTout } from "../boum/outils/chrome.mjs"; import { creerServeur } from "../serveur/serveur.mjs";
import fs from "node:fs";
const tous = (fs.readFileSync(new URL("jeux.js", import.meta.url), "utf8").match(/\{ id: "/g) || []).length;
const dir = process.argv[2] || ".", s = await creerServeur({ port: 8871, journal: null }), base = `http://127.0.0.1:${s.port}/`; let echecs = 0;
const verif = (nom, ok, d = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "")); if (!ok) echecs++; };
const attendre = async (p, x, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.ev(x)) return true; } catch { /* page en cours de changement */ } await wait(120); } return false; };
const garde = setTimeout(() => { console.log("trop long : arrêt"); fermerTout(); process.exit(1); }, 110000);
// les valeurs privées n'entrent pas dans un essai
const init = `(() => { const f = window.fetch; window.fetch = (u, o) => String(u).includes("/api/env") ? Promise.resolve(new Response("{}", { headers: { "content-type": "application/json" } })) : f(u, o); })()`;
const taille = (p, width, height, mobile = false) => p.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
const touche = async (p, code, key = code) => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, code, key, windowsVirtualKeyCode: { ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, ArrowUp: 38 }[code] || 0 }); };
const choisi = `document.querySelector(".jeu.choisi")?.dataset.jeu`, sort = `(() => { const l = []; for (const e of document.querySelectorAll("#haut,#choix h2,#choix p,.infos,#salon,.jeu,#pied > *")) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) l.push((e.id || e.className || e.tagName) + Math.round(r.bottom)); } const c = document.querySelector("#choix").getBoundingClientRect(), j = document.querySelector("#jeux").getBoundingClientRect(), h = document.querySelector("#haut").getBoundingClientRect(); if (c.bottom > j.top) l.push("choix sur tuiles"); if (c.top < h.bottom) l.push("choix sur titre"); return l.join(", "); })()`;
try {
  const tv = await page("about:blank", { dir, init, nom: "TV" }); await taille(tv, 1920, 1080); await tv.send("Page.navigate", { url: base + "?heure=17" });
  verif("tuiles et code affichés", await attendre(tv, `document.querySelectorAll(".jeu").length >= 6 && /^[A-Z]{4}$/.test(document.getElementById("code").textContent)`));
  const n = await tv.ev(`document.querySelectorAll(".jeu").length`), code = await tv.ev(`document.getElementById("code").textContent`);
  verif("le QR mène à la page du téléphone", (await tv.ev(`document.getElementById("qr").dataset.url`) || "").endsWith("manette.html?r=" + code));
  verif("première tuile choisie", (await tv.ev(choisi)) === "kart"); await touche(tv, "ArrowRight"); verif("flèche droite", (await tv.ev(choisi)) === "boum"); await touche(tv, "ArrowLeft"); await touche(tv, "ArrowLeft"); verif("retour au bout de la liste", (await tv.ev(choisi)) === (await tv.ev(`document.querySelectorAll(".jeu")[${n - 1}].dataset.jeu`)));
  const tel = await page("about:blank", { dir, init, mobile: true, nom: "TEL" }); await taille(tel, 390, 844, true); await tel.send("Page.navigate", { url: base.replace("127.0.0.1", "localhost") + "manette.html?r=" + code }); // autre adresse : sa mémoire est séparée de celle de la télé, comme un vrai téléphone
  verif("téléphone : la liste des jeux apparaît", await attendre(tel, `!document.getElementById("menu").hidden && document.querySelectorAll("#liste button").length === ${n}`));
  await tel.ev(`document.querySelector('#liste [data-jeu=quiz]').click()`); verif("téléphone : choisir un jeu bouge la télé", await attendre(tv, `${choisi} === "quiz"`, 4000));
  await tv.ev(`document.querySelector('.jeu[data-jeu=bagarre]').dispatchEvent(new MouseEvent("mouseenter"))`); verif("la souris choisit, même sans fenêtre active, et le téléphone suit", await attendre(tel, `document.querySelector('#liste [aria-pressed=true]').dataset.jeu === "bagarre"`, 4000));
  await tv.ev(`document.dispatchEvent(new CustomEvent("villers-telecommande", { detail: { geste: "lancer", jeu: "../ailleurs" } }))`); verif("un jeu inconnu venu du réseau est ignoré", (await tv.ev(`location.pathname`)) === "/");
  verif("la ville apparaît", await attendre(tv, `document.getElementById("ville").classList.contains("vu")`, 30000)); await tel.shot("accueil-tel.png");
  await tv.ev(`document.querySelector('.jeu[data-jeu=boum]').focus()`); await wait(4500); await tv.shot("accueil-boum.png"); console.log("  --  image :", await tv.ev(`JSON.stringify(VILLE.infos())`));
  for (const [l, h] of [[1920, 1080], [1366, 768], [1024, 768]]) { await taille(tv, l, h); await wait(500); const d = await tv.ev(sort); verif(`rien ne dépasse en ${l} × ${h}`, !d, d); }
  await taille(tv, 1366, 768); await tv.ev(`document.querySelector('.jeu[data-jeu=probable]').focus()`); await wait(3500); await tv.shot("accueil-1366.png");
  await tv.ev(`document.getElementById("b-visages").click()`); verif("choix des visages : tous les amis", (await tv.ev(`document.querySelectorAll(".ami").length`)) >= 34); await tv.ev(`document.querySelector("[data-tous=anciens]").click()`); await tv.ev(`document.querySelectorAll(".ami")[1].click()`); await wait(700); await tv.shot("accueil-visages.png");
  verif("choix gardé", (await tv.ev(`localStorage.getItem("villers_visages")`)).includes('"tous":"anciens"')); verif("le téléphone reçoit ce choix", await attendre(tel, `(localStorage.getItem("villers_visages") || "").includes('"tous":"anciens"')`, 3000)); const bas = await tv.ev(`document.getElementById("visages").scrollHeight - document.getElementById("visages").clientHeight`); verif("la fenêtre des visages tient sans défiler", bas <= 1, bas);
  await tv.ev(`document.getElementById("origine").click(); document.getElementById("fermer").click()`); verif("retour au réglage d'origine", (await tv.ev(`localStorage.getItem("villers_visages")`)) == null);
  await taille(tv, 1920, 1080); await tv.send("Page.navigate", { url: base + "?tout=1&heure=17" }); await attendre(tv, `document.querySelectorAll(".jeu").length === ${tous}`); await attendre(tv, `document.getElementById("ville").classList.contains("vu")`, 30000); await touche(tv, "ArrowDown"); await wait(3500);
  for (const [l, h] of [[1366, 768], [1920, 1080]]) { await taille(tv, l, h); await wait(500); const d = await tv.ev(sort); verif(`${tous} jeux : rien ne dépasse en ${l} × ${h}`, !d, d); } await tv.shot("accueil-14.png");
  await tv.send("Page.navigate", { url: base + "?sobre=1" }); await attendre(tel, `document.querySelectorAll("#liste button").length === ${n} `); await wait(800);
  await tel.ev(`document.querySelector('#liste [data-jeu=probable]').click()`); await wait(300); await tel.ev(`document.getElementById("lancer").click()`); verif("téléphone : lancer ouvre le jeu sur la télé", await attendre(tv, `location.pathname === "/probable/"`, 8000)); verif("et le téléphone suit", await attendre(tel, `location.pathname === "/probable/manette.html"`, 9000));
  verif("il montre les nouveaux visages", await attendre(tel, `[...document.querySelectorAll("[data-ami=lucie] img")].some((i) => i.src.includes("commun/avatars/portraits/") && i.naturalWidth)`, 9000)); await tel.shot("probable-tel.png");
  verif("aucune erreur JavaScript", !tv.erreurs.length && !tel.erreurs.length, [...tv.erreurs, ...tel.erreurs].join(" | ").slice(0, 300));
} finally { clearTimeout(garde); fermerTout(); }
console.log(echecs ? `ACCUEIL ÉCHEC (${echecs})` : "ACCUEIL OK"); process.exit(echecs ? 1 : 0);
