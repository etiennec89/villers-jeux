/* La Bagarre des Cabines — le téléphone. Deux vues : « prepa » (style et scène) et « bagarre » (stick et trois boutons).
   La manette réutilise le message « in » du kit et ses compteurs (etatPad) : a = Sauter, b = Taper + 16 × Action (voir regles.js,
   separer), k = boutons tenus (1 = Sauter, 2 = Action). La vue ne change pas pendant un match : jauge, vies et objet arrivent en messages « ath ». */
import { creerManette, el, encre } from "../commun/manette-kit.js";
import { STYLES, STYLE, EQUIPES, OBJETS, PAR_ACTION, TENU_BOUCLIER } from "./regles.js";
import { SCENES } from "./scenes.js";

let ath = null, dernierAth = null;
const M = creerManette({
  jeu: "bagarre", titre: "La Bagarre des Cabines", orientation: "paysage",
  sur: { message(m) { if (m && m.t === "ath") { dernierAth = m; if (ath) ath(m); } } },
  vues: { prepa, bagarre }
});

function prepa(zone, v, envoyer, o) {
  dernierAth = null; const bouge = (m) => { envoyer(m); o.vibrer(12); }, eq = v.equipe != null ? EQUIPES[v.equipe] : null;
  zone.append(el("h1", null, v.pret ? "C'est noté !" : "Ton style"), eq ? el("div", { class: "m-equipe", style: { background: eq.couleur } }, eq.nom) : "",
    el("div", { class: "m-styles", role: "group", "aria-label": "Style de combat" }, STYLES.map((s) => el("button", { class: "m-style" + (s.id === v.style ? " oui" : ""), "data-style": s.id, "aria-pressed": String(s.id === v.style), disabled: v.pret, onclick: () => bouge({ t: "style", style: s.id }) }, el("span", { class: "ti" }, el("span", { class: "ic", "aria-hidden": "true" }, s.icone), el("b", null, s.nom)), el("small", null, s.plus)))),
    el("h2", null, "On se bat où ?"),
    el("div", { class: "m-scenes" }, SCENES.map((s, i) => el("button", { class: "m-scene" + (s.id === v.scene ? " oui" : ""), "data-scene": s.id, "aria-pressed": String(s.id === v.scene), onclick: () => bouge({ t: "scene", scene: s.id }) }, s.nom, v.votes[i] ? el("i", null, v.votes[i]) : null))),
    el("div", { class: "bas" }, el("button", { class: "v-bouton grand " + (v.pret ? "blanc" : "rouge"), id: "m-pret", onclick: () => bouge({ t: "pret", oui: !v.pret }) }, v.pret ? "Attends, je change" : "Prêt !")));
}

