const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext()).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/fm.html' + (process.argv[2] || ''));  await p.waitForFunction(() => window.done, null, { timeout: 240000 });
  const o = await p.evaluate(() => window.out); require('fs').writeFileSync(process.argv[3] || '/home/claude/tools/landmarks.json', JSON.stringify(o));
  console.log(Object.entries(o).map(([k, v]) => k + ':' + (v ? v.p.length : 'X')).join(' ')); await b.close(); })();
