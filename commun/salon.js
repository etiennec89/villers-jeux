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
   Événement « villers-adresse » sur document, detail = { urlManette } : l'ordinateur a changé de réseau, redessiner le QR code. */
(function () {
  "use strict";
  const script = document.currentScript;
  const racine = new URL("../", script ? script.src : location.href).href;
  if (!window.VillersReseau && script && document.readyState === "loading") document.write('<script src="' + racine + 'commun/net2.js"></' + "script>"); // s'exécute avant la suite de la page
  const PAGES = { menu: "manette.html", kart: "kart/manette.html", boum: "boum/manette.html", atelier: "atelier/joueur.html" };
  const ECRANS = { menu: "", kart: "kart/", boum: "boum/", atelier: "atelier/" };
  for (const j of ["villers", "probable", "imposteur", "plage", "maries", "petanque", "bagarre", "creperie", "menteurs", "quiz", "musique", "ceremonie"]) { PAGES[j] = j + "/manette.html"; ECRANS[j] = j + "/"; }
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

  // ---- écran (télé) : annonce le jeu affiché ----
  // etat() facultatif : ce que le téléphone doit savoir du menu (jeu choisi, liste), joint à chaque annonce
  function ecran(jeu, etat) {
    const c = code(), id = Math.random().toString(36).slice(2, 8);
    const annonce = () => { let e = {}; try { e = etat ? etat() : {}; } catch (x) { /* menu pas encore prêt */ } ch.send({ ...e, t: "jeu", jeu, ecran: id, visages: visages() }); };
    const ch = canal(c, (m) => { if (m && m.t === "ou") annonce(); if (m && m.t === "tel") document.dispatchEvent(new CustomEvent("villers-telecommande", { detail: { geste: m.geste, jeu: m.jeu } })); }, annonce, "ecran");
    setInterval(annonce, 4000);
    const urlManette = () => urlPublique(PAGES.menu + "?r=" + c);
    if (serveur()) window.VillersReseau.surAdresses(() => document.dispatchEvent(new CustomEvent("villers-adresse", { detail: { urlManette: urlManette() } })));
    return { code: c, annoncer: annonce, get urlManette() { return urlManette(); } };
  }

  function aller(jeu) { if (!(jeu in ECRANS)) return false; location.href = racine + ECRANS[jeu]; return true; }

  // ---- téléphone : suit la télé ----
  function manette(jeu, c) {
    if (!/^[A-Z]{4}$/.test(c || "")) return null;
    let parti = false;
    const signal = (detail) => document.dispatchEvent(new CustomEvent("villers-salon", { detail })); // pour la page « salon » du téléphone
    const ch = canal(c, (m) => {
      if (m && m.t === "jeu" && "visages" in m) garderVisages(m.visages);
      if (m && m.t === "jeu") signal({ etat: "jeu", jeu: m.jeu, choix: m.choix, jeux: m.jeux });
      if (!m || m.t !== "jeu" || parti || m.jeu === jeu || !(m.jeu in PAGES)) return;
      parti = true; // la télé a changé de jeu : on ouvre la bonne manette, avec le même code
      location.href = racine + PAGES[m.jeu] + "?r=" + c;
    }, () => { signal({ etat: "pret" }); ch.send({ t: "ou" }); });
    // retour de veille : on redemande où en est la télé
    document.addEventListener("visibilitychange", () => { if (!document.hidden) ch.send({ t: "ou" }); });
    return { code: c, telecommande: (geste, choix) => ch.send({ t: "tel", geste, jeu: choix }) }; // menu : « choisir » ou « lancer » un jeu
  }

  window.VillersSalon = { code, ecran, manette, aller, urlPublique, PAGES, ECRANS };
  const jeuManette = script && script.dataset.manette;
  if (jeuManette) {
    const r = (new URLSearchParams(location.search).get("r") || "").toUpperCase();
    const go = () => manette(jeuManette, r);
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
  }
})();
