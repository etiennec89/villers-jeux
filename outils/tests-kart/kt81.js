// Pilotes-testeurs conducteurs : 8 karts, chacun bloqué sur un couloir (bord gauche … bord droit), sans objets,
// font un tour complet de chaque piste. On relève : arrêts (bloqué), murs, chutes, sorties de route, sauts anormaux,
// vitesse qui chute en anti-gravité, NaN.
const { chromium } = require('playwright');
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(800); await p.evaluate(() => { VK_want(1); VK_kb(); });
  for (let ti = 0; ti < 12; ti++) { if (only && !only.includes(ti)) continue;
    await p.evaluate((t) => { window.VK_lanes = [-0.9, -0.62, -0.32, -0.08, 0.08, 0.32, 0.62, 0.9]; VK.track = t; VK_start(); }, ti); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { VK.slots[0].gone = true; window.VK_autopilot = true; VK.karts.forEach((k) => { k.item = null; k.noItems = true; });
      const T = VK.T, st = VK.karts.map((k) => ({ lane: VK_lanes[k.n % 8], stuck: 0, stuckAt: [], wall0: k.wallN || 0, fall0: k.fallN || 0, off: 0, hmax: 0, agMin: 99, agN: 0, nan: false, still: 0, fallAt: [], agAt: [] }));
      const lap = T.closed ? T.LL : T.RL / 3; const dt = 0.05; let t = 0;
      while (t < 260 && VK.karts.some((k, i) => k.dist < lap + (T.closed ? 0 : T.START))) { VK_sim(dt); t += dt; VK.karts.forEach((k, i) => { const q = st[i]; k.item = null; k.roulette = 0;
          if (!isFinite(k.x + k.y + k.z + k.v)) q.nan = true; if (k.fall > 0 && !q.inF && q.fallAt.length < 4) q.fallAt.push([Math.round(k.s), +k.d.toFixed(1), Math.round(k.v)]); q.inF = k.fall > 0;
          if (k.v < 3 && k.spin <= 0 && k.fall <= 0 && t > 4) { q.still += dt; if (q.still > 1.5 && q.stuckAt.length < 5 && !q.stuckAt.some((s) => Math.abs(s - k.s) < 20)) { q.stuck++; q.stuckAt.push(Math.round(k.s)); } } else q.still = 0;
          if (Math.abs(k.d) > T.halfAt(k.s) + T.CURB) q.off += dt; q.hmax = Math.max(q.hmax, k.h);
          if (k.ag && !k.air && k.boost <= 0 && k.spin <= 0 && t > 6) { q.agN++; if (k.v < q.agMin) { q.agMin = k.v; q.agAt = [Math.round(k.s), +k.d.toFixed(1)]; } } }); }
      return { id: T.def.id, t: Math.round(t), karts: st.map((q, i) => { const k = VK.karts[i]; return { lane: q.lane, done: k.dist >= lap, stuck: q.stuck, at: q.stuckAt, murs: (k.wallN || 0) - q.wall0, chutes: (k.fallN || 0) - q.fall0, horsRoute: +q.off.toFixed(1), hmax: +q.hmax.toFixed(1), agVmin: q.agN ? Math.round(q.agMin) : null, agAt: q.agAt, fallAt: q.fallAt, nan: q.nan }; }) }; });
    const bad = r.karts.filter((k) => !k.done || k.stuck || k.chutes || k.nan || k.hmax > 25);
    console.log(JSON.stringify({ id: r.id, t: r.t, finis: r.karts.filter((k) => k.done).length, murs: r.karts.map((k) => k.murs).join(','), horsRoute: r.karts.map((k) => k.horsRoute).join(','), agVmin: r.karts.map((k) => k.agVmin).join(','), problemes: bad }));
  }
  await p.evaluate(() => { window.VK_lanes = null; }); await b.close(); })();
