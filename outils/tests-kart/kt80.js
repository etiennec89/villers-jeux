// Pilotes-testeurs « géomètres » : on longe chaque piste mètre par mètre, sur 5 couloirs (bords, mi-route, centre),
// et on cherche : décor dans le passage du kart, mur en travers, terrain qui recouvre la route hors tunnel, plafond trop bas.
const { chromium } = require('./navigateur.js');
const DECOUPE = require('./decoupe.js');
(async () => { const only = process.argv[2] ? (await import('./outil.mjs')).pistes(process.argv[2]) : null; const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html' + (process.env.TOUS ? '?tous=1' : '')); await p.waitForTimeout(800); await p.evaluate(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); /* décor des abords chargé */  await p.evaluate(() => { window.VK_sansFusion = true; VK_want(1); VK_kb(); }); // décor non regroupé : on retrouve chaque pièce par son nom
  await p.evaluate(DECOUPE);
  const nT = await p.evaluate(async () => (await import('./tracks.js')).TRACKS.length);
  for (let ti = 0; ti < nT; ti++) { if (only && !only.includes(ti)) continue;
    const r = await p.evaluate((ti) => { VK.track = ti; VK_start(true); const T = VK.T, THREE = VK_THREE, rc = new THREE.Raycaster(); T.group.updateMatrixWorld(true);
      let targets = []; T.group.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible) targets.push(o); }); targets = VK_decoupe(targets);
      const solid = targets.filter((o) => !o.userData.road && !o.material.transparent && !(o.geometry && o.geometry.type === 'PlaneGeometry' && !o.userData.terrain));
      const tunnelAt = (i) => (T.galeries ? T.galeries.tunnels.concat(T.galeries.salles) : []).some((g) => { const a = g.a, b = g.b; return a <= b ? i >= a - 3 && i <= b + 3 : i >= a - 3 || i <= b + 3; }) || (T.zones || []).some((z) => ['plongee', 'chateau', 'bateau'].includes(z[0]) && i >= z[1] - 3 && i <= z[2] + 3);
      const name = (o) => { let q = o, s = '#' + (o.material.color ? o.material.color.getHexString() : '') + ':' + (o.geometry.boundingSphere ? Math.round(o.geometry.boundingSphere.radius) : (o.geometry.computeBoundingSphere(), Math.round(o.geometry.boundingSphere.radius))) + ':'; while (q && q !== T.group) { if (q.name) { s = q.name; break; } q = q.parent; } return (s || o.geometry.type) + (o.userData.terrain ? '[terrain]' : '') + (o.userData.tunnel ? '[tunnel]' : ''); };
      const pb = { passage: [], travers: [], recouvre: [], plafond: [] }; let n = 0;
      const lanes = [-0.95, -0.5, 0, 0.5, 0.95];
      const isObst = (s, d) => (T.obstacles || []).some((o) => Math.abs(T.dS(o.s, s)) < (o.r || 2) + 6 && Math.abs(o.d - d) < (o.r || 2) + 4);
      for (let s = 0; s < T.LL - 2; s += 2) { const f = T.frame(s), i = f.i, hw = T.halfAt(s), inT = tunnelAt(i);
        for (const l of lanes) { n++; const p0 = T.posAt(s, l * hw, 0.25);
          // 1) volume du kart : 2,8 m au-dessus de la route
          rc.set(p0, f.U); rc.far = 2.8; const h1 = rc.intersectObjects(solid, false)[0]; if (h1 && !isObst(s, l * hw)) pb.passage.push([Math.round(s), l, name(h1.object), +h1.distance.toFixed(1)]);
          // 2) mur en travers : 4 m devant, à 1 m de haut
          rc.set(T.posAt(s, l * hw, 1.0), f.T); rc.far = 4; const h2 = rc.intersectObjects(solid, false)[0]; if (h2 && !h2.object.userData.terrain && !isObst(s, l * hw)) pb.travers.push([Math.round(s), l, name(h2.object)]);
          // 3) qu'y a-t-il au-dessus jusqu'à 30 m ? terrain = route recouverte (hors tunnel) ; plafond à moins de 6 m = trop bas pour la caméra
          if (l === 0) { rc.set(T.posAt(s, 0, 0.3), f.U); rc.far = 30; const hs = rc.intersectObjects(targets, false).filter((h) => !h.object.userData.road || h.distance > 4);
            const h3 = hs[0]; if (h3 && h3.object.userData.terrain && !inT && f.U.y > 0.3) pb.recouvre.push([Math.round(s), +h3.distance.toFixed(1)]);
            if (h3 && h3.distance < 6.5 && !h3.object.material.transparent && !isObst(s, 0)) pb.plafond.push([Math.round(s), name(h3.object), +h3.distance.toFixed(1)]); } } }
      const sum = (a) => { const m = {}; a.forEach((x) => { const k = x[2] || x[1]; m[k] = (m[k] || 0) + 1; }); return m; };
      return { id: T.def.id, LL: Math.round(T.LL), samples: n, passage: pb.passage.length, passEx: pb.passage.slice(0, 6), passBy: sum(pb.passage), travers: pb.travers.length, travEx: pb.travers.slice(0, 30), recouvre: pb.recouvre.length, recEx: pb.recouvre.slice(0, 6), plafond: pb.plafond.length, plafEx: pb.plafond.slice(0, 6) }; }, ti);
    console.log(JSON.stringify(r)); }
  await b.close(); })();
