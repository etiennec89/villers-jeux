// contrôle caméra : hauteur au-dessus de la route + visibilité du kart + cadrage (kart et pilote entiers dans l'image), sur tous les circuits.
// Usage : node kt52.js [circuits] [joueurs]     cadre = nombre de pas (1/60 s) où un bout du kart sort de l'écran, par situation ; doit rester à 0.
const DECOUPE = require('./decoupe.js');
const { chromium } = require('./navigateur.js');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html' + (process.env.TOUS ? '?tous=1' : '')); await p.waitForTimeout(800); await p.evaluate(() => (window.VK_modeles ? VK_modeles().then(() => 1) : 1)); /* décor des abords chargé */ 
  await p.evaluate(() => { window.VK_sansFusion = true; window.VK_autopilot = true; VK_want(1); VK_kb(); VK.slots[0].char = 'astrid'; VK.slots[0].cfg = { b: 'classique', w: 'standard', g: 'delta' }; }); // décor non regroupé : on retrouve chaque pièce par son nom
  await p.evaluate(DECOUPE);
  const list = process.argv[2] ? (await import('./outil.mjs')).pistes(process.argv[2]) : await p.evaluate(async () => (await import('./tracks.js')).TRACKS.map((t, i) => i)); // TOUS=1 : aussi les circuits en réserve
  for (const t of list) {
    const r = await p.evaluate(([t, nj]) => {
      if (nj > 1) { VK_want(nj); for (let i = 1; i < nj; i++) VK.slots[i] = { pid: 'c' + i, kb: true, char: ['luc', 'judith', 'simon'][i - 1], step: 3, cfg: { b: 'bolide', w: 'standard', g: 'delta' }, input: {} }; } // vraies vues d'écran partagé
      VK.track = t; VK_start(true); VK_sim(0.1); VK_scene.updateMatrixWorld(true); const THREE = VK_THREE, T = VK.T, k = VK.karts.find((q) => q.human === 0); 
      const v = VK_views.find((q) => q.k === k); const rc = new THREE.Raycaster(); let objs = []; T.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !(o.material && o.material.transparent)) objs.push(o); }); objs = VK_decoupe(objs);
      let acc = 0, n = 0, low = [], blocked = [], below = 0, hid = 0, minH = 99, bas = 0, chutes = 0; const ou = []; const vus = {}, cadre = {}, pires = {}, exc = []; let apres = 0; // cadrage
      const proj = new THREE.Vector3(), COINS = [[1.7, 0, 0.9], [1.7, 0, -0.9], [-1.7, 0, 0.9], [-1.7, 0, -0.9], [-0.4, 2.4, 0], [-0.4, 2.15, 0.65], [-0.4, 2.15, -0.65]]; // le kart à sa taille sur la piste (TAILLE dans jeu.js)
      const cadrer = () => { const f = T.frame(T.wrapS(k.s)), a = k.psi || 0, c = Math.cos(a), q = Math.sin(a), etat = k.finished ? "arrivee" : k.spin > 0 ? "choc" : k.glide && k.air ? "vol" : k.air ? "saut" : k.driftDir ? "derapage" : k.boost > 0 || k.rocket > 0 ? "turbo" : "course"; v.cam.updateMatrixWorld(true); let e = 0;
        for (const [x, y, z] of COINS) { proj.set(k.x, k.y, k.z).addScaledVector(f.T, x * c - z * q).addScaledVector(f.R, x * q + z * c).addScaledVector(f.U, y).project(v.cam); e = Math.max(e, Math.abs(proj.x), Math.abs(proj.y), proj.z > 1 ? 9 : 0); }
        vus[etat] = (vus[etat] || 0) + 1; if (!(pires[etat] >= e)) pires[etat] = +e.toFixed(2); if (e > 1) { cadre[etat] = (cadre[etat] || 0) + 1; if (exc.length < 8 && !(exc.length && Math.abs(exc[exc.length - 1][0] - k.s) < 25)) exc.push([Math.round(k.s), etat, +e.toFixed(2)]); } };
      window.VK_camHook = (dt) => { VK_cameraFor(v, dt); acc += dt; if (k.fall > 0) { chutes = 1.5; return; } if ((chutes -= dt) > 0) return; if ((apres += dt) > 1) cadrer(); /* la première seconde, la caméra arrive de la grille */ /* chute dans le vide : la caméra suit le kart sous la route, c'est voulu */ if (acc < 0.2) return; acc = 0; n++;
        const c = v.cam.position; let best = null, bd = 1e9;
        for (let s = k.s - 30; s <= k.s + 6; s += 1.5) { const f = T.frame(T.wrapS(s)), dd = c.distanceToSquared(f.p); if (dd < bd) { bd = dd; best = f; } }
        const rel = c.clone().sub(best.p), h = rel.dot(best.U), d = rel.dot(best.R);
        if (Math.abs(d) < T.BAR + 2) { minH = Math.min(minH, h); if (h < 3) { bas++; if (ou.length < 8) ou.push([Math.round(k.s), +h.toFixed(1), Math.round(k.v), +k.h.toFixed(1), k.spin > 0 ? "tete-a-queue" : k.boost > 0 ? "turbo" : ""]); } if (h < 1.2) { below++; if (low.length < 6) low.push([Math.round(k.s), +h.toFixed(2)]); } }
        const tgt = new THREE.Vector3(k.x, k.y, k.z).addScaledVector(T.frame(T.wrapS(k.s)).U, 1.2), dir = tgt.clone().sub(c), L = dir.length(); rc.set(c, dir.normalize()); rc.far = L - 1.5;
        const hit = rc.intersectObjects(objs, false)[0]; if (hit) { hid++; if (blocked.length < 40) { const o = hit.object, m = o.material; blocked.push([Math.round(k.s), o.geometry.type, +hit.distance.toFixed(1), !!o.userData.road, m && m.color ? m.color.getHexString() : '', +T.frame(T.wrapS(k.s)).U.y.toFixed(2), o.parent && o.parent !== T.group ? 'sub' : 'top', [Math.round(hit.point.x), Math.round(hit.point.y), Math.round(hit.point.z)]]); } } };
      let g = 0; while (VK.phase === 'race' && g++ < 120) { VK_sim(2); if (VK.karts.every((q) => q.finished)) break; }
      window.VK_camHook = null;
      return { id: T.def.id, samples: n, sousRoute: below, minH: +minH.toFixed(2), cadre, pires, vus, exc, bas, ou, masque: hid, low, blocked };
    }, [t, +(process.argv[3] || 1)]);
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
