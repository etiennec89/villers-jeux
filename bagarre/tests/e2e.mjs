// Bout en bout : une télé et quatre téléphones (vrais Chrome, serveur local, jamais Supabase), de la salle d'attente au podium. ~1 minute.
//   GPU=1 node bagarre/tests/e2e.mjs [port] [dossier des captures]
// Un téléphone recharge sa page en plein match ; un autre a 150 ms de retard ajoutés sur chaque envoi : aucun appui ne doit se perdre.
import { spawn } from "node:child_process"; import { join } from "node:path"; import { mkdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs";
const port = process.argv[2] || "8932", dir = process.argv[3], racine = fileURLToPath(new URL("../../", import.meta.url)), base = "http://localhost:" + port + "/bagarre/"; if (dir) mkdirSync(dir, { recursive: true });
const srv = spawn(process.execPath, [join(racine, "serveur/serveur.mjs"), port, "--silencieux"], { stdio: "ignore" }); await wait(900);
let nb = 0, rates = 0; const t0 = Date.now(), verif = (nom, ok, d = "") => { nb++; if (!ok) rates++; console.log((ok ? "  ok    " : "  ÉCHEC ") + nom + (d !== "" ? " : " + d : "") + "  [" + Math.round((Date.now() - t0) / 1000) + " s]"); return ok; };
const attendre = async (p, x, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (await p.ev(`(()=>{try{return !!(${x})}catch(e){return false}})()`)) return true; await wait(80); } return false; };
const shot = async (p, f) => { if (dir) await p.shot(f); }, taille = (p, w, h, mobile, dsf = 1) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
const centre = (p, css) => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(css)});if(!e)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
const clic = async (p, css) => { const c = await centre(p, css); if (!c) throw new Error(p.nom + " : introuvable " + css); await p.toucher("touchStart", [c]); await p.toucher("touchEnd", []); await wait(70); };
const V = "VILLERS_SALLE", E = "BAGARRE.G.E", vue = (t) => `document.querySelector(".v-app .zone").dataset.ecran === "vue:${t}"`;
try {
  const amis = ["lucie", "pierre", "julie", "noa"], tv = await page(base + "?salle=BAGA&partie=t60", { nom: "TV", dir }); await taille(tv, 1920, 1080, false);
  verif("la télé affiche la salle", await attendre(tv, `document.querySelector("#v-code").textContent === "BAGA"`));
  const T = []; for (let i = 0; i < 4; i++) { const t = await page(base + "manette.html?r=BAGA&j=" + (i + 1), { mobile: true, nom: "TEL" + (i + 1), dir }); await taille(t, 390, 844, true, 2); T.push(t); }
  for (let i = 0; i < 4; i++) { await attendre(T[i], `document.querySelector("[data-ami=${amis[i]}]")`); await clic(T[i], `[data-ami=${amis[i]}]`); await attendre(tv, `${V}.joueurs.length === ${i + 1}`); }
  verif("quatre joueurs dans la salle", (await tv.ev(`${V}.joueurs.map(j=>j.char).join()`)) === amis.join()); verif("transport local", (await tv.ev(`${V}.hub.kind`)) === "serveur"); await tv.ev(`VILLERS_MARIAGE.definir({})`); await shot(tv, "tele-salle.png"); // jamais de date ni de prénoms privés dans une capture

  await attendre(T[0], `!document.querySelector("#v-lancer").disabled`); await clic(T[0], "#v-lancer");
  verif("préparation sur les quatre téléphones", (await Promise.all(T.map((t) => attendre(t, vue("prepa"))))).every(Boolean)); await shot(T[1], "tel-prepa.png");
  const st = ["rapide", "lanceur", "defenseur", "farceur"]; for (let i = 0; i < 4; i++) await clic(T[i], `[data-style=${st[i]}]`); for (const i of [0, 1, 2]) await clic(T[i], `[data-scene=${i < 2 ? "toits" : "digue"}]`);
  verif("les styles choisis arrivent", await attendre(tv, `BAGARRE.G.joueurs.map(j=>j.d.style).join() === "${st}"`)); await T[0].ev(`for (const s of ["constructor", "__proto__", 7, null]) { VILLERS_MANETTE.envoyer({ t: "style", style: s }); VILLERS_MANETTE.envoyer({ t: "scene", scene: s }); }`); await wait(900); verif("messages bricolés ignorés", (await tv.ev(`BAGARRE.G.joueurs[0].d.style + BAGARRE.G.joueurs[0].d.scene`)) === "rapidetoits"); await shot(tv, "tele-prepa.png");
  for (const t of T) await clic(t, "#m-pret");
  verif("tous prêts : le match part sans attendre la fin du minuteur", await attendre(tv, `${E}`, 4000)); verif("la scène la plus votée est jouée", (await tv.ev(`${E}.scene`)) === "toits");
  verif("manette sur les quatre téléphones", (await Promise.all(T.map((t) => attendre(t, vue("bagarre"))))).every(Boolean)); await Promise.all(T.map((t) => taille(t, 844, 390, true, 2))); await wait(250);
  await T[3].ev(`(()=>{const L=VILLERS_MANETTE.link,s=L.send;L.send=(m,f)=>{m={...m};setTimeout(()=>s(m,f),150)}})()`); // 150 ms de plus à l'aller

  verif("le combat commence", await attendre(tv, `${E}.phase === "combat"`, 6000));
  const x0 = await tv.ev(`${E}.F[0].x`); await T[0].toucher("touchStart", [{ x: 180, y: 240, id: 1 }]); await T[0].toucher("touchMove", [{ x: 255, y: 240, id: 1 }]); verif("le stick fait courir", await attendre(tv, `Math.abs(${E}.F[0].x - ${x0}) > 0.5 || ${E}.F[0].etat !== "libre"`, 2000)); verif("à fond sans forcer", await attendre(tv, `BAGARRE.G.joueurs[0].d.e.x === 1`, 1500)); await shot(T[0], "tel-manette.png"); await T[0].toucher("touchEnd", []); verif("stick relâché", await attendre(tv, `BAGARRE.G.joueurs[0].d.e.x === 0`, 1500));
  const bt = {}; for (const k of ["t", "s", "p", "b"]) bt[k] = await centre(T[1], ".m-btn." + k);
  await tv.ev(`window.__v = {}; (()=>{const r=BAGARRE.rendu,f=r.evenements;r.evenements=(E)=>{E.evts.forEach(e=>{if(e.i===1||e.i===3)__v[e.t+e.i]=(__v[e.t+e.i]||0)+1});f(E)}})()`);
  const pousse = async (t, k) => { await t.toucher("touchStart", [bt[k]]); await wait(35); await t.toucher("touchEnd", []); await wait(75); };
  const rafale = async (t, i) => { const a = await tv.ev(`BAGARRE.G.joueurs[${i}].d.recus || 0`); for (let n = 0; n < 6; n++) for (const k of ["s", "t", "p"]) await pousse(t, k); await wait(500); return (await tv.ev(`BAGARRE.G.joueurs[${i}].d.recus`)) - a; };
  const [r1, r3] = await Promise.all([rafale(T[1], 1), rafale(T[3], 3)]); verif("18 appuis rapides, 18 reçus", r1 === 18, r1); verif("idem avec 150 ms de retard", r3 === 18, r3); verif("sauter et taper agissent", await tv.ev(`["saut1","saut3"].some(k=>__v[k]) && ["elan1","elan3"].some(k=>__v[k])`), JSON.stringify(await tv.ev(`__v`)));
  await tv.ev(`(()=>{const f=${E}.F[1];f.x=-3;f.y=2;f.vx=f.vy=0;f.sol=-1;f.etat="libre";f.gel=0;f.choc=null;f.invul=200;f.objet="bombe"})()`); await wait(900); await T[1].toucher("touchStart", [{ ...bt.b, id: 4 }]); verif("Bouclier tenu : le parasol s'ouvre, l'objet reste en main", await attendre(tv, `${E}.F[1].etat === "garde" && ${E}.F[1].objet === "bombe"`, 2500), await tv.ev(`JSON.stringify([${E}.F[1].etat, ${E}.F[1].objet, ${E}.F[1].x, ${E}.F[1].y, ${E}.F[1].sol, BAGARRE.G.joueurs[1].d.e, BAGARRE.G.joueurs[1].d.pilote])`)); await shot(tv, "tele-bouclier.png"); await T[1].toucher("touchEnd", []); verif("lâché : il se ferme", await attendre(tv, `${E}.F[1].etat !== "garde"`, 1500));
  await T[1].toucher("touchStart", [{ ...bt.s, id: 3 }]); const av = await tv.ev(`BAGARRE.G.joueurs[1].d.recus`); await T[1].toucher("touchMove", [{ ...bt.t, id: 3 }]); verif("glisser de Sauter à Taper enchaîne", await attendre(tv, `BAGARRE.G.joueurs[1].d.recus === ${av} + 1`, 1500)); await T[1].toucher("touchEnd", []);

  const touche = (code) => tv.ev(`dispatchEvent(new KeyboardEvent("keydown", { code: "${code}", key: "${code}", bubbles: true, cancelable: true }))`), tic0 = await (async () => { await touche("Escape"); await wait(120); return tv.ev(`${E}.tic`); })(); for (let n = 0; n < 6; n++) await pousse(T[1], n % 2 ? "s" : "t"); await wait(120);
  verif("pause : le match s'arrête et les appuis ne s'entassent pas", (await tv.ev(`document.querySelector(".v-voile") && ${E}.tic - ${tic0} < 12 && BAGARRE.G.joueurs[1].d.e.s + BAGARRE.G.joueurs[1].d.e.t === 0`)) === true); await touche("Enter"); verif("et il reprend", await attendre(tv, `${E}.tic > ${tic0} + 20`, 2000));
  await tv.ev(`${E}.F[2].chutes = ${E}.F[2].pousses + 7`); await attendre(T[2], `document.querySelector(".m-etat").innerText.includes("7")`, 2000);
  await shot(tv, "tele-match.png"); await T[2].send("Page.reload"); await wait(300); verif("téléphone rechargé : il retrouve sa manette tout seul", await attendre(T[2], `window.VILLERS_MANETTE && ${vue("bagarre")}`, 9000));
  verif("même joueur, même style, robot parti", await attendre(tv, `${V}.joueurs.length === 4 && ${V}.joueurs[2].char === "julie" && ${V}.joueurs[2].connecte && ${E}.F[2].style === "defenseur"`, 5000)); const a2 = await tv.ev(`BAGARRE.G.joueurs[2].d.recus || 0`); await wait(300); await pousse(T[2], "s"); verif("ses boutons marchent de nouveau", await attendre(tv, `BAGARRE.G.joueurs[2].d.recus > ${a2}`, 2000));
  verif("sa jauge aussi", await attendre(T[2], `/[678] points/.test(document.querySelector(".m-etat").innerText)`, 2000));

  await T[0].toucher("touchStart", [{ x: 180, y: 240, id: 1 }]); await T[0].toucher("touchMove", [{ x: 255, y: 240, id: 1 }]); await attendre(tv, `BAGARRE.G.joueurs[0].d.e.x === 1`, 1500); await T[0].ev(`(()=>{const L=VILLERS_MANETTE.link;L.vrai=L.send;L.send=()=>{}})()`);
  verif("téléphone muet, stick tenu : il est lâché", await attendre(tv, `BAGARRE.G.joueurs[0].d.pilote === "personne" && BAGARRE.G.joueurs[0].d.e.x === 0`, 2500)); verif("puis un robot prend le relais", await attendre(tv, `BAGARRE.G.joueurs[0].d.pilote === "robot"`, 4000)); await T[0].ev(`(()=>{const L=VILLERS_MANETTE.link;L.send=L.vrai})()`); verif("et rend la place dès le retour", await attendre(tv, `BAGARRE.G.joueurs[0].d.pilote === "joueur"`, 1500)); await T[0].toucher("touchEnd", []);
  await tv.ev(`${E}.F[0].pousses = 9; ${E}.reste = Math.min(${E}.reste, 90)`); // la prolongation est vérifiée dans sim.test.js
  verif("le match se termine et le podium arrive", await attendre(tv, `${V}.phase === "resultats"`, 15000)); await wait(2600); await shot(tv, "tele-podium.png");
  verif("chaque téléphone montre son rang", (await Promise.all(T.map((t) => attendre(t, `document.querySelector(".v-app .rang")`, 4000)))).every(Boolean)); await taille(T[0], 390, 844, true, 2); await wait(200); await shot(T[0], "tel-resultat.png");
  await clic(T[0], "#v-rejouer"); verif("rejouer : chacun garde son style", await attendre(tv, `BAGARRE.G.prep && BAGARRE.G.joueurs.map(j=>j.d.style).join() === "${st}"`, 5000));
  await Promise.all([0, 1, 2].map(async (i) => { await attendre(T[i], vue("prepa")); await clic(T[i], "#m-pret"); })); await wait(300); await tv.ev(`BAGARRE.G.prep.minuteur.arreter()`); T[3].fermer(); await wait(200); await tv.ev(`VILLERS_SALLE.hub.close(BAGARRE.G.joueurs[3].cle)`); verif("un téléphone part pendant la préparation : on ne l'attend pas", await attendre(tv, `${E}`, 3000));
  const err = [tv, ...T].flatMap((p) => p.erreurs); verif("aucune erreur JavaScript", err.length === 0, err[0] || "");
} catch (e) { rates++; console.log("ARRÊT", e.stack); }
console.log(nb - rates + "/" + nb + " vérifications, " + Math.round((Date.now() - t0) / 1000) + " s"); fermerTout(); srv.kill(); process.exit(rates ? 1 : 0);
