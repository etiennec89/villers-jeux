/* Le lecteur officiel de YouTube (IFrame Player API), et rien d'autre : pas de compte, pas de clé, aucun téléchargement.
   Il n'existe que dans la fenêtre « Régie », entièrement visible, avec ses propres boutons ; le son et l'image ne sont jamais séparés.
   Les tests posent un faux window.YT avant la page (tests/faux-youtube.js) : tout ce qui suit est alors exercé tel quel.

   const l = await creerLecteur(element, { surEtat(e), surPosition(t) })     e : "joue" | "attend" | "pause" | "erreur" (avec code)
   l.verifier(id) → { ok, nom, chaine, duree } ou { ok: false, code }        l.playlist(id) → [identifiants]
   l.charger(id, depart, volume)   l.jouer({ debut, duree })   l.pause()   l.volume(0..100)   l.temps() */
import { creerVeille } from "./youtube.js";
const API = "https://www.youtube.com/iframe_api";
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export function chargerApi(delai = 12000) {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  return new Promise((ok, ko) => {
    const s = document.createElement("script"), t = setTimeout(() => { s.remove(); ko(new Error("YouTube ne répond pas")); }, delai), avant = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { clearTimeout(t); if (avant) avant(); ok(window.YT); }; s.src = API; s.onerror = () => { clearTimeout(t); s.remove(); ko(new Error("YouTube est injoignable")); }; document.head.append(s);
  });
}

export async function creerLecteur(zone, sur = {}) {
  const YT = await chargerApi(), cadre = document.createElement("div"); zone.replaceChildren(cadre);
  let etat = -1, erreur = null, charge = null, mode = "repos", dit = null, essai = null, extrait = null, silence = 0; const veille = creerVeille();
  const dire = (e, code) => { if (dit === e && e !== "erreur") return; dit = e; if (sur.surEtat) sur.surEtat(e, code); };
  const p = await new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error("Le lecteur YouTube ne s'ouvre pas")), 15000);
    const x = new YT.Player(cadre, { width: "100%", height: "100%", playerVars: { playsinline: 1, rel: 0, controls: 1, origin: location.origin }, events: {
      onReady: () => { clearTimeout(t); ok(x); }, onStateChange: (e) => { etat = e.data; if (etat === 0 && mode === "musique") { p.seekTo(charge.depart, true); p.playVideo(); } }, // morceau plus court que la manche : il recommence
      onError: (e) => { erreur = e.data; if (mode === "musique") { mode = "repos"; dire("erreur", e.data); } } } });
  });
  const temps = () => { try { return p.getCurrentTime() || 0; } catch (e) { return 0; } };

  setInterval(() => { // le vrai début, les coupures et la fin des extraits
    if (mode !== "musique") return; const t = temps(), v = veille.voir(etat, t, charge.vise);
    if (sur.surPosition) sur.surPosition(t);
    if (v === "joue") { silence = 0; if (extrait && extrait.t0 == null) extrait.t0 = t; dire("joue"); if (extrait && extrait.duree && t - extrait.t0 >= extrait.duree - 0.06) { L.pause(); } }
    else { if (dit === "joue") dire("attend"); silence++; if (silence % 8 === 0 && (etat === -1 || etat === 5)) p.playVideo(); // une demande faite pendant la mise en place est ignorée : on la répète (sans effet pendant une publicité)
      if (silence > 40 * 14) { mode = "repos"; dire("erreur", "delai"); } } // 40 s sans musique : deux publicités de 15 s passent, pas une vraie panne
  }, 70);

  const L = {
    temps, get mode() { return mode; }, volume: (v) => p.setVolume(Math.max(0, Math.min(100, v))),
    /* lit deux secondes sans le son, pour savoir si la vidéo existe, si elle est lisible ici, et comment elle s'appelle */
    async verifier(id, max = 14000) {
      L.pause(); mode = "essai"; const moi = (essai = {}); erreur = null; etat = -1; p.mute(); p.loadVideoById({ videoId: id, startSeconds: 0 });
      const fiche = () => { let d = {}; try { d = p.getVideoData() || {}; } catch (e) { /* */ } return d.video_id && d.video_id !== id ? {} : { nom: d.title || "", chaine: d.author || "", duree: Math.round(p.getDuration() || 0) }; };
      for (let t = 0; t < max && essai === moi; t += 100) {
        await attendre(100); if (erreur != null) return { ok: false, code: erreur, ...fiche() };
        const f = fiche(); if (etat === 1 && f.nom && f.duree > 0 && temps() > 0.05) { p.pauseVideo(); mode = "repos"; return { ok: true, ...f }; }
      }
      if (essai !== moi) return null; p.pauseVideo(); mode = "repos"; const f = fiche(); return f.nom ? { ok: true, doute: true, ...f } : { ok: false, code: "delai" }; // une publicité trop longue n'est pas une panne
    },
    async playlist(id, max = 12000) {
      L.pause(); mode = "essai"; essai = {}; erreur = null; etat = -1; p.mute(); p.cuePlaylist({ listType: "playlist", list: id, index: 0 });
      for (let t = 0; t < max; t += 150) { await attendre(150); const l = p.getPlaylist && p.getPlaylist(); if (l && l.length && etat !== -1) { mode = "repos"; return [...l]; } if (erreur != null) break; } mode = "repos"; return [];
    },
    charger(id, depart, volume) { essai = null; mode = "repos"; dit = null; erreur = null; charge = { id, depart, vise: depart }; p.unMute(); L.volume(volume); p.cueVideoById({ videoId: id, startSeconds: depart }); etat = -1; },
    /* debut = true : depuis le départ du morceau, sinon on reprend où l'on s'était arrêté ; duree (s) = longueur de l'extrait */
    jouer({ debut = true, duree = null } = {}) {
      if (!charge) return; p.unMute(); extrait = duree ? { duree, t0: null } : null; dit = null; silence = 0; veille.raz();
      if (debut) { charge.vise = charge.depart; if (etat === 2 || etat === 1 || etat === 0) p.seekTo(charge.depart, true); } else charge.vise = Math.max(0, temps() - 0.5);
      mode = "musique"; p.playVideo();
    },
    pause() { if (mode === "musique") { mode = "repos"; try { p.pauseVideo(); } catch (e) { /* */ } dire("pause"); } }
  };
  return L;
}
