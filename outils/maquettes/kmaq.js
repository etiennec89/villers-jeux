const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  for (const v of process.argv[2].split(',')) { const p = await (await b.newContext({ viewport: { width: +(process.env.W||1280), height: +(process.env.H||720) } })).newPage(); p.on('pageerror', e => console.log('ERR', v, e.message));
    await p.goto('http://localhost:8770/maquette.html?v=' + v); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); await p.waitForTimeout(500); await p.evaluate(() => go());
    await p.screenshot({ path: `/tmp/maq_${v}.jpg`, type: 'jpeg', quality: 88 }); await p.close(); }
  await b.close(); })();
