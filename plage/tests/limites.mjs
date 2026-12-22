/* Les cas limites : une télé, un vrai téléphone et des téléphones simulés dans la page (serveur local). Environ une minute.
   node plage/tests/limites.mjs [dossier des captures]        LOGICIEL=1 : sans la carte graphique
   partie relancée pendant le chargement, noms hostiles, clavier, double appui, départ pendant la règle, pouce tenu longtemps,
   télé rechargée pendant les scores, salle pleine à vingt avec les anciens visages. Le .env n'est jamais lu. */
if (!process.env.LOGICIEL) process.env.GPU = "1";
const { page, wait, fermerTout } = await import("../../boum/outils/chrome.mjs"); const { creerServeur } = await import("../../serveur/serveur.mjs");
import { mkdirSync } from "node:fs";
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const echecs = [], t0 = Date.now(), J = JSON.stringify; let nb = 0, s;
setTimeout(() => { console.log("LIMITES ÉCHEC : bloqué depuis plus de 2 minutes"); fermerTout(); process.exit(1); }, 120000).unref();
const verif = (nom, ok, detail = "") => { nb++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (detail !== "" ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const partie = (t) => console.log(t + "  [" + Math.round((Date.now() - t0) / 1000) + " s]");
const attendre = async (p, x, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.ev(x).catch(() => false)) return true; await wait(40); } return false; };
const neutre = "(()=>{const f=window.fetch; window.fetch=(u,...a)=>/api\\/env/.test(String(u&&u.url||u))?Promise.resolve(new Response('{}',{headers:{'content-type':'application/json'}})):f(u,...a);})()";
const SIMULE = `window.tel = {}; window.inscrire = (salle, l) => l.forEach(([pid, char, nom]) => { const o = tel[pid] = { vue: null }; o.c = Net2Link(salle, pid, { onStatus(st) { if (st === "SUBSCRIBED") setTimeout(() => o.c.send({ t: "f", s: "x" + pid, b: 1, n: 1, k: 1, m: { t: "join", char, nom } }, true), 60); }, onMsg(m) { if (m.t === "etat") { o.vue = m.vue; o.c.send({ t: "vu", e: m.e, rev: m.rev }, true); } } }, { prefix: "villers-plage-" }); });`;
const DEBORDE = `(() => { const r = []; for (const e of document.querySelectorAll("#nom, #equipes, #chrono, #regle, #scores, .ligne, .puce")) { const b = e.getBoundingClientRect(); if (!b.width || !e.checkVisibility()) continue; const n = (e.id || e.className) + " « " + e.textContent.slice(0, 20) + " »"; if (b.left < -2 || b.right > innerWidth + 2 || b.top < -2 || b.bottom > innerHeight + 2) r.push("hors écran " + n); if (e.matches("#scores, #regle, .ligne") && (e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4)) r.push("déborde " + n); }
  const a = document.querySelector("#nom").getBoundingClientRect(), q = document.querySelector("#equipes"), b = q.getBoundingClientRect(); if (q.checkVisibility() && b.width && a.right > b.left) r.push("le score recouvre le titre"); return r.join(" ; "); })()`;
