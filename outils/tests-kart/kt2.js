const { chromium } = require('./navigateur.js');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 800, height: 450 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(800);
  await p.evaluate(() => { VK_want(1); VK_kb(); });
  const liste = process.argv[2] ? process.argv[2].split(',').map(Number) : [...Array(12).keys()];
  for (const t of liste) {
    await p.evaluate((t) => { VK.track = t; VK_start(); }, t);
    await p.waitForTimeout(300);
    // humain remplacé par un bot pour mesurer : on marque le slot comme parti
    const r = await p.evaluate(() => { VK.slots[0].gone = true; const out = []; for (let i = 0; i < 26; i++) out.push(VK_sim(10)); const objs = VK.objs.length; return { res: out[out.length - 1], objs, L: VK.T.L, N: VK.T.N }; });
    const fins = r.res.filter(x => x.fin).map(x => +x.fin).sort((a,b)=>a-b);
    console.log(t, 'L', Math.round(r.L), 'finis', fins.length, 'premier', fins[0], 'dernier', fins[fins.length-1], 'nan', r.res.some(x=>x.nan), 'tours', r.res.map(x=>x.lap).join(''), 'objs', r.objs);
  }
  await b.close();
})();
