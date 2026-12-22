/* Villers Kart : écran principal (course, écran partagé, bots, objets). */
import * as THREE from "./vendor/three.module.min.js";
import { TRACKS, buildTrack } from "./tracks.js";
import { mountRig, calvinForGame as buildCalvin } from "./robots.js";
import { loadPilot, hasPilot, preloadPilot } from "./pilots.js";
import { fusionnerDecor, visibles, toutVisible, articuler, articulerPilote, assembler } from "./fusion.js";
import { TEMPS, creerCiel, eclairer, ambiance, ombresPiste, ombresKarts, Points, creerPublic, creerBanderoles, Qualite, definition } from "./rendu.js";

/* ================= données ================= */
const PEOPLE = [
  ["astrid", "Astrid", "#ff5d8f"], ["etienne", "Etienne", "#3a86ff"], ["judith", "Judith", "#9b5de5"], ["arnaud", "Arnaud", "#1d3557"],
  ["vinciane", "Vinciane", "#f15bb5"], ["luc", "Luc", "#2a9d8f"], ["amance", "Amance", "#e76f51"], ["anais", "Anaïs", "#00bbf9"],
  ["anatole", "Anatole", "#ef233c"], ["aurelien", "Aurélien", "#8ac926"], ["lucie", "Lucie", "#ffca3a"], ["cyprien", "Cyprien", "#6a4c93"],
  ["guillaume", "Guillaume", "#1982c4"], ["ihab", "Ihab", "#ff924c"], ["benoit", "Benoît", "#52b788"], ["simon", "Simon", "#c9184a"],
  ["theophane", "Théophane", "#4361ee"], ["alix", "Alix", "#f72585"], ["ranto", "Ranto", "#06d6a0"],
  ["dorian", "Dorian", "#bc6c25"], ["guillaumep", "Guillaume P.", "#588157"], ["malcolm", "Malcolm", "#e9c46a"],
  ["melissa", "Mélissa", "#c08552"], ["julie", "Julie", "#7b2d3b"], ["jerome", "Jérôme", "#2d6a4f"], ["noa", "Noa", "#3d3d3d"], ["pierre", "Pierre", "#7aa6d8"], ["nanny", "Nanny", "#2e7d4f"], ["tatankoko", "Tata Nkoko", "#8fa6c9"], ["cesar", "César", "#e3b21f"], ["theo", "Théo", "#3a5a8c"], ["antoine", "Antoine", "#1f4d2e"], ["clement", "Clément", "#d4a45e"], ["christelle", "Christelle", "#ec8fb8"], ["calvin", "Calvin", "#b6e000"]
].map(([id, name, color]) => ({ id, name, color, img: "persos/" + id + ".webp" }));
const PBY = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));
// garage (esthétique) : carrosserie, roues, aile de vol
const BODIES = ["classique", "bolide", "buggy", "savon", "eve", "atalante"], MOUNTS = new Set(["eve", "atalante"]), WHEELS = ["standard", "monstre", "fines", "ballon", "bois"], GLIDERS = ["delta", "parapente", "parasol", "planeur"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cfgOk = (c) => ({ b: BODIES.includes(c && c.b) ? c.b : "classique", w: WHEELS.includes(c && c.w) ? c.w : "standard", g: GLIDERS.includes(c && c.g) ? c.g : "delta" });
const SLOTC = ["#e63946", "#3a86ff", "#2bb24c", "#ff9f1c"];
const ITEMS = {
  banane: { e: "🍌", n: "Peau de banane", c: 1 }, banane3: { e: "🍌", n: "Triple banane", c: 3 },
  vert: { e: "🟢", n: "Galet vert", c: 1 }, vert3: { e: "🟢", n: "Triple galet vert", c: 3 },
  rouge: { e: "🔴", n: "Galet rouge", c: 1 }, rouge3: { e: "🔴", n: "Triple galet rouge", c: 3 },
  bleu: { e: "🔵", n: "Galet bleu ailé", c: 1 }, turbo: { e: "🔥", n: "Turbo", c: 1 }, turbo3: { e: "🔥", n: "Triple turbo", c: 3 },
  etoile: { e: "⭐", n: "Étoile", c: 1 }, eclair: { e: "⚡", n: "Éclair", c: 1 }, bombe: { e: "💣", n: "Bombe", c: 1 },
  encre: { e: "🦑", n: "Seiche", c: 1 }, fusee: { e: "🚀", n: "Fusée", c: 1 },
  turboOr: { e: "✨", n: "Turbo doré", c: 1 }, boomerang: { e: "🪃", n: "Boomerang", c: 3 }, feu: { e: "☄️", n: "Boules de feu", c: 1 },
  klaxon: { e: "📯", n: "Klaxon", c: 1 }, fausse: { e: "🎁", n: "Fausse boîte", c: 1 }, geant: { e: "💪", n: "Kart géant", c: 1 }
};
// poids : [en tête, milieu, dernier]
const TABLE = [["banane", 30, 10, 2], ["banane3", 8, 8, 2], ["vert", 30, 14, 3], ["vert3", 6, 10, 4], ["rouge", 8, 18, 10], ["rouge3", 0, 8, 10],
  ["turbo", 0, 14, 12], ["turbo3", 0, 6, 14], ["bombe", 6, 7, 3], ["encre", 4, 6, 4], ["etoile", 0, 3, 15], ["eclair", 0, 1, 6], ["bleu", 0, 3, 5], ["fusee", 0, 0, 20],
  ["turboOr", 0, 4, 10], ["boomerang", 2, 6, 4], ["feu", 0, 5, 6], ["klaxon", 2, 4, 4], ["fausse", 7, 3, 0], ["geant", 0, 2, 8]];
const KARTS = 8, LAPS = 3, POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const MAXV = 33, ACC = 21, BOOSTV = 47, STARV = 41, ROCKETV = 54;

/* ================= état ================= */
const room = (window.VillersSalon && window.VillersSalon.code()) || sessionStorage.getItem("vk_room") || // même code pour toute la soirée (commun/salon.js)
  Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random() * 24)]).join("");
sessionStorage.setItem("vk_room", room);
const G = {
  phase: "lobby", want: Number(sessionStorage.getItem("vk_want") || 2), track: Number(sessionStorage.getItem("vk_track") || 0),
  slots: [null, null, null, null], // { pid, char, input, link, kb }
  cup: JSON.parse(sessionStorage.getItem("vk_cup") || "{}"),
  T: null, karts: [], objs: [], parts: [], t: 0, raceT: 0, countT: 0, finishT: null, lastBlue: -99, lastZap: -99, results: null, muted: false,
  opt: Object.assign({ cc: 150, bots: "normal", items: "normal", gp: 4 }, JSON.parse(localStorage.getItem("vk_opt") || "{}")), gpRace: Number(sessionStorage.getItem("vk_gprace") || 0)
};
const CCK = { 50: 0.74, 100: 0.87, 150: 1, 200: 1.14 };
const saveOpt = () => localStorage.setItem("vk_opt", JSON.stringify(G.opt));
const $ = (s) => document.querySelector(s);
const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === "style") e.style.cssText = attrs[k]; else if (k.startsWith("on")) e[k] = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); } kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
const status = (s) => { $("#status").textContent = s; };

/* ================= réseau ================= */
// réseau v2 (commun/net2.js) : canal rapide pour les entrées, canal fiable pour les menus, reconnexion robuste
const hub = window.Net2Hub(room, {
  onStatus: (st) => status((hub && hub.kind === "local" ? "Mode local (sans Supabase) · " : "") + (st === "SUBSCRIBED" ? "Salle " + room + " prête" : "Connexion… " + st)),
  onJoin: (pid, nouvelle) => { join(pid); const s = G.slots.find((x) => x && x.pid === pid); if (s && nouvelle) { s.lastI = undefined; s.lastQ = null; s.lastTk = undefined; } },
  // un téléphone qui disparaît garde sa place (même pid = même joueur) ; elle n'est libérée qu'après 2 minutes, et jamais pendant une course
  onLeave: (pid) => { const s = G.slots.find((x) => x && x.pid === pid); if (!s) return; s.gone = true; if (G.phase === "lobby") { liberation(s); lobbyRender(); } else if (G.phase === "select") selectRender(); if (["lobby", "select", "results"].includes(G.phase)) pushLobby(); },
  onMsg: (pid, m) => onPhone(pid, m),
  onLink: (pid, mode) => { const s = G.slots.find((x) => x && x.pid === pid); if (s) { s.link = mode; if (G.phase === "lobby") lobbyRender(); } }
}, { prefix: "villerskart-" });
window.KH = hub; // pour les tests réseau
// minuterie qui rend la place d'un téléphone disparu (relancée au retour en salle d'attente : il a pu partir pendant la course)
function liberation(s) { clearTimeout(s.libere); s.libere = setTimeout(() => { if (s.gone && G.phase === "lobby") liberer(s); }, 120000); }
function liberer(s) { const i = G.slots.indexOf(s); if (i < 0) return; clearTimeout(s.libere); G.slots[i] = null; admettre(); lobbyRender(); pushLobby(); checkAuto(); }
// téléphones connectés mais sans place (arrivés pendant une course, ou quand tout était pris) : dès qu'une place se libère, ils entrent
function admettre() { if (G.phase !== "lobby" || !hub.peers) return; for (const pid of hub.peers instanceof Map ? hub.peers.keys() : Object.keys(hub.peers)) if (slotOf(pid) < 0 && G.slots.some((x, n) => !x && n < G.want)) join(pid); }
function join(pid) {
  let i = G.slots.findIndex((x) => x && x.pid === pid);
  if (i < 0) {
    if (G.phase !== "lobby") { hub.send(pid, { t: "full", why: "Course en cours : attendez la fin pour rejoindre." }, true); return; }
    i = G.slots.findIndex((x, n) => !x && n < G.want);
    if (i < 0) { hub.send(pid, { t: "full", why: "Les " + G.want + " places sont prises. Demandez d'ajouter un joueur sur l'écran." }, true); return; }
    G.slots[i] = { pid, char: null, input: { s: 0, a: 0, b: 0, d: 0, i: 0 }, link: "relais", lastI: undefined, lastQ: null };
    Sound.sfx("ui");
  }
  clearTimeout(G.slots[i].libere); G.slots[i].gone = false; G.slots[i].vu = performance.now();
  if (G.phase === "lobby") { lobbyRender(); checkAuto(); } else if (G.phase === "select") selectRender();
  pushLobby();
}
function slotOf(pid) { return G.slots.findIndex((x) => x && x.pid === pid); }
const taken = () => G.slots.filter((x) => x && x.char).map((x) => x.char);
function pushLobby() {
  G.slots.forEach((s, i) => { if (s && !s.kb) hub.send(s.pid, { t: "lobby", slot: i, chef: i === firstSlot(), char: s.char, cfg: s.cfg || null, step: s.step == null ? null : s.step, opt: G.opt, vol: { m: Sound.getMusicVol ? Sound.getMusicVol() : 0.55, s: Sound.getSfxVol ? Sound.getSfxVol() : 0.7 }, gp: G.gpRace, taken: taken(), track: G.track, tracks: TRACKS.map((t) => t.name + " " + t.emoji), phase: G.phase, want: G.want, ready: ready(), sans: !ready() && pretSans() }, true); });
}
// le chef : premier téléphone encore connecté (si le joueur 1 s'en va, le suivant prend la main)
const firstSlot = () => { const i = G.slots.findIndex((x) => x && !x.kb && !x.gone); return i >= 0 ? i : G.slots.findIndex((x) => x && !x.kb); };
const ready = () => { const act = G.slots.slice(0, G.want); return act.length > 0 && act.every((s) => s && s.char && (s.kb || s.step === 3)); };
// « Commencer sans attendre » : au moins un joueur prêt, les places vides ou en retard sont tenues par des bots
const pretSans = () => G.slots.slice(0, G.want).some((s) => s && s.char && !s.gone && (s.kb || s.step === 3));
// tout le monde a validé pilote + kart + roues + aile : on passe tout seul au choix du circuit
let autoT = null;
function checkAuto() {
  clearTimeout(autoT);
  if (G.phase === "lobby" && ready()) autoT = setTimeout(() => { if (G.phase === "lobby" && ready()) toSelect(); }, 1600);
}
function onPhone(pid, m) {
  const i = slotOf(pid); if (i < 0) { if (m.t !== "in") join(pid); return; }
  const s = G.slots[i]; s.vu = performance.now();
  if (m.t === "in") {
    // paquet en retard ou en double : ignoré (numéro de séquence q, comparaison signée modulo 256)
    if (m.q !== undefined && s.lastQ != null) { const dq = (m.q - s.lastQ) & 255; if (dq === 0 || dq > 127) return; }
    if (m.q !== undefined) s.lastQ = m.q;
    s.input = m;
    // un appui = le compteur a avancé de 1 à 127 (modulo 256) ; un compteur plus ancien (paquet en désordre) ne fait jamais d'appui
    const di = (m.i - s.lastI) & 255;
    if (s.lastI === undefined) s.lastI = m.i; else if (di >= 1 && di <= 127) { s.lastI = m.i; s.itemPress = true; }
    if (m.tk !== undefined) { if (s.lastTk === undefined) s.lastTk = m.tk; else { const dt = (m.tk - s.lastTk) & 255; if (dt >= 1 && dt <= 127) { s.lastTk = m.tk; s.trickPress = true; } } }
    return;
  }
  if (m.t === "char") {
    if (G.phase !== "lobby") return;
    if (m.char && taken().includes(m.char) && s.char !== m.char) { hub.send(pid, { t: "toast", txt: "Déjà pris !" }, true); return; }
    if (s.char !== (m.char || null)) s.step = null;
    s.char = m.char || null; if (!s.char) s.step = null; Sound.sfx("ui"); lobbyRender(); pushLobby(); checkAuto(); return;
  }
  if (m.t === "kart") {
    s.cfg = cfgOk(m);
    if (G.phase === "lobby" && s.char) { const st = Math.max(0, Math.min(3, Number(m.step) || 0)); const chg = st !== s.step; s.step = st; if (chg) { Sound.sfx(st === 3 ? "get" : "ui"); lobbyRender(); pushLobby(); checkAuto(); } else updSlotText(i); }
    return;
  }
  if (m.t === "menu" && i === firstSlot()) menu(m.a, m.v, m.k);
  if (m.t === "hello") pushLobby();
}
const OPTV = { cc: [50, 100, 150, 200], bots: ["facile", "normal", "difficile"], items: ["normal", "frenetique", "aucun"], gp: [1, 4] };
function menu(a, v, key) {
  if (a === "opt" && OPTV[key] && OPTV[key].includes(v)) { G.opt[key] = v; saveOpt(); Sound.sfx("ui"); if (G.phase === "select") selectRender(); else if (G.phase === "lobby") lobbyRender(); pushLobby(); return; }
  if (a === "vol") { const x = Math.max(0, Math.min(1, Number(v) || 0)); if (key === "m") Sound.musicVol(x); else Sound.sfxVol(x); Sound.sfx("ui"); if (G.phase === "select") selectRender(); pushLobby(); return; }
  if (G.phase === "select") {
    if (a === "track") { G.track = ((v % TRACKS.length) + TRACKS.length) % TRACKS.length; sessionStorage.setItem("vk_track", G.track); Sound.sfx("ui"); selectRender(); pushLobby(); }
    if (a === "start") lancer(G.gpRace === 0);
    if (a === "back") toLobby();
  } else if (G.phase === "lobby") {
    if (a === "start" && (ready() || pretSans())) toSelect();
  } else if (G.phase === "results") {
    if (a === "next") toSelect();
    if (a === "again") { const garde = Object.assign({}, G.cup); G.results.forEach((x) => { garde[x.char] = (garde[x.char] || 0) - x.pts; if (garde[x.char] <= 0) delete garde[x.char]; }); G.gpRace = Math.max(0, G.gpRace - 1); G.cup = garde; lancer(false, true); }
    if (a === "lobby") { G.gpRace = 0; toLobby(); }
    if (a === "track") { G.track = ((v % TRACKS.length) + TRACKS.length) % TRACKS.length; lancer(); }
  } else if (G.pause) { if (a === "reprendre") pauser(false); if (a === "quitter") { pauser(false); toSelect(); } }
}

