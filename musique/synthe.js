/* Notre synthétiseur : joue un arrangement (partition.js) dans un OfflineAudioContext et rend un AudioBuffer.
   Tout est fabriqué ici, aucun échantillon. Le rendu complet permet de mesurer le volume, de reprendre après un buzz
   exactement où l'on s'était arrêté, et de retourner le son pour l'arrangement « à l'envers ». */
import { arranger, ARRANGEMENTS } from "./partition.js";
const F = 44100, hz = (m) => 440 * 2 ** ((m - 69) / 12);

function bruit(c) { const b = c.createBuffer(1, F, F), x = b.getChannelData(0); let s = 1234567; for (let i = 0; i < F; i++) { s = (s * 16807) % 2147483647; x[i] = s / 1073741823.5 - 1; } return b; }
/* corde pincée (Karplus-Strong), calculée une fois par hauteur */
function corde(c, m, cache) {
  if (cache.has(m)) return cache.get(m);
  const n = Math.floor(F * 1.5), b = c.createBuffer(1, n, F), x = b.getChannelData(0), N = F / hz(m), L = Math.floor(N), fr = N - L, t = new Float32Array(L + 1); let s = m * 7919 + 1, av = 0;
  for (let i = 0; i <= L; i++) { s = (s * 16807) % 2147483647; const v = s / 1073741823.5 - 1; t[i] = av = av * 0.55 + v * 0.45; }
  let p = 0, d = 0; const perte = m > 72 ? 0.985 : 0.992;
  for (let i = 0; i < n; i++) { const a = t[p], q = t[(p + 1) % (L + 1)], v = a * (1 - fr) + q * fr; x[i] = a; t[p] = d = (v * 0.5 + d * 0.5) * perte; p = (p + 1) % (L + 1); }
  cache.set(m, b); return b;
}

function joueNote(c, out, e, K) {
  const t = e.t + 0.03, f = hz(e.m), d = e.d, g = c.createGain(), G = g.gain; g.connect(out);
  const osc = (type, freq, vol, fin, detune) => { const o = c.createOscillator(), k = c.createGain(); if (typeof type === "string") o.type = type; else o.setPeriodicWave(type); o.frequency.value = freq; if (detune) o.detune.value = detune; k.gain.value = vol; o.connect(k); k.connect(g); o.start(t); o.stop(fin); return { o, k }; };
  const tenue = (att, rel, v) => { const fin = t + Math.max(att + 0.02, d - 0.02); G.setValueAtTime(0, t); G.linearRampToValueAtTime(v, t + att); G.setValueAtTime(v, fin); G.linearRampToValueAtTime(0, fin + rel); return fin + rel + 0.01; };
  const frappe = (v, dec) => { G.setValueAtTime(0, t); G.linearRampToValueAtTime(v, t + 0.003); G.exponentialRampToValueAtTime(0.0005, t + dec); return t + dec + 0.01; };
  const souffle = (type, freq, v, dec) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(); s.buffer = K.bruit; fl.type = type; fl.frequency.value = freq; s.connect(fl); fl.connect(g); G.setValueAtTime(v, t); G.exponentialRampToValueAtTime(0.0005, t + dec); s.start(t, (e.t * 7.3) % 0.7, dec + 0.02); };
  switch (e.i) {
    case "boite": { const dec = 0.7 + 60 / e.m, fin = frappe(e.v * 0.5, dec); osc("sine", f, 1, fin); const a = osc("sine", f * 4.02, 0.32, t + 0.4); a.k.gain.setTargetAtTime(0, t, 0.09); const b = osc("sine", Math.min(f * 9.1, 12000), 0.1, t + 0.12); b.k.gain.setTargetAtTime(0, t, 0.025); break; }
    case "accordeon": { const fin = tenue(0.035, 0.06, e.v * 0.3); osc(K.anche, f, 0.6, fin, -7); osc(K.anche, f, 0.6, fin, 8); if (e.melodie) osc(K.anche, f / 2, 0.25, fin); break; }
    case "cuivre": { const fin = tenue(0.03, 0.05, e.v * 0.34), fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.Q.value = 0.8; fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(Math.min(f * 5, 5200), t + 0.06); fl.frequency.setTargetAtTime(Math.min(f * 3, 3400), t + 0.08, 0.12); g.disconnect(); g.connect(fl); fl.connect(out); osc("sawtooth", f, 0.7, fin, -4); osc("sawtooth", f, 0.5, fin, 5); break; }
    case "tuba": { const fin = tenue(0.02, 0.05, e.v * 0.6); osc("triangle", f, 1, fin); osc("sine", f * 2, 0.35, fin); break; }
    case "carre": { const fin = tenue(0.004, 0.02, e.v * 0.24); if (e.melodie) G.setTargetAtTime(e.v * 0.16, t + 0.05, 0.12); osc(e.melodie ? K.quart : "square", f, 0.8, fin); break; }
    case "triangle": { const fin = tenue(0.004, 0.02, e.v * 0.6); osc("triangle", f, 1, fin); break; }
    case "orgue": { const fin = tenue(0.09, 0.25, e.v * 0.4); [[1, 0.8], [2, 0.45], [3, 0.22], [4, 0.15], [0.5, 0.3]].forEach(([k, v]) => osc("sine", f * k, v, fin, k * 1.5 - 3)); break; }
    case "corde": { const s = c.createBufferSource(); s.buffer = corde(c, e.m, K.cordes); s.connect(g); const l = Math.min(1.45, Math.max(0.35, d * 1.3)); G.setValueAtTime(e.v * 1.5, t); G.setValueAtTime(e.v * 1.5, t + l * 0.7); G.linearRampToValueAtTime(0, t + l); s.start(t); s.stop(t + l + 0.02); break; }
    case "caisse": { const fin = frappe(e.v * 0.9, 0.22), o = osc("sine", 110, 1, fin).o; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12); break; }
    case "froisse": souffle("highpass", 5200, e.v * 0.35, 0.07); break;
    case "tape": souffle("bandpass", 900, e.v * 0.8, 0.06); break;
    default: osc("sine", f, 1, tenue(0.01, 0.05, e.v * 0.4));
  }
}

