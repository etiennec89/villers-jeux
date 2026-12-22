/* L'imposteur, téléphone. Le mot n'est écrit dans la page que tant que le doigt reste posé sur la carte. */
import { creerManette, el, portrait, pluriel, vues as KIT } from "../commun/manette-kit.js";
import { dessin } from "./dessins.js";

/* Un double appui ne doit pas annuler le premier : le même bouton est ignoré pendant un court instant. */
let dernierAppui = ["", 0];
const franc = (quoi, f) => { const t = performance.now(); if (dernierAppui[0] === quoi && t - dernierAppui[1] < 450) return; dernierAppui = [quoi, t]; f(); };
/* Minuteur à zéro : ce qui était prêt mais pas envoyé part tout seul juste avant (heure de la télé, voir manette-kit.js). À renvoyer par la vue. */
function filet(v, f) {
  if (typeof v.fin !== "number") return undefined;
  const reste = v.fin + (window.VILLERS_MANETTE.S.decalage || 0) - Date.now() - 900, t = reste > 0 ? setTimeout(f, reste) : 0; return () => clearTimeout(t);
}

/* ---------- le mot masqué ---------- */
let tenu = false, peindre = null; // « tenu » survit à un redessin : la télé peut changer la vue pendant que le doigt est posé
const lacher = () => { if (tenu) { tenu = false; if (peindre) peindre(); } };
for (const t of ["pointerup", "pointercancel", "blur", "pagehide"]) addEventListener(t, lacher); document.addEventListener("visibilitychange", lacher);
function carteMot(v, o, petite) {
  const b = el("button", { class: "m-mot" + (petite ? " petit" : ""), id: "m-mot", "aria-label": "Garder le doigt appuyé pour voir ton mot" });
  peindre = () => {
    if (!b.isConnected && b.dataset.pose) return; b.classList.toggle("vu", tenu);
    if (!tenu) return b.replaceChildren(el("span", { class: "main" }, "👆"), petite ? "Revoir mon mot" : "Garde le doigt appuyé", el("small", null, petite ? "Garde le doigt appuyé" : "Ton mot se cache dès que tu lâches"));
    if (v.mot) b.replaceChildren(el("small", null, "Ton mot"), el("span", { class: "secret", style: { "--n": Math.max(8, v.mot.length) } }, v.mot)); else b.replaceChildren(dessin("mouette"), "Tu es la Mouette !", el("small", null, petite ? "Pas de mot. Fais semblant." : "Tu n'as pas de mot. Écoute les autres et fais semblant."));
  };
  const montrer = () => { tenu = true; peindre(); o.vibrer(12); if (!o.memo.vu) { o.memo.vu = true; if (b.surVu) b.surVu(); } };
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); montrer(); }); b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !tenu) { e.preventDefault(); montrer(); } }); b.addEventListener("keyup", lacher);
  b.addEventListener("touchend", lacher); b.addEventListener("touchcancel", lacher); // si l'écran a changé sous le doigt, seule la carte d'origine est prévenue
  peindre(); b.dataset.pose = "1"; return b;
}
const theme = (v) => el("div", { class: "m-theme m-pleine" }, "Thème : " + v.theme), pret = (v, envoyer, p, texte, attente) => el("button", { class: "v-bouton grand m-pleine " + (v.pret ? "vert" : "rouge"), id: "m-pret", onclick: () => franc("pret" + p, () => envoyer({ t: "pret", p, v: !v.pret })) }, v.pret ? attente : texte);
const large = (z) => z.classList.add("milieu", "m-large");