/* ================= accueil ================= */
const ctrlURL = () => (window.VillersSalon && window.VillersSalon.urlPublique ? window.VillersSalon.urlPublique("kart/manette.html?r=" + room) : location.href.replace(/[^/]*([?#].*)?$/, "") + "manette.html?r=" + room);
// QR code dessiné sur place (commun/qr.js) ; l'image d'un service en ligne ne sert que si ce fichier manque
function qrCode(txt) { try { if (window.VillersQR) return el("div", { class: "qrc", role: "img", "aria-label": "QR code de la manette", html: window.VillersQR.svg(txt, { marge: 2, encre: "#14304f", fond: "#ffffff" }) }); } catch (e) { console.warn("QR", e); }
  return el("img", { class: "qrc", src: "https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=6&data=" + encodeURIComponent(txt), alt: "QR code de la manette" }); }
document.addEventListener("villers-adresse", () => { if (G.phase === "lobby") lobbyRender(); });
const CFGNAME = { b: { classique: "Classique", bolide: "Bolide", buggy: "Buggy", savon: "Caisse à savon", eve: "Eve (monture)", atalante: "Atalante (monture)" }, w: { standard: "Standard", monstre: "Monstre", fines: "Fines", ballon: "Ballon", bois: "Bois" }, g: { delta: "Aile delta", parapente: "Parapente", parasol: "Parasol", planeur: "Planeur" } };
const STEPTXT = ["Choisit son kart (1/3)", "Choisit ses roues (2/3)", "Choisit son aile (3/3)", "Prêt ✓"];
function slotText(s) { return s && s.gone ? "Téléphone en veille" : !s ? "En attente…" : !s.char ? "Choisit son pilote…" : s.kb ? "Prêt ✓ (clavier)" : s.step == null ? "Valide son pilote…" : STEPTXT[s.step]; }
function updSlotText(i) { const e = document.querySelector('.slot[data-i="' + i + '"] .st'); const s = G.slots[i]; if (e) e.textContent = slotText(s); const c = document.querySelector('.slot[data-i="' + i + '"] .cfg'); if (c && s && s.cfg) c.textContent = CFGNAME.b[s.cfg.b] + " · " + CFGNAME.w[s.cfg.w] + " · " + CFGNAME.g[s.cfg.g]; }
function lobbyRender() {
  const L = $("#lobby"); L.replaceChildren(); L.classList.remove("hide"); $("#select").classList.add("hide");
  L.append(el("div", { class: "logo F" }, "VILLERS KART", el("small", null, "Le grand prix du week-end")));
  const nb = el("div", { class: "panel" }, el("h2", { class: "F" }, "1. Combien de joueurs ?"),
    el("div", { class: "nb" }, [1, 2, 3, 4].map((n) => el("button", { class: G.want === n ? "on" : "", "aria-pressed": String(G.want === n), onclick: () => setWant(n) }, String(n)))),
    el("p", { class: "note" }, "Des robots pilotes complètent la grille : 8 karts au départ."));
  const url = ctrlURL(), qr = el("div", { class: "panel pqr" }, el("h2", { class: "F" }, "2. Scannez pour jouer"),
    el("div", { class: "qr" }, qrCode(url)), el("div", { class: "codes" }, "Salle ", el("span", { class: "code F" }, room)),
    el("p", { class: "note" }, "Le téléphone devient la manette, à l'horizontale."), el("div", { class: "url" }, url.replace(/^https?:\/\//, "")));
  const slots = el("div", { class: "slots" }, [0, 1, 2, 3].map((i) => {
    const s = G.slots[i], p = s && s.char ? PBY[s.char] : null, tag = el("span", { class: "tag F" }, "J" + (i + 1));
    if (i >= G.want) return el("button", { class: "slot off", onclick: () => setWant(i + 1), title: "Ajouter un joueur" }, el("span", { class: "plus F" }, "+"), el("span", { class: "st" }, "Ajouter un joueur"));
    if (!s) return el("div", { class: "slot", "data-i": i, style: "--c:" + SLOTC[i] }, tag, el("div", { class: "wait" }, el("span", { class: "tel" }), "Scannez le QR code"));
    const garage = p && (s.kb || s.step != null);
    return el("div", { class: "slot full" + (s.gone ? " parti" : s.kb || s.step === 3 ? " ok" : ""), "data-i": i, style: "--c:" + SLOTC[i] }, tag, s.kb ? el("span", { class: "lk" }, "clavier") : null,
      garage ? el("canvas", { class: "pv", "data-i": i, width: 480, height: 640 }) : p ? el("img", { src: p.img, alt: "" }) : el("div", { class: "wait" }, "Choisit son pilote…"),
      el("b", null, p ? p.name : "Connecté !"), el("span", { class: "st" }, slotText(s)),
      s.gone ? el("button", { class: "petit", onclick: () => liberer(s) }, "Libérer la place") : p && s.cfg && garage ? el("span", { class: "cfg" }, CFGNAME.b[s.cfg.b] + " · " + CFGNAME.w[s.cfg.w] + " · " + CFGNAME.g[s.cfg.g]) : null);
  }));
  const pret = ready(), sans = !pret && pretSans();
  const pil = el("div", { class: "panel ppil" }, el("h2", { class: "F" }, "3. Pilotes et karts"), slots,
    el("div", { class: "bas" }, el("button", { class: "petit", onclick: addKeyboard }, G.slots.some((x) => x && x.kb) ? "Retirer le joueur clavier" : "Jouer aussi au clavier"),
      el("span", { class: "note" }, G.slots.some((x) => x && x.kb) ? "Flèches pour conduire, Espace pour déraper, X pour l'objet" : "Sur le téléphone : pilote, kart, roues, puis aile."),
      pret || sans ? el("button", { class: "bigbtn", onclick: () => toSelect() }, pret ? "Choix du circuit ▶" : "Commencer sans attendre ▶") : null));
  L.append(el("div", { class: "lobgrid" }, el("div", { class: "gauche" }, nb, qr), pil));
  L.append(el("div", { class: "roster" }, PEOPLE.map((p) => el("img", { src: p.img, title: p.name, alt: "" }))));
  if (Object.keys(G.cup).length) L.append(el("button", { class: "petit raz", onclick: () => { G.cup = {}; G.gpRace = 0; G.equipe = null; ["vk_cup", "vk_gprace", "vk_equipe"].forEach((k) => sessionStorage.removeItem(k)); lobbyRender(); } }, "Remettre le classement général à zéro"));
}
/* ---------- écran du choix du circuit (le joueur 1 choisit depuis son téléphone) ---------- */
function toSelect() {
  clearTimeout(autoT); G.phase = "select"; pauser(false); $("#charge").classList.remove("show"); $("#lights").classList.remove("show"); $("#titlecard").classList.remove("show"); $("#skip").style.display = "none"; viderApercu(); $("#lobby").classList.add("hide"); $("#results").classList.add("hide"); $("#hud").classList.add("hide");
  if (G.T) { G.T.dispose(); G.T = null; clearRace(); }
  Sound.stopLoops(); Sound.play("menu"); Sound.sfx("reveal"); selectRender(); pushLobby();
  if (Sound.preload) Sound.preload(TRACKS[G.track].music);
}
function selectRender() {
  const S = $("#select"); S.replaceChildren(); S.classList.remove("hide");
  const chef = G.slots[firstSlot()], cp = chef && chef.char ? PBY[chef.char] : null;
  const grid = el("div", { class: "selgrid" }, TRACKS.map((t, i) => el("button", { class: "sc" + (G.track === i ? " on" : ""), onclick: () => menu("track", i), ondblclick: () => lancer(G.gpRace === 0) },
    el("img", { src: "vignettes/" + i + ".jpg", alt: "" }), el("span", { class: "n F" }, (i + 1) + ". " + t.name + " " + t.emoji))));
  const volRow = (lab, k, cur) => el("div", { class: "orow" }, el("b", null, lab), el("div", { class: "ochips" }, [0, 0.25, 0.5, 0.75, 1].map((v) => el("button", { class: Math.abs(cur - v) < 0.13 ? "on" : "", onclick: () => menu("vol", v, k) }, v === 0 ? "Muet" : Math.round(v * 100) + " %"))));
  const side = el("div", { class: "panel selside" }, el("h2", { class: "F" }, "Réglages"),
    el("div", { class: "opts" },
      optRow("Bots", "bots", [["facile", "Facile"], ["normal", "Normal"], ["difficile", "Difficile"]]),
      optRow("Cylindrée", "cc", [[50, "50cc"], [100, "100cc"], [150, "150cc"], [200, "200cc"]]),
      optRow("Objets", "items", [["normal", "Normaux"], ["frenetique", "Frénétiques"], ["aucun", "Aucun"]]),
      optRow("Mode", "gp", [[1, "Une course"], [4, "Grand Prix (4)"]]),
      volRow("Musique", "m", Sound.getMusicVol ? Sound.getMusicVol() : 0.55), volRow("Effets", "s", Sound.getSfxVol ? Sound.getSfxVol() : 0.7)),
    G.opt.gp > 1 && G.gpRace > 0 && G.gpRace < G.opt.gp ? el("p", { class: "note" }, "Grand Prix : course " + (G.gpRace + 1) + " sur " + G.opt.gp) : null,
    el("div", { class: "pils" }, G.slots.slice(0, G.want).map((s, i) => s && s.char ? el("img", { src: PBY[s.char].img, title: PBY[s.char].name, style: "border-color:" + SLOTC[i] }) : null)),
    el("button", { class: "bigbtn", onclick: () => lancer(G.gpRace === 0) }, "C'EST PARTI !"),
    el("button", { class: "petit", onclick: () => toLobby() }, "◀ Pilotes et karts"));
  S.append(el("div", { class: "logo F" }, "Choix du circuit", el("small", null, cp ? cp.name + " (joueur " + (firstSlot() + 1) + ") choisit sur son téléphone" : "Clique sur un circuit, ou flèches puis Entrée")),
    el("div", { class: "selwrap" }, grid, side));
}
/* ---------- aperçu 3D des karts dans le lobby ---------- */
const PV = { r: null, scene: null, cam: null, karts: {} };
function previewTick(t, dt) {
  const cvs = document.querySelectorAll("#lobby canvas.pv"); if (!cvs.length) return;
  if (!PV.r) {
    PV.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); PV.r.setPixelRatio(1); PV.r.setSize(480, 640); PV.r.outputColorSpace = THREE.SRGBColorSpace;
    PV.scene = new THREE.Scene(); PV.scene.add(new THREE.HemisphereLight("#ffffff", "#7a90b0", 1.7)); const d = new THREE.DirectionalLight("#fff3dc", 2.6); d.position.set(4, 8, 6); PV.scene.add(d);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.7, 0.35, 48), new THREE.MeshLambertMaterial({ color: "#5b7596" })); pod.position.y = -0.19; PV.scene.add(pod);
    PV.cam = new THREE.PerspectiveCamera(36, 0.75, 0.1, 100); PV.cam.position.set(0, 3.4, 7.6); PV.cam.lookAt(0, 1.55, 0);
  }
  cvs.forEach((c) => {
    const i = +c.dataset.i, s = G.slots[i]; if (!s || !s.char) return;
    const key = s.char + JSON.stringify(cfgOk(s.cfg)) + (s.step === 2 ? "g" : "");
    let K = PV.karts[i];
    if (!K || K.key !== key) { if (K) freeDeep(K.g); const g = makeKart(PBY[s.char], -1, s.cfg); if (s.step === 2) { g.userData.glider.visible = true; g.userData.glider.scale.setScalar(0.8); } K = PV.karts[i] = { key, g }; PV.scene.add(g); }
    Object.values(PV.karts).forEach((o) => (o.g.visible = o === K));
    const far = s.step === 2, tall = MOUNTS.has(cfgOk(s.cfg).b); PV.cam.position.set(0, far || tall ? 6.0 : 4.2, far ? 15.5 : tall ? 15.5 : 11.8); PV.cam.lookAt(0, far ? 3.2 : tall ? 2.7 : 1.35, 0);
    K.g.rotation.y = t * 0.7 + i; K.g.userData.wheels.forEach((w) => (w.children[0].rotation.z -= 2 * dt));
    if (K.g.userData.rig) K.g.userData.rig.drive({ v: 6, air: false }, dt); if (K.g.userData.cal && !K.g.userData.rig) K.g.userData.cal.pose("wave", t, { seated: true }); if (K.g.userData.pil) K.g.userData.pil.pose({ phase: "wave", legs: K.g.userData.rig ? K.g.userData.rig.legs : null }, dt);
    PV.r.render(PV.scene, PV.cam);
    const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height); x.drawImage(PV.r.domElement, 0, 0);
  });
}
function viderApercu() { Object.values(PV.karts).forEach((K) => freeDeep(K.g)); PV.karts = {}; }
function optRow(label, key, choices) {
  return el("div", { class: "orow" }, el("b", null, label), el("div", { class: "ochips" }, choices.map(([v, t]) => el("button", { class: G.opt[key] === v ? "on" : "", onclick: () => menu("opt", v, key) }, t))));
}
function setWant(n) {
  G.want = n; sessionStorage.setItem("vk_want", n);
  for (let i = n; i < 4; i++) if (G.slots[i]) { if (!G.slots[i].kb) hub.send(G.slots[i].pid, { t: "full", why: "Le nombre de joueurs a changé." }, true); G.slots[i] = null; }
  Sound.sfx("ui"); admettre(); if (G.phase === "lobby") lobbyRender(); pushLobby();
}
function addKeyboard() {
  const k = G.slots.findIndex((x) => x && x.kb);
  if (k >= 0) { G.slots[k] = null; lobbyRender(); pushLobby(); return; }
  let i = G.slots.findIndex((x, n) => !x && n < G.want);
  if (i < 0) { if (G.want < 4) { G.want++; i = G.slots.findIndex((x, n) => !x && n < G.want); } else return; }
  const free = PEOPLE.filter((p) => !taken().includes(p.id));
  G.slots[i] = { pid: "clavier", kb: true, char: free[Math.floor(Math.random() * free.length)].id, step: 3, cfg: { b: pick(BODIES), w: pick(WHEELS), g: pick(GLIDERS) }, input: { s: 0, a: 0, b: 0, d: 0, i: 0 } };
  lobbyRender(); pushLobby(); checkAuto();
}
function toLobby() {
  Sound.stopLoops();
  $("#lights").classList.remove("show"); $("#titlecard").classList.remove("show"); $("#skip").style.display = "none";
  G.phase = "lobby"; pauser(false); $("#results").classList.add("hide"); $("#charge").classList.remove("show"); $("#hud").classList.add("hide"); $("#select").classList.add("hide");
  G.slots.forEach((s) => { if (s && !s.kb && s.step === 3) s.step = 2; }); // on peut revoir son kart
  if (G.T) { G.T.dispose(); G.T = null; }
  G.slots.forEach((s) => { if (s && s.gone) liberation(s); }); admettre();
  clearRace(); Sound.play("menu"); lobbyRender(); pushLobby();
}

/* ================= clavier ================= */
const KB = {};
addEventListener("keydown", (e) => {
  KB[e.code] = true; Sound.init();
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape") { if (G.pause) pauser(false); else if (["intro", "count", "race"].includes(G.phase) && !G.loading) pauser(true); else if (G.phase === "select") toLobby(); else if (G.phase === "results") menu("next"); return; }
  if (G.pause) return;
  const kb = G.slots.find((x) => x && x.kb); if (kb && (e.code === "KeyX" || e.code === "Enter" && G.phase === "race")) kb.itemPress = true;
  if (G.phase === "results" && e.code === "Enter" && performance.now() - G.resT > 1500) menu("next"); // (Entrée lance aussi les objets : on ne saute pas les résultats par mégarde)
  if (G.phase === "intro" && !G.loading && (e.code === "Enter" || e.code === "Space")) endIntro();
  if (G.phase === "lobby" && e.code === "Enter" && ready()) toSelect();
  else if (G.phase === "select" && e.code === "Enter") lancer(G.gpRace === 0);
  else if (G.phase === "select" && (e.code === "ArrowRight" || e.code === "ArrowLeft")) menu("track", G.track + (e.code === "ArrowRight" ? 1 : -1));
});
addEventListener("keyup", (e) => { KB[e.code] = false; });
addEventListener("blur", () => { for (const k in KB) KB[k] = false; }); // une touche lâchée hors de la fenêtre ne reste pas enfoncée
/* pause (Échap) : tout s'arrête, sur la télé seulement */
function pauser(oui) { if (!!G.pause === !!oui) return; G.pause = !!oui; $("#pause").classList.toggle("show", G.pause); if (G.pause) { Sound.stopLoops(); $("#pause button").focus(); } else if (document.activeElement) document.activeElement.blur(); }
$("#pause").addEventListener("click", (e) => { const a = e.target.dataset && e.target.dataset.a; if (a) { Sound.sfx("ui"); menu(a); } });
function kbInput() {
  return { s: (KB.ArrowLeft || KB.KeyA ? -1 : 0) + (KB.ArrowRight || KB.KeyD ? 1 : 0), a: KB.ArrowUp || KB.KeyW ? 1 : 0, b: KB.ArrowDown || KB.KeyS ? 1 : 0, d: KB.Space || KB.ShiftLeft ? 1 : 0, y: KB.ArrowDown || KB.KeyS ? 1 : KB.ArrowUp || KB.KeyW ? -0.2 : 0 };
}
$("#mute").onclick = () => { G.muted = !G.muted; Sound.mute(G.muted); $("#mute").textContent = G.muted ? "🔇" : "🔊"; $("#mute").blur(); }; // (sans blur, Espace recoupait le son au lieu de déraper)
addEventListener("pointerdown", () => Sound.init());

/* ================= rendu 3D ================= */
const renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(80, 140, 60); scene.add(sun);
const loader = new THREE.TextureLoader();
const TEX = {};
PEOPLE.forEach((p) => { TEX[p.id] = loader.load(p.img); TEX[p.id].colorSpace = THREE.SRGBColorSpace; TEX[p.id].userData.keep = true; });
const ciel = creerCiel(); scene.add(ciel); scene.add(sun.target);
const etincelles = new Points(900), halos = new Points(160, 1); scene.add(etincelles.objet, halos.objet);
const ombres = ombresKarts(8); scene.add(ombres);
const qualite = new Qualite(() => { taille(); });
function taille() { renderer.setPixelRatio(definition(Math.max(1, views.length), qualite.echelle)); renderer.setSize(innerWidth, innerHeight, false); }
function resize() { taille(); layoutViews(); }
addEventListener("resize", resize);

const labelTex = (txt, bg) => {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 6, 112, 44, 14); g.fill(); g.beginPath(); g.moveTo(52, 50); g.lineTo(64, 62); g.lineTo(76, 50); g.fill();
  g.fillStyle = "#fff"; g.font = "900 34px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 64, 29);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

/* ---------- maquettes ---------- */
const MAT = {};
const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.52, 18), wheelGeoB = new THREE.CylinderGeometry(0.76, 0.76, 0.7, 18);
// pneu à crampons (bandes claires et sombres dans les couleurs de sommets) : on voit bien les roues tourner
let TIRE = null;
function tireMats() { return TIRE || (TIRE = { side: lam("#ffffff", { vertexColors: true }), cap: lam("#222226"), rim: lam("#f4f4f4"), bolt: lam("#ffcc00") }); }
function pneu(r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 32, 1, true).toNonIndexed(), n = g.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color("#19191d"), b = new THREE.Color("#4a4a54");
  for (let i = 0; i < n; i++) { const q = Math.floor(i / 6) % 2 ? a : b; c.set([q.r, q.g, q.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}
const WHEELDEF = {
  standard: { rf: 0.6, rb: 0.76, wf: 0.52, wb: 0.7, lift: 0 },
  monstre: { rf: 0.95, rb: 1.05, wf: 0.85, wb: 0.95, lift: 0.45 },
  fines: { rf: 0.62, rb: 0.72, wf: 0.24, wb: 0.3, lift: 0 },
  ballon: { rf: 0.68, rb: 0.8, wf: 0.8, wb: 0.95, lift: 0.08 },
  bois: { rf: 0.62, rb: 0.74, wf: 0.4, wb: 0.46, lift: 0 }
};
function wheelMesh(back, type, col) {
  type = type || "standard";
  const m = tireMats(), D = WHEELDEF[type], r = back ? D.rb : D.rf, w = back ? D.wb : D.wf;
  const spin = new THREE.Group();
  let side = m.side, cap = m.cap, rimM = m.rim;
  if (type === "bois") { side = lam("#b07a43"); cap = lam("#c98a4b"); rimM = lam("#8a5a2b"); }
  if (type === "ballon") { side = lam(col.clone().lerp(new THREE.Color("#ffffff"), 0.55)); cap = side; }
  if (type === "fines") rimM = lam("#ffcc00");
  if (type === "monstre") rimM = lam(col);
  let tire;
  if (type === "ballon") { tire = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), side); tire.scale.set(1, w / (2 * r), 1); tire.rotation.x = Math.PI / 2; }
  else { tire = new THREE.Mesh(type === "bois" ? new THREE.CylinderGeometry(r, r, w, 18) : pneu(r, w), side); tire.rotation.x = Math.PI / 2; const fl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, w * 0.995, 24), cap); fl.rotation.x = Math.PI / 2; spin.add(fl); }
  spin.add(tire);
  if (type === "ballon") { for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.04, 4, 20), lam("#ffffff")); st.rotation.y = k * Math.PI / 3; st.rotation.x = Math.PI / 2; st.scale.set(1, 1, 1); spin.add(st); } return spin; }
  if (type === "bois") { [-1, 1].forEach((sd) => { for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, 0.12, 0.05), rimM); sp.position.z = sd * (w / 2 + 0.03); sp.rotation.z = k * Math.PI / 3; spin.add(sp); } }); return spin; }
  [-1, 1].forEach((sd) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.06, 16), rimM); rim.rotation.x = Math.PI / 2; rim.position.z = sd * (w / 2 + 0.01); spin.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 0.95, 0.11, 0.05), m.cap); sp.position.z = sd * (w / 2 + 0.04); sp.rotation.z = k * Math.PI / 5; spin.add(sp); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.08, 10), m.bolt); hub.rotation.x = Math.PI / 2; hub.position.z = sd * (w / 2 + 0.06); spin.add(hub);
  });
  return spin;
}
function makeKart(p, slot, cfg) {
  cfg = cfgOk(cfg);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const col = new THREE.Color(p.color), dark = col.clone().multiplyScalar(0.6);
  const paint = lam(col), paint2 = lam(dark), black = lam("#1b1b1f"), metal = lam("#c9ced6"), white = lam("#ffffff");
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); body.add(b); return b; };
  const mesh = (geo, m, x, y, z, sx, sy, sz, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); o.rotation.set(rx || 0, ry || 0, rz || 0); body.add(o); return o; };
  const tube = (a, b2, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b2), L = A.distanceTo(B); const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8), m); t.position.copy(A).add(B).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); body.add(t); return t; };
  const exhaust = (x, y) => [-0.35, 0.35].forEach((z) => { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 10), metal); ex.rotation.z = Math.PI / 2 + 0.25; ex.position.set(x, y, z); body.add(ex); });
  let stW = null; const wheelSt = (x, y) => { const sw = new THREE.Group(); sw.add(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 14), black), new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.05), black)); sw.position.set(x, y, 0); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.5; body.add(sw); stW = sw; };
  let seatX = -0.45, seatY = 0.95, rig = null;
  if (MOUNTS.has(cfg.b)) { // monture robotique Wandercraft : la structure d'exosquelette et ses jambes remplacent châssis et roues
    rig = mountRig(cfg.b, 2.0); body.add(rig.root); seatX = rig.seatPos.x + 0.06; seatY = rig.seatPos.y;
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.5), paint); accent.position.set(0.28, 2.18, 0); body.add(accent); // repère couleur du joueur sur la ceinture
  } else if (cfg.b === "bolide") {
    box(4.2, 0.2, 2.0, black, 0.1, 0.4, 0);
    mesh(new THREE.CapsuleGeometry(0.42, 2.9, 6, 14), paint, 0.3, 0.62, 0, 1, 0.8, 1.7, 0, 0, Math.PI / 2);
    mesh(new THREE.ConeGeometry(0.55, 1.6, 14), paint, 2.55, 0.55, 0, 1.2, 1, 0.55, 0, 0, -Math.PI / 2);
    [-1, 1].forEach((sd) => { mesh(new THREE.BoxGeometry(1.8, 0.35, 0.5), paint2, -0.3, 0.6, sd * 1.0); mesh(new THREE.BoxGeometry(0.5, 0.12, 2.7), black, 2.75, 0.38, 0); });
    mesh(new THREE.CapsuleGeometry(0.38, 0.4, 4, 10), black, -0.6, 1.0, 0, 1, 1.05, 1.3);
    [-0.7, 0.7].forEach((z) => box(0.14, 0.8, 0.14, black, -2.0, 1.25, z));
    box(0.9, 0.12, 2.9, paint, -2.05, 1.7, 0); box(0.9, 0.5, 0.1, paint2, -2.05, 1.6, 1.45); box(0.9, 0.5, 0.1, paint2, -2.05, 1.6, -1.45);
    exhaust(-2.15, 0.85); wheelSt(0.5, 1.15); seatY = 0.82;
  } else if (cfg.b === "buggy") {
    box(3.4, 0.25, 1.9, metal, 0, 0.55, 0);
    mesh(new THREE.BoxGeometry(1.4, 0.45, 1.6), paint, 1.4, 0.75, 0, 1, 1, 1, 0, 0, -0.25);
    const tm = paint2;
    [-0.85, 0.85].forEach((z) => { tube([1.3, 0.7, z], [0.2, 2.2, z * 0.8], 0.09, tm); tube([0.2, 2.2, z * 0.8], [-1.2, 2.2, z * 0.8], 0.09, tm); tube([-1.2, 2.2, z * 0.8], [-1.6, 0.7, z], 0.09, tm); });
    tube([0.2, 2.2, -0.68], [0.2, 2.2, 0.68], 0.09, tm); tube([-1.2, 2.2, -0.68], [-1.2, 2.2, 0.68], 0.09, tm);
    [-0.4, 0.4].forEach((z) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), lam("#fff6b0", { emissive: new THREE.Color("#887722") })); l.rotation.z = Math.PI / 2; l.position.set(0.25, 2.25, z); body.add(l); });
    mesh(new THREE.CapsuleGeometry(0.4, 0.45, 4, 10), black, -0.55, 1.05, 0, 1, 1.1, 1.3);
    box(0.9, 0.8, 1.1, metal, -1.6, 0.95, 0); exhaust(-2.1, 1.2); wheelSt(0.55, 1.25);
  } else if (cfg.b === "savon") {
    const wood = new THREE.MeshLambertMaterial({ map: (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#c98a4b"; x.fillRect(0, 0, 128, 64); x.strokeStyle = "#8a5a2b"; x.lineWidth = 3; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 16); x.lineTo(128, i * 16); x.stroke(); } x.fillStyle = "#fff"; x.beginPath(); x.arc(64, 32, 15, 0, 7); x.fill(); x.fillStyle = "#e63946"; x.font = "900 22px Arial"; x.textAlign = "center"; x.fillText(String(1 + (p.id.length % 9)), 64, 40); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() });
    box(3.6, 0.7, 1.7, wood, 0, 0.8, 0);
    mesh(new THREE.BoxGeometry(1.0, 0.55, 1.7), wood, 2.1, 0.72, 0, 1, 1, 1, 0, 0, -0.35);
    box(0.12, 0.8, 1.7, paint, -1.75, 1.35, 0); box(3.4, 0.1, 0.12, paint, 0, 1.18, 0.86); box(3.4, 0.1, 0.12, paint, 0, 1.18, -0.86);
    tube([1.3, 1.1, -0.5], [0.5, 1.5, 0.2], 0.04, lam("#e9d8a6")); tube([1.3, 1.1, 0.5], [0.5, 1.5, -0.2], 0.04, lam("#e9d8a6"));
    seatY = 1.0;
  } else {
    box(3.9, 0.22, 2.1, black, 0.1, 0.42, 0);
    mesh(new THREE.CapsuleGeometry(0.5, 2.4, 6, 14), paint, 0.35, 0.72, 0, 1, 1, 1.55, 0, 0, Math.PI / 2);
    mesh(new THREE.SphereGeometry(0.62, 14, 10), paint, 2.05, 0.62, 0, 1.25, 0.62, 1.15);
    mesh(new THREE.CapsuleGeometry(0.16, 2.1, 4, 10), black, 2.72, 0.5, 0, 1, 1, 1, Math.PI / 2, 0, 0);
    [-1, 1].forEach((sd) => mesh(new THREE.CapsuleGeometry(0.28, 1.6, 4, 10), paint, -0.25, 0.62, sd * 0.98, 1, 1, 1, 0, 0, Math.PI / 2));
    mesh(new THREE.CapsuleGeometry(0.42, 0.5, 4, 10), black, -0.55, 1.15, 0, 1, 1.15, 1.35);
    mesh(new THREE.CapsuleGeometry(0.4, 0.6, 4, 10), paint, -1.45, 0.95, 0, 1.1, 1, 1.5, 0, 0, Math.PI / 2); box(0.5, 0.3, 0.8, metal, -1.5, 1.35, 0);
    exhaust(-2.05, 1.08);
    box(0.16, 0.5, 0.16, black, -1.85, 1.45, 0.75); box(0.16, 0.5, 0.16, black, -1.85, 1.45, -0.75);
    mesh(new THREE.CapsuleGeometry(0.12, 2.2, 4, 8), paint2, -1.95, 1.72, 0, 1.4, 1, 1, Math.PI / 2, 0, 0);
    wheelSt(0.55, 1.25);
  }
  // roues
  const W = WHEELDEF[cfg.w], lift = rig ? 0 : W.lift;
  body.position.y = lift;
  const wheels = [];
  if (!rig) [[1.55, 1.08, 0], [1.55, -1.08, 0], [-1.25, 1.12, 1], [-1.25, -1.12, 1]].forEach(([x, z, b]) => {
    const r = b ? W.rb : W.rf, w = new THREE.Group(), spin = wheelMesh(b, cfg.w, col); w.add(spin); w.userData.r = r;
    w.position.set(x, r - lift, z * (1 + (W.wb - 0.6) * (b ? 0.55 : 0.45))); body.add(w); wheels.push(w);
  });
  // aile de vol (repliée tant qu'on ne vole pas)
  const glider = makeGlider(cfg.g, col, dark); glider.visible = false; glider.position.set(rig ? -0.3 : -0.5, (rig ? 5.0 : 3.7) + lift, 0); g.add(glider);
  let sp, cal = null; if (!stW && !rig) wheelSt(seatX + 1, seatY + 0.25);
  if (p.id === "calvin") { // Calvin est un vrai robot 3D, pas un buste : assis au volant, ou debout dans la monture
    cal = buildCalvin(); sp = cal.root;
    if (rig) { cal.root.scale.setScalar(2.0); rig.body.add(cal.root); rig.rider = cal; }
    else { cal.root.scale.setScalar(2.6); cal.pose("drive", 0, { snap: true }); cal.root.position.set(seatX + 0.78, seatY + lift - 0.93 * 2.6 + 0.12, 0); body.add(cal.root); }
  } else {
    const sm = new THREE.SpriteMaterial({ map: TEX[p.id], transparent: true, alphaTest: 0.08 });
    sp = new THREE.Sprite(sm); sp.center.set(0.5, 0.08);
    const im = TEX[p.id].image, asp = im && im.width ? im.width / im.height : 1.27, base = rig ? 2.1 : 2.65; let sw = base, sh = base / asp; if (sh > base * 1.04) { sh = base * 1.04; sw = sh * asp; }
    sp.scale.set(sw, sh, 1); sp.position.set(seatX, seatY + lift, 0); g.add(sp);
  }
  if (hasPilot(p.id)) { // pilote en vrai 3D : assis au volant (bras qui suivent le volant) ou debout dans la monture ; le portrait sert le temps du chargement
    const S = 2.45, wheelAt = () => stW;
    g.userData.pilP = loadPilot(p.id, rig ? { mode: "mount", legs: [0.42, 0.42], hipY: 0.96 } : {}).then((pil) => { if (!pil || g.userData.libere) return; const u = g.userData; articulerPilote(pil, p.id + (rig ? "|monture" : "|kart")).peaux.forEach((q) => { q.receiveShadow = true; });
      if (rig) rig.body.add(pil.root);
      else { pil.root.scale.setScalar(S); pil.root.position.set(seatX - 0.02, seatY - 0.1, 0); body.add(pil.root); const w = wheelAt(); w.position.set(seatX - 0.02 + pil.wheel.x * S, seatY - 0.1 + pil.wheel.y * S, 0); w.rotation.x = 0; pil.wheel.r = 0.32 / S; u.stW = w; }
      if (sp) { sp.visible = false; u.lod = sp; } u.sprite = pil.root; u.pil = pil; pil.pose({ snap: true, phase: "wave", legs: rig ? rig.legs : null }, 1 / 60); });
  }
  let tag = null;
  if (slot >= 0 || cal) { const txt = slot >= 0 ? "J" + (slot + 1) + (cal ? " Calvin" : "") : "Calvin"; tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(txt, slot >= 0 ? SLOTC[slot] : "#4a5a10"), depthTest: false })); tag.scale.set(cal ? 3.6 : 2.4, cal ? 1.2 : 1.2, 1); tag.position.y = rig ? 5.4 : hasPilot(p.id) ? 5.0 : 4.6; tag.renderOrder = 5; g.add(tag); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 10), new THREE.MeshBasicMaterial({ color: "#ffb703", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
  flame.rotation.z = Math.PI / 2; flame.position.set(rig ? -1.0 : -3.0, rig ? 2.4 : 1.0, 0); flame.visible = false; body.add(flame);
  // toute la voiture (châssis, roues, volant, robot) devient un ou deux maillages à articulations : 8 karts ≈ 40 appels de dessin au lieu de 600
  const { peaux } = articuler(g, { garder: [flame, glider] }); peaux.forEach((q) => { q.receiveShadow = true; });
  g.userData = Object.assign(g.userData || {}, { body, wheels, sprite: sp, tag, flame, peintures: peaux.map((q) => q.material).filter((m) => m.emissive), glider, rig, cal, pil: g.userData && g.userData.pil, stW: (g.userData && g.userData.stW) || null });
  return g;
}
function makeGlider(type, col, dark) {
  const g = new THREE.Group(), pm = lam(col, { side: THREE.DoubleSide }), wm = lam("#ffffff", { side: THREE.DoubleSide }), km = lam("#2b2b30");
  const line = (a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, A.distanceTo(B), 4), km); t.position.copy(A).add(B).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(t); };
  if (type === "parapente") {
    for (let k = 0; k < 7; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.6, 6, 1, true, -Math.PI / 2 + (k / 7) * Math.PI * 0.9 + 0.15, Math.PI * 0.9 / 7), k % 2 ? wm : pm); seg.rotation.z = Math.PI / 2; seg.position.set(0, -0.6, 0); g.add(seg); }
    [-2.6, -1.2, 1.2, 2.6].forEach((z) => line([0, 0.4 + (Math.abs(z) < 2 ? 1.6 : 0.6), z], [0, -2.3, z * 0.12]));
  } else if (type === "parasol") {
    const c = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.2, 12, 1, true), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 8; const x = cv.getContext("2d"); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? "#ffffff" : "#" + col.getHexString(); x.fillRect(i * 128 / 12, 0, 128 / 12 + 1, 8); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
    c.position.y = 1.2; g.add(c); line([0, 1.8, 0], [0, -2.3, 0]);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), pm); knob.position.y = 1.85; g.add(knob);
  } else if (type === "planeur") {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 6.4), pm); wing.position.y = 0.6; g.add(wing);
    [-2.6, 2.6].forEach((z) => { const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.6), wm); tip.position.set(0, 0.62, z); g.add(tip); });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.08), pm); tail.position.set(-1.4, 0.9, 0); g.add(tail);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), km); boom.position.set(-0.7, 0.6, 0); g.add(boom);
    [-1, 1].forEach((sd) => line([0, 0.55, sd * 1.2], [0, -2.3, sd * 0.4]));
  } else { // aile delta
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([1.6, 0.4, 0, -1.2, 0.1, -3.2, -0.6, 0.3, 0, 1.6, 0.4, 0, -0.6, 0.3, 0, -1.2, 0.1, 3.2], 3)); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, pm));
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.3), wm); st.position.set(0.2, 0.42, 0); g.add(st);
    [-1, 1].forEach((sd) => line([-0.6, 0.25, sd * 1.4], [-0.2, -2.3, sd * 0.4])); line([1.0, 0.35, 0], [0, -2.3, 0]);
  }
  return g;
}
function giftMats() {
  if (MAT.gift) return;
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const gr = x.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, "#ff4fd8"); gr.addColorStop(0.5, "#ffd93d"); gr.addColorStop(1, "#4fc3ff"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  x.fillStyle = "#ffffff"; x.fillRect(54, 0, 20, 128); x.fillRect(0, 54, 128, 20); x.fillStyle = "#ffffffcc"; x.font = "900 40px Arial"; x.textAlign = "center"; x.fillText("★", 27, 40); x.fillText("★", 101, 114); x.strokeStyle = "#ffffffaa"; x.lineWidth = 6; x.strokeRect(3, 3, 122, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true;
  MAT.gift = new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.92, emissive: new THREE.Color("#7a3a7a") }); MAT.bow = lam("#ffffff", { emissive: new THREE.Color("#777") }); MAT.gift.userData.keep = MAT.bow.userData.keep = true;
  MAT.giftGeo = new THREE.BoxGeometry(1.8, 1.8, 1.8); const E = new THREE.Euler(), Q = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1);
  MAT.bowGeo = assembler([-1, 1].map((s) => [new THREE.TorusGeometry(0.35, 0.12, 6, 12), new THREE.Matrix4().compose(new THREE.Vector3(s * 0.32, 1.1, 0), Q.clone().setFromEuler(E.set(0, Math.PI / 2, s * 0.6)), un)]));
  MAT.giftGeo.userData.keep = MAT.bowGeo.userData.keep = true;
}
function giftBox() { giftMats(); const g = new THREE.Group(); g.add(new THREE.Mesh(MAT.giftGeo, MAT.gift), new THREE.Mesh(MAT.bowGeo, MAT.bow)); return g; }
function objMesh(type) {
  const g = new THREE.Group();
  if (type === "pomme") { const m = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), lam("#d62828")); m.position.y = 0.8; g.add(m); const l = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 5), lam("#2d6a1f")); l.position.set(0.2, 1.75, 0); l.rotation.z = -0.6; g.add(l); return g; }
  if (type === "banane") {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.28, 8, 14, Math.PI * 0.95), lam("#ffd60a"));
    m.rotation.x = -Math.PI / 2 + 0.2; m.position.y = 0.4; g.add(m);
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 4), lam("#5a3a12")); t.position.set(0.75, 0.45, 0); g.add(t);
    [0.6, 2.4, 4.2].forEach((a) => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), lam("#ffe066")); p.scale.set(1.2, 0.25, 0.6); p.position.set(Math.cos(a) * 0.6 - 0.8, 0.12, Math.sin(a) * 0.6); p.rotation.y = a; g.add(p); });
  } else if (type === "vert" || type === "rouge" || type === "bleu") {
    const c = { vert: "#2bb24c", rouge: "#e63946", bleu: "#2a6fdb" }[type];
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 10), lam(c, { emissive: new THREE.Color(c).multiplyScalar(0.25) })); s.scale.set(1, 0.6, 1); s.position.y = 0.7; g.add(s);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.12, 6, 20), lam("#ffffff")); r.rotation.x = Math.PI / 2; r.position.y = 0.6; g.add(r);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), lam("#ffffff")); dot.position.y = 1.2; g.add(dot);
    if (type === "bleu") [-1, 1].forEach((sd) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.3), lam("#ffffff")); w.position.set(0, 1.1, sd * 1.1); w.rotation.x = sd * 0.4; w.name = "wing"; g.add(w); });
  } else if (type === "bombe") {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), lam("#1b1b22")); s.position.y = 1; g.add(s);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 6), lam("#c8a165")); f.position.y = 2.2; g.add(f);
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshBasicMaterial({ color: "#ffdd00" })); sp.position.y = 2.55; sp.name = "spark"; g.add(sp);
    [-0.35, 0.35].forEach((z) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), lam("#fff")); e.position.set(0.88, 1.2, z); g.add(e); });
  } else if (type === "fausse") {
    const b = giftBox(); b.traverse((o) => { if (o.material && o.material === MAT.gift) { o.material = MAT.gift.clone(); o.material.color = new THREE.Color("#ff8a8a"); } }); b.rotation.z = Math.PI; b.position.y = 1.2; g.add(b);
  } else if (type === "boomerang") {
    const m = lam("#c98a3a"); [-1, 1].forEach((sd) => { const a = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.45), m); a.position.set(0.55, 1, sd * 0.45); a.rotation.y = sd * 0.7; g.add(a); });
  } else if (type === "feu") {
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshBasicMaterial({ color: "#ff6a00" })); s1.position.y = 0.8; g.add(s1);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd000", transparent: true, opacity: 0.4 })); s2.position.y = 0.8; g.add(s2);
  } else if (type === "onde") {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.25, 6, 32), new THREE.MeshBasicMaterial({ color: "#7fd7ff", transparent: true, opacity: 0.8, depthWrite: false })); r.rotation.x = Math.PI / 2; g.add(r);
  } else if (type === "boom") {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: "#ff9f1c", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(s);
  }
  return g;
}

