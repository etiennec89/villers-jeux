/* Coup de feu au Mermoz — l'écran de la télé : carte du service, cuisine en direct, bilan en étoiles, podium.
   Règles : regles.js ; cuisines : niveaux.js ; robots et conseils : bot.js ; dessin : rendu.js. Accès console et tests : window.CREPERIE.
   Captures et essais : ?bots=4 remplit la salle, &aller lance, &depart=4, &services=2, &mode=duel, &duree=30 (secondes par service),
   &saut=40 commence à la 40e seconde (tout le monde joué par les robots jusque-là), &robots laisse les robots tenir aussi les places humaines. */
import { creerSalle, el, portrait, pluriel, AMIS } from "../commun/partie.js";
import { creerEtat, entree as agir, avancer, creerDuel, avancerDuel, scoreDuel, seuils, etoiles, primes, contribution, agirPoste, crepeDe, cuite, brulee, DT, DUREE, INGREDIENTS } from "./regles.js";
import { NIVEAUX, DUELS } from "./niveaux.js";
import { creerBot, jouerBot, conseil } from "./bot.js";
import { creerRendu } from "./rendu.js";
import { sons } from "./sons.js";
import { url } from "./icones.js";

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), racine = $("creperie"), zAth = $("ath"), zMots = $("mots"), zPan = $("panneau");
const EQUIPES = [{ nom: "Les Caramel", couleur: "#b3560f" }, { nom: "Les Myrtille", couleur: "#4a56b8" }], THEME = { salle: "haras", terrasse: "plage", digue: "plage", quai: "port", ponton: "mont", place: "haras", camion: "foret" };
const RECORD = "villers_creperie_records", img = (n, c) => el("img", { src: url(n), alt: "", class: c || "" });
const records = () => { try { return JSON.parse(localStorage.getItem(RECORD)) || {}; } catch (e) { return {}; } };
let rendu = null, G = null, boucle = 0, avant = 0;

const salle = creerSalle({
  jeu: "creperie", titre: "Coup de feu au Mermoz", accroche: "Tous en cuisine : ça commande, ça brûle, ça crie. Ensemble !",
  min: 1, max: 8, bots: true,
  options: [
    { id: "mode", nom: "Jeu", valeurs: [{ v: "ensemble", nom: "Ensemble" }, { v: "duel", nom: "Deux cuisines" }], defaut: "ensemble" },
    { id: "services", nom: "Services", valeurs: [1, 2, 3, 5, 8], defaut: 3 },
    { id: "depart", nom: "À partir du nº", valeurs: NIVEAUX.map((n, i) => i + 1), defaut: 1 },
    { id: "aide", nom: "Flèches d'aide", valeurs: [{ v: "debut", nom: "Au début" }, { v: "toujours", nom: "Toujours" }, { v: "jamais", nom: "Jamais" }], defaut: "debut" }
  ],
  sur: {
    lancer(joueurs, options) { ouvrir(joueurs, options); presenter(); },
    reprendre(joueurs, options, m) { ouvrir(joueurs, options, m); presenter(); },
    message, entree(j, e) { if (!G) return; const cu = cuisineDe(j); if (G.phase === "service" && cu && !G.auto) agir(cu.e, j.cle, e); else if (e.a && (G.phase === "carte" || G.phase === "bilan")) message(j, G.phase === "carte" ? { t: "pret" } : { t: "vote", choix: "suite" }); else if (e.b && G.phase === "bilan") message(j, { t: "vote", choix: "refaire" }); },
    arrivee(j) { if (!G) return; relais(j); G.envoye.delete(j.cle); salle.annonce(j.nom + " est de retour en cuisine"); },
    depart(j) { if (!G) return; relais(j); if (cuisineDe(j)) salle.annonce(j.nom + " a perdu le réseau : un robot tient sa place"); if (G.phase === "carte") tousPrets(); if (G.phase === "bilan") tousVotes(); },
    retour: fermer
  }
});

