// Le bouton « maison » n'est que sur les deux premiers téléphones arrivés (commun/salon.js), avec de vrais navigateurs, sans Internet (environ 40 s).
// node accueil/maison.mjs [dossier des captures]
import { page, wait, fermerTout } from "../boum/outils/chrome.mjs"; import { creerServeur } from "../serveur/serveur.mjs";
const dir = process.argv[2] || ".", s = await creerServeur({ port: 8883, journal: null }), base = `http://127.0.0.1:${s.port}/`; let echecs = 0;
const verif = (nom, ok) => { console.log((ok ? "  ok  " : "  ÉCHEC ") + nom); if (!ok) echecs++; };
const attendre = async (p, x, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.ev(x)) return true; } catch { /* page en cours de changement */ } await wait(150); } return false; };
const garde = setTimeout(() => { console.log("trop long : arrêt"); fermerTout(); process.exit(1); }, 100000);
const ici = (d) => `location.pathname === "/${d}" && document.readyState === "complete"`, voit = `(() => { const b = document.getElementById("vs-maison"); return !!b && !b.hidden && b.getBoundingClientRect().width > 20; })()`, choisir = (t) => `[...document.querySelectorAll("#vs-voile button")].find((b) => b.textContent.includes("${t}")).click()`;
try {
  const [tv, a, b, c] = await Promise.all([page("about:blank", { dir, nom: "TV" }), ...["A", "B", "C"].map((nom) => page("about:blank", { dir, mobile: true, nom }))]), tels = [a, b, c];
  await tv.send("Page.navigate", { url: base + "?salle=MAIS&sobre" }); await attendre(tv, ici(""));
  for (const t of tels) { await t.send("Page.navigate", { url: base + "manette.html?r=MAIS" }); await attendre(t, `document.getElementById("etat").classList.contains("ok")`); } // l'un après l'autre : A, B puis C
  const etat = async () => (await Promise.all(tels.map((t) => t.ev(voit)))).map((v) => (v ? 1 : 0)).join("");
  for (const jeu of ["quiz", "kart"]) {
    await tv.ev(`setTimeout(() => VillersSalon.aller("${jeu}"), 20)`); await attendre(tv, ici(jeu + "/")); await Promise.all(tels.map((t) => attendre(t, ici(jeu + "/manette.html")))); await attendre(a, voit); await attendre(b, voit); await wait(4500); // une annonce de plus
    const e = await etat(); verif(`${jeu} : A et B ont le bouton, pas C (${e})`, e === "110"); if (process.argv[2]) { await a.shot(`maison-${jeu}-A.png`); await c.shot(`maison-${jeu}-C.png`); }
  }
  await c.ev(`(() => { const s = VillersSalon.manette("menu", "MAIS"); setTimeout(() => s.telecommande("accueil", "menu"), 900); })()`); await wait(2200); verif("la télé ignore la demande du troisième", await tv.ev(ici("kart/")));
  await b.send("Page.navigate", { url: base + "kart/manette.html?r=MAIS" }); await attendre(b, ici("kart/manette.html")); verif("B recharge sa page et garde son bouton", await attendre(b, voit)); verif("C ne l'a toujours pas", !(await c.ev(voit)));
  // A s'en va longtemps : la télé avance son horloge, B et C restent présents
  await a.send("Page.navigate", { url: "about:blank" }); await tv.ev(`(() => { const D = Date.now, t0 = D(); Date.now = () => D() + 130000; })()`); await Promise.all([b, c].map((t) => t.ev(`document.dispatchEvent(new Event("visibilitychange"))`)));
  verif("A parti depuis plus de deux minutes : C prend le relais", await attendre(c, voit)); verif("B garde le sien", await b.ev(voit));
  await a.send("Page.navigate", { url: base + "kart/manette.html?r=MAIS" }); verif("A revient : son bouton aussi", await attendre(a, voit)); verif("et C le rend", await attendre(c, `!(${voit})`));
  await b.ev(`document.getElementById("vs-maison").click()`); await b.ev(choisir("Menu des jeux")); verif("B ramène la télé au menu", await attendre(tv, ici("")));
  verif("aucune erreur", [tv, ...tels].every((p) => !p.erreurs.length));
} finally { clearTimeout(garde); fermerTout(); }
console.log(echecs ? `MAISON ÉCHEC (${echecs})` : "MAISON OK"); process.exit(echecs ? 1 : 0);