/* ---------- étincelles (rendu.js : un seul appel de dessin pour toutes) ---------- */
const spark = (x, y, z, c, vx, vy, vz, life, size, brille, poids, gonfle) => etincelles.ajouter(x, y, z, c, vx, vy, vz, life, (size || 0.5) * 1.25, brille, poids, gonfle);
const fumee = (x, y, z, c, vx, vy, vz, life, size) => etincelles.ajouter(x, y, z, c, vx, vy, vz, life, size, 0, -0.02, 1.8); // douce, grossit et s'efface

/* ================= vues (écran partagé) ================= */
const views = []; // { k, cam, rect, dom }
function layoutViews() {
  const W = innerWidth, H = innerHeight, n = views.length;
  const R = n <= 1 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
  views.forEach((v, i) => {
    const r = R[i]; v.rect = { x: r[0] * W, y: r[1] * H, w: r[2] * W, h: r[3] * H };
    v.cam.aspect = v.rect.w / v.rect.h; v.cam.updateProjectionMatrix();
    Object.assign(v.dom.style, { left: v.rect.x + "px", top: v.rect.y + "px", width: v.rect.w + "px", height: v.rect.h + "px" });
  });
  views.forEach((v, i) => { v.dom.classList.toggle("dr", n >= 3 && i % 2 === 1); v.dom.classList.toggle("multi", n >= 2); }); // colonne de droite : affichage en miroir, le centre reste libre
  const hudE = $("#hud"); hudE.dataset.n = n; $("#stand").style.display = n >= 2 ? "none" : "flex";
  document.querySelectorAll(".sep").forEach((s) => s.remove());
  if (n === 2) $("#vps").append(el("div", { class: "sep", style: "left:0;right:0;top:calc(50% - 2px);height:4px" }));
  if (n >= 3) { $("#vps").append(el("div", { class: "sep", style: "left:0;right:0;top:calc(50% - 2px);height:4px" })); $("#vps").append(el("div", { class: "sep", style: "top:0;bottom:0;left:calc(50% - 2px);width:4px" })); }
}
function makeViewDom(k) {
  const p = PBY[k.char];
  const d = el("div", { class: "vp" },
    el("div", { class: "vit" }), el("div", { class: "ink" }), el("div", { class: "flash" }), el("div", { class: "fin" }),
    el("div", { class: "lap F stroke" }, el("span", { class: "coins" }, "🪙 ", el("u", null, "0")), el("span", null, TRACKS[G.track].type === "p2p" ? " SECTION " : " TOUR ", el("i", null, "1"), "/" + LAPS)),
    el("div", { class: "itm vide" }, el("span"), el("small")),
    el("div", { class: "place F stroke" }, "8", el("sup", null, "e")),
    el("div", { class: "who" }, el("img", { src: p.img }), el("b", { class: "stroke", style: "color:" + SLOTC[k.human] }, "J" + (k.human + 1) + " " + p.name)),
    el("div", { class: "msg F stroke" }), el("div", { class: "lk" }));
  $("#vps").append(d); return d;
}

/* ================= course ================= */
/* Les karts vivent en « coordonnées de piste » : s (abscisse le long de la piste), d (décalage latéral),
   psi (cap par rapport à la piste), h (hauteur au-dessus de la route). Loopings, tire-bouchons et ponts
   deviennent naturels : la piste porte son propre repère (avant T, haut U, droite R). */
const V3 = THREE.Vector3;
// libère la mémoire graphique (géométries, matières, textures) de ce qu'on retire de la scène
function freeDeep(o) { if (!o) return; if (o.parent) o.parent.remove(o); if (o.userData) o.userData.libere = true; o.traverse((q) => { if (q.geometry && !q.isSprite && !q.geometry.userData.keep) q.geometry.dispose(); if (q.skeleton) q.skeleton.dispose();
  [].concat(q.material || []).forEach((m) => { if (m.userData.keep || m.userData.commune) return; for (const k of ["map", "alphaMap", "emissiveMap"]) if (m[k] && !m[k].userData.keep) m[k].dispose(); m.dispose(); }); }); }
