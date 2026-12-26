/* Menu d'accueil : d'abord les gros jeux, puis les dossiers Mini-jeux et Bonus, qui s'ouvrent.
   Les tuiles se pilotent au clavier, à la souris ou depuis n'importe quel téléphone du salon.
   La ville en 3D se charge ensuite, derrière : si elle manque ou si l'ordinateur peine, le décor de plage reste. */
import { choisirTous, choisirAmi, oublier, style, SANS_ANCIEN } from "../commun/avatars/choix.js";
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), M = window.VILLERS_MARIAGE;
const JEUX = window.VILLERS_JEUX.filter((j) => j.pret || q.has("tout"));
const DOSSIERS = window.VILLERS_DOSSIERS.map((d) => ({ ...d, dossier: true, jeux: JEUX.filter((j) => j.groupe === d.id) })).filter((d) => d.jeux.length);

/* ---------- tuiles ---------- */
const nav = $("#jeux"), RETOUR = { id: "retour", nom: "Retour", famille: "Menu", accroche: "Revenir aux gros jeux.", couleur: "#cfe3ee" }; let dernier = null; try { dernier = localStorage.getItem("villers_dernier"); } catch (e) { /* navigation privée */ }
const parle = (n) => n + (n > 1 ? " jeux" : " jeu");
let vue = null, liste = [], tuiles = [], colonnes = 1, ici = -1, salon = null, montrer = () => {}; // vue : null à l'ouverture, sinon le dossier ouvert
function tuile(j, i) {
  const a = document.createElement("a"), petit = !!vue && liste.length > 5; a.className = "jeu"; a.style.setProperty("--c", j.couleur);
  if (j === RETOUR || j.dossier) { a.href = "#" + (j.dossier ? j.id : ""); a.dataset.dossier = j.id; a.classList.add(j.dossier ? "dossier" : "retour"); a.setAttribute("role", "button"); } else { a.href = j.id + "/"; a.dataset.jeu = j.id; }
  a.setAttribute("aria-label", `${j.nom}. ${j.accroche} ${j.joueurs || ""}`);
  for (const id of j.dossier ? j.jeux.slice(0, j.jeux.length < 4 ? 2 : 4).map((x) => x.id) : j === RETOUR ? [] : [j.id]) { const im = new Image(); im.alt = ""; im.onerror = () => im.remove(); im.src = `accueil/vignettes/${id}.webp`; a.append(im); }
  const bout = (c, t) => { const s = document.createElement("span"); s.className = c; s.textContent = t; a.append(s); return s; }, n = vue ? i : i + 1;
  if (n > 0 && n < 10) bout("touche", n); if (j.id === dernier) bout("dernier", petit ? "Dernier" : "Dernier joué"); if (j === RETOUR) bout("fleche", "←");
  const nom = bout("nom", (petit && j.court) || j.nom); if (j.dossier) { const s = document.createElement("small"); s.textContent = parle(j.jeux.length); nom.append(s); }
  a.addEventListener("focus", () => choisir(i)); a.addEventListener("mouseenter", () => choisir(i)); a.addEventListener("click", (e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); lancer(i); }); return a;
}
// ouvre un dossier (ou le début du menu), et y choisit la tuile demandée
function ouvrir(d, id) {
  vue = d; liste = d ? [RETOUR, ...d.jeux] : [...JEUX.filter((j) => j.groupe === "gros"), ...DOSSIERS]; const n = liste.length, rangs = d && n > 5 ? 2 : 1; colonnes = Math.ceil(n / rangs);
  // hauteur occupée par les tuiles, pour poser le texte juste au-dessus ; au début, les gros jeux prennent deux fois plus de place que les dossiers
  const gros = d ? 0 : n - DOSSIERS.length, h = d ? (rangs === 2 ? ((94.8 - 1.1 * (colonnes - 1)) / colonnes) * 10 / 16 : 15) : Math.min(17, (94.8 - 1.1 * (n - 1)) / (gros * 16 / 9 + DOSSIERS.length * 0.93));
  nav.style.setProperty("--h", h); nav.style.setProperty("--colonnes", d && rangs === 2 ? `repeat(${colonnes}, 1fr)` : d ? liste.map((j) => (j === RETOUR ? h * 0.8 : h * 16 / 9)).map((l) => `calc(var(--u)*${l.toFixed(2)})`).join(" ") : liste.map((j) => (j.dossier ? "0.93fr" : "1.778fr")).join(" "));
  $("#scene").style.setProperty("--h-jeux", h * rangs + 1.1 * (rangs - 1)); document.body.classList.toggle("court", rangs === 2); document.body.classList.toggle("dans", !!d); $("#haut h1").textContent = d ? d.nom : "Les jeux de Villers"; $("#touche-retour").hidden = !d;
  ici = -1; tuiles = liste.map(tuile); nav.replaceChildren(...tuiles); const k = liste.findIndex((j) => j.id === id); choisir(k >= 0 ? k : d ? 1 : 0);
}
const revenir = () => { if (vue) ouvrir(null, vue.id); };
// le dossier où se trouve un jeu (null : il est visible au début)
const rangement = (id) => DOSSIERS.find((d) => d.jeux.some((j) => j.id === id)) || null;
function allerA(id) { const d = rangement(id); if (d !== vue) ouvrir(d, id); else choisir(liste.findIndex((j) => j.id === id)); }
function choisir(i) {
  i = (i + tuiles.length) % tuiles.length; if (i === ici) return; ici = i; const j = liste[i];
  tuiles.forEach((t, k) => t.classList.toggle("choisi", k === i)); if (document.activeElement !== tuiles[i] && !$("#visages").open) tuiles[i].focus({ preventScroll: true });
  const c = $("#choix"); c.style.setProperty("--c", j.couleur); c.querySelector(".famille").textContent = j.famille; c.querySelector("h2").textContent = j.nom; c.querySelector("p").textContent = j.accroche;
  c.querySelector(".infos").hidden = !j.joueurs && !j.dossier; c.querySelector(".joueurs").textContent = j.dossier ? "🎲 " + parle(j.jeux.length) : "👥 " + j.joueurs; c.querySelector(".duree").textContent = "⏱️ " + j.duree; c.querySelector(".duree").hidden = !j.duree; c.classList.remove("change"); void c.offsetWidth; c.classList.add("change");
  if (j.lieu) montrer(j); if (salon) salon.annoncer();
}
const lancer = (i) => { const j = liste[i]; if (!j) return; if (j === RETOUR) revenir(); else if (j.dossier) ouvrir(j); else location.href = j.id + "/"; };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || $("#visages").open) return;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) return lancer(vue ? +n[1] : n[1] - 1);
  if ((e.code === "Escape" || e.code === "Backspace") && vue) { e.preventDefault(); return revenir(); }
  if (e.code === "KeyP") return ouvrirVisages();
  const pas = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colonnes < liste.length ? colonnes : 1, ArrowUp: colonnes < liste.length ? -colonnes : -1 }[e.code]; if (!pas) return; e.preventDefault();
  if (Math.abs(pas) === 1) choisir(ici + pas); else if (ici + pas >= 0 && ici + pas < tuiles.length) choisir(ici + pas);
});

