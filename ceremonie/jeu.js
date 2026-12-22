/* La cérémonie : écran télé. Choix du couple, trois minutes d'église en 3D, livre d'or et photo.
   Règles et textes : regles.js ; mise en scène : spectacle.js ; décor : scene.js ; sons : musique.js. Marche sans aucun téléphone.
   Les prénoms du vrai couple ne sont jamais écrits ici : ils viennent de commun/mariage.js (donc du .env). Sinon, la télé choisit parmi les amis.
   Touches : Espace pause, → passer, ← revenir, L livre d'or, Échap arrêter. Tests : window.CEREMONIE. */
import { creerSalle, AMIS, AMI, el, portrait, sons } from "../commun/partie.js";
import { creerMusique } from "./musique.js";
import * as R from "./regles.js";

const Q = new URLSearchParams(location.search), $ = document.querySelector("#jeu"), M = () => window.VILLERS_MARIAGE;
const O = creerMusique({ muet: () => sons.muet() }); let S = null, chargement = null;       // la 3D n'est chargée qu'une fois
let etape = "", D = null, couple = [null, null], tenues = ["voile", "costume"], places = {}, livre = R.creerLivre(), bougies = new Set(), vus = {}, options = {}, cliche = null, partie = 0, raf = 0, avant = 0, dernier = "", livreOuvert = false;

const salle = creerSalle({
  jeu: "ceremonie", titre: "La cérémonie", accroche: "Un mariage à l’église, avec vous sur les bancs", min: 0, max: 30, enCours: true,
  options: [{ id: "invites", nom: "Bancs", valeurs: [{ v: 24, nom: "Bien remplis" }, { v: 12, nom: "En petit comité" }], defaut: 24 }],
  sur: {
    lancer(j, o) { options = o; partie++; livre = R.creerLivre(); places = {}; bougies = new Set(); vus = {}; cliche = null; couple = R.couplePropose(M(), AMI); tenues = ["voile", "costume"]; choisir(); },
    reprendre(j, o, x) { options = o; partie++; vus = {}; cliche = null; couple = x.couple; tenues = x.tenues; places = x.places || {}; livre = x.livre || R.creerLivre(); bougies = new Set(x.bougies || []); if (x.i == null || !R.coupleValable(couple, AMI)) choisir(); else commencer(x.i); },
    message: recevoir, arrivee: (j) => { vuesTel(); }, retour: arreter
  }
});
const memoriser = () => salle.memoriser({ couple, tenues, places, livre, bougies: [...bougies], i: D && etape !== "choix" ? D.i : null });
const noms = () => R.nomsDuCouple(couple, AMI, M());
const nomDe = (k) => noms()[k ? "B" : "A"];
document.addEventListener("villers-mariage", () => { if (etape === "choix" && !couple[0] && !couple[1]) { couple = R.couplePropose(M(), AMI); dessinerChoix(); } });
const charger = () => (chargement ||= import("./spectacle.js").then((m) => m.creerSpectacle(zToile, { qualite: Q.get("qualite") === "0" ? 0 : 1 })).then((s) => (S = s)).catch((e) => { console.error(e); chargement = null; return null; }));

/* ================= éléments ================= */
const zToile = el("canvas", { id: "toile" }), zVoile = el("div", { class: "fondu" }), zTitre = el("div", { class: "chapitre", role: "status" }), zDire = el("div", { class: "dire", "aria-live": "polite", hidden: true }), zAreu = el("div", { class: "areu", hidden: true }, "Areu !"), zMots = el("div", { class: "mots" }), zPanneau = el("div", { class: "panneau", hidden: true }), zEclair = el("div", { class: "eclair" });
const bPause = el("button", { class: "v-bouton petit blanc", id: "pause", onclick: () => pause() }, "Pause"), bPasser = el("button", { class: "v-bouton petit blanc", id: "passer", onclick: () => passer() }, "Passer ▸"), bLivre = el("button", { class: "v-bouton petit blanc", id: "livre", onclick: () => ouvrirLivre() }, "Livre d’or"), zBarre = el("div", { class: "barre" }, el("div", { class: "fil" }, el("i")), bPause, bPasser, bLivre);
$.append(zToile, zVoile, zTitre, zAreu, zMots, zDire, zBarre, zPanneau, zEclair);

