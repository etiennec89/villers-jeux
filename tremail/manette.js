/* La pêche au trémail — téléphone : un seul bouton, immense. Chaque tape est datée à l'heure de la télé : la latence du réseau ne change rien. */
import { creerManette, el } from "../commun/manette-kit.js"; import { creerHorloge } from "../commun/horloge.js";
const man = creerManette({
  jeu: "tremail", titre: "La pêche au trémail", orientation: "portrait", sur: { message: (m) => { h.recevoir(m); } },
  vues: {
    filet(z, v, envoyer, o) {
      const b = el("button", { class: "gros", type: "button", style: { "--c": o.moi && o.moi.couleur || "#1b6a97" } }, el("span", null, v.mot)), tape = (e) => { e.preventDefault(); envoyer({ t: "tape", d: h.dater(e) }); o.vibrer(12); b.classList.remove("coup"); void b.offsetWidth; b.classList.add("coup"); };
      b.addEventListener("pointerdown", tape); b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) tape(e); }); b.addEventListener("contextmenu", (e) => e.preventDefault()); z.classList.add("filet"); z.append(b, el("p", null, v.info));
    }
  }
}), h = creerHorloge(man.envoyer);
