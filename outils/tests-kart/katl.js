const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const errs = [];
  const tv = await ctx.newPage(); tv.on('pageerror', e => errs.push('TV ' + e.message));
  await tv.goto('http://localhost:8765/atelier/'); await tv.waitForTimeout(2500);
  const room = await tv.evaluate(() => (typeof room !== 'undefined' ? room : null) || (document.body.innerText.match(/\b[A-Z]{4}\b/) || [])[0]);
  const ph = await ctx.newPage(); ph.on('pageerror', e => errs.push('TEL ' + e.message)); await ph.setViewportSize({ width: 390, height: 844 });
  await ph.goto('http://localhost:8765/atelier/joueur.html?r=' + room); await ph.waitForTimeout(3000);
  await ph.screenshot({ path: '/tmp/atl_tel.png' });
  const btn = await ph.$('button.pc'); if (btn) { await btn.click(); await ph.waitForTimeout(2500); }
  await ph.screenshot({ path: '/tmp/atl_tel2.png' }); await tv.screenshot({ path: '/tmp/atl_tv.png' });
  console.log('salle', room, 'joueurs à l\'écran', await tv.evaluate(() => (typeof G !== 'undefined' && G.order) ? G.order.length : 'G?'));
  console.log(errs.length ? errs.join('\n') : 'aucune erreur'); await b.close(); })();
