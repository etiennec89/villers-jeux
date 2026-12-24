// Les 2 300 vraies maisons de Villers, leurs toits, leurs clôtures et les plaques de rue, construites à partir du plan (plan.js).
// Aucune image : fenêtres, volets, colombages, briques et tuiles sont dessinés par la matière (matiereMaison, matieres.js), donc nets de près et légers de loin.
// Tout est fusionné par carrés de 160 m, que la carte graphique ignore quand ils sont hors de vue.
import * as THREE from "../kart/vendor/three.module.min.js";
import { MAISONS, CLOTURES, RUES, MONDE, rueProche, maisonEn, cote } from "./plan.js";
import { sol } from "./terrain.js";
import { matiereMaison } from "./facades.js";
import { Bloc, batir, cloture } from "./batir.js";
import { jardin } from "./jardin.js";

const CARRE = 160;
const COMMERCES = /Général de Gaulle|Maréchal Foch|Michel d'Ornano|Maréchal Leclerc|Place Jean Mermoz|Avenue des Belges/;
/** Une devanture ? Grande façade sur une rue commerçante du centre. */
function estBoutique(b) { const face = b.murs.indexOf(2); if (face < 0 || b.annexe || b.goutte <= 4.5) return false; const [ax, az] = b.poly[face], [cx, cz] = b.poly[(face + 1) % b.poly.length], q = rueProche((ax + cx) / 2, (az + cz) / 2); return !!(q.d < 4 && q.rue && COMMERCES.test(q.rue.nom) && b.x > -90 && b.x < 135 && b.z > -330 && b.z < 62); }
for (const b of MAISONS) if (!b.otee) b.boutique = estBoutique(b);

/** Plaques émaillées bleues au coin des rues : les vrais noms. */
function creerPlaques(scene) {
  const noms = new Map(), l = []; for (const r of RUES) { if (!r.nom || /^Résidence|^le /.test(r.nom)) continue; const p = r.points; let L = 0; for (let i = 0; i + 1 < p.length; i++) L += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (L < 16) continue;
    for (const bout of [0, 1]) { const a = bout ? p.at(-1) : p[0], b = bout ? p.at(-2) : p[1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / n, tz = (b[1] - a[1]) / n; if (!noms.has(r.nom)) noms.set(r.nom, []); const vus = noms.get(r.nom); let ok = null; for (const u of [6.5, 9, 12]) for (const s of [1, -1]) { if (ok || u > L) continue; const x = a[0] + tx * u - tz * s * (r.l + 0.75), z = a[1] + tz * u + tx * s * (r.l + 0.75); if (x < MONDE.x0 + 6 || x > MONDE.x1 - 6 || z > MONDE.z1 - 6 || maisonEn(x, z) || rueProche(x, z).d < 0.45 || cote(x, z).d > -6 || vus.some((v) => Math.hypot(v[0] - x, v[1] - z) < 70)) continue; ok = [x, z, tx, tz]; } if (ok) { vus.push(ok); l.push([r.nom, ...ok]); } } }
  const liste = [...noms].filter(([, v]) => v.length).map(([n]) => n), nc = 4, nl = Math.ceil(liste.length / nc), h = 60, toile = document.createElement("canvas"); toile.width = 2048; toile.height = nl * h; const c = toile.getContext("2d"); c.textAlign = "center"; c.textBaseline = "middle";
  liste.forEach((n, i) => { const x = (i % nc) * 512, y = Math.floor(i / nc) * h; c.fillStyle = "#2c7a4b"; c.fillRect(x, y, 512, h); c.fillStyle = "#f7f6ee"; c.fillRect(x + 5, y + 4, 502, h - 8); c.fillStyle = "#1c4fa0"; c.fillRect(x + 8, y + 7, 496, h - 14); c.fillStyle = "#ffffff"; c.font = "700 36px 'Arial Narrow','Segoe UI',Arial,sans-serif"; c.fillText(n, x + 256, y + h / 2 + 2, 478); });
  const pos = [], uv = [], idx = [], pp = [], pi = [], quad = (a, b, y0, y1, r, dx, dz) => { const n = pos.length / 3; pos.push(a[0] + dx, y0, a[1] + dz, b[0] + dx, y0, b[1] + dz, b[0] + dx, y1, b[1] + dz, a[0] + dx, y1, a[1] + dz); uv.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const [nom, x, z, tx, tz] of l) { const i = liste.indexOf(nom), u = (i % nc) / nc, v = 1 - Math.floor(i / nc) / nl, y = sol(x, z), w = 0.95, r = [u + 0.0005, v - 1 / nl + 0.0004, u + 1 / nc - 0.0005, v - 0.0004], a = [x - tx * w, z - tz * w], b = [x + tx * w, z + tz * w]; quad(a, b, y + 2.02, y + 2.42, r, -tz * 0.05, tx * 0.05); quad(b, a, y + 2.02, y + 2.42, r, tz * 0.05, -tx * 0.05); for (let k = 0; k < 4; k++) { const e = 0.045, A = [[-e, -e], [e, -e], [e, e], [-e, e]], p = A[k], q = A[(k + 1) % 4], n = pp.length / 3; pp.push(x + p[0], y - 0.2, z + p[1], x + q[0], y - 0.2, z + q[1], x + q[0], y + 2.5, z + q[1], x + p[0], y + 2.5, z + p[1]); pi.push(n, n + 2, n + 1, n, n + 3, n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.1, side: THREE.DoubleSide })); m.name = "plaques de rue"; m.matrixAutoUpdate = false; scene.add(m);
  const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3)); G.setIndex(pi); G.computeVertexNormals(); const M = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ color: "#3c5f78" })); M.name = "poteaux"; M.matrixAutoUpdate = false; scene.add(M); return l.length;
}

/** Construit toutes les maisons et les clôtures. « avance » est appelé entre deux carrés pour laisser respirer la page. */
export async function creerMaisons(scene, pause = async () => {}) {
  const blocs = new Map(), en = (x, z) => { const k = Math.floor(x / CARRE) + "," + Math.floor(z / CARRE); let b = blocs.get(k); if (!b) blocs.set(k, b = { murs: Bloc(), jardins: Bloc() }); return b; };
  let k = 0; for (const b of MAISONS) { if (b.otee) continue; batir(en(b.x, b.z).murs, b); if (++k % 500 === 0) await pause(); }
  CLOTURES.forEach((c, i) => cloture(en((c[0] + c[2]) / 2, (c[1] + c[3]) / 2).jardins, c, i, sol)); jardin(en(165, -285).jardins, sol); await pause();
  const mat = matiereMaison(), g = new THREE.Group(); g.name = "maisons"; for (const [, b] of blocs) for (const [nom, q] of Object.entries(b)) { if (q.vide) continue; const m = new THREE.Mesh(q.finir(), mat); m.castShadow = m.receiveShadow = true; m.name = nom; m.matrixAutoUpdate = false; g.add(m); }
  scene.add(g); g.userData.plaques = creerPlaques(scene); return g;
}