const S = "VILLERS_SALLE", G = "PLAGE.G";
try {
  s = await creerServeur({ port: 0, hote: "127.0.0.1" }); const base = s.url;
  const tv = await page("about:blank", { dir, init: neutre, nom: "TÉLÉ" });
  const pret = (salle) => attendre(tv, `window.${S} && window.PLAGE && ${S}.code === "${salle}"`, 15000);
  const ouvrir = async (salle, l, plus) => { await tv.send("Page.navigate", { url: base + "plage/index.html?salle=" + salle + "&vite=1&graine=5" + plus }); await tv.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); await pret(salle); await tv.ev(SIMULE + `inscrire("${salle}", ${J(l)})`); await attendre(tv, `${S}.joueurs.length === ${l.length}`); };
  const shot = async (f, p = tv) => { if (dir) await p.shot(f + ".png"); }, deborde = async (nom) => { const d = await tv.ev(DEBORDE); verif("rien ne dépasse : " + nom, !d, d.slice(0, 300)); };
  const touche = (k, vk) => tv.ev(`(() => { for (const t of ["keydown", "keyup"]) dispatchEvent(new KeyboardEvent(t, { code: "${k}", bubbles: true })); })()`);

  partie("A. noms hostiles, clavier, partie relancée pendant le chargement");
  await ouvrir("LIMP", [["p1", null, "<img src=x onerror=1>"], ["p2", null, "WWWWWWWWWWWWWWWWW"]], "&epreuves=volley,maree,chateau");
  const t = await page(base + "plage/manette.html?r=LIMP&j=1", { mobile: true, dir, init: neutre, nom: "TEL" }); await t.send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await attendre(t, `!!document.querySelector("[data-ami=anatole]")`); await t.ev(`document.querySelector("[data-ami=anatole]").click()`); await attendre(tv, `${S}.joueurs.length === 3`); await tv.ev(`document.querySelector("#v-clavier").click()`); verif("quatre joueurs", await attendre(tv, `${S}.joueurs.length === 4`));
  const k = await tv.ev(`${S}.joueurs.findIndex((j) => j.char === "anatole")`);
  await tv.ev(`${S}.lancer(); setTimeout(() => { ${S}.finir(); ${S}.lancer(); }, 30); 0`); await wait(200);
  verif("relancée pendant le chargement : tous les personnages arrivent", await attendre(tv, `window.PLAGE_SCENE && PLAGE.etat?.etape === "regle" && PLAGE_SCENE.pret`, 16000));
  verif("aucun nom interprété comme du code", !(await tv.ev(`!!document.querySelector("#jeu img[src=x]")`))); await deborde("règle");

  partie("B. prêts : clavier, double appui, départ"); const prets = () => tv.ev(`document.querySelector("#regle .prets").textContent`);
  verif("la touche du clavier est indiquée", /Espace/.test(await prets()), await prets()); await touche("Space"); verif("Espace vaut « prêt »", await attendre(tv, `${G}.prets.size === 1`, 2000));
  await attendre(t, `!!document.querySelector("#pret")`); await t.ev(`(() => { const b = document.querySelector("#pret"); b.click(); b.click(); })()`); verif("double appui compté une fois", await attendre(tv, `${G}.prets.size === 2`, 2000)); await wait(150); verif("toujours deux", (await tv.ev(`${G}.prets.size`)) === 2);
  await tv.ev(`tel.p1.c.close ? tel.p1.c.close() : 0; ${S}.hub.close("p1")`); verif("un départ met le compte à jour", await attendre(tv, `/sur 3 /.test(document.querySelector("#regle .prets").textContent)`, 3000), await prets()); await tv.ev(`${S}.hub.close("p2")`);
  verif("les absents ne bloquent pas la partie", await attendre(tv, `PLAGE.etat.etape === "jeu"`, 6000));

  partie("C. la bulle : camp annoncé, pouce tenu"); verif("le camp est écrit dès le début", /^Tu es (Bleu|Corail)/.test(await t.ev(`VILLERS_MANETTE.S.etat.vue.info`)), await t.ev(`VILLERS_MANETTE.S.etat.vue.info`)); verif("le téléphone prend la couleur du camp", await t.ev(`(()=>{const v=VILLERS_MANETTE.S.etat.vue,c=[...document.querySelectorAll("*")].map((e)=>e.style.getPropertyValue("--c")).find(Boolean);return c===v.camp&&c===(/Bleu/.test(v.info)?"#15649b":"#c23c20")})()`)); await deborde("bulle géante");
  await t.toucher("touchStart", [{ x: 200, y: 230, id: 1 }]); await t.toucher("touchMove", [{ x: 262, y: 230, id: 1 }]); await wait(2600); verif("le stick tenu n'est pas lâché quand le texte change", (await tv.ev(`${G}.J[${k}].d.x`)) > 0.8); await shot("limites-bulle"); await shot("limites-bulle-tel", t); await t.toucher("touchEnd", []);

  partie("D. télé rechargée pendant les scores"); verif("scores", await attendre(tv, `PLAGE.etat.etape === "scores"`, 25000)); const T = await tv.ev(`PLAGE.etat.totaux.join()`); await tv.send("Page.reload"); await wait(300); await pret("LIMP");
  verif("la télé propose de reprendre", await attendre(tv, `/Reprendre/.test(document.querySelector("#v-lancer")?.textContent)`, 6000)); await attendre(tv, `${S}.joueurs[${k}]?.connecte`, 8000); await tv.ev(`document.querySelector("#v-lancer").click()`);
  verif("on reprend à l'épreuve suivante, points gardés", await attendre(tv, `PLAGE.etat?.etape === "regle"`, 16000) && (await tv.ev(`PLAGE.etat.k === 1 && PLAGE.etat.totaux.join() === ${J(T)}`)), T); verif("le téléphone a suivi", await attendre(t, `VILLERS_MANETTE.S.etat?.vue?.type === "regle"`, 4000)); t.fermer();

  partie("E. vingt joueurs, anciens visages");
  await ouvrir("LIMV", [["v1", "astrid"], ["v2", null, "MMMMMMMMMMMMMM"]], "&anciens=1&epreuves=sac,volley"); await tv.ev(`for (let i = 0; i < 25; i++) ${S}.ajouterBot(); 0`); verif("la salle s'arrête à vingt", (await tv.ev(`${S}.joueurs.length`)) === 20);
  await tv.ev(`${S}.lancer(); 0`); verif("la partie démarre", await attendre(tv, `PLAGE.etat?.etape === "regle"`, 20000)); await tv.ev("PLAGE.passer()"); await attendre(tv, `PLAGE.etat.etape === "jeu" && PLAGE.etat.t > 6`, 15000); await deborde("course à vingt"); verif("tout le monde est dans l'image", (await tv.ev("PLAGE_SCENE.hors()")) === 0); await shot("limites-vingt-anciens");
  await tv.ev("PLAGE.finir()"); await attendre(tv, `PLAGE.etat.etape === "scores"`); await wait(1500); await deborde("scores à vingt"); await shot("limites-vingt-scores");
  verif("aucune erreur", !tv.erreurs.length && !t.erreurs.length, [...tv.erreurs, ...t.erreurs].join(" ; ").slice(0, 400));
} catch (e) { echecs.push("exception"); console.log(e.stack); }
finally { fermerTout(); await s?.fermer?.(); }
console.log(echecs.length ? "LIMITES ÉCHEC : " + echecs.join(" ; ") : `LIMITES OK : ${nb} vérifications (${Math.round((Date.now() - t0) / 1000)} s).`); process.exit(echecs.length ? 1 : 0);
