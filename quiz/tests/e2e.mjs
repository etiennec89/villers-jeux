// Une partie entière avec une télé et quatre téléphones (vrais Chrome, serveur local, rien ne passe par Supabase). Environ une minute et demie
// avec les captures. Le .env n'est jamais lu : les clins d'œil privés restent neutres, à l'écran comme sur les captures.
// node quiz/tests/e2e.mjs [dossier des captures]        LOGICIEL=1 : sans la carte graphique
//  salle d'attente, les huit épreuves, un téléphone rechargé en pleine question, un buzzer départagé malgré 150 ms de retard, podium, « Rejouer », télé rechargée.
//  Le premier téléphone sait tout, le deuxième se trompe, le troisième a une connexion lente, le quatrième oublie parfois de répondre.
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs"); const { creerServeur } = await import("../../serveur/serveur.mjs");
import { mkdirSync } from "node:fs";
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const echecs = [], t0 = Date.now(); let nb = 0;
const verif = (nom, ok, detail = "") => { nb++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const partie = (t) => console.log(t + "  [" + Math.round((Date.now() - t0) / 1000) + " s]");
const attendre = async (p, x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(x).catch(() => false)) return Date.now() - t; await wait(40); } return false; };
const pret = (nom, ms) => verif(nom, ms !== false, ms === false ? "jamais" : ms + " ms");
const taille = (p, w, h, mobile) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile });
const shot = async (p, f) => { if (dir) await p.shot(f + ".png"); };
const clic = async (p, css) => { // vrai toucher au centre de l'élément : il échoue si quelque chose le recouvre
  const r = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)}); if(!e||e.disabled) return null; e.scrollIntoView({block:"nearest"}); const r=e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  if (!r) return false; await p.toucher("touchStart", [r]); await p.toucher("touchEnd", []); await wait(40); return true;
};
const S = "VILLERS_SALLE", M = "VILLERS_MANETTE", ecran = `document.querySelector(".v-app .zone").dataset.ecran`, V = `(window.${M} && ${M}.S.etat && ${M}.S.etat.vue || {})`, G = "QUIZ.G", derniere = `(()=>{const q=${G}.tirage.sortis.at(-1);return {type:q.type,bonne:q.bonne,vrai:q.vrai,valeur:q.valeur,suite:q.suite,min:q.min,max:q.max}})()`;
let s, fini = false;
const neutre = "(()=>{const f=window.fetch; window.fetch=(u,...a)=>/api\\/env/.test(String(u&&u.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);})()";
try {
  s = await creerServeur({ port: 0, hote: "127.0.0.1" }); const base = s.url;
  partie("A. salle d'attente");
  const manches = ["cabines", "corne", "maree", "phare", "train", "crabe", "criee", "finale"];
  const tv = await page(base + "quiz/index.html?salle=DIGU&vite=0.3&nb=1&manche=" + manches.join(), { dir, init: neutre }); await taille(tv, 1920, 1080);
  pret("la télé affiche la salle", await attendre(tv, `window.${S} && document.querySelector("#v-code").textContent === "DIGU"`));
  const amis = ["lucie", "pierre", "theo", "astrid"], tels = [];
  const ouvrir = async (i) => { const t = await page(base + "quiz/manette.html?r=DIGU&j=" + (i + 1), { mobile: true, dir, init: neutre, nom: "TEL" + (i + 1) }); await taille(t, i === 3 ? 844 : 390, i === 3 ? 390 : 844, true); t.i = i; return t; };
  for (const deux of [[0, 1], [2, 3]]) tels.push(...await Promise.all(deux.map(ouvrir)));
  for (const t of tels) { await attendre(t, `document.querySelector("[data-ami=${amis[t.i]}]")`); await clic(t, `[data-ami=${amis[t.i]}]`); await attendre(tv, `${S}.joueurs.length === ${t.i + 1}`); }
  verif("quatre joueurs inscrits", (await tv.ev(`${S}.joueurs.map((j) => j.char).join()`)) === amis.join(), await tv.ev(`${S}.joueurs.map((j) => j.char).join()`));
  verif("liaison par le serveur local", (await tv.ev(`${S}.hub.kind`)) === "serveur"); await shot(tv, "tv-00-salle"); await shot(tels[0], "tel-00-salle");
  // troisième téléphone : 150 ms de retard à l'aller comme au retour (horloge et appuis)
  await tels[2].ev(`(()=>{ const L=${M}.link, s=L.send; L.send=(...a)=>setTimeout(()=>s.apply(L,a),150); const r=QUIZ_TEL.h.recevoir; QUIZ_TEL.h.recevoir=(m)=>{ setTimeout(()=>r(m),150); return true; }; })()`);
  // date d'affichage de chaque question sur chaque téléphone (même ordinateur, donc même Date.now)
  await Promise.all(tels.map((t) => t.ev(`window.VUES={}, new MutationObserver(()=>{ if(document.querySelector(".zone .v-reponse")){ const c=${V}.cle; if(c && !VUES[c]) VUES[c]=Date.now(); } }).observe(document.body,{childList:true,subtree:true})`)));

  partie("B. la partie"); const pid2 = await tels[1].ev(`${M}.pid`);
  await clic(tels[0], "#v-lancer"); pret("le chef lance depuis son téléphone", await attendre(tv, `${S}.phase === "jeu" && !!${G}`));
  const vus = new Set(), fuites = new Set(), secrets = ["bonne", "vrai", "valeur", "suite", "bonOrdre", "info", "fausses"]; let recharge = null, duel = null, clavierNombre = null;

  async function jouer(t) { // un joueur : répond à chaque nouvelle vue
    let faite = "", parti = 0;
    while (!fini) {
      const v = await t.ev(`(()=>{const v=${V};return {type:v.type,cle:v.cle||v.id,choix:v.choix,barres:v.barres,cles:Object.keys(v),fait:v.fait,rate:v.rate,pret:!!document.querySelector(".zone button:not([disabled])")&&!document.querySelector(".pret")}})()`).catch(() => null);
      if (!v || !v.type || !v.pret || v.type + v.cle === faite || v.fait != null || !["choix4", "vf", "buzz", "pari", "estimer", "ordonner", "miser"].includes(v.type)) { await wait(60); continue; }
      vus.add(v.type); v.cles.filter((c) => secrets.includes(c)).forEach((c) => fuites.add(v.type + "." + c));
      const q = await tv.ev(derniere), i = t.i, sait = i === 0 || (i === 2 && parti % 2 === 0); if (!q) continue;
      if (v.type === "buzz") { await wait(150); if (i !== 0) { await wait(250); continue; } faite = v.type + v.cle; await buzzer(v.cle); continue; }
      faite = v.type + v.cle; parti++;
      if (dir && t.i === 0) { await wait(250); await shot(t, "tel-" + v.type); } if (dir && t.i === 3) { await wait(250); await shot(t, "tel-" + v.type + "-couche"); }
      if (v.type === "estimer" && i === 1 && !recharge) { // le deuxième téléphone recharge sa page au milieu de la question
        const d = Date.now(); await t.send("Page.reload"); await wait(250); const ok = await attendre(t, `${V}.type === "estimer" && ${V}.cle === "${v.cle}" && !!document.querySelector("#valider")`, 12000);
        recharge = { ok: ok !== false, ms: Date.now() - d, pid: await t.ev(`${M}.pid`), joueurs: await tv.ev(`${S}.joueurs.length`) };
      }
      if (i === 3 && v.type === "vf") continue; // il oublie de répondre : la partie doit avancer sans lui
      await wait(200 + i * 120);
      if (v.type === "choix4") { const bon = v.choix.indexOf(q.bonne), k = sait ? bon : [0, 1, 2, 3].find((x) => x !== bon && !(v.barres || []).includes(x)); await clic(t, `.v-reponse[data-i="${k}"]`); }
      else if (v.type === "vf") await clic(t, `.vf.${(sait ? q.vrai : !q.vrai) ? "v" : "f"}`);
      else if (v.type === "pari") await clic(t, ".vf.v"); else if (v.type === "miser") await clic(t, `.mise[data-i="${i === 0 ? 3 : i}"]`);
      else if (v.type === "ordonner") { const l = sait ? q.suite : q.suite.slice().reverse(); for (const x of l.slice(0, 3)) await clic(t, `.wagon[data-i="${v.choix.indexOf(x)}"]`); await clic(t, "#valider"); }
      else if (v.type === "estimer") {
        if (i === 0) { await clic(t, "[name=nombre]"); await t.ev(`document.querySelector("[name=nombre]").select()`); await t.send("Input.insertText", { text: String(q.valeur) }); await wait(80); clavierNombre = await t.ev(`document.querySelector("[name=nombre]").value.replace(/\\D/g,"")`) === String(q.valeur); }
        else for (let k = 0; k < i * 2; k++) await clic(t, `[aria-label="${i === 1 ? "Moins" : "Plus"}"]`);
        await clic(t, "#valider");
      }
    }
  }
  async function buzzer(id) { // le téléphone lent appuie 120 ms AVANT le premier : son appui arrive après, il doit pourtant gagner
    const h = await tv.ev(`Date.now()`) + 1200, appui = (d) => `new Promise((r)=>setTimeout(()=>{ const b=document.querySelector("#buzzer"); if(b) b.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,cancelable:true})); r(!!b); }, ${d} - Date.now()))`;
    if (dir && !duel) { await shot(tels[0], "tel-buzz"); await shot(tels[3], "tel-buzz-couche"); await shot(tv, "tv-corne-lecture"); }
    await Promise.all([tels[2].ev(appui(h)), tels[0].ev(appui(h + 120))]); await attendre(tv, `document.querySelector(".candidat .vedette .nom")`, 4000); const nom = await tv.ev(`document.querySelector(".candidat .vedette .nom")?.textContent`); duel = duel || []; duel.push(nom);
  }
  async function photographier() { // une capture de la télé à chaque changement de scène
    let avant = ""; const pris = {};
    while (!fini) { const e = await tv.ev(`(()=>{ if(${S}.phase!=="jeu") return ""; const c=document.querySelector("#quiz").className.split(" ")[0].replace("m-",""); const f=(x)=>!!document.querySelector("#quiz "+x); return c+"-"+(f(".annonce-manche")?"annonce":f(".fini, .gare.parti")?"reponse":f(".candidat")?"candidat":"question"); })()`).catch(() => "");
      if (e && e !== avant) { avant = e; pris[e] = (pris[e] || 0) + 1; if (pris[e] === 1) { if (dir) { await wait(/reponse/.test(e) ? 1300 : 700); await shot(tv, "tv-" + e); } const b = await tv.ev(deborde); if (b) debords.push(e + " : " + b); } } await wait(80); }
  }
  // rien ne doit sortir de l'écran ni être coupé
  const debords = [], deborde = `(()=>{ const l=[]; document.querySelectorAll("#quiz .panneau .texte, #quiz .panneau .info, #quiz .carte .mot span, #quiz .colis span, #quiz .wagon span, #quiz .fiche .nom").forEach((e)=>{ const r=e.getBoundingClientRect(); if(r.width && !e.closest(".convoi") && (r.left<-2||r.right>innerWidth+2||r.top<-2||r.bottom>innerHeight+2)) l.push(e.className+" "+e.textContent.slice(0,40)); }); return l.slice(0,3).join(" | "); })()`;
  const boucles = [...tels.map(jouer), photographier()]; let i = -1;
  const suivi = Date.now(); while (Date.now() - suivi < 200000) { const e = await tv.ev(`${S}.phase === "resultats" ? "fin" : ${G} && ${G}.i`); if (e === "fin") break; if (e !== i && e != null) { i = e; partie("   " + manches[e]); } await wait(150); }
  pret("la partie va jusqu'au podium", await attendre(tv, `${S}.phase === "resultats" && document.querySelectorAll(".v-marche").length >= 3`, 5000)); fini = true; await Promise.all(boucles);

  partie("C. vérifications");
  const attendus = ["choix4", "vf", "buzz", "pari", "estimer", "ordonner", "miser"]; verif("toutes les vues du téléphone ont servi", attendus.every((x) => vus.has(x)), [...vus].join());
  verif("aucune réponse envoyée aux téléphones avant la fin", fuites.size === 0, [...fuites].join());
  verif("téléphone rechargé en pleine question : même place, même question", !!recharge && recharge.ok && recharge.pid === pid2 && recharge.joueurs === 4, recharge ? recharge.ms + " ms" : "jamais fait");
  verif("buzzer : le téléphone lent qui a appuyé 120 ms plus tôt a la main", !!duel && duel[0] === (await tv.ev(`${S}.joueurs[2].nom`)), (duel || []).join());
  verif("nombre tapé au clavier du téléphone", clavierNombre === true);
  const dates = await Promise.all([0, 2, 3].map((k) => tels[k].ev("VUES"))), ecarts = Object.keys(dates[0]).filter((c) => dates.every((d) => d[c])).map((c) => Math.max(...dates.map((d) => d[c])) - Math.min(...dates.map((d) => d[c]))).sort((a, b) => a - b);
  verif("la question s'affiche en même temps partout (médiane < 60 ms)", ecarts.length >= 3 && ecarts[ecarts.length >> 1] < 60, `médiane ${ecarts[ecarts.length >> 1]} ms, pire ${ecarts.at(-1)} ms, ${ecarts.length} questions`);
  const sc = await tv.ev(`${S}.joueurs.map((j) => j.score)`); verif("celui qui sait tout a le plus de points", sc[0] > sc[1] && sc[0] > sc[3], sc.join(" / ")); verif("celui qui se trompe n'est pas sous zéro", sc[1] >= 0);
  verif("rien ne sort de l'écran", debords.length === 0, debords.join(" ; "));
  await wait(dir ? 1800 : 300); await shot(tv, "tv-99-podium"); await shot(tels[0], "tel-99-podium"); pret("chaque téléphone affiche son rang", await attendre(tels[1], `document.querySelector(".v-app .rang")`));
  verif("les questions posées sont retenues pour la prochaine soirée", (await tv.ev(`JSON.parse(localStorage.getItem("villers_quiz_vus")).length`)) >= 8, await tv.ev(`JSON.parse(localStorage.getItem("villers_quiz_vus")).length`));
  const vues = await tv.ev(`JSON.parse(localStorage.getItem("villers_quiz_vus"))`);
  await clic(tels[0], "#v-rejouer"); pret("« Rejouer » : nouvelle partie, scores à zéro", await attendre(tv, `${S}.phase === "jeu" && ${G}.i === 0 && ${S}.joueurs.every((j) => j.score === 0)`)); await attendre(tv, `${G}.tirage.sortis.length > 0`);
  verif("la première question n'a pas déjà été posée", !vues.includes(await tv.ev(`${G}.tirage.sortis[0].id`)));
  // la télé recharge sa page (ou le navigateur a planté) : on reprend au début de l'épreuve, avec les points
  await tv.ev(`(()=>{ const g=${G}; g.joueurs[0].score=300; ${S}.memoriser({ i: 3, programme: g.programme, equipes: g.equipes, stats: g.stats, scores: Object.fromEntries(g.joueurs.map((j) => [j.cle, j.score])) }); })()`); await wait(300); await tv.send("Page.reload"); await wait(400);
  await attendre(tv, `window.${S} && ${S}.joueurs.filter((j) => j.connecte).length === 4`, 15000); for (const type of ["keyDown", "keyUp"]) await tv.send("Input.dispatchKeyEvent", { type, code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 });
  pret("télé rechargée : la partie reprend à la même épreuve avec les points", await attendre(tv, `${S}.phase === "jeu" && ${G} && ${G}.i === 3 && ${G}.joueurs[0].score === 300`, 6000)); pret("et les téléphones reçoivent la question", await attendre(tels[3], `${V}.type === "estimer" && !!document.querySelector("#valider")`, 8000));
  const err = [tv, ...tels].flatMap((p) => p.erreurs.map((e) => p.nom + " " + e)); verif("aucune erreur JavaScript", err.length === 0, err.join(" | ").slice(0, 600));
} catch (e) { fini = true; echecs.push(e.message); console.log("ARRÊT :", e.stack); }
fermerTout(); if (s) await s.fermer();
console.log((echecs.length ? "QUIZ ÉCHEC : " + echecs.join(" ; ") : "QUIZ OK") + ` (${nb} vérifications, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(echecs.length ? 1 : 0);
