/* Les Mariés : téléphone. Vues envoyées par jeu.js : regarde, duo (choisir les vedettes), designe / choix / texte (réponse secrète d'une
   vedette, ou mot du livre d'or), pari (invités), juge (les invités comparent deux réponses libres). */
import { creerManette, el, portrait, vues } from "../commun/manette-kit.js";
const carton = (t, sur) => el("div", { class: "carton" }, sur ? el("small", null, sur) : null, el("div", null, t));
const passer = (v, envoyer, o) => (o.moi.chef && v.passer ? el("button", { class: "v-bouton petit blanc", id: "passer", onclick: () => envoyer({ t: "passer", cle: v.cle }) }, v.passer) : "");
const face = (j, actif, onclick, attrs) => el("button", { class: "v-choix-ami" + (actif ? " oui" : ""), "aria-pressed": String(!!actif), onclick, ...attrs }, portrait(j), el("span", { class: "nom" }, j.nom));
const statut = (oui, texte, attente) => el("div", { class: oui ? "v-envoye" : "consigne", role: "status" }, oui ? "✓ " + texte : attente);

creerManette({
  jeu: "maries", titre: "Les Mariés", orientation: "portrait",
  vues: {
    regarde(zone, v, envoyer, o) { zone.classList.add("milieu"); if (v.ton) zone.classList.add(v.ton); zone.append(el("div", { class: "v-icone" }, v.icone), el("h1", null, v.titre), el("p", null, v.texte), ...(v.changer ? [el("button", { class: "v-bouton grand rouge", id: "passer", onclick: () => envoyer({ t: "passer", cle: v.cle }) }, "Commencer"), el("button", { class: "v-bouton petit blanc", id: "changer-duo", onclick: () => envoyer({ t: "changer", cle: v.cle }) }, "Changer de duo")] : [])); },
    duo(zone, v, envoyer, o) {
      const m = o.memo; if (!m.l) m.l = (v.choisis || []).slice(); const plein = m.l.length === 2;
      const toucher = (c) => { m.l = m.l.includes(c) ? m.l.filter((x) => x !== c) : [...m.l, c].slice(-2); o.vibrer(15); envoyer({ t: "duo", l: m.l, cle: v.cle }); o.redessiner(); };
      zone.append(el("h2", null, "Qui forme le duo vedette ?"), el("p", null, "Un couple, deux inséparables… Touche deux têtes."), el("div", { class: "v-grille" }, v.liste.map((j) => face(j, m.l.includes(j.cle), () => toucher(j.cle), { "data-choix": j.cle }))),
        el("div", { class: "bas" }, el("button", { class: "v-bouton grand rouge", id: "valider-duo", disabled: !plein, onclick: () => { o.vibrer(20); envoyer({ t: "valider", l: m.l, cle: v.cle }); } }, plein ? "C’est parti !" : "Encore " + (2 - m.l.length)), el("button", { class: "v-bouton petit blanc", id: "duo-hasard", onclick: () => envoyer({ t: "hasard", cle: v.cle }) }, "🎲 Au hasard")));
    },
    designe(zone, v, envoyer, o) {
      const m = o.memo; if (m.r === undefined) m.r = v.choisi;
      zone.append(carton(v.question, "Réponds en secret"), el("div", { class: "face" }, v.liste.map((j) => face(j.cle === o.moi.cle ? { ...j, nom: "Moi" } : j, m.r === j.cle, () => { if (m.r === j.cle) return; m.r = j.cle; o.vibrer(15); envoyer({ t: "choix", choix: j.cle, cle: v.cle }); o.redessiner(); }, { "data-choix": j.cle }))), statut(m.r != null, "Réponse gardée secrète", "Touche la bonne personne"), passer(v, envoyer, o));
    },
    choix(zone, v, envoyer, o) { vues.choix(zone, v, envoyer, o); zone.append(passer(v, envoyer, o)); },
    texte(zone, v, envoyer, o) { // le brouillon suit la frappe : si le temps s'écoule avant « Valider », la réponse n'est pas perdue
      vues.texte(zone, v, envoyer, o); zone.append(passer(v, envoyer, o)); const c = zone.querySelector("[name=texte]"); let t = 0;
      if (c) c.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => window.VILLERS_MANETTE.envoyer({ t: "brouillon", texte: c.value, cle: v.cle }), 300); });
    },
    pari(zone, v, envoyer, o) {
      const m = o.memo; if (m.accord === undefined) { m.accord = v.accord; m.rep = v.rep; }
      const dire = (p) => { Object.assign(m, p); o.vibrer(15); envoyer({ t: "pari", ...p, cle: v.cle }); o.redessiner(); }, fini = m.accord != null && (!v.options || m.rep != null);
      const oui = (val, classe, icone, texte) => el("button", { class: "avis-duo " + classe + (m.accord === val ? " oui" : ""), "aria-pressed": String(m.accord === val), "data-accord": String(val), onclick: () => { if (m.accord !== val) dire({ accord: val }); } }, el("b", null, icone), texte);
      zone.append(carton(v.question), el("div", { class: "paris" }, el("div", { class: "bloc" }, el("h2", null, v.demande), el("div", { class: "deux" }, oui(true, "vert", "💞", v.ouiTexte), oui(false, "rouge", "💥", v.nonTexte))),
        v.options ? el("div", { class: "bloc" }, el("h2", null, v.demande2), v.options[0].portrait ? el("div", { class: "face petit" }, v.options.map((x) => face(x.portrait, m.rep === x.id, () => { if (m.rep !== x.id) dire({ rep: x.id }); }, { "data-rep": x.id }))) : el("div", { class: "options" }, v.options.map((x) => el("button", { class: m.rep === x.id ? "oui" : "", "aria-pressed": String(m.rep === x.id), "data-rep": x.id, onclick: () => { if (m.rep !== x.id) dire({ rep: x.id }); } }, x.texte)))) : ""),
      statut(fini, "Pari enregistré", v.options ? "Deux paris à faire" : "Un pari à faire"), passer(v, envoyer, o));
    },
    juge(zone, v, envoyer, o) {
      const m = o.memo; if (m.r === undefined) m.r = v.choisi; const b = (val, classe, icone, texte) => el("button", { class: "avis-duo " + classe + (m.r === val ? " oui" : ""), "aria-pressed": String(m.r === val), "data-juge": String(val), onclick: () => { if (m.r === val) return; m.r = val; o.vibrer(15); envoyer({ t: "juge", oui: val, cle: v.cle }); o.redessiner(); } }, el("b", null, icone), texte);
      zone.append(carton(v.question, "Au public de juger"), el("div", { class: "deux mots" }, v.mots.map((x) => el("div", { class: "mot" }, el("small", null, x.nom), x.texte))), el("h2", null, "C’est la même réponse ?"), el("div", { class: "deux" }, b(true, "vert", "👍", "Oui, ça compte"), b(false, "rouge", "👎", "Non, pas pareil")), statut(m.r != null, "A voté", "Sois juste : voter comme la majorité rapporte 50 points"), passer(v, envoyer, o));
    }
  }
});
