/* Coup de feu à la crêperie — le téléphone : carte du service (« service »), stick du kit pendant la cuisine, vote au bilan (« bilan »).
   Les deux boutons disent ce qu'ils vont faire (vue « stick » mise à jour par la télé) ; ce que l'on tient s'affiche en bas (message « main »). */
import { creerManette, el } from "../commun/manette-kit.js";
import { url } from "./icones.js";

const images = (l, t = 96) => l.map((n) => el("img", { src: url(n, t), alt: "", draggable: "false" }));
const tenu = el("div", { id: "c-tenu", "aria-hidden": "true" });
creerManette({
  jeu: "creperie", titre: "Coup de feu à la crêperie", orientation: "paysage",
  sur: { message(m) { if (m && m.t === "main" && Array.isArray(m.l)) tenu.replaceChildren(el("span", null, m.l.length ? "En main" : "Mains libres"), ...images(m.l)); } },
  vues: {
    stick: "stick",
    service(zone, v, envoyer, o) {
      zone.classList.add("milieu");
      const pret = !!(v.pret || o.memo.pret);
      zone.append(el("div", { class: "c-num", style: v.teinte ? { background: v.teinte } : {} }, v.numero), el("h1", null, v.titre), el("p", { class: "c-astuce" }, v.astuce),
        el("div", { class: "c-carte" }, v.recettes.map((r) => el("div", { class: "c-recette" }, images(r)))),
        el("div", { class: "c-touches" }, el("span", null, el("b", { class: "a" }, "1"), "prendre, poser, servir"), el("span", null, el("b", { class: "b" }, "2"), "couper, plier, laver, lancer")),
        el("button", { class: "v-bouton grand " + (pret ? "blanc" : "rouge"), id: "c-pret", disabled: pret, onclick: () => { o.memo.pret = true; envoyer({ t: "pret", cle: v.cle }); o.vibrer(20); o.redessiner(); } }, pret ? "En place !" : "Prêt !"));
    },
    bilan(zone, v, envoyer, o) {
      zone.classList.add("milieu"); const choix = o.memo.choix || v.choisi, vote = (c) => () => { o.memo.choix = c; envoyer({ t: "vote", choix: c, cle: v.cle }); o.vibrer(15); o.redessiner(); };
      zone.append(v.etoiles != null ? el("div", { class: "c-etoiles" }, images([0, 1, 2].map((k) => (k < v.etoiles ? "etoile" : "etoileVide")), 128)) : "", el("h1", null, v.titre), el("div", { class: "c-prime" }, el("b", null, v.prime.titre), el("span", null, v.prime.detail)));
      if (v.boutons) zone.append(el("div", { class: "c-votes" }, el("button", { class: "v-bouton grand " + (choix === "suite" ? "vert" : "rouge"), id: "c-suite", "aria-pressed": String(choix === "suite"), onclick: vote("suite") }, v.dernier ? "Voir le podium" : "Service suivant"), el("button", { class: "v-bouton " + (choix === "refaire" ? "vert" : "blanc"), id: "c-refaire", "aria-pressed": String(choix === "refaire"), onclick: vote("refaire") }, "On le refait !")));
    }
  }
});
document.body.append(tenu);
