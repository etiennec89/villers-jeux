// Dessine le plan vu de dessus dans un fichier SVG : node villers/outils/apercu.mjs sortie.svg
import { writeFileSync } from "node:fs"; import * as P from "../plan.js";
const w = P.MONDE, q = (p) => p.map((c) => c.map((v) => v.toFixed(1)).join(",")).join(" "); let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${w.x0} ${w.z0} ${w.x1 - w.x0} ${w.z1 - w.z0}" width="1900"><rect x="-999" y="-999" width="3000" height="3000" fill="#9fc47a"/>`;
s += `<polygon points="${q([...P.COTE, [2400, -3000], [-2400, -3000]])}" fill="#efdca4"/>`; const l = []; for (let a = P.DIGUE.s0; a < P.DIGUE.s1; a += 5) { const b = P.bord(a, -P.DIGUE.large / 2); l.push([b.x, b.z]); } s += `<polyline points="${q(l)}" fill="none" stroke="#d9b48a" stroke-width="12.5"/>`;
for (const m of P.MARES) s += `<circle cx="${m.x}" cy="${m.z}" r="${m.r}" fill="#6fb3d6"/>`;
for (const r of P.RUES) s += `<polyline points="${q(r.points)}" fill="none" stroke="#ddd" stroke-width="${2 * r.t}"/>`; for (const p of P.PLACES) s += `<polygon points="${q(p.points)}" fill="#e9d8c4"/>`; for (const r of P.RUES) s += `<polyline points="${q(r.points)}" fill="none" stroke="${r.invente ? "#888" : "#555"}" stroke-width="${2 * r.l}"/>`;
for (const b of P.BATIMENTS) s += `<polygon points="${q(P.coins(b))}" fill="${b.fixe ? "#c33" : "#a65"}"/><circle cx="${b.x + Math.sin(b.ry) * b.p / 2}" cy="${b.z + Math.cos(b.ry) * b.p / 2}" r="1" fill="#fff"/>`;
for (const o of P.OBJETS) s += `<circle cx="${o.x}" cy="${o.z}" r="${o.falaise ? 9 : Math.max(0.6, o.r)}" fill="${/arbre|saule|tama|buis|rose/.test(o.id) ? "#2d7a2d" : o.falaise ? "#665" : o.id === "lampadaire" ? "#fd0" : "#06c"}"/>`;
for (const o of P.LIEUX) s += `<circle cx="${o.x}" cy="${o.z}" r="2.6" fill="none" stroke="#f0f" stroke-width="1"/><text x="${o.x + 3}" y="${o.z}" font-size="7">${o.id}</text>`;
writeFileSync(process.argv[2], s + "</svg>"); console.log(P.BATIMENTS.length, "bâtiments,", P.OBJETS.length, "objets,", P.LAMPES.length, "lampadaires");
