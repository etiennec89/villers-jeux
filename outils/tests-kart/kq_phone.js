const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctx.newPage(); host.on('pageerror', e => console.log('HOST ERR', e.message));
  await host.goto('http://localhost:8770/index.html'); await host.waitForTimeout(800);
  await host.evaluate(() => VK_want(2));
  const room = await host.evaluate(() => sessionStorage.getItem('vk_room'));
  const ph = [];
  for (let i = 0; i < 2; i++) { const q = await ctx.newPage(); await q.setViewportSize({ width: 844, height: 390 }); q.on('pageerror', e => console.log('PH' + i + ' ERR', e.message)); await q.addInitScript((i) => { localStorage.setItem('vk_pid', 'tp' + i); localStorage.removeItem('vk_cfg'); }, i); await q.goto('http://localhost:8770/manette.html?r=' + room); await q.waitForTimeout(900); ph.push(q); }
  await ph[0].screenshot({ path: '/tmp/n_phone.png' }); console.log(await ph[0].evaluate(() => document.body.innerText.slice(0,200)));
  await ph[0].click('.pc:has(img[src*="theo."])'); await ph[1].click('.pc:has(img[src*="christelle"])'); await host.waitForTimeout(600);
  await ph[0].click('text=Valider Théo'); await ph[1].click('text=Valider Christelle'); await host.waitForTimeout(700);
  await ph[0].evaluate(() => { S.cfg.b = 'eve'; sendCfg(0); render(); }); await ph[0].waitForTimeout(500); await ph[0].screenshot({ path: '/tmp/garage_eve.png' }); await host.waitForTimeout(1500); await host.screenshot({ path: '/tmp/n_lobby_eve.png' });
  // J1 : kart Buggy, roues Ballon ; J2 : bolide
  await ph[0].click('.gcol.act .ga >> nth=1'); await ph[0].waitForTimeout(300); await ph[0].click('.gcol.act .ga >> nth=1'); await ph[0].waitForTimeout(300);
  await ph[1].click('.gcol.act .ga >> nth=0'); await host.waitForTimeout(1200);
  await host.screenshot({ path: '/tmp/n_lobby.png' }); await ph[0].screenshot({ path: '/tmp/f_gar.png' });
  console.log('steps', await host.evaluate(() => JSON.stringify(VK.slots.slice(0, 2).map(s => [s.char, s.step, s.cfg]))));
  for (const q of ph) { await q.click('text=Valider ✓'); await q.waitForTimeout(300); await q.click('.gcol.act .ga >> nth=1'); await q.click('text=Valider ✓'); await q.waitForTimeout(300); }
  await ph[0].waitForTimeout(500); await ph[0].screenshot({ path: '/tmp/f_gar3.png' });
  console.log('GARAGE', await ph[0].evaluate(() => document.body.innerText.includes('Eve')));
  for (const q of ph) { await q.click('text=Valider mon kart'); await q.waitForTimeout(300); }
  await host.waitForTimeout(2500);
  console.log('phase', await host.evaluate(() => VK.phase));
  await ph[0].click('.tc >> nth=4'); await ph[0].waitForTimeout(400); await ph[0].click('.grow:has-text("Bots") button >> nth=2'); await ph[0].waitForTimeout(400); await ph[0].click('.grow:has-text("Musique") button >> nth=1'); await host.waitForTimeout(900);
  console.log('track/opt', await host.evaluate(() => JSON.stringify([VK.track, VK.opt.bots, Sound.getMusicVol()])));
  await host.screenshot({ path: '/tmp/f_sel.png' }); await ph[0].screenshot({ path: '/tmp/f_psel.png' }); await ph[1].screenshot({ path: '/tmp/f_psel2.png' });
  await host.evaluate(() => { VK.slots[0].cfg.b = 'eve'; }); await ph[0].click('text=C\'EST PARTI'); await host.waitForTimeout(2500);
  console.log('VEHICULE', await host.evaluate(() => JSON.stringify(VK.slots.map((x) => x && [x.char, x.cfg && x.cfg.b])))); console.log('phase', await host.evaluate(() => VK.phase), 'cfgs', await host.evaluate(() => JSON.stringify(VK.karts.filter(k => k.human >= 0).map(k => k.char))));
  await host.evaluate(() => VK_sim(0.2)); await ph[0].waitForTimeout(800);
  const box = await ph[0].locator('#A').boundingBox(); await ph[0].mouse.move(box.x + box.width / 2, box.y + box.height / 2); await ph[0].mouse.down(); await host.waitForTimeout(600);
  console.log('input A', await host.evaluate(() => VK.slots[0].input.a), 'screen', await ph[0].evaluate(() => !!document.querySelector('#pad')));
  await host.waitForTimeout(4000); await host.screenshot({ path: '/tmp/n_race.png' }); console.log('speeds', await host.evaluate(() => JSON.stringify(VK.karts.filter(k => k.human >= 0).map(k => [k.char, Object.keys(k).filter(x=>/^(v|spd|speed|s|dist|lap)$/.test(x)).map(x=>x+':'+(+k[x]).toFixed(1))])))); await ph[0].mouse.up();
  await host.evaluate(() => { VK.slots.forEach(s => s && (s.gone = true)); VK_sim(400); }); for (let i = 0; i < 90 && await host.evaluate(() => VK.phase) !== 'results'; i++) await host.waitForTimeout(500);
  console.log('phase', await host.evaluate(() => VK.phase));
  await ph[0].click('text=Choisir le circuit'); await host.waitForTimeout(1000);
  console.log('after results', await host.evaluate(() => VK.phase), await host.evaluate(() => VK.gpRace));
  await host.screenshot({ path: '/tmp/f_sel2.png' });
  await b.close();
})();
