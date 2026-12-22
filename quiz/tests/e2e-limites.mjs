// Cas limites du quiz, avec une seule page Chrome (la télé) et des joueurs au clavier : environ 95 s. Rien ne passe par Supabase, le .env n'est pas lu.
// node quiz/tests/e2e-limites.mjs [dossier des captures]        LOGICIEL=1 : sans la carte graphique
//  deux joueurs seulement, égalité au sommet départagée au clavier, minuteur à zéro, joueur absent, nom hostile, bulle et thème, réponse à la dernière seconde, touches du clavier.
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs"); const { creerServeur } = await import("../../serveur/serveur.mjs");
import { mkdirSync } from "node:fs";
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const echecs = [], t0 = Date.now(); let nb = 0, s = null;
const verif = (nom, ok, detail = "") => { nb++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const init = "(()=>{const f=window.fetch; window.fetch=(u,...a)=>/api\\/env/.test(String(u&&u.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);})()";
try {
  s = await creerServeur({ port: 0, hote: "127.0.0.1" }); const tv = await page("about:blank", { dir, init });
  await tv.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const attendre = async (x, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await tv.ev(x).catch(() => false)) return true; await wait(40); } return false; };
  const ouvrir = async (r) => { await tv.send("Page.navigate", { url: s.url + "quiz/index.html?" + r }); await wait(400); return attendre("window.VILLERS_SALLE && window.QUIZ && document.readyState === 'complete'"); };
  const touche = (type, code) => tv.ev(`dispatchEvent(new KeyboardEvent("${type}", { code: "${code}", key: "${code}", bubbles: true, cancelable: true }))`), tenir = async (code, ms) => { await touche("keydown", code); await wait(ms); await touche("keyup", code); };
  const texte = `document.querySelector("#quiz .panneau .texte")?.textContent || ""`, shot = async (f) => { if (dir) await tv.shot(f + ".png"); };

  console.log("A. deux joueurs au clavier, égalité, estimation finale");
  await ouvrir("salle=LIMA&vite=0.2&nb=1&manche=finale"); await tv.ev("QUIZ.R.MANCHES.finale.temps = 5, VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.lancer(), 1");
  verif("la partie démarre à deux", await attendre(`QUIZ.G && QUIZ.G.camps && QUIZ.G.camps.length === 2`));
  await attendre(`!!document.querySelector(".finale .carte")`); const t1 = Date.now(); // personne ne répond : le minuteur va jusqu'à zéro
  verif("minuteur à zéro : la partie continue seule", await attendre(`/Égalité/.test(${texte})`, 20000), Math.round((Date.now() - t1) / 1000) + " s");
  verif("l'estimation finale arrive", await attendre(`QUIZ.G.recolte && QUIZ.G.tirage.sortis.at(-1).type === "estimation"`)); verif("le clavier a son mode d'emploi", await attendre(`/Au clavier/.test(document.querySelector("#quiz .panneau .info").textContent)`, 3000));
  await tenir("ArrowRight", 900); await touche("keydown", "Space"); await touche("keyup", "Space"); await tenir("KeyD", 1700); // le premier valide, le second règle sans valider
  const regle = await tv.ev("QUIZ.G.joueurs.map((j) => j.d.v)"); verif("chacun a réglé son nombre en tenant la touche", regle.every((v) => Number.isFinite(v)) && regle[0] !== regle[1], regle.join(" / ")); await shot("limite-egalite");
  const fin = await attendre(`VILLERS_SALLE.phase === "resultats"`, 30000), but = await tv.ev("QUIZ.G.tirage.sortis.at(-1).valeur"), marches = await tv.ev("QUIZ.G.camps.map((c) => c.marche)"), mieux = Math.abs(regle[0] - but) <= Math.abs(regle[1] - but) ? 0 : 1;
  verif("le plus proche l'emporte, réglage non validé compris", fin && marches[mieux] === marches[1 - mieux] + 1, `réponse ${but}, réglages ${regle.join(" et ")}, marches ${marches.join(" et ")}`);

  console.log("B. les 420 questions avec leur explication tiennent dans le panneau");
  await ouvrir("salle=LIMC&vite=0.2&nb=1&manche=phare"); await tv.ev("VILLERS_SALLE.ajouterBot(), VILLERS_SALLE.ajouterBot(), VILLERS_SALLE.lancer(), 1"); await attendre("!!QUIZ.G"); await tv.ev("document.fonts.ready.then(() => 1)");
  for (const [w, h] of [[1920, 1080], [1366, 768]]) {
    await tv.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await wait(200);
    const r = await tv.ev(`(()=>{ const p=document.querySelector(".panneau"), l=[]; let mini=99, tasses=0; for (const q of QUIZ.R.QUESTIONS) { QUIZ.panneau(q.texte); QUIZ.expliquer(q, q.type==="intrus" ? "L'intrus : "+q.bonne+"." : q.type==="choix" ? q.bonne+"." : q.type==="vraifaux" ? "Vrai !" : ""); const a=p.firstChild, b=p.lastChild; if (a.offsetTop < 0 || b.offsetTop+b.offsetHeight > p.clientHeight) l.push(q.texte); mini=Math.min(mini, parseFloat(getComputedStyle(b).fontSize)); if (+p.style.getPropertyValue("--t") < 1) tasses++; } return { l, mini, tasses }; })()`);
    verif("aucun texte rogné en " + w + "x" + h, r.l.length === 0, `${r.tasses} resserrés, plus petit corps ${r.mini.toFixed(1)} px${r.l.length ? " ; " + r.l.slice(0, 4).join(" | ") : ""}`); if (w === 1920) verif("explication toujours lisible à 4 m (24 px au moins)", r.mini >= 24);
  }

  console.log("C. absent, nom hostile, bulle");
  await ouvrir("salle=LIMB&vite=0.35&nb=1&manche=cabines,criee,corne"); await tv.ev(`for (let i = 0; i < 4; i++) VILLERS_SALLE.ajouterBot(); VILLERS_SALLE.joueurs[3].nom = '<img src=x onerror="window.PIRATE=1"><b>Zoé</b>'; VILLERS_SALLE.lancer(), 1`);
  await attendre(`!!document.querySelector(".cartes.cabine .carte")`); await wait(250);
  const bulle = await tv.ev(`(()=>{ const b=document.querySelector(".bulle"), t=document.querySelector(".theme"); if(b.hidden) return "pas de bulle"; const x=b.getBoundingClientRect(), y=t.getBoundingClientRect(); return x.right > y.left && getComputedStyle(t).opacity > 0.5 ? "coupé" : "net"; })()`); verif("la bulle du goéland ne coupe pas le thème", bulle !== "coupé", bulle); await shot("limite-bulle");
  verif("un nom hostile reste du texte", await tv.ev(`!window.PIRATE && !document.querySelector("#quiz .fiche .nom img, #quiz .fiche .nom b") && [...document.querySelectorAll("#quiz .fiche .nom")].some((e) => e.textContent.startsWith("<img"))`));
  await tv.ev("VILLERS_SALLE.annonce('Dernière question !', 1500), 1"); await wait(400); verif("une annonce ne coupe pas le titre", (await tv.ev(`!!document.querySelector(".v-annonce") && getComputedStyle(document.querySelector("header.tete .manche")).opacity`)) === "0");
  await attendre("QUIZ.G.i === 1"); await tv.ev(`(()=>{ const j=QUIZ.G.joueurs[0]; j.type="tel"; j.connecte=false; j.score=200; })()`); // il a perdu le réseau
  await attendre("QUIZ.G.i === 2", 40000); verif("un absent ne mise pas et ne perd rien à la criée", (await tv.ev("QUIZ.G.joueurs[0].score")) === 200, await tv.ev("QUIZ.G.joueurs[0].score"));
  verif("la partie finit sans lui", await attendre(`QUIZ.G.i === 2 && document.querySelector("#quiz").className === "m-tableau"`, 60000)); 

  console.log("D. réponse à la dernière seconde, touches du clavier pour miser et parier");
  await ouvrir("salle=LIMD&vite=0.2&nb=2&manche=cabines,criee"); await tv.ev("QUIZ.R.MANCHES.cabines.temps = 2, VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.lancer(), 1"); await attendre("!!QUIZ.G");
  // le premier joueur devient un téléphone dont la bonne réponse arrive juste après la fin du minuteur : datée d'avant à la première question, d'après à la seconde
  await tv.ev(`(()=>{ const j=QUIZ.G.joueurs[0]; j.type="tel"; j.connecte=true; window.TARD=[]; let vu=null; setInterval(()=>{ const G=QUIZ.G, r=G&&G.recolte; if(!r||!r.fini||r.cle===vu||TARD.length>1) return; vu=r.cle; const q=G.tirage.sortis.at(-1), v=[...document.querySelectorAll(".carte .mot span")].findIndex((e)=>e.textContent===q.bonne), avant=j.score, d=QUIZ.arbitre.maintenant()+(TARD.length?60:-150); setTimeout(()=>{ r.message(j,{t:"rep",cle:vu,v,d}); },TARD.length?80:0); const n=TARD.push(null)-1; setTimeout(()=>{ TARD[n]=j.score-avant; },1100); },5); })()`);
  await attendre("window.TARD && TARD.length === 2 && TARD.every((x) => x != null)", 25000); const tard = await tv.ev("TARD");
  verif("réponse partie à temps mais arrivée après zéro : elle compte", tard[0] >= 100, tard[0]); verif("réponse donnée après zéro : refusée", tard[1] === 0, tard[1]);
  await tv.ev("QUIZ.G.joueurs[0].type = 'clavier', 1"); verif("au clavier, chaque mise montre sa touche", await attendre(`[...document.querySelectorAll(".colonne kbd")].map((e) => e.textContent).join("") === "←↑↓→"`, 20000)); await wait(500); await shot("limite-mise-clavier");
  await ouvrir("salle=LIME&vite=0.2&nb=1&manche=corne"); await tv.ev("VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.ajouterClavier(), VILLERS_SALLE.lancer(), 1"); await attendre("!!(QUIZ.G && QUIZ.G.buzz)"); await wait(2200); await touche("keydown", "Space"); await touche("keyup", "Space");
  verif("et chaque pari aussi", await attendre(`[...document.querySelectorAll(".paris kbd")].map((e) => e.textContent).join("") === "←→"`, 6000)); await wait(300); await shot("limite-pari-clavier");
  verif("aucune erreur JavaScript", tv.erreurs.length === 0, tv.erreurs.join(" | ").slice(0, 400));
} catch (e) { echecs.push(e.message); console.log("ARRÊT :", e.stack); }
fermerTout(); if (s) await s.fermer();
console.log((echecs.length ? "LIMITES ÉCHEC : " + echecs.join(" ; ") : "LIMITES OK") + ` (${nb} vérifications, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(echecs.length ? 1 : 0);
