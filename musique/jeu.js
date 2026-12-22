/* Blind test de la plage : écran télé (choix de la musique, préparation, manches, mise en scène). Les règles sont dans regles.js,
   ce que montrent les téléphones dans vues.js, YouTube dans la fenêtre « Régie » (regie.js) : rien ici ne lit ni ne montre une vidéo.
   Aucun titre n'est écrit dans la page avant la révélation. Touches : + et - volume, N passer le morceau, Entrée la suite. */
import { creerSalle, el, portrait, pluriel } from "../commun/partie.js"; import { creerArbitre } from "../commun/horloge.js";
import { Partie, creerManches, faireEquipes, propositions, fiche, EPREUVES, EQUIPES, PALIERS, nomAuteur } from "./regles.js"; import { vuePour } from "./vues.js";
import { AIRS, AIR, ECHAUFFEMENT, CATEGORIES } from "./airs.js"; import { ARRANGEMENTS, arrangementsDuNiveau } from "./partition.js"; import { son, preparerAir, rendreAvance, preparerFichier } from "./son.js";
import { lireEtiquettes } from "./etiquettes.js"; import { creerScene } from "./scene.js"; import { coteTele } from "./liaison.js"; import { lireLiens, choisirDepart } from "./youtube.js";

const NB = +new URLSearchParams(location.search).get("nb") || 0; // ?nb=4 : nombre de manches imposé (tests)
const zone = document.getElementById("jeu"), scene = creerScene(document.getElementById("scene"), son), COULEURS = ["#cf2f3b", "#1b6a97", "#1f7d4d", "#8a4b9c", "#a8540f", "#14304f"], VUS = "villers_musique_vus";
const T = () => performance.now(), MUR = Date.now() - performance.now(), MARIAGE = () => window.VILLERS_MARIAGE;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } };
let G = null, fichiers = []; // la soirée en cours ; les fichiers choisis restent là d'une partie à l'autre
const SOURCES = [
  { id: "youtube", nom: "YouTube", icone: "▶", texte: "Vos morceaux préférés, par liens ou par playlist. Chacun peut en proposer." },
  { id: "playlist", nom: "Ma playlist", icone: "♫", texte: "Les fichiers audio de cet ordinateur. Rien n'est copié ni envoyé." },
  { id: "fredonne", nom: "Fredonne", icone: "🎤", texte: "Chacun son tour, un joueur fredonne un air secret." },
  { id: "airs", nom: "Échauffement", icone: "🐚", texte: ECHAUFFEMENT.length + " grands classiques joués par le crabe et son orchestre." }
];

const salle = creerSalle({
  jeu: "musique", titre: "Blind test de la plage", accroche: "Reconnais la musique avant les autres !", min: 2, max: 24, enCours: true,
  options: [
    { id: "nombre", nom: "Manches", valeurs: [8, 12, 16, 24], defaut: 12 },
    { id: "epreuve", nom: "Épreuves", valeurs: [{ v: "melange", nom: "Tout" }, { v: "choix", nom: "Choix" }, { v: "extrait", nom: "Extrait" }, { v: "buzzer", nom: "Buzzer" }, { v: "ecrit", nom: "Clavier" }], defaut: "melange" },
    { id: "equipes", nom: "Équipes", valeurs: [{ v: 0, nom: "Sans" }, 2, 3, 4], defaut: 0 },
    { id: "juge", nom: "Qui juge", valeurs: [{ v: "tournant", nom: "Un DJ" }, { v: "vote", nom: "Le vote" }], defaut: "tournant" }
  ],
  sur: {
    lancer(joueurs, options) { ouvrir(joueurs, options); choixSource(); },
    reprendre(joueurs, options, m) {
      ouvrir(joueurs, options); G.source = m.source; const x = m.partie, faites = x.manches.slice(0, x.i), reste = x.manches.slice(x.i).filter((k) => !k.morceau || k.morceau.source !== "piste"); // les fichiers ne survivent pas au rechargement
      if (!reste.length && !faites.length) return choixSource(); jouer([...faites, ...reste], x);
    },
    message(j, m) { if (arbitre.message(j, m) || !G) return; G.p ? enPartie(j, m) : enPreparation(j, m); },
    arrivee(j) { if (!G) return; if (!G.joueurs.includes(j)) { G.joueurs.push(j); salle.annonce(j.nom + " rejoint la partie"); } else salle.annonce(j.nom + " est de retour"); if (G.p) { G.p.ajouter(j.cle, T()); vues(); majJoueurs(); } else preparationChange(); },
    depart(j) { salle.annonce(j.nom + " a perdu le réseau, sa place est gardée"); if (G && G.p) { G.p.presence(j.cle, false, T()); vues(); majJoueurs(); } else if (G) preparationChange(); },
    retour() { if (G) fermer(); G = null; window.MUSIQUE.p = null; zone.replaceChildren(); zone.className = ""; scene.mode = "repos"; scene.heure = 0; direRegie(); }
  }
});
const arbitre = creerArbitre(salle), nomDe = (c) => (salle.joueur(c) || {}).nom || "?";
function ouvrir(joueurs, options) { relecture = false; qrLoin = false; G = { joueurs, options, etape: "source", source: null, p: null, props: [], prep: null, jeton: 0, entre: T() }; son.debloquer(); }
function fermer() { G.jeton++; if (G.appuis) G.appuis.fermer(); if (G.prep) G.prep.liberer(); G.prep = null; if (G.source === "youtube") ordre({ act: "stop" }); }

