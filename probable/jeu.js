/* Le plus probable : écran télé. Règles dans regles.js, questions dans questions.js ; salle, joueurs, reconnexion et podium
   viennent du kit commun/partie.js. Tout texte de joueur passe par el() : nœud texte, jamais du HTML.
   Le vote d'un joueur ne repart que vers son propre téléphone. En vote « secret », la télé ne dit jamais qui a voté quoi.
   Tests et captures : ?rythme=0.3 accélère les scènes (pas les minuteurs) ; flèche droite = passer à la suite. */
import { creerSalle, el, portrait, pluriel } from "../commun/partie.js";
import * as R from "./regles.js"; import { THEMES } from "./questions.js"; import { ginette } from "./ginette.js";

const zone = document.getElementById("jeu"), VUS = "probable_vus", RYTHME = Math.max(0.1, Math.min(2, +new URLSearchParams(location.search).get("rythme") || 1));
let P = null, options = {}, minuteur = null, suite = null, pas = [], ecran = {}, uid = "", oiseau = null, zArdoise, zScene, enAttente = [];
const habitues = new Set(); // ceux qui ont déjà vu les règles : « Rejouer » va droit à la première question
const lireVus = () => { try { const v = JSON.parse(localStorage.getItem(VUS)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const noterVu = (id) => { try { localStorage.setItem(VUS, JSON.stringify([...lireVus().filter((x) => x !== id), id].slice(-130))); } catch (e) { /* navigation privée */ } };

const salle = creerSalle({
  jeu: "probable", titre: "Le plus probable", accroche: "Qui est le plus susceptible de… ? Votez, on compte les galets.", min: 3, max: 20,
  options: [ // deux rangées au plus : au-delà, les planches du bas cacheraient le code de la salle
    { id: "manches", nom: "Questions", valeurs: [6, 10, 15], defaut: 10 },
    { id: "duels", nom: "Duels", valeurs: [{ v: "jamais", nom: "Non" }, { v: "parfois", nom: "Un peu" }, { v: "toujours", nom: "Tout" }], defaut: "parfois" },
    { id: "votes", nom: "Votes", valeurs: [{ v: "secrets", nom: "Secrets" }, { v: "montres", nom: "Montrés" }], defaut: "secrets" },
    { id: "theme", nom: "Thème", valeurs: [{ v: "tout", nom: "Tout" }, { v: "soiree", nom: "Soirée" }, { v: "vacances", nom: "Vacances" }, { v: "quotidien", nom: "Quotidien" }, { v: "absurde", nom: "Absurde" }, { v: "mariage", nom: "Mariage" }], defaut: "tout" }
  ],
  sur: {
    lancer(joueurs, o) {
      options = o; const M = window.VILLERS_MARIAGE, oui = M && M.actif, maries = oui && M.ids.length === 2 ? M.ids.map((id) => (joueurs.find((j) => j.char === id) || {}).cle) : [];
      P = R.creerPartie(joueurs.map((j) => j.cle), o.manches, { theme: o.theme, duels: o.duels, vus: lireVus(), couple: oui ? M.couple() : "", maries: maries.every(Boolean) ? maries : null }); R.reporterIdees(P, enAttente); enAttente = []; demarrer();
      if (P.joueurs.every((c) => habitues.has(c))) annonce(); else bienvenue(); P.joueurs.forEach((c) => habitues.add(c));
    },
    reprendre(joueurs, o, m) {
      options = o; P = m; if (!P || !Array.isArray(P.manches) || joueurs.length < 2) return salle.finir(); R.garderJoueurs(P, joueurs.map((j) => j.cle)); demarrer();
      ({ annonce, voter, vedette, scores, titres }[P.phase] || annonce)(); // points déjà comptés pendant la révélation : on reprend à la vedette
    },
    message: recevoir, arrivee() { if (!P) return; revoir(); majClients(); }, depart() { if (!P) return; revoir(); majClients(); verifier(); },
    retour() { if (P) enAttente = P.idees || []; arreter(); P = null; zone.hidden = true; zone.replaceChildren(); }
  }
});

/* ================= outils ================= */
const J = (c) => salle.joueur(c) || { cle: c, nom: "?", couleur: "#888", connecte: false }, nom = (c) => J(c).nom;
const noms = (l) => (l.length > 1 ? l.slice(0, -1).map(nom).join(", ") + " et " + nom(l[l.length - 1]) : l.length ? nom(l[0]) : "");
const montres = () => options.votes === "montres", auHasard = (l) => l[Math.floor(Math.random() * l.length)], presents = () => P.joueurs.filter((c) => J(c).connecte);
const vueDe = (j) => { if (ecran.vue) salle.vue(j, ecran.vue(j.cle)); }, revoir = () => { if (ecran.vue) salle.vueTous((j) => ecran.vue(j.cle)); }, vues = (f) => { ecran.vue = f; salle.vueTous((j) => f(j.cle)); };
const phase = (p) => { P.phase = p; salle.memoriser(P); }, garder = () => salle.memoriser(P), cleTour = () => uid + "-" + P.i + "-" + R.question(P).id;
function arreter() { pas.forEach(clearTimeout); pas = []; suite = null; if (minuteur) { minuteur.arreter(); minuteur = null; } ecran = {}; }
const dans = (ms, f) => { pas.push(setTimeout(f, ms * RYTHME)); };
const etape = (f) => { let fait = false; return (suite = () => { if (fait) return; fait = true; arreter(); f(); }); };
const puis = (ms, f) => dans(ms, etape(f));
/* tout le monde a répondu : on n'attend pas la fin du minuteur, mais on laisse une seconde pour changer d'avis */
function verifier() { if (!P || P.phase !== "voter" || !suite || ecran.presque) return; const l = presents(), fini = () => { const x = presents(); return x.length && x.every((c) => R.aFini(P, c)); }; if (l.length && fini()) { const s = suite; ecran.presque = true; dans(1100, () => { if (P && fini()) s(); else ecran.presque = false; }); } }
addEventListener("keydown", (e) => { if (P && salle.phase === "jeu" && e.code === "ArrowRight" && !e.repeat && suite && !document.querySelector(".v-voile")) { e.preventDefault(); suite(); } });
const regarde = (icone, titre, texte, ton) => ({ type: "regarde", icone, titre, texte: texte || "", ton: ton || "" });

/* ================= messages des téléphones ================= */
function recevoir(j, m) {
  if (!P) return; const c = j.cle;
  if (m.t === "idee") { const r = R.proposer(P, c, m.texte); salle.envoyer(j, { t: "idee", r, reste: R.MAX_IDEES - P.stats[c].idees, garde: m.garde === true }); if (r === "ok") { salle.son("clic", 5); garder(); if (P.phase === "voter") oiseau.dire(auHasard(["Oh, un petit papier dans la boîte à idées !", "Quelqu’un a une question… et moi, j’ai hâte.", "Merci pour l’idée ! Je la glisse dans la pile."]), "rit"); } return; }
  if (P.phase !== "voter" || m.cle !== cleTour()) return;
  if (m.t === "vote") { const neuf = P.votes[c] === undefined; if (!R.voter(P, c, m.pour)) return; if (neuf) salle.son("point", Object.keys(P.votes).length); }
  else if (m.t === "pari") { if (!R.parier(P, c, m.n)) return; }
  else if (m.t === "passer" && salle.chef() === j) { if (R.passer(P)) { salle.annonce("Question suivante !"); garder(); voter(); } else if (suite) suite(); return; } else return;
  garder(); vueDe(j); majClients(); verifier();
}

/* ================= décor permanent ================= */
function demarrer() {
  arreter(); uid = P.uid = P.uid || Math.random().toString(36).slice(2, 7); // les réponses en retard d'une autre partie sont ignorées
  const g = Array.from({ length: 21 }, (_, i) => { const x = i * 50, y = 6 + 22 * (1 - ((x % 250) / 125 - 1) ** 2); return `<circle cx="${x}" cy="${y + 6}" r="5.5" fill="${["#ffd45e", "#ff9d7a", "#fff2c4"][i % 3]}"/>`; }).join("");
  const fil = Array.from({ length: 4 }, (_, i) => `M${i * 250} 6Q${i * 250 + 125} 50 ${i * 250 + 250} 6`).join(""), dec = el("div", { class: "guirlande", "aria-hidden": "true" }); dec.innerHTML = `<svg viewBox="0 0 1000 40" preserveAspectRatio="none"><path d="${fil}" fill="none" stroke="#1a2440" stroke-width="2"/>${g}</svg>`;
  zArdoise = el("header", { class: "ardoise cachee" }); zScene = el("main", { class: "scene" }); oiseau = ginette();
  zone.replaceChildren(el("div", { class: "soleil" }), el("div", { class: "sable" }), dec, el("div", { class: "store" }), zArdoise, zScene); zone.hidden = false;
}
function ardoise() {
  const q = R.question(P), t = THEMES[q.cat], [debut, fin] = [R.phrase({ ...q, texte: "" }).replace(/ (de |d’)? *\?$/, ""), R.de(q.texte) + " ?"], h = el("h2", { class: "v-titre" }, "… " + fin);
  zArdoise.classList.remove("cachee"); zArdoise.replaceChildren(el("div", { class: "ligne" }, el("em", null, "Question " + (P.i + 1) + " / " + P.manches.length), el("span", null, t.icone + " " + t.nom), q.duel ? el("span", null, "⚔️ Duel") : null, montres() ? el("span", null, "👁 votes montrés") : el("span", null, "🤫 votes secrets")), el("div", { class: "texte" }, el("div", { class: "debut" }, debut), h));
  ajuster();
}
/* prénoms d'invités très longs, ou trois ex æquo : même principe dans la colonne du résultat */
function ajusterNoms() { const d = zScene && zScene.querySelector(".vedette .dit"), h = d && d.querySelector("h3"); if (!h) return; h.style.fontSize = ""; let t = parseFloat(getComputedStyle(h).fontSize); const u = Math.min(innerWidth / 100, innerHeight / 56.25); while ((h.scrollWidth > d.clientWidth || d.scrollHeight > d.clientHeight + 1) && t > 2 * u) { t *= 0.94; h.style.fontSize = t + "px"; } }
/* question longue : on réduit au lieu de couper */
function ajuster() { const b = zArdoise && zArdoise.querySelector(".texte"), h = b && b.querySelector("h2"); if (!h) return; h.style.fontSize = ""; let t = parseFloat(getComputedStyle(h).fontSize); const u = Math.min(innerWidth / 100, innerHeight / 56.25); while (b.scrollHeight > b.clientHeight + 1 && t > 1.6 * u) { t *= 0.95; h.style.fontSize = t + "px"; } }
addEventListener("resize", () => { if (P) { ajuster(); ajusterNoms(); } }); if (document.fonts) document.fonts.addEventListener("loadingdone", () => { if (P) { ajuster(); ajusterNoms(); } });

/* ================= 0. bienvenue ================= */
function bienvenue() {
  arreter(); phase("annonce"); zArdoise.classList.add("cachee"); const regle = (n, t) => el("li", { style: { animationDelay: 0.3 + n * 0.5 + "s" } }, el("b", null, n), t);
  zScene.replaceChildren(el("div", { class: "grand-titre v-entree", style: { top: "calc(var(--u) * -12)", fontSize: "calc(var(--u) * 7)" } }, "Le plus probable"), oiseau.element, el("div", { class: "annonce" }, el("ul", { class: "regles" }, regle(1, "Une question s’affiche : vote " + (montres() ? "au téléphone" : "en secret") + " pour la personne qui lui va le mieux."), regle(2, "Tu penses comme la majorité ? +" + R.POINTS.majorite + " points."), regle(3, "Devine combien de voix tu vas recevoir, toi : +" + R.POINTS.pari + "."), regle(4, "Et glisse tes propres questions dans la boîte à idées !"))));
  oiseau.dire("Bienvenue au café de la digue ! Moi, c’est Ginette. Je sers le café et je compte les voix.", "rit"); vues(() => regarde("☕", "Installe-toi en terrasse", "Les règles sont sur la télé.")); salle.son("vague"); puis(9500, annonce);
}

/* ================= 1. annonce ================= */
function annonce() {
  arreter(); const q = R.ouvrirManche(P), t = THEMES[q.cat]; phase("annonce"); zArdoise.classList.add("cachee");
  zScene.replaceChildren(oiseau.element, el("div", { class: "annonce" }, el("div", { class: "icone v-saute" }, q.duel ? "⚔️" : t.icone), el("h3", { class: "v-entree" }, q.maries ? "Le duel des mariés !" : q.duel ? noms([q.duel[0]]) + " contre " + nom(q.duel[1]) : t.nom), el("p", { class: "v-entree" }, q.duel ? "Un duel ! Tout le monde choisit son camp." : q.cat === "maison" ? "Quelqu’un, ici, a écrit cette question…" : "Question " + (P.i + 1) + " sur " + P.manches.length)));
  oiseau.dire(auHasard(q.duel ? ["Un duel ? Poussez les chaises !", "Que chacun choisisse son camp, avec élégance.", "Deux noms, un seul titre."] : q.cat === "maison" ? ["Celle-là vient de la salle. Je ne dirai pas de qui.", "Un client a laissé ce mot sous sa tasse."] : R.derniere(P) ? ["Dernière question, après je ferme !"] : ["Celle-ci va faire parler la terrasse.", "Regardez bien vos voisins.", "Je pense déjà à quelqu’un. Pas vous ?", "On vote avec le cœur, pas avec les coudes."]));
  vues((c) => (q.duel && q.duel.includes(c) ? regarde("⚔️", "À toi, tu es en duel !", "Contre " + nom(q.duel.find((x) => x !== c))) : regarde(q.duel ? "⚔️" : t.icone, q.duel ? "Un duel !" : t.nom, "Question " + (P.i + 1) + " sur " + P.manches.length))); salle.son(q.duel ? "surprise" : "arrivee"); puis(3300, voter);
}

/* ================= 2. vote ================= */
function client(c, etat) { const j = J(c); return el("div", { class: "client", "data-cle": c }, portrait(j), etat ? el("span", { class: "coche" }) : null, el("div", { class: "nom" }, j.nom)); }
function voter() {
  arreter(); phase("voter"); const q = R.question(P), C = cleTour(), n = P.joueurs.length; if (q.cat !== "maison") noterVu(q.id); ardoise();
  const l = P.joueurs.map((c) => client(c, true)), compte = el("div", { class: "compte" });
  zScene.replaceChildren(oiseau.element, ...(q.duel ? [el("div", { class: "face" }, client(q.duel[0]), el("div", { class: "contre" }, "VS"), client(q.duel[1])), el("div", { class: "votants" + (n > 12 ? " serre" : "") }, l)] : [el("div", { class: "terrasse" + (n > 16 ? " n17" : n > 12 ? " n13" : n > 8 ? " n9" : n < 6 ? " n3" : "") }, l)]), compte);
  oiseau.dire(auHasard(q.duel ? ["Un seul des deux aura la palme.", "Restez amis, surtout."] : ["Chut… on vote en silence.", "On a le droit de voter pour soi. Ça, c’est du courage.", "Ne regardez pas tous la même personne !", "Votez, puis devinez votre propre score.", "J’en connais un ou une qui rougit déjà."]));
  minuteur = salle.minuteur(n > 12 ? 40 : 30, { fin: () => { if (!presents().length && !Object.keys(P.votes).length) voter(); else if (suite) suite(); } }) /* tout le monde a perdu le réseau : on repose la question */; const fin = minuteur.fin; etape(depouiller); majClients();
  const liste = salle.fiches(R.candidats(P)).map(({ cle, char, nom: x, couleur }) => ({ cle, char, nom: x, couleur }));
  vues((c) => ({ type: "vote", cle: C, question: R.phrase(q), duel: !!q.duel, liste, moi: c, chef: (salle.chef() || {}).cle === c, reste: R.MAX_IDEES - P.stats[c].idees, n: P.joueurs.length, vote: P.votes[c] ?? null, pari: P.paris[c] ?? null, montres: montres(), fin })); salle.son("lancer");
}
function majClients() {
  if (!P || P.phase !== "voter") return; let ok = 0; zScene.querySelectorAll(".client[data-cle]").forEach((e) => { const j = J(e.dataset.cle), x = e.querySelector(".coche"); e.classList.toggle("absent", !j.connecte); if (!x) return; const f = R.aFini(P, j.cle); ok += f; e.classList.toggle("ok", f); x.textContent = f ? "✓" : j.connecte ? "…" : "⚡"; });
  const z = zScene.querySelector(".compte"); if (z) z.replaceChildren(el("b", null, ok), " sur " + P.joueurs.length + (ok > 1 ? " ont voté" : " a voté"));
}

/* ================= 3. les galets ================= */
const GALETS = ["#a9b4b8", "#c4b8a4", "#8d9aa3", "#d6cdbd", "#9c8f86"];
function depouiller() {
  const r = R.depouiller(P); arreter(); phase("vedette"); P.joueurs.forEach((c) => { const j = salle.joueur(c); if (j) j.score = P.scores[c]; }); const q = R.question(P);
  if (!r.total) { vues(() => regarde("🦀", "Personne n’a voté", "Tant pis, on enchaîne.")); return vedette(); }
  /* grande salle : seules les têtes qui ont reçu une voix montent sur la plage */
  const tous = R.candidats(P), l = q.duel || tous.length <= 12 ? tous : tous.filter((c) => r.compte[c]), duel = !!q.duel, large = duel ? 24 : Math.min(14, 94 / l.length), p = duel ? 13 : Math.min(10, large * 0.84), h = Math.min(3.6, (duel ? 15.5 : 18) / r.max), u = (x) => "calc(var(--u) * " + x.toFixed(2) + ")";
  const piles = {}, z = el("div", { class: "galets" + (duel ? " duel" : l.length > 10 ? " dense" : "") }, l.map((c) => { const tete = el("div", { class: "tete" }, portrait(J(c)), el("span", { class: "nb" }, "0")), pile = el("div", { class: "pile", "data-cle": c, style: { "--l": u(large), "--p": u(p), "--h": u(h), "--g": u(Math.min(duel ? 13 : 9, large * 0.86)) } }, tete, el("div", { class: "socle" }, el("div", { class: "nom" }, nom(c)))); piles[c] = { pile, tete, n: 0 }; return pile; }));
  zScene.replaceChildren(z); salle.son("tambour"); vues(() => regarde("🪨", "On compte les galets", "Regarde la télé."));
  const N = r.ordre.length, dt = Math.max(170, Math.min(650, 6500 / N)); let t = 1000;
  r.ordre.forEach((v, i) => { // les trois derniers galets se font attendre
    dans(t, () => { const x = piles[v.pour], k = x.n++, j = J(v.par); x.pile.insertBefore(el("div", { class: "galet", style: { bottom: u(k * h), "--dx": ((i * 37) % 9 - 4) * 0.12 + "em", "--rot": ((i * 53) % 9 - 4) * 0.8 + "deg", "--teinte": montres() ? j.couleur : GALETS[(i * 7) % 5] } }, montres() ? portrait(j) : null), x.tete);
      setTimeout(() => { x.tete.style.bottom = u(x.n * h); x.tete.querySelector(".nb").textContent = x.n; salle.son("point", Math.min(14, k * 2)); }, 260); });
    t += dt * (N > 3 && i >= N - 4 && i < N - 1 ? 1.9 : 1);
  });
  dans(t + 500, () => { z.classList.add("fini"); r.tops.forEach((c) => { piles[c].pile.classList.add("haut"); salle.vibrer(c, [30, 40, 30, 40, 80]); }); salle.son(r.tops.length ? "bien" : "rate"); });
  etape(vedette); dans(t + 2900, suite);
}

/* ================= 4. la vedette ================= */
const MOTS = { net: [(n) => "J’en étais sûre. " + n + ", ça se voyait depuis le large.", (n) => n + " ne dit rien. C’est un aveu.", (n) => "Applaudissements pour " + n + " !", (n) => "Même les mouettes votent " + n + "."], unanime: [(n) => "Tout le monde ! " + n + ", il va falloir assumer.", () => "Unanimité ! J’en ai renversé mon plateau."], egal: ["Égalité ! Partagez-vous le titre et l’addition.", "Impossible de choisir. Je vous comprends."], rien: ["Une voix chacun : vous êtes donc tous suspects.", "Aucune majorité ! C’est très diplomatique."], vide: ["Personne ? Je vous ressers un café.", "Silence total. Même la mer a fait plus de bruit."] };
function vedette() {
  arreter(); phase("vedette"); const r = P.resultat, q = R.question(P); if (!r) return suivre(); const n = r.tops.length; ardoise();
  const tetes = (l) => el("span", { class: "tetes" }, l.slice(0, l.length > 7 ? 6 : 7).map((c) => portrait(J(c))), l.length > 7 ? el("b", { class: "reste" }, "+ " + (l.length - 6)) : null), bilan = [];
  if (n) bilan.push(el("div", { class: "bilan v-entree", style: { animationDelay: ".7s" } }, montres() ? tetes(r.majorite) : null, el("span", null, montres() ? (r.majorite.length > 1 ? "ont vu juste" : "a vu juste") : pluriel(r.majorite.length, "personne") + (r.majorite.length > 1 ? " ont voté" : " a voté") + " comme la majorité"), el("span", { class: "gain" }, "+" + (n > 1 ? R.POINTS.partage : R.POINTS.majorite + (r.unanime ? R.POINTS.unanime : 0)))));
  if (r.devins.length) bilan.push(el("div", { class: "bilan v-entree", style: { animationDelay: "1.2s" } }, tetes(r.devins), el("span", null, r.devins.length > 1 ? "ont deviné leur nombre de voix" : "a deviné son nombre de voix"), el("span", { class: "gain" }, "+" + R.POINTS.pari)));
  if (n) {
    zScene.replaceChildren(el("div", { class: "vedette" }, el("div", { class: "rayons" }), el("div", { class: "elus" + (n > 4 ? " x9" : n > 2 ? " x4" : n > 1 ? " x2" : "") }, r.tops.map((c) => (n > 3 ? client(c) : portrait(J(c), "v-saute")))), el("div", { class: "dit" }, el("h3", { class: "v-entree" + (n > 3 || noms(r.tops).length > 14 ? " long" : "") }, n > 3 ? n + " ex æquo !" : noms(r.tops)), el("div", { class: "voix v-entree" }, (r.unanime ? "Unanimité ! " : "") + pluriel(r.max, "voix", "voix") + (n > 1 ? " partout" : " sur " + r.total)), n === 1 ? el("div", { class: "ruban" }, q.titre) : el("div", { class: "ruban" }, "Égalité parfaite"), ...bilan)));
  } else { zScene.replaceChildren(oiseau.element, el("div", { class: "annonce" }, el("div", { class: "icone" }, r.total ? "🤷" : "🦀"), el("h3", null, r.total ? "Aucune majorité !" : "Personne n’a voté"), el("p", null, r.total ? "Une voix chacun, pas de point pour le vote." : "On passe à la suite."), ...bilan)); }
  if (!n) oiseau.dire(auHasard(r.total ? MOTS.rien : MOTS.vide), "choc"); else zScene.querySelector(".dit").append(el("div", { class: "bulle parole v-entree", style: { animationDelay: "1.7s" } }, n > 1 ? auHasard(MOTS.egal) : auHasard(r.unanime ? MOTS.unanime : MOTS.net)(nom(r.tops[0])))), salle.son("surprise"); ajusterNoms();
  vues((c) => { const g = r.gains[c] || 0, d = [r.majorite.includes(c) ? "Tu as voté comme la majorité." : P.votes[c] !== undefined && n ? "Pas comme la majorité, cette fois." : "", q.duel ? "" : r.devins.includes(c) ? "Et tu avais deviné : " + pluriel(r.compte[c], "voix", "voix") + " pour toi !" : r.total ? "Tu as reçu " + pluriel(r.compte[c], "voix", "voix") + "." : ""].filter(Boolean).join(" ");
    return n === 1 && r.tops[0] === c ? regarde("🏅", q.titre, "C’est toi, avec " + pluriel(r.max, "voix", "voix") + " !" + (g ? " +" + g + " points." : ""), "bien") : regarde(g ? "🎉" : "🌊", g ? "+" + g + " points" : "Rien cette fois", d, g ? "bien" : ""); });
  puis(n ? 7000 : 4500, suivre);
}
function suivre() { if (R.derniere(P)) return titres(); if ((P.i + 1) % 4 === 0 && P.manches.length - P.i > 2) return scores(); avancer(); }
function avancer() { R.suivante(P); annonce(); }

/* ================= 5. scores ================= */
function scores() {
  arreter(); phase("scores"); zArdoise.classList.add("cachee"); const l = R.classement(P), rg = (c) => R.rang(P, c), col = l.length > 7 ? 2 : 1;
  zScene.replaceChildren(el("div", { class: "grand-titre v-entree", style: { top: "calc(var(--u) * -13.6)" } }, "L’ardoise des scores"), oiseau.element, el("div", { class: "tableau", style: { "--lignes": Math.ceil(l.length / col) } }, l.map((c, i) => el("div", { class: "rangee v-entree" + (rg(c) === 1 && P.scores[c] ? " premier" : ""), style: { animationDelay: i * 0.05 + "s" } }, el("b", null, rg(c) + "."), portrait(J(c)), el("span", { class: "qui" }, nom(c)), el("span", null, P.scores[c].toLocaleString("fr-FR"))))));
  const premiers = l.filter((c) => rg(c) === 1);
  oiseau.dire(!P.scores[l[0]] ? "Zéro partout ! Il va falloir mieux vous connaître." : premiers.length > 1 ? premiers.length + " ex æquo en tête ! Je sens la photo d’arrivée." : auHasard([(n) => "En tête : " + n + ". Quel flair !", (n) => n + " connaît bien son monde.", (n) => "Tout peut encore changer, " + n + " le sait très bien."])(nom(l[0])), "rit"); vues((c) => regarde(rg(c) === 1 && P.scores[c] ? "👑" : "☕", rg(c) + (rg(c) === 1 ? "er" : "e") + " avec " + pluriel(P.scores[c], "point"), "Encore " + pluriel(P.manches.length - P.i - 1, "question") + ".")); salle.son("vague"); puis(6000, avancer);
}

/* ================= 6. titres de la soirée ================= */
function titres() {
  arreter(); phase("titres"); zArdoise.classList.add("cachee"); const T = P.titres = R.titres(P, { secret: !montres(), nom }), l = R.classement(P).reverse(), n = l.length, dt = Math.max(550, Math.min(1700, 14000 / n)), vus = new Set();
  const z = el("div", { class: "diplomes" + (n > 12 ? " serre" : ""), style: { "--col": n > 12 ? 4 : n > 4 ? 3 : 2 } }); zScene.replaceChildren(el("div", { class: "grand-titre v-entree", style: { top: "calc(var(--u) * -14)" } }, "Les titres de la soirée"), z); salle.son("tambour");
  vues((c) => (vus.has(c) ? { type: "titre", titre: T[c].titre, raison: T[c].raison } : regarde("🏅", "Remise des titres", "Le tien arrive…")));
  l.forEach((c, i) => dans(900 + i * dt, () => { const j = J(c); z.append(el("div", { class: "diplome" }, portrait(j), el("div", null, el("small", null, j.nom), el("strong", null, T[c].titre), el("span", { class: "r" }, T[c].raison)))); vus.add(c); if (salle.joueur(c)) vueDe(salle.joueur(c)); salle.vibrer(c, [40, 40, 80]); salle.son("bien", i % 7); }));
  etape(fin); dans(900 + n * dt + 6500, suite);
}
function fin() {
  arreter(); const p = P; enAttente = p.idees; const T = p.titres || R.titres(p, { secret: !montres(), nom });
  salle.resultats({ titre: "Les plus probables !", texte: "Merci d’avoir voté, le café est offert par Ginette.", classement: R.classement(p).map((c) => ({ cle: c, points: p.scores[c], note: T[c].titre })) }); P = null; zone.hidden = true;
}
window.PROBABLE = { get P() { return P; }, get cle() { return cleTour(); }, passer: () => suite && suite(), recevoir: (c, m) => P && recevoir(J(c), { cle: cleTour(), ...m }), R }; // tests et captures
