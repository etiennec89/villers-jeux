# Extrait le visage d'un portrait et le prépare comme texture frontale d'une tête 3D (bords fondus dans la peau)
import sys, json
from PIL import Image, ImageFilter, ImageDraw
import numpy as np
def face(pid, box, skin_pt, out=256, feather=0.20, keep=None):
    im = Image.open(f'/home/claude/kart/persos/{pid}.webp').convert('RGBA')
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); bg = bg.convert('RGB')
    sk = np.percentile(np.array(bg.crop((skin_pt[0]-12, skin_pt[1]-5, skin_pt[0]+12, skin_pt[1]+5))).reshape(-1, 3), 60, axis=0)
    c = bg.crop(box).resize((out, out), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    # masque elliptique doux
    m = Image.new('L', (out*4, out*4), 0); d = ImageDraw.Draw(m); e = out*4*feather/2
    d.ellipse((e, e*0.6, out*4-e, out*4-e*0.4), fill=255); m = m.resize((out, out), Image.LANCZOS).filter(ImageFilter.GaussianBlur(out*feather/3))
    base = Image.new('RGB', (out, out), tuple(int(v) for v in sk)); base.paste(c, (0, 0), m)
    base.save(f'/home/claude/kart/pilotes/{pid}_face.webp', quality=92)
    return '#%02x%02x%02x' % tuple(int(v) for v in sk)
if __name__ == '__main__':
    a = json.loads(sys.argv[1]); print(face(**a))
