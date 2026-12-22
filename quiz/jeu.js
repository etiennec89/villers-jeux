/* Le Grand Quiz de la Digue : écran télé (déroulement et mise en scène). Les règles sont dans regles.js, les questions dans questions/. */
import { creerSalle, el, portrait } from "../commun/partie.js";
import { creerArbitre } from "../commun/horloge.js";
import * as R from "./regles.js"; import { replique } from "./repliques.js"; import * as D from "./dessins.js";

const Q = new URLSearchParams(location.search), VITESSE = Math.max(0.05, +Q.get("vite") || 1); // ?vite=0.3 raccourcit les pauses (tests)
const COULEURS = ["#cf2f3b", "#1b6a97", "#1f7d4d", "#9a5b00"], LETTRES = "ABCD", FLECHES = "←↑↓→", MEMOIRE = "villers_quiz_vus";
const racine = document.getElementById("quiz"), $ = (s) => racine.querySelector(s);
let G = null; // la partie en cours

const salle = creerSalle({
  jeu: "quiz", titre: "Le Grand Quiz de la Digue", accroche: "Huit épreuves, un goéland, et la mer qui monte.", min: 2, max: 24, bots: true,
  options: [
    { id: "duree", nom: "Durée", valeurs: [{ v: "courte", nom: "8 min" }, { v: "normale", nom: "13 min" }, { v: "longue", nom: "22 min" }], defaut: "normale" },
    { id: "niveau", nom: "Questions", valeurs: [{ v: "doux", nom: "Faciles" }, { v: "melange", nom: "Mélangées" }, { v: "corse", nom: "Corsées" }], defaut: "melange" },
    { id: "equipes", nom: "Équipes", valeurs: [{ v: 0, nom: "Chacun pour soi" }, 2, 3, 4], defaut: 0 }
  ],
  sur: {
    lancer(joueurs, options) { commencer(joueurs, options); },
    reprendre(joueurs, options, m) { commencer(joueurs, options, m); },
    message(j, m) { if (arbitre.message(j, m)) return; if (G && G.recolte) G.recolte.message(j, m); },
    entree(j, e) { if (G) clavier(j, e); },
    arrivee(j) { salle.annonce(j.nom + " est de retour"); majJoueurs(); }, depart(j) { salle.annonce(j.nom + " a perdu le réseau, sa place est gardée"); majJoueurs(); if (G && G.recolte) G.recolte.verifier(); },
    retour() { G = null; racine.replaceChildren(); racine.className = ""; }
  }
});
const arbitre = creerArbitre(salle);

