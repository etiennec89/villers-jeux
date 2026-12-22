/* QR code dessiné sur place : pas d'Internet, pas de service extérieur, l'adresse de la salle ne sort pas de la maison.
   Script classique : <script src="../commun/qr.js"></script>   Depuis un module : import "../commun/qr.js";
     VillersQR.svg(texte, { marge: 4, encre: "#14304f", fond: "#ffffff" }) → texte SVG (à mettre dans innerHTML)
     VillersQR.image(texte, options)  → adresse « data: » pour une balise <img>
     VillersQR.matrice(texte, masque) → { taille, version, masque, modules[ligne][colonne] (true = noir) }
   Norme ISO/IEC 18004 : mode octet (UTF-8), correction M (15 % de l'image peut être illisible), versions 1 à 20
   (666 octets), les 8 masques sont essayés et le moins pénalisé est gardé. Vérifié par commun/kit/tests/qr.test.js. */
(function () {
  "use strict";
  // niveau M, indice = version : codewords de correction par bloc, et nombre de blocs
  const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
  const BLOCS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
  const VMAX = 20;
  const taille = (v) => 17 + 4 * v;

  /* ---------- corps de Galois GF(256), polynôme 0x11d ---------- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function generateur(n) { // produit des (x - 2^i), sans le coefficient dominant
    let p = [1];
    for (let i = 0; i < n; i++) { const q = new Array(p.length + 1).fill(0); p.forEach((c, k) => { q[k] ^= c; q[k + 1] ^= mul(c, EXP[i]); }); p = q; }
    return p.slice(1);
  }
  function reste(donnees, gen) {
    const r = new Array(gen.length).fill(0);
    for (const d of donnees) { const f = d ^ r.shift(); r.push(0); if (f) gen.forEach((g, i) => { r[i] ^= mul(g, f); }); }
    return r;
  }

  /* ---------- géométrie ---------- */
  function alignements(v) { // coordonnées des petits carrés d'alignement
    if (v === 1) return [];
    const n = Math.floor(v / 7) + 2, pas = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6];
    for (let p = taille(v) - 7; r.length < n; p -= pas) r.splice(1, 0, p);
    return r;
  }
  function modulesDonnees(v) { // nombre de modules libres pour les données et la correction
    let n = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
    return n;
  }
  const codewords = (v) => modulesDonnees(v) >> 3;
  const codewordsDonnees = (v) => codewords(v) - EC[v] * BLOCS[v];
  const capacite = (v) => Math.floor((codewordsDonnees(v) * 8 - 4 - (v < 10 ? 8 : 16)) / 8); // en octets de texte

  /* ---------- données : en-tête, octets, remplissage, puis blocs entrelacés avec leur correction ---------- */
  function coder(octets, v) {
    const bits = [], ajoute = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    ajoute(4, 4); ajoute(octets.length, v < 10 ? 8 : 16); octets.forEach((o) => ajoute(o, 8));
    const cap = codewordsDonnees(v) * 8;
    ajoute(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let p = 0xec; d.length < cap / 8; p ^= 0xec ^ 0x11) d.push(p);
    const nb = BLOCS[v], tot = codewords(v), courts = nb - (tot % nb), lc = Math.floor(tot / nb) - EC[v], gen = generateur(EC[v]);
    const blocs = []; let k = 0;
    for (let b = 0; b < nb; b++) { const bl = d.slice(k, (k += lc + (b < courts ? 0 : 1))); blocs.push({ d: bl, e: reste(bl, gen) }); }
    const sortie = [];
    for (let i = 0; i <= lc; i++) blocs.forEach((b) => { if (i < b.d.length) sortie.push(b.d[i]); });
    for (let i = 0; i < EC[v]; i++) blocs.forEach((b) => sortie.push(b.e[i]));
    return sortie;
  }

  const MASQUES = [
    (l, c) => (l + c) % 2 === 0, (l) => l % 2 === 0, (l, c) => c % 3 === 0, (l, c) => (l + c) % 3 === 0,
    (l, c) => (Math.floor(l / 2) + Math.floor(c / 3)) % 2 === 0, (l, c) => ((l * c) % 2) + ((l * c) % 3) === 0,
    (l, c) => (((l * c) % 2) + ((l * c) % 3)) % 2 === 0, (l, c) => (((l + c) % 2) + ((l * c) % 3)) % 2 === 0
  ];

  function dessinerFixes(v) { // repères, synchronisation, alignements, numéro de version ; « pris » marque les modules non libres
    const n = taille(v), m = Array.from({ length: n }, () => new Array(n).fill(false)), pris = Array.from({ length: n }, () => new Array(n).fill(false));
    const poser = (l, c, noir) => { if (l >= 0 && c >= 0 && l < n && c < n) { m[l][c] = noir; pris[l][c] = true; } };
    for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
    for (const [l0, c0] of [[3, 3], [3, n - 4], [n - 4, 3]])
      for (let l = -4; l <= 4; l++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(l), Math.abs(c)); poser(l0 + l, c0 + c, d !== 2 && d !== 4); }
    const al = alignements(v), fin = al.length - 1;
    al.forEach((l0, i) => al.forEach((c0, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === fin) || (i === fin && j === 0)) return; // sous un grand repère
      for (let l = -2; l <= 2; l++) for (let c = -2; c <= 2; c++) poser(l0 + l, c0 + c, Math.max(Math.abs(l), Math.abs(c)) !== 1);
    }));
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const noir = ((b >>> i) & 1) === 1, a = n - 11 + (i % 3), k = Math.floor(i / 3); poser(a, k, noir); poser(k, a, noir); }
    }
    poserFormat(m, 0, pris); // réserve la place
    return { n, m, pris };
  }
  function poserFormat(m, masque, pris) { // niveau M = 00, puis le masque, protégés par un code BCH
    const n = m.length; let r = masque; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((masque << 10) | r) ^ 0x5412;
    const poser = (l, c, i) => { m[l][c] = ((b >>> i) & 1) === 1; if (pris) pris[l][c] = true; };
    for (let i = 0; i <= 5; i++) poser(i, 8, i);
    poser(7, 8, 6); poser(8, 8, 7); poser(8, 7, 8);
    for (let i = 9; i < 15; i++) poser(8, 14 - i, i);
    for (let i = 0; i < 8; i++) poser(8, n - 1 - i, i);
    for (let i = 8; i < 15; i++) poser(n - 15 + i, 8, i);
    m[n - 8][8] = true; if (pris) pris[n - 8][8] = true; // module toujours noir
  }
  function chemin(n, pris, f) { // parcours en zigzag, deux colonnes à la fois, de droite à gauche
    for (let droite = n - 1; droite >= 1; droite -= 2) {
      if (droite === 6) droite = 5;
      for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
        const c = droite - j, l = ((droite + 1) & 2) === 0 ? n - 1 - k : k;
        if (!pris[l][c]) f(l, c);
      }
    }
  }

  function penalite(m) { // les 4 règles de la norme : plus c'est bas, plus le code est facile à lire
    const n = m.length; let p = 0, noirs = 0;
    const ligne = (lire) => {
      let couleur = false, suite = 0; const h = [0, 0, 0, 0, 0, 0, 0];
      const pousse = (x) => { if (h[0] === 0) x += n; h.pop(); h.unshift(x); }; // la marge blanche compte
      const reperes = () => { const u = h[1], coeur = u > 0 && h[2] === u && h[3] === u * 3 && h[4] === u && h[5] === u; return (coeur && h[0] >= u * 4 && h[6] >= u ? 1 : 0) + (coeur && h[6] >= u * 4 && h[0] >= u ? 1 : 0); };
      for (let i = 0; i < n; i++) {
        const x = lire(i);
        if (x === couleur) { suite++; if (suite === 5) p += 3; else if (suite > 5) p++; }
        else { pousse(suite); if (!couleur) p += reperes() * 40; couleur = x; suite = 1; }
      }
      if (couleur) { pousse(suite); suite = 0; }
      suite += n; pousse(suite); p += reperes() * 40;
    };
    for (let i = 0; i < n; i++) { ligne((k) => m[i][k]); ligne((k) => m[k][i]); }
    for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) {
      if (m[l][c]) noirs++;
      if (l < n - 1 && c < n - 1 && m[l][c] === m[l][c + 1] && m[l][c] === m[l + 1][c] && m[l][c] === m[l + 1][c + 1]) p += 3;
    }
    return p + (Math.ceil(Math.abs(noirs * 20 - n * n * 10) / (n * n)) - 1) * 10;
  }

  function matrice(texte, masqueImpose) {
    const octets = Array.from(new TextEncoder().encode(String(texte)));
    let v = 1; while (v <= VMAX && capacite(v) < octets.length) v++;
    if (v > VMAX) throw new Error("QR : texte trop long (" + octets.length + " octets, " + capacite(VMAX) + " au plus)");
    const cw = coder(octets, v), { n, m, pris } = dessinerFixes(v);
    let i = 0; chemin(n, pris, (l, c) => { m[l][c] = i < cw.length * 8 && ((cw[i >> 3] >>> (7 - (i & 7))) & 1) === 1; i++; });
    let meilleur = null;
    for (let k = 0; k < 8; k++) {
      if (masqueImpose != null && k !== masqueImpose) continue;
      const x = m.map((r, l) => r.map((b, c) => (pris[l][c] ? b : b !== MASQUES[k](l, c))));
      poserFormat(x, k);
      const p = penalite(x); if (!meilleur || p < meilleur.penalite) meilleur = { penalite: p, masque: k, modules: x };
    }
    return { taille: n, version: v, masque: meilleur.masque, penalite: meilleur.penalite, modules: meilleur.modules };
  }

  function svg(texte, opt) {
    const o = Object.assign({ marge: 4, encre: "#14304f", fond: "#ffffff" }, opt), q = matrice(texte), T = q.taille + 2 * o.marge;
    let d = ""; // un trait par suite de modules noirs : dessin léger et sans interstice
    q.modules.forEach((r, l) => { for (let c = 0; c < q.taille; c++) if (r[c]) { let k = c; while (k < q.taille && r[k]) k++; d += `M${c + o.marge} ${l + o.marge}h${k - c}v1h-${k - c}z`; c = k; } });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}" shape-rendering="crispEdges" role="img" aria-label="QR code de la manette"><rect width="${T}" height="${T}" fill="${o.fond}"/><path fill="${o.encre}" d="${d}"/></svg>`;
  }
  const image = (texte, opt) => "data:image/svg+xml," + encodeURIComponent(svg(texte, opt));

  globalThis.VillersQR = { svg, image, matrice, capacite, VERSION_MAX: VMAX };
})();
