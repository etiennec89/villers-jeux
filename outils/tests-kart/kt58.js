// tests d'incohérence : décors (flottants, enterrés, chevauchements, dans l'eau, sur la route) + logique de course
const { chromium } = require('./navigateur.js');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html' + (process.env.TOUS ? '?tous=1' : '')); await p.waitForTimeout(800); await p.evaluate(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); /* décor des abords chargé */ 
  await p.evaluate(() => { VK_want(1); VK_kb(); });
  const list = process.argv[2] ? (await import('./outil.mjs')).pistes(process.argv[2]) : await p.evaluate(async () => (await import('./tracks.js')).TRACKS.map((t, i) => i)); // TOUS=1 : aussi les circuits en réserve
  for (const t of list) {
    const r = await p.evaluate((t) => {
      VK.track = t; VK_start(true); VK_sim(0.1); const T = VK.T, res = { id: T.def.id, pb: [] };
      const bad = (s) => { if (res.pb.length < 25) res.pb.push(s); };
      // --- objets de course : boîtes et pièces bien sur la chaussée
      T.boxes.forEach((q) => { if (Math.abs(q.d) > T.halfAt(q.s) - 0.5) bad('boîte hors route s=' + Math.round(q.s)); if (T.gapAt && T.gapAt(q.s)) bad('boîte au-dessus du vide s=' + Math.round(q.s)); });
      (T.coins || []).forEach((q) => { if (q.s !== undefined && Math.abs(q.d) > T.halfAt(q.s) - 0.3 && !(T.plage && T.plage(q.s, q.d))) bad('pièce hors route s=' + Math.round(q.s)); if (q.s !== undefined && T.gapAt && T.gapAt(q.s)) bad('pièce au-dessus du vide s=' + Math.round(q.s)); });
      // --- décors du Port : sol, eau, route, chevauchements
      const P = T.placed || []; res.decors = P.length;
      const corners = (o) => { const c = Math.cos(o.ry), s = Math.sin(o.ry), out = []; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) out.push([o.x + c * u * o.w / 2 + s * v * o.d / 2, o.z - s * u * o.w / 2 + c * v * o.d / 2]); return out; };
      const wet = (x, z) => T.waters.some((r) => { const al = (x - r.x) * r.ax + (z - r.z) * r.az, ac = (x - r.x) * -r.az + (z - r.z) * r.ax; return r.kind === 'river' ? Math.abs(al) < r.w && Math.abs(ac) < r.len : Math.abs(al) < r.hl && Math.abs(ac) < r.hw; });
      const roadD = (x, z) => { let m = 1e9, mi = 0; for (let i = 0; i < T.N; i++) { const d = Math.hypot(T.px[i] - x, T.pz[i] - z) - T.HB[i]; if (d < m) { m = d; mi = i; } } return [m, mi]; };
      P.forEach((o, k) => { const cs = corners(o), tag = o.kind + '#' + k;
        if (!o.water) { cs.forEach(([x, z]) => { const g = T.terrainH(x, z); if (o.plinth && o.y - o.plinth > g + 0.05) bad(tag + ' flotte (socle trop court) de ' + (o.y - o.plinth - g).toFixed(1) + ' m'); if (!o.surf && g > o.y + 0.4) bad(tag + ' enterré de ' + (g - o.y).toFixed(1) + ' m'); if (o.plinth && o.y - g > ((o.kind === 'maison' || o.kind === 'halle') ? 8.5 : 4.5)) bad(tag + ' perché sur un socle de ' + (o.y - g).toFixed(1) + ' m'); });
          if (!o.surf && cs.some(([x, z]) => wet(x, z))) bad(tag + ' les pieds dans l\'eau'); }
        cs.forEach(([x, z]) => { const [dd, i] = roadD(x, z); if (dd < 0.3 && Math.abs(T.py[i] - o.y) < o.h + 2) bad(tag + ' empiète sur la route (' + dd.toFixed(1) + ' m)'); }); });
      const sat = (A, B) => { const ax = (o) => [[Math.cos(o.ry), -Math.sin(o.ry)], [Math.sin(o.ry), Math.cos(o.ry)]]; for (const o of [A, B]) for (const n of ax(o)) { const pr = (q) => corners(q).filter((_, i) => i % 2 === 0 && i !== 4).map(([x, z]) => x * n[0] + z * n[1]); const a = pr(A), b2 = pr(B); if (Math.max(...a) < Math.min(...b2) + 0.15 || Math.max(...b2) < Math.min(...a) + 0.15) return false; } return true; };
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const A = P[i], B = P[j]; if (Math.hypot(A.x - B.x, A.z - B.z) > (Math.hypot(A.w, A.d) + Math.hypot(B.w, B.d)) / 2) continue; if (Math.abs(A.y - B.y) > 6) continue; if (sat(A, B)) bad('chevauchement ' + A.kind + '#' + i + ' / ' + B.kind + '#' + j); }
      // --- logique de course : course complète avec 8 bots
      VK.karts.forEach((k) => { k.human = -1; }); const last = new Map(), jumps = []; let g = 0;
      while (VK.phase === 'race' && g++ < 2400) { VK_sim(0.25); VK.karts.forEach((k) => { const pr = last.get(k); if (pr !== undefined && !k.finished) { const dv = k.dist - pr; if (dv < -40 || dv > 30) jumps.push([k.char, Math.round(pr), Math.round(k.dist)]); } last.set(k, k.dist); }); if (VK.karts.every((k) => k.finished)) break; }
      res.sauts = jumps.length; jumps.slice(0, 4).forEach((j) => bad('saut de progression ' + JSON.stringify(j) + ' s=' + Math.round(VK.T.wrapS(j[1]))));
      const fin = VK.karts.filter((k) => k.finished); res.finis = fin.length;
      const places = VK.karts.map((k) => k.place).sort((a, b) => a - b); if (places.join() !== '1,2,3,4,5,6,7,8') bad('places incohérentes ' + places.join());
      const byPlace = fin.slice().sort((a, b) => a.place - b.place); for (let i = 1; i < byPlace.length; i++) if (byPlace[i].finishTime + 1e-6 < byPlace[i - 1].finishTime) bad('temps non croissant à la place ' + byPlace[i].place);
      VK.karts.forEach((k) => { if (isNaN(k.x + k.y + k.z)) bad('position NaN ' + k.char); if (k.finished && (k.lapShown || 0) < 3) bad('fini avec ' + k.lapShown + ' tours : ' + k.char); });
      return res; }, t);
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
