/* Balade à Villers — le téléphone. Une seule vue, « marche » : le stick à gauche, les gestes à droite, et au milieu ce que la télé
   raconte (message « ath ») : bouton du lieu, vote, énigme, lettres du coffre. La vue ne change jamais pendant la balade, pour ne pas
   arracher le stick sous le pouce. Le stick réutilise le message « in » du kit et ses compteurs (etatPad), comme la bagarre. */
import { creerManette, el, encre } from "../commun/manette-kit.js";

let recu = null, dernier = null, pos = null, surPos = null, surFaux = null;
const kit = creerManette({
  jeu: "villers", titre: "Balade à Villers", orientation: "libre",
  sur: { message(m) { if (!m) return; if (m.t === "ath") { dernier = m; if (recu) recu(m); } else if (m.t === "pos") { pos = m; if (surPos) surPos(); } else if (m.t === "avis") window.VILLERS_MANETTE.avis(m.txt); else if (m.t === "faux" && surFaux) surFaux(); } },
  vues: { marche }
});

function marche(zone, v, envoyer, o) {
  const app = document.querySelector(".v-app"), K = kit || window.VILLERS_MANETTE, P = K.etatPad; app.classList.add("stick"); zone.style.padding = 0; dernier = null;
  const base = el("div", { class: "base", hidden: true }), bout = el("div", { class: "bout", hidden: true }), repere = el("div", { class: "repere" }, "Pouce ici"), g = el("div", { class: "g" }, repere);
  const bouton = (cls, ic, txt, f) => el("button", { class: "b-btn " + cls, type: "button", onpointerdown: (e) => { e.preventDefault(); o.vibrer(10); f(); } }, el("span", { "aria-hidden": "true" }, ic), txt);
  const geste = (n) => () => envoyer({ t: "geste", g: n }), bVelo = bouton("velo", "🚲", "Vélo", geste("velo")), bSon = bouton("son", "📣", "Klaxon", geste("sonnette"));
  const boutons = el("div", { class: "b-boutons" }, bouton("saut", "", "Sauter", () => { P.a = (P.a + 1) & 255; appui(); }), bVelo, bSon, bouton("salut", "👋", "Salut", geste("salut")), bouton("danse", "🎵", "Danser", geste("danse")));
  const zCtx = el("button", { class: "b-ctx", type: "button", hidden: true, onpointerdown: (e) => { e.preventDefault(); o.vibrer(18); envoyer({ t: "action" }); } }), zHaut = el("div", { class: "b-haut" }), zVote = el("div", { class: "b-vote", hidden: true }), zPlan = el("div", { class: "b-plan", hidden: true });
  const bPlan = el("button", { class: "b-ouvre", type: "button", onclick: () => ouvrirPlan() }, "🗺️ Plan"), zAm = el("span", { class: "b-am" });
  const pad = el("div", { class: "b-pad", style: { "--c": v.couleur, "--encre-c": encre(v.couleur) } }, g, base, bout, boutons, el("div", { class: "b-outils" }, bPlan, zAm), zHaut, zCtx, zVote, zPlan); zone.append(pad);

  /* ---------- envoi : 20 fois par seconde tant que le stick bouge, tout de suite à chaque appui (répété deux fois) ---------- */
  let doigt = null, cx = 0, cy = 0, dernierEnvoi = 0, bouge = false; const renvois = new Set();
  const envoi = () => { const l = K.link; if (!l) return; P.q = (P.q + 1) & 255; dernierEnvoi = performance.now(); l.send({ t: "in", q: P.q, x: P.x, y: P.y, a: P.a, b: P.b, k: 0 }, false); };
  function appui() { envoi(); for (const ms of [30, 90]) { const t = setTimeout(() => { renvois.delete(t); envoi(); }, ms); renvois.add(t); } }
  const boucle = setInterval(() => { if (bouge || performance.now() - dernierEnvoi > 250) envoi(); }, 50);
  const rayon = () => Math.max(44, Math.min(70, Math.min(innerHeight, innerWidth) * 0.165));
  function placer(x, y) {
    const R = rayon(), r = zone.getBoundingClientRect(); let dx = x - cx, dy = y - cy, n = Math.hypot(dx, dy); if (n > R) { cx = x - dx / n * R; cy = y - dy / n * R; dx = x - cx; dy = y - cy; n = R; }
    const f = n / R, k = f < 0.14 ? 0 : (f - 0.14) / 0.86 / (n || 1), ax = Math.round(dx * k * 100) / 100, ay = Math.round(dy * k * 100) / 100;
    base.style.width = base.style.height = R * 2 + 26 + "px"; base.style.left = cx - r.left + "px"; base.style.top = cy - r.top + "px"; bout.style.left = x - r.left + "px"; bout.style.top = y - r.top + "px";
    const net = (ax === 0 && ay === 0) !== (P.x === 0 && P.y === 0); P.x = ax; P.y = ay; bouge = ax !== 0 || ay !== 0; if (net) envoi();
  }
  function lacher() { if (doigt == null) return; doigt = null; base.hidden = bout.hidden = true; repere.hidden = false; const av = bouge; P.x = P.y = 0; bouge = false; if (av) appui(); }
  g.addEventListener("pointerdown", (e) => { e.preventDefault(); if (doigt != null) return; doigt = e.pointerId; try { g.setPointerCapture(doigt); } catch (x) { /* */ } cx = e.clientX; cy = e.clientY; base.hidden = bout.hidden = false; repere.hidden = true; placer(cx, cy); });
  g.addEventListener("pointermove", (e) => { if (e.pointerId === doigt) { e.preventDefault(); placer(e.clientX, e.clientY); } }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) g.addEventListener(t, (e) => { if (e.pointerId === doigt) lacher(); });
  const cache = () => { if (document.visibilityState !== "visible") lacher(); }; pad.addEventListener("touchmove", (e) => { if (!e.target.closest(".b-haut")) e.preventDefault(); }, { passive: false }); addEventListener("blur", lacher); addEventListener("orientationchange", lacher); document.addEventListener("visibilitychange", cache);

  /* ---------- plan de la ville (le module se charge à la première ouverture) ---------- */
  let carte = null, module = null, A = null, cadre = "CENTRE", vise = null;
  async function ouvrirPlan() {
    if (!zPlan.hidden) return fermerPlan(); zPlan.hidden = false; envoyer({ t: "plan", ouvert: true }); zPlan.replaceChildren(el("p", null, "On déplie le plan…"));
    try { module = module || await import("./carte.js"); } catch (e) { zPlan.replaceChildren(el("p", null, "Le plan n'a pas pu s'ouvrir.")); return; } if (zPlan.hidden) return;
    const debout = zone.clientHeight > zone.clientWidth, l = Math.max(200, zone.clientWidth - (debout ? 20 : 250)), h = Math.max(170, zone.clientHeight - (debout ? 208 : 20)), c = el("canvas"), d = Math.min(2.5, devicePixelRatio || 1); vise = null; carte = module.creerCarte({ l, h, ...module[cadre], densite: d }); c.width = carte.toile.width; c.height = carte.toile.height; c.style.width = l + "px"; c.style.height = carte.h + "px"; carte.c = c.getContext("2d"); carte.d = d;
    const onglet = (k, t) => el("button", { class: "b-onglet" + (cadre === k ? " ici" : ""), type: "button", onclick: () => { cadre = k; zPlan.hidden = true; ouvrirPlan(); } }, t); carte.choix = el("div", { class: "b-choix" });
    c.addEventListener("click", (e) => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, q = carte.pastilles.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)[0]; vise = q && q.d < 34 ? q.p : null; o.vibrer(8); choisir(); });
    zPlan.replaceChildren(el("div", { class: "b-onglets" }, onglet("CENTRE", "Le centre"), onglet("CADRE", "Toute la ville")), c, carte.choix, el("button", { class: "v-bouton rouge", type: "button", onclick: fermerPlan }, "Fermer le plan")); choisir();
  }
  /** Toucher un lieu sur le plan propose d'y aller tout de suite : la ville est à sa vraie taille. */
  function choisir() { if (!carte) return; carte.choix.replaceChildren(vise ? el("button", { class: "v-bouton", id: "b-aller", type: "button", onclick: () => { o.vibrer(18); envoyer({ t: "aller", id: vise.id }); fermerPlan(); } }, "Y aller : " + vise.ic + " " + vise.nom) : el("span", null, "Touche un lieu pour y aller.")); dessinerPlan(); }
  function fermerPlan() { if (zPlan.hidden) return; zPlan.hidden = true; carte = null; envoyer({ t: "plan", ouvert: false }); }
  function dessinerPlan() {
    if (!carte) return; const { c, d } = carte; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(carte.toile, 0, 0); c.scale(d, d); if (vise) { c.beginPath(); c.arc(vise.x, vise.y, vise.r + 5, 0, 7); c.lineWidth = 4; c.strokeStyle = "#cf2f3b"; c.stroke(); } if (A && A.ch && A.ch.but) { const [x, y] = carte.px(...A.ch.but); module.epingle(c, x, y, 13, "#cf2f3b", "✕"); }
    if (pos) { for (const [x, z, k] of pos.amis || []) module.epingle(c, ...carte.px(x, z), 6, k); module.epingle(c, ...carte.px(pos.x, pos.z), 10, v.couleur, "★"); }
  }
  surPos = dessinerPlan;

  /* ---------- ce que la télé raconte ---------- */
  let sVote = "", sHaut = "", mot = [];
  function dessinerHaut() {
    const h = A.ch, s = JSON.stringify([h, mot]); if (s === sHaut) return; sHaut = s; pad.classList.toggle("chasse", !!h); zHaut.hidden = !h; if (!h) return;
    const tete = el("div", { class: "tete" }, el("b", { style: { background: h.coul } }, h.eq || h.titre), el("span", null, h.phase === "etape" ? `${h.i + 1} / ${h.n}` : "", " · " + h.pts + " pts"));
    if (h.phase === "mot") { // remettre les lettres dans l'ordre
      const reste = h.lettres.map((l, i) => [l, i]).filter(([, i]) => !mot.includes(i)); zHaut.replaceChildren(tete, el("p", null, "Quel est le mot du coffre ?"), el("div", { class: "mot" }, h.lettres.map((_, k) => el("button", { class: "case" + (mot[k] == null ? "" : " pleine"), type: "button", onclick: () => { mot.splice(k); dessinerHaut(); } }, mot[k] == null ? "" : h.lettres[mot[k]]))),
        el("div", { class: "mot" }, reste.map(([l, i]) => el("button", { class: "lettre", type: "button", onclick: () => { mot.push(i); o.vibrer(10); if (mot.length === h.lettres.length) envoyer({ t: "mot", mot: mot.map((k) => h.lettres[k]).join("") }); dessinerHaut(); } }, l)))); return; }
    const aide = h.attente == null ? null : h.attente > 0 ? el("button", { class: "b-indice", type: "button", disabled: true }, "Un indice dans " + h.attente + " s") : el("button", { class: "b-indice", type: "button", onclick: () => { o.vibrer(12); envoyer({ t: "indice" }); } }, "💡 " + (h.nInd < 2 ? "Un indice" : h.nInd === 2 ? "Le thermomètre" : "Montre sur le plan") + " (−10)");
    zHaut.replaceChildren(...[tete, el("p", { class: "enigme" }, h.enigme || (h.coffre ? "Le coffre vous attend : " + h.coffre + "." : "")), ...h.ind.map((t) => el("p", { class: "ind" }, "💡 " + t)), h.but ? el("p", { class: "ind" }, "📍 C'est marqué sur le plan.") : null, h.chaud ? el("p", { class: "chaud", "data-t": h.chaud }, "🌡️ " + h.chaud[0].toUpperCase() + h.chaud.slice(1)) : null, aide].filter(Boolean));
  }
  function dessinerVote() {
    const q = A.vote, s = JSON.stringify(q); if (s === sVote) return; const neuf = q && zVote.hidden; sVote = s; zVote.hidden = !q; if (!q) return; if (neuf) fermerPlan();
    const rep = (oui) => () => { o.vibrer(15); envoyer({ t: "vote", oui }); };
    zVote.replaceChildren(el("div", { class: "carte" }, el("span", { class: "ic" }, q.ic), el("b", null, q.titre), el("p", null, (q.qui || "Quelqu'un") + " propose " + q.nom), el("div", { class: "rep" }, el("button", { class: "v-bouton vert" + (q.moi === true ? " choisi" : ""), id: "b-oui", type: "button", onclick: rep(true) }, "On y va !"), el("button", { class: "v-bouton blanc" + (q.moi === false ? " choisi" : ""), id: "b-non", type: "button", onclick: rep(false) }, "Pas maintenant"))));
  }
  recu = (m) => {
    const av = A; A = m; if (!m.ch || m.ch.phase !== "mot") mot = []; zCtx.hidden = !m.ctx; if (m.ctx) { const t = (m.ctx.ic ? m.ctx.ic + " " : "") + m.ctx.txt; if (zCtx.textContent !== t) { zCtx.textContent = t; o.vibrer(m.ctx.fort ? [30, 30, 30] : 12); } zCtx.classList.toggle("fort", m.ctx.fort); }
    bVelo.classList.toggle("actif", m.velo); bVelo.lastChild.textContent = m.velo ? "À pied" : "Vélo"; bSon.firstChild.textContent = m.velo ? "🔔" : "📣"; bSon.lastChild.textContent = m.velo ? "Sonnette" : "Klaxon"; zAm.textContent = "🐚 " + m.am + "/30"; dessinerHaut(); dessinerVote(); if (carte && (!av || JSON.stringify(av.ch && av.ch.but) !== JSON.stringify(m.ch && m.ch.but))) dessinerPlan();
  };
  surFaux = () => { mot = []; dessinerHaut(); o.vibrer([90, 40, 90]); K.avis("Ce n'est pas le bon mot (−5)"); };
  recu({ ctx: null, vote: null, ch: null, velo: false, am: 0 }); envoyer({ t: "pret" }); envoi();
  return () => { recu = surPos = surFaux = null; lacher(); clearInterval(boucle); renvois.forEach(clearTimeout); envoi(); removeEventListener("blur", lacher); removeEventListener("orientationchange", lacher); document.removeEventListener("visibilitychange", cache); app.classList.remove("stick"); };
}