/* ---------- salon : un seul QR code, et le téléphone sert de télécommande ---------- */
if (window.VillersSalon) {
  salon = window.VillersSalon.ecran("menu", () => ({ choix: liste[ici] && liste[ici].id, jeux: JEUX.map((j) => j.id) }));
  const dessiner = () => { $("#qr").src = window.VillersQR.image(salon.urlManette); $("#qr").dataset.url = salon.urlManette; };
  $("#code").textContent = salon.code; dessiner(); document.addEventListener("villers-adresse", dessiner); $("#salon").hidden = false;
  document.addEventListener("villers-telecommande", (e) => { // vient du réseau : seuls un geste et un jeu de la liste sont acceptés
    const m = e.detail || {}, i = JEUX.findIndex((j) => j.id === m.jeu); if (i < 0 || $("#visages").open) return;
    if (m.geste === "choisir") allerA(m.jeu); else if (m.geste === "lancer") { allerA(m.jeu); location.href = JEUX[i].id + "/"; }
  });
}
ouvrir(null, (rangement(dernier) || { id: dernier }).id); // on commence toujours par les gros jeux, posé sur le dossier du dernier jeu joué

/* ---------- clin d'œil privé (seulement avec le .env) ---------- */
const prive = () => { const t = M ? M.phrase() : ""; $("#prive").textContent = t; $("#prive").hidden = !t; };
document.addEventListener("villers-mariage", prive); prive();

