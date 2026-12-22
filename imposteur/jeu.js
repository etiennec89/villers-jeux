/* L'imposteur, écran télé : une table de jeu au casino, la nuit. Les règles sont dans regles.js.
   L'écran est dessiné UNIQUEMENT à partir de publique(E) : aucun mot ni rôle n'y figure avant sa révélation.
   Barre d'espace : passer à l'étape suivante. Captures : ?demo=8&phase=vote (voir le bas du fichier). */
import { creerSalle, el, portrait, pluriel } from "../commun/partie.js";
import * as R from "./regles.js";
import { THEME } from "./mots.js";
import { dessin, NOMS } from "./dessins.js";

const zone = document.getElementById("jeu"), Q = new URLSearchParams(location.search);
let E = null, tempo = null, attente = null, depuis = 0; // la partie, le minuteur de l'étape, le passage anticipé en cours, le début de l'étape

const salle = creerSalle({
  jeu: "imposteur", titre: "L'Imposteur", accroche: "Tout le monde a le même mot. Enfin, presque tout le monde…", min: 3, max: 16,
  options: [
    { id: "manches", nom: "Manches", valeurs: [3, 5, 8], defaut: 3 },
    { id: "indices", nom: "Indices", valeurs: [{ v: "voix", nom: "À voix haute" }, { v: "ecrit", nom: "Écrits" }], defaut: "voix" },
    { id: "intrus", nom: "Intrus", valeurs: [{ v: "surprise", nom: "Surprise" }, { v: "voisin", nom: "Imposteur" }, { v: "mouette", nom: "Mouette" }], defaut: "surprise" },
    { id: "debat", nom: "Débat", valeurs: [{ v: 40, nom: "Court" }, { v: 60, nom: "Normal" }, { v: 100, nom: "Long" }], defaut: 60 }
  ],
  sur: {
    lancer(joueurs, options) { ouvrir(R.creerPartie(joueurs.map((j) => j.cle), options, { utilises: dejaVus() })); },
    reprendre(joueurs, options, m) { if (joueurs.length < 3) { salle.finir(); return salle.annonce("Il faut être au moins 3 pour reprendre"); } ouvrir(R.creerPartie(joueurs.map((j) => j.cle), options, m)); },
    message(j, m) {
      if (!E) return; const r = R.message(E, j.cle, m);
      if (r === "contient") return salle.envoyer(j, { t: "contient" });
      if (r === "dit") return suivant();
      if (!r) return;
      if (m.t === "accuse" && m.pour) salle.son("clic", salle.joueur(m.pour).numero); else if (m.t === "mimique") salle.son("clic", m.v === "louche" ? -5 : 4); else if (m.t !== "pret" || m.v !== false) salle.son("point", j.numero % 8);
      salle.vue(j, vue(j)); majSieges(); majCentre(); verifier();
    },
    arrivee(j) { salle.annonce(j.nom + " est de retour"); if (E && R.parleur(E) === j.cle) { clearTimeout(attente); attente = null; } majSieges(); verifier(); }, depart(j) { salle.annonce(j.nom + " a perdu le réseau, sa place est gardée"); majSieges(); verifier(); },
    retour() { fermer(); }
  }
});
const nom = (c) => (salle.joueur(c) || { nom: "?" }).nom, present = (c) => { const j = salle.joueur(c); return !!j && j.connecte; };
const gens = (l) => salle.fiches(l).map(({ cle, nom: n, char, couleur, type }) => ({ cle, nom: n, char, couleur, type }));
function vue(j) { const v = R.vuePour(E, j.cle, tempo ? tempo.fin : undefined); if (v.cles) { v.liste = gens(v.cles); delete v.cles; } if (v.parleur) v.parleur = gens([v.parleur])[0]; if (v.type === "bravo" || v.type === "attente") v.titre = v.titre || "Regarde la télé"; return v; }