/* ================= la régie (YouTube) ================= */
let regie = { id: null, vue: 0, pret: false, suivi: {} }, morceaux = [], revListe = -1, ordreActuel = null, numero = Math.floor(Date.now() / 100) % 1e9;
const commandes = new Set(), regieLa = () => regie.pret && Date.now() - regie.vue < 4500, prets = () => morceaux.filter((m) => m.etat === "ok" && m.titre);
const liaison = coteTele(salle.code, (m) => {
  if (!/^regie/.test(m.id || "")) return; if (regie.id && m.id !== regie.id && Date.now() - regie.vue < 4500) return; // une seule régie à la fois : la première
  if (m.t === "liste") { if (!Array.isArray(m.l)) return; morceaux = m.l; revListe = m.rev; if (G && G.etape === "prepa") preparationChange(); return; }
  if (m.t === "commande") { if (!commandes.has(m.k)) { commandes.add(m.k); commande(m); } return; }
  if (m.t !== "regie") return; const neuve = regie.id !== m.id, avant = regieLa(); regie = { id: m.id, vue: Date.now(), pret: !!m.pret, suivi: m.suivi || {} };
  if (neuve) { revListe = -1; direRegie(); } if (m.rev !== revListe) liaison.envoyer({ t: "liste?" }); if (G && G.etape === "prepa" && avant !== regieLa()) preparationChange(); suivreRegie();
});
function direRegie() {
  const p = G && G.p, m = p && p.manche; liaison.envoyer({ t: "tele", regie: regie.id, etape: !G || (p && p.phase === "fin") ? "attente" : p ? "jeu" : G.etape, props: G && !p ? G.props : [], ordre: ordreActuel,
    p: m ? { i: p.i, nb: p.manches.length, epreuve: EPREUVES[m.type].nom, phase: p.phase, titre: m.morceau ? m.morceau.titre : "", artiste: m.morceau ? m.morceau.auteur : "", parNom: m.morceau ? m.morceau.parNom : "", buzz: p.buzzeur ? nomDe(p.buzzeur) : null, juge: p.dj ? nomDe(p.dj) : null } : null });
}
setInterval(direRegie, 1500);
function ordre(o) { ordreActuel = { ...o, n: ++numero }; direRegie(); return ordreActuel.n; }
function commande(m) {
  if (!G) return; const p = G.p, t = T(); if (m.c === "commencer") return void (G.etape === "prepa" && commencer()); if (!p) return;
  if (m.c === "juge" && p.phase === "parole") p.trancher(!!m.ok, t); else if (m.c === "juge" && p.phase === "vote") p.trancher(!!m.ok, t, true);
  else if (m.c === "passer") passerMain(); else if (m.c === "suite" && (p.phase === "revele" || p.phase === "scores")) { p.fin = t; p.tick(t); }
  else if (m.c === "rejouer" && p.phase === "ecoute" && G.prep) { G.prep.jouer(0, dureeExtrait()); }
}
function passer(raison) { const p = G && G.p; if (!p) return; if (p.annuler(T())) salle.annonce(raison || "Morceau passé"); }
const passerMain = () => { const p = G && G.p; if (p && T() - p.debut > 900) passer(); }; // un double appui ne passe pas deux morceaux
/* la musique vient d'ailleurs : le chrono ne tourne que pendant qu'on l'entend vraiment */
function suivreRegie() {
  const p = G && G.p, y = G && G.prep; if (!p || !y || !y.regie || !y.n || regie.suivi.n !== y.n) return; const e = regie.suivi.etat, t = T();
  if (e === "erreur") return passer("Cette vidéo ne se lit pas ici, on passe à la suivante");
  if (e === "joue") { y.silence = 0; if (p.phase === "annonce" && y.lance) { p.pret = true; p.tick(t); } else if (p.gel != null) { p.degeler(t); vues(); } if (p.phase === "ecoute") scene.mode = "musique"; }
  else if (e === "attend" && p.phase === "ecoute" && p.gel == null) { y.silence = t; p.geler(t); vues(); } else if (e === "pause" && p.gel != null) { p.degeler(t); vues(); }
}
function lecteurRegie(m) {
  const base = { video: m.video, depart: m.depart, volume: m.volume }, y = { regie: true, n: 0, lance: false, silence: 0,
    jouer(depuis, duree) { y.lance = true; y.silence = T(); y.n = ordre({ ...base, act: "jouer", debut: depuis === 0, duree: duree || null }); if (G.p.phase === "ecoute") G.p.geler(T()); }, couper() { y.n = ordre({ ...base, act: "pause" }); }, liberer() { y.couper(); } };
  y.n = ordre({ ...base, act: "charger" }); return y;
}