/* ---------- visages : nouveaux ou anciens ---------- */
const amis = (window.VILLERS_AMIS || []).map((a) => (Array.isArray(a) ? { id: a[0], nom: a[1] } : a)).filter((a) => a.id !== "calvin"), fiches = new Map();
function peindre() {
  for (const [id, b] of fiches) { const s = style(id, ""); b.dataset.style = s; b.setAttribute("aria-label", SANS_ANCIEN.has(id) ? `${b.title} : nouveau visage seulement` : `${b.title} : visage ${s === "anciens" ? "ancien" : "nouveau"}, toucher pour changer`); }
  for (const b of document.querySelectorAll("[data-tous]")) b.setAttribute("aria-pressed", [...fiches.keys()].filter((id) => !SANS_ANCIEN.has(id)).every((id) => style(id, "") === b.dataset.tous));
  if (salon) salon.annoncer(); // les téléphones montrent les mêmes visages
}
function ouvrirVisages() {
  if (!fiches.size) for (const a of amis) {
    const b = document.createElement("button"); b.className = "ami"; b.type = "button"; b.title = a.nom; const i = document.createElement("i"), n = document.createElement("span"); n.textContent = a.nom;
    const seul = SANS_ANCIEN.has(a.id); for (const d of seul ? ["portraits"] : ["portraits", "portraits-anciens"]) { const im = new Image(); im.alt = ""; im.src = `commun/avatars/${d}/${a.id}.webp`; i.append(im); }
    b.append(i, n); b.classList.toggle("seul", seul); if (!seul) b.onclick = () => { choisirAmi(a.id, b.dataset.style === "anciens" ? "nouveaux" : "anciens"); peindre(); }; fiches.set(a.id, b); $("#amis").append(b);
  }
  peindre(); $("#visages").showModal();
}
$("#b-visages").onclick = ouvrirVisages; $("#fermer").onclick = () => $("#visages").close(); $("#origine").onclick = () => { oublier(); peindre(); };
$("#visages").addEventListener("close", () => tuiles[ici].focus({ preventScroll: true }));
for (const b of document.querySelectorAll("[data-tous]")) b.onclick = () => { choisirTous(b.dataset.tous); peindre(); };

/* ---------- la ville, en fond ---------- */
async function ville() {
  if (q.has("sobre") || matchMedia("(max-width:820px)").matches) return;
  const [{ creerVille }, { LIEUX }] = await Promise.all([import("../villers/monde.js"), import("../villers/plan.js")]);
  const h = new Date().getHours() + new Date().getMinutes() / 60, heure = q.has("heure") ? +q.get("heure") : h < 7.5 || h > 21.5 ? 21 : Math.min(20.2, Math.max(8.4, h)); // jamais nuit noire : on doit reconnaître la ville
  const v = await creerVille($("#ville"), { qualite: 1, auto: false, passants: 12, heure }), cam = v.camera, calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const but = { x: 0, z: 0, a: 0, d: 40, h: 14 }, pos = new v.THREE.Vector3(), vise = new v.THREE.Vector3(), P = new v.THREE.Vector3(), V = new v.THREE.Vector3(); let pret = false;
  montrer = (j) => { const l = LIEUX.find((x) => x.id === j.lieu); if (l) Object.assign(but, { x: l.x, z: l.z, a: j.vue[0] * Math.PI / 180, d: j.vue[1], h: j.vue[2] }); };
  montrer(liste[ici].lieu ? liste[ici] : JEUX[0]);
  let avant = performance.now(), depuis = 0, lentes = 0, arret = false;
  function image(t) {
    if (arret) return; requestAnimationFrame(image); if (document.hidden) { avant = t; return; }
    const dt = Math.min(0.1, (t - avant) / 1000); if (dt < 0.028) return; avant = t; depuis += dt; // 30 images par seconde suffisent pour un fond
    const a = but.a + (calme ? 0 : Math.sin(depuis / 9) * 0.14); P.set(but.x + Math.sin(a) * but.d, 0, but.z + Math.cos(a) * but.d); P.y = Math.max(v.sol(P.x, P.z), v.sol(but.x, but.z)) + but.h;
    V.set(but.x, v.sol(but.x, but.z) + 4.5, but.z);
    const loin = pos.distanceTo(P), k = pret && !calme ? 1 - Math.exp(-dt * 1.7) : 1; pos.lerp(P, k); vise.lerp(V, pret && !calme ? 1 - Math.exp(-dt * 2.2) : 1); pret = true;
    cam.position.copy(pos); cam.position.y = Math.max(pos.y + Math.min(26, loin * 0.22), v.sol(pos.x, pos.z) + 3); cam.lookAt(vise); // on passe par-dessus les toits pendant le trajet
    // la moitié gauche porte le texte : le lieu est montré un peu à droite
    const W = innerWidth, H = innerHeight; cam.setViewOffset(W, H, -W * 0.13, H * 0.13, W, H);
    const t0 = performance.now(); v.maj(dt); v.dessiner(cam); lentes = performance.now() - t0 > 45 || dt > 0.09 ? lentes + 1 : Math.max(0, lentes - 1);
    if (lentes > 60 && v.qualite < 3) { v.qualite++; lentes = 0; } else if (lentes > 60) { arret = true; $("#ville").classList.remove("vu"); } // ordinateur trop juste : décor simple
  }
  requestAnimationFrame((t) => { avant = t - 40; image(t); $("#ville").classList.add("vu"); }); $("#credit").hidden = false; window.VILLE = v;
}
const debut = () => ville().catch((e) => console.warn("Ville indisponible, décor simple :", e));
if ("requestIdleCallback" in window) requestIdleCallback(debut, { timeout: 1200 }); else setTimeout(debut, 400);
