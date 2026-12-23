/* Les Jeux de la plage — télé : enchaînement du tournoi (règle → 3, 2, 1 → épreuve → points), affichages, téléphones.
   La logique est dans regles.js et epreuves.js (sans DOM, testées), le rendu dans scene.js.
   Adresse, pour les essais : ?epreuves=maree,sac (impose la liste)  ?vite=1 (épreuves courtes)  ?graine=7  */
import { creerSalle, el, portrait, encre } from "../commun/partie.js";
import { EPREUVES, EPREUVE, tirer, jouables, adapter, points, classer, rangs } from "./regles.js";
import { creer, avancer, piloter, resultat, valeurs, DT, EAU_MAX, CHAR, SAC } from "./epreuves.js";
import { musique } from "./sons.js";
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), VITE = Q.get("vite") === "1";
const zone = $("jeu"), M = window.VILLERS_MARIAGE;
let scene = null, scenePromesse = null, G = null, raf = 0, avant = 0;
const TEMPS = VITE ? { regle: 20, regleMin: 0.4, compte: 1.5, fin: 0.8, scores: 2.5 } : { regle: 14, regleMin: 2.5, compte: 3, fin: 2, scores: 8 };

const salle = creerSalle({
  jeu: "plage", titre: "Les Jeux de la plage", accroche: "Un tournoi de mini-épreuves sur le sable, tous en même temps !", min: 1, max: 20, bots: true,
  options: [{ id: "epreuves", nom: "Épreuves", valeurs: [{ v: 3, nom: "3" }, { v: 5, nom: "5" }, { v: 8, nom: "Toutes" }, { v: "choix", nom: "Au choix" }], defaut: 5 },
    { id: "liste", nom: "Touche-les dans l'ordre", plusieurs: true, si: (o) => o.epreuves === "choix", valeurs: EPREUVES.map((e) => ({ v: e.id, nom: e.picto + " " + e.nom })) }],
  sur: {
    lancer(joueurs, options) { demarrer(joueurs, options, null); },
    reprendre(joueurs, options, m) { demarrer(joueurs, options, m); },
    message(j, m) { if (G && m.t === "pret" && G.etape === "regle" && m.cle === cleRegle()) pret(j); },
    entree(j, e) { const d = j.d; d.x = e.x; d.z = e.y; if (e.a) { d.a = (d.a || 0) + e.a; if (G && G.etape === "regle") pret(j); } },
    arrivee(j) { salle.annonce(j.nom + " est de retour"); if (G && G.etape === "regle") majPrets(); }, depart(j) { j.d.x = j.d.z = j.d.a = 0; if (G && G.etape === "regle") majPrets(); salle.annonce(j.nom + " a perdu le réseau : un robot garde sa place"); },
    retour() { arreter(); }
  }
});
const charger = () => (scenePromesse ||= import("./scene.js").then((m) => { scene = m.creerScene($("plage")); banderole(); window.PLAGE_SCENE = scene; return scene; }));
function banderole() { if (scene) scene.decor.banderole((M && M.actif && M.phrase()) || "Bienvenue aux Jeux de la plage !"); }
document.addEventListener("villers-mariage", banderole);

