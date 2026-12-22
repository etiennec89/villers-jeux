/* Coup de feu à la crêperie — pictogrammes dessinés sur canvas (aucun fichier) : commandes, bulles, panneaux des bacs.
   icone(nom, taille) → canvas, gardé en cache ; crepeIcone(garn, pliee) ; url(canvas) pour le HTML. */
const T = 128, ENCRE = "#3a2417";
const rond = (g, x, y, r, c, t = 5) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); if (t) { g.lineWidth = t; g.stroke(); } };
const forme = (g, c, d, t = 5) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (t) { g.lineWidth = t; g.stroke(p); } };
const DESSINS = {
  sucre(g) { for (const [x, y, r] of [[22, 60, -0.1], [66, 64, 0.12], [44, 24, 0.05]]) { g.save(); g.translate(x + 22, y + 22); g.rotate(r); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(-21, -21, 42, 42, 7); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = "#bcd3e6"; for (const [a, b] of [[-8, -6], [6, 2], [-4, 10], [9, -11]]) g.fillRect(a, b, 5, 5); g.restore(); } },
  citron(g) { g.save(); g.translate(64, 64); g.rotate(-0.5); forme(g, "#ffd92e", "M-54 0C-46-6-42-12-36-22C-18-46 18-46 36-22C42-12 46-6 54 0C46 6 42 12 36 22C18 46-18 46-36 22C-42 12-46 6-54 0Z"); g.fillStyle = "#fff6a8"; g.beginPath(); g.ellipse(-10, -16, 17, 7, -0.3, 0, 7); g.fill(); g.restore(); },
  caramel(g) { forme(g, "#e7f1f5", "M28 44H100V98Q100 114 84 114H44Q28 114 28 98Z"); forme(g, "#c8741a", "M31 58Q48 48 64 58T97 58V97Q97 111 83 111H45Q31 111 31 97Z", 0); forme(g, "#c23b2e", "M22 26H106V46H22Z"); forme(g, "#c8741a", "M58 46V70Q58 78 65 78T72 70V46Z", 0); g.fillStyle = "#f1a94a"; g.beginPath(); g.roundRect(40, 68, 9, 28, 4); g.fill(); },
  chocolat(g) { g.save(); g.translate(64, 64); g.rotate(0.22); g.fillStyle = "#6b3a1f"; g.beginPath(); g.roundRect(-34, -48, 68, 96, 9); g.fill(); g.lineWidth = 5; g.stroke(); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { g.fillStyle = "#8d5230"; g.beginPath(); g.roundRect(-27 + i * 29, -41 + j * 29, 24, 24, 5); g.fill(); g.fillStyle = "#a96b43"; g.fillRect(-23 + i * 29, -37 + j * 29, 12, 4); } g.restore(); },
  pomme(g) { forme(g, "#5fb53c", "M64 42C48 26 16 34 18 68C20 98 42 116 64 106C86 116 108 98 110 68C112 34 80 26 64 42Z"); forme(g, null, "M64 42Q62 26 70 14", 7); forme(g, "#2f8a3a", "M70 24Q88 6 102 18Q90 36 70 24Z", 4); g.fillStyle = "#b9e58f"; g.beginPath(); g.ellipse(38, 58, 8, 14, 0.4, 0, 7); g.fill(); },
  fraise(g) { forme(g, "#e5273e", "M64 114C36 100 16 70 22 48C26 34 48 32 64 40C80 32 102 34 106 48C112 70 92 100 64 114Z"); forme(g, "#3a9a3f", "M64 44L44 52L40 34L22 30L46 20L64 8L82 20L106 30L88 34L84 52Z", 4); g.fillStyle = "#ffe08a"; for (const [x, y] of [[42, 62], [64, 60], [86, 62], [52, 80], [76, 80], [64, 97]]) { g.beginPath(); g.ellipse(x, y, 3.6, 5.4, 0, 0, 7); g.fill(); } },
  jambon(g) { forme(g, "#f7a8a8", "M22 70C14 36 44 14 76 20C108 26 118 54 108 80C98 106 72 112 52 108C32 104 26 90 22 70Z"); forme(g, null, "M22 70C14 36 44 14 76 20C108 26 118 54 108 80C98 106 72 112 52 108C32 104 26 90 22 70Z", 5); g.lineWidth = 8; g.strokeStyle = "#fff0ea"; g.beginPath(); g.ellipse(66, 64, 33, 32, 0, 2.4, 5.2); g.stroke(); g.strokeStyle = ENCRE; rond(g, 74, 70, 12, "#fff0ea", 4); rond(g, 74, 70, 4, "#e8b9a8", 0); },
  fromage(g) { forme(g, "#ffd049", "M12 76L88 28Q112 38 116 66V98L12 104Z"); forme(g, "#f0ae22", "M12 76L116 66V98L12 104Z"); for (const [x, y, r] of [[42, 88, 8], [78, 84, 10], [66, 56, 7], [92, 52, 5]]) rond(g, x, y, r, "#c98412", 0); },
  oeuf(g) { forme(g, "#fff", "M58 14C84 8 96 26 104 44C122 58 116 90 96 96C84 116 52 118 38 102C14 98 6 72 20 54C22 32 36 18 58 14Z"); rond(g, 62, 62, 24, "#ffb81c", 4); g.fillStyle = "#ffe48a"; g.beginPath(); g.ellipse(54, 53, 7, 5, -0.5, 0, 7); g.fill(); },
  crepe(g) { rond(g, 64, 66, 54, "#e8b45e", 5); rond(g, 64, 66, 43, "#f5d28c", 0); g.fillStyle = "#d3913d"; for (const [x, y, r] of [[40, 48, 5], [84, 44, 6], [90, 80, 5], [50, 92, 6], [66, 66, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } },
  assiette(g) { rond(g, 64, 64, 54, "#fff", 5); rond(g, 64, 64, 35, "#e9f1f5", 3); },
  sales(g) { rond(g, 64, 64, 54, "#f4efe2", 5); rond(g, 64, 64, 35, "#e5dcc6", 3); forme(g, "#a5622a", "M46 56Q60 44 74 58T88 76Q72 88 58 76T46 56Z", 0); },
  pate(g) { forme(g, null, "M88 40L112 10", 11); g.strokeStyle = "#b9c4cc"; forme(g, null, "M88 40L112 10", 5); g.strokeStyle = ENCRE; forme(g, "#6aa4c8", "M14 52H114Q112 108 64 112Q16 108 14 52Z"); g.beginPath(); g.ellipse(64, 52, 50, 16, 0, 0, 7); g.fillStyle = "#f7e2ae"; g.fill(); g.lineWidth = 5; g.stroke(); },
  billig(g) { rond(g, 64, 64, 54, "#3d4247", 5); rond(g, 64, 64, 42, "#23272b", 0); g.strokeStyle = "#ff7a2e"; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke(); g.strokeStyle = ENCRE; },
  plier(g) { forme(g, "#f5d28c", "M14 34H114L64 116Z"); forme(g, "#e8b45e", "M14 34H114L100 52H25Z", 4); forme(g, null, "M64 52V116", 4); },
  couper(g) { g.save(); g.translate(64, 64); g.rotate(-0.7); g.fillStyle = "#dfe8ee"; g.beginPath(); g.moveTo(-58, -4); g.quadraticCurveTo(-30, -26, 14, -18); g.lineTo(14, 12); g.lineTo(-40, 12); g.closePath(); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = "#a3502f"; g.beginPath(); g.roundRect(14, -18, 44, 20, 8); g.fill(); g.stroke(); g.restore(); },
  laver(g) { rond(g, 64, 70, 44, "#fff", 5); rond(g, 64, 70, 28, "#e3eef4", 3); for (const [x, y, r] of [[30, 40, 15], [54, 26, 11], [98, 44, 17], [22, 84, 10], [104, 84, 11]]) { rond(g, x, y, r, "#a9def3dd", 4); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.25, 0, 7); g.fill(); } },
  rallumer(g) { forme(g, "#ff7a2e", "M64 8C70 34 104 48 100 82C98 104 82 118 64 118S30 104 28 82C26 62 42 54 44 34C54 40 62 28 64 8Z"); forme(g, "#ffd049", "M66 56C70 70 86 76 82 94C80 106 72 112 64 112S48 106 47 94C46 82 58 76 66 56Z", 0); },
  eteint(g) { g.globalAlpha = 0.45; DESSINS.rallumer(g); g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 18; g.beginPath(); g.moveTo(18, 18); g.lineTo(110, 110); g.stroke(); g.strokeStyle = "#c3202f"; g.lineWidth = 11; g.stroke(); g.strokeStyle = ENCRE; },
  alerte(g) { forme(g, "#ffc933", "M64 10L120 110H8Z", 7); g.fillStyle = ENCRE; g.beginPath(); g.roundRect(57, 42, 14, 38, 6); g.fill(); g.beginPath(); g.arc(64, 95, 8, 0, 7); g.fill(); },
  brulee(g) { rond(g, 64, 66, 52, "#33261f", 5); rond(g, 64, 66, 38, "#4b3a30", 0); g.strokeStyle = "#ff7a2e"; g.lineWidth = 9; g.beginPath(); g.moveTo(44, 46); g.lineTo(84, 86); g.moveTo(84, 46); g.lineTo(44, 86); g.stroke(); g.strokeStyle = ENCRE; },
  servir(g) { forme(g, "#ffc933", "M16 92C16 34 112 34 112 92Z"); rond(g, 64, 38, 8, "#ffc933", 5); g.fillStyle = "#c08a00"; g.beginPath(); g.roundRect(6, 92, 116, 16, 8); g.fill(); g.lineWidth = 5; g.stroke(); },
  jeter(g) { forme(g, "#7f9aa8", "M28 42H100L92 116H36Z"); forme(g, "#a9c0cb", "M20 28H108V44H20Z"); forme(g, null, "M50 28V16H78V28", 6); g.lineWidth = 5; for (const x of [50, 64, 78]) { g.beginPath(); g.moveTo(x, 56); g.lineTo(x, 102); g.stroke(); } },
  mouette(g) { forme(g, "#fff", "M8 40Q30 20 54 46Q64 40 74 46Q98 20 120 40Q98 44 84 66Q64 92 44 66Q30 44 8 40Z"); rond(g, 57, 58, 4, ENCRE, 0); rond(g, 71, 58, 4, ENCRE, 0); forme(g, "#ff9a1f", "M56 68H72L64 84Z", 4); },
  car(g) { g.fillStyle = "#e2574c"; g.beginPath(); g.roundRect(8, 26, 112, 70, 14); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = "#cdeaf6"; for (const x of [18, 45, 72]) { g.beginPath(); g.roundRect(x, 38, 22, 24, 4); g.fill(); } g.beginPath(); g.roundRect(99, 38, 16, 34, 4); g.fill(); rond(g, 36, 98, 13, "#444", 5); rond(g, 92, 98, 13, "#444", 5); },
  etoile(g) { forme(g, "#ffc933", "M64 8L81 46L122 50L91 78L100 118L64 97L28 118L37 78L6 50L47 46Z", 6); },
  etoileVide(g) { forme(g, "#ffffff66", "M64 8L81 46L122 50L91 78L100 118L64 97L28 118L37 78L6 50L47 46Z", 6); }
};
const CACHE = new Map();
export function icone(nom, taille = T) {
  const k = nom + taille; if (CACHE.has(k)) return CACHE.get(k);
  const c = document.createElement("canvas"); c.width = c.height = taille; const g = c.getContext("2d"); g.scale(taille / T, taille / T); g.strokeStyle = ENCRE; g.lineJoin = g.lineCap = "round"; DESSINS[nom](g); CACHE.set(k, c); return c;
}
const URLS = new Map();
export function url(nom, taille = 160) { const k = nom + taille; if (!URLS.has(k)) URLS.set(k, icone(nom, taille).toDataURL()); return URLS.get(k); }
export const existe = (nom) => nom in DESSINS;
/* bulle au-dessus d'une crêpe : ses garnitures, puis ce qu'il faut faire */
export function bulle(noms, fond = "#fffdf6", bord = ENCRE) {
  const k = "b" + noms.join() + fond; if (CACHE.has(k)) return CACHE.get(k); const n = Math.max(1, noms.length), c = document.createElement("canvas"); c.width = n * 92 + 36; c.height = 148; const g = c.getContext("2d");
  g.fillStyle = fond; g.strokeStyle = bord; g.lineWidth = 7; g.lineJoin = "round"; g.beginPath(); g.roundRect(5, 5, c.width - 10, 112, 40); g.fill(); g.stroke(); g.beginPath(); g.moveTo(c.width / 2 - 16, 115); g.lineTo(c.width / 2, 142); g.lineTo(c.width / 2 + 16, 115); g.fill(); g.stroke(); g.fillRect(c.width / 2 - 15, 105, 30, 10);
  noms.forEach((nom, i) => g.drawImage(icone(nom, 96), 18 + i * 92 - 2, 13)); CACHE.set(k, c); return c;
}
