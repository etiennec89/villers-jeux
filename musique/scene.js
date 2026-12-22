/* Le concert sur la plage : les cabines sont l'égaliseur, un crabe tient les platines, les mouettes battent la mesure.
   Dessin 2D dans un repère de 100 × 56,25 (le même « u » que style.css). La journée avance avec la partie : midi, soir, nuit. */
const L = 100, H = 56.25, TAU = Math.PI * 2, SOL = 29.5;
const mel = (a, b, k) => { const x = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), y = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",") + ")"; };
const HEURES = [ // ciel haut, ciel bas, mer loin, mer près, sable clair, sable foncé, voile de nuit
  ["#6fbfe0", "#fdf0d2", "#2f86ae", "#8fd0d0", "#f8e9c8", "#e3c78d", 0], ["#5fa9d8", "#ffe3b0", "#2a7aa6", "#7fc2c4", "#f6e0b4", "#dcb97a", 0.02],
  ["#6a6bb0", "#ffb27a", "#4a6a9c", "#e79a83", "#f0cb9a", "#c79a68", 0.12], ["#141f4a", "#5a5a94", "#16325c", "#3d6a90", "#b7a684", "#7d6f5c", 0.34]
];
const RAYURES = [["#cf2f3b", "#fffdf6"], ["#1b6a97", "#fffdf6"], ["#ffc933", "#fffdf6"], ["#1f7d4d", "#fffdf6"], ["#e8743b", "#fffdf6"], ["#6d9fc4", "#fffdf6"]];
const PLACES = [1.6, 7.6, 13.6, 19.6, 25.6, 31.6, 62.6, 68.6, 74.6, 80.6, 86.6, 92.6], LARG = 5.8;

