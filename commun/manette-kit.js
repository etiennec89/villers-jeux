/* Kit TÉLÉPHONE des jeux de Villers : code de salle, choix du personnage, reconnexion, vues, stick.
   Le contrat (API de base) est dans ARCHITECTURE.md ; exemple complet : commun/kit/demo-manette.html.

   La page charge avant, en scripts classiques : ../kart/config.js, ../kart/vendor/supabase.js, ../commun/net2.js,
   ../commun/salon.js (data-manette="<jeu>"), puis son module, qui appelle creerManette({ jeu, titre, orientation, vues }).

   Une vue du jeu : maVue(zone, v, envoyer, outils)
     zone     élément vide à remplir ; la classe « milieu » (zone.classList.add) centre le contenu
     envoyer  (objet JSON) → sur.message(j, objet) sur la télé ; livré une seule fois et dans l'ordre, même si le réseau coupe
     outils   { moi, memo, vibrer(motif), avis(texte), redessiner() } ; memo est un objet gardé d'un dessin à l'autre, vidé quand
              la vue change de type ou de « cle »
     retour   (facultatif) une fonction appelée avant le prochain dessin : arrêter un minuteur, une animation…
   Mettre une « cle » différente à chaque question (cle: "q3") : le texte en cours de frappe et le choix coché sont gardés tant
   que type et cle ne changent pas, et repartent de zéro sinon. Mettre fin: minuteur.fin affiche la barre de temps.

   Vues fournies (il suffit de les envoyer avec salle.vue ; un jeu peut les remplacer, ou les appeler : vues.choix(zone, v, envoyer, outils))
     { type: "attente", titre, texte, icone }
     { type: "resultat", titre, texte, points, rang, sur, ton: "bien" | "rate" }
     { type: "choix", cle, titre, texte, choix: ["A", { id, texte, couleur, char }], unique }   → { t: "choix", choix: id ou indice, cle }
     { type: "joueurs", cle, titre, texte, liste: salle.fiches(...), unique }                    → { t: "choix", choix: cle du joueur, cle }
     { type: "texte", cle, titre, texte, indication, max, lignes, bouton, unique }               → { t: "texte", texte, cle }
     { type: "stick", a: "Sauter", b: "Klaxon", info, camp? }                                            → sur.entree(j, e) (b absent : un seul bouton)
     unique: true = pas de changement après l'envoi. choisi = réponse déjà connue de la télé (id, indice, cle ou texte), à remettre dans la
     vue si l'on veut que le joueur la retrouve après avoir rechargé sa page.
   sur: { message(m) {} } reçoit les messages ponctuels de salle.envoyer(j, m).
   Tests : ?j=2 dans l'adresse donne une identité séparée (plusieurs téléphones dans un même navigateur). */
import { AMIS, AMI, encre } from "./amis.js";
import { el, portrait, pluriel, rangTexte, preparerPage } from "./kit/base.js";
export { el, portrait, pluriel, AMIS, AMI, encre };

const Q = new URLSearchParams(location.search), NS = "villers_" + (Q.get("j") ? "j" + Q.get("j") + "_" : "");
const memoire = { lire: (k) => { try { return localStorage.getItem(NS + k); } catch (e) { return null; } }, ecrire: (k, v) => { try { v == null ? localStorage.removeItem(NS + k) : localStorage.setItem(NS + k, v); } catch (e) { /* navigation privée */ } } };
const json = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };
const COULEURS = ["#cf2f3b", "#1b6a97", "#1f7d4d", "#8a4b9c", "#a8540f", "#14304f", "#9c2f63", "#4b6418"];

