// Une partie entière de l'Atelier : la télé et 3 téléphones (onglets d'un même Chrome), avec un départ au pire moment.
//   node atelier.mjs            contrôles, puis captures dans SORTIE (voir outil.mjs) ; L=1366 H=768 pour une petite télé
import { ouvrir, wait, bilan } from "./outil.mjs";
const t0 = Date.now(), nav = await ouvrir(), pb = [], voir = (ok, quoi) => { console.log(ok ? "bon   " : "DÉFAUT", quoi); if (!ok) pb.push(quoi); };
const L = +(process.env.L || 1920), H = +(process.env.H || 1080);
const tv = await nav.onglet("atelier/index.html", { l: L, h: H }); await tv.attendre(() => !!window.AT); await wait(500);
const salle = await tv.ev(() => sessionStorage.getItem("at_room")), tels = [], qui = ["astrid", "etienne", null];
for (let i = 0; i < 3; i++) { const t = await nav.onglet("atelier/joueur.html?r=" + salle, { mobile: true, l: 390, h: 844, nom: "TEL" + i, init: `Object.defineProperty(window, "localStorage", { value: (() => { const m = { at_pid: "tel${i}" }; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; })() });` }); tels.push(t);
  await t.attendre(() => !!document.querySelector(".grid")); if (!i) { await wait(400); await t.photo("at_tel_choix.png"); }
  if (qui[i]) await t.ev((c) => [...document.querySelectorAll(".pc")].find((b) => b.querySelector(`img[src*="${c}"]`)).click(), qui[i]);
  else { await t.ev(() => [...document.querySelectorAll(".pc")].pop().click()); await t.ev(() => { const e = document.querySelector("input.txt"); e.value = "Zoé"; e.dispatchEvent(new Event("input")); document.querySelector(".btn.go").click(); }); } }
await tv.attendre(() => AT.order.filter((p) => AT.P[p].ident).length === 3); await wait(600); await tv.photo("at_salle.png"); await tels[0].photo("at_tel_salle.png");
await tv.ev(() => { AT.rounds = 2; AT.drawTime = 90; AT_start(); });
const num = async (k) => +(await tv.ev((k) => (k === "auteur" ? AT.queue[AT.vi] : AT.chooser), k)).slice(3);
await tv.attendre(() => AT.spinDone && AT.phase === "choose", undefined, 25000); await wait(1200); await tv.photo("at_mot.png");
const c = tels[await num()]; await c.attendre(() => !!document.querySelector("#wd")); await wait(300); await c.photo("at_tel_mot.png");
await c.ev(() => { document.querySelector(".ideas button").click(); document.querySelector(".btn.go").click(); }); await tv.attendre(() => AT.phase === "draw");
for (const [i, t] of tels.entries()) { await t.attendre(() => !!document.querySelector("#sendb"));
  await t.ev((i) => { const r = D.cv.getBoundingClientRect(), e = (type, x, y) => D.cv.dispatchEvent(new PointerEvent(type, { clientX: r.left + r.width * x, clientY: r.top + r.height * y, pointerId: 1, bubbles: true, cancelable: true })); D.color = ["#1e88e5", "#e53935", "#43a047"][i]; D.size = 16;
    e("pointerdown", 0.2, 0.6); for (let k = 0; k <= 40; k++) e("pointermove", 0.2 + k * 0.015, 0.6 - 0.3 * Math.sin(k / (4 + i * 3))); e("pointerup", 0.8, 0.5); }, i); }
await wait(400); await tels[0].photo("at_tel_dessin.png"); await tels[1].taille(844, 390, true); await wait(400); await tels[1].photo("at_tel_dessin_h.png"); await tels[1].taille(390, 844, true);
// un téléphone recharge sa page après avoir envoyé : sa feuille blanche ne doit pas remplacer son dessin
await tels[0].ev(() => sendDrawing()); await tv.attendre(() => AT.drawings.tel0); await tv.photo("at_dessin.png"); const avant = await tv.ev(() => AT.drawings.tel0.length);
await tels[0].aller("atelier/joueur.html?r=" + salle); await tels[0].attendre(() => !!document.querySelector("#sendb")); await wait(300); await tels[0].ev(() => autoSend()); await wait(1900);
voir((await tv.ev(() => AT.drawings.tel0.length)) === avant, "dessin gardé après un rechargement du téléphone");
await tels[1].ev(() => sendDrawing()); await tels[2].ev(() => sendDrawing()); await tv.attendre(() => AT.phase === "vote", undefined, 15000); await wait(300);
await tels[(await num("auteur")) ? 0 : 1].photo("at_tel_vote.png"); await tv.photo("at_vote.png");
for (let k = 0; k < 60 && (await tv.ev(() => AT.phase)) === "vote"; k++) { const vi = await tv.ev(() => AT.vi);
  for (const [i, t] of tels.entries()) await t.ev((n) => { const b = document.querySelectorAll(".notes button"); if (b.length && S.st && S.st.my == null) b[n].click(); }, 4 + ((i * 3 + vi) % 6)); await wait(250); }
await tv.attendre(() => AT.phase === "podium"); await tv.attendre(() => AT.podReady, undefined, 20000); await wait(800); await tv.photo("at_podium.png");
// celui qui a donné le mot s'en va pendant le podium : l'écran doit rester complet, et un autre doit pouvoir lancer la suite
const parti = await num(); await tels[parti].aller("about:blank"); await tv.attendre(() => AT.order.some((p) => AT.P[p].gone), undefined, 25000); await wait(500);
const r = await tv.ev(() => ({ marches: document.querySelectorAll(".pod.show").length, bouton: getComputedStyle(document.querySelector(".foot")).visibility })); voir(r.marches === 3 && r.bouton === "visible", "podium intact après un départ " + JSON.stringify(r));
const main = []; for (const [i, t] of tels.entries()) if (i !== parti) main.push(await t.ev(() => S.st.canNext)); voir(main.filter(Boolean).length === 1, "un autre téléphone peut lancer la suite " + JSON.stringify(main));
await tels[parti].aller("atelier/joueur.html?r=" + salle); await tv.attendre(() => AT.order.every((p) => !AT.P[p].gone), undefined, 15000); voir(true, "le joueur retrouve sa place");
await tv.ev(() => AT_rank()); await wait(700); await tv.photo("at_classement.png");
await tv.ev(() => { AT.oeuvres = [0, 1, 2, 3].map((i) => ({ ...AT.oeuvres[0], img: Object.values(AT.drawings)[i % 3], mot: ["Marée basse", "Tonton qui danse", "Phare", "Maison à colombages"][i] })); AT.round = AT.rounds; AT_rank(); }); await wait(2500); await tv.photo("at_fin.png"); await tels[0].photo("at_tel_fin.png");
voir((await tv.ev(() => AT.phase)) === "end", "la partie se termine");
await bilan(nav, pb, t0);