/* ================= déroulé ================= */
function ouvrir(partie) { E = partie; zone.hidden = false; batir(); if (E.phase === "fin") return terminer(); etape(); }
function fermer() { retenir(); clearTimeout(attente); attente = null; tempo = null; E = null; zone.hidden = true; zone.replaceChildren(); sieges.clear(); }
function etape() {
  clearTimeout(attente); attente = null; if (tempo) tempo.arreter(); depuis = performance.now();
  const s = R.duree(E), muet = E.phase === "projecteur"; tempo = null;
  if (muet) { const n = E.n; attente = setTimeout(() => { attente = null; if (E && E.n === n) suivant(); }, s * 1000); } else tempo = salle.minuteur(s, { fin: () => { tempo = null; suivant(); } });
  dessiner(); salle.vueTous(vue); ambiance(); verifier();
}
/* tout le monde a répondu, ou celui qu'on attend n'a plus de réseau : un court instant, puis on avance */
function verifier() {
  if (!E || attente) return; const n = E.n, dans = R.patience(E, present, performance.now() - depuis); if (dans == null) return;
  attente = setTimeout(() => { attente = null; if (E && E.n === n && R.patience(E, present) != null) suivant(); }, dans);
}
function suivant() {
  if (!E) return; const derniere = E.manche + 1 === E.total && ["verite", "regles", "reprise"].includes(E.phase);
  R.suite(E, Math.random, derniere && Math.random() < 0.3 ? paireDesMaries() : undefined);
  if (E.phase === "donne" || E.phase === "verite") salle.memoriser(R.memoire(E));
  if (E.phase === "verite") { retenir(); for (const c of E.joueurs) salle.joueur(c).score = E.points[c]; }
  E.phase === "fin" ? terminer() : etape();
}
/* les mots déjà joués sur cette télé : une soirée de plusieurs parties ne retombe pas dessus. Noté une fois la manche finie, jamais pendant. */
const VUS = "villers-imposteur-deja";
function dejaVus() { try { const l = JSON.parse(localStorage.getItem(VUS)); return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; } catch (e) { return []; } }
function retenir() { if (E) try { localStorage.setItem(VUS, JSON.stringify(E.utilises)); } catch (e) { /* navigation privée */ } }
/* clin d'œil privé : à la dernière manche, les deux mots peuvent être les prénoms du couple (commun/mariage.js, neutre sans .env) */
function paireDesMaries() { const m = window.VILLERS_MARIAGE; return m && m.actif && m.prenoms.length === 2 ? { a: m.prenoms[0], b: m.prenoms[1], theme: "mariage" } : undefined; }
function terminer() {
  const c = R.classement(E), m = window.VILLERS_MARIAGE; if (tempo) tempo.arreter(); tempo = null; clearTimeout(attente); attente = null;
  salle.resultats({ titre: c.length > 1 && c[0].points === c[1].points ? "Bluff à égalité !" : nom(c[0].cle) + " mène le bal !", texte: m && m.phrase ? m.phrase() : "", classement: c });
}
function ambiance() {
  const p = R.publique(E);
  if (E.phase === "donne") salle.son("vague"); else if (E.phase === "parole") { salle.son("arrivee", p.i % 5); salle.vibrer(p.parleur, [60, 50, 60]); }
  else if (E.phase === "debat") salle.son("surprise"); else if (E.phase === "vote" || E.phase === "departage") { salle.son("lancer"); E.joueurs.forEach((c) => salle.vibrer(c, 40)); }
  else if (E.phase === "projecteur") { const x = p.projecteur; if (!x.cle) salle.son("rate"); else if (!x.role) { salle.son("tambour"); salle.vibrer(x.cle, [30, 60, 30, 60, 90]); } else salle.son(x.role === "bande" ? "rate" : "bien"); }
  else if (E.phase === "verite") { salle.son("surprise"); for (const c in p.gains) if (p.gains[c] >= 3) salle.vibrer(c, [30, 40, 30]); }
}
addEventListener("keydown", (e) => { if (e.code === "Space" && !e.repeat && E && salle.phase === "jeu" && !document.querySelector(".v-voile")) { e.preventDefault(); suivant(); } });

