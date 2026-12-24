/* Jeux de plein air : le déroulement d'une partie, le même pour le tennis, la régate, la pêche et le trémail.
   charge → règle (tout le monde appuie sur A, ou 12 s) → 3, 2, 1 → jeu → « Terminé ! » → podium.

   creerJeuAir({
     jeu, titre, accroche, min, max, options, DT,
     regle(G) → { picto, nom, texte, geste }              la règle en une phrase
     completer(n, options) → nombre de joueurs voulu      des robots en plus, s'il manque du monde (facultatif)
     creer(G, memo) → E                                   l'état du jeu, pur : E.evts (évènements du pas), E.fini
     avancer(E, entrees) ; piloter(E, i) → entrée ; memo(E) (facultatif, pour reprendre si la télé est rechargée)
     resultat(E) → [{ i, points, note, rang }]
     scene() → import("./scene.js") : creerScene(canvas) → { personnages(J), monter(E, J), image(E, dt, etape), tete(i) → { x, y }, evenement(e) }
     vue(j, i, G) → ce que montre le téléphone ; etat(E, i) → texte court sous le portrait (puces: false pour s'en passer)
     evenement(e, K) ; affichage(E, dt, K) ; chrono(E) → secondes qui restent, ou null ; message(j, i, m, G)
   })
   Une entrée = { x, z, a, b, ta, tb } : x vers la droite, z vers le bas de l'écran ; a, b = appui neuf (0 ou 1) ; ta, tb = tenu.
   Adresse, pour les essais : ?vite=1 (règle et décompte courts)  ?graine=7 */
import { creerSalle, el, portrait, encre, AMIS } from "../partie.js";
import { musique } from "../../plage/sons.js";
export { el, portrait, encre };
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), VITE = Q.get("vite") === "1", T = VITE ? { regle: 1.5, min: 0.3, compte: 1.2, fin: 0.8 } : { regle: 12, min: 2, compte: 3, fin: 2.4 };

