const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 420 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/boum/t_stand.html?ids=' + (process.argv[2]||'theo')); await p.waitForFunction(() => window.ready, null, { timeout: 120000 });
  console.log('err', await p.evaluate(() => JSON.stringify(window.err)), 'hauteurs', await p.evaluate(() => JSON.stringify(go(0))));
  await p.screenshot({ path: '/tmp/boum_debout.jpg', type: 'jpeg' }); await p.evaluate(() => go(1)); await p.screenshot({ path: '/tmp/boum_marche.jpg', type: 'jpeg' });
  await b.close(); require('child_process').execSync(`python3 -c "from PIL import Image; a=Image.open('/tmp/boum_debout.jpg'); b=Image.open('/tmp/boum_marche.jpg'); s=Image.new('RGB',(900,840)); s.paste(a,(0,0)); s.paste(b,(0,420)); s.save('/tmp/boum_8.jpg')"`); })();
