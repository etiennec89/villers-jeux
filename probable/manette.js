/* Le plus probable : téléphone. Vues envoyées par jeu.js : regarde, vote (puis pari et boîte à idées), titre.
   Boîte à idées : une question écrite dans la salle d'attente est gardée sur le téléphone et part dès que la partie commence. */
import { creerManette, el, portrait, pluriel } from "../commun/manette-kit.js";
const MAX = 90, CLE = "probable_idees_" + (new URLSearchParams(location.search).get("j") || ""), lire = () => { try { const l = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(l) ? l.filter((x) => typeof x === "string").slice(0, 5) : []; } catch (e) { return []; } }, ecrire = (l) => { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { /* navigation privée */ } };
let restant = 5, brouillon = "", dernier = "", fige = 0;
/* un double appui ne doit pas toucher aussi le bouton qui vient d'apparaître dessous (voter puis parier sans le vouloir) */
const appui = (f, ms = 350) => () => { const t = performance.now(); if (t < fige) return; fige = t + ms; f(); };
const vider = (envoyer) => { const l = lire(); if (l.length) { ecrire([]); l.forEach((texte) => envoyer({ t: "idee", texte, garde: true })); } };

/* envoi(texte) range l'idée ; note = ligne d'aide */
function boite(envoi, note) {
  const champ = el("textarea", { name: "idee", maxlength: MAX, rows: 2, placeholder: "…chanter en épluchant des patates", "aria-label": "Ta question : qui est le plus susceptible de", autocapitalize: "none", enterkeyhint: "send", value: brouillon });
  const go = () => { const t = champ.value.replace(/\s+/g, " ").trim(); if (t.length < 4) { manette.avis("Écris la fin de la question"); champ.focus(); return; } brouillon = champ.value = ""; champ.blur(); manette.vibrer(15); dernier = t; envoi(t); };
  champ.addEventListener("input", () => { brouillon = champ.value; }); champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
  return el("div", { class: "boite" }, el("p", null, "✍️ Ta question : « Qui est le plus susceptible de… »"), champ, el("button", { class: "v-bouton petit", id: "glisser", onclick: go }, "Glisser dans la boîte"), el("p", { class: "note" }, note));
}
const note = () => (restant > 0 ? "Anonyme, et bienveillante ! Encore " + restant + " possible" + (restant > 1 ? "s." : ".") : "Ta boîte est pleine, merci !");

