const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ids = process.argv[2].split(','), q = process.argv[3] || '';
  const p = await (await b.newContext({ viewport: { width: 240, height: 300 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  for (const id of ids) { await p.goto('http://localhost:8770/pilotes.html?p=' + id + q); await p.waitForFunction(() => window.ready, null, { timeout: 90000 });
    for (let k = 0; k < 8; k++) { await p.evaluate(([a, n]) => view(a, {}, 2.7, 0.6, n), [k * 45, k ? 2 : 30]); await p.screenshot({ path: `/tmp/tt_${id}_${k}.jpg`, type: 'jpeg', quality: 85 }); } console.log('ok', id); }
  await b.close(); })();
