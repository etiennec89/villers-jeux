/* Avatars de Villers : le visage, peint au pinceau sur une petite texture.
   peindreVisages(fiche, taille) → canvas de 4 × 4 cases, une case par expression (et par direction du regard).
   Changer d'expression = décaler la texture (CASES) : rien à redessiner ni à renvoyer à la carte graphique.
   Dans chaque case, le coin en bas à gauche est blanc : tout ce qui n'est pas le visage (cheveux, habits…) y lit sa couleur
   de sommet, ce qui permet une seule matière et un seul appel de dessin par personnage.
   Repère de dessin : h vers la droite de l'image (la gauche du personnage), y vers le haut, menton vers 0, yeux à 0.262. */
export const CHAMP = 0.58, BLANC = 0.09, YEUX_Y = 0.262, YEUX_H = 0.092;
export const CASES = { // [colonne, rangée] ; trois cases = regard au centre, à sa gauche, à sa droite
  neutre: [[0, 0], [1, 0], [2, 0]], cligne: [[3, 0]], sourire: [[0, 1], [1, 1], [2, 1]], dort: [[3, 1]],
  effort: [[0, 2], [1, 2], [2, 2]], surprise: [[3, 2]], victoire: [[0, 3]], decu: [[1, 3]], etourdi: [[2, 3]], clin: [[3, 3]]
};
const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mel = (a, b, t) => { const p = rvb(a), q = rvb(b); return "#" + p.map((x, i) => Math.round(x + (q[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
const alpha = (h, a) => { const [r, v, b] = rvb(h); return `rgba(${r},${v},${b},${a})`; };
/* petit hasard toujours pareil, pour les taches de rousseur et les coups de pinceau */
const hasard = (g) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

/* réglages de chaque expression : o = ouverture des yeux, sy = hauteur des sourcils, sa = inclinaison (+ = froncés), b = bouche */
const EXPR = {
  neutre: {}, cligne: { ferme: "bas" }, dort: { ferme: "bas", sy: -.006, b: "petit" }, sourire: { sy: .006, b: "large" },
  effort: { o: .72, sy: -.014, sa: .32, b: "serre" }, surprise: { o: 1.2, sy: .03, sa: -.1, b: "rond" }, victoire: { ferme: "haut", sy: .02, b: "rire" },
  decu: { o: .82, sy: .004, sa: -.36, b: "moue", bas: 1 }, etourdi: { spirale: 1, sy: .014, sa: -.2, b: "vague" }, clin: { clin: 1, sy: .008, b: "coin" }
};

/* trait de pinceau effilé : courbe quadratique a → c → b, épaisseur e au milieu */
function trait(c, a, m, b, e, coul, bouts = .15) {
  const n = 14, H = [], B = []; c.beginPath();
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * m[1] + t * t * b[1];
    let dx = u * (m[0] - a[0]) + t * (b[0] - m[0]), dy = u * (m[1] - a[1]) + t * (b[1] - m[1]); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = e / 2 * (bouts + (1 - bouts) * Math.sin(Math.PI * Math.min(1, Math.max(0, .06 + .88 * t))) ** .7); H.push([x - dy * w, y + dx * w]); B.push([x + dy * w, y - dx * w]); }
  H.concat(B.reverse()).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = coul; c.fill(); c.lineJoin = c.lineCap = "round"; c.lineWidth = e * .22; c.strokeStyle = coul; c.stroke();
}

function oeil(c, F, X, s, gx) { // s = -1 : à gauche de l'image
  const Y = F.yeux, t = Y.taille || 1, w = .039 * t, o = X.o == null ? (Y.ouvert || 1) : X.o * Math.min(1, (Y.ouvert || 1) + .1), h = .042 * t * o, cx = s * (Y.ecart || YEUX_H), cy = YEUX_Y + (Y.haut || 0), encre = F.encre, ferme = X.ferme || (X.clin && s > 0 ? "haut" : null);
  c.save(); c.translate(cx, cy); c.rotate(s * (Y.incline || 0));
  if (ferme) { const d = ferme === "haut" ? .026 : -.018; trait(c, [-w * 1.02, -d * .45], [0, d * 1.5], [w * 1.02, -d * .45], .0135, encre, .35); if (Y.cils) for (const k of [0, 1]) trait(c, [s * w * (.75 + .2 * k), ferme === "haut" ? -.002 : -.004], [s * w * 1.15, .001], [s * w * (1.28 + .1 * k), ferme === "haut" ? .008 - .012 * k : -.016 + .012 * k], .006, encre); c.restore(); return; }
  const forme = () => { c.beginPath(); c.moveTo(-w, -h * .1); c.bezierCurveTo(-w * .86, h * .92, w * .86, h * .92, w, -h * .1); c.bezierCurveTo(w * .8, -h * .98, -w * .8, -h * .98, -w, -h * .1); c.closePath(); };
  forme(); c.fillStyle = "#fffdf7"; c.fill(); c.save(); forme(); c.clip();
  if (X.spirale) { c.beginPath(); for (let i = 0; i <= 44; i++) { const a = i * .36, r = .0015 + i * .00078 * t; c[i ? "lineTo" : "moveTo"](Math.cos(a * s) * r, Math.sin(a * s) * r); } c.lineWidth = .0072; c.strokeStyle = encre; c.lineCap = "round"; c.stroke(); }
  else { const r = .0285 * t, px = gx * w * .42, py = X.bas ? -h * .22 : -h * .02; c.translate(px, py);
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = mel(Y.couleur, "#1a1210", .45); c.fill(); c.beginPath(); c.arc(0, -r * .1, r * .83, 0, 7); c.fillStyle = Y.couleur; c.fill();
    c.beginPath(); c.ellipse(0, -r * .5, r * .56, r * .3, 0, 0, 7); c.fillStyle = mel(Y.couleur, "#ffe9c0", .42); c.fill(); c.beginPath(); c.arc(0, 0, r * .5, 0, 7); c.fillStyle = "#17100f"; c.fill();
    c.fillStyle = "#ffffff"; c.beginPath(); c.arc(-r * .34, r * .40, r * .27, 0, 7); c.fill(); c.beginPath(); c.arc(r * .36, -r * .34, r * .12, 0, 7); c.fill(); c.translate(-px, -py); }
  c.beginPath(); c.moveTo(-w * 1.1, -h * .1); c.bezierCurveTo(-w * .86, h * .5, w * .86, h * .5, w * 1.1, -h * .1); c.lineTo(w * 1.1, h * 1.3); c.lineTo(-w * 1.1, h * 1.3); c.closePath(); c.fillStyle = "rgba(70,35,30,.13)"; c.fill(); c.restore();
  trait(c, [-w * 1.05, -h * .16], [0, h * 1.46], [w * 1.05, -h * .16], .0125, encre, .4); // paupière du haut, trait qui s'épaissit au milieu
  trait(c, [-w * .6, -h * .62], [0, -h * .98], [w * .6, -h * .62], .0042, alpha(F.traitDoux, .75));
  if (Y.cils) { trait(c, [s * w * .72, h * .36], [s * w * 1.05, h * .5], [s * w * 1.36, h * .82], .0085, encre, .1); trait(c, [s * w * .92, h * .02], [s * w * 1.18, h * .1], [s * w * 1.42, h * .32], .0075, encre, .1); }
  c.restore();
}

function sourcil(c, F, X, s) {
  const S = F.sourcils, cx = s * ((F.yeux.ecart || YEUX_H) + .002), y = YEUX_Y + .066 * (F.yeux.taille || 1) + (S.haut || 0) + (X.sy || 0) + (X.clin && s > 0 ? -.012 : X.clin ? .014 : 0), l = .044 * (S.long || 1), a = (S.angle || 0) + (X.sa || 0) + (S.seul === s ? .25 : 0);
  c.save(); c.translate(cx, y + (S.seul === s ? .012 : 0)); c.rotate(s * a); trait(c, [-s * l, -.006], [s * l * .1, .017 * (S.arque == null ? 1 : S.arque)], [s * l * 1.1, -.010], S.ep || .015, S.couleur || F.encreCheveux, .42); c.restore();
}

function bouche(c, F, type) {
  const B = F.bouche, L = B.large || 1, y0 = .128 + (B.haut || 0), levre = B.levres || F.levre, trou = "#7a2430", T = (w, d, e = .0095, dx = 0) => trait(c, [-w + dx, y0 + d * .4], [dx, y0 - d * 1.25], [w + dx, y0 + d * .4], e, F.traitBouche, .3);
  const lippe = (w, k) => { if (B.levres) { c.save(); c.globalAlpha = .92; trait(c, [-w, y0], [0, y0 - k * 1.4], [w, y0], .020, B.levres, .1); c.restore(); } else trait(c, [-w * .4, y0 - k - .020], [0, y0 - k - .026], [w * .4, y0 - k - .020], .005, alpha(F.traitDoux, .55)); };
  const ouverte = (w, h, dents, langue, haut = .3) => { const f = () => { c.beginPath(); c.moveTo(-w, y0 + .010); c.bezierCurveTo(-w * .5, y0 + .010 - h * haut * .5, w * .5, y0 + .010 - h * haut * .5, w, y0 + .010); c.bezierCurveTo(w * .84, y0 - h * 1.2, -w * .84, y0 - h * 1.2, -w, y0 + .010); c.closePath(); };
    if (B.levres) { f(); c.lineWidth = .016; c.lineJoin = "round"; c.strokeStyle = B.levres; c.stroke(); } f(); c.fillStyle = trou; c.fill(); c.save(); f(); c.clip();
    if (langue) { c.beginPath(); c.ellipse(0, y0 - h * .92, w * .5, h * .36, 0, 0, 7); c.fillStyle = "#e8737a"; c.fill(); }
    if (dents) { c.beginPath(); c.moveTo(-w, y0 + .03); c.lineTo(w, y0 + .03); c.lineTo(w * .9, y0 - h * dents); c.quadraticCurveTo(0, y0 - h * dents - h * .3, -w * .9, y0 - h * dents); c.closePath(); c.fillStyle = "#fffdf6"; c.fill(); } c.restore();
    f(); c.lineWidth = .0062; c.lineJoin = "round"; c.strokeStyle = F.traitBouche; c.stroke(); if (!B.levres) trait(c, [-w * .35, y0 - h - .012], [0, y0 - h - .018], [w * .35, y0 - h - .012], .005, alpha(F.traitDoux, .5)); };
  const coins = (w) => { for (const s of [-1, 1]) trait(c, [s * (w + .001), y0 + .002], [s * (w + .008), y0 + .010], [s * (w + .004), y0 + .020], .005, alpha(F.traitDoux, .8)); };
  if (B.type === "bebe" && (type === "large" || type === "rire")) { ouverte(type === "rire" ? .052 : .044, type === "rire" ? .046 : .036, 0, 1); coins(type === "rire" ? .052 : .044); return; } // pas encore de dents
  switch (type) {
    case "douce": lippe(.040 * L, .010); T(.047 * L, .013); coins(.047 * L); break;
    case "droite": lippe(.03 * L, .002); T(.036 * L, -.003); break;
    case "coin": lippe(.03 * L, .006); trait(c, [-.036 * L, y0 - .004], [.008, y0 - .016], [.048 * L, y0 + .014], .0095, F.traitBouche, .3); trait(c, [.050 * L, y0 + .004], [.060 * L, y0 + .014], [.052 * L, y0 + .026], .005, alpha(F.traitDoux, .8)); break;
    case "dents": ouverte(.056 * L, .026, .72, 0); coins(.056 * L); break;
    case "large": ouverte(.062 * L, .034, .62, 0); coins(.062 * L); break;
    case "rire": ouverte(.064 * L, .056, .30, 1); coins(.064 * L); break;
    case "bebe": ouverte(.040, .036, .0, 1); coins(.040); break;
    case "serre": { const w = .046 * L; c.beginPath(); c.roundRect(-w, y0 - .017, w * 2, .034, .014); c.fillStyle = "#fffdf6"; c.fill(); c.lineWidth = .0068; c.strokeStyle = F.traitBouche; c.stroke(); c.lineWidth = .0035; c.beginPath(); c.moveTo(-w * .95, y0); c.lineTo(w * .95, y0); for (const q of [-.5, 0, .5]) { c.moveTo(q * w, y0 - .014); c.lineTo(q * w, y0 + .014); } c.strokeStyle = alpha(F.traitBouche, .5); c.stroke(); break; }
    case "rond": c.beginPath(); c.ellipse(0, y0 - .008, .021, .028, 0, 0, 7); c.fillStyle = trou; c.fill(); c.lineWidth = B.levres ? .012 : .007; c.strokeStyle = B.levres || F.traitBouche; c.stroke(); c.beginPath(); c.ellipse(0, y0 - .024, .012, .008, 0, 0, 7); c.fillStyle = "#e8737a"; c.fill(); break;
    case "moue": T(.036 * L, -.014); trait(c, [-.014, y0 - .024], [0, y0 - .018], [.014, y0 - .024], .005, alpha(F.traitDoux, .7)); break;
    case "vague": c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -.044 + .088 * i / 24; c[i ? "lineTo" : "moveTo"](x, y0 + .008 * Math.sin(i * .78)); } c.lineWidth = .0092; c.lineCap = "round"; c.strokeStyle = F.traitBouche; c.stroke(); break;
    case "petit": c.beginPath(); c.ellipse(0, y0 - .002, .010, .009, 0, 0, 7); c.fillStyle = trou; c.fill(); break;
  }
}

/* barbes : zone peinte (le relief est donné au maillage par avatar.js, avec la même forme) */
export const BARBES = { // bord haut de la barbe, du favori vers le nez, puis limite du bas du visage ; force = relief
  complete: { bord: [[.29, .30], [.246, .265], [.222, .20], [.165, .150], [.105, .142], [.074, .168], [.030, .184], [0, .180]], force: 1 },
  courte: { bord: [[.29, .28], [.255, .235], [.238, .150], [.180, .085], [.105, .085], [.070, .120], [.030, .172], [0, .172]], force: .3, doux: 1 },
  bouc: { bord: [[.046, -.02], [.068, .035], [.078, .085], [.078, .145], [.055, .172], [.025, .180], [0, .177]], force: .8 },
  bouc_court: { bord: [[.022, -.02], [.040, .045], [.032, .082], [.010, .090], [0, .088]], force: .5 }
};
function barbe(c, F) {
  const B = F.barbe; if (!B) return; const Z = BARBES[B.type], coul = B.couleur || F.encreCheveux, r = hasard(77); c.save(); c.globalAlpha = B.densite || 1;
  if (Z) for (const pas of Z.doux ? [0, 1, 2, 3, 4] : [0]) { if (Z.doux) { c.globalAlpha = 1 - (1 - B.densite) ** .3; c.setTransform(c.base); c.translate(0, .016 - pas * .010); } // barbe de quelques jours : bord fondu en plusieurs voiles
    const b = Z.bord; c.beginPath(); c.moveTo(-.34, -.1); c.lineTo(-b[0][0], b[0][1]); for (let i = 1; i < b.length; i++) c.quadraticCurveTo(-b[i - 1][0], b[i - 1][1], -(b[i - 1][0] + b[i][0]) / 2, (b[i - 1][1] + b[i][1]) / 2); c.lineTo(0, b[b.length - 1][1]); for (let i = b.length - 1; i > 0; i--) c.quadraticCurveTo(b[i][0], b[i][1], (b[i - 1][0] + b[i][0]) / 2, (b[i - 1][1] + b[i][1]) / 2); c.lineTo(b[0][0], b[0][1]); c.lineTo(b[0][0] < .1 ? b[0][0] : .34, -.1); if (b[0][0] < .1) c.lineTo(-b[0][0], -.1); c.closePath(); c.fillStyle = coul; c.fill();
    if (pas === (Z.doux ? 4 : 0) && (B.densite || 1) > .5) for (let i = 0; i < 46; i++) { const h = (r() - .5) * .36, y = .012 + r() * .10; if (Math.abs(h) < .055 && y > .09) continue; if (b[0][0] < .1 && Math.abs(h) > .06) continue; trait(c, [h, y + .012], [h + .003, y], [h + h * .06, y - .016], .0055, alpha(r() > .5 ? mel(coul, "#ffffff", .16) : mel(coul, "#000000", .22), .6), .1); } }
  if (Z && Z.doux) { c.setTransform(c.base); c.globalAlpha = B.densite; }
  if (B.moustache || B.type === "moustache") for (const s of [-1, 1]) trait(c, [s * .004, .176], [s * .030, .184], [s * .070, .150], B.moustache || .017, coul, .3);
  c.restore();
}

function visage(c, F, nom, gx) {
  const X = EXPR[nom], r = hasard(1234); c.fillStyle = F.peau; c.fillRect(-.5, -.1, 1, 1);
  // joues roses, bas du visage légèrement plus chaud
  for (const s of [-1, 1]) { const g = c.createRadialGradient(s * .148, .172, .004, s * .148, .172, .066); g.addColorStop(0, alpha(F.joues, F.rose * .8)); g.addColorStop(.55, alpha(F.joues, F.rose * .44)); g.addColorStop(1, alpha(F.joues, 0)); c.fillStyle = g; c.fillRect(s * .148 - .07, .09, .14, .16); }
  if (F.rousseur) for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, h = s * (.035 + r() * .135), y = .165 + r() * .055; c.beginPath(); c.arc(h, y, .0022 + r() * .0020, 0, 7); c.fillStyle = alpha(mel(F.peau, "#a04a20", .55), .7 * F.rousseur); c.fill(); }
  if (F.rides) for (const s of [-1, 1]) { trait(c, [s * .072, .178], [s * .096, .150], [s * .088, .112], .0045, alpha(F.traitDoux, F.rides), .1); trait(c, [s * .150, .262], [s * .162, .266], [s * .174, .274], .0042, alpha(F.traitDoux, F.rides), .1); trait(c, [s * .150, .250], [s * .162, .248], [s * .174, .246], .0042, alpha(F.traitDoux, F.rides), .1); }
  barbe(c, F);
  if (F.barbe && BARBES[F.barbe.type] && F.barbe.type !== "bouc_court") { c.beginPath(); c.ellipse(0, .124, .052 * (F.bouche.large || 1), .019, 0, 0, 7); c.fillStyle = mel(F.peau, F.joues, .3); c.globalAlpha = .9; c.fill(); c.globalAlpha = 1; } // les lèvres restent dégagées
  for (const g of F.grains || []) { c.beginPath(); c.arc(g[0], g[1], .0035, 0, 7); c.fillStyle = mel(F.peau, "#4a2614", .7); c.fill(); }
  bouche(c, F, X.b || F.bouche.type || "douce");
  for (const s of [-1, 1]) { oeil(c, F, X, s, gx); sourcil(c, F, X, s); }
}

export function peindreVisages(F, taille = 256) {
  const cv = document.createElement("canvas"); cv.width = cv.height = taille * 4; const c = cv.getContext("2d");
  for (const [nom, cases] of Object.entries(CASES)) cases.forEach(([x, y], i) => {
    c.save(); c.beginPath(); c.rect(x * taille, y * taille, taille, taille); c.clip(); c.translate((x + .5) * taille, (y + 1) * taille); c.scale(taille / CHAMP, -taille / CHAMP); c.base = c.getTransform(); visage(c, F, nom, [0, 1, -1][i]); c.restore();
    c.fillStyle = "#ffffff"; c.fillRect(x * taille, (y + 1 - BLANC) * taille, taille * BLANC, taille * BLANC);
  });
  return cv;
}
