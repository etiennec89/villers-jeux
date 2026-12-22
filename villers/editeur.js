// Atelier de chasse : on écrit ses énigmes et on les place sur le plan. Tout est gardé dans ce navigateur (chasse.js : lireChasses,
// ecrireChasses) et s'échange par fichier. La chasse affichée est celle que la balade joue avec « Trésor : Le mien ».
//   Glisser le plan pour se déplacer, molette ou + et − pour zoomer, cliquer pour poser l'étape choisie, glisser un numéro pour le bouger.
import { creerCarte, epingle, CADRE } from "./carte.js";
import { PARCOURS, MAX_ETAPES, lireChasses, ecrireChasses, valider, sansAccent } from "./chasse.js";
import { LIEUX } from "./plan.js";
import { atteignable, placeProche } from "./collisions.js";

const $ = (s) => document.querySelector(s), borne = (v, a, b) => Math.min(b, Math.max(a, v)), copie = (o) => JSON.parse(JSON.stringify(o));
const h = (t, a = {}, ...e) => { const n = document.createElement(t); for (const k in a) k.startsWith("on") ? n.addEventListener(k.slice(2), a[k]) : a[k] === true ? n.setAttribute(k, "") : a[k] !== false && a[k] != null && n.setAttribute(k, a[k]); n.append(...e.filter((x) => x != null)); return n; };
const vide = () => ({ titre: "Ma chasse au trésor", mot: "", etapes: [neuve()], coffre: null, final: "" }), neuve = () => ({ nom: "", enigme: "", indices: ["", ""], lieu: "" });
let S = lireChasses(), choix = 0, garde = true; if (!S.liste.length) S = { liste: [vide()], choisie: 0 };   // choix = numéro d'étape, ou "coffre"
const C = () => S.liste[S.choisie], point = (k) => (k === "coffre" ? C().coffre : C().etapes[k]), place = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
const mettreEnForme = (o) => ({ titre: String(o.titre || ""), mot: String(o.mot || ""), final: String(o.final || ""), coffre: place(o.coffre) ? { nom: "", lieu: "", ...o.coffre } : null, etapes: (Array.isArray(o.etapes) ? o.etapes : []).slice(0, MAX_ETAPES).map((e) => ({ ...neuve(), ...e, indices: [0, 1].map((i) => String((e.indices || [])[i] || "")) })) });
S.liste = S.liste.map(mettreEnForme);

