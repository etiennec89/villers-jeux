/* Mesure du volume perçu et choix du début d'extrait. Logique pure, testée par tests/sonie.test.js. */
/* Volume perçu (LUFS, méthode ITU-R BS.1770 : pondération K, blocs de 400 ms, porte à -70 puis -10 dB) */
export function sonie(canaux, freq) {
  const f1 = Math.min(1681.974450955533, freq * 0.4), K1 = Math.tan((Math.PI * f1) / freq), Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, Q1 = 0.7071752369554196, a01 = 1 + K1 / Q1 + K1 * K1; // plateau aigu
  const plateau = [(Vh + (Vb * K1) / Q1 + K1 * K1) / a01, (2 * (K1 * K1 - Vh)) / a01, (Vh - (Vb * K1) / Q1 + K1 * K1) / a01, (2 * (K1 * K1 - 1)) / a01, (1 - K1 / Q1 + K1 * K1) / a01];
  const K2 = Math.tan((Math.PI * 38.13547087602444) / freq), Q2 = 0.5003270373238773, a02 = 1 + K2 / Q2 + K2 * K2, graves = [1, -2, 1, (2 * (K2 * K2 - 1)) / a02, (1 - K2 / Q2 + K2 * K2) / a02]; // coupe-bas
  const pas = Math.round(freq * 0.1), n = Math.floor(canaux[0].length / pas), e = new Float64Array(n);
  for (const x of canaux) {
    let a1 = 0, a2 = 0, b1 = 0, b2 = 0, d1 = 0, d2 = 0; const [p0, p1, p2, p3, p4] = plateau, [g0, g1, g2, g3, g4] = graves;
    for (let i = 0; i < n * pas; i++) { const v = x[i], y = p0 * v + p1 * a1 + p2 * a2 - p3 * b1 - p4 * b2; a2 = a1; a1 = v; const z = g0 * y + g1 * b1 + g2 * b2 - g3 * d1 - g4 * d2; b2 = b1; b1 = y; d2 = d1; d1 = z; e[(i / pas) | 0] += z * z; }
  }
  const blocs = []; for (let i = 0; i + 4 <= n; i++) blocs.push((e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / (4 * pas)); if (!blocs.length && n) blocs.push(e.reduce((s, v) => s + v, 0) / (n * pas));
  const L = (v) => -0.691 + 10 * Math.log10(v), moy = (l) => l.reduce((s, v) => s + v, 0) / l.length; let g = blocs.filter((v) => v > 0 && L(v) > -70); if (!g.length) return -Infinity;
  const seuil = L(moy(g)) - 10; g = g.filter((v) => L(v) > seuil); return L(moy(g));
}
export const crete = (canaux) => canaux.reduce((m, x) => { for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; }, 0);
/* gain pour amener un son à « cible » LUFS sans jamais saturer ni remonter un souffle */
export const CIBLE = -20;
export function gainPour(lufs, pic, cible = CIBLE) { if (!isFinite(lufs)) return 1; return Math.min(10 ** ((cible - lufs) / 20), 8, pic > 0 ? 0.95 / pic : 8); }

/* volume efficace par tranche de « pas » secondes */
export function enveloppe(canaux, freq, pas = 0.5) { const k = Math.round(freq * pas), n = Math.floor(canaux[0].length / k), r = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (const x of canaux) for (let j = i * k; j < (i + 1) * k; j++) s += x[j] * x[j]; r[i] = Math.sqrt(s / (k * canaux.length)); } return r; }
/* où commencer l'extrait (secondes) : au hasard, ni dans l'introduction ni trop près de la fin, là où la musique joue vraiment */
export function choisirDebut(env, pas, besoin, alea = Math.random) {
  const duree = env.length * pas; if (duree <= besoin * 1.15) { const i = env.findIndex((v) => v > 0.003); return Math.max(0, i) * pas; }
  const tri = [...env].sort((a, b) => a - b), median = tri[Math.floor(tri.length / 2)] || 0, seuil = Math.max(0.003, median * 0.5), voir = Math.ceil(6 / pas), bons = [];
  const min = Math.floor(Math.min(duree * 0.08, 20) / pas), max = Math.floor(Math.max(duree - besoin, 0) / pas);
  for (let i = min; i <= max; i++) { let ok = env[i] >= seuil; for (let k = 1; ok && k < voir && i + k < env.length; k++) if (env[i + k] < seuil * 0.5) ok = false; if (ok) bons.push(i); }
  if (bons.length) return bons[Math.floor(alea() * bons.length)] * pas;
  let m = min; for (let i = min; i <= max; i++) if (env[i] > env[m]) m = i; return m * pas; // tout est calme : l'endroit le moins calme
}