/* ================= 1. quelle musique ? ================= */
let enLigne = null;
async function sonder() { // sans Internet, YouTube est grisé
  let ok = navigator.onLine !== false; if (ok) try { const c = new AbortController(), t = setTimeout(() => c.abort(), 4000); await fetch("https://www.youtube.com/generate_204", { mode: "no-cors", cache: "no-store", signal: c.signal }); clearTimeout(t); } catch (e) { ok = regieLa(); }
  if (ok !== enLigne) { enLigne = ok; if (G && G.etape === "source") choixSource(); }
}
const permise = (s) => s.id !== "youtube" || enLigne !== false;
function choixSource() {
  if (!G) return; if (G.etape !== "source" || !G.vise) { G.etape = "source"; const d = lire("villers_musique_source", "youtube"); G.vise = SOURCES.some((s) => s.id === d) ? d : "youtube"; sonder(); }
  if (!permise(SOURCES.find((s) => s.id === G.vise))) G.vise = "airs"; scene.mode = "repos"; zone.className = "source"; const c = salle.chef();
  zone.replaceChildren(el("div", { class: "titre-haut" }, el("h1", { class: "v-titre" }, "Quelle musique ce soir ?")),
    el("div", { class: "sources" }, SOURCES.map((s) => el("button", { class: "carte-source" + (s.id === G.vise ? " vise" : ""), "data-source": s.id, disabled: !permise(s), onclick: () => prendreSource(s.id) }, el("span", { class: "ic", "aria-hidden": "true" }, s.icone), el("b", null, s.nom), el("span", null, permise(s) ? s.texte : "Pas d'Internet ici : YouTube ne peut pas marcher. Les trois autres, si.")))),
    el("p", { class: "aide-bas" }, "Flèches et Entrée" + (c ? ", ou " + c.nom + " sur son téléphone" : ""), boutonSon()));
  salle.vueTous((j) => (j === c ? { type: "source", cle: "source", sources: SOURCES.map((s) => ({ id: s.id, nom: s.nom, icone: s.icone, texte: s.texte, ok: permise(s) })), vise: G.vise } : { type: "attente", icone: "🎶", titre: "Quelle musique ?", texte: c ? c.nom + " choisit sur la télé ou sur son téléphone." : "On choisit sur la télé.", cle: "source" }));
}
function prendreSource(id) {
  const s = SOURCES.find((x) => x.id === id); if (!G || G.etape !== "source" || !s || !permise(s)) return; son.debloquer(); G.source = id; garder("villers_musique_source", id); salle.son("clic");
  if (id === "youtube" || id === "playlist") { G.etape = "prepa"; preparationChange(); direRegie(); } else commencer();
}
const boutonSon = () => el("span", { class: "volume" }, "Volume", el("button", { class: "v-bouton petit blanc", "aria-label": "Moins fort", onclick: () => volume(-1) }, "−"), el("b", null, son.volume() + " / " + son.crans), el("button", { class: "v-bouton petit blanc", "aria-label": "Plus fort", onclick: () => volume(1) }, "+"));
function volume(d) { if (G && G.source === "youtube" && G.p) return salle.annonce("Le volume se règle dans la régie"); const v = son.volume(d); salle.annonce("Volume " + v + " sur " + son.crans); document.querySelectorAll(".volume b").forEach((b) => { b.textContent = v + " / " + son.crans; }); }