/* ---------- plan : une vue (centre, largeur en mètres) redessinée à chaque zoom ---------- */
const toile = $("#plan"), cadre = toile.parentElement, large0 = CADRE.x1 - CADRE.x0; let V = { x: (CADRE.x0 + CADRE.x1) / 2, z: (CADRE.z0 + CADRE.z1) / 2, l: large0 }, carte = null, demande = 0;
function refaire() { // la carte est dessinée un peu plus grande que la vue, pour glisser sans la refaire
  const L = cadre.clientWidth, H = cadre.clientHeight; if (!L || !H) return; V.l = borne(V.l, 90, large0 * 1.25); const m = V.l, n = m * H / L; V.x = borne(V.x, CADRE.x0, CADRE.x1); V.z = borne(V.z, CADRE.z0, CADRE.z1);
  carte = creerCarte({ l: L, h: H, x0: V.x - m / 2, x1: V.x + m / 2, z0: V.z - n / 2, z1: V.z + n / 2, texte: L > 700 || m < 400 ? 13 : 0, densite: Math.min(2, devicePixelRatio || 1) }); toile.width = carte.toile.width; toile.height = carte.toile.height; dessiner();
}
const plusTard = () => { cancelAnimationFrame(demande); demande = requestAnimationFrame(refaire); };
function dessiner() {
  if (!carte) return; const c = toile.getContext("2d"), d = carte.toile.width / carte.l; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(carte.toile, 0, 0); c.scale(d, d);
  const pts = [...C().etapes, C().coffre].filter(place).map((p) => carte.px(p.x, p.z)); if (pts.length > 1) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.setLineDash([9, 7]); c.lineWidth = 3; c.strokeStyle = "#cf2f3bcc"; c.stroke(); c.setLineDash([]); }
  const e = (k, t) => { const p = point(k); if (!place(p)) return; const [x, y] = carte.px(p.x, p.z), ici = k === choix; if (ici) { c.beginPath(); c.arc(x, y, 23, 0, 7); c.fillStyle = "#ffc93399"; c.fill(); } epingle(c, x, y, ici ? 16 : 13, k === "coffre" ? "#c08a00" : "#cf2f3b", t); }; C().etapes.forEach((_, i) => e(i, String(i + 1))); e("coffre", "★");
  const p = point(choix); $("#consigne").textContent = (place(p) ? "Glisse le repère pour déplacer " : "Clique sur le plan pour placer ") + (choix === "coffre" ? "le coffre" : "l'étape " + (choix + 1));
}
const surToile = (e) => { const r = toile.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const repereA = (x, y) => ["coffre", ...C().etapes.map((_, i) => i).reverse()].find((k) => { const p = point(k); if (!place(p)) return false; const q = carte.px(p.x, p.z); return Math.hypot(q[0] - x, q[1] - y) < 20; });
function poser(k, m, final) {
  const p = placeProche(m.x, m.z); if (final && !p) { dire("On ne peut pas marcher à cet endroit : choisis un point plus près d'une rue."); return dessiner(); } const q = p || m;
  if (k === "coffre") C().coffre = { nom: "", lieu: "", ...C().coffre, ...q }; else Object.assign(C().etapes[k], q);
  if (final) { const o = point(k), l = LIEUX.find((x) => Math.hypot(x.x - q.x, x.z - q.z) < 13); if (!o.nom && l) o.nom = l.nom; noter(); remplir(); } dessiner();
}
let tenu = null; const doigts = new Map();
toile.addEventListener("pointerdown", (e) => { toile.setPointerCapture(e.pointerId); const [x, y] = surToile(e); doigts.set(e.pointerId, [x, y]); if (doigts.size > 1) { tenu = null; return; } const k = repereA(x, y); tenu = { x, y, k, v: { ...V }, bouge: false, avant: k === undefined ? null : copie(point(k)) }; if (k !== undefined) { choisir(k, true); } });
toile.addEventListener("pointermove", (e) => {
  const [x, y] = surToile(e); if (!doigts.has(e.pointerId)) { toile.style.cursor = carte && repereA(x, y) !== undefined ? "grab" : "crosshair"; return; }
  if (doigts.size === 2) { const a = [...doigts.values()], av = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); doigts.set(e.pointerId, [x, y]); const b = [...doigts.values()], ap = Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]); if (av > 5 && ap > 5) { V.l *= av / ap; plusTard(); } return; }
  doigts.set(e.pointerId, [x, y]); if (!tenu) return; if (Math.hypot(x - tenu.x, y - tenu.y) > 5) tenu.bouge = true; if (!tenu.bouge) return;
  if (tenu.k !== undefined) poser(tenu.k, carte.monde(x, y), false); else { V.x = tenu.v.x - (x - tenu.x) * V.l / cadre.clientWidth; V.z = tenu.v.z - (y - tenu.y) * V.l / cadre.clientWidth; plusTard(); }
});
const fin = (e) => { if (!doigts.delete(e.pointerId) || !tenu) return; const t = tenu, [x, y] = surToile(e); tenu = null; if (e.type === "pointercancel") { if (t.avant) Object.assign(point(t.k), t.avant); return dessiner(); } if (t.k !== undefined) { if (t.bouge) poser(t.k, carte.monde(x, y), true); } else if (!t.bouge) poser(choix, carte.monde(x, y), true); };
toile.addEventListener("pointerup", fin); toile.addEventListener("pointercancel", fin);
function zoomer(f, x = cadre.clientWidth / 2, y = cadre.clientHeight / 2) { if (!carte) return; const a = carte.monde(x, y), l = borne(V.l * f, 90, large0 * 1.25), k = l / V.l; V = { x: a.x + (V.x - a.x) * k, z: a.z + (V.z - a.z) * k, l }; plusTard(); }
toile.addEventListener("wheel", (e) => { e.preventDefault(); zoomer(Math.exp(borne(e.deltaY, -200, 200) * 0.0016), ...surToile(e)); }, { passive: false });
$("#plus").onclick = () => zoomer(0.66); $("#moins").onclick = () => zoomer(1.5); $("#tout").onclick = () => { V = { x: (CADRE.x0 + CADRE.x1) / 2, z: (CADRE.z0 + CADRE.z1) / 2, l: large0 }; refaire(); }; addEventListener("resize", plusTard);
toile.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); V.x += d[0] * V.l * 0.12; V.z += d[1] * V.l * 0.12; plusTard(); } else if (e.key === "+") zoomer(0.66); else if (e.key === "-") zoomer(1.5); else if (e.key === "Enter") { e.preventDefault(); poser(choix, V, true); } });

