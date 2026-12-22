/* Tout le son du blind test sort d'ici, donc de la télé : volume égalisé (sonie.js), limiteur, fondus, analyseur pour l'image.
   Une « source » préparée est { jouer(depuis), couper(), liberer() } : un air rendu par synthe.js, ou un fichier de l'hôte. */
import { rendre } from "./synthe.js"; import { sonie, gainPour, crete, enveloppe, choisirDebut } from "./sonie.js"; import { AIR } from "./airs.js";
const NIVEAUX = [0.12, 0.22, 0.36, 0.55, 0.8]; // « sons pas forts » : on part du deuxième cran
let ctx = null, general = null, analyseur = null, cran = 1, donnees = null;
try { const c = +localStorage.getItem("villers_musique_volume"); if (c >= 1 && c <= 5) cran = c - 1; } catch (e) { /* */ }

function contexte() {
  if (ctx) return ctx; ctx = new AudioContext({ latencyHint: "interactive" });
  general = ctx.createGain(); general.gain.value = NIVEAUX[cran]; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
  analyseur = ctx.createAnalyser(); analyseur.fftSize = 2048; analyseur.smoothingTimeConstant = 0.72; analyseur.minDecibels = -78; analyseur.maxDecibels = -22; donnees = new Uint8Array(analyseur.frequencyBinCount);
  analyseur.connect(general); general.connect(lim); lim.connect(ctx.destination); return ctx; // l'image dépend de la musique, pas du volume choisi
}
export const son = {
  /* le navigateur exige un geste sur la télé avant le premier son ; false tant qu'il manque */
  async debloquer() { const c = contexte(); if (c.state !== "running") { c.resume().catch(() => {}); await new Promise((r) => setTimeout(r, 60)); } return c.state === "running"; },
  pret: () => !!ctx && ctx.state === "running",
  retard: () => (ctx ? Math.min(0.3, (ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000 : 0), // ms entre l'ordre et le haut-parleur
  volume(d) { if (d) { cran = Math.max(0, Math.min(NIVEAUX.length - 1, cran + d)); try { localStorage.setItem("villers_musique_volume", cran + 1); } catch (e) { /* */ } if (general) general.gain.setTargetAtTime(NIVEAUX[cran], ctx.currentTime, 0.05); } return cran + 1; },
  crans: NIVEAUX.length,
  /* n bandes de 0 à 1, des graves aux aigus */
  bandes(n) { const r = new Array(n).fill(0); if (!analyseur) return r; analyseur.getByteFrequencyData(donnees); const f = ctx.sampleRate / analyseur.fftSize; for (let i = 0; i < n; i++) { const a = Math.floor(70 * (110 ** (i / n)) / f), b = Math.max(a + 1, Math.ceil(70 * (110 ** ((i + 1) / n)) / f)); let m = 0; for (let k = a; k < b && k < donnees.length; k++) m = Math.max(m, donnees[k]); r[i] = m / 255; } return r; }
};

function voie(gain) { const c = contexte(), g = c.createGain(); g.gain.value = 0; g.connect(analyseur); return { g, ouvrir(ms = 25) { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(gain, t + ms / 1000); }, fermer(ms = 90) { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + ms / 1000); } }; }

const rendus = new Map(); // les derniers airs rendus : on réécoute souvent le même à la révélation
/* le rendu prend de 1 à 10 s selon la machine : on l'avance pendant la révélation précédente */
export function rendreAvance(id, style) {
  const cle = id + "/" + style; let r = rendus.get(cle); if (r) return r;
  r = rendre(AIR[id], style).then((buf) => { const x = [buf.getChannelData(0)], l = sonie(x, buf.sampleRate); return { buf, gain: gainPour(l, crete(x)), lufs: l }; });
  rendus.set(cle, r); r.catch(() => rendus.delete(cle)); if (rendus.size > 4) rendus.delete(rendus.keys().next().value); return r;
}
export async function preparerAir(id, style) {
  const r = await rendreAvance(id, style);
  const c = contexte(), v = voie(r.gain); let s = null, depart = 0, pos = 0;
  const S = {
    duree: r.buf.duration, gain: r.gain, lufs: r.lufs,
    jouer(depuis = pos) { S.couper(0); s = c.createBufferSource(); s.buffer = r.buf; s.loop = true; s.connect(v.g); pos = depuis % r.buf.duration; depart = c.currentTime; s.start(0, pos); v.ouvrir(); },
    couper(ms = 90) { if (!s) return; pos = (pos + c.currentTime - depart) % r.buf.duration; const x = s; s = null; v.fermer(ms); try { x.stop(c.currentTime + ms / 1000 + 0.02); } catch (e) { /* */ } },
    liberer() { S.couper(); setTimeout(() => v.g.disconnect(), 300); }
  };
  return S;
}

/* un fichier de l'hôte : lu sur place par le navigateur, jamais copié. Le décodage à 8 kHz ne sert qu'à mesurer. */
export async function preparerFichier(fichier, besoin, alea = Math.random) {
  const c = contexte(), url = URL.createObjectURL(fichier), a = new Audio(); a.preload = "auto"; a.src = url;
  let gain = 1, debut = null, duree = 0;
  try {
    await new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error("trop long")), 6000); a.addEventListener("loadedmetadata", () => { clearTimeout(t); ok(); }, { once: true }); a.addEventListener("error", () => { clearTimeout(t); ko(new Error("illisible")); }, { once: true }); });
    duree = isFinite(a.duration) ? a.duration : 0;
    if (fichier.size < 60e6) { try { const b = await new OfflineAudioContext(1, 8, 8000).decodeAudioData(await fichier.arrayBuffer()), x = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)); duree = b.duration; gain = gainPour(sonie(x, b.sampleRate), crete(x)); debut = choisirDebut(enveloppe(x, b.sampleRate), 0.5, besoin, alea); } catch (e) { /* mesure impossible : on lit quand même */ } }
    if (debut == null) debut = duree > besoin * 1.5 ? duree * (0.15 + 0.35 * alea()) : 0;
  } catch (e) { a.removeAttribute("src"); URL.revokeObjectURL(url); throw e; }
  const v = voie(gain); c.createMediaElementSource(a).connect(v.g); let pos = 0, arret = null; a.currentTime = debut;
  a.addEventListener("ended", () => { a.currentTime = debut < duree - 1 ? debut : 0; a.play().catch(() => {}); }); // plus court que la manche : il recommence
  const S = {
    duree, gain, debut,
    jouer(depuis = pos) { clearTimeout(arret); const t = debut + depuis; if (Math.abs(a.currentTime - t) > 0.15) a.currentTime = t < duree - 1 || !duree ? t : debut; a.play().then(() => v.ouvrir(60)).catch(() => {}); },
    couper(ms = 90) { if (a.paused) return; v.fermer(ms); pos = Math.max(0, a.currentTime - debut); clearTimeout(arret); arret = setTimeout(() => a.pause(), ms + 20); },
    liberer() { S.couper(); setTimeout(() => { a.pause(); a.removeAttribute("src"); a.load(); URL.revokeObjectURL(url); v.g.disconnect(); }, 400); }
  };
  return S;
}
