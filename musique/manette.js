/* Blind test de la plage : le téléphone. Il n'affiche que ce que la télé lui donne (vues.js) et date chaque appui. */
import { creerManette, el } from "../commun/manette-kit.js"; import { creerHorloge } from "../commun/horloge.js";
const COULEURS = ["#cf2f3b", "#1b6a97", "#1f7d4d", "#8a4b9c", "#a8540f", "#14304f"], PTS = (n) => n + (Math.abs(n) >= 2 ? " points" : " point"), envoye = (t) => el("div", { class: "v-envoye", role: "status" }, "✓ " + t);
let verdict = null, avisTexte = null; // dernier retour de la télé, gardé tant que la manche dure

const man = creerManette({
  jeu: "musique", titre: "Blind test de la plage", orientation: "portrait",
  sur: { message(m) { if (h.recevoir(m)) return; if (m.t === "verdict") { verdict = m; const z = document.querySelector(".essais"); if (z) montrerVerdict(z); } else if (m.t === "avis") { avisTexte = m.texte; const z = document.querySelector("#avis-lien"); if (z) z.textContent = m.texte; } } },
  vues: {
    /* ---------- avant la partie ---------- */
    source(z, v, envoyer) { z.append(el("h2", null, "Quelle musique ce soir ?"), el("div", { class: "sources-tel" }, v.sources.map((s) => el("button", { "data-source": s.id, disabled: !s.ok, onclick: () => envoyer({ t: "source", id: s.id }) }, el("i", { "aria-hidden": "true" }, s.icone), el("b", null, s.nom), el("span", null, s.ok ? s.texte : "Pas d'Internet sur la télé"))))); },
    pret(z, v, envoyer) { z.classList.add("milieu"); z.append(el("div", { class: "v-icone" }, "💿"), el("h1", null, v.titre), el("p", null, v.texte), v.ok ? el("button", { class: "v-bouton grand rouge", id: "commencer", onclick: () => envoyer({ t: "commencer" }) }, "C'est parti") : ""); },
    proposer(z, v, envoyer, o) {
      const reste = v.max - v.miens.length, champ = el("input", { name: "lien", type: "url", inputmode: "url", autocomplete: "off", placeholder: "https://youtu.be/…", "aria-label": "Lien YouTube" });
      const go = () => { const t = champ.value.trim(); if (!t) { champ.focus(); return; } avisTexte = null; envoyer({ t: "lien", texte: t.slice(0, 400) }); champ.value = ""; o.memo.texte = ""; champ.blur(); o.vibrer(15); };
      champ.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
      z.append(el("h2", null, "Ajoute ton morceau"), el("p", null, "Dans YouTube : Partager, puis Copier le lien. Colle-le ici."));
      if (reste > 0) { z.append(champ, el("button", { class: "v-bouton grand rouge", id: "envoyer-lien", onclick: go }, "Envoyer")); if (navigator.clipboard && navigator.clipboard.readText && window.isSecureContext) z.append(el("button", { class: "v-bouton blanc", onclick: async () => { try { champ.value = await navigator.clipboard.readText(); go(); } catch (e) { champ.focus(); } } }, "Coller et envoyer")); } else z.append(envoye(v.max + " morceaux envoyés, c'est le maximum"));
      z.append(el("p", { class: "petit", id: "avis-lien", role: "status" }, avisTexte || (v.miens.length ? "Encore " + reste + " possible" + (reste > 1 ? "s" : "") : "Sur ton morceau, tu regardes les autres chercher.")));
      if (v.miens.length) z.append(el("ul", { class: "miens" }, v.miens.map((m) => el("li", null, el("span", null, { ok: "✅", erreur: "⛔" }[m.etat] || "⏳"), el("span", null, m.titre, m.raison ? el("small", null, m.raison) : null)))));
      if (v.chef) z.append(el("div", { class: "bas" }, v.ok ? el("button", { class: "v-bouton vert large", id: "commencer", onclick: () => envoyer({ t: "commencer" }) }, "Lancer avec " + v.prets + (v.prets > 1 ? " morceaux" : " morceau")) : el("p", { class: "petit" }, "Tu pourras lancer quand un morceau sera prêt.")));
    },
    equipe(z, v) { z.classList.add("milieu"); z.append(el("p", null, "Tu joues avec"), el("div", { class: "bandeau-equipe", style: { background: v.couleur } }, el("h1", null, v.nom)), el("p", null, v.avec.length ? "Avec " + v.avec.join(", ") : "Tu portes l'équipe à toi seul !")); },
    /* ---------- répondre ---------- */
    reponses(z, v, envoyer, o) {
      if (o.memo.serie !== v.serie) { o.memo.serie = v.serie; o.memo.fait = undefined; } // extrait plus long : on peut répondre de nouveau
      const fait = o.memo.fait ?? v.choisi, deja = fait != null || v.trouve;
      z.append(v.palier ? el("div", { class: "etiquette or" }, v.trouve ? "Trouvé, +" + v.gagne + " !" : "Extrait " + v.palier + " : " + PTS(v.vaut)) : el("h2", null, "C'est quoi ?"), el("div", { class: "v-reponses" + (v.choix.length > 4 ? " six" : "") + (deja ? " fait" : "") }, v.choix.map((t, i) => el("button", { class: "v-reponse" + (fait === i ? " oui" : "") + (t.length > 46 ? " longue" : ""), "data-i": i, style: { "--f": COULEURS[i] }, disabled: deja || v.barres.includes(i), onclick: (e) => { if (o.memo.fait != null) return; o.memo.fait = i; envoyer({ t: "rep", m: v.m, i, d: h.dater(e) }); o.vibrer(15); o.redessiner(); } }, el("b", null, "ABCDEF"[i]), el("span", null, t)))), deja ? envoye(v.trouve ? "Bien entendu !" : "C'est noté") : "");
    },
    ecrire(z, v, envoyer, o) {
      if (o.memo.m !== v.m) { o.memo.m = v.m; verdict = null; } const fini = v.trouve && v.auteur !== false;
      const champ = el("input", { name: "titre", autocomplete: "off", autocapitalize: "sentences", spellcheck: "false", maxlength: 80, enterkeyhint: "send", placeholder: v.trouve ? "L'artiste ?" : "Le titre…", "aria-label": "Ta réponse" }), zEssais = el("div", { class: "essais" });
      const go = (e) => { const t = champ.value.trim(); if (!t) { champ.focus(); return; } envoyer({ t: "ecrit", m: v.m, texte: t, d: h.dater(e) }); champ.value = ""; champ.focus(); o.vibrer(12); };
      champ.addEventListener("keydown", (e) => { if (e.key === "Enter") go(e); });
      z.append(el("h2", null, fini ? "Bravo !" : v.trouve ? "Titre trouvé ! Et l'artiste ?" : "Écris le titre")); if (!fini) z.append(champ, el("button", { class: "v-bouton grand rouge", id: "envoyer", onpointerdown: (e) => e.preventDefault(), onclick: go }, "Envoyer")); z.append(zEssais);
      if (!fini) z.append(el("p", { class: "petit" }, v.auteur === false && !v.trouve ? "L'artiste rapporte 3 points de plus. Les petites fautes passent." : "Les petites fautes passent. Autant d'essais que tu veux.")); montrerVerdict(zEssais);
    },
    buzzer(z, v, envoyer, o) {
      const b = el("button", { class: "buzzer" + (o.memo.buzz ? " parti" : ""), id: "buzzer", disabled: !!o.memo.buzz }, "BUZZ"); z.classList.add("buzz");
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); if (b.disabled) return; o.memo.buzz = true; b.disabled = true; b.classList.add("parti"); o.vibrer(40); h.appuyer(v.id, e, () => { o.memo.buzz = false; b.disabled = false; b.classList.remove("parti"); }); }); z.append(b);
    },
    parle(z, v, envoyer) { z.classList.add("milieu"); z.append(el("h1", null, "À toi !"), el("p", null, "Dis le titre à voix haute."), v.dit ? el("button", { class: "v-bouton grand rouge", id: "dit", onclick: () => envoyer({ t: "dit", m: v.m }) }, "Je l'ai dit") : ""); },
    /* ---------- juger ---------- */
    dj(z, v) { z.classList.add("milieu"); z.append(el("div", { class: "etiquette" }, v.fredonne ? "À toi de fredonner" : "Tu es le DJ"), secret(v), el("p", null, v.fredonne ? "Sans dire un mot ! 5 points pour toi si quelqu'un trouve." : "Cache ton écran. Quand quelqu'un buzze, écoute sa réponse et juge.")); },
    juge(z, v, envoyer, o) { z.classList.add("milieu"); z.append(el("p", null, v.qui + " répond. Il fallait dire :"), secret(v), duo(v, envoyer, o, "juge", ["Oui !", "Raté"])); },
    vote(z, v, envoyer, o) { z.classList.add("milieu"); z.append(el("h2", null, v.qui + " a dit ça ?"), secret(v), duo(v, envoyer, o, "vote", ["Oui", "Non"])); },
    secret(z, v, envoyer) {
      const champ = el("input", { name: "libre", maxlength: 60, autocomplete: "off", placeholder: "Ou un autre titre…", "aria-label": "Un autre titre" }), go = () => { const t = champ.value.trim(); if (t) envoyer({ t: "secret", m: v.m, texte: t }); else champ.focus(); }; champ.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
      z.append(el("h2", null, "Que vas-tu fredonner ?"), el("p", { class: "petit" }, "Cache ton écran !"), el("div", { class: "v-reponses", style: { flex: "none" } }, v.idees.map((t, i) => el("button", { class: "v-reponse", "data-i": i, style: { "--f": COULEURS[i] }, onclick: () => envoyer({ t: "secret", m: v.m, i }) }, el("b", null, "♪"), el("span", null, t)))), champ, el("button", { class: "v-bouton blanc", onclick: go }, "Choisir ce titre"));
    },
    /* ---------- après ---------- */
    revele(z, v, envoyer) {
      z.classList.add("milieu"); const t = v.annulee ? "On passe au suivant" : v.mien ? "Ton morceau !" : v.trouve ? "Bien joué !" : v.dj ? "Bien jugé" : v.gain < 0 ? "Aïe" : "Ce sera la prochaine";
      z.append(el("h1", null, t), v.mien || v.annulee ? "" : el("div", { class: "points-geant" + (v.gain > 0 ? "" : " zero") }, (v.gain > 0 ? "+" : v.gain < 0 ? "−" : "") + Math.abs(v.gain)), v.titre ? el("div", { class: "titre-secret" }, el("b", null, v.titre), el("span", null, v.auteur)) : "", v.propose ? el("p", null, "Proposé par " + v.propose) : "", el("p", { class: "petit" }, "Total : " + PTS(v.points)), v.suite ? el("button", { class: "v-bouton blanc", id: "suite", onclick: () => envoyer({ t: "suite" }) }, "Suite") : "");
    },
    points(z, v, envoyer) { z.classList.add("milieu"); z.append(el("div", { class: "rang" }, String(v.rang), el("small", null, v.rang === 1 ? "er" : "e")), el("h2", null, PTS(v.points)), v.equipe ? el("p", null, v.equipe.nom + " : " + PTS(v.equipe.points)) : el("p", null, "sur " + v.sur + " joueurs"), v.suite ? el("button", { class: "v-bouton blanc", id: "suite", onclick: () => envoyer({ t: "suite" }) }, "Suite") : ""); }
  }
});
const h = creerHorloge(man.envoyer);
const secret = (v) => el("div", { class: "titre-secret" }, el("b", null, v.titre), v.auteur ? el("span", null, v.auteur) : null);
function duo(v, envoyer, o, t, noms) { const fait = o.memo.fait ?? v.choisi, b = (ok, nom, c) => el("button", { class: c + (fait === ok ? " oui" : ""), "data-ok": String(ok), onclick: () => { if (o.memo.fait === ok) return; o.memo.fait = ok; envoyer({ t, m: v.m, ok }); o.vibrer(15); o.redessiner(); } }, nom); return el("div", { class: "duo" + (fait != null ? " fait" : "") }, b(true, noms[0], "v"), b(false, noms[1], "f")); }
function montrerVerdict(z) { if (!verdict) return z.replaceChildren(); const t = { oui: "Oui, c'est ça !", auteur: "Oui pour l'artiste ! +3", presque: "Presque ! Encore un effort", non: "Ce n'est pas ça" }[verdict.v]; z.replaceChildren(el("div", { class: "verdict " + verdict.v }, t), verdict.v === "oui" ? "" : el("p", { class: "petit" }, "« " + verdict.texte + " »")); }
window.MUSIQUE_TEL = { h, man };
