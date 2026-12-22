// Bruits de la ville, synthétisés et doux : cloches, sonnette, saut, vagues au loin. Se taisent avec le bouton « Son » du kit.
import { sons } from "../commun/kit/sons.js";
let ctx = null, sortie = null, mer = null;
function pret() { if (sons.muet() || !sons.pret()) { if (sortie) sortie.gain.value = 0; return false; } if (!ctx) { ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); sortie = ctx.createGain(); const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 5200; sortie.connect(f); f.connect(ctx.destination); } if (ctx.state !== "running") ctx.resume().catch(() => {}); sortie.gain.value = 0.13; return true; }
function note(f, t, d, v, type = "sine", vers = 0) { const o = ctx.createOscillator(), g = ctx.createGain(), a = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (vers) o.frequency.exponentialRampToValueAtTime(vers, a + d); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(v, a + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, a + d); o.connect(g); g.connect(sortie); o.start(a); o.stop(a + d + 0.05); }
const coup = (f, t, v) => [[0.5, 0.5, 3.4], [1, 0.8, 2.8], [1.19, 0.35, 1.9], [1.5, 0.3, 1.6], [2, 0.4, 1.2], [2.74, 0.16, 0.7]].forEach(([k, a, d]) => note(f * k, t, d, a * v));
export const bruits = {
  /** Volée de cloches : deux cloches qui se répondent ; n coups. */
  cloches(n = 8, v = 0.7) { if (!pret()) return; for (let i = 0; i < n; i++) coup(i % 2 ? 392 : 523.25, i * 0.52, v * (0.75 + 0.25 * Math.sin(i))); },
  heure() { if (pret()) coup(392, 0, 0.45); },
  sonnette(h = 0) { if (!pret()) return; const f = 1760 * 2 ** (h / 12); for (const t of [0, 0.07, 0.24, 0.31]) { note(f, t, 0.28, 0.32); note(f * 2.4, t, 0.12, 0.1); } },
  trompe(h = 0) { if (!pret()) return; const f = 196 * 2 ** (h / 12); for (const t of [0, 0.19]) { note(f, t, 0.15, 0.4, "triangle"); note(f * 1.5, t, 0.13, 0.16, "triangle"); } },
  saut(h = 0) { if (pret()) note(300 * 2 ** (h / 12), 0, 0.16, 0.25, "sine", 620 * 2 ** (h / 12)); },
  fossile(n = 0) { if (pret()) [0, 4, 7, 11].forEach((d, i) => note(659.25 * 2 ** ((d + (n % 5)) / 12), i * 0.07, 0.34, 0.34)); },
  coffre() { if (pret()) [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => { note(392 * 2 ** (d / 12), i * 0.11, 0.6, 0.38, "triangle"); note(196 * 2 ** (d / 12), i * 0.11, 0.5, 0.2); }); },
  /** Ressac : proximité de 0 (en ville) à 1 (les pieds dans l'eau). */
  ressac(p) {
    if (!pret()) return;
    if (!mer) { const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.12; x[i] = l; } for (let i = 0; i < 4000; i++) x[i] = x[i] * i / 4000 + x[n - 4000 + i] * (1 - i / 4000); const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ctx.sampleRate; mer = ctx.createGain(); mer.gain.value = 0; const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createGain(); o.frequency.value = 0.13; g.gain.value = 0.35; w.gain.value = 0.65; o.connect(g); g.connect(w.gain); s.connect(w); w.connect(mer); mer.connect(sortie); s.start(); o.start(); }
    mer.gain.setTargetAtTime(1.1 * p * p, ctx.currentTime, 0.8);
  },
  silence() { if (mer) mer.gain.setTargetAtTime(0, ctx.currentTime, 0.3); }
};
