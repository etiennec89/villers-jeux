/* Villers Boum ! — écran télé : salle d'attente, boucle de jeu à pas fixe, manettes, bots, clavier, interface.
   La simulation (sim.js) fait autorité ; ce fichier ne fait que lui passer les entrées et afficher. */
import { R } from "./regles.js";
import { creerPartie, step, ajouterJoueur, pointsManche } from "./sim.js";
import { creerBot, penserBot } from "./bots.js";
import { creerRendu } from "./rendu.js";
import { LIEUX, LIEU } from "./arenes.js";
import { AMIS, AMI } from "./amis.js";
import { sons } from "./sons.js";

const $ = (s) => document.querySelector(s);
const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs || {}) { if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] != null) e.setAttribute(k, attrs[k]); } kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
/* sons d'interface (ui, count, finish…) : tout passe par sons.js, qui garde window.Sound en secours pour les autres noms */
const SFX = (n, o) => { try { sons.ui(n, o); } catch (e) { /* */ } };

/* appui sur « suivant » (Entrée ou premier téléphone) : ignoré juste après un changement d'écran, pour qu'un pouce qui
   martelait BOUM ou un double appui ne saute ni les résultats, ni le podium */
const DELAI = { salle: 500, resultats: 2200, podium: 1500 };
let ecranDepuis = -1e9;
function suivant() {
  if (S.phase !== "salle" && S.phase !== "finManche") return;
  const d = S.phase === "salle" ? DELAI.salle : $("#podium").hidden ? DELAI.resultats : DELAI.podium;
  if (performance.now() - ecranDepuis >= d) demarrerManche();
}