function bagarre(zone, v, envoyer, o) {
  const app = document.querySelector(".v-app"); app.classList.add("stick"); zone.style.padding = 0;
  const P = M ? M.etatPad : window.VILLERS_MANETTE.etatPad, st = STYLE[v.style], q = window.VILLERS_MANETTE;
  const base = el("div", { class: "base", hidden: true }), bout = el("div", { class: "bout", hidden: true }), repere = el("div", { class: "repere" }, "Pouce ici");
  const bT = el("div", { class: "m-btn t" }, "Taper"), bS = el("div", { class: "m-btn s" }, "Sauter"), bG = el("div", { class: "m-btn b" }, "Bouclier"), tP = el("span", null, "Roulade"), sP = el("small", null, "ou ramasser"), bP = el("div", { class: "m-btn p" }, tP, sP), B = { t: bT, s: bS, p: bP, b: bG };
  const gts = Array.from({ length: 10 }, () => el("i")), jauge = el("span", { class: "gt", "data-n": "0" }, gts), score = el("span"), info = el("div", { class: "m-info" });
  const g = el("div", { class: "g" }, repere), d = el("div", { class: "d" }), pad = el("div", { class: "m-pad", style: { "--c": v.couleur, "--encre-c": encre(v.couleur) } }, g, d, base, bout, bP, bG, bS, bT, el("div", { class: "m-etat" }, jauge, score), info); zone.append(pad);
  let doigt = null, cx = 0, cy = 0, dernier = 0, bouge = false, infoT = 0; const doigts = new Map(), renvois = new Set();

  /* ---------- envoi : tout de suite à chaque appui (répété deux fois), 30 fois par seconde tant que le stick bouge (20 par le relais) ---------- */
  const envoi = () => { const l = q.link; if (!l) return; P.q = (P.q + 1) & 255; dernier = performance.now(); l.send({ t: "in", q: P.q, x: P.x, y: P.y, a: P.a, b: P.b, k: P.k }, false); };
  const appui = () => { envoi(); for (const ms of [25, 70]) { const t = setTimeout(() => { renvois.delete(t); envoi(); }, ms); renvois.add(t); } };
  const boucle = setInterval(() => { const age = performance.now() - dernier, direct = q.link && q.link.direct && q.link.direct(); if (((bouge || P.k) && age > (direct ? 28 : 46)) || age > 250) envoi(); }, 16);
  const dire = (t, ms = 5000) => { info.textContent = t; info.hidden = !t; clearTimeout(infoT); if (t && ms) infoT = setTimeout(() => { info.hidden = true; }, ms); };

  /* ---------- stick flottant ---------- */
  const rayon = () => Math.max(42, Math.min(66, Math.min(innerHeight, innerWidth) * 0.155));
  function placer(x, y) {
    const R = rayon(), r = zone.getBoundingClientRect(); let dx = x - cx, dy = y - cy, n = Math.hypot(dx, dy); if (n > R) { cx = x - dx / n * R; cy = y - dy / n * R; dx = x - cx; dy = y - cy; n = R; }
    const f = n / R, k = f < 0.16 ? 0 : (f - 0.16) / 0.84 / (n || 1), ax = Math.round(dx * k * 100) / 100, ay = Math.round(dy * k * 100) / 100;
    base.style.width = base.style.height = R * 2 + 26 + "px"; base.style.left = cx - r.left + "px"; base.style.top = cy - r.top + "px"; bout.style.left = x - r.left + "px"; bout.style.top = y - r.top + "px";
    const net = Math.abs(ax - P.x) > 0.35 || Math.abs(ay - P.y) > 0.35 || (ax === 0 && ay === 0) !== (P.x === 0 && P.y === 0); P.x = ax; P.y = ay; bouge = ax !== 0 || ay !== 0; if (net) envoi(); // un changement franc part sans attendre
  }
  function lacher() { if (doigt == null) return; doigt = null; base.hidden = bout.hidden = true; repere.hidden = false; const av = bouge; P.x = P.y = 0; bouge = false; if (av) appui(); }
  g.addEventListener("pointerdown", (e) => { e.preventDefault(); if (doigt != null) return; doigt = e.pointerId; try { g.setPointerCapture(doigt); } catch (x) { /* */ } cx = e.clientX; cy = e.clientY; base.hidden = bout.hidden = false; repere.hidden = true; placer(cx, cy); });
  g.addEventListener("pointermove", (e) => { if (e.pointerId === doigt) { e.preventDefault(); placer(e.clientX, e.clientY); } });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) g.addEventListener(t, (e) => { if (e.pointerId === doigt) lacher(); });

  /* ---------- boutons : le plus proche du doigt est pressé ; glisser d'un bouton à l'autre presse le suivant ---------- */
  const proche = (e) => { let b = "t", n = 1e9; for (const k in B) { const r = B[k].getBoundingClientRect(), x = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (x < n) { n = x; b = k; } } return [b, n]; };
  const tenus = () => { const s = new Set(doigts.values()); for (const k in B) B[k].classList.toggle("on", s.has(k)); P.k = (s.has("s") ? 1 : 0) | (s.has("p") ? 2 : 0) | (s.has("b") ? TENU_BOUCLIER : 0); };
  const presser = (id, k) => { doigts.set(id, k); if (k === "s") P.a = (P.a + 1) & 255; else P.b = (P.b + (k === "t" ? 1 : PAR_ACTION)) & 255; tenus(); appui(); o.vibrer(10); };
  d.addEventListener("pointerdown", (e) => { e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (x) { /* */ } presser(e.pointerId, proche(e)[0]); });
  d.addEventListener("pointermove", (e) => { if (!doigts.has(e.pointerId)) return; const [k, n] = proche(e); if (k !== doigts.get(e.pointerId) && n < -8) presser(e.pointerId, k); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) d.addEventListener(t, (e) => { if (doigts.delete(e.pointerId)) { tenus(); appui(); } });
  function toutLacher() { lacher(); if (doigts.size) { doigts.clear(); tenus(); appui(); } }
  const cache = () => { if (document.visibilityState !== "visible") toutLacher(); };
  pad.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false }); addEventListener("blur", toutLacher); addEventListener("orientationchange", toutLacher); document.addEventListener("visibilitychange", cache);

  /* ---------- ce que la télé raconte ---------- */
  let avant = {};
  ath = (m) => {
    jauge.dataset.n = m.g; gts.forEach((x, k) => x.classList.toggle("on", k < m.g)); score.textContent = v.mode === "vies" ? (m.sc > 0 ? m.sc + (m.sc > 1 ? " vies" : " vie") : "sorti") : (m.sc > 0 ? "+" : m.sc < 0 ? "−" : "") + Math.abs(m.sc) + (Math.abs(m.sc) > 1 ? " points" : " point");
    if (m.o !== avant.o) { bP.classList.toggle("objet", !!m.o); tP.textContent = m.o ? "Lancer" : "Roulade"; sP.textContent = m.o ? OBJETS[m.o].nom : "ou ramasser"; if (m.o) o.vibrer(25); }
    if (m.e !== avant.e) { if (m.e === "mouette") dire("Tu es une mouette : vole et tape pour lâcher des gouttes", 0); else if (m.e === "bouee") dire("Bouge ou saute pour quitter la bouée", 3500); else if (avant.e) dire(""); }
    if (m.g >= 9 && !(avant.g >= 9)) { dire("Tu es une éponge ! Au prochain gros coup, BAM ! Vite, ton bouclier", 4500); o.vibrer([30, 60, 30]); }; avant = m;
  };
  ath(dernierAth || { g: 0, sc: v.vies || 0, o: null, e: "" }); dire("Taper + une direction : 4 coups différents. " + st.nom + " : " + st.plus + ".", 9000); envoi(); envoyer({ t: "jauge" });
  return () => { ath = null; toutLacher(); clearInterval(boucle); clearTimeout(infoT); renvois.forEach(clearTimeout); envoi(); removeEventListener("blur", toutLacher); removeEventListener("orientationchange", toutLacher); document.removeEventListener("visibilitychange", cache); app.classList.remove("stick"); };
}
