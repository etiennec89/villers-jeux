/* Petites briques partagées par le kit télé (partie.js) et le kit téléphone (manette-kit.js). */
import { AMI, encre } from "../amis.js";

/* el("button", { class: "v-bouton", onclick: f, disabled: true }, "texte", autreElement, [liste], null)
   Le texte passe toujours par un nœud texte : un prénom ou une réponse ne peut pas injecter de HTML. */
export function el(balise, attrs, ...enfants) {
  const e = document.createElement(balise);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const p in v) p.startsWith("--") ? e.style.setProperty(p, v[p]) : (e.style[p] = v[p]);
    else if (k === "value") e.value = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...enfants.flat(Infinity).filter((c) => c != null && c !== false).map((c) => (c.nodeType ? c : document.createTextNode(c))));
  return e;
}

/* le portrait rond cerclé d'une bouée à la couleur du joueur ; j = { char, nom, couleur, type } */
export function portrait(j, classe) {
  const a = AMI[j && j.char], c = (j && j.couleur) || (a && a.couleur) || "#2183d6", nom = (j && j.nom) || (a && a.nom) || "?";
  const init = () => el("span", { class: "v-init" }, j && j.type === "clavier" ? "⌨" : (Array.from(nom)[0] || "?").toUpperCase());
  const dedans = a ? el("img", { src: a.img, alt: "", draggable: "false", onerror: (e) => e.target.replaceWith(init()) }) : init();
  return el("span", { class: "v-portrait" + (classe ? " " + classe : ""), style: { "--c": c, "--encre-c": encre(c) } }, dedans);
}

/* « 1 point », « 2 points » ; en français zéro est au singulier */
export const pluriel = (n, mot, mots) => n + " " + (Math.abs(n) >= 2 ? mots || mot + "s" : mot);
export const rangTexte = (r) => (r === 1 ? "1er" : r + "e");

/* charte (si la page ne l'a pas déjà mise dans son <head>) et polices, sans jamais bloquer l'affichage : hors ligne,
   les polices de secours de style.css prennent le relais */
export function preparerPage(classe) {
  document.documentElement.classList.add(classe);
  const href = new URL("../style.css", import.meta.url).href;
  if (![...document.querySelectorAll("link[rel=stylesheet]")].some((l) => l.href.split("?")[0] === href)) document.head.append(el("link", { rel: "stylesheet", href }));
  if (navigator.onLine !== false && !document.querySelector("link[href*='fonts.googleapis.com']")) {
    const l = el("link", { rel: "stylesheet", media: "print", href: "https://fonts.googleapis.com/css2?family=Luckiest+Guy&family=Nunito:wght@600;800;900&display=swap" });
    l.addEventListener("load", () => { l.media = "all"; }); document.head.append(l);
  }
}
