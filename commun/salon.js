/* Salon : on scanne une seule fois, le téléphone suit la télé d'un jeu à l'autre.
   - La télé garde le même code de salle pendant toute la soirée (sessionStorage de l'onglet) ; chaque jeu l'utilise comme code
     de sa propre salle. Elle annonce sur un petit canal « villers-salon-CODE » le jeu qu'elle affiche ({t:"jeu", jeu}).
   - Le téléphone écoute ce canal depuis n'importe quelle manette ; quand la télé change de jeu (ou revient au menu),
     il ouvre la manette du nouveau jeu avec le même code, et chaque jeu y retrouve son joueur (pid, personnage gardés).
   Écran     : <script src="../commun/salon.js"></script> puis VillersSalon.ecran("kart") (commun/menu.js le fait pour les jeux)
   Téléphone : <script src="../commun/salon.js" data-manette="kart"></script> (lit le code dans ?r=)
   Signalisation par Supabase Realtime (config.js), ou BroadcastChannel entre onglets si Supabase n'est pas configuré. */
(function () {
  "use strict";
  const script = document.currentScript;
  const racine = new URL("../", script ? script.src : location.href).href;
  const PAGES = { menu: "manette.html", kart: "kart/manette.html", boum: "boum/manette.html", atelier: "atelier/joueur.html" };
  const ECRANS = { menu: "", kart: "kart/", boum: "boum/", atelier: "atelier/" };
  const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ";

  function canal(code, onMsg, onPret) {
    const C = window.CONFIG || {}, nom = "villers-salon-" + code;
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
    if (!/^[A-Z]{4}$/.test(c || "")) { c = Array.from({ length: 4 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join(""); try { sessionStorage.setItem("villers_salle", c); } catch (e) { /* */ } }
    return c;
  }

  // ---- écran (télé) : annonce le jeu affiché ----
  function ecran(jeu) {
    const c = code(), id = Math.random().toString(36).slice(2, 8);
    const annonce = () => ch.send({ t: "jeu", jeu, ecran: id });
    const ch = canal(c, (m) => { if (m && m.t === "ou") annonce(); }, annonce);
    setInterval(annonce, 4000);
    return { code: c, urlManette: racine + PAGES.menu + "?r=" + c };
  }

  // ---- téléphone : suit la télé ----
  function manette(jeu, c) {
    if (!/^[A-Z]{4}$/.test(c || "")) return null;
    let parti = false;
    const signal = (detail) => document.dispatchEvent(new CustomEvent("villers-salon", { detail })); // pour la page « salon » du téléphone
    const ch = canal(c, (m) => {
      if (m && m.t === "jeu") signal({ etat: "jeu", jeu: m.jeu });
      if (!m || m.t !== "jeu" || parti || m.jeu === jeu || !(m.jeu in PAGES)) return;
      parti = true; // la télé a changé de jeu : on ouvre la bonne manette, avec le même code
      location.href = racine + PAGES[m.jeu] + "?r=" + c;
    }, () => { signal({ etat: "pret" }); ch.send({ t: "ou" }); });
    // retour de veille : on redemande où en est la télé
    document.addEventListener("visibilitychange", () => { if (!document.hidden) ch.send({ t: "ou" }); });
    return { code: c };
  }

  window.VillersSalon = { code, ecran, manette, PAGES, ECRANS };
  const jeuManette = script && script.dataset.manette;
  if (jeuManette) {
    const r = (new URLSearchParams(location.search).get("r") || "").toUpperCase();
    const go = () => manette(jeuManette, r);
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
  }
})();