/* ---------- fiche ---------- */
let message = "", zMessage = 0; function dire(t) { message = t; clearTimeout(zMessage); zMessage = setTimeout(() => { message = ""; etat(); }, 6000); etat(); }
function noter() { garde = ecrireChasses(S); etat(); }
function etat() {
  const { erreurs } = valider(C()), z = $("#etat"); z.className = message || !garde ? "alerte" : erreurs.length ? "encore" : "prete"; z.replaceChildren(...(message ? [message] : !garde ? ["Ce navigateur ne garde rien : clique sur Enregistrer avant de partir."] : erreurs.length ? [h("b", {}, "Encore un peu de travail"), h("ul", {}, ...erreurs.slice(0, 4).map((e) => h("li", {}, e)), erreurs.length > 4 ? h("li", {}, `et ${erreurs.length - 4} autres points`) : null)] : [h("b", {}, "Prête à jouer !"), " Dans la balade, choisis « Trésor : Le mien »."]));
  $("#jouer").classList.toggle("inactif", !!erreurs.length); const m = sansAccent(C().mot), n = C().etapes.length; $("#aide-mot").textContent = m ? (m.length === n ? `Une lettre par étape : ${[...m].join(" · ")}` : `${m.length} lettre${m.length > 1 ? "s" : ""} pour ${n} étape${n > 1 ? "s" : ""}`) : `Facultatif. Il faut un mot de ${n} lettre${n > 1 ? "s" : ""}, une par étape.`;
}
const champ = (o, k, nom, long, aide) => { const z = h(long ? "textarea" : "input", { maxlength: long ? 400 : k === "nom" ? 60 : 200, placeholder: aide, rows: long ? 3 : null, oninput: () => { o[k] = z.value; noter(); if (k === "nom") majListe(); } }); z.value = o[k] || ""; return h("label", {}, nom, z); };
function bloc(k) {
  const co = k === "coffre", o = co ? C().coffre || {} : C().etapes[k], n = C().etapes.length, ouvert = k === choix, pose = place(o), b = (t, nom, f, non) => h("button", { type: "button", title: nom, "aria-label": nom, disabled: non, onclick: (e) => { e.stopPropagation(); f(); } }, t);
  const ech = (d) => { const l = C().etapes; [l[k], l[k + d]] = [l[k + d], l[k]]; choix = k + d; noter(); remplir(); dessiner(); };
  const tete = h("div", { class: "tete" }, h("button", { class: "ouvre", type: "button", "aria-expanded": ouvert ? "true" : "false", onclick: () => choisir(k) }, h("i", {}, co ? "★" : String(k + 1)), h("span", {}, o.nom || (co ? "Le coffre" : o.enigme ? o.enigme.slice(0, 40) : "Nouvelle étape")), h("em", { class: pose ? "ok" : "" }, pose ? "placé" : "à placer")), ...(co ? [] : [b("↑", "Monter", () => ech(-1), k === 0), b("↓", "Descendre", () => ech(1), k === n - 1), b("✕", "Retirer cette étape", () => { C().etapes.splice(k, 1); choix = Math.min(k, n - 2); noter(); remplir(); dessiner(); }, n < 2)]));
  if (!ouvert) return h("li", {}, tete); if (co && !C().coffre) return h("li", { class: "ouvert" }, tete, h("p", {}, "Clique sur le plan, là où le trésor attend."));
  const ind = (i) => { const z = h("input", { maxlength: 200, placeholder: i ? "Presque la réponse" : "Un coup de pouce", oninput: () => { o.indices[i] = z.value; noter(); } }); z.value = o.indices[i]; return h("label", {}, "Indice " + (i + 1), z); };
  return h("li", { class: "ouvert" }, tete, ...(co ? [champ(o, "nom", "Nom de l'endroit", false, "Sous le kiosque"), champ(o, "lieu", "Pour la vraie chasse : où le cacher", false, "Seul l'organisateur le lira")] : [champ(o, "enigme", "Énigme", true, "Je suis… On me… Qui suis-je ?"), ind(0), ind(1), champ(o, "nom", "Nom de l'endroit (dit quand on trouve)", false, "Le grand portail"), champ(o, "lieu", "Pour la vraie chasse : où cacher le papier", false, "Seul l'organisateur le lira")]));
}
function choisir(k, sansCentrer) { choix = k; remplir(); const p = point(k); if (!sansCentrer && place(p) && carte) { const [x, y] = carte.px(p.x, p.z); if (x < 30 || y < 30 || x > carte.l - 30 || y > carte.h - 30) { V.x = p.x; V.z = p.z; return refaire(); } } dessiner(); }
function majListe() { $("#liste").replaceChildren(...S.liste.map((c, i) => { const o = h("option", { value: i }, c.titre || "Sans titre"); o.selected = i === S.choisie; return o; })); C().etapes.forEach((e, i) => { const s = document.querySelectorAll("#etapes .ouvre span")[i]; if (s && e.nom) s.textContent = e.nom; }); }
function remplir() { const c = C(); if (choix !== "coffre") choix = borne(choix, 0, c.etapes.length - 1); $("#titre").value = c.titre; $("#mot").value = c.mot; $("#final").value = c.final; $("#etapes").replaceChildren(...c.etapes.map((_, i) => bloc(i)), bloc("coffre")); $("#ajouter").disabled = c.etapes.length >= MAX_ETAPES; majListe(); etat(); }
function changer(i) { S.choisie = i; choix = 0; noter(); remplir(); dessiner(); }
const intacte = (c) => !c.mot && !c.final && !c.coffre && c.etapes.length === 1 && !c.etapes[0].enigme && !place(c.etapes[0]);
const ajouterChasse = (c) => { S.liste = S.liste.filter((x) => !intacte(x)); S.liste.push(mettreEnForme(c)); changer(S.liste.length - 1); };

