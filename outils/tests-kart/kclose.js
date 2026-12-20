const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const [id, angs, out] = process.argv.slice(2); const p = await (await b.newContext({ viewport: { width: 360, height: 360 } })).newPage();
  await p.goto('http://localhost:8770/pilotes.html?nokart&p=' + id); await p.waitForFunction(() => window.ready, null, { timeout: 90000 });
  const A = angs.split(',').map(Number); for (let i = 0; i < A.length; i++) { await p.evaluate(([a]) => view(a, {}, 1.2, 0.95, 20), [A[i]]); await p.screenshot({ path: `/tmp/cl_${i}.jpg`, type: 'jpeg' }); }
  await b.close();
  require('child_process').execSync(`python3 -c "
from PIL import Image
n=${A.length}; S=Image.new('RGB',(360*n,360))
for i in range(n): S.paste(Image.open('/tmp/cl_%d.jpg'%i),(360*i,0))
S.save('${out}')"`); })();
