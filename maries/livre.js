/* Livre d'or : l'image souvenir, dessinée et enregistrée sur la télé. Rien n'est envoyé nulle part.
   dessinerLivre({ duo: "A et B", couleurs, sousTitre, date, mots: [{ nom, char, couleur, texte }], album: [texte] }) → Promise<canvas>
   enregistrer(canvas, nom) télécharge le PNG. */
import { AMI } from "../commun/amis.js";
const L = 1800, MARGE = 90, ECRITURE = "'Segoe Print','Bradley Hand','Comic Sans MS',cursive", TITRE = "'Luckiest Guy','Baloo 2','Segoe UI Black','Arial Black',sans-serif", TEXTE = "'Nunito','Segoe UI',system-ui,sans-serif";
const PAPIERS = ["#fffdf6", "#fdeef0", "#eef6ec", "#fff5dc", "#eaf4f8"];
export function couper(g, texte, large) { // en lignes ; un mot trop long est coupé plutôt que de déborder
  const r = []; let l = "";
  for (let mot of String(texte).split(" ")) {
    while (g.measureText(mot).width > large) { let k = mot.length - 1; while (k > 1 && g.measureText(mot.slice(0, k)).width > large) k--; if (l) { r.push(l); l = ""; } r.push(mot.slice(0, k)); mot = mot.slice(k); }
    if (l && g.measureText(l + " " + mot).width > large) { r.push(l); l = mot; } else l = l ? l + " " + mot : mot;
  }
  if (l) r.push(l); return r;
}
const image = (char) => new Promise((ok) => { if (!AMI[char]) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = AMI[char].img; });
function fleur(g, x, y, r, c) { for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.fillStyle = c; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, 0, 7); g.fill(); } g.fillStyle = "#ffd45e"; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); }
export async function dessinerLivre(o) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), mots = o.mots, col = mots.length < 3 ? Math.max(1, mots.length) : 3, ec = 34, l = mots.length ? Math.min(760, (L - 2 * MARGE - ec * (col - 1)) / col) : 0, gauche = (L - (l * col + ec * (col - 1))) / 2;
  const images = await Promise.all(mots.map((m) => image(m.char))); if (document.fonts) await document.fonts.ready;
  g.font = "400 34px " + ECRITURE; const cartes = mots.map((m, i) => ({ m, im: images[i], lignes: couper(g, m.texte, l - 64) })), bas = Array(col).fill(0);
  cartes.forEach((x) => { const k = bas.indexOf(Math.min(...bas)); x.k = k; x.y = bas[k]; x.h = 36 + x.lignes.length * 48 + 96; bas[k] += x.h + ec; });
  g.font = "700 32px " + TEXTE; const album = (o.album || []).flatMap((t) => couper(g, "• " + t, L - 2 * MARGE - 120)), hMots = Math.max(0, ...bas), hAlbum = album.length ? album.length * 46 + 150 : 0;
  c.width = L; c.height = Math.round(400 + hMots + hAlbum + 110);
  const f = g.createLinearGradient(0, 0, 0, c.height); f.addColorStop(0, "#fdf3e4"); f.addColorStop(1, "#f7dcd8"); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#c08a00"; g.lineWidth = 5; g.strokeRect(34, 34, L - 68, c.height - 68); g.lineWidth = 2; g.strokeRect(46, 46, L - 92, c.height - 92);
  for (const [x, y] of [[60, 60], [L - 60, 60], [60, c.height - 60], [L - 60, c.height - 60]]) [[0, 0, 34, "#ee8fa5"], [46, 8, 24, "#fffdf6"], [6, 48, 24, "#f7c4cf"]].forEach(([a, b, r, t]) => fleur(g, x + (x < 500 ? a : -a), y + (y < 200 ? b : -b), r, t));
  g.textAlign = "center"; g.fillStyle = "#8f1c27"; let t = 92; do { g.font = "400 " + t + "px " + TITRE; t -= 4; } while (g.measureText(o.duo).width > L - 420 && t > 30); g.fillText(o.duo, L / 2, 190);
  g.fillStyle = "#14304f"; g.font = "900 38px " + TEXTE; g.fillText(o.sousTitre || "", L / 2, 262); g.font = "700 30px " + TEXTE; g.fillText(o.date || "", L / 2, 316);
  for (const x of cartes) {
    const X = gauche + x.k * (l + ec), Y = 380 + x.y; g.save(); g.shadowColor = "#14304f33"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = PAPIERS[cartes.indexOf(x) % 5]; g.beginPath(); g.roundRect(X, Y, l, x.h, 18); g.fill(); g.restore();
    g.textAlign = "left"; g.fillStyle = "#23324a"; g.font = "400 34px " + ECRITURE; x.lignes.forEach((s, i) => g.fillText(s, X + 32, Y + 62 + i * 48));
    const cy = Y + x.h - 52, cx = X + 66; g.fillStyle = x.m.couleur || "#2183d6"; g.beginPath(); g.arc(cx, cy, 36, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(cx, cy, 31, 0, 7); g.fillStyle = "#fff"; g.fill(); g.clip();
    if (x.im) g.drawImage(x.im, cx - 33, cy - 34, 66, 66 * x.im.height / x.im.width); else { g.fillStyle = "#14304f"; g.textAlign = "center"; g.font = "400 36px " + TITRE; g.fillText((Array.from(x.m.nom)[0] || "?").toUpperCase(), cx, cy + 14); } g.restore();
    g.textAlign = "left"; g.fillStyle = "#8f1c27"; g.font = "900 32px " + TEXTE; g.fillText(x.m.nom, X + 118, cy + 11, l - 140);
  }
  if (album.length) { const Y = 390 + hMots; g.textAlign = "center"; g.fillStyle = "#8f1c27"; g.font = "400 48px " + TITRE; g.fillText("Ce soir, on a appris que…", L / 2, Y + 60); g.textAlign = "left"; g.fillStyle = "#14304f"; g.font = "700 32px " + TEXTE; album.forEach((s, i) => g.fillText(s, MARGE + 60 + (s[0] === "•" ? 0 : 26), Y + 122 + i * 46)); }
  return c;
}
export function enregistrer(c, nom) { return new Promise((ok) => c.toBlob((b) => { if (!b) return ok(false); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); ok(b.size); }, "image/png")); }
