// L'écran partagé de la balade, en calcul pur (testable sous node) : qui est avec qui, et quel cadre pour chaque groupe.
//   grouper(points, avant)  → { groupes: [{ id, cles, x, z, r }], dehors: [cle] }   id = 0 à 3, gardé d'un appel à l'autre
//   cadres(groupes)         → { [id]: { x, y, l, h } } en fractions de l'écran, y compté depuis le haut
// On se rejoint à 24 m et on ne se sépare qu'à 36 m : sans cet écart, l'écran clignoterait à la limite.
export const REGLAGES = { joindre: 24, separer: 36, max: 4 };

const centre = (l) => { const xs = l.map((p) => p.x), zs = l.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 }; };
const ecart = (a, b) => { let m = 0; for (const p of a) for (const q of b) m = Math.max(m, Math.hypot(p.x - q.x, p.z - q.z)); return m; };

export function grouper(points, avant = [], { joindre, separer, max } = REGLAGES) {
  const ou = new Map(); avant.forEach((g) => g.cles.forEach((c) => ou.set(c, g.id)));
  let tas = points.map((p) => [p]);
  for (;;) { // on réunit toujours les deux groupes les plus proches ; la distance comptée est celle des deux joueurs les plus éloignés
    let m = 1, qui = null;
    for (let i = 0; i < tas.length; i++) for (let k = i + 1; k < tas.length; k++) {
      const id = ou.get(tas[i][0].cle), ensemble = id !== undefined && [...tas[i], ...tas[k]].every((p) => ou.get(p.cle) === id), d = ecart(tas[i], tas[k]) / (ensemble ? separer : joindre);
      if (d < m) { m = d; qui = [i, k]; }
    }
    if (!qui) break; const [i, k] = qui; tas[i] = [...tas[i], ...tas[k]]; tas.splice(k, 1);
  }
  // chaque groupe reprend la vue où étaient la plupart de ses membres
  const l = tas.map((t) => ({ t, id: -1 })), pris = new Set(), liens = [];
  l.forEach((g) => { const n = {}; g.t.forEach((p) => { const o = ou.get(p.cle); if (o !== undefined) n[o] = (n[o] || 0) + 1; }); for (const o in n) liens.push([n[o], +o, g]); });
  liens.sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, o, g]) => { if (g.id < 0 && !pris.has(o)) { g.id = o; pris.add(o); } });
  l.sort((a, b) => b.t.length + (b.id >= 0 ? 0.5 : 0) - a.t.length - (a.id >= 0 ? 0.5 : 0)); const vus = l.slice(0, max), garde = new Set(vus.map((g) => g.id));
  vus.forEach((g) => { if (g.id < 0) { let k = 0; while (garde.has(k)) k++; g.id = k; garde.add(k); } });
  return { groupes: vus.map((g) => ({ id: g.id, cles: g.t.map((p) => p.cle), ...centre(g.t) })).sort((a, b) => a.id - b.id), dehors: l.slice(max).flatMap((g) => g.t.map((p) => p.cle)) };
}

export function cadres(groupes) {
  const n = groupes.length, r = {}, g = [...groupes]; if (!n) return r;
  if (n === 1) r[g[0].id] = { x: 0, y: 0, l: 1, h: 1 };
  else if (n === 2) g.forEach((q, i) => { r[q.id] = { x: i / 2, y: 0, l: 0.5, h: 1 }; });
  else if (n === 3) { g.sort((a, b) => b.cles.length - a.cles.length || a.id - b.id); r[g[0].id] = { x: 0, y: 0, l: 0.5, h: 1 }; g.slice(1).sort((a, b) => a.id - b.id).forEach((q, i) => { r[q.id] = { x: 0.5, y: i / 2, l: 0.5, h: 0.5 }; }); }
  else g.forEach((q, i) => { r[q.id] = { x: (i % 2) / 2, y: (i >> 1) / 2, l: 0.5, h: 0.5 }; });
  return r;
}
/** Vue la plus proche d'un point (pour la flèche d'un joueur hors de l'écran). */
export const plusProche = (groupes, p) => groupes.reduce((m, g) => { const d = Math.hypot(g.x - p.x, g.z - p.z); return !m || d < m.d ? { g, d } : m; }, null);
