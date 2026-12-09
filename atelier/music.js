/* Villers Kart : musique et bruitages synthétisés en direct (compositions originales). */
(function () {
  "use strict";
  const A = { ctx: null, master: null, mus: null, sfx: null, on: true, timer: null, song: null, step: 0, next: 0, tempoMul: 1 };
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    mixo: [0, 2, 4, 5, 7, 9, 10], phryg: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };
  const THEMES = {
    menu: { root: 60, scale: "major", bpm: 128, prog: [0, 5, 3, 4, 0, 5, 1, 4], seed: 7, lead: "square", bells: true },
    plage: { root: 60, scale: "major", bpm: 152, prog: [0, 4, 5, 3, 0, 4, 3, 4], seed: 11, lead: "square" },
    falaises: { root: 62, scale: "dorian", bpm: 142, prog: [0, 3, 0, 4, 5, 3, 6, 4], seed: 23, lead: "sawtooth" },
    foret: { root: 55, scale: "major", bpm: 136, prog: [0, 3, 4, 0, 5, 3, 1, 4], seed: 31, lead: "triangle", bells: true },
    neige: { root: 65, scale: "major", bpm: 146, prog: [0, 5, 3, 4, 0, 2, 3, 4], seed: 43, lead: "square", bells: true },
    desert: { root: 64, scale: "phryg", bpm: 140, prog: [0, 1, 0, 6, 0, 1, 5, 4], seed: 57, lead: "sawtooth" },
    ville: { root: 57, scale: "minor", bpm: 158, prog: [0, 5, 2, 6, 0, 5, 3, 4], seed: 61, lead: "square" },
    volcan: { root: 60, scale: "minor", bpm: 164, prog: [0, 0, 5, 6, 0, 0, 3, 4], seed: 73, lead: "sawtooth" },
    atelier: { root: 62, scale: "lydian", bpm: 92, prog: [0, 3, 5, 4, 0, 3, 1, 4], seed: 101, lead: "triangle", bells: true, soft: true },
    galerie: { root: 65, scale: "major", bpm: 104, prog: [0, 5, 3, 4, 0, 5, 1, 4], seed: 131, lead: "sine", bells: true, soft: true },
    salon: { root: 60, scale: "mixo", bpm: 112, prog: [0, 6, 3, 0, 0, 6, 4, 4], seed: 151, lead: "triangle", bells: false, soft: true },
    celeste: { root: 63, scale: "lydian", bpm: 148, prog: [0, 1, 4, 3, 0, 1, 5, 4], seed: 89, lead: "square", bells: true }
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function init() {
    if (A.ctx) { if (A.ctx.state === "suspended") A.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    A.ctx = new C();
    A.master = A.ctx.createGain(); A.master.gain.value = 0.7;
    const comp = A.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    A.master.connect(comp); comp.connect(A.ctx.destination);
    A.mus = A.ctx.createGain(); A.mus.gain.value = 0.32; A.mus.connect(A.master);
    A.sfx = A.ctx.createGain(); A.sfx.gain.value = 0.55; A.sfx.connect(A.master);
    const len = A.ctx.sampleRate * 0.5, buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = buf;
  }

  /* Compose une chanson (mélodie, basse, arpèges, batterie) à partir du thème. */
  function compose(name) {
    const T = THEMES[name] || THEMES.menu, sc = SCALES[T.scale], r = rng(T.seed);
    const deg = (d, oct) => T.root + 12 * (oct || 0) + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const rhythms = [[0, 3, 6, 8, 10, 12, 14], [0, 2, 4, 6, 8, 11, 14], [0, 4, 6, 8, 12, 14], [0, 3, 6, 10, 12], [0, 2, 3, 6, 8, 10, 12, 13, 14]];
    const motifs = [];
    for (let m = 0; m < 2; m++) {
      const rh = rhythms[Math.floor(r() * rhythms.length)], notes = [];
      let cur = 2 + Math.floor(r() * 3);
      rh.forEach((st, i) => { notes.push({ st, d: cur, len: (rh[i + 1] || 16) - st }); cur += [-2, -1, 1, 2, 0, 1, -1, 3][Math.floor(r() * 8)]; cur = Math.max(0, Math.min(9, cur)); });
      motifs.push(notes);
    }
    const bars = T.prog.map((c, b) => {
      const mot = motifs[(b >> 1) % 2], tr = b % 4 === 3 ? 1 : 0;
      return { chord: c, mel: mot.map((n) => ({ st: n.st, note: deg(c + n.d + tr, 1), len: Math.min(n.len, 4) })) };
    });
    return { T, bars, deg };
  }

  function note(t, f, dur, type, vol, dest, opts) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (opts && opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
    if (opts && opts.vib) { const l = A.ctx.createOscillator(), lg = A.ctx.createGain(); l.frequency.value = 6; lg.gain.value = f * 0.012; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || A.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, hp, dest, lp) {
    const s = A.ctx.createBufferSource(), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
    s.buffer = A.noise; f.type = lp ? "lowpass" : "highpass"; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || A.sfx); s.start(t); s.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(A.mus); o.start(t); o.stop(t + 0.18);
  }

  function schedStep(t, s) {
    const S = A.song, T = S.T, bi = Math.floor(s / 16) % S.bars.length, st = s % 16, bar = S.bars[bi];
    const sp = 60 / (T.bpm * A.tempoMul) / 4;
    // batterie
    const soft = T.soft;
    if (!soft) {
      if (st % 8 === 0 || st === 10) kick(t);
      if (st === 4 || st === 12) noise(t, 0.12, 0.35, 1500, A.mus);
      if (st % 2 === 0) noise(t, 0.035, 0.12, 7000, A.mus);
      if (bi % 4 === 3 && st >= 12) noise(t, 0.08, 0.25, 1200, A.mus);
    } else {
      if (st === 0 || st === 8) kick(t);
      if (st === 4 || st === 12) noise(t, 0.05, 0.08, 4000, A.mus);
      if (st % 4 === 2) noise(t, 0.025, 0.05, 8000, A.mus);
    }
    // basse bondissante
    const root = S.deg(bar.chord, -2);
    if (soft) { if (st % 4 === 0) note(t, mtof(st % 8 === 0 ? root : root + 7), sp * 3.5, "triangle", 0.4, A.mus); }
    else if (st % 2 === 0) note(t, mtof(st % 4 === 0 ? root : root + 12), sp * 1.6, "triangle", 0.5, A.mus);
    // arpèges
    const arp = [0, 2, 4, 7][st % 4];
    if (!soft || st % 2 === 0) note(t, mtof(S.deg(bar.chord + arp, 0)), sp * (soft ? 1.8 : 0.9), soft ? "sine" : "square", soft ? 0.1 : 0.06, A.mus);
    if (T.bells && st % 4 === 2) note(t, mtof(S.deg(bar.chord + 4, 2)), sp * 3, "sine", 0.08, A.mus);
    // mélodie
    bar.mel.forEach((n) => { if (n.st === st) note(t, mtof(n.note), sp * n.len * 0.95, T.lead, T.lead === "sawtooth" ? 0.09 : 0.13, A.mus, { vib: true }); });
  }
  function tick() {
    if (!A.ctx || !A.song) return;
    while (A.next < A.ctx.currentTime + 0.15) {
      schedStep(A.next, A.step);
      A.next += 60 / (A.song.T.bpm * A.tempoMul) / 4; A.step++;
    }
  }

  window.Sound = {
    init, _A: () => A,
    play(name) { init(); if (!A.ctx) return; A.song = compose(name); A.step = 0; A.tempoMul = 1; A.next = A.ctx.currentTime + 0.08; if (!A.timer) A.timer = setInterval(tick, 25); },
    stop() { A.song = null; },
    fast(on) { A.tempoMul = on ? 1.13 : 1; },
    mute(on) { init(); if (!A.ctx) return; A.on = !on; A.master.gain.value = on ? 0 : 0.7; },
    musicVol(v) { if (A.mus) A.mus.gain.value = v; },
    sfx(name, opt) {
      if (!A.ctx || !A.on) return; const t = A.ctx.currentTime;
      switch (name) {
        case "count": note(t, 440, 0.35, "square", 0.25); break;
        case "go": note(t, 880, 0.6, "square", 0.3); note(t, 1320, 0.6, "square", 0.12); break;
        case "tick": note(t, 1200 + Math.random() * 600, 0.04, "square", 0.08); break;
        case "get": [784, 988, 1319].forEach((f, i) => note(t + i * 0.06, f, 0.12, "square", 0.15)); break;
        case "boost": noise(t, 0.6, 0.4, 400); note(t, 200, 0.5, "sawtooth", 0.15, null, { slide: 900 }); break;
        case "mini": note(t, 500, 0.25, "square", 0.12, null, { slide: 1400 }); break;
        case "hit": note(t, 600, 0.6, "square", 0.2, null, { slide: 90 }); noise(t, 0.2, 0.3, 800); break;
        case "throw": note(t, 300, 0.15, "triangle", 0.25, null, { slide: 700 }); break;
        case "drop": note(t, 500, 0.12, "triangle", 0.2, null, { slide: 200 }); break;
        case "boom": noise(t, 0.9, 0.9, 300, null, true); note(t, 120, 0.7, "sawtooth", 0.3, null, { slide: 30 }); break;
        case "zap": for (let i = 0; i < 6; i++) note(t + i * 0.04, 2000 - i * 250, 0.08, "sawtooth", 0.12); noise(t, 0.4, 0.3, 3000); break;
        case "star": [0, 4, 7, 12, 7, 4].forEach((x, i) => note(t + i * 0.07, mtof(72 + x), 0.08, "square", 0.1)); break;
        case "ink": noise(t, 0.5, 0.4, 200, null, true); break;
        case "lap": note(t, 988, 0.12, "square", 0.2); note(t + 0.12, 1319, 0.25, "square", 0.2); break;
        case "final": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(t + i * 0.1, f, 0.14, "square", 0.18)); break;
        case "finish": [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note(t + i * 0.09, f, 0.3, "square", 0.17)); note(t + 0.6, 1047, 0.8, "triangle", 0.25); break;
        case "bump": noise(t, 0.12, 0.35, 150, null, true); break;
        case "fall": note(t, 900, 1.0, "triangle", 0.2, null, { slide: 80 }); break;
        case "ui": note(t, 1046, 0.06, "square", 0.1); break;
        case "rocket": noise(t, 1.2, 0.5, 200); break;
        case "drum": for (let i = 0; i < 28; i++) noise(t + i * 0.06, 0.05, 0.12 + i * 0.012, 900, null, true); break;
        case "reveal": [523, 659, 784, 1047].forEach((f, i) => note(t + i * 0.05, f, 1.2, "triangle", 0.18)); note(t, 262, 1.4, "sawtooth", 0.08); break;
        case "clock": note(t, 1800, 0.03, "square", 0.08); break;
        case "pop": note(t, 700, 0.08, "sine", 0.25, null, { slide: 1200 }); break;
        case "wheel": note(t, 900 + Math.random() * 300, 0.03, "square", 0.07); break;
      }
    }
  };
})();
