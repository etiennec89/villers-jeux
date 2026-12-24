/* Le tennis de la rue des Tennis — télé : options, tableau d'affichage, téléphones. Règles : regles.js. Image : scene.js. Déroulement : commun/plein-air/jeu.js. */
import { creerJeuAir, el, portrait } from "../commun/plein-air/jeu.js";
import * as R from "./regles.js";
const $ = (id) => document.getElementById(id), Q3 = ["", "Ouf !", "Bien !", "Parfait !"], OR = "#ffd23f", ROUGE = "#ffb0a0";
const noms = (G, l) => l.map((i) => G.J[i].nom).join(" et "), vue = (j, i, G) => { const E = G.E, f = E.F[i], s = E.phase !== "echange" && E.serveur === i; return { type: "stick", a: s ? "Servir" : "Frapper", b: "Lob", camp: f.eq < 0 ? undefined : f.eq ? "#c23c20" : "#15649b", info: f.eq < 0 ? "Tu joues bientôt : repose tes bras !" : s ? "À toi de servir : appuie, puis appuie encore quand la balle est tout en haut" : (f.eq ? "Tu joues en haut" : "Tu joues en bas") + ". Vise avec le stick, frappe quand l'anneau se referme" }; };
const K = creerJeuAir({
  jeu: "tennis", titre: "Le tennis de la rue des Tennis", accroche: "Une raquette, un goéland pour arbitre, et le bon moment pour frapper.", min: 1, max: 8, DT: R.DT, picto: "🎾", attente: "On passe le filet sur les lignes…", boutonA: "Frapper", depart: "Jouez !", fini: "Jeu, set et match !", podium: "Le podium du court", puces: false, musique: 0,
  options: [{ id: "jeux", nom: "Match", valeurs: [{ v: 2, nom: "Court" }, { v: 3, nom: "Normal" }, { v: 5, nom: "Long" }], defaut: 3 }, { id: "aide", nom: "Déplacements", valeurs: [{ v: "auto", nom: "Aidés" }, { v: "libre", nom: "Au stick" }], defaut: "auto" }, { id: "niveau", nom: "Robots", valeurs: [{ v: 0, nom: "Gentils" }, { v: 1, nom: "Normaux" }, { v: 2, nom: "Costauds" }], defaut: 1 }],
  regle: (G) => ({ picto: "🎾", nom: G.E.roi ? "Le roi du court" : G.E.double ? "Un double !" : "Un simple !", texte: G.E.roi ? "Les gagnants restent sur le court, les perdants laissent la place. Chaque jeu gagné vaut un point." : "Premier à " + G.E.jeux + " jeux. À 40 partout, une balle décide.", geste: "« Frapper » quand l'anneau se referme sur la balle. Le stick vise. « Lob » : par-dessus, ou tout doux près du filet." }),
  completer: R.completer, creer: (G, memo) => R.creer(G.J.length, { jeux: G.options.jeux, niveau: G.options.niveau, aide: G.options.aide !== "libre", graine: G.graine }, memo), avancer: R.avancer, piloter: R.piloter, resultat: R.resultat, memo: R.memo, valeur: (E, i) => (E.roi ? E.F[i].gagnes : E.F[i].eq >= 0 ? E.manche[E.F[i].eq] : 0),
  scene: () => import("./scene.js"), vue,
  evenement(e, K) {
    const G = K.G, E = G.E, tele = (l) => K.vues && l.forEach((i) => K.vues(G.J[i]));
    switch (e.t) {
      case "jeu": tableau(); G.J.forEach((j) => K.vues(j)); if (E.numJeu) K.carton("Au service : " + G.J[e.serveur].nom, 1.5, "petit"); break;
      case "service": tele([e.i]); K.tel(e.i, [30, 40, 30]); message(G.J[e.i].nom + (e.second ? " : seconde balle" : " au service")); break;
      case "lance": K.son("tic", 4); break;
      case "arrive": K.tel(e.i, 12); break;
      case "frappe": K.son(e.genre === "smash" ? "tac" : "clic", e.q === 3 ? -2 : -7, 40); K.tel(e.i, e.q === 3 ? 45 : 20); if (e.genre === "smash" || e.q === 3 || (e.q === 1 && G.J[e.i].type !== "bot")) K.bulle(e.i, e.genre === "smash" ? "Smash !" : Q3[e.q], e.q === 1 ? "#fff" : OR); if (e.genre === "service") K.vues(G.J[e.i]); break;
      case "vent": K.son("rate", 6); K.bulle(e.i, "Trop tôt !", ROUGE); K.tel(e.i, 70); break; case "loin": K.bulle(e.i, "Trop loin !", ROUGE); K.tel(e.i, 70); break;
      case "rebond": K.son("tic", -8, 30); if (e.dehors) K.bulle(K.scene.point(e.x, 0.4, e.z), "Dehors !", ROUGE, true); break;
      case "filet": K.bulle(K.scene.point(e.x, 1.3, 0), "Filet !", ROUGE, true); break;
      case "faute": K.son("rate"); message("Faute ! Seconde balle"); break;
      case "point": K.son("point", 3); if (e.cause === "ace") K.carton("Ace !", 1.1, "petit"); else if (e.cause === "double faute") K.carton("Double faute", 1.1, "petit"); else if (e.echange > 9) K.carton("Quel échange ! " + e.echange + " coups", 1.4, "petit"); e.qui.forEach((i) => K.tel(i, [25, 30, 25])); tableau(); message("Point pour " + noms(G, e.qui)); break;
      case "score": if (e.decisif) K.carton("Balle décisive !", 1.4, "petit"); break;
      case "gagne": K.salle.son("bien", 3); K.carton(e.fin && !E.roi ? "Match pour " + noms(G, e.qui) + " !" : "Jeu pour " + noms(G, e.qui) + " !", 2.4, "petit"); tableau(); break;
      case "rotation": G.J.forEach((j) => K.vues(j)); K.salle.annonce(noms(G, e.entrent) + " entrent sur le court"); break;
    }
  },
  affichage(E) { if (!$("plus").children.length) tableau(); }
});
function message(t) { const m = $("plus").querySelector(".mot"); if (m) m.textContent = t; }
function tableau() {
  const G = K.G, E = G.E, z = $("plus"), decide = E.score[0] === 3 && E.score[1] === 3, fini = E.score.some((s) => s >= 4), ancien = z.querySelector(".mot");
  z.replaceChildren(el("div", { class: "tableau" }, [1, 0].map((e) => el("div", { class: "camp c" + e + (E.equipeService === e ? " sert" : "") }, el("span", { class: "tetes" }, E.eq[e].map((i) => portrait(G.J[i]))), el("span", { class: "noms" }, noms(G, E.eq[e])), el("span", { class: "jeux" }, E.roi ? "" : String(E.manche[e])), el("span", { class: "pts" }, fini ? (E.score[e] >= 4 ? "Jeu" : "") : decide ? "40" : R.POINTS[Math.min(3, E.score[e])])))),
    el("div", { class: "mot", role: "status" }, ancien ? ancien.textContent : ""), E.roi ? el("div", { class: "roi" }, el("b", null, "Jeu " + Math.min(E.total, E.numJeu + 1) + " sur " + E.total), ...E.F.map((f) => f).sort((a, b) => b.gagnes - a.gagnes).map((f) => el("span", { class: f.eq < 0 ? "banc" : "" }, portrait(G.J[f.i]), String(f.gagnes)))) : "");
}