/* max : durée voulue en secondes (l'extrait s'arrête en fondu). → AudioBuffer mono */
export async function rendre(air, style, max = 34) {
  const A = ARRANGEMENTS[style], r = arranger(air, style), limite = A.envers ? Math.min(max, 15) : max, total = Math.min(r.duree, limite) + 0.9;
  const c = new OfflineAudioContext(1, Math.ceil(total * F), F), out = c.createGain(), K = { bruit: bruit(c), cordes: new Map() };
  const harm = (l) => { const im = new Float32Array(l.length + 1); l.forEach((v, i) => { im[i + 1] = v; }); return c.createPeriodicWave(new Float32Array(l.length + 1), im); };
  K.anche = harm([1, 0.75, 0.6, 0.42, 0.36, 0.22, 0.16, 0.1, 0.07, 0.04]); K.quart = harm(Array.from({ length: 22 }, (_, i) => (Math.sin(((i + 1) * Math.PI) / 4) * 2) / ((i + 1) * Math.PI) * 1.6));
  const doux = c.createBiquadFilter(); doux.type = "lowpass"; doux.frequency.value = style === "bits" ? 7000 : 8500; out.connect(doux); doux.connect(c.destination);
  if (style !== "bits") { const n = Math.floor(F * 0.9), ir = c.createBuffer(1, n, F), x = ir.getChannelData(0), b = K.bruit.getChannelData(0); for (let i = 0; i < n; i++) x[i] = b[(i * 3) % F] * Math.exp((-6 * i) / n) * 0.05; const conv = c.createConvolver(), w = c.createGain(); conv.normalize = false; conv.buffer = ir; w.gain.value = style === "ralenti" || style === "boite" || style === "envers" ? 0.55 : 0.28; out.connect(conv); conv.connect(w); w.connect(doux); }
  if (r.duree > limite) { out.gain.setValueAtTime(1, limite - 0.6); out.gain.linearRampToValueAtTime(0, limite + 0.4); }
  for (const e of r.evts) if (e.t < limite) joueNote(c, out, e, K);
  const buf = await c.startRendering(); if (A.envers) buf.getChannelData(0).reverse(); return buf;
}
