// Fin de manche et salle d'attente : ce qu'un pouce trop rapide ne doit pas casser. Une télé et un téléphone, environ 30 s.
// node outils/e2e-suivant.mjs <url de base, ex. http://127.0.0.1:8765/boum/> [dossier des captures]
// Vérifie : un robot rend son prénom au vrai joueur, Entrée ne rejoue pas le dernier bouton cliqué, le téléphone qui martelait BOUM
// ne saute ni les résultats ni le podium, équipes à un joueur près, numéros réutilisés.
import { page, wait, fermerTout } from "./chrome.mjs";
const base = process.argv[2] || "http://127.0.0.1:8765/boum/", dir = process.argv[3] || ".", salle = "S" + Math.random().toString(36).slice(2, 5).toUpperCase(), echecs = [];
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const attendre = async (p, expr, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.ev(expr)) return true; await wait(80); } return false; };
const tv = await page(base + "index.html?salle=" + salle, { dir }); await attendre(tv, `!!window.VB`);
const clic = async (sel) => { const [x, y] = JSON.parse(await tv.ev(`(() => { const r = document.querySelector("${sel}").getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`)); await tv.souris("mousePressed", x, y); await tv.souris("mouseReleased", x, y); };
const entree = () => tv.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }).then(() => tv.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }));

// robots et prénoms
await tv.ev(`VB.regler("mode", "solo"), 1`); await clic("#plusBot"); await clic("#plusBot"); await tv.ev(`VB.J[0].char = "astrid", VB.J[0].nom = "Astrid", 1`);
const tel = await page(base + "manette.html?r=" + salle, { mobile: true, dir }); await attendre(tel, `document.querySelectorAll(".perso").length > 10`);
await tel.ev(`[...document.querySelectorAll(".perso")].find((b) => b.innerText.trim() === "Astrid").click()`);
verif("un robot rend son prénom au vrai joueur", await attendre(tv, `VB.J.some((j) => j.type === "tel" && j.char === "astrid") && VB.J.filter((j) => j.char === "astrid").length === 1 && VB.J.length === 3`), await tv.ev(`VB.J.map((j) => j.type + ":" + j.nom).join(" ")`));
await tv.ev(`document.querySelector(".carte .x").click()`); await clic("#plusBot"); verif("numéro rendu, numéro réutilisé", (await tv.ev(`VB.J.map((j) => j.numero).sort().join()`)) === "1,2,3");
// équipes : on passe de 2 à 3 puis 4 équipes à 12
await tv.ev(`(() => { VB.regler("mode", "equipes"); VB.regler("equipes", 2); while (VB.J.length < 12) document.querySelector("#plusBot").onclick(); VB.regler("equipes", 4); })()`);
verif("quatre équipes à un joueur près", (await tv.ev(`[0, 1, 2, 3].map((e) => VB.J.filter((j) => j.equipe === e).length).join()`)) === "3,3,3,3");
await tv.ev(`(() => { VB.regler("mode", "solo"); while (VB.J.length > 3) VB.J.pop(); })()`);
// Entrée juste après un clic sur « + 1 bot »
await clic("#plusBot"); await entree(); await wait(300);
verif("Entrée lance la manche sans ajouter de robot", await tv.ev(`VB.S.phase === "jeu" && VB.S.mancheDePartie === 1 && VB.J.length === 4`), await tv.ev(`[VB.S.phase, VB.S.mancheDePartie, VB.J.length].join()`));
await attendre(tv, `VB.S.etat.phase === "jeu"`);
// le premier téléphone martèle « suivant » dès la fin de la manche
const go = () => tel.ev(`VBM.link.send({ t: "go" }, true), 1`);
await tv.ev(`VB.S.mancheDePartie = 5, VB.S.etat.chrono = 0.02, 1`); await attendre(tv, `VB.S.phase === "finManche"`, 4000); await go(); await wait(200); await go(); await wait(200);
verif("fin de manche : les résultats ne sont pas sautés", await tv.ev(`VB.S.phase === "finManche" && document.querySelector("#podium").hidden`));
const bouton = `[...document.querySelectorAll("button")].find((b) => /PODIUM/.test(b.innerText))`;
verif("téléphone : « voir le podium », grisé le temps de lire", await attendre(tel, `!!${bouton} && ${bouton}.disabled`, 2000)); verif("« changer de personnage » aussi", await tel.ev(`[...document.querySelectorAll("button")].find((b) => /personnage/.test(b.innerText)).disabled`)); await tel.shot("suivant_tel.png");
verif("puis actif", await attendre(tel, `!!${bouton} && !${bouton}.disabled`, 4000)); await tel.ev(`${bouton}.click()`); await tel.ev(`VBM.link.send({ t: "go" }, true), 1`); await wait(500);
verif("double appui : on reste sur le podium", await tv.ev(`VB.S.phase === "finManche" && !document.querySelector("#podium").hidden`)); await wait(1300); await go();
verif("appui suivant : salle d'attente", await attendre(tv, `VB.S.phase === "salle"`, 3000)); verif("aucune erreur de page", !tv.erreurs.length && !tel.erreurs.length);
console.log(echecs.length ? "SUIVANT ÉCHEC : " + echecs.join(" ; ") : "SUIVANT OK"); fermerTout(); process.exit(echecs.length ? 1 : 0);
