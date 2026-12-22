const { chromium } = require('./navigateur.js');
const runs = JSON.parse(process.argv[2]);
(async () => { const b = await chromium.launch();
  let n = 0;
  for (const [ch, cb, ti] of runs) { const p = await (await b.newContext({ viewport: { width: 480, height: 360 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(800); await p.evaluate(() => { VK_want(1); VK_kb(); });
    await p.evaluate(([ch, cb, ti]) => { const s = VK.slots.find(Boolean); s.char = ch; s.cfg = Object.assign(s.cfg || {}, { b: cb }); VK.track = ti; VK_start(true); ['#hud', '#titlecard', '#lights', '#skip', '#count', '#status', '#mute'].forEach((q) => { const e = document.querySelector(q); if (e) e.style.visibility = 'hidden'; }); }, [ch, cb, ti]);
    await p.waitForTimeout(6000); await p.evaluate(() => VK_sim(6)); await p.waitForTimeout(1500);
    for (const side of [1, -1]) { const ok = await p.evaluate((side) => { const k = VK.karts.find(k => k.human >= 0); if (!k || !k.mesh) return 'nokart'; k.mesh.updateMatrixWorld(true); const m = k.mesh.matrixWorld.elements; const tall = k.mesh.userData.rig ? 2.2 : 1.9;
        const P = k.mesh.position, fx = m[0], fy = m[1], fz = m[2], ux = m[4], uy = m[5], uz = m[6], sx = m[8], sy = m[9], sz = m[10];
        const d = 3.2 * tall; VK.aerial = [P.x + fx * d * 0.8 + sx * d * 0.6 * side + ux * 1.2 * tall, P.y + fy * d * 0.8 + sy * d * 0.6 * side + uy * 1.2 * tall, P.z + fz * d * 0.8 + sz * d * 0.6 * side + uz * 1.2 * tall, P.x + ux * 0.9 * tall, P.y + uy * 0.9 * tall, P.z + uz * 0.9 * tall]; return k.char + '/' + (k.cfg && k.cfg.b); }, side);
      await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/mi_${n++}.jpg`, type: 'jpeg' }); console.log(ok); }
    await p.close(); }
  await b.planche([...Array(n).keys()].map((i) => `mi_${i}.jpg`), 480, 360, 4, 'mi.jpg'); await b.close(); })();