/* ================= ouverture, fermeture ================= */
function ouvrir(joueurs, options, m) {
  if (!rendu) rendu = creerRendu($("vue3d"));
  const duel = options.mode === "duel" && joueurs.length > 1, nb = +Q.get("services") || options.services, dep = (+Q.get("depart") || options.depart) - 1;
  const liste = duel ? Array.from({ length: nb }, (_, k) => k % DUELS.length) : Array.from({ length: Math.min(nb, NIVEAUX.length - dep) }, (_, k) => dep + k);
  G = { joueurs, options, duel, liste, k: 0, phase: "", cuisines: [], cumul: {}, bilan: [], manches: [0, 0], total: [0, 0], envoye: new Map(), auto: Q.has("robots"), numero: 0, acc: 0, minuteur: null, ...(m || {}) };
  if (duel && !G.equipes) { const m2 = joueurs.slice().sort(() => Math.random() - 0.5); m2.sort((a, b) => (a.type === "bot") - (b.type === "bot")); G.equipes = Object.fromEntries(m2.map((j, i) => [j.cle, i % 2])); } // humains répartis d'abord, robots ensuite
  if (options.mode === "duel" && !duel) salle.annonce("Seul en cuisine : on joue ensemble avec soi-même !");
  racine.hidden = false; avant = performance.now(); if (!boucle) boucle = requestAnimationFrame(image); window.dispatchEvent(new Event("resize"));
}
function fermer() { if (G && G.minuteur) G.minuteur.arreter(); G = null; cancelAnimationFrame(boucle); boucle = 0; racine.hidden = true; for (const z of [zAth, zMots, zPan]) z.replaceChildren(); sons.stop(); if (rendu) rendu.vider(); }
const cuisineDe = (j) => G.cuisines.find((c) => c.bots.has(j.cle));
const niveau = () => (G.duel ? DUELS[G.liste[G.k]] : NIVEAUX[G.liste[G.k]]);
const nouveauBot = () => creerBot({ delai: 0.3 + Math.random() * 0.3 }); // chacun son rythme : deux équipes de robots ne jouent pas à l'identique
const machine = (j) => j.type === "bot" || !j.connecte || G.auto;
function relais(j) { // un téléphone absent : le robot prend sa place, les mains comme il les a laissées ; au retour, le joueur la reprend
  const cu = cuisineDe(j); if (!cu) return; const m = machine(j); if (cu.robots.has(j.cle) === m) return;
  if (m) cu.robots.add(j.cle); else cu.robots.delete(j.cle); cu.bots.set(j.cle, m ? nouveauBot() : { tache: null }); agir(cu.e, j.cle, { x: 0, y: 0 }); const inf = cu.infos.find((i) => i.cle === j.cle); inf.humain = !m;
}