function clearRace() {
  G.loading = false;
  G.karts.forEach((k) => { freeDeep(k.mesh); if (k.heldMesh) freeDeep(k.heldMesh); }); G.karts = [];
  G.objs.forEach((o) => freeDeep(o.mesh)); G.objs = []; etincelles.vider(); halos.vider(); ombres.count = 0;
  (G.lots || []).forEach((m) => { scene.remove(m); m.dispose(); }); G.lots = []; G.boxMeshes = []; G.coinMeshes = [];
  if (G.tribunes) { freeDeep(G.tribunes); G.tribunes = null; } if (G.public) { scene.remove(G.public.objet); G.public.liberer(); G.public = null; } G.fans = [];
  views.length = 0; $("#vps").replaceChildren();
}
const sOf = (dist) => { const T = G.T; return T.closed ? T.wrapS(dist) : T.wrapS(T.START + dist); };
// niveaux des bots : étalés du plus fort au plus faible (pas tous au même niveau), selon la difficulté choisie
let BOTLV = [];
function botStat(n) {
  if (!BOTLV.length) { const [hi, lo] = { facile: [0.94, 0.8], normal: [1.0, 0.86], difficile: [1.04, 0.93] }[G.opt.bots] || [1.0, 0.86];
    BOTLV = Array.from({ length: 8 }, (_, i) => hi - (hi - lo) * i / 7).sort(() => Math.random() - 0.5); }
  return BOTLV[n % 8];
}
// écran de préparation affiché AVANT la construction du circuit (une à trois secondes) : plus d'écran figé ni noir
function lancer(fromLobby, rejouer) {
  if (G.lance || !G.slots.slice(0, G.want).some((s) => s && s.char)) return; G.lance = true; chargement(true); Sound.init(); Sound.stopLoops();
  requestAnimationFrame(() => setTimeout(() => { G.lance = false; startRace(fromLobby, rejouer); }, 30));
}
const CONSEILS = ["Garde l'objet appuyé : une banane ou un galet tenu derrière toi sert de bouclier.", "Plus le dérapage est long, plus le turbo est fort : bleu, orange, puis violet.", "Saute en haut d'un tremplin : la figure donne un petit turbo à l'atterrissage.", "Au départ, accélère juste après le deuxième feu rouge : ça part comme une fusée.", "Reste derrière un autre kart deux secondes : l'aspiration te propulse.", "Dix pièces en poche, et le kart va plus vite. Mais un choc en fait perdre trois.", "Le klaxon arrête tout, même le galet bleu.", "Le raccourci dans l'herbe ne vaut le coup qu'avec un turbo."];
function chargement(oui) {
  const c = $("#charge"); c.classList.toggle("show", oui); if (!oui) return; const t = TRACKS[G.track]; $("#titlecard").classList.remove("show");
  c.replaceChildren(el("img", { class: "fond", src: "vignettes/" + G.track + ".jpg", alt: "" }), el("div", { class: "cc" }, el("div", { class: "num F" }, "CIRCUIT " + (G.track + 1)), el("div", { class: "nm F" }, t.name), el("div", { class: "pt" }, el("i"), el("i"), el("i")), el("p", null, pick(CONSEILS))));
}
function startRace(fromLobby, rejouer) {
  if (!G.slots.slice(0, G.want).some((s) => s && s.char)) return;
  G.lance = false; pauser(false); $("#select").classList.add("hide");
  if (fromLobby === true || G.gpRace >= G.opt.gp || G.gpRace === 0) { if (!rejouer) G.equipe = null; G.gpRace = 0; G.cup = {}; sessionStorage.removeItem("vk_cup"); }
  G.gpRace++; sessionStorage.setItem("vk_gprace", G.gpRace);
  Sound.init();
  clearRace(); chargement(true);
  if (G.T) G.T.dispose();
  const def = TRACKS[G.track];
  G.T = buildTrack(def, scene); if (!window.VK_sansFusion) G.fusion = fusionnerDecor(G.T);
  scene.fog = new THREE.Fog(def.fog, 70, def.fogFar); G.fog0 = null; ciel.regler(def); eclairer(def, hemi, sun);
  const T = G.T;
  const humans = G.slots.map((s, i) => (s && s.char && i < G.want ? i : -1)).filter((i) => i >= 0);
  const used = humans.map((i) => G.slots[i].char);
  // les adversaires restent les mêmes pendant tout un Grand Prix (et quand on rejoue) : le classement général a un sens
  const pool = PEOPLE.filter((p) => !used.includes(p.id)).sort(() => Math.random() - 0.5), order = [], nb = KARTS - humans.length;
  if (!G.equipe && G.gpRace > 1) try { G.equipe = JSON.parse(sessionStorage.getItem("vk_equipe")); } catch (e) { /* */ }
  const eq = G.equipe && G.equipe.opt === G.opt.bots ? G.equipe.l : []; if (!eq.length) BOTLV = [];
  const garde = eq.filter((b) => PBY[b.char] && !used.includes(b.char)).slice(0, nb), libres = pool.filter((p) => !garde.some((b) => b.char === p.id));
  while (garde.length < nb) garde.push({ char: libres.pop().id, cfg: { b: pick(BODIES), w: pick(WHEELS), g: pick(GLIDERS) }, stat: botStat(garde.length) });
  G.equipe = { opt: G.opt.bots, l: garde }; sessionStorage.setItem("vk_equipe", JSON.stringify(G.equipe));
  garde.forEach((b) => order.push({ char: b.char, human: -1, cfg: b.cfg, stat: b.stat }));
  humans.forEach((i) => order.push({ char: G.slots[i].char, human: i, cfg: cfgOk(G.slots[i].cfg || (G.slots[i].kb ? JSON.parse(localStorage.getItem("vk_kbcfg") || "null") : null)) }));
  order.forEach((o, n) => {
    const row = Math.floor(n / 2), dist = -6 - row * 4.5, d = (n % 2 ? -1 : 1) * T.halfAt(sOf(dist)) * 0.42;
    const mesh = makeKart(PBY[o.char], o.human, o.cfg); scene.add(mesh);
    const k = { n, char: o.char, human: o.human, dist, s: sOf(dist), d, psi: 0, v: 0, h: 0, vh: 0, air: false, rampAir: false, trick: 0, x: 0, y: 0, z: 0,
      mesh, item: null, cnt: 0, roulette: 0, rItem: null, spin: 0, spinRot: 0, boost: 0, star: 0, shrink: 0, ink: 0, rocket: 0, inv: 0, fall: 0,
      driftDir: 0, dArm: true, charge: 0, hop: 0, wrong: 0, finished: false, place: n + 1, slope: 0, pitch: 0,
      stat: o.human >= 0 ? 1 : o.stat || botStat(n), coins: 0, slip: 0, bot: { lane: (Math.random() - 0.5) * 1.0, laneT: 0, itemT: 0, drift: 0 }, lastAcc: 0, lapShown: 0 };
    worldOf(k); G.karts.push(k);
  });
  // pièces et boîtes : dessinées par lots ; G.coinMeshes et G.boxMeshes ne portent que la position et la visibilité
  if (!MAT.coin) { MAT.coin = new THREE.MeshLambertMaterial({ color: "#ffcf26", emissive: new THREE.Color("#8a5c00") }); const plat = new THREE.Matrix4().makeRotationX(Math.PI / 2); MAT.coinGeo = assembler([[new THREE.CylinderGeometry(0.85, 0.85, 0.2, 22), plat], [new THREE.TorusGeometry(0.78, 0.13, 6, 22), null], [new THREE.BoxGeometry(0.24, 0.8, 0.3), null, "#ffe9a0"]]); MAT.coin.vertexColors = true; MAT.coinGeo.userData.keep = MAT.coin.userData.keep = true; }
  giftMats(); const lot = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); G.lots.push(m); return m; }; G.lots = [];
  G.coinMeshes = T.coins.map((cn) => { cn.alive = true; cn.t = 0; return { visible: true, position: T.posAt(cn.s, cn.d, 1.1), haut: T.frame(cn.s).U }; });
  if (G.opt.items === "aucun") T.boxes.length = 0;
  G.boxMeshes = T.boxes.map((b) => { b.up = T.frame(b.s).U; b.base = T.posAt(b.s, b.d, 1.4); b.alive = true; b.t = 0; return { visible: true, position: b.base.clone() }; });
  G.lotPieces = lot(MAT.coinGeo, MAT.coin, G.coinMeshes.length); G.lotBoites = lot(MAT.giftGeo, MAT.gift, G.boxMeshes.length); G.lotNoeuds = lot(MAT.bowGeo, MAT.bow, G.boxMeshes.length);
  tribunes(T, order.map((o) => o.char));
  // vues
  G.karts.filter((k) => k.human >= 0).sort((a, b) => a.human - b.human).forEach((k) => {
    const cam = new THREE.PerspectiveCamera(68, 1, 0.5, 3000);
    views.push({ k, cam, dom: makeViewDom(k), cp: new V3(k.x, k.y + 30, k.z), off: new V3(0, 30, 0), cu: new V3(0, 1, 0), msgT: 0 });
  });
  layoutViews(); taille(); qualite.raz();
  $("#lobby").classList.add("hide"); $("#results").classList.add("hide"); $("#hud").classList.remove("hide");
  $("#count").textContent = ""; $("#timer").textContent = "";
  G.phase = "intro"; G.introT = 0; G.raceT = 0; G.finishT = null; G.results = null; G.lastBlue = -99; G.lastZap = -99;
  setupIntro(def);
  drawMiniBase();
  Sound.play(def.music);
  pushLobby();
  prepareRace();
}
/* ---------- tribunes : les amis qui ne courent pas, tous dessinés en une fois, avec des banderoles pour les joueurs ---------- */
function tribunes(T, enCourse) {
  const amis = PEOPLE.filter((p) => !enCourse.includes(p.id)), places = [], pieces = [], band = [], M = new THREE.Matrix4(), un = new V3(1, 1, 1), q = new THREE.Quaternion(); let fi = 0; G.fans = [];
  const bois = ["#8b5a2b", "#a0522d", "#b5703c"], teintes = ["#e63946", "#ffd60a", "#3a86ff", "#2bb24c"];
  T.stands.forEach((st, n) => {
    const f = T.frame(st.s), o = T.posAt(st.s, st.d, 0), R = f.R.clone().multiplyScalar(st.side || 1); q.setFromRotationMatrix(M.makeBasis(f.T, f.U, f.R)); const at = (x, y, z) => o.clone().addScaledVector(f.T, x).addScaledVector(f.U, y).addScaledVector(R, z), mat = (x, y, z) => new THREE.Matrix4().compose(at(x, y, z), q, un);
    const fan = { s: st.s, cool: 0, jump: 0, i: [] };
    if (st.solo) { fan.i.push(places.length); const p = at(0, 0, 0); places.push({ x: p.x, y: p.y, z: p.z, u: f.U.toArray(), k: 3, img: fi++ % amis.length, ph: Math.random() * 6 }); }
    else for (let rg = 0; rg < 3; rg++) { pieces.push([new THREE.BoxGeometry(8.4, 0.5, 1.9), mat(0, 0.45 + rg * 1.15, rg * 1.75), bois[rg]], [new THREE.BoxGeometry(8.4, rg * 1.15 + 0.3, 0.2), mat(0, (rg * 1.15) / 2, rg * 1.75 - 0.9), "#5a3a20"]);
      for (let c = 0; c < 4; c++) { fan.i.push(places.length); const p = at((c - 1.5) * 1.95 + (rg % 2 ? 0.5 : -0.4), 0.7 + rg * 1.15, rg * 1.75); places.push({ x: p.x, y: p.y, z: p.z, u: f.U.toArray(), k: 2.35 + Math.random() * 0.35, img: fi++ % amis.length, ph: Math.random() * 6 }); } }
    if (!st.solo) { [-4.2, 4.2].forEach((x) => pieces.push([new THREE.CylinderGeometry(0.09, 0.09, 7.4, 6), mat(x, 3.7, 4.6), "#e8e8ec"])); band.push({ o: at(0, 5.7, 4.6), d: f.T.clone().multiplyScalar(-(st.side || 1)), u: f.U, n: R, l: 8.2, h: 1.55 }); }
    pieces.push([new THREE.CylinderGeometry(0.06, 0.06, 4, 5), mat(st.solo ? 1.3 : 4.9, 2, 0), "#dddddd"], [new THREE.BoxGeometry(1.5, 0.95, 0.06), mat((st.solo ? 1.3 : 4.9) + 0.8, 3.5, 0), teintes[n % 4]]);
    G.fans.push(fan);
  });
  const g = new THREE.Group(); if (pieces.length) { const m = new THREE.Mesh(assembler(pieces), lam("#ffffff", { vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m); pieces.forEach((x) => x[0].dispose()); }
  const textes = G.karts.filter((k) => k.human >= 0).map((k) => ({ t: "ALLEZ " + PBY[k.char].name.toUpperCase() + " !", fond: SLOTC[k.human] })); if (T.closed || textes.length < 3) textes.push({ t: "PLEIN GAZ !", fond: "#1d3557" });
  const b = creerBanderoles(band, textes); if (b) g.add(b); G.tribunes = g; scene.add(g); G.places = places; G.imgPublic = amis;
}
/* ---------- chargement : tout ce qui sera affiché pendant la course est préparé AVANT l'intro
   (pilotes 3D, shaders, textures, géométries, objets, étincelles), sinon le premier affichage de chaque élément fige l'image ---------- */
async function prepareRace() {
  const id = (G.raceId = (G.raceId || 0) + 1);
  G.loading = true; G.loadT0 = performance.now(); const T = G.T;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await Promise.race([Promise.all(G.karts.map((k) => k.mesh.userData.pilP).filter(Boolean)), wait(5000)]);
    if (id !== G.raceId || !G.loading) return;
    // portraits des supporters (le dessin attend les images, 3 s au plus), puis ombres du circuit
    await Promise.race([Promise.all(G.imgPublic.map((p) => { const im = TEX[p.id].image; if (im && im.complete && im.width) return im; return new Promise((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(i); i.src = p.img; }); })).then((l) => { if (id !== G.raceId || G.public) return; G.public = creerPublic(G.places, l); G.public.jour.value = T.def.night ? 0.82 : 1; scene.add(G.public.objet); }), wait(3000)]);
    if (id !== G.raceId || !G.loading) return;
    if (!window.VK_sansOmbres) ombresPiste(T, sun, renderer);
    // un exemplaire caché de chaque objet lançable et d'une étincelle, pour compiler leurs shaders maintenant
    const tmp = ["banane", "vert", "bleu", "bombe", "fausse", "boomerang", "feu", "onde", "boom", "pomme"].map((t) => objMesh(t));
    const far = G.T.posAt(G.karts[0].s, 0, 2);
    tmp.forEach((m) => { m.position.copy(far); scene.add(m); });
    // tout rendre visible le temps d'un dessin : envoie au GPU les géométries et textures de toute la piste
    const saved = []; scene.traverse((o) => { saved.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); toutVisible(T);
    introCam(0);
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, cine), wait(6000)]);
    if (id === G.raceId) { renderer.setScissorTest(true); renderer.setViewport(0, 0, 1, 1); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, cine); }
    saved.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; });
    // on retire les exemplaires sans libérer leurs matériaux : les programmes compilés restent en cache pour la course
    tmp.forEach((m) => { scene.remove(m); m.traverse((q) => q.geometry && q.geometry.dispose()); });
  } catch (e) { console.warn("préchargement", e); }
  if (id !== G.raceId || !G.loading) return;
  G.loading = false; G.introT = 0; chargement(false); carton(); last = performance.now(); acc = 0; qualite.raz();
  window.VK_loadMs = Math.round(performance.now() - G.loadT0);
}
/* ---------- intro façon grand prix : survol, nom du circuit, plongée sur la grille ---------- */
const cine = new THREE.PerspectiveCamera(60, 1, 0.5, 4000);
function setupIntro(def) {
  const T = G.T; let mx = 0, ay = 0; for (let i = 0; i < T.N; i++) { mx = Math.max(mx, Math.hypot(T.px[i], T.pz[i])); ay += T.py[i] / T.N; }
  let sA = T.L * 0.3; for (let i = 0; i < T.N; i++) if (T.uy[i] < -0.3) { sA = Math.max(0, i * 2 - 70); break; }
  if (sA === T.L * 0.3 && T.ramps.length) sA = Math.max(0, T.ramps[0].s - 70);
  G.intro = { mx, ay, sA, a0: Math.random() * 6.28 };
  const tc = $("#titlecard"); tc.querySelector(".num").textContent = "CIRCUIT " + (G.track + 1) + " " + def.emoji;
  tc.querySelector(".nm").textContent = def.name.toUpperCase();
  tc.querySelector(".sub").textContent = def.type === "p2p" ? "3 sections · d'un point à un autre" : "3 tours";
  tc.classList.remove("show");
  $("#vps").style.visibility = "hidden"; $("#mini").style.visibility = "hidden"; $("#stand").style.visibility = "hidden"; $("#skip").style.display = "block";
  $("#lights").classList.remove("show"); $("#lights").querySelectorAll("i").forEach((l) => (l.className = ""));
}
function carton() { const id = G.raceId; setTimeout(() => { if (G.phase === "intro" && id === G.raceId) { $("#titlecard").classList.add("show"); Sound.sfx("intro"); } }, 500); }
function introCam(t) {
  const T = G.T, I = G.intro, cam = cine, sm = (x) => x * x * (3 - 2 * x);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0);
  if (t < 2.8) { const a = I.a0 + t * 0.22, r = I.mx * 1.15; cam.position.set(Math.cos(a) * r, I.ay + I.mx * 0.55, Math.sin(a) * r); cam.lookAt(0, I.ay, 0); }
  else if (t < 5.6) { const u = (t - 2.8) / 2.8, s = I.sA + u * 170; cam.position.copy(T.posAt(s, 0, 9)); cam.up.copy(T.frame(s).U); cam.lookAt(T.posAt(s + 35, 0, 2)); }
  else { const u = sm(Math.min(1, (t - 5.6) / 2.4)); const a = T.posAt(sOf(28), 9, 20), b = T.posAt(sOf(-34), 0, 6); cam.position.copy(a.lerp(b, u)); cam.up.copy(T.frame(sOf(-10)).U); cam.lookAt(T.posAt(sOf(-12 + u * 14), 0, 1.5)); }
}
function endIntro() {
  $("#titlecard").classList.remove("show"); $("#skip").style.display = "none";
  $("#vps").style.visibility = ""; $("#mini").style.visibility = ""; $("#stand").style.visibility = "";
  $("#lights").classList.add("show");
  G.phase = "count"; G.countT = 0; lightsSet(1); Sound.sfx("light");
}
function lightsSet(n, green) { $("#lights").querySelectorAll("i").forEach((l, i) => (l.className = green ? "g" : i < n ? "r" : "")); }
/* position et orientation dans le monde */
function worldOf(k) {
  const T = G.T, f = T.frame(k.s);
  k.T = f.T; k.U = f.U; k.R = f.R;
  const p = f.p.addScaledVector(f.R, k.d).addScaledVector(f.U, k.h);
  if (k.fall > 0 && k.fp) { k.x = k.fp.x; k.y = k.fp.y; k.z = k.fp.z; return; }
  k.x = p.x; k.y = p.y; k.z = p.z;
}
/* ---------- fluidité : la course avance par pas fixes de 1/60 s ; l'image montre un état intermédiaire entre les deux derniers pas,
   sinon karts et décor tremblent dès que l'écran n'est pas exactement à 60 Hz ---------- */
const LISSE = ["s", "d", "h", "psi", "spinRot"];
function memoriser() { for (const k of G.karts) { k.av = { dist: k.dist, d: k.d, h: k.h, psi: k.psi, spinRot: k.spinRot, fp: k.fall > 0 && k.fp ? k.fp.clone() : null }; } for (const o of G.objs) { if (!o.pa) o.pa = new V3(); o.pa.copy(o.mesh.position); o.vu = (o.vu || 0) + 1; } }
function intermediaire(a) {
  for (const k of G.karts) { const p = k.av; k.vrai = LISSE.map((c) => k[c]); if (!p || Math.abs(k.dist - p.dist) > 6 || Math.abs(k.d - p.d) > 4) continue; const m = (x, y) => x + (y - x) * a, da = Math.atan2(Math.sin(k.psi - p.psi), Math.cos(k.psi - p.psi));
    k.s = sOf(m(p.dist, k.dist)); k.d = m(p.d, k.d); k.h = m(p.h, k.h); k.psi = p.psi + da * a; k.spinRot = k.spinRot ? m(p.spinRot, k.spinRot) : 0; worldOf(k); if (k.fall > 0 && k.fp && p.fp) { k.x = m(p.fp.x, k.fp.x); k.y = m(p.fp.y, k.fp.y); k.z = m(p.fp.z, k.fp.z); } }
  for (const o of G.objs) if (o.vu > 1 && o.pa) { o.pv = o.pv || new V3(); o.pv.copy(o.mesh.position); if (o.pa.distanceToSquared(o.pv) < 36) o.mesh.position.lerpVectors(o.pa, o.pv, a); }
}
function retablir() { for (const k of G.karts) { if (!k.vrai) continue; const tourne = k.spinRot === 0; LISSE.forEach((c, i) => { k[c] = k.vrai[i]; }); if (tourne && k.spin <= 0) k.spinRot = 0; k.vrai = null; worldOf(k); } for (const o of G.objs) if (o.pv) { o.mesh.position.copy(o.pv); o.pv = null; } }
function rankKarts() {
  const arr = G.karts.slice().sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist));
  arr.forEach((k, i) => { k.place = i + 1; });
  return arr;
}
function pickItem(k) {
  // comme dans Mario Kart : la qualité de l'objet dépend surtout de l'ÉCART avec le premier (≈ 5 s de retard = meilleurs objets)
  const lead = G.karts.find((o) => o.place === 1), gap = lead && lead !== k ? Math.max(0, lead.dist - k.dist) : 0;
  const gapF = Math.max(0, Math.min(1, (gap - 15) / 150)), placeF = (k.place - 1) / (KARTS - 1);
  const f = G.opt.items === "frenetique" ? 1 : k.place === 1 ? 0 : Math.max(gapF, placeF * 0.9); // plus on est loin derrière, meilleurs sont les objets (fusée, étoile, turbos)
  const w = TABLE.map(([id, a, b, c]) => {
    let x = f < 0.5 ? a + (b - a) * f * 2 : b + (c - b) * (f - 0.5) * 2;
    if (id === "bleu" && (G.raceT - G.lastBlue < 15 || G.objs.some((o) => o.type === "bleu"))) x = 0;
    if (id === "eclair" && G.raceT - G.lastZap < 25) x = 0;
    return [id, Math.max(0, x)];
  });
  let tot = w.reduce((s, x) => s + x[1], 0), r = Math.random() * tot;
  for (const [id, x] of w) { r -= x; if (r <= 0) return id; }
  return "banane";
}
const HOLD = new Set(["banane", "fausse", "vert", "rouge", "bombe"]);
function hit(k, dur, by, kind) {
  if (k.star > 0 || k.rocket > 0 || k.inv > 0 || k.fall > 0 || (k.giant > 0 && dur < 1.5)) return false;
  k.held = false; if (by && by !== k) by.pEv = { name: "cheer", t: G.t };
  if (by && by !== k && by.human >= 0) { Sound.sfx("yay"); buzz(by, [20, 30, 20]); }
  k.spin = dur; k.inv = dur + 0.7; k.driftDir = 0; k.charge = 0; k.boost = 0; k.hop = 0.35; k.coins = Math.max(0, (k.coins || 0) - 3); k.slip = 0;
  if (k.human >= 0) { Sound.sfx(kind === "slip" ? "slip" : "ouch"); buzz(k, [80, 60, 160]); }
  if (by && by !== k && by.human >= 0) Sound.sfx("touche");
  for (let i = 0; i < 10; i++) spark(k.x, k.y + 1.5, k.z, "#ffe066", (Math.random() - 0.5) * 12, 6 + Math.random() * 6, (Math.random() - 0.5) * 12, 0.6, 0.6);
  return true;
}
function buzz(k, p) { const s = G.slots[k.human]; if (s && !s.kb) hub.send(s.pid, { t: "buzz", p }, false); }
const relS = (a, b) => G.T.dS(a, b);
function useItem(k, dir) {
  if (!k.item || k.roulette > 0 || k.spin > 0 || k.fall > 0) return;
  dir = dir || 0; k.pEv = { name: "throw", t: G.t };
  const it = k.item.replace("3", ""), me = k.human >= 0, cps = Math.cos(k.psi), sps = Math.sin(k.psi), back = dir < 0, fwdT = dir > 0;
  const psiBack = Math.atan2(Math.sin(k.psi + Math.PI), Math.cos(k.psi + Math.PI));
  const spawn = (type, o) => { const m = objMesh(type); scene.add(m); const ob = Object.assign({ type, mesh: m, owner: k, t: 0, s: k.s, d: k.d, h: 0 }, o); G.objs.push(ob); return ob; };
  if (it === "banane" || it === "fausse") {
    if (fwdT) spawn(it, { s: G.T.wrapS(k.s + 4 * cps), d: k.d + 4 * sps, h: 1.8, vh: 13, fs: Math.max(0, k.v) + 30, fly: true, ds: 0 }); // lancée loin devant, en cloche
    else spawn(it, { s: G.T.wrapS(k.s - 3.6 * cps), d: k.d - 3.6 * sps }); me && Sound.sfx("drop"); }
  else if (it === "vert") { spawn("vert", { s: G.T.wrapS(k.s + (back ? -4.2 : 3.6) * cps), d: k.d + (back ? -4.2 : 3.6) * sps, psi: back ? psiBack : k.psi, sp: 64, life: 8 }); me && Sound.sfx("throw"); }
  else if (it === "rouge") { const tgt = back ? null : G.karts.find((o) => o.place === k.place - 1 && !o.finished); spawn(tgt ? "rouge" : "vert", { s: G.T.wrapS(k.s + (back ? -4.2 : 3.6)), d: k.d, psi: back ? Math.PI : 0, sp: 62, life: tgt ? 12 : 8, target: tgt }); me && Sound.sfx("throw"); }
  else if (it === "boomerang") { spawn("boomerang", { s: G.T.wrapS(k.s + (back ? -4 : 4)), d: k.d, psi: back ? Math.PI : 0, sp: 58, life: 3.2, back: true }); me && Sound.sfx("throw"); }
  else if (it === "feu") { if (!(k.fireT > 0)) k.fireT = 8; spawn("feu", { s: G.T.wrapS(k.s + (back ? -3.8 : 3.6)), d: k.d, psi: (back ? Math.PI : 0) + (Math.random() - 0.5) * 0.5, sp: 55, life: 2.8 }); me && Sound.sfx("throw"); return; }
  else if (it === "turboOr") { if (!(k.goldT > 0)) k.goldT = 7; k.boost = Math.max(k.boost, 0.9); k.v = Math.max(k.v, BOOSTV * 0.9); me && Sound.sfx("boost"); return; }
  else if (it === "klaxon") {
    Sound.sfx("klaxon"); const w = objMesh("onde"); w.position.set(k.x, k.y + 1, k.z); scene.add(w); G.objs.push({ type: "onde", mesh: w, t: 0, wp: new V3(k.x, k.y + 1, k.z) });
    G.karts.forEach((o) => { if (o !== k && Math.abs(relS(o.s, k.s)) < 13 && Math.abs(o.d - k.d) < 13) hit(o, 1.1); });
    G.objs.forEach((o) => { if (o.type !== "onde" && o.type !== "boom" && o.owner !== k && Math.abs(relS(o.s, k.s)) < 16 && Math.abs((o.d || 0) - k.d) < 16) o.dead = true; });
  }
  else if (it === "geant") { k.giant = 6.5; me && Sound.sfx("star"); }
  else if (it === "bleu") { G.lastBlue = G.raceT; spawn("bleu", { h: 6, life: 30, sp: 0 }); me && Sound.sfx("throw"); }
  else if (it === "turbo") { k.boost = 1.25; k.v = Math.max(k.v, BOOSTV * 0.9); me && Sound.sfx("boost"); }
  else if (it === "etoile") { k.star = 7.5; me && Sound.sfx("star"); }
  else if (it === "fusee") { k.rocket = 5; k.driftDir = 0; me && Sound.sfx("rocket"); }
  else if (it === "bombe") { spawn("bombe", back ? { s: G.T.wrapS(k.s - 3.5), d: k.d, h: 1.5, vh: 4, fs: -8, life: 3.2, fly: true } : { s: G.T.wrapS(k.s + 4), d: k.d, h: 1.8, vh: 14, fs: Math.max(0, k.v) + 36, life: 3.2, fly: true, fuse: 0.25 }); me && Sound.sfx("throw"); }
  else if (it === "eclair") {
    G.lastZap = G.raceT; Sound.sfx("zap");
    G.karts.forEach((o) => { if (o !== k && o.star <= 0 && o.rocket <= 0) { o.shrink = 7 - (KARTS - o.place) * 0.4; o.spin = Math.max(o.spin, 0.7); o.driftDir = 0; if (o.human >= 0) buzz(o, [200]); } });
    views.forEach((v) => { if (v.k !== k) { const f = v.dom.querySelector(".flash"); f.style.transition = "none"; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = "opacity .6s"; f.style.opacity = 0; }); } });
  }
  else if (it === "encre") { Sound.sfx("ink"); G.karts.forEach((o) => { if (o.place < k.place) o.ink = 4.5; }); }
  k.cnt--; if (k.cnt <= 0) { k.item = null; k.cnt = 0; }
}
const bigK = (k) => k.star > 0 || k.rocket > 0 || k.giant > 0;

