// vues de contrôle d'une piste : node kshot.js <piste> <fichier json optionnel|-> <fractions...>
const { chromium } = require('playwright');
const ti = +process.argv[2], cf = process.argv[3], fr = process.argv.slice(4).map(Number);
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html'); if (process.env.AER) await p.evaluate(() => { window.AER = 1; }); await p.waitForTimeout(800); await p.evaluate(() => { VK_want(1); VK_kb(); });
  const c = cf && cf !== '-' ? JSON.parse(require('fs').readFileSync(cf))[0] : null;
  await p.evaluate(async ([c, ti]) => { const m = await import('./tracks.js'); if (c) Object.assign(m.TRACKS[ti], c); VK.track = ti; VK_start(true); VK_sim(0.1); ['#hud', '#titlecard', '#lights', '#skip', '#count', '#status', '#mute'].forEach((q) => { const e = document.querySelector(q); if (e) e.style.visibility = 'hidden'; }); }, [c, ti]);
  await p.waitForTimeout(1500);
  for (let k = 0; k < fr.length; k++) { await p.evaluate((f) => { const T = VK.T, s = T.wrapS(f * T.LL), U = T.frame(s).U;
      const AER = window.AER; const back = AER ? T.posAt(s - 30, 75, 45) : T.posAt(s - 14, 0, 7), look = AER ? T.posAt(s + 10, 0, 0) : T.posAt(s + 14, 0, 1.5); VK.aerial = [back.x, back.y, back.z, look.x, look.y, look.z]; }, fr[k]); await p.waitForTimeout(900);
    await p.screenshot({ path: `/tmp/ks_${k}.png` }); }
  await b.close();
  require('child_process').execSync(`python3 -c "from PIL import Image; n=${fr.length}; ims=[Image.open('/tmp/ks_%d.png'%i) for i in range(n)]; c=min(3,n); s=Image.new('RGB',(640*c,360*((n+c-1)//c))); [s.paste(im,(640*(i%c),360*(i//c))) for i,im in enumerate(ims)]; s.save('/tmp/ks.png')"`); })();