/* ================= la carte du service ================= */
function presenter() {
  const N = niveau(), graine = (Math.random() * 1e9) | 0, duree = +Q.get("duree") || DUREE; G.numero++; G.phase = "carte"; G.prets = new Set(); G.votes = new Map(); G.guides = []; G.conseilT = 0; G.compte = 0; G.fin = 0; G.acc = 0; G.noms = null; zMots.replaceChildren(); zAth.replaceChildren();
  const groupes = G.duel ? [0, 1].map((q) => G.joueurs.filter((j) => G.equipes[j.cle] === q)) : [G.joueurs], chefs = (l) => l.map((j) => ({ cle: j.cle }));
  G.D = G.duel ? creerDuel({ niveau: N, equipes: groupes.map(chefs), graine, duree }) : null; const etats = G.duel ? G.D.cuisines : [creerEtat({ niveau: G.liste[G.k], chefs: chefs(groupes[0]), graine, duree })];
  G.cuisines = etats.map((e, q) => ({ e, robots: new Set(groupes[q].filter(machine).map((j) => j.cle)), bots: new Map(groupes[q].map((j) => [j.cle, machine(j) ? nouveauBot() : { tache: null }])), infos: groupes[q].map((j) => ({ cle: j.cle, char: j.char, nom: j.nom, couleur: j.couleur, humain: !machine(j) })) }));
  const joue = new Set(salle.joueurs.map((j) => j.char)), invites = AMIS.map((a) => a.id).filter((a) => a !== "calvin" && !joue.has(a)).sort(() => Math.random() - 0.5).slice(0, 8);
  rendu.preparer(G.cuisines, { decor: N.decor, heure: N.heure, invites }); salle.memoriser({ k: G.k, cumul: G.cumul, bilan: G.bilan, manches: G.manches, total: G.total, equipes: G.equipes });
  if (G.minuteur) G.minuteur.arreter(); G.minuteur = salle.minuteur(G.k ? 14 : 24, { fin: () => compter() }); dessinerCarte();
  salle.vueTous((j) => (cuisineDe(j) ? { type: "service", cle: "s" + G.numero, numero: entete(), titre: N.nom, astuce: N.astuce, recettes: N.recettes, pret: G.prets.has(j.cle), teinte: G.duel ? EQUIPES[G.equipes[j.cle]].couleur : null, fin: G.minuteur.fin } : { type: "attente", titre: "Ça chauffe !", texte: "Tu entres en cuisine à la prochaine partie.", icone: "🥞" }));
  sons.musique("menu"); tousPrets();
}
const entete = () => (G.duel ? "Manche " : "Service ") + (G.k + 1) + " sur " + G.liste.length;
const fete = () => { const M = window.VILLERS_MARIAGE; return M && M.actif && M.prenoms.length === 2 ? "Vive " + M.prenoms.join(" et ") + " !" : ""; };
function dessinerCarte() {
  const N = niveau(), r = records()[N.id], noms = (l) => l.map((g) => INGREDIENTS[g].nom).join(" + ");
  zPan.replaceChildren(el("div", { class: "c-carte" },
    el("div", { class: "num" }, entete() + " · " + N.lieu), el("h1", { class: "v-titre" }, N.nom), N.id === "coupdefeu" && fete() ? el("div", { class: "fete" }, fete()) : null, el("p", { class: "astuce" }, N.astuce),
    el("div", { class: "recettes" }, N.recettes.map((g) => el("div", { class: "recette" }, el("div", { class: "ic" }, g.map((x) => img(x))), el("span", null, noms(g))))),
    G.k === 0 ? el("div", { class: "chaine" }, [["pate", "Verse la pâte"], ["crepe", "Laisse cuire"], [N.ingredients[0], "Garnis"], ["plier", "Plie sur la planche"], ["assiette", "Dans une assiette"], ["servir", "Au comptoir !"]].map(([i, t]) => el("div", null, img(i), el("span", null, t)))) : null,
    el("div", { class: "bas" }, G.duel ? [0, 1].map((q) => el("div", { class: "equipe", style: { background: EQUIPES[q].couleur } }, el("b", null, EQUIPES[q].nom), G.joueurs.filter((j) => G.equipes[j.cle] === q).map((j) => pastille(j)))) : G.joueurs.map((j) => pastille(j)), r && !G.duel ? el("span", { class: "record" }, "Record : " + r + " points") : null)));
}
const pastille = (j) => el("div", { class: "c-pret" + (G.prets.has(j.cle) || machine(j) ? " oui" : "") }, portrait(j));
function message(j, m) {
  if (!G || !cuisineDe(j)) return;
  if (m.t === "pret" && G.phase === "carte" && !G.prets.has(j.cle) && (m.cle === undefined || m.cle === "s" + G.numero)) { G.prets.add(j.cle); salle.son("arrivee", j.numero); dessinerCarte(); tousPrets(); }
  if (m.t === "vote" && G.phase === "bilan" && G.boutons && (m.choix === "suite" || m.choix === "refaire") && (m.cle === undefined || m.cle === "b" + G.numero)) { G.votes.set(j.cle, m.choix); salle.son("clic", j.numero); dessinerVotes(); tousVotes(); }
}
const humains = () => G.joueurs.filter((j) => !machine(j));
function tousPrets() { const h = humains(); if (G.phase === "carte" && h.length && h.every((j) => G.prets.has(j.cle))) { G.minuteur.arreter(); const n = G.numero; setTimeout(() => { if (G && G.numero === n) compter(); }, 500); } }

