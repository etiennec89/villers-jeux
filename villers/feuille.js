// La feuille de route à imprimer : page de l'organisateur (plan, cachettes, réponses), billets à découper, cartes d'équipe.
//   ?parcours=1 à 12 pour un parcours tout prêt ; sinon, la chasse choisie dans l'atelier.
// Le billet n° n se cache à l'endroit n : il porte la lettre trouvée et l'énigme suivante. L'énigme 1 se donne au départ.
import { creerCarte, epingle } from "./carte.js";
import { PARCOURS, lireChasses, valider, demarrer } from "./chasse.js";

const h = (t, a = {}, ...e) => { const n = document.createElement(t); for (const k in a) if (a[k] != null) n.setAttribute(k, a[k]); n.append(...e.filter((x) => x != null)); return n; }, $ = (s) => document.querySelector(s);
const { liste, choisie } = lireChasses(), choix = [...liste.map((c, i) => ({ v: "m" + i, nom: c.titre || "Sans titre", c })), ...PARCOURS.map((c, i) => ({ v: "p" + (i + 1), nom: c.titre, c }))], q = new URLSearchParams(location.search).get("parcours");
const S = $("#quoi"); S.append(...choix.map((o) => h("option", { value: o.v }, o.nom))); S.value = q && choix.some((o) => o.v === "p" + q) ? "p" + q : liste.length ? "m" + choisie : "p1"; S.onchange = dessiner; $("#go").onclick = () => print();

function plan(c) {
  const pts = [...c.etapes, c.coffre], xs = pts.map((p) => p.x), zs = pts.map((p) => p.z), m = 45, x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, z0 = Math.min(...zs) - m, z1 = Math.max(...zs) + m, l = 720, v = creerCarte({ l, h: Math.min(430, Math.max(250, l * (z1 - z0) / (x1 - x0))), x0, x1, z0, z1, texte: 11, densite: 2 }), k = v.toile.getContext("2d");
  k.setTransform(2, 0, 0, 2, 0, 0); k.beginPath(); pts.forEach((p, i) => (i ? k.lineTo(...v.px(p.x, p.z)) : k.moveTo(...v.px(p.x, p.z)))); k.setLineDash([7, 6]); k.lineWidth = 2.5; k.strokeStyle = "#cf2f3b"; k.stroke(); k.setLineDash([]); pts.forEach((p, i) => epingle(k, ...v.px(p.x, p.z), 12, i < c.etapes.length ? "#cf2f3b" : "#9a6a00", i < c.etapes.length ? String(i + 1) : "★")); v.toile.className = "plan"; return v.toile;
}
const billet = (tete, lettre, titre, ...corps) => h("article", { class: "billet" }, h("header", {}, h("b", {}, tete), lettre ? h("span", { class: "lettre" }, lettre) : null), titre ? h("h3", {}, titre) : null, ...corps);
function dessiner() {
  const o = choix.find((x) => x.v === S.value), { chasse: c, erreurs } = valider(o.c), P = $("#pages"); document.title = "Feuille de route · " + (c ? c.titre : "Villers");
  if (erreurs.length) { P.replaceChildren(h("section", { class: "page" }, h("h1", { class: "v-titre" }, c ? c.titre : "Chasse"), h("p", {}, "Cette chasse n'est pas finie :"), h("ul", {}, ...erreurs.map((e) => h("li", {}, e))), h("p", {}, h("a", { href: "editeur.html" }, "Retourner à l'atelier")))); return; }
  const L = demarrer(c, 0).lettres, n = c.etapes.length, fin = c.mot ? "Vous avez toutes les lettres ! Remettez-les en ordre et dites le mot à l'organisateur : il vous dira où est le coffre." : "C'était la dernière étape ! L'organisateur vous dira où est le coffre.";
  P.replaceChildren(
    h("section", { class: "page" }, h("h1", { class: "v-titre" }, c.titre), h("p", { class: "secret" }, "Page de l'organisateur : à ne pas montrer aux joueurs !"), plan(c),
      h("table", {}, h("thead", {}, h("tr", {}, ...["", "Où", "Cachette", c.mot ? "Lettre" : null, "Indices à souffler"].filter((x) => x != null).map((t) => h("th", {}, t)))), h("tbody", {}, ...c.etapes.map((e, i) => h("tr", {}, h("td", {}, h("b", {}, String(i + 1))), h("td", {}, e.nom), h("td", { class: "ecrire" }, e.lieu), c.mot ? h("td", { class: "l" }, L[i]) : null, h("td", {}, e.indices.join(" — ")))), h("tr", {}, h("td", {}, h("b", {}, "★")), h("td", {}, "Coffre : " + c.coffre.nom), h("td", { class: "ecrire" }, c.coffre.lieu), c.mot ? h("td", { class: "l" }, "") : null, h("td", {}, c.mot ? "Mot du coffre : " + c.mot : "")))),
      h("p", {}, "Cache le billet 1 à l'endroit 1, le billet 2 à l'endroit 2, et ainsi de suite. Le billet « Départ » se donne aux joueurs. Fais un jeu de billets par équipe.")),
    h("section", { class: "page billets" }, billet("Départ", null, c.titre, h("p", { class: "enigme" }, c.etapes[0].enigme)), ...c.etapes.map((e, i) => billet("Billet " + (i + 1), L[i], i + 1 < n ? "Bravo ! La suite :" : "Bravo !", h("p", { class: i + 1 < n ? "enigme" : "" }, i + 1 < n ? c.etapes[i + 1].enigme : fin))), billet("Dans le coffre", null, "Trésor trouvé !", h("p", {}, c.final || "Le trésor est à vous !"))),
    h("section", { class: "page cartes" }, ...[1, 2, 3, 4].map(() => h("article", { class: "billet carte" }, h("header", {}, h("b", {}, c.titre)), h("p", {}, "Équipe : ………………………………………"), c.mot ? h("p", {}, "Lettres trouvées :") : h("p", {}, "Étapes trouvées :"), h("div", { class: "cases" }, ...Array.from({ length: n }, (_, i) => h("span", {}, c.mot ? "" : String(i + 1)))), c.mot ? h("p", {}, "Mot du coffre :") : null, c.mot ? h("div", { class: "cases" }, ...Array.from({ length: n }, () => h("span", {}))) : null, h("p", {}, "Départ : ……… h ………   Arrivée : ……… h ………")))));
}
dessiner(); document.fonts && document.fonts.ready.then(dessiner);