/* ================= la scène ================= */
let decor = null, centre = null, lampe = null, veille = null, bandeau = null, sigCentre = ""; const sieges = new Map(); // cle → { e, sig }
function batir() {
  sieges.clear(); sigCentre = ""; lampe = el("div", { class: "i-lampe" }); centre = el("div", { class: "i-centre" }); bandeau = el("div", { class: "i-manche" }); veille = el("div", { class: "i-veille" });
  const etoiles = el("div", { class: "i-ciel" }, Array.from({ length: 26 }, (_, i) => el("i", { style: { left: (i * 61.8) % 100 + "%", top: (i * i * 7.3 + i * 38.2) % 100 + "%", animationDelay: -(i * 1.3) % 5 + "s" } })));
  decor = el("div", { class: "i-scene" },
    el("div", { class: "i-salle" }, [0, 1, 2].map(() => el("div", { class: "i-baie" }))), etoiles, el("div", { class: "i-lune" }), el("div", { class: "i-rideau g" }), el("div", { class: "i-rideau d" }), el("div", { class: "i-lambrequin" }),
    el("div", { class: "i-table" }, el("div", { class: "i-tapis" })), centre, lampe);
  zone.replaceChildren(decor, bandeau, veille, el("div", { class: "i-aide" }, "Espace : étape suivante"));
}
/* places à égale distance le long de la table, dans l'ordre de parole, en partant du haut à gauche et dans le sens des aiguilles */
const RX = 40, RY = 19.2, CX = 50, CY = 30.4;
function places(n) {
  const N = 720, s = [0], pt = (i) => { const a = -Math.PI / 2 + (i / N) * 2 * Math.PI; return [Math.cos(a) * RX, Math.sin(a) * RY]; };
  for (let i = 1; i <= N; i++) { const [a, b] = pt(i - 1), [c, d] = pt(i); s.push(s[i - 1] + Math.hypot(c - a, d - b)); }
  const decale = n % 2 ? 0 : 0.5; return Array.from({ length: n }, (_, k) => { const cible = ((k + decale - Math.floor((n - 1) / 6) + n) % n) / n * s[N]; let i = s.findIndex((x) => x >= cible); if (i < 0) i = 0; const [x, y] = pt(i); return { x: CX + x, y: CY + y, dx: -x / RX, dy: -y / RY }; });
}
function dessiner() { const p = R.publique(E); zone.dataset.phase = p.phase; bandeau.replaceChildren(...(p.manche ? [el("b", null, "Manche " + p.manche + " / " + p.total), p.theme && p.phase !== "regles" ? el("span", null, THEME[p.theme].icone + " " + THEME[p.theme].nom) : ""] : [])); bandeau.hidden = !p.manche; majSieges(true); majCentre(true); }

