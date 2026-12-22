/* Orgue et cloches de la cérémonie, fabriqués sur place (WebAudio) : aucun fichier, aucune œuvre existante. Les trois airs (entrée, prière,
   sortie) sont composés pour ce jeu. Volume bas, comme les autres sons ; le bouton « Son » du kit coupe tout.

     const O = creerMusique({ muet: () => bool }) ; O.debloquer() ; O.air("entree" | "priere" | "sortie" | null) ; O.cloches(0..1) ; O.tinte() ; O.pause(bool) ; O.maj() */
const VOLUME = 0.09, NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hauteur = (n) => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
/* un air = mesures [basse, accord, mélodie « note:temps »] ; tempo en temps par minute. Écrits pour ce jeu. */
export const AIRS = {
  entree: { tempo: 78, jeux: [1, 0.55, 0.3, 0.16, 0.1], force: 0.95, mesures: [
    ["D3", "F#4 A4", "D5:1.5 E5:0.5 F#5:1 A5:1"], ["B2", "F#4 B4", "F#5:1.5 E5:0.5 D5:2"], ["G2", "G4 B4", "B4:1 D5:1 G5:1.5 F#5:0.5"], ["A2", "E4 A4", "E5:3 A4:1"],
    ["D3", "F#4 A4", "F#5:1.5 G5:0.5 A5:1 D5:1"], ["G2", "G4 D5", "B5:1.5 A5:0.5 G5:1 E5:1"], ["A2", "G4 C#5", "F#5:1 E5:1 C#5:1 E5:1"], ["D3", "F#4 A4", "D5:4"]] },
  priere: { tempo: 58, jeux: [1, 0.28, 0.08], force: 0.6, mesures: [
    ["G2", "D4 G4", "B4:2 A4:1 G4:1"], ["E3", "E4 G4", "G4:1 A4:1 B4:2"], ["C3", "E4 G4", "C5:1.5 B4:0.5 A4:1 G4:1"], ["D3", "D4 F#4", "A4:4"],
    ["E3", "G4 B4", "B4:1 D5:1 E5:2"], ["C3", "E4 A4", "D5:1 C5:1 A4:2"], ["D3", "F#4 C5", "B4:1 A4:2 F#4:1"], ["G2", "D4 G4", "G4:4"]] },
  sortie: { tempo: 116, jeux: [1, 0.7, 0.45, 0.26, 0.16, 0.08], force: 0.9, mesures: [
    ["C3", "E4 G4", "G5:0.5 E5:0.5 C5:0.5 E5:0.5 G5:1 C5:1"], ["F2", "F4 A4", "A5:0.5 F5:0.5 C5:0.5 F5:0.5 A5:2"], ["G2", "F4 B4", "B5:0.5 A5:0.5 G5:0.5 F5:0.5 D5:1 G5:1"], ["C3", "E4 G4", "E5:1 G5:1 C5:2"],
    ["A2", "E4 A4", "C5:0.5 E5:0.5 A5:1 G5:0.5 E5:0.5 C5:1"], ["F2", "F4 A4", "A5:1 G5:0.5 F5:0.5 E5:1 D5:1"], ["G2", "D4 G4", "B4:0.5 D5:0.5 G5:0.5 B5:0.5 A5:1 F5:1"], ["C3", "E4 G4", "E5:1 D5:1 C5:2"]] }
};
export const lire = (m) => m.split(" ").map((x) => { const [n, d] = x.split(":"); return { n, d: +d }; });
const PARTIELS = [[0.5, 0.5, 9], [1, 0.75, 6.5], [1.19, 0.5, 4.5], [1.5, 0.3, 3.4], [2, 0.55, 3], [2.52, 0.22, 1.8], [2.67, 0.18, 1.6], [3.01, 0.14, 1.2], [4.16, 0.07, 0.8]]; // partiels d'une cloche : grave, prime, tierce mineure, quinte…

