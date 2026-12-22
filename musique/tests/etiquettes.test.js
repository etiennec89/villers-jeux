import test from "node:test"; import assert from "node:assert/strict";
import { lireEtiquettes, depuisNom } from "../etiquettes.js";
const O = (...l) => Uint8Array.from(l.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : typeof x === "number" ? [x] : [...x]))), be = (n) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255], le = (n) => be(n).reverse(), sy = (n) => [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127], u8 = (t) => new TextEncoder().encode(t);
const lecteur = (o) => { const f = async (p, n) => { f.lus += Math.min(n, o.length - p); return o.slice(p, p + n); }; f.lus = 0; return f; }, lit = (o, nom) => lireEtiquettes(lecteur(o), o.length, nom);
const id3 = (v, ...cadres) => { const c = O(...cadres, new Uint8Array(20)); return O("ID3", v, 0, 0, sy(c.length), c, new Uint8Array(300).fill(170)); }, cadre = (v, id, ...x) => { const c = O(...x); return O(id, v === 4 ? sy(c.length) : be(c.length), 0, 0, c); };
const u16 = (t) => { const r = [0xff, 0xfe]; for (const c of t) r.push(c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8); return r; };

test("ID3v2.3, 2.4, 2.2 dans tous les encodages", async () => {
  assert.deepEqual(await lit(id3(3, cadre(3, "TIT2", 0, [0xc9], "t", [0xe9]), cadre(3, "TPE1", 1, u16("Zoé Çà"))), "x.mp3"), { titre: "Été", artiste: "Zoé Çà", source: "balises" });
  assert.deepEqual(await lit(id3(4, cadre(4, "APIC", new Uint8Array(500).fill(7)), cadre(4, "TIT2", 3, u8("Œuvre n° 1\0")), cadre(4, "TPE1", 3, u8("A\0B"))), "x.mp3"), { titre: "Œuvre n° 1", artiste: "A / B", source: "balises" });
  assert.equal((await lit(id3(2, O("TT2", 0, 0, 5, 0, "Vent")), "x.mp3")).titre, "Vent");
});
test("ID3v1 en fin de fichier, fichier sans balises, fichier abîmé", async () => {
  const f = new Uint8Array(400); f.set(O("TAG", "Vieux titre"), 272); f.set(O("Vieil artiste"), 272 + 33); assert.deepEqual(await lit(f, "a.mp3"), { titre: "Vieux titre", artiste: "Vieil artiste", source: "balises" });
  assert.deepEqual(await lit(new Uint8Array(500), "03 - Nina - La plage.mp3"), { titre: "La plage", artiste: "Nina", source: "nom" }); assert.equal((await lit(O("ID3", 3, 0, 0, 127, 127, 127, 127, "TIT2", 255, 255, 255, 255, 0, 0), "Secours.mp3")).titre, "Secours"); assert.equal((await lit(new Uint8Array(3), "court.ogg")).titre, "court");
});
const vorbis = (...l) => O(le(4), "test", le(l.length), ...l.flatMap((t) => { const b = u8(t); return [le(b.length), b]; }));
test("FLAC et OGG / Opus (commentaires Vorbis)", async () => {
  const c = vorbis("ALBUM=X", "title=Marée haute", "ARTIST=Les Bulots", "artist=Tata"), n = c.length; assert.deepEqual(await lit(O("fLaC", 0, 0, 0, 34, new Uint8Array(34), 0x84, 0, n >> 8, n & 255, c, new Uint8Array(50)), "x.flac"), { titre: "Marée haute", artiste: "Les Bulots, Tata", source: "balises" });
  const page = (...p) => { const seg = p.flatMap((x) => [...Array(Math.floor(x.length / 255)).fill(255), x.length % 255]); return O("OggS", new Uint8Array(22), seg.length, seg, ...p); };
  assert.equal((await lit(O(page(O(1, "vorbis", new Uint8Array(23))), page(O(3, "vorbis", vorbis("TITLE=" + "é".repeat(200))))), "x.ogg")).titre.length, 120); assert.deepEqual(await lit(O(page(O("OpusHead", new Uint8Array(11))), page(O("OpusTags", vorbis("TITLE=Écume", "ARTIST=Moi")))), "x.opus"), { titre: "Écume", artiste: "Moi", source: "balises" });
});
test("MP4 : la boîte moov après un gros mdat, sans lire le son", async () => {
  const b = (nom, ...x) => { const c = O(...x); return O(be(c.length + 8), typeof nom === "string" ? nom : O(nom), c); }, data = (t) => b("data", 0, 0, 0, 1, 0, 0, 0, 0, u8(t));
  const o = O(b("ftyp", "M4A ", 0, 0, 0, 0), b("mdat", new Uint8Array(100000)), b("moov", b("mvhd", new Uint8Array(100)), b("udta", b("meta", 0, 0, 0, 0, b("hdlr", new Uint8Array(25)), b("ilst", b([0xa9, 110, 97, 109], data("L'été")), b([0xa9, 65, 82, 84], data("Mouette")))))));
  const l = lecteur(o); assert.deepEqual(await lireEtiquettes(l, o.length, "x.m4a"), { titre: "L'été", artiste: "Mouette", source: "balises" }); assert.ok(l.lus < 2000);
});
test("WAV : bloc LIST INFO, ou ID3 rangé dans un bloc", async () => {
  const b = (nom, ...x) => { const c = O(...x); return O(nom, le(c.length), c, c.length & 1 ? 0 : []); }, wav = (...l) => { const c = O("WAVE", b("fmt ", new Uint8Array(16)), b("data", new Uint8Array(4001)), ...l); return O("RIFF", le(c.length), c); };
  assert.deepEqual(await lit(wav(b("LIST", "INFO", b("INAM", u8("Été\0")), b("IART", u8("Mouette")))), "x.wav"), { titre: "Été", artiste: "Mouette", source: "balises" }); assert.equal((await lit(wav(b("id3 ", id3(3, cadre(3, "TIT2", 0, "Vent")))), "x.wav")).titre, "Vent");
  assert.deepEqual(await lit(wav(), "Nina - Plage.wav"), { titre: "Plage", artiste: "Nina", source: "nom" });
});
test("noms de fichiers", () => {
  assert.deepEqual(depuisNom("C:\\Musique\\12. Le_Port - Bateau (Official Video).m4a"), { artiste: "Le Port", titre: "Bateau" }); assert.deepEqual(depuisNom("Chanson.mp3"), { titre: "Chanson", artiste: "" }); assert.equal(depuisNom("99 bouées.mp3").titre, "99 bouées"); assert.equal(depuisNom("07 Bouée.mp3").titre, "Bouée");
});