const manette = creerManette({
  jeu: "probable", titre: "Le plus probable", orientation: "portrait",
  sur: { message(m) { if (m.t !== "idee") return; if (typeof m.reste === "number") restant = m.reste; if (!m.garde && (m.r === "deja" || m.r === "vide") && !brouillon) { brouillon = dernier; document.querySelectorAll(".boite textarea").forEach((e) => { if (!e.value) e.value = brouillon; }); } /* refusée : on peut la corriger */ manette.avis({ ok: "Question glissée dans la boîte !", deja: "Celle-là existe déjà, trouve autre chose", vide: "Question illisible, réessaie", trop: "Cinq questions par personne, merci !" }[m.r] || "", 2600); document.querySelectorAll(".boite .note").forEach((e) => { e.textContent = note(); }); } },
  vues: {
    regarde(zone, v, envoyer) { vider(envoyer); zone.classList.add("milieu"); if (v.ton === "bien") zone.classList.add("bien"); zone.append(el("div", { class: "v-icone" }, v.icone), el("h1", null, v.titre), el("p", null, v.texte)); },
    titre(zone, v, envoyer, o) { zone.classList.add("milieu"); zone.append(el("div", { class: "diplome v-saute" }, portrait(o.moi, "moyen"), el("h1", null, v.titre), el("p", null, v.raison))); },
    vote(zone, v, envoyer, o) {
      if (typeof v.reste === "number") restant = v.reste; vider(envoyer); const m = o.memo; if (m.vote === undefined) { m.vote = v.vote; m.pari = v.pari; fige = Math.max(fige, performance.now() + 400); } /* la question vient de changer sous le doigt */
      const choisir = (c) => { m.vote = c; m.change = false; o.vibrer(15); envoyer({ t: "vote", pour: c, cle: v.cle }); o.redessiner(); }, elu = v.liste.find((j) => j.cle === m.vote), question = el("div", { class: "ardoise" }, v.question);
      const passer = v.chef ? el("button", { class: "v-bouton petit blanc", id: "passer", onclick: appui(() => envoyer({ t: "passer", cle: v.cle }), 800) }, "Changer de question") : null, ami = (j) => el("button", { class: "v-choix-ami" + (j.cle === m.vote ? " oui" : ""), "data-choix": j.cle, "aria-pressed": String(j.cle === m.vote), onclick: appui(() => choisir(j.cle)) }, portrait(j), el("span", { class: "nom" }, j.cle === v.moi ? "Moi !" : j.nom));
      if (!elu || m.change) { zone.append(...[question, v.duel ? el("div", { class: "face" }, v.liste.map(ami)) : el("div", { class: "v-grille" + (v.liste.length < 7 ? " peu" : "") }, v.liste.map(ami)), el("p", { class: "etiquette" }, v.montres ? "👁 Ton vote sera montré à la fin de la question." : "🤫 Ton vote reste secret."), passer].filter(Boolean)); return; }
      const fait = el("div", { class: "choix-fait" }, portrait(elu), el("span", { class: "t" }, "Ton vote : " + (elu.cle === v.moi ? "toi !" : elu.nom)), el("button", { class: "v-bouton petit blanc", id: "changer", onclick: appui(() => { m.change = true; o.redessiner(); }) }, "Changer"));
      if (!v.duel && (m.pari === null || m.rePari)) {
        zone.append(question, fait, el("h2", null, "Et toi, combien de voix vas-tu recevoir ?"), el("div", { class: "nombres" }, Array.from({ length: v.n + 1 }, (_, i) => el("button", { "data-n": i, class: i === m.pari ? "oui" : "", onclick: appui(() => { m.pari = i; m.rePari = false; o.vibrer(15); envoyer({ t: "pari", n: i, cle: v.cle }); o.redessiner(); }) }, i))), el("p", null, "Devine juste : +50 points")); return;
      }
      zone.append(...[el("div", { class: "v-envoye", role: "status" }, "✓ A voté !"), el("div", { class: "cote" }, el("div", { class: "cote-g", style: { display: "contents" } }, fait), v.duel ? null : el("div", { class: "choix-fait" }, el("span", { class: "t" }, "Ton pari : " + pluriel(m.pari, "voix", "voix") + " pour toi"), el("button", { class: "v-bouton petit blanc", id: "repari", onclick: appui(() => { m.rePari = true; o.redessiner(); }) }, "Changer"))), boite((texte) => envoyer({ t: "idee", texte }), note()), passer].filter(Boolean));
    }
  }
});

/* salle d'attente (dessinée par le kit) : on y ajoute un bouton. La boîte s'ouvre par-dessus, pour que l'arrivée d'un joueur
   ne referme pas le clavier. */
let feuille = null; const fermer = () => { if (feuille) { feuille.remove(); feuille = null; } completer(); };
function ouvrir() {
  fermer(); const dire = () => (lire().length ? pluriel(lire().length, "question prête", "questions prêtes") + " pour la prochaine partie." : "Elle sortira pendant la partie, sans ton nom.");
  const b = boite((t) => { const l = lire(); if (l.length >= 5) { manette.avis("Cinq questions par personne, merci !"); return; } ecrire([...l, t]); manette.avis("Question gardée pour la partie !"); b.querySelector(".note").textContent = dire(); }, dire());
  feuille = el("div", { class: "feuille", id: "feuille-idee", onclick: (e) => { if (e.target === feuille) fermer(); } }, el("div", null, b, el("button", { class: "v-bouton rouge", id: "fermer-boite", onclick: fermer }, "Fermer"))); document.querySelector(".v-app").append(feuille);
}
function completer() {
  const z = document.querySelector(".v-app > .zone"), S = manette.S.etat; if (!z) return; const libre = /^(salle|vue:attente)$/.test(z.dataset.ecran || "") && S && !(S.phase === "jeu" && S.moi.actif);
  if (!libre) { if (feuille && S && S.phase === "jeu" && S.moi.actif) fermer(); return; }
  const n = lire().length, texte = "✍️ Écrire une question" + (n ? " (" + n + ")" : ""), b = z.querySelector("#ouvrir-boite"); if (b) { if (b.textContent !== texte) b.textContent = texte; return; }
  z.append(el("button", { class: "v-bouton petit", id: "ouvrir-boite", onclick: ouvrir }, texte));
}
new MutationObserver(completer).observe(document.querySelector(".v-app"), { childList: true, subtree: true }); completer();
