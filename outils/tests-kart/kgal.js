const { chromium } = require('./navigateur.js');
(async () => { const b = await chromium.launch();
  const ids = (process.argv[2] || "astrid,etienne,judith,arnaud,vinciane,luc,amance,anais,anatole,aurelien,lucie,cyprien,guillaume,ihab,benoit,simon,theophane,alix,ranto,dorian,guillaumep,malcolm").split(',');
  const p = await (await b.newContext({ viewport: { width: 260, height: 340 } })).newPage();
  for (const id of ids) { await p.goto('http://localhost:8770/pilotes.html?p=' + id + '&nokart'); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); await p.evaluate(() => view(25, { phase: 'wave' }, 2.6, 0.62, 30)); await p.screenshot({ path: `/tmp/gal_${id}.png` }); }
  await b.planche(ids.map((x) => `gal_${x}.png`), 260, 340, 6, 'pilotes_3d_galerie.png', ids); await b.close(); })();