/* ================= 2. préparation : personne ne voit de titre sur la télé ================= */
const MAX_LIENS = 5; let relecture = false, enLecture = 0, qrLoin = false;
function enPreparation(j, m) {
  const chef = j === salle.chef(); if (m.t === "source" && chef) return prendreSource(m.id); if (G.etape !== "prepa") return;
  if (m.t === "commencer" && chef) return commencer(); if (G.source !== "youtube") return;
  if (m.t === "lien") {
    const l = lireLiens(m.texte).find((x) => x.video), dire = (texte) => salle.envoyer(j, { t: "avis", texte }); if (!l) return dire("Je ne reconnais pas de lien YouTube");
    const miens = G.props.filter((p) => p.par === j.cle); if (miens.length >= MAX_LIENS) return dire(MAX_LIENS + " morceaux au plus"); if (G.props.some((p) => p.video === l.video) || morceaux.some((x) => x.video === l.video)) return dire("Ce morceau est déjà dans la liste");
    G.props.push({ id: Math.random().toString(36).slice(2, 9), video: l.video, t: l.t, par: j.cle, nom: j.nom }); salle.son("arrivee", miens.length * 2); direRegie(); preparationChange();
  }
}
function vuesPreparation() {
  const c = salle.chef(), n = G.source === "youtube" ? (regieLa() ? prets().length : 0) : fichiers.length;
  salle.vueTous((j) => {
    if (G.source === "playlist") return j === c ? { type: "pret", cle: "prepa", titre: "Ma playlist", texte: n ? pluriel(n, "morceau prêt", "morceaux prêts") : "Choisis tes fichiers sur l'ordinateur.", ok: n > 0 } : { type: "attente", icone: "💿", titre: "On prépare la playlist", texte: "Échauffe tes oreilles.", cle: "prepa" };
    return { type: "proposer", cle: "prepa", max: MAX_LIENS, chef: j === c, ok: n > 0, prets: n, miens: G.props.filter((p) => p.par === j.cle).map((p) => { const x = morceaux.find((y) => y.video === p.video); return { titre: x && x.titre ? x.titre + (x.artiste ? " · " + x.artiste : "") : "Morceau envoyé", etat: x ? x.etat : "attente", raison: x ? x.raison : null }; }) };
  });
}
function ouvrirRegie() { const s = window.screen, w = Math.min(1240, s.availWidth - 40), h = Math.min(800, s.availHeight - 60); const f = window.open("regie.html?r=" + salle.code + "&ici=1", "villers_regie", `popup,width=${w},height=${h},left=${(s.availLeft || 0) + 20},top=20`); if (!f) salle.annonce("Le navigateur a bloqué la fenêtre : autorise les fenêtres pour ce site", 6000); }
function preparationChange() {
  if (!G || G.p) return; if (G.etape === "source") return choixSource(); if (G.etape !== "prepa") return; const yt = G.source === "youtube", la = regieLa(), liste = yt ? (la ? prets() : []) : fichiers, n = liste.length, veut = NB || G.options.nombre, attente = yt && la ? morceaux.filter((m) => m.etat === "attente" || m.etat === "essai").length : enLecture, c = salle.chef();
  vuesPreparation(); if (relecture && !yt) return; scene.mode = "repos"; zone.className = "prepa";
  const go = el("button", { class: "v-bouton grand" + (n ? " rouge" : ""), id: "commencer", disabled: !n, onclick: commencer }, "C'est parti"), compteur = el("div", { class: "compteur v-panneau" }, el("b", null, n), el("span", null, n >= 2 ? "morceaux prêts" : "morceau prêt"), el("small", null, attente ? attente + " en cours de vérification" : !n ? "Il en faut au moins un" : n < veut ? "On jouera " + pluriel(n, "manche") : "On jouera " + veut + " manches"), go);
  const etape = (i, ...t) => el("li", null, el("b", null, i), el("span", null, ...t));
  if (yt) {
    const etendu = window.screen.isExtended, adresse = (window.VillersSalon ? window.VillersSalon.urlPublique("musique/regie.html") : new URL("regie.html", location.href).href) + "?r=" + salle.code;
    zone.replaceChildren(el("div", { class: "titre-haut" }, el("h1", { class: "v-titre" }, "Envoie ta musique !")), el("div", { class: "deux" },
      el("div", { class: "v-panneau etapes" }, el("ol", null, etape(1, "Dans YouTube, touche ", el("b", null, "Partager"), " puis ", el("b", null, "Copier le lien")), etape(2, "Colle-le sur ton téléphone, jusqu'à " + MAX_LIENS + " morceaux"), etape(3, "Sur ton propre morceau, tu ne marques pas de points")),
        el("div", { class: "envois" }, G.joueurs.map((j) => { const k = G.props.filter((p) => p.par === j.cle).length; return el("span", { class: "envoi" + (k ? " oui" : "") }, portrait(j), el("b", null, k)); }))), compteur),
      el("div", { class: "regie-info v-carte" }, la ? el("p", null, el("b", { class: "ok" }, "Régie ouverte. "), "L'hôte y relit les titres, puis lance la partie" + (c ? " (ou " + c.nom + ", ou Entrée)" : "") + ".")
        : [el("div", null, el("p", null, el("b", null, "Pour l'hôte : "), "la musique se joue dans la régie, une fenêtre à part qui contient les réponses. Garde-la sur l'écran de l'ordinateur, la télé en écran étendu."), etendu === false ? el("p", { class: "alerte" }, "Un seul écran, ou un écran dupliqué, est détecté. Fais Windows + P puis « Étendre », ou ouvre la régie sur un autre ordinateur ou une tablette.") : null),
          qrLoin ? el("div", { class: "loin" }, el("div", { class: "qr" }), el("p", null, "Pour l'hôte seulement : elle montre les réponses. Le son sortira de cet appareil.")) : el("div", { class: "boutons" }, el("button", { class: "v-bouton", id: "ouvrir-regie", onclick: ouvrirRegie }, "Ouvrir la régie"), el("button", { class: "v-bouton blanc petit", id: "regie-loin", onclick: () => { qrLoin = true; liaison.loin(); preparationChange(); } }, "Sur un autre appareil"))]));
    const q = zone.querySelector(".loin .qr"); if (q) { q.innerHTML = window.VillersQR.svg(adresse, { marge: 2 }); q.dataset.url = adresse; }
  } else {
    const dossier = el("input", { type: "file", webkitdirectory: true, multiple: true, hidden: true, id: "f-dossier", onchange: (e) => lireFichiers(e.target.files) }), fich = el("input", { type: "file", accept: "audio/*,.mp3,.m4a,.ogg,.opus,.flac,.wav,.aac", multiple: true, hidden: true, id: "f-fichiers", onchange: (e) => lireFichiers(e.target.files) });
    zone.replaceChildren(el("div", { class: "titre-haut" }, el("h1", { class: "v-titre" }, "Ma playlist")), el("div", { class: "deux" }, el("div", { class: "v-panneau etapes" }, el("ol", null, etape(1, "Choisis un dossier ou des fichiers audio de cet ordinateur"), etape(2, "Ils sont lus sur place : rien n'est copié ni envoyé"), etape(3, "Les titres viennent des fichiers. Relis-les si tu veux, sans témoin")),
      el("div", { class: "boutons" }, el("button", { class: "v-bouton", onclick: () => dossier.click() }, "Choisir un dossier"), el("button", { class: "v-bouton blanc", onclick: () => fich.click() }, "Choisir des fichiers"), n ? el("button", { class: "v-bouton blanc", id: "relire", onclick: relire }, "Relire les titres") : null, n ? el("button", { class: "v-bouton blanc", onclick: () => { fichiers = []; preparationChange(); } }, "Vider") : null, dossier, fich)), compteur));
  }
}
async function lireFichiers(l) {
  const bons = [...l].filter((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav|weba)$/i.test(f.name)).slice(0, 500); if (!bons.length) { salle.annonce("Aucun fichier audio là-dedans"); return; }
  enLecture = bons.length; for (const f of bons) { const id = f.name + "/" + f.size; enLecture--; if (fichiers.some((x) => x.id === id)) continue; const e = await lireEtiquettes(async (a, k) => new Uint8Array(await f.slice(a, a + k).arrayBuffer()), f.size, f.name); fichiers.push({ id, titre: e.titre, auteur: e.artiste, fichier: f }); if (enLecture % 20 === 0) preparationChange(); }
  enLecture = 0; preparationChange();
}
function relire() { // les titres s'affichent sur cet écran : on prévient d'abord
  relecture = true; const fin = () => { relecture = false; preparationChange(); }, corps = el("div", { class: "v-panneau relire" }, el("h2", { class: "v-titre" }, "Tout le monde ferme les yeux !"), el("p", null, "Les titres vont s'afficher sur cet écran."), el("div", { class: "boutons" }, el("button", { class: "v-bouton rouge", id: "montrer", onclick: () => montrer() }, "Montrer les titres"), el("button", { class: "v-bouton blanc", onclick: fin }, "Annuler")));
  zone.replaceChildren(corps);
  function montrer() { const champ = (f, k, nom) => el("input", { value: f[k], placeholder: nom, "aria-label": nom, maxlength: 80, onchange: (e) => { const x = e.target.value.trim(); f[k] = x || (k === "auteur" ? "" : f[k]); e.target.value = f[k]; } }); corps.replaceChildren(el("h2", { class: "v-titre" }, "Titres et artistes"), el("ul", null, fichiers.map((f) => el("li", null, champ(f, "titre", "Titre"), champ(f, "auteur", "Artiste"), el("button", { "aria-label": "Retirer", onclick: (e) => { fichiers = fichiers.filter((x) => x !== f); e.target.closest("li").remove(); } }, "✕")))), el("button", { class: "v-bouton rouge", id: "relu", onclick: fin }, "C'est relu, cacher les titres")); }
}

