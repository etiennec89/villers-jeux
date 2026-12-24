/* La pêche au trémail — télé : options, séries, tapes datées à l'heure de la télé. Règles : regles.js. Image : scene.js. Déroulement : commun/plein-air/jeu.js. */
import { creerJeuAir, el } from "../commun/plein-air/jeu.js";
import { creerArbitre } from "../commun/horloge.js";
import { ESPECES } from "../commun/plein-air/especes.js";
import * as R from "./regles.js";
const $ = (id) => document.getElementById(id), OR = "#ffd23f", ROUGE = "#ffb0a0", VERT = "#a8ffce"; let tapes = [], L = [], pour = null, tour = null;
const mot = (E) => (E.phase === "releve" ? "TIRE !" : "TAPE !"), vue = (j, i, G) => ({ type: "filet", mot: G.etape === "regle" ? "PRÊT !" : mot(G.E), info: G.E.phase === "releve" ? "Tape le plus vite possible pour remonter ton filet" : "Tape quand un poisson touche ton filet. Laisse passer les croix rouges !", n: G.E.phase + G.E.m });
const K0 = creerJeuAir({
  jeu: "tremail", titre: "La pêche au trémail", accroche: "Marée basse à Villers : tape pile quand le poisson touche ton filet.", min: 1, max: 8, DT: R.DT, picto: "🐟", attente: "On tend les filets à marée basse…", boutonA: "PRÊT !", depart: "Les voilà !", fini: "La mer remonte !", podium: "Le retour de pêche",
  options: [{ id: "marees", nom: "Marées", valeurs: [{ v: 2, nom: "2 (1 min 30)" }, { v: 3, nom: "3 (2 min 30)" }, { v: 4, nom: "4 (3 min 30)" }], defaut: 3 }, { id: "robots", nom: "Pêcheurs robots", valeurs: [{ v: 0, nom: "Aucun" }, { v: 3, nom: "Jusqu'à 3" }, { v: 5, nom: "Jusqu'à 5" }, { v: 8, nom: "Jusqu'à 8" }], defaut: 3 }, { id: "niveau", nom: "Robots", valeurs: [{ v: 0, nom: "Gentils" }, { v: 1, nom: "Normaux" }, { v: 2, nom: "Costauds" }], defaut: 1 }],
  regle: () => ({ picto: "🐟", nom: "Tape pile au bon moment", texte: "Quand le cercle vert se referme et que le poisson touche ton filet, tape ! Un gros poisson demande plusieurs tapes.", geste: "Laisse passer tout ce qui porte une croix rouge : les bébés poissons, les crabes et le phoque, qui troue les filets. Enchaîne sans rater : tes points doublent, puis triplent." }),
  completer: (n, o) => Math.max(n, +o.robots), creer: (G, m) => { tapes = []; return R.creer(G.J.length, { marees: G.options.marees, niveau: G.options.niveau, graine: G.graine }, m); }, piloter: R.piloter, resultat: R.resultat, memo: R.memo, valeur: (E, i) => E.F[i].points, etat: (E, i) => E.F[i].points + " pts", chrono: (E) => (E.phase === "maree" ? (E.duree = E.fin, E.fin - E.t) : null),
  avancer(E, en) { const m = arbitre.maintenant(); R.avancer(E, en, tapes.splice(0).map((x) => ({ i: x.i, retard: (m - x.date) / 1000 }))); },
  message(j, i, m, G) { if (arbitre.message(j, m)) return true; if (m.t !== "tape") return false; if (G.etape === "regle") { m.t = "pret"; return false; } if (G.etape === "jeu" && tapes.length < 60) tapes.push({ i, date: arbitre.dater(j, m.d).date }); return true; },
  scene: () => import("./scene.js"), vue,
  evenement(e, K) {
    const j = K.G.J[e.i], moi = j && j.type !== "bot", dit = (t, c, g) => { if (moi) K.bulle(e.i, t, c, g); };
    switch (e.t) {
      case "maree": K.vues(); K.carton("Marée " + (e.m + 1), 1.1, "petit"); K.salle.son("vague"); break;
      case "double": K.carton("Le banc du soir : points doublés !", 2, "petit"); K.salle.son("bien", 7); break;
      case "pris": { const S = ESPECES[e.id]; if (moi) { K.son("point", Math.min(12, e.serie), 20); K.tel(e.i, e.note === "parfait" ? [20, 20, 40] : 25); } dit((e.note === "parfait" ? "Parfait ! " : e.note === "bien" ? "Bien ! " : "") + "+" + e.gagne, e.note === "parfait" ? OR : VERT, R.tapesPour(e.id) > 1); if (e.id === "raie") K.salle.annonce(j.nom + " a pris " + S.un + " !"); if (e.monte && moi) K.salle.son("bien"); break; }
      case "bloque": K.tel(e.i, 40); if (moi) K.son("clic"); dit("Un gros ! Encore " + e.reste, OR, true); break; case "tient": K.tel(e.i, 30); if (moi) K.son("clic", 4, 20); break; case "file": dit("Il s'échappe !", ROUGE); K.tel(e.i, 90); if (moi) K.son("rate"); break;
      case "passe": dit("Raté", "#ffffff"); break; case "vide": dit("Dans le vide", "#ffffff"); if (moi) K.son("tic", -12); break; case "evite": dit("Bien vu", "#bfeaff"); break;
      case "piege": K.tel(e.i, [90, 40, 90]); if (moi) K.son("rate", e.id === "phoque" ? -5 : 0); dit(e.id === "phoque" ? "Filet troué !" : e.id === "crabe" ? "Aïe, un crabe !" : "Trop petit !", ROUGE, true); break; case "troue": dit("On répare…", "#ffffff"); break;
      case "releve": K.vues(); K.carton("La relève : tape vite !", 1.8, "petit"); K.salle.son("lancer"); break; case "tire": if (moi) K.son("tic", -5, 90); break; case "haut": K.tel(e.i, [40, 40, 90]); if (moi || e.place === 1) K.son("bien", e.place === 1 ? 4 : 0); K.bulle(e.i, (e.place === 1 ? "Premier ! " : "") + "+" + e.gagne, OR, true); break;
      case "bilan": if (e.m < K.G.E.marees) { const F = K.G.E.F, b = F.reduce((x, f) => (f.points > x.points ? f : x)); K.salle.annonce(K.G.J[b.i].nom + " mène avec " + b.points + " points"); } break;
    }
  },
  affichage(E, dt, K) {
    if (pour !== E || tour !== K.scene) monter(E, K); const s = K.scene;
    L.forEach((l, i) => { const f = E.F[i], x = R.multiplie(f.serie), c = E.phase === "releve" ? (f.haut ? "" : "tape") : f.lutte ? "tape" : f.trou > 0 ? "trou" : x > 1 ? "x" + x : "", t = E.phase === "releve" ? (f.haut ? "" : "Tire !") : f.lutte ? "Encore " + f.lutte.reste : f.trou > 0 ? "Filet troué" : x > 1 ? "Points ×" + x : f.serie > 1 ? "Série " + f.serie : ""; if (l.t !== t) { l.t = t; l.e.textContent = t; } if (l.c !== c) { l.c = c; l.e.className = "serie " + c; } l.e.style.left = l.x + "px"; l.e.style.top = l.y + "px"; });
  }
});
const arbitre = creerArbitre(K0.salle);
/* les portraits du bas s'alignent sous le filet de chacun */
function monter(E, K) { pour = E; tour = K.scene; const n = K.G.J.length, s = K.scene, g = s.point(0, -0.5, 0, 1.4).x; $("puces").style.left = Math.max(8, g) + "px"; $("puces").style.right = Math.max(8, innerWidth - s.point(n - 1, 0.5, 0, 1.4).x) + "px"; L = K.G.J.map((_, i) => { const p = s.point(i, 0, 2.05); return { e: el("div", { class: "serie" }), x: p.x, y: p.y, t: "", c: null }; }); $("plus").className = n > 5 ? "serre" : ""; $("plus").replaceChildren(...L.map((l) => l.e)); }