/* ================= vues fournies ================= */
const entete = (v) => [v.titre ? el("h2", null, v.titre) : null, v.texte ? el("p", null, v.texte) : null];
const envoye = (texte) => el("div", { class: "v-envoye", role: "status" }, "✓ " + texte);
export const vues = {
  attente(zone, v) { zone.classList.add("milieu"); zone.append(...[v.icone === "" ? null : el("div", { class: "v-icone", "aria-hidden": "true" }, v.icone || "📺"), v.titre ? el("h1", null, v.titre) : null, v.texte ? el("p", null, v.texte) : null].filter(Boolean)); },
  resultat(zone, v, envoyer, o) {
    zone.classList.add("milieu");
    zone.append(...[o && o.moi ? portrait(o.moi, "moyen") : null, v.titre ? el("h2", null, v.titre) : null,
      v.rang ? el("div", { class: "rang" }, String(v.rang), el("small", null, v.rang === 1 ? "er" : "e")) : v.ton ? el("div", { class: "v-icone" }, v.ton === "bien" ? "🎉" : "🙈") : null,
      v.points != null ? el("h1", null, typeof v.points === "number" ? pluriel(v.points, "point") : v.points) : null, v.texte ? el("p", null, v.texte) : null].filter(Boolean));
  },
  choix(zone, v, envoyer, o) {
    const fait = o.memo.choix !== undefined ? o.memo.choix : v.choisi, dejaFait = fait != null;
    zone.append(...entete(v).filter(Boolean), dejaFait ? envoye(v.unique ? "C'est envoyé" : "Envoyé, tu peux encore changer") : "", el("div", { class: "v-reponses" + (dejaFait ? " fait" : "") }, (v.choix || []).map((c, i) => {
      const x = c && typeof c === "object" ? c : { texte: c }, id = x.id !== undefined ? x.id : i, f = x.couleur || COULEURS[i % COULEURS.length];
      return el("button", { class: "v-reponse" + (id === fait ? " oui" : ""), "aria-pressed": String(id === fait), style: { "--f": f, color: encre(f) }, disabled: !!(v.unique && dejaFait), onclick: () => { if (id === fait) return; o.memo.choix = id; envoyer({ t: "choix", choix: id, cle: v.cle }); o.vibrer(15); o.redessiner(); } },
        x.char ? portrait({ char: x.char }) : el("b", null, "ABCDEFGHIJKLMNOP"[i]), el("span", null, x.texte));
    })));
  },
  joueurs(zone, v, envoyer, o) {
    const fait = o.memo.choix !== undefined ? o.memo.choix : v.choisi, dejaFait = fait != null;
    zone.append(...entete(v).filter(Boolean), dejaFait ? envoye(v.unique ? "C'est envoyé" : "Envoyé, tu peux encore changer") : "", el("div", { class: "v-grille" }, (v.liste || []).map((j) => {
      const bloque = j.bloque || (v.unique && dejaFait && j.cle !== fait);
      return el("button", { class: "v-choix-ami" + (j.cle === fait ? " oui" : ""), "aria-pressed": String(j.cle === fait), disabled: !!bloque, style: { opacity: bloque ? 0.45 : 1 }, "data-choix": j.cle, onclick: () => { if (j.cle === fait) return; o.memo.choix = j.cle; envoyer({ t: "choix", choix: j.cle, cle: v.cle }); o.vibrer(15); o.redessiner(); } }, portrait(j), el("span", { class: "nom" }, j.nom));
    })));
  },
  texte(zone, v, envoyer, o) {
    const max = v.max || 60, fait = o.memo.texte !== undefined ? o.memo.texte : v.choisi;
    if (fait != null && !o.memo.modifier) {
      zone.classList.add("milieu"); zone.append(...entete(v).filter(Boolean), el("div", { class: "v-carte large" }, el("h2", null, fait)), envoye("C'est envoyé"), v.unique ? "" : el("button", { class: "v-bouton blanc", onclick: () => { o.memo.modifier = true; o.redessiner(); const c = document.querySelector(".v-app .zone [name=texte]"); if (c) c.focus(); } }, "Modifier")); return;
    }
    const champ = el(v.lignes > 1 ? "textarea" : "input", { name: "texte", maxlength: max, placeholder: v.indication || "Écris ici", autocomplete: "off", autocapitalize: "sentences", enterkeyhint: "send", rows: v.lignes, value: fait || "", "aria-label": v.titre || "Ta réponse" });
    const reste = el("p", { class: "petit" }), maj = () => { reste.textContent = champ.value.length + " / " + max; };
    const go = () => { const t = champ.value.replace(/[^\S\n]+/g, " ").trim(); if (!t) { o.avis("Écris quelque chose d'abord"); champ.focus(); return; } champ.blur(); o.memo.texte = t; o.memo.modifier = false; envoyer({ t: "texte", texte: t, cle: v.cle }); o.vibrer(15); o.redessiner(); };
    champ.addEventListener("input", maj); champ.addEventListener("keydown", (e) => { if (e.key === "Enter" && !(v.lignes > 1)) { e.preventDefault(); go(); } }); zone.append(...entete(v).filter(Boolean), champ, reste, el("button", { class: "v-bouton grand rouge", onclick: go }, v.bouton || "Envoyer")); maj(); queueMicrotask(maj);
  }
};

