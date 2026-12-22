// Bout en bout : une télé et quatre téléphones (vrais Chrome, serveur local, jamais Supabase), de la salle d'attente au podium. ~1 minute.
//   node imposteur/tests/e2e.mjs [port] [dossier des captures]
// Un téléphone recharge sa page en plein débat. À chaque étape avant la vérité, on cherche les mots secrets dans toute la page de la
// télé, dans son stockage, dans les journaux, et dans TOUT ce que chaque téléphone a reçu du réseau (WebSocket et liaison directe).
import { spawn } from "node:child_process"; import { join } from "node:path"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs";
const port = process.argv[2] || "8952", dir = process.argv[3], racine = fileURLToPath(new URL("../../", import.meta.url)), base = "http://localhost:" + port + "/imposteur/"; if (dir) mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [join(racine, "serveur/serveur.mjs"), port, "--silencieux"], { stdio: "ignore" }); await wait(900);
let nb = 0, rates = 0; const t0 = Date.now(), verif = (nom, ok, d = "") => { nb++; if (!ok) rates++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "") + "  [" + Math.round((Date.now() - t0) / 1000) + " s]"); return ok; };
const attendre = async (p, x, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await p.ev(`(()=>{try{return !!(${x})}catch(e){return false}})()`)) return true; await wait(70); } return false; };
const exiger = async (p, x, ms) => { if (!(await attendre(p, x, ms))) throw new Error(p.nom + " : attendu " + x); };
const shot = async (p, f) => { if (dir) await p.shot(f); }, taille = (p, w, h, mobile, dsf = 1) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
const centre = (p, css) => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
const clic = async (p, css) => { await exiger(p, `document.querySelector(${JSON.stringify(css)})`, 5000); const c = await centre(p, css); await p.toucher("touchStart", [c]); await p.toucher("touchEnd", []); await wait(60); };
const V = "VILLERS_SALLE", P = "IMPOSTEUR.publique()", phase = (x, ms = 9000) => exiger(tv, `${P}.phase === "${x}"`, ms), vue = (t) => `document.querySelector(".v-app .zone").dataset.ecran === "vue:${t}"`;
const partout = async (f) => (await Promise.all(T.map(f))).every(Boolean);
/* tout ce qui arrive sur la page est noté : relais (WebSocket) et liaison directe (WebRTC) ; les journaux aussi */
const ESPION = `window.__recu=[];(()=>{const n=(e)=>{if(typeof e.data==="string")__recu.push(e.data)},W=WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);this.addEventListener("message",n)}};
  const c=RTCPeerConnection.prototype.createDataChannel;RTCPeerConnection.prototype.createDataChannel=function(...a){const d=c.apply(this,a);d.addEventListener("message",n);return d};
  const R=RTCPeerConnection;window.RTCPeerConnection=class extends R{constructor(...a){super(...a);this.addEventListener("datachannel",(e)=>e.channel.addEventListener("message",n))}};
  for(const k of ["log","info","warn","error","debug"]){const f=console[k];console[k]=(...a)=>{__recu.push("journal "+a.join(" "));f.apply(console,a)}}})()`;
