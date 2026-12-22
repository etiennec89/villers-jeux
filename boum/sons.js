/* Villers Boum ! — sons et musique de la partie.
   Tout est synthétisé en Web Audio (aucun fichier audio, aucune dépendance). Ce module :
     - réagit aux événements de la simulation : sons.evenements(evts, { W, etat }) à chaque pas de simulation ;
     - ne lit l'état que pour la mèche, la mort subite et le dernier survivant ; il ne l'écrit jamais ;
     - réutilise le contexte audio et la musique de window.Sound (kart/music.js : thèmes plage, falaises, haras, port, menu…).
   Fonctionnement :
     - un seul bus « sons » (volume maître réglable) branché sur le maître de window.Sound ;
     - un StereoPanner par son, selon la position x de l'événement dans l'arène ;
     - une seule boucle de mèche partagée par toutes les bombes (grésillement + sifflement qui montent) ;
     - limitation : dédoublonnage (< 30 ms), plafond par type, nombre maximal de voix, priorité aux morts et aux explosions ;
     - réaction en chaîne : chaque explosion à moins de 150 ms de la précédente monte d'un cran ;
     - musique adaptative : le tempo grimpe jusqu'à ×1,25 pendant la mort subite ;
     - déverrouillage au premier geste, avec une invite « cliquez pour le son » si la télé n'a reçu aucun clic. */
import { R } from "./regles.js";

const MAX_VOIX = 24;          // voix simultanées avant de refuser les sons secondaires
const RESERVE = 12;           // voix supplémentaires réservées aux sons prioritaires (morts, explosions)
const DOUBLON = 0.03;         // un même son (même côté de l'arène) à moins de 30 ms est ignoré
const FENETRE = 0.1;          // fenêtre du plafond par type
const CHAINE_MAX_MS = 150;    // deux explosions plus proches que ça font partie de la même chaîne
const DEMI_TONS_CHAINE = 1.5; // montée de hauteur par maillon
const MAILLONS_MAX = 8;       // au-delà, la hauteur ne monte plus (une octave)
const RAMPE_MORT_SUBITE = 22; // secondes pour aller de ×1 à ×1,25
const TEMPO_MAX = 1.25;
const NIVEAU_SONS = 0.7;      // gain de base du bus de sons (avant le volume maître)
const THEMES_MANCHE = ["plage", "falaises", "haras", "port"];

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const alea = (a, b) => a + Math.random() * (b - a);

