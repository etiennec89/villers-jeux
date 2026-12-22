/* Sons doux synthétisés (WebAudio) : aucun fichier, aucune œuvre existante. Volume volontairement bas.
   Le navigateur n'autorise le son qu'après un geste sur la télé (clic, touche) : avant, jouer() ne fait rien. */
const VOLUME = 0.16;
let ctx = null, sortie = null, muet = false; const abonnes = [];
try { muet = localStorage.getItem("villers_muet") === "1"; } catch (e) { /* */ }

function contexte() {
  if (!ctx) {
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null;
    ctx = new A(); ctx.addEventListener("statechange", () => abonnes.forEach((f) => f())); sortie = ctx.createGain(); sortie.gain.value = muet ? 0 : VOLUME;
    const comp = ctx.createDynamicsCompressor(), doux = ctx.createBiquadFilter(); doux.type = "lowpass"; doux.frequency.value = 6500; // rien de strident
    sortie.connect(doux); doux.connect(comp); comp.connect(ctx.destination);
  }
  return ctx;
}
/* une note : f en Hz, t = début (s), d = durée, v = volume 0..1, vers = fréquence d'arrivée */
function note(f, t, d, v = 0.6, type = "triangle", vers) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, t0); if (vers) o.frequency.exponentialRampToValueAtTime(vers, t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g); g.connect(sortie); o.start(t0); o.stop(t0 + d + 0.03);
}
function souffle(t, d, v, f1, f2) { // bruit filtré : vague, vent
  const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + t; s.buffer = b; fl.type = "bandpass"; fl.Q.value = 0.7;
  fl.frequency.setValueAtTime(f1, t0); fl.frequency.linearRampToValueAtTime(f2, t0 + d); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + d * 0.35); g.gain.linearRampToValueAtTime(0.0001, t0 + d);
  s.connect(fl); fl.connect(g); g.connect(sortie); s.start(t0);
}
const DO = 523.25, N = (d) => DO * 2 ** (d / 12);
const SONS = {
  clic: (h) => note(N(7 + h), 0, 0.07, 0.35),
  arrivee: (h) => { note(N(0 + h), 0, 0.16, 0.5); note(N(7 + h), 0.09, 0.26, 0.5); },
  depart: () => { note(N(3), 0, 0.16, 0.35); note(N(-4), 0.1, 0.26, 0.35); },
  lancer: () => { [0, 4, 7, 12].forEach((d, i) => note(N(d), i * 0.08, 0.28, 0.5)); souffle(0, 0.9, 0.35, 400, 1600); },
  tic: (h) => note(N(12 + h), 0, 0.05, 0.3, "sine"),
  tac: (h) => note(N(19 + h), 0, 0.09, 0.5, "sine"),
  temps: () => { note(N(7), 0, 0.2, 0.5); note(N(0), 0.16, 0.4, 0.5); },
  bien: (h) => { note(N(4 + h), 0, 0.14, 0.5); note(N(9 + h), 0.09, 0.14, 0.5); note(N(12 + h), 0.18, 0.34, 0.5); },
  rate: () => { note(N(-5), 0, 0.2, 0.4, "triangle", N(-8)); note(N(-9), 0.17, 0.36, 0.4, "triangle", N(-13)); },
  point: (h) => note(N(12 + h), 0, 0.14, 0.4, "sine", N(16 + h)),
  surprise: () => { [0, 3, 6, 9, 12].forEach((d, i) => note(N(d), i * 0.05, 0.16, 0.35)); },
  tambour: () => { for (let i = 0; i < 14; i++) note(110, i * 0.065, 0.09, 0.2 + i * 0.03, "sine", 70); },
  vague: () => souffle(0, 2.2, 0.5, 300, 900),
  podium: () => { [[0, 0], [4, 0.14], [7, 0.28], [12, 0.42], [7, 0.62], [12, 0.76]].forEach(([d, t]) => { note(N(d), t, 0.34, 0.45); note(N(d - 12), t, 0.34, 0.25, "sine"); }); }
};
export const sons = {
  noms: Object.keys(SONS),
  /* jouer("bien") ; hauteur = décalage en demi-tons */
  jouer(nom, hauteur = 0) { if (muet || !SONS[nom]) return false; const c = contexte(); if (!c || c.state !== "running") { if (c) c.resume().catch(() => {}); return false; } SONS[nom](hauteur); return true; },
  debloquer() { const c = contexte(); if (c && c.state !== "running") c.resume().catch(() => {}); },
  surChangement: (f) => abonnes.push(f), // le navigateur vient d'autoriser (ou de suspendre) le son
  pret: () => !!ctx && ctx.state === "running",
  muet: () => muet,
  basculer() { muet = !muet; try { localStorage.setItem("villers_muet", muet ? "1" : "0"); } catch (e) { /* */ } if (sortie) sortie.gain.value = muet ? 0 : VOLUME; return muet; }
};
