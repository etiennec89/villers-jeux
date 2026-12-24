// Un morceau du vrai Villers, à poser dans un autre jeu : relief, rues, maisons, jardins, arbres et mobilier autour d'un point du plan.
// Le tennis (tennis/scene.js) et la régate (regate/scene.js) s'en servent. Le point (x, z) devient l'origine, « ry » redresse le quartier.
import * as THREE from "../kart/vendor/three.module.min.js";
import { MAISONS, CLOTURES, RUES, CHEMINS, OBJETS, BATIMENTS, cote, tirage } from "./plan.js";
import { sol } from "./terrain.js";
import { matiereMaison } from "./facades.js";
import { Bloc, batir, cloture } from "./batir.js";
import { instancier, cloner, infos } from "../commun/modeles/catalogue.js";

/** { x, z, ry, r (rayon), dedans(x, z) (facultatif), objets(o) → garder ou non, dessin(c, X, Z, e) : retouche du sol peint, pas, px, sable }
 *  → { g, y0, sol(u, v) : hauteur au point (u, v) du jeu } */
export async function quartier({ x, z, ry = 0, r = 60, dedans = null, objets = () => true, clotures = () => true, dessin = null, pas = 3, px = 2048, sable = false, monuments = true, ombre = true, carre = 60 }) {
  const y0 = sol(x, z), g = new THREE.Group(), reel = new THREE.Group(); reel.position.set(-x, -y0, -z); const tourne = new THREE.Group(); tourne.rotation.y = -ry; tourne.add(reel); g.add(tourne); g.name = "quartier";
  const ici = dedans || ((a, b) => Math.hypot(a - x, b - z) < r), x0 = x - r, z0 = z - r, L = 2 * r, e = px / L, X = (a) => (a - x0) * e, Z = (b) => (b - z0) * e;
  /* le sol peint : pelouses, jardins, allées, trottoirs et rues */
  const T = document.createElement("canvas"); T.width = T.height = px; const c = T.getContext("2d"), al = tirage(41); c.fillStyle = "#7fae55"; c.fillRect(0, 0, px, px);
  for (let i = 0; i < 2600; i++) { c.fillStyle = ["#87b75b22", "#6f9d4a26", "#93c06522", "#5f8c4120"][i & 3]; c.beginPath(); c.ellipse(al() * px, al() * px, (2 + al() * 9) * e * 0.6, (1 + al() * 5) * e * 0.6, al() * 3, 0, 7); c.fill(); }
  c.lineCap = c.lineJoin = "round"; const ligne = (P, l, f) => { c.strokeStyle = f; c.lineWidth = l * e; c.beginPath(); P.forEach(([a, b], i) => (i ? c.lineTo(X(a), Z(b)) : c.moveTo(X(a), Z(b)))); c.stroke(); };
  const proches = MAISONS.filter((b) => !b.otee && ici(b.x, b.z)); for (const b of proches) { c.fillStyle = c.strokeStyle = "#d9cbae"; c.lineWidth = 2.6 * e; c.beginPath(); b.poly.forEach(([a, d], i) => (i ? c.lineTo(X(a), Z(d)) : c.moveTo(X(a), Z(d)))); c.closePath(); c.fill(); c.stroke(); }
  for (const [ax, az, bx, bz, l] of CHEMINS) ligne([[ax, az], [bx, bz]], l * 2, "#d8c9a8"); for (const q of RUES) ligne(q.points, q.t * 2, "#d8d0c0"); for (const q of RUES) ligne(q.points, q.l * 2, "#8b8d90");
  if (sable) for (let j = 0; j < px; j += 4) for (let i = 0; i < px; i += 4) { const d = cote(x0 + i / e, z0 + j / e).d; if (d > -0.5) { c.fillStyle = d > 58 ? "#cbb184" : (i * 7 + j * 13) % 40 ? "#f0dba6" : "#e9d29a"; c.fillRect(i, j, 4, 4); } }
  if (dessin) dessin(c, X, Z, e);
  const tex = new THREE.CanvasTexture(T); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const n = Math.round(L / pas), P = [], U = [], I = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = x0 + i / n * L, b = z0 + j / n * L; P.push(a, sol(a, b), b); U.push(i / n, 1 - j / n); if (i < n && j < n && ici(a + pas / 2, b + pas / 2)) { const k = j * (n + 1) + i; I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
  const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const terre = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ map: tex })); terre.receiveShadow = ombre; terre.name = "sol"; reel.add(terre);
  /* maisons et clôtures, par carrés que la carte graphique ignore hors de vue */
  const blocs = new Map(), en = (a, b) => { const k = Math.floor(a / carre) + "," + Math.floor(b / carre); if (!blocs.has(k)) blocs.set(k, Bloc()); return blocs.get(k); }; proches.forEach((b) => batir(en(b.x, b.z), b));
  CLOTURES.forEach((q, i) => { if (ici((q[0] + q[2]) / 2, (q[1] + q[3]) / 2) && clotures(q)) cloture(en((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), q, i, sol); });
  const mat = matiereMaison(); for (const B of blocs.values()) { if (B.vide) continue; const m = new THREE.Mesh(B.finir(), mat); m.castShadow = m.receiveShadow = ombre; m.name = "maisons"; reel.add(m); }
  /* arbres, bancs, lampadaires, cabines… et les monuments */
  const lots = new Map(); for (const o of OBJETS) { if (!ici(o.x, o.z) || !infos(o.id) || !objets(o)) continue; if (!lots.has(o.id)) lots.set(o.id, []); lots.get(o.id).push({ x: o.x, y: o.y ?? sol(o.x, o.z), z: o.z, ry: o.ry, e: o.e || 1 }); }
  const attente = [...lots].map(([id, l]) => instancier(id, l, { ombre }).then((q) => reel.add(q)));
  if (monuments) for (const b of BATIMENTS) if (b.fixe && ici(b.x, b.z) && infos(b.id)) attente.push(cloner(b.id).then((q) => { q.position.set(b.x, b.y ?? sol(b.x, b.z), b.z); q.rotation.y = b.ry; q.scale.setScalar(b.e || 1); reel.add(q); }));
  await Promise.all(attente); const C = Math.cos(ry), S = Math.sin(ry); return { g, y0, sol: (u, v) => sol(x + u * C + v * S, z - u * S + v * C) - y0 };
}
