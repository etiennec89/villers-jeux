/* Acier, bois, grains et ressac. Aucun son enregistré ; niveau volontairement doux. */
import { sons } from '../commun/kit/sons.js';
export function creerSons() {
  let ctx, sortie, bruit, gainRoule, fond, ferme = false;
  const vivants = new Set();
  function ouvrir() {
    if (ferme || sons.muet() || !sons.pret()) return false;
    if (!ctx) {
      const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false;
      ctx = new A(); sortie = ctx.createGain(); sortie.gain.value = 0.045; sortie.connect(ctx.destination);
      bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const a = bruit.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  }
  function suivre(s) { vivants.add(s); s.onended = () => { vivants.delete(s); s.disconnect(); }; }
  function note(f, d, v) {
    const s = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; s.type = 'sine'; s.frequency.value = f;
    g.gain.setValueAtTime(Math.max(.0001, v), t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(sortie); suivre(s); s.start(); s.stop(t + d);
  }
  function grains(f, d, v, boucle = false) {
    const s = ctx.createBufferSource(), filtre = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; s.loop = boucle; filtre.type = 'lowpass'; filtre.frequency.value = f; g.gain.value = v;
    s.connect(filtre); filtre.connect(g); g.connect(sortie); suivre(s); s.start(); if (!boucle) { g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + d); s.stop(ctx.currentTime + d); } return { s, g };
  }
  const veille = setInterval(() => { if (sortie) sortie.gain.setTargetAtTime(sons.muet() ? 0 : .045, ctx.currentTime, .02); }, 100);
  return {
    evenement(e, terrain, but = false) {
      if (!ouvrir()) return; const f = Math.min(1, Math.max(0, e.force || 0) / 5);
      if (e.type === 'choc') { if (but || e.a === 'but' || e.b === 'but') { note(480, .07, f); note(730, .035, f * .3); } else [980, 1613, 2247].forEach((hz, i) => note(hz, .22 - i * .055, f / (i + 1))); }
      if (e.type === 'rebond') grains(terrain === 'plage' ? 650 : terrain === 'place' ? 2400 : 1400, .13, f * .5);
    },
    rouler(v) { if (!ouvrir()) return; if (!gainRoule) gainRoule = grains(850, 0, 0, true); gainRoule.g.gain.setTargetAtTime(Math.min(.22, Math.max(0, v) * .035), ctx.currentTime, .08); },
    ambiance(terrain) { if (!ouvrir() || fond) return; fond = grains(terrain === 'place' ? 3200 : 450, 0, terrain === 'place' ? .007 : .025, true); },
    fermer() { ferme = true; clearInterval(veille); for (const s of vivants) { try { s.stop(); } catch { /* déjà fini */ } } vivants.clear(); if (ctx) ctx.close().catch(() => {}); }
  };
}