/* ================= 3. la partie ================= */
function commencer() {
  if (!G || G.p) return; const o = G.options, s = G.source, vus = lire(VUS, []); let pistes = [], nombre = NB || o.nombre, eviter = vus;
  if (s === "youtube") { if (!regieLa()) return salle.annonce("Ouvre d'abord la régie"); pistes = prets().map((m) => ({ id: m.video, video: m.video, titre: m.titre, auteur: m.artiste, par: salle.joueur(m.par) ? m.par : null, parNom: m.parNom, volume: m.volume, depart: choisirDepart(m) })); eviter = morceaux.filter((m) => m.joue).map((m) => m.video); }
  if (s === "playlist") pistes = fichiers; if (s === "youtube" || s === "playlist") { if (!pistes.length) return salle.annonce("Il faut au moins un morceau"); nombre = Math.min(nombre, pistes.length); }
  const airs = ECHAUFFEMENT.map((id) => AIR[id]), manches = creerManches({ nombre, source: s, epreuve: o.epreuve, niveau: 2, joueurs: G.joueurs.map((j) => j.cle), airs, idees: AIRS, pistes, arrangements: arrangementsDuNiveau(2), eviter });
  if (s === "airs") { garder(VUS, [...manches.map((m) => m.morceau.id), ...vus].slice(0, 16)); const M = MARIAGE(); if (M && M.actif) { const m = fiche(AIR.fiancailles, "air"), autre = manches.findIndex((x) => x.morceau.id === m.id); if (autre >= 0 && autre < manches.length - 1) manches[autre].morceau = manches.at(-1).morceau, Object.assign(manches[autre], ["choix", "extrait"].includes(manches[autre].type) ? propositions(manches[autre].morceau, AIRS.map((a) => fiche(a, "air")), manches[autre].type === "choix" ? 4 : 6, Math.random) : null); manches[manches.length - 1] = { type: "choix", morceau: m, arrangement: "fanfare", clin: true, ...propositions(m, AIRS.map((a) => fiche(a, "air")), 4, Math.random) }; } }
  jouer(manches);
}
function jouer(manches, memoire) {
  G.etape = "jeu"; relecture = false; const cles = G.joueurs.map((j) => j.cle), equipes = memoire ? memoire.equipes : faireEquipes(cles, Math.min(G.options.equipes, Math.floor(cles.length / 2)));
  if (!memoire && G.options.equipes >= 2 && cles.length < 4) salle.annonce("Il faut être quatre pour des équipes : chacun pour soi");
  zone.className = "partie"; zone.replaceChildren(el("header", { class: "tete" }), el("div", { class: "centre", "aria-live": "polite" }), el("div", { class: "joueurs-bas" }));
  G.p = new Partie({ joueurs: cles, manches, juge: G.options.juge, equipes, chef: () => (salle.chef() || {}).cle, absents: G.joueurs.filter((j) => !j.connecte).map((j) => j.cle), avance: () => (G.prep && G.prep.regie ? 0 : Math.max(150, arbitre.programmer(G.joueurs) - T())), surChange: changement, ...(memoire ? { i: memoire.i - 1, points: memoire.points, stats: memoire.stats } : null) });
  window.MUSIQUE.p = G.p; dessinerJoueurs(); G.p.demarrer(T());
}
const dureeExtrait = () => { const p = G.p, m = p.manche; return m.type === "extrait" ? PALIERS[p.palier].son / 1000 : null; };
async function preparer() {
  const p = G.p, m = p.manche, jeton = ++G.jeton, encore = () => G && G.jeton === jeton; if (G.prep) { G.prep.liberer(); G.prep = null; } if (m.type === "fredonne") { p.pret = true; return; }
  if (m.morceau.source === "youtube") { G.prep = lecteurRegie(m.morceau); return; }
  while (!(await son.debloquer())) { if (!encore()) return; bandeau("Clique sur la télé, ou appuie sur une touche, pour activer le son"); await new Promise((r) => setTimeout(r, 300)); } if (!encore()) return; bandeau("");
  try { const f = fichiers.find((x) => x.id === m.morceau.id), x = m.morceau.source === "piste" ? await preparerFichier(f.fichier, 40) : await preparerAir(m.morceau.id, m.arrangement); if (!encore()) return x.liberer(); G.prep = x; p.pret = true; }
  catch (e) { console.warn("[musique] morceau illisible", e.message); if (encore()) passer("Ce fichier ne se lit pas, on passe au suivant"); }
}
function changement(phase) {
  const p = G.p, m = p.manche; if (G.appuis) { G.appuis.fermer(); G.appuis = null; } clearTimeout(G.coupe); scene.heure = Math.min(1, Math.max(0, p.i) / Math.max(1, p.manches.length - 1)); scene.simule = G.source === "youtube";
  if (phase === "fin") return resultats();
  if (phase === "annonce") { preparer(); salle.memoriser({ source: G.source, partie: p.memoire() }); salle.son("vague"); scene.mode = "repos"; }
  if (phase === "ecoute") {
    if (!G.prep || !G.prep.regie) bandeau(""); scene.mode = m.type === "fredonne" ? "fredonne" : "musique"; const dans = Math.max(0, p.debut - T()), y = G.prep;
    if (y) { if (y.regie) { if (p.debut !== p.debutEcoute || p.palier) y.jouer(m.type === "extrait" ? 0 : undefined, dureeExtrait()); } // au premier passage, la régie joue déjà
      else { const serie = p.serie, d = dureeExtrait(); setTimeout(() => { if (G && G.p === p && p.serie === serie) y.jouer(p.debut === p.debutEcoute || d ? 0 : undefined); }, dans); if (d) G.coupe = setTimeout(() => { y.couper(); scene.mode = "repos"; }, dans + d * 1000); } }
    if (m.type === "buzzer" || m.type === "fredonne") G.appuis = arbitre.ouvrir({ id: "b" + p.i + "." + p.serie, joueurs: p.candidats().map((c) => salle.joueur(c)).filter(Boolean), debut: p.debut, surPremier: (j, x) => { if (p.buzz(j.cle, T(), x.reaction)) { salle.vibrer(j, [60, 40, 60]); salle.son("surprise"); } } });
  }
  if (phase === "parole") { scene.mode = "pause"; if (G.prep) G.prep.couper(); }
  if (phase === "revele") { scene.mode = p.annulee ? "repos" : "revele"; if (G.prep) p.annulee ? G.prep.couper() : G.prep.jouer(G.prep.regie && !dureeExtrait() ? undefined : dureeExtrait() ? 0 : undefined); if (!p.annulee) salle.son(Object.keys(p.trouve).length || m.type === "fredonne" ? "bien" : "rate"); const suite = p.manches[p.i + 1]; if (suite && suite.type !== "fredonne" && suite.morceau.source === "air") rendreAvance(suite.morceau.id, suite.arrangement); }
  if (phase === "scores" || phase === "equipes") { scene.mode = "repos"; if (G.prep) G.prep.couper(); salle.son("vague"); }
  dessiner(); vues(); direRegie();
}
function vues() { const p = G && G.p; if (!p || p.phase === "fin") return; const c = p.chef(), fin = p.fin == null || p.gel != null ? null : Math.round(p.fin + MUR); salle.vueTous((j) => vuePour(p, j.cle, { nom: nomDe, fin, chef: c })); }
function enPartie(j, m) {
  const p = G.p, r = p.message(j.cle, m, T(), m.t === "rep" || m.t === "ecrit" ? arbitre.dater(j, m.d, p.debut).reaction : undefined); if (r) salle.envoyer(j, r);
  if (r && r.t === "note") salle.son("clic", (Object.keys(p.reponses).length * 2) % 12); if (r && r.v === "oui") { salle.son("point"); salle.vibrer(j, [40, 40, 80]); } if (!G || G.p !== p) return; vues(); majJoueurs(); majCentre();
}
setInterval(() => { // le battement de la partie
  const p = G && G.p; if (!p || p.phase === "fin") return; const t = T(), y = G.prep;
  if (y && y.regie) {
    if (!regieLa()) { if (!G.perdue) { G.perdue = true; alerteRegie(); } y.silence = t; if (p.phase === "ecoute") p.geler(t); }
    else { if (G.perdue) { G.perdue = false; bandeau(""); } if (p.phase === "annonce" && !y.lance && t >= p.fin) y.jouer(0, dureeExtrait()); if (y.lance && !p.pret && t - y.silence > 5000) bandeau("La musique arrive (publicité ou chargement), le chrono attend"); else if (p.gel != null && p.phase === "ecoute" && y.silence && t - y.silence > 1500) bandeau("Petite coupure de la musique, le chrono attend"); else if (G.bandeau && p.phase !== "annonce") bandeau("");
      if ((p.gel != null || (y.lance && !p.pret && p.phase === "annonce")) && regie.suivi.n === y.n && t - y.silence > 45000) { y.silence = t; passer("Ce morceau ne démarre pas, on passe au suivant"); } }
  }
  if (!y && p.phase === "annonce" && !p.pret && t > p.fin + 500) { if (!G.bandeau) bandeau("L'orchestre s'accorde…"); } // premier air sur une machine lente
  p.tick(t); if (!G || !G.p || p.phase === "fin") return; const r = p.fin == null ? 0 : p.gel != null ? p.fin - p.gel : p.fin - t, z = zone.querySelector(".v-minuteur"); if (!z) return; const total = p.fin - p.debut, n = Math.max(0, Math.ceil(r / 1000)), voir = ["ecoute", "parole", "vote", "secret"].includes(p.phase);
  z.hidden = !voir; z.style.setProperty("--reste", Math.max(0, Math.min(1, r / total))); if (z.textContent !== String(n)) { z.textContent = n; z.classList.toggle("presse", n <= 5); if (voir && n <= 3 && n > 0 && p.gel == null && p.phase !== "parole") salle.son(n === 1 ? "tac" : "tic"); }
}, 100);
function bandeau(texte, ...plus) { if (!G || (!texte && !G.bandeau)) return; if (texte && G.bandeau === texte) return; G.bandeau = texte; document.querySelectorAll(".bandeau-bas").forEach((x) => x.remove()); if (texte) zone.append(el("div", { class: "bandeau-bas", role: "status" }, texte, ...plus)); }
const alerteRegie = () => bandeau("La régie ne répond plus, la partie attend.", el("button", { class: "v-bouton petit", onclick: ouvrirRegie }, "Rouvrir la régie"));

