// Serveur local (serveur/serveur.mjs) de bout en bout, sans Internet ni Supabase : une télé en « localhost », un téléphone sur l'adresse Wi-Fi.
// node outils/e2e-local.mjs [dossier des captures]      (lance et arrête son propre serveur)
//  1. le téléphone ouvre l'adresse courte sans code et trouve la télé tout seul ; le QR code contient l'adresse Wi-Fi ; aucun WebSocket vers l'extérieur
//  2. Villers Boum ! : connexion directe sans STUN, depuis une page « non sécurisée » (http sur une adresse IP)
//  3. serveur arrêté puis relancé : la télé le dit, tout le monde revient, même joueur, même numéro
//  4. relais seul (téléphone sans WebRTC), 60 messages/s : latence et pertes mesurées
import { page, wait, fermerTout } from "./chrome.mjs"; import { creerServeur } from "../../serveur/serveur.mjs";
const dir = process.argv[2] || ".", echecs = [];
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const attendre = async (p, expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.ev(expr).catch(() => false)) return Date.now() - t0; await wait(100); } return false; };
let s = await creerServeur({ port: 0 }); const port = s.port, ip = s.adresses()[0];
if (!ip) console.log("  (pas de réseau : le téléphone passera par 127.0.0.1)");
const TV = `http://localhost:${port}/`, TEL = ip || `http://127.0.0.1:${port}/`;
// note toutes les liaisons WebSocket ouvertes par la page
const espion = `(()=>{const W=WebSocket;window.__ws=[];window.WebSocket=class extends W{constructor(...a){super(...a);__ws.push(String(a[0]));}};})();`;
const dehors = (p) => p.ev(`JSON.stringify(__ws.filter(u => new URL(u).host !== location.host))`);

const [tv, tel] = await Promise.all([page(TV, { dir, init: espion }), page("about:blank", { mobile: true, dir, init: espion, dsf: 1 })]);
await attendre(tv, `document.getElementById("code").textContent.length === 4`); const code = await tv.ev(`document.getElementById("code").textContent`);
const pub = await tv.ev(`VillersSalon.urlPublique("boum/manette.html?r=X")`); verif("adresse à mettre dans le QR code : celle du Wi-Fi", pub === TEL + "boum/manette.html?r=X", pub);
await tel.send("Page.navigate", { url: TEL + "manette.html" });
verif("téléphone sans code : il trouve la télé tout seul", (await attendre(tel, `new URLSearchParams(location.search).get("r") === ${JSON.stringify(code)} && /menu/.test(document.getElementById("etat").textContent)`, 8000)) !== false);
verif("page du téléphone non sécurisée (comme en vrai)", !ip || (await tel.ev(`isSecureContext`)) === false);
await tv.ev(`VillersSalon.aller("boum")`);
verif("la télé ouvre Boum, le téléphone suit", (await attendre(tel, `location.pathname === "/boum/manette.html" && document.querySelectorAll(".perso").length > 10`)) !== false);
await tel.ev(`document.querySelectorAll(".perso")[9].click()`);
const direct = await attendre(tv, `window.VB && VB.J.length === 1 && VB.J[0].lien === "direct"`, 15000); verif("connexion directe sans serveur STUN", direct !== false, direct + " ms");
const pid = await tel.ev(`VBM.pid`), numero = await tv.ev(`VB.J[0].numero`);

await s.fermer(); verif("serveur arrêté : la télé le dit", (await attendre(tv, `!document.getElementById("villers-alerte").hidden`, 8000)) !== false); await tv.shot("local_tv_alerte.png");
await wait(5000); s = await creerServeur({ port }); verif("serveur relancé sur le même port", s.port === port);
const t0 = Date.now(), ok = await attendre(tv, `document.getElementById("villers-alerte").hidden && VBHub.kind === "serveur"`, 12000), tl = await attendre(tel, `!VillersReseau.perdu()`, 12000); verif("télé et téléphone reconnectés tout seuls", ok !== false && tl !== false, Date.now() - t0 + " ms");
verif("même joueur, même numéro", (await attendre(tv, `VB.J.length === 1 && VB.J[0].connecte && VB.J[0].pid === ${JSON.stringify(pid)} && VB.J[0].numero === ${numero}`, 8000)) !== false);
verif("aucun WebSocket vers l'extérieur", (await dehors(tv)) === "[]" && (await dehors(tel)) === "[]");

// relais seul, sur des pages légères : on mesure le réseau et le navigateur, pas le rendu du jeu
await Promise.all([tv.send("Page.navigate", { url: TV + "manette.html" }), tel.send("Page.navigate", { url: TEL + "manette.html?r=ZZZZ" })]); await Promise.all([attendre(tv, `document.readyState === "complete" && !!window.Net2Hub && location.pathname === "/manette.html"`), attendre(tel, `document.readyState === "complete" && location.search === "?r=ZZZZ"`)]);
await tv.ev(`window.R = { a: [], n: [], t: [] }; const H = performance.timeOrigin; window.hub = Net2Hub("MESU", { onMsg(pid, m) { if (m.t === "e") { R.a.push(H + performance.now() - m.h); R.n.push(m.n); R.t.push(performance.now()); hub.send(pid, { t: "r", h: m.h }, false); } } }, { prefix: "mesure-" }), 1`);
await tel.ev(`delete window.RTCPeerConnection; window.Q = []; const H = performance.timeOrigin; window.lien = Net2Link("MESU", "tel1", { onMsg(m) { if (m.t === "r") Q.push(H + performance.now() - m.h); } }, { prefix: "mesure-" }), 1`);
await wait(1200); await tel.ev(`new Promise((fin) => { let n = 0; const H = performance.timeOrigin, d = performance.now(); const t = setInterval(() => { while (n < 600 && performance.now() - d >= n * 16.667) lien.send({ t: "e", n: n++, h: H + performance.now(), x: .5, y: -.25, a: 3, b: 1 }, false); if (n >= 600) { clearInterval(t); setTimeout(fin, 500); } }, 4); })`);
const R = JSON.parse(await tv.ev(`JSON.stringify(R)`)), Q = JSON.parse(await tel.ev(`JSON.stringify(Q)`)), q = (l, p) => l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(p * l.length))]?.toFixed(1), ec = R.t.slice(1).map((t, i) => t - R.t[i]);
console.log(`  relais ${TEL} → télé, 60 messages/s pendant 10 s : ${R.n.length}/600 reçus`); console.log(`    aller simple     médiane ${q(R.a, 0.5)} ms   p95 ${q(R.a, 0.95)}   p99 ${q(R.a, 0.99)}   max ${q(R.a, 1)}`); console.log(`    aller-retour     médiane ${q(Q, 0.5)} ms   p95 ${q(Q, 0.95)}   p99 ${q(Q, 0.99)}   max ${q(Q, 1)}`); console.log(`    entre 2 messages médiane ${q(ec, 0.5)} ms   p95 ${q(ec, 0.95)}   p99 ${q(ec, 0.99)}   max ${q(ec, 1)}`);
verif("relais : tous les messages reçus, dans l'ordre", R.n.length === 600 && R.n.every((n, i) => n === i)); verif("relais : aller simple sous 16 ms (p95)", +q(R.a, 0.95) < 16);
verif("relais : le lien est bien annoncé « relais » par le serveur local", (await tel.ev(`lien.info().lien + " " + lien.kind`)) === "relais serveur");
console.log(echecs.length ? "LOCAL ÉCHEC : " + echecs.join(" ; ") : "LOCAL OK"); fermerTout(); await s.fermer(); process.exit(echecs.length ? 1 : 0);
