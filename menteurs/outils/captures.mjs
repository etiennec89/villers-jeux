// Captures de l'écran télé avec de faux joueurs, sans téléphone. Lance son propre serveur local.
// node menteurs/outils/captures.mjs <dossier> [joueurs=6] [largeur=1920] [hauteur=1080] [thème=tout] [identifiant d'entrée]
import { page, wait, fermerTout } from "../../boum/outils/chrome.mjs"; import { creerServeur } from "../../serveur/serveur.mjs"; import { mkdirSync } from "node:fs";
const [dir = ".", nb = "6", L = "1920", H = "1080", theme = "tout", entree = ""] = process.argv.slice(2), n = +nb, s = await creerServeur({ port: 0 });
mkdirSync(dir, { recursive: true }); const tv = await page("about:blank", { dir }), nom = (x) => `tv_${n}j_${L}_${x}.png`;
await tv.send("Emulation.setDeviceMetricsOverride", { width: +L, height: +H, deviceScaleFactor: 1, mobile: false });
await tv.send("Page.navigate", { url: `http://127.0.0.1:${s.port}/menteurs/` });
const attendre = async (x, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await tv.ev(x).catch(() => 0)) return true; await wait(80); } console.log("DÉLAI dépassé", x); return false; };
const phase = (p) => attendre(`window.MENTEURS && MENTEURS.P && MENTEURS.P.phase === "${p}"`);
await attendre(`!!window.VILLERS_SALLE`); await tv.ev(`VILLERS_MARIAGE.pret.then(() => VILLERS_MARIAGE.definir({})).then(() => 1)`); // jamais de valeurs privées dans une capture
 await tv.ev(`for (let i = 0; i < ${n}; i++) VILLERS_SALLE.ajouterBot(); VILLERS_SALLE.options.theme = "${theme}"; 1`); await wait(1200); await tv.shot(nom("0_salle"));
await tv.ev(`VILLERS_SALLE.lancer(); ${entree ? `MENTEURS.P.tours[0] = ${JSON.stringify(entree)};` : ""} 1`); await wait(2600); await tv.shot(nom("1_regles")); await tv.ev(`MENTEURS.passer()`); await wait(1200); await tv.shot(nom("2_annonce"));
await phase("ecrire"); await wait(900);
const T = ["Petit chapeau que l'on met aux œufs pour qu'ils restent chauds jusqu'au retour de la messe", "un gros nuage", "Dispute entre deux mouettes pour une seule frite", "Outil de cordonnier", "<b>Danse</b> des vendangeurs <img src=x onerror=alert(1)>", "Manie de compter les marches", "MARIN QUI NE SAIT PAS NAGER", "Vieille soupe", "Bruit d'une porte qui grince la nuit dans un grenier", "Tromper son voisin sur l'heure", "Fromage oublié", "Peur des pigeons en costume", "Sentier où l'on se perd volontiers", "Le chapeau du notaire", "Brouette à deux roues", "Rire quand il ne faut pas"];
await tv.ev(`${JSON.stringify(T.slice(0, n))}.forEach((t, i) => { if (i < ${n} - 1) MENTEURS.recevoir(MENTEURS.P.joueurs[i], { t: "ecrit", texte: t, garder: true }); }); 1`); await wait(500); await tv.shot(nom("3_ecrire"));
await tv.ev(`MENTEURS.recevoir(MENTEURS.P.joueurs.at(-1), { t: "ecrit", texte: ${JSON.stringify(T[n - 1])}, garder: true })`); await phase("voter"); await wait(2400); await tv.shot(nom("4_voter"));
// le premier mensonge attrape la moitié du groupe, les autres votes se dispersent, deux trouvent la vraie
await tv.ev(`{ const P = MENTEURS.P, de = (k) => P.options.findIndex((o) => o.auteurs.includes(P.joueurs[k])), v = P.options.findIndex((o) => o.genre === "vraie"); P.joueurs.forEach((c, i) => MENTEURS.recevoir(c, { t: "vote", i: i === 0 || i === 3 ? v : i % 2 ? de(0) : de(i - 1) })); } 1`);
await phase("reveler"); await wait(3300); await tv.shot(nom("5_rates")); await attendre(`!!document.querySelector(".projecteur:not(.revele) .prise")`); await wait(700); await tv.shot(nom("6_piege"));
await attendre(`document.querySelectorAll(".projecteur.revele .prise").length >= ${Math.floor((n - 1) / 2)}`); await wait(500); await tv.shot(nom("7_mensonge")); await attendre(`!!document.querySelector(".projecteur.vrai.revele")`); await wait(1700); await tv.shot(nom("8_vraie"));
await phase("applaudir"); await wait(900); await tv.ev(`{ const P = MENTEURS.P, l = MENTEURS.R.mensonges(P); P.joueurs.forEach((c, i) => { for (let k = 0; k < 4; k++) MENTEURS.recevoir(c, { t: "bravo", i: l[(i * k + k) % l.length].i }); }); } 1`); await wait(400); await tv.shot(nom("9_bravos"));
await tv.ev(`MENTEURS.passer()`); await wait(1300); await tv.shot(nom("a_prix")); await phase("scores"); await wait(1300); await tv.shot(nom("b_scores"));
await tv.ev(`while (!MENTEURS.R.dernier(MENTEURS.P)) MENTEURS.P.i++; MENTEURS.passer()`); await wait(2600); await tv.shot(nom("c_podium"));
console.log("exceptions :", tv.erreurs.length, " salle :", await tv.ev(`VILLERS_SALLE.phase`)); tv.fermer(); fermerTout(); await s.fermer(); process.exit(0);