function majSieges(nouveau) {
  if (!E || !decor) return; const p = R.publique(E), n = p.ordre.length, P = places(n), t = n <= 8 ? 8.6 : n <= 12 ? 7.4 : 6.5;
  decor.style.setProperty("--p", `calc(var(--u) * ${t})`); decor.classList.toggle("serre", n > 12);
  const surLui = p.phase === "parole" ? p.parleur : null, i0 = surLui ? p.ordre.indexOf(surLui) : -1; lampe.classList.toggle("on", !!surLui); if (surLui) lampe.style.transform = `translate(calc(var(--u) * ${P[i0].x - 110}), calc(var(--u) * ${P[i0].y - 70}))`;
  p.ordre.forEach((c, k) => {
    const j = salle.joueur(c); if (!j) return; let s = sieges.get(c); if (!s) { sieges.set(c, s = { e: el("div", { class: "i-siege", "data-cle": c }), sig: "" }); decor.insertBefore(s.e, centre); }
    const q = P[k]; s.e.style.transform = `translate(calc(var(--u) * ${q.x.toFixed(2)}), calc(var(--u) * ${q.y.toFixed(2)}))`;
    const role = p.connus ? p.connus[c] : null, ind = (p.indices && p.indices[c]) || [], mim = p.mimiques && p.mimiques[c], accuse = p.accuse ? Object.keys(p.accuse).filter((x) => p.accuse[x] === c) : [];
    const coche = p.phase === "donne" ? p.vus.includes(c) : p.votants ? p.votants.includes(c) : ["regles", "reprise", "debat", "verite"].includes(p.phase) && p.prets.includes(c), pense = p.ecrit && p.phase === "parole" && c !== surLui && p.brouillons.includes(c);
    const etat = { role, ind, mim, accuse, coche, pense, actif: c === surLui, flou: !!(p.candidats && !p.candidats.includes(c)), gain: p.gains ? p.gains[c] || 0 : null, pts: p.points[c], la: j.connecte, nom: j.nom, carte: p.theme && !(p.ecrit && ind.length), cherche: !!(p.cherchent && p.cherchent.includes(c)) }, sig = JSON.stringify(etat);
    if (sig === s.sig) return; s.sig = sig;
    s.e.className = "i-siege" + (etat.actif ? " actif" : "") + (etat.flou ? " flou" : "") + (etat.la ? "" : " absent") + (role && role !== "bande" ? " intrus" : "") + (q.dy < 0 ? " bas" : "");
    const od = { left: `calc(var(--u) * ${(q.dx * (t * 0.5 + 4.4)).toFixed(2)})`, top: `calc(var(--u) * ${(q.dy * (t * 0.5 + 3.9) + (q.dy > 0 ? 1.1 * q.dy : 0)).toFixed(2)})` };
    // les indices écrits : à côté du portrait sur les bords gauche et droit, en face en haut et en bas de la table
    const cote = Math.abs(q.dy) < 0.8, oi = cote ? { left: `calc(var(--u) * ${(Math.sign(q.dx) * (t * 0.5 + 0.9)).toFixed(2)})`, top: `calc(var(--u) * ${(q.dy * (n > 12 ? 10 : 5)).toFixed(2)})`, transform: `translate(${q.dx > 0 ? 0 : -100}%, -50%)`, alignItems: q.dx > 0 ? "flex-start" : "flex-end" }
      : { left: `calc(var(--u) * ${(q.dx * 3).toFixed(2)})`, top: `calc(var(--u) * ${(q.dy > 0 ? t * 0.5 + 2.6 : -t * 0.5 - (mim && (mim.colle || mim.louche) || accuse.length ? 1.9 : 0.8)).toFixed(2)})`, transform: `translate(-50%, ${q.dy > 0 ? 0 : -100}%)` };
    s.e.replaceChildren(...[
      el("div", { class: "tete" }, portrait(j), coche ? el("span", { class: "coche" }, "✓") : pense ? el("span", { class: "coche pense" }, "✎") : null, etat.gain != null ? el("span", { class: "gain" + (etat.gain ? "" : " zero") }, "+" + etat.gain) : null, etat.cherche ? el("span", { class: "coche pense" }, "?") : null),
      el("div", { class: "plaque" }, el("span", null, j.nom), p.manche ? el("b", null, etat.pts) : null),
      !accuse.length && mim && (mim.colle || mim.louche) && ["parole", "debat", "vote", "departage"].includes(p.phase) ? el("div", { class: "mimiques" }, mim.colle ? el("span", { class: "colle" }, "👍 " + mim.colle) : null, mim.louche ? el("span", { class: "louche" }, "🤨 " + mim.louche) : null) : null,
      role ? el("div", { class: "i-carte face " + role, style: od }, dessin(role)) : etat.carte ? el("div", { class: "i-carte", style: od }) : null,
      !role && ind.length ? el("div", { class: "i-indices", style: oi }, ind.map((t) => el("span", { class: t ? "" : "rien" }, t || "(silence)"))) : null,
      accuse.length ? el("div", { class: "i-doigts" }, el("em", null, "👉"), accuse.slice(0, 4).map((a) => { const x = salle.joueur(a); return x ? portrait(x) : null; }), accuse.length > 4 ? el("b", null, "+" + (accuse.length - 4)) : null) : null
    ].filter(Boolean));
  });
}

