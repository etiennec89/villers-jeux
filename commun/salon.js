/* Salon : on scanne une seule fois, le téléphone suit la télé d'un jeu à l'autre.
   - La télé garde le même code de salle pendant toute la soirée (sessionStorage de l'onglet) ; chaque jeu l'utilise comme code
     de sa propre salle. Elle annonce sur un petit canal « villers-salon-CODE » le jeu qu'elle affiche ({t:"jeu", jeu}).
   - Le téléphone écoute ce canal depuis n'importe quelle manette ; quand la télé change de jeu (ou revient au menu),
     il ouvre la manette du nouveau jeu avec le même code, et chaque jeu y retrouve son joueur (pid, personnage gardés).
   Écran     : <script src="../commun/salon.js"></script> puis VillersSalon.ecran("kart") (commun/menu.js le fait pour les jeux)
   Téléphone : <script src="../commun/salon.js" data-manette="kart"></script> (lit le code dans ?r=)
   Signalisation : le serveur local s'il a servi la page (serveur/serveur.mjs), sinon Supabase Realtime (config.js), sinon
   BroadcastChannel entre onglets. Le transport local est dans net2.js, chargé ici si la page ne l'a pas déjà fait.
   VillersSalon.urlPublique("boum/manette.html?r=ABCD") → adresse complète à mettre dans un QR code : sur la télé ouverte en
     « localhost », on y met l'adresse de l'ordinateur sur le Wi-Fi (sinon le téléphone se chercherait lui-même).
   VillersSalon.aller("boum") : la télé ouvre un autre jeu ("menu" = accueil), les téléphones suivent.
   Bouton « maison » des téléphones : seuls les DEUX PREMIERS téléphones arrivés l'ont (la télé tient la liste, dans l'ordre d'arrivée, et
     ignore la demande des autres). Un téléphone parti depuis plus de ABSENT ms prête sa place au suivant et la reprend à son retour.
   Événement « villers-adresse » sur document, detail = { urlManette } : l'ordinateur a changé de réseau, redessiner le QR code. */
