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
    haras: { root: 62, scale: "major", bpm: 150, prog: [0, 3, 4, 0, 5, 3, 1, 4], seed: 211, lead: "square" },
    port: { root: 60, scale: "mixo", bpm: 144, prog: [0, 6, 3, 0, 0, 6, 4, 4], seed: 223, lead: "triangle", bells: true },
    chateau: { root: 62, scale: "dorian", bpm: 138, prog: [0, 6, 5, 6, 0, 3, 6, 4], seed: 241, lead: "sawtooth" },
    mont: { root: 64, scale: "lydian", bpm: 146, prog: [0, 1, 4, 5, 0, 1, 3, 4], seed: 263, lead: "square", bells: true },
    villers: { root: 67, scale: "major", bpm: 154, prog: [0, 3, 4, 5, 3, 0, 1, 4], seed: 307, lead: "square", bells: true },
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
    A.mus = A.ctx.createGain(); A.mus.gain.value = 0.19; A.mus.connect(A.master);
    A.sfx = A.ctx.createGain(); try { const v = parseFloat(localStorage.getItem("vk_sfx")); if (!isNaN(v)) A.sfxV = v; } catch (e) { /* */ } A.sfx.gain.value = 0.42 * (A.sfxV != null ? A.sfxV : 0.7) / 0.7; A.sfx.connect(A.master);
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
    if (st % 8 === 0 || st === 10) kick(t);
    if (st === 4 || st === 12) noise(t, 0.12, 0.35, 1500, A.mus);
    if (st % 2 === 0) noise(t, 0.035, 0.12, 7000, A.mus);
    if (bi % 4 === 3 && st >= 12) noise(t, 0.08, 0.25, 1200, A.mus);
    // basse bondissante
    const root = S.deg(bar.chord, -2);
    if (st % 2 === 0) note(t, mtof(st % 4 === 0 ? root : root + 12), sp * 1.6, "triangle", 0.5, A.mus);
    // arpèges
    const arp = [0, 2, 4, 7][st % 4];
    note(t, mtof(S.deg(bar.chord + arp, 0)), sp * 0.9, "square", 0.06, A.mus);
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

  const LOOPS = {};
  function loopFor(id) {
    if (LOOPS[id]) return LOOPS[id];
    const eng = A.ctx.createOscillator(), eng2 = A.ctx.createOscillator(), lp = A.ctx.createBiquadFilter(), eg = A.ctx.createGain();
    eng.type = "sawtooth"; eng2.type = "square"; lp.type = "lowpass"; lp.frequency.value = 600; eg.gain.value = 0;
    eng.connect(lp); eng2.connect(lp); lp.connect(eg); eg.connect(A.sfx); eng.start(); eng2.start();
    const sc = A.ctx.createBufferSource(), bp = A.ctx.createBiquadFilter(), sg = A.ctx.createGain();
    sc.buffer = A.noise; sc.loop = true; bp.type = "bandpass"; bp.frequency.value = 2600; bp.Q.value = 3; sg.gain.value = 0;
    sc.connect(bp); bp.connect(sg); sg.connect(A.sfx); sc.start();
    return (LOOPS[id] = { eng, eng2, lp, eg, sg, bp });
  }
  window.Sound = {
    init, _A: () => A,
    sfxVol(v) { A.sfxV = Math.max(0, Math.min(1, v)); try { localStorage.setItem("vk_sfx", A.sfxV); } catch (e) { /* */ } if (A.sfx) A.sfx.gain.value = 0.42 * A.sfxV / 0.7; },
    getSfxVol: () => (A.sfxV != null ? A.sfxV : 0.7),
    play(name) { init(); if (!A.ctx) return; A.song = compose(name); A.step = 0; A.tempoMul = 1; A.next = A.ctx.currentTime + 0.08; if (!A.timer) A.timer = setInterval(tick, 25); },
    stop() { A.song = null; },
    kart(id, speed, drift, on, n) { // moteur + crissement de dérapage d'un joueur
      if (!A.ctx || !A.on) return; const L = loopFor(id), t = A.ctx.currentTime, k = 1 / Math.max(1, n || 1);
      const f = 55 + Math.max(0, speed) * 3.2; L.eng.frequency.setTargetAtTime(f, t, 0.05); L.eng2.frequency.setTargetAtTime(f * 0.5, t, 0.05); L.lp.frequency.setTargetAtTime(400 + speed * 25, t, 0.08);
      L.eg.gain.setTargetAtTime(on ? 0.025 * k : 0, t, 0.08); L.sg.gain.setTargetAtTime(on && drift ? 0.055 * k : 0, t, 0.04); L.bp.frequency.setTargetAtTime(2200 + Math.random() * 800, t, 0.05);
    },
    stopLoops() { Object.values(LOOPS).forEach((L) => { if (!A.ctx) return; const t = A.ctx.currentTime; L.eg.gain.setTargetAtTime(0, t, 0.05); L.sg.gain.setTargetAtTime(0, t, 0.05); }); },
    fast(on) { A.tempoMul = on ? 1.13 : 1; },
    mute(on) { init(); if (!A.ctx) return; A.on = !on; A.master.gain.value = on ? 0 : 0.7; },
    musicVol(v) { if (A.mus) A.mus.gain.value = v; },
    sfx(name, opt) {
      if (!A.ctx || !A.on) return; const t = A.ctx.currentTime;
      switch (name) {
        case "count": note(t, 440, 0.35, "square", 0.25); break;
        case "go": note(t, 880, 0.6, "square", 0.3); note(t, 1320, 0.6, "square", 0.12); break;
        case "tick": { const f = (opt && opt.f) || 1200; note(t, f, 0.045, "square", 0.09); note(t, f * 1.5, 0.03, "triangle", 0.05); break; }
        case "box": note(t, 1568, 0.08, "triangle", 0.18); note(t + 0.04, 2093, 0.12, "triangle", 0.14); noise(t, 0.12, 0.18, 5000); break;
        case "ouch": { const o = A.ctx.createOscillator(), g = A.ctx.createGain(), l = A.ctx.createOscillator(), lg = A.ctx.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.55); l.frequency.value = 18; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
          o.connect(g); g.connect(A.sfx); o.start(t); l.start(t); o.stop(t + 0.62); l.stop(t + 0.62); noise(t, 0.25, 0.2, 600, null, true);
          for (let i = 0; i < 6; i++) note(t + 0.1 + i * 0.08, 900 - i * 60, 0.06, "triangle", 0.06); break; }
        case "slip": note(t, 1800, 0.55, "sine", 0.16, null, { slide: 300 }); noise(t, 0.3, 0.15, 2500); break;
        case "touche": [1047, 1319].forEach((f, i) => note(t + i * 0.07, f, 0.1, "square", 0.1)); break;
        case "clonk": note(t, 180, 0.12, "square", 0.22, null, { slide: 90 }); note(t, 560, 0.08, "square", 0.08); noise(t, 0.1, 0.22, 700, null, true); break;
        case "charge1": note(t, 880, 0.1, "square", 0.1); note(t + 0.06, 1175, 0.12, "square", 0.1); break;
        case "charge2": note(t, 1175, 0.1, "square", 0.12); note(t + 0.06, 1568, 0.14, "square", 0.12); break;
        case "land": noise(t, 0.14, 0.22, 200, null, true); note(t, 110, 0.12, "triangle", 0.3, null, { slide: 60 }); break;
        case "siren": note(t, 880, 0.22, "square", 0.12, null, { slide: 660 }); note(t + 0.22, 660, 0.22, "square", 0.12, null, { slide: 880 }); break;
        case "pass": note(t, 1319, 0.07, "square", 0.08); note(t + 0.06, 1760, 0.1, "square", 0.08); break;
        case "get": [784, 988, 1319].forEach((f, i) => note(t + i * 0.06, f, 0.12, "square", 0.15)); break;
        case "boost": noise(t, 0.6, 0.4, 400); note(t, 200, 0.5, "sawtooth", 0.15, null, { slide: 900 }); break;
        case "mini": note(t, 500, 0.25, "square", 0.12, null, { slide: 1400 }); break;
        case "hit": note(t, 600, 0.6, "square", 0.2, null, { slide: 90 }); noise(t, 0.2, 0.3, 800); break;
        case "throw": note(t, 300, 0.15, "triangle", 0.25, null, { slide: 700 }); break;
        case "drop": note(t, 500, 0.12, "triangle", 0.2, null, { slide: 200 }); break;
        case "boom": noise(t, 0.9, 0.55, 300, null, true); note(t, 120, 0.7, "sawtooth", 0.3, null, { slide: 30 }); break;
        case "zap": for (let i = 0; i < 6; i++) note(t + i * 0.04, 2000 - i * 250, 0.08, "sawtooth", 0.12); noise(t, 0.4, 0.3, 3000); break;
        case "star": [0, 4, 7, 12, 7, 4].forEach((x, i) => note(t + i * 0.07, mtof(72 + x), 0.08, "square", 0.06)); break;
        case "ink": noise(t, 0.5, 0.4, 200, null, true); break;
        case "lap": note(t, 988, 0.12, "square", 0.2); note(t + 0.12, 1319, 0.25, "square", 0.2); break;
        case "final": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(t + i * 0.1, f, 0.14, "square", 0.18)); break;
        case "finish": [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note(t + i * 0.09, f, 0.3, "square", 0.17)); note(t + 0.6, 1047, 0.8, "triangle", 0.25); break;
        case "bump": noise(t, 0.12, 0.35, 150, null, true); break;
        case "fall": note(t, 900, 1.0, "triangle", 0.2, null, { slide: 80 }); break;
        case "ui": note(t, 1046, 0.06, "square", 0.1); break;
        case "rocket": noise(t, 1.2, 0.5, 200); break;
        case "intro": [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => note(t + i * 0.13, f, i === 6 ? 0.9 : 0.16, "square", 0.17)); note(t + 0.78, 262, 1.0, "triangle", 0.25); break;
        case "klaxon": [330, 415, 494].forEach((f) => note(t, f, 0.7, "sawtooth", 0.12)); noise(t, 0.4, 0.3, 300, null, true); break;
        case "glide": noise(t, 1.1, 0.16, 900); note(t, 523, 0.12, "triangle", 0.08); note(t + 0.1, 784, 0.12, "triangle", 0.08); note(t + 0.2, 1047, 0.3, "triangle", 0.08); break;
        case "coin": note(t, 988, 0.06, "square", 0.08); note(t + 0.06, 1319, 0.16, "square", 0.08); break;
        case "aspi": noise(t, 0.7, 0.18, 1200); note(t, 400, 0.6, "sine", 0.08, null, { slide: 1100 }); break;
        case "charge3": note(t, 1568, 0.1, "square", 0.12); note(t + 0.06, 2093, 0.16, "square", 0.12); break;
        case "light": note(t, 660, 0.25, "square", 0.22); break;
        case "yay": {
          // petit « you-hou ! » discret quand on touche un adversaire
          const c = A.ctx; [[0, 0.15, 340, 440, [320, 900, 2400]], [0.16, 0.24, 500, 400, [520, 1150, 2500]]].forEach(([o, d, f0, f1, fm]) => {
            const os = c.createOscillator(), g = c.createGain(); os.type = "sawtooth"; os.frequency.setValueAtTime(f0, t + o); os.frequency.linearRampToValueAtTime(f1, t + o + d);
            g.gain.setValueAtTime(0.0001, t + o); g.gain.exponentialRampToValueAtTime(0.045, t + o + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + o + d);
            fm.forEach((F, j) => { const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = F; bp.Q.value = 7; const gg = c.createGain(); gg.gain.value = [1, 0.7, 0.25][j]; os.connect(bp); bp.connect(gg); gg.connect(g); });
            g.connect(A.sfx); os.start(t + o); os.stop(t + o + d + 0.05); });
          break;
        }
        case "cheer": {
          // foule : souffle filtré qui monte, applaudissements et « wouhou »
          const src = A.ctx.createBufferSource(), bp = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
          src.buffer = A.noise; src.loop = true; bp.type = "bandpass"; bp.frequency.value = 1400; bp.Q.value = 0.7;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
          src.connect(bp); bp.connect(g); g.connect(A.sfx); src.start(t); src.stop(t + 1.9);
          for (let i = 0; i < 16; i++) noise(t + Math.random() * 1.4, 0.03, 0.2 + Math.random() * 0.15, 1800);
          for (let i = 0; i < 4; i++) { const f0 = 500 + Math.random() * 400, tt = t + Math.random() * 0.6; note(tt, f0, 0.5, "sawtooth", 0.025, null, { slide: f0 * 1.6 }); }
          break;
        }
      }
    }
  };
})();