/* ================= mise en scène ================= */
function dessinerJoueurs() {
  const p = G.p, n = G.joueurs.length; const l = p.nbEquipes >= 2 ? G.joueurs.slice().sort((a, b) => p.equipes[a.cle] - p.equipes[b.cle]) : G.joueurs, z = zone.querySelector(".joueurs-bas"); if (!z) return;
  z.className = "joueurs-bas" + (n > 16 ? " n17" : n > 7 ? " n10" : ""); z.replaceChildren(...l.map((j) => el("div", { class: "jb", "data-cle": j.cle, style: { "--e": p.nbEquipes >= 2 ? EQUIPES[p.equipes[j.cle]].couleur : "var(--encre)" } }, el("span", { class: "tt" }, portrait(j), el("i", { class: "marque" })), el("span", { class: "nom" }, j.nom), el("b", null, p.points[j.cle])))); majJoueurs();
}
function majJoueurs() {
  const p = G && G.p; if (!p) return; const z = zone.querySelector(".joueurs-bas"); if (!z) return; if (z.children.length !== G.joueurs.length) return dessinerJoueurs(); const m = p.manche;
  for (const e of z.children) { const c = e.dataset.cle, r = p.reponses[c], ec = p.phase === "ecoute" || p.phase === "parole" || p.phase === "vote"; let k = "";
    if (m && p.phase === "revele") k = p.trouve[c] ? "trouve" : ""; else if (m && ec) k = c === p.dj ? "dj" : c === p.auteur() ? "mien" : c === p.buzzeur && p.phase !== "ecoute" ? "main" : p.bloques.has(c) ? "bloque" : m.type === "ecrit" ? (p.trouve[c] ? "trouve" : "") : m.type === "extrait" ? (p.trouve[c] || (r && r.palier === p.palier) ? "fait" : "") : r ? "fait" : "";
    e.className = "jb " + k + ((salle.joueur(c) || {}).connecte === false ? " absent" : ""); e.querySelector(".marque").textContent = { trouve: "✓", fait: "✓", dj: m && m.type === "fredonne" ? "🎤" : "🎧", mien: "🤫", main: "!", bloque: "✕" }[k] || ""; const b = e.lastChild, v = String(p.points[c]); if (b.textContent !== v) { b.textContent = v; e.classList.add("gagne"); } }
}
const gros = (t) => el("h2", { class: "v-titre gros" + (String(t).length > 34 ? " long" : "") }, t), grandJoueur = (c, classe) => { const j = salle.joueur(c); return el("div", { class: "vedette " + (classe || "") }, portrait(j), el("span", { class: "nom" }, j.nom)); };
function majCentre() { const p = G && G.p, z = zone.querySelector(".compte-trouve"); if (!z || !p) return; const n = Object.keys(p.trouve).length; z.textContent = n ? pluriel(n, "joueur a trouvé", "joueurs ont trouvé") : "Personne n'a encore trouvé"; }
function dessiner() {
  const p = G.p, m = p.manche, tete = zone.querySelector(".tete"), centre = zone.querySelector(".centre"); if (!tete) return; majJoueurs();
  tete.replaceChildren(...(m && p.phase !== "equipes" ? [el("div", { class: "pastille" }, "Manche " + (p.i + 1) + " / " + p.manches.length), el("div", { class: "pastille jaune" }, EPREUVES[m.type].nom)] : []), el("div", { class: "v-minuteur fixe", hidden: true }));
  centre.className = "centre c-" + p.phase + (m ? " t-" + m.type : ""); centre.replaceChildren(...[].concat(tableau(p, m)).filter(Boolean));
}
function tableau(p, m) {
  if (p.phase === "equipes") return el("div", { class: "equipes" }, p.tableauEquipes().sort((a, b) => a.n - b.n).map((e) => el("div", { class: "equipe v-entree", style: { "--e": e.couleur } }, el("h2", { class: "v-titre" }, e.nom), el("div", { class: "membres" }, e.membres.map((c) => portrait(salle.joueur(c)))))));
  if (p.phase === "scores") return classement(p);
  if (p.phase === "annonce") return el("div", { class: "v-panneau annonce v-entree" }, gros(m.clin ? "Répétition générale" : EPREUVES[m.type].nom), el("p", null, m.clin ? "Le dernier morceau, en grande tenue." : EPREUVES[m.type].regle), p.dj ? el("div", { class: "dj" }, portrait(salle.joueur(p.dj)), el("span", null, nomDe(p.dj) + (m.type === "fredonne" ? " fredonne" : " est au casque et juge"))) : null);
  if (p.phase === "secret") return el("div", { class: "v-panneau annonce" }, grandJoueur(p.dj), el("p", null, "choisit un air en secret…"));
  if (p.phase === "ecoute") {
    if (m.type === "choix" || m.type === "extrait") return [m.type === "extrait" ? el("div", { class: "paliers" }, PALIERS.map((x, i) => el("div", { class: "palier" + (i === p.palier ? " ici" : i < p.palier ? " passe" : "") }, el("b", null, (x.son / 1000).toLocaleString("fr-FR") + " s"), el("span", null, x.points + " points")))) : null, choix(m)];
    if (m.type === "ecrit") return el("div", { class: "v-panneau annonce" }, gros("Écris le titre !"), el("p", null, "Sur ton téléphone. " + (nomAuteur(m.morceau) ? "L'artiste rapporte 3 points de plus." : "Autant d'essais que tu veux.")), el("div", { class: "compte-trouve" }, "Personne n'a encore trouvé"));
    return el("div", { class: "v-panneau annonce" }, gros(p.bloques.size ? "On continue !" : "Buzze !"), el("p", null, m.type === "fredonne" ? nomDe(p.dj) + " fredonne : regarde, écoute, buzze." : "Buzze, puis dis le titre à voix haute."), m.type !== "fredonne" && m.arrangement ? el("p", { class: "petit" }, ARRANGEMENTS[m.arrangement].nom) : null);
  }
  if (p.phase === "parole") return el("div", { class: "v-panneau annonce parole v-saute" }, grandJoueur(p.buzzeur, "geant"), el("div", null, gros("Alors ?"), el("p", null, p.dj ? "Dis le titre à voix haute, " + nomDe(p.dj) + " juge." : "Dis le titre à voix haute, les autres votent ensuite.")));
  if (p.phase === "vote") return el("div", { class: "v-panneau annonce" }, el("p", null, "C'était"), gros(m.morceau.titre), el("p", null, nomDe(p.buzzeur) + " l'a dit ? Votez sur vos téléphones."));
  if (p.phase === "revele") return revelation(p, m); return null;
}
function choix(m, bonne) { return el("div", { class: "choix n" + m.choix.length + (bonne != null ? " fini" : "") }, m.choix.map((t, i) => el("div", { class: "prop" + (bonne === i ? " bonne" : ""), style: { "--f": COULEURS[i] } }, el("b", null, "ABCDEF"[i]), el("span", null, t)))); }
function revelation(p, m) {
  if (p.annulee) return el("div", { class: "v-panneau annonce" }, gros("On passe !"), el("p", null, "Ce morceau ne compte pas."));
  const x = m.morceau, l = p.joueurs.filter((c) => p.trouve[c]).sort((a, b) => p.gains[b] - p.gains[a]), M = MARIAGE(), info = x.source === "air" ? [x.auteur, x.date, CATEGORIES[x.cat]].filter(Boolean).join(" · ") : x.auteur;
  return el("div", { class: "disque v-entree" }, el("div", { class: "vinyle", "aria-hidden": "true" }, el("i")), el("div", { class: "etiquette" }, el("small", null, "C'était"), gros(x.titre), info ? el("p", { class: "artiste" }, info) : null, x.parNom ? el("p", { class: "par" }, p.auteur() ? portrait(salle.joueur(x.par)) : null, "Proposé par " + x.parNom) : null, m.clin && M && M.actif ? el("p", { class: "par" }, M.phrase()) : null),
    el("div", { class: "gagnants" }, l.length ? [...l.slice(0, l.length > 5 ? 4 : 5).map((c, i) => el("div", { class: "gagnant v-entree", style: { animationDelay: i * 0.12 + "s" } }, portrait(salle.joueur(c)), el("span", null, nomDe(c)), el("b", null, "+" + p.gains[c]))), l.length > 5 ? el("div", { class: "gagnant" }, "et " + (l.length - 4) + " de plus") : null] : el("div", { class: "gagnant personne" }, "Personne n'a trouvé !")));
}
function classement(p) {
  const eq = p.nbEquipes >= 2 ? p.tableauEquipes() : null, l = eq ? eq.map((e, i) => ({ rang: i + 1, nom: e.nom, points: e.points, couleur: e.couleur })) : p.classement().slice(0, 10).map((x) => { const j = salle.joueur(x.cle); return { rang: x.rang, nom: j.nom, points: x.points, couleur: j.couleur, j }; }), max = Math.max(1, ...l.map((x) => x.points));
  return el("div", { class: "v-panneau scores" + (l.length > 5 ? " deux-col" : "") }, l.map((x, i) => el("div", { class: "ligne-score v-entree", style: { animationDelay: i * 0.07 + "s" } }, el("b", { class: "rg" }, x.rang), x.j ? portrait(x.j) : null, el("span", { class: "nom" }, x.nom), el("span", { class: "jauge" }, el("i", { style: { width: (100 * x.points) / max + "%", background: x.couleur } })), el("b", null, x.points.toLocaleString("fr-FR")))));
}
function resultats() {
  const p = G.p, eq = p.nbEquipes >= 2 ? p.tableauEquipes() : null; if (G.prep) { G.prep.liberer(); G.prep = null; } if (G.source === "youtube") ordre({ act: "stop" }); G.jeton++; scene.mode = "revele"; scene.simule = true;
  const note = (c) => { const s = p.stats[c]; return pluriel(s.trouves, "trouvé") + (s.eclair != null ? ", éclair " + (s.eclair / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " s" : ""); };
  salle.resultats({ titre: eq ? "Victoire : " + eq[0].nom + " !" : "Le palmarès de la plage", texte: eq ? eq.map((e) => e.nom + " " + e.points.toLocaleString("fr-FR")).join("  ·  ") : "", classement: p.classement().map((x) => ({ cle: x.cle, points: x.points, note: note(x.cle) })) });
  zone.replaceChildren();
}
addEventListener("keydown", (e) => {
  if (!G || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector(".v-voile")) return; const i = SOURCES.findIndex((s) => s.id === G.vise);
  if (e.key === "+" || e.key === "=") return volume(1); if (e.key === "-") return volume(-1); if (G.p) { const t = T(); if (e.repeat) return; if (e.code === "KeyN") passerMain(); else if (/^(Numpad)?Enter$/.test(e.code) && ["revele", "scores"].includes(G.p.phase) && t - G.p.debut > 1200) { G.p.fin = t; G.p.tick(t); } return; } if (e.repeat) return;
  if (G.etape === "source" && ["ArrowRight", "ArrowLeft"].includes(e.code)) { let k = i; do k = (k + (e.code === "ArrowRight" ? 1 : 3)) % 4; while (!permise(SOURCES[k])); G.vise = SOURCES[k].id; salle.son("clic", k); choixSource(); }
  else if ((e.code === "Enter" || e.code === "NumpadEnter") && !(document.activeElement && document.activeElement.matches("button")) && T() - (G.entre || 0) > 250) { if (G.etape === "source") { G.entre = T(); prendreSource(G.vise); } else if (G.etape === "prepa" && !relecture) commencer(); }
});
addEventListener("pointerdown", () => son.debloquer()); addEventListener("keydown", () => son.debloquer());
window.MUSIQUE = { get G() { return G; }, p: null, get regie() { return regie; }, get morceaux() { return morceaux; }, get fichiers() { return fichiers; }, lireFichiers, son, scene }; // tests