let tv, T = [], mots = []; // mots[i] = mot du téléphone i (null pour la Mouette)
async function secret(quand) { // aucun mot sur la télé ; sur chaque téléphone, aucun mot d'un autre, et le sien masqué
  const tous = [...new Set(mots.filter(Boolean))], fuites = await tv.ev(`(()=>{const t=document.documentElement.outerHTML+document.title+JSON.stringify({...sessionStorage})+JSON.stringify({...localStorage})+__recu.filter(x=>x.startsWith("journal")).join()+JSON.stringify(${P});return ${JSON.stringify(tous)}.filter(m=>t.includes(m)).length})()`);
  const tel = await Promise.all(T.map((t, i) => t.ev(`(()=>{const l=${JSON.stringify(tous.filter((m) => m !== mots[i]))},r=__recu.slice(window.__debut||0).join("\\n"),d=document.documentElement.outerHTML;return l.filter(m=>r.includes(m)).length+(${JSON.stringify(mots[i])}&&d.includes(${JSON.stringify(mots[i])})?1:0)})()`)));
  verif("secret gardé : " + quand, fuites === 0 && tel.every((x) => x === 0), "télé " + fuites + ", téléphones " + tel);
}
async function regarder() { // chacun garde le doigt posé, lit son mot, relâche
  mots = await Promise.all(T.map(async (t) => { await exiger(t, vue("donne")); const c = await centre(t, "#m-mot"); await t.toucher("touchStart", [c]); await wait(120); return t.ev(`(document.querySelector("#m-mot .secret")||{}).textContent||null`); }));
}
const lacher = () => Promise.all(T.map((t) => t.toucher("touchEnd", [])));
try {
  const amis = ["lucie", "pierre", "julie", "noa"]; tv = await page(base + "?salle=IMPO", { nom: "TV", dir, init: ESPION }); await taille(tv, 1920, 1080, false);
  await exiger(tv, `document.querySelector("#v-code").textContent === "IMPO"`); await tv.ev(`VILLERS_MARIAGE.pret.then(()=>VILLERS_MARIAGE.definir({})).then(()=>1)`); // jamais de valeurs privées dans une capture
  for (let i = 0; i < 4; i++) { const t = await page(base + "manette.html?r=IMPO&j=" + (i + 1), { mobile: true, nom: "TEL" + (i + 1), dir, init: ESPION }); await taille(t, 390, 844, true, 2); T.push(t); }
  for (let i = 0; i < 4; i++) { await clic(T[i], `[data-ami=${amis[i]}]`); await exiger(tv, `${V}.joueurs.length === ${i + 1}`); }
  const cles = await tv.ev(`${V}.joueurs.map(j=>j.cle)`); verif("quatre joueurs dans la salle", (await tv.ev(`${V}.joueurs.map(j=>j.char).join()`)) === amis.join()); await shot(tv, "tele-salle.png");
  await tv.ev(`Object.assign(${V}.options,{manches:2,intrus:"voisin"})`); await exiger(T[0], `!document.querySelector("#v-lancer").disabled`); await clic(T[0], "#v-lancer");
  verif("les règles sur les quatre téléphones", await partout((t) => attendre(t, vue("regles")))); await shot(T[1], "tel-regles.png"); for (const t of T) await clic(t, "#m-pret");
  await phase("donne", 4000); verif("tous prêts : on n'attend pas la fin du minuteur", true);

  /* ---------- manche 1 : tout le monde démasque l'imposteur ---------- */
  await wait(300); await shot(T[0], "tel-mot-cache.png"); await regarder(); await shot(T[0], "tel-mot-vu.png"); await lacher(); await wait(120);
  const compte = {}; mots.forEach((m) => { compte[m] = (compte[m] || 0) + 1; }); const imp = mots.findIndex((m) => compte[m] === 1); verif("trois mots pareils, un différent", Object.keys(compte).length === 2 && imp >= 0 && mots.every(Boolean)); const bande = mots[(imp + 1) % 4]; await secret("la donne");
  for (const t of T) await clic(t, "#m-vu"); await phase("parole", 4000); let vus = 0;
  for (let k = 0; k < 8; k++) { // deux tours de quatre
    const q = cles.indexOf(await tv.ev(`${P}.parleur`)), autre = (q + 1) % 4; await exiger(T[q], `document.querySelector("#m-dit")`, 4000); vus++;
    if (k < 2) { await clic(T[autre], "[data-mimique=" + (k ? "louche" : "colle") + "]"); verif("réaction visible sur la télé", await attendre(tv, `document.querySelector("[data-cle='${cles[q]}'] .mimiques")`, 3000)); }
    if (k === 1) { await wait(500); await shot(tv, "tele-parole.png"); await shot(T[q], "tel-parole.png"); await shot(T[autre], "tel-ecoute.png"); await secret("la parole"); }
    const n = await tv.ev(`${P}.n`); await wait(550); await clic(T[q], "#m-dit"); await exiger(tv, `${P}.n > ${n}`, 4000);
  }
  verif("chacun a parlé deux fois, puis le débat", vus === 8 && (await tv.ev(`${P}.phase`)) === "debat"); await exiger(T[0], vue("debat"));
  for (let i = 0; i < 4; i++) if (i !== imp) await clic(T[i], `[data-choix='${cles[imp]}']`); verif("trois doigts pointés sur la télé", await attendre(tv, `document.querySelectorAll("[data-cle='${cles[imp]}'] .i-doigts .v-portrait").length === 3`, 3000)); await wait(400); await shot(tv, "tele-debat.png"); await shot(T[(imp + 1) % 4], "tel-debat.png");
  const r = (imp + 2) % 4; await T[r].send("Page.reload"); await wait(300); verif("téléphone rechargé : il retrouve sa place et le débat", await attendre(T[r], `window.VILLERS_MANETTE && ${vue("debat")} && document.querySelector(".v-choix-ami.oui")`, 9000));
  const c = await centre(T[r], "#m-mot"); await T[r].toucher("touchStart", [c]); await wait(100); verif("et son mot", (await T[r].ev(`document.querySelector("#m-mot .secret").textContent`)) === mots[r]); await T[r].toucher("touchEnd", []); await wait(100); await secret("le débat");
  for (let i = 0; i < 3; i++) await clic(T[i], "#m-pret"); await phase("vote", 5000); await exiger(T[3], vue("vote"));
  for (let i = 0; i < 4; i++) { await clic(T[i], `[data-choix='${cles[i === imp ? (imp + 1) % 4 : imp]}']`); if (i === 1) { await shot(T[1], "tel-vote.png"); await secret("le vote"); } await clic(T[i], "#m-voter"); }
  await phase("projecteur", 5000); await exiger(tv, `${P}.projecteur.role`, 6000); verif("le projecteur désigne le bon", (await tv.ev(`${P}.projecteur.cle + ${P}.projecteur.role`)) === cles[imp] + "imposteur"); await wait(600); await shot(tv, "tele-projecteur.png"); await secret("le projecteur");
  await phase("rattrapage", 8000); await exiger(T[imp], vue("texte")); await secret("le rattrapage"); await wait(200); await shot(T[imp], "tel-rattrapage.png");
  await T[imp].ev(`document.querySelector("[name=texte]").value=${JSON.stringify("le " + bande.toLowerCase())}`); await clic(T[imp], ".v-bouton.rouge"); for (let i = 0; i < 4; i++) if (i !== imp) await clic(T[i], `[data-choix='${cles[(i + 1) % 4 === imp ? (i + 2) % 4 : (i + 1) % 4]}']`);
  await phase("verite", 6000); await wait(2300); await shot(tv, "tele-verite.png"); await shot(T[imp], "tel-verite.png"); const g = await tv.ev(`${P}.gains`); verif("points : 3 et plus à la bande, 2 pour le mot deviné", cles.every((k, i) => (i === imp ? g[k] === 2 : g[k] >= 3)), Object.values(g)); verif("les deux mots enfin affichés", await tv.ev(`${JSON.stringify([...new Set(mots)])}.every(m=>document.querySelector(".i-mots").textContent.includes(m))`));

  /* ---------- manche 2 : égalité, départage, l'intrus s'en sort ; un téléphone couché ---------- */
  for (const t of T) await t.ev(`window.__debut=__recu.length`); for (const t of T) await clic(t, "#m-pret"); await phase("donne", 5000); await regarder(); await lacher(); await wait(100); await secret("deuxième donne");
  for (const t of T) await clic(t, "#m-vu"); await phase("parole", 4000); await taille(T[3], 844, 390, true, 2); await wait(300); await shot(T[3], "tel-couche.png"); await taille(T[3], 390, 844, true, 2);
  while ((await tv.ev(`${P}.phase`)) === "parole") { const n = await tv.ev(`${P}.n`); await tv.send("Input.dispatchKeyEvent", { type: "keyDown", code: "Space", key: " " }); await tv.send("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " " }); await exiger(tv, `${P}.n > ${n}`, 2000); }
  verif("la barre d'espace fait avancer", (await tv.ev(`${P}.phase`)) === "debat"); await exiger(T[3], vue("debat")); for (let i = 0; i < 3; i++) await clic(T[i], "#m-pret"); await phase("vote", 5000); await exiger(T[3], vue("vote"));
  for (const [i, k] of [[0, 1], [1, 0], [2, 0], [3, 1]]) { await clic(T[i], `[data-choix='${cles[k]}']`); await clic(T[i], "#m-voter"); }
  await phase("departage", 5000); verif("égalité : on revote entre les deux", (await tv.ev(`${P}.candidats.length`)) === 2); await exiger(T[2], vue("vote") + ` && document.querySelectorAll("[data-choix]").length === 2`); await secret("le départage");
  for (const [i, k] of [[0, 1], [1, 0], [2, 0], [3, 0]]) { await clic(T[i], `[data-choix='${cles[k]}']`); await clic(T[i], "#m-voter"); }
  await phase("projecteur", 5000); await exiger(tv, `["rattrapage","verite"].includes(${P}.phase)`, 12000); if ((await tv.ev(`${P}.phase`)) === "rattrapage") await tv.ev(`IMPOSTEUR.suivant()`); await phase("verite", 5000); for (const t of T) await clic(t, "#m-pret");
  verif("podium", await attendre(tv, `${V}.phase === "resultats"`, 5000)); verif("chaque téléphone montre son rang", await partout((t) => attendre(t, `document.querySelector(".v-app .rang")`, 4000))); await wait(2300); await shot(tv, "tele-podium.png"); await shot(T[0], "tel-podium.png");

  /* ---------- rejouer, indices écrits ---------- */
  await clic(T[0], "#v-rejouer"); await phase("regles", 5000); await tv.ev(`VILLERS_SALLE.finir()`); await tv.ev(`${V}.options.indices="ecrit"`); await tv.ev(`${V}.lancer()`); await phase("regles"); for (const t of T) await t.ev(`window.__debut=__recu.length`); await tv.ev(`IMPOSTEUR.suivant()`); await phase("donne"); await regarder(); await lacher(); await tv.ev(`IMPOSTEUR.suivant()`); await phase("parole"); await exiger(T[3], vue("parole"));
  const ordre = (await tv.ev(`${P}.ordre`)).map((x) => cles.indexOf(x)); const ecrire = async (i, t) => { await exiger(T[i], `document.querySelector("[name=indice]")`); await T[i].ev(`(()=>{const e=document.querySelector("[name=indice]");e.value=${JSON.stringify(t)};e.dispatchEvent(new Event("input",{bubbles:true}))})()`); await clic(T[i], "#m-envoyer"); };
  await ecrire(ordre[1], "brouillon"); verif("un brouillon ne s'affiche pas", (await attendre(tv, `${P}.brouillons.length === 1`, 3000)) && !(await tv.ev(`document.body.textContent.includes("brouillon")`))); await shot(T[ordre[1]], "tel-ecrit.png");
  await ecrire(ordre[0], "c'est " + mots[ordre[0]]); verif("un indice qui contient son mot est refusé", await attendre(T[ordre[0]], `document.querySelector(".avis")`, 3000) && (await tv.ev(`${P}.brouillons.length`)) === 1);
  await ecrire(ordre[0], "ça me parle"); verif("indice affiché, puis celui préparé part tout seul", await attendre(tv, `document.body.textContent.includes("ça me parle")`, 6000) && await attendre(tv, `document.body.textContent.includes("brouillon")`, 7000)); await wait(500); await shot(tv, "tele-ecrit.png"); await secret("les indices écrits");
  const err = [tv, ...T].flatMap((p) => p.erreurs); verif("aucune erreur JavaScript", err.length === 0, err[0] || "");
} catch (e) { rates++; console.log("ARRÊT", e.stack); for (const t of T) console.log(t.nom, await t.ev(`location.href+" "+(document.querySelector(".v-app .zone")||{}).innerText+" / "+JSON.stringify((VILLERS_MANETTE.S.etat||{}).vue&&VILLERS_MANETTE.S.etat.vue.type)`)); console.log("télé", await tv.ev(`IMPOSTEUR.publique().phase+" "+IMPOSTEUR.publique().prets`)); }
console.log(nb - rates + "/" + nb + " vérifications, " + Math.round((Date.now() - t0) / 1000) + " s"); fermerTout(); srv.kill(); process.exit(rates ? 1 : 0);