/* ---------- pilotage ---------- */
function controlFor(k, dt) {
  if (k.human >= 0 && !k.finished && window.VK_autopilot) return botControl(k, dt); // tests automatiques : pilote auto sans finir la course
  if (k.human >= 0 && !k.finished) {
    const s = G.slots[k.human];
    if (s && !s.gone && (!muet(s) || window.VK_simule)) {
      const inp = s.kb ? kbInput() : s.input;
      const c = { s: Math.max(-1, Math.min(1, inp.s || 0)), a: inp.auto ? 1 : inp.a, b: inp.b, d: inp.d, use: false, dir: (inp.y || 0) > 0.45 ? -1 : (inp.y || 0) < -0.45 ? 1 : 0 };
      // objet maintenu (comme Mario Kart) : appui long = l'objet reste derrière le kart et sert de bouclier ; on relâche pour le lancer
      const held = s.kb ? !!(KB.KeyX || KB.Enter) : !!inp.ih, base = k.item ? k.item.replace("3", "") : "";
      if (k.held) { if (!held || !k.item) { k.held = false; c.use = !!k.item; } }
      else if (s.itemPress && k.item && k.roulette <= 0) { if (HOLD.has(base) && held) k.held = true; else c.use = true; }
      c.trick = !!s.trickPress; s.itemPress = false; s.trickPress = false; return c;
    }
  }
  return botControl(k, dt);
}
function botControl(k, dt) {
  const T = G.T, b = k.bot;
  b.laneT -= dt; if (b.laneT <= 0) { b.lane = (Math.random() - 0.5) * 1.1; b.laneT = 2 + Math.random() * 4; }
  const look = 12 + Math.max(0, k.v) * 0.45;
  const hh = T.halfAt(k.s), safe = T.def.fall ? 0.45 : 0.8; let lane = b.lane * hh * (T.def.fall ? 0.5 : 1);
  // courbure maximale devant : sert à ralentir et à décider de déraper
  let kmax = 0, ksg = 0; for (let x = 8; x < 16 + Math.max(0, k.v) * 1.3; x += 4) { const ky = T.kyAt(k.s + x); if (Math.abs(ky) > kmax) { kmax = Math.abs(ky); ksg = Math.sign(ky); } }
  if (window.VK_lanes) lane = window.VK_lanes[k.n % window.VK_lanes.length] * hh; // pilotes-testeurs : chacun longe un couloir fixe (bords, milieu)
  else if (!k.item && !k.roulette) { const bx = T.boxes.find((x) => x.alive && relS(x.s, k.s) > 10 && relS(x.s, k.s) < 80); if (bx) lane = bx.d; }
  const dangers = T.obstacles.map((o) => ({ s: o.s, d: o.d })).concat((T.lavaPits || []).map((o) => ({ s: o.s, d: o.d })), G.objs.filter((o) => o.type === "banane" || o.type === "pomme" || (o.type === "bombe" && !o.fly)).map((o) => ({ s: o.s, d: o.d })));
  dangers.forEach((q) => { const ah = relS(q.s, k.s); if (ah > 3 && ah < 50 && Math.abs(q.d - lane) < 4.5) lane = q.d + (q.d > 0 ? -6 : 6); });
  if (!window.VK_lanes) lane *= 1 - Math.min(0.7, kmax * 18); // virage serré : on reste près du centre
  lane = Math.max(-hh * (window.VK_lanes ? 0.92 : safe), Math.min(hh * (window.VK_lanes ? 0.92 : safe), lane));
  // cible : point de la piste devant, exprimé dans le repère local du kart
  const tp = T.posAt(k.s + look, lane, 0), here = T.frame(k.s);
  const v = tp.sub(here.p.addScaledVector(here.R, k.d));
  let desired = Math.atan2(v.dot(here.R), v.dot(here.T));
  if (k.ink > 0) desired += Math.sin(G.t * 4 + k.n) * 0.35;
  let da = desired - k.psi; da = Math.atan2(Math.sin(da), Math.cos(da));
  const sloppy = Math.max(0, 1 - k.stat) * 2.2; if (sloppy > 0) da += Math.sin(G.t * 1.7 + k.n * 3) * sloppy * 0.25;
  const c = { s: Math.max(-1, Math.min(1, da * 2.8)), a: 1, b: 0, d: 0, use: false };
  if (T.def.fall && Math.abs(k.d) > hh * 0.7) c.s = Math.max(-1, Math.min(1, c.s - Math.sign(k.d) * 0.6 * Math.sign(Math.cos(k.psi))));
  if (Math.abs(da) > 1.2 && k.v > 12) c.b = 1;
  // vitesse maximale pour passer le virage (capacité de braquage ≈ 1,15 rad/s, 1,3 en dérapage)
  const cap = (k.driftDir ? 1.3 : 1.15) * (T.def.fall ? 0.85 : 1), vmax = kmax > 0.002 ? cap / kmax : 999;
  if (k.v > vmax + 2) c.a = 0; if (k.v > vmax + 7) c.b = 1;
  if (kmax * Math.max(0, k.v) > 0.8 && k.v > 18 && !b.drift) b.drift = 0.6 + Math.min(1.2, kmax * 30);
  b.drift = Math.max(0, (b.drift || 0) - dt); if (kmax * Math.max(0, k.v) < 0.35) b.drift = Math.min(b.drift, 0.1);
  if (k.driftDir && Math.sign(da) === k.driftDir && Math.abs(da) > 0.3) b.drift = 0; // le dérapage ne suffit plus : on lâche et on braque
  c.d = b.drift > 0 ? 1 : 0;
  if (k.item && !k.roulette) {
    b.itemT -= dt;
    const it = k.item.replace("3", ""), near = (cond) => G.karts.some((o) => o !== k && cond(o));
    let go = b.itemT <= 0;
    if (it === "banane") go = go && (near((o) => o.dist < k.dist && k.dist - o.dist < 25) || b.itemT < -4);
    if (it === "vert") go = go && (near((o) => o.dist > k.dist && o.dist - k.dist < 30 && Math.abs(o.d - k.d) < 5) || b.itemT < -6);
    if (it === "turbo") go = go && Math.abs(T.kyAt(k.s + 20)) < 0.008;
    if (it === "klaxon") go = G.objs.some((o) => o.type === "bleu") ? Math.abs(relS(G.objs.find((o) => o.type === "bleu").s, k.s)) < 25 : go && near((o) => Math.abs(o.dist - k.dist) < 10);
    if (go) { c.use = true; if ((it === "vert" || it === "rouge" || it === "boomerang" || it === "feu") && near((o) => o.dist < k.dist && k.dist - o.dist < 18) && !near((o) => o.dist > k.dist && o.dist - k.dist < 40)) c.dir = -1; }
  }
  return c;
}

