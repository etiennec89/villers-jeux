/* Menu d'accueil : les tuiles se pilotent au clavier, à la souris ou depuis n'importe quel téléphone du salon.
   La ville en 3D se charge ensuite, derrière : si elle manque ou si l'ordinateur peine, le décor de plage reste. */
import { choisirTous, choisirAmi, oublier, style, SANS_ANCIEN } from "../commun/avatars/choix.js";
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), M = window.VILLERS_MARIAGE;
const JEUX = window.VILLERS_JEUX.filter((j) => j.pret || q.has("tout")), DEUX = JEUX.length > 8, colonnes = DEUX ? Math.ceil(JEUX.length / 2) : Math.max(6, JEUX.length);

/* ---------- tuiles ---------- */
const larg = (94.8 - 1.1 * (colonnes - 1)) / colonnes; // hauteur occupée par les tuiles, pour poser le texte juste au-dessus
const nav = $("#jeux"); nav.style.setProperty("--colonnes", colonnes); if (DEUX) nav.style.setProperty("--forme", "16/9");
$("#scene").style.setProperty("--h-jeux", DEUX ? (larg * 9 / 16) * 2 + 1.1 : larg * 10.4 / 16); document.body.classList.toggle("court", DEUX);
let dernier = null; try { dernier = localStorage.getItem("villers_dernier"); } catch (e) { /* navigation privée */ }
const tuiles = JEUX.map((j, i) => {
  const a = document.createElement("a"); a.className = "jeu"; a.href = j.id + "/"; a.dataset.jeu = j.id; a.style.setProperty("--c", j.couleur); a.setAttribute("aria-label", `${j.nom}. ${j.accroche} ${j.joueurs}`);
  const im = new Image(); im.alt = ""; im.onerror = () => im.remove(); im.src = `accueil/vignettes/${j.id}.webp`; a.append(im);
  const bout = (c, t) => { const s = document.createElement("span"); s.className = c; s.textContent = t; a.append(s); };
  if (i < 9) bout("touche", i + 1); if (j.id === dernier) bout("dernier", DEUX ? "Dernier" : "Dernier joué"); bout("nom", (DEUX && j.court) || j.nom);
  a.addEventListener("focus", () => choisir(i)); a.addEventListener("mouseenter", () => choisir(i)); nav.append(a); return a;
});
let ici = -1, salon = null, montrer = () => {};
function choisir(i) {
  i = (i + tuiles.length) % tuiles.length; if (i === ici) return; ici = i; const j = JEUX[i];
  tuiles.forEach((t, k) => t.classList.toggle("choisi", k === i)); if (document.activeElement !== tuiles[i] && !$("#visages").open) tuiles[i].focus({ preventScroll: true });
  const c = $("#choix"); c.style.setProperty("--c", j.couleur); c.querySelector(".famille").textContent = j.famille; c.querySelector("h2").textContent = j.nom; c.querySelector("p").textContent = j.accroche;
  c.querySelector(".joueurs").textContent = "👥 " + j.joueurs; c.querySelector(".duree").textContent = "⏱️ " + j.duree; c.classList.remove("change"); void c.offsetWidth; c.classList.add("change");
  montrer(j); if (salon) salon.annoncer();
}
const lancer = (i) => { if (tuiles[i]) location.href = tuiles[i].href; };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || $("#visages").open) return;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) return lancer(n[1] - 1);
  if (e.code === "KeyP") return ouvrirVisages();
  const pas = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: DEUX ? colonnes : 1, ArrowUp: DEUX ? -colonnes : -1 }[e.code]; if (!pas) return; e.preventDefault();
  if (Math.abs(pas) === 1) choisir(ici + pas); else if (ici + pas >= 0 && ici + pas < tuiles.length) choisir(ici + pas);
});

/* ---------- salon : un seul QR code, et le téléphone sert de télécommande ---------- */
if (window.VillersSalon) {
  salon = window.VillersSalon.ecran("menu", () => ({ choix: JEUX[ici] && JEUX[ici].id, jeux: JEUX.map((j) => j.id) }));
  const dessiner = () => { $("#qr").src = window.VillersQR.image(salon.urlManette); $("#qr").dataset.url = salon.urlManette; };
  $("#code").textContent = salon.code; dessiner(); document.addEventListener("villers-adresse", dessiner); $("#salon").hidden = false;
  document.addEventListener("villers-telecommande", (e) => { // vient du réseau : seuls un geste et un jeu de la liste sont acceptés
    const m = e.detail || {}, i = JEUX.findIndex((j) => j.id === m.jeu); if (i < 0 || $("#visages").open) return;
    if (m.geste === "choisir") choisir(i); else if (m.geste === "lancer") { choisir(i); lancer(i); }
  });
}
choisir(Math.max(0, JEUX.findIndex((j) => j.id === dernier)));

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
  montrer(JEUX[ici]);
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
