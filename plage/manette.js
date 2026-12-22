/* Les Jeux de la plage — téléphone. Pendant une épreuve : le stick du kit. Entre deux : la règle, puis le résultat. */
import { creerManette, el } from "../commun/manette-kit.js";
creerManette({
  jeu: "plage", titre: "Les Jeux de la plage", orientation: "paysage",
  vues: {
    stick: "stick",
    /* la règle en une phrase, et un gros bouton pour dire qu'on a compris */
    regle(zone, v, envoyer, o) {
      const pret = o.memo.pret || v.pret; zone.classList.add("milieu", "plage-regle");
      zone.append(el("div", { class: "picto", "aria-hidden": "true" }, v.picto), el("div", { class: "texte" }, el("h2", null, v.nom), el("p", null, v.regle), el("p", { class: "geste" }, v.geste),
        el("button", { class: "v-bouton grand " + (pret ? "fait" : "rouge"), id: "pret", disabled: !!pret, onclick: () => { o.memo.pret = true; o.vibrer(20); envoyer({ t: "pret", cle: v.cle }); o.redessiner(); } }, pret ? "✓ On attend les autres" : "C'est parti !")));
    },
    /* bilan d'une épreuve */
    bilan(zone, v) {
      zone.classList.add("milieu", "plage-regle");
      zone.append(el("div", { class: "rang" + (v.rang === 1 ? " or" : "") }, String(v.rang), el("small", null, v.rang === 1 ? "er" : "e")), el("div", { class: "texte" }, el("h2", null, v.titre), el("p", null, v.note), el("p", { class: "gain" }, "+" + v.gain + (v.gain > 1 ? " points" : " point")), el("p", { class: "geste" }, "Au total : " + v.total + " · " + v.place)));
    }
  }
});