export function creerSons(opts = {}) {
  const horloge = opts.horloge || (() => performance.now() / 1000);
  const trouverSound = () => opts.Sound || (typeof window !== "undefined" ? window.Sound : null);
  const doc = opts.document !== undefined ? opts.document : (typeof document !== "undefined" ? document : null);

  /* compteurs d'instrumentation (lisibles depuis la console ou les tests) */
  const cpt = { joues: {}, ignores: {}, raisons: {}, evts: {}, inconnus: {}, chaineMax: 0, voixMax: 0, bips: 0, meche: { nb: 0, mini: 0, spark: 0, sifflement: 0, freq: 0 }, tempo: 1, musique: null };
  const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

  let ctx = null, bus = null, maitre = null, bruitBuf = null, etincellesBuf = null, meche = null;
  let largeur = 0, volume = lireVolume(), muet = false;
  let musiqueVoulue = null, tempoCible = 1, tempoT = 0, mortSubiteT0 = null;
  let chaine = 0, derniereExplosion = -9, dernierSurvivantFait = false, indexCompte = 0, afficheeT = 0, majMecheT = 0, verifT = 0;
  const voix = [];                 // instants de fin des voix en cours (temps du contexte audio)
  const dernier = new Map();       // clé de dédoublonnage → dernière heure
  const dernierParNom = {};        // nom → dernière heure (pour les cadences minimales)
  const fenetres = {};             // nom → heures récentes (plafond par type)
  const bipsBombe = new Map();     // id de bombe → dernier seuil de bip franchi
  let invite = null, inviteVisible = false, messageT = 0, mecheOn = false;

  /* ================= volume ================= */
  function stockage() { return typeof window !== "undefined" && window.localStorage ? window.localStorage : { getItem: () => null, setItem() {} }; }
  function lireVolume() { try { const v = parseFloat(stockage().getItem("vb_vol")); if (!isNaN(v)) return borne(v, 0, 1); } catch (e) { /* */ } return 0.7; }
  function appliquerVolume() {
    if (bus) bus.gain.value = muet ? 0 : volume * NIVEAU_SONS / 0.7;
    const So = trouverSound();
    try { if (So && So.musicVol && So._A && So._A().mus) So.musicVol(muet ? 0 : 0.19 * volume / 0.7); } catch (e) { /* */ }
  }

  /* ================= contexte audio ================= */
  function preparer() {
    if (ctx) return true;
    const So = trouverSound(); if (!So) return false;
    try { So.init(); } catch (e) { /* */ }
    const A = So._A && So._A(); if (!A || !A.ctx) return false;
    ctx = A.ctx; maitre = A.master;
    bus = ctx.createGain(); bus.connect(maitre || ctx.destination);
    bruitBuf = fabriquerBruit(ctx, 1);
    etincellesBuf = fabriquerEtincelles(ctx, 2);
    try { ctx.onstatechange = verifierAudio; } catch (e) { /* */ }
    appliquerVolume();
    return true;
  }
  const pret = () => !!ctx && ctx.state === "running";

  function fabriquerBruit(c, dur) {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  /* crépitement d'étincelles : de petits claquements irréguliers et un léger souffle */
  function fabriquerEtincelles(c, dur) {
    const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0), n = d.length, queue = Math.floor(c.sampleRate * 0.0012);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
    for (let i = 0; i < n; i++) {
      if (Math.random() < 70 / c.sampleRate * 1.0) {
        const a = alea(0.4, 1);
        for (let k = 0; k < queue && i + k < n; k++) d[i + k] += (Math.random() * 2 - 1) * a * (1 - k / queue);
      }
    }
    return b;
  }

  /* ================= déverrouillage et invite ================= */
  function debloquer() {
    preparer();
    if (ctx && ctx.state !== "running") { try { const p = ctx.resume(); if (p && p.then) p.then(verifierAudio, () => {}); } catch (e) { /* */ } }
    verifierAudio();
  }
  const EVENEMENTS_GESTE = ["pointerdown", "keydown", "touchend", "click"];
  function ecouterGestes() {
    if (typeof addEventListener === "undefined") return;
    const f = () => { debloquer(); if (pret()) EVENEMENTS_GESTE.forEach((n) => removeEventListener(n, f, true)); };
    EVENEMENTS_GESTE.forEach((n) => addEventListener(n, f, true));
  }
  function creerInvite() {
    if (invite || !doc || !doc.body) return;
    invite = doc.createElement("div");
    invite.setAttribute("style", "position:fixed;left:12px;bottom:8px;padding:5px 14px;border-radius:14px;background:rgba(0,0,0,.5);color:#fff;font:600 15px system-ui,sans-serif;opacity:.8;pointer-events:none;z-index:60;transition:opacity .3s");
    invite.hidden = true; doc.body.append(invite);
  }
  /* affiche l'invite si le son est bloqué, la cache sinon */
  function verifierAudio() {
    const bloque = !pret();
    if (bloque) { inviteVisible = true; creerInvite(); if (invite && !messageT) { invite.textContent = "♪ Cliquez pour activer le son"; invite.hidden = false; } }
    else if (inviteVisible) { inviteVisible = false; if (invite && !messageT) invite.hidden = true; }
  }
  function message(txt, dureeMs) {
    creerInvite(); if (!invite) return;
    invite.textContent = txt; invite.hidden = false; const id = ++messageT;
    setTimeout(() => { if (messageT === id) { messageT = 0; if (inviteVisible) { invite.textContent = "♪ Cliquez pour activer le son"; } else invite.hidden = true; } }, dureeMs);
  }
  function ecouterClavier() {
    if (typeof addEventListener === "undefined") return;
    addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "m" || e.key === "M") { muet = !muet; appliquerVolume(); message(muet ? "Son coupé (M)" : "Son rétabli", 1400); }
      else if (e.key === "+" || e.key === "-") { regler(volume + (e.key === "+" ? 0.1 : -0.1)); message("Volume " + Math.round(volume * 100) + " %", 1400); }
    });
  }
  function regler(v) { volume = borne(Math.round(v * 100) / 100, 0, 1); try { stockage().setItem("vb_vol", volume); } catch (e) { /* */ } appliquerVolume(); }

  /* ================= briques de synthèse ================= */
  function osc(t, type, f0, f1, dur, vol, dest, att) {
    const o = ctx.createOscillator(), g = ctx.createGain(), a = att || 0.005;
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
  }
  function bruit(t, dur, vol, type, f0, f1, q, dest, att) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = att || 0.003;
    s.buffer = bruitBuf; s.loop = true; f.type = type; f.Q.value = q || 0.7;
    f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
  }
  /* voix « cartoon » : une dent de scie filtrée par deux formants, avec vibrato */
  function voixCartoon(t, dest, pts, dur, vol, formants, vibHz, vibProf) {
    const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(pts[0][1], t);
    pts.slice(1).forEach(([dt, f]) => o.frequency.exponentialRampToValueAtTime(f, t + dt));
    l.frequency.value = vibHz; lg.gain.value = vibProf; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    formants.forEach(([fq, q, niv]) => { const bp = ctx.createBiquadFilter(), gg = ctx.createGain(); bp.type = "bandpass"; bp.frequency.value = fq; bp.Q.value = q; gg.gain.value = niv; o.connect(bp); bp.connect(gg); gg.connect(g); });
    g.connect(dest); o.start(t); l.start(t); o.stop(t + dur + 0.03); l.stop(t + dur + 0.03);
  }

  /* ================= catalogue des sons =================
     prio : 4 = morts et jingles de manche (toujours joués), 3 = explosions, 2 = événements importants, 1 = ambiance (sacrifiée en premier)
     cap : nombre maximal de lectures par fenêtre de 100 ms ; intervalle : cadence minimale entre deux lectures (s)
     make(t, d, e, m) : t = instant de début, d = destination (panoramique), e = événement, m = multiplicateur de hauteur */
  const SONS = {
    /* --- bombes --- */
    pose: { prio: 2, dur: 0.3, cap: 4, make(t, d) {
      osc(t, "sine", 200, 52, 0.17, 0.9, d); osc(t, "triangle", 100, 46, 0.22, 0.45, d);
      bruit(t, 0.05, 0.35, "lowpass", 1000, 200, 0.7, d);
    } },
    bip: { prio: 1, dur: 0.1, cap: 2, intervalle: 0.12, make(t, d, e) {
      const f = 880 * Math.pow(2, (e.rang || 1) * 0.12); osc(t, "square", f, f, 0.06, 0.09, d); osc(t, "sine", f * 2, f * 2, 0.04, 0.05, d);
    } },
    boom: { prio: 3, dur: 1.2, cap: 6, make(t, d, e, m) {
      const n = e.cases ? e.cases.length : 5, longueur = 0.75 + Math.min(0.35, n * 0.015);
      osc(t, "sine", 150 * m, 34 * m, 0.55, 0.9, d); osc(t, "sawtooth", 95 * m, 30 * m, 0.45, 0.22, d);
      bruit(t, longueur, 0.8, "lowpass", 2600 * m, 150 * m, 0.5, d);
      bruit(t, 0.12, 0.45, "highpass", 3500, 1400, 0.7, d);
    } },
    bloc: { prio: 2, dur: 0.35, cap: 3, make(t, d) {
      bruit(t, 0.16, 0.45, "bandpass", alea(900, 1300), 500, 1.2, d);
      for (let i = 0; i < 3; i++) osc(t + 0.02 + i * alea(0.025, 0.045), "square", alea(180, 420), 90, 0.05, 0.08, d);
      osc(t, "triangle", 220, 110, 0.1, 0.25, d);
    } },
    revele: { prio: 2, dur: 0.4, cap: 3, make(t, d) {
      osc(t + 0.05, "sine", 1568, 1568, 0.16, 0.14, d); osc(t + 0.11, "sine", 2349, 2349, 0.2, 0.1, d);
      bruit(t + 0.05, 0.12, 0.1, "highpass", 6000, 6000, 0.7, d);
    } },
    brule: { prio: 2, dur: 0.5, cap: 3, make(t, d) {
      bruit(t, 0.38, 0.4, "bandpass", 3200, 500, 1.4, d); osc(t, "sawtooth", 440, 110, 0.3, 0.09, d);
    } },
    lache: { prio: 1, dur: 0.25, cap: 3, make(t, d) { osc(t, "sine", 520, 240, 0.12, 0.2, d); osc(t + 0.09, "sine", 380, 200, 0.1, 0.12, d); } },
    /* --- ramassages : un son par sorte --- */
    portee: { prio: 2, dur: 0.5, cap: 4, make(t, d) {
      [523, 659, 784, 1047, 1319].forEach((f, i) => osc(t + i * 0.045, "square", f, f, 0.1, 0.1, d));
      bruit(t, 0.25, 0.14, "bandpass", 1500, 4500, 1.2, d);
    } },
    bombe: { prio: 2, dur: 0.4, cap: 4, make(t, d) {
      osc(t, "sine", 330, 330, 0.1, 0.25, d); osc(t + 0.08, "sine", 495, 495, 0.14, 0.25, d); osc(t, "triangle", 110, 70, 0.14, 0.3, d);
    } },
    vitesse: { prio: 2, dur: 0.4, cap: 4, make(t, d) {
      osc(t, "sawtooth", 300, 1700, 0.28, 0.1, d); bruit(t, 0.3, 0.2, "bandpass", 700, 3800, 1, d); osc(t + 0.22, "square", 1900, 1900, 0.08, 0.07, d);
    } },
    pied: { prio: 2, dur: 0.45, cap: 4, make(t, d) {
      osc(t, "sine", 120, 55, 0.12, 0.5, d); osc(t + 0.05, "sine", 260, 620, 0.12, 0.2, d); osc(t + 0.15, "sine", 620, 240, 0.18, 0.2, d);
    } },
    gant: { prio: 2, dur: 0.35, cap: 4, make(t, d) { osc(t, "triangle", 200, 90, 0.1, 0.4, d); bruit(t, 0.2, 0.25, "bandpass", 500, 1800, 1, d); } },
    bouclier: { prio: 2, dur: 0.7, cap: 4, make(t, d) { [784, 988, 1175, 1568].forEach((f, i) => osc(t + i * 0.03, "sine", f, f, 0.5, 0.09, d)); } },
    crane: { prio: 2, dur: 0.6, cap: 4, make(t, d) { osc(t, "sawtooth", 330, 233, 0.22, 0.12, d); osc(t + 0.2, "sawtooth", 233, 165, 0.32, 0.12, d); osc(t, "square", 65, 55, 0.5, 0.15, d); } },
    telecommande: { prio: 2, dur: 0.4, cap: 4, make(t, d) { [1400, 1800, 1400, 2100].forEach((f, i) => osc(t + i * 0.055, "square", f, f, 0.04, 0.07, d)); } },
    /* --- joueurs --- */
    mort: { prio: 4, dur: 0.9, cap: 4, make(t, d) {
      voixCartoon(t, d, [[0, 380], [0.16, 1000], [0.75, 170]], 0.8, 0.22, [[800, 6, 1], [1500, 8, 0.7]], 11, 28);
      bruit(t, 0.2, 0.3, "lowpass", 1800, 300, 0.7, d);
      for (let i = 0; i < 4; i++) osc(t + 0.5 + i * 0.07, "triangle", 900 - i * 120, 900 - i * 120, 0.05, 0.06, d);
    } },
    /* --- manche --- */
    compte: { prio: 4, dur: 0.4, cap: 1, make(t, d, e) {
      const f = [392, 494, 587][borne(e.n || 0, 0, 2)]; osc(t, "square", f, f, 0.26, 0.2, d); osc(t, "sine", f * 2, f * 2, 0.2, 0.12, d);
    } },
    depart: { prio: 4, dur: 1.2, cap: 1, make(t, d) {
      osc(t, "sine", 170, 38, 0.6, 0.9, d); bruit(t, 0.9, 0.7, "lowpass", 3000, 180, 0.5, d); bruit(t, 0.1, 0.4, "highpass", 3500, 1500, 0.7, d);
      [523, 659, 784].forEach((f) => osc(t, "square", f, f, 0.55, 0.08, d)); osc(t, "sawtooth", 1047, 1047, 0.5, 0.05, d);
    } },
    tension: { prio: 4, dur: 1.8, cap: 1, make(t, d) {
      bruit(t, 1.4, 0.38, "bandpass", 300, 4200, 1.3, d, 0.9); osc(t, "sine", 110, 330, 1.4, 0.3, d, 0.9);
      [0, 0.4, 0.75, 1.05, 1.3].forEach((dt, i) => osc(t + dt, "sine", 90, 50, 0.14, 0.5 + 0.1 * i, d));
    } },
    victoire: { prio: 4, dur: 1.8, cap: 1, make(t, d) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { osc(t + i * 0.11, "square", f, f, 0.14, 0.13, d); osc(t + i * 0.11, "triangle", f / 2, f / 2, 0.14, 0.2, d); });
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => { osc(t + 0.5, "square", f, f, 1.0, 0.07, d); osc(t + 0.5, "triangle", f * 1.003, f * 1.003, 1.0, 0.1, d); });
      bruit(t + 0.5, 0.8, 0.2, "highpass", 6000, 3000, 0.7, d);
    } },
    nulle: { prio: 4, dur: 1.5, cap: 1, make(t, d) {
      [[392, 370], [349, 330], [294, 270], [247, 160]].forEach(([a, b], i) => osc(t + i * 0.27, "triangle", a, b, i === 3 ? 0.6 : 0.24, 0.22, d));
    } },
    podium: { prio: 4, dur: 3, cap: 1, make(t, d) {
      for (let i = 0; i < 24; i++) bruit(t + Math.random() * 2, 0.03, alea(0.1, 0.2), "bandpass", 2500, 2500, 0.8, d);
      [523, 587, 659, 784, 880, 1047].forEach((f, i) => osc(t + 0.1 + i * 0.12, "triangle", f, f, 0.2, 0.18, d));
      [392, 523, 659, 784].forEach((f) => { osc(t + 0.9, "triangle", f, f, 1.5, 0.14, d); osc(t + 0.9, "square", f * 1.004, f * 1.004, 1.4, 0.04, d); });
    } },
    ui: { prio: 2, dur: 0.15, cap: 2, make(t, d) { osc(t, "square", 1046, 1046, 0.06, 0.1, d); osc(t + 0.05, "triangle", 1568, 1568, 0.07, 0.08, d); } },
    /* --- événements à venir (mode complet : poussée, mort subite, crabes, lancers) --- */
    pousse: { prio: 1, dur: 0.3, cap: 2, intervalle: 0.12, make(t, d) { bruit(t, 0.22, 0.28, "bandpass", 520, 300, 1.5, d); osc(t, "triangle", 110, 80, 0.2, 0.22, d); } },
    arret: { prio: 1, dur: 0.15, cap: 2, make(t, d) { osc(t, "sine", 280, 190, 0.08, 0.3, d); bruit(t, 0.03, 0.2, "bandpass", 1800, 1800, 2, d); } },
    mortSubite: { prio: 4, dur: 2, cap: 1, make(t, d) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.setValueAtTime(880, t);
      for (let k = 1; k <= 6; k++) o.frequency.linearRampToValueAtTime(k % 2 ? 620 : 880, t + k * 0.28);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.03); g.gain.setValueAtTime(0.14, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      o.connect(g); g.connect(d); o.start(t); o.stop(t + 1.85);
      osc(t, "sine", 55, 40, 1.6, 0.6, d); osc(t, "sine", 160, 40, 0.5, 0.6, d);
    } },
    alerteChute: { prio: 1, dur: 0.4, cap: 1, intervalle: 0.2, make(t, d) { osc(t, "sine", 1500, 520, 0.35, 0.08, d); } },
    chute: { prio: 2, dur: 0.6, cap: 2, make(t, d) { osc(t, "sine", 110, 38, 0.4, 0.8, d); bruit(t, 0.35, 0.55, "lowpass", 700, 100, 0.6, d); } },
    crabe: { prio: 1, dur: 0.3, cap: 2, intervalle: 0.15, make(t, d) {
      for (let i = 0; i < 3; i++) { const f = alea(2200, 2900); bruit(t + i * 0.055, 0.022, 0.4, "bandpass", f, f, 4, d); osc(t + i * 0.055, "square", f * 0.7, f * 0.7, 0.02, 0.04, d); }
    } },
    lancer: { prio: 1, dur: 0.4, cap: 2, make(t, d) { bruit(t, 0.32, 0.3, "bandpass", 350, 1800, 1, d); osc(t, "sine", 300, 700, 0.3, 0.07, d); } },
    atterrissage: { prio: 2, dur: 0.35, cap: 2, make(t, d) { osc(t, "sine", 240, 70, 0.18, 0.5, d); bruit(t, 0.15, 0.3, "lowpass", 900, 200, 0.7, d); } },
    /* --- lieux --- */
    ventAnnonce: { prio: 2, dur: 1.2, cap: 1, make(t, d) { bruit(t, 1.1, 0.16, "bandpass", 420, 900, 2.5, d, 0.5); [660, 880].forEach((f, i) => osc(t + i * 0.13, "triangle", f, f, 0.12, 0.09, d)); } },
    rafale: { prio: 2, dur: 1.1, cap: 1, make(t, d) { bruit(t, 0.95, 0.42, "bandpass", 500, 2300, 1.1, d, 0.22); } },
    alerteEboulis: { prio: 2, dur: 0.7, cap: 1, intervalle: 0.6, make(t, d) { for (let i = 0; i < 5; i++) osc(t + i * alea(0.06, 0.11), "triangle", alea(260, 520), 160, 0.06, 0.12, d); bruit(t, 0.6, 0.18, "lowpass", 260, 140, 0.8, d, 0.2); } },
    eboulis: { prio: 2, dur: 0.6, cap: 2, make(t, d) { osc(t, "sine", 95, 40, 0.35, 0.6, d); bruit(t, 0.4, 0.4, "lowpass", 900, 160, 0.7, d); } },
    teleporte: { prio: 2, dur: 0.5, cap: 3, make(t, d) { osc(t, "sine", 420, 1500, 0.2, 0.18, d); osc(t + 0.14, "sine", 1500, 620, 0.24, 0.14, d); } },
    clocheAnnonce: { prio: 1, dur: 0.6, cap: 1, make(t, d) { osc(t, "sine", 587, 587, 0.5, 0.07, d); } },
    cloche: { prio: 2, dur: 2.4, cap: 1, make(t, d) { for (const dt of [0, 0.55]) [[294, 0.3], [588, 0.16], [706, 0.13], [882, 0.08], [1176, 0.05]].forEach(([f, v]) => osc(t + dt, "sine", f, f, 1.7, v, d)); } },
    dragee: { prio: 1, dur: 0.3, cap: 3, make(t, d) { const f = alea(1200, 1700); osc(t, "sine", f, f, 0.14, 0.1, d); osc(t + 0.05, "sine", f * 1.5, f * 1.5, 0.14, 0.06, d); } },
    /* --- bouclier et couronne --- */
    bouclierCasse: { prio: 3, dur: 0.5, cap: 3, make(t, d) { [2093, 1568, 1175].forEach((f, i) => osc(t + i * 0.04, "triangle", f, f * 0.7, 0.25, 0.1, d)); bruit(t, 0.2, 0.18, "highpass", 3000, 1500, 0.8, d); } },
    couronne: { prio: 3, dur: 0.9, cap: 1, make(t, d) { [523, 659, 784, 1047].forEach((f, i) => osc(t + i * 0.07, "triangle", f, f, i === 3 ? 0.5 : 0.12, 0.17, d)); osc(t + 0.21, "square", 1047, 1047, 0.4, 0.04, d); } },
    couronneTombe: { prio: 2, dur: 0.6, cap: 1, make(t, d) { [1319, 988, 1175, 880].forEach((f, i) => osc(t + i * 0.08, "sine", f, f, 0.12, 0.13, d)); } },
    retour: { prio: 1, dur: 0.4, cap: 2, make(t, d) { osc(t, "sine", 330, 880, 0.25, 0.16, d); } }
  };

  /* ================= lecture avec limitation ================= */
  function purgerVoix() { const t = ctx.currentTime; for (let i = voix.length - 1; i >= 0; i--) if (voix[i] <= t) voix.splice(i, 1); }
  function panoramique(x) { return largeur > 0 && typeof x === "number" ? borne(((x + 0.5) / largeur) * 2 - 1, -1, 1) * 0.85 : 0; }

  /* joue un son du catalogue ; renvoie true s'il a été lancé. opt : { x, cle, m } */
  function jouer(nom, e = {}, opt = {}) {
    const def = SONS[nom]; if (!def) return false;
    if (!preparer() || !pret()) { inc(cpt.ignores, nom); inc(cpt.raisons, "audio"); return false; }
    const h = horloge(), pan = panoramique(opt.x);
    const refuser = (raison) => { inc(cpt.ignores, nom); inc(cpt.raisons, raison); return false; };
    const cle = nom + "|" + (opt.cle != null ? opt.cle : Math.round(pan * 2));
    if (h - (dernier.get(cle) ?? -9) < DOUBLON) return refuser("doublon");
    if (def.intervalle && h - (dernierParNom[nom] ?? -9) < def.intervalle) return refuser("cadence");
    const w = fenetres[nom] || (fenetres[nom] = []);
    while (w.length && h - w[0] > FENETRE) w.shift();
    if (w.length >= def.cap) return refuser("plafond");
    purgerVoix();
    if (voix.length >= MAX_VOIX + (def.prio >= 4 ? 2 * RESERVE : def.prio >= 3 ? RESERVE : 0)) return refuser("voix");
    if (def.prio <= 1 && voix.length >= MAX_VOIX * 0.6) return refuser("voix");
    dernier.set(cle, h); dernierParNom[nom] = h; w.push(h);
    if (dernier.size > 200) for (const [k, v] of dernier) if (h - v > 1) dernier.delete(k);
    const t = ctx.currentTime + 0.005;
    let dest = bus;
    if (pan !== 0 && ctx.createStereoPanner) { dest = ctx.createStereoPanner(); dest.pan.value = pan; dest.connect(bus); }
    try { def.make(t, dest, e, opt.m || 1); } catch (err) { return refuser("erreur"); }
    voix.push(ctx.currentTime + def.dur); if (voix.length > cpt.voixMax) cpt.voixMax = voix.length;
    inc(cpt.joues, nom);
    return true;
  }

  /* ================= mèche partagée ================= */
  function creerMeche() {
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), gs = ctx.createGain();
    s.buffer = etincellesBuf; s.loop = true; hp.type = "highpass"; hp.frequency.value = 1800; gs.gain.value = 0;
    const sif = ctx.createOscillator(), gf = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    sif.type = "triangle"; sif.frequency.value = 600; gf.gain.value = 0; lfo.frequency.value = 7; lg.gain.value = 18; lfo.connect(lg); lg.connect(sif.frequency);
    let sortie = bus, pan = null;
    if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); pan.connect(bus); sortie = pan; }
    s.connect(hp); hp.connect(gs); gs.connect(sortie); sif.connect(gf); gf.connect(sortie);
    s.start(); sif.start(); lfo.start();
    return { s, gs, sif, gf, pan };
  }
  /* appelé à chaque pas : règle l'intensité de la mèche et déclenche les bips de fin de mèche */
  function majMeche(etat) {
    if (!preparer() || !pret()) return;
    const h = horloge(), bombes = etat && etat.phase === "jeu" ? etat.bombes : null, nb = bombes ? bombes.length : 0;
    // bips : à chaque seuil franchi par une mèche (la cadence et le plafond limitent le total)
    if (nb) {
      const seuils = [0.9, 0.6, 0.4, 0.25, 0.12], vus = new Set();
      for (const b of bombes) {
        vus.add(b.id);
        let rang = 0; for (const s of seuils) if (b.meche <= s) rang++;
        if (rang > (bipsBombe.get(b.id) || 0)) { bipsBombe.set(b.id, rang); if (jouer("bip", { rang }, { x: b.x, cle: "bip" })) cpt.bips++; }
      }
      if (bipsBombe.size > nb) for (const id of bipsBombe.keys()) if (!vus.has(id)) bipsBombe.delete(id);
    } else if (bipsBombe.size) bipsBombe.clear();
    if (h - majMecheT < 0.05) return; majMecheT = h;
    if (!meche) { if (!preparer()) return; meche = creerMeche(); }
    let spark = 0, sifflement = 0, freq = 600, mini = R.MECHE, px = null;
    if (nb) {
      for (const b of bombes) if (b.meche < mini) { mini = b.meche; px = b.x; }
      const prox = 1 - borne(mini / R.MECHE, 0, 1), dens = borne(nb / 10, 0, 1);
      spark = 0.05 + 0.2 * dens + 0.2 * prox; sifflement = 0.008 + 0.045 * prox * (0.5 + 0.5 * dens); freq = 500 + 1900 * prox;
    }
    const t = ctx.currentTime;
    meche.gs.gain.setTargetAtTime(spark, t, 0.06); meche.gf.gain.setTargetAtTime(sifflement, t, 0.06);
    meche.sif.frequency.setTargetAtTime(freq, t, 0.08); meche.s.playbackRate.setTargetAtTime(0.9 + (nb ? 1.2 * (1 - borne(mini / R.MECHE, 0, 1)) : 0), t, 0.1);
    if (meche.pan && px != null) meche.pan.pan.setTargetAtTime(panoramique(px), t, 0.1);
    mecheOn = nb > 0;
    cpt.meche = { nb, mini: nb ? +mini.toFixed(2) : 0, spark: +spark.toFixed(3), sifflement: +sifflement.toFixed(3), freq: Math.round(freq) };
  }
  function couperMeche() {
    if (!meche || !ctx || !mecheOn) return; mecheOn = false; const t = ctx.currentTime;
    meche.gs.gain.setTargetAtTime(0, t, 0.05); meche.gf.gain.setTargetAtTime(0, t, 0.05); bipsBombe.clear();
  }

  /* ================= musique ================= */
  function fixerTempo(m) {
    const So = trouverSound(); if (!So) return;
    cpt.tempo = +m.toFixed(3);
    try { const A = So._A && So._A(); if (A) A.tempoMul = m; if (So._orch && So.fast) So.fast(m > 1); } catch (e) { /* */ }
  }
  function lancerMusique(nom) {
    musiqueVoulue = nom; cpt.musique = nom; mortSubiteT0 = null;
    const So = trouverSound(); if (!So) return;
    try { So.init(); So.play(nom); } catch (e) { /* */ }
    preparer(); appliquerVolume(); fixerTempo(1); verifierAudio();
  }
  function majTempo(h) {
    if (mortSubiteT0 == null || h - tempoT < 0.25) return;
    tempoT = h; fixerTempo(1 + (TEMPO_MAX - 1) * borne((h - mortSubiteT0) / RAMPE_MORT_SUBITE, 0, 1));
  }

  /* ================= événements de la simulation ================= */
  function position(e, etat) {
    if (typeof e.x === "number") return e.x;
    const j = etat && etat.joueurs && e.qui != null ? etat.joueurs[e.qui] : null;
    return j ? j.x : null;
  }
  function evenements(evts, contexte) {
    const etat = contexte && contexte.etat ? contexte.etat : null;
    largeur = (contexte && contexte.W) || (etat && etat.W) || largeur;
    const h = horloge();
    let morts = 0;
    if (evts) for (const e of evts) {
      inc(cpt.evts, e.type);
      const x = position(e, etat);
      switch (e.type) {
        case "partez": jouer("depart"); break;
        case "pose": jouer("pose", e, { x }); break;
        case "explosion": {
          chaine = h - derniereExplosion < CHAINE_MAX_MS / 1000 ? chaine + 1 : 0; derniereExplosion = h;
          if (chaine > cpt.chaineMax) cpt.chaineMax = chaine;
          jouer("boom", e, { x, m: Math.pow(2, Math.min(chaine, MAILLONS_MAX) * DEMI_TONS_CHAINE / 12) });
          break;
        }
        case "bloc": jouer("bloc", e, { x }); if (e.sorte >= 0) jouer("revele", e, { x }); break;
        case "bonus": jouer(SONS[bonusNom(e.sorte)] ? bonusNom(e.sorte) : "portee", e, { x, cle: "b" + e.qui }); break;
        case "bonusDetruit": jouer("brule", e, { x }); break;
        case "bonusLache": jouer("lache", e, { x }); break;
        case "mort": morts++; jouer("mort", e, { x, cle: "m" + e.qui }); break;
        case "pousse": case "arret": case "alerteChute": case "chute": case "crabe": case "lancer": case "atterrissage":
          jouer(e.type, e, { x }); break;
        case "alerteEboulis": case "eboulis": case "teleporte": case "dragee": case "retour": jouer(e.type, e, { x }); break;
        case "ventAnnonce": case "rafale": case "clocheAnnonce": case "cloche": case "couronne": case "couronneTombe": jouer(e.type, e); break;
        case "bouclier": jouer("bouclierCasse", e, { x }); break;
        case "arrivee": case "porteFermee": break;
        case "mortSubite":
          jouer("mortSubite", e, { x: null });
          mortSubiteT0 = h; tempoT = 0;
          lancerBascule();
          break;
        case "fin":
          mortSubiteT0 = null; fixerTempo(1); couperMeche();
          jouer(e.gagnant >= 0 ? "victoire" : "nulle");
          break;
        default: inc(cpt.inconnus, e.type);
      }
    }
    // dernier survivant : montée de tension quand il ne reste qu'un joueur en vie
    if (morts && etat && !dernierSurvivantFait && etat.joueurs.length >= 2 && etat.joueurs.filter((p) => p.vivant).length === 1) {
      dernierSurvivantFait = true; jouer("tension");
    }
    if (etat) { if (etat.phase === "jeu") majMeche(etat); else if (meche) couperMeche(); }
    majTempo(h);
    if (h - verifT > 1) { verifT = h; verifierAudio(); }
  }
  /* bascule musicale de la mort subite : thème plus tendu, puis le tempo monte progressivement */
  function lancerBascule() {
    const So = trouverSound(); if (!So) return;
    try { So.play("volcan"); } catch (e) { /* */ }
    cpt.musique = "volcan"; fixerTempo(1); appliquerVolume();
  }
  const bonusNom = (k) => ["portee", "bombe", "vitesse", "pied", "gant", "bouclier", "crane", "telecommande"][k];

  /* ================= API ================= */
  const api = {
    cpt, SONS,
    /* à appeler au démarrage : écoute le premier geste, le clavier (M, + et -) et prépare le son */
    demarrer() { ecouterGestes(); ecouterClavier(); preparer(); verifierAudio(); },
    debloquer,
    evenements,
    /* un nouveau départ de manche : remet à zéro chaînes, compte à rebours, tempo */
    nouvelleManche(numero) {
      chaine = 0; derniereExplosion = -9; dernierSurvivantFait = false; indexCompte = 0; bipsBombe.clear(); couperMeche();
      lancerMusique(THEMES_MANCHE[(numero || 0) % THEMES_MANCHE.length]);
    },
    musiqueSalle() { couperMeche(); lancerMusique("menu"); },
    /* sons d'interface appelés par jeu.js (SFX) : "ui", "count", "finish" ; les autres noms vont à window.Sound */
    ui(nom, o) {
      if (nom === "ui") return jouer("ui");
      if (nom === "count") return jouer("compte", { n: indexCompte++ });
      if (nom === "finish") { setTimeout(() => jouer("podium"), 1200); return true; }
      if (nom === "go") return false; // le BOUM ! de départ vient de l'événement « partez »
      const So = trouverSound(); if (So && So.sfx) So.sfx(nom, o); return false;
    },
    volume(v) { if (v === undefined) return volume; regler(v); return volume; },
    muet(on) { muet = on === undefined ? !muet : !!on; appliquerVolume(); return muet; },
    pret, voixActives: () => { if (ctx) purgerVoix(); return voix.length; },
    inviteAffichee: () => inviteVisible
  };
  return api;
}

export const sons = creerSons();
