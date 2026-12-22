/* Le Dico des menteurs : écran télé. Les règles sont dans regles.js, les entrées dans contenu/, le reste (salle, joueurs,
   reconnexion, podium) vient du kit commun/partie.js.
   Tout texte de joueur passe par el() : nœud texte, jamais du HTML.
   Tests et réglages : ?rythme=0.4 accélère les scènes (pas les minuteurs) ; flèche droite = passer à la suite. */
import { creerSalle, el, portrait, pluriel } from "../commun/partie.js";
import * as R from "./regles.js";
import { ENTREES, PAR_ID, THEMES } from "./contenu/index.js";
import { bobard } from "./bobard.js";

const zone = document.getElementById("jeu"), LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", VUS = "menteurs_vus";
const RYTHME = Math.max(0.1, Math.min(2, +new URLSearchParams(location.search).get("rythme") || 1));
let P = null, E = null, options = {}, minuteur = null, suite = null, pas = [], uid = "", ecran = {};

const lireVus = () => { try { const v = JSON.parse(localStorage.getItem(VUS)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const noterVu = (id) => { try { localStorage.setItem(VUS, JSON.stringify([...lireVus().filter((x) => x !== id), id].slice(-180))); } catch (e) { /* navigation privée */ } };

const salle = creerSalle({
  jeu: "menteurs", titre: "Le Dico des menteurs", accroche: "Invente une fausse réponse, trouve la vraie, piège tes amis.",
  min: 3, max: 16,
  options: [
    { id: "tours", nom: "Tours", valeurs: [4, 6, 10], defaut: 6 },
    { id: "ecrire", nom: "Pour écrire", valeurs: [{ v: 45, nom: "45 s" }, { v: 75, nom: "75 s" }, { v: 120, nom: "2 min" }], defaut: 75 },
    { id: "theme", nom: "Thème", valeurs: [{ v: "tout", nom: "Mélange" }, { v: "normand", nom: "Normand" }, { v: "rare", nom: "Mots rares" }, { v: "oublie", nom: "Oubliés" }, { v: "anecdote", nom: "Insolite" }, { v: "proverbe", nom: "Proverbes" }], defaut: "tout" }
  ],
  sur: {
    lancer(joueurs, o) { options = o; P = R.creerPartie(joueurs.map((j) => j.cle), R.tirer(ENTREES, o.tours, { theme: o.theme, vus: lireVus() })); demarrer(); annonce(true); },
    reprendre(joueurs, o, m) {
      options = o; P = m; if (!P || !P.tours || !P.tours.every((id) => PAR_ID[id])) return salle.finir(); demarrer(); E = PAR_ID[P.tours[P.i]];
      ({ annonce: () => annonce(false), ecrire, voter, reveler: applaudir, applaudir, prix: scores, scores, fin })[P.phase](); // les points d'une révélation interrompue sont déjà comptés
    },
    message: recevoir,
    arrivee(j) { if (!P) return; vueDe(j); majGens(); }, depart() { if (!P) return; majGens(); verifier(); },
    retour() { arreter(); P = null; zone.hidden = true; zone.replaceChildren(); }
  }
});

/* ================= outils ================= */
const J = (cle) => salle.joueur(cle) || { cle, nom: "?", couleur: "#888", connecte: false };
const presents = () => P.joueurs.filter((c) => J(c).connecte);
const vueDe = (j) => { if (ecran.vue) salle.vue(j, ecran.vue(j.cle)); }, vues = (f) => { ecran.vue = f; salle.vueTous((j) => f(j.cle)); };
const garder = () => salle.memoriser(P);
const suitePhase = (p) => { P.phase = p; garder(); };
const cleTour = () => uid + "-" + P.i;
function arreter() { pas.forEach(clearTimeout); pas = []; suite = null; if (minuteur) { minuteur.arreter(); minuteur = null; } ecran = {}; }
const dans = (ms, f) => { pas.push(setTimeout(f, ms * RYTHME)); };
/* une scène : après « ms », ou tout de suite avec la flèche droite */
function puis(ms, f) { let fait = false; suite = () => { if (fait) return; fait = true; arreter(); f(); }; dans(ms, suite); }
/* « grace » : à zéro, on laisse arriver les dernières lettres tapées (le téléphone envoie son brouillon toutes les 0,9 s) */
function chrono(s, f, grace = 0) { minuteur = salle.minuteur(s, { fin: () => { const x = suite; if (x) grace ? (ecran.fini && ecran.fini(), pas.push(setTimeout(x, grace))) : x(); } }); let fait = false; suite = () => { if (fait) return; fait = true; arreter(); f(); }; return minuteur.fin; }
/* tout le monde a répondu : on n'attend pas la fin du minuteur */
function verifier() { if (!P || !ecran.pret || !suite) return; const l = presents(); if (l.length && l.every(ecran.pret) && !ecran.boucle) { const s = suite; ecran.boucle = true; dans(900, () => { if (P && ecran.pret && presents().every(ecran.pret)) s(); else ecran.boucle = false; }); } }
addEventListener("keydown", (e) => { if (P && salle.phase === "jeu" && e.code === "ArrowRight" && !e.repeat && suite && !document.querySelector(".v-voile")) { e.preventDefault(); suite(); } });
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];

/* ================= messages des téléphones ================= */
function recevoir(j, m) {
  if (!P || m.cle !== cleTour()) return; const c = j.cle;
  if (P.phase === "ecrire") {
    if (m.t === "brouillon") { R.brouillon(P, c, m.texte); garder(); return; }
    if (m.t === "rendre") { vueDe(j); return; } // page rechargée sans mémoire locale : on lui rend son brouillon
    if (m.t === "modifier") { R.modifier(P, c); ecran.etat[c] = ""; }
    else if (m.t === "ecrit") {
      const r = R.proposer(P, E, c, m.texte, m.garder === true); ecran.etat[c] = r === "ok" ? "" : r; ecran.essai[c] = (ecran.essai[c] || 0) + 1;
      if (r === "ok") salle.son("point", Object.keys(P.textes).length); else salle.vibrer(j, [60, 40, 60]);
    } else return;
    garder(); vueDe(j); presents().forEach((x) => { if (x !== c && R.aEcrit(P, x)) vueDe(J(x)); }); majGens(); verifier(); // rien à ceux qui écrivent encore : redessiner leur page ferait sauter le clavier
  } else if (P.phase === "voter" && m.t === "vote") {
    const avant = P.votes[c]; if (!R.voter(P, c, m.i)) return; if (avant === undefined) salle.son("point", Object.keys(P.votes).length); garder(); vueDe(j); majGens(); verifier();
  } else if (P.phase === "applaudir" && m.t === "bravo") {
    if (!R.applaudir(P, c, m.i)) return; salle.son("clic", 3 + P.options[m.i].bravos % 9); majBravos(m.i); garder(); if (!R.bravosRestants(P, c)) vueDe(j); verifier();
  }
}

/* ================= décor permanent : étagère, bandeau, pupitre des joueurs ================= */
let zTete, zScene, zGens, maitre;
function demarrer() {
  arreter(); uid = P.uid = P.uid || Math.random().toString(36).slice(2, 7); // les réponses en retard d'une autre partie sont ignorées
  zTete = el("header", { class: "tete" }); zScene = el("main", { class: "scene" }); zGens = el("footer", { class: "gens" }); maitre = bobard();
  zone.replaceChildren(el("div", { class: "mur", "aria-hidden": "true" }, etagere("g"), etagere("d")), zTete, zScene, zGens); zone.hidden = false;
}
/* rayonnages dessinés avec des blocs : couleurs, hauteurs et largeurs tirées d'une suite fixe */
function etagere(cote) {
  const C = ["#8f1c27", "#1b6a97", "#c08a00", "#125232", "#6b4630", "#cf2f3b", "#114a70", "#d9bd85", "#4b2d5e"]; let g = cote === "g" ? 7 : 23; const h = () => (g = (g * 73 + 41) % 997) / 997;
  return el("div", { class: "etagere " + cote }, Array.from({ length: 5 }, () => el("div", { class: "rayon" }, Array.from({ length: 11 }, () => el("i", { style: { background: C[Math.floor(h() * C.length)], height: 62 + h() * 34 + "%", flexGrow: 0.7 + h() * 0.9, transform: h() > 0.9 ? "rotate(-7deg)" : "none" } })))));
}
function tete(texte) { const t = THEMES[E.cat]; zTete.replaceChildren(el("div", { class: "plaque" }, el("b", null, "Tour " + (P.i + 1) + " / " + P.tours.length), el("span", null, t.icone + " " + t.nom), R.facteur(P) > 1 ? el("em", null, "points doublés") : null), texte ? el("div", { class: "sujet" }, texte) : ""); }
/* textes trop longs : on réduit la taille au lieu de couper (mesuré à l'écran, la police dépend de l'ordinateur) */
function reduire(e, deborde, min) { let t = parseFloat(getComputedStyle(e).fontSize); const u = Math.min(innerWidth / 100, innerHeight / 56.25); while (deborde() && t > min * u) { t *= 0.95; e.style.fontSize = t + "px"; } }
function ajuster() {
  const h = zScene.querySelector(".page:not(.phrase):not(.regles) h2"); if (h) { h.style.whiteSpace = "nowrap"; reduire(h, () => h.scrollWidth > h.clientWidth, 3); }
  const pg = zScene.querySelector(".page.phrase"); if (pg) { const t = pg.querySelector("h2"); reduire(t, () => pg.offsetHeight > zScene.clientHeight, 2); }
  zScene.querySelectorAll(".option").forEach((o) => { const t = o.querySelector(".texte"), dispo = o.clientHeight * 0.95; reduire(t, () => t.offsetHeight > dispo, 1.25); });
  const s = zTete.querySelector(".sujet"); if (s) reduire(s, () => s.scrollHeight > s.clientHeight + 1, 1.25);
}
addEventListener("resize", () => { if (!P || !zScene) return; zone.querySelectorAll(".option .texte, .sujet, .page h2").forEach((e) => { if (e.tagName !== "H2") e.style.fontSize = ""; }); ajuster(); });
/* la fiche du mot : comme un article de dictionnaire dont la définition manque */
const sujet = () => (E.trou ? el("div", null, phraseTrou(E.titre)) : [el("b", { class: "mot" }, E.titre), el("i", null, E.nature)]);
/* la même, une fois la vérité connue : elle reste affichée pendant les applaudissements (et après une télé rechargée en pleine révélation) */
const vraieDansPhrase = () => { const t = sansPoint(R.habiller(E.vraie, false)); return E.titre.startsWith("___") ? t : minuscule(t); };
const sujetResolu = () => (E.trou ? el("div", null, phraseTrou(E.titre, vraieDansPhrase())) : [el("b", { class: "mot" }, E.titre), el("span", { class: "trou plein" }, R.habiller(E.vraie, true))]);
function phraseTrou(t, rempli) { const [a, b] = t.split("___"); return [a, el("span", { class: "trou" + (rempli ? " plein" : "") }, rempli || "?"), b]; }
function article(contenu) {
  const n = Array.from(E.titre).length, taille = E.trou ? (n > 110 ? 3 : n > 70 ? 3.4 : 4) : Math.max(4, Math.min(9, 100 / n));
  return el("article", { class: "page" + (E.trou ? " phrase" : "") }, el("div", { class: "repere" }, el("span", null, THEMES[E.cat].nom), el("span", null, "page " + (100 + ENTREES.indexOf(E)))),
    el("h2", { style: { fontSize: "calc(var(--u) * " + taille.toFixed(2) + ")" } }, E.trou ? phraseTrou(E.titre) : E.titre), el("p", { class: "nature" }, E.trou ? E.nature : E.nature + "."), contenu);
}
const bulle = (t) => el("div", { class: "bulle v-saute" }, t);
/* la moustache de Maître Bobard s'allonge à chaque ami piégé */
function hote(texte, humeur) { const n = P.joueurs.reduce((s, c) => s + P.stats[c].pieges, 0); maitre.regler({ moustache: n / Math.max(6, P.joueurs.length * P.tours.length * 0.5), humeur }); return el("aside", { class: "hote" }, bulle(texte), maitre.element); }

/* rangée du bas : qui a répondu (jamais quoi) */
function majGens() {
  if (!P || !zGens) return; const pret = ecran.pret, n = P.joueurs.length; zGens.className = "gens" + (n > 11 ? " serre" : "");
  zGens.replaceChildren(...P.joueurs.map((c) => { const j = J(c), ok = pret && pret(c); return el("div", { class: "gen" + (ok ? " ok" : "") + (j.connecte ? "" : " absent"), "data-cle": c }, portrait(j), pret ? el("span", { class: "etat" }, ok ? "✓" : j.connecte ? "…" : "⚡") : null, el("div", { class: "nom" }, j.nom)); }));
  P.joueurs.forEach((c) => { const j = salle.joueur(c); if (j) j.score = P.scores[c]; });
}
const attends = (titre, texte, icone, ton) => ({ type: "regarde", titre, texte, icone, ton });

/* ================= 1. annonce du tour ================= */
function annonce(premier) {
  arreter(); E = PAR_ID[P.tours[P.i]]; noterVu(E.id); suitePhase("annonce"); const t = THEMES[E.cat], double = R.facteur(P) > 1;
  zTete.replaceChildren(); majGens();
  if (premier) {
    const regle = (n, titre, texte) => el("li", { style: { animationDelay: 0.3 + n * 0.55 + "s" } }, el("b", null, n), el("div", null, el("strong", null, titre), texte));
    zScene.replaceChildren(el("div", { class: "duo" }, hote("Bienvenue ! Ici, tout le monde ment. Surtout moi.", "malin"), el("article", { class: "page regles" }, el("div", { class: "repere" }, el("span", null, "Règle du jeu"), el("span", null, "page 1")),
      el("ol", null, regle(1, "Invente", "Un mot bizarre s’affiche : écris une fausse réponse crédible."), regle(2, "Démasque", "Toutes les réponses sont mélangées : trouve la vraie. +100"), regle(3, "Piège", "Un ami choisit ton mensonge ? +50 à chaque fois.")))));
    vues(() => attends("Prépare ton plus beau mensonge", "Les règles sont sur la télé.", "🤥")); salle.son("surprise"); return puis(10500, () => annonce(false));
  }
  zScene.replaceChildren(el("div", { class: "rideau" }, el("div", { class: "tour v-entree" }, "Tour " + (P.i + 1) + " sur " + P.tours.length), el("div", { class: "icone v-saute" }, t.icone), el("h2", { class: "v-titre v-entree" }, t.nom), double ? el("p", { class: "double v-saute" }, "Dernier tour : points doublés !") : null));
  vues(() => attends(t.nom, double ? "Dernier tour : points doublés !" : "Tour " + (P.i + 1) + " sur " + P.tours.length, t.icone)); salle.son(double ? "surprise" : "arrivee"); puis(3400, ecrire);
}

/* ================= 2. écrire ================= */
const DEBUT = ["À vos crayons ! Plus c’est simple, plus c’est crédible.", "Écris-le comme un vrai dictionnaire. Moi, je n’ai rien vu.", "Un bon mensonge est court et porte une cravate.", "Reste sérieux : c’est comme ça qu’on piège les gens.", "Je connais la réponse. Je ne dirai rien. Enfin presque."];
function ecrire() {
  arreter(); suitePhase("ecrire"); const t = THEMES[E.cat], C = cleTour(); ecran.etat = {}; ecran.essai = {}; ecran.pret = (c) => R.aEcrit(P, c);
  tete(); zScene.replaceChildren(el("div", { class: "duo" }, hote(auHasard(DEBUT), "malin"), article(el("div", { class: "consigne" }, el("strong", null, t.consigne), el("span", null, t.aide + " sur ton téléphone."))))); ajuster();
  ecran.fini = () => { zScene.querySelector(".bulle").textContent = "C’est fini ! Je ramasse les copies."; }; const fin = chrono(options.ecrire, clore, 1300); majGens();
  vues((c) => {
    const base = { cle: C, titre: E.titre, nature: E.nature, trou: E.trou, consigne: t.consigne, fin };
    if (R.aEcrit(P, c)) return { type: "ecrit", ...base, texte: R.habiller(P.textes[c], !E.trou), reste: presents().filter((x) => !R.aEcrit(P, x)).length };
    return { type: "ecrire", ...base, aide: t.aide, max: R.MAX_TEXTE, genre: E.cat, etat: ecran.etat[c] || "", essai: ecran.essai[c] || 0, texte: P.brouillons[c] || "" };
  });
  salle.son("lancer");
}
function clore() { R.preparerVote(P, E); voter(); }

/* ================= 3. voter ================= */
const grille = (l, dessin) => el("div", { class: "grille" + (l.length > 10 ? " c3" : l.length > 6 ? " c2 dense" : " c2"), style: { "--lignes": Math.ceil(l.length / (l.length > 10 ? 3 : 2)) } }, l.map(dessin));
const etiquette = (o, i, k = 0) => el("div", { class: "option v-entree", "data-i": i, style: { animationDelay: k * 0.07 + "s" } }, el("b", { class: "lettre" }, LETTRES[i]), el("span", { class: "texte" }, o.texte), el("span", { class: "victimes" }));
function voter() {
  arreter(); suitePhase("voter"); const C = cleTour(); ecran.pret = (c) => P.votes[c] !== undefined;
  tete(sujet()); zScene.replaceChildren(el("p", { class: "question" }, "Une seule réponse est vraie. Laquelle ?"), grille(P.options, (o, i) => etiquette(o, i, i))); ajuster();
  const fin = chrono(Math.round(24 + P.options.length * 1.6), depouiller); majGens(); // le temps de tout lire
  vues((c) => ({ type: "voter", cle: C, titre: E.titre, nature: E.nature, trou: E.trou, choix: R.choixPour(P, c).map((o) => ({ ...o, lettre: LETTRES[o.i] })), choisi: P.votes[c], mien: P.options.some((o) => o.auteurs.includes(c)), fin })); salle.son("arrivee");
}

/* ================= 4. révéler ================= */
const noms = (l) => { const n = l.map((c) => J(c).nom); return n.length > 1 ? n.slice(0, -1).join(", ") + " et " + n[n.length - 1] : n[0] || ""; };
const signature = (o) => (o.genre === "leurre" ? el("span", { class: "auteur dico" }, "📕") : el("span", { class: "auteur" }, o.auteurs.slice(0, 2).map((c) => portrait(J(c)))));
/* sur la grille, l'étiquette perd sa lettre et montre son auteur */
function demasquer(i) {
  const o = P.options[i], e = zScene.querySelector(".option[data-i='" + i + "']"); if (!e) return; e.style.animationDelay = "0s"; e.classList.remove("v-entree"); void e.offsetWidth; e.classList.add("retourne", o.genre);
  if (o.genre !== "vraie") e.querySelector(".lettre").replaceWith(signature(o)); else e.querySelector(".lettre").textContent = "✓";
  e.querySelector(".victimes").replaceChildren(...o.votes.slice(0, 4).map((c) => portrait(J(c))), o.votes.length > 4 ? el("b", null, "+" + (o.votes.length - 4)) : "");
}
function depouiller() {
  const f = R.facteur(P), etapes = R.depouiller(P); arreter(); garder(); majGens(); const vraie = P.options.findIndex((o) => o.genre === "vraie"), devoile = new Set();
  zScene.querySelector(".question").textContent = "Les masques tombent…"; zScene.classList.add("noir");
  /* le téléphone n'apprend rien avant la télé */
  vues((c) => {
    const v = P.votes[c], mien = P.options.findIndex((o) => o.auteurs.includes(c)), o = P.options[v];
    if (mien >= 0 && ecran.montre === mien) { const n = P.options[mien].votes.length; return attends(n ? pluriel(n, "ami") + (n > 1 ? " piégés !" : " piégé !") : "Personne n’y a cru…", n ? "+" + n * R.POINTS.piege * f + " points" : "Le prochain sera plus sournois.", n ? "🤥" : "🍃", n ? "bien" : ""); }
    if (v !== undefined && devoile.has(v)) return v === vraie ? attends("Bien vu !", "+" + R.POINTS.vraie * f + " points", "🔎", "bien") : attends("Dans le piège !", o.genre === "leurre" ? "C’était un mensonge du Dico." : "Signé " + noms(o.auteurs) + ".", "🪤", "rate");
    if (devoile.has(vraie)) return attends(v === undefined ? "Tu n’as pas voté" : "Voilà la vraie réponse", "Regarde la télé.", "📖");
    return attends("Les masques tombent", "Regarde la télé.", "🎭");
  });
  salle.son("tambour"); dans(1500, () => etape(etapes, 0, devoile));
  suite = () => { arreter(); applaudir(); };
}
function etape(etapes, k, devoile) {
  const x = etapes[k]; zScene.querySelectorAll(".projecteur").forEach((e) => { e.classList.add("sortie"); setTimeout(() => e.remove(), 350); });
  if (!x) return suite && suite();
  const suivante = () => etape(etapes, k + 1, devoile), pousser = (i) => { ecran.montre = i; vues(ecran.vue); };
  if (x.type === "rates" || x.type === "petits") {
    zScene.querySelector(".question").textContent = x.type === "rates" ? (x.l.length > 1 ? "Ces mensonges n’ont trompé personne" : "Ce mensonge n’a trompé personne") : "Quelques petits pièges bien placés";
    x.l.forEach((i, n) => dans(500 + n * 260, () => { demasquer(i); devoile.add(i); salle.son("clic", n); pousser(i); })); return dans(2600 + x.l.length * 420, suivante);
  }
  const i = x.l[0], o = P.options[i], f = R.facteur(P), bon = x.type === "vraie", v = o.votes;
  const zV = el("div", { class: "prises" + (v.length > 8 ? " serre" : "") }), zA = el("div", { class: "signe" }), carte = el("div", { class: "projecteur" + (bon ? " vrai" : "") }, el("div", { class: "grosse v-entree" }, el("b", { class: "lettre" }, LETTRES[i]), el("p", { class: "dit" }, o.texte), zV, zA));
  zScene.append(carte); salle.son("tambour"); zScene.querySelector(".question").textContent = bon ? "Et la vraie réponse est…" : "Qui a cru à ça ?";
  const t0 = bon ? 1100 : 900, dt = Math.min(380, 2400 / Math.max(1, v.length));
  if (!bon) v.forEach((c, n) => dans(t0 + n * dt, () => { zV.append(el("span", { class: "prise v-saute" }, portrait(J(c)), el("small", null, J(c).nom))); salle.son("point", -n % 6); }));
  const t1 = bon ? 1300 : t0 + v.length * dt + 1000;
  dans(t1, () => {
    zScene.querySelector(".question").textContent = bon ? (v.length ? "C’était bien ça !" : Object.keys(P.votes).length ? "Vous êtes tous tombés à côté !" : "Personne n’a osé voter !") : o.genre === "leurre" ? "Le Dico vous a bien eus !" : noms(o.auteurs) + (o.auteurs.length > 1 ? " ont piégé " : " a piégé ") + (v.length > 1 ? v.length + " amis !" : J(v[0]).nom + " !");
    carte.classList.add("revele"); devoile.add(i); demasquer(i); ecran.montre = i; vues(ecran.vue); carte.firstChild.append(el("div", { class: "tampon" }, bon ? "Vérité" : "Mensonge"));
    if (bon) {
      salle.son("bien"); if (E.trou) zA.append(el("div", { class: "phrase" }, phraseTrou(E.titre, vraieDansPhrase())));
      if (E.plus) zA.append(el("p", { class: "plus" }, E.plus));
      v.forEach((c, n) => dans(500 + n * dt * 0.7, () => { zV.append(el("span", { class: "prise v-saute" }, portrait(J(c)), el("small", null, J(c).nom))); salle.son("point", n % 9); }));
      if (!v.length) zV.append(el("strong", null, "Personne ne l’a trouvée !")); else zA.append(el("strong", { class: "gain" }, (v.length > 1 ? "Ils l’ont trouvée : +" : J(v[0]).nom + " l’a trouvée : +") + R.POINTS.vraie * f));
      v.forEach((c) => salle.vibrer(c, [30, 40, 30]));
    } else {
      salle.son(o.genre === "leurre" ? "rate" : "surprise");
      if (o.genre === "leurre") zA.append(el("span", { class: "auteur dico" }, "📕"), el("strong", null, "Signé… le Dico ! Personne ne marque."));
      else { zA.append(...o.auteurs.slice(0, 5).map((c) => portrait(J(c), "v-saute")), el("strong", null, "Signé " + noms(o.auteurs)), el("strong", { class: "gain" }, "+" + v.length * R.POINTS.piege * f)); o.auteurs.forEach((c) => salle.vibrer(c, [30, 40, 30, 40, 80])); }
    }
  });
  dans(t1 + (bon ? 6200 + (E.plus ? 1800 : 0) + v.length * 150 : 2900), suivante);
}
const sansPoint = (t) => t.replace(/\.$/, ""), minuscule = (t) => (/^\p{Lu}(?:\p{Ll}|’| )/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/* ================= 5. applaudir : prix du plus beau mensonge ================= */
function applaudir() {
  arreter(); zScene.classList.remove("noir"); const l = R.mensonges(P); if (!l.length) return scores(); suitePhase("applaudir"); const C = cleTour(); tete(sujetResolu());
  ecran.pret = (c) => !R.peutApplaudir(P, c) || !R.bravosRestants(P, c);
  zScene.replaceChildren(el("p", { class: "question" }, "Le plus beau mensonge ? Applaudissez !"), grille(l, (o, k) => el("div", { class: "option mensonge v-entree", "data-i": o.i, style: { animationDelay: k * 0.05 + "s" } }, signature(o), el("span", { class: "texte" }, el("small", null, noms(o.auteurs)), el("span", { class: "dit2" }, o.texte)), el("b", { class: "bravos" }, "👏 ", el("span", null, o.bravos))))); ajuster();
  const fin = chrono(Math.round(13 + l.length * 0.5), prix); majGens();
  vues((c) => (ecran.pret(c) ? attends("Merci, public !", R.peutApplaudir(P, c) ? "Tes bravos sont comptés." : "Les autres applaudissent ton mensonge.", "👏") :
    { type: "applaudir", cle: C, max: R.BRAVOS, restants: R.bravosRestants(P, c), choix: l.filter((o) => !o.auteurs.includes(c)).map((o) => ({ i: o.i, texte: o.texte, auteurs: noms(o.auteurs), char: J(o.auteurs[0]).char, nom: J(o.auteurs[0]).nom, couleur: J(o.auteurs[0]).couleur })), fin }));
}
function majBravos(i) { const e = zScene.querySelector(".option[data-i='" + i + "'] .bravos"); if (!e) return; e.lastChild.textContent = P.options[i].bravos; e.classList.remove("tape"); void e.offsetWidth; e.classList.add("tape"); }
function prix() {
  const l = R.remettrePrix(P); arreter(); garder(); majGens(); if (!l.length) return scores();
  zScene.querySelector(".question").textContent = l.length > 1 ? "Prix du plus beau mensonge, ex æquo !" : "Prix du plus beau mensonge !"; const g = l.flatMap((i) => P.options[i].auteurs), n = "+" + R.POINTS.prix * R.facteur(P);
  zScene.querySelectorAll(".option").forEach((e) => { const ok = l.includes(+e.dataset.i); e.classList.add(ok ? "laureat" : "eteint"); if (ok) e.append(el("span", { class: "ruban v-saute" }, "🏆 " + n)); });
  vues((c) => (g.includes(c) ? attends("Plus beau mensonge !", n + " points, et la gloire.", "🏆", "bien") : attends("Le prix va à " + noms(g), "Quel talent.", "👏"))); salle.son("podium"); puis(4200, scores);
}

/* ================= 6. scores ================= */
function scores() {
  arreter(); zScene.classList.remove("noir"); suitePhase("scores"); majGens(); tete(); if (R.dernier(P)) return fin();
  const l = R.classement(P), rang = (c) => 1 + l.filter((x) => P.scores[x] > P.scores[c]).length;
  zScene.replaceChildren(el("div", { class: "duo" }, hote(commentaire(), "content"), el("div", { class: "tableau" + (l.length > 8 ? " deux" : ""), style: { "--lignes": Math.ceil(l.length / (l.length > 8 ? 2 : 1)) } },
    l.map((c, k) => el("div", { class: "ligne v-entree" + (P.scores[c] && rang(c) === 1 ? " tete1" : ""), style: { animationDelay: k * 0.06 + "s" } }, el("b", null, rang(c) + "."), portrait(J(c)), el("span", { class: "nom" }, J(c).nom), P.gains[c] ? el("em", null, "+" + P.gains[c]) : null, el("strong", null, P.scores[c]))))));
  vues((c) => ({ type: "regarde", icone: rang(c) === 1 && P.scores[c] ? "👑" : "📖", titre: rang(c) + (rang(c) === 1 ? "re" : "e") + " place, " + pluriel(P.scores[c], "point"), texte: P.gains[c] ? "+" + P.gains[c] + " à ce tour" : "Rien à ce tour, mais quelle dignité." })); salle.son("vague"); puis(6200, tourSuivant);
}
const COMMENTAIRES = [(n) => n + " mène. Méfiez-vous de ce sourire.", (n) => "En tête : " + n + ". Je ne l’aurais jamais cru.", (n) => n + " a un vrai don. Je prends des notes.", (n) => "Tout le monde peut encore rattraper " + n + ".", () => "Ma moustache pousse à chaque ami piégé. Continuez !"];
function commentaire() { const l = R.meneurs(P); return !l.length ? "Zéro partout ! Je m’attendais à mieux, ou à pire." : l.length > 3 ? "Quel peloton de tête ! Quelqu’un ment sûrement." : l.length > 1 ? "Égalité en tête : " + noms(l) + ". Suspect." : auHasard(COMMENTAIRES)(J(l[0]).nom); }
function tourSuivant() { if (R.suivant(P)) annonce(false); else fin(); }
function fin() {
  arreter(); P.phase = "fin"; const t = R.titres(P), p = P;
  salle.resultats({ titre: R.titreFinal(p, (c) => J(c).nom), texte: "Merci pour tous ces mensonges.", classement: R.classement(p).map((c) => ({ cle: c, points: p.scores[c], note: t[c] })) });
  P = null; zone.hidden = true; // le podium du kit prend l'écran
}
window.MENTEURS = { get P() { return P; }, get E() { return E; }, passer: () => suite && suite(), recevoir: (cle, m) => P && recevoir(J(cle), { cle: cleTour(), ...m }), R }; // tests et captures