function heldVisual(k) {
  const want = k.held && k.item ? k.item.replace("3", "") : null;
  if (k.heldMesh && k.heldType !== want) { freeDeep(k.heldMesh); k.heldMesh = null; }
  if (!want) return;
  if (!k.heldMesh) { k.heldMesh = objMesh(want); k.heldType = want; scene.add(k.heldMesh); }
  const p = G.T.posAt(G.T.wrapS(k.s - 2.5 * Math.cos(k.psi)), k.d - 2.5 * Math.sin(k.psi), 0.55 + Math.max(0, k.h)); k.heldMesh.position.copy(p); k.heldMesh.rotation.y = G.t * 3;
}
function stepKart(k, dt) {
  const T = G.T;
  if (k.goldT > 0) { k.goldT -= dt; if (k.goldT <= 0 && k.item === "turboOr") { k.item = null; k.cnt = 0; } }
  if (k.fireT > 0) { k.fireT -= dt; if (k.fireT <= 0 && k.item === "feu") { k.item = null; k.cnt = 0; } }
  if (k.giant > 0) k.giant -= dt;
  k.inv = Math.max(0, k.inv - dt); k.shrink = Math.max(0, k.shrink - dt); k.ink = Math.max(0, k.ink - dt); k.hop = Math.max(0, k.hop - dt);
  if (k.roulette > 0) { k.roulette -= dt; if (k.roulette <= 0) { k.item = k.rItem; k.cnt = ITEMS[k.item].c; k.bot.itemT = 0.6 + Math.random() * 3; if (k.human >= 0) { Sound.sfx("get"); buzz(k, [30]); } } else if (k.human >= 0) { k.rTick = (k.rTick || 0) - dt; if (k.rTick <= 0) { k.rTick = 0.055 + Math.max(0, 1.5 - k.roulette) * 0.09; Sound.sfx("tick", { f: 900 + ((k.rN = (k.rN || 0) + 1) % 4) * 220 }); } } }
  if (k.fall > 0) {
    k.fall -= dt; k.fv.y -= 30 * dt; k.fp.addScaledVector(k.fv, dt);
    if (k.fall <= 0) { if (k.respawnDist != null) { k.dist = k.respawnDist; k.s = sOf(k.dist); k.respawnDist = null; } k.d = 0; k.psi = 0; k.v = 0; k.h = 2; k.vh = 0; k.inv = 1.5; k.fp = null; }
    worldOf(k); return;
  }
  // après l'arrivée, tout le monde continue à rouler (pilote automatique, sans objets)
  let c = G.phase === "race" ? controlFor(k, dt) : (G.phase === "done" || G.phase === "results") ? botControl(k, dt) : { s: 0, a: 0, b: 0, d: 0, use: false };
  if (G.phase !== "race") c.use = false;
  if (k.finished && !T.closed) { const rem = T.LL - k.s; if (rem < 110) { c.a = 0; c.d = 0; } if (rem < 70) c.b = 1; } // fin de route : on se gare en douceur
  if (G.phase === "count" && k.human >= 0) { const s = G.slots[k.human]; const inp = s && (s.kb ? kbInput() : s.input); if (inp && (inp.a || inp.auto)) { if (!k.lastAcc) k.lastAcc = G.countT; } else k.lastAcc = 0; }
  // les bots aussi gardent parfois une banane ou un galet derrière eux
  if (k.human < 0 && G.phase === "race" && k.item) { const base = k.item.replace("3", "");
    if (!k.held && c.use && HOLD.has(base) && Math.random() < 0.45) { k.held = true; k.holdUntil = G.raceT + 1.5 + Math.random() * 4; c.use = false; }
    else if (k.held && G.raceT > k.holdUntil) { k.held = false; c.use = true; c.dir = base === "banane" || base === "fausse" ? 0 : c.dir || 0; } }
  if (!k.item) k.held = false;
  if (c.use) useItem(k, c.dir);
  heldVisual(k);
  const kHalf = T.halfAt(k.s), kE = T.EAt(k.s), kBAR = T.BARAt(k.s);
  const off = Math.abs(k.d) > kHalf + T.CURB * 0.5; if (off && G.phase === "race") k.offT = (k.offT || 0) + dt;
  const onIce = T.ice.some((z) => Math.abs(relS(z.s, k.s)) < z.r && Math.abs(z.d - k.d) < z.r);
  const cck = CCK[G.opt.cc] || 1;
  let max = MAXV * k.stat * cck * (1 + 0.007 * (k.coins || 0));
  // pas d'élastique : chaque bot roule à son niveau (si on conduit mal, les bots passent devant)
  const slope = (k.T ? k.T.y : 0) * Math.cos(k.psi); k.slope = slope;
  // anti-gravité : la pente ne change plus la vitesse (looping, mur, spirale : on garde toujours la même allure)
  k.ag = !!(T.agAt && T.agAt(k.s));
  if (off && k.boost <= 0 && k.star <= 0 && !k.air) max *= 0.5;
  if (k.shrink > 0) max *= 0.72;
  if (k.giant > 0) max *= 1.06;
  if (k.star > 0) { max = Math.max(max, STARV); k.star -= dt; }
  if (k.boost > 0) { max = BOOSTV * cck; k.boost -= dt; }
  if (k.rocket > 0) {
    k.rocket -= dt; k.v = ROCKETV; k.driftDir = 0; k.psi += (Math.atan2(-k.d, 30) - k.psi) * Math.min(1, dt * 5);
    if (k.rocket <= 0) k.boost = 0.6;
  } else if (k.spin > 0) {
    k.spin -= dt; k.v *= Math.max(0, 1 - 2.6 * dt); k.spinRot += dt * 15;
  } else {
    if (c.a) k.v += (k.v < max ? ACC * Math.sqrt(cck) * (k.v < 12 ? 1.5 : 1) : 0) * dt;
    else if (c.b) k.v -= (k.v > 0 ? 48 : 12) * dt;
    else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 10 * dt);
    if (c.b && k.v < -10) k.v = -10;
    if (k.v > max && !k.air) k.v = Math.max(max, k.v - 28 * dt);
    k.steerS = (k.steerS || 0) + (c.s - (k.steerS || 0)) * Math.min(1, dt * 9);
    const st = k.steerS, sp = Math.min(1, Math.abs(k.v) / 7);
    // figure en l'air : R (bouton saut) ou téléphone secoué, sur un tremplin ou un dos-d'âne
    if (k.air && !k.glide && !k.trick && k.h > 0.3 && (c.trick || (c.d && !k.dPrev))) { k.trick = 1; if (k.human >= 0) { Sound.sfx("mini"); buzz(k, [30]); } }
    // petit saut du kart quand on appuie sur R au sol
    if (c.d && !k.dPrev && !k.air && !k.driftDir) k.hop = Math.max(k.hop || 0, 0.22);
    k.dPrev = !!c.d;
    // un appui = un dérapage : après la fin du dérapage, il faut relâcher le bouton avant de pouvoir redéraper
    if (!c.d) k.dArm = true;
    if (c.d && k.dArm && !k.driftDir && !k.air && Math.abs(c.s) > 0.35 && k.v > 14 && !onIce) { k.driftDir = Math.sign(c.s); k.charge = 0; k.hop = 0.22; k.dArm = false; k.driftIn = 0; k.turn0 = k.turnNow || 0; }
    if (k.driftDir && (!c.d || k.v < 10 || off && k.boost <= 0)) {
      if (k.charge > 3.6) { k.boost = Math.max(k.boost, 1.6); k.human >= 0 && Sound.sfx("boost"); }
      else if (k.charge > 2.3) { k.boost = Math.max(k.boost, 1.1); k.human >= 0 && Sound.sfx("boost"); }
      else if (k.charge > 1.0) { k.boost = Math.max(k.boost, 0.55); k.human >= 0 && Sound.sfx("mini"); }
      k.driftDir = 0; k.charge = 0;
    }
    let turn;
    // en dérapage : on tourne dans le sens du dérapage, mais la direction permet de l'ouvrir ou de le refermer
    // dérapage façon MK : on entre progressivement (0,45 s) dans un arc large ; la direction le resserre ou l'ouvre
    if (k.driftDir) { const t = st * k.driftDir, c0 = k.charge; k.driftIn = Math.min(1, (k.driftIn || 0) + dt / 0.45);
      const want = k.driftDir * (0.68 + (t < 0 ? 0.82 : 0.6) * t); turn = (k.turn0 || 0) + (want - (k.turn0 || 0)) * k.driftIn; k.charge += dt * (0.7 + Math.max(0, t) * 0.8); // contre-braquer (t < 0) ouvre franchement le dérapage, jusqu'à aller presque droit
      if (k.human >= 0) { if (c0 < 1.0 && k.charge >= 1.0) Sound.sfx("charge1"); if (c0 < 2.3 && k.charge >= 2.3) Sound.sfx("charge2"); if (c0 < 3.6 && k.charge >= 3.6) Sound.sfx("charge3"); } }
    else turn = st * 1.75 * (1 - 0.3 * Math.min(1, k.v / MAXV));
    k.turnNow = turn;
    if (onIce) turn *= 0.45;
    if (k.air) turn *= k.glide ? 1.1 : k.rampAir ? 0.75 : 0.95;
    k.psi += turn * sp * dt * (k.v >= 0 ? 1 : -1);
  }
  // déplacement en coordonnées de piste
  let mv = k.psi; if (onIce && k.spin <= 0) mv += Math.sin(G.t * 3 + k.n) * 0.08;
  const lenF = Math.max(0.45, Math.min(1.8, T.posAt(k.s + 1, k.d, 0).distanceTo(T.posAt(k.s, k.d, 0)))); // longueur réelle d'un pas de piste à cette position latérale
  const ds = k.v * Math.cos(mv) * dt / lenF;
  k.psi += T.kyAt(k.s) * ds; // la piste tourne sous le kart : il faut braquer
  k.psi = Math.atan2(Math.sin(k.psi), Math.cos(k.psi));
  k.d += k.v * Math.sin(mv) * dt;
  k.dist += ds;
  if (!T.closed && k.dist < -T.START + 2) { k.dist = -T.START + 2; k.v = Math.max(0, k.v); }
  k.s = sOf(k.dist);
  // bords : rambarde, ou chute dans le vide
  if (T.def.fall && k.ag && Math.abs(k.d) > kE + 0.2) { // en anti-gravité, des barrières lumineuses retiennent le kart (pas de chute)
    const sg = Math.sign(k.d); k.d = (kE + 0.2) * sg; if (k.v > 10) { k.v *= 0.8; k.wallN = (k.wallN || 0) + 1; if (k.human >= 0) Sound.sfx("bump"); } if (Math.sign(k.psi) === sg) k.psi *= 0.5;
  } else if (T.def.fall) {
    if (Math.abs(k.d) > kE + 0.9 && k.rocket <= 0 && !k.air) {
      k.fallN = (k.fallN || 0) + 1; worldOf(k); k.fall = 1.6; k.fp = new V3(k.x, k.y, k.z); k.fv = k.T.clone().multiplyScalar(k.v * Math.cos(k.psi)).addScaledVector(k.R, k.v * Math.sin(k.psi) + Math.sign(k.d) * 4);
      k.driftDir = 0; if (k.roulette > 0) k.item = null; if (k.human >= 0) { Sound.sfx("fall"); buzz(k, [300]); }
    }
  } else if (T.gapAt && T.gapAt(k.s)) {
    // au-dessus du vide : si on n'est pas en l'air, on tombe à l'eau (et on repart après le trou)
    if (!k.air && k.h <= 0.05 && k.rocket <= 0) { k.fallN = (k.fallN || 0) + 1; worldOf(k); k.fall = 1.4; k.fp = new V3(k.x, k.y, k.z); k.fv = k.T.clone().multiplyScalar(Math.max(4, k.v) * Math.cos(k.psi)); k.driftDir = 0; k.glide = false;
      let e = k.dist; for (let q = 0; q < 400 && T.gapAt(sOf(e)); q++) e += 2; k.respawnDist = e + 8; if (k.roulette > 0) k.item = null; if (k.human >= 0) { Sound.sfx("fall"); buzz(k, [300]); } }
  } else if (Math.abs(k.d) > T.BARAt(k.s, Math.sign(k.d)) - 1.2) {
    const sg = Math.sign(k.d), kb2 = T.BARAt(k.s, sg); k.d = (kb2 - 1.2) * sg;
    if (k.v > 10) { k.v *= 0.6; k.wallN = (k.wallN || 0) + 1; if (k.driftDir) k.wallDN = (k.wallDN || 0) + 1; if (window.VK_wl) VK_wl.push([Math.round(k.s), Math.round(k.v), +k.psi.toFixed(2), sg, k.driftDir, k.human]); if (k.human >= 0) { Sound.sfx("bump"); buzz(k, [40]); } }
    if (Math.sign(k.psi) === sg) k.psi *= 0.6;
  }
  // tours / sections
  const lap = Math.floor(k.dist / T.secLen) + 1;
  if (!k.finished && lap > k.lapShown) {
    k.lapShown = lap;
    if (lap > LAPS) finishKart(k);
    else if (lap > 1 && k.human >= 0) { const w = T.closed ? "TOUR" : "SECTION"; if (lap === LAPS) { Sound.sfx("final"); Sound.fast(true); viewMsg(k, T.closed ? "TOUR FINAL !" : "DERNIÈRE SECTION !", 2.2); } else { Sound.sfx("lap"); viewMsg(k, w + " " + lap, 1.5); } }
  }
  k.wrong = Math.abs(k.psi) > 2.1 && k.v > 2 ? k.wrong + dt : 0;
  // tremplins, sauts (gravité vers la route : on colle dans les loopings)
  T.ramps.forEach((r) => { const a = relS(k.s, r.s); if (a >= 0 && a < (r.glide ? 11 : 7) && Math.abs(k.d) < r.w && !k.air && k.v > 8) {
    if (r.glide) { k.vh = 13 + k.v * 0.08; k.h += 0.8; k.air = true; k.rampAir = true; k.glide = true; k.v = Math.max(k.v, MAXV * 0.95); if (k.human >= 0) { Sound.sfx("glide"); buzz(k, [40, 40, 40]); } }
    else { k.vh = 12 + k.v * 0.2; k.h += 0.5; k.air = true; k.rampAir = true; if (k.human < 0 && Math.random() < 0.65) k.trick = 1; } } });
  k.under = false;
  if (T.waters) for (const w of T.waters) { if (w.kind !== "lake") continue; const al = (k.x - w.x) * w.ax + (k.z - w.z) * w.az, ac = (k.x - w.x) * -w.az + (k.z - w.z) * w.ax; if (Math.abs(al) < w.hl && Math.abs(ac) < w.hw && k.y < w.wy - 0.6) { k.under = true; break; } }
  if (k.under) { if (k.v > MAXV * 0.9 && k.boost <= 0) k.v -= 6 * dt; if (Math.random() < 0.25) spark(k.x, k.y + 1.2, k.z, "#d8f3ff", (Math.random() - 0.5) * 2, 4 + Math.random() * 3, (Math.random() - 0.5) * 2, 0.25, 1.2); }
  if (k.glide && k.air) { k.vh -= 11 * dt; if (k.vh < -4) k.vh = -4; k.v = Math.max(k.v, MAXV * 0.92); const hw = T.halfAt(k.s) * 0.85; k.d = Math.max(-hw, Math.min(hw, k.d)); }
  else k.vh -= (k.under ? 22 : k.rampAir ? 40 : 60) * dt;
  k.h += k.vh * dt;
  if (k.h <= 0) {
    if (k.air) {
      if (k.trick && k.spin <= 0) { k.boost = Math.max(k.boost, 0.75); if (k.human >= 0) Sound.sfx("boost"); }
      if (k.human >= 0 && k.vh < -8) { Sound.sfx("land"); buzz(k, [50]); }
      worldOf(k); for (let i = 0; i < 6; i++) spark(k.x, k.y + 0.2, k.z, "#d8d0c0", (Math.random() - 0.5) * 8, 2, (Math.random() - 0.5) * 8, 0.35, 0.8);
    }
    k.air = false; k.rampAir = false; k.trick = 0; k.h = 0; k.vh = 0; k.glide = false;
  } else if (k.h > 1.0) k.air = true;
  // trous de lave : on brûle, on saute et on ralentit
  if (T.lavaPits && T.lavaPits.length && !k.air && k.spin <= 0 && k.star <= 0 && k.inv <= 0) for (const lp of T.lavaPits) { if (Math.abs(relS(k.s, lp.s)) < lp.r && Math.abs(k.d - lp.d) < lp.r) { hit(k, 0.9, null, "lave"); k.vh = 9; k.air = true; k.h = 0.3; worldOf(k); for (let q = 0; q < 10; q++) spark(k.x, k.y + 0.5, k.z, "#ff7a00", (Math.random() - 0.5) * 10, 6 + Math.random() * 5, (Math.random() - 0.5) * 10, 0.4, 0.9); if (k.human >= 0) Sound.sfx("ouch"); break; } }
  // aspiration : rester dans le sillage d'un kart devant
  if (G.phase === "race" && k.v > 20 && !k.air && k.boost <= 0) {
    const lead = G.t > (k.slipCD || 0) && G.karts.find((o) => o !== k && o.fall <= 0 && o.boost <= 0 && o.v < k.v + 3 && relS(o.s, k.s) > 4 && relS(o.s, k.s) < 22 && Math.abs(o.d - k.d) < 2.6);
    if (lead) { k.slip += dt; if (k.slip > 1.3) { k.boost = 1.0; k.slip = 0; k.slipCD = G.t + 3; if (k.human >= 0) { Sound.sfx("aspi"); buzz(k, [25]); } } }
    else k.slip = Math.max(0, k.slip - dt * 2);
  } else k.slip = Math.max(0, (k.slip || 0) - dt * 2);
  // pièces
  T.coins.forEach((cn, i) => { if (cn.alive && Math.abs(relS(k.s, cn.s)) < 1.9 && Math.abs(k.d - cn.d) < 2.1 && k.h < 2.5) {
    cn.alive = false; cn.t = 9; G.coinMeshes[i].visible = false; if ((k.coins || 0) < 10) k.coins = (k.coins || 0) + 1; k.v = Math.min(k.v + 1.2, max + 2); if (k.human >= 0) Sound.sfx("coin"); } });
  // dos-d'âne : petit saut
  T.bumps.forEach((b) => { const a = relS(k.s, b.s); if (a >= 0 && a < 2.5 && !k.air && k.v > 14) { k.vh = 5 + k.v * 0.16; k.h += 0.3; k.air = true; if (k.human < 0 && Math.random() < 0.4) k.trick = 1; } });
  // accélérateurs
  T.pads.forEach((p) => { if (Math.abs(relS(k.s, p.s)) < 3.4 && Math.abs(k.d - p.d) < 3.2 && k.h < 1) { if (k.boost < 0.8) { k.boost = 1.0; k.v = Math.max(k.v, 40); if (k.human >= 0) Sound.sfx("boost"); } } });
  // boîtes
  T.boxes.forEach((b, i) => {
    if (b.alive && Math.abs(relS(k.s, b.s)) < 2.4 && Math.abs(k.d - b.d) < 2.4) {
      b.alive = false; b.t = 2.5; G.boxMeshes[i].visible = false;
      const p = G.boxMeshes[i].position; for (let j = 0; j < 8; j++) spark(p.x, p.y, p.z, ["#ff4fd8", "#ffd93d", "#4fc3ff"][j % 3], (Math.random() - 0.5) * 14, Math.random() * 8, (Math.random() - 0.5) * 14, 0.5, 0.5);
      if (k.human >= 0) Sound.sfx("box");
      if (!k.item && k.roulette <= 0) { k.roulette = k.human >= 0 ? 1.5 : 0.8; k.rItem = pickItem(k); }
    }
  });
  // obstacles
  T.obstacles.forEach((o) => { if (o.active !== false && Math.abs(relS(k.s, o.s)) < o.r + 1.4 && Math.abs(k.d - o.d) < o.r + 1.4 && Math.abs(k.h - (o.h || 0)) < 4) { if (k.star > 0 || k.rocket > 0) return; if (hit(k, o.kind === "voiture" || o.kind === "boule" ? 1.3 : 0.9)) k.v *= 0.4; else if (k.inv <= 0) k.v *= 0.5; } });
  worldOf(k);
}
function finishKart(k) {
  k.finished = true; k.finishTime = G.raceT;
  if (k.place <= 3 || k.human >= 0) for (let i = 0; i < 70; i++) spark(k.x + (Math.random() - 0.5) * 8, k.y + 3 + Math.random() * 3, k.z + (Math.random() - 0.5) * 8, ["#ff5d8f", "#ffd60a", "#3a86ff", "#2bb24c", "#ffffff"][i % 5], (Math.random() - 0.5) * 14, 8 + Math.random() * 10, (Math.random() - 0.5) * 14, 1.6 + Math.random(), 0.45, 0, 0.7);
  if (k.human >= 0) { Sound.sfx("finish"); buzz(k, [100, 80, 100, 80, 300]); rankKarts(); viewMsg(k, "ARRIVÉE ! " + k.place + (k.place === 1 ? "er" : "e"), 99); const v = views.find((x) => x.k === k); if (v) v.dom.querySelector(".fin").style.opacity = 1; if (G.finishT == null) G.finishT = G.raceT; }
}
function viewMsg(k, txt, dur) { const v = views.find((x) => x.k === k); if (!v) return; const m = v.dom.querySelector(".msg"); m.textContent = txt; m.style.opacity = 1; v.msgT = dur; }

function collide() {
  const K = G.karts;
  for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
    const a = K[i], b = K[j]; if (a.fall > 0 || b.fall > 0) continue;
    const ra = a.shrink > 0 ? 1.1 : a.giant > 0 ? 3.2 : 1.9, rb = b.shrink > 0 ? 1.1 : b.giant > 0 ? 3.2 : 1.9;
    const ds = relS(b.s, a.s), dd = b.d - a.d, dist = Math.hypot(ds, dd);
    if (dist > 0.01 && dist < ra + rb && Math.abs(a.h - b.h) < 3) {
      const push = (ra + rb - dist) / 2, ns = ds / dist, nd = dd / dist;
      let pa = bigK(a) ? 0.2 : 1, pb = bigK(b) ? 0.2 : 1;
      const rearEnd = Math.abs(ns) > 0.7 && !bigK(a) && !bigK(b);
      if (rearEnd) { if (ns > 0) { pa = 1.8; pb = 0.2; } else { pa = 0.2; pb = 1.8; } } // b devant si ns > 0 : on repousse surtout celui qui arrive derrière
      a.dist -= ns * push * pa; a.d -= nd * push * pa; b.dist += ns * push * pb; b.d += nd * push * pb;
      a.s = sOf(a.dist); b.s = sOf(b.dist);
      if (bigK(a) && !bigK(b)) hit(b, 1.6);
      else if (bigK(b) && !bigK(a)) hit(a, 1.6);
      else if (a.shrink > 0 && b.shrink <= 0) hit(a, 1.0);
      else if (b.shrink > 0 && a.shrink <= 0) hit(b, 1.0);
      if (a.U && b.U && a.U.y < 0.82 && b.U.y < 0.82 && G.t - (a.agT || 0) > 0.8 && G.t - (b.agT || 0) > 0.8) { [a, b].forEach((q) => { q.boost = Math.max(q.boost, 0.6); q.agT = G.t; q.spinRot += Math.PI * 2; if (q.human >= 0) Sound.sfx("mini"); }); }
      if (rearEnd && a.U && a.U.y < 0.82) { /* en anti-gravité on rebondit sans perdre de vitesse */ }
      else if (rearEnd) { const rear = ns > 0 ? a : b, front = ns > 0 ? b : a; if (rear.v > front.v) { rear.v = Math.max(0, front.v - 3); rear.boost = 0; }
        if ((a.human >= 0 || b.human >= 0) && G.t - (a.clonkT || 0) > 0.4 && G.t - (b.clonkT || 0) > 0.4) { Sound.sfx("clonk"); a.clonkT = b.clonkT = G.t; [a, b].forEach((q) => q.human >= 0 && buzz(q, [35])); } }
      else { const avg = (a.v + b.v) / 2; a.v = a.v * 0.85 + avg * 0.15; b.v = b.v * 0.85 + avg * 0.15; if ((a.human >= 0 || b.human >= 0) && G.t - (a.clonkT || 0) > 0.4 && G.t - (b.clonkT || 0) > 0.4) { Sound.sfx("clonk"); a.clonkT = b.clonkT = G.t; [a, b].forEach((q) => q.human >= 0 && buzz(q, [35])); } }
    }
  }
}

function stepApples(dt) {
  const T = G.T; if (!T.appleSpots || !T.appleSpots.length || G.phase !== "race") return;
  T.appleSpots.forEach((sp) => { sp.cd = (sp.cd || 0) - dt; if (sp.cd > 0) return;
    if (!G.karts.some((k) => { const a = relS(sp.s, k.s); return a > 12 && a < 55; })) return;
    sp.cd = 2.2 + Math.random() * 2;
    const m = objMesh("pomme"); scene.add(m); const s2 = T.wrapS(sp.s + (Math.random() - 0.5) * 8), hw = T.halfAt(s2);
    G.objs.push({ type: "pomme", mesh: m, owner: null, t: 0, s: s2, d: sp.side * hw * (0.15 + Math.random() * 0.7), h: 12, vh: 0, fly: true }); });
}
function stepObjs(dt) {
  const T = G.T; stepApples(dt);
  for (let n = G.objs.length - 1; n >= 0; n--) {
    const o = G.objs[n]; o.t += dt; let kill = false;
    if (o.type === "onde") { o.mesh.scale.setScalar(1 + o.t * 30); o.mesh.children[0].material.opacity = Math.max(0, 0.8 - o.t * 1.8); if (o.t > 0.45) kill = true; o.mesh.position.copy(o.wp); }
    else if (o.type === "boom") { o.mesh.scale.setScalar(1 + o.t * 22); o.mesh.children[0].material.opacity = Math.max(0, 0.8 - o.t * 1.6); if (o.t > 0.5) kill = true; o.mesh.position.copy(o.wp); }
    else {
      if (o.type === "feu") {
        const ds = o.sp * Math.cos(o.psi) * dt; o.s = T.wrapS(o.s + ds); o.d += o.sp * Math.sin(o.psi) * dt;
        if (Math.abs(o.d) > T.BARAt(o.s) - 1) { o.d = Math.sign(o.d) * (T.BARAt(o.s) - 1); o.psi = -o.psi; }
        o.h = Math.abs(Math.sin(o.t * 7)) * 1.6; if (o.t > o.life) kill = true;
      } else if (o.type === "boomerang") {
        const own = o.owner, out = o.t < 1.1;
        if (out) { o.s = T.wrapS(o.s + o.sp * Math.cos(o.psi) * dt); o.d += o.sp * Math.sin(o.psi) * dt; }
        else { const ah = relS(own.s, o.s), dd = own.d - o.d, L = Math.hypot(ah, dd) || 1; o.s = T.wrapS(o.s + ah / L * 60 * dt); o.d += dd / L * 60 * dt; if (L < 3) kill = true; }
        o.d = Math.max(-T.BARAt(o.s) + 1, Math.min(T.BARAt(o.s) - 1, o.d)); o.h = 1; if (o.t > o.life) kill = true;
        o.mesh.rotation.y += dt * 20;
      } else if (o.type === "vert" || o.type === "rouge") {
        if (o.type === "rouge" && o.target && !o.target.finished) {
          const ah = relS(o.target.s, o.s), want = Math.atan2(o.target.d - o.d, Math.max(4, ah));
          o.psi += (want - o.psi) * Math.min(1, dt * 6);
        }
        const ds = o.sp * Math.cos(o.psi) * dt;
        if (o.type === "vert" && Math.abs(o.psi) < 1.6) o.psi += T.kyAt(o.s) * ds; // file tout droit
        o.s = T.wrapS(o.s + ds); o.d += o.sp * Math.sin(o.psi) * dt;
        if (T.def.fall && Math.abs(o.d) > T.EAt(o.s) + 1) kill = true;
        else if (Math.abs(o.d) > T.BARAt(o.s) - 1) { o.d = Math.sign(o.d) * (T.BARAt(o.s) - 1); o.psi = -o.psi; }
        if (!T.closed && (o.s <= 1 || o.s >= T.LL - 3)) kill = true;
        if (o.t > o.life) kill = true;
        o.mesh.rotation.y += dt * 12;
      } else if (o.type === "pomme") {
        if (o.fly) { o.vh -= 25 * dt; o.h += o.vh * dt; if (o.h <= 0) { o.h = 0; o.fly = false; } }
        const hk = !o.fly && G.karts.find((k) => k.inv <= 0 && k.star <= 0 && k.h < 1.5 && Math.abs(relS(k.s, o.s)) < 2.2 && Math.abs(k.d - o.d) < 2.2);
        if (hk) { hit(hk, 0.6, null, "pomme"); if (hk.human >= 0) Sound.sfx("ouch"); kill = true; }
        if (o.t > 8) kill = true;
      } else if (o.type === "bleu") {
        const lead = G.karts.filter((k) => !k.finished).sort((a, b) => a.place - b.place)[0]; // le premier encore en course (pas quelqu'un qui a déjà fini)
        o.sp = Math.min(85, o.sp + dt * 60);
        if (lead) {
          const ah = relS(lead.s, o.s);
          if (ah > 0 && ah < 40) { o.s = T.wrapS(o.s + Math.min(ah, o.sp * dt)); o.d += (lead.d - o.d) * Math.min(1, dt * 4); o.h += (1 - o.h) * dt * 3; }
          else { o.s = T.wrapS(o.s + o.sp * dt); o.h = 7; }
          if (Math.abs(relS(lead.s, o.s)) < 3.5 && Math.abs(lead.d - o.d) < 4) { const p = T.posAt(o.s, o.d, 1); explode(p, o.s, o.d, 9, 2.2, o.owner); lead.v = 0; kill = true; }
        }
        o.mesh.children.forEach((c) => { if (c.name === "wing") c.rotation.x = Math.sin(o.t * 30) * 0.6; });
        if (o.t > o.life) kill = true;
      } else if (o.type === "bombe") {
        if (o.fly) { o.vh -= 25 * dt; o.s = T.wrapS(o.s + o.fs * dt); o.h += o.vh * dt; if (o.h <= 0) { o.h = 0; o.fly = false; if (o.fuse) o.life = o.t + o.fuse; } }
        const sp = o.mesh.getObjectByName("spark"); if (sp) sp.visible = Math.floor(o.t * 10) % 2 === 0;
        const close = !o.fly && G.karts.some((k) => (k !== o.owner || o.t > 2.5) && Math.abs(relS(k.s, o.s)) < 4 && Math.abs(k.d - o.d) < 4);
        if (o.t > o.life || close) { explode(T.posAt(o.s, o.d, 0.5), o.s, o.d, 10, 1.6, o.owner); kill = true; }
      }
      if ((o.type === "banane" || o.type === "fausse") && o.fly) { o.vh -= 25 * dt; o.s = T.wrapS(o.s + o.fs * dt); o.h += o.vh * dt; if (o.h <= 0) { o.h = 0; o.fly = false; } }
      if (!kill && !((o.type === "banane" || o.type === "fausse") && o.fly) && (o.type === "banane" || o.type === "vert" || o.type === "rouge" || o.type === "fausse" || o.type === "feu" || o.type === "boomerang")) {
        for (const k of G.karts) {
          if (k === o.owner && (o.t < 0.5 || o.type === "boomerang" || o.type === "feu")) continue; if (k.fall > 0) continue;
          // bouclier : l'objet tenu derrière le kart arrête ce qui arrive par l'arrière
          if (k.held && k.item && o.owner !== k && relS(o.s, k.s) < -0.6 && Math.abs(relS(k.s - 2.5, o.s)) < 2.2 && Math.abs(k.d - o.d) < 2.2 && k.h < 2.5) { kill = true; k.held = false; k.cnt = (k.cnt || 1) - 1; if (k.cnt <= 0) { k.item = null; k.cnt = 0; } if (k.human >= 0) { Sound.sfx("drop"); buzz(k, [30]); } for (let i = 0; i < 8; i++) spark(o.mesh.position.x, o.mesh.position.y + 0.5, o.mesh.position.z, "#ffffff", (Math.random() - 0.5) * 8, 4 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.5, 0.5); break; }
          if (Math.abs(relS(k.s, o.s)) < 2.1 && Math.abs(k.d - o.d) < 2.2 && k.h < 2.5) { hit(k, o.type === "banane" || o.type === "fausse" || o.type === "feu" ? 1.0 : 1.3, o.owner, o.type === "banane" ? "slip" : ""); if (o.type !== "boomerang") kill = true; else o.t = Math.max(o.t, 1.1); break; }
        }
      }
      if (!kill && (o.type === "vert" || o.type === "rouge")) {
        for (const p of G.objs) if (p !== o && (p.type === "banane" || p.type === "vert" || p.type === "rouge") && Math.abs(relS(p.s, o.s)) < 2 && Math.abs(p.d - o.d) < 2) { p.dead = true; kill = true; break; }
      }
      if (!kill) {
        const f = T.frame(o.s); o.mesh.position.copy(f.p.addScaledVector(f.R, o.d).addScaledVector(f.U, o.h || 0));
        if (o.type === "boomerang") { const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); o.mesh.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), o.t * 20)); }
        else if (o.type !== "vert" && o.type !== "rouge") o.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R));
        else { const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.T, f.U, f.R)); o.mesh.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), o.t * 12)); }
      }
    }
    if (o.dead) kill = true;
    if (kill) { freeDeep(o.mesh); G.objs.splice(n, 1); }
  }
}
function explode(wp, s, d, r, dur, by) {
  const m = objMesh("boom"); m.position.copy(wp); scene.add(m); G.objs.push({ type: "boom", mesh: m, t: 0, wp: wp.clone() });
  Sound.sfx("boom");
  G.karts.forEach((k) => { if (Math.abs(relS(k.s, s)) < r && Math.abs(k.d - d) < r) { if (hit(k, dur, by)) k.hop = 0.6; } });
  for (let i = 0; i < 24; i++) spark(wp.x, wp.y + 1, wp.z, i % 2 ? "#ff9f1c" : "#ffe066", (Math.random() - 0.5) * 30, Math.random() * 20, (Math.random() - 0.5) * 30, 0.8, 1.2);
}

