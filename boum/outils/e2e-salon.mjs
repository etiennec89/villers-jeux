// Salon (commun/salon.js) : on scanne une fois, le téléphone suit la télé d'un jeu à l'autre.
// node outils/e2e-salon.mjs <url de la racine du site> [dossier des captures]
// Sans Internet : node serveur/serveur.mjs 8190, puis http://127.0.0.1:8190/. Par Supabase : node boum/outils/serveur.mjs 8765, puis http://127.0.0.1:8765/
// La télé passe menu → Villers Boum ! → menu → Villers Kart → menu ; on vérifie que le téléphone ouvre chaque fois la bonne page, avec le même code.
import { page, wait, fermerTout } from "./chrome.mjs";
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/\/?$/, "/"), dir = process.argv[3] || ".";
let echecs = 0;
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail ? " : " + detail : "")); if (!ok) echecs++; };
const attendre = async (p, expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await p.ev(expr)) return Date.now() - t0; } catch { /* page en cours de changement */ } await wait(250); } return false; };

const tv = await page(base + "index.html", { dir });
const code = await (async () => { await attendre(tv, `document.getElementById("code") && /^[A-Z]{4}$/.test(document.getElementById("code").textContent)`, 15000); return tv.ev(`document.getElementById("code").textContent`); })();
verif("la télé affiche un code de salon et un QR", /^[A-Z]{4}$/.test(code || ""), code);
// le QR peut être une image extérieure (l'adresse se lit dans son lien) ou dessiné sur place (commun/qr.js) : on compare alors au dessin attendu
const lienQr = await tv.ev(`VillersSalon.urlPublique("manette.html?r=${code}")`), qr = (await tv.ev(`(() => { const e = document.getElementById("qr"); return e ? decodeURIComponent(e.src || "") : ""; })()`)) || "";
if (/^https?:/.test(qr)) verif("le QR mène à la page salon du téléphone", qr.endsWith(lienQr), lienQr); else console.log("  --  QR dessiné sur place, attendu : " + lienQr);

const tel = await page(base + "manette.html?r=" + code, { mobile: true, dir });
verif("téléphone : connecté au salon, la télé est sur le menu", await attendre(tel, `/menu/.test(document.getElementById("etat").textContent)`, 20000) !== false, await tel.ev(`document.getElementById("etat").textContent`));

const etape = async (nomJeu, urlTv, cheminTel, rejoint) => {
  await tv.ev(`location.href = ${JSON.stringify(base + urlTv)}`);
  const ms = await attendre(tel, `location.pathname === ${JSON.stringify(new URL(base).pathname + cheminTel)} && new URLSearchParams(location.search).get("r") === ${JSON.stringify(code)}`, 25000);
  verif(`la télé ouvre ${nomJeu} : le téléphone suit (${cheminTel}?r=${code})`, ms !== false, ms !== false ? ms + " ms" : await tel.ev(`location.href`));
  if (rejoint) { const r = await attendre(tel, rejoint, 30000); verif(`${nomJeu} : la manette rejoint la salle d'attente de la télé`, r !== false, r !== false ? r + " ms de plus" : (await tel.ev(`document.body.innerText`) || "").slice(0, 120)); }
};
await etape("Villers Boum !", "boum/", "boum/manette.html", `window.VBM && VBM.S && /directe|relais/.test(VBM.S.lien || "")`);
verif("Villers Boum ! garde le même code de salle", (await tv.ev(`window.VB && document.getElementById("code").textContent`)) === code);
await tel.shot("salon_tel_boum.png");
await etape("le menu", "index.html", "manette.html");
await etape("Villers Kart", "kart/", "kart/manette.html", `typeof S !== "undefined" && !!S.lobby`);
await tel.shot("salon_tel_kart.png");
await etape("l'Atelier", "atelier/", "atelier/joueur.html", `typeof S !== "undefined" && !!S.st`);
await etape("le menu", "index.html", "manette.html");
verif("le code du salon n'a pas changé", (await tv.ev(`document.getElementById("code").textContent`)) === code);

fermerTout();
console.log(echecs ? `SALON ÉCHEC (${echecs})` : "SALON OK");
process.exit(echecs ? 1 : 0);