/* ================= 1. qui se marie ? ================= */
function choisir() {
  etape = "choix"; D = null; $.hidden = false; $.className = "choix"; livreOuvert = false; O.debloquer(); O.air("priere"); dessinerChoix(); vuesTel(); memoriser(); charger().then((s) => { if (!s && etape === "choix") salle.annonce("La 3D ne démarre pas sur cet appareil", 6000); });
}
function dessinerChoix() {
  const ok = R.coupleValable(couple, AMI), n = noms(), case_ = (k) => el("div", { class: "case" + (couple[k] ? " plein" : ""), "data-case": k }, couple[k] ? portrait({ char: couple[k] }) : el("span", { class: "vide" }, "?"), el("b", null, couple[k] ? nomDe(k) : k ? "et…" : "Qui ?"),
    el("div", { class: "v-segments", role: "group", "aria-label": "Tenue" }, [["voile", "Voile et bouquet"], ["costume", "Costume"]].map(([id, t]) => el("button", { "aria-pressed": String(tenues[k] === id), onclick: () => { tenues[k] = id; memoriser(); dessinerChoix(); } }, t))));
  zPanneau.hidden = false; zPanneau.replaceChildren(el("div", { class: "faire-part" }, el("h1", { class: "v-titre" }, "Qui se marie ?"), el("div", { class: "duo" }, case_(0), el("span", { class: "coeur", "aria-hidden": "true" }, "♥"), case_(1)),
    el("div", { class: "amis" }, AMIS.filter((a) => !R.TROP_JEUNES.includes(a.id)).map((a) => el("button", { class: couple.includes(a.id) ? "oui" : "", "data-ami": a.id, "aria-pressed": String(couple.includes(a.id)), onclick: () => { couple = R.choisir(couple, a.id); salle.son("clic"); memoriser(); dessinerChoix(); vuesTel(); } }, portrait({ char: a.id, couleur: a.couleur }), el("span", null, a.nom)))),
    el("div", { class: "pied" }, el("p", null, ok ? R.remplir("La noce de {couple}.", n) + " Sur les téléphones, chacun choisit sa chaise." : "Choisis deux amis. Pendant ce temps, chacun choisit sa chaise sur son téléphone."), el("button", { class: "v-bouton grand rouge principal", id: "commencer", disabled: !ok, onclick: () => commencer(0) }, "Que la fête commence"))));
}

