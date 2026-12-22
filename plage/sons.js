/* Une petite musique de plage, inventée et jouée par le navigateur (cordes pincées et contretemps), tout doucement.
   musique.jouer(allure) la lance ou la garde, musique.arreter() la coupe net : c'est ainsi que l'on joue aux serviettes musicales. */
import { sons } from "../commun/kit/sons.js";
const VOL = 0.05, ACC = [[0, 4, 7, 12], [9, 12, 16, 21], [5, 9, 12, 17], [7, 11, 14, 19]], MEL = [12, null, 16, 19, null, 16, 14, null, 12, null, 14, 16, null, 14, 9, null, 9, null, 12, 17, null, 16, 14, null, 11, 14, null, 19, 17, null, 14, null];
let ctx = null, sortie = null, minut = null, pas = 0, quand = 0, vite = 1, fort = 1;
function corde(f, t, v, d = 0.5) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + d + 0.02); }
const N = (d) => 261.63 * 2 ** (d / 12);
function semer() { if (!ctx || ctx.state !== "running") return; if (quand < ctx.currentTime) quand = ctx.currentTime + 0.05; while (quand < ctx.currentTime + 0.25) { const q = pas % 32, A = ACC[Math.floor(q / 8)]; if (q % 4 === 0) corde(N(A[q % 8 ? 2 : 0] - 12), quand, 0.5, 0.45); if (q % 4 === 2) A.forEach((d, i) => corde(N(d), quand + i * 0.012, 0.2, 0.22)); if (MEL[q] != null) corde(N(MEL[q]), quand, 0.42, 0.42); pas++; quand += 0.19 / vite; } }
export const musique = {
  jouer(v = 1, force = 1) { vite = v; if (sons.muet() || !sons.pret()) return musique.arreter(); if (minut && force === fort && ctx.state === "running") return; fort = force; if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; ctx = new A(); sortie = ctx.createGain(); sortie.gain.value = 0; sortie.connect(ctx.destination); } if (ctx.state !== "running") ctx.resume().catch(() => {}); sortie.gain.setTargetAtTime(VOL * force, ctx.currentTime, 0.04); if (!minut) { quand = 0; minut = setInterval(semer, 60); } },
  arreter() { if (!minut) return; clearInterval(minut); minut = null; if (sortie) sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.02); },
  get joue() { return !!minut; }
};