$("#titre").oninput = (e) => { C().titre = e.target.value; noter(); majListe(); }; $("#mot").oninput = (e) => { C().mot = e.target.value; noter(); }; $("#final").oninput = (e) => { C().final = e.target.value; noter(); };
$("#liste").onchange = (e) => changer(+e.target.value); $("#nouvelle").onclick = () => ajouterChasse(vide()); $("#ajouter").onclick = () => { if (C().etapes.length >= MAX_ETAPES) return; C().etapes.push(neuve()); noter(); choisir(C().etapes.length - 1); $("#etapes .ouvert textarea").focus(); };
$("#modele").append(h("option", { value: "" }, "…"), ...PARCOURS.map((p, i) => h("option", { value: i }, `${p.titre} (${p.etapes.length} étapes)`))); $("#modele").onchange = (e) => { const p = PARCOURS[+e.target.value]; if (e.target.value !== "") ajouterChasse(copie(p)); e.target.value = ""; };
$("#supprimer").onclick = () => { if (!confirm(`Supprimer « ${C().titre} » ?`)) return; S.liste.splice(S.choisie, 1); if (!S.liste.length) S.liste.push(vide()); changer(Math.min(S.choisie, S.liste.length - 1)); };
$("#exporter").onclick = () => { const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(C(), null, 2)], { type: "application/json" })), download: "chasse-" + (sansAccent(C().titre).toLowerCase() || "villers") + ".json" }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$("#importer").onclick = () => $("#fichier").click(); $("#fichier").onchange = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) ouvrirTexte(await f.text()); };
function ouvrirTexte(t) { let o = null; try { o = JSON.parse(t); } catch (x) { return dire("Ce fichier n'est pas une chasse."); } const { chasse } = valider(o); if (!chasse || !chasse.etapes.length) return dire("Ce fichier n'est pas une chasse."); ajouterChasse(chasse); const loin = chasse.etapes.findIndex((p) => place(p) && !atteignable(p.x, p.z)); if (loin >= 0) dire(`L'étape ${loin + 1} est hors d'atteinte : déplace-la.`); else if (place(chasse.coffre) && !atteignable(chasse.coffre.x, chasse.coffre.z)) dire("Le coffre est hors d'atteinte : déplace-le."); }
$("#jouer").onclick = (e) => { if (valider(C()).erreurs.length) { e.preventDefault(); dire("La chasse n'est pas finie : regarde ce qu'il manque."); } };
window.VEDIT = { get S() { return S; }, ouvrirTexte, px: (x, z) => carte.px(x, z) };   // crochet de test
remplir(); refaire(); document.fonts && document.fonts.ready.then(refaire);
