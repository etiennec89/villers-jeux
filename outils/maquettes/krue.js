const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 540, height: 1200 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CERR', m.text().slice(0, 200)); });
  await p.goto('http://localhost:8770/rue2.html'); await p.waitForFunction(() => window.ready, null, { timeout: 120000 }); await p.evaluate(() => go());
  await p.screenshot({ path: '/tmp/rue2.png' }); await b.close();
  require('child_process').execSync(`python3 -c "
from PIL import Image
a=Image.open('/mnt/user-data/uploads/a1f21093-image.jpg').convert('RGB').crop((0,0,1080,1950)).resize((540,975))
b=Image.open('/tmp/rue2.png').convert('RGB').resize((540,1200)).crop((0,0,540,975))
S=Image.new('RGB',(1640,975),'white'); S.paste(a,(0,0)); S.paste(b,(550,0)); S.paste(Image.blend(a,b,0.5),(1100,0)); S.save('/tmp/rue2_cmp.jpg',quality=85)"`); })();