/* ================= la manette ================= */
export function creerManette(opt) {
  const { jeu, titre, orientation = "portrait" } = opt, sur = opt.sur || {}, vuesJeu = opt.vues || {}, paysage = orientation === "paysage";
  preparerPage("v-tel");
  const code = (Q.get("r") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4), codeOk = code.length === 4;
  let pid = memoire.lire("pid"); if (!pid) { pid = "p" + Math.random().toString(36).slice(2, 11); memoire.ecrire("pid", pid); }
  /* personnage : gardé pour la salle (tous les jeux du kit le partagent), et proposé d'office lors d'une prochaine soirée */
  const lireIdentite = () => { const i = json(memoire.lire("perso_" + code)); return i && (AMI[i.char] || i.nom) ? i : null; };
  const derniere = () => { const i = json(memoire.lire("perso")); if (i && (AMI[i.char] || i.nom)) return i; try { const c = localStorage.getItem("vb_char_" + code); return AMI[c] ? { char: c } : null; } catch (e) { return null; } }; // déjà choisi dans Villers Boum !
  const S = { double: Q.has("double"), etat: null, ecran: null, identite: lireIdentite(), choisir: false, pris: [], abonne: false, titre, decalage: null, plein: 0 };
  let link = null;

  /* ---------- structure ---------- */
  const zQui = el("div", { class: "qui" }), zPortrait = el("span"), zLat = el("div", { class: "lat", "aria-label": "Connexion" }, el("i"), el("span", null, "…"));
  const bandeau = el("header", { class: "bandeau" }, zPortrait, zQui, zLat, el("button", { "aria-label": "Menu", id: "v-reglages", onclick: ouvrirMenu }, "⋯"));
  const temps = el("div", { class: "temps", hidden: true }, el("i")), zFlash = el("div", { class: "flash" }), coupure = el("div", { class: "coupure", role: "status", hidden: true }, "Connexion perdue, on réessaie…");
  const tourner = el("div", { class: "tourner" }, el("div", { class: "tel" }), el("h2", null, "Tourne le téléphone"), el("p", null, "La manette se tient à l'horizontale."), el("button", { class: "v-bouton blanc", onclick: () => { S.debout = true; tourner.remove(); } }, "Jouer comme ça"));
  let zone = el("main", { class: "zone" });
  const app = el("div", { class: "v-app" + (paysage ? " paysage" : "") }, bandeau, temps, el("div", { class: "auvent" }), zone, tourner, coupure, zFlash);

  /* ---------- confort ---------- */
  let avisT = null, vibre = memoire.lire("vibre") !== "0";
  function avis(t, ms = 2400) { app.querySelectorAll(".avis").forEach((x) => x.remove()); clearTimeout(avisT); const e = el("div", { class: "avis", role: "status" }, t); app.append(e); avisT = setTimeout(() => e.remove(), ms); }
  function vibrer(motif, eclair) {
    if (vibre) try { if (navigator.vibrate) navigator.vibrate(motif); } catch (e) { /* */ }
    if (eclair && !navigator.vibrate && !matchMedia("(prefers-reduced-motion:reduce)").matches) { // l'iPhone ne vibre pas : un éclair discret le remplace
      zFlash.style.transition = "none"; zFlash.style.opacity = 0.35; requestAnimationFrame(() => requestAnimationFrame(() => { zFlash.style.transition = "opacity .3s"; zFlash.style.opacity = 0; })); }
  }
  let verrou = null, dernierPE = -9999;
  async function garderAllume() { try { if ("wakeLock" in navigator && !verrou && document.visibilityState === "visible") { verrou = await navigator.wakeLock.request("screen"); verrou.addEventListener("release", () => { verrou = null; }); } } catch (e) { verrou = null; } }
  function pleinEcran() {
    const d = document.documentElement; if (document.fullscreenElement || !d.requestFullscreen) return;
    dernierPE = performance.now(); d.requestFullscreen({ navigationUI: "hide" }).then(() => { if (paysage && screen.orientation && screen.orientation.lock) return screen.orientation.lock("landscape"); }).catch(() => {}); // iPhone : pas de plein écran pour une page
  }
  addEventListener("pointerup", () => { garderAllume(); if (paysage && !document.fullscreenElement && S.etat && performance.now() - dernierPE > 5000) pleinEcran(); }); // exige un geste : on le retente quand le doigt se lève
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") garderAllume(); });
  for (const t of ["gesturestart", "gesturechange", "gestureend", "dblclick", "contextmenu"]) document.addEventListener(t, (e) => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });

  /* ---------- messages fiables : numérotés, gardés et renvoyés jusqu'à l'accusé de réception ---------- */
  let suite = "", numero = 0, attente = [], envoiT = 0;
  function nouvelleSuite() { suite = Math.random().toString(36).slice(2, 10); numero = 0; attente = []; }
  nouvelleSuite();
  function fiable(m, k) { attente.push({ n: ++numero, m, k }); if (attente.length > 40) attente.shift(); expedier(attente[attente.length - 1]); envoiT = performance.now(); }
  const expedier = (x) => { if (link) link.send({ t: "f", s: suite, b: attente[0].n, n: x.n, m: x.m, k: x.k ? 1 : 0 }, true); };
  setInterval(() => { if (attente.length && performance.now() - envoiT > 1200) { envoiT = performance.now(); attente.slice(0, 10).forEach(expedier); } }, 300);
  const commande = (m) => fiable(m, true);

  /* ---------- identité ---------- */
  function rejoindre(id) {
    S.identite = id; S.choisir = false; const t = JSON.stringify(id); memoire.ecrire("perso_" + code, t); memoire.ecrire("perso", t);
    if (paysage) pleinEcran(); garderAllume(); inscrire(true); dessiner();
  }
  let inscritA = -9999;
  function inscrire(force) { if (!S.identite || (!force && performance.now() - inscritA < 800)) return; inscritA = performance.now(); commande({ t: "join", char: S.identite.char || null, nom: S.identite.nom || null }); }

  /* ---------- réseau ---------- */
  let dernierSigne = performance.now();
  function connecter() {
    if (!window.Net2Link) { console.error("commun/net2.js n'est pas chargé"); return; }
    link = window.Net2Link(code, pid, { onStatus: (st) => { S.abonne = st === "SUBSCRIBED"; }, onLink: majLat, onRtt: () => { dernierSigne = performance.now(); majLat(); }, onMsg: recevoir }, { prefix: "villers-" + jeu + "-" });
    setInterval(() => { if (!S.etat && !S.choisir && S.identite && S.abonne) link.rejoin(); }, 2500); // le premier « bonjour » a pu se perdre
  }
  function recevoir(m) {
    if (!m || typeof m !== "object") return; dernierSigne = performance.now();
    if (m.e && m.e !== S.ecran) { const avant = S.ecran; S.ecran = m.e; S.decalage = null; if (avant) { const j = attente.filter((x) => x.k && x.m.t === "join"); nouvelleSuite(); if (j.length) inscrire(true); } } // la télé a été rechargée : on repart sur une numérotation neuve
    if (m.t === "etat") {
      link.send({ t: "vu", e: m.e, rev: m.rev }, true);
      if (S.etat && S.etat.e === m.e && m.rev < S.etat.rev) return; // arrivé en retard par l'autre chemin
      const d = Date.now() - m.h; if (S.decalage == null || d < S.decalage) S.decalage = d;
      const ph = S.etat && S.etat.phase; S.etat = m; S.pris = m.pris || []; if (m.titre) S.titre = m.titre;
      if (ph === "salle" && m.phase === "jeu" && m.moi.actif) { S.choisir = false; fermerMenu(); vibrer([30, 60, 30], true); }
      dessiner();
    } else if (m.t === "inconnu") { S.pris = m.pris || []; S.etat = null; if (m.sorti) { S.identite = null; memoire.ecrire("perso_" + code, null); avis("La télé a libéré ta place"); } else if (!S.choisir) inscrire(); dessiner(); }
    else if (m.t === "pris") { S.pris = m.pris || []; S.identite = null; memoire.ecrire("perso_" + code, null); if (S.etat) S.choisir = true; avis((AMI[m.char] ? AMI[m.char].nom : "Ce personnage") + " vient d'être pris : choisis quelqu'un d'autre", 3500); dessiner(); }
    else if (m.t === "plein") { S.plein = m.max; dessiner(); }
    else if (m.t === "recu") { if (m.s === suite) attente = attente.filter((x) => x.n > m.n); }
    else if (m.t === "buzz") vibrer(m.p, true);
    else if (m.t === "jeu" && sur.message) { try { sur.message(m.m); } catch (e) { console.error("sur.message :", e); } }
  }
  function majLat() {
    if (!link) return; const i = link.info(), ms = i.med != null ? i.med : i.rtt, perdu = performance.now() - dernierSigne > 4500;
    zLat.className = "lat" + (perdu ? " perdu" : ms > 90 ? " lent" : ""); zLat.lastChild.textContent = perdu ? "…" : ms != null ? ms + " ms" : "…"; coupure.hidden = !(perdu && S.etat);
  }
  setInterval(majLat, 500);

  /* ---------- barre de temps (vue avec « fin », heure de la télé) ---------- */
  let tempsVue = null;
  setInterval(() => {
    const v = vueCourante(), fin = v && typeof v.fin === "number" ? v.fin : null; temps.hidden = fin == null; if (fin == null) { tempsVue = null; return; }
    const reste = Math.max(0, fin + (S.decalage || 0) - Date.now()); if (!tempsVue || tempsVue.fin !== fin) tempsVue = { fin, total: Math.max(reste, 1000) };
    temps.firstChild.style.transform = "scaleX(" + Math.min(1, reste / tempsVue.total) + ")"; temps.classList.toggle("presse", reste < 6000);
  }, 100);

  /* ================= dessin ================= */
  const vueCourante = () => (S.etat && S.etat.phase !== "salle" && !S.choisir ? S.etat.vue : null);
  let affiche = { id: "", sig: "" }, memo = {}, nettoyer = null, touche = new Set(), pad = null;

  /* ce que l'on dessine : id = même écran (texte et défilement gardés), sig = contenu exact (rien à refaire s'il est identique) */
  function ecranCourant() {
    if (!codeOk) return { id: "code", f: ecranCode };
    if (S.double) return { id: "double", f: (z) => { vues.attente(z, { icone: "📱", titre: "Manette ouverte ailleurs", texte: "Ce téléphone a ouvert la manette dans un autre onglet." }); z.append(el("button", { class: "v-bouton grand rouge", id: "v-ici", onclick: () => { Q.delete("double"); location.search = "?" + Q; } }, "Jouer ici")); } };
    if (S.plein && !S.etat) return { id: "plein", f: (z) => { vues.attente(z, { icone: "🏖️", titre: "La plage est pleine", texte: "Il y a déjà " + pluriel(S.plein, "joueur") + ". Dès qu'une place se libère, réessaie." }); z.append(el("button", { class: "v-bouton", onclick: () => { S.plein = 0; inscrire(true); dessiner(); } }, "Réessayer")); } };
    if (S.choisir || !S.identite) return { id: "ami", sig: JSON.stringify([S.pris, S.choisir]), f: ecranAmi };
    if (!S.etat) return { id: "connexion", f: ecranConnexion };
    const m = S.etat;
    if (m.phase === "salle") return { id: "salle", sig: JSON.stringify([m.moi, m.salle]), f: ecranSalle };
    const v = m.vue || { type: "attente" }, fournie = vues[v.type] || v.type === "stick", cle = v.cle !== undefined ? v.cle : fournie && v.type !== "stick" ? [v.titre, v.texte, v.choix, (v.liste || []).map((j) => j.cle)] : "";
    const { fin, ...sansFin } = v; // une fin repoussée ne change que la barre de temps
    return { id: "vue:" + v.type + ":" + JSON.stringify(cle), sig: JSON.stringify([sansFin, m.phase === "resultats" ? [m.moi.chef, m.salle] : 0]), v, f: ecranVue };
  }
  function dessiner(force) {
    const e = ecranCourant(), sig = e.id + "|" + (e.sig || ""), m = S.etat && S.etat.moi;
    if (m) { const c = (e.v && e.v.camp) || m.couleur; app.style.setProperty("--c", c); app.style.setProperty("--encre-c", encre(c)); } // vue.camp : la couleur de l'équipe remplace celle du joueur
    const qui = m ? m : S.identite ? { char: S.identite.char, nom: S.identite.nom || (AMI[S.identite.char] || {}).nom } : null, bandeauSig = JSON.stringify(qui && [qui.char, qui.nom, qui.couleur]);
    if (zPortrait.dataset.s !== bandeauSig) { zPortrait.dataset.s = bandeauSig; zPortrait.replaceChildren(...(qui ? [portrait(qui)] : [])); zQui.textContent = qui ? qui.nom : titre; }
    if (!force && affiche.sig === sig) return;
    const stick = !!(e.v && nomVue(e.v.type) === "stick");
    if (stick && pad && affiche.id === e.id) { affiche.sig = sig; pad.maj(e.v); return; } // ne pas arracher le stick sous le pouce
    if (nettoyer) { try { nettoyer(); } catch (x) { console.error(x); } nettoyer = null; } if (pad) { pad.fin(); pad = null; }
    const garde = affiche.id === e.id ? relever() : null; if (!garde) { memo = {}; touche = new Set(); }
    affiche = { id: e.id, sig };
    app.classList.toggle("stick", stick);
    const nz = el("main", { class: "zone" }); nz.dataset.ecran = e.id.split(":").slice(0, 2).join(":");
    try { const r = e.f(nz, e.v); if (typeof r === "function") nettoyer = r; } catch (x) { console.error("[" + jeu + "] vue " + e.id + " :", x); nz.replaceChildren(); vues.attente(nz, { icone: "🦀", titre: "Oups, un crabe s'est glissé là", texte: "Regarde la télé, la suite arrive." }); }
    zone.replaceWith(nz); zone = nz; if (garde) remettre(garde);
  }
  const nomVue = (type) => { const f = vuesJeu[type]; return typeof f === "string" ? f : f ? null : type; };
  function ecranVue(z, v) {
    const f = vuesJeu[v.type], nom = nomVue(v.type), outils = { moi: S.etat.moi, memo, vibrer, avis, redessiner: () => dessiner(true) };
    const envoyer = (m) => { touche.clear(); fiable(m); };
    if (nom === "stick") { pad = creerStick(z, v); return undefined; }
    const g = typeof f === "function" ? f : vues[nom] || vues.attente; if (typeof f !== "function" && !vues[nom]) console.error("[" + jeu + "] vue inconnue : " + v.type);
    const r = g(z, v, envoyer, outils);
    if (S.etat.phase === "resultats" && S.etat.moi.chef) z.append(el("div", { class: "bas" }, el("button", { class: "v-bouton grand rouge", id: "v-rejouer", onclick: () => commande({ t: "rejouer" }) }, "Rejouer"),
      el("div", { class: "v-rang" }, el("button", { class: "v-bouton petit blanc", onclick: () => commande({ t: "salle" }) }, "Salle d'attente"), el("button", { class: "v-bouton petit blanc", onclick: () => commande({ t: "menu" }) }, "Changer de jeu"))));
    return r;
  }

  /* garder la frappe, le curseur, le focus et le défilement quand le même écran est redessiné */
  const cleChamp = (c, i) => c.dataset.cle || c.name || c.id || c.tagName + i;
  const champs = () => [...zone.querySelectorAll("input,textarea,select")];
  const defilables = () => { const vus = {}; return [zone, ...zone.querySelectorAll("*")].map((e) => { const k = e === zone ? "zone" : e.tagName + "." + e.className; vus[k] = (vus[k] || 0) + 1; return [k + "#" + vus[k], e]; }); };
  function relever() {
    const r = { champs: {}, defil: defilables().filter(([, e]) => e.scrollTop || e.scrollLeft).map(([k, e]) => [k, e.scrollTop, e.scrollLeft]) };
    champs().forEach((c, i) => { let sel = null; try { sel = [c.selectionStart, c.selectionEnd]; } catch (e) { /* type sans curseur */ } r.champs[cleChamp(c, i)] = { v: c.value, coche: c.checked, sel, focus: document.activeElement === c }; });
    return r;
  }
  function remettre(r) {
    champs().forEach((c, i) => {
      const k = cleChamp(c, i), g = r.champs[k]; if (!g) return;
      if (touche.has(k)) { if (/^(checkbox|radio)$/.test(c.type)) c.checked = g.coche; else c.value = g.v; } // seulement ce que le joueur a changé depuis son dernier envoi
      if (g.focus) { c.focus({ preventScroll: true }); if (g.sel && g.sel[0] != null) try { c.setSelectionRange(g.sel[0], g.sel[1]); } catch (e) { /* */ } }
    });
    const d = new Map(defilables()); r.defil.forEach(([k, h, g]) => { const e = d.get(k); if (e) { e.scrollTop = h; e.scrollLeft = g; } });
  }
  app.addEventListener("input", (e) => { const i = champs().indexOf(e.target); if (i >= 0) touche.add(cleChamp(e.target, i)); });

  /* ---------- écrans du kit ---------- */
  function ecranCode(z) {
    z.classList.add("milieu");
    const c = el("input", { class: "code", name: "code", maxlength: 4, autocomplete: "off", autocapitalize: "characters", placeholder: "ABCD", "aria-label": "Code de la salle" });
    const go = () => { const v = c.value.toUpperCase().replace(/[^A-Z]/g, ""); if (v.length !== 4) { avis("Le code a 4 lettres"); c.focus(); return; } Q.set("r", v); location.search = "?" + Q; };
    c.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); c.addEventListener("input", () => { if (c.value.replace(/[^a-z]/gi, "").length === 4) go(); });
    z.append(el("h1", null, titre), el("p", null, "Tape le code affiché sur la télé"), c, el("button", { class: "v-bouton grand rouge", onclick: go }, "Rejoindre"));
  }
  function ecranConnexion(z) {
    vues.attente(z, { icone: "🛟", titre: "On rejoint la salle " + code, texte: "Un instant…" });
    const t = setTimeout(() => { z.querySelector("p").textContent = "La télé ne répond pas encore. Vérifie que le jeu est affiché dessus et que son code est bien " + code + "."; z.append(el("button", { class: "v-bouton blanc", onclick: () => { Q.delete("r"); location.search = "?" + Q; } }, "Changer de code")); }, 9000); return () => clearTimeout(t);
  }
  function ecranAmi(z) {
    const moi = S.etat && S.etat.moi, d = !S.identite && derniere(), pris = (id) => S.pris.includes(id) && !(moi && moi.char === id);
    const nom = el("input", { name: "invite", maxlength: 14, placeholder: "Ton prénom", autocomplete: "given-name", value: (d && d.nom) || "" });
    const invite = () => { const n = nom.value.replace(/\s+/g, " ").trim(); if (!n) { avis("Écris ton prénom"); nom.focus(); return; } nom.blur(); rejoindre({ char: null, nom: n }); };
    nom.addEventListener("keydown", (e) => { if (e.key === "Enter") invite(); });
    z.append(...[el("h1", null, "Qui es-tu ?"), d && d.char && !pris(d.char) ? el("button", { class: "v-bouton grand", id: "v-reprendre", onclick: () => rejoindre({ char: d.char }) }, "Je suis encore " + AMI[d.char].nom) : null,
      el("div", { class: "v-grille" }, AMIS.map((a) => el("button", { class: "v-choix-ami" + (pris(a.id) ? " pris" : "") + (moi && moi.char === a.id ? " oui" : ""), "data-ami": a.id, onclick: () => (pris(a.id) ? avis(a.nom + " est déjà pris") : rejoindre({ char: a.id })) }, portrait({ char: a.id, couleur: a.couleur }), el("span", { class: "nom" }, a.nom)))),
      el("h2", null, "Pas dans la liste ?"), nom, el("button", { class: "v-bouton", id: "v-invite", onclick: invite }, "Jouer en invité"), S.choisir ? el("button", { class: "v-bouton blanc petit", onclick: () => { S.choisir = false; dessiner(); } }, "Annuler") : null].filter(Boolean));
  }
  function ecranSalle(z) {
    const m = S.etat, s = m.salle, assez = s.nb >= s.min; z.classList.add("milieu");
    z.append(...[portrait(m.moi, "geant"), el("h1", null, "Tu es dans la partie !"),
      el("p", null, m.moi.chef ? (assez ? pluriel(s.nb, "joueur") + " dans la salle. C'est toi qui lances." : "Encore " + pluriel(s.min - s.nb, "joueur") + " et tu pourras lancer.") : (s.chef || "Quelqu'un") + " lance la partie dès que tout le monde est là."),
      m.moi.chef && s.options.length ? el("div", { class: "v-options-tel v-carte" }, s.options.map((o) => el("div", { class: "v-option" }, el("span", null, o.nom), el("div", { class: "v-segments" + (o.rangs ? " plusieurs" : ""), role: "group" }, o.valeurs.map((v, i) => el("button", { "aria-pressed": String(o.rangs ? o.rangs[i] > 0 : i === o.i), "data-rang": (o.rangs && o.rangs[i]) || null, onclick: () => { vibrer(10); commande({ t: "option", id: o.id, i }); } }, v)))))) : null,
      m.moi.chef ? el("button", { class: "v-bouton grand rouge", id: "v-lancer", disabled: !assez && !s.reprise, onclick: () => { if (paysage) pleinEcran(); vibrer(20); commande({ t: "go" }); } }, s.reprise ? "Reprendre la partie" : "Lancer") : null,
      el("button", { class: "v-bouton petit blanc", id: "v-changer", onclick: () => { S.choisir = true; dessiner(); } }, "Changer de personnage")].filter(Boolean));
  }

  /* ---------- menu ⋯ ---------- */
  let feuille = null;
  function fermerMenu() { if (feuille) { feuille.remove(); feuille = null; } }
  function ouvrirMenu() {
    fermerMenu(); const i = link && link.info(), enJeu = S.etat && S.etat.phase === "jeu" && S.etat.moi.actif, ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    feuille = el("div", { class: "feuille", onclick: (e) => { if (e.target === feuille) fermerMenu(); } }, el("div", null,
      el("p", null, codeOk ? "Salle " + code + (i ? " · " + (i.lien === "direct" ? "connexion directe" : "connexion relayée") + (i.med != null ? ", " + i.med + " ms" : "") : "") : titre),
      codeOk && S.identite && !enJeu ? el("button", { class: "v-bouton", onclick: () => { fermerMenu(); S.choisir = true; dessiner(); } }, "Changer de personnage") : null,
      document.documentElement.requestFullscreen ? el("button", { class: "v-bouton blanc", onclick: () => { document.fullscreenElement ? document.exitFullscreen() : pleinEcran(); fermerMenu(); } }, document.fullscreenElement ? "Quitter le plein écran" : "Plein écran") : null,
      navigator.vibrate ? el("button", { class: "v-bouton blanc", onclick: () => { vibre = !vibre; memoire.ecrire("vibre", vibre ? "1" : "0"); vibrer(40); ouvrirMenu(); } }, vibre ? "Vibrations : oui" : "Vibrations : non") : null,
      ios ? el("p", null, "Plein écran sur iPhone : touche Partager, puis « Sur l'écran d'accueil ».") : null,
      el("button", { class: "v-bouton rouge", onclick: fermerMenu }, "Fermer")));
    app.append(feuille);
  }

  /* ================= stick analogique flottant + 2 boutons =================
     Le stick naît sous le pouce (moitié gauche) et suit le doigt quand il dépasse le rayon : on repart dans l'autre sens sans revenir
     au centre. Moitié droite : le bouton le plus proche du doigt est pressé, pas besoin de viser.
     Envoi 20 fois par seconde tant que ça bouge, tout de suite à chaque appui (répété 2 fois) ; a et b sont des COMPTEURS :
     un paquet perdu est rattrapé par le suivant, aucun appui n'est perdu ni compté deux fois. */
  const etatPad = { q: 0, x: 0, y: 0, a: 0, b: 0, k: 0 };
  function creerStick(z, v0) {
    const base = el("div", { class: "base", hidden: true }), bout = el("div", { class: "bout", hidden: true }), repere = el("div", { class: "repere" }, "Pouce ici"), info = el("div", { class: "info", role: "status" }), bA = el("div", { class: "btn a" }), bB = el("div", { class: "btn b" });
    const g = el("div", { class: "main g" }, repere), d = el("div", { class: "main d" }), pad = el("div", { class: "v-stick" }, g, d, base, bout, bA, bB, info); z.append(pad); z.style.padding = 0;
    let doigt = null, cx = 0, cy = 0, dernier = 0, bouge = false; const appuis = new Map(), renvois = [];
    const envoyer = () => { if (!link) return; etatPad.q = (etatPad.q + 1) & 255; dernier = performance.now(); link.send({ t: "in", q: etatPad.q, x: etatPad.x, y: etatPad.y, a: etatPad.a, b: etatPad.b, k: etatPad.k }, false); };
    const appui = () => { envoyer(); renvois.push(setTimeout(envoyer, 30), setTimeout(envoyer, 90)); };
    const boucle = setInterval(() => { if (bouge || etatPad.k || performance.now() - dernier > 250) envoyer(); }, 50);
    const rayon = () => Math.max(44, Math.min(72, Math.min(innerHeight, innerWidth) * 0.17));
    function placer(x, y) {
      const R = rayon(), o = z.getBoundingClientRect(); let dx = x - cx, dy = y - cy, n = Math.hypot(dx, dy);
      if (n > R) { cx = x - dx / n * R; cy = y - dy / n * R; dx = x - cx; dy = y - cy; n = R; }
      const mort = 0.14, f = n / R, k = f < mort ? 0 : (f - mort) / (1 - mort) / (n || 1), ax = Math.round(dx * k * 100) / 100, ay = Math.round(dy * k * 100) / 100; // zone morte au centre, puis réponse continue de 0 à 1
      base.style.width = base.style.height = R * 2 + 26 + "px"; base.style.left = cx - o.left + "px"; base.style.top = cy - o.top + "px"; bout.style.left = x - o.left + "px"; bout.style.top = y - o.top + "px";
      const net = (ax === 0 && ay === 0) !== (etatPad.x === 0 && etatPad.y === 0); etatPad.x = ax; etatPad.y = ay; bouge = ax !== 0 || ay !== 0; if (net) envoyer();
    }
    function lacherStick() { if (doigt == null) return; doigt = null; base.hidden = bout.hidden = true; repere.hidden = false; const avant = bouge; etatPad.x = etatPad.y = 0; bouge = false; if (avant) appui(); }
    const majBoutons = () => { const s = new Set(appuis.values()), k = (s.has("a") ? 1 : 0) | (s.has("b") ? 2 : 0); bA.classList.toggle("on", !!(k & 1)); bB.classList.toggle("on", !!(k & 2)); etatPad.k = k; };
    function toutLacher() { lacherStick(); if (appuis.size) { appuis.clear(); majBoutons(); appui(); } }
    g.addEventListener("pointerdown", (e) => { e.preventDefault(); if (doigt != null) return; doigt = e.pointerId; try { g.setPointerCapture(doigt); } catch (x) { /* */ } cx = e.clientX; cy = e.clientY; base.hidden = bout.hidden = false; repere.hidden = true; placer(cx, cy); });
    g.addEventListener("pointermove", (e) => { if (e.pointerId === doigt) { e.preventDefault(); placer(e.clientX, e.clientY); } });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) g.addEventListener(t, (e) => { if (e.pointerId === doigt) lacherStick(); });
    d.addEventListener("pointerdown", (e) => {
      e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const loin = (b) => { const r = b.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; };
      const quel = bB.hidden || loin(bA) <= loin(bB) ? "a" : "b"; appuis.set(e.pointerId, quel); etatPad[quel] = (etatPad[quel] + 1) & 255; majBoutons(); appui(); vibrer(12);
    });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) d.addEventListener(t, (e) => { if (appuis.delete(e.pointerId)) { majBoutons(); appui(); } });
    pad.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    const cache = () => { if (document.visibilityState !== "visible") toutLacher(); };
    addEventListener("blur", toutLacher); addEventListener("orientationchange", toutLacher); document.addEventListener("visibilitychange", cache); // appel, notification : rien ne reste enfoncé
    const maj = (v) => { bA.textContent = v.a || "A"; bB.textContent = v.b || ""; bB.hidden = !v.b; bA.classList.toggle("seul", !v.b); info.textContent = v.info || ""; info.hidden = !v.info; };
    maj(v0); envoyer();
    return { maj, fin() { toutLacher(); clearInterval(boucle); renvois.forEach(clearTimeout); envoyer(); removeEventListener("blur", toutLacher); removeEventListener("orientationchange", toutLacher); document.removeEventListener("visibilitychange", cache); } };
  }

  /* Scanner deux fois ouvre deux onglets avec la même identité : le dernier onglet regardé prend la main, l'autre s'arrête
     (page rechargée avec ?double=1 pour couper vraiment sa liaison). */
  const onglet = Math.random().toString(36).slice(2, 10);
  function prendreLaMain() {
    if (document.visibilityState !== "visible") { document.addEventListener("visibilitychange", prendreLaMain, { once: true }); return; }
    memoire.ecrire("onglet", onglet); connecter();
    addEventListener("storage", (e) => { if (e.key === NS + "onglet" && e.newValue && e.newValue !== onglet && !S.double) { S.double = true; Q.set("double", "1"); location.replace(location.pathname + "?" + Q); } });
  }

  /* ---------- démarrage ---------- */
  document.title = "Manette · " + titre;
  const poser = () => { document.body.append(app); dessiner(); if (codeOk && !S.double) prendreLaMain(); };
  if (document.body) poser(); else addEventListener("DOMContentLoaded", poser);
  const manette = { S, pid, code, vibrer, avis, envoyer: (m) => fiable(m), get link() { return link; }, get enAttente() { return attente.length; }, etatPad };
  window.VILLERS_MANETTE = manette; // accès console et tests
  return manette;
}
