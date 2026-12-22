// Le plan dessiné de Villers, vu du ciel (le nord, donc la mer, en haut). Sert au coin de l'écran, au téléphone, à l'éditeur et à la feuille de route.
//   const v = creerCarte({ l, h, x0, x1, z0, z1 }) ; v.toile ; v.px(x, z) → [px, py] ; v.monde(px, py) → { x, z }
import { MONDE, COTE, DIGUE, RUES, PLACES, BATIMENTS, MARES, LIEUX, CHEMINS, OBJETS, bord, coins, FALAISES } from "./plan.js";
import { icone } from "./jeux.js";

const TOITS = { eglise: "#4d5a68", mairie: "#4d6a86", casino: "#4b9f86", marche_couvert: "#c9563f", office_tourisme: "#c9563f", paleospace: "#6f8f99", gare: "#7c6a5c" };
export const CADRE = { x0: -290, x1: 415, z0: -345, z1: 165 };
export function creerCarte({ l = 1000, h = null, x0 = CADRE.x0, x1 = CADRE.x1, z0 = CADRE.z0, z1 = CADRE.z1, lieux = true, texte = 0, densite = 1 } = {}) {
  const e = h ? Math.min(l / (x1 - x0), h / (z1 - z0)) : l / (x1 - x0), H = h || Math.round((z1 - z0) * e), dx = (l - (x1 - x0) * e) / 2, dy = (H - (z1 - z0) * e) / 2;
  const px = (x, z) => [dx + (x - x0) * e, dy + (z - z0) * e], monde = (a, b) => ({ x: +(x0 + (a - dx) / e).toFixed(1), z: +(z0 + (b - dy) / e).toFixed(1) });
  const toile = document.createElement("canvas"); toile.width = l * densite; toile.height = H * densite; const c = toile.getContext("2d"); c.scale(densite, densite); c.lineJoin = c.lineCap = "round";
  const trace = (pts, ferme) => { c.beginPath(); pts.forEach((p, i) => { const q = px(p[0], p[1]); i ? c.lineTo(...q) : c.moveTo(...q); }); if (ferme) c.closePath(); }, rive = (d) => { const r = []; for (let s = 0; s < 6000; s += 14) { const p = bord(s, d); if (p.x > MONDE.x0 - 90 && p.x < MONDE.x1 + 90) r.push([p.x, p.z]); } return r; };
  const cote = (d, coul) => { const r = rive(d); trace([...r, [MONDE.x1 + 400, MONDE.z1 + 400], [MONDE.x0 - 400, MONDE.z1 + 400]], true); c.fillStyle = coul; c.fill(); };
  c.fillStyle = "#6fbccd"; c.fillRect(0, 0, l, H); cote(70, "#8fd0d6"); cote(42, "#f0dba6"); cote(0, "#a9cc80"); cote(-150, "#9dc474");
  for (let s = FALAISES.s0 - 30; s < FALAISES.s1; s += 7) { const a = bord(s, -2), b = bord(s, -13); c.beginPath(); c.moveTo(...px(a.x, a.z)); c.lineTo(...px(b.x, b.z)); c.strokeStyle = "#8d8878"; c.lineWidth = Math.max(1.5, 4 * e); c.stroke(); }
  { const r = []; for (let s = DIGUE.s0; s <= DIGUE.s1; s += 6) { const p = bord(s, -DIGUE.large / 2); r.push([p.x, p.z]); } trace(r); c.strokeStyle = "#f3ead6"; c.lineWidth = DIGUE.large * e; c.stroke(); trace(r); c.strokeStyle = "#cf8a68"; c.lineWidth = 2.6 * e; c.stroke(); }
  for (const m of MARES) { c.beginPath(); c.arc(...px(m.x, m.z), m.r * e, 0, 7); c.fillStyle = "#7fbfcf"; c.fill(); }
  for (const p of PLACES) { trace(p.points, true); c.fillStyle = "#ecd9b6"; c.fill(); }
  for (const [a, b, d, f, w] of CHEMINS) { trace([[a, b], [d, f]]); c.strokeStyle = "#dcc79c"; c.lineWidth = Math.max(0.6, w * 2 * e); c.stroke(); }
  for (const r of RUES) { trace(r.points); c.strokeStyle = "#e9dfcd"; c.lineWidth = (r.t * 2) * e; c.stroke(); } for (const r of RUES) { trace(r.points); c.strokeStyle = "#8b8e95"; c.lineWidth = r.l * 2 * e; c.stroke(); }
  for (const o of OBJETS) { if (!/^(arbre|saule|tamaris|cabine|parasol)/.test(o.id)) continue; c.beginPath(); c.arc(...px(o.x, o.z), Math.max(0.7, (o.id[0] === "a" || o.id[0] === "s" ? 2 : 1.2) * e), 0, 7); c.fillStyle = /cabine|parasol/.test(o.id) ? "#d9634f" : "#6d9c4c"; c.fill(); }
  for (const b of BATIMENTS) { const f = b.formes ? b.formes.map((q) => { const k = Math.cos(b.ry), s = Math.sin(b.ry); return { x: b.x + q.dx * k + q.dz * s, z: b.z - q.dx * s + q.dz * k, ry: b.ry, l: q.l, p: q.p }; }) : [b]; for (const q of f) { trace(coins(q), true); c.fillStyle = TOITS[b.id] || (/chaumiere/.test(b.id) ? "#c7a263" : /manoir|castel|tourelle/.test(b.id) ? "#66707c" : "#c8694f"); c.fill(); c.strokeStyle = "rgba(40,30,25,.35)"; c.lineWidth = 0.6; c.stroke(); } }
  const pastilles = [];
  if (lieux) for (const L of LIEUX) { const [a, b] = px(L.x, L.z), r = Math.max(6, Math.min(17, 9 * e + 4)); pastilles.push({ id: L.id, nom: L.nom, x: a, y: b, r }); c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = L.jeu ? "#ffc933" : "#fffdf6"; c.fill(); c.lineWidth = 1.5; c.strokeStyle = "#14304f"; c.stroke(); c.font = `${r * 1.15}px 'Segoe UI Emoji','Noto Color Emoji',sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#14304f"; c.fillText(icone(L), a, b + r * 0.08); }
  if (texte) { c.font = `800 ${texte}px 'Nunito','Segoe UI',sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = texte / 3.5; c.strokeStyle = "rgba(255,253,246,.92)"; c.fillStyle = "#14304f"; const vus = [], noms = LIEUX.map((L) => [L.nom, L.x, L.z + (Math.max(6, Math.min(17, 9 * e + 4)) + texte * 0.7) / e]); for (const [n, x, z] of [...noms, ["La Manche", 20, -290], ["Le marais", 335, -70]]) { const [a, b] = px(x, z), w = c.measureText(n).width / 2 + 4; let y = b; for (const d of [0, 1.2, -3.1, 2.4]) { y = b + d * texte; if (!vus.some((v) => Math.abs(v[0] - a) < v[2] + w && Math.abs(v[1] - y) < texte * 1.05)) break; } vus.push([a, y, w]); c.strokeText(n, a, y); c.fillText(n, a, y); } }
  return { toile, px, monde, echelle: e, l, h: H, pastilles };
}
/** Point de repère sur un plan déjà dessiné. */
export function epingle(c, x, y, r, couleur, txt = "") { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = couleur; c.fill(); c.lineWidth = Math.max(1.5, r * 0.22); c.strokeStyle = "#fffdf6"; c.stroke(); if (txt) { c.fillStyle = "#fff"; c.font = `900 ${r * 1.25}px 'Nunito','Segoe UI',sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, x, y + r * 0.06); } }
export const COTE_BRUTE = COTE;
