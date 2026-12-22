// Bout en bout : une télé et quatre téléphones (vrais Chrome, serveur local, jamais Supabase), de la salle d'attente au podium. ~1 minute.
//   node menteurs/tests/e2e.mjs [port] [dossier des captures]
// Un téléphone recharge sa page en pleine écriture, un autre disparaît pendant le vote, et la télé est rechargée au deuxième tour.
import { spawn } from "node:child_process"; import { join } from "node:path"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs";
const port = process.argv[2] || "8957", dir = process.argv[3], racine = fileURLToPath(new URL("../../", import.meta.url)), base = "http://localhost:" + port + "/menteurs/"; if (dir) mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [join(racine, "serveur/serveur.mjs"), port, "--silencieux"], { stdio: "ignore" }); await wait(900);
let nb = 0, rates = 0; const t0 = Date.now(), verif = (nom, ok, d = "") => { nb++; if (!ok) rates++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "") + "  [" + Math.round((Date.now() - t0) / 1000) + " s]"); return ok; };
const attendre = async (p, x, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await p.ev(`(()=>{try{return !!(${x})}catch(e){return false}})()`)) return true; await wait(70); } return false; };
const exiger = async (p, x, ms) => { if (!(await attendre(p, x, ms))) throw new Error(p.nom + " : attendu " + x); };
const shot = async (p, f) => { if (dir) await p.shot(f); }, taille = (p, w, h, mobile, dsf = 1) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
const clic = async (p, css) => { await exiger(p, `document.querySelector(${JSON.stringify(css)}) && !(window.MENTEURS_FIGE > performance.now())`, 5000); const c = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`); await p.toucher("touchStart", [c]); await p.toucher("touchEnd", []); await wait(60); };
const ecrire = async (p, texte) => { await clic(p, "textarea.reponse"); await p.ev(`document.querySelector("textarea.reponse").select()`); await p.send("Input.insertText", { text: texte }); };
const V = "VILLERS_SALLE", P = "MENTEURS.P", phase = (x, ms = 12000) => exiger(tv, `${P}.phase === "${x}"`, ms), vue = (t) => `document.querySelector(".v-app .zone").dataset.ecran === "vue:${t}"`;
const ESPION = `window.__recu=[];(()=>{const n=(e)=>{if(typeof e.data==="string")__recu.push(e.data)},W=WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);this.addEventListener("message",n)}};
  const R=RTCPeerConnection;window.RTCPeerConnection=class extends R{constructor(...a){super(...a);this.addEventListener("datachannel",(e)=>e.channel.addEventListener("message",n))}createDataChannel(...a){const d=super.createDataChannel(...a);d.addEventListener("message",n);return d}}})()`;
let tv; const T = [];
/* rien ne sort avant le vote : ni la vraie réponse sur un téléphone, ni un texte de joueur sur la télé ou chez un autre */
async function secret(quand, textes) {
  const vraie = await tv.ev(`MENTEURS.E.vraie`), ecran = await tv.ev(`${JSON.stringify([vraie, ...textes])}.filter(x=>document.body.innerText.includes(x)).length`);
  const tel = await Promise.all(T.map((t, i) => t.ev(`(()=>{const r=__recu.join("\\n")+document.body.innerText;return ${JSON.stringify([vraie, ...textes.filter((_, k) => k !== i)])}.filter(x=>r.includes(x)).length})()`)));
  verif("secret gardé : " + quand, ecran === 0 && tel.every((x) => x === 0), "télé " + ecran + ", téléphones " + tel);
}
const option = (de) => tv.ev(`${P}.options.findIndex((o)=>${de === "vraie" ? `o.genre==="vraie"` : `o.auteurs.includes(${JSON.stringify(de)})`})`);
try {
  const amis = ["lucie", "pierre", "julie", "noa"]; tv = await page(base + "?salle=MENT&rythme=0.3", { nom: "TV", dir }); await taille(tv, 1920, 1080, false);
  await exiger(tv, `document.querySelector("#v-code").textContent === "MENT"`); await tv.ev(`VILLERS_MARIAGE.pret.then(()=>VILLERS_MARIAGE.definir({})).then(()=>1)`); // jamais de valeurs privées dans une capture
  for (let i = 0; i < 4; i++) { const t = await page(base + "manette.html?r=MENT&j=" + (i + 1), { mobile: true, nom: "TEL" + (i + 1), dir, init: ESPION }); await taille(t, 390, 844, true, 2); T.push(t); }
  for (let i = 0; i < 4; i++) { await clic(T[i], `[data-ami=${amis[i]}]`); await exiger(tv, `${V}.joueurs.length === ${i + 1}`); }
  const cles = await tv.ev(`${V}.joueurs.map(j=>j.cle)`); verif("quatre joueurs dans la salle", (await tv.ev(`${V}.joueurs.map(j=>j.char).join()`)) === amis.join()); await wait(500); await shot(tv, "tele-salle.png");
  await tv.ev(`${V}.options.tours=2`); await exiger(T[0], `!document.querySelector("#v-lancer").disabled`); await clic(T[0], "#v-lancer"); await phase("annonce"); await tv.ev(`${P}.tours[0]="${await tv.ev(`import("./contenu/index.js").then(m=>m.ENTREES.find(e=>e.titre==="Coquecigrue").id)`)}",1`);

  /* ---------- tour 1 : écrire ---------- */
  await phase("ecrire"); for (const t of T) await exiger(t, vue("ecrire")); await shot(T[0], "tel-ecrire.png");
  await ecrire(T[0], await tv.ev(`MENTEURS.E.vraie`)); await clic(T[0], "#envoyer"); verif("la vraie réponse est refusée, sans la dire à la télé", await attendre(T[0], `document.querySelector("#proche") && !document.querySelector("textarea.reponse").value`, 4000)); await shot(T[0], "tel-proche.png");
  const M = ["Vieux tambour <img src=x onerror=window.__xss=1>", "Dispute entre deux mouettes", "une dispute entre 2 mouettes", "Manie de compter les marches"];
  await ecrire(T[0], M[0]); await clic(T[0], "#envoyer"); verif("réponse enregistrée", await attendre(T[0], vue("ecrit"), 4000)); await shot(T[0], "tel-ecrit.png");
  await ecrire(T[3], "Manie de compter"); await T[3].ev(`document.querySelector("textarea.reponse").__memeChamp = 1`); await ecrire(T[1], M[1]); await clic(T[1], "#envoyer"); await exiger(T[1], vue("ecrit"), 4000); await wait(1000);
  verif("un ami qui envoie ne dérange pas celui qui écrit", await T[3].ev(`(()=>{const e=document.querySelector("textarea.reponse");return e.__memeChamp===1 && document.activeElement===e && e.value==="Manie de compter"})()`));
  await ecrire(T[2], M[1] + " !"); await clic(T[2], "#envoyer"); verif("même idée qu'un ami : à changer ou à garder", await attendre(T[2], `document.querySelector("#doublon")`, 4000)); await shot(T[2], "tel-doublon.png"); await clic(T[2], "#garder"); await exiger(T[2], vue("ecrit"), 4000); await secret("l'écriture", [M[0], M[1], M[1], "Manie de compter"].map((x, i) => (i === 2 || i === 1 ? "\u0000" : x)));
  await T[3].ev(`sessionStorage.clear()`); await T[3].send("Page.reload"); await wait(300); verif("téléphone rechargé : il retrouve sa place et son brouillon", await attendre(T[3], `window.VILLERS_MANETTE && ${vue("ecrire")} && document.querySelector("textarea.reponse").value==="Manie de compter"`, 9000)); await shot(tv, "tele-ecrire.png");
  await ecrire(T[3], M[3]); await clic(T[3], "#envoyer"); await phase("voter", 5000); verif("tous ont répondu : on n'attend pas le minuteur", true);

  /* ---------- tour 1 : voter, révéler ---------- */
  for (const t of T) await exiger(t, vue("voter")); await wait(700); await shot(tv, "tele-voter.png"); await shot(T[0], "tel-voter.png"); const n = await tv.ev(`${P}.options.length`);
  verif("cinq réponses, la sienne n'est pas proposée", n === 5 && (await Promise.all(T.map((t) => t.ev(`document.querySelectorAll(".rep").length`)))).every((x) => x === 4)); verif("le texte d'un joueur reste du texte", await tv.ev(`!window.__xss && !document.querySelector(".option img[src=x]") && document.querySelector(".grille").textContent.includes("<img src=x")`));
  verif("les quatre téléphones ne savent pas laquelle est vraie", (await Promise.all(T.map((t) => t.ev(`__recu.some(x=>/"genre":"(vraie|leurre|mensonge)"/.test(x))`)))).every((x) => x === false));
  const o0 = await option(cles[0]), o1 = await option(cles[1]), ov = await option("vraie"); await taille(T[1], 844, 390, true, 2); await wait(300); await shot(T[1], "tel-voter-couche.png"); await taille(T[1], 390, 844, true, 2);
  await clic(T[0], `[data-i='${ov}']`); await clic(T[0], `[data-i='${o1}']`); await clic(T[1], `[data-i='${ov}']`); await clic(T[2], `[data-i='${o0}']`); await clic(T[3], `[data-i='${o0}']`);
  await phase("reveler", 5000); await exiger(tv, `document.querySelector(".projecteur.revele .prise")`, 15000); await wait(250); await shot(tv, "tele-mensonge.png");
  await exiger(tv, `document.querySelector(".projecteur.vrai.revele .prise")`, 15000); await shot(tv, "tele-verite.png"); verif("celle qui a trouvé la vraie est félicitée", await attendre(T[1], `document.body.innerText.toLowerCase().includes("bien vu")`, 2000)); await shot(T[1], "tel-bravo.png");
  const s = await tv.ev(`${P}.scores`); verif("points : 2 amis piégés, le mensonge partagé paie ses deux auteurs", cles.map((c) => s[c]).join() === "100,150,50,0", cles.map((c) => s[c]).join());

  /* ---------- tour 1 : applaudir ---------- */
  await phase("applaudir", 9000); for (const t of T) await exiger(t, vue("applaudir")); const o3 = await option(cles[3]); await wait(400); await clic(T[0], `[data-i='${o3}']`); await shot(T[0], "tel-applaudir.png"); for (let k = 0; k < 4; k++) await clic(T[0], `[data-i='${o3}']`); await shot(tv, "tele-applaudir.png");
  for (const i of [1, 2]) for (let k = 0; k < 5; k++) await clic(T[i], `[data-i='${k < 3 ? o3 : o0}']`); for (let k = 0; k < 5; k++) await clic(T[3], `[data-i='${o0}']`);
  await exiger(tv, `${P}.phase === "prix"`, 5000); verif("prix du plus beau mensonge", (await tv.ev(`${P}.laureats.join()+"/"+${P}.options[${o3}].bravos`)) === o3 + "/11"); await wait(250); await shot(tv, "tele-prix.png"); await phase("scores"); await wait(700); await shot(tv, "tele-scores.png");

  /* ---------- tour 2 : la télé est rechargée, un téléphone disparaît pendant le vote ---------- */
  await phase("ecrire"); for (const t of T) await exiger(t, vue("ecrire")); await ecrire(T[0], "Bonnet pointu"); await clic(T[0], "#envoyer"); await exiger(T[0], vue("ecrit"), 4000); const avant = await tv.ev(`JSON.stringify([${P}.tours,${P}.scores,${P}.i])`);
  await tv.send("Page.reload"); await wait(500); await exiger(tv, `window.VILLERS_SALLE && ${V}.joueurs.filter(j=>j.connecte).length === 4`, 15000); await tv.ev(`VILLERS_MARIAGE.pret.then(()=>VILLERS_MARIAGE.definir({})).then(()=>1)`); await clic(T[0], "#v-lancer"); await phase("ecrire", 6000);
  verif("télé rechargée : même tour, mêmes scores, réponse gardée", (await tv.ev(`JSON.stringify([${P}.tours,${P}.scores,${P}.i])`)) === avant && (await attendre(T[0], vue("ecrit"), 5000)));
  for (const [i, t] of [[1, "Tempête de sable"], [2, "Oncle bavard"], [3, "Marmite percée"]]) { await exiger(T[i], vue("ecrire"), 5000); await ecrire(T[i], t); await clic(T[i], "#envoyer"); } await phase("voter", 5000);
  await T[3].send("Page.navigate", { url: "about:blank" }); await exiger(tv, `!${V}.joueurs[3].connecte`, 20000); const w = await option("vraie"); for (let i = 0; i < 3; i++) { await exiger(T[i], vue("voter")); await clic(T[i], `[data-i='${w}']`); }
  await phase("reveler", 5000); verif("un téléphone parti pendant le vote ne bloque personne", true); await T[3].send("Page.navigate", { url: base + "manette.html?r=MENT&j=4" }); verif("et il revient dans la partie", await attendre(tv, `${V}.joueurs[3].connecte && ${V}.joueurs.length === 4`, 15000));
  verif("dernier tour : points doublés", (await tv.ev(`${P}.gains[${JSON.stringify(cles[0])}]`)) === 200); await exiger(tv, `${P}.phase === "applaudir"`, 25000); await tv.ev(`MENTEURS.passer()`);
  verif("podium", await attendre(tv, `${V}.phase === "resultats"`, 9000)); verif("chaque téléphone montre son rang", (await Promise.all(T.map((t) => attendre(t, `document.querySelector(".v-app .rang")`, 5000)))).every(Boolean)); await wait(2300); await shot(tv, "tele-podium.png"); await shot(T[1], "tel-podium.png");
  const err = [tv, ...T].flatMap((p) => p.erreurs); verif("aucune erreur JavaScript", err.length === 0, err[0] || "");
} catch (e) { rates++; console.log("ARRÊT", e.stack); for (const t of T) console.log(t.nom, await t.ev(`location.href+" "+(document.querySelector(".v-app .zone")||{}).innerText`)); console.log("télé", await tv.ev(`VILLERS_SALLE.phase+" "+JSON.stringify(MENTEURS.P)`)); }
console.log(nb - rates + "/" + nb + " vérifications, " + Math.round((Date.now() - t0) / 1000) + " s"); fermerTout(); srv.kill(); process.exit(rates ? 1 : 0);