/* ================= 2. la cérémonie ================= */
async function commencer(i) {
  if (!R.coupleValable(couple, AMI) || etape === "prepare") return; const moi = ++partie; etape = "prepare"; O.debloquer(); $.hidden = false; $.className = "prepare"; zPanneau.hidden = false; zPanneau.replaceChildren(el("div", { class: "attente" }, el("h1", { class: "v-titre" }, "On accorde l’orgue…"), el("p", null, "Les derniers invités cherchent leur chaise."))); vuesTel();
  const s = await charger(); if (moi !== partie) return; if (!s) { salle.annonce("La cérémonie a besoin de la 3D, qui ne démarre pas ici.", 7000); salle.finir(); return; }
  const joueurs = salle.actifs().map((j) => ({ cle: j.cle, char: j.char })), ordre = ["cesar", ...AMIS.map((a) => a.id).filter((id) => id !== "cesar" && id !== "calvin").sort(() => Math.random() - 0.5)], assis = R.asseoir(places, joueurs, ordre, couple, Math.max(options.invites || 24, Math.min(R.PLACES_TEL, joueurs.length)));
  for (const n in assis) if (assis[n].cle) { places[n] = assis[n].cle; const j = salle.joueur(assis[n].cle); if (j) Object.assign(assis[n], { nom: j.nom, couleur: j.couleur }); }
  const ok = await s.distribuer({ couple, tenues, salle: assis }).catch((e) => { console.error(e); return false; }); if (moi !== partie || !ok) return;
  for (let k = s.nef.bougies; k < bougies.size; k++) s.bougie();
  D = R.creerDeroule(i); etape = "ceremonie"; $.className = "ceremonie"; zPanneau.hidden = true; dernier = ""; cliche = null; O.pause(false); entrerChapitre(); cancelAnimationFrame(raf); avant = performance.now(); raf = requestAnimationFrame(image);
}
const AIR = { cloches: null, portes: null, entree: "entree", accueil: null, lecture: null, consentements: null, alliances: "priere", benediction: "priere", signature: "priere", sortie: "sortie", volee: "sortie", photo: "sortie" };
let lieu = "";
function entrerChapitre() {
  const c = R.chapitre(D); if (lieu !== c.lieu) { lieu = c.lieu; zVoile.classList.remove("on"); void zVoile.offsetWidth; zVoile.classList.add("on"); }
  zTitre.replaceChildren(el("span", null, c.titre)); O.air(AIR[c.id]); O.cloches(c.id === "cloches" ? 0.7 : c.id === "sortie" ? 0.45 : c.id === "volee" ? 1 : c.id === "photo" ? 0.3 : 0); dernier = ""; zDire.hidden = true; vuesTel(); memoriser();
}
function image(maintenant) {
  if (etape !== "ceremonie") return; raf = requestAnimationFrame(image); const brut = Math.min(0.4, Math.max(0, (maintenant - avant) / 1000)); avant = maintenant; const arret = !!document.querySelector(".v-voile"), i0 = D.i, t0 = D.t; O.maj();
  if (!arret) R.avancer(D, brut); if (D.i !== i0) entrerChapitre(); const c = R.chapitre(D);
  if (c.id === "photo" && !cliche && D.t >= R.FLASH) { cliche = S.photo(c); zEclair.classList.remove("on"); void zEclair.offsetWidth; zEclair.classList.add("on"); salle.son("surprise"); }
  const fige = D.pause || arret; S.jouer(c, D.t, fige ? 0 : Math.min(0.1, brut)); zBarre.firstChild.firstChild.style.transform = "scaleX(" + R.progression(D) + ")";
  const r = R.replique(D), cle = r ? c.id + r.n : ""; if (cle !== dernier) { dernier = cle; dire(r); } const b = r && r.qui === "bebe" ? S.tete("bebe") : null; zAreu.hidden = !(r && r.qui === "bebe"); if (b) { zAreu.style.left = Math.min(innerWidth * 0.8, b.x) + "px"; zAreu.style.top = Math.max(innerHeight * 0.21, b.y) + "px"; }
  if (D.fin) finir();
}
function dire(r) {
  if (!r || r.qui === "bebe") { zDire.hidden = true; return; } const qui = { C: "Le célébrant", A: nomDe(0), B: nomDe(1), L: S.lecteur && AMI[S.lecteur.char] ? AMI[S.lecteur.char].nom : "Un ami" }[r.qui], couleur = r.qui === "A" || r.qui === "B" ? " maries" : r.qui ? "" : " narration", texte = R.remplir(r.texte, noms());
  zDire.className = "dire" + couleur; zDire.replaceChildren(...[qui ? el("b", null, qui) : null, el("span", null, qui ? "«\u00a0" + texte + "\u00a0»" : texte)].filter(Boolean)); zDire.hidden = false; zDire.classList.remove("v-entree"); void zDire.offsetWidth; zDire.classList.add("v-entree");
}
function pause(v = !D.pause) { if (etape !== "ceremonie") return; D.pause = v; O.pause(v); bPause.textContent = v ? "Reprendre" : "Pause"; $.classList.toggle("en-pause", v); }
function passer() { if (etape !== "ceremonie") return; pause(false); if (R.passer(D)) entrerChapitre(); else finir(); }
function reculer() { if (etape !== "ceremonie") return; pause(false); R.revenir(D); entrerChapitre(); }