/* ================= le milieu de la table ================= */
const gros = (t, c = "") => el("h2", { class: "v-titre " + c }, t), sous = (...t) => el("p", null, ...t);
function majCentre(nouveau) {
  if (!E || !centre) return; const p = R.publique(E), c = CENTRE[p.phase]; if (!c) return; const contenu = c(p).flat().filter(Boolean), boite = el("div", { class: "i-boite " + p.phase }, contenu), sig = boite.outerHTML; if (!nouveau && sig === sigCentre) return; sigCentre = sig;
  if (nouveau) boite.classList.add("neuf"); const v = ["projecteur", "regles", "reprise", "verite"].includes(p.phase); (v ? veille : centre).replaceChildren(boite); (v ? centre : veille).replaceChildren(); veille.className = "i-veille" + (v ? " on " + p.phase : "");
}
const combien = (n) => (n === 1 ? "1 intrus est à la table" : n + " intrus sont à la table");
const CENTRE = {
  regles: (p) => [el("div", { class: "v-panneau i-regles" }, gros("Comment on joue"), el("div", { class: "trois" },
    [["bande", "Un mot secret", "Il est sur ton téléphone. Toute la bande a le même, sauf " + (p.nb === 1 ? "un intrus" : p.nb + " intrus") + "."], ["mouette", "Un indice chacun", p.ecrit ? "Écris de quoi rassurer la bande, sans en dire trop à l'intrus." : "À voix haute : de quoi rassurer la bande, sans en dire trop à l'intrus."], ["imposteur", "Démasquez !", "L'imposteur a un mot voisin et ne le sait pas. La Mouette n'a pas de mot du tout."]].map(([d, t, x], i) => el("div", { class: "v-carte", style: { "--k": i } }, dessin(d), el("h3", { class: "v-titre" }, t), el("p", null, x)))), el("p", { class: "pied" }, p.prets.length ? p.prets.length + " / " + p.ordre.length + " prêts" : "Touchez « C'est compris » sur vos téléphones"))],
  reprise: () => [el("div", { class: "v-panneau i-regles" }, gros("On reprend !"), sous("Les points sont gardés, la manche interrompue est redistribuée."))],
  donne: (p) => [gros("Regarde ton mot"), sous("Sur ton téléphone, garde le doigt appuyé. Personne ne doit le voir !"), el("div", { class: "i-pastille" }, combien(p.nb))],
  parole: (p) => {
    const x = p.parleur, pre = p.ecrit && dernierIndice(p), t = p.tours > 1 ? "Tour " + (p.tour + 1) + " sur " + p.tours : "Un indice chacun";
    return [pre ? el("div", { class: "i-dernier" }, portrait(salle.joueur(pre.c)), el("q", null, pre.t || "…")) : el("div", { class: "i-pastille" }, t), gros("À toi, " + nom(x) + " !", "nom"), pre ? null : sous(p.ecrit ? "Écris ton indice" : "Un mot ou une courte phrase, mais jamais ton mot secret")];
  },
  debat: (p) => [gros("Qui bluffe ?"), sous("Débattez, et montrez du doigt sur vos téléphones"), el("div", { class: "i-pastille" }, p.prets.length ? p.prets.length + " / " + p.ordre.length + " prêts à voter" : combien(p.nb))],
  vote: (p) => [el("div", { class: "i-urne" }), gros("Vote secret"), sous(p.nb === 1 ? "Désigne l'intrus" : "Désigne les " + p.nb + " intrus"), el("div", { class: "i-pastille" }, p.votants.length + " / " + p.ordre.length + (p.votants.length > 1 ? " ont voté" : " a voté"))],
  departage: (p) => [gros("Égalité !"), sous("Votez encore, entre " + liste(p.candidats.map(nom))), el("div", { class: "i-pastille" }, p.votants.length + " / " + p.ordre.length)],
  projecteur: (p) => {
    const x = p.projecteur; if (!x.cle) return [gros("Le doute plane…"), sous("Pas de coupable désigné : les intrus filent dans la nuit.")];
    const j = salle.joueur(x.cle);
    return [el("div", { class: "i-suspect" + (x.role ? " su " + x.role : "") }, portrait(j), x.role ? dessin(x.role, "cachet") : null), gros(j.nom + (x.role ? "" : "…"), "nom"),
      x.role ? el("p", { class: "verdict " + x.role }, x.role === "bande" ? "était bien de la bande. Oups !" : x.role === "mouette" ? "est la Mouette ! Pas le moindre mot." : "est l'imposteur, sans le savoir !") : sous(pluriel(x.voix, "voix", "voix") + (x.sur > 1 ? " · suspect " + (x.rang + 1) + " sur " + x.sur : ""))];
  },
  rattrapage: (p) => [gros(liste(p.cherchent.map(nom)), "nom"), sous(p.cherchent.length > 1 ? "cherchent le mot de la bande…" : "cherche le mot de la bande…"), el("div", { class: "i-pastille" }, p.ontRepondu.length ? pluriel(p.ontRepondu.length, "réponse") + " sous enveloppe" : "Les autres : applaudissez votre préféré, et chut !")],
  verite: (p) => {
    const r = Object.values(p.roles), imp = p.ordre.filter((c) => p.roles[c] === "imposteur"), mou = p.ordre.filter((c) => p.roles[c] === "mouette"), libre = [...imp, ...mou].filter((c) => !p.suspects.includes(c));
    const bloc = (role, titre, mot, qui) => el("div", { class: "i-mot " + role }, el("small", null, titre), el("strong", { class: "v-titre", style: { "--n": Math.max(8, mot.length) } }, mot), qui ? el("div", { class: "qui" }, qui.map((c) => el("span", null, portrait(salle.joueur(c)), nom(c)))) : el("div", { class: "qui" }, r.filter((x) => x === "bande").length + " complices"));
    return [el("div", { class: "i-mots" }, bloc("bande", "Le mot de la bande", p.mot), imp.length ? bloc("imposteur", imp.length > 1 ? "Le mot des imposteurs" : "Le mot de l'imposteur", p.voisin, imp) : null, mou.length ? bloc("mouette", mou.length > 1 ? "Les Mouettes" : "La Mouette", "aucun mot", mou) : null),
      el("div", { class: "i-suite" }, Object.entries(p.essais).map(([c, x]) => el("p", { class: x.bon ? "bon" : "faux" }, nom(c) + " a tenté « " + x.texte + " » " + (x.bon ? "✓ bien joué !" : "✗"))), libre.length ? el("p", null, liste(libre.map(nom)) + (libre.length > 1 ? " passent" : " passe") + " entre les gouttes !") : el("p", null, "Coup de filet : tous les intrus sont démasqués !")),
      el("div", { class: "i-gains" }, p.ordre.slice().sort((a, b) => p.points[b] - p.points[a]).map((c) => el("span", null, portrait(salle.joueur(c)), el("em", null, nom(c)), el("i", null, p.gains[c] ? "+" + p.gains[c] : ""), el("b", null, p.points[c]))))];
  }
};
const liste = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " et " + l[l.length - 1]);
function dernierIndice(p) { const k = p.tour * p.ordre.length + p.i - 1; if (k < 0) return null; const c = p.ordre[k % p.ordre.length], l = p.indices[c]; return { c, t: l[Math.floor(k / p.ordre.length)] }; }

