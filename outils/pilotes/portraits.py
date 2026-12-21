# Portraits (buste détouré) des nouveaux personnages, à partir de la vue principale et des points du visage
import json, cv2, numpy as np
from PIL import Image
import sys
L = json.load(open(sys.argv[1])); SRC = sys.argv[2]
IDS = dict(a.split('=') for a in sys.argv[3:])
for stem, pid in IDS.items():
    im = cv2.cvtColor(cv2.imread(SRC.format(stem)), cv2.COLOR_BGR2RGB)
    P = np.array(L[stem]['p'])[:, :2]; x0, x1 = P[:, 0].min(), P[:, 0].max(); yt, yc = P[10, 1], P[152, 1]; fh = yc - yt
    k = 1.0 if pid != 'cesar' else 0.75
    top = yt - 0.8 * fh * k; bot = yc + 1.35 * fh * k; H = bot - top; W = H * 311 / 340; cx = (x0 + x1) / 2
    box = [int(cx - W / 2), int(top), int(cx + W / 2), int(bot)]
    # détourage : distance à la couleur du fond, composante reliée au visage
    bg = np.median(np.concatenate([im[:40, :40].reshape(-1, 3), im[:40, -40:].reshape(-1, 3), im[-40:, :40].reshape(-1, 3)]), 0)
    d = np.linalg.norm(im.astype(float) - bg, axis=2); fg = (d > 22).astype(np.uint8)
    I = im.astype(int); navy = ((I[..., 2] - I[..., 0] > 25) & (I.max(2) < 120)).astype(np.uint8); navy[int(yt):] = 0  # le prénom écrit en haut de l'image
    fg[cv2.dilate(navy, np.ones((9, 9), np.uint8)) > 0] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)); n, lab = cv2.connectedComponents(fg)
    keep = lab == lab[int((yt + yc) / 2), int(cx)]; m = (keep * 255).astype(np.uint8)
    # remplir les trous intérieurs
    ff = m.copy(); h, w = m.shape; mk = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, mk, (0, 0), 255); m = m | cv2.bitwise_not(ff)
    a = cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3), np.uint8)), (0, 0), 1.2)
    rgba = np.dstack([im, a]); pad = 400; rgba = cv2.copyMakeBorder(rgba, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    c = rgba[box[1] + pad:box[3] + pad, box[0] + pad:box[2] + pad]
    out = Image.fromarray(c).resize((622, 680), Image.LANCZOS); out.save(f'/home/claude/site/kart/persos/{pid}.webp', quality=90)
    print(pid, box)
