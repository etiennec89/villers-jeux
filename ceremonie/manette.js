/* La cérémonie : téléphone. Vues envoyées par jeu.js : place (choisir sa chaise), office (bougie, petit mot, puis pétales, bulles et cloche). */
import { creerManette, el, portrait } from "../commun/manette-kit.js";
import { RANGS_TEL, PAR_COTE } from "./regles.js";

const manette = creerManette({
  jeu: "ceremonie", titre: "La cérémonie", orientation: "portrait",
  sur: { message(m) { if (m && typeof m.avis === "string") manette.avis(m.avis, 2800); } },
  vues: {
    place(zone, v, envoyer, o) {
      const chaise = (n) => { const p = v.prises && v.prises[n], moi = v.moi === n; return el("button", { class: "chaise" + (moi ? " moi" : p ? " prise" : ""), "data-place": n, disabled: !!p && !moi, "aria-pressed": String(moi), "aria-label": moi ? "Ta chaise" : p ? "Chaise de " + p.nom : "Chaise libre, rang " + (Math.floor(n / (2 * PAR_COTE)) + 1), onclick: () => { if (moi) return; o.vibrer(15); envoyer({ t: "place", n }); } }, p ? portrait(p) : null); };
      zone.append(el("h1", null, "Choisis ta chaise"), el("p", { class: "petit" }, v.moi != null ? "C’est noté. Tu peux encore changer." : "Devant pour bien voir, au fond pour sortir en premier."),
        el("div", { class: "nef" }, el("div", { class: "autel" }, "Le chœur"), Array.from({ length: RANGS_TEL }, (_, r) => { const b = r * PAR_COTE * 2; return el("div", { class: "rang" }, [2, 1, 0].map((c) => chaise(b + c)), el("i", { "aria-hidden": "true" }), [0, 1, 2].map((c) => chaise(b + PAR_COTE + c))); }), el("div", { class: "porte" }, "Les portes")));
    },
    office(zone, v, envoyer, o) {
      const m = o.memo; zone.append(el("h1", null, v.titre)); if (v.marie) zone.append(el("p", null, "C’est ton grand jour : profites-en !"));
      if (v.fete) zone.append(el("div", { class: "gestes" }, [["petales", "Pétales"], ["bulles", "Bulles"], ["cloche", "Cloche"]].map(([g, t]) => { const b = el("button", { class: "geste " + g, "data-geste": g }, el("i", { "aria-hidden": "true" }), el("span", null, t)); let dernier = 0; b.addEventListener("pointerdown", (e) => { e.preventDefault(); const n = performance.now(); if (n - dernier < 160) return; dernier = n; o.vibrer(g === "cloche" ? [20, 60, 20] : 12); envoyer({ t: "geste", g }); b.classList.remove("appui"); void b.offsetWidth; b.classList.add("appui"); }); return b; })));
      else if (v.bougie) zone.append(el("button", { class: "v-bouton grand bougie", id: "bougie", onclick: () => { o.vibrer(20); envoyer({ t: "bougie" }); } }, "Allumer une bougie")); else if (v.allumee) zone.append(el("p", { class: "v-envoye" }, "Ta bougie brûle près de la Vierge"));
      if (v.reste > 0) {
        const champ = el("textarea", { name: "mot", maxlength: v.max, rows: 3, placeholder: "Un petit mot pour le livre d’or", "aria-label": "Ton mot pour le livre d’or", autocapitalize: "sentences", value: m.brouillon || "" }), n = el("span", { class: "compte" }), maj = () => { m.brouillon = champ.value; n.textContent = champ.value.length + " / " + v.max; };
        champ.addEventListener("input", maj); zone.append(el("div", { class: "livre" }, champ, el("div", { class: "ligne" }, n, el("button", { class: "v-bouton rouge", id: "envoyer-mot", onclick: () => { const t = champ.value.replace(/\s+/g, " ").trim(); if (!t) { o.avis("Écris quelque chose d’abord"); champ.focus(); return; } champ.value = ""; m.brouillon = ""; champ.blur(); maj(); o.vibrer(15); envoyer({ t: "mot", texte: t }); } }, "Envoyer")))); maj(); queueMicrotask(maj);
      } else zone.append(el("p", { class: "v-envoye" }, "Tes trois mots sont dans le livre d’or"));
    }
  }
});
