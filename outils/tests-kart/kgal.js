const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const ids = (process.argv[2] || "astrid,etienne,judith,arnaud,vinciane,luc,amance,anais,anatole,aurelien,lucie,cyprien,guillaume,ihab,benoit,simon,theophane,alix,ranto,dorian,guillaumep,malcolm").split(',');
  const p = await (await b.newContext({ viewport: { width: 260, height: 340 } })).newPage();
  for (const id of ids) { await p.goto('http://localhost:8770/pilotes.html?p=' + id + '&nokart'); await p.waitForFunction(() => window.ready, null, { timeout: 60000 }); await p.evaluate(() => view(25, { phase: 'wave' }, 2.6, 0.62, 30)); await p.screenshot({ path: `/tmp/gal_${id}.png` }); }
  await b.close();
  require('child_process').execSync(`python3 - <<'P'
from PIL import Image, ImageDraw, ImageFont
ids="${ids.join(',')}".split(','); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20); c=6
S=Image.new('RGB',(260*c,370*((len(ids)+c-1)//c)),(243,230,216)); d=ImageDraw.Draw(S)
for i,id in enumerate(ids):
  x,y=(i%c)*260,(i//c)*370; S.paste(Image.open('/tmp/gal_%s.png'%id),(x,y+30)); d.text((x+10,y+5),id.capitalize(),fill=(19,35,90),font=f)
S.save('/home/claude/pilotes_3d_galerie.png')
P`); })();