creerManette({
  jeu: "imposteur", titre: "L'Imposteur", orientation: "portrait",
  sur: { message(m) { if (m.t === "contient") { window.VILLERS_MANETTE.avis("Ton indice contient ton mot ! Trouve autre chose.", 3500); window.VILLERS_MANETTE.vibrer([60, 40, 60]); } } },
  vues: {
    regles(z, v, envoyer) {
      large(z); if (v.p === "reprise") { KIT.attente(z, { icone: "🃏", titre: "On reprend la partie", texte: "Les points sont gardés." }); z.append(pret(v, envoyer, v.p, "Je suis là", "Prêt ✓")); return; }
      z.append(el("div", { class: "m-regles" }, [["bande", "Ton mot est secret. Toute la bande a le même, sauf " + (v.nb === 1 ? "un intrus." : v.nb + " intrus.")], ["mouette", (v.ecrit ? "Écris" : "Dis") + " un indice : assez clair pour la bande, assez flou pour l'intrus."], ["imposteur", "Et si ton mot n'était pas le bon ? L'imposteur ne sait pas qu'il l'est !"]].map(([d, t]) => el("div", { class: "v-carte" }, dessin(d), t))), pret(v, envoyer, v.p, "C'est compris", "Prêt ✓"));
    },
    donne(z, v, envoyer, o) {
      large(z); const c = carteMot(v, o); let fait = v.vu || o.memo.vu;
      const suite = el("button", { class: "v-bouton grand " + (v.vu ? "vert" : "rouge"), id: "m-vu", disabled: !fait, onclick: () => { if (!v.vu) envoyer({ t: "vu" }); } }, v.vu ? "Prêt ✓" : "J'ai vu mon mot"); c.surVu = () => { suite.disabled = false; };
      z.append(theme(v), c, suite, el("p", { class: "petit m-pleine" }, "Rien ne dit si ton mot est celui de la bande… " + (v.nb === 1 ? "Il y a 1 intrus." : "Il y a " + v.nb + " intrus.")));
    },
    parole(z, v, envoyer, o) {
      large(z); const mot = carteMot(v, o, true), ne = performance.now(); let champ = null;
      const ecrire = () => {
        champ = el("input", { name: "indice", maxlength: 24, placeholder: "Ton indice", autocomplete: "off", autocapitalize: "sentences", enterkeyhint: "send", value: v.prepare, "aria-label": "Ton indice" });
        const go = () => { const t = champ.value.trim(); if (!t) { o.avis("Écris un indice d'abord"); return; } champ.blur(); envoyer({ t: "indice", n: v.n, texte: t }); };
        champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
        return [champ, el("button", { class: "v-bouton grand " + (v.prepare ? "vert" : "rouge"), id: "m-envoyer", onclick: go }, v.prepare ? "Changer" : v.aToi ? "Donner l'indice" : "Préparer l'indice"), v.prepare && !v.aToi ? el("p", { class: "petit m-pleine" }, "Prêt : « " + v.prepare + " » partira à ton tour. Tu peux encore changer.") : null];
      };
      if (v.aToi) z.append(...[el("h1", { class: "m-toi m-pleine" }, "À toi !"), mot, ...(v.ecrit ? ecrire() : [el("button", { class: "v-bouton grand rouge", id: "m-dit", onclick: () => { if (performance.now() - ne > 500) envoyer({ t: "dit", n: v.tour }); } }, "C'est dit"), el("p", { class: "m-pleine" }, "Donne ton indice à voix haute, sans dire ton mot.")])].filter(Boolean));
      else {
        const mim = (m, t) => el("button", { class: "v-bouton blanc", "data-mimique": m, "aria-pressed": String(v.mimique === m), onclick: () => envoyer({ t: "mimique", pour: v.parleur.cle, v: m }) }, t), reste = v.dansCombien;
        z.append(...[el("div", { class: "m-qui m-pleine" }, portrait(v.parleur), el("h2", null, v.ecrit ? v.parleur.nom + " écrit" : "Écoute " + v.parleur.nom)), el("div", { class: "m-rang m-pleine" }, mim("colle", "👍 Ça colle"), mim("louche", "🤨 Louche")), mot, ...(v.ecrit && !v.fini ? ecrire() : [el("p", null, reste > 0 ? (reste === 1 ? "Prépare-toi, c'est bientôt à toi !" : "C'est à toi dans " + reste + " tours.") : v.tour + 1 < v.tours ? "Tu reparleras au prochain tour." : "Cherche qui n'a pas le même mot.")])].filter(Boolean));
      }
      return v.ecrit && v.aToi && !v.prepare ? filet(v, () => { const t = champ.value.trim(); if (t) envoyer({ t: "indice", n: v.n, texte: t }); }) : undefined;
    },
    debat(z, v, envoyer, o) {
      z.append(el("h2", null, "Qui bluffe ?"), el("p", { class: "petit" }, "Touche quelqu'un pour le montrer du doigt : tout le monde le verra sur la télé."),
        grille(v.liste, (j) => v.accuse === j.cle, (j) => franc("accuse" + j.cle, () => envoyer({ t: "accuse", pour: v.accuse === j.cle ? null : j.cle }))), carteMot(v, o, true), el("div", { class: "bas" }, pret(v, envoyer, "debat", "Passer au vote", "Prêt à voter ✓")));
    },
    vote(z, v, envoyer, o) {
      const choix = o.memo.choix || (o.memo.choix = (v.choisis || []).slice()), envoye = v.choisis && JSON.stringify(v.choisis.slice().sort()) === JSON.stringify(choix.slice().sort());
      const toucher = (j) => { const i = choix.indexOf(j.cle); if (i >= 0) choix.splice(i, 1); else { if (choix.length >= v.nb) choix.shift(); choix.push(j.cle); } o.vibrer(12); o.redessiner(); };
      if (!v.liste.length) { KIT.attente(z, { icone: "⚖️", titre: "Égalité !", texte: "C'est aux autres de trancher." }); return; }
      z.append(el("h2", null, v.departage ? "Égalité ! Vote encore" : v.nb === 1 ? "Qui est l'intrus ?" : "Qui sont les " + v.nb + " intrus ?"), el("p", { class: "petit" }, "Ton vote reste secret."), grille(v.liste, (j) => choix.includes(j.cle), (j) => franc("vote" + j.cle, () => toucher(j))),
        el("div", { class: "bas" }, el("button", { class: "v-bouton grand " + (envoye ? "vert" : "rouge"), id: "m-voter", disabled: choix.length !== v.nb, onclick: () => { if (!envoye) envoyer({ t: "vote", n: v.n, pour: choix.slice() }); } }, envoye ? "A voté ✓" : v.nb > 1 && choix.length < v.nb ? "Encore " + (v.nb - choix.length) : "Voter")));
      return filet(v, () => { if (!envoye && choix.length === v.nb) envoyer({ t: "vote", n: v.n, pour: choix.slice() }); });
    },
    texte(z, v, envoyer, o) { KIT.texte(z, v, envoyer, o); if (v.mot) z.append(carteMot(v, o, true)); return filet(v, () => { const c = z.querySelector("[name=texte]"), t = c && c.value.trim(); if (t) envoyer({ t: "texte", texte: t, cle: v.cle }); }); },
    bravo(z, v, envoyer, o) { KIT.joueurs(z, { titre: "Qui t'a le plus amusé ?", texte: "Un bravo peut rapporter un point. Et ne souffle pas le mot !", liste: v.liste, choisi: v.choisi, cle: v.cle }, envoyer, o); },
    verite(z, v, envoyer) {
      large(z);
      z.append(el("div", { class: "m-role m-pleine" }, dessin(v.role)), el("h2", { class: "m-pleine" }, v.role === "bande" ? "Tu étais de la bande" : (v.role === "mouette" ? "Tu étais la Mouette" : "C'était toi, l'imposteur !") + (v.pris ? "" : " Personne ne t'a eu.")),
        el("div", { class: "m-mots" }, el("div", null, "La bande", el("b", null, v.mot)), v.voisin ? el("div", null, v.role === "imposteur" ? "Toi" : "Mot voisin", el("b", null, v.voisin)) : null),
        el("div", null, el("div", { class: "m-gain" }, "+" + v.gain), el("p", { class: "petit" }, (v.detail.length ? v.detail.join(", ") + ". " : "") + "Total : " + pluriel(v.total, "point"))), pret(v, envoyer, "verite", v.derniere ? "Voir le podium" : "Manche suivante", "Prêt ✓"));
    }
  }
});
function grille(liste, oui, f) { return el("div", { class: "v-grille" }, liste.map((j) => el("button", { class: "v-choix-ami" + (oui(j) ? " oui" : ""), "aria-pressed": String(oui(j)), "data-choix": j.cle, onclick: () => f(j) }, portrait(j), el("span", { class: "nom" }, j.nom)))); }
