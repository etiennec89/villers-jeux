/* Kit TÉLÉ des jeux de Villers : salle d'attente, joueurs, reconnexion, bots, clavier, sons, podium.
   Le contrat (API de base) est dans ARCHITECTURE.md ; exemple complet : commun/kit/demo.html.

   La page charge avant, en scripts classiques : ../kart/config.js, ../kart/vendor/supabase.js, ../commun/net2.js,
   ../commun/salon.js, ../commun/menu.js (data-jeu="<jeu>"), puis son module, qui fait :

   const salle = creerSalle({ jeu, titre, accroche, min, max, bots, options, sur: { lancer, message, entree, arrivee, depart, retour } });

   Précisions sur le contrat
   - options : { id, nom, valeurs: [5, 10] ou [{ v: 5, nom: "Court" }], defaut } ; true / false s'affichent « Oui » / « Non ».
     plusieurs: true → plusieurs valeurs à la fois : l'option vaut un tableau, dans l'ordre où elles ont été touchées (vide au départ).
     si: (options) => booléen → le réglage n'apparaît que dans ce cas (exemple : plage/jeu.js, « Au choix »).
     sur.lancer reçoit { [id]: valeur } (aussi dans salle.options).
   - sur.lancer remet score à 0 et d à {} avant l'appel. « Rejouer » appelle sur.retour() puis sur.lancer().
   - e = { x, y, a, b, ta, tb } : x de -1 (gauche) à 1 (droite), y de -1 (haut) à 1 (BAS, comme z dans la ville) ;
     a, b = nombre d'appuis nouveaux ; ta, tb = bouton tenu en ce moment. Un joueur qui perd le réseau lâche tout.
   - un joueur envoyé dans une vue ou un message ne transporte que sa fiche publique (jamais « d » ni l'image).

   Compléments (facultatifs)
   - creerSalle({ enCours: true })  : un téléphone qui arrive en pleine partie joue tout de suite (sur.arrivee(j)).
   - creerSalle({ manette: "x.html" }) : autre page de manette que manette.html.
   - salle.options, salle.code, salle.joueur(cle), salle.fiches(liste) → [{ cle, nom, char, couleur, numero, score }]
   - salle.son(nom, demiTons)  : clic arrivee depart lancer tic tac temps bien rate point surprise tambour vague podium
   - salle.minuteur(secondes, { fin(), tic(resteEntier), zone }) → { fin, reste(), arreter() } : cercle en haut à droite (ou dans
     zone). Mettre fin: m.fin dans une vue affiche le même compte à rebours sur le téléphone.
   - salle.annonce(texte) : bandeau court en haut de la télé.
   - salle.memoriser(objet) pendant la partie + sur.reprendre(joueurs, options, objet) : si la télé est rechargée, la salle
     d'attente propose de reprendre. Sans sur.reprendre, les joueurs gardent leur place et on relance une partie.
   Un robot porte le prénom d'un ami encore libre (type "bot", insigne robot sur sa carte) et le rend si le vrai arrive. C'est au jeu de le
   faire jouer : le kit n'appelle ni message ni entree pour lui. Les joueurs « clavier » passent par sur.entree comme un stick.
   Touches : Entrée = lancer / rejouer, Échap = arrêter la partie (avec confirmation) ou quitter le podium, F3 = état des liaisons. */
import "./qr.js"; import "./mariage.js";
import { AMIS, AMI, couleurInvite, encre } from "./amis.js";
import { el, portrait, pluriel, rangTexte, preparerPage } from "./kit/base.js";
import { sons } from "./kit/sons.js";
export { AMIS, AMI, encre, el, portrait, pluriel, sons };