/* ================= la cuisine ================= */
function compter() {
  if (!G || G.phase !== "carte") return; G.phase = "compte"; G.compte = 3.4; G.minuteur.arreter(); zPan.replaceChildren(); dessinerAth(); G.envoye.clear(); telephones(); sons.musique(THEME[niveau().decor]); sons.presse(false);
  const s = +Q.get("saut"); if (s) { G.compte = 0; G.phase = "service"; const a = G.auto; G.auto = true; G.joueurs.forEach(relais); while (G.cuisines[0].e.t < s && !G.cuisines[0].e.fini) pas(true); G.auto = a; G.joueurs.forEach(relais); G.cuisines.forEach(dessinerScore); }
}
function pas(muet) {
  for (const cu of G.cuisines) for (const c of cu.e.chefs) if (cu.robots.has(c.cle)) agir(cu.e, c.cle, jouerBot(cu.e, c, cu.bots, DT));
  if (G.duel) avancerDuel(G.D); else avancer(G.cuisines[0].e);
  if (!muet) G.cuisines.forEach((cu, q) => { if (cu.e.ev.length) evenements(cu, q, cu.e.ev); });
}
/* le souffleur : la flèche de chacun montre le prochain geste utile (premier service, ou quand quelqu'un ne sait plus quoi faire) */
function souffler() {
  const A = G.options.aide; G.guides = G.cuisines.map((cu) => { const g = new Map(); for (const c of cu.e.chefs) { if (cu.robots.has(c.cle)) continue; const B = cu.bots.get(c.cle), t = conseil(cu.e, c, [...cu.bots.values()].map((b) => b.tache)); B.tache = c.inactif > 3 ? null : t; if (t && c.travail < 0 && (A === "toujours" || (A === "debut" && (cu.e.N.guide || c.inactif > 9)))) g.set(c.cle, t); } return g; });
}
const GESTES = { prendre: "Prendre", poser: "Poser", verser: "Verser", garnir: "Garnir", servir: "Servir", jeter: "Jeter", passer: "Donner" }, TRAVAUX = { plier: "Plier", couper: "Couper", laver: "Laver", rallumer: "Rallumer" };
function enMain(o) { if (!o) return []; if (o.t === "ing") return [o.k]; if (o.t === "pate" || o.t === "sales") return [o.t]; const c = crepeDe(o); return [...(o.t === "assiette" ? ["assiette"] : []), ...(c ? [brulee(c) ? "brulee" : c.pliee ? "plier" : "crepe", ...c.garn] : [])]; }
function telephones() { // libellés des deux boutons, conseil et contenu des mains : envoyés seulement quand ils changent
  G.cuisines.forEach((cu, q) => { for (const c of cu.e.chefs) {
    const j = salle.joueur(c.cle); if (!j || j.type !== "tel" || cu.robots.has(c.cle)) continue; const A = c.cibleA, h = c.main, e = cu.e, g = A && (A.genre === "poste" ? agirPoste(e, c, e.postes[A.id], false) : A.genre === "chef" ? "passer" : "prendre");
    const p = c.cibleB && e.postes[c.cibleB.id], w = p && (p.type === "billig" ? "rallumer" : p.type === "evier" ? "laver" : crepeDe(p.objet) ? "plier" : "couper"), t = G.guides[q] && G.guides[q].get(c.cle);
    const v = { type: "stick", a: GESTES[g] || (h ? "Poser" : "Prendre"), b: w ? TRAVAUX[w] : h && h.t !== "assiette" && h.t !== "sales" ? "Lancer" : "Glisser", info: t ? t.texte : e.t < 20 && !h && c.travail < 0 && e.N.guide && G.options.aide !== "jamais" ? "La commande suivante arrive…" : "" }, m = enMain(h), av = G.envoye.get(j.cle) || {}, s = JSON.stringify(v), k = m.join();
    if (av.s !== s) salle.vue(j, v); if (av.k !== k) salle.envoyer(j, { t: "main", l: m }); G.envoye.set(j.cle, { s, k });
  } });
}