/* ================= 3. la photo et le livre d'or ================= */
function finir() { if (etape === "fin") return; if (!cliche && S) cliche = S.photo(R.CHAPITRES[R.numero("photo")]); etape = "fin"; cancelAnimationFrame(raf); $.className = "fin"; zDire.hidden = zAreu.hidden = true; zMots.replaceChildren(); O.cloches(0); O.air("priere"); battre(); dessinerLivre(); vuesTel(); }
function battre() { if (etape !== "fin") return; O.maj(); setTimeout(battre, 120); }
const carton = (m) => el("li", { "data-mot": m.id, style: { "--c": m.couleur || "#1b6a97" } }, portrait({ char: m.char, nom: m.nom, couleur: m.couleur }), el("div", null, el("p", null, m.texte), el("small", null, m.nom)), el("button", { class: "ote", title: "Effacer ce mot", "aria-label": "Effacer le mot de " + m.nom, onclick: () => { R.effacer(livre, m.id); memoriser(); vuesTel(); dessinerLivre(); } }, "✕"));
function pages() { return livre.mots.length ? el("ul", { class: "pages" + (livre.mots.length > 6 ? " serre" : "") }, livre.mots.slice().reverse().map(carton)) : el("p", { class: "blanc" }, "Les pages sont encore blanches. Un petit mot, depuis un téléphone ?"); }
function dessinerLivre() {
  bLivre.textContent = "Livre d’or" + (livre.mots.length ? " (" + livre.mots.length + ")" : ""); const vider = livre.mots.length ? el("button", { class: "v-bouton petit blanc", id: "vider", onclick: () => { R.toutEffacer(livre); memoriser(); vuesTel(); dessinerLivre(); } }, "Tout effacer") : null;
  if (etape === "fin") { zPanneau.hidden = false; if (cliche && !cliche.id) cliche.id = "cliche"; const garde = zPanneau.querySelector(".pages"), h = garde ? garde.scrollTop : 0;
    zPanneau.replaceChildren(el("div", { class: "album" }, el("figure", null, cliche, el("figcaption", null, noms().couple)), el("div", { class: "page" }, el("h1", { class: "v-titre" }, "Le livre d’or"), pages(), vider)), el("div", { class: "pied" }, el("button", { class: "v-bouton rouge principal", id: "revoir", onclick: () => commencer(0) }, "Revoir la cérémonie"), el("button", { class: "v-bouton blanc", id: "garder", onclick: garder }, "Garder la photo"), el("button", { class: "v-bouton blanc", id: "sortir", onclick: () => salle.finir() }, "Salle d’attente"))); const p = zPanneau.querySelector(".pages"); if (p) p.scrollTop = h; }
  else if (livreOuvert) { zPanneau.hidden = false; zPanneau.replaceChildren(el("div", { class: "page volant" }, el("h1", { class: "v-titre" }, "Le livre d’or"), pages(), el("div", { class: "v-rang" }, vider, el("button", { class: "v-bouton petit rouge", id: "fermer-livre", onclick: () => ouvrirLivre(false) }, "Fermer")))); }
}
function ouvrirLivre(v = !livreOuvert) { if (etape !== "ceremonie") return; livreOuvert = v; $.classList.toggle("livre-ouvert", v); if (v) dessinerLivre(); else zPanneau.hidden = true; }
function garder() { if (cliche) cliche.toBlob((b) => { const a = el("a", { href: URL.createObjectURL(b), download: "photo-de-mariage.png" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); }
function annoncerMot(m) { if (etape !== "ceremonie" || livreOuvert) return; const e = el("div", { class: "mot v-entree", "data-mot": m.id }, portrait({ char: m.char, nom: m.nom, couleur: m.couleur }), el("div", null, el("p", null, m.texte), el("small", null, m.nom)), el("button", { class: "ote", title: "Effacer ce mot", "aria-label": "Effacer le mot de " + m.nom, onclick: () => { R.effacer(livre, m.id); e.remove(); memoriser(); vuesTel(); dessinerLivre(); } }, "✕")); zMots.prepend(e); while (zMots.children.length > 3) zMots.lastChild.remove(); setTimeout(() => e.remove(), 9000); }
function arreter() { partie++; etape = ""; D = null; lieu = ""; livreOuvert = false; cancelAnimationFrame(raf); O.cloches(0); O.air(null); O.pause(false); $.hidden = true; zPanneau.hidden = true; zMots.replaceChildren(); bPause.textContent = "Pause"; }

/* ================= téléphones ================= */
const estMarie = (j) => !!(j.char && couple.includes(j.char));
function vuesTel() {
  if (salle.phase !== "jeu") return; const c = D && etape === "ceremonie" ? R.chapitre(D) : null, prises = Object.fromEntries(Object.entries(places).map(([n, cle]) => { const j = salle.joueur(cle); return [n, j ? { nom: j.nom, char: j.char, couleur: j.couleur } : null]; }).filter((x) => x[1]));
  salle.vueTous((j) => (etape === "choix" ? (estMarie(j) ? { type: "attente", icone: "💍", titre: "C’est ton grand jour !", texte: "Respire. On s’occupe de tout : regarde la télé." } : { type: "place", prises, moi: R.placeDe(places, j.cle) })
    : etape === "prepare" ? { type: "attente", icone: "🎹", titre: "On accorde l’orgue", texte: "La cérémonie commence dans un instant." }
    : { type: "office", cle: "office", titre: c ? c.titre : "Le livre d’or", fete: !!(c && c.fete), bougie: !!c && !c.fete && !bougies.has(j.cle), allumee: bougies.has(j.cle), marie: estMarie(j), reste: R.MOTS_PAR_PERSONNE - livre.mots.filter((m) => m.cle === j.cle).length, max: R.MAX_MOT }));
}
function recevoir(j, m) {
  if (m.t === "place" && etape === "choix" && !estMarie(j)) { if (R.prendrePlace(places, j.cle, m.n)) { salle.son("clic"); memoriser(); } else salle.envoyer(j, { avis: "Cette chaise vient d’être prise" }); vuesTel(); }
  else if (m.t === "bougie" && etape === "ceremonie" && !bougies.has(j.cle)) { bougies.add(j.cle); S.bougie(); memoriser(); vuesTel(); }
  else if (m.t === "geste" && etape === "ceremonie" && R.gesteAccepte(vus, j.cle, m.g, performance.now(), !!R.chapitre(D).fete)) { S.geste(j.cle, m.g); if (m.g === "cloche") O.tinte(); }
  else if (m.t === "mot" && (etape === "ceremonie" || etape === "fin")) { const r = R.ecrire(livre, j, m.texte); salle.envoyer(j, { avis: r.ok ? "Ton mot est dans le livre d’or" : { vide: "Écris quelque chose d’abord", assez: "Trois mots par personne, merci !", plein: "Le livre d’or est plein, merci !" }[r.raison] }); if (r.ok) { memoriser(); annoncerMot(r.mot); dessinerLivre(); vuesTel(); } }
}

/* ================= clavier, onglet caché ================= */
addEventListener("keydown", (e) => {
  O.debloquer(); if (salle.phase !== "jeu" || document.querySelector(".v-voile") || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const f = document.activeElement, surBouton = f && f.matches("button");
  if (e.code === "Enter" && etape === "choix" && (!surBouton || f.id === "commencer")) { e.preventDefault(); if (!e.repeat) commencer(0); } else if (e.code === "Enter" && etape === "fin" && !surBouton) { e.preventDefault(); if (!e.repeat) commencer(0); }
  else if (etape === "ceremonie" && !e.repeat) { if (e.code === "Space" && !surBouton) { e.preventDefault(); pause(); } else if (e.code === "ArrowRight") { e.preventDefault(); passer(); } else if (e.code === "ArrowLeft") { e.preventDefault(); reculer(); } else if (e.code === "KeyL") ouvrirLivre(); }
});
addEventListener("pointerdown", () => O.debloquer());
document.addEventListener("visibilitychange", () => { if (etape) O.pause(document.visibilityState !== "visible" || !!(D && D.pause)); avant = performance.now(); });
window.CEREMONIE = { R, O, salle, get S() { return S; }, get D() { return D; }, get etape() { return etape; }, get couple() { return couple; }, get places() { return places; }, get livre() { return livre; }, commencer, passer, pause, choisirCouple(a, b) { couple = [a, b]; dessinerChoix(); vuesTel(); } };
