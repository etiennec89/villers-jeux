/* Titre et artiste d'un fichier audio, lus sur place : ID3v2 et ID3v1 (MP3, WAV…), MP4 (M4A), Vorbis (FLAC, OGG, Opus).
   On ne lit que les morceaux utiles du fichier. lire(debut, longueur) → Promise<Uint8Array> ; rien ne sort de l'ordinateur. */
const latin = (o) => { try { return new TextDecoder("windows-1252").decode(o); } catch (e) { return String.fromCharCode(...o); } }, utf8 = (o) => new TextDecoder("utf-8").decode(o);
const code4 = (o, p) => String.fromCharCode(o[p], o[p + 1], o[p + 2], o[p + 3]), u32 = (o, p) => ((o[p] << 24) | (o[p + 1] << 16) | (o[p + 2] << 8) | o[p + 3]) >>> 0, u32le = (o, p) => (o[p] | (o[p + 1] << 8) | (o[p + 2] << 16) | (o[p + 3] << 24)) >>> 0;
const synchro = (o, p) => ((o[p] & 127) << 21) | ((o[p + 1] & 127) << 14) | ((o[p + 2] & 127) << 7) | (o[p + 3] & 127);
const propre = (t) => (t || "").replace(/\0+/g, " / ").replace(/^[\s/]+|[\s/]+$/g, "").replace(/\s+/g, " ").slice(0, 120);
const MAX = 4 << 20; // jamais plus de 4 Mo d'étiquettes (une pochette peut être lourde)