const POURQUOI = { assiette: "Il faut une assiette !", brulee: "Elle est brûlée !", plier: "Plie-la d'abord !", commande: "Personne n'a commandé ça", couper: "Coupe d'abord sur la planche", gout: "Pas sur cette crêpe", cuit: "Ça cuit…", occupe: "C'est déjà pris", eteint: "Éteint ! Bouton bleu", pleines: "Mains pleines !", vaisselle: "Plus d'assiette propre !" };
function mot(q, x, y, z, texte, classe = "") { const o = rendu.ecran(q, x, y, z); if (!o || zMots.childElementCount > 14) return; const m = el("div", { class: "c-mot " + classe, style: { left: o.x + "px", top: o.y + "px" } }, texte); zMots.append(m); setTimeout(() => m.remove(), 1500); }
function evenements(cu, q, ev) {
  rendu.evenements(q, ev); sons.evenements(ev); const e = cu.e;
  for (const v of ev) { const j = v.cle && salle.joueur(v.cle); switch (v.n) {
    case "servir": mot(q, v.x, 1.6, v.z, "+" + v.pts + (v.mult > 1 ? "  ×" + v.mult : ""), "gain"); if (j) salle.vibrer(j, 60); if (v.serie % 4 === 0) bandeau(q, G.duel ? "La mouette file chez les voisins !" : v.serie + " d'affilée !", "servir", 1.8); break;
    case "refus": case "rien": if (v.pourquoi) { mot(q, v.x, 1.9, v.z, POURQUOI[v.pourquoi], "aide"); if (j) salle.vibrer(j, [25, 40, 25]); } break;
    case "brulee": mot(q, v.x, 1.6, v.z, "Brûlée !", "perte"); break; case "vol": mot(q, v.x, 1.6, v.z, "Au voleur !", "perte"); break; case "ouste": mot(q, v.x, 1.6, v.z, "Ouste ! +5", "gain"); break; case "protege": mot(q, v.x, 1.6, v.z, "Bien gardé !", "gain"); break; case "partie": bandeau(q, "Un client est reparti…", "alerte", 1.6); break; case "emporte": mot(q, v.x, 1.4, v.z, "Hop, au sec !", "aide"); if (j) salle.vibrer(j, 120); break;
    case "alerte": bandeau(q, v.quoi === "maree" ? "La mer monte !" : v.quoi === "separation" ? "Le camion va s'ouvrir !" : "Coup de vent : gardez les billigs !", v.quoi === "vent" ? "eteint" : "alerte", v.dans); break; case "coupe": bandeau(q, v.peau === "eau" ? "Coupés en deux : faites passer, ou lancez !" : "Lancez par-dessus la route !", "alerte", 3); break; case "relie": bandeau(q, "La voie est libre !", "servir", 1.4); break;
    case "car": bandeau(q, "Un car de touristes ! " + v.nb + " crêpes pareilles", "car", 3); break; case "mouette": bandeau(q, "La mouette arrive !", "mouette", 2.2); break; case "virage": bandeau(q, "Ça tourne, accrochez-vous !", "alerte", 1.6); break;
  } }
  if (ev.some((v) => v.n === "servir" || v.n === "partie" || v.n === "ouste")) dessinerScore(cu, q);
}
function bandeau(q, texte, icone, s) { const z = document.querySelector(`.c-bandeau[data-q="${G.duel ? q : 0}"]`); if (!z) return; z.replaceChildren(img(icone), el("span", null, texte)); z.classList.remove("on"); void z.offsetWidth; z.classList.add("on"); z.dataset.fin = performance.now() + s * 1000; }

/* ================= affichage pendant le service ================= */
function dessinerAth() {
  zAth.replaceChildren(el("div", { class: "c-chrono" + (G.duel ? " centre" : ""), id: "c-chrono" }, "2:30"), ...G.cuisines.map((cu, q) => el("div", { class: "c-cote" + (G.duel ? " demi q" + q : ""), style: G.duel ? { "--eq": EQUIPES[q].couleur } : {} }, el("div", { class: "c-tickets", "data-q": q }), el("div", { class: "c-bandeau", "data-q": q }), el("div", { class: "c-score", "data-q": q }))));
  G.cuisines.forEach((cu, q) => { cu.tickets = new Map(); dessinerScore(cu, q); }); majAth(true);
}
function dessinerScore(cu, q) {
  const e = cu.e, z = document.querySelector(`.c-score[data-q="${q}"]`); if (!z) return; const serie = e.serie >= 4 ? el("span", { class: "serie" }, "Série ×" + Math.min(3, 1 + Math.floor(e.serie / 4))) : null;
  if (G.duel) { z.replaceChildren(el("b", { class: "nom" }, EQUIPES[q].nom), el("b", { class: "pts" }, String(scoreDuel(e))), serie || ""); return; }
  const S = seuils(e.N, e.n), max = S[2] * 1.12; z.replaceChildren(el("b", { class: "pts" }, String(e.score)), el("div", { class: "jauge" }, el("i", { style: { width: Math.min(100, e.score / max * 100) + "%" } }), S.map((s) => el("span", { style: { left: s / max * 100 + "%" } }, img(e.score >= s ? "etoile" : "etoileVide"), el("small", null, String(s))))), serie || "");
}
function majAth(tout) {
  const e0 = G.cuisines[0].e, r = Math.max(0, Math.ceil(e0.duree - e0.t)), ch = $("c-chrono"), txt = Math.floor(r / 60) + ":" + String(r % 60).padStart(2, "0"); if (ch && ch.textContent !== txt) { ch.textContent = txt; ch.classList.toggle("presse", r <= 20); if (G.phase === "service") { if (r === 30) { sons.presse(true); G.cuisines.forEach((_, q) => bandeau(q, "Plus que 30 secondes !", "alerte", 2)); } if (r <= 5 && r) salle.son("tic"); } }
  G.cuisines.forEach((cu, q) => {
    const z = document.querySelector(`.c-tickets[data-q="${q}"]`), e = cu.e; if (!z) return; const vus = new Set(); let change = tout;
    for (const c of e.commandes) { vus.add(c.id); let t = cu.tickets.get(c.id); if (!t) { t = el("div", { class: "c-ticket" + (c.car ? " car" : "") }, c.car ? img("car", "bus") : null, el("div", { class: "ic" }, c.garn.map((g) => img(g))), el("span", { class: "nom" }, c.garn.map((g) => INGREDIENTS[g].nom).join(" ")), el("div", { class: "barre" }, el("i"))); t.barre = t.querySelector("i"); t.n = c.garn.length; z.append(t); cu.tickets.set(c.id, t); change = true; }
      const k = c.reste / c.patience; t.barre.style.transform = `scaleX(${k.toFixed(3)})`; const et = k < 0.25 ? "presse" : k < 0.55 ? "moyen" : ""; if (t.dataset.et !== et) t.dataset.et = et; }
    for (const [id, t] of cu.tickets) if (!vus.has(id)) { cu.tickets.delete(id); const ok = e.ev.some((v) => v.n === "servir") || cu.dernierServi === id; t.style.left = t.offsetLeft + "px"; t.classList.add(ok ? "servi" : "parti"); setTimeout(() => t.remove(), 420); change = true; }
    if (change) { // trop de commandes pour la largeur : on rétrécit les tickets, et sous 80 % les images suffisent
      z.style.setProperty("--e", 1); z.classList.remove("serre"); const l = [...cu.tickets.values()].reduce((x, t) => x + t.offsetWidth, 0), u = innerWidth / 100, k = Math.min(1, z.clientWidth / (l + cu.tickets.size * u + 1)); z.classList.toggle("serre", k < 0.8); z.style.setProperty("--e", k.toFixed(3)); }
    const b = document.querySelector(`.c-bandeau[data-q="${q}"]`); if (b && b.classList.contains("on") && performance.now() > +b.dataset.fin) b.classList.remove("on");
  });
}