/* ---------- mise à jour visuelle ---------- */
const tmpC = new THREE.Color(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion();
function kartBasis(k, extra) {
  const a = k.psi + (extra || 0), F = k.T.clone().multiplyScalar(Math.cos(a)).addScaledVector(k.R, Math.sin(a)).normalize();
  const U = k.U.clone(), Z = new V3().crossVectors(F, U).normalize();
  return { F, U, Z };
}
const LOD2 = 46 * 46; // au-delà, le pilote 3D est remplacé par son portrait (loin = petit à l'écran)
// animations du pilote 3D, façon MK8 Deluxe : virage, dérapage, figures, plané, lancer, « yes ! », touché, salut, arrivée
function pilotAnim(k, u, dt) {
  const hop = k.hop > 0 ? Math.sin(Math.min(1, k.hop / 0.25) * Math.PI) : 0;
  if (k.trick && k.air && !u.pTrick) { u.trickN = (u.trickN || 0) + 1; u.trickT0 = G.t; } u.pTrick = !!(k.trick && k.air);
  const ev = k.pEv && G.t - k.pEv.t < 1.5 ? { name: k.pEv.name, age: G.t - k.pEv.t } : null;
  const st = { steer: k.steerS || 0, drift: k.driftDir || 0, air: k.air, glide: k.glide && k.air, trick: u.pTrick && !k.glide, trickN: u.trickN, trickAge: G.t - (u.trickT0 || 0),
    spin: k.spin > 0 || k.fall > 0, boost: k.boost > 0 || k.rocket > 0, ev, hop, legs: u.rig ? u.rig.legs : null,
    phase: G.phase === "count" || G.phase === "intro" ? "wave" : k.finished ? (k.place <= 3 ? "win" : "lose") : null };
  u.pil.pose(st, dt); if (u.stW) u.stW.rotation.x = -(st.steer * 0.7 + st.drift * 0.25);
}
function visual(k, dt) {
  const m = k.mesh, u = m.userData;
  if (!k.T) worldOf(k);
  const b = kartBasis(k, k.driftDir * 0.42 + k.spinRot);
  tmpM.makeBasis(b.F, b.U, b.Z); m.quaternion.setFromRotationMatrix(tmpM);
  if (k.fall > 0) m.quaternion.multiply(tmpQ.setFromAxisAngle(new V3(1, 0, 0), (1.6 - k.fall) * 4));
  const hopY = k.hop > 0 ? Math.sin((k.hop / 0.25) * Math.PI) * 0.6 : 0;
  m.position.set(k.x, k.y, k.z).addScaledVector(k.U, hopY);
  u.body.rotation.z = k.trick && k.air && !k.glide ? u.body.rotation.z + dt * 13 : 0;
  if (u.glider) { const want = k.glide && k.air ? 1 : 0; u.gl = (u.gl || 0) + (want - (u.gl || 0)) * Math.min(1, dt * 7); u.glider.visible = u.gl > 0.03; u.glider.scale.setScalar(Math.max(0.03, u.gl)); u.glider.rotation.x = -(k.steerS || 0) * 0.25 * u.gl; }
  m.visible = !(k.inv > 0 && k.spin <= 0 && Math.floor(G.t * 16) % 2 === 0) || k.star > 0;
  const sc = (k.shrink > 0 ? 0.55 : k.giant > 0 ? 1.8 : 1) * 0.88;
  u.body.rotation.x = (u.body.rotation.x || 0) + ((-(k.turnNow || 0) * 0.09 * Math.min(1, k.v / 20)) - (u.body.rotation.x || 0)) * Math.min(1, dt * 8); m.scale.setScalar(m.scale.x + (sc - m.scale.x) * Math.min(1, dt * 8));
  // ombre de contact, un peu décalée à l'opposé du soleil quand le kart saute
  { const f = G.T.frame(k.s), sol = f.p.addScaledVector(f.R, k.d).addScaledVector(f.U, 0.09), e = k.fall > 0 ? 0 : m.scale.x * Math.max(0.35, 1 - k.h / 14); tmpM.makeBasis(b.F, b.U, b.Z); tmpQ.setFromRotationMatrix(tmpM); if (k.h > 0.05) sol.addScaledVector(f.R, -sun.position.clone().sub(sun.target.position).normalize().dot(f.R) * k.h * 0.8);
    tmpM.compose(sol, tmpQ, new V3((u.rig ? 4.2 : 6.6) * e, 1, 4.6 * e)); ombres.setMatrixAt(k.n, tmpM); }
  // roues : rotation selon la vitesse réelle (immobiles à l'arrêt), roues avant braquées selon la direction
  const agT = k.ag && !k.air ? 1 : 0; u.agK = (u.agK || 0) + (agT - (u.agK || 0)) * Math.min(1, dt * 7);
  u.wheels.forEach((w, i) => { w.children[0].rotation.z -= (k.air ? k.v * 0.6 : k.v) * dt / (w.userData.r || 0.7);
    if (u.agK > 0.01 && !w.userData.glow) { const gl = new THREE.Mesh(new THREE.TorusGeometry((w.userData.r || 0.7) * 0.95, 0.12, 6, 20), new THREE.MeshBasicMaterial({ color: "#3fe6ff", transparent: true, opacity: 0.9 })); w.add(gl); w.userData.glow = gl; }
    w.rotation.x = (w.position.z > 0 ? 1 : -1) * u.agK * Math.PI / 2; if (w.userData.glow) { w.userData.glow.visible = u.agK > 0.05; w.userData.glow.material.opacity = 0.5 + 0.4 * Math.sin(G.t * 12 + i); }
    if (i < 2) { const want = -0.45 * Math.max(-1, Math.min(1, k.driftDir ? k.driftDir * 0.8 : (k.steerS || 0))); w.rotation.y += (want - w.rotation.y) * Math.min(1, dt * 12); } });
  // robots : les jambes de la monture suivent la vitesse ; Calvin conduit, et salue avec sa pince au départ et à l'arrivée
  if (u.rig) u.rig.drive(k, dt);
  if (u.cal && !u.rig) { const hello = G.phase === "count" || G.phase === "intro" || k.finished; u.cal.pose(hello ? "wave" : "drive", G.t, { steer: k.steerS || 0, seated: true }); }
  if (u.pil) pilotAnim(k, u, dt);
  if (k.star > 0) { tmpC.setHSL((G.t * 2) % 1, 1, 0.42); u.brillait = true; u.peintures.forEach((p) => p.emissive.copy(tmpC)); } else if (u.brillait) { u.brillait = false; u.peintures.forEach((p) => p.emissive.setRGB(0, 0, 0)); }
  u.flame.visible = k.boost > 0 || k.rocket > 0; if (u.flame.visible) { u.flame.scale.set(1, 0.8 + Math.random() * 0.6, 1); if (Math.random() < 0.85) { const p = m.position.clone().addScaledVector(b.F, -2.9).addScaledVector(b.U, 1).addScaledVector(b.Z, (Math.random() - 0.5) * 0.8); spark(p.x, p.y, p.z, Math.random() < 0.5 ? "#ff8c1a" : "#ffd23f", b.F.x * k.v * 0.45, b.F.y * k.v * 0.45 + 1, b.F.z * k.v * 0.45, 0.22, 0.9, 1, 0); } }
  if (k.spin <= 0 && k.spinRot) k.spinRot = 0;
  if (k.driftDir && Math.random() < 0.8) {
    const c = k.charge > 3.6 ? "#d06bff" : k.charge > 2.3 ? "#ff8c1a" : k.charge > 1.0 ? "#3fa9ff" : "#ffffff";
    [-1, 1].forEach((sd) => { const p = m.position.clone().addScaledVector(b.F, -1.4).addScaledVector(b.Z, 1.1 * sd).addScaledVector(b.U, 0.3); spark(p.x, p.y, p.z, c, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.25, k.charge > 1 ? 0.55 : 0.3); if (k.charge > 1 && Math.random() < 0.5) spark(p.x, p.y + 0.1, p.z, c, 0, 0, 0, 0.12, 1.5, 1, 0); if (Math.random() < 0.3) fumee(p.x, p.y, p.z, "#d9dde4", b.F.x * k.v * 0.3, 1.2, b.F.z * k.v * 0.3, 0.55, 0.8); });
  }
  if (Math.abs(k.d) > G.T.EAt(k.s) && k.v > 8 && G.T.def.ground && Math.random() < 0.6) { const p = m.position.clone().addScaledVector(b.F, -1.6).addScaledVector(b.Z, Math.random() < 0.5 ? 1 : -1); fumee(p.x, p.y + 0.3, p.z, u.poussiere || (u.poussiere = "#" + new THREE.Color(G.T.def.ground[1]).lerp(new THREE.Color("#fff3dc"), 0.35).getHexString()), (Math.random() - 0.5) * 3, 1.6, (Math.random() - 0.5) * 3, 0.7, 1.1); }
  if (k.slip > 0.35 && Math.random() < 0.7) { const p = m.position.clone().addScaledVector(b.F, 2.5 + Math.random() * 3).addScaledVector(b.Z, (Math.random() - 0.5) * 3).addScaledVector(b.U, 0.6 + Math.random() * 1.4); spark(p.x, p.y, p.z, "#ffffff", -b.F.x * 30, -b.F.y * 30, -b.F.z * 30, 0.18, 0.28); }
  if (k.star > 0 && Math.random() < 0.5) spark(k.x, k.y + 1.5, k.z, ["#fff36b", "#ff7ad9", "#7afcff"][Math.floor(Math.random() * 3)], (Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6, 0.4, 0.5);
}

/* ---------- sons continus des joueurs ---------- */
// un téléphone envoie sa manette en continu : plus rien depuis 2,5 s (veille, appel) = le pilote automatique prend le relais tout de suite
const muet = (s) => !s.kb && s.vu && performance.now() - s.vu > 2500;
function audioKarts(dt) {
  const hs = G.karts.filter((k) => k.human >= 0), racing = G.phase === "race" || G.phase === "done" || G.phase === "count";
  hs.forEach((k) => {
    Sound.kart("j" + k.human, k.v, !!k.driftDir && !k.air, racing && k.fall <= 0 && !k.finished, hs.length);
    if (k.star > 0) { k.starT = (k.starT || 0) - dt; if (k.starT <= 0) { k.starT = 0.5; Sound.sfx("star"); } }
    const blue = G.objs.find((o) => o.type === "bleu");
    if (blue && k.place === 1 && relS(k.s, blue.s) > 0 && relS(k.s, blue.s) < 120) { k.sirT = (k.sirT || 0) - dt; if (k.sirT <= 0) { k.sirT = 0.45; Sound.sfx("siren"); } }
    if (G.phase === "race" && k.lastPlace && k.place < k.lastPlace) Sound.sfx("pass");
    k.lastPlace = k.place;
  });
}
/* ---------- supporters ---------- */
function fans(dt) {
  if (!G.public) return; const J = G.public.joie;
  G.fans.forEach((f) => {
    f.cool -= dt; f.jump = Math.max(0, f.jump - dt);
    if (f.cool <= 0 && (G.phase === "race" || G.phase === "done")) {
      const k = G.karts.find((q) => q.human >= 0 && Math.abs(relS(q.s, f.s)) < 14);
      if (k) { f.cool = 7; f.jump = 1.8; Sound.sfx("cheer"); }
    }
    const v = f.jump > 0 ? 1 : G.phase === "done" || G.phase === "count" ? 0.55 : 0; f.i.forEach((i) => { J[i] += (v - J[i]) * Math.min(1, dt * 5); });
  });
  G.public.maj();
}

/* ---------- caméras ---------- */
// garde-fou caméra : jamais sous la route, et jamais de route entre la caméra et le kart (virages relevés, bosses, tire-bouchons)
function roadRel(pos, s0, s1, step) { const T0 = G.T; let best = null, bd = 1e9; for (let s = s0; s <= s1; s += step) { const f = T0.frame(T0.wrapS(s)), dd = pos.distanceToSquared(f.p); if (dd < bd) { bd = dd; best = f; } }
  const rel = pos.clone().sub(best.p); return { f: best, h: rel.dot(best.U), d: rel.dot(best.R) }; }
function camGuard(v, k, back, upH) {
  const T0 = G.T, kp = new V3(k.x, k.y, k.z), kf = T0.frame(T0.wrapS(k.s)), head = kp.clone().addScaledVector(kf.U, 1.2);
  // 1) hauteur minimale au-dessus de la route
  const r = roadRel(v.cp, k.s - 28, k.s + 4, 2); if (Math.abs(r.d) < T0.BAR + 1.5 && r.h < 2.8) v.cp.addScaledVector(r.f.U, 2.8 - r.h);
  // 2) la route ne doit pas couper la ligne de vue caméra → kart
  const cols = T0.camCols || [], colHit = (c) => cols.some((q) => { for (const t of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) { const x = c.x + (head.x - c.x) * t, y = c.y + (head.y - c.y) * t, z = c.z + (head.z - c.z) * t; if (y > q.y0 && y < q.y1 && Math.hypot(x - q.x, z - q.z) < q.r + 0.6) return true; } return false; });
  const blocked = (c) => { if (colHit(c)) return true; for (const t of [0.2, 0.4, 0.6, 0.8]) { const q = c.clone().lerp(head, t), sg = k.s - back * (1 - t), q2 = roadRel(q, sg - 8, sg + 8, 1.5); if (Math.abs(q2.d) < T0.EAt(T0.wrapS(sg)) + 0.3 && q2.h < -0.05) return true; } return false; };
  if (!blocked(v.cp)) return;
  for (const kb of [0.75, 0.55, 0.38]) { const c = kp.clone().addScaledVector(kf.T, -back * kb).addScaledVector(kf.U, upH * (1.15 - kb * 0.2)); if (!blocked(c)) { v.cp.copy(c); v.cu.copy(kf.U); return; } }
  v.cp.copy(kp).addScaledVector(kf.T, -3).addScaledVector(kf.U, upH); v.cu.copy(kf.U);
}
function cameraFor(v, dt) {
  const k = v.k, cam = v.cam;
  if (G.aerial) { const a = G.aerial; cam.up.set(0, 1, 0); cam.position.set(a[0], a[1], a[2]); cam.lookAt(a[3] || 0, a[4] || 0, a[5] || 0); return; }
  if (G.phase === "intro") {
    const a = G.introT * 0.5 + k.n, r = 34 - G.introT * 4;
    cam.up.set(0, 1, 0); cam.position.set(k.x + Math.cos(a) * r, k.y + 12 - G.introT * 1.5, k.z + Math.sin(a) * r); cam.lookAt(k.x, k.y + 2, k.z); return;
  }
  if (k.fall > 0 && k.fp) { // chute : caméra droite, au-dessus, qui regarde le kart tomber
    const fh = new V3(k.fv ? k.fv.x : 1, 0, k.fv ? k.fv.z : 0); if (fh.lengthSq() < 0.01) fh.set(1, 0, 0); fh.normalize();
    const w2 = k.fp.clone().addScaledVector(fh, -12); w2.y = Math.max(w2.y, k.fp.y) + 9; v.cp.lerp(w2, 1 - Math.exp(-dt * 4)); v.cu.set(0, 1, 0); v.off.copy(v.cp).sub(k.fp).setLength(Math.min(14, v.cp.distanceTo(k.fp)));
    cam.position.copy(v.cp); cam.up.set(0, 1, 0); cam.lookAt(k.fp); v.haut = null; return; }
  const b = kartBasis(k, k.driftDir * 0.15);
  const tallK = k.mesh && k.mesh.userData.rig ? 1 : 0; // montures robotiques (4 m) : caméra un peu plus haute et plus reculée pour voir la route par-dessus le dossier
  // la caméra recule un peu avec la vitesse (lissé) ; sa position est lissée PAR RAPPORT au kart : pas de retard qui varie d'une image à l'autre
  const recul = Math.max(0, Math.min(k.v, 50)) * 0.085 * Math.cos(v.psi || 0); v.recul = v.recul == null ? recul : v.recul + (recul - v.recul) * (1 - Math.exp(-dt * 3));
  v.elan = (v.elan || 0) + ((k.boost > 0 || k.rocket > 0 ? 1.4 : 0) - (v.elan || 0)) * (1 - Math.exp(-dt * 5));
  const back = (9.4 + v.elan) * (k.giant > 0 ? 1.4 : 1) + tallK * 1.6 + v.recul, upH = 3.7 * (k.giant > 0 ? 1.4 : 1) + tallK * 2.2;
  // cap de caméra lissé : on suit la direction du kart sans tourbillonner (dérapage, tête-à-queue)
  const tgtPsi = k.spin > 0 ? (v.psi || 0) : k.psi * 0.85; v.psi = (v.psi == null ? tgtPsi : v.psi + (tgtPsi - v.psi) * (1 - Math.exp(-dt * 4)));
  const T0 = G.T, sC = k.s - back * Math.cos(v.psi), lim = T0.BARAt(T0.wrapS(sC)) - 0.8;
  const dC = Math.max(-lim, Math.min(lim, k.d - back * Math.sin(v.psi)));
  const pied = T0.posAt(k.s, k.d, 0), want = T0.posAt(sC, dC, upH + Math.max(0, k.h) * 0.8);
  // sous la voûte du château, la caméra reste basse
  { const zi = T0.wrapS(sC) / (T0.LL / T0.N); if ((T0.zones || []).some(([z, a2, b2]) => z === "chateau" && zi > a2 - 4 && zi < b2 + 4)) { const fr = T0.frame(T0.wrapS(sC)), up = want.clone().sub(fr.p).dot(fr.U); if (up > 9) want.addScaledVector(fr.U, 9 - up); } }
  const f = 1 - Math.exp(-dt * (k.spin > 0 ? 3 : 7));
  const upT = b.U.y > 0.6 ? new V3(0, 1, 0).lerp(b.U, 0.3).normalize() : b.U; // horizon presque droit, sauf dans les loopings
  { const U = T0.frame(T0.wrapS(k.s)).U; if (v.haut && v.haut.dot(U) > 0.5) v.off.applyQuaternion(tmpQ.setFromUnitVectors(v.haut, U)); v.haut = (v.haut || new V3()).copy(U); } // looping, vrille : le recul bascule avec la route, sinon la caméra plonge vers le bitume
  v.off.lerp(want.sub(pied), f); v.cp.copy(pied).add(v.off); v.cu.lerp(upT, 1 - Math.exp(-dt * 5)).normalize();
  camGuard(v, k, back, upH); v.off.copy(v.cp).sub(pied);
  cam.position.copy(v.cp); cam.up.copy(v.cu);
  cam.lookAt(new V3(k.x, k.y, k.z).addScaledVector(b.F, 11).addScaledVector(b.U, 1.0));
  const fov = 70 + (k.boost > 0 || k.rocket > 0 ? 10 : 0) + Math.max(0, k.v - 30) * 0.2;
  if (Math.abs(cam.fov - fov) > 0.2) { cam.fov += (fov - cam.fov) * f; cam.updateProjectionMatrix(); }
}

/* ---------- interface de course ---------- */
const ord = (n) => (n === 1 ? "er" : "e");
const fmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + "'" + s.toFixed(2).padStart(5, "0").replace(".", "\""); };
let hudAcc = 0, phoneAcc = 0;
function hud(dt) {
  hudAcc += dt; phoneAcc += dt;
  views.forEach((v) => {
    const k = v.k, d = v.dom;
    if (hudAcc > 0.1) {
      d.querySelector(".lap i").textContent = Math.max(1, Math.min(LAPS, k.lapShown || 1)); d.querySelector(".lap u").textContent = k.coins || 0;
      const pl = d.querySelector(".place"); pl.firstChild.textContent = k.place; pl.querySelector("sup").textContent = ord(k.place);
      pl.style.color = k.place === 1 ? "#ffd700" : k.place === 2 ? "#e6eef5" : k.place === 3 ? "#ffad60" : "#ffffff";
      const s = G.slots[k.human]; d.querySelector(".lk").textContent = s && !s.kb && (s.gone || muet(s)) && !k.finished ? "⚠️ téléphone perdu : pilote automatique" : "";
    }
    const it = d.querySelector(".itm span"), cn = d.querySelector(".itm small");
    if (k.roulette > 0) { const keys = Object.keys(ITEMS); it.textContent = ITEMS[keys[Math.floor(G.t * 14) % keys.length]].e; cn.textContent = ""; }
    else { it.textContent = k.item ? ITEMS[k.item].e : ""; cn.textContent = k.item && k.cnt > 1 ? "×" + k.cnt : ""; cn.style.display = k.item && k.cnt > 1 ? "" : "none"; }
    const plein = k.roulette > 0 || !!k.item; if (v.plein !== plein) { v.plein = plein; it.parentNode.classList.toggle("vide", !plein); }
    // traits de vitesse, discrets : seulement pendant un turbo
    const vit = k.rocket > 0 ? 0.55 : k.boost > 0 ? 0.4 : k.v > MAXV * 1.12 ? 0.14 : 0; if (v.vit !== vit) { v.vit = vit; d.querySelector(".vit").style.opacity = vit; }
    d.querySelector(".ink").style.opacity = k.ink > 0 ? Math.min(1, k.ink) * 0.95 : 0;
    const msg = d.querySelector(".msg");
    if (v.msgT > 0) { v.msgT -= dt; if (v.msgT <= 0) msg.style.opacity = 0; }
    else if (k.wrong > 1.2) { msg.textContent = "⟲ DEMI-TOUR !"; msg.style.opacity = 1; }
    else if (k.fall > 0 && !k.finished) { msg.textContent = "Retour sur la piste…"; msg.style.opacity = 1; }
    else msg.style.opacity = 0;
  });
  if (hudAcc > 0.1) {
    hudAcc = 0;
    $("#timer").textContent = G.phase === "race" || G.phase === "done" ? fmt(G.raceT) : "";
    $("#gpinfo").textContent = G.opt.gp > 1 ? "Grand Prix · course " + G.gpRace + "/" + G.opt.gp + " · " + G.opt.cc + "cc" : G.opt.cc + "cc";
    const st = $("#stand"); const r = G.karts.slice().sort((a, b) => a.place - b.place);
    if (st.children.length !== r.length) { st.replaceChildren(); r.forEach(() => st.append(el("div", null, el("span"), el("img")))); }
    r.forEach((k, i) => { const d = st.children[i]; d.firstChild.textContent = i + 1; d.querySelector("img").src = PBY[k.char].img; d.className = k.human >= 0 ? "h" : ""; d.style.setProperty("--c", k.human >= 0 ? SLOTC[k.human] : "#0009"); });
    drawMini();
  }
  if (phoneAcc > 0.2) {
    phoneAcc = 0;
    G.karts.forEach((k) => { if (k.human < 0) return; const s = G.slots[k.human]; if (!s || s.kb) return;
      hub.send(s.pid, { t: "hud", ph: G.phase, pl: k.place, lap: Math.max(1, Math.min(LAPS, k.lapShown || 1)), it: k.roulette > 0 ? "?" : k.item, cnt: k.cnt, fin: k.finished, n: KARTS }); });
  }
}
let miniBase = null, miniScale = 1, miniOff = [0, 0];
function drawMiniBase() {
  const T = G.T, c = document.createElement("canvas"); c.width = c.height = 260; const g = c.getContext("2d");
  let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (let i = 0; i < T.N; i++) { mnx = Math.min(mnx, T.px[i]); mxx = Math.max(mxx, T.px[i]); mnz = Math.min(mnz, T.pz[i]); mxz = Math.max(mxz, T.pz[i]); }
  miniScale = 220 / Math.max(mxx - mnx, mxz - mnz); miniOff = [130 - (mnx + mxx) / 2 * miniScale, 130 - (mnz + mxz) / 2 * miniScale];
  const P = (i) => [T.px[i] * miniScale + miniOff[0], T.pz[i] * miniScale + miniOff[1]];
  g.lineJoin = "round"; g.lineCap = "round";
  [[16, "#1d3557"], [10, "#ffffff"]].forEach(([w, c]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= T.N; i += 2) { const p = P(i % T.N); i ? g.lineTo(...p) : g.moveTo(...p); } g.closePath(); g.stroke(); });
  const s = P(0); g.fillStyle = "#e63946"; g.fillRect(s[0] - 6, s[1] - 6, 12, 12);
  miniBase = c;
}
function drawMini() {
  const c = $("#mini"), g = c.getContext("2d"); g.clearRect(0, 0, 260, 260); if (!miniBase) return; g.drawImage(miniBase, 0, 0);
  G.karts.slice().sort((a, b) => (a.human >= 0) - (b.human >= 0)).forEach((k) => {
    const x = k.x * miniScale + miniOff[0], y = k.z * miniScale + miniOff[1];
    g.fillStyle = k.human >= 0 ? SLOTC[k.human] : PBY[k.char].color; g.strokeStyle = "#fff"; g.lineWidth = k.human >= 0 ? 3 : 1.5;
    g.beginPath(); g.arc(x, y, k.human >= 0 ? 9 : 6, 0, 7); g.fill(); g.stroke();
    if (k.human >= 0) { g.fillStyle = "#fff"; g.font = "900 10px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(k.human + 1, x, y); }
  });
}

/* ---------- écran des résultats : podium, arrivée, classement général ---------- */
function resultats() {
  const R = $("#results"), dernier = G.opt.gp > 1 && G.gpRace >= G.opt.gp, cup = Object.entries(G.cup).sort((a, b) => b[1] - a[1]), joueurs = Object.fromEntries(G.karts.filter((k) => k.human >= 0).map((k) => [k.char, k.human]));
  const j = (c) => c in joueurs ? el("i", { class: "j", style: "--c:" + SLOTC[joueurs[c]] }, "J" + (joueurs[c] + 1)) : null;
  const podium = (dernier ? cup.slice(0, 3).map(([c, p]) => [c, p + " pts"]) : G.results.slice(0, 3).map((x) => [x.char, x.time != null ? fmt(x.time) : ""]));
  const marche = (i) => { const q = podium[i]; if (!q) return null; return el("div", { class: "marche m" + (i + 1), style: "--c:" + PBY[q[0]].color }, el("img", { src: PBY[q[0]].img, alt: "" }), el("b", { class: "F" }, PBY[q[0]].name, j(q[0])), el("div", { class: "bloc F" }, String(i + 1), el("small", null, q[1]))); };
  const ligne = (n, c, d1, d2, i) => el("div", { class: "lig" + (c in joueurs ? " h" : ""), style: "--c:" + (c in joueurs ? SLOTC[joueurs[c]] : "#fff3") + ";animation-delay:" + (0.15 + i * 0.07).toFixed(2) + "s" }, el("span", { class: "n F" }, String(n)), el("img", { src: PBY[c].img, alt: "" }), el("b", null, PBY[c].name, j(c)), d1 != null ? el("span", { class: "tps" }, d1) : null, el("span", { class: "pts F" }, d2));
  const suite = dernier ? "Nouveau Grand Prix" : G.opt.gp > 1 ? "Course " + (G.gpRace + 1) + " sur " + G.opt.gp : "Circuit suivant";
  R.replaceChildren(el("canvas", { class: "conf" }), el("div", { class: "logo F" }, dernier ? "Grand Prix terminé !" : TRACKS[G.track].name, el("small", null, dernier ? "Champion : " + PBY[cup[0][0]].name : G.opt.gp > 1 ? "Grand Prix · course " + G.gpRace + " sur " + G.opt.gp : "Résultat de la course")),
    el("div", { class: "res" + (G.opt.gp > 1 ? "" : " sans") }, el("div", { class: "podium" }, marche(1), marche(0), marche(2)),
      el("div", { class: "tab" }, el("h2", { class: "F" }, "Arrivée"), G.results.map((x, i) => ligne(i + 1, x.char, x.time != null ? fmt(x.time) : "en route", "+" + x.pts, i))),
      G.opt.gp > 1 ? el("div", { class: "tab" }, el("h2", { class: "F" }, "Général"), cup.slice(0, 8).map(([c, p], i) => ligne(i + 1, c, null, String(p), i + 3))) : null),
    el("div", { class: "btns" }, el("button", { onclick: () => menu("next") }, suite + " ▶"), el("button", { class: "bis", onclick: () => menu("again") }, "Rejouer"), el("button", { class: "bis", onclick: () => menu("lobby") }, "Pilotes et karts")),
    el("p", { class: "aide" }, "Le joueur 1 peut aussi choisir depuis son téléphone."));
  R.classList.remove("hide"); confettis(R.querySelector(".conf"));
}
function confettis(c) { // pluie de confettis pendant quelques secondes
  const g = c.getContext("2d"), W = (c.width = innerWidth), H = (c.height = innerHeight), t0 = performance.now(), u = Math.min(W, H * 1.78) / 100, cl = ["#ff5d8f", "#ffd60a", "#3a86ff", "#2bb24c", "#ffffff", "#ff8c42"];
  const P = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * W, y: -Math.random() * H * 1.1, v: 9 + Math.random() * 12, r: Math.random() * 6, w: 0.5 + Math.random() * 0.6, c: cl[i % 6] })); let av = t0;
  const f = (t) => { if (!c.isConnected) return; const dt = Math.min(0.05, (t - av) / 1000), age = (t - t0) / 1000; av = t; g.clearRect(0, 0, W, H); if (age > 9 || G.phase !== "results") return;
    P.forEach((p) => { p.y += p.v * u * dt; p.r += dt * 5; if (p.y > H && age < 6) p.y = -20; g.save(); g.translate(p.x + Math.sin(p.r * 0.7) * u, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7)); g.fillStyle = p.c; g.fillRect(-p.w * u / 2, -p.w * u / 3, p.w * u, p.w * u * 0.66); g.restore(); }); requestAnimationFrame(f); };
  requestAnimationFrame(f);
}

