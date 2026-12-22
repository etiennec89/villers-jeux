// À exécuter dans la page : découpe les gros maillages en petits morceaux proches, pour que les tirs de rayons des tests soient rapides.
// window.VK_decoupe(liste) rend une liste de remplacement ; chaque morceau garde le nom, le parent et userData de l'original.
module.exports = `window.VK_decoupe = (l) => l.flatMap((o) => { const THREE = VK_THREE, g = o.geometry, P = g.attributes.position, X = g.index, nb = X ? X.count : P.count;
  if (o.isInstancedMesh || o.isSkinnedMesh || nb < 3000) return [o]; o.updateMatrixWorld(true);
  const mats = [].concat(o.material), gr = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: nb, materialIndex: 0 }], out = [];
  for (const q of gr) { const sacs = new Map(), n = Math.min(nb, q.start + q.count); for (let t = q.start; t + 2 < n; t += 3) { const v = [0, 1, 2].map((d) => (X ? X.getX(t + d) : t + d)); const c = ["getX", "getY", "getZ"].map((f) => Math.floor((P[f](v[0]) + P[f](v[1]) + P[f](v[2])) / 90)).join(); if (!sacs.has(c)) sacs.set(c, []); sacs.get(c).push(...v); }
    for (const idx of sacs.values()) { const h = new THREE.BufferGeometry(); h.setAttribute("position", P); if (g.attributes.normal) h.setAttribute("normal", g.attributes.normal); h.setIndex(idx); const a = new THREE.Vector3(), B = new THREE.Box3(); idx.forEach((i) => B.expandByPoint(a.fromBufferAttribute(P, i))); h.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); h.boundingBox = B; h.type = g.type;
      const m = new THREE.Mesh(h, mats[q.materialIndex || 0]); m.matrixWorld.copy(o.matrixWorld); m.matrixAutoUpdate = false; m.userData = o.userData; m.name = o.name; m.parent = o.parent; m.raycast = THREE.Mesh.prototype.raycast; out.push(m); } }
  return out; });`;
