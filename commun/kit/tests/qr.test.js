// Vérifie commun/qr.js avec un décodeur écrit à part (tables et géométrie de la norme recopiées, rien n'est repris de qr.js) :
// lecture du format, retrait du masque, contrôle ET correction Reed-Solomon, relecture du texte.
// node --test commun/kit/tests/
import test from "node:test"; import assert from "node:assert/strict";
import "../../qr.js";
const QR = globalThis.VillersQR;

/* ---------- décodeur de test ---------- */
// annexe E de la norme : centres des alignements ; tableau 9 : blocs du niveau M [nombre, total, données]
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90]];
const BLOCS_M = [[], [[1, 26, 16]], [[1, 44, 28]], [[1, 70, 44]], [[2, 50, 32]], [[2, 67, 43]], [[4, 43, 27]], [[4, 49, 31]], [[2, 60, 38], [2, 61, 39]], [[3, 58, 36], [2, 59, 37]], [[4, 69, 43], [1, 70, 44]],
  [[1, 80, 50], [4, 81, 51]], [[6, 58, 36], [2, 59, 37]], [[8, 59, 37], [1, 60, 38]], [[4, 64, 40], [5, 65, 41]], [[5, 65, 41], [5, 66, 42]], [[7, 73, 45], [3, 74, 46]], [[10, 74, 46], [1, 75, 47]], [[9, 69, 43], [4, 70, 44]], [[3, 70, 44], [11, 71, 45]], [[3, 67, 41], [13, 68, 42]]];
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x *= 2; if (x > 255) x ^= 285; }
const mul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a] + LOG[b]) % 255]), inv = (a) => EXP[(255 - LOG[a]) % 255];
const evalP = (p, x) => p.reduce((s, c, i) => s ^ mul(c, i === 0 ? 1 : EXP[(LOG[x] * i) % 255]), 0); // p[i] = coefficient de x^i
function corriger(bloc, nec) { // Reed-Solomon : syndromes, Berlekamp-Massey, recherche de Chien, Forney
  const n = bloc.length, S = Array.from({ length: nec }, (_, i) => bloc.reduce((s, c) => mul(s, EXP[i]) ^ c, 0));
  if (S.every((s) => s === 0)) return { bloc, erreurs: 0 };
  let C = [1], B = [1], L = 0, m = 1, b = 1;
  for (let k = 0; k < nec; k++) {
    let d = S[k]; for (let i = 1; i <= L; i++) d ^= mul(C[i] || 0, S[k - i]);
    if (d === 0) { m++; continue; }
    const T = C.slice(), f = mul(d, inv(b)); B.forEach((c, i) => { C[i + m] = (C[i + m] || 0) ^ mul(f, c); }); C = Array.from(C, (c) => c || 0);
    if (2 * L <= k) { L = k + 1 - L; B = T; b = d; m = 1; } else m++;
  }
  const O = Array.from({ length: nec }, (_, i) => C.reduce((s, c, j) => (j <= i ? s ^ mul(c, S[i - j]) : s), 0));
  const r = bloc.slice(); let trouves = 0;
  for (let p = 0; p < n; p++) { // p = puissance de x, position n-1-p
    const xi = EXP[(255 - p) % 255]; if (evalP(C, xi) !== 0) continue;
    let der = 0; for (let i = 1; i < C.length; i += 2) der ^= mul(C[i], i === 1 ? 1 : EXP[(LOG[xi] * (i - 1)) % 255]);
    r[n - 1 - p] ^= mul(EXP[p % 255], mul(evalP(O, xi), inv(der))); trouves++;
  }
  assert.equal(trouves, L, "autant d'erreurs localisées que prévu");
  return { bloc: r, erreurs: L };
}
function decoder(mod) {
  const n = mod.length, v = (n - 17) / 4; assert.ok(Number.isInteger(v) && v >= 1);
  // format : les deux copies doivent être identiques, et appartenir au code BCH(15,5)
  const f1 = [], f2 = [];
  for (const [l, c] of [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]) f1.push(+mod[l][c]);
  for (let i = 0; i < 7; i++) f2.push(+mod[n - 1 - i][8]); for (let i = 0; i < 8; i++) f2.push(+mod[8][n - 8 + i]);
  assert.deepEqual(f1, f2, "deux copies du format"); assert.equal(mod[n - 8][8], true, "module noir");
  const f = parseInt(f1.join(""), 2) ^ 0b101010000010010, niveau = f >> 13, masque = (f >> 10) & 7;
  let r = f; for (let i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 0b10100110111 << (i - 10); assert.equal(r, 0, "BCH du format"); assert.equal(niveau, 0, "niveau M");
  // repères
  const oeil = ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"];
  for (const [l0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) oeil.forEach((s, l) => [...s].forEach((x, c) => assert.equal(+mod[l0 + l][c0 + c], +x, "repère")));
  // zones réservées
  const res = Array.from({ length: n }, () => new Array(n).fill(false)), zone = (l, c, h, w) => { for (let i = l; i < l + h; i++) for (let j = c; j < c + w; j++) res[i][j] = true; };
  zone(0, 0, 9, 9); zone(0, n - 8, 9, 8); zone(n - 8, 0, 8, 9); zone(6, 0, 1, n); zone(0, 6, n, 1);
  for (const l of ALIGN[v]) for (const c of ALIGN[v]) if (!((l === 6 && c === 6) || (l === 6 && c === n - 7) || (l === n - 7 && c === 6))) { zone(l - 2, c - 2, 5, 5); assert.ok(mod[l][c] && !mod[l - 1][c] && mod[l - 2][c], "alignement"); }
  if (v >= 7) {
    zone(0, n - 11, 6, 3); zone(n - 11, 0, 3, 6);
    let b1 = 0, b2 = 0; for (let i = 17; i >= 0; i--) { b1 = b1 * 2 + +mod[Math.floor(i / 3)][n - 11 + (i % 3)]; b2 = b2 * 2 + +mod[n - 11 + (i % 3)][Math.floor(i / 3)]; }
    assert.equal(b1, b2); assert.equal(b1 >> 12, v, "numéro de version"); let q = b1; for (let i = 17; i >= 12; i--) if ((q >> i) & 1) q ^= 0b1111100100101 << (i - 12); assert.equal(q, 0, "BCH de la version");
  }
  const M = [(i, j) => (i + j) % 2, (i) => i % 2, (i, j) => j % 3, (i, j) => (i + j) % 3, (i, j) => ((i >> 1) + Math.floor(j / 3)) % 2, (i, j) => ((i * j) % 2) + ((i * j) % 3), (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2][masque];
  const bits = []; let monte = true;
  for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let k = 0; k < n; k++) { const l = monte ? n - 1 - k : k; for (const cc of [c, c - 1]) if (!res[l][cc]) bits.push(+mod[l][cc] ^ (M(l, cc) === 0 ? 1 : 0)); } monte = !monte; }
  const plan = BLOCS_M[v].flatMap(([nb, tot, don]) => Array.from({ length: nb }, () => ({ tot, don, d: [], e: [] }))), total = plan.reduce((s, b) => s + b.tot, 0);
  assert.equal(bits.length >> 3, total, "nombre de codewords de la version " + v);
  const cw = Array.from({ length: total }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2)); let k = 0;
  const maxD = Math.max(...plan.map((b) => b.don)), nec = plan[0].tot - plan[0].don;
  for (let i = 0; i < maxD; i++) for (const b of plan) if (i < b.don) b.d.push(cw[k++]);
  for (let i = 0; i < nec; i++) for (const b of plan) b.e.push(cw[k++]);
  let erreurs = 0; const don = plan.flatMap((b) => { const c = corriger([...b.d, ...b.e], nec); erreurs += c.erreurs; assert.equal(corriger(c.bloc, nec).erreurs, 0); return c.bloc.slice(0, b.don); });
  const flux = don.map((x) => x.toString(2).padStart(8, "0")).join(""), lg = v < 10 ? 8 : 16;
  assert.equal(flux.slice(0, 4), "0100", "mode octet"); const nb = parseInt(flux.slice(4, 4 + lg), 2);
  const o = Uint8Array.from({ length: nb }, (_, i) => parseInt(flux.slice(4 + lg + i * 8, 12 + lg + i * 8), 2));
  return { texte: new TextDecoder().decode(o), version: v, masque, erreurs };
}

