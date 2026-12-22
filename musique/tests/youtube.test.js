import test from "node:test"; import assert from "node:assert/strict";
import { lireLien, lireLiens, lireTemps, devinerTitre, nomChaine, choisirDepart, creerVeille, raison } from "../youtube.js";
const V = "abcDEF_12-3";
test("liens : toutes les formes de YouTube, rien d'autre", () => {
  for (const l of ["https://www.youtube.com/watch?v=" + V, "http://youtube.com/watch?app=desktop&v=" + V, "https://youtu.be/" + V, "youtu.be/" + V + "?si=xyz", "https://m.youtube.com/watch?v=" + V, "https://music.youtube.com/watch?v=" + V + "&list=RDAMVM" + V, "https://www.youtube.com/shorts/" + V, "https://www.youtube.com/embed/" + V, "https://www.youtube.com/live/" + V]) assert.deepEqual(lireLien(l), { video: V, t: null }, l);
  assert.equal(lireLien("https://youtu.be/" + V + "?t=95").t, 95); assert.equal(lireLien("https://www.youtube.com/watch?v=" + V + "&t=1m35s").t, 95); assert.deepEqual(lireLien("https://www.youtube.com/playlist?list=PLabcdefghij12"), { liste: "PLabcdefghij12" });
  for (const l of ["", "bonjour", "https://exemple.fr/watch?v=" + V, "https://youtube.com.exemple.fr/watch?v=" + V, "https://youtu.be/court", "javascript:alert(1)//youtube.com/watch?v=" + V, "https://www.youtube.com/@chaine", "https://youtu.be/" + V + "x"]) assert.equal(lireLien(l), null, l);
  assert.equal(lireTemps("1h2m3s"), 3723); assert.equal(lireTemps("abc"), null); assert.equal(lireTemps(""), null);
});
test("texte collé : un lien par ligne, message de partage, doublons retirés", () => {
  const l = lireLiens(`Écoute ça ! https://youtu.be/${V}?si=1\n\nhttps://www.youtube.com/watch?v=${V}\n(https://youtu.be/ZZZZZZZZZZZ),\npas un lien\nhttps://www.youtube.com/playlist?list=PLabcdefghij12`);
  assert.deepEqual(l.map((x) => x.video || x.liste), [V, "ZZZZZZZZZZZ", "PLabcdefghij12"]);
});
test("titre et artiste devinés", () => {
  for (const [nom, ch, artiste, titre] of [
    ["Les Bulots - La Marée (Clip officiel)", "LesBulotsVEVO", "Les Bulots", "La Marée"], ["Les Bulots - La Marée [Official Music Video] [HD]", "", "Les Bulots", "La Marée"], ["Les Bulots – La Marée (Official Video) (Remastered 2011)", "", "Les Bulots", "La Marée"],
    ["La Marée", "Les Bulots - Topic", "Les Bulots", "La Marée"], ["La Marée (Remastered)", "LesBulotsVEVO", "Les Bulots", "La Marée"], ["Les Bulots - La Marée (feat. Tante Huguette) [Lyrics]", "", "Les Bulots", "La Marée"], ["Les Bulots ft. Huguette - La Marée", "", "Les Bulots", "La Marée"],
    ["La Marée - Les Bulots", "Les Bulots Officiel", "Les Bulots", "La Marée"], ["Les Bulots \"La Marée\" (Audio officiel)", "", "Les Bulots", "La Marée"], ["Les Bulots - La Marée | Le Grand Concert", "Une chaîne", "Les Bulots", "La Marée"], ["Les Bulots - La Marée Paroles", "Karaoké", "Les Bulots", "La Marée"],
    ["Les Bulots - La Marée (Partie 2)", "", "Les Bulots", "La Marée (Partie 2)"], ["Les Bulots : La Marée", "", "Les Bulots", "La Marée"], ["Lyrics", "Les Bulots", "Les Bulots", "Lyrics"], ["", "", "", "Sans titre"]
  ]) assert.deepEqual(devinerTitre(nom, ch), { titre, artiste }, nom);
  assert.equal(nomChaine("JeanDuPortVEVO"), "Jean Du Port");
});
test("départ : celui du lien, sinon entre 15 et 60 %", () => {
  assert.equal(choisirDepart({ duree: 200, t: 42 }), 42); assert.equal(choisirDepart({ duree: 0 }), 0); assert.equal(choisirDepart({ duree: 15 }), 0);
  for (let k = 0; k <= 10; k++) { const d = choisirDepart({ duree: 200 }, () => k / 10); assert.ok(d >= 30 && d <= 120); const c = choisirDepart({ duree: 60, t: 300 }, () => k / 10); assert.ok(c >= 9 && c <= 15); }
});
test("vrai début : ni la publicité ni la mémoire tampon ne comptent", () => {
  const v = creerVeille(); assert.equal(v.voir(3, 40, 40), "attend"); for (let i = 0; i < 8; i++) assert.equal(v.voir(1, 40, 40), "attend", "publicité : la position ne bouge pas"); for (let i = 1; i < 5; i++) assert.equal(v.voir(1, i * 0.1, 40), "attend", "position de la publicité");
  v.raz(); v.voir(1, 40, 40); assert.equal(v.voir(1, 40.1, 40), "attend"); assert.equal(v.voir(1, 40.2, 40), "joue"); assert.equal(v.voir(1, 40.2, 40), "joue", "une mesure répétée n'est pas une coupure"); assert.equal(v.voir(3, 40.3, 40), "attend"); assert.match(raison(150), /interdit/); assert.match(raison(999), /999/);
});
