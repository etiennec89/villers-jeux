/* Villers Boum ! — décor de l'arène « Plage et cabines » (CONCEPTION.md §7), construit entièrement par code :
   sable en damier discret, cabines de plage rayées (piliers), châteaux de sable et parasols (blocs destructibles),
   palissades et dune basse sur le pourtour, mer et écume au fond, serviettes autour.
   Tout est en InstancedMesh et textures dessinées sur canvas ; aucune ombre calculée.
   API : const d = construirePlage(etat, calque)  → { groupe, maj(t), blocs: { geos, couleurs, variante(i) }, geoChute, dispose() } */
import * as THREE from "../kart/vendor/three.module.min.js";
import { mergeGeometries } from "../kart/vendor/BufferGeometryUtils.js";
import { MUR } from "./arenes.js";

export function canvasTex(w, h, dessin, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; dessin(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
function grain(g, w, h, couleurs, n, taille = 3) {
  for (let i = 0; i < n; i++) { g.fillStyle = couleurs[i % couleurs.length]; g.globalAlpha = 0.15 + Math.random() * 0.35; const s = 1 + Math.random() * taille; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 1;
}
const hache = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/* géométrie à couleurs de sommets (pour fusionner plusieurs pièces colorées en un seul maillage) */
function teinte(geo, couleur) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new THREE.Color(couleur), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.Float32BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
const fusion = (l) => mergeGeometries(l, false);
const place = (g, x, y, z) => g.translate(x, y, z);

/* toit à deux pans (faîte selon x) */
function geoToit(l, p, h) {
  const v = [-l / 2, 0, -p / 2, l / 2, 0, -p / 2, l / 2, h, 0, -l / 2, h, 0, // pan arrière
    -l / 2, 0, p / 2, -l / 2, h, 0, l / 2, h, 0, l / 2, 0, p / 2, // pan avant
    -l / 2, 0, -p / 2, -l / 2, h, 0, -l / 2, 0, p / 2, l / 2, 0, -p / 2, l / 2, 0, p / 2, l / 2, h, 0]; // pignons
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 11, 13, 12]);
  const r = g.toNonIndexed(); r.computeVertexNormals(); return r;
}

/* ---------- blocs destructibles ---------- */
function geoChateau() {
  const sable = "#dba55c", clair = "#eabd72", fonce = "#b9803c";
  const l = [place(teinte(new THREE.BoxGeometry(0.84, 0.34, 0.84), sable), 0, 0.17, 0),
    place(teinte(new THREE.CylinderGeometry(0.25, 0.29, 0.36, 8), clair), 0, 0.52, 0)];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    l.push(place(teinte(new THREE.CylinderGeometry(0.11, 0.13, 0.58, 7), clair), x * 0.31, 0.29, z * 0.31));
    l.push(place(teinte(new THREE.ConeGeometry(0.14, 0.18, 7), fonce), x * 0.31, 0.67, z * 0.31));
  }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; l.push(place(teinte(new THREE.BoxGeometry(0.1, 0.1, 0.1), sable), Math.cos(a) * 0.2, 0.75, Math.sin(a) * 0.2)); }
  l.push(place(teinte(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 4), "#6b4b2a"), 0, 0.86, 0));
  const drapeau = new THREE.BufferGeometry(); drapeau.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.0, 0, 0.2, 0.95, 0, 0, 0.88, 0, 0, 1.0, 0, 0, 0.88, 0, 0.2, 0.95, 0], 3)); drapeau.computeVertexNormals();
  l.push(teinte(drapeau, "#e63946"));
  // coquillages incrustés
  for (const [x, z] of [[0.43, 0.15], [-0.15, 0.43], [0.43, -0.2]]) l.push(place(teinte(new THREE.SphereGeometry(0.045, 6, 4).scale(1, 0.6, 1), "#fff4e8"), x, 0.2, z));
  return fusion(l);
}
function geoParasol(c1, c2) {
  const l = [place(teinte(new THREE.CylinderGeometry(0.028, 0.028, 0.98, 6), "#f5f0e6"), 0, 0.49, 0)];
  const toile = new THREE.ConeGeometry(0.56, 0.26, 12, 1, true).toNonIndexed(); toile.translate(0, 0.95, 0); toile.computeVertexNormals();
  const n = toile.attributes.position.count, a = new Float32Array(n * 3), ca = new THREE.Color(c1), cb = new THREE.Color(c2);
  for (let t = 0; t < n; t += 3) {
    let mx = 0, mz = 0; for (let k = 0; k < 3; k++) { mx += toile.attributes.position.getX(t + k); mz += toile.attributes.position.getZ(t + k); }
    const seg = Math.floor(((Math.atan2(mz, mx) + Math.PI) / (Math.PI * 2)) * 12), c = seg % 2 ? ca : cb;
    for (let k = 0; k < 3; k++) { a[(t + k) * 3] = c.r; a[(t + k) * 3 + 1] = c.g; a[(t + k) * 3 + 2] = c.b; }
  }
  toile.setAttribute("color", new THREE.Float32BufferAttribute(a, 3));
  const dessous = toile.clone(); dessous.scale(0.98, 1, 0.98); dessous.translate(0, -0.012, 0); // face intérieure (vue depuis les joueurs)
  const idx = dessous.attributes.position.array; for (let t = 0; t < idx.length; t += 9) for (let c = 0; c < 3; c++) { const tmp = idx[t + 3 + c]; idx[t + 3 + c] = idx[t + 6 + c]; idx[t + 6 + c] = tmp; }
  dessous.computeVertexNormals();
  l.push(toile, dessous, place(teinte(new THREE.SphereGeometry(0.05, 6, 4), c1), 0, 1.1, 0));
  // glacière et serviette roulée au pied du parasol : le bloc garde du volume vu de haut
  l.push(place(teinte(new THREE.BoxGeometry(0.42, 0.3, 0.3), "#f4f4f0"), 0.12, 0.15, 0.14), place(teinte(new THREE.BoxGeometry(0.44, 0.06, 0.32), c1), 0.12, 0.31, 0.14));
  l.push(place(teinte(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8).rotateZ(Math.PI / 2), c2), -0.12, 0.09, -0.2));
  return fusion(l);
}
export const VARIANTES_BLOC = [
  { nom: "chateau", debris: ["#e8c27e", "#f3d79c", "#c99a55"] },
  { nom: "parasolRouge", debris: ["#e63946", "#ffffff", "#f5f0e6"] },
  { nom: "parasolBleu", debris: ["#2a7fd4", "#ffffff", "#f5f0e6"] }
];
export const varianteBloc = (i) => { const h = hache(i * 7 + 3); return h < 0.84 ? 0 : h < 0.92 ? 1 : 2; };