/* ================= le tournoi ================= */
function demarrer(joueurs, options, reprise) {
  arreter(); const L = joueurs;
  const graine = +Q.get("graine") || (Math.random() * 1e9) | 0, voulues = Q.get("epreuves") ? Q.get("epreuves").split(",") : options.epreuves === "choix" ? options.liste : [], demande = jouables(voulues, L.length);
  if (!reprise && voulues.length > demande.length && !Q.get("epreuves")) salle.annonce("La bulle géante se joue à deux au moins : elle attendra", 5000);
  G = { J: L, graine: reprise ? reprise.graine : graine, liste: reprise ? adapter(reprise.liste, L.length) : demande.length ? demande : tirer(+options.epreuves || 5, L.length, graine), k: reprise ? reprise.k : 0, T: L.map((j) => (reprise && reprise.T[j.cle]) || { total: 0, victoires: 0 }), etape: "charge", t: 0, E: null, prets: new Set(), infos: 0, num: 0 };
  G.J.forEach((j) => { j.score = G.T[G.J.indexOf(j)].total; }); zone.hidden = false; const moi = G; $("scores").hidden = $("regle").hidden = true; $("rangs").replaceChildren(); $("nom").replaceChildren(); $("chrono").hidden = true;
  const at = el("div", { id: "attente" }, "On étale les serviettes…"); zone.append(at); salle.vueTous({ type: "attente", titre: "On étale les serviettes…", icone: "🏖️" });
  charger().then((s) => Promise.race([s.personnages(L), new Promise((r) => setTimeout(r, 15000))])).then(() => { at.remove(); if (G !== moi) return; avant = 0; if (G.k >= G.liste.length) return podium(); presenter(); cancelAnimationFrame(raf); raf = requestAnimationFrame(image); }).catch((e) => { console.error("[plage] décor :", e); at.textContent = "La plage n'a pas pu s'afficher (3D indisponible sur cet écran)."; });
}
function arreter() { cancelAnimationFrame(raf); musique.arreter(); G = null; zone.hidden = true; $("bulles").replaceChildren(); $("carton").hidden = true; const a = $("attente"); if (a) a.remove(); }