export function creerMusique({ muet = () => false } = {}) {
  let c = null, sortie = null, orgue = null, echo = null, air = null, k = 0, quand = 0, voix = null, elan = 0, prochaine = [0, 0.45, 0.9], enPause = false;
  function contexte() {
    if (c) return c; const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; c = new A(); sortie = c.createGain(); sortie.gain.value = muet() ? 0 : VOLUME; const doux = c.createBiquadFilter(), comp = c.createDynamicsCompressor(); doux.type = "lowpass"; doux.frequency.value = 5200; sortie.connect(doux); doux.connect(comp); comp.connect(c.destination);
    // écho d'une grande nef : trois secondes de souffle qui s'éteint
    const n = Math.floor(c.sampleRate * 3), b = c.createBuffer(2, n, c.sampleRate); for (let v = 0; v < 2; v++) { const x = b.getChannelData(v); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * 0.35; x[i] = l * Math.pow(1 - i / n, 3.2); } }
    echo = c.createConvolver(); echo.buffer = b; const g = c.createGain(); g.gain.value = 0.55; echo.connect(g); g.connect(sortie); orgue = c.createGain(); orgue.gain.value = 1; orgue.connect(sortie); orgue.connect(echo); return c;
  }
  const pret = () => !!c && c.state === "running";
  function tuyau(f, t, d, v, jeux, dest) { // une touche : harmoniques en sinus, attaque molle, fin douce
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.07); g.gain.setValueAtTime(v, t + Math.max(0.08, d - 0.05)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.14); g.connect(dest);
    jeux.forEach((a, i) => { const h = [1, 2, 3, 4, 6, 8][i]; if (f * h > 6000) return; const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f * h; o.detune.value = (i % 2 ? 2.5 : -2); q.gain.value = a; o.connect(q); q.connect(g); o.start(t); o.stop(t + d + 0.2); });
  }
  function mesure(A, i, t) {
    const b = 60 / A.tempo, [basse, accord, chant] = A.mesures[i % A.mesures.length]; tuyau(hauteur(basse), t, b * 4, 0.2 * A.force, [1, 0.4, 0.12], voix); tuyau(hauteur(basse) / 2, t, b * 4, 0.16 * A.force, [1], voix);
    for (const n of accord.split(" ")) tuyau(hauteur(n), t, b * 4, 0.085 * A.force, A.jeux.slice(0, 3), voix); let x = t; for (const { n, d } of lire(chant)) { tuyau(hauteur(n), x, b * d, 0.15 * A.force, A.jeux, voix); x += b * d; } return b * 4;
  }
  function cloche(f, t, v) { for (const [r, a, d] of PARTIELS) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(orgue); o.start(t); o.stop(t + d + 0.05); } }
  const CLOCHES = [[196, 1.38], [246.9, 1.17], [293.7, 1.03]]; // sol, si, ré : trois cloches, chacune à son allure
  return {
    debloquer() { const x = contexte(); if (x && x.state !== "running" && !enPause) x.resume().catch(() => {}); }, pret,
    air(nom) { if (!contexte() || air === nom) return; air = nom; if (voix) { const v = voix; v.gain.cancelScheduledValues(c.currentTime); v.gain.setTargetAtTime(0, c.currentTime, 0.5); setTimeout(() => v.disconnect(), 4000); voix = null; } if (nom) { voix = c.createGain(); voix.gain.value = 1; voix.connect(orgue); k = 0; quand = c.currentTime + 0.15; } },
    cloches(x) { if (x > 0 && elan <= 0 && c) prochaine = CLOCHES.map((_, i) => c.currentTime + 0.1 + i * 0.5); elan = x; },
    tinte() { if (pret() && !muet()) cloche(CLOCHES[Math.floor(Math.random() * 3)][0] * 2, c.currentTime, 0.12); },
    pause(oui) { enPause = oui; if (c) (oui ? c.suspend() : c.resume()).catch(() => {}); },
    maj() {
      if (!c) return; sortie.gain.setTargetAtTime(muet() ? 0 : VOLUME, c.currentTime, 0.05); if (!pret()) return;
      if (air && voix && c.currentTime > quand - 0.6) { if (quand < c.currentTime) quand = c.currentTime + 0.05; quand += mesure(AIRS[air], k++, quand); }
      if (elan > 0) prochaine.forEach((q, i) => { if (c.currentTime > q - 0.25) { const t = Math.max(q, c.currentTime); cloche(CLOCHES[i][0], t, 0.17 * elan); prochaine[i] = t + CLOCHES[i][1] * (0.97 + Math.random() * 0.06); } });
    },
    fermer() { air = null; elan = 0; if (c) c.close().catch(() => {}); c = null; voix = null; }, etat: () => ({ air, elan, pret: pret() })
  };
}