/* bloc qui tombe pendant la mort subite : un gros pâté de sable démoulé, plus foncé */
function geoChute() {
  return fusion([place(teinte(new THREE.CylinderGeometry(0.4, 0.47, 0.82, 10), "#b98d4f"), 0, 0.41, 0),
    place(teinte(new THREE.CylinderGeometry(0.43, 0.43, 0.08, 10), "#a77c40"), 0, 0.84, 0),
    place(teinte(new THREE.TorusGeometry(0.44, 0.04, 4, 12).rotateX(Math.PI / 2), "#9c7038"), 0, 0.3, 0)]);
}

/* ---------- textures ---------- */
function texSable() { // 2×2 cases : damier très doux pour lire la grille
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#f1dcaa"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#e9d09a"; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    grain(g, w, h, ["#d9bd85", "#fff3d6", "#cfae74"], 2600, 2.5);
    g.strokeStyle = "rgba(160,120,60,0.10)"; g.lineWidth = 2; g.strokeRect(1, 1, w / 2 - 2, h / 2 - 2); g.strokeRect(w / 2 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(w / 2 + 1, 1, w / 2 - 2, h / 2 - 2); g.strokeRect(1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
  });
}
function texCabine(couleur) {
  return canvasTex(128, 128, (g, w, h) => {
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "#fbfaf5" : couleur; g.fillRect((k * w) / 8, 0, w / 8 + 1, h); }
    g.fillStyle = "#fbfaf5"; g.fillRect(0, 0, w, 10);
    g.fillStyle = "#8a6a48"; g.fillRect(0, h - 14, w, 14);
    g.fillStyle = "rgba(0,0,0,0.12)"; for (let k = 0; k < 8; k++) g.fillRect((k * w) / 8, 0, 1, h - 14);
  });
}
function texBois() {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = "#a37a52"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? "#946c46" : "#ad8459"; g.fillRect((k * w) / 4, 0, w / 4 - 2, h); g.fillStyle = "#6e4f31"; g.fillRect(((k + 1) * w) / 4 - 2, 0, 2, h); }
    grain(g, w, h, ["#7d5a38", "#c09a6c"], 300, 2);
  });
}
function texMer() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1f8fc0"); gr.addColorStop(1, "#33a9d6"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,0.35)"; g.lineWidth = 3;
    for (let k = 0; k < 24; k++) { const x = Math.random() * w, y = Math.random() * h, l = 10 + Math.random() * 22; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 5, x + l, y); g.stroke(); }
  }, [6, 6]);
}
function texEcume() {
  const t = canvasTex(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * w, h * 0.35 + Math.random() * h * 0.4, 3 + Math.random() * 9, 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(0, h * 0.42, w, h * 0.16);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
function texServiette() {
  return canvasTex(64, 64, (g, w, h) => { for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? "#ffffff" : "#bbbbbb"; g.fillRect(0, (k * h) / 6, w, h / 6 + 1); } });
}

export function construirePlage(s, calque = 0) {
  const { W, H } = s, groupe = new THREE.Group(), aDisposer = [];
  const ajoute = (o) => { o.layers.set(calque); groupe.add(o); return o; };
  const lam = (o) => { const m = new THREE.MeshLambertMaterial(o); aDisposer.push(m); return m; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();

  /* sol de l'arène */
  const ts = texSable(); ts.wrapS = ts.wrapT = THREE.RepeatWrapping; ts.repeat.set(W / 2, H / 2);
  const sol = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(W, H), lam({ map: ts })));
  sol.rotation.x = -Math.PI / 2; sol.position.set(W / 2, 0, H / 2);
  /* plage tout autour, mer au fond (en haut de l'écran) */
  const tPlage = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#f0d9a4"; g.fillRect(0, 0, w, h); grain(g, w, h, ["#dcc08a", "#fff1d0"], 900, 2.5); }, [40, 40]);
  const plage = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(160, 160), lam({ map: tPlage })));
  plage.rotation.x = -Math.PI / 2; plage.position.set(W / 2, -0.05, H / 2 + 60);
  const humide = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(160, 1.2), lam({ color: "#d2b47c" })));
  humide.rotation.x = -Math.PI / 2; humide.position.set(W / 2, -0.015, -0.5);
  const tm = texMer();
  const mer = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(160, 80), new THREE.MeshBasicMaterial({ map: tm })));
  mer.rotation.x = -Math.PI / 2; mer.position.set(W / 2, -0.03, -1.0 - 40);
  const te = texEcume(); te.repeat.set(30, 1);
  const ecume = ajoute(new THREE.Mesh(new THREE.PlaneGeometry(160, 1.4), new THREE.MeshBasicMaterial({ map: te, transparent: true, depthWrite: false })));
  ecume.rotation.x = -Math.PI / 2; ecume.position.set(W / 2, -0.01, -1.0);
  [ts, tPlage, tm, te].forEach((t) => aDisposer.push(t));

  /* murs : cabines rayées à l'intérieur et au fond, palissades sur les côtés, dune basse devant (ne cache pas les joueurs) */
  const couleursCabine = ["#2a6fdb", "#e0453a", "#1f9e74", "#f2b705"];
  const geoCorps = new THREE.BoxGeometry(0.84, 0.74, 0.84).translate(0, 0.37, 0);
  const geoT = geoToit(0.96, 0.96, 0.3).translate(0, 0.74, 0);
  const cabines = couleursCabine.map((c) => { const t = texCabine(c); aDisposer.push(t); return { mesh: new THREE.InstancedMesh(geoCorps, lam({ map: t }), W * H), n: 0 }; });
  const toits = new THREE.InstancedMesh(geoT, lam({ color: "#ffffff" }), W * H); let nt = 0;
  const geoPal = new THREE.BoxGeometry(0.9, 1, 0.5); const tb = texBois(); aDisposer.push(tb);
  const palissade = new THREE.InstancedMesh(geoPal, lam({ map: tb }), 2 * H + 4); let np = 0;
  const geoPieu = new THREE.CylinderGeometry(0.09, 0.1, 1, 7).translate(0, 0.5, 0);
  const pieux = new THREE.InstancedMesh(geoPieu, lam({ color: "#7a5636" }), 4 * (W + H)); let npi = 0;
  const geoDune = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const dunes = new THREE.InstancedMesh(geoDune, lam({ color: "#ecd29b" }), W + 4); let nd = 0;
  const geoHerbe = fusion([0, 1, 2, 3, 4].map((k) => { const b = new THREE.ConeGeometry(0.025, 0.32, 3).toNonIndexed(); b.translate(0, 0.16, 0); b.rotateZ((k - 2) * 0.28); b.rotateY(k * 1.3); return teinte(b, k % 2 ? "#7a9a3a" : "#92b04a"); }));
  const herbes = new THREE.InstancedMesh(geoHerbe, lam({ vertexColors: true }), W + 4); let nh = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (s.cases[y * W + x] !== MUR) continue;
    const i = y * W + x, bordG = x === 0, bordD = x === W - 1, haut = y === 0, bas = y === H - 1, h = hache(i);
    if (bas) { // dune basse + herbes folles
      m4.compose(v.set(x + 0.5, -0.02, y + 0.5), q.identity(), sc.set(1.25, 0.5 + 0.12 * h, 1.0)); dunes.setMatrixAt(nd++, m4);
      if (h < 0.45) { m4.compose(v.set(x + 0.3 + 0.4 * h, 0.12, y + 0.55), q.setFromAxisAngle(sc.set(0, 1, 0), h * 6), sc.setScalar(0.9 + h)); herbes.setMatrixAt(nh++, m4); }
      continue;
    }
    if ((bordG || bordD) && !haut) { // palissade de planches (brise-vent)
      m4.compose(v.set(x + 0.5, 0.29, y + 0.5), q.setFromAxisAngle(sc.set(0, 1, 0), Math.PI / 2), sc.set(1.02, 0.58 + 0.06 * h, 1)); palissade.setMatrixAt(np++, m4);
      m4.compose(v.set(x + 0.5, 0, y + 0.02), q.identity(), sc.set(1, 0.72, 1)); pieux.setMatrixAt(npi++, m4);
      continue;
    }
    // cabine rayée (piliers intérieurs et rangée du fond)
    const k = Math.floor(hache(i * 3 + 1) * couleursCabine.length), C = cabines[k], hh = haut ? 1.15 : 1;
    m4.compose(v.set(x + 0.5, 0, y + 0.5), q.identity(), sc.set(1, hh, 1)); C.mesh.setMatrixAt(C.n++, m4);
    toits.setMatrixAt(nt, m4); toits.setColorAt(nt++, col.set(couleursCabine[k]).multiplyScalar(0.8));
  }
  // pieux d'amarrage le long de l'écume, pour l'ambiance
  for (let x = -6; x < W + 6; x += 2.3) { m4.compose(v.set(x, 0, -1.25 + Math.sin(x) * 0.15), q.identity(), sc.set(1, 0.6 + 0.3 * hache(x * 13 | 0), 1)); pieux.setMatrixAt(npi++, m4); }
  cabines.forEach((C) => { C.mesh.count = C.n; ajoute(C.mesh); });
  toits.count = nt; palissade.count = np; pieux.count = npi; dunes.count = nd; herbes.count = nh;
  [toits, palissade, pieux, dunes, herbes].forEach(ajoute);

  /* serviettes, seaux et coquillages autour de l'arène */
  const ts2 = texServiette(); aDisposer.push(ts2);
  const servi = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.6).rotateX(-Math.PI / 2), lam({ map: ts2 }), 24); let ns = 0;
  const coulServ = ["#ff6b6b", "#4dabf7", "#ffd43b", "#69db7c", "#f783ac", "#ffa94d"];
  const spots = [];
  for (let k = 0; k < 14; k++) { const cote = k % 3; const x = cote === 0 ? -1.6 - hache(k) * 3 : cote === 1 ? W + 0.8 + hache(k) * 3 : 1 + hache(k + 50) * (W - 2), z = cote === 2 ? H + 0.8 + hache(k + 9) * 2 : 1 + hache(k + 20) * (H - 2); spots.push([x, z]); }
  spots.forEach(([x, z], k) => { m4.compose(v.set(x, 0.005, z), q.setFromAxisAngle(sc.set(0, 1, 0), hache(k + 3) * 3), sc.setScalar(1)); servi.setMatrixAt(ns, m4); servi.setColorAt(ns++, col.set(coulServ[k % coulServ.length])); });
  servi.count = ns; ajoute(servi);

  /* blocs destructibles (une InstancedMesh par variante) et bloc de mort subite */
  const geos = [geoChateau(), geoParasol("#e63946", "#ffffff"), geoParasol("#2a7fd4", "#ffffff")];
  const matBloc = lam({ vertexColors: true });
  const blocs = geos.map((g) => ajoute(new THREE.InstancedMesh(g, matBloc, W * H)));
  blocs.forEach((b) => { b.count = 0; });
  const chutes = ajoute(new THREE.InstancedMesh(geoChute(), matBloc, W * H)); chutes.count = 0;

  function maj(t) {
    tm.offset.set(t * 0.01, t * 0.02);
    te.offset.x = t * 0.015; ecume.position.z = -1.0 + Math.sin(t * 0.8) * 0.2;
  }
  function dispose() {
    groupe.traverse((o) => { if (o.geometry && !o.geometry.userData.partage) o.geometry.dispose(); });
    aDisposer.forEach((x) => x.dispose());
  }
  return { groupe, maj, blocs, chutes, dispose };
}