const D = () => EPREUVE[G.liste[G.k]], finale = () => G.k === G.liste.length - 1 && G.liste.length > 1, cleRegle = () => "r" + G.k + "-" + G.graine;
const humains = () => G.J.filter((j) => j.type !== "bot" && (j.type !== "tel" || j.connecte));
const memoire = (k) => salle.memoriser({ k, liste: G.liste, graine: G.graine, T: Object.fromEntries(G.J.map((j, i) => [j.cle, G.T[i]])) });
function presenter() {
  memoire(G.k);
  const d = D(); G.E = creer(d.id, { n: G.J.length, graine: G.graine + G.k * 977, vite: VITE }); G.etape = "regle"; G.t = 0; G.acc = 0; G.prets.clear(); G.J.forEach((j) => { j.d.a = 0; }); scene.monter(G.E); if (d.id === "serviettes") G.musique = true;
  $("scores").hidden = true; $("chrono").hidden = true; $("vent").hidden = d.id !== "chars"; $("equipes").hidden = !d.equipes; $("nom").replaceChildren(el("i", null, d.picto), d.nom, el("small", { class: finale() ? "finale" : "" }, finale() ? "Finale : points doublés" : "Épreuve " + (G.k + 1) + " sur " + G.liste.length));
  $("regle").className = "v-panneau"; $("regle").replaceChildren(el("div", { class: "picto" }, d.picto), el("div", null, el("h2", null, d.nom), el("p", null, d.regle), el("p", { class: "geste" }, d.geste), el("p", { class: "prets" }))); $("regle").hidden = false; majPrets(); puces(true);
  salle.vueTous({ type: "regle", cle: cleRegle(), nom: d.nom, picto: d.picto, regle: d.regle, geste: d.geste }); salle.son("vague"); musique.jouer(1, 0.6);
}
function pret(j) { if (G.prets.has(j.cle)) return; G.prets.add(j.cle); salle.son("clic", G.prets.size); majPrets(); }
function majPrets() { const n = humains().length, k = humains().filter((j) => G.prets.has(j.cle)).length; $("regle").querySelector(".prets").textContent = n ? (k < n ? k + " sur " + n + " prêts : appuyez sur « C'est parti ! »" + (G.J.some((j) => j.type === "clavier") ? " (clavier : Espace ou E)" : "") : "Tout le monde est prêt !") : ""; }
const camp = (f) => (f.camp ? "Tu es Corail, à droite" : "Tu es Bleu, à gauche");
const vueStick = (j, info) => { const d = D(), i = G.J.indexOf(j), f = G.E.F[i], ballon = d.id === "maree" && f.out; return { type: "stick", camp: d.id === "volley" ? (f.camp ? "#c23c20" : "#15649b") : undefined, a: ballon ? "Ballon !" : d.a, info: info || (d.id === "volley" ? camp(f) + " : garde la bulle en l'air !" : ballon ? "À l'eau ! Vise-les avec des ballons" : d.regle) }; };
function compter() { G.etape = "compte"; G.t = 0; G.dit = 0; $("regle").hidden = true; salle.vueTous((j) => vueStick(j)); scene.sansSurvol(); musique.arreter(); }
function partir() { G.etape = "jeu"; G.t = 0; carton("Partez !", 0.9, "jaune"); salle.son("lancer"); vibrerTous(40); $("chrono").hidden = false; G.J.forEach((j) => { j.d.a = 0; }); musique.jouer(1.12); }
function terminer() { G.etape = "fin"; G.t = 0; carton("Terminé !", TEMPS.fin); salle.son("temps"); vibrerTous([60, 40, 60]); musique.arreter(); $("chrono").hidden = true; }
function compterPoints() {
  const E = G.E, r = resultat(E), p = points(r, finale()), avantOrdre = classer(G.T).map((x) => x.i); r.forEach((x, i) => { G.T[i].total += p[i]; if (x.equipe != null ? x.pour > x.contre : x.rang === 1) G.T[i].victoires++; G.J[i].score = G.T[i].total; }); memoire(G.k + 1);
  G.r = r; G.p = p; G.etape = "scores"; G.t = 0; G.num++; const ordre = classer(G.T), place = rangs(G.T.map((t) => t.total)); const jour = r.map((x, i) => ({ i, x })).sort((a, b) => a.x.rang - b.x.rang || p[b.i] - p[a.i]);
  const n = G.J.length, large = n > 5, col = n > 12 ? 3 : large ? 2 : 1, lignes = Math.ceil(n / col); scene.feter(jour.map((o) => o.i), 0.62 - lignes * 0.145); $("vent").hidden = $("equipes").hidden = true; $("rangs").replaceChildren(); $("bulles").replaceChildren(); $("carton").hidden = true;
  $("scores").className = "v-panneau" + (large ? " large" : "") + (n > 12 ? " foule" : ""); $("scores").replaceChildren(el("h2", null, G.k === G.liste.length - 1 ? "Classement final…" : "Classement après " + (G.k + 1) + (G.k ? " épreuves" : " épreuve")), el("div", { class: "liste", style: { "--l": lignes } }, ordre.map((o, q) => { const j = G.J[o.i], monte = avantOrdre.indexOf(o.i) - q; return el("div", { class: "ligne" + (place[o.i] === 1 ? " un" : ""), style: { animationDelay: q * 0.05 + "s" } }, el("span", { class: "r" }, String(place[o.i])), portrait(j), el("span", { class: "qui" }, j.nom, el("small", null, r[o.i].note)), el("span", { class: "plus" }, (G.k && monte > 0 ? "▲ " : "") + "+" + p[o.i]), el("span", { class: "tot" }, String(o.total))); }))); $("scores").hidden = false;
  G.J.forEach((j, i) => { const e = place[i]; if (j.type === "tel") salle.vue(j, { type: "bilan", cle: "b" + G.num, rang: r[i].equipe != null ? (r[i].pour >= r[i].contre ? 1 : 2) : r[i].rang, titre: r[i].equipe != null ? (r[i].pour > r[i].contre ? "Ton équipe gagne !" : r[i].pour < r[i].contre ? "L'autre équipe gagne" : "Égalité !") : n === 1 ? "Bien joué !" : r[i].rang === 1 ? "Tu gagnes l'épreuve !" : r[i].rang <= 3 ? "Bien joué !" : G.k < G.liste.length - 1 ? "La prochaine sera la bonne" : "Belle bataille !", note: D().nom + " : " + r[i].note, gain: p[i], total: G.T[i].total, place: (e === 1 ? "1er" : e + "e") + " du tournoi" }); });
  salle.son("podium"); musique.jouer(1, 0.6);
}
function suite() { G.k++; if (G.k < G.liste.length) return presenter(); podium(); }
function podium() { const place = classer(G.T), J = G.J, T = G.T; cancelAnimationFrame(raf); musique.arreter();
  zone.hidden = true; salle.resultats({ titre: "Le podium de la plage", classement: place.map((o) => ({ cle: J[o.i].cle, points: o.total, note: T[o.i].victoires ? T[o.i].victoires + (T[o.i].victoires > 1 ? " épreuves gagnées" : " épreuve gagnée") : "" })) }); }

