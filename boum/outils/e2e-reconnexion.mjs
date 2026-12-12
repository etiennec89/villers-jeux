// Test de reconnexion : on coupe la liaison de plusieurs façons et on vérifie que la manette revient en connexion directe
// avec le MÊME numéro de joueur.
// node outils/e2e-reconnexion.mjs <url de base> <dossier des captures>
//  A. fermeture du RTCPeerConnection côté téléphone (pc.close() depuis la console)
//  B. lien « silencieux » : l'écran n'envoie plus rien en direct sans que le canal se ferme (le pire cas : pas d'événement de fermeture)
//  C. téléphone gelé 10 s (iPhone en veille : timers arrêtés) → l'écran retire le fantôme, puis le téléphone revient
//  D. page de la manette rechargée
//  E. page de la télé rechargée (la manette doit se réinscrire seule)
//  F. téléphone sans WebRTC : tout passe par le relais, et le jeu reste utilisable
import { page, wait, fermerTout } from "./chrome.mjs";
const base = process.argv[2] || "http://127.0.0.1:8765/boum/", salle = "R" + Math.random().toString(36).slice(2, 5).toUpperCase(), dir = process.argv[3] || ".";
const echecs = [];
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const attendre = async (p, expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.ev(expr).catch(() => false)) return Date.now() - t0; await wait(100); } return false; };
const ms = (v) => (v === false ? "jamais" : v + " ms");

let tv = await page(base + "index.html?salle=" + salle, { dir });
await wait(3000);
let tel = await page(base + "manette.html?r=" + salle, { mobile: true, dir });
await attendre(tel, `document.querySelectorAll(".perso").length > 10`);
await tel.ev(`document.querySelectorAll(".perso")[9].click()`);
verif("départ : connexion directe", await attendre(tv, `VB.J.length === 1 && VB.J[0].lien === "direct"`));
const numero = await tv.ev(`VB.J[0].numero`), pid = await tel.ev(`VBM.pid`);
const memeJoueur = async () => (await tv.ev(`VB.J.length`)) === 1 && (await tv.ev(`VB.J[0].numero`)) === numero && (await tv.ev(`VB.J[0].pid`)) === pid && (await tv.ev(`VB.J[0].connecte`)) === true;
const telDirect = `VBM.link.direct() && VBM.link.info().lien === "direct"`;
const hubDirect = `VBHub.direct(${JSON.stringify(pid)})`;
// preuve que le canal rapide marche : la télé reçoit les entrées de la manette
const entreesOk = async () => { const a = await tv.ev(`VB.J[0].stats ? VB.J[0].stats.recus : 0`); await wait(1500); return (await tv.ev(`VB.J[0].stats ? VB.J[0].stats.recus : 0`)) > a; };
await tv.ev(`VB.demarrer(), "go"`);
await attendre(tv, `VB.S.etat && VB.S.etat.phase === "jeu"`, 30000);
await attendre(tel, `!document.querySelector("#pad").hidden`);
verif("départ : les entrées arrivent", await entreesOk());
console.log("  joueur n°" + numero + ", pid " + pid);

/* A. pc.close() côté téléphone */
console.log("A. fermeture du RTCPeerConnection du téléphone");
await tel.ev(`VBM.link.pc().close(), "ok"`);
const aRelais = await attendre(tel, `VBM.link.info().lien === "relais"`, 5000);
verif("A : la manette passe en relais", aRelais !== false, ms(aRelais));
const aDirect = await attendre(tel, telDirect, 25000);
verif("A : retour en connexion directe", aDirect !== false, ms(aDirect));
verif("A : la télé voit aussi le lien direct", (await attendre(tv, hubDirect, 5000)) !== false);
verif("A : même joueur, même numéro", await memeJoueur());
verif("A : les entrées arrivent de nouveau", await entreesOk());

/* B. lien silencieux : l'écran n'envoie plus rien en direct, sans événement de fermeture */
console.log("B. lien direct silencieux (aucun événement de fermeture)");
await tv.ev(`(()=>{ const P = VBHub.peers[${JSON.stringify(pid)}]; for (const dc of [P.c, P.d]) if (dc) dc.send = () => {}; })()`);
const bRelais = await attendre(tel, `VBM.link.info().lien === "relais"`, 10000);
verif("B : le silence est détecté (relais)", bRelais !== false, ms(bRelais));
const bDirect = await attendre(tel, telDirect, 25000);
verif("B : retour en connexion directe", bDirect !== false, ms(bDirect));
verif("B : même joueur, même numéro", await memeJoueur());
// les messages fiables de l'écran arrivent de nouveau : on change le score et on attend la mise à jour
await tv.ev(`VB.J[0].score = 77; VBHub.send(${JSON.stringify(pid)}, { t: "moi", numero: VB.J[0].numero, couleur: VB.J[0].couleur, forme: VB.J[0].forme, nom: VB.J[0].nom, char: VB.J[0].char, phase: VB.S.phase, enJeu: true, vivant: true, chef: true, score: 77, pris: [] }, true)`);
verif("B : un message fiable de la télé arrive", (await attendre(tel, `VBM.S.moi && VBM.S.moi.score === 77`, 5000)) !== false);