(function () {
  "use strict";
  const script = document.currentScript;
  const racine = new URL("../", script ? script.src : location.href).href;
  if (!window.VillersReseau && script && document.readyState === "loading") document.write('<script src="' + racine + 'commun/net2.js"></' + "script>"); // s'exécute avant la suite de la page
  const PAGES = { menu: "manette.html", kart: "kart/manette.html", boum: "boum/manette.html", atelier: "atelier/joueur.html" };
  const ECRANS = { menu: "", kart: "kart/", boum: "boum/", atelier: "atelier/" };
  for (const j of ["villers", "probable", "imposteur", "plage", "maries", "petanque", "bagarre", "creperie", "menteurs", "quiz", "musique", "ceremonie", "tennis", "regate", "peche", "tremail"]) { PAGES[j] = j + "/manette.html"; ECRANS[j] = j + "/"; }
  const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ";

  const serveur = () => (window.VillersReseau ? window.VillersReseau.serveur() : null);

  function urlPublique(chemin) {
    const u = new URL(chemin || "", racine), s = serveur();
    if (s && s.adresses[0] && /^(localhost|127\.[\d.]+|\[::1\])$/.test(u.hostname) && u.origin === location.origin) u.host = new URL(s.adresses[0]).host;
    return u.href;
  }

  function canal(code, onMsg, onPret, qui) {
    const C = window.CONFIG || {}, nom = "villers-salon-" + code;
    if (serveur()) return window.VillersReseau.canal(nom, qui || "", onMsg, (st) => { if (st === "SUBSCRIBED") onPret && onPret(); });
    if (C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase) {
      const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
      const ch = sb.channel(nom, { config: { broadcast: { self: false, ack: false } } });
      let pret = false;
      ch.on("broadcast", { event: "s" }, (e) => onMsg(e.payload));
      ch.subscribe((st) => { if (st === "SUBSCRIBED" && !pret) { pret = true; onPret && onPret(); } });
      return { send: (m) => { if (pret) ch.send({ type: "broadcast", event: "s", payload: m }); } };
    }
    const bc = new BroadcastChannel(nom);
    bc.onmessage = (e) => onMsg(e.data);
    setTimeout(() => onPret && onPret(), 0);
    return { send: (m) => bc.postMessage(m) };
  }

  // code de la soirée : le même pour le menu et tous les jeux de cet onglet
  function code() {
    // ?salle=ABCD impose le code (tests, ou reprendre une soirée dans un autre onglet)
    let c = (new URLSearchParams(location.search).get("salle") || "").toUpperCase();
    if (/^[A-Z]{4}$/.test(c)) { try { sessionStorage.setItem("villers_salle", c); } catch (e) { /* */ } return c; }
    try { c = sessionStorage.getItem("villers_salle"); } catch (e) { /* */ }
    // serveur local : il propose un code, que les téléphones sans QR retrouvent tout seuls (sauf si une autre télé l'utilise déjà)
    const s = serveur(); if (!/^[A-Z]{4}$/.test(c || "") && s && !s.ecran && /^[A-Z]{4}$/.test(s.salle)) { c = s.salle; try { sessionStorage.setItem("villers_salle", c); } catch (e) { /* */ } }
    if (!/^[A-Z]{4}$/.test(c || "")) { c = Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join(""); try { sessionStorage.setItem("villers_salle", c); } catch (e) { /* */ } }
    return c;
  }

  // visages choisis sur la télé (commun/avatars/choix.js) : le téléphone montre les mêmes. Vient du réseau : tout est revérifié.
  const CLE_VISAGES = "villers_visages", STYLES = ["nouveaux", "anciens"];
  function visages() { try { return JSON.parse(localStorage.getItem(CLE_VISAGES)) || null; } catch (e) { return null; } }
  function garderVisages(v) {
    const amis = {}; for (const [id, s] of Object.entries((v && v.amis) || {}).slice(0, 80)) if (/^[a-z]{2,20}$/.test(id) && STYLES.includes(s)) amis[id] = s;
    const tous = v && STYLES.includes(v.tous) ? v.tous : null;
    try { if (tous || Object.keys(amis).length) localStorage.setItem(CLE_VISAGES, JSON.stringify({ tous, amis })); else localStorage.removeItem(CLE_VISAGES); } catch (e) { /* navigation privée */ }
  }

  // ---- d'où vient-on ? Un jeu ouvert depuis la balade y ramène (bouton de la télé et des téléphones), au lieu du menu.
  const CLE_RETOUR = "villers_retour";
  const lireRetour = () => { try { return sessionStorage.getItem(CLE_RETOUR) === "villers" ? "villers" : "menu"; } catch (e) { return "menu"; } };
  const noterRetour = (v) => { try { v === "villers" ? sessionStorage.setItem(CLE_RETOUR, v) : sessionStorage.removeItem(CLE_RETOUR); } catch (e) { /* navigation privée */ } };
  /** Revenir d'où l'on vient. « menu » force le menu des jeux. */
  function rentrer(ou) { const v = ou || lireRetour(); location.href = racine + (v === "villers" ? "villers/?suite=1" : ""); }

  // ---- les téléphones, dans l'ordre d'arrivée : les deux premiers ont le bouton « maison » ----
  const CLE_TELS = "villers_telephones", CHEFS = 2, ABSENT = 120000, PRESENCE = 20000, bonTel = (t) => typeof t === "string" && /^[a-z0-9]{6,16}$/.test(t);
  function registre(c) {
    let ordre = []; try { const v = JSON.parse(sessionStorage.getItem(CLE_TELS)); if (v && v.code === c && Array.isArray(v.tels)) ordre = v.tels.filter(bonTel).slice(0, 80); } catch (e) { /* navigation privée */ }
    const vus = new Map(ordre.map((t) => [t, Date.now()])); // la télé change de page à chaque jeu : tout le monde est réputé là, le temps de revenir
    return {
      noter(t) { if (!bonTel(t)) return; vus.set(t, Date.now()); if (ordre.includes(t) || ordre.length >= 80) return; ordre.push(t); try { sessionStorage.setItem(CLE_TELS, JSON.stringify({ code: c, tels: ordre })); } catch (e) { /* navigation privée */ } },
      chefs: () => ordre.filter((t) => Date.now() - vus.get(t) < ABSENT).slice(0, CHEFS)
    };
  }
  /** L'identité de ce téléphone, la même toute la soirée et d'un jeu à l'autre. */
  let telId = null;
  function monTel() {
    if (telId) return telId; try { telId = localStorage.getItem(CLE_TELS); } catch (e) { /* navigation privée */ }
    if (!bonTel(telId)) { telId = Array.from({ length: 12 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join(""); try { localStorage.setItem(CLE_TELS, telId); } catch (e) { /* navigation privée */ } }
    return telId;
  }

  // ---- écran (télé) : annonce le jeu affiché ----
  // etat() facultatif : ce que le téléphone doit savoir du menu (jeu choisi, liste), joint à chaque annonce
  function ecran(jeu, etat) {
    const c = code(), id = Math.random().toString(36).slice(2, 8), tels = registre(c); if (jeu === "menu" || jeu === "villers") noterRetour(null);
    const annonce = () => { let e = {}; try { e = etat ? etat() : {}; } catch (x) { /* menu pas encore prêt */ } ch.send({ ...e, t: "jeu", jeu, ecran: id, visages: visages(), retour: lireRetour(), chefs: tels.chefs() }); };
    const ch = canal(c, (m) => { if (m && (m.t === "ou" || m.t === "la")) tels.noter(m.tel); if (m && m.t === "ou") annonce(); if (m && m.t === "tel" && m.geste === "accueil" && !tels.chefs().includes(m.tel)) return; if (m && m.t === "tel" && m.geste === "accueil" && jeu !== "menu") return rentrer(m.jeu === "menu" ? "menu" : jeu === "villers" ? "menu" : null); if (m && m.t === "tel") document.dispatchEvent(new CustomEvent("villers-telecommande", { detail: { geste: m.geste, jeu: m.jeu } })); }, annonce, "ecran");
    setInterval(annonce, 4000);
    const urlManette = () => urlPublique(PAGES.menu + "?r=" + c);
    if (serveur()) window.VillersReseau.surAdresses(() => document.dispatchEvent(new CustomEvent("villers-adresse", { detail: { urlManette: urlManette() } })));
    return { code: c, annoncer: annonce, get urlManette() { return urlManette(); } };
  }

  /** circuit : pour le kart seulement, la course proposée d'office (le grand tour de Villers). */
  function aller(jeu, depuis, circuit) { if (!(jeu in ECRANS)) return false; noterRetour(depuis); location.href = racine + ECRANS[jeu] + (circuit ? "?circuit=" + encodeURIComponent(circuit) : ""); return true; }

  // ---- téléphone : suit la télé ----
  function manette(jeu, c) {
    if (!/^[A-Z]{4}$/.test(c || "")) return null;
    const tel = monTel(), ou = () => { signe = Date.now(); ch.send({ t: "ou", tel }); }; let parti = false, retour = "menu", signe = 0;
    const maison = jeu === "menu" ? null : boutonAccueil(() => retour, (vers) => ch.send({ t: "tel", geste: "accueil", jeu: vers, tel }), jeu);
    const signal = (detail) => document.dispatchEvent(new CustomEvent("villers-salon", { detail })); // pour la page « salon » du téléphone
    const ch = canal(c, (m) => {
      if (m && m.t === "jeu" && "visages" in m) garderVisages(m.visages);
      if (m && m.t === "jeu") retour = m.retour === "villers" ? "villers" : "menu";
      if (m && m.t === "jeu" && maison) maison(!Array.isArray(m.chefs) || m.chefs.includes(tel));
      if (m && m.t === "jeu" && Date.now() - signe > PRESENCE) { signe = Date.now(); ch.send({ t: "la", tel }); } // « je suis toujours là »
      if (m && m.t === "jeu") signal({ etat: "jeu", jeu: m.jeu, choix: m.choix, jeux: m.jeux });
      if (!m || m.t !== "jeu" || parti || m.jeu === jeu || !(m.jeu in PAGES)) return;
      parti = true; // la télé a changé de jeu : on ouvre la bonne manette, avec le même code
      location.href = racine + PAGES[m.jeu] + "?r=" + c;
    }, () => { signal({ etat: "pret" }); ou(); });
    // retour de veille : on redemande où en est la télé
    document.addEventListener("visibilitychange", () => { if (!document.hidden) ou(); });
    return { code: c, telecommande: (geste, choix) => ch.send({ t: "tel", geste, jeu: choix }) }; // menu : « choisir » ou « lancer » un jeu
  }

  /** Téléphone : petit bouton « maison » qui ramène la télé au menu (ou à la balade). On confirme, pour ne pas couper une partie par mégarde.
      Caché tant que la télé n'a pas dit que ce téléphone est l'un des deux premiers ; rend la fonction qui le montre ou le cache. */
  function boutonAccueil(retour, envoyer, jeu) {
    const css = document.createElement("style");
    css.textContent = "#vs-maison{position:fixed;z-index:9990;top:max(6px,env(safe-area-inset-top));left:max(6px,env(safe-area-inset-left));width:48px;height:48px;padding:0;border:2px solid rgba(255,255,255,.75);border-radius:16px;background:rgba(16,36,62,.72);color:#fff;font:700 24px/1 system-ui,sans-serif;touch-action:manipulation;cursor:pointer}#vs-maison.dans{position:static;flex:none}#vs-maison[hidden]{display:none}#vs-maison:active{transform:scale(.94)}"
      + "#vs-voile{position:fixed;inset:0;z-index:9991;display:flex;align-items:center;justify-content:center;background:rgba(10,22,40,.72);padding:16px}#vs-voile[hidden]{display:none}#vs-voile div{display:flex;flex-direction:column;gap:12px;width:min(420px,92vw);max-height:92vh;overflow:auto;padding:20px;border-radius:22px;background:#fffdf6;color:#14304f;font:700 18px/1.3 system-ui,sans-serif;text-align:center}#vs-voile p{margin:0 0 4px}"
      + "#vs-voile button{min-height:54px;padding:10px 16px;border:0;border-radius:16px;background:#e6edf3;color:#14304f;font:800 18px/1.2 system-ui,sans-serif;cursor:pointer}#vs-voile button.fort{background:#cf2f3b;color:#fff}";
    const b = document.createElement("button"); b.id = "vs-maison"; b.type = "button"; b.hidden = true; b.textContent = "⌂"; b.setAttribute("aria-label", "Changer de jeu"); if (jeu === "kart") { b.style.top = "auto"; b.style.bottom = "max(6px,env(safe-area-inset-bottom))"; } // le haut de l'écran sert à piloter
    const v = document.createElement("div"); v.id = "vs-voile"; v.hidden = true; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Changer de jeu");
    const fermer = () => { v.hidden = true; }, ligne = (texte, fort, f) => { const x = document.createElement("button"); x.type = "button"; x.textContent = texte; if (fort) x.className = "fort"; x.addEventListener("click", () => { fermer(); f(); }); return x; };
    b.addEventListener("click", () => {
      const c = document.createElement("div"), p = document.createElement("p"); p.textContent = "Quitter " + (jeu === "villers" ? "la balade" : "ce jeu") + " pour tout le monde ?";
      c.append(p, ...(retour() === "villers" ? [ligne("🚶 Retour à la balade", true, () => envoyer("villers")), ligne("⌂ Menu des jeux", false, () => envoyer("menu"))] : [ligne("⌂ Menu des jeux", true, () => envoyer("menu"))]), ligne("Rester ici", false, () => {}));
      v.replaceChildren(c); v.hidden = false;
    });
    v.addEventListener("click", (e) => { if (e.target === v) fermer(); });
    document.head.append(css); document.body.append(b, v);
    // manettes du kit commun : le bouton prend sa place dans le bandeau, à côté du menu « ⋯ » ; ailleurs, il reste dans le coin
    const ranger = () => { const h = document.querySelector("header.bandeau"), m = document.getElementById("v-reglages"); if (h && m && b.nextSibling !== m) { h.insertBefore(b, m); b.className = "dans"; } };
    ranger(); new MutationObserver(ranger).observe(document.body, { childList: true, subtree: true });
    return (oui) => { if (b.hidden === !oui) return; b.hidden = !oui; if (!oui) fermer(); };
  }

  window.VillersSalon = { rentrer, retour: lireRetour, code, ecran, manette, aller, urlPublique, PAGES, ECRANS };
  const jeuManette = script && script.dataset.manette;
  if (jeuManette) {
    const r = (new URLSearchParams(location.search).get("r") || "").toUpperCase();
    const go = () => manette(jeuManette, r);
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
  }
})();