const fabrique = (n) => ("https://etiennec89.github.io/villers-jeux/probable/manette.html?r=ABCD&" + "x7Kq-é".repeat(200)).replace(/é/g, "e").slice(0, n);

test("capacités de la norme (niveau M, octets)", () => {
  assert.deepEqual(Array.from({ length: 20 }, (_, i) => QR.capacite(i + 1)), [14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666]);
});
test("versions 1 à 20, texte le plus long : relu à l'identique, sans erreur Reed-Solomon", () => {
  for (let v = 1; v <= 20; v++) { const t = fabrique(QR.capacite(v)), q = QR.matrice(t), d = decoder(q.modules); assert.equal(q.version, v); assert.equal(d.texte, t); assert.equal(d.erreurs, 0); assert.equal(d.masque, q.masque); }
});
test("les 8 masques sont lisibles, et le moins pénalisé est choisi", () => {
  const t = "http://192.168.1.23:8080/plage/manette.html?r=VMER", p = [];
  for (let k = 0; k < 8; k++) { const q = QR.matrice(t, k); assert.equal(q.masque, k); assert.equal(decoder(q.modules).texte, t); p.push(q.penalite); }
  assert.equal(QR.matrice(t).penalite, Math.min(...p));
});
test("accents, texte vide, texte trop long", () => {
  for (const t of ["", "Église Saint-Martin, à Villers-sur-Mer 🏖️"]) assert.equal(decoder(QR.matrice(t).modules).texte, t);
  assert.throws(() => QR.matrice("a".repeat(667)), /trop long/);
});
test("un code abîmé (tache) se corrige", () => {
  const t = fabrique(80), q = QR.matrice(t), m = q.modules.map((r) => r.slice());
  for (let l = 14; l < 19; l++) for (let c = 14; c < 19; c++) m[l][c] = !m[l][c];
  const d = decoder(m); assert.equal(d.texte, t); assert.ok(d.erreurs > 0);
});
test("le SVG dessine exactement la matrice", () => {
  const t = "VILLERS", q = QR.matrice(t), s = QR.svg(t, { marge: 4 }), vus = q.modules.map((r) => r.map(() => false));
  assert.match(s, new RegExp(`viewBox="0 0 ${q.taille + 8} ${q.taille + 8}"`));
  for (const [, x, y, w] of s.matchAll(/M(\d+) (\d+)h(\d+)v1/g)) for (let i = 0; i < +w; i++) vus[y - 4][+x - 4 + i] = true;
  assert.deepEqual(vus, q.modules);
});