/* les prénoms suivent les cuistots au début du service, le temps que chacun se repère ; ensuite, le prénom de celui qui reste immobile revient (« je suis où ? ») */
function prenoms(debut) {
  const jeu = debut || G.phase === "service"; if (!jeu) { if (G.noms) { G.noms.forEach((n) => n.remove()); G.noms = null; } return; }
  if (!G.noms) { G.noms = new Map(); G.cuisines.forEach((cu) => cu.infos.forEach((i) => { const n = el("div", { class: "c-nom", style: { "--c": i.couleur } }, i.nom); G.noms.set(i.cle, n); zAth.append(n); })); }
  G.cuisines.forEach((cu, q) => cu.e.chefs.forEach((c) => { const o = rendu.ecran(q, c.x, 0, c.z + 0.35), n = G.noms.get(c.cle); if (!n) return; const vu = debut || (!cu.robots.has(c.cle) && c.travail < 0 && c.inactif > 2.5); if (n.hidden === vu) n.hidden = !vu; if (o && vu) n.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translateX(-50%)`; }));
}

/* ================= la boucle ================= */
function image(n) {
  boucle = requestAnimationFrame(image); if (!G) return; const dt = Math.min(0.25, (n - avant) / 1000); avant = n; let scene = null;
  if (G.phase === "carte") scene = "salue";
  else if (G.phase === "compte") { const a = Math.ceil(G.compte - 0.4); G.compte -= dt; const b = Math.ceil(G.compte - 0.4); if (b !== a || !G.vu) { G.vu = true; zPan.replaceChildren(el("div", { class: "c-compte" }, b > 0 ? String(b) : "Au feu !")); salle.son(b > 0 ? "tic" : "tac"); } if (G.compte <= 0) { G.phase = "service"; G.vu = false; const z = zPan.firstChild; if (z) z.classList.add("fin"); setTimeout(() => { if (G && G.phase === "service") zPan.replaceChildren(); }, 350); } }
  else if (G.phase === "service") {
    G.acc = Math.min(0.12, G.acc + dt); while (G.acc >= DT && !G.cuisines[0].e.fini) { G.acc -= DT; pas(); }
    G.conseilT -= dt; if (G.conseilT <= 0) { G.conseilT = 0.12; G.tic = !G.tic; if (G.tic) souffler(); telephones(); majAth(); } if (G.cuisines[0].e.fini) terminer();
  } else if (G.phase === "fini") { scene = G.gagne ? "gagne" : null; G.fin -= dt; if (G.fin <= 0) bilan(); } else if (G.phase === "bilan") scene = G.gagne ? "gagne" : null;
  prenoms(G.phase === "compte" || (G.phase === "service" && G.cuisines[0].e.t < 7)); if (!G) return;
  rendu.dessiner(dt, G.phase === "service" ? G.acc / DT : 1, G.phase === "service" ? G.guides : [], scene);
}

/* ================= bilan ================= */
function terminer() {
  G.phase = "fini"; G.fin = 1.9; G.guides = []; majAth(); zPan.replaceChildren(el("div", { class: "c-compte" }, "On ferme !")); salle.son("temps"); sons.presse(false);
  G.cuisines.forEach((cu) => { cu.e.chefs.forEach((c) => { c.ex = c.ey = c.vx = c.vz = 0; }); }); G.gagne = G.duel || etoiles(G.cuisines[0].e) > 0;
}
function bilan() {
  G.phase = "bilan"; sons.stop(); zAth.replaceChildren(); zMots.replaceChildren(); const N = niveau(), chefs = G.cuisines.flatMap((c) => c.e.chefs), P = primes(chefs); let titre, et = null, e = G.cuisines[0].e;
  if (G.duel) { const s = G.cuisines.map((c) => scoreDuel(c.e)), g = s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1; G.resu = { s, g, chefs }; titre = g < 0 ? "Égalité parfaite !" : EQUIPES[g].nom + " l'emportent !"; }
  else { et = etoiles(e); G.resu = { et, score: e.score, chefs }; titre = ["On a tenu bon !", "Un bon service !", "Quel coup de main !", "Service parfait !"][et]; const r = records(); if (!(r[N.id] >= e.score)) { G.resu.record = r[N.id] != null; r[N.id] = e.score; try { localStorage.setItem(RECORD, JSON.stringify(r)); } catch (x) { /* */ } } }
  G.boutons = !G.duel; const dernier = G.k + 1 >= G.liste.length; salle.son(G.duel || et ? "bien" : "rate");
  const carte = (c) => { const j = salle.joueur(c.cle); return j ? el("div", { class: "c-qui" }, portrait(j), el("div", null, el("b", null, j.nom), el("span", null, P[c.cle].titre), el("small", null, P[c.cle].detail))) : null; };
  zPan.replaceChildren(el("div", { class: "c-carte bilan" }, el("div", { class: "num" }, entete() + " · " + N.nom),
    G.duel ? el("div", { class: "face" }, [0, 1].map((q) => el("div", { class: "camp" + (G.resu.g === q ? " gagne" : ""), style: { background: EQUIPES[q].couleur } }, el("b", null, EQUIPES[q].nom), el("strong", null, String(G.resu.s[q])), el("span", null, pluriel(G.cuisines[q].e.servies, "crêpe servie", "crêpes servies"))))) : el("div", { class: "etoiles" }, [0, 1, 2].map((k) => el("div", { class: k < et ? "oui" : "", style: { animationDelay: 0.25 + k * 0.4 + "s" } }, img(k < et ? "etoile" : "etoileVide")))),
    el("h1", { class: "v-titre" }, titre), G.duel ? null : el("p", { class: "chiffres" }, el("b", null, pluriel(e.score, "point")), G.resu.record ? el("b", { class: "rec" }, "Nouveau record !") : null, el("span", null, pluriel(e.servies, "crêpe servie", "crêpes servies")), e.meilleureSerie > 1 ? el("span", null, e.meilleureSerie + " d'affilée") : null, e.ratees ? el("span", null, pluriel(e.ratees, "client perdu", "clients perdus")) : null, et < 3 ? el("span", null, "Encore " + (seuils(e.N, e.n)[et] - e.score) + " points pour une étoile de plus") : null),
    el("div", { class: "c-quis" + (chefs.length > 4 ? " huit" : "") }, chefs.map(carte)), G.boutons ? el("div", { class: "votes", id: "c-votes" }) : null));
  if (G.minuteur) G.minuteur.arreter(); G.minuteur = salle.minuteur(G.duel ? 9 : 14, { fin: () => suite() }); if (!G.duel && et) [0, 1, 2].slice(0, et).forEach((k) => setTimeout(() => { if (G && G.phase === "bilan") salle.son("point", k * 4); }, 300 + k * 400));
  salle.vueTous((j) => (P[j.cle] ? { type: "bilan", cle: "b" + G.numero, etoiles: et, titre, prime: P[j.cle], boutons: G.boutons, dernier, choisi: G.votes.get(j.cle), fin: G.minuteur.fin } : { type: "attente", titre: "Ça chauffe !", texte: "Tu entres en cuisine à la prochaine partie.", icone: "🥞" })); if (G.boutons) dessinerVotes();
}
const compteVotes = (c) => [...G.votes.values()].filter((v) => v === c).length;
function dessinerVotes() { const z = $("c-votes"); if (!z) return; const l = (c, t) => el("div", { class: "vote" }, el("span", null, t), G.joueurs.filter((j) => G.votes.get(j.cle) === c).map((j) => portrait(j))); z.replaceChildren(l("suite", G.k + 1 >= G.liste.length ? "Le podium" : "La suite : " + NIVEAUX[G.liste[G.k + 1]].nom), l("refaire", "On le refait")); }
function tousVotes() { const h = humains(); if (G.phase === "bilan" && G.boutons && h.length && h.every((j) => G.votes.has(j.cle))) { G.minuteur.arreter(); const n = G.numero; setTimeout(() => { if (G && G.numero === n && G.phase === "bilan") suite(); }, 600); } }
function suite() {
  if (!G || G.phase !== "bilan") return; G.minuteur.arreter(); if (G.boutons && compteVotes("refaire") > compteVotes("suite")) return presenter(); // refaire : le service raté ne compte pas
  for (const c of G.resu.chefs) { const s = G.cumul[c.cle] || (G.cumul[c.cle] = {}); for (const k in c.stats) s[k] = (s[k] || 0) + c.stats[k]; }
  if (G.duel) { if (G.resu.g >= 0) G.manches[G.resu.g]++; G.resu.s.forEach((s, q) => { G.total[q] += s; }); } else G.bilan.push(G.resu.et);
  if (++G.k < G.liste.length) return presenter(); podium();
}
function podium() {
  const L = G.joueurs.map((j) => ({ cle: j.cle, stats: G.cumul[j.cle] || {} })), P = primes(L);
  if (G.duel) {
    const [a, b] = G.manches, [x, y] = G.total, g = a !== b ? (a > b ? 0 : 1) : x === y ? -1 : x > y ? 0 : 1; // à égalité de manches, le total des points départage
    const cl = L.map((c) => ({ cle: c.cle, points: G.total[G.equipes[c.cle]], note: EQUIPES[G.equipes[c.cle]].nom, k: G.equipes[c.cle] === g ? 1 : 0, n: contribution(c.stats) })).sort((p, q) => q.k - p.k || q.n - p.n); return salle.resultats({ titre: g < 0 ? "Égalité !" : EQUIPES[g].nom + " gagnent !", texte: a !== b ? `${Math.max(a, b)} manche${Math.max(a, b) > 1 ? "s" : ""} à ${Math.min(a, b)}` : g < 0 ? "Impossible de les départager" : `${a} partout, ${Math.max(x, y)} points à ${Math.min(x, y)}`, classement: cl.map((c) => ({ ...c, points: a !== b ? G.manches[G.equipes[c.cle]] + (G.manches[G.equipes[c.cle]] > 1 ? " manches" : " manche") : c.points })) });
  }
  const s = G.bilan.reduce((p, q) => p + q, 0), m = G.bilan.length * 3; salle.resultats({ titre: s === m ? "Brigade de légende !" : s >= m * 0.6 ? "Quelle brigade !" : "La crêperie a tenu bon !", texte: s > 1 ? `${s} étoiles sur ${m}, gagnées ensemble` : `${s} étoile sur ${m} : on se refait un service ?`, classement: L.map((c) => ({ cle: c.cle, points: contribution(c.stats), note: P[c.cle].titre })).sort((p, q) => q.points - p.points) });
}

window.CREPERIE = { salle, sons, get G() { return G; }, get rendu() { return rendu; }, passer: () => { if (G && G.minuteur) { G.minuteur.arreter(); if (G.phase === "carte") compter(); else if (G.phase === "bilan") suite(); } } };
{ const n = Math.min(8, +Q.get("bots") || 0), S = window.VILLERS_SALLE; if (n) for (let i = 0; i < n; i++) S.ajouterBot(); if (Q.has("mode")) salle.options.mode = Q.get("mode"); if (Q.has("aller")) setTimeout(() => salle.lancer(), 300); }