/* ================= outils ================= */
/* les attentes d'une partie arrêtée ne se terminent jamais : la suite ne s'exécute pas */
const pause = (ms, reel) => new Promise((ok) => { const g = G; setTimeout(() => { if (G === g && g) ok(); }, reel ? Math.max(0, ms) : ms * VITESSE); });
const lireVus = () => { try { const l = JSON.parse(localStorage.getItem(MEMOIRE)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const garderVus = () => { try { localStorage.setItem(MEMOIRE, JSON.stringify(G.tirage.memoire())); } catch (e) { /* navigation privée */ } };
const stat = (j, k, n = 1) => { G.stats[j.cle][k] = (G.stats[j.cle][k] || 0) + n; };
const present = (j) => j.connecte || j.type !== "tel";
const chance = (q) => ({ f: 0.78, m: 0.58, c: 0.4 })[q.niveau];
const nomDe = (l) => (l.length === 1 ? l[0].nom : l.length <= 3 ? l.slice(0, -1).map((j) => j.nom).join(", ") + " et " + l[l.length - 1].nom : l.length + " joueurs");
const equipe = (j) => (G.equipes ? R.EQUIPES[G.equipes[j.cle]] : null);

function commencer(joueurs, options, m) {
  const id = Math.random().toString(36).slice(2, 7), equipes = m ? m.equipes : options.equipes ? Object.fromEntries([...R.repartir(joueurs, options.equipes)].map(([j, e]) => [j.cle, e])) : null;
  G = { id, joueurs: equipes ? joueurs.slice().sort((a, b) => equipes[a.cle] - equipes[b.cle]) : joueurs, options, equipes, programme: m ? m.programme : Q.has("manche") ? Q.get("manche").split(",").map((x) => ({ id: x, nb: +Q.get("nb") || 2 })) : R.programme(options.duree), depuis: m ? m.i : 0, n: 0, recolte: null, stats: Object.fromEntries(joueurs.map((j) => [j.cle, (m && m.stats[j.cle]) || {}])), marches: m && m.marches,
    tirage: R.creerTirage({ vus: lireVus(), niveau: options.niveau }) };
  joueurs.forEach((j) => { j.score = m ? m.scores[j.cle] || 0 : 0; j.d = { serie: 0, dir: "" }; });
  dessinerPage(); derouler().catch((e) => console.error("[quiz]", e));
}
async function derouler() {
  for (let i = G.depuis; i < G.programme.length; i++) {
    const m = G.programme[i]; G.i = i; G.manche = R.MANCHES[m.id];
    salle.memoriser({ i, programme: G.programme, equipes: G.equipes, stats: G.stats, scores: Object.fromEntries(G.joueurs.map((j) => [j.cle, j.score])) });
    await annoncer(m, i); await EPREUVES[m.id](m);
    if (m.id !== "finale") await tableau();
  }
}
function tirer(type, niveau) { const q = R.poser(G.tirage.tirer(type, niveau)); garderVus(); return q; }

/* ================= la page ================= */
function dessinerPage() {
  racine.replaceChildren(el("div", { class: "ciel" }), el("div", { class: "brume" }), el("div", { class: "eau" }, el("i"), el("i")),
    el("header", { class: "tete" }, el("div", { class: "manche" }), el("div", { class: "pas" }), el("div", { class: "theme" })),
    el("div", { class: "firmin-place" }, D.firmin(), el("div", { class: "bulle", hidden: true })),
    el("div", { class: "panneau v-panneau", hidden: true }), el("div", { class: "scene" }), el("footer", { class: "joueurs" }));
  const n = G.joueurs.length, bande = $(".joueurs"); bande.classList.toggle("serre", n > 12); bande.style.setProperty("--n", n);
  const groupe = (l, E) => el("div", { class: "groupe" + (E ? " equipe" : ""), style: E ? { "--e": E.couleur } : null }, E ? el("div", { class: "nom-equipe" }, E.icone + " " + E.nom + " ", el("b", { "data-equipe": E.id }, "0")) : null, el("div", { class: "rangee" }, l.map((j) => {
    j.d.fiche = el("div", { class: "fiche", "data-cle": j.cle, style: { "--c": j.couleur } }, portrait(j), el("span", { class: "coche" }, "✓"), el("span", { class: "gain" }), el("div", { class: "nom" }, j.nom), el("div", { class: "pts" }, "0")); return j.d.fiche;
  })));
  if (G.equipes) R.EQUIPES.forEach((E) => { const l = G.joueurs.filter((j) => G.equipes[j.cle] === E.id); if (l.length) bande.append(groupe(l, E)); }); else bande.append(groupe(G.joueurs));
  majJoueurs();
}
function majJoueurs() {
  if (!G) return; const max = Math.max(...G.joueurs.map((j) => j.score));
  G.joueurs.forEach((j) => { const f = j.d.fiche; if (!f) return; f.classList.toggle("absent", !present(j)); f.classList.toggle("premier", max > 0 && j.score === max); f.querySelector(".pts").textContent = j.score.toLocaleString("fr-FR"); });
  if (G.equipes) R.EQUIPES.forEach((E) => { const b = $(`[data-equipe="${E.id}"]`); if (b) b.textContent = R.scoreEquipe(G.joueurs.filter((j) => G.equipes[j.cle] === E.id).map((j) => j.score)).toLocaleString("fr-FR"); });
}
const nettoyerFiches = () => G.joueurs.forEach((j) => { j.d.fiche.classList.remove("fait", "bien", "rate", "main", "perd"); j.d.fiche.querySelector(".gain").textContent = ""; });
function donner(j, gain, bien) { // points d'une question, avec la petite bulle au-dessus du portrait
  const avant = j.score; j.score = R.ajouter(j.score, gain); const vrai = j.score - avant, f = j.d.fiche; f.classList.remove("fait"); f.classList.add(bien ? "bien" : "rate");
  f.classList.toggle("perd", vrai < 0); f.querySelector(".gain").textContent = vrai > 0 ? "+" + vrai : vrai < 0 ? "−" + -vrai : ""; return vrai;
}
let bulleT = null;
function dire(cle, mots, ms = 4200) { const b = $(".bulle"); if (!b) return; clearTimeout(bulleT); b.textContent = replique(cle, mots); b.hidden = false; b.classList.remove("v-saute"); void b.offsetWidth; b.classList.add("v-saute"); $(".firmin").classList.add("parle"); $("header.tete").classList.add("dit"); placerBulle(); bulleT = setTimeout(taire, ms); }
function placerBulle() { // une longue réplique cache le thème, au lieu de le couper en deux ; à revoir quand le thème change sous la bulle
  const b = $(".bulle"), h = $("header.tete"); if (!b || b.hidden) return; h.classList.remove("dit-long"); h.classList.toggle("dit-long", b.offsetWidth > ($(".theme").getBoundingClientRect().left || innerWidth) - b.getBoundingClientRect().left - 12);
}
function taire() { clearTimeout(bulleT); const b = $(".bulle"); if (!b) return; b.hidden = true; $(".firmin").classList.remove("parle"); $("header.tete").classList.remove("dit", "dit-long"); } // la bulle prend la place du titre, puis la rend
function entete(n, total, q) {
  $(".manche").textContent = G.manche.icone + " " + G.manche.nom; $(".pas").replaceChildren(...Array.from({ length: total }, (_, i) => el("i", { class: i < n ? "ok" : i === n ? "ici" : "" })));
  $(".theme").textContent = q ? q.icone + " " + q.nomTheme + " · " + R.NIVEAUX[q.niveau] : ""; placerBulle();
}
function panneau(texte, info) { const p = $(".panneau"); p.hidden = texte == null; if (texte == null) return; p.replaceChildren(el("div", { class: "texte" + (texte.length > 62 ? " long" : "") }, texte), el("div", { class: "info" }, info || "")); tasser(); }
const expliquer = (q, reponse) => { const i = $(".panneau .info"); if (i) { i.replaceChildren(...(reponse ? [el("b", null, reponse + " "), q.info] : [q.info])); i.classList.add("v-entree"); tasser(); } };
/* question et explication longues : le texte rétrécit juste assez pour tenir dans le panneau */
const deborde = (p) => { const l = [...p.children].filter((e) => e.offsetHeight), marge = p.clientHeight * 0.035; return l.length > 0 && (l[0].offsetTop < marge || l[l.length - 1].offsetTop + l[l.length - 1].offsetHeight > p.clientHeight - marge); };
function tasser() { const p = $(".panneau"); let t = 1; p.style.setProperty("--t", t); while (t > 0.76 && deborde(p)) p.style.setProperty("--t", t = Math.round((t - 0.04) * 100) / 100); }
const scene = (...e) => { const s = $(".scene"); s.replaceChildren(...e.flat()); return s; };
const tete = (j, extra) => el("div", { class: "tete-j", "data-cle": j.cle, style: { "--c": j.couleur } }, portrait(j), extra || null);

async function annoncer(m, i) {
  const M = R.MANCHES[m.id]; racine.className = "m-" + m.id; taire(); nettoyerFiches(); panneau(null); entete(-1, 0); $(".manche").textContent = "Épreuve " + (i + 1) + " sur " + G.programme.length;
  salle.son(m.id === "finale" ? "tambour" : m.id === "corne" ? "vague" : "surprise");
  salle.vueTous({ type: "attente", titre: M.nom, texte: M.regle, icone: M.icone });
  if (i === 0) dire("bienvenue"); else if (m.id === "finale") dire("finale"); else if (m.id === "criee") dire("criee");
  const deco = { corne: D.corne, phare: D.phare, train: D.locomotive, crabe: D.crabe, criee: D.cloche, cabines: D.cabine, maree: D.bouee, finale: D.escalier }[m.id];
  scene(el("div", { class: "annonce-manche v-panneau v-entree" }, el("div", { class: "vignette" }, deco ? deco() : el("span", null, M.icone)), el("div", null, el("h2", { class: "v-titre" }, M.nom), el("p", null, M.regle))));
  await pause(5200);
}
async function tableau() { // classement entre deux épreuves
  const cl = R.classer(G.joueurs.map((j) => ({ j, points: j.score }))), tete1 = cl[0].j, avant = G.meneur; G.meneur = tete1.cle; taire(); nettoyerFiches(); panneau(null); entete(-1, 0); $(".manche").textContent = "Le classement"; racine.className = "m-tableau";
  if (avant && avant !== tete1.cle && cl[0].points > (cl[1] ? cl[1].points : 0)) dire("doublette", { nom: tete1.nom });
  const max = Math.max(1, cl[0].points); let blocs;
  if (G.equipes) { const E = R.EQUIPES.map((x) => ({ E: x, l: G.joueurs.filter((j) => G.equipes[j.cle] === x.id) })).filter((x) => x.l.length).map((x) => ({ ...x, points: R.scoreEquipe(x.l.map((j) => j.score)) })), m2 = Math.max(1, ...E.map((x) => x.points));
    blocs = el("div", { class: "tableau equipes" }, R.classer(E).map((x, i) => el("div", { class: "ligne v-entree", style: { "--c": x.E.couleur, "--l": x.points / m2, animationDelay: i * 0.12 + "s" } }, el("span", { class: "rang" }, x.rang), el("span", { class: "bulot" }, x.E.icone), el("div", { class: "barre" }, el("i"), el("span", { class: "nom" }, x.E.nom), el("b", null, x.points.toLocaleString("fr-FR"))))), el("p", { class: "note" }, "Score d'équipe : la moyenne de ses joueurs"));
  } else blocs = el("div", { class: "tableau" + (cl.length > 8 ? " deux" : "") + (cl.length > 16 ? " trois" : ""), style: { "--lignes": cl.length > 16 ? 8 : cl.length > 8 ? Math.ceil(cl.length / 2) : cl.length } }, cl.map((x, i) => el("div", { class: "ligne v-entree", style: { "--c": x.j.couleur, "--l": x.points / max, animationDelay: i * 0.05 + "s" } }, el("span", { class: "rang" }, x.rang), portrait(x.j), el("div", { class: "barre" }, el("i"), el("span", { class: "nom" }, x.j.nom), el("b", null, x.points.toLocaleString("fr-FR"))))));
  scene(blocs); salle.son("vague");
  salle.vueTous((j) => { const x = cl.find((y) => y.j === j); return { type: "resultat", titre: "Tu es", rang: x.rang, sur: cl.length, points: j.score, texte: G.equipes ? "Équipe : " + equipe(j).nom : x.rang === 1 ? "Tout le monde te regarde." : cl[x.rang - 2].j.nom + (x.rang - 1 > 1 && cl[x.rang - 3].points === cl[x.rang - 2].points ? " et d'autres sont" : " est") + " juste devant." }; });
  await pause(5200);
}

/* ================= poser une question à tous et récolter les réponses ================= */
/* o : { temps, vue(j) → vue du téléphone (type compris), qui, valide(v, j), bot(j) → valeur, touche(j, dir, e) → valeur, assez(rep) → on arrête avant la fin, recu(j, v), entree(debut) }
   → { rep: Map(joueur → { v, reaction }), debut } */
async function demander(o) {
  const g = G, cle = g.id + "." + ++g.n, qui = o.qui || g.joueurs, temps = o.temps; nettoyerFaits();
  const debut = arbitre.programmer(g.joueurs, o.avance ?? 450), attente = debut - arbitre.maintenant(), fin = Date.now() + attente + temps * 1000, base = { cle, debut, fin }, rep = new Map(), essais = new Map();
  g.joueurs.forEach((j) => { if (qui.includes(j)) salle.vue(j, { ...o.vue(j), ...base }); }); await pause(attente, true); if (o.entree) o.entree(debut);
  return new Promise((ok) => {
    let clos = false; const minuteurs = [];
    const clore = () => { if (clos || G !== g) return; clos = true; m.arreter(); minuteurs.forEach(clearTimeout); g.recolte = null; for (const [j, v] of essais) if (!rep.has(j)) rep.set(j, { v, reaction: temps * 1000, auto: true }); ok({ rep, debut }); };
    let limite = Infinity; const enRoute = () => { // à zéro, une réponse partie à temps est peut-être encore en chemin : on l'attend, mais on refuse celles données après
      limite = arbitre.maintenant(); g.recolte.fini = true; const l = qui.filter((j) => j.type === "tel" && present(j) && !rep.has(j)); if (!l.length) return clore(); minuteurs.push(setTimeout(clore, Math.min(600, Math.max(...l.map(arbitre.trajet)) + 60))); };
    const verifier = () => { if (!clos && (o.assez ? o.assez(rep) : qui.every((j) => rep.has(j) || !present(j)))) { clos = true; setTimeout(() => { clos = false; clore(); }, 350); } };
    const noter = (j, v, date) => {
      if (clos || rep.has(j) || !qui.includes(j) || (o.valide && !o.valide(v, j))) return; const d = arbitre.dater(j, date, debut); if (d.date > limite) return; rep.set(j, { v, reaction: d.reaction });
      j.d.fiche.classList.add("fait"); salle.son("point", rep.size % 8); if (j.type === "tel") salle.vue(j, { ...o.vue(j), ...base, fait: v }); if (o.recu) o.recu(j, v, rep); verifier();
    };
    const m = salle.minuteur(temps, { fin: enRoute }); g.essais = essais;
    g.recolte = { cle, verifier, noter, clore, touche: o.touche, message(j, x) { if (x.cle !== cle) return; if (x.t === "rep") noter(j, x.v, x.d); else if (x.t === "essai" && qui.includes(j) && !clos && (!o.valide || o.valide(x.v, j))) essais.set(j, x.v); } };
    qui.filter((j) => j.type === "bot").forEach((j) => minuteurs.push(setTimeout(() => noter(j, o.bot ? o.bot(j) : 0, arbitre.maintenant()), Math.min(temps * 900, (1800 + Math.random() * 5200) * (o.vif || 1)) * Math.max(0.15, VITESSE)))); verifier();
  });
}
const nettoyerFaits = () => G.joueurs.forEach((j) => j.d.fiche.classList.remove("fait"));
/* joueurs au clavier : flèches = quatre réponses ; tenir gauche/droite règle un nombre */
function clavier(j, e) {
  const d = j.d, dir = Math.abs(e.x) > 0.5 ? (e.x < 0 ? 0 : 3) : Math.abs(e.y) > 0.5 ? (e.y < 0 ? 1 : 2) : -1, neuf = dir !== d.dir && dir >= 0; d.dir = dir;
  if (e.a && G.buzz) G.buzz.appuyer(j); if (G.recolte && G.recolte.touche && (neuf || e.a || e.b || dir >= 0)) { const v = G.recolte.touche(j, neuf ? dir : -1, { ...e, tenu: dir }); if (v !== undefined) G.recolte.noter(j, v, arbitre.maintenant()); }
}
const avecClavier = () => G.joueurs.some((j) => j.type === "clavier");
const toucheChoix = (j, dir) => (dir >= 0 ? dir : undefined);
/* clavier : un nombre se règle en tenant gauche ou droite, le bouton du joueur (Espace, ou E) valide ; sans validation, le dernier réglage compte */
const toucheNombre = (q, depart) => (j, dir, e) => { const d = j.d; if (d.q !== q.id) { d.q = q.id; d.v = depart; } if (e.a) return d.v; if (e.tenu === 0 || e.tenu === 3) { d.pas = Math.min(40, (dir >= 0 ? 0 : d.pas || 0) + 1); d.v = Math.min(q.max, Math.max(q.min, d.v + (e.tenu ? 1 : -1) * Math.max(1, Math.round((q.max - q.min) / 600 * d.pas)))); G.essais.set(j, d.v); taire(); salle.annonce(j.nom + " : " + R.ecrire(d.v, q)); } return undefined; };
const aideNombre = () => (avecClavier() ? "Au clavier : tiens gauche ou droite, puis Espace (ou E) pour valider" : "");
const botChoix = (q) => () => (Math.random() < chance(q) ? q.bonne : Math.floor(Math.random() * 4));
const vueChoix = (q, plus) => () => ({ type: "choix4", q: q.texte, choix: q.choix, ...plus });
const verdict = (j, juste, gain, q, plus = {}) => { salle.vue(j, { type: "verdict", ton: juste ? "bien" : "rate", gain, score: j.score, info: q.info, ...plus }); if (juste) salle.vibrer(j, [30, 40, 30]); };
const commenter = (bons, rep) => { if (!rep.size) dire("personne"); else if (!bons.length) dire("personne"); else if (bons.length === 1 && G.joueurs.length > 2) dire("seul", { nom: bons[0].nom }); else if (bons.length === G.joueurs.length) dire("tous"); else dire(bons.length >= rep.size / 2 ? "bien" : "bof"); };

/* quatre cartes de réponse ; la mise en scène dépend du genre : cabine, seau, caisse, planche */
function cartes(q, genre) {
  const k = avecClavier(); return el("div", { class: "cartes " + genre }, q.choix.map((t, i) => el("div", { class: "carte v-entree", "data-i": i, style: { "--f": COULEURS[i], animationDelay: i * 0.07 + "s" } }, el("div", { class: "haut" }, el("b", null, LETTRES[i]), k ? el("kbd", null, FLECHES[i]) : null), el("div", { class: "mot" + (t.length > 18 ? " long" : "") }, el("span", null, t)), genre === "seau" ? D.crabe() : null, el("div", { class: "qui" }))));
}
function devoiler(q, rep, mots) { // place les portraits sous leur réponse, puis ouvre la bonne
  const s = $(".cartes"); if (!s) return; [0, 1, 2, 3].forEach((i) => { const l = [...rep].filter(([, r]) => r.v === i).map(([j]) => j), z = s.children[i].querySelector(".qui"); z.classList.toggle("foule", l.length > 6); const place = s.classList.contains("planche") ? 7 : s.classList.contains("seau") ? 21 : s.classList.contains("caisse") ? 18 : 15, montres = l.length > place ? l.slice(0, place - 1) : l; z.replaceChildren(...montres.map((j) => tete(j, mots && mots(j))), ...(montres === l ? [] : [el("div", { class: "tete-j reste" }, "+" + (l.length - montres.length))])); });
  s.classList.add("fini"); [...s.children].forEach((c, i) => c.classList.add(i === q.bonne ? "bonne" : "fausse"));
}

/* ================= les épreuves ================= */
const EPREUVES = {
  async cabines(m) { await choixPourTous(m, "cabine", (q) => q.choix[q.bonne] + "."); },
  async crabe(m) { await choixPourTous(m, "seau", (q) => "L'intrus : " + q.choix[q.bonne] + "."); },

  /* ---------- buzzer ---------- */
  async corne(m) {
    for (let n = 0; n < m.nb; n++) {
      const q = tirer("choix"), mots = q.texte.split(" "), pas = 210, id = G.id + "b" + n; nettoyerFiches(); entete(n, m.nb, q); racine.classList.remove("eclaircie");
      const debut = arbitre.programmer(G.joueurs, 700), lu = debut + mots.length * pas, rates = new Set(), barres = new Set(); let suite = null;
      const zTexte = el("div", { class: "texte" + (q.texte.length > 62 ? " long" : "") }, mots.map((x) => el("span", { class: "cache" }, x + " "))); $(".panneau").hidden = false; $(".panneau").replaceChildren(zTexte, el("div", { class: "info" }));
      scene(el("div", { class: "corne-scene" }, el("div", { class: "ondes" }, el("i"), el("i"), el("i")), D.corne(), el("p", null, "Buzze dès que tu sais" + (avecClavier() ? " (Espace, ou E)" : ""))));
      let arret = Infinity; const g = G, lire = setInterval(() => { if (G !== g) return clearInterval(lire); const k = Math.floor((Math.min(arret, arbitre.maintenant()) - debut) / pas); [...zTexte.children].forEach((x, i) => x.classList.toggle("cache", i > k)); if (k >= mots.length) clearInterval(lire); }, 40);
      const M = G.buzz = arbitre.ouvrir({ id, joueurs: G.joueurs, debut, departage: (a, b) => a.score - b.score, surPremier: (j, i) => { if (suite) { const f = suite; suite = null; f({ j, ...i }); } }, surAppui: (j) => { j.d.fiche.classList.add("fait"); if (j.type === "tel") salle.vibrer(j, 30); } });
      const vueBuzz = (j) => ({ type: "buzz", id, cle: id, q: q.texte, debut, pas, arret: arret === Infinity ? null : arret, rate: rates.has(j) });
      salle.vueTous(vueBuzz); G.joueurs.filter((j) => j.type === "bot").forEach((j) => { if (Math.random() < 0.25 + chance(q) / 2) setTimeout(() => { if (G === g && suite) M.appuyer(j); }, (debut - arbitre.maintenant()) + (mots.length * pas * (0.7 + Math.random() * 0.8) + 600 + Math.random() * 3500)); });
      let fini = false, tours = 0;
      while (!fini && tours < 3) {
        const p = await new Promise((ok) => { // le premier buzz, ou personne
          let t = null; const lance = () => { t = salle.minuteur(tours ? 6 : R.MANCHES.corne.temps, { fin: () => { if (suite) { suite = null; ok(null); } } }); };
          suite = (x) => { if (t) t.arreter(); else clearTimeout(dep); ok(x); }; const dep = setTimeout(() => { if (G === g && suite) lance(); }, Math.max(0, (tours ? 0 : lu - 1500) - arbitre.maintenant())); if (tours) M.suivant();
        });
        if (!p) break;
        tours++; const j = p.j; arret = Math.min(arret, p.date); stat(j, "buzz"); salle.son("tac", 3); racine.classList.add("eclaircie"); clearInterval(lire); [...zTexte.children].forEach((x) => x.classList.remove("cache")); j.d.fiche.classList.add("main"); salle.vibrer(j, [60, 40, 60]); dire(p.exaequo ? "exaequo" : "buzz", { nom: j.nom });
        const derriere = M.file.length, dessin = () => scene(el("div", { class: "candidat" }, el("div", { class: "vedette v-saute" }, portrait(j), el("div", { class: "nom" }, j.nom), el("div", { class: "chrono" }, (p.reaction / 1000).toFixed(2).replace(".", ",") + " s"), derriere ? el("div", { class: "derriere" }, "+ " + derriere + " juste derrière") : null), cartes(q, "planche")));
        dessin(); barres.forEach((i) => $(".cartes").children[i].classList.add("barree"));
        const autres = G.joueurs.filter((x) => x !== j), paris = el("div", { class: "paris" }, el("div", { class: "oui" }, el("b", null, avecClavier() ? el("kbd", null, "←") : null, "Va trouver"), el("div", { class: "qui" })), el("div", { class: "non" }, el("b", null, avecClavier() ? el("kbd", null, "→") : null, "Va se tromper"), el("div", { class: "qui" }))); $(".candidat").append(paris);
        const { rep } = await demander({ temps: 9, avance: 250, vue: (x) => (x === j ? { type: "choix4", q: q.texte, choix: q.choix, barres: [...barres], titre: "À toi ! Vite !" } : { type: "pari", nom: j.nom, char: j.char, couleur: j.couleur }), valide: (v, x) => (x === j ? Number.isInteger(v) && v >= 0 && v < 4 && !barres.has(v) : v === 0 || v === 1),
          bot: (x) => { if (x !== j) return Math.random() < 0.6 ? 1 : 0; const l = [0, 1, 2, 3].filter((i) => !barres.has(i)); return Math.random() < chance(q) + 0.2 ? q.bonne : l[Math.floor(Math.random() * l.length)]; }, vif: 0.55, touche: (x, dir) => (dir < 0 ? undefined : x === j ? dir : dir === 0 ? 1 : dir === 3 ? 0 : undefined),
          assez: (r) => (r.has(j) || !present(j)) && autres.every((x) => r.has(x) || !present(x)), recu: (x, v) => { if (x === j) setTimeout(() => { if (G === g && G.recolte) G.recolte.clore(); }, 1500); if (x !== j) paris.children[v ? 0 : 1].querySelector(".qui").append(tete(x)); else $(".cartes").children[v].classList.add("choisie"); } });
        const v = rep.has(j) ? rep.get(j).v : null, juste = v === q.bonne; await pause(700); nettoyerFaits();
        autres.forEach((x) => { const r = rep.get(x); if (r) { const ok = (r.v === 1) === juste; if (ok) stat(x, "paris"); donner(x, ok ? R.BUZZ.pari : 0, ok); } });
        const gain = donner(j, juste ? R.BUZZ.juste : v == null && !present(j) ? 0 : R.BUZZ.faux, juste); if (juste) stat(j, "bons"); majJoueurs(); salle.son(juste ? "bien" : "rate"); dire(juste ? "buzzbon" : "buzzfaux", { nom: j.nom });
        $(".vedette").classList.add(juste ? "bien" : "rate"); if (v != null) $(".cartes").children[v].classList.add(juste ? "bonne" : "barree");
        if (juste) { fini = true; $(".cartes").classList.add("fini"); [...$(".cartes").children].forEach((c, i) => { if (i !== v) c.classList.add("fausse"); }); expliquer(q, q.choix[q.bonne] + "."); G.joueurs.forEach((x) => { const r = rep.get(x), ok = x === j || (r && (r.v === 1)); verdict(x, ok, x === j ? gain : r && ok ? R.BUZZ.pari : 0, q, { titre: x === j ? "Bravo !" : ok ? "Bien vu !" : r ? "Pari perdu" : "Pas de pari", reponse: q.choix[q.bonne] }); }); await pause(6200); }
        else { rates.add(j); if (v != null) barres.add(v); j.d.fiche.classList.remove("main"); salle.vue(j, { type: "attente", titre: "Raté !", texte: "La main passe. Regarde la télé.", icone: "🙈" }); await pause(1900); if (rates.size >= G.joueurs.length) break; nettoyerFiches(); if (tours < 3) { scene(el("div", { class: "corne-scene" }, el("div", { class: "ondes" }, el("i"), el("i"), el("i")), D.corne(), el("p", null, "La main est libre !"))); if (!M.file.length) G.joueurs.forEach((x) => { if (!rates.has(x)) salle.vue(x, vueBuzz(x)); }); } }
      }
      clearInterval(lire); M.fermer(); G.buzz = null;
      if (!fini) { // repêchage : tous ceux qui ne se sont pas trompés répondent
        [...zTexte.children].forEach((x) => x.classList.remove("cache")); racine.classList.add("eclaircie"); nettoyerFiches(); const qui = G.joueurs.filter((x) => !rates.has(x));
        if (qui.length && barres.size < 3) { dire("muet"); G.joueurs.forEach((x) => { if (rates.has(x)) salle.vue(x, { type: "attente", titre: "Repêchage", texte: "Les autres répondent. Croise les doigts, ou pas.", icone: "🤞" }); });
          const { rep } = await demander({ temps: 9, qui, vue: vueChoix(q, { barres: [...barres] }), valide: (v) => Number.isInteger(v) && v >= 0 && v < 4 && !barres.has(v), bot: botChoix(q), vif: 0.7, touche: toucheChoix, entree: () => { scene(cartes(q, "planche")); barres.forEach((i) => $(".cartes").children[i].classList.add("barree")); } });
          await reveler(q, rep, (r) => (r.v === q.bonne ? R.BUZZ.repechage : 0), q.choix[q.bonne] + ".", qui); } else { scene(cartes(q, "planche")); devoiler(q, new Map()); expliquer(q, q.choix[q.bonne] + "."); await pause(4500); }
      }
    }
  },

  /* ---------- vrai ou faux à la chaîne ---------- */
  async maree(m) {
    G.joueurs.forEach((j) => { j.d.serie = 0; }); const eau = () => $(".maree");
    const plateau = el("div", { class: "maree" }, el("div", { class: "camp vrai" }, el("b", null, "VRAI"), avecClavier() ? el("kbd", null, "←") : null), el("div", { class: "camp faux" }, el("b", null, "FAUX"), avecClavier() ? el("kbd", null, "→") : null), el("div", { class: "flot" })); const tetes = new Map(G.joueurs.map((j) => [j, tete(j, el("span", { class: "serie" }))])); plateau.append(...tetes.values());
    const placer = (rep) => { // au milieu en attendant, puis chacun dans son camp
      const zones = [[], [], []]; G.joueurs.forEach((j) => { const r = rep && rep.get(j); zones[!r ? 1 : r.v ? 0 : 2].push(j); });
      zones.forEach((l, z) => { const cols = 6, serre = G.joueurs.length > 12 ? 4 : 5; l.forEach((j, i) => { const lignes = Math.ceil(l.length / cols), r = Math.floor(i / cols), n = Math.min(cols, l.length - r * cols), x = [21, 50, 79][z] + ((i % cols) - (n - 1) / 2) * serre, y = 15 + (r - (lignes - 1) / 2) * serre, t = tetes.get(j); t.style.left = x + "%"; t.style.top = `calc(var(--u) * ${y})`; }); });
    };
    scene(plateau); placer(null);
    for (let n = 0; n < m.nb; n++) {
      const q = tirer("vraifaux"); nettoyerFiches(); entete(n, m.nb, q); plateau.classList.remove("fini", "v", "f"); placer(null); eau().style.setProperty("--eau", (n + 1) / m.nb);
      const { rep } = await demander({ temps: R.MANCHES.maree.temps, avance: 350, vue: (j) => ({ type: "vf", q: q.texte, serie: j.d.serie }), valide: (v) => v === true || v === false, bot: () => (Math.random() < chance(q) + 0.1 ? q.vrai : !q.vrai), vif: 0.6, touche: (j, dir) => (dir === 0 ? true : dir === 3 ? false : undefined), entree: () => panneau(q.texte) });
      placer(rep); await pause(450); plateau.classList.add("fini", q.vrai ? "v" : "f"); let vedette = null;
      G.joueurs.forEach((j) => { const r = rep.get(j), juste = !!r && r.v === q.vrai; j.d.serie = juste ? j.d.serie + 1 : 0; if (juste) stat(j, "bons"); stat(j, "serie", Math.max(0, j.d.serie - (G.stats[j.cle].serie || 0))); const g = donner(j, R.pointsVraiFaux(juste, j.d.serie), juste); tetes.get(j).classList.toggle("tombe", !juste); const s = tetes.get(j).querySelector(".serie"); s.textContent = j.d.serie >= 2 ? "×" + j.d.serie : ""; verdict(j, juste, g, q, { titre: q.vrai ? "C'était vrai" : "C'était faux", serie: j.d.serie }); if (j.d.serie >= 4 && (!vedette || j.d.serie > vedette.d.serie)) vedette = j; });
      majJoueurs(); expliquer(q, q.vrai ? "Vrai !" : "Faux !"); salle.son([...rep.values()].some((r) => r.v === q.vrai) ? "bien" : "rate"); if (vedette) dire("serie", { nom: vedette.nom, n: vedette.d.serie }, 3000); await pause(4300);
    }
  },

  /* ---------- estimation ---------- */
  async phare(m) {
    for (let n = 0; n < m.nb; n++) {
      const q = tirer("estimation"), pct = (v) => 4 + 82 * (Math.min(q.max, Math.max(q.min, v)) - q.min) / (q.max - q.min); nettoyerFiches(); entete(n, m.nb, q); racine.classList.remove("trouve");
      const jetee = el("div", { class: "phare-scene" }, el("div", { class: "jetee" }, [0, 0.25, 0.5, 0.75, 1].map((f) => { const v = Math.round(q.min + f * (q.max - q.min)); return el("span", { style: { left: pct(v) + "%" } }, R.ecrire(v, { unite: q.unite ? " " : "" }).trim()); })), D.phare(), el("div", { class: "faisceau" }), el("div", { class: "epingles" })), depart = q.min; // tout en bas : au milieu, valider sans réfléchir tombait souvent presque juste
      const { rep } = await demander({ temps: R.MANCHES.phare.temps, vue: () => ({ type: "estimer", q: q.texte, min: q.min, max: q.max, unite: q.unite, depart }), valide: (v) => Number.isFinite(v) && v >= q.min && v <= q.max, bot: () => Math.round(Math.min(q.max, Math.max(q.min, q.valeur + (Math.random() + Math.random() - 1) * (q.max - q.min) * 0.35))),
        touche: toucheNombre(q, depart), entree: () => { panneau(q.texte, aideNombre()); scene(jetee); } });
      const l = R.pointsEstimation(new Map([...rep].map(([j, r]) => [j, r.v])), q.valeur), z = jetee.querySelector(".epingles"), occupe = []; jetee.classList.add("pose"); const taille = G.joueurs.length > 14 ? 3.6 : 4.6;
      [...l].sort((a, b) => a.v - b.v).forEach((x) => { const p = pct(x.v); let h = 0; while (occupe.some((o) => o.h === h && Math.abs(o.p - p) < taille + 0.4)) h++; occupe.push({ p, h }); x.e = el("div", { class: "epingle", style: { left: p + "%", "--h": h, "--p": `calc(var(--u) * ${taille})`, "--c": x.j.couleur } }, portrait(x.j), h === 0 ? el("small", null, R.ecrire(x.v, { unite: "" })) : null); z.append(x.e); });
      salle.son("tambour"); await pause(2000); const vrai = el("div", { class: "vrai v-saute", style: { left: pct(q.valeur) + "%" } }, R.ecrire(q.valeur, q)); jetee.style.setProperty("--x", pct(q.valeur) + "%"); jetee.classList.add("fini"); await pause(900); jetee.append(vrai); racine.classList.add("trouve");
      G.joueurs.forEach((j) => { const x = l.find((y) => y.j === j), g = donner(j, x ? x.points : 0, !!x && x.rang === 1); if (x && x.rang === 1) { stat(j, "phare"); x.e.classList.add("gagne"); } verdict(j, !!x && x.rang === 1, g, q, { titre: !x ? "Pas de réponse" : x.ecart === 0 ? "Pile !" : x.rang === 1 ? "Le plus proche !" : x.rang + "e sur " + l.length, reponse: R.ecrire(q.valeur, q), toi: x ? R.ecrire(x.v, q) : null }); });
      majJoueurs(); expliquer(q); salle.son("bien"); const g1 = l.filter((x) => x.rang === 1); if (g1.length) dire(g1[0].ecart === 0 ? "pile" : "proche", { nom: nomDe(g1.map((x) => x.j)) }); else dire("personne"); await pause(7000);
    }
  },

  /* ---------- remettre dans l'ordre ---------- */
  async train(m) {
    for (let n = 0; n < m.nb; n++) {
      const q = tirer("ordre"); nettoyerFiches(); entete(n, m.nb, q);
      const { rep } = await demander({ temps: R.MANCHES.train.temps, vue: () => ({ type: "ordonner", q: q.texte, choix: q.choix }), valide: (v) => Array.isArray(v) && v.length === 4 && new Set(v).size === 4 && v.every((x) => Number.isInteger(x) && x >= 0 && x < 4), bot: () => (Math.random() < chance(q) ? q.bonOrdre : R.melanger([0, 1, 2, 3])), vif: 1.6,
        touche: (j, dir, e) => { const d = j.d; if (d.q !== q.id) { d.q = q.id; d.suite = []; } if (e.b) d.suite = []; if (dir >= 0 && !d.suite.includes(dir)) { d.suite.push(dir); salle.annonce(j.nom + " : " + d.suite.length + " sur 4"); } return d.suite.length === 4 ? d.suite.slice() : undefined; }, entree: () => { panneau(q.texte); scene(el("div", { class: "gare" }, el("div", { class: "quai" }, q.choix.map((t, i) => el("div", { class: "colis v-entree", style: { "--f": COULEURS[i], animationDelay: i * 0.08 + "s" } }, el("b", null, avecClavier() ? FLECHES[i] : "?"), el("span", null, t)))), el("div", { class: "rails" }))); } });
      const wagons = el("div", { class: "convoi" }, D.locomotive(), q.bonOrdre.map((i, k) => el("div", { class: "wagon", style: { "--f": COULEURS[i], "--k": k } }, el("b", null, k + 1), el("span", null, q.choix[i])))); $(".gare").classList.add("parti"); $(".gare").append(wagons); salle.son("vague"); await pause(3400);
      const bons = []; G.joueurs.forEach((j) => { const r = rep.get(j), x = R.pointsOrdre(r && r.v, q.bonOrdre, r && r.reaction, R.MANCHES.train.temps); if (x.parfait) { bons.push(j); stat(j, "bons"); } const g = donner(j, x.points, x.parfait); verdict(j, x.parfait, g, q, { titre: x.parfait ? "Sans-faute !" : r ? "Presque dans l'ordre" : "Pas de réponse", suite: q.suite }); });
      $(".gare").append(el("div", { class: "voyageurs v-entree" }, bons.length ? [el("b", null, bons.length > 1 ? "Sans-faute : " : "Seul sans-faute : "), ...bons.slice(0, 16).map((j) => tete(j))] : el("b", null, "Personne n'a tout bon. Le train est parti quand même."))); majJoueurs(); expliquer(q); salle.son(bons.length ? "bien" : "rate"); commenter(bons, rep); await pause(6500);
    }
  },

  /* ---------- enchère de confiance ---------- */
  async criee(m) {
    for (let n = 0; n < m.nb; n++) {
      const q = tirer("choix", n === m.nb - 1 && m.nb > 1 ? R.niveauCriee(G.options.niveau) : undefined); nettoyerFiches(); entete(n, m.nb, q); panneau("Prochaine question : " + q.nomTheme + ", niveau " + R.NIVEAUX[q.niveau] + ". Combien mises-tu ?");
      scene(el("div", { class: "criee-scene" }, D.cloche(), el("div", { class: "lot v-entree" }, el("span", null, q.icone), el("b", null, q.nomTheme), el("i", { class: "n-" + q.niveau }, R.NIVEAUX[q.niveau])), el("div", { class: "etal" }, R.MISES.map((x, i) => el("div", { class: "colonne" }, el("div", { class: "qui" }), el("b", null, avecClavier() ? el("kbd", null, FLECHES[i]) : null, x.nom))))));
      const parts = await demander({ temps: 9, vue: (j) => ({ type: "miser", theme: q.icone + " " + q.nomTheme, niveau: R.NIVEAUX[q.niveau], mises: R.MISES.map((x) => ({ nom: x.nom, montant: R.montantMise(j.score, x.id) })) }), valide: (v) => Number.isInteger(v) && v >= 0 && v < 4, bot: () => 1 + Math.floor(Math.random() * 3), vif: 0.6, touche: toucheChoix });
      const mise = new Map(G.joueurs.map((j) => { const id = parts.rep.has(j) ? parts.rep.get(j).v : present(j) ? 1 : 0; $(".etal").children[id].querySelector(".qui").append(tete(j)); return [j, R.montantMise(j.score, id)]; })); salle.son("tac", -5); $(".cloche").classList.add("sonne"); await pause(2000);
      const { rep } = await demander({ temps: R.MANCHES.criee.temps, vue: (j) => ({ type: "choix4", q: q.texte, choix: q.choix, titre: mise.get(j) ? "Mise : " + mise.get(j) : "Sans mise" }), valide: (v) => Number.isInteger(v) && v >= 0 && v < 4, bot: botChoix(q), touche: toucheChoix, entree: () => { panneau(q.texte); scene(cartes(q, "caisse")); } });
      await reveler(q, rep, (r, j) => R.gainCriee(mise.get(j), r.v === q.bonne), q.choix[q.bonne] + ".", G.joueurs, (j) => (mise.get(j) ? el("small", null, String(mise.get(j))) : null), (j) => R.gainCriee(mise.get(j), false));
    }
  },
  finale: (m) => finale(m)
};
async function choixPourTous(m, genre, phrase) {
  for (let n = 0; n < m.nb; n++) {
    const q = tirer(G.manche.type), T = G.manche.temps; nettoyerFiches(); entete(n, m.nb, q);
    const { rep } = await demander({ temps: T, vue: vueChoix(q), valide: (v) => Number.isInteger(v) && v >= 0 && v < 4, bot: botChoix(q), touche: toucheChoix, entree: () => { panneau(q.texte); scene(cartes(q, genre)); } });
    await reveler(q, rep, (r) => R.pointsChoix(r.v === q.bonne, r.reaction, T), phrase(q).replace(/\.\.$/, "."));
  }
}
async function reveler(q, rep, points, phrase, qui = G.joueurs, mots, absent) {
  nettoyerFaits(); const s = $(".cartes"); s.classList.add("suspense"); await pause(900); s.classList.remove("suspense"); devoiler(q, rep, mots); const bons = [];
  qui.forEach((j) => { const r = rep.get(j), juste = !!r && r.v === q.bonne; if (juste) { bons.push(j); stat(j, "bons"); } const g = donner(j, r ? points(r, j) : absent ? absent(j) : 0, juste); verdict(j, juste, g, q, { titre: juste ? "Bonne réponse !" : r ? "Eh non !" : "Trop tard !", reponse: q.choix[q.bonne] }); });
  majJoueurs(); expliquer(q, phrase); salle.son(bons.length ? "bien" : "rate"); commenter(bons, rep); await pause(6200);
}

/* ================= finale : l'escalier ================= */
async function finale(m) {
  const camps = G.equipes ? R.EQUIPES.map((E) => ({ nom: E.nom, icone: E.icone, couleur: E.couleur, membres: G.joueurs.filter((j) => G.equipes[j.cle] === E.id) })).filter((c) => c.membres.length) : G.joueurs.map((j) => ({ nom: j.nom, j, couleur: j.couleur, membres: [j] }));
  const points = camps.map((c) => R.scoreEquipe(c.membres.map((j) => j.score))); R.marchesDepart(points).forEach((x, i) => { camps[i].marche = x; camps[i].points = points[i]; }); G.camps = camps;
  const NB = R.nbMarches(m.nb), esc = el("div", { class: "escalier", style: { "--nb": NB } }, Array.from({ length: NB }, (_, i) => el("div", { class: "marche" + (i === NB - 1 ? " sommet" : ""), style: { "--i": i } }, i && i % 3 === 0 ? el("small", null, i) : null)), el("div", { class: "mer-finale" }), camps.map((c) => { c.e = el("div", { class: "grimpeur" + (c.j ? "" : " troupe"), style: { "--c": c.couleur } }, c.j ? portrait(c.j) : el("span", { class: "blason" }, c.icone), el("span", { class: "monte" })); return c.e; }));
  const poserCamps = () => { const piles = {}; const petit = camps.length > 12; esc.classList.toggle("petit", petit); camps.slice().sort((a, b) => b.points - a.points).forEach((c) => { const k = Math.min(NB - 1, Math.floor(c.marche)), h = piles[k] = (piles[k] || 0) + 1; c.e.style.setProperty("--m", Math.min(NB - 1, c.marche)); c.e.style.setProperty("--h", h - 1); }); camps.forEach((c) => { const n = piles[Math.min(NB - 1, Math.floor(c.marche))]; c.e.style.setProperty("--pile", n > 5 ? 5 / n : 1); }); };
  const zq = el("div", { class: "finale-q" }), decor = el("div", { class: "finale" }, zq, esc); scene(decor); poserCamps(); nettoyerFiches(); panneau("Vos points vous donnent votre marche de départ. Le plus haut à la fin gagne !"); entete(-1, 0); $(".manche").textContent = G.manche.icone + " " + G.manche.nom;
  salle.vueTous((j) => { const c = camps.find((x) => x.membres.includes(j)); return { type: "attente", titre: "Marche " + c.marche, texte: (c.j ? "Tu pars" : c.nom + " partent") + " de la marche " + c.marche + ". Chaque bonne réponse fait monter de 2.", icone: "🪜" }; }); salle.son("tambour"); await pause(4500);
  for (let n = 0; n < m.nb; n++) {
    const q = tirer("choix", R.niveauFinale(G.options.niveau, n)), mer = R.niveauMer(n); nettoyerFiches(); entete(n, m.nb, q); esc.style.setProperty("--mer", mer); camps.forEach((c) => c.e.classList.toggle("mouille", c.marche < mer)); if (n === m.nb - 1) salle.annonce("Dernière question !");
    const { rep } = await demander({ temps: G.manche.temps, vue: vueChoix(q), valide: (v) => Number.isInteger(v) && v >= 0 && v < 4, bot: botChoix(q), touche: toucheChoix, entree: () => { panneau(q.texte); zq.replaceChildren(cartes(q, "planche")); } });
    nettoyerFaits(); await pause(900); devoiler(q, rep); const g = R.monter(camps.map((c) => ({ marche: c.marche, reponses: c.membres.filter((j) => present(j) || rep.has(j)).map((j) => ({ juste: rep.has(j) && rep.get(j).v === q.bonne, reaction: rep.has(j) ? rep.get(j).reaction : null })) })), mer), bons = [];
    g.forEach((x, i) => { const c = camps[i]; c.marche += x.gain; c.e.querySelector(".monte").textContent = x.gain ? "+" + String(x.gain).replace(".", ",") + (x.bouee ? " 🛟" : x.rapide ? " ⚡" : "") : ""; c.membres.forEach((j) => { const r = rep.get(j), juste = !!r && r.v === q.bonne; if (juste) { bons.push(j); stat(j, "bons"); } j.d.fiche.classList.remove("fait"); j.d.fiche.classList.add(juste ? "bien" : "rate"); verdict(j, juste, null, q, { titre: juste ? "Bonne réponse !" : r ? "Eh non !" : "Trop tard !", reponse: q.choix[q.bonne], monte: x.gain, bouee: x.bouee, rapide: x.rapide, marche: c.marche }); }); });
    salle.son(bons.length ? "bien" : "rate"); expliquer(q, q.choix[q.bonne] + "."); commenter(bons, rep); await pause(800); poserCamps(); camps.forEach((c) => c.e.classList.remove("mouille")); await pause(5600); camps.forEach((c) => { c.e.querySelector(".monte").textContent = ""; });
  }
  /* égalité au sommet : une dernière estimation, tout le monde répond, seuls les ex æquo comptent */
  const haut = Math.max(...camps.map((c) => c.marche)); let tete2 = camps.filter((c) => c.marche === haut);
  if (tete2.length > 1) {
    dire("egalite"); salle.son("tambour"); panneau("Égalité entre " + tete2.map((c) => c.nom).slice(0, 4).join(", ") + (tete2.length > 4 ? "…" : "") + " ! Une dernière estimation départage."); zq.replaceChildren(); salle.vueTous({ type: "attente", titre: "Égalité !", texte: "Une estimation pour départager.", icone: "🌊" }); await pause(3800);
    const q = tirer("estimation"), depart = q.min; nettoyerFiches(); entete(-1, 0, q);
    const { rep } = await demander({ temps: 20, vue: () => ({ type: "estimer", q: q.texte, min: q.min, max: q.max, unite: q.unite, depart }), valide: (v) => Number.isFinite(v) && v >= q.min && v <= q.max, bot: () => Math.round(q.min + Math.random() * (q.max - q.min)), entree: () => panneau(q.texte, aideNombre()), touche: toucheNombre(q, depart) });
    const l = tete2.map((c) => { const r = c.membres.map((j) => rep.get(j)).filter(Boolean).sort((a, b) => Math.abs(a.v - q.valeur) - Math.abs(b.v - q.valeur))[0]; return { j: c, ecart: r ? Math.abs(r.v - q.valeur) : Infinity, reaction: r ? r.reaction : Infinity, v: r && r.v }; });
    zq.replaceChildren(el("div", { class: "duel" }, l.sort((a, b) => a.ecart - b.ecart).slice(0, 6).map((x) => el("div", { class: "v-carte v-entree" }, x.j.j ? portrait(x.j.j) : el("span", { class: "blason" }, x.j.icone), el("span", null, x.j.nom), el("b", null, x.v != null ? R.ecrire(x.v, q) : "pas de réponse"))))); expliquer(q, R.ecrire(q.valeur, q) + "."); tete2 = R.departager(l); tete2.forEach((c) => { c.marche++; }); poserCamps(); salle.son("bien");
    G.joueurs.forEach((j) => { const r = rep.get(j); verdict(j, tete2.some((c) => c.membres.includes(j)), null, q, { titre: tete2.some((c) => c.membres.includes(j)) ? "Victoire !" : "C'est plié", reponse: R.ecrire(q.valeur, q), toi: r ? R.ecrire(r.v, q) : null }); }); await pause(5500);
  }
  podium(camps, tete2);
}
function podium(camps, gagnants) {
  const prix = {}, donnerPrix = (k, texte) => { const max = Math.max(0, ...G.joueurs.map((j) => G.stats[j.cle][k] || 0)); if (max >= 2 || (k === "phare" && max)) G.joueurs.filter((j) => (G.stats[j.cle][k] || 0) === max).slice(0, 1).forEach((j) => { prix[j.cle] = prix[j.cle] || texte(max); }); };
  donnerPrix("serie", (n) => n + " vrai ou faux d'affilée"); donnerPrix("buzz", (n) => n + " buzz"); donnerPrix("paris", (n) => "a gagné " + n + " paris"); donnerPrix("phare", () => "l'œil du phare"); donnerPrix("bons", (n) => n + " bonnes réponses");
  const cl = R.classementFinal(camps).map(({ j, c }, i, l) => ({ cle: j.cle, points: R.marcheCourte(l, i) ? (G.equipes ? c.icone : "🪜") + " " + c.marche.toLocaleString("fr-FR") : (G.equipes ? c.icone + " " : "") + R.pluriel(c.marche, "marche"), note: prix[j.cle] || R.pluriel(j.score, "point") + " avant la finale" }));
  const noms = gagnants.map((c) => c.nom), titre = G.equipes ? noms.join(" et ") + " l'emportent !" : gagnants.length === 1 ? noms[0] + " garde les pieds au sec !" : noms.length <= 3 ? noms.slice(0, -1).join(", ") + " et " + noms[noms.length - 1] + " à égalité !" : "Égalité au sommet !";
  salle.resultats({ titre, classement: cl });
}

window.QUIZ = { get G() { return G; }, salle, arbitre, R, panneau, expliquer };
/* captures et tests : ?bots=8 remplit la salle, &aller lance, &manche=phare,finale ne joue que ces épreuves (&nb=2 questions chacune),
   &vite=0.3 raccourcit les pauses */
if (Q.has("bots")) { const pret = () => { while (salle.joueurs.length < +Q.get("bots")) window.VILLERS_SALLE.ajouterBot(); if (Q.has("aller")) setTimeout(salle.lancer, 300); }; setTimeout(pret, 50); }
