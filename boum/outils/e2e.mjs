// Test de bout en bout : une télé et un téléphone (deux Chrome sans interface) reliés par le vrai réseau.
// node outils/e2e.mjs <url de base, ex. http://127.0.0.1:8765/boum/> <dossier des captures>
// Vérifie : choix du personnage, connexion directe, déplacement au stick (tactile), pose de bombe, bonus affichés sur la manette,
// mode crabe (jauge de recharge, bouton LANCER), test de latence toucher → télé.
import { page, wait, fermerTout } from "./chrome.mjs";
const base = process.argv[2] || "http://127.0.0.1:8765/boum/", salle = "T" + Math.random().toString(36).slice(2, 5).toUpperCase(), dir = process.argv[3] || ".";
const echecs = [];
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const attendre = async (p, expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.ev(expr)) return true; await wait(150); } return false; };

const tv = await page(base + "index.html?salle=" + salle, { dir });
await wait(3000);
const tel = await page(base + "manette.html?r=" + salle, { mobile: true, dir });
verif("manette : écran de choix affiché", await attendre(tel, `document.querySelectorAll(".perso").length > 10`));
await tel.shot("e2e_tel_choix.png");
await tel.ev(`document.querySelectorAll(".perso")[9].click()`); // Aurélien
verif("télé : le joueur apparaît en connexion directe", await attendre(tv, `VB.J.length === 1 && VB.J[0].lien === "direct"`), await tv.ev(`JSON.stringify(VB.J.map(j=>({nom:j.nom,lien:j.lien,num:j.numero})))`));
verif("manette : écran d'attente", await attendre(tel, `document.body.innerText.includes("En attente")`));
await tel.shot("e2e_tel_attente.png");

await tv.ev(`document.querySelector("#plusBot").click(); document.querySelector("#plusBot").click(); VB.demarrer(), "go"`); // 2 bots : la manche ne se termine pas quand le joueur devient crabe
verif("télé : manche en cours (fin du compte à rebours)", await attendre(tv, `VB.S.etat && VB.S.etat.phase === "jeu"`, 30000));
verif("manette : la manette de jeu s'affiche", await attendre(tel, `!document.querySelector("#pad").hidden`));
await wait(500);
await tel.shot("e2e_tel_pad.png");
const pos = () => tv.ev(`JSON.stringify([VB.S.etat.joueurs[0].x, VB.S.etat.joueurs[0].y])`);
const p0 = await pos();
// stick : on pose le pouce à gauche, on glisse à l'horizontale puis à la verticale, vers le centre de l'arène (le départ peut être dans n'importe quel coin)
const [vx, vy] = JSON.parse(await tv.ev(`JSON.stringify([VB.S.etat.joueurs[0].x < VB.S.etat.W / 2 ? 1 : -1, VB.S.etat.joueurs[0].y < VB.S.etat.H / 2 ? 1 : -1])`));
const attH = vx > 0 ? 4 : 3, attV = vy > 0 ? 2 : 1;
await tel.toucher("touchStart", [{ x: 200, y: 200 }]); await tel.toucher("touchMove", [{ x: 200 + 60 * vx, y: 200 }]); await wait(700);
const dirDroite = await tv.ev(`VB.J[0].entree.dir`);
await tel.shot("e2e_tel_stick.png");
await tel.toucher("touchMove", [{ x: 200, y: 200 + 62 * vy }]); await wait(600);
const dirBas = await tv.ev(`VB.J[0].entree.dir`);
await tel.toucher("touchEnd", []); await wait(300);
const p1 = await pos();
verif("stick : direction horizontale puis verticale reçues par la télé", dirDroite === attH && dirBas === attV, `horizontale=${dirDroite}/${attH} verticale=${dirBas}/${attV}`);
verif("stick : le joueur a bougé", p0 !== p1, p0 + " → " + p1);
verif("stick relâché : direction remise à zéro", (await tv.ev(`VB.J[0].entree.dir`)) === 0);
// bombe : appui à droite (le compteur de bombes est lu par la télé au pas de simulation suivant)
const nb0 = await tv.ev(`VB.S.etat.bombes.length`);
await tel.toucher("touchStart", [{ x: 700, y: 200 }]); await tel.toucher("touchEnd", []);
verif("bombe : posée sur la télé", await attendre(tv, `VB.S.etat.bombes.length > ${nb0}`, 5000));
verif("manette : bonus affichés (portée, bombes, vitesse)", await tel.ev(`document.querySelector("#bonus").innerText`).then((t) => /🔥/.test(t) && /💣/.test(t) && /👟/.test(t), () => false), await tel.ev(`document.querySelector("#bonus").innerText`));
verif("manette : latence affichée", /ms/.test(await tel.ev(`document.querySelector("#lat").innerText`)), await tel.ev(`document.querySelector("#lat").innerText`));
await tel.shot("e2e_tel_bombe.png");

// mode crabe (simulé sur la télé : l'agent « jeu » fournit le vrai) : p.crabe = {x, y, recharge}
await tv.ev(`(()=>{const p=VB.S.etat.joueurs[0]; p.vivant=false; p.crabe={x:p.x,y:p.y,u:1,recharge:3}; })()`);
verif("manette : mode crabe (bouton LANCER avec jauge)", await attendre(tel, `document.querySelector("#bombe").classList.contains("crabe")`, 4000));
await wait(500); await tel.shot("e2e_tel_crabe_recharge.png");
const rech = await tel.ev(`document.querySelector("#bombe").className + " | " + document.querySelector("#bombeTxt").innerText`);
await tv.ev(`VB.S.etat.joueurs[0].crabe.recharge=0`);
verif("manette : crabe prêt à lancer", await attendre(tel, `document.querySelector("#bombe").classList.contains("pret") && document.querySelector("#bombeTxt").innerText === "LANCER"`, 4000), "pendant la recharge : " + rech);
await tel.shot("e2e_tel_crabe_pret.png");
const lances0 = await tv.ev(`VB.S.etat.lances.length`);
await tel.toucher("touchStart", [{ x: 700, y: 200 }]); await tel.toucher("touchEnd", []);
verif("crabe : un appui sur LANCER lance une bombe (entree.bombes lu par la sim)", await attendre(tv, `VB.S.etat.lances.length > ${lances0}`, 4000));

// test de latence toucher → télé
await tv.ev(`window.dispatchEvent(new KeyboardEvent("keydown", {code:"F3"})); window.dispatchEvent(new KeyboardEvent("keydown", {code:"KeyT"}))`);
verif("manette : écran du test de latence", await attendre(tel, `!document.querySelector("#test").hidden`, 4000));
await tel.toucher("touchStart", [{ x: 400, y: 200 }]); await tel.toucher("touchEnd", []);
verif("télé : carré blanc à la réception d'un appui", await attendre(tv, `+((document.getElementById("carreTest") || { dataset: {} }).dataset.vus || 0) > 0`, 3000));
verif("manette : aller-retour du toucher mesuré", await attendre(tel, `/ms/.test(document.querySelector("#testRes").innerText)`, 3000), await tel.ev(`document.querySelector("#testRes").innerText`));
await tel.shot("e2e_tel_test.png");
await wait(1200);
await tv.shot("e2e_tv.png");
console.log("F3 télé :", (await tv.ev(`document.querySelector("#f3").innerText`)).replace(/\s+/g, " ").slice(0, 330));
console.log(echecs.length ? "E2E ÉCHEC : " + echecs.join(", ") : "E2E OK");
fermerTout(); process.exit(echecs.length ? 1 : 0);
