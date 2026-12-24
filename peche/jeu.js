/* La pêche en Hobie Cat — télé : options, bancs, jauges de tension. Règles : regles.js. Image : scene.js. Déroulement : commun/plein-air/jeu.js. */
import { creerJeuAir, el } from "../commun/plein-air/jeu.js";
import { ESPECES, kilos } from "../commun/plein-air/especes.js";
import * as R from "./regles.js";
const $ = (id) => document.getElementById(id), OR = "#ffd23f", ROUGE = "#ffb0a0", VERT = "#a8ffce"; let L = [], noms = new Map(), haut = null, pour = null;
const vue = () => ({ type: "stick", a: "Ligne", b: "Élan", info: "Va sur un banc et appuie sur Ligne. Ça vibre ? Ligne ! Puis tiens et lâche pour rester dans le vert" });
creerJeuAir({
  jeu: "peche", titre: "La pêche en Hobie Cat", accroche: "Chacun son catamaran, chacun sa canne : qui ramène le plus lourd ?", min: 1, max: 8, DT: R.DT, picto: "🎣", attente: "On met les Hobie Cat à l'eau…", boutonA: "Ligne", depart: "À la pêche !", fini: "On rentre au port !", podium: "La pesée du jour",
  options: [{ id: "duree", nom: "Durée", valeurs: [{ v: 120, nom: "2 min" }, { v: 180, nom: "3 min" }, { v: 300, nom: "5 min" }], defaut: 180 }, { id: "robots", nom: "Pêcheurs robots", valeurs: [{ v: 0, nom: "Aucun" }, { v: 3, nom: "Jusqu'à 3" }, { v: 5, nom: "Jusqu'à 5" }, { v: 8, nom: "Jusqu'à 8" }], defaut: 3 }, { id: "niveau", nom: "Robots", valeurs: [{ v: 0, nom: "Gentils" }, { v: 1, nom: "Normaux" }, { v: 2, nom: "Costauds" }], defaut: 1 }],
  regle: () => ({ picto: "🎣", nom: "Le plus lourd panier gagne", texte: "Va sur un banc de poissons et lance ta ligne. Dès que ton téléphone vibre, ferre !", geste: "Ensuite, tiens pour mouliner et lâche pour donner du mou : garde l'aiguille dans le vert. Tire le stick du côté opposé au poisson, il fatigue plus vite." }),
  completer: (n, o) => Math.max(n, +o.robots), creer: (G, m) => R.creer(G.J.length, { duree: G.options.duree, niveau: G.options.niveau, graine: G.graine }, m), avancer: R.avancer, piloter: R.piloter, resultat: R.resultat, memo: R.memo, valeur: (E, i) => E.F[i].kg, etat: (E, i) => kilos(E.F[i].kg), chrono: (E) => E.duree - E.t,
  scene: () => import("./scene.js"), vue,
  evenement(e, K) {
    const j = K.G.J[e.i], moi = j && j.type !== "bot", dit = (t, c, g) => { if (moi) K.bulle(e.i, t, c, g); };
    switch (e.t) {
      case "lance": if (moi) K.son("lancer", 7); break; case "vide": dit("Pas de poisson ici", "#ffffff"); K.tel(e.i, 20); break; case "tot": dit("Trop tôt !", ROUGE); K.tel(e.i, 90); if (moi) K.son("rate"); break; case "plus": dit("Le banc est parti", "#ffffff"); break;
      case "touche": K.tel(e.i, [60, 30, 60, 30, 60]); if (moi) K.son("tac", -7, 30); break; case "file": dit("Trop tard, il file !", ROUGE); if (moi) K.son("rate"); break;
      case "ferre": K.tel(e.i, 40); if (moi) K.son("vague", 4); dit(e.gros ? "Oh, un gros !" : e.parfait ? "Bien ferré !" : "Ferré !", e.gros ? OR : VERT, e.gros); break;
      case "casse": dit("La ligne casse !", ROUGE, true); K.tel(e.i, [120, 40, 120]); if (moi) K.son("rate", -5); break; case "decroche": dit("Décroché !", ROUGE, true); K.tel(e.i, 120); if (moi) K.son("rate"); break; case "lache": dit("Relâché", "#ffffff"); break;
      case "prise": { const S = ESPECES[e.id]; K.tel(e.i, [40, 40, 90]); K.bulle(e.i, S.objet ? (e.id === "coffre" ? "Un coffre au trésor ! " : "Une vieille botte… ") + kilos(e.kg) : S.nom + " · " + kilos(e.kg), e.record ? OR : VERT, moi || e.kg > 4); if (moi || e.record) K.son(e.kg > 2.5 ? "bien" : "point", e.record ? 4 : 0); if (e.record) { K.salle.annonce("Record du jour : " + S.un + " de " + kilos(e.kg) + ", par " + j.nom); } break; }
      case "or": K.carton("Un banc de gros bars !", 2.2, "petit"); K.salle.son("bien", 7); break; case "choc": K.tel(e.i, 30); K.tel(e.vers, 30); if (moi || K.G.J[e.vers].type !== "bot") K.son("clic", -9); break; case "elan": if (moi) K.son("vague", 7); break;
    }
  },
  affichage(E, dt, K) {
    if (pour !== E) monter(E, K); const s = K.scene;
    for (const b of E.bancs) { let q = noms.get(b.n); if (!q) { const S = ESPECES[b.id]; q = el("div", { class: "banc" + (b.or ? " or" : "") }, b.or ? "Gros bars !" : S.nom); noms.set(b.n, q); $("plus").append(q); } const p = s.point(b.x, 0, b.z - b.r - 0.2); q.style.transform = "translate(" + p.x + "px," + p.y + "px) translate(-50%,-60%)"; q.style.opacity = b.vie - b.age < 4 || b.nb < 1 ? 0.45 : E.F.some((f) => Math.hypot(f.x - b.x, f.z - b.z + 1) < b.r + 1.5) ? 0.4 : 1; }
    for (const [n, q] of noms) if (!E.bancs.some((b) => b.n === n)) { q.remove(); noms.delete(n); }
    L.forEach((l, i) => {
      const f = E.F[i], lutte = f.etat === "combat", touche = f.etat === "touche"; l.e.hidden = !(lutte || touche || (f.etat === "attend" && l.moi)); if (l.e.hidden) return; const p = s.point(f.x, 4.4, f.z); l.e.style.transform = "translate(" + p.x + "px," + p.y + "px) translate(-50%,-100%)"; const c = "ligne " + (lutte ? "lutte" : touche ? "touche" : "attend") + (l.moi ? "" : " robot") + (lutte && !f.bon ? (f.tension > 0.6 ? " fort" : " mou") : ""); if (l.e.className !== c) l.e.className = c;
      const mot = touche ? "Ferre !" : !lutte ? "…" : f.tension >= R.VERT[1] ? "Lâche !" : f.tension <= R.VERT[0] ? "Tiens !" : f.sens > 0 ? "◀ tire" : "tire ▶"; if (l.mot.textContent !== mot) l.mot.textContent = mot; if (lutte) { l.e.style.setProperty("--t", f.tension); l.e.style.setProperty("--p", Math.min(1, f.pris)); }
    });
    const r = E.record, txt = r ? "Plus belle prise : " + ESPECES[r.id].nom.toLowerCase() + " de " + kilos(r.kg) + ", " + K.G.J[r.i].nom : "Première prise attendue…"; if (haut.textContent !== txt) haut.textContent = txt;
  }
});
/* une jauge par pêcheur : complète pour un joueur, réduite pour un robot */
function monter(E, K) { pour = E; noms = new Map(); haut = el("div", { class: "record" }); L = K.G.J.map((j) => { const mot = el("span", { class: "mot" }), e = el("div", { hidden: true, style: { "--c": j.couleur } }, mot, el("div", { class: "tension" }, el("i", { class: "vert" }), el("i", { class: "aiguille" })), el("div", { class: "pris" }, el("i"))); return { e, mot, moi: j.type !== "bot" }; }); $("plus").style.setProperty("--v0", R.VERT[0] * 100 + "%"); $("plus").style.setProperty("--v1", (1 - R.VERT[1]) * 100 + "%"); $("plus").replaceChildren(haut, ...L.map((l) => l.e)); }
