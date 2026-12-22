/* Faux lecteur YouTube pour les tests : même interface que window.YT de l'API officielle, sans réseau, sans son ni image.
   Les morceaux sont inventés. Comportements : publicité (la position n'avance pas), interdiction, suppression, coupure en pleine écoute. */
(function () {
  const F = { fauxmaree01: ["Les Bulots - La Marée (Clip officiel)", "LesBulotsVEVO", 180], fauxphare02: ["Tante Huguette - Le Phare [Official Video]", "Tante Huguette", 200], fauxcrepe03: ["Les Crêpes Volantes - Au Sucre", "Crêpes", 150], fauxvelo_04: ["Bicyclette Club – Sans les Mains (Lyrics)", "Bicyclette Club - Topic", 210],
    fauxpub__05: ["Le Grand Bain - Trois Vagues", "Le Grand Bain", 190, { pub: 3 }], fauxcoupe06: ["Mouette & Cie - Vent Debout", "Mouette", 170, { coupe: 3 }], fauxbloque7: ["Interdit - Ailleurs", "X", 100, { erreur: 150 }], fauxperdue8: ["", "", 0, { erreur: 100 }], fauxsable09: ["Château de Sable", "Les Pelles - Topic", 160], fauxparasol: ["Parasol - Midi Pile", "Parasol", 175] };
  const PLAYLISTS = { PLfauxplage001: ["fauxsable09", "fauxparasol"] };
  class Player {
    constructor(cible, o) {
      this.o = o; this.e = document.createElement("div"); this.e.style.cssText = "width:100%;height:100%;display:grid;place-items:center;color:#fff;background:#222;font:700 22px sans-serif;text-align:center"; cible.replaceWith(this.e);
      this.s = -1; this.t = 0; this.v = null; this.vol = 100; this.muet = false; this.joue = false; this.pub = 0; this.coupe = null; this.journal = []; window.FAUX = this; const pas = 0.05; setInterval(() => this.battre(pas), 50); setTimeout(() => o.events.onReady({ target: this }), 120);
    }
    etat(s) { if (s === this.s) return; this.s = s; this.e.textContent = (this.v ? F[this.v] && F[this.v][0] : "") + " · " + s; this.o.events.onStateChange({ data: s, target: this }); }
    battre(d) {
      if (!this.joue || !this.v) return; if (this.attente > 0) { this.attente -= d; if (this.attente <= 0 && F[this.v][3] && F[this.v][3].erreur) { this.joue = false; this.o.events.onError({ data: F[this.v][3].erreur }); } return; }
      if (this.pub > 0) { this.pub -= d; this.etat(1); return; } const x = (F[this.v][3] || {}).coupe; if (x && this.coupe == null && !this.muet && this.t - this.depart > x) this.coupe = 1.5; if (this.coupe > 0) { this.coupe -= d; this.etat(3); return; }
      this.etat(1); this.t += d; if (this.t >= F[this.v][2]) this.etat(0);
    }
    poser(id, t) { if (typeof id === "object") { t = id.startSeconds; id = id.videoId; } this.v = id; this.t = this.depart = t || 0; this.pub = (F[id] && F[id][3] && F[id][3].pub) || 0; this.coupe = null; this.attente = 0.15; if (!F[id]) F[id] = ["Inconnue", "", 0, { erreur: 100 }]; this.journal.push([id, t]); }
    loadVideoById(id, t) { this.poser(id, t); this.s = -1; this.joue = true; } cueVideoById(id, t) { this.poser(id, t); this.joue = false; this.s = -1; setTimeout(() => { if (!this.joue) this.etat(5); }, 60); }
    cuePlaylist(o) { this.pl = PLAYLISTS[o.list] || null; if (!this.pl) return setTimeout(() => this.o.events.onError({ data: 2 }), 100); setTimeout(() => this.etat(5), 100); } getPlaylist() { return this.pl; }
    playVideo() { if (this.s === -1 && !this.joue) return; this.joue = true; } pauseVideo() { this.joue = false; if (this.s === 1 || this.s === 3) this.etat(2); } stopVideo() { this.joue = false; this.etat(5); } seekTo(t) { this.t = t; }
    getCurrentTime() { return this.t; } getDuration() { return this.v ? F[this.v][2] : 0; } getVideoData() { return this.v ? { video_id: this.v, title: F[this.v][0], author: F[this.v][1] } : {}; } getPlayerState() { return this.s; }
    setVolume(v) { this.vol = v; } getVolume() { return this.vol; } mute() { this.muet = true; } unMute() { this.muet = false; } isMuted() { return this.muet; }
  }
  window.YT = { Player, PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
})();