/* ================= boucle ================= */
const vibrerTous = (m) => G.J.forEach((j) => { if (j.type === "tel") salle.vibrer(j, m); });
const entreeDe = (j, i) => { if (j.type === "bot" || (j.type === "tel" && !j.connecte)) return piloter(G.E, i); const d = j.d, a = d.a ? 1 : 0; if (a) d.a--; return { x: d.x || 0, z: d.z || 0, a }; };
function image(t) {
  if (!G) return; raf = requestAnimationFrame(image); const dt = Math.min(0.1, avant ? (t - avant) / 1000 : 1 / 60); avant = t; G.t += dt; const E = G.E;
  if (G.etape === "regle") { const H = humains(), tous = H.length && H.every((j) => G.prets.has(j.cle)); if ((tous && G.t > TEMPS.regleMin) || G.t > (H.length ? TEMPS.regle : TEMPS.regleMin + 2)) compter(); }
  else if (G.etape === "compte") { const n = Math.floor((G.t / TEMPS.compte) * 3); if (n >= 3) partir(); else if (G.dit <= n) { G.dit = n + 1; carton(String(3 - n), TEMPS.compte / 3); salle.son("tic"); } }
  else if (G.etape === "jeu") {
    G.acc = Math.min(0.2, G.acc + dt); while (G.acc >= DT && !E.fini) { G.acc -= DT; avancer(E, G.J.map(entreeDe)); for (const e of E.evts) evenement(e); }
    affichage(dt); if (E.fini) terminer();
  } else if (G.etape === "fin") { if (G.t > TEMPS.fin) compterPoints(); } else if (G.etape === "scores" && G.t > TEMPS.scores) { suite(); if (!G || G.k >= G.liste.length) return; }
  scene.image(dt); if (carton.fin && G.t0 !== null && performance.now() > carton.fin) { $("carton").hidden = true; carton.fin = 0; }
}
function carton(texte, s, classe = "") { const c = $("carton"); c.className = classe; c.replaceChildren(el("span", null, texte)); c.hidden = false; carton.fin = performance.now() + s * 1000; }
function bulle(i, texte, c) { const p = scene.tete(i), B = $("bulles"); if (!p) return; if (B.children.length > 16) B.firstChild.remove(); const b = el("div", { class: "bulle", style: { left: p.x + "px", top: p.y + "px", "--f": c || "#fff8e8" }, onanimationend: (e) => e.target.remove() }, texte); B.append(b); }