const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CLAVIERS = [ // codes physiques : ZQSD sur un clavier français
  { nom: "Clavier flèches", dirs: { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, a: ["Space"], b: ["ShiftRight", "ControlRight"], aide: "flèches, Espace, Maj droite" },
  { nom: "Clavier ZQSD", dirs: { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, a: ["KeyE"], b: ["KeyR"], aide: "Z Q S D, E, R" }
];
const ABSENT_SALLE = 90000;        // un téléphone parti depuis ce délai (ms) libère sa place dans la salle d'attente
const GARDE = 3 * 3600 * 1000;     // au-delà, une salle mémorisée est oubliée
const borne = (v) => (typeof v === "number" && isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
const stockage = { lire: (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, ecrire: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* plein ou interdit */ } } };

export function creerSalle(opt) {
  const { jeu, titre, accroche = "", min = 1, max = 20, bots = false, enCours = false } = opt, sur = opt.sur || {};
  preparerPage("v-tele");
  const code = (window.VillersSalon && window.VillersSalon.code()) || Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join("");
  const balade = !!(window.VillersSalon && window.VillersSalon.retour && window.VillersSalon.retour() === "villers" && jeu !== "villers"), rentrer = () => { if (balade) window.VillersSalon.rentrer(); else location.href = accueil; };   // jeu ouvert depuis la balade : on y retourne
  const accueil = new URL("../", import.meta.url).href, CLE = "villers_partie_" + jeu + "_" + code;
  const ecran = Math.random().toString(36).slice(2, 10); // identifie ce chargement de la télé : les téléphones savent qu'elle a redémarré
  const J = [];                       // tous les joueurs de la salle
  let actifs = [], phase = "salle", resultat = null, reprise = null, sauvegarde = null, dernierChef = null;
  const prive = new Map();            // cle → ce qui ne regarde que le kit (vue, numéros de messages, stick, absence)
  const liaisons = new Map();         // pid → suite des messages fiables reçus (existe même avant que le joueur soit inscrit)
  const P = (j) => { let p = prive.get(j.cle); if (!p) prive.set(j.cle, p = { vue: null, vueTxt: "null", rev: 0, revVue: -1, envoyeA: 0, sig: "", q: null, a: 0, b: 0, parti: 0 }); return p; };

  /* un appel du jeu qui plante ne doit pas bloquer la salle : l'erreur va dans la console, la soirée continue */
  const appeler = (nom, ...args) => { if (typeof sur[nom] !== "function") return undefined; try { return sur[nom](...args); } catch (e) { console.error("[" + jeu + "] sur." + nom + " :", e); return undefined; } };

  /* ================= options ================= */
  const nomValeur = (v) => (v === true ? "Oui" : v === false ? "Non" : String(v));
  const OPTIONS = (opt.options || []).map((o) => ({ id: o.id, nom: o.nom, defaut: o.defaut, plusieurs: !!o.plusieurs, si: o.si, valeurs: o.valeurs.map((v) => (v && typeof v === "object" ? { v: v.v, nom: v.nom || nomValeur(v.v) } : { v, nom: nomValeur(v) })) }));
  const options = Object.fromEntries(OPTIONS.map((o) => [o.id, o.plusieurs ? (o.defaut || []).slice() : o.defaut !== undefined ? o.defaut : o.valeurs[0].v]));
  const reglables = () => OPTIONS.filter((o) => !o.si || o.si(options)), rang = (o, v) => (o.plusieurs ? options[o.id].indexOf(v.v) + 1 : 0); // rang : 1 pour la première touchée
  function regler(id, i) { const o = OPTIONS.find((x) => x.id === id); if (phase !== "salle" || !o || !o.valeurs[i]) return; const v = o.valeurs[i].v; options[id] = !o.plusieurs ? v : options[id].includes(v) ? options[id].filter((x) => x !== v) : [...options[id], v]; sons.jouer("clic", i); dessinerReglages(); sauver(); toutPousser(); }

  /* ================= joueurs ================= */
  const fiche = (j) => ({ cle: j.cle, type: j.type, char: j.char, nom: j.nom, couleur: j.couleur, numero: j.numero, score: j.score });
  function creerJoueur(cle, type, char, nom, numero) {
    if (!numero) { numero = 1; while (J.some((x) => x.numero === numero)) numero++; }
    const j = { cle, type, char: null, nom: "", img: null, couleur: "", numero, connecte: true, score: 0, d: {} };
    Object.defineProperty(j, "toJSON", { value: () => fiche(j) }); // ne laisse jamais partir « d » (secrets) vers un téléphone
    identifier(j, char, nom); J.push(j); return j;
  }
  function identifier(j, char, nom) {
    const a = AMI[char];
    j.char = a ? a.id : null; j.img = a ? a.img : null; j.couleur = a ? a.couleur : couleurInvite(j.numero - 1);
    j.nom = a ? a.nom : String(nom || "Invité").replace(/\s+/g, " ").trim().slice(0, 14) || "Invité";
  }
  const pris = () => J.filter((j) => j.char && j.type !== "bot").map((j) => j.char);
  const libres = () => AMIS.filter((a) => !J.some((j) => j.char === a.id));
  const chef = () => J.find((j) => j.type === "tel" && j.connecte) || null;
  const presents = () => J.filter((j) => j.connecte);
  const joueur = (x) => (x && typeof x === "object" ? x : J.find((j) => j.cle === x) || null);
  function retirer(j) { const i = J.indexOf(j); if (i < 0) return; J.splice(i, 1); prive.delete(j.cle); actifs = actifs.filter((x) => x !== j); majSalle(); sauver(); toutPousser(); }
  function ajouterBot() {
    if (J.length >= max) return annonce("La salle est pleine : " + pluriel(max, "joueur") + " au plus");
    const l = libres(), a = l[Math.floor(Math.random() * l.length)]; let n = 1; while (J.some((j) => j.nom === "Robot " + n)) n++;
    creerJoueur("bot" + Math.random().toString(36).slice(2, 8), "bot", a && a.id, "Robot " + n); sons.jouer("clic"); majSalle(); sauver(); toutPousser();
  }
  function ajouterClavier() {
    const k = CLAVIERS.findIndex((c, i) => !J.some((j) => j.cle === "clavier" + i)); if (k < 0 || J.length >= max) return;
    creerJoueur("clavier" + k, "clavier", null, CLAVIERS[k].nom.replace("Clavier ", "")); sons.jouer("arrivee"); annonce(CLAVIERS[k].nom + " : " + CLAVIERS[k].aide); majSalle(); sauver(); toutPousser();
  }

  /* ================= mémoire de la télé (page rechargée, ou retour depuis un autre jeu) ================= */
  let sauverT = null;
  function sauverVite() { clearTimeout(sauverT); sauverT = null; stockage.ecrire(CLE, { t: Date.now(), joueurs: J.map((j) => ({ cle: j.cle, type: j.type, char: j.char, nom: j.nom, numero: j.numero, score: j.score })), options, phase: reprise ? "jeu" : phase, actifs: reprise ? reprise.cles : actifs.map((j) => j.cle), sauvegarde: reprise ? reprise.objet : sauvegarde }); /* une reprise proposée mais pas encore acceptée survit à un nouveau rechargement */ }
  function sauver() { if (!sauverT) sauverT = setTimeout(sauverVite, 200); }
  function restaurer() {
    const s = stockage.lire(CLE); if (!s || Date.now() - s.t > GARDE) return;
    for (const o of OPTIONS) { const x = s.options && s.options[o.id]; if (o.plusieurs) { if (Array.isArray(x)) options[o.id] = [...new Set(x)].filter((y) => o.valeurs.some((v) => v.v === y)); } else if (s.options && o.valeurs.some((v) => v.v === x)) options[o.id] = x; }
    for (const x of s.joueurs || []) {
      if (x.type !== "tel" && !bots) continue;
      const j = creerJoueur(x.cle, x.type, x.char, x.nom, x.numero); j.score = x.score || 0;
      if (j.type === "tel") { j.connecte = false; P(j).parti = Date.now(); }
    }
    if (s.phase !== "jeu") return;
    if (sur.reprendre && s.sauvegarde != null) reprise = { cles: s.actifs || [], objet: s.sauvegarde };
    else setTimeout(() => annonce("La télé a redémarré : chacun retrouve sa place, il suffit de relancer.", 7000), 600);
  }
  addEventListener("pagehide", sauverVite);

  /* ================= vues et état envoyés aux téléphones ================= */
  const ATTENTE = { type: "attente", titre: "Regarde la télé", icone: "📺" };
  function vueDe(j) {
    const p = P(j);
    if (phase === "salle") return null; // le téléphone dessine lui-même la salle d'attente
    if (!actifs.includes(j)) return { type: "attente", titre: "La partie est en cours", texte: "Installe-toi : tu joues à la prochaine !", icone: "⛱️" };
    if (phase === "resultats" && !p.vue) { const l = resultat.lignes.find((x) => x.j === j); return { type: "resultat", titre: resultat.titre, rang: l ? l.rang : null, sur: resultat.lignes.length, points: l ? l.points : null, texte: l ? l.note : null }; }
    return p.vue || ATTENTE;
  }
  function etat(j) {
    const c = chef();
    return { t: "etat", e: ecran, titre, phase, moi: Object.assign(fiche(j), { chef: c === j, actif: actifs.includes(j) }), pris: pris().filter((x) => x !== j.char),
      salle: phase === "jeu" ? null : { reprise: !!reprise, nb: presents().length, min, max, chef: c ? c.nom : null, options: reglables().map((o) => ({ id: o.id, nom: o.nom, valeurs: o.valeurs.map((v) => v.nom), rangs: o.plusieurs ? o.valeurs.map((v) => rang(o, v)) : undefined, i: o.valeurs.findIndex((v) => v.v === options[o.id]) })) },
      vue: vueDe(j) };
  }
  /* Chaque état porte un numéro que le téléphone confirme : tant qu'il ne l'a pas fait, on renvoie. Les changements d'un même
     tour de boucle (vue, score, chef…) partent en un seul message. */
  const aPousser = new Set(); let pousserT = false;
  function pousser(j) { if (j.type !== "tel") return; aPousser.add(j); if (!pousserT) { pousserT = true; queueMicrotask(() => { pousserT = false; const l = [...aPousser]; aPousser.clear(); l.forEach((x) => envoyerEtat(x)); }); } }
  function envoyerEtat(j, force) {
    if (j.type !== "tel" || !j.connecte || !J.includes(j)) return;
    const p = P(j), m = etat(j), sig = JSON.stringify(m), now = Date.now();
    if (sig !== p.sig) { p.sig = sig; p.rev++; } else if (!force && (p.revVue === p.rev || now - p.envoyeA < 900)) return;
    p.envoyeA = now; m.rev = p.rev; m.h = now; hub.send(j.cle, m, true);
  }
  const toutPousser = () => { J.forEach(pousser); };
  function vue(j, v) {
    j = joueur(j); if (!j) return;
    const p = P(j), txt = JSON.stringify(v == null ? null : v); if (txt === p.vueTxt) return;
    p.vueTxt = txt; p.vue = JSON.parse(txt); pousser(j); // copie figée : modifier l'objet ensuite n'a pas d'effet surprise
  }
  const vueTous = (v) => actifs.forEach((j) => vue(j, typeof v === "function" ? v(j) : v));
  const envoyer = (j, m) => { j = joueur(j); if (j && j.type === "tel") hub.send(j.cle, { t: "jeu", m }, true); };
  const vibrer = (j, motif) => { j = joueur(j); if (j && j.type === "tel" && j.connecte) hub.send(j.cle, { t: "buzz", p: motif == null ? 40 : motif }, false); };

  /* ================= réseau ================= */
  const hub = window.Net2Hub(code, {
    onStatus: (st) => { statut = st; majInfo(); },
    onJoin: (pid, nouvelle) => {
      const j = joueur(pid); if (!j) return inconnu(pid, true);
      const p = P(j); if (nouvelle) p.q = null; // les compteurs d'une page rechargée repartent de zéro
      revenir(j); envoyerEtat(j, true);
    },
    onLeave: (pid) => { const j = joueur(pid); if (j) partir(j); },
    onMsg: recevoir
  }, { prefix: "villers-" + jeu + "-" });
  const vus = {};
  function inconnu(pid, force) { const now = Date.now(); if (!force && now - (vus[pid] || 0) < 1000) return; vus[pid] = now; hub.send(pid, { t: "inconnu", e: ecran, titre, phase, pris: pris() }, true); }
  function revenir(j) {
    if (j.connecte) return; j.connecte = true; P(j).parti = 0;
    if (phase === "jeu" && actifs.includes(j)) appeler("arrivee", j);
    apresChangement();
  }
  function partir(j) {
    if (!j.connecte) return; const p = P(j);
    if (phase === "jeu" && actifs.includes(j) && p.q != null) appeler("entree", j, { x: 0, y: 0, a: 0, b: 0, ta: false, tb: false }); // il lâche tout
    j.connecte = false; p.parti = Date.now(); p.q = null; p.revVue = -1;
    if (phase === "jeu" && actifs.includes(j)) appeler("depart", j);
    apresChangement();
  }
  function apresChangement() { majSalle(); sauver(); const c = chef(); if (c !== dernierChef || phase !== "jeu") toutPousser(); dernierChef = c; }

  function recevoir(pid, m) {
    if (!m || typeof m !== "object") return;
    const j = joueur(pid);
    if (m.t === "in") { if (j) stick(j, m); else inconnu(pid); return; }
    if (m.t === "vu") { if (j && m.e === ecran) P(j).revVue = m.rev; return; }
    if (m.t !== "f") return;
    /* messages fiables numérotés : livrés une seule fois et dans l'ordre, même si la liaison a changé en route */
    let l = liaisons.get(pid); if (!l || l.s !== m.s) liaisons.set(pid, l = { s: m.s, n: (m.b | 0) - 1 });
    const suivant = m.n === l.n + 1; if (suivant) l.n = m.n;
    hub.send(pid, { t: "recu", s: l.s, n: l.n }, true);
    if (!suivant || !m.m || typeof m.m !== "object" || Array.isArray(m.m)) return;
    if (m.k) return commande(pid, j, m.m);
    if (!j) return inconnu(pid);
    if (!j.connecte) revenir(j);
    if (phase === "jeu" && actifs.includes(j)) appeler("message", j, m.m);
  }
  function commande(pid, j, m) { // demandes du kit téléphone
    if (m.t === "join") return rejoindre(pid, j, m);
    if (!j) return inconnu(pid);
    if (j !== chef()) return;
    if (m.t === "go" && phase === "salle") reprise ? reprendre() : lancer();
    else if (m.t === "option") regler(m.id, m.i);
    else if (m.t === "rejouer" && phase === "resultats") rejouer();
    else if (m.t === "salle" && phase === "resultats") finir();
    else if (m.t === "menu" && phase !== "jeu") rentrer();
  }
  function rejoindre(pid, j, m) {
    const char = AMI[m.char] ? m.char : null, autre = char && J.find((x) => x.char === char && x.cle !== pid);
    if (j && phase === "jeu" && actifs.includes(j)) { revenir(j); envoyerEtat(j, true); return; } // on ne change pas de tête en pleine partie
    if (autre) {
      const l = libres();
      if (autre.type === "bot" && phase === "salle") identifier(autre, l.length ? l[Math.floor(Math.random() * l.length)].id : null, "Robot"); // un robot cède sa place à la vraie personne
      else if (autre.type === "tel" && !autre.connecte && !actifs.includes(autre)) retirer(autre); // téléphone parti sans revenir
      else { hub.send(pid, { t: "pris", char, pris: pris() }, true); return; }
    }
    if (!j) {
      if (J.length >= max) { const b = J.findIndex((x) => x.type === "bot" && !actifs.includes(x)); if (b >= 0) retirer(J[b]); else { hub.send(pid, { t: "plein", max }, true); return; } }
      j = creerJoueur(pid, "tel", char, m.nom); P(j).neuf = true;
      if (enCours && phase === "jeu") { actifs.push(j); appeler("arrivee", j); }
    } else { identifier(j, char, m.nom); revenir(j); }
    sons.jouer("arrivee", (j.numero * 2) % 7); apresChangement(); envoyerEtat(j, true);
  }

  function stick(j, m) {
    const p = P(j), q = m.q & 255, a = m.a & 255, b = m.b & 255; let da = 0, db = 0;
    if (p.q != null) { const dq = (q - p.q) & 255; if (dq === 0 || dq > 127) return; da = (a - p.a) & 255; db = (b - p.b) & 255; if (da > 127) da = 0; if (db > 127) db = 0; } // en retard ou en double : ignoré
    p.q = q; p.a = a; p.b = b;
    if (!j.connecte) revenir(j);
    if (phase === "jeu" && actifs.includes(j)) appeler("entree", j, { x: borne(m.x), y: borne(m.y), a: da, b: db, ta: !!(m.k & 1), tb: !!(m.k & 2), k: m.k & 255 });
  }

  /* ================= clavier ================= */
  const tenues = new Set();
  function etatClavier(k, da, db) {
    const c = CLAVIERS[k], j = joueur("clavier" + k); if (!j || phase !== "jeu" || !actifs.includes(j)) return;
    let x = 0, y = 0; for (const t in c.dirs) if (tenues.has(t)) { x += c.dirs[t][0]; y += c.dirs[t][1]; }
    const n = Math.hypot(x, y) || 1; appeler("entree", j, { x: x / n, y: y / n, a: da || 0, b: db || 0, ta: c.a.some((t) => tenues.has(t)), tb: c.b.some((t) => tenues.has(t)) });
  }
  setInterval(() => { if (phase === "jeu") CLAVIERS.forEach((c, k) => { if (Object.keys(c.dirs).some((t) => tenues.has(t))) etatClavier(k); }); }, 50);
  const saisie = (e) => e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  addEventListener("keydown", (e) => {
    sons.debloquer(); if (e.defaultPrevented || saisie(e)) return;
    if (e.code === "F3") { e.preventDefault(); diag.hidden = !diag.hidden; return; }
    if (voile) { if (e.code === "Escape") { e.preventDefault(); voile.oui(); } else if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); voile.non(); } return; }
    if (phase !== "jeu") {
      if ((e.code === "Enter" || e.code === "NumpadEnter") && !e.repeat && !(document.activeElement && document.activeElement.matches("button:not(.principal), a"))) { e.preventDefault(); phase === "salle" ? (reprise ? reprendre() : lancer()) : rejouer(); }
      else if (e.code === "Escape" && phase === "resultats") { e.preventDefault(); finir(); }
      return;
    }
    if (e.code === "Escape" && !e.repeat) { e.preventDefault(); demanderArret(); return; }
    CLAVIERS.forEach((c, k) => {
      const a = c.a.includes(e.code), b = c.b.includes(e.code); if (!a && !b && !c.dirs[e.code]) return;
      if (joueur("clavier" + k)) e.preventDefault(); if (e.repeat) return;
      tenues.add(e.code); etatClavier(k, a ? 1 : 0, b ? 1 : 0);
    });
  });
  addEventListener("keyup", (e) => { if (tenues.delete(e.code)) CLAVIERS.forEach((c, k) => { if (c.dirs[e.code] || c.a.includes(e.code) || c.b.includes(e.code)) etatClavier(k); }); });
  addEventListener("blur", () => { if (tenues.size) { tenues.clear(); CLAVIERS.forEach((c, k) => etatClavier(k)); } });
  addEventListener("pointerdown", () => sons.debloquer());
  sons.surChangement(() => dessinerReglages());
  // après un clic, le bouton ne garde pas le focus : la touche Entrée reste celle qui lance la partie
  addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("button"); if (b && e.detail > 0) b.blur(); });

  /* ================= déroulement ================= */
  function commencer(joueurs) {
    actifs = joueurs; phase = "jeu"; resultat = null; reprise = null; sauvegarde = null;
    J.forEach((j) => { const p = P(j); p.vue = null; p.vueTxt = "null"; }); arreterMinuteurs();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    sortir(vSalle); fermerResultats(); sons.jouer("lancer");
  }
  function lancer() {
    if (phase !== "salle") return false;
    const l = presents().slice(0, max);
    if (l.length < min) { annonce(min === 1 ? "Il faut au moins un joueur" : "Il faut au moins " + min + " joueurs"); secouer(bLancer); return false; }
    commencer(l); l.forEach((j) => { j.score = 0; j.d = {}; });
    appeler("lancer", l.slice(), Object.assign({}, options)); sauver(); toutPousser(); return true;
  }
  function reprendre() {
    const r = reprise; if (!r) return; const l = r.cles.map(joueur).filter(Boolean); if (!l.length) { reprise = null; majSalle(); return; }
    commencer(l); l.forEach((j) => { j.d = {}; }); sauvegarde = r.objet;
    appeler("reprendre", l.slice(), Object.assign({}, options), r.objet); sauver(); toutPousser();
  }
  function finir() {
    if (phase === "salle") return;
    phase = "salle"; actifs = []; resultat = null; sauvegarde = null; arreterMinuteurs(); fermerVoile(); tenues.clear();
    J.forEach((j) => { const p = P(j); p.vue = null; p.vueTxt = "null"; if (j.type === "tel" && !j.connecte) p.parti = Date.now(); });
    appeler("retour"); fermerResultats(); entrer(vSalle); dessinerReglages(); majSalle(); sauver(); toutPousser();
  }
  function rejouer() { if (phase !== "resultats") return; finir(); lancer(); }
  function memoriser(o) { sauvegarde = o == null ? null : JSON.parse(JSON.stringify(o)); sauver(); }

  let voile = null;
  function fermerVoile() { if (voile) { voile.e.remove(); voile = null; } }
  function demanderArret() {
    const oui = () => { fermerVoile(); finir(); }, non = fermerVoile;
    const e = el("div", { class: "v-voile" }, el("div", { class: "v-panneau v-entree" }, el("h2", { class: "v-titre" }, "Arrêter la partie ?"), el("p", null, "Tout le monde revient dans la salle d'attente."),
      el("div", { class: "v-rang" }, el("button", { class: "v-bouton vert", onclick: non }, "Continuer (Entrée)"), el("button", { class: "v-bouton rouge", onclick: oui }, "Arrêter (Échap)"))));
    document.body.append(e); voile = { e, oui, non };
  }

  /* ================= minuteur ================= */
  const minuteurs = new Set();
  function arreterMinuteurs() { [...minuteurs].forEach((m) => m.arreter()); }
  function minuteur(secondes, o = {}) {
    const total = secondes * 1000, fin = Date.now() + total, e = el("div", { class: "v-minuteur" + (o.zone ? "" : " fixe") }); let dernier = null;
    const reste = () => Math.max(0, fin - Date.now()) / 1000;
    const m = { fin, reste, element: e, arreter() { clearInterval(t); e.remove(); minuteurs.delete(m); } };
    const pas = () => {
      const r = reste(), n = Math.ceil(r); e.style.setProperty("--reste", total ? r * 1000 / total : 0);
      if (n !== dernier) { dernier = n; e.textContent = n; const presse = n <= 5 && n > 0; e.classList.toggle("presse", presse); if (presse) sons.jouer(n === 1 ? "tac" : "tic"); if (o.tic) o.tic(n); }
      if (r <= 0 && minuteurs.has(m)) { m.arreter(); sons.jouer("temps"); if (o.fin) o.fin(); }
    };
    const t = setInterval(pas, 100); minuteurs.add(m); (o.zone || document.body).append(e); pas(); return m;
  }

  /* ================= affichage : salle d'attente ================= */
  const page = new URL(opt.manette || "manette.html", location.href.split(/[?#]/)[0]).href; let statut = "", adresse = "";
  const plage = () => el("div", { class: "v-plage", "aria-hidden": "true" }, ["soleil", "mer", "vague a", "vague b", "vague c", "sable"].map((c) => el("i", { class: c })));
  const secouer = (e) => { e.classList.remove("v-secoue"); void e.offsetWidth; e.classList.add("v-secoue"); };
  const sortir = (e) => { if (e.hidden) return; e.classList.add("sortie"); clearTimeout(e._t); e._t = setTimeout(() => { e.hidden = true; }, 500); };
  const entrer = (e) => { clearTimeout(e._t); e.hidden = false; void e.offsetWidth; e.classList.remove("sortie"); };
  let annonceT = null;
  function annonce(texte, ms = 3200) { document.querySelectorAll(".v-annonce").forEach((x) => x.remove()); clearTimeout(annonceT); const e = el("div", { class: "v-annonce " + phase, role: "status" }, texte); document.body.append(e); annonceT = setTimeout(() => e.remove(), ms); }

  const zQr = el("div", { class: "qr" }), zUrl = el("div", { class: "url" }), zJoueurs = el("div", { class: "joueurs" }), zReglages = el("div", { class: "reglages" }), zInfo = el("div", { class: "info" });
  const bLancer = el("button", { class: "v-bouton grand principal", id: "v-lancer", onclick: () => (reprise ? reprendre() : lancer()) }, "Lancer");
  const zTitre = el("h1", { class: "v-titre" }, titre);
  const zMariage = el("div", { class: "v-fanion", hidden: "" }); // compte à rebours privé : vide sans .env (commun/mariage.js)
  const majMariage = () => { const t = window.VILLERS_MARIAGE ? window.VILLERS_MARIAGE.phrase() : ""; zMariage.textContent = t; zMariage.hidden = !t; };
  majMariage(); document.addEventListener("villers-mariage", majMariage);
  const vSalle = el("section", { class: "v-salle", id: "v-salle" }, plage(),
    el("div", { class: "tete" }, zTitre, accroche ? el("p", { class: "accroche" }, accroche) : null),
    el("div", { class: "gauche" }, el("div", { class: "v-cabine" }, el("div", { class: "toit" }, el("b", null, "VILLERS")),
      el("div", { class: "murs" }, el("div", { class: "porte" }, el("div", { class: "aide" }, "Scanne pour jouer"), zQr, el("div", { class: "code" }, "code ", el("b", { id: "v-code" }, code)), zUrl)))),
    zJoueurs, zMariage,
    el("div", { class: "v-planches" }, zReglages, el("div", { class: "v-lancer" }, bLancer, zInfo)));
  /* portraits : la plus grande taille qui tient entre le titre et les planches */
  function tasser() {
    const l = zJoueurs.children, n = l.length; if (!n) return; const T = ["", " n11", " n19", " n22"]; let i = n > 21 ? 3 : n > 18 ? 2 : n > 10 ? 1 : 0;
    for (; ; i++) { zJoueurs.className = "joueurs" + T[i]; const d = l[n - 1]; if (i === 3 || d.offsetTop + d.offsetHeight - l[0].offsetTop <= zJoueurs.clientHeight + 1) return; }
  }
  /* beaucoup de réglages : la cabine, les joueurs, le fanion et les annonces remontent au-dessus des planches (--bas), le QR code reste entier */
  { const bas = vSalle.querySelector(".v-planches"), cabine = vSalle.querySelector(".gauche"), ajuster = () => {
      const u = cabine.offsetWidth / 25 || 1, place = bas.offsetTop - cabine.offsetTop - u * 0.8, k = Math.min(1, place / (cabine.offsetHeight || 1)); if (bas.offsetTop <= 0 || !(k > 0.3)) return;
      cabine.style.transform = k < 1 ? `scale(${k.toFixed(3)})` : ""; document.documentElement.style.setProperty("--bas", bas.offsetHeight + "px"); zJoueurs.style.bottom = bas.offsetHeight > u * 11.7 ? bas.offsetHeight + u * (zMariage.hidden ? 1.2 : 3.6) + "px" : ""; tasser(); };
    if (window.ResizeObserver) { const o = new ResizeObserver(ajuster); o.observe(bas); o.observe(cabine); o.observe(vSalle); o.observe(zMariage); } }

  function dessinerQr() {
    const u = adresse + "?r=" + code; zQr.innerHTML = window.VillersQR.svg(u, { marge: 3 }); zQr.dataset.url = u;
    const h = new URL(adresse).host; zUrl.textContent = /^(localhost|127\.)/.test(h) ? "sur cet ordinateur seulement" : /^[\d.]+(:\d+)?$/.test(h) ? "ou tape " + h : "";
  }
  /* page ouverte en « localhost » : salon.js met à la place l'adresse de cet ordinateur sur le Wi-Fi, et prévient quand elle change */
  function majAdresse() { const S = window.VillersSalon, n = S && S.urlPublique ? S.urlPublique(page) : page; if (n !== adresse) { adresse = n; dessinerQr(); } }
  function carte(j, o = {}) {
    return el("div", { class: "v-joueur" + (j.connecte ? "" : " absent") + (o.classe || ""), style: { "--c": j.couleur, "--d": -(j.numero * 0.7) + "s" }, "data-cle": j.cle },
      el("span", { class: "num" }, j.numero), portrait(j), o.chef ? el("span", { class: "insigne", title: "tient la barre" }, "⚓") : j.type === "bot" ? el("span", { class: "insigne" }, "🤖") : null,
      el("div", { class: "plaque" }, j.nom), o.retirer ? el("button", { class: "retirer", title: "Retirer " + j.nom, "aria-label": "Retirer " + j.nom, onclick: () => { if (j.type === "tel") hub.send(j.cle, { t: "inconnu", e: ecran, titre, phase, pris: pris(), sorti: true }, true); retirer(j); } }, "✕") : null);
  }
  const cartes = new Map(); // cle → { sig, e } : on ne refait que les cartes qui changent, sinon l'animation d'arrivée se rejouerait
  function majSalle() {
    if (phase !== "salle") return;
    const c = chef(), vides = Math.max(0, min - J.length);
    for (const [cle, x] of cartes) if (!J.some((j) => j.cle === cle)) { x.e.remove(); cartes.delete(cle); }
    J.forEach((j) => {
      const sig = JSON.stringify([j.numero, j.char, j.nom, j.connecte, j === c]), x = cartes.get(j.cle); if (x && x.sig === sig) return;
      const e = carte(j, { chef: j === c, retirer: true, classe: x ? " flotte" : " flotte v-saute" });
      if (x) x.e.replaceWith(e); else zJoueurs.insertBefore(e, zJoueurs.querySelector(".vide")); cartes.set(j.cle, { sig, e });
      if (!x) setTimeout(() => e.classList.remove("v-saute"), 600);
    });
    const trous = [...zJoueurs.querySelectorAll(".vide")]; for (let i = trous.length; i > vides; i--) trous[i - 1].remove();
    for (let i = trous.length; i < vides; i++) zJoueurs.append(el("div", { class: "v-joueur vide" }, el("div", { class: "rond" }, "?"), el("div", { class: "plaque" }, "place libre")));
    tasser(); majInfo();
  }
  function majInfo() {
    if (!zInfo) return; const n = presents().length, c = chef();
    bLancer.classList.toggle("pret", n >= min); bLancer.classList.toggle("rouge", n >= min); bLancer.textContent = reprise ? "Reprendre" : "Lancer";
    const manque = min - n;
    zInfo.textContent = statut && statut !== "SUBSCRIBED" ? "Connexion à la salle…" : reprise ? "la partie interrompue (Entrée)" : manque > 0 ? (n ? "Encore " + pluriel(manque, "joueur") + " pour commencer" : "En attente des téléphones") : pluriel(n, "joueur") + " · " + (c ? "Entrée, ou " + c.nom : "touche Entrée");
  }
  function dessinerReglages() {
    zReglages.replaceChildren(...[...reglables().map((o) => el("div", { class: "v-option" }, el("span", null, o.nom), el("div", { class: "v-segments" + (o.plusieurs ? " plusieurs" : ""), role: "group", "aria-label": o.nom }, o.valeurs.map((v, i) => el("button", { "aria-pressed": String(o.plusieurs ? rang(o, v) > 0 : v.v === options[o.id]), "data-rang": rang(o, v) || null, onclick: () => regler(o.id, i) }, v.nom))))),
      ...(bots ? [el("div", { class: "v-option" }, el("button", { class: "v-bouton petit blanc", id: "v-bot", onclick: ajouterBot }, "+ robot"), el("button", { class: "v-bouton petit blanc", id: "v-clavier", onclick: ajouterClavier }, "+ clavier"))] : []),
      reprise ? el("button", { class: "v-bouton petit blanc", id: "v-nouvelle", onclick: lancer }, "Nouvelle partie") : null,
      el("button", { class: "v-bouton petit blanc", id: "v-son", onclick: () => { if (sons.pret()) sons.basculer(); dessinerReglages(); sons.jouer("clic"); } }, sons.muet() ? "🔇 Son coupé" : sons.pret() ? "🔊 Son" : "🔈 Activer le son")].filter(Boolean));
  }

  /* ================= affichage : podium ================= */
  let vRes = null;
  function fermerResultats() { if (vRes) { const e = vRes; vRes = null; e.classList.add("sortie"); setTimeout(() => e.remove(), 500); } }
  function resultats(r) {
    if (phase === "salle") return;
    const lignes = ((r && r.classement) || []).map((x) => ({ j: joueur(x.cle), points: x.points == null ? null : x.points, note: x.note || "" })).filter((x) => x.j);
    lignes.forEach((l, i) => { l.rang = i && l.points != null && l.points === lignes[i - 1].points ? lignes[i - 1].rang : i + 1; if (typeof l.points === "number") l.j.score = l.points; }); // ex æquo : même rang
    resultat = { titre: (r && r.titre) || "Résultats", lignes }; phase = "resultats"; sauvegarde = null; arreterMinuteurs(); fermerVoile();
    J.forEach((j) => { const p = P(j); p.vue = null; p.vueTxt = "null"; }); if (vRes) vRes.remove(); document.querySelectorAll(".v-annonce").forEach((x) => x.remove());
    const pts = (l) => (l.points == null ? null : typeof l.points === "number" ? pluriel(l.points.toLocaleString("fr-FR"), "point") : String(l.points));
    const nbPts = (l) => (typeof l.points === "number" ? l.points.toLocaleString("fr-FR") + (Math.abs(l.points) >= 2 ? " points" : " point") : pts(l));
    const reste = lignes.slice(3), serre = reste.length > 6, papier = ["#cf2f3b", "#ffc933", "#1b6a97", "#fffdf6", "#1f7d4d"];
    const ref = document.activeElement; if (ref && ref !== document.body) ref.blur();
    vRes = el("section", { class: "v-resultats", id: "v-resultats" }, plage(),
      Array.from({ length: 44 }, (_, i) => el("i", { class: "v-confetti", style: { left: (i * 2.37 % 100) + "%", background: papier[i % 5], animationDuration: 5 + (i * 7 % 5) + "s", animationDelay: -(i * 1.7 % 9) + "s" } })),
      el("div", { class: "haut" }, el("h1", { class: "v-titre gros" }, resultat.titre), r && r.texte ? el("p", null, r.texte) : null),
      el("div", { class: "v-podium" }, el("div", { class: "v-marches" }, [1, 0, 2].map((i) => { const l = lignes[i]; return l && el("div", { class: "v-marche r" + Math.min(3, l.rang) }, carte(l.j), l.note ? el("div", { class: "note" }, l.note) : null, el("div", { class: "bloc" }, el("span", null, rangTexte(l.rang)), l.points != null ? el("small", null, nbPts(l)) : null)); })),
        reste.length ? el("div", { class: "v-suite" + (serre ? " serre" : "") + (reste.length > 18 ? " foule" : ""), style: { "--lignes": serre ? Math.max(9, Math.ceil(reste.length / 2)) : 6 } }, reste.map((l) => el("div", { class: "v-ligne" }, el("span", { class: "r" }, l.rang + "."), portrait(l.j), el("span", { class: "nom" }, l.j.nom), l.points != null ? el("span", null, typeof l.points === "number" ? l.points.toLocaleString("fr-FR") : l.points) : null))) : null),
      el("div", { class: "v-planches" }, el("button", { class: "v-bouton grand rouge principal", id: "v-rejouer", onclick: rejouer }, "Rejouer"), el("button", { class: "v-bouton blanc", id: "v-retour", onclick: finir }, "Salle d'attente"), el("button", { class: "v-bouton blanc", id: "v-menu", onclick: rentrer }, balade ? "Retour à la balade" : "Changer de jeu")));
    document.body.append(vRes); sons.jouer("podium"); sauver(); toutPousser();
    ajuster(vRes.querySelector(".gros"), innerWidth * 0.94);
  }
  function ajuster(e, large) { e.style.fontSize = ""; const w = e.scrollWidth; if (w > large) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * large / w + "px"; } // titre long : on réduit plutôt que de couper
  const ajusterTitres = () => { ajuster(zTitre, zTitre.parentNode.clientWidth); if (vRes) ajuster(vRes.querySelector(".gros"), innerWidth * 0.94); };

  /* ================= F3 : état des liaisons ================= */
  const diag = el("div", { class: "v-diag", hidden: true });
  setInterval(() => {
    if (diag.hidden) return; const ms = (v) => (v != null ? Math.round(v) + " ms" : "…");
    diag.replaceChildren(el("b", null, "Liaisons (F3) · salle " + code + " · " + hub.kind), el("table", null, el("tr", null, ["n°", "joueur", "lien", "médian", "p95", "pertes"].map((t) => el("th", null, t))),
      J.filter((j) => j.type === "tel").map((j) => { const i = hub.info(j.cle) || {}; return el("tr", null, [j.numero, j.nom, j.connecte ? i.lien || "?" : "absent", ms(i.med), ms(i.p95), i.n ? Math.round(100 * i.perte) + " %" : ""].map((t) => el("td", null, t))); })));
  }, 500);

  /* ================= entretien (1 s) : états non confirmés, scores changés, places abandonnées ================= */
  setInterval(() => {
    J.forEach((j) => envoyerEtat(j));
    if (phase === "salle" && !reprise) J.filter((j) => j.type === "tel" && !j.connecte && Date.now() - P(j).parti > ABSENT_SALLE).forEach(retirer);
  }, 1000);

  /* ================= démarrage ================= */
  window.VILLERS_ETAT = () => (phase === "resultats" ? "menu" : phase); // lu par commun/menu.js
  document.title = titre + " · Villers";
  const poser = () => { document.body.append(vSalle, diag); ajusterTitres(); };
  restaurer(); majAdresse(); dessinerReglages(); if (document.body) poser(); else addEventListener("DOMContentLoaded", poser);
  majSalle(); sons.debloquer(); document.addEventListener("villers-adresse", majAdresse);
  addEventListener("resize", ajusterTitres); if (document.fonts) { document.fonts.ready.then(ajusterTitres); document.fonts.addEventListener("loadingdone", ajusterTitres); }

  const salle = {
    get joueurs() { return J; }, actifs: () => actifs.slice(), vue, vueTous, envoyer, vibrer, get phase() { return phase; }, resultats, finir, chef,
    options, code, joueur, fiches: (l) => (l || actifs).map((x) => fiche(joueur(x))), son: (nom, h) => sons.jouer(nom, h), minuteur, annonce, memoriser, lancer, reprendre: () => (reprise ? (reprendre(), true) : false), carte
  };
  window.VILLERS_SALLE = Object.assign(Object.create(salle), { hub, ajouterBot, ajouterClavier, demanderArret }); // accès console et tests
  return salle;
}
