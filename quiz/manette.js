/* Le Grand Quiz de la Digue : le téléphone. La question s'affiche au même instant que sur la télé, et chaque réponse part avec sa date. */
import { creerManette, el, portrait } from "../commun/manette-kit.js";
import { creerHorloge } from "../commun/horloge.js";
const COULEURS = ["#cf2f3b", "#1b6a97", "#1f7d4d", "#9a5b00"], LETTRES = "ABCD";
const fr = (n) => n.toLocaleString("fr-FR"), avecUnite = (v, u) => (u ? fr(v) + " " + u : String(v));

const man = creerManette({
  jeu: "quiz", titre: "Le Grand Quiz de la Digue", orientation: "portrait",
  sur: { message: (m) => h.recevoir(m) },
  vues: {
    /* quatre réponses (cabines, crabe, criée, finale, buzzer gagné) ; barres : réponses déjà éliminées */
    choix4: (z, v, envoyer, o) => aLHeure(z, v, () => {
      const fait = o.memo.fait ?? v.fait, deja = fait != null;
      z.append(v.titre ? el("div", { class: "etiquette" }, v.titre) : "", el("h2", { class: "question" }, v.q), el("div", { class: "v-reponses" + (deja ? " fait" : "") }, v.choix.map((t, i) => el("button", { class: "v-reponse" + (fait === i ? " oui" : ""), "data-i": i, style: { "--f": COULEURS[i] }, disabled: deja || (v.barres || []).includes(i), onclick: (e) => { if (o.memo.fait != null) return; o.memo.fait = i; envoyer({ t: "rep", cle: v.cle, v: i, d: h.dater(e) }); o.vibrer(15); o.redessiner(); } }, el("b", null, LETTRES[i]), el("span", null, t)))), envoye(deja));
    }),
    /* vrai ou faux */
    vf: (z, v, envoyer, o) => aLHeure(z, v, () => {
      const fait = o.memo.fait ?? v.fait, deja = fait != null, b = (val, texte, classe) => el("button", { class: "vf " + classe + (fait === val ? " oui" : ""), disabled: deja, "data-v": String(val), onclick: (e) => { if (o.memo.fait != null) return; o.memo.fait = val; envoyer({ t: "rep", cle: v.cle, v: val, d: h.dater(e) }); o.vibrer(15); o.redessiner(); } }, texte);
      z.append(v.serie >= 2 ? el("div", { class: "etiquette" }, "Série de " + v.serie) : "", el("h2", { class: "question" }, v.q), el("div", { class: "duo" + (deja ? " fait" : "") }, b(true, "Vrai", "v"), b(false, "Faux", "f")), envoye(deja));
    }),
    /* le buzzer : toute la zone est un bouton ; la question défile en même temps que sur la télé */
    buzz(z, v, envoyer, o) {
      const mots = v.q.split(" "), texte = el("h2", { class: "question defile" }), b = el("button", { class: "buzzer", id: "buzzer", "aria-label": "Buzzer" }, el("span", null, v.rate ? "Raté" : o.memo.buzz ? "Buzz !" : "Buzz"));
      const lire = () => { const k = v.arret ? mots.length : Math.floor((h.maintenant() - v.debut) / v.pas) + 1; texte.textContent = mots.slice(0, Math.max(0, k)).join(" ") || "…"; b.disabled = v.rate || !!o.memo.buzz || h.maintenant() < v.debut; };
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (b.disabled || o.memo.buzz) return; o.memo.buzz = true; b.disabled = true; b.classList.add("parti"); b.firstChild.textContent = "Buzz !"; o.vibrer(40); h.appuyer(v.id, e, () => { o.memo.buzz = false; b.classList.remove("parti"); b.firstChild.textContent = "Trop tôt !"; }); });
      z.classList.add("buzz"); z.append(texte, b); lire(); const t = setInterval(lire, 50); return () => clearInterval(t);
    },
    /* parier sur celui qui a buzzé */
    pari(z, v, envoyer, o) {
      const fait = o.memo.fait ?? v.fait, deja = fait != null, b = (val, texte, classe) => el("button", { class: "vf " + classe + (fait === val ? " oui" : ""), disabled: deja, "data-v": val, onclick: (e) => { if (o.memo.fait != null) return; o.memo.fait = val; envoyer({ t: "rep", cle: v.cle, v: val, d: h.dater(e) }); o.vibrer(15); o.redessiner(); } }, texte);
      z.classList.add("milieu"); z.append(portrait(v, "moyen"), el("h2", null, v.nom + " a buzzé"), el("p", null, "Ton pari ?"), el("div", { class: "duo" + (deja ? " fait" : "") }, b(1, "Va trouver", "v"), b(0, "Va se tromper", "f")), envoye(deja));
    },
    /* un nombre : règle graduée, boutons plus et moins, ou clavier du téléphone */
    estimer: (z, v, envoyer, o) => aLHeure(z, v, () => {
      const fait = o.memo.fait ?? v.fait; if (fait != null) { z.classList.add("milieu"); z.append(el("h2", { class: "question" }, v.q), el("div", { class: "grand-nombre" }, avecUnite(fait, v.unite)), envoye(true)); return; }
      let val = o.memo.val ?? v.depart, dernier = 0, t = null, rep = null; const borne = (x) => Math.min(v.max, Math.max(v.min, Math.round(x))), annee = !v.unite;
      const champ = el("input", { name: "nombre", inputmode: "numeric", autocomplete: "off", "aria-label": "Ta réponse", value: String(val) }), regle = el("input", { type: "range", min: v.min, max: v.max, step: 1, value: val, "aria-label": "Régler la réponse" });
      const poser = (x, source) => { val = o.memo.val = borne(x); if (source !== champ) champ.value = annee ? String(val) : fr(val); if (source !== regle) regle.value = val; clearTimeout(t); const go = () => { dernier = performance.now(); envoyer({ t: "essai", cle: v.cle, v: val }); }; t = setTimeout(go, performance.now() - dernier > 500 ? 60 : 400); };
      const pas = (sens) => { let n = 0; const f = () => { n++; poser(val + sens * (n < 12 ? 1 : n < 30 ? Math.max(1, Math.round((v.max - v.min) / 200)) : Math.max(1, Math.round((v.max - v.min) / 60)))); rep = setTimeout(f, n === 1 ? 350 : 70); }; f(); }, stop = () => clearTimeout(rep);
      const bouton = (sens, s) => el("button", { class: "pas-a-pas", "aria-label": sens > 0 ? "Plus" : "Moins", onpointerdown: (e) => { e.preventDefault(); stop(); pas(sens); o.vibrer(8); }, onpointerup: stop, onpointercancel: stop, onpointerleave: stop }, s);
      regle.addEventListener("input", () => poser(+regle.value, regle)); champ.addEventListener("focus", () => champ.select()); champ.addEventListener("input", () => { const n = parseInt(champ.value.replace(/\D/g, ""), 10); if (Number.isFinite(n)) poser(n, champ); }); champ.addEventListener("keydown", (e) => { if (e.key === "Enter") champ.blur(); }); champ.addEventListener("blur", () => poser(val));
      if (!annee) champ.value = fr(val);
      z.append(el("h2", { class: "question" }, v.q), el("div", { class: "nombre" }, bouton(-1, "−"), el("label", null, champ, v.unite ? el("span", null, v.unite) : null), bouton(1, "+")), el("div", { class: "regle large" }, regle, el("div", null, el("span", null, annee ? v.min : fr(v.min)), el("span", null, annee ? v.max : fr(v.max)))),
        el("button", { class: "v-bouton grand rouge", id: "valider", onclick: (e) => { clearTimeout(t); o.memo.fait = val; envoyer({ t: "rep", cle: v.cle, v: val, d: h.dater(e) }); o.vibrer(20); o.redessiner(); } }, "Valider"));
      return () => { stop(); clearTimeout(t); };
    }),
    /* toucher les wagons dans l'ordre ; retoucher pour enlever */
    ordonner: (z, v, envoyer, o) => aLHeure(z, v, () => {
      const fait = o.memo.fait ?? v.fait, suite = fait || o.memo.suite || (o.memo.suite = []), deja = !!fait;
      const toucher = (i) => { const k = suite.indexOf(i); if (k >= 0) suite.splice(k); else suite.push(i); if (suite.length === 3) suite.push([0, 1, 2, 3].find((x) => !suite.includes(x))); if (suite.length === 4) envoyer({ t: "essai", cle: v.cle, v: suite.slice() }); o.vibrer(12); o.redessiner(); };
      z.append(el("h2", { class: "question" }, v.q), el("div", { class: "wagons" + (deja ? " fait" : "") }, v.choix.map((t, i) => { const k = suite.indexOf(i); return el("button", { class: "wagon" + (k >= 0 ? " pris" : ""), "data-i": i, disabled: deja, style: { "--f": COULEURS[i] }, onclick: () => toucher(i) }, el("b", null, k >= 0 ? k + 1 : ""), el("span", null, t)); })),
        deja ? envoye(true) : suite.length === 4 ? el("button", { class: "v-bouton grand rouge", id: "valider", onclick: (e) => { o.memo.fait = suite.slice(); envoyer({ t: "rep", cle: v.cle, v: suite.slice(), d: h.dater(e) }); o.vibrer(20); o.redessiner(); } }, "Valider") : el("p", { class: "petit" }, suite.length ? "Touche un wagon numéroté pour corriger" : "Touche d'abord le premier"));
    }),
    /* criée : combien miser ? */
    miser(z, v, envoyer, o) {
      const fait = o.memo.fait ?? v.fait, deja = fait != null; z.classList.add("milieu");
      z.append(el("div", { class: "etiquette" }, v.theme + " · " + v.niveau), el("h2", null, "Combien mises-tu ?"), el("div", { class: "mises" + (deja ? " fait" : "") }, v.mises.map((m, i) => el("button", { class: "mise" + (fait === i ? " oui" : ""), "data-i": i, disabled: deja, onclick: (e) => { if (o.memo.fait != null) return; o.memo.fait = i; envoyer({ t: "rep", cle: v.cle, v: i, d: h.dater(e) }); o.vibrer(15); o.redessiner(); } }, el("b", null, String(m.montant)), el("span", null, m.nom)))), envoye(deja) || el("p", { class: "petit" }, "Sans réponse, tu mises un peu."));
    },
    /* après chaque question */
    verdict(z, v) {
      z.classList.add("milieu", v.ton === "bien" ? "gagne" : "perdu");
      const gain = v.gain == null ? (v.monte ? "+" + fr(v.monte) + (v.monte >= 2 ? " marches" : " marche") : "") : v.gain > 0 ? "+" + fr(v.gain) : v.gain < 0 ? "−" + fr(-v.gain) : "";
      z.append(el("h1", null, v.titre), ...[v.gain == null && !v.monte && v.marche != null ? el("div", { class: "grand-nombre petit" }, "Marche " + fr(v.marche)) : gain ? el("div", { class: "grand-nombre" }, gain) : null, v.bouee ? el("div", { class: "etiquette" }, "🛟 Bouée de sauvetage") : v.rapide ? el("div", { class: "etiquette" }, "⚡ Le plus rapide") : v.serie >= 2 ? el("div", { class: "etiquette" }, "Série de " + v.serie) : null,
        el("div", { class: "v-carte large explication" }, v.reponse ? el("strong", null, v.reponse) : null, v.suite ? el("ol", null, v.suite.map((x) => el("li", null, x))) : null, v.toi ? el("p", null, "Ta réponse : " + v.toi) : null, el("p", null, v.info)), v.gain != null ? el("p", { class: "petit" }, "Total : " + fr(v.score) + (v.score >= 2 ? " points" : " point")) : null].filter(Boolean));
    }
  }
});
const h = creerHorloge(man.envoyer);
window.QUIZ_TEL = { h, man };

/* n'affiche la question qu'à l'instant prévu par la télé, le même pour tous */
function aLHeure(z, v, dessiner) {
  let fin = null, fini = false; const attente = el("div", { class: "pret" }, "Prêt ?"); z.append(attente);
  const annuler = h.a(v.debut, () => { if (fini) return; attente.remove(); fin = dessiner(); }); return () => { fini = true; annuler(); if (typeof fin === "function") fin(); };
}
function envoye(oui) { return oui ? el("div", { class: "v-envoye", role: "status" }, "✓ C'est parti !") : ""; }
