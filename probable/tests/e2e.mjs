// Une partie entière : une télé et quatre téléphones (vrais Chrome, serveur local, rien ne passe par Supabase). Environ une minute.
// node probable/tests/e2e.mjs [dossier des captures]        LOGICIEL=1 : sans la carte graphique
//  salle d'attente et boîte à idées, vote, pari, téléphone rechargé en plein vote, question de la salle, « Changer de question », duel, scores,
//  titres, podium, départ du chef, « Rejouer » avec les clins d'œil (prénoms et date inventés), télé rechargée. Le .env n'est jamais lu.
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs"); const { creerServeur } = await import("../../serveur/serveur.mjs");
import { mkdirSync } from "node:fs";
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const echecs = [], t0 = Date.now(); let nb = 0, s;
setTimeout(() => { console.log("PROBABLE ÉCHEC : bloqué depuis plus de 4 minutes (un Chrome fermé par ailleurs, ou un port déjà pris ?)"); fermerTout(); process.exit(1); }, 240000).unref();
const verif = (nom, ok, detail = "") => { nb++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const partie = (t) => console.log(t + "  [" + Math.round((Date.now() - t0) / 1000) + " s]");
const attendre = async (p, x, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(x).catch(() => false)) return Date.now() - t; await wait(40); } return false; };
const pret = (nom, ms) => verif(nom, ms !== false, ms === false ? "jamais" : ms + " ms");
const taille = (p, w, h, mobile) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile });
const shot = async (p, f) => { if (dir) { await wait(450); await p.shot(f + ".png"); } };
const clic = async (p, css) => { if (/data-choix|data-n|changer|passer|repari/.test(css)) await wait(420); // la manette ignore les doubles appuis
  // vrai toucher ; échoue si l'élément reste absent (machine chargée : on patiente un peu), minuscule ou recouvert
  await attendre(p, `(()=>{const e=document.querySelector(${JSON.stringify(css)}); return !!e && !e.disabled})()`, 5000);
  const r = await p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)}); if(!e||e.disabled) return null; e.scrollIntoView({block:"center"}); const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,d=document.elementFromPoint(x,y); return {x,y,vu:!!d&&(e===d||e.contains(d)),h:r.height}})()`);
  if (!r) throw new Error(p.nom + " : introuvable " + css + " sur " + await p.ev(`location.href + " " + (document.querySelector(".v-app") || document.body).innerText.slice(0, 200)`)); if (!r.vu) throw new Error(p.nom + " : recouvert " + css); if (r.h < 47.5) petits.add(css); await p.toucher("touchStart", [r]); await p.toucher("touchEnd", []); await wait(50);
};
const petits = new Set(), ecrire = (p, t) => p.send("Input.insertText", { text: t }), touche = async (p, code) => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, code, key: code, windowsVirtualKeyCode: code === "Enter" ? 13 : 0 }); };
const S = "VILLERS_SALLE", M = "VILLERS_MANETTE", P = "PROBABLE.P", V = `(window.${M} && ${M}.S.etat && ${M}.S.etat.vue || {})`, zone = `document.querySelector(".v-app .zone")`;
const neutre = "(()=>{const f=window.fetch; window.fetch=(u,...a)=>/api\\/env/.test(String(u&&u.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);})()";
try {
  s = await creerServeur({ port: 0, hote: "127.0.0.1" }); const base = s.url;
  partie("A. salle d'attente");
  const tv = await page(base + "probable/index.html?salle=CAFE&rythme=0.35", { dir, init: neutre }); await taille(tv, 1920, 1080);
  pret("la télé affiche la salle", await attendre(tv, `window.${S} && document.querySelector("#v-code").textContent === "CAFE"`));
  const amis = ["lucie", "pierre", "theo", "astrid"], tels = [];
  const ouvrir = async (i) => { const t = await page(base + "probable/manette.html?r=CAFE&j=" + (i + 1), { mobile: true, dir, init: neutre, nom: "TEL" + (i + 1) }); await taille(t, i === 3 ? 844 : 390, i === 3 ? 390 : 844, true); return t; };
  for (let i = 0; i < 4; i++) { const t = await ouvrir(i); tels.push(t); await attendre(t, `document.querySelector("[data-ami=${amis[i]}]")`); await clic(t, `[data-ami=${amis[i]}]`); await attendre(tv, `${S}.joueurs.length === ${i + 1}`); }
  const [t1, t2, t3, t4] = tels, cles = await tv.ev(`${S}.joueurs.map((j) => j.cle)`); verif("quatre joueurs, par le serveur local", cles.length === 4 && (await tv.ev(`${S}.hub.kind`)) === "serveur");
  verif("les réglages ne cachent pas le code de la salle", await tv.ev(`(()=>{const r=document.querySelector("#v-code").getBoundingClientRect(),d=document.elementFromPoint(r.left+r.width/2,r.bottom-4); return !!d && !!d.closest(".v-cabine")})()`)); await shot(tv, "tv-00-salle");
  await clic(t2, "#ouvrir-boite"); await wait(300); await clic(t2, "[name=idee]"); await ecrire(t2, "Qui est le plus susceptible de danser avec un <b>homard</b> ?"); await shot(t2, "tel-00-boite"); await clic(t2, "#glisser"); await clic(t2, "#fermer-boite");
  verif("question écrite dans la salle d'attente : gardée", /1/.test(await t2.ev(`document.querySelector("#ouvrir-boite").textContent`))); await clic(t1, ".v-options-tel .v-option:nth-child(1) button:nth-child(1)"); pret("option réglée au téléphone", await attendre(tv, `${S}.options.manches === 6`));

  partie("B. première question"); await clic(t1, "#v-lancer"); pret("la partie démarre", await attendre(tv, `${S}.phase === "jeu" && !!${P}`)); await wait(900); await shot(tv, "tv-01-regles");
  const voteOuvert = (t) => attendre(t, `${V}.type === "vote" && !!${zone}.querySelector("[data-choix]")`, 15000);
  for (const t of tels) if ((await voteOuvert(t)) === false) verif(t.nom + " peut voter", false);
  await shot(t1, "tel-01-vote"); await shot(t4, "tel-01-vote-couche"); verif("la question écrite dans la salle d'attente ouvre la partie", (await tv.ev(`document.querySelector(".ardoise h2").textContent`)).includes("de danser avec un <b>homard</b> ?")); verif("le texte d'un joueur n'est jamais du HTML", (await tv.ev(`document.querySelectorAll(".ardoise h2 *").length`)) === 0 && (await t1.ev(`document.querySelectorAll(".ardoise *").length`)) === 0);
  await clic(t1, `[data-choix="${cles[1]}"]`); await attendre(t1, `document.querySelector("[data-n]")`); await shot(t1, "tel-02-pari"); await clic(t1, `[data-n="0"]`); await clic(t3, `[data-choix="${cles[0]}"]`); await attendre(t3, `document.querySelector("[data-n]")`); await clic(t3, `[data-n="2"]`);
  pret("votes reçus", await attendre(tv, `Object.keys(${P}.votes).length === 2 && Object.keys(${P}.paris).length === 2`)); await shot(tv, "tv-02-vote"); await shot(t1, "tel-03-vote-fait");
  const pid3 = await t3.ev(`${M}.pid`), d = Date.now(); await t3.send("Page.reload"); await wait(300); // rechargement en plein vote
  verif("téléphone rechargé : même place, vote et pari retrouvés", (await attendre(t3, `${V}.type === "vote" && !!document.querySelector("#changer") && /Lucie/.test(${zone}.innerText) && /2 voix/.test(${zone}.innerText)`)) !== false && (await t3.ev(`${M}.pid`)) === pid3 && (await tv.ev(`${S}.joueurs.length`)) === 4, Date.now() - d + " ms");
  await clic(t3, "#changer"); await clic(t3, `[data-choix="${cles[1]}"]`); pret("il change son vote", await attendre(tv, `${P}.votes[${JSON.stringify(cles[2])}] === ${JSON.stringify(cles[1])}`));
  verif("un vote n'apparaît que sur le téléphone de son auteur", (await t2.ev(`JSON.stringify([${V}.vote,${V}.pari])`)) === "[null,null]" && !/votes|paris/.test(await t2.ev(`JSON.stringify(${M}.S.etat)`)) && !(await tv.ev(`document.querySelector("#jeu").innerText`)).includes("Ton vote"));
  await clic(t4, `[data-choix="${cles[0]}"]`); await attendre(t4, `document.querySelector("[data-n]")`); await shot(t4, "tel-02-pari-couche"); await clic(t4, `[data-n="1"]`); await shot(t4, "tel-03-vote-fait-couche"); await clic(t2, `[data-choix="${cles[1]}"]`); await attendre(t2, `document.querySelector("[data-n]")`); await clic(t2, `[data-n="3"]`);
  pret("tout le monde a voté : dépouillement sans attendre", await attendre(tv, `document.querySelectorAll(".galet").length === 4`, 6000)); verif("vote secret : aucun visage sur les galets", (await tv.ev(`document.querySelectorAll(".galet .v-portrait").length`)) === 0);
  await attendre(tv, `document.querySelector(".vedette .ruban")`); verif("points : majorité 100, pari juste 50", (await tv.ev(`${P}.joueurs.map((c) => ${P}.scores[c]).join()`)) === "100,150,100,0", await tv.ev(`${P}.joueurs.map((c) => ${P}.scores[c]).join()`)); pret("la personne élue l'apprend", await attendre(t2, `/C’est toi/.test(${zone}.innerText)`, 3000)); await Promise.all([shot(t2, "tel-04-elu"), wait(700).then(() => shot(tv, "tv-03-vedette"))]);

  partie("C. changement de question"); pret("deuxième question", await attendre(tv, `${P} && ${P}.i === 1 && ${P}.phase === "voter"`, 12000)); const avant = await tv.ev(`document.querySelector(".ardoise h2").textContent`);
  await voteOuvert(t1); verif("seul le chef peut changer de question", await t1.ev(`!!document.querySelector("#passer")`) && !(await t2.ev(`!!document.querySelector("#passer")`))); await clic(t1, "#passer"); pret("question remplacée", await attendre(tv, `${P}.phase === "voter" && document.querySelector(".ardoise h2").textContent !== ${JSON.stringify(avant)} && ${P}.i === 1`)); await attendre(t4, `${V}.cle === ${JSON.stringify(await tv.ev("PROBABLE.cle"))}`);

  partie("D. la suite, tout au téléphone"); const vus = new Set(); let idee = false, fini = false, dernier = "";
  const debords = [], horsEcran = `(()=>{const l=[]; document.querySelectorAll("#jeu .nom, #jeu .ardoise h2, #jeu .bilan, #jeu .ruban, #jeu .diplome, #jeu .bulle, #jeu .rangee").forEach((e)=>{const r=e.getBoundingClientRect(),z=e.closest(".ardoise.cachee"); if(!z&&r.width&&(r.left<-2||r.right>innerWidth+2||r.bottom>innerHeight+2)) l.push(e.className+" "+e.textContent.slice(0,30));}); const b=document.querySelector(".ardoise .texte"); if(b&&b.scrollHeight>b.clientHeight+2) l.push("ardoise trop pleine"); return l.join(" | ")})()`;
  const jouer = async (t, i) => { let faite = ""; while (!fini) {
    const v = await t.ev(`({type:${V}.type,cle:${V}.cle,duel:${V}.duel,liste:(${V}.liste||[]).map((j)=>j.cle),ouvert:!!document.querySelector(".zone [data-choix]")})`).catch(() => null); if (!v || v.type !== "vote" || !v.ouvert || v.cle === faite) { await wait(80); continue; }
    faite = v.cle; if (v.duel) vus.add("duel"); if (v.duel && i === 0) await shot(t, "tel-05-duel"); if (v.duel && i === 3) await shot(t, "tel-05-duel-couche");
    try { await clic(t, `[data-choix="${v.duel ? v.liste[i === 3 ? 1 : 0] : cles[[0, 0, 0, 2][i]]}"]`); if (!v.duel && (await attendre(t, `document.querySelector("[data-n]")`, 3000)) !== false) await clic(t, `[data-n="${i}"]`);
      if (i === 1 && !idee && (await attendre(t, `document.querySelector(".zone [name=idee]")`, 1500)) !== false) { idee = true; await clic(t, "[name=idee]"); await ecrire(t, "apprendre le tango à un phoque"); await clic(t, "#glisser"); } } catch (e) { if (await t.ev(`${V}.cle === ${JSON.stringify(v.cle)}`)) throw e; } } };
  const suivre = (async () => { while (!fini) { const e = await tv.ev(`${P} ? ${P}.phase + ${P}.i : ""`).catch(() => ""); if (e && e !== dernier) { dernier = e; vus.add(e.replace(/\d+$/, "")); await wait(700); const b = await tv.ev(horsEcran).catch(() => ""); if (b) debords.push(e + " " + b); if (/^scores/.test(e)) await shot(tv, "tv-05-scores"); if (/^vedette2/.test(e)) { await wait(700); await shot(tv, "tv-06-duel"); } if (/^titres/.test(e)) { await attendre(tv, `document.querySelectorAll(".diplome").length === 4`, 9000); await shot(tv, "tv-07-titres"); verif("chacun reçoit un titre différent", (await tv.ev(`new Set([...document.querySelectorAll(".diplome strong")].map((x) => x.textContent)).size`)) === 4); verif("et le voit sur son téléphone", (await attendre(t1, `!!document.querySelector(".zone .diplome")`, 5000)) !== false); await shot(t1, "tel-06-titre"); await shot(t4, "tel-06-titre-couche"); } } await wait(60); } })();
  const joueurs = tels.map(jouer); pret("la partie va jusqu'au podium", await attendre(tv, `${S}.phase === "resultats" && document.querySelectorAll(".v-marche").length === 3`, 110000)); fini = true; await Promise.all([...joueurs, suivre]);
  verif("duel, scores et titres ont eu lieu", ["duel", "scores", "titres"].every((x) => vus.has(x)), [...vus].join()); verif("une question proposée pendant la partie est posée", idee); verif("rien ne sort de l'écran de la télé", debords.length === 0, debords.join(" ; ").slice(0, 400)); verif("zones tactiles d'au moins 48 px", petits.size === 0, [...petits].join());
  await wait(1200); await shot(tv, "tv-08-podium"); pret("rang sur chaque téléphone", await attendre(t4, `document.querySelector(".v-app .rang")`));

  partie("E. rejouer, clins d'œil, télé rechargée"); await tv.ev(`VILLERS_MARIAGE.definir({ MARIAGE_PRENOMS: "Zelda,Marius", MARIAGE_DATE: "2031-02-03" })`); await clic(t1, "#v-rejouer");
  pret("« Rejouer » : scores à zéro", await attendre(tv, `${S}.phase === "jeu" && ${P} && ${P}.i === 0 && Object.values(${P}.scores).every((x) => x === 0)`)); verif("les mariés (inventés) ont leur question", await tv.ev(`${P}.manches.some((m) => m.texte.includes("Zelda et Marius"))`));
  const dejaVu = await tv.ev(`(()=>{const v=JSON.parse(localStorage.getItem("probable_vus")); return ${P}.manches.filter((m) => v.includes(m.id)).length})()`); verif("aucune question déjà posée ne revient", dejaVu === 0, dejaVu);
  verif("« Rejouer » ne relit pas les règles", !(await tv.ev(`!!document.querySelector(".regles")`))); await tv.ev("PROBABLE.passer()"); await voteOuvert(t3); await clic(t3, `[data-choix="${cles[3]}"]`); await attendre(tv, `Object.keys(${P}.votes).length === 1`); const q = await tv.ev(`PROBABLE.R.question(${P}).texte`); await wait(350); await tv.send("Page.reload"); await wait(400);
  await attendre(tv, `window.${S} && ${S}.joueurs.filter((j) => j.connecte).length === 4`, 15000); await touche(tv, "Enter"); pret("télé rechargée : même question, vote gardé", await attendre(tv, `window.PROBABLE && ${P} && ${P}.phase === "voter" && PROBABLE.R.question(${P}).texte === ${JSON.stringify(q)} && Object.keys(${P}.votes).length === 1`, 8000)); pret("les téléphones suivent", await attendre(t3, `${V}.type === "vote" && /Astrid/.test(${zone}.innerText)`));
  await t1.send("Page.navigate", { url: "about:blank" }); pret("le chef part : « Changer de question » passe au téléphone suivant", await attendre(t2, `!!document.querySelector("#passer")`));
  const err = [tv, ...tels].flatMap((p) => p.erreurs.map((e) => p.nom + " " + e)); verif("aucune erreur JavaScript", err.length === 0, err.join(" | ").slice(0, 600));
} catch (e) { echecs.push(e.message); console.log("ARRÊT :", e.stack); }
fermerTout(); if (s) await s.fermer();
console.log((echecs.length ? "PROBABLE ÉCHEC : " + echecs.join(" ; ") : "PROBABLE OK") + ` (${nb} vérifications, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(echecs.length ? 1 : 0);
