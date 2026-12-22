const { chromium } = require('./navigateur.js');
(async () => { const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 900, height: 420 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/boum/t_stand.html?ids=' + (process.argv[2]||'theo')); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
  console.log('err', await p.evaluate(() => JSON.stringify(window.err)), 'hauteurs', await p.evaluate(() => JSON.stringify(go(0))));
  await p.screenshot({ path: '/tmp/boum_debout.jpg', type: 'jpeg' }); await p.evaluate(() => go(1)); await p.screenshot({ path: '/tmp/boum_marche.jpg', type: 'jpeg' });
  await b.planche(['boum_debout.jpg', 'boum_marche.jpg'], 900, 420, 1, 'boum_8.jpg'); await b.close(); })();
