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
  await ph[0].screenshot({ path: '/tmp/f_dbg.png' }); console.log(await ph[0].evaluate(() => document.body.innerText.slice(0,200)));
  await ph[0].click('.pc:has(img[src*="malcolm"])'); await ph[1].click('.pc:has(img[src*="astrid"])'); await host.waitForTimeout(600);
  await ph[0].click('text=Valider Malcolm'); await ph[1].click('text=Valider Astrid'); await host.waitForTimeout(700);
  // J1 : kart Buggy, roues Ballon ; J2 : bolide
  await ph[0].click('.gcol.act .ga >> nth=1'); await ph[0].waitForTimeout(300); await ph[0].click('.gcol.act .ga >> nth=1'); await ph[0].waitForTimeout(300);
  await ph[1].click('.gcol.act .ga >> nth=0'); await host.waitForTimeout(1200);
  await host.screenshot({ path: '/tmp/f_lobby.png' }); await ph[0].screenshot({ path: '/tmp/f_gar.png' });
  console.log('steps', await host.evaluate(() => JSON.stringify(VK.slots.slice(0, 2).map(s => [s.char, s.step, s.cfg]))));
  for (const q of ph) { await q.click('text=Valider ✓'); await q.waitForTimeout(300); await q.click('.gcol.act .ga >> nth=1'); await q.click('text=Valider ✓'); await q.waitForTimeout(300); }
  await ph[0].waitForTimeout(500); await ph[0].screenshot({ path: '/tmp/f_gar3.png' });
  for (const q of ph) { await q.click('text=Valider mon kart'); await q.waitForTimeout(300); }
  await host.waitForTimeout(2500);
  console.log('phase', await host.evaluate(() => VK.phase));
  await ph[0].click('.tc >> nth=4'); await ph[0].waitForTimeout(400); await ph[0].click('.grow:has-text("Bots") button >> nth=2'); await ph[0].waitForTimeout(400); await ph[0].click('.grow:has-text("Musique") button >> nth=1'); await host.waitForTimeout(900);
  console.log('track/opt', await host.evaluate(() => JSON.stringify([VK.track, VK.opt.bots, Sound.getMusicVol()])));
  await host.screenshot({ path: '/tmp/f_sel.png' }); await ph[0].screenshot({ path: '/tmp/f_psel.png' }); await ph[1].screenshot({ path: '/tmp/f_psel2.png' });
  await ph[0].click('text=C\'EST PARTI'); await host.waitForTimeout(2500);
  console.log('phase', await host.evaluate(() => VK.phase), 'cfgs', await host.evaluate(() => JSON.stringify(VK.karts.filter(k => k.human >= 0).map(k => k.char))));
  await host.evaluate(() => VK_sim(0.2)); await ph[0].waitForTimeout(800);
  const box = await ph[0].locator('#A').boundingBox(); await ph[0].mouse.move(box.x + box.width / 2, box.y + box.height / 2); await ph[0].mouse.down(); await host.waitForTimeout(600);
  console.log('input A', await host.evaluate(() => VK.slots[0].input.a), 'screen', await ph[0].evaluate(() => !!document.querySelector('#pad')));
  await ph[0].mouse.up();
  // objet maintenu depuis le téléphone + bouton de volume
  await host.evaluate(() => { const k = VK.karts.find((q) => q.human === 0); k.item = 'banane'; k.cnt = 1; k.roulette = 0; k.spin = 0; });
  ph[0].on('console', (m) => { if (m.text().startsWith('PE')) console.log(m.text()); }); await ph[0].evaluate(() => { ['pointerdown','pointerup','pointercancel','lostpointercapture'].forEach((t) => document.addEventListener(t, (e) => console.log('PE', t, e.pointerId, e.target.id || e.target.className), true)); });
  await ph[0].evaluate(() => { window._p = document.querySelector('#pad'); });
  const bx = await ph[0].locator('#X').boundingBox(); await ph[0].mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await ph[0].mouse.down(); await host.waitForTimeout(700);
  const held = await host.evaluate(() => { const k = VK.karts.find((q) => q.human === 0); return [!!k.held, k.item, !!k.heldMesh]; });
  await ph[0].mouse.up(); await host.waitForTimeout(700);
  console.log('SAMEPAD', await ph[0].evaluate(() => window._p === document.querySelector('#pad')));
  console.log('IH', await ph[0].evaluate(() => JSON.stringify(typeof inp !== 'undefined' ? inp : null)), await host.evaluate(() => JSON.stringify(VK.slots[0].input)));
  const rel = await host.evaluate(() => { VK_sim(0.2); const k = VK.karts.find((q) => q.human === 0); return [!!k.held, k.item, VK.objs.filter((o) => o.type === 'banane').length]; });
  await host.evaluate(() => { const k = VK.karts.find((q) => q.human === 0); k.item = 'turbo'; k.cnt = 1; k.roulette = 0; });
  await ph[0].evaluate(() => { dispatchEvent(new KeyboardEvent('keydown', { key: 'AudioVolumeUp' })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { key: 'AudioVolumeUp' })), 120); }); await host.waitForTimeout(800);
  const vol = await host.evaluate(() => { const k = VK.karts.find((q) => q.human === 0); return [k.item, +k.boost.toFixed(2)]; });
  console.log('MAINTIEN tenu', JSON.stringify(held), 'relâché', JSON.stringify(rel), 'volume', JSON.stringify(vol));
  await host.evaluate(() => { VK.slots.forEach(s => s && (s.gone = true)); VK_sim(400); }); for (let i = 0; i < 90 && await host.evaluate(() => VK.phase) !== 'results'; i++) await host.waitForTimeout(500);
  console.log('phase', await host.evaluate(() => VK.phase));
  await ph[0].click('text=Choisir le circuit'); await host.waitForTimeout(1000);
  console.log('after results', await host.evaluate(() => VK.phase), await host.evaluate(() => VK.gpRace));
  await host.screenshot({ path: '/tmp/f_sel2.png' });
  await b.close();
})();