export function creerJeuAir(def) {
  const zone = $("jeu"), DT = def.DT || 1 / 60; let G = null, scene = null, attente = null, raf = 0, avant = 0, finCarton = 0, puces = [];
  const salle = creerSalle({
    jeu: def.jeu, titre: def.titre, accroche: def.accroche, min: def.min || 1, max: def.max || 8, bots: true, options: def.options,
    sur: {
      lancer: (J, o) => demarrer(J, o, null), reprendre: (J, o, m) => demarrer(J, o, m),
      message(j, m) { if (!G) return; const i = G.J.indexOf(j); if (def.message && def.message(j, i, m, G)) return; if (m.t === "pret") pret(j); },
      entree(j, e) { const d = j.d; d.x = e.x; d.z = e.y; d.ta = e.ta; d.tb = e.tb; if (e.a) { d.a = Math.min(2, (d.a || 0) + e.a); if (G && G.etape === "regle") pret(j); } if (e.b) d.b = Math.min(2, (d.b || 0) + e.b); },
      arrivee(j) { salle.annonce(j.nom + " est de retour"); }, depart(j) { Object.assign(j.d, { x: 0, z: 0, a: 0, b: 0, ta: false, tb: false }); salle.annonce(j.nom + " a perdu le réseau : un robot garde sa place"); },
      retour: arreter
    }
  });
  const K = { salle, carton, bulle, tel, son, vues, get G() { return G; }, get scene() { return scene; } };
  const charger = () => (attente ||= def.scene().then((m) => (scene = m.creerScene($("vue")))));

  function demarrer(J, options, reprise) {
    arreter(); const L = J.slice(), voulu = def.completer ? def.completer(L.length, options) : L.length, graine = reprise ? reprise.graine : +Q.get("graine") || (Math.random() * 1e9) | 0;
    const libres = AMIS.filter((a) => a.id !== "cesar" && a.id !== "calvin" && !L.some((j) => j.char === a.id)); for (let k = 0; L.length < voulu; k++) { const a = libres[(graine + k * 7) % libres.length] || AMIS[k]; L.push({ cle: "renfort" + k, type: "bot", char: a.id, nom: a.nom, couleur: a.couleur, img: a.img, numero: 0, connecte: true, score: 0, d: {}, renfort: true }); }
    G = { J: L, options, graine, etape: "charge", t: 0, acc: 0, prets: new Set(), memoT: 0, infos: 0 }; const moi = G; zone.hidden = false; $("regle").hidden = $("chrono").hidden = true; $("puces").replaceChildren(); $("bulles").replaceChildren(); if ($("plus")) $("plus").replaceChildren();
    const at = el("div", { id: "attente" }, def.attente || "On prépare le terrain…"); zone.append(at); salle.vueTous({ type: "attente", titre: def.attente || "On prépare le terrain…", icone: def.picto || "🏖️" });
    G.E = def.creer(G, reprise && reprise.memo);
    charger().then((s) => Promise.race([s.personnages(L), new Promise((r) => setTimeout(r, 15000))])).then(() => { at.remove(); if (G !== moi) return; scene.monter(G.E, L); avant = 0; presenter(); cancelAnimationFrame(raf); raf = requestAnimationFrame(image); })
      .catch((e) => { console.error("[" + def.jeu + "] décor :", e); at.textContent = "Le jeu n'a pas pu s'afficher (3D indisponible sur cet écran)."; });
  }
  function arreter() { cancelAnimationFrame(raf); musique.arreter(); G = null; zone.hidden = true; $("carton").hidden = true; const a = $("attente"); if (a) a.remove(); }

  const humains = () => G.J.filter((j) => j.type === "clavier" || (j.type === "tel" && j.connecte));
  function presenter() {
    const r = def.regle(G); G.etape = "regle"; G.t = 0; $("regle").replaceChildren(el("div", { class: "picto", "aria-hidden": "true" }, r.picto), el("div", null, el("h2", null, r.nom), el("p", null, r.texte), el("p", { class: "geste" }, r.geste), el("p", { class: "prets" }))); $("regle").hidden = false; majPrets();
    vues(); if (def.puces !== false) dessinerPuces(); salle.son("vague"); if (def.musique !== 0) musique.jouer(1, def.musique || 0.45);
  }
  function pret(j) { if (!G || G.etape !== "regle" || G.prets.has(j.cle)) return; G.prets.add(j.cle); salle.son("clic", G.prets.size); majPrets(); }
  function majPrets() { const H = humains(), k = H.filter((j) => G.prets.has(j.cle)).length; $("regle").querySelector(".prets").textContent = !H.length ? "" : k < H.length ? (H.length > 1 ? k + " sur " + H.length + " prêts · " : "") + "Appuie sur « " + (def.boutonA || "A") + " » quand tu es prêt" + (G.J.some((j) => j.type === "clavier") ? " (clavier : Espace ou E)" : "") : "C'est parti !"; }
  function vues(seul) { G.J.forEach((j, i) => { if (j.type === "tel" && (!seul || seul === j)) salle.vue(j, def.vue(j, i, G)); }); }
  function compter() { G.etape = "compte"; G.t = 0; G.dit = 0; $("regle").hidden = true; }
  function partir() { G.etape = "jeu"; G.t = 0; carton(def.depart || "Partez !", 0.9, "jaune"); salle.son("lancer"); G.J.forEach((j, i) => { j.d.a = j.d.b = 0; tel(i, 40); }); }
  function terminer() { G.etape = "fin"; G.t = 0; $("chrono").hidden = true; carton(def.fini || "Terminé !", T.fin); salle.son("temps"); G.J.forEach((j, i) => tel(i, [60, 40, 60])); }
  function podium() {
    const J = G.J, r = def.resultat(G.E).filter((x) => !J[x.i].renfort); cancelAnimationFrame(raf); musique.arreter(); zone.hidden = true;
    salle.resultats({ titre: def.podium || "Le podium", classement: r.map((x) => ({ cle: J[x.i].cle, points: x.points, note: x.note })) });
  }
  const lire = (j, i) => { if (j.type === "bot" || (j.type === "tel" && !j.connecte)) return def.piloter(G.E, i); const d = j.d, e = { x: d.x || 0, z: d.z || 0, a: d.a ? 1 : 0, b: d.b ? 1 : 0, ta: !!d.ta, tb: !!d.tb }; if (d.a) d.a--; if (d.b) d.b--; return e; };
  function image(t) {
    if (!G) return; raf = requestAnimationFrame(image); const dt = Math.min(0.1, avant ? (t - avant) / 1000 : DT); avant = t; G.t += dt; const E = G.E;
    if (G.etape === "regle") { const H = humains(); if ((H.length && H.every((j) => G.prets.has(j.cle)) && G.t > T.min) || G.t > T.regle) compter(); }
    else if (G.etape === "compte") { const n = Math.floor(G.t / T.compte * 3); if (n >= 3) partir(); else if (G.dit <= n) { G.dit = n + 1; carton(String(3 - n), T.compte / 3); salle.son("tic"); } }
    else if (G.etape === "jeu") {
      G.acc = Math.min(0.2, G.acc + dt * (window.AIR_VITE || 1)); let garde = 12 * (window.AIR_VITE || 1); while (G.acc >= DT && !E.fini && garde--) { G.acc -= DT; def.avancer(E, G.J.map(lire)); for (const e of E.evts) { scene.evenement(e); if (def.evenement) def.evenement(e, K); } }
      afficher(dt); G.memoT += dt; if (def.memo && G.memoT > 2) { G.memoT = 0; salle.memoriser({ graine: G.graine, memo: def.memo(E) }); } if (E.fini) terminer();
    } else if (G.etape === "fin" && G.t > T.fin) return podium();
    scene.image(E, dt, G.etape, G.acc / DT); if (finCarton && performance.now() > finCarton) { $("carton").hidden = true; finCarton = 0; }
  }
  /* ---------- affichages ---------- */
  function carton(texte, s = 1, classe = "") { const c = $("carton"); c.className = classe; c.replaceChildren(el("span", null, texte)); c.hidden = false; finCarton = performance.now() + s * 1000; }
  function bulle(i, texte, c, grand) { const p = typeof i === "number" ? scene.tete(i) : i, B = $("bulles"); if (!p) return; if (B.children.length > 18) B.firstChild.remove(); B.append(el("div", { class: "bulle" + (grand ? " grande" : ""), style: { left: p.x + "px", top: p.y + "px", "--f": c || "#fff8e8" }, onanimationend: (e) => e.target.remove() }, texte)); }
  function tel(i, motif) { const j = G && G.J[i]; if (j && j.type === "tel") salle.vibrer(j, motif); }
  const quand = {}; function son(nom, h = 0, garde = 70) { const t = performance.now(); if (t - (quand[nom] || 0) < garde) return; quand[nom] = t; salle.son(nom, h); }
  function dessinerPuces() { const z = $("puces"); z.className = G.J.length > 8 ? "serre" : ""; puces = G.J.map((j, i) => { const val = el("span", { class: "val" }), e = el("div", { class: "puce", style: { "--c": j.couleur, "--e": encre(j.couleur) } }, el("span", { class: "num" }, String(j.numero || i + 1)), portrait(j), val); return { e, val, j }; }); z.replaceChildren(...puces.map((p) => p.e)); majPuces(); }
  function majPuces() { const E = G.E, v = G.J.map((_, i) => def.valeur(E, i)), m = Math.max(...v), tete = v.filter((x) => x === m).length === 1 && G.etape === "jeu"; puces.forEach((p, i) => { const t = def.etat(E, i); if (p.val.textContent !== t) p.val.textContent = t; p.e.classList.toggle("tete", tete && v[i] === m); p.e.classList.toggle("absent", p.j.type === "tel" && !p.j.connecte); }); }
  function afficher(dt) {
    const E = G.E, c = $("chrono"), n = def.chrono ? def.chrono(E) : null; c.hidden = n == null; if (n != null) { const s = Math.max(0, Math.ceil(n)), txt = s > 99 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : String(s); if (c.textContent !== txt) { c.textContent = txt; if (s <= 5 && s > 0) salle.son("tac"); } c.style.setProperty("--reste", Math.max(0, n / (E.duree || 60))); c.classList.toggle("presse", s <= 5); c.classList.toggle("long", txt.length > 2); }
    if (def.affichage) def.affichage(E, dt, K); G.infos += dt; if (G.infos < 0.2) return; G.infos = 0; if (def.puces !== false) majPuces(); G.J.forEach((j, i) => { j.score = def.valeur ? def.valeur(E, i) : 0; });
  }
  window.AIR = { get G() { return G; }, get E() { return G && G.E; }, salle, get scene() { return scene; } }; return K;
}
