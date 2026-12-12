// Test multi-téléphones : une télé et N téléphones (6 par défaut, un Chrome sans interface chacun) qui rejoignent EN MÊME TEMPS.
// node outils/e2e-multi.mjs <url de base> <dossier des captures> [N]
// Vérifie : tous finissent en connexion « direct », aucun message de menu perdu (choix, changements de personnage, « go »),
// puis mesure l'aller-retour (médiane, p95) et les pertes pendant une manche où tout le monde pousse le stick.
import { page, wait, fermerTout } from "./chrome.mjs";
const base = process.argv[2] || "http://127.0.0.1:8765/boum/", dir = process.argv[3] || ".", N = +(process.argv[4] || 6), salle = "M" + Math.random().toString(36).slice(2, 5).toUpperCase();
const echecs = [];
const verif = (nom, ok, detail = "") => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom + (detail ? " : " + detail : "")); if (!ok) echecs.push(nom); };
const attendre = async (p, expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.ev(expr).catch(() => false)) return Date.now() - t0; await wait(100); } return false; };

const tv = await page(base + "index.html?salle=" + salle, { dir });
await wait(2500);
// les N téléphones s'ouvrent et choisissent leur personnage au même instant
const tels = await Promise.all(Array.from({ length: N }, (_, i) => page(base + "manette.html?r=" + salle, { mobile: true, dir, nom: "TEL" + (i + 1), dsf: 1 })));
const t0 = Date.now();
await Promise.all(tels.map(async (t, i) => { await attendre(t, `document.querySelectorAll(".perso").length > 10`, 40000); await t.ev(`document.querySelectorAll(".perso")[${i}].click()`); }));
const tousInscrits = await attendre(tv, `VB.J.length === ${N}`, 30000);
verif(N + " joueurs inscrits sur la télé", tousInscrits !== false, tousInscrits === false ? "seulement " + await tv.ev(`VB.J.length`) : (Date.now() - t0) + " ms depuis l'ouverture");
const tousDirects = await attendre(tv, `VB.J.length === ${N} && VB.J.every(j => j.lien === "direct")`, 45000);
verif("tous en connexion directe", tousDirects !== false, tousDirects === false ? await tv.ev(`JSON.stringify(VB.J.map(j=>j.nom+":"+j.lien))`) : (Date.now() - t0) + " ms depuis l'ouverture");
const pids = await Promise.all(tels.map((t) => t.ev(`VBM.pid`)));
const numeros = JSON.parse(await tv.ev(`JSON.stringify(${JSON.stringify(pids)}.map(p => VB.J.find(j => j.pid === p).numero))`));
verif("numéros distincts", new Set(numeros).size === N, numeros.join(","));
const telsOk = await Promise.all(tels.map(async (t, i) => (await attendre(t, `VBM.S.moi && VBM.S.moi.numero === ${numeros[i]} && document.body.innerText.includes("Salle")`, 10000)) !== false));
verif("chaque manette a reçu son numéro", telsOk.every(Boolean), telsOk.join(","));
verif("chaque manette en « direct »", (await Promise.all(tels.map((t) => t.ev(`VBM.link.direct()`)))).every(Boolean));

