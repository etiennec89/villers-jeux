/* Villers Kart / L'Atelier : musique jouée avec de vrais instruments échantillonnés
   (violon, violoncelle, piano, flûte, saxo, guitares, harpe, xylophone, cuivres, orgue, batterie…).
   Compositions originales générées à partir d'un style par circuit. Échantillons : voir sons/CREDITS.txt */
(function () {
  "use strict";
  const BASE = new URL("sons/", document.baseURI).href;
  const MAN = { violin: [55, 60, 67, 72, 79, 84, 91, 96], cello: [36, 41, 46, 51, 56, 61, 66, 71], piano: [36, 41, 46, 51, 56, 61, 66, 71, 76, 81, 86, 91, 96], flute: [60, 69, 76, 81, 88, 93], saxophone: [50, 55, 60, 65, 70, 75, 80], "guitar-nylon": [40, 45, 50, 55, 61, 66, 71, 76, 81], "guitar-acoustic": [40, 45, 50, 55, 60, 65, 70], harp: [38, 45, 52, 59, 65, 72, 79, 86, 93], xylophone: [67, 72, 79, 84, 91, 96], clarinet: [50, 58, 65, 70, 77, 82, 90], contrabass: [30, 36, 42, 49], trumpet: [57, 63, 70, 77, 84], "french-horn": [36, 43, 50, 57, 74], harmonium: [36, 41, 46, 51, 56, 61, 67, 72], organ: [36, 42, 48, 54, 60, 66, 72, 78, 84], "bass-electric": [25, 31, 37, 43, 49, 55], trombone: [37, 44, 50, 56, 61] };
  // niveau relatif de chaque instrument (les échantillons n'ont pas tous le même volume)
  const LVL = { violin: 0.55, cello: 0.7, piano: 0.75, flute: 0.7, saxophone: 0.5, "guitar-nylon": 0.85, "guitar-acoustic": 0.6, harp: 0.8, xylophone: 0.55, clarinet: 0.6, contrabass: 0.9, trumpet: 0.45, "french-horn": 0.6, harmonium: 0.45, organ: 0.35, "bass-electric": 0.8, trombone: 0.55 };
  const SUSTAIN = { violin: 1, cello: 1, flute: 1, saxophone: 1, clarinet: 1, trumpet: 1, "french-horn": 1, harmonium: 1, organ: 1, trombone: 1, contrabass: 1 };
  const SC = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], phryg: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };

  /* ---------- un style par circuit ---------- */
  const SONGS = {
    menu: { bpm: 104, root: 65, mode: "major", meter: 4, swing: 0.55, prog: [0, 5, 1, 4, 2, 5, 1, 4], drums: "brush", kit: "acoustic-kit", rhythm: "swing",
      lead: ["piano", 1], lead2: ["saxophone", 0], bass: ["contrabass", "walk"], comp: ["piano", "stabs"] },
    plage: { bpm: 128, root: 65, mode: "major", meter: 4, swing: 0, prog: [0, 1, 4, 0, 3, 2, 1, 4], drums: "bossa", kit: "Bongos", rhythm: "bossa",
      lead: ["flute", 1], lead2: ["xylophone", 1], bass: ["contrabass", "bossa"], comp: ["guitar-nylon", "bossa"] },
    falaises: { bpm: 156, root: 62, mode: "dorian", meter: 3, swing: 0, prog: [0, 6, 0, 4, 0, 6, 3, 4], drums: "jig", kit: "acoustic-kit", rhythm: "jig",
      lead: ["violin", 1], lead2: ["flute", 1], bass: ["cello", "root"], comp: ["guitar-acoustic", "strum3"] },
    foret: { bpm: 118, root: 67, mode: "major", meter: 4, swing: 0, prog: [0, 3, 4, 0, 5, 3, 1, 4], drums: "light", kit: "acoustic-kit", rhythm: "pop",
      lead: ["flute", 0], lead2: ["clarinet", 0], bass: ["cello", "pulse"], comp: ["harp", "arp"] },
    neige: { bpm: 140, root: 65, mode: "major", meter: 4, swing: 0, prog: [0, 5, 3, 4, 0, 5, 1, 4], drums: "sleigh", kit: "acoustic-kit", rhythm: "pop",
      lead: ["xylophone", 1], lead2: ["violin", 1], bass: ["contrabass", "root"], comp: ["piano", "block"] },
    desert: { bpm: 112, root: 64, mode: "phryg", meter: 4, swing: 0, prog: [0, 1, 0, 6, 0, 1, 5, 1], drums: "bongo", kit: "Bongos", rhythm: "desert",
      lead: ["clarinet", 0], lead2: ["violin", 0], bass: ["contrabass", "root"], comp: ["guitar-acoustic", "arp"] },
    ville: { bpm: 152, root: 57, mode: "dorian", meter: 4, swing: 0.62, prog: [0, 3, 0, 3, 4, 3, 0, 4], drums: "swing", kit: "acoustic-kit", rhythm: "swing",
      lead: ["saxophone", 0], lead2: ["trumpet", 0], bass: ["contrabass", "walk"], comp: ["piano", "stabs"] },
    volcan: { bpm: 160, root: 60, mode: "harm", meter: 4, swing: 0, prog: [0, 0, 5, 4, 0, 0, 5, 4], drums: "rock", kit: "acoustic-kit", rhythm: "drive",
      lead: ["trombone", 0], lead2: ["french-horn", 0], bass: ["bass-electric", "eighths"], comp: ["cello", "ostinato"] },
    celeste: { bpm: 96, root: 63, mode: "lydian", meter: 4, swing: 0, prog: [0, 1, 0, 1, 3, 4, 5, 4], drums: "none", kit: "acoustic-kit", rhythm: "dream",
      lead: ["flute", 1], lead2: ["violin", 1], bass: ["harp", "root"], comp: ["piano", "arp"] },
    haras: { bpm: 168, root: 62, mode: "major", meter: 4, swing: 0, prog: [0, 0, 3, 3, 4, 4, 0, 4], drums: "train", kit: "acoustic-kit", rhythm: "country",
      lead: ["violin", 1], lead2: ["guitar-nylon", 1], bass: ["bass-electric", "boomchick"], comp: ["guitar-acoustic", "strum"] },
    port: { bpm: 168, root: 60, mode: "mixo", meter: 3, swing: 0, prog: [0, 0, 4, 4, 6, 3, 4, 0], drums: "waltz", kit: "acoustic-kit", rhythm: "waltz",
      lead: ["harmonium", 0], lead2: ["clarinet", 0], bass: ["contrabass", "oompah"], comp: ["guitar-nylon", "waltz"] },
    chateau: { bpm: 120, root: 62, mode: "major", meter: 4, swing: 0, prog: [0, 4, 5, 2, 3, 0, 3, 4], drums: "march", kit: "acoustic-kit", rhythm: "march",
      lead: ["trumpet", 0], lead2: ["french-horn", 0], bass: ["cello", "pulse"], comp: ["organ", "pad"] },
    mont: { bpm: 112, root: 64, mode: "dorian", meter: 3, swing: 0, prog: [0, 6, 5, 6, 0, 3, 6, 0], drums: "tom", kit: "acoustic-kit", rhythm: "waltz",
      lead: ["flute", 0], lead2: ["cello", -1], bass: ["contrabass", "root"], comp: ["organ", "pad"] },
    villers: { bpm: 144, root: 67, mode: "major", meter: 4, swing: 0, prog: [0, 3, 4, 5, 3, 0, 1, 4], drums: "march", kit: "acoustic-kit", rhythm: "country",
      lead: ["trumpet", 0], lead2: ["flute", 1], bass: ["contrabass", "boomchick"], comp: ["guitar-acoustic", "strum"] }, // la fanfare du village
    // L'Atelier
    atelier: { bpm: 92, root: 67, mode: "major", meter: 4, swing: 0, prog: [0, 4, 5, 3, 0, 4, 3, 4], drums: "none", kit: "acoustic-kit", rhythm: "dream",
      lead: ["piano", 0], lead2: ["harp", 1], bass: ["cello", "root"], comp: ["harp", "arp"], soft: 1 },
    galerie: { bpm: 80, root: 62, mode: "major", meter: 3, swing: 0, prog: [0, 3, 4, 0, 5, 3, 1, 4], drums: "none", kit: "acoustic-kit", rhythm: "waltz",
      lead: ["violin", 1], lead2: ["flute", 1], bass: ["cello", "root"], comp: ["piano", "waltz"], soft: 1 },
    salon: { bpm: 108, root: 65, mode: "major", meter: 4, swing: 0.58, prog: [0, 5, 1, 4, 0, 5, 1, 4], drums: "brush", kit: "acoustic-kit", rhythm: "swing",
      lead: ["saxophone", 0], lead2: ["piano", 1], bass: ["contrabass", "walk"], comp: ["piano", "stabs"], soft: 1 }
  };
  const CHORD7 = { swing: true, desert: false };

  /* ---------- rythmes de mélodie (positions en croches/ doubles-croches sur 16 pas, ou 12 en 3/4) ---------- */
  const RH = {
    pop: [[[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]]],
    bossa: [[[0, 3], [3, 3], [6, 4], [10, 2], [12, 4]], [[2, 2], [4, 4], [8, 3], [11, 5]], [[0, 6], [6, 2], [8, 8]]],
    swing: [[[0, 2], [2, 2], [4, 2], [6, 4], [10, 2], [12, 4]], [[2, 2], [4, 2], [6, 2], [8, 8]], [[0, 6], [6, 2], [8, 4], [12, 4]]],
    jig: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 4], [4, 2], [6, 4], [10, 2]], [[0, 6], [6, 6]]],
    waltz: [[[0, 4], [4, 4], [8, 4]], [[0, 6], [6, 2], [8, 4]], [[0, 8], [8, 4]]],
    desert: [[[0, 3], [3, 1], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 6], [6, 2], [8, 2], [10, 6]], [[0, 2], [2, 2], [4, 8], [12, 4]]],
    drive: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]], [[0, 6], [6, 2], [8, 6], [14, 2]], [[0, 4], [4, 4], [8, 8]]],
    dream: [[[0, 6], [6, 2], [8, 8]], [[0, 4], [4, 4], [8, 4], [12, 4]], [[0, 12], [12, 4]]],
    country: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 2], [2, 2], [4, 4], [8, 4], [12, 4]]],
    march: [[[0, 3], [3, 1], [4, 4], [8, 3], [11, 1], [12, 4]], [[0, 4], [4, 4], [8, 8]], [[0, 2], [2, 2], [4, 2], [6, 2], [8, 8]]]
  };

  let A = null, BUF = {}, LOADING = {}, bus = null, rev = null, timer = null;
  const S = { song: null, step: 0, next: 0, tempoMul: 1, name: null, vol: 0.55 };
  try { const v = parseFloat(localStorage.getItem("vk_music")); if (!isNaN(v)) S.vol = v; } catch (e) { /* */ }

  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function setup() {
    A = window.Sound && window.Sound._A && window.Sound._A();
    if (!A || !A.ctx || bus) return !!bus;
    const c = A.ctx;
    bus = c.createGain(); bus.gain.value = S.vol * 0.55;
    // petite réverbération de salle pour adoucir
    rev = c.createConvolver(); const len = c.sampleRate * 1.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.22; rev.connect(rg); rg.connect(bus);
    bus.connect(A.master);
    return true;
  }
  function load(inst, notes) {
    return Promise.all(notes.map((m) => {
      const key = inst + "/" + m; if (BUF[key]) return BUF[key]; if (LOADING[key]) return LOADING[key];
      return (LOADING[key] = fetch(BASE + inst + "/" + m + ".mp3").then((r) => r.arrayBuffer()).then((ab) => new Promise((ok, ko) => A.ctx.decodeAudioData(ab, ok, ko))).then((b) => (BUF[key] = b)).catch(() => null));
    }));
  }
  const DRUMS = ["kick", "snare", "hihat", "tom1", "tom2", "tom3"];
  function loadSong(T) {
    const insts = [T.lead[0], T.lead2[0], T.bass[0], T.comp[0]];
    return Promise.all(insts.map((i) => load(i, MAN[i])).concat([load("drums-" + T.kit, DRUMS)]));
  }

  function sample(inst, midi, t, dur, vel, pan) {
    const list = MAN[inst]; if (!list) return;
    let best = list[0]; for (const m of list) if (Math.abs(m - midi) < Math.abs(best - midi) || (Math.abs(m - midi) === Math.abs(best - midi) && m < best)) best = m;
    const b = BUF[inst + "/" + best]; if (!b) return;
    const c = A.ctx, src = c.createBufferSource(), g = c.createGain();
    src.buffer = b; src.playbackRate.value = Math.pow(2, (midi - best) / 12);
    const v = vel * (LVL[inst] || 0.6), rel = SUSTAIN[inst] ? 0.12 : 0.35;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (SUSTAIN[inst] ? 0.04 : 0.005));
    const end = t + Math.max(0.08, dur);
    g.gain.setValueAtTime(v * (SUSTAIN[inst] ? 0.9 : 0.6), end); g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    let out = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    src.connect(g); out.connect(bus); out.connect(rev);
    src.start(t); src.stop(end + rel + 0.05);
  }
  function drum(T, name, t, vel) {
    const b = BUF["drums-" + T.kit + "/" + name]; if (!b) return;
    const c = A.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; g.gain.value = vel; src.connect(g); g.connect(bus); src.start(t);
  }

  /* ---------- composition ---------- */
  function compose(name) {
    const T = SONGS[name] || SONGS.menu, r = rng(hash(name) + 7), sc = SC[T.mode], steps = T.meter === 3 ? 12 : 16;
    const deg = (d, oct) => T.root + 12 * (oct || 0) + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const rhs = (RH[T.rhythm] || RH.pop).map((bar) => bar.filter(([s]) => s < steps).map(([s, l]) => [s, Math.min(l, steps - s)]));
    // motif de 2 mesures : contour mélodique accroché aux notes de l'accord sur les temps forts
    function motif(chords, rhA, rhB, start) {
      const out = []; let cur = start;
      [rhA, rhB].forEach((rh, bi) => {
        const ch = chords[bi], tones = [ch, ch + 2, ch + 4, ch + 7];
        rh.forEach(([st, len], k) => {
          const strong = st === 0 || (T.meter === 4 && st === 8);
          if (strong) { let bestT = tones[0]; tones.forEach((x) => { const y = x + 7 * Math.round((cur - x) / 7); if (Math.abs(y - cur) < Math.abs(bestT - cur)) bestT = y; }); cur = bestT; }
          else cur += [1, -1, 1, 2, -1, -2, 1][Math.floor(r() * 7)];
          cur = Math.max(-2, Math.min(9, cur));
          out.push({ bar: bi, st, len, d: cur, last: k === rh.length - 1 });
        });
      });
      return out;
    }
    const P = T.prog, A1 = motif([P[0], P[1]], rhs[0], rhs[1], 4), B1 = motif([P[4], P[5]], rhs[2], rhs[0], 6);
    // phrase : A (mesures 1-2), A transposé (3-4), B (5-6), cadence (7-8)
    const refit = (mot, chords) => mot.map((n) => { const ch = chords[n.bar], tones = [ch, ch + 2, ch + 4]; let sh = chords[0] - P[0]; sh = ((sh % 7) + 7) % 7; if (sh > 3) sh -= 7; let d = n.d + sh;
      if (n.st === 0) { let b = d; tones.forEach((x) => { const y = x + 7 * Math.round((d - x) / 7); if (Math.abs(y - d) < Math.abs(b - d)) b = y; }); d = b; } return Object.assign({}, n, { d }); });
    const cad = [{ bar: 0, st: 0, len: steps / 2, d: P[6] + 2 }, { bar: 0, st: steps / 2, len: steps / 2, d: P[6] + 4 }, { bar: 1, st: 0, len: steps, d: P[7] + 7 * Math.round((5 - P[7]) / 7) + 2 }];
    const phrase = [A1, refit(A1, [P[2], P[3]]), B1, cad];
    return { T, steps, deg, phrase, bars: P.length };
  }

  function schedStep(t, s) {
    const X = S.song, T = X.T, steps = X.steps, st = s % steps, bi = Math.floor(s / steps), bar = bi % X.bars, rep = Math.floor(bi / X.bars);
    const sp = 60 / (T.bpm * S.tempoMul) / 4, soft = T.soft ? 0.75 : 1;
    // swing : les contretemps de croche sont retardés
    const tt = T.swing && st % 4 === 2 ? t + sp * (T.swing - 0.5) * 2 : t;
    const ch = T.prog[bar], root = X.deg(ch, -2), third = X.deg(ch + 2, -1), fifth = X.deg(ch + 4, -2);
    const beat = T.meter === 3 ? 4 : 4; // une noire = 4 pas
    /* basse */
    const [bInst, bSty] = T.bass, bv = 0.8 * soft;
    if (bSty === "walk") { if (st % beat === 0) { const n = st / beat, nxt = X.deg(T.prog[(bar + 1) % X.bars], -2); const line = [root, X.deg(ch + 2, -2), fifth, nxt - 1]; sample(bInst, line[n % 4], tt, sp * 3.6, bv); } }
    else if (bSty === "bossa") { if (st === 0) sample(bInst, root, t, sp * 5, bv); if (st === 6) sample(bInst, fifth, t, sp * 2, bv * 0.8); if (st === 8) sample(bInst, fifth, t, sp * 5, bv); if (st === 14) sample(bInst, root, t, sp * 2, bv * 0.8); }
    else if (bSty === "eighths") { if (st % 2 === 0) sample(bInst, st >= 12 && bar % 2 ? fifth : root, t, sp * 1.6, bv * (st % 4 ? 0.7 : 1)); }
    else if (bSty === "boomchick") { if (st % 8 === 0) sample(bInst, st === 0 ? root : fifth, t, sp * 3, bv); }
    else if (bSty === "oompah") { if (st === 0) sample(bInst, root, t, sp * 3.5, bv); }
    else if (bSty === "pulse") { if (st % 4 === 0) sample(bInst, st % 8 === 0 ? root : fifth + 12 * (fifth < root ? 1 : 0), t, sp * 3.4, bv * 0.75); }
    else { if (st === 0) sample(bInst, root, t, sp * (steps - 1), bv); if (T.meter === 4 && st === 8 && T.drums !== "none") sample(bInst, fifth, t, sp * 7, bv * 0.7); }
    /* accompagnement */
    const [cInst, cSty] = T.comp, cv = 0.42 * soft, chordN = [X.deg(ch, 0), X.deg(ch + 2, 0), X.deg(ch + 4, 0)].concat(CHORD7[T.rhythm] ? [X.deg(ch + 6, 0)] : []);
    const strum = (when, len, v, down) => (down ? chordN : chordN.slice().reverse()).forEach((m, i) => sample(cInst, m - 12 * (cInst.startsWith("guitar") ? 1 : 0), when + i * 0.018, len, v, (i - 1) * 0.15));
    if (cSty === "stabs") { if (st === 6 || (st === 14 && bar % 2)) strum(tt, sp * 1.5, cv * 0.8, true); if (st === 0 && rep % 2) strum(t, sp * 3, cv * 0.6, true); }
    else if (cSty === "bossa") { if ([0, 3, 6, 10, 12].includes(st)) strum(t, sp * 1.8, cv * (st === 0 ? 0.9 : 0.65), st % 2 === 0); }
    else if (cSty === "strum") { if (st % 4 === 0 || st % 4 === 2) strum(t, sp * 1.6, cv * (st % 4 === 0 ? 0.85 : 0.55), st % 4 === 0); }
    else if (cSty === "strum3") { if (st % 4 === 0) strum(t, sp * 3, cv * (st === 0 ? 0.85 : 0.6), true); }
    else if (cSty === "waltz") { if (st === 4 || st === 8) strum(t, sp * 3, cv * 0.6, true); }
    else if (cSty === "block") { if (st % 8 === 0) strum(t, sp * 7, cv * 0.7, true); else if (st % 4 === 2) strum(t, sp * 1.5, cv * 0.35, true); }
    else if (cSty === "arp") { if (st % 2 === 0) { const seq = [0, 1, 2, 1, 2, 3, 2, 1], m = chordN[seq[(st / 2) % 8] % chordN.length] + (seq[(st / 2) % 8] === 3 ? 12 : 0); sample(cInst, m, t, sp * 3, cv * 0.7, ((st / 2) % 4 - 1.5) * 0.2); } }
    else if (cSty === "ostinato") { if (st % 2 === 0) sample(cInst, [root + 12, root + 24, fifth + 12, root + 24][(st / 2) % 4], t, sp * 1.7, cv * 0.8); }
    else if (cSty === "pad") { if (st === 0) chordN.forEach((m, i) => sample(cInst, m - 12, t, sp * (steps - 0.5), cv * 0.55, (i - 1) * 0.3)); }
    /* mélodie (2e passage : autre instrument, pour varier) */
    const ph = X.phrase[Math.floor(bar / 2) % 4], sub = bar % 2, alt = rep % 2 === 1;
    const [lInst, lOct] = alt ? T.lead2 : T.lead;
    ph.forEach((n) => { if (n.bar === sub && n.st === st) sample(lInst, X.deg(n.d, lOct), n.st % 4 === 2 ? tt : t, sp * n.len * 0.92, (n.st === 0 ? 0.78 : 0.62) * soft, -0.1); });
    // contre-chant discret au 2e passage
    if (alt && st === 0 && bar % 2 === 0) sample(T.lead[0], X.deg(ch + 4, T.lead[1]), t, sp * steps * 1.8, 0.25 * soft, 0.25);
    /* batterie */
    const D = T.drums, dv = 0.55 * soft;
    if (D === "none") { if (st === 0 && bar % 4 === 0) drum(T, "tom3", t, 0.15); return; }
    const k = (x) => drum(T, "kick", t, dv * x), sn = (x) => drum(T, "snare", tt, dv * x), hh = (x) => drum(T, "hihat", tt, dv * x), tm = (n, x) => drum(T, "tom" + n, t, dv * x);
    if (D === "rock") { if (st === 0 || st === 8 || st === 10) k(1); if (st === 4 || st === 12) sn(0.9); if (st % 2 === 0) hh(0.35); if (bar % 4 === 3 && st >= 12) tm(1 + (st - 12) % 3, 0.7); }
    else if (D === "light") { if (st === 0 || st === 10) k(0.7); if (st === 4 || st === 12) sn(0.45); if (st % 4 === 2) hh(0.3); }
    else if (D === "sleigh") { if (st === 0 || st === 8) k(0.7); if (st === 4 || st === 12) sn(0.5); hh(st % 2 ? 0.15 : 0.3); }
    else if (D === "swing" || D === "brush") { const s = D === "brush" ? 0.6 : 1; if (st % 4 === 0) hh(0.4 * s); if (st % 4 === 2) hh(0.25 * s); if (st === 4 || st === 12) sn(0.25 * s); if (st === 0) k(0.4 * s); }
    else if (D === "bossa" || D === "bongo") { if (st === 0 || st === 6 || st === 8 || st === 14) k(0.6); if ([3, 6, 10, 13].includes(st)) sn(0.5); if (st % 2 === 0) hh(0.3); if (st === 11 || st === 15) tm(1, 0.5); }
    else if (D === "jig") { if (st === 0) k(0.8); if (st === 6) k(0.5); if (st === 4 || st === 8) sn(0.4); if (st % 2 === 0) hh(0.3); }
    else if (D === "waltz") { if (st === 0) k(0.7); if (st === 4 || st === 8) sn(0.3); }
    else if (D === "train") { if (st === 0 || st === 8) k(0.8); if (st % 2 === 0) sn(st === 4 || st === 12 ? 0.6 : 0.2); }
    else if (D === "march") { if (st === 0 || st === 8) k(0.8); if (st === 4 || st === 12) sn(0.6); if (st === 14 || st === 15) sn(0.35); if (bar % 4 === 3 && st >= 8 && st % 1 === 0) sn(0.25); }
    else if (D === "tom") { if (st === 0) tm(3, 0.8); if (st === 4) tm(2, 0.4); if (st === 8) tm(1, 0.45); if (st % 2 === 0 && st) hh(0.15); }
  }
  function tick() {
    if (!A || !A.ctx || !S.song) return;
    if (S.next < A.ctx.currentTime) S.next = A.ctx.currentTime + 0.05;
    while (S.next < A.ctx.currentTime + 0.18) { schedStep(S.next, S.step); S.next += 60 / (S.song.T.bpm * S.tempoMul) / 4; S.step++; }
  }

  function install() {
    const SO = window.Sound; if (!SO || SO._orch) return; SO._orch = true;
    const init0 = SO.init;
    SO.play = function (name) {
      init0(); if (!setup()) return; S.name = name; const song = compose(name);
      S.song = null; if (bus) { const t = A.ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(S.vol * 0.55, t); }
      loadSong(song.T).then(() => { if (S.name !== name) return; S.song = song; S.step = 0; S.tempoMul = 1; S.next = A.ctx.currentTime + 0.1; });
      if (!timer) timer = setInterval(tick, 30);
    };
    SO.preload = function (name) { init0(); if (setup() && SONGS[name]) loadSong(SONGS[name]); };
    SO.stop = function () { S.song = null; S.name = null; };
    SO.fast = function (on) { S.tempoMul = on ? 1.1 : 1; };
    SO.musicVol = function (v) { S.vol = Math.max(0, Math.min(1, v)); try { localStorage.setItem("vk_music", S.vol); } catch (e) { /* */ } if (bus) bus.gain.value = S.vol * 0.55; };
    SO.getMusicVol = () => S.vol;
    SO._compose = (n) => { const X = compose(n); return X.phrase.map((ph) => ph.map((x) => [x.bar, x.st, x.len, X.deg(x.d, (SONGS[n] || SONGS.menu).lead[1])])); };
    SO._orchState = () => ({ playing: !!S.song, name: S.name, bufs: Object.keys(BUF).length, step: S.step });
    SO._rec = (ms) => new Promise((ok) => { const d = A.ctx.createMediaStreamDestination(); A.master.connect(d); const mr = new MediaRecorder(d.stream), ch = []; mr.ondataavailable = (e) => ch.push(e.data); mr.onstop = () => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(new Blob(ch)); }; mr.start(); setTimeout(() => mr.stop(), ms); });
  }
  install();
})();
