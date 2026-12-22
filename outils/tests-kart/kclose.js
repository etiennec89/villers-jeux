const { chromium } = require('./navigateur.js');
(async () => { const b = await chromium.launch();
  const [id, angs, out] = process.argv.slice(2); const p = await (await b.newContext({ viewport: { width: 360, height: 360 } })).newPage();
  await p.goto('http://localhost:8770/pilotes.html?nokart&p=' + id); await p.waitForFunction(() => window.ready, null, { timeout: 90000 });
  const A = angs.split(',').map(Number); for (let i = 0; i < A.length; i++) { await p.evaluate(([a]) => view(a, {}, 1.2, 0.95, 20), [A[i]]); await p.screenshot({ path: `/tmp/cl_${i}.jpg`, type: 'jpeg' }); }
  await b.planche(A.map((_, i) => `cl_${i}.jpg`), 360, 360, A.length, out || 'cl.png'); await b.close(); })();
