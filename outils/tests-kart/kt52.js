// contrôle caméra : hauteur au-dessus de la route + visibilité du kart, sur tous les circuits
const DECOUPE = require('./decoupe.js');
const { chromium } = require('./navigateur.js');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(800);
  await p.evaluate(() => { window.VK_sansFusion = true; VK_want(1); VK_kb(); VK.slots[0].char = 'astrid'; VK.slots[0].cfg = { b: 'classique', w: 'standard', g: 'delta' }; }); // décor non regroupé : on retrouve chaque pièce par son nom
  await p.evaluate(DECOUPE);
  const list = (process.argv[2] || '0,1,2,3,4,5,6,7,8,9,10,11').split(',').map(Number);
  for (const t of list) {
    const r = await p.evaluate((t) => {
      VK.track = t; VK_start(true); VK_sim(0.1); VK_scene.updateMatrixWorld(true); const THREE = VK_THREE, T = VK.T, k = VK.karts.find((q) => q.human === 0); k.finished = true; k.finishTime = 0;
      const v = VK_views.find((q) => q.k === k); const rc = new THREE.Raycaster(); let objs = []; T.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !(o.material && o.material.transparent)) objs.push(o); }); objs = VK_decoupe(objs);
      let acc = 0, n = 0, low = [], blocked = [], below = 0, hid = 0, minH = 99, bas = 0, chutes = 0; const ou = [];
      window.VK_camHook = (dt) => { VK_cameraFor(v, dt); acc += dt; if (k.fall > 0) { chutes = 1.5; return; } if ((chutes -= dt) > 0) return; /* chute dans le vide : la caméra suit le kart sous la route, c'est voulu */ if (acc < 0.2) return; acc = 0; n++;
        const c = v.cam.position; let best = null, bd = 1e9;
        for (let s = k.s - 30; s <= k.s + 6; s += 1.5) { const f = T.frame(T.wrapS(s)), dd = c.distanceToSquared(f.p); if (dd < bd) { bd = dd; best = f; } }
        const rel = c.clone().sub(best.p), h = rel.dot(best.U), d = rel.dot(best.R);
        if (Math.abs(d) < T.BAR + 2) { minH = Math.min(minH, h); if (h < 3) { bas++; if (ou.length < 8) ou.push([Math.round(k.s), +h.toFixed(1), Math.round(k.v), +k.h.toFixed(1), k.spin > 0 ? "tete-a-queue" : k.boost > 0 ? "turbo" : ""]); } if (h < 1.2) { below++; if (low.length < 6) low.push([Math.round(k.s), +h.toFixed(2)]); } }
        const tgt = new THREE.Vector3(k.x, k.y, k.z).addScaledVector(T.frame(T.wrapS(k.s)).U, 1.2), dir = tgt.clone().sub(c), L = dir.length(); rc.set(c, dir.normalize()); rc.far = L - 1.5;
        const hit = rc.intersectObjects(objs, false)[0]; if (hit) { hid++; if (blocked.length < 40) { const o = hit.object, m = o.material; blocked.push([Math.round(k.s), o.geometry.type, +hit.distance.toFixed(1), !!o.userData.road, m && m.color ? m.color.getHexString() : '', +T.frame(T.wrapS(k.s)).U.y.toFixed(2), o.parent && o.parent !== T.group ? 'sub' : 'top', [Math.round(hit.point.x), Math.round(hit.point.y), Math.round(hit.point.z)]]); } } };
      let g = 0; while (VK.phase === 'race' && g++ < 120) { VK_sim(2); if (VK.karts.every((q) => q.finished)) break; }
      window.VK_camHook = null;
      return { id: T.def.id, samples: n, sousRoute: below, minH: +minH.toFixed(2), bas, ou, masque: hid, low, blocked };
    }, t);
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