// stress des messages de menu : 4 changements de nom en rafale par téléphone, tous en même temps, puis un choix final de personnage
// (canal fiable : aucun message ne doit se perdre, la place et le numéro doivent rester les mêmes)
console.log("rafale de messages de menu");
await Promise.all(tels.map(async (t, i) => {
  for (let k = 0; k < 4; k++) { await t.ev(`VBM.link.send({t:"quitter"}, true), VBM.link.send({t:"join", char:null, nom:"Invité${i}-${k}"}, true), 0`); await wait(30); }
}));
const noms = await attendre(tv, `VB.J.length === ${N} && ${JSON.stringify(pids)}.every((p, i) => VB.J.find(j => j.pid === p).nom === "Invité" + i + "-3")`, 15000);
verif("télé : le dernier message de chaque téléphone est arrivé", noms !== false, await tv.ev(`JSON.stringify(VB.J.map(j=>j.nom))`));
const nomsTel = await Promise.all(tels.map(async (t, i) => (await attendre(t, `VBM.S.moi && VBM.S.moi.nom === "Invité${i}-3"`, 8000)) !== false));
verif("manettes : la réponse de la télé est arrivée à chacune", nomsTel.every(Boolean), nomsTel.join(","));
const CH = ["amance", "anais", "anatole", "lucie", "cyprien", "guillaume"];
await Promise.all(tels.map((t, i) => t.ev(`VBM.link.send({t:"join", char:${JSON.stringify(CH[i % 6])}}, true), 0`)));
const finOk = await attendre(tv, `VB.J.length === ${N} && ${JSON.stringify(pids)}.every((p, i) => VB.J.find(j => j.pid === p).char === ${JSON.stringify(CH)}[i % 6])`, 15000);
verif("choix final de chaque personnage reçu, aucune place dupliquée", finOk !== false, await tv.ev(`JSON.stringify(VB.J.map(j=>j.numero+":"+j.char))`));
const nums2 = JSON.parse(await tv.ev(`JSON.stringify(${JSON.stringify(pids)}.map(p => VB.J.find(j => j.pid === p).numero))`));
verif("les numéros n'ont pas changé", nums2.join() === numeros.join(), nums2.join());
const coherent = await Promise.all(tels.map(async (t, i) => (await attendre(t, `VBM.S.moi && VBM.S.moi.char === ${JSON.stringify(CH[i % 6])}`, 8000)) !== false));
verif("chaque manette connaît son personnage actuel", coherent.every(Boolean), coherent.join(","));
await tels[0].shot("multi_tel1_attente.png");

// la manette du chef lance la partie (message fiable « go »)
const chefPid = await tv.ev(`VB.J.find(j => j.connecte).pid`), chefIdx = pids.indexOf(chefPid);
await tels[chefIdx].ev(`(()=>{ const b=[...document.querySelectorAll("button")].find(x=>/PARTI/.test(x.innerText)); b && b.click(); })()`);
const part = await attendre(tv, `VB.S.phase === "jeu"`, 15000);
verif("« C'est parti » du chef reçu par la télé", part !== false);
await attendre(tv, `VB.S.etat && VB.S.etat.phase === "jeu"`, 40000);
const pads = await Promise.all(tels.map((t) => attendre(t, `!document.querySelector("#pad").hidden`, 10000)));
verif("toutes les manettes de jeu s'affichent", pads.every((x) => x !== false));

// tout le monde pousse le stick pendant 8 s
console.log("8 s de jeu, tout le monde bouge");
await Promise.all(tels.map((t) => t.toucher("touchStart", [{ x: 200, y: 200 }])));
let k = 0; const fin = Date.now() + 8000;
while (Date.now() < fin) { const x = k++ % 2 ? 140 : 262; await Promise.all(tels.map((t) => t.toucher("touchMove", [{ x, y: 200 }]))); await wait(600); }
await Promise.all(tels.map((t) => t.toucher("touchEnd", [])));
const bilan = JSON.parse(await tv.ev(`JSON.stringify(VB.J.map(j => { const i = VBHub.info(j.pid) || {}; const s = j.stats || {recus:0, perdus:0}; return { n: j.numero, lien: i.lien, chemin: i.cand, med: i.med, p95: i.p95, pertePing: i.perte, recus: s.recus, perdus: s.perdus }; }))`));
console.log("  n°  lien    chemin  A/R méd  A/R p95  ping perdus  entrées reçues/perdues");
for (const b of bilan) console.log(`  ${String(b.n).padEnd(3)} ${String(b.lien).padEnd(7)} ${String(b.chemin).padEnd(7)} ${String(b.med).padStart(6)} ms ${String(b.p95).padStart(6)} ms ${(100 * b.pertePing).toFixed(0).padStart(8)} %    ${b.recus} / ${b.perdus}`);
verif("tous encore en direct après la manche", bilan.every((b) => b.lien === "direct"));
verif("toutes les entrées ont été reçues", bilan.every((b) => b.recus > 20));
await tv.shot("multi_tv.png");
console.log(echecs.length ? "MULTI ÉCHEC : " + echecs.join(" ; ") : "MULTI OK");
fermerTout(); process.exit(echecs.length ? 1 : 0);