/* ce qui se passe dans l'épreuve → sons, vibrations, petits mots */
const OR = "#ffc93a", ROUGE = "#ff9a8a"; let dernierSon = 0;
const son = (n, h, v = 70) => { const t = performance.now(); if (t - dernierSon < v) return; dernierSon = t; salle.son(n, h); };
const discret = (j) => G.J.length <= 8 || j.type !== "bot"; // à beaucoup, les petits mots des robots se chevauchent : on garde ceux des joueurs
function evenement(e) {
  scene.evenement(e); const j = G.J[e.i], tel = (i, m) => { const q = G.J[i]; if (q && q.type === "tel") salle.vibrer(q, m); };
  switch (e.t) {
    case "choc": son("clic", -6); tel(e.vers, 45); tel(e.i, 15); break;
    case "plouf": salle.son("vague"); bulle(e.i, "Plouf !", "#bfeaff"); tel(e.i, [80, 40, 80]); if (j.type !== "bot") salle.vue(j, vueStick(j)); break;
    case "sauve": salle.son("bien"); bulle(e.i, "Au sec !", OR); break;
    case "saut": if (G.E.id !== "sac") break; if (e.bien) { son("point", e.combo * 2 - 6); tel(e.i, 12); if (discret(j) && (e.combo === 3 || e.combo === 5)) bulle(e.i, e.combo === 5 ? "En rythme !" : "Bien !", OR); } break;
    case "chute": son("rate"); if (discret(j)) bulle(e.i, "Patatras !", ROUGE); tel(e.i, [60, 30, 60]); break;
    case "arrivee": salle.son("bien", e.rang === 1 ? 3 : 0); bulle(e.i, e.rang === 1 ? "1er !" : e.rang + "e", OR); tel(e.i, [30, 40, 30, 40, 60]); break;
    case "ramasse": son("point", e.v > 1 ? 5 : (e.i % 5) - 2); if (e.v > 1) bulle(e.i, "+3", OR); tel(e.i, e.v > 1 ? 35 : 12); break;
    case "vise": salle.son("surprise"); bulle(e.i, "Attention !", ROUGE); tel(e.i, [40, 40, 40, 40, 40]); break;
    case "vol": son("rate"); bulle(e.i, "−" + e.v, ROUGE); tel(e.i, 140); break; case "abri": son("bien"); bulle(e.i, "Ouf !", OR); break;
    case "etage": son("point", e.bien ? 4 : -3, 40); tel(e.i, e.bien ? 25 : 10); if (e.k > 1) bulle(e.i, "Double !", OR); break; case "ecroule": son("rate"); tel(e.i, [50, 30, 50]); break;
    case "rafale": son("vague", 0, 900); tel(e.i, 30); break; case "bouee": tel(e.i, 15); break; case "tour": son("bien"); bulle(e.i, e.tour === CHAR.tours ? "Dernier tour" : "Tour " + e.tour, OR); tel(e.i, 40); break;
    case "frappe": son(e.fort ? "tac" : "clic", e.fort ? 0 : 3); if (e.fort) bulle(e.i, "Boum !", OR); tel(e.i, e.fort ? 45 : 20); break;
    case "point": salle.son("bien"); carton("Point pour les " + (e.camp ? "Corail" : "Bleus"), 1.1, "petit"); G.E.F.forEach((f, i) => tel(i, f.camp === e.camp ? [25, 30, 25] : 90)); break;
    case "lance": son("clic", 2); if (e.bien && discret(j)) bulle(e.i, "Parfait !", OR); break; case "bond": son("tic", e.k - 6, 45); tel(e.i, 8); break; case "cible": salle.son("bien", 2); bulle(e.i, "+3", OR); tel(e.i, [30, 30, 30]); break;
    case "stop": musique.arreter(); salle.son("surprise"); carton("STOP !", 0.9, "jaune"); vibrerTous(120); break; case "assis": son("point", e.v > 1 ? 6 : 0); bulle(e.i, "+" + e.v, OR); tel(e.i, 40); break;
    case "musique": carton("♪ On danse ♪", 1.2, "petit"); break;
  }
}