/* C. téléphone gelé : l'écran retire le fantôme, puis le téléphone revient */
console.log("C. téléphone gelé 10 s (veille)");
await tel.send("Debugger.enable"); await tel.send("Debugger.pause");
const cFantome = await attendre(tv, `VB.J[0].connecte === false`, 15000);
verif("C : l'écran retire le téléphone fantôme", cFantome !== false, ms(cFantome));
verif("C : sa place est gardée (même joueur dans la liste)", (await tv.ev(`VB.J.length`)) === 1 && (await tv.ev(`VB.J[0].numero`)) === numero);
await wait(3000);
const t0 = Date.now(); await tel.send("Debugger.resume"); await tel.send("Debugger.disable");
verif("C : le joueur est de nouveau connecté", (await attendre(tv, `VB.J[0].connecte === true`, 15000)) !== false, ms(Date.now() - t0));
const cDirect = await attendre(tel, telDirect, 25000);
verif("C : retour en connexion directe", cDirect !== false, ms(cDirect));
verif("C : même joueur, même numéro", await memeJoueur());
verif("C : les entrées arrivent de nouveau", await entreesOk());

/* D. manette rechargée */
console.log("D. page de la manette rechargée");
await tel.send("Page.reload");
const dDirect = await attendre(tel, `window.VBM && VBM.link && ${telDirect}`, 30000);
verif("D : retour en connexion directe", dDirect !== false, ms(dDirect));
verif("D : même joueur, même numéro", await memeJoueur());
verif("D : la manette reprend sa place sans repasser par le choix", (await attendre(tel, `VBM.S.moi && VBM.S.moi.numero === ${numero}`, 8000)) !== false);
const dPad = await attendre(tel, `!document.querySelector("#pad").hidden`, 8000);
verif("D : la manette de jeu est de retour (manche en cours)", dPad !== false, ms(dPad));
await wait(600);
verif("D : les entrées arrivent de nouveau (compteurs remis à zéro côté télé)", await entreesOk());
// un appui bombe juste après le rechargement ne doit pas être perdu ni multiplié
await tel.toucher("touchStart", [{ x: 700, y: 200 }]); await tel.toucher("touchEnd", []);
verif("D : un appui bombe passe", (await attendre(tv, `VB.S.etat.bombes.length >= 1`, 5000)) !== false);
await tel.shot("reco_tel_apres_rechargement.png");

/* E. écran de la télé rechargé : la manette doit se réinscrire seule */
console.log("E. page de la télé rechargée");
await tv.send("Page.reload");
const eJoueur = await attendre(tv, `window.VB && VB.J.length === 1 && VB.J[0].connecte === true && VB.J[0].char === "aurelien"`, 30000);
verif("E : la manette se réinscrit seule (même personnage)", eJoueur !== false, ms(eJoueur));
verif("E : retour en connexion directe", (await attendre(tel, telDirect, 30000)) !== false);
verif("E : la manette affiche l'attente (nouvelle salle d'attente)", (await attendre(tel, `VBM.S.moi && VBM.S.moi.phase === "salle" && document.body.innerText.includes("En attente")`, 8000)) !== false);

/* F. téléphone sans WebRTC : relais seul */
console.log("F. second téléphone sans WebRTC (relais seul)");
const tel2 = await page(base + "manette.html?r=" + salle, { mobile: true, dir, nom: "TEL2", init: `delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection;` });
await attendre(tel2, `document.querySelectorAll(".perso").length > 10`);
await tel2.ev(`document.querySelectorAll(".perso")[3].click()`); // Arnaud
verif("F : inscrit par le relais", (await attendre(tv, `VB.J.length === 2 && VB.J[1].char === "arnaud"`, 15000)) !== false);
verif("F : lien annoncé « relais »", (await tv.ev(`VB.J[1].lien`)) === "relais" && (await tel2.ev(`VBM.link.info().lien`)) === "relais");
verif("F : la manette reçoit son numéro par le relais", (await attendre(tel2, `VBM.S.moi && VBM.S.moi.numero === 2 && document.body.innerText.includes("En attente")`, 8000)) !== false);
await tv.ev(`VB.demarrer(), "go"`);
verif("F : la manche démarre, la manette de jeu s'affiche (relais)", (await attendre(tel2, `!document.querySelector("#pad").hidden`, 20000)) !== false);
await attendre(tv, `VB.S.etat && VB.S.etat.phase === "jeu"`, 30000);
await tel2.toucher("touchStart", [{ x: 200, y: 200 }]); await tel2.toucher("touchMove", [{ x: 262, y: 200 }]); await wait(800);
verif("F : le stick fonctionne par le relais", (await tv.ev(`VB.J[1].entree.dir`)) === 4, "dir=" + (await tv.ev(`VB.J[1].entree.dir`)));
await tel2.toucher("touchEnd", []);
await tel2.shot("reco_tel_relais.png");

/* G. un téléphone qui rejoint EN COURS de manche entre dans l'arène (ou devient crabe) et reçoit sa manette de jeu */
console.log("G. troisième téléphone qui rejoint en cours de manche");
const tel3 = await page(base + "manette.html?r=" + salle, { mobile: true, dir, nom: "TEL3" });
await attendre(tel3, `document.querySelectorAll(".perso").length > 10`);
await tel3.ev(`document.querySelectorAll(".perso")[5].click()`); // Luc
verif("G : inscrit en cours de manche", (await attendre(tv, `VB.J.length === 3 && VB.S.part.length === 3`, 15000)) !== false);
verif("G : sa manette de jeu s'affiche (arène ou crabe)", (await attendre(tel3, `!document.querySelector("#pad").hidden && VBM.S.moi && VBM.S.moi.enJeu`, 10000)) !== false);
await tel3.shot("reco_tel_arrivee_en_cours.png");
console.log("F3 télé :", (await tv.ev(`(()=>{document.querySelector("#f3").hidden=false; return ""})()`), await wait(800), (await tv.ev(`document.querySelector("#f3").innerText`)).replace(/\s+/g, " ").slice(0, 400)));

console.log(echecs.length ? "RECONNEXION ÉCHEC : " + echecs.join(" ; ") : "RECONNEXION OK");
fermerTout(); process.exit(echecs.length ? 1 : 0);
