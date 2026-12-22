// Ce que ressent un joueur quand son téléphone a de la latence. node bagarre/outils/latence.mjs
// Un « joueur simulé » vise le bon moment sur l'image de la télé, avec l'imprécision d'un humain (écart type 35 ms) et un temps de
// réaction de 250 ± 45 ms quand il doit réagir ; son appui n'arrive au jeu qu'après la latence (aller simple, ± 8 ms).
//   bord     : courir puis sauter au bord d'une plateforme (il vise un appui 40 ms avant le bord)
//   garde    : ouvrir son parasol quand un adversaire arme un gros coup de frite
// « sans » = même jeu, tolérances fixes ; « avec » = tolérances et annonces allongées selon la latence mesurée (réglage du jeu).
import { creerPartie, avancer, regleLatence } from "../sim.js"; import { allongement } from "../regles.js"; import { pathToFileURL } from "node:url";
const ENVOL = { x: 1, y: 0, s: 0, t: 0, a: 0, sh: true, ah: false };
function rng(g) { return () => { let t = (g = (g + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const normale = (al, m, s) => m + s * Math.sqrt(-2 * Math.log(1 - al())) * Math.cos(2 * Math.PI * al());
const IMAGE = 25; // ms entre la simulation et l'image sur la télé (une image et demie), avec la télé en mode jeu
function neuf(ms, avec, n = 2) { const E = creerPartie({ joueurs: Array.from({ length: n }, (_, i) => ({ cle: "j" + i, style: "acrobate" })), scene: "digue", compte: 0, objets: false }); E.F.forEach((f) => { f.style = "farceur"; }); if (avec) { E.F.forEach((_, i) => regleLatence(E, i, ms)); E.marge = allongement([ms]); } return E; }
const arrive = (al, ms) => IMAGE + Math.max(0, ms + (al() * 2 - 1) * 8);

export function bord(ms, avec, N = 300) { const al = rng(11); let ok = 0;
  for (let k = 0; k < N; k++) {
    const E = neuf(ms, avec); const f = E.F[0]; E.F[1].x = -9; f.x = 6; let t = 0, quand = null;
    while (f.sol >= 0 && t < 200) { avancer(E, [{ ...ENVOL, sh: false }]); t++; } // passage à blanc : instant où il quitte le bord
    quand = t * 1000 / 60 + normale(al, -40, 35) + arrive(al, ms) - 0; const G = neuf(ms, avec), g = G.F[0]; G.F[1].x = -9; g.x = 6; const saut = Math.max(1, Math.round(quand * 60 / 1000)); let res = false;
    for (let i = 1; i <= saut + 1 && i < 260; i++) { avancer(G, [{ ...ENVOL, s: i === saut ? 1 : 0 }]); if (G.evts.some((e) => e.t === "saut")) res = true; } if (res) ok++;
  } return ok / N; }
export function garde(ms, avec, N = 300) { const al = rng(13); let ok = 0;
  for (let k = 0; k < N; k++) {
    const E = neuf(ms, avec), [f, g] = E.F; f.x = 0; g.x = 1.6; f.dir = 1; const clic = Math.round((normale(al, 250, 45) + arrive(al, ms)) * 60 / 1000);
    for (let i = 0; i < 74; i++) avancer(E, [i === 2 ? { x: 1, y: 0, s: 0, t: 1, a: 0 } : null, { x: 0, y: 0, s: 0, t: 0, a: i === clic + 2 ? 1 : 0, ah: i >= clic + 2 }]);
    if (g.trempe === 0 && f.stats.coups) ok++;
  } return ok / N; }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pc = (v) => (v * 100).toFixed(0).padStart(4) + " %"; console.log("latence (aller simple)   bord sans / avec    garde sans / avec    annonce du gros coup");
  for (const ms of [0, 30, 60, 100, 150]) console.log(`${String(ms).padStart(6)} ms            ${pc(bord(ms, false))} /${pc(bord(ms, true))}        ${pc(garde(ms, false))} /${pc(garde(ms, true))}          ${16 + allongement([ms])} tics, ${Math.round((16 + allongement([ms])) * 1000 / 60)} ms`);
}
