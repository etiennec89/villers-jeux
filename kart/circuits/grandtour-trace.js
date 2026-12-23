/* Le Grand Tour de Villers : le tracé, posé sur le vrai plan de la ville. Aucune dépendance : la piste (grandtour.js), le moteur (tracks.js) et
   l'outil qui découpe la vraie ville le long de la route (outils/ville/extraire.mjs) lisent ce même fichier.

   Mètres réels, même repère que villers/plan.js : (0, 0) = l'église, x vers l'est, z vers le sud (la mer est au nord, z négatif).
   ECHELLE : un mètre réel = 1,25 mètre de piste. Au sud et à l'est, trois quartiers lointains sont rapprochés (TABLEAUX) : le domaine, le marais
   et la rue des Tennis. Tout le reste est à sa vraie place. */
export const ECHELLE = 1.25;
/* [x, z, rayon du virage, altitude réelle, { l: largeur, g: genre du tronçon qui commence ici }] */
export const POINTS = [
  [141, -280, 60, 5.2],                              // 0  le 9, rue de Strasbourg : la ligne de départ
  [136.5, -243, 27, 5.8],                            // 1  le rond-point
  [76, -249, 27, 6.4],                               // 2  l'office de tourisme et son dinosaure de verdure
  [69, -200, 60, 7.4],                               // 3  rue du Maréchal Leclerc
  [61, -128, 60, 9],                                 // 4  rue du Général de Gaulle
  [51, -88, 60, 10.4],                               // 5  la mairie
  [38, -37, 22, 13.2],                               // 6  le kiosque
  [-39, -28, 21, 15.6],                              // 7  la rue de l'Église
  [-39, 26, 21, 16.6],                               // 8  le parvis
  [32, 24, 40, 15.6],                                // 9  la place de l'Église, le marché
  [54, 23, 60, 14.6, { g: "tunnel" }],               // 10 le raccourci
  [108, 22, 60, 12.4],                               // 11 l'allée du domaine
  [150, 38, 50, 12, { l: 1.12 }],                    // 12 la grande pelouse du manoir
  [252, 36, 34, 11],                                 // 13 les prés
  [264, -46, 60, 5.6, { l: 1.05 }],                  // 14 le marais
  [312, -176, 60, 3.4],                              // 15 rue des Tennis
  [318, -204, 60, 3.2],                              // 16 le court
  [298, -321, 40, 3.2],                              // 17
  [371, -392, 34, 3.2],                              // 18 la place du casino
  [374, -488, 24, 3.2],                              // 19 le casino
  [333, -472, 60, 3.2, { l: 1.2 }],                  // 20 la digue
  [262, -434, 45, 2.9, { l: 1.05 }],                 // 21 la descente
  [214, -458, 40, 0.5, { l: 1.35 }],                 // 22 la plage
  [152, -452, 28, 0.6],                              // 23 la remontée
  [149, -376, 60, 4.2]                               // 24 rue de Strasbourg
];
/* quartiers rapprochés : décalage à ajouter aux coordonnées réelles, et tronçons [premier, dernier] où ils servent de décor */
export const TABLEAUX = [
  { id: "ville", dx: 0, dz: 0, de: 17, a: 9 },
  { id: "domaine", dx: 178, dz: 13, de: 10, a: 13 },   // repère à part : (0, 0) = le milieu de la pelouse
  { id: "marais", dx: -1124, dz: 739, de: 14, a: 14 },
  { id: "tennis", dx: -429, dz: 383, de: 15, a: 16 }
];
export const LARGEUR = { w: 10, elargi: 0.16, bas: 1.4 }; // voir A-LIRE.md

/* polyligne à virages ronds → un point par mètre : { x, z, y, segs : [premier, dernier] point de chaque tronçon } */
export function tracer(points, pas = 1) {
  const n = points.length, X = [], Z = [], rep = [];
  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n], b = points[i], c = points[(i + 1) % n], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    const th = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz), A = Math.abs(th), t = Math.min(b[2] * Math.tan(A / 2), 0.49 * Math.min(lu, lv)), r = A > 1e-3 ? t / Math.tan(A / 2) : 0, s = Math.sign(th);
    const px = b[0] - ux / lu * t, pz = b[1] - uz / lu * t, cx = px - uz / lu * r * s, cz = pz + ux / lu * r * s, nb = Math.max(2, Math.ceil(A * r / pas));
    for (let k = 0; k <= nb; k++) { const an = th * k / nb, dx = px - cx, dz = pz - cz; if (k === nb >> 1) rep.push(X.length); X.push(cx + dx * Math.cos(an) - dz * Math.sin(an)); Z.push(cz + dx * Math.sin(an) + dz * Math.cos(an)); }
  }
  // rééchantillonnage régulier, en partant du milieu du premier virage (le départ)
  const m = X.length, S = [0]; for (let i = 0; i < m; i++) S.push(S[i] + Math.hypot(X[(i + 1) % m] - X[i], Z[(i + 1) % m] - Z[i])); const L = S[m], N = Math.round(L / pas), s0 = S[rep[0]], ou = rep.map((i) => ((S[i] - s0) % L + L) % L);
  const x = new Float64Array(N), z = new Float64Array(N), y = new Float64Array(N); let j = 0;
  for (let i = 0; i < N; i++) { const s = (s0 + i * L / N) % L; while (S[j] > s) j = 0; while (S[j + 1] < s) j++; const u = (s - S[j]) / (S[j + 1] - S[j] || 1); x[i] = X[j] + (X[(j + 1) % m] - X[j]) * u; z[i] = Z[j] + (Z[(j + 1) % m] - Z[j]) * u; }
  const segs = ou.map((s, i) => [Math.round(s / L * N), i + 1 < n ? Math.round(ou[i + 1] / L * N) : N]);
  segs.forEach(([a, b], i) => { const h0 = points[i][3], h1 = points[(i + 1) % n][3]; for (let k = a; k < b; k++) { const u = (k - a) / (b - a); y[k] = h0 + (h1 - h0) * u; } });
  const flou = (a, w) => { const o = new Float64Array(N); let s = 0; for (let k = -w; k <= w; k++) s += a[(k + N) % N]; for (let i = 0; i < N; i++) { o[i] = s / (2 * w + 1); s += a[(i + w + 1) % N] - a[(i - w + N) % N]; } return o; };
  return { n: N, long: L, x: flou(flou(x, 4), 4), z: flou(flou(z, 4), 4), y: flou(flou(y, 14), 14), segs };
}
/* le même tracé, en mètres de piste */
export const enPiste = () => POINTS.map(([x, z, r, h, o]) => [x * ECHELLE, z * ECHELLE, r * ECHELLE, h * ECHELLE, o || {}]);
