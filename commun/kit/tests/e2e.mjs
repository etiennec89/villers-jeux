// Test de bout en bout du kit : une télé et trois téléphones (vrai Chrome, serveur local), sur commun/kit/demo.html. Environ 1 minute.
// node commun/kit/tests/e2e.mjs [dossier des captures] [--onglets]   (--onglets : sans serveur local, par BroadcastChannel)
//  Avec un dossier de captures, compter une demi-minute de plus.
//  A. arrivée : code, choix du personnage, « déjà pris », invité, options, chef
//  B. jeu : choix, vote, saisie, vue du jeu (frappe et focus gardés), stick, secrets
//  C. rechargement d'un téléphone en pleine partie   D. coupure du réseau d'un téléphone   E. rechargement de la télé
//  F. podium, rejouer, retour, personnage cédé par un robot, clavier
import { lancer, wait } from "./pilote.mjs"; import { mkdirSync } from "node:fs"; import { join } from "node:path";
const args = process.argv.slice(2), onglets = args.includes("--onglets"), dir = args.find((a) => !a.startsWith("--")); if (dir) mkdirSync(dir, { recursive: true });
const shot = async (p, f) => { if (dir) { await wait(450); await p.shot(join(dir, f)); } };
const echecs = []; let nb = 0; const t0 = Date.now();
const verif = (nom, ok, detail = "") => { nb++; console.log((ok !== false && ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const partie = (t) => console.log(t + "  [" + Math.round((Date.now() - t0) / 1000) + " s]");
const pret = (nom, ms) => verif(nom, ms !== false, ms === false ? "jamais" : ms + " ms");
const l = await lancer({ onglets }), T = "commun/kit/demo-manette.html", V = "VILLERS_SALLE", M = "VILLERS_MANETTE", ecran = `document.querySelector(".v-app .zone").dataset.ecran`, texte = `document.querySelector(".v-app .zone").innerText`;
const surVue = (t) => `${ecran} === "vue:${t}"`;
try {
  partie("A. arrivée");
  const tv = await l.page("commun/kit/demo.html?salle=PLAG", { w: 1920, h: 1080 });
  pret("la télé affiche la salle", await tv.attendre(`window.${V} && document.querySelector("#v-code").textContent === "PLAG"`));
  const url = await tv.ev(`document.querySelector(".qr").dataset.url`); verif("le QR mène à la manette, sans « localhost »", /demo-manette\.html\?r=PLAG$/.test(url) && (onglets || !l.serveur.adresses().length || !/localhost|127\./.test(url)), new URL(url).pathname);
  const qr = await tv.ev(`(async()=>{ if(!window.BarcodeDetector) return "absent"; const s=document.querySelector(".qr svg").outerHTML.replace("<svg ","<svg width='600' height='600' "); const i=new Image(); i.src="data:image/svg+xml,"+encodeURIComponent(s); await i.decode(); const c=document.createElement("canvas"); c.width=c.height=600; c.getContext("2d").drawImage(i,0,0); try { const r=await new BarcodeDetector({formats:["qr_code"]}).detect(c); return r[0]?r[0].rawValue:"rien lu"; } catch(e) { return "absent ("+e.message+")"; } })()`);
  if (/^absent/.test(qr)) console.log("  --    BarcodeDetector indisponible dans ce Chrome : QR vérifié seulement par le décodeur de qr.test.js"); else verif("BarcodeDetector relit le QR", qr === url, qr);
  await shot(tv, "tele-salle-vide.png");
  const t1 = await l.page(T + "?j=1", { mobile: true, nom: "TEL1" });
  await t1.attendre(`document.querySelector(".v-app input.code")`); await t1.clic("input.code"); await t1.ecrire("plag");
  pret("code tapé à la main : la page de la salle s'ouvre", await t1.attendre(`${ecran} === "ami" && new URLSearchParams(location.search).get("r") === "PLAG"`));
  verif("transport attendu", (await tv.ev(`${V}.hub.kind`)) === (onglets ? "local" : "serveur"), await tv.ev(`${V}.hub.kind`));
  await t1.clic("[data-ami=lucie]"); pret("téléphone 1 : Lucie est dans la salle", await tv.attendre(`${V}.joueurs.length === 1 && ${V}.joueurs[0].char === "lucie"`));
  const [t2, t3] = await Promise.all([l.page(T + "?r=PLAG&j=2", { mobile: true, nom: "TEL2" }), l.page(T + "?r=PLAG&j=3", { mobile: true, nom: "TEL3" })]);
  pret("Lucie est grisée chez les suivants", await t2.attendre(`document.querySelector("[data-ami=lucie].pris")`)); await shot(t2, "tel-personnages.png");
  await t2.clic("[data-ami=lucie]"); verif("« déjà pris » ne fait rien", (await tv.ev(`${V}.joueurs.length`)) === 1 && /déjà pris/.test(await t2.ev(`document.body.innerText`)));
  await t2.clic("[data-ami=pierre]"); await t3.attendre(`document.querySelector("[name=invite]")`); await t3.clic("[name=invite]"); await t3.ecrire("<b>Zoé</b>"); await t3.clic("#v-invite");
  pret("trois joueurs, dont un invité", await tv.attendre(`${V}.joueurs.length === 3 && ${V}.joueurs[2].char === null`)); verif("un prénom n'injecte pas de HTML", (await tv.ev(`document.querySelectorAll(".joueurs .plaque b").length`)) === 0 && (await tv.ev(`${V}.joueurs[2].nom`)) === "<b>Zoé</b>");
  pret("le chef (premier arrivé) peut lancer", await t1.attendre(`document.querySelector("#v-lancer") && !document.querySelector("#v-lancer").disabled`)); verif("les autres n'ont pas le bouton", !(await t2.ev(`!!document.querySelector("#v-lancer")`)));
  await t1.clic(".v-options-tel .v-option:nth-child(1) button:nth-child(1)"); pret("option réglée depuis le téléphone", await tv.attendre(`${V}.options.duree === 25`)); await shot(t1, "tel-salle-chef.png"); await shot(tv, "tele-salle-3.png");
  const pid = await t1.ev(`${M}.pid`), numero = await tv.ev(`${V}.joueurs[0].numero`);

  partie("B. jeu");
  await t1.clic("#v-lancer"); pret("la partie démarre", await tv.attendre(`${V}.phase === "jeu" && VILLERS_ETAT() === "jeu"`));
  await Promise.all([t1, t2, t3].map(async (t) => pret(t.nom + " reçoit la question", await t.attendre(surVue("choix"))))); await shot(tv, "tele-jeu.png"); await shot(t1, "tel-choix.png");
  verif("la barre de temps descend", (await t1.ev(`!document.querySelector(".temps").hidden`)));
  await t1.clic(".v-reponse:nth-child(2)"); await t1.clic(".v-reponse:nth-child(1)"); await shot(t1, "tel-choix-fait.png"); pret("choix changé : la télé garde le dernier", await tv.attendre(`DEMO.G.rep["${pid}"] === 0`));
  await t2.clic(".v-reponse:nth-child(3)"); await t3.clic(".v-reponse:nth-child(1)"); pret("tout le monde a répondu : correction", await t1.attendre(surVue("resultat"), 5000)); await shot(t1, "tel-resultat.png");
  pret("vote : liste sans soi-même", await t1.attendre(`${surVue("joueurs")} && document.querySelectorAll(".v-choix-ami").length === 2`, 8000)); await shot(t1, "tel-vote.png");
  verif("« d » (secret) n'est jamais envoyé", !(await t1.ev(`JSON.stringify(${M}.S.etat)`)).includes('"recus"'));
  // coupure pile au moment du vote : le message doit arriver une fois et une seule
  await t2.attendre(surVue("joueurs")); await t2.ev(`(()=>{ const L=${M}.link, s=L.send; L.send=()=>{}; setTimeout(()=>{ L.send=s; }, 2500); })()`); await t2.clic(".v-choix-ami:nth-child(1)");
  await t1.clic(".v-choix-ami:nth-child(1)"); await t3.clic(".v-choix-ami:nth-child(1)");
  pret("message émis pendant une coupure : renvoyé tout seul", await tv.attendre(`${V}.joueurs[1].d.recus.filter((m) => m.cle === "vote").length === 1`, 8000));
  pret("saisie", await t1.attendre(surVue("texte"), 10000)); await t1.clic("[name=texte]"); await t1.ecrire("Fort Bul"); await t1.ev(`document.querySelector("[name=texte]").setSelectionRange(5, 5)`);
  await tv.ev(`${V}.vue("${pid}", { type: "texte", cle: "texte", titre: "Trouve un nom pour ce château", texte: "Pierre a déjà répondu", indication: "x", max: 30 })`);
  pret("vue redessinée pendant la frappe", await t1.attendre(`${texte}.includes("Pierre a déjà répondu")`)); verif("texte, curseur et focus gardés", (await t1.ev(`(()=>{const c=document.querySelector("[name=texte]");return [c.value,c.selectionStart,document.activeElement===c].join("|")})()`)) === "Fort Bul|5|true"); await shot(t1, "tel-texte.png");

  partie("C. rechargement d'un téléphone en pleine partie");
  const tC = Date.now(); await t2.recharger(); await wait(300); pret("il retrouve sa vue sans rien toucher", await t2.attendre(`window.${M} && ${surVue("texte")}`, 12000)); console.log("        " + (Date.now() - tC) + " ms au total");
  verif("même joueur, même numéro", (await tv.ev(`${V}.joueurs.length`)) === 3 && (await tv.ev(`${V}.joueurs[1].char + ${V}.joueurs[1].numero + ${V}.joueurs[1].connecte`)) === "pierre2true");
  await t1.clic(".zone .v-bouton.rouge"); await t2.clic("[name=texte]"); await t2.ecrire("Les Vaches Noires"); await t2.clic(".zone .v-bouton.rouge"); await t3.clic("[name=texte]"); await t3.ecrire("Tour Molle"); await t3.clic(".zone .v-bouton.rouge");
  pret("ses messages passent de nouveau", await tv.attendre(`${V}.joueurs[1].d.recus.some((m) => m.texte === "Les Vaches Noires")`, 5000));
  pret("vue propre au jeu", await t1.attendre(surVue("seau"), 10000)); await t1.clic("[name=mot]"); await t1.ecrire("cra"); await t1.clic("#verser"); verif("frappe et memo gardés dans une vue du jeu", (await t1.ev(`document.querySelector("[name=mot]").value + document.querySelector(".seau i").style.height`)) === "cra25%"); await shot(t1, "tel-vue-jeu.png");
  await Promise.all([t1, t2, t3].map((t) => t.attendre(surVue("seau")).then(() => t.clic("#poser"))));

  pret("la manette stick s'affiche", await t1.attendre(surVue("stick"), 10000)); await t1.taille(844, 390); await t2.taille(844, 390); await wait(300);
  partie("D. coupure du réseau d'un téléphone");
  await t2.toucher("touchStart", [{ x: 200, y: 220 }]); await t2.toucher("touchMove", [{ x: 280, y: 220 }]); await wait(150); await t2.send("Debugger.enable"); await t2.send("Debugger.pause");
  pret("la télé le marque absent", await tv.attendre(`${V}.joueurs[1].connecte === false`, 14000)); verif("son stick est relâché", (await tv.ev(`${V}.joueurs[1].d.x`)) === 0);
  await t2.send("Debugger.resume"); await t2.send("Debugger.disable"); await t2.toucher("touchEnd", []); pret("il revient à sa place", await tv.attendre(`${V}.joueurs[1].connecte === true && ${V}.joueurs[1].numero === 2`, 12000));

  partie("   stick");
  const J1 = `${V}.joueurs[0]`; await t1.toucher("touchStart", [{ x: 200, y: 220, id: 1 }]); await t1.toucher("touchMove", [{ x: 232, y: 220, id: 1 }]); await wait(150); const mi = await tv.ev(`${J1}.d.x`);
  await t1.toucher("touchMove", [{ x: 330, y: 220, id: 1 }]); await wait(150); verif("stick analogique : à moitié, puis à fond", mi > 0.2 && mi < 0.8 && (await tv.ev(`${J1}.d.x`)) === 1, mi);
  await t1.toucher("touchMove", [{ x: 296, y: 220, id: 1 }]); await wait(120); await t1.toucher("touchMove", [{ x: 230, y: 220, id: 1 }]); await wait(150); verif("le centre suit le pouce : demi-tour immédiat", (await tv.ev(`${J1}.d.x`)) < 0, await tv.ev(`${J1}.d.x`));
  await t1.toucher("touchStart", [{ x: 230, y: 220, id: 1 }, { x: 730, y: 200, id: 2 }]); await shot(t1, "tel-stick.png"); verif("bouton pressé pendant que le stick est tenu", (await tv.ev(`${J1}.d.sauts`)) === 1 && (await tv.ev(`${J1}.d.x`)) < 0); await t1.toucher("touchEnd", []); await wait(200); verif("tout relâché : stick à zéro", (await tv.ev(`${J1}.d.x + "," + ${J1}.d.y`)) === "0,0");
  // un paquet sur deux perdu : les compteurs rattrapent
  const s0 = await tv.ev(`${J1}.d.sauts`); await t1.ev(`(()=>{ const L=${M}.link, s=L.send; let n=0; L.send=(m,f)=>{ if(m.t==="in" && (n++ & 1)) return; s(m,f); }; })()`);
  for (let i = 0; i < 10; i++) { await t1.toucher("touchStart", [{ x: 730, y: 200 }]); await t1.toucher("touchEnd", []); } await wait(500); verif("10 appuis rapides, un paquet sur deux perdu : 10 comptés", (await tv.ev(`${J1}.d.sauts`)) - s0 === 10, (await tv.ev(`${J1}.d.sauts`)) - s0); await shot(tv, "tele-stick.png");

  partie("F. podium et suite");
  pret("podium à la fin", await tv.attendre(`${V}.phase === "resultats" && document.querySelectorAll(".v-marche").length === 3`, 25000)); await wait(1500); await shot(tv, "tele-podium.png");
  await t1.taille(390, 844); await t2.taille(390, 844); pret("rang sur chaque téléphone", await t2.attendre(`document.querySelector(".v-app .rang")`)); await shot(t1, "tel-podium.png");
  await t1.clic("#v-rejouer"); pret("le chef relance : nouvelle partie, scores à zéro", await tv.attendre(`${V}.phase === "jeu" && DEMO.G && DEMO.G.i === 0 && ${V}.joueurs.every((j) => j.score === 0)`, 5000));

  partie("E. rechargement de la télé en pleine partie");
  await t1.attendre(surVue("choix")); await tv.ev(`DEMO.G.points["${pid}"] = 70, ${V}.memoriser({ i: 0, points: DEMO.G.points })`); await wait(300); await tv.recharger(); await wait(300);
  pret("les trois téléphones se réinscrivent seuls", await tv.attendre(`window.${V} && ${V}.joueurs.filter((j) => j.connecte).length === 3`, 15000)); verif("mêmes places", (await tv.ev(`${V}.joueurs.map((j) => (j.char || j.nom) + j.numero).join()`)) === `lucie${numero},pierre2,<b>Zoé</b>3`);
  verif("la télé propose de reprendre", /Reprendre/.test(await tv.ev(`document.querySelector("#v-lancer").textContent`))); await shot(tv, "tele-reprise.png"); await tv.touche("Enter", "Enter", 13);
  pret("Entrée : la partie reprend avec ses points", await tv.attendre(`${V}.phase === "jeu" && DEMO.G.points["${pid}"] === 70`, 5000)); pret("les téléphones retrouvent la question", await t3.attendre(surVue("choix"), 5000)); await t3.clic(".v-reponse:nth-child(1)"); pret("et leurs réponses comptent", await tv.attendre(`Object.keys(DEMO.G.rep).length === 1`, 4000));

  await tv.touche("Escape", "Escape", 27); await shot(tv, "tele-arret.png"); verif("Échap demande confirmation", (await tv.ev(`${V}.phase`)) === "jeu" && (await tv.ev(`!!document.querySelector(".v-voile")`))); await tv.touche("Escape", "Escape", 27);
  verif("deuxième Échap : salle d'attente", (await tv.ev(`${V}.phase + VILLERS_ETAT() + (DEMO.G === null)`)) === "sallesalletrue"); pret("téléphones en attente", await t3.attendre(`${ecran} === "salle"`));
  await wait(600); await tv.clic("#v-bot"); await tv.clic("#v-clavier"); verif("robot et clavier ajoutés", (await tv.ev(`${V}.joueurs.map((j) => j.type).join()`)) === "tel,tel,tel,bot,clavier");
  const robot = await tv.ev(`${V}.joueurs[3].char`); await t3.clic("#v-changer"); await t3.attendre(`${ecran} === "ami"`); await t3.clic(`[data-ami=${robot}]`); pret("un robot cède son personnage au vrai", await tv.attendre(`${V}.joueurs[2].char === "${robot}" && ${V}.joueurs[3].char !== "${robot}"`));
  await tv.ev(`(()=>{ [...document.querySelectorAll(".v-segments button")].find((b) => b.textContent === "Coquillages").click(); })()`); await tv.touche("Enter", "Enter", 13); await tv.attendre(`DEMO.G && DEMO.G.cle === "stick"`);
  await tv.send("Input.dispatchKeyEvent", { type: "keyDown", code: "ArrowRight", key: "ArrowRight" }); await wait(200); await tv.touche("Space", " ", 32); verif("joueur clavier : flèche et saut", (await tv.ev(`${V}.joueur("clavier0").d.x + "," + ${V}.joueur("clavier0").d.sauts`)) === "1,1"); await tv.send("Input.dispatchKeyEvent", { type: "keyUp", code: "ArrowRight", key: "ArrowRight" }); await wait(100); verif("touche relâchée", (await tv.ev(`${V}.joueur("clavier0").d.x`)) === 0);
  const bis = await l.page(T + "?r=PLAG&j=2", { mobile: true, nom: "TEL2bis" }); pret("manette rouverte dans un second onglet : elle prend la main", await bis.attendre(`window.${M} && ${surVue("stick")}`)); pret("l'ancien onglet s'arrête et le dit", await t2.attendre(`document.querySelector("#v-ici")`)); verif("toujours un seul Pierre, connecté", (await tv.ev(`${V}.joueurs.filter((j) => j.char === "pierre" && j.connecte).length`)) === 1);
  verif("aucune erreur dans les consoles", l.erreurs.length === 0, l.erreurs.join(" | "));
} catch (e) { console.log("ARRÊT :", e.message, l.erreurs.join(" | ")); echecs.push(e.message.split("\n")[0]); }
await l.fermer(); console.log((echecs.length ? "KIT ÉCHEC : " + echecs.join(" ; ") : "KIT OK") + ` (${nb} vérifications, ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(echecs.length ? 1 : 0);