/* ---------- fin de course ---------- */
function endRace() {
  Sound.stopLoops();
  G.phase = "results"; Sound.fast(false); Sound.play("menu");
  // les karts non arrivés sont classés par progression
  const r = rankKarts();
  r.forEach((k, i) => { G.cup[k.char] = (G.cup[k.char] || 0) + POINTS[i]; });
  sessionStorage.setItem("vk_cup", JSON.stringify(G.cup));
  G.results = r.map((k, i) => ({ char: k.char, human: k.human, time: k.finished ? k.finishTime : null, pts: POINTS[i] }));
  G.resT = performance.now(); resultats();
  G.karts.forEach((k) => { if (k.human < 0) return; const s = G.slots[k.human]; if (s && !s.kb) hub.send(s.pid, { t: "hud", ph: "results", pl: k.place, lap: LAPS, it: null, fin: true, n: KARTS }, true); });
  pushLobby();
}

/* ================= boucle ================= */
let last = performance.now(), acc = 0;
const STEP = 1 / 60;
let surPiste = false;
function loop(now) {
  requestAnimationFrame(loop);
  const enCourse = G.phase !== "lobby" && G.phase !== "select" && G.phase !== "results"; if (enCourse !== surPiste) document.body.classList.toggle("course", surPiste = enCourse);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  TEMPS.value = now / 1000;
  if (G.phase === "lobby" || G.phase === "select" || G.phase === "results" && !G.T) { renderer.setScissorTest(false); renderer.setClearColor(0x000000); renderer.clear(); if (G.phase === "lobby") previewTick(now / 1000, dt); return; }
  if (G.loading) { renderer.setScissorTest(false); renderer.setClearColor(0x000000); renderer.clear(); return; }
  if (G.pause) return; // la dernière image reste affichée
  if (G.phase === "race") qualite.image(dt);
  G.t += dt;
  if (G.phase === "intro") {
    G.introT += dt;
    if (G.introT > 8) endIntro();
  } else if (G.phase === "count") {
    const before = Math.ceil(3 - G.countT); G.countT += dt; const after = Math.ceil(3 - G.countT);
    if (before !== after) { if (after > 0) { lightsSet(4 - after); Sound.sfx("light"); } }
    if (G.countT >= 3) {
      G.phase = "race"; lightsSet(3, true); $("#count").textContent = "PARTEZ !"; Sound.sfx("go"); setTimeout(() => { if ($("#count").textContent === "PARTEZ !") $("#count").textContent = ""; $("#lights").classList.remove("show"); }, 1100);
      // départ turbo : accélérer juste après le « 2 »
      G.karts.forEach((k) => { if (k.human >= 0 && k.lastAcc) { const t = k.lastAcc; if (t > 1.0 && t < 1.8) { k.boost = 1.2; k.v = 30; } else if (t <= 1.0) { k.spin = 0.8; } } else if (k.human < 0 && Math.random() < 0.5) { k.boost = 0.8; k.v = 24; } });
    }
  }
  acc += dt;
  if (acc >= STEP) G.T.update(G.t); // décor et obstacles : une fois par image, pas à chaque pas
  while (acc >= STEP) {
    acc -= STEP; memoriser();
    if (G.phase === "race" || G.phase === "done") G.raceT += STEP;
    G.karts.forEach((k) => stepKart(k, STEP));
    if (G.phase === "race" || G.phase === "done") { collide(); stepObjs(STEP); }
    G.T.boxes.forEach((b, i) => { if (!b.alive) { b.t -= STEP; if (b.t <= 0) { b.alive = true; G.boxMeshes[i].visible = true; } } });
  }
  rankKarts();
  if (G.phase === "race") {
    const hs = G.karts.filter((k) => k.human >= 0);
    if (hs.every((k) => k.finished)) { G.phase = "done"; G.doneT = 0; }
    else if (G.finishT != null && G.raceT - G.finishT > 45) { G.phase = "done"; G.doneT = 0; }
    if (G.raceT > 420) { G.phase = "done"; G.doneT = 0; }
  }
  if (G.phase === "done") { G.doneT += dt; if (G.doneT > 4) endRace(); }
  if (G.phase !== "race" && G.phase !== "done" && G.phase !== "results") memoriser();
  intermediaire(acc / STEP); ombres.count = G.karts.length; G.karts.forEach((k) => visual(k, dt)); ombres.instanceMatrix.needsUpdate = true;
  audioKarts(dt);
  lots(dt); fans(dt); etincelles.avancer(dt);
  // rendu des vues
  renderer.setScissorTest(true);
  const H = innerHeight, loin = scene.fog.far, pr = renderer.getPixelRatio();
  if (G.phase === "intro") { introCam(G.introT); const haut = G.introT < 2.8 ? 2.4 : 1; scene.fog.near = 70 * haut; scene.fog.far = loin * haut; visibles(G.T, cine, loin * haut, 200); etincelles.vue(H * pr, cine.fov); halos.vue(H * pr, cine.fov); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissor(0, 0, innerWidth, innerHeight); G.karts.forEach((o) => { o.mesh.userData.sprite.visible = true; if (o.mesh.userData.lod) o.mesh.userData.lod.visible = false; if (o.mesh.userData.tag) o.mesh.userData.tag.visible = true; }); renderer.render(scene, cine); scene.fog.near = 70; scene.fog.far = loin; hud(dt); retablir(); return; }
  const vis = G.karts.map((o) => o.mesh.visible), petit = (views.length >= 3 ? 90 : 170) * qualite.echelle;
  views.forEach((v) => {
    cameraFor(v, dt);
    v.k.mesh.userData.tag && (v.k.mesh.userData.tag.visible = false);
    G.karts.forEach((o) => { const u = o.mesh.userData; if (o !== v.k) { const d2 = (o.x - v.cam.position.x) ** 2 + (o.y - v.cam.position.y) ** 2 + (o.z - v.cam.position.z) ** 2; const far = u.lod && d2 > LOD2 * (views.length >= 3 ? 0.4 : views.length === 2 ? 0.7 : 1); o.mesh.visible = vis[o.n] && d2 > 42; u.sprite.visible = !far; if (u.lod) u.lod.visible = far; } else { o.mesh.visible = vis[o.n]; u.sprite.visible = true; if (u.lod) u.lod.visible = false; } });
    views.forEach((o) => { if (o !== v && o.k.mesh.userData.tag) o.k.mesh.userData.tag.visible = true; });
    const r = v.rect; renderer.setViewport(r.x, H - r.y - r.h, r.w, r.h); renderer.setScissor(r.x, H - r.y - r.h, r.w, r.h);
    // caméra sous l'eau : brume bleue
    let uw = false; const cp = v.cam.position; if (G.T.waters) for (const w of G.T.waters) { if (w.kind !== "lake") continue; const al = (cp.x - w.x) * w.ax + (cp.z - w.z) * w.az, ac = (cp.x - w.x) * -w.az + (cp.z - w.z) * w.ax; if (Math.abs(al) < w.hl + 6 && Math.abs(ac) < w.hw + 6 && cp.y < w.wy) uw = true; }
    if (uw) { if (!G.fog0) G.fog0 = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.set("#1d6f9a"); scene.fog.near = 4; scene.fog.far = 95; }
    visibles(G.T, v.cam, scene.fog.far, petit); etincelles.vue(r.h * pr, v.cam.fov); halos.vue(r.h * pr, v.cam.fov);
    renderer.render(scene, v.cam);
    if (uw && G.fog0) { scene.fog.color.copy(G.fog0.c); scene.fog.near = G.fog0.n; scene.fog.far = G.fog0.f; }
  });
  G.karts.forEach((o) => { o.mesh.visible = vis[o.n]; }); hud(dt); retablir();
}
// pièces, boîtes surprises et leurs halos : quatre appels de dessin en tout
const lM = new THREE.Matrix4(), lQ = new THREE.Quaternion(), lE = new THREE.Euler(), un3 = new V3(1, 1, 1), rien3 = new V3(1e-4, 1e-4, 1e-4), pB = new V3();
function lots(dt) {
  let h = 0; if (!G.lotPieces) return;
  G.coinMeshes.forEach((m, i) => { const cn = G.T.coins[i]; if (!cn.alive) { cn.t -= dt; if (cn.t <= 0) { cn.alive = true; m.visible = true; } } lQ.setFromEuler(lE.set(0, G.t * 3 + i * 0.3, 0)); G.lotPieces.setMatrixAt(i, lM.compose(m.position, lQ, m.visible ? un3 : rien3));
    const e = Math.max(0, Math.sin(G.t * 2.2 + i * 1.3)); halos.poser(h++, m.position.x, m.position.y + 0.5, m.position.z, "#fff2a8", 1.2 + 1.6 * e, m.visible ? 0.18 + 0.6 * e : 0); });
  G.boxMeshes.forEach((m, i) => { const b = G.T.boxes[i]; pB.copy(b.base).addScaledVector(b.up, Math.sin(G.t * 2.4 + i) * 0.25); m.position.copy(pB); lQ.setFromEuler(lE.set(0.3, G.t * 1.6 + i, 0)); lM.compose(pB, lQ, m.visible ? un3 : rien3); G.lotBoites.setMatrixAt(i, lM); G.lotNoeuds.setMatrixAt(i, lM);
    halos.poser(h++, pB.x, pB.y, pB.z, ["#ff8be6", "#ffe27a", "#8ed8ff"][i % 3], 5.6 + 0.6 * Math.sin(G.t * 3 + i), m.visible ? 0.42 : 0); });
  halos.envoyer(); G.lotPieces.instanceMatrix.needsUpdate = G.lotBoites.instanceMatrix.needsUpdate = G.lotNoeuds.instanceMatrix.needsUpdate = true;
}
/* ================= démarrage ================= */
resize();
lobbyRender();
requestAnimationFrame(loop);
document.addEventListener("pointerdown", function once() { Sound.play("menu"); document.removeEventListener("pointerdown", once); });
window.VK = G; // pour les tests
// bouton « Menu des jeux » (commun/menu.js) : salle d'attente, écrans de menu, ou course en cours
window.VILLERS_ETAT = () => G.phase === "lobby" ? "salle" : G.phase === "select" || G.phase === "results" || G.pause ? "menu" : "jeu";
window.VK_start = startRace; window.VK_kb = addKeyboard; window.VK_want = setWant;
/* simulation accélérée (tests) */
window.VK_sim = (sec) => {
  G.loading = false; $("#charge").classList.remove("show"); window.VK_simule = true;
  if (G.phase === "intro" || G.phase === "count") { if (G.phase === "intro") endIntro(); G.phase = "race"; $("#count").textContent = ""; $("#lights").classList.remove("show"); }
  const n = Math.round(sec / STEP); G.karts.forEach((k) => { k.av = null; });
  for (let s = 0; s < n && G.phase !== "results"; s++) {
    G.raceT += STEP; G.t += STEP; G.T.update(G.t);
    G.karts.forEach((k) => stepKart(k, STEP)); collide(); stepObjs(STEP);
    G.T.boxes.forEach((b, i) => { if (!b.alive) { b.t -= STEP; if (b.t <= 0) { b.alive = true; G.boxMeshes[i].visible = true; } } });
    rankKarts(); if (window.VK_camHook) window.VK_camHook(STEP);
  }
  window.VK_simule = false;
  return G.karts.map((k) => ({ c: k.char, h: k.human, lap: k.lapShown, fin: k.finished ? k.finishTime.toFixed(1) : null, d: Math.round(k.dist), v: Math.round(k.v), it: k.item, sp: +k.spin.toFixed(1), nan: isNaN(k.x + k.z + k.y) }));
};
window.VK_scene = scene; window.VK_use = useItem; window.VK_THREE = THREE; window.VK_renderer = renderer; window.VK_cameraFor = cameraFor; window.VK_views = views;