function texteId3(o) {
  const enc = o[0], t = o.subarray(1); if (enc === 0) return propre(latin(t)); if (enc === 3) return propre(utf8(t));
  const boutiste = enc === 2 || (t[0] === 0xfe && t[1] === 0xff); return propre(new TextDecoder(boutiste ? "utf-16be" : "utf-16le").decode(t.subarray(t.length % 2 ? 0 : 0, t.length - (t.length % 2))).replace(/\ufeff/g, ""));
}
const sansSynchro = (o) => { const r = new Uint8Array(o.length); let n = 0; for (let i = 0; i < o.length; i++) { r[n++] = o[i]; if (o[i] === 0xff && o[i + 1] === 0) i++; } return r.subarray(0, n); };
export function lireId3(o) { // o commence par « ID3 »
  const v = o[3], fl = o[5]; let corps = o.subarray(10, 10 + synchro(o, 6)), p = 0; const r = {};
  if (fl & 128 && v < 4) corps = sansSynchro(corps);
  if (fl & 64 && v > 2) p = v === 4 ? synchro(corps, 0) : u32(corps, 0) + 4;
  const court = v === 2, tete = court ? 6 : 10;
  while (p + tete < corps.length && corps[p]) {
    const id = court ? String.fromCharCode(corps[p], corps[p + 1], corps[p + 2]) : code4(corps, p), n = court ? (corps[p + 3] << 16) | (corps[p + 4] << 8) | corps[p + 5] : v === 4 ? synchro(corps, p + 4) : u32(corps, p + 4);
    if (!/^[A-Z0-9]{3,4}$/.test(id) || n <= 0) break; let c = corps.subarray(p + tete, p + tete + n);
    if (v === 4 && corps[p + 9] & 1) c = c.subarray(4); if (v === 4 && corps[p + 9] & 2) c = sansSynchro(c);
    if (id === "TIT2" || id === "TT2") r.titre = texteId3(c); else if (id === "TPE1" || id === "TP1") r.artiste = texteId3(c);
    p += tete + n;
  }
  return r;
}
export function lireVorbis(o, p) { // bloc de commentaires : éditeur, nombre, puis « CLÉ=valeur » en UTF-8
  const r = {}; p += 4 + u32le(o, p); const n = Math.min(u32le(o, p), 500); p += 4;
  for (let i = 0; i < n && p + 4 <= o.length; i++) { const l = u32le(o, p); p += 4; if (l > o.length) break; const t = utf8(o.subarray(p, Math.min(p + l, p + 2000))); p += l; const e = t.indexOf("="), k = t.slice(0, e).toUpperCase(); if (k === "TITLE" && !r.titre) r.titre = propre(t.slice(e + 1)); if (k === "ARTIST") r.artiste = r.artiste ? r.artiste + ", " + propre(t.slice(e + 1)) : propre(t.slice(e + 1)); }
  return r;
}
async function lireMp4(lire, taille) {
  const boite = async (p, fin, nom) => { while (p + 8 <= fin) { const h = await lire(p, 16); let n = u32(h, 0), t = 8; if (h.length < 8) return null; if (n === 1) { n = u32(h, 8) * 4294967296 + u32(h, 12); t = 16; } if (n === 0) n = fin - p; if (n < 8) return null; if (code4(h, 4) === nom) return { p: p + t, fin: p + n }; p += n; } return null; };
  const moov = await boite(0, taille, "moov"), udta = moov && (await boite(moov.p, moov.fin, "udta")), meta = udta && (await boite(udta.p, udta.fin, "meta")), ilst = meta && (await boite(meta.p + 4, meta.fin, "ilst")); if (!ilst) return {};
  const lireTexte = async (nom) => { const b = await boite(ilst.p, ilst.fin, nom), d = b && (await boite(b.p, b.fin, "data")); return d ? propre(utf8(await lire(d.p + 8, Math.min(d.fin - d.p - 8, 2000)))) : ""; };
  return { titre: await lireTexte("\u00a9nam"), artiste: await lireTexte("\u00a9ART") };
}
async function lireOgg(lire, taille) { // on recolle les segments des premières pages jusqu'au deuxième paquet
  const o = await lire(0, Math.min(taille, 512 * 1024)), paquets = [[]]; let p = 0;
  while (p + 27 < o.length && code4(o, p) === "OggS" && paquets.length < 3) { const n = o[p + 26]; let q = p + 27 + n; for (let i = 0; i < n; i++) { const l = o[p + 27 + i]; paquets[paquets.length - 1].push(o.subarray(q, q + l)); q += l; if (l < 255) paquets.push([]); } p = q; }
  const c = paquets[1] || [], t = new Uint8Array(c.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of c) { t.set(x, k); k += x.length; }
  const d = latin(t.subarray(0, 8)); return d === "OpusTags" ? lireVorbis(t, 8) : d.slice(1, 7) === "vorbis" ? lireVorbis(t, 7) : {};
}
async function lireWav(lire, taille) { // RIFF : bloc « LIST INFO » (INAM, IART), ou des balises ID3 rangées dans un bloc « id3 »
  const r = {}; for (let p = 12, i = 0; p + 8 <= taille && i < 40; i++) {
    const h = await lire(p, 12), nom = code4(h, 0).toLowerCase(), n = u32le(h, 4);
    if (nom === "id3 ") { const o = await lire(p + 8, Math.min(n, MAX)); if (code4(o, 0).startsWith("ID3")) return lireId3(o); }
    if (nom === "list" && code4(h, 8) === "INFO") { const o = await lire(p + 12, Math.min(n - 4, MAX)); for (let q = 0; q + 8 <= o.length; ) { const l = u32le(o, q + 4), k = code4(o, q), t = o.subarray(q + 8, q + 8 + l); if (k === "INAM" || k === "IART") { let x; try { x = new TextDecoder("utf-8", { fatal: true }).decode(t); } catch (e) { x = latin(t); } r[k === "INAM" ? "titre" : "artiste"] = propre(x); } q += 8 + l + (l & 1); } if (r.titre) return r; }
    p += 8 + n + (n & 1);
  }
  return r;
}
/* « 03 - Artiste - Titre.mp3 », « Titre.mp3 » */
export function depuisNom(nom) {
  const n = nom.replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_/g, " ").replace(/\s*[([](official|audio|video|clip|lyrics?|paroles|hd|hq|4k)[^)\]]*[)\]]/gi, "").replace(/^\s*\d{1,3}\s*[-.)]\s*/, "").replace(/^0\d\s+(?=\D)/, "").replace(/\s+/g, " ").trim();
  const i = n.search(/\s[-–]\s/); return i > 0 ? { artiste: n.slice(0, i).trim(), titre: n.slice(i + 3).trim() } : { titre: n || nom, artiste: "" };
}
export async function lireEtiquettes(lire, taille, nom = "") {
  let r = {};
  try {
    const h = await lire(0, 16);
    if (code4(h, 0).startsWith("ID3")) r = lireId3(await lire(0, Math.min(10 + synchro(h, 6), MAX, taille)));
    else if (code4(h, 0) === "fLaC") { let p = 4; for (let i = 0; i < 40; i++) { const b = await lire(p, 4), n = (b[1] << 16) | (b[2] << 8) | b[3]; if (b.length < 4) break; if ((b[0] & 127) === 4) { r = lireVorbis(await lire(p + 4, Math.min(n, MAX)), 0); break; } if (b[0] & 128) break; p += 4 + n; } }
    else if (code4(h, 0) === "OggS") r = await lireOgg(lire, taille);
    else if (code4(h, 0) === "RIFF" && code4(h, 8) === "WAVE") r = await lireWav(lire, taille);
    else if (code4(h, 4) === "ftyp") r = await lireMp4(lire, taille);
    if (!r.titre && taille > 128) { const f = await lire(taille - 128, 128); if (code4(f, 0).startsWith("TAG")) r = { titre: propre(latin(f.subarray(3, 33))), artiste: r.artiste || propre(latin(f.subarray(33, 63))) }; }
  } catch (e) { r = {}; } // fichier abîmé : on se contente du nom
  const n = depuisNom(nom); return { titre: r.titre || n.titre, artiste: r.artiste || (r.titre ? "" : n.artiste), source: r.titre ? "balises" : "nom" };
}