/* ================= salle ================= */
const salle = (new URLSearchParams(location.search).get("salle") || "").toUpperCase() || (window.VillersSalon && window.VillersSalon.code()) || sessionStorage.getItem("vb_room") || Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join("");
sessionStorage.setItem("vb_room", salle);
/* sur la télé ouverte en « localhost », urlPublique met l'adresse Wi-Fi de l'ordinateur */
const urlManette = () => (window.VillersSalon && window.VillersSalon.urlPublique ? window.VillersSalon.urlPublique("boum/manette.html?r=" + salle) : location.href.replace(/[^/]*([?#].*)?$/, "") + "manette.html?r=" + salle);

/* J : tous les joueurs de la soirée. type "tel" (téléphone), "clavier" ou "bot" */
const J = [];
const numeroLibre = () => { let n = 1; while (J.some((j) => j.numero === n)) n++; return n; }; // un numéro rendu resert : les couleurs restent bien distinctes
/* manche : compteur global (graine, musique) ; mancheDePartie : numéro dans la partie en cours (0 = pas de partie) ;
   podium : la partie est finie, le podium final est (ou va être) affiché */
const S = { phase: "salle", etat: null, part: [], prec: [], manche: 0, mancheDePartie: 0, podium: false, minuteur: null, bots: 0, niveauBots: 1, finT: 0, dernierChiffre: null, lieu: null, victoires: [0, 0, 0, 0] };
/* réglages de la partie, choisis dans la salle d'attente (télé ou premier téléphone) et gardés d'une soirée à l'autre */
const REG = { lieu: "alea", mode: "solo", equipes: 2 };
const CHOIX = { lieu: ["alea", ...LIEUX.map((l) => l.id)], mode: R.MODES.map((m) => m.id), equipes: [2, 3, 4] };
try { const g = JSON.parse(localStorage.getItem("vb_reglages")) || {}; for (const k in CHOIX) if (CHOIX[k].includes(g[k])) REG[k] = g[k]; } catch (e) { /* premier lancement */ }
const MODE = () => R.MODES.find((m) => m.id === REG.mode);
function regler(cle, v) {
  if (S.phase !== "salle" || !CHOIX[cle] || !CHOIX[cle].includes(v)) return;
  REG[cle] = v; try { localStorage.setItem("vb_reglages", JSON.stringify(REG)); } catch (e) { /* navigation privée */ }
  equilibrer(cle !== "lieu"); majReglages(); majSalle(); diffuserSalle(); SFX("ui");
}
/* équipes : chacun rejoint la moins nombreuse ; en équipes, la couleur et la forme sont celles de l'équipe, le numéro reste personnel */
const effectif = (e, sauf) => J.filter((x) => x !== sauf && x.equipe === e).length;
function equipeLibre(j) { let b = 0; for (let e = 1; e < REG.equipes; e++) if (effectif(e, j) < effectif(b, j)) b = e; return b; }
function habiller(j) { const q = REG.mode === "equipes" ? R.EQUIPES[j.equipe] : null; j.couleur = q ? q.couleur : j.couleurPerso; j.forme = q ? q.forme : j.formePerso; }
/* total : équipes refaites à un joueur près (nouveau nombre d'équipes) ; sinon on respecte les choix de chacun, sans équipe vide */
function equilibrer(total) {
  for (const j of J) if (!(j.equipe < REG.equipes)) { j.equipe = -1; j.equipe = equipeLibre(j); }
  if (REG.mode === "equipes") for (let g = 0; g < 40; g++) {
    const t = Array.from({ length: REG.equipes }, (_, e) => effectif(e)), M = t.indexOf(Math.max(...t)), m = t.indexOf(Math.min(...t)); if (t[M] < 2 || t[M] - t[m] < 2 || !total && t[m] > 0) break;
    J.filter((x) => x.equipe === M).pop().equipe = m;
  }
  J.forEach(habiller);
}
function changerEquipe(j) { if (S.phase !== "salle" || REG.mode !== "equipes") return; j.equipe = (j.equipe + 1) % REG.equipes; habiller(j); majSalle(); diffuserSalle(); SFX("ui"); }
function identite(j) {
  j.numero = numeroLibre();
  const k = j.numero - 1;
  j.couleurPerso = R.COULEURS[R.ORDRE_COULEURS[k % 8]]; j.formePerso = R.FORMES[Math.floor(k / 8) % R.FORMES.length];
  j.equipe = -1; j.equipe = equipeLibre(j); habiller(j);
  j.score = 0; j.tuesTotal = 0; j.entree = { dir: 0, bombes: 0 };
}
const charsPris = () => J.filter((j) => j.char).map((j) => j.char);
/* pour les téléphones : en salle d'attente, un personnage tenu par un robot reste libre (le robot en changera) */
const charsRefuses = () => J.filter((j) => j.char && !(S.phase === "salle" && j.type === "bot")).map((j) => j.char);
const amiLibre = (sauf) => { const a = AMIS.filter((x) => x.id !== sauf && !charsPris().includes(x.id)); return a.length ? a[Math.floor(Math.random() * a.length)] : null; };

/* ================= réseau ================= */
/* Test de latence « toucher → télé » : activé depuis F3 (touche T) ou avec ?test=latence. Un appui sur le téléphone
   allume un carré blanc sur la manette ET un carré sur la télé à la réception : on filme les deux écrans au ralenti. */
let testLat = new URLSearchParams(location.search).get("test") === "latence";
const hub = window.Net2Hub(salle, {
  onStatus: (st) => { $("#statut").textContent = (hub && hub.kind === "local" ? "Mode local (sans Supabase) · " : "") + (st === "SUBSCRIBED" ? "Salle " + salle + " prête" : "Connexion… " + st); },
  onJoin: (pid, nouvelle) => {
    const j = J.find((x) => x.pid === pid), chefAvant = chef();
    if (!j) { hub.send(pid, { t: "moi", nouveau: true, phase: S.phase, pris: charsRefuses() }, true); if (testLat) hub.send(pid, { t: "test", on: true }, true); return; } // inconnu (écran rechargé ?) : la manette se réinscrit
    if (nouvelle) { j.lastQ = null; j.lastB = null; j.entree.dir = 0; } // les compteurs de la manette repartent de zéro
    j.connecte = true; envoyerMoi(j);
    if (testLat) hub.send(pid, { t: "test", on: true }, true);
    if (chef() !== chefAvant) diffuserSalle(); // un autre téléphone est devenu chef
    majSalle();
  },
  onLeave: (pid) => { const j = J.find((x) => x.pid === pid); if (j) { j.connecte = false; j.entree.dir = 0; majSalle(); diffuserSalle(); } }, // la place (numéro, couleur, score) est gardée : le même pid revient au même joueur
  onLink: (pid, l) => { const j = J.find((x) => x.pid === pid); if (j) { j.lien = l; majSalle(); } },
  onMsg: (pid, m) => recevoir(pid, m)
}, { prefix: "villersboum-" });
window.VBHub = hub; // accès console pour les tests réseau

function recevoir(pid, m) {
  if (!m || typeof m !== "object") return;
  let j = J.find((x) => x.pid === pid);
  if (m.t === "in") {
    if (!j) { inconnu(pid); return; }
    const st = j.stats || (j.stats = { recus: 0, perdus: 0 });
    if (j.lastQ != null) {
      const dq = (m.q - j.lastQ) & 255;
      if (dq === 0 || dq > 127) return; // paquet en retard ou en double : ignoré
      if (dq > 1) st.perdus += dq - 1;
    }
    st.recus++; j.lastQ = m.q;
    const dir = m.h | 0; j.entree.dir = dir >= 0 && dir <= 4 ? dir : 0;
    if (j.lastB == null) j.lastB = m.b;
    const db = (m.b - j.lastB) & 255;
    if (db >= 1 && db <= 127) j.entree.bombes += db;
    j.lastB = m.b;
    return;
  }
  if (m.t === "tap") { testToucher(pid, m, j); return; } // test de latence : fonctionne même sans joueur inscrit
  if (m.t === "join") {
    if (m.char && !AMI[m.char]) m.char = null;
    const autre = m.char && J.find((x) => x.char === m.char && x.pid !== pid);
    if (autre) { // un fantôme (téléphone parti et non revenu, en salle d'attente) libère son personnage
      if (autre.type === "tel" && !autre.connecte && S.phase === "salle") J.splice(J.indexOf(autre), 1);
      else if (autre.type === "bot" && S.phase === "salle") { autre.char = null; const a = amiLibre(m.char); autre.char = a ? a.id : null; autre.nom = a ? a.nom : "Bot " + autre.numero; } // un robot rend son prénom au vrai
      else { hub.send(pid, { t: "pris", char: m.char, pris: charsRefuses() }, true); return; }
    }
    if (!j) { j = { type: "tel", pid, cle: pid }; identite(j); J.push(j); }
    j.char = m.char || null; j.nom = (m.char ? AMI[m.char].nom : String(m.nom || "Invité").slice(0, 14)); j.connecte = true; j.lien = hub.direct(pid) ? "direct" : "relais";
    envoyerMoi(j); majSalle(); diffuserSalle(); SFX("ui");
    return;
  }
  if (!j) { inconnu(pid); return; }
  if (m.t === "quitter") { j.char = null; diffuserSalle(); majSalle(); return; }
  if (m.t === "ou") { const i = S.part.indexOf(j); if (i >= 0) rendu.ouSuisJe(i, 1.2); return; }
  if (m.t === "equipe") { changerEquipe(j); return; }
  if (m.t === "reglage" && j === chef()) { regler(m.cle, m.v); return; }
  if (m.t === "go" && j === chef()) { suivant(); return; }
}
const dernierInconnu = {};
function inconnu(pid) { // un téléphone que cet écran ne connaît pas (écran rechargé) : on le lui dit, au plus une fois par seconde
  const now = Date.now(); if (now - (dernierInconnu[pid] || 0) < 1000) return; dernierInconnu[pid] = now;
  hub.send(pid, { t: "moi", nouveau: true, phase: S.phase, pris: charsRefuses() }, true);
}
const chef = () => J.find((x) => x.type === "tel" && x.connecte);
const nb = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
function moiDe(j) { // ce que la manette doit savoir ; lit l'état de façon défensive (le jeu évolue en parallèle)
  const i = S.part.indexOf(j), p = S.etat && i >= 0 ? S.etat.joueurs[i] : null, c = p && p.crabe ? p.crabe : null;
  const pouv = {}; if (p && p.pouvoirs && typeof p.pouvoirs === "object") for (const k in p.pouvoirs) if (p.pouvoirs[k]) pouv[k] = p.pouvoirs[k];
  const vit = p ? nb(p.vitesse, null) : null;
  return { t: "moi", numero: j.numero, couleur: j.couleur, forme: j.forme, nom: j.nom, char: j.char, phase: S.phase, enJeu: !!p, vivant: p ? p.vivant : null, chef: chef() === j, score: j.score, pris: charsRefuses(), fin: S.podium ? ($("#podium").hidden ? 1 : 2) : 0,
    crabe: !!c, recharge: c ? Math.max(0, nb(c.recharge, 0)) : 0,
    portee: p ? nb(p.portee, null) : null, bombesMax: p ? nb(p.bombesMax, null) : null, vitesse: vit, vitesseNiv: vit != null ? Math.max(0, Math.round((vit - R.VITESSE_BASE) / R.VITESSE_BONUS)) : null, pouvoirs: pouv,
    mode: REG.mode, equipe: REG.mode === "equipes" ? R.EQUIPES[j.equipe].nom : null, reg: Object.assign({}, REG), retour: !!p && !p.vivant && REG.mode === "couronne", roi: !!(S.etat && S.etat.couronne && i >= 0 && S.etat.couronne.porteur === i), regne: p ? Math.floor(p.regne || 0) : 0 };
}
const lastMoi = {}; // pid -> { sig, fin } : dernier état envoyé, pour ne renvoyer que ce qui change
function envoyerMoi(j) {
  if (j.type !== "tel") return;
  const m = moiDe(j);
  lastMoi[j.pid] = { sig: sigMoi(m), fin: m.recharge > 0 ? Date.now() + m.recharge * 1000 : 0 };
  hub.send(j.pid, m, true);
}
const sigMoi = (m) => JSON.stringify([m.numero, m.phase, m.enJeu, m.vivant, m.chef, m.score, m.crabe, m.recharge > 0, m.portee, m.bombesMax, m.vitesse, m.pouvoirs, m.pris, m.couleur, m.equipe, m.reg, m.retour, m.roi, m.roi ? m.regne : 0, m.fin]);
function diffuserSalle() { J.forEach((j) => { if (j.type === "tel" && j.connecte) envoyerMoi(j); }); }
const buzz = (j, motif) => { if (j && j.type === "tel" && j.connecte) hub.send(j.pid, { t: "buzz", p: motif }, false); };
/* Les bonus, le mode crabe et la jauge de recharge changent pendant la manche sans événement dédié : on compare
   l'état toutes les 250 ms (4 mises à jour par seconde au plus et par joueur, sur le canal fiable). */
setInterval(() => {
  if (!S.etat || S.phase === "salle") return;
  for (const j of S.part) {
    if (j.type !== "tel" || !j.connecte) continue;
    const m = moiDe(j), l = lastMoi[j.pid], fin = m.recharge > 0 ? Date.now() + m.recharge * 1000 : 0;
    if (!l || l.sig !== sigMoi(m) || Math.abs(fin - l.fin) > 400) { lastMoi[j.pid] = { sig: sigMoi(m), fin }; hub.send(j.pid, m, true); }
  }
}, 250);

/* ---- test de latence : carré blanc sur la télé à chaque appui reçu ---- */
function basculerTest(on) {
  testLat = on == null ? !testLat : on;
  hub.sendAll({ t: "test", on: testLat }, true);
  const c = document.getElementById("carreTest"); if (c) c.style.display = "none";
}
function testToucher(pid, m, j) {
  hub.send(pid, { t: "tapack", n: m.n }, false); // accusé immédiat : la manette mesure toucher → télé → manette
  let c = document.getElementById("carreTest");
  if (!c) { c = el("div", { id: "carreTest", style: "position:fixed;top:12px;left:12px;width:22vh;height:22vh;background:#fff;color:#000;z-index:30;display:none;font:900 6vh system-ui;align-items:center;justify-content:center" }); document.body.append(c); }
  const inf = j || J.find((x) => x.pid === pid);
  c.textContent = inf ? inf.numero : "?"; c.style.display = "flex"; c.dataset.vus = +(c.dataset.vus || 0) + 1;
  clearTimeout(c._t); c._t = setTimeout(() => (c.style.display = "none"), 250);
}

/* ================= clavier ================= */
const CLAV = [
  { dirs: { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 3, ArrowRight: 4 }, bombe: "Space", nom: "Clavier ← ↑ → ↓ + Espace" },
  { dirs: { KeyW: 1, KeyS: 2, KeyA: 3, KeyD: 4 }, bombe: "KeyE", nom: "Clavier Z Q S D + E" }
];
const tenues = [[], []];
addEventListener("keydown", (e) => {
  if (e.code === "F3") { e.preventDefault(); $("#f3").hidden = !$("#f3").hidden; return; }
  if ((e.code === "Enter" || e.code === "NumpadEnter") && !e.repeat && (S.phase === "salle" || S.phase === "finManche")) {
    if (S.phase === "salle" && document.activeElement.matches("button, select, a")) return; // un bouton atteint avec Tab garde son rôle
    e.preventDefault(); suivant(); return;
  }
  if (S.phase === "salle" && /^Arrow/.test(e.code) && !/SELECT|INPUT/.test(document.activeElement.tagName)) { // flèches : arène et mode
    const cle = e.code === "ArrowLeft" || e.code === "ArrowRight" ? "lieu" : "mode", l = CHOIX[cle], sens = e.code === "ArrowRight" || e.code === "ArrowDown" ? 1 : -1;
    e.preventDefault(); regler(cle, l[(l.indexOf(REG[cle]) + sens + l.length) % l.length]); return;
  }
  if (e.code === "Escape" && S.phase !== "salle") { retourSalle(); return; }
  CLAV.forEach((c, k) => {
    const j = J.find((x) => x.type === "clavier" && x.k === k); if (!j) return;
    if (c.dirs[e.code]) { e.preventDefault(); if (!tenues[k].includes(c.dirs[e.code])) tenues[k].push(c.dirs[e.code]); }
    if (e.code === c.bombe && !e.repeat) { e.preventDefault(); j.entree.bombes++; }
  });
});
addEventListener("keyup", (e) => CLAV.forEach((c, k) => { if (c.dirs[e.code]) tenues[k] = tenues[k].filter((d) => d !== c.dirs[e.code]); }));

/* un bouton cliqué ne garde pas le clavier : sinon Entrée ou Espace le rejouerait en pleine manche (« + 1 bot »…) */
addEventListener("click", (e) => { if (e.detail && e.target.closest && e.target.closest("button")) document.activeElement.blur(); });

/* ================= salle d'attente ================= */
function ajouter(type, extra) { const j = Object.assign({ type, cle: type + Math.random().toString(36).slice(2, 7), connecte: true }, extra); identite(j); J.push(j); majSalle(); diffuserSalle(); return j; }
function majSalle() {
  if (S.phase !== "salle") { majHud(); return; }
  const sig = JSON.stringify([REG.mode, REG.equipes, J.map((j) => [j.cle, j.char, j.nom, j.couleur, j.numero, j.equipe, j.connecte, j.lien])]);
  if (sig === majSalle.sig) return; majSalle.sig = sig; // redessiner sans raison ferait perdre un clic en cours
  const L = $("#joueurs"); L.innerHTML = "";
  const enEquipes = REG.mode === "equipes"; L.classList.toggle("equipes", enEquipes); L.classList.toggle("serre", J.length > 14);
  if (enEquipes) R.EQUIPES.slice(0, REG.equipes).forEach((q, e) => L.append(el("div", { class: "camp", style: "--c:" + q.couleur }, el("h3", null, el("i", { class: "num forme-" + q.forme }), q.nom), el("div", { class: "membres" }, J.filter((j) => j.equipe === e).map((j) => carte(j, true))))));
  else J.forEach((j) => L.append(carte(j, true)));
  const n = J.filter((j) => j.connecte).length, partis = J.length - n;
  $("#nb").textContent = n + " joueur" + (n > 1 ? "s" : "") + (partis ? " · " + partis + (partis > 1 ? " partis" : " parti") : "");
  $("#go").disabled = n < 1;
}
function carte(j, salleAttente) {
  if (j.char && rendu && rendu.precharger) rendu.precharger(j.char); // modèles 3D préchargés dès la salle d'attente
  const img = j.char ? el("img", { src: AMI[j.char].img }) : el("span", { class: "init" }, j.type === "bot" ? "🤖" : j.type === "clavier" ? "⌨️" : (j.nom || "?")[0]);
  const c = el("div", { class: "carte" + (j.connecte ? "" : " off"), style: "--c:" + j.couleur },
    el("div", { class: "num forme-" + j.forme }, String(j.numero)), img, el("div", { class: "nom" + ((j.nom || "").length > 8 ? " long" : "") }, j.nom || "…"),
    el("div", { class: "stats" }),
    j.type === "tel" ? el("div", { class: "lien" }, j.lien === "direct" ? "⚡" : "📶") : salleAttente && j.type === "bot" && j.char ? el("div", { class: "robot" }, "🤖") : null);
  if (salleAttente && (j.type !== "tel" || !j.connecte)) c.append(el("button", { class: "x", title: "Retirer", onclick: () => { const k = J.indexOf(j); if (k >= 0) J.splice(k, 1); majSalle(); diffuserSalle(); } }, "✕"));
  if (salleAttente && REG.mode === "equipes") { c.classList.add("clic"); c.title = "Changer d'équipe"; c.addEventListener("click", (e) => { if (e.target.tagName !== "BUTTON") changerEquipe(j); }); }
  return c;
}
/* QR code dessiné sur place (commun/qr.js) ; à défaut, par un service en ligne */
function majQR() {
  const u = urlManette(); $("#url").textContent = u.replace(/^https?:\/\//, "");
  try { $("#qr").src = window.VillersQR.image(u, { marge: 2 }); } catch (e) { $("#qr").src = "https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=6&data=" + encodeURIComponent(u); }
}
function majReglages() {
  const M = $("#modes"), A = $("#lieux"); M.innerHTML = A.innerHTML = "";
  for (const m of R.MODES) M.append(el("button", { class: "mode" + (REG.mode === m.id ? " on" : ""), "data-v": m.id, onclick: () => regler("mode", m.id) }, m.icone + " " + m.nom));
  if (REG.mode === "equipes") M.append(el("span", { class: "nbEq" }, CHOIX.equipes.map((n) => el("button", { class: "mode" + (REG.equipes === n ? " on" : ""), onclick: () => regler("equipes", n) }, String(n))), " équipes"));
  for (const id of CHOIX.lieu) { const l = LIEU[id];
    A.append(el("button", { class: "lieu" + (REG.lieu === id ? " on" : ""), "data-v": id, onclick: () => regler("lieu", id), style: l ? `background-image:url(vignettes/${id}.webp)` : null }, el("span", { class: "ic" }, l ? "" : "🔀"), el("span", { class: "nl" }, l ? l.nom : "Au hasard"))); }
  $("#regle").innerHTML = ""; $("#regle").append(el("div", null, MODE().icone + " " + MODE().regle), el("div", null, (LIEU[REG.lieu] ? LIEU[REG.lieu].icone : "🔀") + " " + (LIEU[REG.lieu] ? LIEU[REG.lieu].regle : "Une arène différente à chaque manche.")));
}
function construireSalle() {
  majQR(); document.addEventListener("villers-adresse", majQR); // l'ordinateur a changé de réseau
  $("#code").textContent = salle;
  $("#plusBot").onclick = () => { if (S.phase !== "salle" || J.length >= R.MAX_JOUEURS) return; const c = amiLibre(); ajouter("bot", { char: c ? c.id : null, nom: c ? c.nom : "Bot " + numeroLibre(), mem: null }); };
  $("#plus5").onclick = () => { for (let k = 0; k < 5; k++) $("#plusBot").onclick(); };
  $("#niveau").onchange = (e) => { S.niveauBots = +e.target.value; };
  $("#clav").onclick = () => { const k = [0, 1].find((k) => !J.some((x) => x.type === "clavier" && x.k === k)); if (k == null) return; ajouter("clavier", { k, nom: "Clavier " + (k + 1) }); };
  $("#go").onclick = () => suivant();
  majReglages();
  majSalle();
}

/* ================= manches ================= */
let rendu = null;
function demarrerManche() {
  try { sons.debloquer(); } catch (e) { /* */ }
  if (S.podium) { // partie finie : « suivant » montre le podium, puis ramène à la salle d'attente
    if ($("#podium").hidden) { clearTimeout(S.minuteur); afficherPodium(); } else retourSalle();
    return;
  }
  const part = J.filter((j) => j.connecte || j.type !== "tel").slice(0, R.MAX_JOUEURS);
  if (!part.length) return;
  if (S.mancheDePartie === 0) { J.forEach((j) => { j.score = 0; j.tuesTotal = 0; }); S.victoires = [0, 0, 0, 0]; } // nouvelle partie
  if (REG.mode === "equipes" && part.length > 1 && new Set(part.map((j) => j.equipe)).size < 2) part.forEach((j, i) => { j.equipe = i % REG.equipes; habiller(j); }); // toute une équipe est partie
  S.part = part; S.manche++; S.mancheDePartie++;
  if (REG.lieu !== "alea") S.lieu = REG.lieu; else { const l = LIEUX.filter((x) => x.id !== S.lieu); S.lieu = l[Math.floor(Math.random() * l.length)].id; }
  S.etat = creerPartie(part.map((j) => ({ id: j.cle, equipe: j.equipe })), (Date.now() & 0xffffff) + S.manche, { lieu: S.lieu, mode: REG.mode });
  S.prec = S.etat.joueurs.map((p) => [p.x, p.y]);
  part.forEach((j) => { j.entree = { dir: 0, bombes: 0 }; if (j.type === "bot") j.mem = creerBot(S.niveauBots); });
  tenues[0] = []; tenues[1] = [];
  rendu.nouvelleManche(S.etat, part.map((j) => ({ nom: j.nom, couleur: j.couleur, forme: j.forme, numero: j.numero, char: j.char })));
  S.phase = "jeu"; S.dernierChiffre = null;
  $("#salle").hidden = true; $("#fin").hidden = true; $("#podium").hidden = true; $("#hud").hidden = false;
  construireHud(); diffuserSalle();
  // carton du lieu, pendant le compte à rebours : une phrase pour l'arène, une pour le mode
  const L = LIEU[S.lieu], prive = S.lieu === "eglise" && window.VILLERS_MARIAGE ? window.VILLERS_MARIAGE.phrase() : "", ci = $("#carton"); ci.innerHTML = "";
  ci.append(el("b", { class: "F" }, L.icone + " " + L.nom), el("span", null, L.regle), REG.mode !== "solo" ? el("span", { class: "md" }, MODE().icone + " " + MODE().regle) : "", prive ? el("span", { class: "md" }, prive) : ""); ci.hidden = false;
  clearTimeout(ci._t); ci._t = setTimeout(() => (ci.hidden = true), (R.COMPTE_A_REBOURS + 1.2) * 1000);
  // repérage : chacun voit où il est pendant le compte à rebours
  part.forEach((j, i) => rendu.ouSuisJe(i, R.COMPTE_A_REBOURS));
  try { sons.nouvelleManche(S.manche); } catch (e) { /* */ }
}
function retourSalle() {
  S.phase = "salle"; S.etat = null; S.mancheDePartie = 0; S.podium = false; clearTimeout(S.minuteur); ecranDepuis = performance.now(); majSalle.sig = null;
  $("#carton").hidden = true; $("#hud").hidden = true; $("#fin").hidden = true; $("#podium").hidden = true; $("#salle").hidden = false;
  try { sons.musiqueSalle(); } catch (e) { /* */ } equilibrer(); majReglages(); majSalle(); diffuserSalle();
}

/* fin de manche : points (place + éliminations, voir pointsManche dans sim.js), puis podium après la dernière manche */
function finManche(gagnant) {
  const s = S.etat, pts = pointsManche(s);
  s.joueurs.forEach((p, i) => { const j = S.part[i]; j.score += pts[i]; j.tuesTotal += p.tues; j.gain = pts[i]; });
  S.phase = "finManche"; S.finT = 0; ecranDepuis = performance.now();
  S.podium = S.mancheDePartie >= R.MANCHES_PAR_PARTIE;
  const g = gagnant >= 0 ? S.part[gagnant] : null;
  // mise en page : vainqueur (et son gros plan 3D à gauche), podium du classement de la partie, puis tous les autres
  const eq = s.equipeGagnante; if (eq != null) S.victoires[eq]++;
  $("#finTitre").textContent = eq != null ? R.EQUIPES[eq].nom + " gagnent la manche !" : g ? g.nom + (REG.mode === "couronne" ? " règne sur la manche !" : " gagne la manche !") : "Manche nulle !";
  $("#finEquipes").innerHTML = ""; if (REG.mode === "equipes") $("#finEquipes").append(...pucesEquipes());
  $("#finPhoto").innerHTML = ""; if (g) $("#finPhoto").append(el("div", { class: "couronne" }, "👑"), carte(g));
  $("#finManche").textContent = `Manche ${S.mancheDePartie}/${R.MANCHES_PAR_PARTIE}`;
  const tri = scoresPartie();
  const portraitDe = (j) => (j.char ? el("img", { src: AMI[j.char].img }) : el("span", { class: "init" }, (j.nom || "?")[0]));
  const gain = (j) => (S.part.includes(j) && j.gain > 0 ? el("i", null, "+" + j.gain) : null);
  const po = $("#finPodium"); po.innerHTML = "";
  [1, 0, 2].forEach((r) => { const j = tri[r]; if (!j) return;
    po.append(el("div", { class: "fm m" + (r + 1), style: "--c:" + j.couleur }, el("div", { class: "pp" }, portraitDe(j), el("div", { class: "num forme-" + j.forme }, String(j.numero))),
      el("div", { class: "pn" }, j.nom), el("div", { class: "pts" }, j.score + " pts ", gain(j)), el("div", { class: "socle F" }, String(r + 1)))); });
  const cl = $("#classement"); cl.innerHTML = ""; cl.classList.toggle("serre", tri.length > 15); $("#fin").classList.toggle("plein", tri.length > 22);
  tri.slice(3).forEach((j, k) => cl.append(el("div", { class: "ligne", style: "--c:" + j.couleur }, el("b", null, (k + 4) + "."), portraitDe(j), el("span", null, j.nom), el("b", null, j.score + " pts"), gain(j))));
  setTimeout(() => { if (S.phase === "finManche") $("#fin").hidden = false; }, 1200);
  if (S.podium) S.minuteur = setTimeout(() => { if (S.phase === "finManche" && S.podium) afficherPodium(); }, 5000);
  SFX("finish"); diffuserSalle();
}

/* équipes de la partie : manches gagnées, puis total des points */
function classementEquipesPartie() { return R.EQUIPES.slice(0, REG.equipes).map((q, e) => ({ q, v: S.victoires[e], p: J.filter((j) => j.equipe === e).reduce((a, j) => a + j.score, 0) })).sort((a, b) => b.v - a.v || b.p - a.p); }
const pucesEquipes = () => classementEquipesPartie().map(({ q, v, p }) => el("div", { class: "pEq", style: "--c:" + q.couleur }, el("i", { class: "num forme-" + q.forme }), el("b", null, q.nom), el("span", null, v + (v > 1 ? " manches" : " manche") + " · " + p + " pts")));
/* classement de la partie : points, puis éliminations */
const scoresPartie = () => [...J].sort((a, b) => b.score - a.score || b.tuesTotal - a.tuesTotal);

/* podium final de la partie, puis retour automatique à la salle d'attente */
function afficherPodium() {
  const tri = scoresPartie(), premiers = tri.filter((j) => j.score === tri[0].score && j.tuesTotal === tri[0].tuesTotal);
  ecranDepuis = performance.now();
  $("#fin").hidden = true; $("#podium").hidden = false; $("#podium").classList.toggle("nombreux", tri.length > 9); const ce = REG.mode === "equipes" ? classementEquipesPartie() : null;
  $("#podiumTitre").textContent = !ce ? (!tri[0] ? "Fin de la partie !" : premiers.length === 1 ? tri[0].nom + " remporte la partie !" : premiers.length === 2 ? premiers[0].nom + " et " + premiers[1].nom + " à égalité !" : "Égalité à " + premiers.length + " en tête !") : ce[1] && ce[0].v === ce[1].v && ce[0].p === ce[1].p ? "Égalité parfaite !" : ce[0].q.nom + " remportent la partie !";
  $("#podiumEquipes").innerHTML = ""; if (ce) $("#podiumEquipes").append(...pucesEquipes());
  const m = $("#podiumMarches"); m.innerHTML = "";
  tri.slice(0, 3).forEach((j, k) => m.append(el("div", { class: "marche marche" + (k + 1), style: "order:" + [2, 1, 3][k] },el("div", { class: "rang F" }, ["1er", "2e", "3e"][k]), carte(j), el("div", { class: "pts F" }, j.score + " pts"))));
  const l = $("#podiumListe"); l.innerHTML = ""; l.style.setProperty("--n", tri.length > 23 ? 4 : tri.length > 11 ? 3 : 2); l.classList.toggle("serre", tri.length > 23); // tout le monde est cité, même à 32
  tri.slice(3).forEach((j, k) => l.append(el("div", { class: "ligne", style: "--c:" + j.couleur }, el("b", null, (k + 4) + "."), el("span", null, j.nom), el("b", null, j.score + " pts"))));
  S.minuteur = setTimeout(() => { if (S.podium) retourSalle(); }, R.DUREE_PODIUM * 1000);
  SFX("cheer"); diffuserSalle();
}

/* ================= interface en jeu ================= */
/* deux colonnes de portraits qui tiennent jusqu'à 32 joueurs : grandes cartes jusqu'à 12, lignes compactes au-delà */
function construireHud() {
  const rangEq = S.part.slice().sort((a, b) => a.equipe - b.equipe);
  const g = $("#colG"), d = $("#colD"); g.innerHTML = ""; d.innerHTML = "";
  // bandes en haut : une rangée jusqu'à 5 joueurs par côté (10 en tout), sinon deux rangées
  const enEq = REG.mode === "equipes", cote = (j, i) => (!enEq ? i % 2 : REG.equipes === 2 ? j.equipe : +(rangEq.indexOf(j) >= S.part.length / 2)); // en équipes : regroupées, une ou deux de chaque côté
  const nd = S.part.filter((j, i) => cote(j, i)).length, parCote = Math.max(1, nd, S.part.length - nd), rangees = parCote <= 5 ? 1 : 2, parRang = Math.max(3, Math.ceil(parCote / rangees));
  [g, d].forEach((c) => { c.classList.toggle("deux-rangs", rangees === 2); c.style.setProperty("--par-rang", parRang); });
  S.part.map((j, i) => [j, i]).sort((a, b) => (enEq ? a[0].equipe - b[0].equipe : 0) || a[1] - b[1]).forEach(([j, i]) => (cote(j, i) ? d : g).append(Object.assign(carte(j), { id: "hud" + i })));
  $("#camps").hidden = REG.mode === "solo"; $("#camps").innerHTML = ""; majHud();
  recadrer();
}
/* l'arène occupe tout l'espace que l'interface laisse libre : sous les bandes de cartes et le chrono, au-dessus de la ligne d'infos */
function recadrer() {
  if (!rendu || !rendu.cadrage) return;
  const W = innerWidth, H = innerHeight, bord = (sel, f) => { let v = 0; document.querySelectorAll(sel).forEach((e) => { const r = e.getBoundingClientRect(); if (r.height) v = Math.max(v, f(r)); }); return v; };
  rendu.cadrage({ g: 0, d: 0, h: bord("#colG .carte, #colD .carte, #chrono, #camps", (r) => r.bottom) + 4, b: bord("#fil", (r) => H - r.top) });
}
addEventListener("resize", () => { if (S.etat) recadrer(); });
let hudT = 0;
function majHud() {
  if (!S.etat) return;
  S.etat.joueurs.forEach((p, i) => {
    const c = document.getElementById("hud" + i); if (!c) return;
    c.classList.toggle("mort", !p.vivant); c.classList.toggle("crabe", !p.vivant && !!p.crabe);
    c.dataset.tues = p.tues ? "💥" + p.tues : "";
    const st = c.querySelector(".stats"); if (st) { const txt = S.etat.couronne ? `👑 ${Math.floor(p.regne)} s${p.vivant ? "" : "  💤"}` : p.vivant ? `🔥${p.portee} 💣${p.bombesMax} ⚡${Math.round((p.vitesse - R.VITESSE_BASE) / R.VITESSE_BONUS)}` : p.crabe ? "🦀" : ""; if (st.textContent !== txt) st.textContent = txt; }
  });
  const s = S.etat, C = $("#camps");
  if (s.couronne) { const roi = s.couronne.porteur; s.joueurs.forEach((p, i) => { const c = document.getElementById("hud" + i); if (c) { c.classList.toggle("roi", i === roi); c.style.setProperty("--regne", Math.min(100, 100 * p.regne / R.COURONNE_CIBLE) + "%"); } });
    const txt = roi >= 0 ? `👑 ${S.part[roi].nom} ${Math.min(R.COURONNE_CIBLE, Math.floor(s.joueurs[roi].regne))}/${R.COURONNE_CIBLE}` : "👑 à prendre !"; if (C.textContent !== txt) C.textContent = txt; }
  else if (s.mode === "equipes") { const t = R.EQUIPES.slice(0, REG.equipes).map((_, e) => s.joueurs.filter((p) => p.vivant && p.equipe === e).length), sig = t.join(); if (C.dataset.sig !== sig || !C.firstChild) { C.dataset.sig = sig; C.innerHTML = ""; t.forEach((n, e) => C.append(el("span", { class: "vie", style: "--c:" + R.EQUIPES[e].couleur }, el("i", { class: "num forme-" + R.EQUIPES[e].forme }), String(n)))); } }
  const ch = s.phase === "decompte" ? "" : Math.max(0, Math.ceil(s.chrono));
  $("#chrono").textContent = ch === "" ? "" : Math.floor(ch / 60) + ":" + String(ch % 60).padStart(2, "0");
  $("#chrono").classList.toggle("urgent", ch !== "" && ch <= 30);
}
/* bandeau d'information : les noms des joueurs deviennent des puces portrait + nom à leur couleur ("X a soufflé Y") */
function bandeau(...morceaux) { // textes et joueurs, dans l'ordre
  const b = el("div", { class: "info" }, ...morceaux.map((m) => (typeof m === "string" ? m :
    el("span", { class: "puce", style: "--c:" + m.couleur }, m.char ? el("img", { src: AMI[m.char].img }) : el("span", { class: "init" }, String(m.numero)), m.nom))));
  $("#fil").prepend(b); setTimeout(() => b.remove(), 3800); while ($("#fil").children.length > 3) $("#fil").lastChild.remove(); return b;
}
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function majF3() {
  const P = $("#f3"); if (P.hidden) return;
  if (!P._init) { P._init = true; P.addEventListener("click", (e) => { if (e.target.id === "f3test") basculerTest(); }); }
  const ms = (v) => (v != null ? Math.round(v) + " ms" : "…");
  const lignes = J.filter((j) => j.type === "tel").map((j) => { const inf = hub.info(j.pid) || {}; const st = j.stats || { recus: 0, perdus: 0 };
    const relais = inf.lien === "relais" || !inf.lien;
    return `<tr${j.connecte ? "" : ' style="opacity:.5"'}><td>${j.numero}</td><td>${esc(j.nom)}</td><td style="color:${relais ? "#ff8a80" : "#8affb0"}">${inf.lien === "direct" ? "⚡ direct" : j.connecte ? "📶 RELAIS" : "absent"}</td><td>${esc(inf.cand || "")}</td><td>${ms(inf.med)}</td><td>${ms(inf.p95)}</td><td>${inf.n ? (100 * inf.perte).toFixed(0) + " %" : ""}</td><td>${st.recus ? (100 * st.perdus / (st.recus + st.perdus)).toFixed(1) + " %" : ""}</td></tr>`; });
  P.innerHTML = `<b>Latence (F3)</b> <button id="f3test" style="font:inherit;padding:2px 10px">Test toucher → télé : ${testLat ? "ACTIF" : "inactif"} (T)</button><table><tr><th>#</th><th>Joueur</th><th>Lien</th><th>Chemin</th><th>A/R médian</th><th>A/R p95</th><th>Ping perdus</th><th>Entrées perdues</th></tr>${lignes.join("")}</table><div>Image : ${fps.toFixed(0)} i/s · pas de simulation : ${simMs.toFixed(2)} ms · A/R = aller-retour manette ↔ télé sur les 30 dernières mesures</div>`;
}
addEventListener("keydown", (e) => { if (e.code === "KeyT" && !$("#f3").hidden) basculerTest(); });
if (testLat) setTimeout(() => ($("#f3").hidden = false), 0);

/* ================= événements de la simulation ================= */
function traiter(evts) {
  rendu.evenements(evts);
  try { sons.evenements(evts, { W: S.etat.W, etat: S.etat }); } catch (e) { /* un son raté ne doit jamais arrêter le jeu */ }
  for (const e of evts) {
    const j = (k) => S.part[k];
    if (e.type === "partez") diffuserSalle();
    else if (e.type === "pose") buzz(j(e.par), 15);
    else if (e.type === "bonus") buzz(j(e.qui), [20, 40, 20]);
    else if (e.type === "bouclier") { buzz(j(e.qui), [60, 40, 60]); bandeau("🛡️ ", j(e.qui), " est sauvé par son bouclier"); }
    else if (e.type === "couronne") { buzz(j(e.qui), [40, 40, 80]); if (e.vole != null) buzz(j(e.vole), [120, 40, 60]); if (S.infoCour) S.infoCour.remove(); S.infoCour = bandeau("👑 ", j(e.qui), ...(e.vole != null ? [" vole la couronne à ", j(e.vole)] : [" prend la couronne"])); majHud(); }
    else if (e.type === "teleporte") buzz(j(e.qui), 25);
    else if (e.type === "retour") { buzz(j(e.qui), [30, 30, 30]); envoyerMoi(j(e.qui)); }
    else if (e.type === "mort") {
      buzz(j(e.qui), [80, 60, 200]);
      const v = j(e.qui), t = e.par >= 0 ? j(e.par) : null;
      bandeau(...(t && t !== v ? ["💥 ", t, " a soufflé ", v] : e.chute ? ["🪨 ", v, " s'est fait écraser"] : ["💥 ", v, " s'est fait sauter"]));
      envoyerMoi(v);
    }
    else if (e.type === "fin") finManche(e.gagnant);
  }
}

/* ================= boucle : simulation à 60 Hz, affichage interpolé ================= */
let acc = 0, dernier = performance.now(), fps = 60, simMs = 0, f3T = 0;
/* arrivées et départs pendant une manche : un téléphone qui rejoint entre dans l'arène (ou en crabe, voir
   ajouterJoueur) ; une manette déconnectée endort son personnage (p.absent), qui devient crabe au bout de 10 s */
function synchroniserJoueurs() {
  const s = S.etat;
  if (!s || S.phase !== "jeu" || s.phase === "fin") return;
  S.part.forEach((j, i) => { if (s.joueurs[i]) s.joueurs[i].absent = j.type === "tel" && !j.connecte; });
  for (const j of J) if (!S.part.includes(j) && j.connecte && S.part.length < R.MAX_JOUEURS) arriveeEnManche(j);
}
function arriveeEnManche(j) {
  const evts = ajouterJoueur(S.etat, { id: j.cle, equipe: j.equipe });
  S.part.push(j);
  j.entree = { dir: 0, bombes: 0 }; if (j.type === "bot") j.mem = creerBot(S.niveauBots);
  const infos = S.part.map((x) => ({ nom: x.nom, couleur: x.couleur, forme: x.forme, numero: x.numero, char: x.char }));
  if (rendu.ajouterJoueur) rendu.ajouterJoueur(S.part.length - 1, infos[infos.length - 1]);
  else rendu.nouvelleManche(S.etat, infos); // le rendu de base n'a pas d'ajout : on reconstruit la scène
  construireHud(); envoyerMoi(j); traiter(evts);
}

function entrees() {
  synchroniserJoueurs();
  const e = {};
  S.part.forEach((j, i) => {
    if (j.type === "bot") e[j.cle] = penserBot(S.etat, S.etat.joueurs[i], j.mem);
    else if (j.type === "clavier") { const t = tenues[j.k]; e[j.cle] = { dir: t.length ? t[t.length - 1] : 0, bombes: j.entree.bombes }; j.entree.bombes = 0; }
    else { e[j.cle] = { dir: j.connecte ? j.entree.dir : 0, bombes: j.entree.bombes }; j.entree.bombes = 0; }
  });
  return e;
}
function boucle(now) {
  const dt = Math.min(0.1, (now - dernier) / 1000); dernier = now; fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  if (S.etat && (S.phase === "jeu" || S.phase === "finManche")) {
    if (!(rendu.gel && rendu.gel(dt))) acc += dt; // arrêt sur image (effets.js) : la simulation est gelée, pas l'affichage
    while (acc >= R.TICK) {
      const t0 = performance.now();
      S.prec = S.etat.joueurs.map((p) => [p.x, p.y]);
      traiter(step(S.etat, entrees()));
      simMs += (performance.now() - t0 - simMs) * 0.05;
      acc -= R.TICK;
      if (S.etat.phase === "decompte") { const c = Math.ceil(S.etat.chrono); if (c !== S.dernierChiffre) { S.dernierChiffre = c; $("#decompte").textContent = c; $("#decompte").hidden = false; SFX("count"); } }
      else if (S.dernierChiffre != null && S.dernierChiffre !== "go") { S.dernierChiffre = "go"; $("#decompte").textContent = "BOUM !"; setTimeout(() => ($("#decompte").hidden = true), 700); }
    }
    rendu.dessiner(S.etat, S.prec, acc / R.TICK, dt);
    if ((hudT += dt) > 0.2) { hudT = 0; majHud(); }
  }
  if ((f3T += dt) > 0.5) { f3T = 0; majF3(); }
  requestAnimationFrame(boucle);
}

/* ================= démarrage ================= */
rendu = creerRendu($("#gl"));
construireSalle();
try { sons.demarrer(); sons.musiqueSalle(); } catch (e) { /* */ } // écoute le premier geste ; la musique de salle démarre dès que le son est débloqué
setInterval(() => { if (S.phase === "salle") majSalle(); }, 1000);
requestAnimationFrame(boucle);
/* mode démo / test : index.html?demo=12 lance directement une manche avec 12 bots (?niveau=0..2, ?lieu=digue, ?mode=equipes, ?equipes=3) */
const Q = new URLSearchParams(location.search);
for (const k in CHOIX) if (Q.has(k)) { const v = k === "equipes" ? +Q.get(k) : Q.get(k); if (CHOIX[k].includes(v)) REG[k] = v; }
equilibrer(); majReglages(); majSalle();
if (Q.has("demo")) {
  S.niveauBots = +(Q.get("niveau") ?? 1);
  for (let k = 0; k < Math.min(R.MAX_JOUEURS, +Q.get("demo") || 8); k++) $("#plusBot").onclick();
  setTimeout(demarrerManche, 300);
}
window.VB = { S, J, R, REG, regler, sons, demarrer: () => demarrerManche() }; // accès console pour le débogage
