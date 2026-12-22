// Cas limites, au plus petit nombre de joueurs : une télé et trois téléphones (vrais Chrome, serveur local, jamais Supabase). ~1 minute.
//   node imposteur/tests/limites.mjs [port] [dossier des captures]
// Trop peu de joueurs, prénom hostile, double appui, écran qui change sous le doigt posé sur le mot, minuteur à zéro avant l'envoi, orateur sans
// réseau, égalité parfaite deux fois, télé rechargée en pleine manche, arrêt puis nouvelle partie, anciens visages.
import { spawn } from "node:child_process"; import { join } from "node:path"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs";
const port = process.argv[2] || "8953", dir = process.argv[3], racine = fileURLToPath(new URL("../../", import.meta.url)), base = "http://localhost:" + port + "/imposteur/"; if (dir) mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [join(racine, "serveur/serveur.mjs"), port, "--silencieux"], { stdio: "ignore" }); await wait(900);
let nb = 0, rates = 0; const t0 = Date.now(), verif = (nom, ok, d = "") => { nb++; if (!ok) rates++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "") + "  [" + Math.round((Date.now() - t0) / 1000) + " s]"); };
const attendre = async (p, x, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await p.ev(`(()=>{try{return !!(${x})}catch(e){return false}})()`)) return true; await wait(60); } return false; };
const exiger = async (p, x, ms) => { if (!(await attendre(p, x, ms))) throw new Error(p.nom + " : attendu " + x); };
const taille = (p, w, h, mobile, dsf = 1) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile }), shot = async (p, f) => { if (dir) await p.shot(f); };
const centre = (p, css) => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
const clic = async (p, css) => { await exiger(p, `document.querySelector(${JSON.stringify(css)})`, 5000); const c = await centre(p, css); await p.toucher("touchStart", [c]); await p.toucher("touchEnd", []); await wait(60); };
/* deux appuis à 150 ms, mesurés dans la page (une machine chargée peut mettre une seconde entre deux commandes) */
const double = (p, css) => p.ev(`new Promise(r=>{const q=()=>document.querySelector(${JSON.stringify(css)}).click();q();setTimeout(()=>{q();r(1)},150)})`);
const V = "VILLERS_SALLE", P = "IMPOSTEUR.publique()", phase = (x, ms = 9000) => exiger(tv, `${P}.phase === "${x}"`, ms), vue = (t) => `document.querySelector(".v-app .zone").dataset.ecran === "vue:${t}"`;
/* le minuteur de la télé peut être raccourci (window.__max), pour ne pas attendre 35 s ; l'étape elle-même ne change pas */
const COURT = `(()=>{const s=Object.getPrototypeOf(VILLERS_SALLE),m=s.minuteur;s.minuteur=(d,o)=>m(Math.min(d,window.__max||d),o)})()`, pretsTous = async () => { for (const t of T) await clic(t, "#m-pret"); };
let tv; const T = [], NOM = "<img src=x onerror=window.__pirate=1>"; // coupé à 14 lettres par le kit, mais jamais lu comme du HTML
try {
  tv = await page(base + "?salle=LIMI&anciens=1", { nom: "TV", dir }); await taille(tv, 1366, 768, false); await exiger(tv, `document.querySelector("#v-code").textContent === "LIMI"`); await tv.ev(`VILLERS_MARIAGE.pret.then(()=>VILLERS_MARIAGE.definir({})).then(()=>1)`);
  await tv.ev(COURT); for (let i = 0; i < 3; i++) { const t = await page(base + "manette.html?r=LIMI&j=" + (i + 1), { mobile: true, nom: "TEL" + (i + 1), dir }); await taille(t, 390, 844, true, 2); T.push(t); }
  await clic(T[0], "[data-ami=lucie]"); await clic(T[1], "[data-ami=pierre]"); await exiger(tv, `${V}.joueurs.length === 2`); verif("à deux, on ne lance pas", (await tv.ev(`${V}.lancer()`)) === false);
  await exiger(T[2], `document.querySelector("[name=invite]")`); await T[2].ev(`document.querySelector("[name=invite]").value=${JSON.stringify(NOM)}`); await clic(T[2], "#v-invite"); await exiger(tv, `${V}.joueurs.length === 3`); const cles = await tv.ev(`${V}.joueurs.map(j=>j.cle)`);
  await tv.ev(`Object.assign(${V}.options,{manches:3,intrus:"mouette",indices:"ecrit"}),${V}.lancer()`); await phase("regles"); await exiger(T[0], vue("regles"));

  /* ---------- double appui ---------- */
  await double(T[0], "#m-pret"); await wait(400); verif("un double appui sur « C'est compris » n'annule pas le premier", await tv.ev(`${P}.prets.includes(${JSON.stringify(cles[0])})`));
  await wait(400); await clic(T[0], "#m-pret"); await wait(300); verif("mais on peut encore changer d'avis", !(await tv.ev(`${P}.prets.length`))); await wait(300); await pretsTous(); await phase("donne", 5000);

  /* ---------- l'écran change pendant que le doigt est posé ---------- */
  await exiger(T[0], vue("donne")); const c0 = await centre(T[0], "#m-mot"); await T[0].toucher("touchStart", [c0]); await wait(150); verif("doigt posé : la carte se retourne", await T[0].ev(`document.querySelector("#m-mot").classList.contains("vu")`));
  await tv.ev(`IMPOSTEUR.suivant()`); await exiger(T[0], vue("parole")); await wait(100); await T[0].toucher("touchEnd", []); await wait(150); verif("l'écran a changé dessous, le doigt se lève : le mot se cache", !(await T[0].ev(`document.querySelector("#m-mot").classList.contains("vu")`)));
  verif("les mots déjà joués ne sont pas notés pendant la manche", !(await tv.ev(`localStorage.getItem("villers-imposteur-deja")`))); verif("anciens visages sur la télé", await tv.ev(`[...document.querySelectorAll(".i-siege img")].length === 2 && [...document.querySelectorAll(".i-siege img")].every(i=>i.src.includes("/kart/persos/") && i.naturalWidth > 0)`));

  /* ---------- minuteur à zéro : l'indice tapé mais pas envoyé part quand même ---------- */
  const parle = async () => cles.indexOf(await tv.ev(`${P}.parleur`)), indice = async (i, t) => { await exiger(T[i], `document.querySelector("[name=indice]")`); await T[i].ev(`(()=>{const e=document.querySelector("[name=indice]");e.value=${JSON.stringify(t)};e.dispatchEvent(new Event("input",{bubbles:true}))})()`); };
  await tv.ev(`window.__max=4`); const a = await parle(); await indice(a, "ok"); await clic(T[a], "#m-envoyer"); await exiger(tv, `${P}.i === 1`, 6000); const b = await parle(); await indice(b, "tapé, pas envoyé"); await exiger(tv, `${P}.i === 2`, 7000); verif("minuteur à zéro : l'indice tapé part tout seul", (await tv.ev(`${P}.indices[${JSON.stringify(cles[b])}][0]`)) === "tapé, pas envoyé"); await tv.ev(`window.__max=0`);
  while ((await tv.ev(`${P}.phase`)) === "parole") await tv.ev(`IMPOSTEUR.suivant()`); verif("un prénom hostile reste du texte", !(await tv.ev(`window.__pirate`)) && (await tv.ev(`document.querySelector(".i-centre").parentNode.textContent.includes("<img src=x")`)));
  await exiger(T[0], vue("debat")); await double(T[0], `[data-choix='${cles[1]}']`); await wait(400); verif("un double appui ne retire pas le doigt pointé", (await tv.ev(`${P}.accuse[${JSON.stringify(cles[0])}]`)) === cles[1]); await wait(300); await shot(tv, "limites-debat.png");

  /* ---------- égalité parfaite, deux fois, dont une avec des votes cochés mais pas envoyés ---------- */
  await tv.ev(`window.__max=5`); await tv.ev(`IMPOSTEUR.suivant()`); for (let i = 0; i < 3; i++) { await exiger(T[i], vue("vote")); await clic(T[i], `[data-choix='${cles[(i + 1) % 3]}']`); } await phase("departage", 9000); verif("minuteur à zéro : les votes cochés comptent, trois ex æquo", (await tv.ev(`${P}.candidats.length`)) === 3); await tv.ev(`window.__max=0`);
  for (let i = 0; i < 3; i++) { await exiger(T[i], vue("vote") + ` && document.querySelector("h2").textContent.includes("galité")`); await clic(T[i], `[data-choix='${cles[(i + 1) % 3]}']`); await clic(T[i], "#m-voter"); } await phase("projecteur", 5000); verif("toujours ex æquo : personne n'est accusé", (await tv.ev(`${P}.projecteur.cle`)) === null);
  await phase("verite", 9000); const pts = await tv.ev(`${P}.points`); verif("la Mouette qui file marque ses 4 points", Math.max(...Object.values(pts)) >= 4, Object.values(pts)); verif("la manche finie, ses mots sont notés", (await tv.ev(`JSON.parse(localStorage.getItem("villers-imposteur-deja")).length`)) === 1);

  /* ---------- la télé est rechargée en pleine manche ---------- */
  await exiger(T[2], vue("verite")); await pretsTous(); await phase("donne", 6000); await tv.send("Page.reload"); await wait(500); await exiger(tv, `window.VILLERS_SALLE && ${V}.joueurs.length === 3 && ${V}.joueurs.every(j=>j.connecte)`, 12000); await tv.ev(`VILLERS_MARIAGE.pret.then(()=>VILLERS_MARIAGE.definir({})).then(()=>1)`); await tv.ev(COURT);
  await clic(T[0], "#v-lancer"); await phase("reprise", 5000); verif("télé rechargée : on reprend avec les mêmes points", JSON.stringify(await tv.ev(`${P}.points`)) === JSON.stringify(pts)); await exiger(T[2], vue("regles")); await pretsTous(); await phase("donne", 6000); verif("la manche coupée est redonnée", (await tv.ev(`${P}.manche`)) === 2);

  /* ---------- l'orateur perd son téléphone ---------- */
  await tv.ev(`IMPOSTEUR.suivant()`); await phase("parole"); const x = await parle(), n = await tv.ev(`${P}.n`), adresse = await T[x].ev(`location.href`); await T[x].send("Page.navigate", { url: "about:blank" }); const parti = Date.now(); await exiger(tv, `${P}.n > ${n}`, 20000); verif("orateur sans réseau : on passe au suivant bien avant les 35 s", Date.now() - parti < 17000, Math.round((Date.now() - parti) / 1000) + " s");
  await T[x].send("Page.navigate", { url: adresse }); verif("il revient à sa place", await attendre(T[x], `window.VILLERS_MANETTE && ${vue("parole")}`, 9000));

  /* ---------- arrêt, puis nouvelle partie ---------- */
  await tv.ev(`${V}.finir()`); verif("arrêt : retour à la salle d'attente, table rangée", await tv.ev(`document.getElementById("jeu").hidden && IMPOSTEUR.publique() === null`)); await wait(300); await tv.ev(`${V}.lancer()`); await phase("regles"); verif("nouvelle partie à zéro", (await tv.ev(`Object.values(${P}.points).every(p=>p===0)`)) && (await tv.ev(`JSON.parse(localStorage.getItem("villers-imposteur-deja")).length`)) === 2);
  const err = [tv, ...T].flatMap((p) => p.erreurs); verif("aucune erreur JavaScript", err.length === 0, err[0] || "");
} catch (e) { rates++; console.log("ARRÊT", e.stack); console.log("télé", await tv.ev(`JSON.stringify(IMPOSTEUR.publique())`)); for (const t of T) console.log(t.nom, await t.ev(`(document.querySelector(".v-app .zone")||{}).innerText`)); }
console.log(nb - rates + "/" + nb + " vérifications, " + Math.round((Date.now() - t0) / 1000) + " s"); fermerTout(); srv.kill(); process.exit(rates ? 1 : 0);
