/* La régate de Villers — télé : options, affichages de chaque barreur, plan. Règles : regles.js. Image : scene.js. Déroulement : commun/plein-air/jeu.js. */
import { creerJeuAir, el, portrait } from "../commun/plein-air/jeu.js";
import { cases } from "../commun/plein-air/vue.js";
import * as R from "./regles.js";
const $ = (id) => document.getElementById(id), OR = "#ffd23f", ROUGE = "#ffb0a0"; let P = [], plan = null, pour = null;
const vue = (j, i, G) => { const f = G.E.F[i]; return { type: "stick", a: "Turbo", b: "Seau", info: f.fin != null ? "Arrivé ! Regarde les autres finir" : "Tourne avec le stick. Turbo quand ta jauge est pleine, Seau d'eau quand un copain est tout près" }; };
creerJeuAir({
  jeu: "regate", titre: "La régate de Villers", accroche: "Hissez les voiles : trois tours de bouées devant la digue.", min: 1, max: 8, DT: R.DT, picto: "⛵", attente: "On hisse les voiles…", boutonA: "Turbo", depart: "Larguez !", fini: "Tous au port !", podium: "Le podium de la régate", puces: false,
  options: [{ id: "parcours", nom: "Parcours", valeurs: Object.entries(R.PARCOURS).map(([v, p]) => ({ v, nom: p.nom })), defaut: "baie" }, { id: "tours", nom: "Tours", valeurs: [2, 3, 4], defaut: 3 }, { id: "robots", nom: "Bateaux robots", valeurs: [{ v: 0, nom: "Aucun" }, { v: 4, nom: "Jusqu'à 4" }, { v: 6, nom: "Jusqu'à 6" }, { v: 8, nom: "Jusqu'à 8" }], defaut: 6 }, { id: "niveau", nom: "Robots", valeurs: [{ v: 0, nom: "Gentils" }, { v: 1, nom: "Normaux" }, { v: 2, nom: "Costauds" }], defaut: 1 }],
  regle: (G) => ({ picto: "⛵", nom: R.PARCOURS[G.E.parcours].nom, texte: G.E.tours + " tours. Suis les flèches sur l'eau et passe chaque bouée à l'extérieur, du côté de la flèche jaune.", geste: "Face au vent, on se traîne ; vent de côté, on file ! Les taches sombres sont des risées : elles poussent et remplissent le turbo." }),
  completer: (n, o) => Math.max(n, +o.robots), creer: (G, m) => R.creer(G.J.length, { parcours: G.options.parcours, tours: G.options.tours, niveau: G.options.niveau, graine: G.graine, humains: G.J.map((j, i) => (j.type === "bot" ? -1 : i)).filter((i) => i >= 0) }, m), avancer: R.avancer, piloter: R.piloter, resultat: R.resultat, memo: R.memo, valeur: (E, i) => 9 - E.F[i].rang,
  scene: () => import("./scene.js"), vue,
  evenement(e, K) {
    const j = K.G.J[e.i], moi = P.some((p) => p.i === e.i), son = (n, h, g) => { if (moi) K.son(n, h, g); };
    switch (e.t) {
      case "bouee": son("point", e.serre ? 5 : 0); K.tel(e.i, 25); if (e.serre) K.bulle(e.i, "Au plus près !", OR); break;
      case "tour": son("bien"); K.tel(e.i, 40); K.bulle(e.i, e.dernier ? "Dernier tour !" : "Tour " + e.tour, OR, true); break;
      case "arrive": K.salle.son("bien", e.place === 1 ? 4 : 0); K.tel(e.i, [40, 40, 90]); K.bulle(e.i, e.place === 1 ? "Premier !" : e.place + "e !", OR, true); K.vues(j); if (e.place === 1) K.salle.annonce(j.nom + " passe la ligne en tête !"); break;
      case "boost": son("lancer"); K.tel(e.i, 60); break; case "vide": if (moi) K.bulle(e.i, "Jauge trop basse", "#ffffff"); break;
      case "seau": if (moi || P.some((p) => p.i === e.vers)) K.son("vague", 0, 400); K.bulle(e.i, "Plouf !", "#bfeaff"); K.bulle(e.vers, P.length > 4 ? "Trempé !" : "Trempé par " + j.nom + " !", "#bfeaff"); K.tel(e.vers, [70, 40, 70]); break; case "corne": son("tic", -12); break;
      case "choc": K.tel(e.i, 30); K.tel(e.vers, 30); son("clic", -9); break; case "cogne": son("rate"); K.tel(e.i, 110); break; case "meduse": son("rate", 5); K.bulle(e.i, "Méduse !", "#ffc0de"); K.tel(e.i, [50, 30, 50]); break;
      case "bord": K.bulle(e.i, "Demi-tour !", ROUGE); break;
    }
  },
  affichage(E, dt, K) {
    if (pour !== E) monter(E, K); const n = K.G.J.length;
    for (const p of P) {
      const f = E.F[p.i], m = E.M[f.idx], o = m.ligne ? 16 : 6, a = Math.atan2(m.z + m.oz * o - f.z, m.x + m.ox * o - f.x) - f.cap; p.dire(p.rang, f.rang === 1 ? "1er" : f.rang + "e"); p.dire(p.tour, f.fin != null ? R.temps(f.fin) : "Tour " + Math.min(E.tours, Math.max(1, f.tour + 1)) + "/" + E.tours);
      p.jauge.style.setProperty("--j", f.boost > 0 ? f.boost / 2.5 : f.jauge); p.jauge.classList.toggle("pleine", f.jauge > 0.98); p.jauge.classList.toggle("turbo", f.boost > 0); p.fleche.style.transform = "rotate(" + a + "rad)"; p.vent.style.transform = "rotate(" + (E.vent + Math.PI - f.cap) + "rad)";
      const loin = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1.9 && f.fin == null; p.mot.textContent = f.fin != null ? "Arrivé !" : loin ? "La bouée est derrière toi" : R.allure(f.cap - E.vent) < 0.72 ? "Face au vent : écarte-toi un peu" : ""; p.e.classList.toggle("fini", f.fin != null);
    }
    dessinerPlan(E, K.G.J);
  }
});
/* un cadre par barreur : place, tour, jauge de turbo, cap à suivre, vent */
function monter(E, K) {
  pour = E; const J = K.G.J, z = $("plus"), H = R.barreurs(J), C = cases(H.length); P = H.map((i, k) => { const c = C[k], j = J[i], q = { i, rang: el("b", { class: "rang" }), tour: el("span", { class: "tour" }), jauge: el("div", { class: "jauge" }, el("i"), el("span", null, "Turbo")), fleche: el("i", { class: "fleche" }), vent: el("i", { class: "vent" }), mot: el("div", { class: "mot" }), dire: (e, t) => { if (e.textContent !== t) e.textContent = t; } }; q.e = el("div", { class: "cadre", style: { left: c.x * 100 + "%", top: c.y * 100 + "%", width: c.l * 100 + "%", height: c.h * 100 + "%", "--c": j.couleur } }, el("div", { class: "tete" }, q.rang, portrait(j), el("div", { class: "qui" }, el("strong", null, j.nom), q.tour)), el("div", { class: "cadrans" }, el("div", { class: "cadran cap" }, q.fleche, el("small", null, "Bouée")), el("div", { class: "cadran" }, q.vent, el("small", null, "Vent"))), q.mot, q.jauge); return q; });
  const vide = C[H.length]; plan = el("canvas", { class: "plan" + (vide ? " grand" : H.length === 1 ? " coin" : " centre"), width: 640, height: 420, "aria-label": "Plan du parcours", style: vide ? { left: vide.x * 100 + "%", top: vide.y * 100 + "%", width: C.slice(H.length).reduce((a, c) => a + c.l, 0) * 100 + "%", height: vide.h * 100 + "%" } : {} }); z.className = "n" + C.length; z.replaceChildren(...P.map((p) => p.e), plan);
}
function dessinerPlan(E, J) {
  const c = plan.getContext("2d"), w = 640, h = 420, k = 2.12, X = (x) => w / 2 + x * k, Z = (z) => h / 2 + (z + 12) * k; c.fillStyle = "#1f7fa8"; c.fillRect(0, 0, w, h); c.fillStyle = "#f0dba6"; c.fillRect(0, Z(94), w, h); c.strokeStyle = "#ffffff66"; c.lineWidth = 5; c.setLineDash([12, 10]); c.beginPath(); E.R.forEach((r, i) => { if (i % 6 === 0) i ? c.lineTo(X(r[0]), Z(r[1])) : c.moveTo(X(r[0]), Z(r[1])); }); c.closePath(); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#0e4f7588"; for (const r of E.risees) { c.beginPath(); c.arc(X(r.x), Z(r.z), r.r * k, 0, 7); c.fill(); } c.fillStyle = "#5d5a52"; for (const o of E.rochers) { c.beginPath(); c.arc(X(o.x), Z(o.z), 9, 0, 7); c.fill(); } E.M.forEach((m) => { c.fillStyle = m.ligne ? "#e4572e" : "#ffd23f"; c.beginPath(); c.arc(X(m.x), Z(m.z), 9, 0, 7); c.fill(); }); c.strokeStyle = "#ffffff"; c.lineWidth = 6; c.beginPath(); c.moveTo(X(R.LIGNE.x), Z(R.LIGNE.z0)); c.lineTo(X(R.LIGNE.x), Z(R.LIGNE.z1)); c.stroke();
  for (const f of E.F.slice().sort((a, b) => b.rang - a.rang)) { c.save(); c.translate(X(f.x), Z(f.z)); c.rotate(f.cap); c.fillStyle = J[f.i].couleur; c.strokeStyle = "#fffdf6"; c.lineWidth = 4; const g = P.some((p) => p.i === f.i) ? 1.35 : 1; c.scale(g, g); c.beginPath(); c.moveTo(17, 0); c.lineTo(-11, 10); c.lineTo(-11, -10); c.closePath(); c.stroke(); c.fill(); c.restore(); }
}