/* accès des tests : rien de secret ici */
window.IMPOSTEUR = { publique: () => E && R.publique(E), suivant };

/* ================= captures : ?demo=8&phase=verite&indices=ecrit&graine=3 ================= */
if (Q.has("demo")) {
  let g = +(Q.get("graine") || 3); const alea = () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; }; const mots = ["ça mouille", "au bout de la digue", "plutôt le matin", "ça brille", "j'en ai deux", "attention les doigts", "avec du beurre", "en vacances", "mon grand-père", "ça tourne", "très normand", "jamais seul"];
  while (salle.joueurs.length < Math.max(3, +Q.get("demo") || 8)) window.VILLERS_SALLE.ajouterBot();
  if (Q.has("intrus")) salle.options.intrus = Q.get("intrus"); if (Q.has("indices")) salle.options.indices = Q.get("indices"); const but = Q.get("phase") || "debat", stop = +(Q.get("etape") || 0);
  setTimeout(() => {
    salle.lancer(); let k = 0;
    while (E && E.phase !== but && k++ < 400) { remplir(); R.suite(E, alea); }
    if (but === "parole") for (let i = 0; i < (+Q.get("i") || 2); i++) { remplir(); R.suite(E, alea); } if (but === "projecteur") for (let i = 0; i < stop; i++) R.suite(E, alea);
    if (but === "fin") return terminer(); remplir(0.6); clearTimeout(attente); attente = -1; if (tempo) tempo.arreter(); dessiner(); // image figée
    function remplir(part = 1) {
      const M = E.M; if (!M) return; for (const c of E.joueurs) { if (alea() > part) continue; const autres = E.joueurs.filter((x) => x !== c), un = () => autres[Math.floor(alea() ** 2 * autres.length)];
        R.message(E, c, { t: "vu" }); if (E.phase === "parole") { R.message(E, c, { t: "indice", n: M.indices[c].length, texte: mots[Math.floor(alea() * mots.length)] }); R.message(E, c, { t: "mimique", pour: R.parleur(E), v: alea() < 0.6 ? "colle" : "louche" }); }
        R.message(E, c, { t: "accuse", pour: un() }); if (E.phase === "vote") { const l = R.melanger(autres, alea).sort((a, b) => (M.roles[a] === "bande") - (M.roles[b] === "bande")); R.message(E, c, { t: "vote", n: E.n, pour: l.slice(0, M.nb) }); } R.message(E, c, { t: "texte", texte: alea() < 0.5 ? M.mot : "le vent" }); R.message(E, c, { t: "choix", choix: un() }); }
    }
  }, 300);
}