/* ================= affichage continu ================= */
const court = (E, f, i) => ({ maree: () => (f.out ? Math.floor(f.sorti) + " s" : "au sec"), sac: () => (f.fin != null ? f.fin.toFixed(1).replace(".", ",") + " s" : Math.floor((f.p / SAC.L) * 100) + " %"), chars: () => (f.fin != null ? "arrivé" : "tour " + (Math.min(CHAR.tours, Math.floor(f.pos / E.bouees.length) + 1))), chateau: () => f.score + " ét.", volley: () => (f.camp ? "Corail" : "Bleus") }[E.id] || (() => String(f.score)))(i);
let P = [];
function puces(neuf) {
  const E = G.E, z = $("rangs"); if (neuf) { z.className = G.J.length > 11 ? "serre" : ""; P = G.J.map((j, i) => { const c = E.id === "volley" ? (E.F[i].camp ? "#c23c20" : "#15649b") : j.couleur, val = el("span", { class: "val" }), e = el("div", { class: "puce", style: { "--c": c, "--e": encre(c) } }, el("span", { class: "num" }, String(j.numero || i + 1)), portrait(E.id === "volley" ? { ...j, couleur: c } : j), val); return { e, val, i, j }; }); z.replaceChildren(...P.map((p) => p.e)); }
  const v = valeurs(E), m = Math.max(...v), seul = v.filter((x) => x === m).length <= Math.max(1, G.J.length / 3) && G.etape === "jeu" && E.id !== "volley";
  P.forEach((p) => { const f = E.F[p.i], t = court(E, f, p.i); if (p.val.textContent !== t) p.val.textContent = t; p.e.classList.toggle("tete", seul && v[p.i] === m && m > 0); p.e.classList.toggle("dehors", !!f.out); p.e.classList.toggle("absent", p.j.type === "tel" && !p.j.connecte); });
  return v;
}
let quandPuces = 0;
function affichage(dt) {
  const E = G.E, d = D(), n = E.id === "ricochets" || E.id === "sac" || E.id === "chars" ? Math.max(0, E.duree - E.t) : E.id === "maree" ? Math.max(0, E.duree * 1.1 - E.t) : E.id === "serviettes" ? null : Math.max(0, E.duree - E.t), c = $("chrono");
  if (n == null) { c.textContent = (E.manche || 1) + "/6"; c.style.setProperty("--reste", 1 - (E.manche - 1) / 6); if (E.phase === "danse") musique.jouer(1.2); else musique.arreter(); }
  else { const s = Math.ceil(n), txt = String(s); if (c.textContent !== txt) { c.textContent = txt; if (s <= 5 && s > 0) salle.son("tac"); if (s === 10 && E.duree > 20) carton("Plus que 10 secondes !", 1.2, "petit"); } c.style.setProperty("--reste", n / E.duree); c.classList.toggle("presse", s <= 5); }
  if (E.id === "chars") $("vent").firstElementChild.style.transform = "rotate(" + E.vent + "rad)";
  if (d.equipes) { const T = E.pts.join(); if ($("equipes").dataset.t !== T || !$("equipes").children.length) { $("equipes").dataset.t = T; $("equipes").replaceChildren(el("span", { class: "a" }, el("small", null, "Bleus"), String(E.pts[0])), el("span", { class: "b" }, String(E.pts[1]), el("small", null, "Corail"))); } }
  quandPuces += dt; if (quandPuces < 0.2) return; quandPuces = 0; const v = puces(false);
  G.infos += 0.2; if (G.infos < 1.2) return; G.infos = 0; const r = rangs(v); // un mot sur le téléphone, une fois par seconde
  G.J.forEach((j, i) => { if (j.type !== "tel" || !j.connecte) return; const f = E.F[i]; const info = E.t < 4 ? null : E.id === "maree" ? (f.out ? null : f.eau > EAU_MAX * 0.4 ? "Vite, remonte sur le sable !" : "Tu es au sec, tiens bon !") : E.id === "volley" ? camp(f) + " · " + E.pts[f.camp] + " à " + E.pts[1 - f.camp] : (r[i] === 1 ? "1er" : r[i] + "e") + " · " + court(E, f, i) + (E.id === "chars" && f.fin == null ? " · vise la bouée " + ((f.pos % E.bouees.length) + 1) : ""); salle.vue(j, vueStick(j, info)); });
}
/* les modèles des joueurs présents se préparent dès la salle d'attente */
setInterval(() => { if (salle.phase === "salle" && salle.joueurs.length && !G) import("../boum/persos.js").then((m) => salle.joueurs.forEach((j) => { if (j.char) m.precharger(j.char); })).catch(() => {}); }, 3000);
window.PLAGE = { get G() { return G; }, get etat() { return G ? { etape: G.etape, k: G.k, id: G.E && G.E.id, t: G.E && +G.E.t.toFixed(2), n: G.J.length, liste: G.liste, totaux: G.T.map((t) => t.total) } : null; }, passer() { if (G && G.etape === "regle") compter(); }, finir() { if (G && G.E) G.E.fini = true; }, EPREUVES };