export function creerScene(canvas, son) {
  const g = canvas.getContext("2d", { alpha: false }), N = PLACES.length, niv = new Array(N).fill(0), notes = [], etoiles = Array.from({ length: 60 }, (_, i) => [(i * 37.7) % 100, (i * 13.3) % 15, 0.05 + (i % 4) * 0.03]);
  const S = { mode: "repos", heure: 0, qualite: 1, simule: false }; // mode : repos, musique, pause, fredonne, revele ; simule : musique jouée dans la régie, inaudible d'ici
  const simulees = (n) => Array.from({ length: n }, (_, i) => { const p = (temps * 1.9) % 1, coup = Math.max(0, 1 - p * 3.2), contre = Math.max(0, 1 - ((p + 0.5) % 1) * 4); return Math.min(1, 0.28 + (i < 4 ? coup * 0.6 : i > 8 ? contre * 0.45 : (coup + contre) * 0.25) + 0.2 * Math.sin(temps * (2.1 + i * 0.37) + i * 1.7)); });
  let vue = 0, basses = 0, moy = 0, temps = 0, battement = 0, avant = 0, heure = 0, anime = true, lent = 0, bras = 0;

  function taille() { const k = Math.min(1.5, devicePixelRatio || 1) * S.qualite, w = Math.round(innerWidth * k), h = Math.round(innerHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  const rond = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
  const boite = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); };
  const poly = (c, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = c; g.fill(); };
  const ellipse = (x, y, a, b, c, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); g.fillStyle = c; g.fill(); };

  function ciel(h, haut, gauche, large) {
    const i = Math.min(2, Math.floor(h * 3)), k = h * 3 - i, c = HEURES[i].slice(0, 6).map((x, n) => mel(x, HEURES[i + 1][n], k)), nuit = HEURES[i][6] + (HEURES[i + 1][6] - HEURES[i][6]) * k;
    let d = g.createLinearGradient(0, haut, 0, 19); d.addColorStop(0, c[0]); d.addColorStop(1, c[1]); g.fillStyle = d; g.fillRect(gauche, haut, large, 20 - haut);
    if (h > 0.7) { g.fillStyle = "#fff"; g.globalAlpha = Math.min(1, (h - 0.7) * 4); for (const [x, y, r] of etoiles) { g.beginPath(); g.arc(x, y, r * (1 + 0.4 * Math.sin(temps * 2 + x)), 0, TAU); g.fill(); } g.globalAlpha = 1; }
    const sx = 84 - h * 12, sy = 6.4 + h * 15; if (sy < 23) { rond(sx, sy, 5.4 + basses * 0.7, h > 0.5 ? "#ffd9a033" : "#fff3bd44"); rond(sx, sy, 4.2 + basses * 0.4, h > 0.5 ? "#ffcf8a55" : "#fff3bd66"); rond(sx, sy, 3.1, h > 0.5 ? "#ffb35c" : "#fff3bd"); }
    if (h > 0.75) { const a = (h - 0.75) * 4; g.globalAlpha = a; g.fillStyle = "#fdf6d8"; g.beginPath(); g.arc(71, 6.4, 2.5, 0.507, 4.643); g.arc(72.1, 5.7, 2.2, 4.095, 1.055, true); g.fill(); g.globalAlpha = 1; }
    d = g.createLinearGradient(0, 18.5, 0, 27); d.addColorStop(0, c[2]); d.addColorStop(1, c[3]); g.fillStyle = d; g.fillRect(gauche, 18.5, large, 10);
    g.lineCap = "round"; for (let r = 0; r < 4; r++) { g.strokeStyle = "#ffffff"; g.globalAlpha = 0.22 + r * 0.1; g.lineWidth = 0.13 + r * 0.05; g.beginPath(); for (let x = gauche; x <= gauche + large; x += 1.6) { const y = 19.6 + r * 1.9 + Math.sin(x * (0.5 - r * 0.06) + temps * (0.7 + r * 0.25) * (r % 2 ? 1 : -1)) * (0.16 + basses * 0.5 * (0.5 + r * 0.25)); x === gauche ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1;
    // un petit voilier traverse la baie, les falaises des Vaches Noires au fond à droite
    poly(mel("#8b8f8a", "#2c3352", h), 100 + large - 100, 18.7, 100, 14.6, 95, 14.9, 91, 16.2, 86, 16.6, 81, 17.9, 77, 18.7);
    const bx = ((temps * 0.55) % 130) - 15, by = 19.3 + Math.sin(temps * 1.1) * 0.15; poly("#fffdf6", bx, by - 0.5, bx, by - 4.2, bx + 2.3, by - 0.5); poly("#cf2f3b", bx - 0.2, by - 0.5, bx - 0.2, by - 3.4, bx - 1.6, by - 0.5); poly("#6b4630", bx - 1.9, by - 0.3, bx + 2.6, by - 0.3, bx + 1.9, by + 0.5, bx - 1.2, by + 0.5);
    d = g.createLinearGradient(0, 25, 0, H); d.addColorStop(0, c[4]); d.addColorStop(1, c[5]); g.fillStyle = d; g.beginPath(); g.moveTo(gauche, 27); g.quadraticCurveTo(50, 24.2, gauche + large, 27); g.lineTo(gauche + large, 80); g.lineTo(gauche, 80); g.fill();
    g.strokeStyle = "#ffffffaa"; g.lineWidth = 0.35; g.beginPath(); g.moveTo(gauche, 26.9 + Math.sin(temps * 0.8) * 0.2); g.quadraticCurveTo(50, 24 + Math.sin(temps * 0.8) * 0.3, gauche + large, 26.9 + Math.sin(temps * 0.8) * 0.2); g.stroke();
    g.fillStyle = "#a07d4a44"; for (let k = 0; k < 46; k++) g.fillRect((k * 23.7) % 100, 30 + ((k * 7.3) % 26), 0.22, 0.14); return nuit;
  }

  function mouette(x, y, k, sens) { // elle hoche la tête en rythme
    g.save(); g.translate(x, y); g.scale(sens, 1); const t = k * 0.5; ellipse(0, -1.1, 1.3, 0.75, "#fffdf6", -0.12); ellipse(-0.35, -1.2, 1.05, 0.5, "#9fb0bd", -0.2); poly("#4a5866", -1.2, -1.2, -2, -0.85, -1.1, -0.85); g.strokeStyle = "#e8932b"; g.lineWidth = 0.16; g.beginPath(); g.moveTo(-0.2, -0.45); g.lineTo(-0.2, 0); g.moveTo(0.3, -0.45); g.lineTo(0.3, 0); g.stroke();
    rond(1.05 + t * 0.5, -1.95 + t, 0.62, "#fffdf6"); poly("#ffb02e", 1.55 + t * 0.5, -2.1 + t, 2.5 + t * 0.5, -1.85 + t, 1.55 + t * 0.5, -1.65 + t); rond(1.25 + t * 0.5, -2.1 + t, 0.13, "#14304f"); g.restore();
  }

  function cabine(i, v) {
    const x = PLACES[i], [a, b] = RAYURES[i % RAYURES.length], h = 6.2 + v * 7.2, saut = Math.max(0, v - 0.55) * 1.3, y = SOL + (i % 2) * 0.5 - saut, pen = Math.sin(temps * 6 + i) * v * 0.05;
    g.fillStyle = "#4a34151f"; g.beginPath(); g.ellipse(x + LARG / 2, SOL + (i % 2) * 0.5 + 0.1, LARG * (0.62 - saut * 0.12), 0.55, 0, 0, TAU); g.fill();
    g.save(); g.translate(x + LARG / 2, y); g.rotate(pen); g.translate(-LARG / 2, 0);
    boite(0, -h, LARG, h, 0.15, b); g.fillStyle = a; const r = LARG / 7; for (let k = 0; k < 7; k += 2) g.fillRect(k * r, -h, r, h);
    poly("#6b4630", -0.6, -h + 0.25, LARG / 2, -h - 2.7, LARG + 0.6, -h + 0.25); poly("#fffdf6", 0.45, -h - 0.12, LARG / 2, -h - 2, LARG - 0.45, -h - 0.12); rond(LARG / 2, -h - 0.85, 0.5, a);
    const ouv = Math.max(0, Math.min(1, (v - 0.42) * 3)), dx = LARG / 2 - 1.15, dh = 4.3; boite(dx - 0.2, -dh - 0.2, 2.7, dh + 0.2, 0.15, "#14304f");
    if (ouv > 0.15) { const o = 0.3 + 0.12 * Math.sin(temps * 9 + i); rond(dx + 0.75, -2.7, 0.36, "#fff"); rond(dx + 1.55, -2.7, 0.36, "#fff"); rond(dx + 0.8, -2.65, 0.16, "#14304f"); rond(dx + 1.6, -2.65, 0.16, "#14304f"); ellipse(dx + 1.15, -1.75, 0.42, o, "#cf2f3b"); }
    const pl = 2.3 * (1 - ouv * 0.8); boite(dx, -dh, pl, dh, 0.1, "#fffdf6"); g.fillStyle = a; g.fillRect(dx + pl * 0.15, -dh + 0.4, pl * 0.7, 0.25); g.fillRect(dx + pl * 0.15, -0.9, pl * 0.7, 0.25); rond(dx + pl * 0.82, -2, 0.16, "#c08a00");
    g.restore(); return y - h;
  }

  function enceinte(x, y, b) {
    boite(x, y - 9.6, 5.6, 9.6, 0.5, "#432a1c"); boite(x + 0.3, y - 9.3, 5, 9, 0.35, "#6b4630"); const cone = (cy, r, k) => { rond(x + 2.8, cy, r + 0.2, "#14304f"); rond(x + 2.8, cy, r * (0.86 + k * 0.1), "#31506e"); rond(x + 2.8, cy, r * (0.5 + k * 0.16), "#4d6f8f"); rond(x + 2.8, cy, r * (0.24 + k * 0.1), "#ffc933"); };
    cone(y - 3, 2, b); cone(y - 7.1, 1.35, moy);
  }
  function platine(x, y, tourne) { g.save(); g.translate(x, y); ellipse(0, 0, 3.4, 1.05, "#14304f"); ellipse(0, -0.12, 3.1, 0.92, "#26394f"); g.save(); g.scale(1, 0.3); g.rotate(tourne); for (let k = 0; k < 9; k++) { const a = -0.9 + k * 0.225; poly(k % 2 ? "#ffd9b8" : "#f3a98a", 0, 1.6, Math.sin(a - 0.115) * 2.6, 1.6 - Math.cos(a - 0.115) * 3.6, Math.sin(a + 0.115) * 2.6, 1.6 - Math.cos(a + 0.115) * 3.6); } g.restore(); g.restore(); }

  function crabe() { // le DJ
    const y0 = SOL - 0.2, pause = S.mode === "pause", chef = S.mode === "fredonne", fete = S.mode === "revele", hop = pause ? 0 : basses * 1.1, y = y0 - 9.4 - hop, o = "#a81f2b", c = "#e2434d", cl = "#f2747a";
    ellipse(50, SOL + 0.7, 14.5, 1, "#4a341526"); enceinte(36.6, SOL + 0.6, basses); enceinte(57.8, SOL + 0.6, basses);
    // pattes et corps, derrière la table
    g.strokeStyle = o; g.lineWidth = 0.75; g.lineCap = "round"; g.lineJoin = "round"; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const b = Math.sin(temps * 7 + k) * basses * 0.5; g.beginPath(); g.moveTo(50 + s * 3.6, y + 1.5 + k * 0.5); g.lineTo(50 + s * (5.6 + k * 0.25), y + 1.2 + k + b); g.lineTo(50 + s * (6.4 - k * 0.2), y + 3.4 + k * 0.8); g.stroke(); }
    ellipse(50, y + 1, 5.3 + basses * 0.4, 3.7 - basses * 0.25, o); ellipse(50, y + 0.7, 5 + basses * 0.4, 3.4 - basses * 0.25, c); ellipse(48.6, y - 0.9, 2.2, 0.8, cl, -0.2); [[-2.9, 1.7], [2.9, 1.9], [0, 2.9]].forEach(([a, b]) => rond(50 + a, y + b, 0.32, o));
    // yeux au bout de leurs tiges, casque sur la tête
    for (const s of [-1, 1]) { const ex = 50 + s * 1.7, ey = y - 5 - (pause ? 0.5 : 0) + Math.sin(temps * 5 + s) * basses * 0.3; g.strokeStyle = o; g.lineWidth = 0.6; g.beginPath(); g.moveTo(50 + s * 1.3, y - 2); g.lineTo(ex, ey); g.stroke(); rond(ex, ey, 1.25, "#fffdf6"); const px = pause ? 0 : Math.sin(temps * 1.3) * 0.4; rond(ex + px, ey + (pause ? 0 : 0.25), pause ? 0.42 : 0.58, "#14304f"); rond(ex + px + 0.18, ey, 0.17, "#fff"); if (!pause) { g.fillStyle = c; g.beginPath(); g.arc(ex, ey, 1.28, Math.PI * 1.08, Math.PI * 1.92); g.fill(); } }
    g.strokeStyle = "#14304f"; g.lineWidth = 0.6; g.beginPath(); g.arc(50, y - 0.4, 5.3, Math.PI * 1.13, Math.PI * 1.87); g.stroke(); for (const s of [-1, 1]) { boite(50 + s * 5.1 - 0.75, y - 1.6, 1.5, 3.1, 0.6, "#14304f"); boite(50 + s * 5.5 - 0.4, y - 1.1, 0.8, 2.1, 0.4, "#ffc933"); }
    g.strokeStyle = "#7a1420"; g.lineWidth = 0.32; g.beginPath(); if (pause) g.arc(50, y + 1.6, 0.6, 0, TAU); else g.arc(50, y + 0.6, 1.8, 0.35, Math.PI - 0.35); g.stroke();
    // la table et ses platines en coquille Saint-Jacques
    boite(42.4, SOL - 5.6, 15.2, 6.2, 0.5, "#6b4630"); g.fillStyle = "#7f573c"; g.fillRect(42.9, SOL - 4.4, 14.2, 1.3); g.fillRect(42.9, SOL - 2.7, 14.2, 1.3); g.fillRect(42.9, SOL - 1, 14.2, 1.2); boite(41.9, SOL - 6.3, 16.2, 1.1, 0.4, "#a27a58"); rond(50, SOL - 2.4, 1.5, "#fffdf6"); rond(50, SOL - 2.4, 1.15, "#cf2f3b"); g.fillStyle = "#fffdf6"; g.font = "900 1.7px sans-serif"; g.textAlign = "center"; g.fillText("♪", 50, SOL - 1.8);
    if (!chef) { platine(46, SOL - 6.4, bras * 2.2); platine(54, SOL - 6.4, -bras * 1.7); }
    // pinces : aux platines, en l'air quand on buzze, à la baguette quand quelqu'un fredonne
    for (const s of [-1, 1]) {
      const bat = Math.sin(temps * 3.2) * 1.8; let px, py; if (pause || fete) { px = 50 + s * 8.4; py = y - 5.4 + (fete ? Math.sin(temps * 9 + s) * 0.9 : 0); } else if (chef) { px = 50 + s * (6.8 + bat * 0.35 * s); py = y - 1.8 - (s > 0 ? bat : -bat) * 0.8; } else { px = 50 + s * 4.4 + Math.sin(bras * 3 + s) * 0.9 * (0.3 + moy); py = SOL - 7.6 + Math.cos(bras * 3) * 0.25; }
      g.strokeStyle = o; g.lineWidth = 1.25; g.beginPath(); g.moveTo(50 + s * 4.4, y + 0.6); g.quadraticCurveTo(50 + s * 8.4, y + 0.4, px, py); g.stroke();
      g.save(); g.translate(px, py); g.rotate(s * (pause || fete || chef ? -0.2 : 1.9)); const p = 0.35 + (pause ? 0.3 : 0.25 * basses); ellipse(0, -0.6, 1.5, 1.8, c); poly(c, -1.4, -1, -1.5 - p, -3.6, -0.1, -2.1); poly(c, 1.4, -1, 1.5 + p, -3.6, 0.1, -2.1); ellipse(-0.5, -0.9, 0.4, 0.8, cl); if (chef && s > 0) { g.strokeStyle = "#fffdf6"; g.lineWidth = 0.3; g.beginPath(); g.moveTo(0, -1.6); g.lineTo(0.6, -6); g.stroke(); } g.restore();
    }
    if (pause) { g.fillStyle = "#cf2f3b"; g.strokeStyle = "#fffdf6"; g.lineWidth = 0.7; g.font = "900 4.4px 'Luckiest Guy',sans-serif"; g.lineJoin = "round"; g.strokeText("?!", 57.5, y - 6.4); g.fillText("?!", 57.5, y - 6.4); }
  }

  function dessiner(t) {
    if (!anime) return; requestAnimationFrame(dessiner); const dt = Math.min(0.1, (t - avant) / 1000 || 0.016); avant = t;
    lent = lent * 0.97 + dt * 1000 * 0.03; if (lent > 24 && S.qualite > 0.55 && temps > 3) { S.qualite -= 0.15; lent = 12; } // télé modeste : on dessine un peu moins fin
    taille(); const jeu = S.mode === "musique" || S.mode === "revele", b = jeu ? (S.simule ? simulees(N) : son.bandes(N)) : null; temps += dt; battement += dt;
    for (let i = 0; i < N; i++) { const cible = b ? Math.min(1, Math.max(0, b[i] - 0.12) * 1.25) : S.mode === "fredonne" ? 0.22 + 0.2 * Math.sin(temps * 3.2 + i * 0.7) : S.mode === "repos" ? 0.1 + 0.08 * Math.sin(temps * 1.4 + i * 0.6) : 0; niv[i] += (cible - niv[i]) * Math.min(1, dt * (cible > niv[i] ? 22 : 6)); }
    const grave = Math.max(niv[0], niv[1], niv[2], niv[3]); if (jeu && grave > basses + 0.12 && battement > 0.22) { battement = 0; if (notes.length < 26) for (const s of [-1, 1]) notes.push({ x: 50 + s * (10.5 + Math.random() * 2), y: 23, vx: s * (1.5 + Math.random() * 4), vy: -3.2 - Math.random() * 3, a: 1, s: "♪♫♩"[Math.floor(Math.random() * 3)], c: ["#cf2f3b", "#1b6a97", "#fffdf6", "#ffc933"][Math.floor(Math.random() * 4)] }); }
    basses += (grave - basses) * Math.min(1, dt * 14); moy = niv.reduce((s, v) => s + v, 0) / N; bras += dt * (jeu ? 1.6 + moy * 3 : S.mode === "pause" ? 0 : 0.7); heure += (S.heure - heure) * Math.min(1, dt * 0.7);
    vue = Math.min(canvas.width / L, canvas.height / H); const dx = (canvas.width / vue - L) / 2, dy = (canvas.height / vue - H) / 2; g.setTransform(vue, 0, 0, vue, dx * vue, dy * vue);
    const nuit = ciel(heure, -dy - 1, -dx - 1, L + 2 * dx + 2);
    if (nuit > 0.03) { g.fillStyle = "rgba(12,20,56," + nuit * 0.55 + ")"; g.fillRect(-dx - 1, 25, L + 2 * dx + 2, 60); }
    const toits = PLACES.map((_, i) => cabine(i, niv[i])); mouette(PLACES[2] + 2.9, toits[2] - 2.6, basses, 1); mouette(PLACES[9] + 2.9, toits[9] - 2.6, basses, -1); mouette(PLACES[11] + 2.9, toits[11] - 2.6, moy, -1);
    if (nuit > 0.1) { g.globalAlpha = Math.min(1, nuit * 3); for (let k = 0; k < 24; k++) { const x = 1 + k * 4.25, y = 12.6 + Math.sin((k % 6) / 6 * Math.PI) * 1.4; rond(x, y, 0.75 + niv[k % N] * 0.5, "#ffd76a44"); rond(x, y, 0.34, ["#ffd76a", "#ff8f7a", "#9fe0ff"][k % 3]); } g.globalAlpha = 1; }
    crabe();
    g.textAlign = "center"; g.font = "3.4px serif"; for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; n.x += n.vx * dt; n.y += n.vy * dt; n.a -= dt * 0.45; if (n.a <= 0) { notes.splice(i, 1); continue; } g.globalAlpha = Math.min(1, n.a * 1.6); g.fillStyle = n.c; g.strokeStyle = "#14304f"; g.lineWidth = 0.35; g.strokeText(n.s, n.x + Math.sin(n.a * 9) * 0.6, n.y); g.fillText(n.s, n.x + Math.sin(n.a * 9) * 0.6, n.y); } g.globalAlpha = 1;
  }
  requestAnimationFrame(dessiner);
  return Object.assign(S, { arreter() { anime = false; } });
}
