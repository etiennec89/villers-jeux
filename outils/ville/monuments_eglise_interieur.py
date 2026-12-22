"""L'intérieur de l'église Saint-Martin : nef gothique claire, chœur à trois hautes verrières, chaire, Vierge à l'Enfant, orgue.

    blender --background --python outils/ville/monuments_eglise_interieur.py -- <dossier des rendus> [seul=eglise_interieur,eglise_fete]

Regardé, sans rien copier, sur les photos de Wikimedia Commons (CC BY-SA) de Doalex, Pymouss, GFreihalter et René Hourdry.
Fidèle : grandes arcades en ogive, piliers en faisceaux, voûtes d'ogives, fenêtres hautes colorées, trois verrières du chœur (celle
du milieu : quatre lancettes sous trois roses), arcature basse éclairée en doré, autel de pierre et autel avancé, crucifix, chaire à
haut abat-son à gauche, Vierge à l'Enfant entourée de bougies à droite, allée gris-vert, deux marches.
Inventé : tous les dessins des vitraux (losanges, coquillages, vagues, voiliers, soleils, colombes), l'orgue et la longueur de la nef.
Repère : entrée vers +z (portes à z = 12,6), autel vers -z ; même échelle que l'extérieur.
Nœuds : « portail_G », « portail_D » (tournent autour de y). Les chaises et les bouquets de bout
de rang sont des modèles à part, à poser avec instancier() ; « eglise_fete » est le décor du mariage, dans le même repère."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import *

DOSSIER = os.path.join(RACINE, "commun", "modeles", "monuments")
P, PC, PO, VO = "#e3d4b6", "#f0e4ca", "#c9b792", "#e9dcc2"             # pierre, moulures, ombres, voûtes
BL, BC, RO, RC, VE, VC, OR, NU = "#1c46b4", "#2f78dc", "#b81d30", "#e0453a", "#167a4c", "#38a866", "#f2ae22", "#161b2b"
VI, TU = "#6a35a8", "#1796a8"
XN, XB, XT = 4.4, 8.9, 10.6                                               # murs : nef, bas-côtés, bout du transept
ZP = [12.6, 9.0, 5.4, 1.8, -1.8]; ZC = -9.0; ZA = -12.4                   # piliers de la nef, arc du chœur, départ de l'abside
SP, AP = 9.4, 14.8                                                       # voûte de la nef : naissance, clef
MARCHE = ((-7.9, .17), (-8.3, .34)); SOL = .34


def arc(w, b, n):
    """Demi-arc brisé : n + 1 points (x de w à 0, hauteur de 0 à b)."""
    r = (w * w + b * b) / (2 * w); a = math.asin(min(1, b / r)); return [(w - r + r * math.cos(a * i / n), r * math.sin(a * i / n)) for i in range(n)] + [(0, b)]


class Int(Modele):
    def surface(self, rangs, coul, lisse=True, vers=(0, -1, 0)):
        """Nappe à sommets partagés (rangs de points), tournée vers « vers »."""
        o = self.objets[self.cur]; M = self.mats[-1]; k = len(o["v"]); n = len(rangs[0]); c = couleur(coul); o["v"] += [M @ Vector(p) for r in rangs for p in r]; v = M.to_3x3() @ Vector(vers)
        for i in range(len(rangs) - 1):
            for j in range(n - 1):
                q = [k + i * n + j, k + i * n + j + 1, k + (i + 1) * n + j + 1, k + (i + 1) * n + j]; q = [a for t, a in enumerate(q) if (o["v"][a] - o["v"][q[t - 1]]).length > 1e-5]
                if len(q) < 3: continue
                nn = (o["v"][q[1]] - o["v"][q[0]]).cross(o["v"][q[2]] - o["v"][q[0]])
                if nn.dot(v) < 0: q = q[::-1]
                o["f"].append(q); o["c"].append(c); o["lum"].append(False); o["lisse"].append(lisse)

    def voute(self, cx, cz, lx, lz, y0, y1, n=5, nervure=.11, arcs=(True, True)):
        """Croisée d'ogives sur un rectangle : quatre voûtains, deux nervures, doubleaux au bord z- et z+."""
        A = arc(1, (y1 - y0) / max(lx, lz) * 1.0, n); H = A[-1][1]; pr = [(u, y0 + (y1 - y0) * h / H) for u, h in A]
        with self.a(cx, 0, cz):
            for s in (-1, 1):
                for t in (-1, 1):
                    self.surface([[(s * lx * u, y, t * lz * u), (s * lx * u, y, t * lz)] for u, y in pr], VO); self.surface([[(s * lx * u, y, t * lz * u), (s * lx, y, t * lz * u)] for u, y in pr], VO)
                    self.tube([(s * lx * u, y - .04, t * lz * u) for u, y in pr], nervure, PC, 4)
            self.revolution([(0, 0), (.3, .12), (.3, .3)], PC, 8, 0, y1 - .3, 0)
            for t, oui in zip((-1, 1), arcs):
                if oui: self.tube([(lx * u, y - .05, t * lz) for u, y in pr] + [(-lx * u, y - .05, t * lz) for u, y in pr[-2::-1]], nervure * 1.9, PC, 6)

    def mur(self, x0, x1, y0, y1, baies, z0, z1, c, dos=False, n=5, haut=None):
        p = [(x0, y0)]
        for cx, l, s, pt in baies: q = ogive(l, s - y0, n, pt, y0); p += [(cx + x, y) for x, y in [q[0]] + q[:1:-1] + [q[1]]]
        self.extrusion(p + [(x1, y0)] + (haut or [(x1, y1), (x0, y1)]), z0, z1, c, dos=dos)

    def fut(self, x, y0, z, y1, r=.12, c=PC, n=6, chap=.34, base=True):
        self.revolution([(r, 0), (r, y1 - y0)], c, n, x, y0, z, bas=False, haut=False)
        if chap: self.revolution([(r, 0), (r * 1.25, .1), (r * 2.0, .3), (r * 2.0, .38)], PC, n, x, y1 - .3, z, lisse=False, bas=False)
        if base: self.revolution([(r * 1.9, 0), (r * 1.8, .22), (r, .36)], PO, n, x, y0, z, lisse=False, bas=False, haut=False)

    def encadre(self, x, y, l, h, pt=1.0, c=.2):
        d = [(X + x, Y) for X, Y in ogive(l, h, 5, pt, y)]; self.cadre(grossir(d, c), d, 0, .16, PC); self.cadre(grossir(d, c + .16), grossir(d, c), 0, .28, P, ouvert=True, bas=y + h - l * pt); self.boite(x, y - .2, .14, l + 2 * c + .2, .2, .32, PC)

    # ---------------------------------------------------------- vitraux : tout est dessiné ici, avec des formes simples
    def v(self, pts, c, z=.05): self.plat(pts, z, c, lum=True)
    def rond(self, x, y, r, c, z=.05, n=10): self.v(cercle(r, n, x, y), c, z)

    def symbole(self, k, x, y, r):
        """Un petit motif de Villers ou de fête dans un médaillon de rayon r."""
        z = .075; k %= 7; f = lambda pts: [(x + a * r, y + b * r) for a, b in pts]
        if k == 0:                                                       # coquille
            for i in range(5): a = -.9 + i * .45; self.v(f([(0, -.6), (math.sin(a - .19) * 1.15, -.5 + math.cos(a - .19) * 1.1), (math.sin(a) * 1.25, -.5 + math.cos(a) * 1.2), (math.sin(a + .19) * 1.15, -.5 + math.cos(a + .19) * 1.1)])[::-1], OR if i % 2 == 0 else RC, z)
        elif k == 1:                                                     # voilier
            self.v(f([(-.7, -.35), (-.45, -.7), (.45, -.7), (.7, -.35)]), RC, z); self.v(f([(.06, -.22), (.6, -.22), (.06, .75)]), OR, z); self.v(f([(-.06, -.22), (-.06, .6), (-.5, -.22)]), VC, z)
        elif k == 2:                                                     # soleil
            self.rond(x, y, r * .4, OR, z, 8)
            for i in range(8): a = i * math.pi / 4; self.v(f([(math.cos(a - .22) * .5, math.sin(a - .22) * .5), (math.cos(a) * .92, math.sin(a) * .92), (math.cos(a + .22) * .5, math.sin(a + .22) * .5)][::1]), RC if i % 2 else OR, z)
        elif k == 3:                                                     # colombe
            for q, c in (([(-.8, .0), (-.1, -.3), (.45, -.1), (.55, .2), (.1, .12)], BC), ([(-.15, .1), (.2, .1), (.05, .85), (-.35, .7)], OR), ([(.45, .1), (.62, .02), (.92, .2), (.66, .34)], BC)): self.v(f(q), c, z)
        elif k == 4:                                                     # vagues
            for i in range(3): y0 = -.6 + i * .42; self.v(f([(-.75, y0), (.75, y0), (.4, y0 + .3)]), (TU, BC, VC)[i], z)
        elif k == 5:                                                     # deux anneaux
            for t, c in ((-.3, OR), (.3, RC)): self.cadre(cercle(r * .5, 10, x + t * r, y), cercle(r * .33, 10, x + t * r, y), z - .02, z, c, lum=True)
        else:                                                            # fleur
            for i in range(6): a = i * math.pi / 3; self.rond(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, r * .28, (RC, VI)[i % 2], z, 6)
            self.rond(x, y, r * .27, OR, z + .02, 6)

    def lancette(self, x, y, l, h, k=0, pt=1.0, medaillons=2, n=4):
        """Lancette : filet doré, fond de losanges, médaillons à motif."""
        d = [(X + x, Y) for X, Y in ogive(l, h, n, pt, y)]; self.plat(d, .02, NU); fonds = ((BL, BC), (RO, RC), (VE, VC), (BL, VI))[k % 4]; b = min(.09, l * .13); g = grossir(d, -.03); i = grossir(d, -b)
        for q in range(len(d)): r = (q + 1) % len(d); self.v([g[q], g[r], i[r], i[q]], OR if q % 2 == 0 else RO, .035)
        i = grossir(d, -b - .03); a, larg = x - l / 2 + b + .03, l - 2 * b - .06; y0, y1 = y + b + .03, y + h - b * 1.4; cols = 2 if l > .85 else 1; pas = larg / cols; rg = max(2, round((y1 - y0) / (pas * 1.15))); hr = (y1 - y0) / rg
        def coupe(q):
            for t in range(len(i)):                                      # découpe par le profil convexe de la lancette
                p0, p1 = i[t], i[(t + 1) % len(i)]; nx, ny = -(p1[1] - p0[1]), p1[0] - p0[0]
                if nx * nx + ny * ny < 1e-9: continue
                out = []; f = lambda p: (p[0] - p0[0]) * nx + (p[1] - p0[1]) * ny
                for s in range(len(q)):
                    A, B = q[s - 1], q[s]; fa, fb = f(A), f(B)
                    if fa * fb < 0: u = fa / (fa - fb); out.append((A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u))
                    if fb >= 0: out.append(B)
                q = out
                if len(q) < 3: return None
            return q
        e = .02
        for r in range(rg):
            for c in range(cols):
                cx, cy = a + pas * (c + .5), y0 + hr * (r + .5); X, Y = pas / 2 - e, hr / 2 - e
                q = coupe([(cx - X, cy - Y), (cx + X, cy - Y), (cx + X, cy + Y), (cx - X, cy + Y)])
                if q: self.v(q, fonds[(r + c) % 2], .035)
                q = coupe([(cx, cy - Y * .72), (cx + X * .72, cy), (cx, cy + Y * .72), (cx - X * .72, cy)])
                if q: self.v(q, (OR, TU, RC, VC)[(r + c + k) % 4] if (r + c) % 2 else fonds[r % 2], .05)
        R = larg * .47
        for j in range(medaillons): yy = y + h * (.24 + .4 * j if medaillons > 1 else .4); self.rond(x, yy, R * 1.12, NU, .058, 12); self.rond(x, yy, R * 1.03, OR, .062, 12); self.rond(x, yy, R * .88, (BL, RO, VE)[(k + j) % 3], .067, 12); self.symbole(k * 3 + j * 2, x, yy, R * .8)

    def rose(self, x, y, r, k=0, n=8):
        self.plat(cercle(r, 20, x, y), .02, NU)
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n + .05, 2 * math.pi * (i + 1) / n - .05; am = (a0 + a1) / 2; f = lambda t, a: (x + r * t * math.cos(a), y + r * t * math.sin(a))
            self.v([f(.4, a0), f(.94, a0), f(.95, am), f(.94, a1), f(.4, a1)], (BL, RO, VE, VI)[(i + k) % 4] if i % 2 else BC, .035); self.rond(*f(.7, am), r * .15, OR if i % 2 else RC, .05, 7)
        self.rond(x, y, r * .36, OR, .035, 12); self.rond(x, y, r * .3, RO, .045, 12); self.symbole(k + 2, x, y, r * .25); self.cadre(cercle(r + .1, 20, x, y), cercle(r, 20, x, y), 0, .14, PC)


def interieur():
    m = Int("eglise_interieur", ombre=2.4, force_ombre=.42, graine=5)
    # ------------------------------------------------------------- sols
    m.boite(0, 0, -.6, 22.2, .018, 32, "#d9cbb0"); dal = {}
    for i in range(-15, 16):
        for j in range(-8, 13):
            x, z = i * .62, j * .98 + .3
            if abs(x) < 1.3 or m.rnd.random() < .45: continue
            dal.setdefault(m.rnd.choice(["#cdbd9e", "#e2d5bb", "#d3c4a6", "#c6b797"]), []).append([(x - .29, .026, z + .46), (x + .29, .026, z + .46), (x + .29, .026, z - .46), (x - .29, .026, z - .46)])
    al = {}
    for j in range(42):                                                  # allée gris-vert à petits carreaux
        for i in range(5):
            x, z = -1.0 + i * .5, 12.2 - j * .5
            if z < -7.6: continue
            al.setdefault(("#a9b5a4", "#c6cfbe", "#97a596")[(i + j) % 2 if i not in (0, 4) else 2], []).append([(x - .24, .032, z + .24), (x + .24, .032, z + .24), (x + .24, .032, z - .24), (x - .24, .032, z - .24)])
    for t in (dal, al):
        for c, l in t.items(): m.nappe(l, c)
    for z, y in MARCHE: m.boite(0, 0, (z - 18) / 2, 2 * XN - .4, y, z + 18, PC); m.boite(0, y - .05, z - .02, 2 * XN - .36, .06, .1, PO)
    ch = {}
    for i in range(-4, 5):
        for j in range(6):
            if (i + j) % 2: x, z = i * .9, -9.0 - j * .9; ch.setdefault("#d2b48c", []).append([(x - .43, SOL + .012, z + .43), (x + .43, SOL + .012, z + .43), (x + .43, SOL + .012, z - .43), (x - .43, SOL + .012, z - .43)])
    for c, l in ch.items(): m.nappe(l, c)

    # ------------------------------------------------------------- nef : arcades, fenêtres hautes, voûtes
    zz = [(a + b) / 2 for a, b in zip(ZP, ZP[1:])]
    for s in (-1, 1):
        with m.a(s * XN, 0, 0, ry=-s * 90):                              # x local = s·z, face tournée vers la nef
            c = sorted(s * z for z in zz); a, b = sorted((s * ZP[0], s * ZP[-1]))
            m.mur(a, b, 0, 8.7, [(z, 2.5, 7.5, .85) for z in c], -.85, 0, P, dos=True); m.boite((a + b) / 2, 8.6, .02, b - a, .2, .3, PC, biseau=.04); m.boite((a + b) / 2, 8.35, .0, b - a, .12, .16, PO); m.boite((a + b) / 2, 8.7, -.45, b - a, AP - 8.6, .8, P)
            for i, z in enumerate(c):
                o_ = ogive(2.5, 7.5, 6, .85); R = [(X + z, Y) for X, Y in o_[2:]]
                for zl, r in ((.02, .13), (-.3, .1), (-.87, .13)): m.tube([(X, Y - .03, zl) for X, Y in R], r, PC, 5)
                m.cadre([(X + z, Y) for X, Y in grossir(o_, .3)], [(X + z, Y) for X, Y in grossir(o_, .16)], 0, .1, PC, ouvert=True, bas=5.4)
                m.encadre(z, 9.9, 1.7, 3.6, 1.0, .14)
                for t in (-1, 1): m.lancette(z + t * .43, 9.95, .76, 2.65, i * 2 + (t > 0) + (s > 0), medaillons=1)
                m.rose(z, 12.85, .33, i, 6); m.boite(z, 9.9, .07, .09, 2.5, .12, PC, bas=False)
        for i, z in enumerate(ZP):                                       # faisceaux de colonnettes
            gros = i == len(ZP) - 1; x = s * XN
            for dx, dz, r, y in ((-.14, 0, .17, SP), (-.02, .3, .11, SP), (-.02, -.3, .11, SP)): m.fut(x + s * dx, 0, z + dz, y, r)
            if i in (0,): continue
            for dz in (.52, -.52):
                if gros and dz < 0: continue
                for dx, r in ((.12, .1), (.42, .14), (.74, .1)): m.fut(x + s * dx, 0, z + dz, 5.42, r, n=5)
            m.boite(x + s * .42, 0, z, 1.0, .5, 1.25, PO, biseau=.08)
            for dz in (-.25, .25): m.fut(x + s * .95, 0, z + dz, 5.2, .12, n=5)
    for i, z in enumerate(zz): m.voute(0, z, XN, 1.8, SP, AP, arcs=(True, i == 0))

    # ------------------------------------------------------------- bas-côtés
    for s in (-1, 1):
        with m.a(s * XB, 0, 0, ry=-s * 90):
            a, b = sorted((s * ZP[0], s * ZP[-1])); m.boite((a + b) / 2, 0, -.3, b - a, 9, .6, P); m.boite((a + b) / 2, 0, .04, b - a, 1.1, .16, PO); m.boite((a + b) / 2, 1.1, .05, b - a, .12, .24, PC)
            for i, z in enumerate(zz): m.encadre(s * z, 2.4, 1.45, 3.9); m.lancette(s * z, 2.4, 1.45, 3.9, i + (4 if s > 0 else 1), medaillons=2)
        for z in ZP[1:]: m.fut(s * (XB - .12), 0, z, 4.9, .14)
        for i, z in enumerate(zz): m.voute(s * (XB + XN + .8) / 2, z, (XB - XN - .8) / 2, 1.8, 4.9, 7.9, 4, .08, arcs=(True, False))
        m.boite(s * (XN + XB) / 2, 8.0, (ZP[0] + ZP[-1]) / 2, XB - XN, .3, ZP[0] - ZP[-1], PO)

    # ------------------------------------------------------------- croisée et bras du transept, avec leurs immenses verrières
    zt, ht = (ZP[-1] + ZC) / 2, (ZP[-1] - ZC) / 2; m.voute(0, zt, XN, ht, SP, AP, 6, .13, arcs=(True, True))
    for s in (-1, 1):
        m.voute(s * (XN + XT) / 2, zt, (XT - XN) / 2, ht, SP, AP, 5, .11, arcs=(False, False)); R = arc(ht, AP - SP, 7); m.tube([(s * (XN + .1), SP + y - .05, zt + z) for z, y in R] + [(s * (XN + .1), SP + y - .05, zt - z) for z, y in R[-2::-1]], .24, PC, 6)
        with m.a(s * XT, 0, zt, ry=-s * 90):
            m.boite(0, 0, -.3, 2 * ht + .8, 16, .6, P); m.boite(0, 0, .04, 2 * ht, 2.4, .14, PO); m.boite(0, 2.4, .08, 2 * ht, .16, .3, PC); l, y0, h = 5.6, 2.75, 11.2; m.encadre(0, y0, l, h, .84, .2); m.plat(ogive(l, h, 7, .84, y0), .015, PC)
            m.rose(0, 11.75, 1.18, 1 + s, 10)
            for t in (-1, 1): m.rose(t * 1.36, 9.85, .58, 3 + t, 6)
            for k in range(8): x = (k - 3.5) * .68; m.lancette(x, y0 + .08, .54, 5.9 + (.35 if k in (0, 3, 4, 7) else .5), k + (s > 0), 1.0, 1 if k % 2 else 0, n=3); m.boite(x - .34, y0, .08, .1, 6.2, .16, PC, bas=False) if k else None
        for sg, z in ((1, ZP[-1]), (-1, ZC)):                            # murs est et ouest du bras
            with m.a(s * (XB + .9) if sg > 0 else s * (XN + XT) / 2, 0, z, ry=180 if sg > 0 else 0):
                if sg > 0: m.boite(0, 0, -.3, 2.0, 16, .6, P)
                else:                                                    # arcade de la chapelle, à droite et à gauche du chœur
                    L = (XT - XN) / 2; m.mur(-L, L, 0, 16, [(-s * .1, 3.0, 7.0, .9)], -.6, 0, P); o_ = ogive(3.0, 7.0, 6, .9); m.tube([(X - s * .1, Y, .03) for X, Y in o_[2:]], .15, PC, 5); m.cadre([(X - s * .1, Y) for X, Y in grossir(o_, .34)], [(X - s * .1, Y) for X, Y in grossir(o_, .18)], 0, .1, PC, ouvert=True, bas=4.4)
                    for t in (-1, 1): m.fut(t * 1.58 - s * .1, 0, .06, 4.4, .14)
                    m.boite(-s * .1, 0, -2.6, 3.8, 8, .3, melange(P, PO, .5))
                    with m.a(-s * .1, 0, -2.44): m.encadre(0, 2.2, 1.3, 3.4, 1, .14); m.lancette(0, 2.2, 1.3, 3.4, 6 + s, medaillons=1)
                    for t in (-1, 1): m.boite(t * 1.9 - s * .1, 0, -1.6, .3, 8, 2.0, P)
                    m.boite(-s * .1, 7.0, -1.6, 4.0, .3, 2.2, PO); m.encadre(-s * .1, 9.6, 1.5, 3.6, 1, .14); m.lancette(-s * .1, 9.6, 1.5, 3.6, 3 + s, medaillons=1)
        with m.a(s * XB, 0, ZP[-1], ry=180): m.boite(s * 2.05, 8.1, -.3, 4.2, 7.8, .6, P); m.encadre(s * 1.9, 9.7, 1.4, 3.4, 1, .14); m.lancette(s * 1.9, 9.7, 1.4, 3.4, 2 + s, medaillons=1)
        for z in (ZP[-1] - .35, ZC + .35): m.fut(s * (XT - .15), 0, z, SP, .16)
        for dx, dz, r in ((-.16, 0, .19), (-.06, .34, .13), (.2, .52, .13), (.5, .6, .16), (-.02, -.34, .11)): m.fut(s * (XN + dx), 0, ZC + dz, SP, r)       # piliers de l'arc du chœur
        m.boite(s * (XN + .4), 0, ZC - .02, 1.1, 16, .9, P, bas=False)

    # ------------------------------------------------------------- travée du chœur et abside à trois verrières
    m.voute(0, (ZC + ZA) / 2, XN, (ZC - ZA) / 2, SP, AP, arcs=(True, False))
    for s in (-1, 1):
        with m.a(s * XN, 0, (ZC + ZA) / 2, ry=-s * 90):
            L = (ZC - ZA) / 2; m.boite(0, 0, -.3, 2 * L, 16, .6, P); m.encadre(0, 9.4, 1.6, 4.0, 1, .14); m.boite(0, 8.6, .04, 2 * L, .2, .28, PC); m.boite(0, 9.4, .07, .09, 2.7, .12, PC, bas=False); m.rose(0, 12.65, .32, 2, 6)
            for t in (-1, 1): m.lancette(t * .41, 9.45, .72, 2.85, 5 + t + s, medaillons=1)
    Q = [(XN, ZA), (2.15, -16.0), (-2.15, -16.0), (-XN, ZA)]; clef = (0, AP, ZA - .5)
    A = arc(1, (AP - SP) / XN, 5); H = A[-1][1]; pr = [(u, SP + (AP - SP) * h / H) for u, h in A]
    for i in range(3):
        a, b = Q[i], Q[i + 1]; L = math.dist(a, b); cx, cz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; ux, uz = -(b[1] - a[1]), b[0] - a[0]; dedans = 1 if ux * -cx + uz * (ZA - .5 - cz) > 0 else -1; ry = math.degrees(math.atan2(dedans * ux, dedans * uz))
        with m.a(cx, SOL, cz, ry=ry):
            m.boite(0, 0, -.3, L + .5, 15.6, .6, P)
            n = 5; w = (L - .3) / n                       # arcature basse, éclairée en doré
            m.boite(0, 0, .06, L, .5, .16, PC); m.plat(rect(L - .2, 1.9, .5), .02, "#f3b75a", lum=True); m.mur(-L / 2 + .1, L / 2 - .1, .5, 2.75, [(-L / 2 + .15 + w * (k + .5), w * .72, 2.3, .95) for k in range(n)], .05, .2, P, n=3); m.boite(0, 2.75, .1, L, .18, .34, PC)
            for k in range(n + 1): m.fut(-L / 2 + .15 + w * k, .5, .22, 1.75, .055, n=5, chap=.1, base=False)
            if i == 1:
                l, y0, h = 3.3, 3.3, 9.6; m.encadre(0, y0, l, h, .82, .16); m.plat(ogive(l, h, 7, .82, y0), .015, PC); m.rose(0, 11.35, .76, 2, 10)
                for t in (-1, 1): m.rose(t * .72, 10.25, .33, 3 + t, 6)
                for k in range(4): m.lancette((k - 1.5) * .8, y0 + .08, .68, 6.6, k, 1.0, 3 if k in (1, 2) else 2); m.boite((k - 1.5) * .8 - .4, y0, .09, .1, 6.6, .16, PC, bas=False) if k else None
            else:
                l, y0, h = 1.9, 3.3, 8.9; m.encadre(0, y0, l, h, 1.0, .16); m.plat(ogive(l, h, 6, 1, y0), .015, PC); m.rose(0, 11.05, .36, i, 6); m.boite(0, y0, .09, .1, 6.9, .16, PC, bas=False)
                for t in (-1, 1): m.lancette(t * .47, y0 + .08, .8, 6.9, 2 + i + (t > 0), 1.0, 2)
        # voûtain rayonnant et nervure
        C = lambda s, u: (a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s); pt = lambda s, t, y: (C(s, 0)[0] * (1 - t) + clef[0] * t, y, C(s, 0)[1] * (1 - t) + clef[2] * t)
        for sg in (-1, 1): m.surface([[pt(.5 + .5 * sg * u, 0, y), pt(.5 + .5 * sg, 1 - u, y)] for u, y in pr], VO)
    for x, z in Q: m.tube([(x * u + clef[0] * (1 - u), y - .05, z * u + clef[2] * (1 - u)) for u, y in pr], .12, PC, 5); m.fut(x * .965, SOL, z + .12, SP, .14)
    m.revolution([(0, 0), (.34, .14), (.34, .32)], PC, 8, 0, AP - .34, clef[2])

    # ------------------------------------------------------------- mur d'entrée : portail, tribune et orgue sous une rose
    with m.a(0, 0, ZP[0], ry=180):
        m.mur(-XT, XT, 0, 16, [(0, 2.9, 5.0, .5)], -.6, 0, P); m.boite(0, 0, -1.0, 7, .1, 1.2, "pave")
        for t in (-1, 1): m.boite(t * 1.85, 0, .08, .7, 5.4, .3, PC); m.plat([(t * 1.45, 0), (t * 1.45, 5), (t * 1.3, 5), (t * 1.3, 0)][::-t], -.05, PO)
        m.boite(0, 4.98, .1, 4.4, .42, .4, PC, biseau=.06)
        m.boite(0, 5.5, .75, 8.4, .34, 2.1, "bois", biseau=.05)          # tribune
        for t in (-1, 1): m.extrusion([(t * 3.4, 3.9), (t * 3.4 + .25, 5.5), (t * 3.4 - .25, 5.5)], .1, 1.5, "bois_fonce"); m.fut(t * 3.6, 0, 1.55, 5.5, .13, "bois_fonce", 6)
        for k in range(17): m.boite(-4.0 + k * .5, 5.84, 1.72, .1, .8, .1, "bois_clair", bas=False)
        m.boite(0, 6.6, 1.72, 8.3, .14, .2, "bois_fonce", biseau=.03)
        for t in (-1, 1):                                                # buffet d'orgue : deux corps de part et d'autre de la rose
            m.boite(t * 2.95, 5.84, .45, 1.9, 1.3, .8, "bois", biseau=.05); m.boite(t * 2.95, 7.1, .45, 2.05, .16, .92, "bois_fonce")
            for k in range(7): h = 2.0 + 1.1 * (1 - abs(k - 3) / 3) ** 1.2; X = t * 2.95 + (k - 3) * .26; m.revolution([(.04, 0), (.11, .35), (.11, h)], "#cfd4da" if k % 2 else "#e2dfcf", 7, X, 7.26, .6, bas=False); m.boite(X, 7.62, .72, .1, .12, .02, "noir")
            for k in (-1, 1): m.boite(t * 2.95 + k * 1.0, 7.2, .5, .14, 2.9, .5, "bois_fonce"); m.cone(t * 2.95 + k * 1.0, 10.1, .5, .16, .5, "or", 5)
            m.barre((t * 2.95 - 1.05, 9.7, .5), (t * 2.95, 10.75, .5), .16, .6, "bois_fonce"); m.barre((t * 2.95 + 1.05, 9.7, .5), (t * 2.95, 10.75, .5), .16, .6, "bois_fonce")
        m.rose(0, 10.3, 1.55, 4, 12); m.cadre(cercle(1.95, 20, 0, 10.3), cercle(1.66, 20, 0, 10.3), 0, .2, PC)
        m.boite(0, 5.84, .9, 1.5, .9, .6, "bois"); m.boite(0, 6.74, 1.0, 1.4, .08, .5, "bois_fonce"); m.boite(0, 6.82, 1.12, 1.2, .05, .2, "blanc")     # console
    for t, nom in ((-1, "portail_G"), (1, "portail_D")):
        with m.objet(nom, (t * 1.38, .08, ZP[0] + .25)):
            with m.a(t * .695, .08, ZP[0] + .25):
                m.boite(0, 0, 0, 1.36, 4.85, .14, "#7a4228")
                for k in range(3):
                    for q in (-1, 1): m.boite(q * .31, .2 + k * 1.55, 0, .5, 1.35, .2, "#8f5234", biseau=.03)
                m.boule(-t * .5, 2.0, -.16, .07, "or", 6, 4)

    # ------------------------------------------------------------- mobilier de pierre
    with m.a(0, SOL, -14.7):                                             # autel ancien, arcature et crucifix
        m.boite(0, 0, 0, 3.6, .18, 1.6, PC); m.boite(0, .18, -.1, 3.0, 1.05, .9, P); m.boite(0, 1.2, -.1, 3.3, .16, 1.05, PC, biseau=.04)
        m.plat(rect(2.8, .7, .34), .36, PO); m.mur(-1.45, 1.45, .28, 1.14, [(-1.2 + k * .48, .34, .98, .9) for k in range(6)], .36, .44, PC, n=3)
        m.boite(0, 1.36, -.35, .9, .3, .3, "or", biseau=.03); m.boite(0, 1.6, -.35, .13, 2.0, .12, "bois_fonce"); m.boite(0, 2.85, -.35, 1.25, .13, .12, "bois_fonce")   # la croix, et une silhouette très simple
        m.boule(0, 3.12, -.24, .1, "or", 7, 5); m.tube([(-.52, 2.98, -.26), (-.2, 2.88, -.24), (0, 2.86, -.23), (.2, 2.88, -.24), (.52, 2.98, -.26)], .045, "or", 5); m.loft([[(-.1, 2.92, -.28), (.1, 2.92, -.28), (.1, 2.92, -.18), (-.1, 2.92, -.18)], [(-.08, 2.45, -.28), (.08, 2.45, -.28), (.08, 2.45, -.16), (-.08, 2.45, -.16)], [(-.04, 1.95, -.28), (.04, 1.95, -.28), (.04, 1.95, -.2), (-.04, 1.95, -.2)]], "or")
        for x in (-1.3, -.95, .95, 1.3): m.cylindre(x, 1.36, -.2, .05, .28, "or", 6, r2=.03); m.cylindre(x, 1.62, -.2, .035, .4, "blanc", 6); m.boule(x, 2.07, -.2, .045, "lampe", 5, 4, sy=1.7, lum=True)
    with m.a(-3.55, 0, ZC + .75):                                        # chaire sculptée à gauche : pied, cuve à pans, dossier, abat-son en clocheton
        m.revolution([(.5, 0), (.46, .2), (.26, .34), (.24, 1.2), (.34, 1.4), (.86, 1.95)], PC, 8, lisse=False); m.revolution([(.9, 1.95), (.98, 2.05), (.9, 2.15), (.9, 3.05), (1.02, 3.12), (1.02, 3.26)], P, 8, lisse=False, a0=math.pi / 8)
        for k in range(8):
            a = k * math.pi / 4 + math.pi / 4
            with m.a(math.cos(a) * .84, 2.2, math.sin(a) * .84, ry=90 - math.degrees(a)): d = ogive(.42, .78, 3); m.cadre(grossir(d, .06), d, 0, .06, PC); m.plat(d, .01, PO)
        m.boite(-.75, 3.2, 0, .14, 2.0, 1.1, "bois_fonce")
        m.revolution([(.2, 0), (1.05, .12), (1.1, .4), (.95, .5)], PC, 8, 0, 5.1, 0, lisse=False, a0=math.pi / 8)
        for k in range(8): a = k * math.pi / 4; m.cone(math.cos(a) * .92, 5.5, math.sin(a) * .92, .13, .75, PC, 4, lisse=False)
        m.revolution([(.6, 0), (.6, .9), (.68, 1.0), (.4, 1.15), (.4, 1.9), (.48, 2.0), (.24, 2.2), (.03, 3.9)], P, 8, 0, 5.55, 0, lisse=False, a0=math.pi / 8)
        for k in range(8): a = k * math.pi / 4 + math.pi / 8; m.cone(math.cos(a) * .5, 6.5, math.sin(a) * .5, .09, .7, PC, 4, lisse=False)
        for k in range(8): m.boite(-1.0, 0, 2.3 - k * .22, .8, .26 * (k + 1), .24, P)
    with m.a(3.7, 0, ZC + .85, ry=-28):                                  # Vierge à l'Enfant sur sa colonne, bougies à ses pieds
        m.revolution([(.46, 0), (.44, .16), (.26, .3), (.24, 1.15), (.44, 1.4), (.44, 1.52)], PC, 8, lisse=False); ST, SB_ = "#efe3cb", "#a9bedb"
        m.revolution([(.3, 0), (.29, .15), (.22, .7), (.2, .95), (.21, 1.15), (.1, 1.3)], ST, 10, 0, 1.52, 0); m.boule(0, 2.96, .02, .13, ST, 8, 6, sy=1.15)
        m.revolution([(.35, .05), (.28, .7), (.25, 1.1), (.2, 1.32), (.17, 1.45), (.13, 1.62), (0, 1.66)], SB_, 10, 0, 1.5, -.07); m.loft([[(-.16, 2.62, .1), (.16, 2.62, .1), (.18, 1.7, .22), (-.1, 1.7, .22)], [(-.16, 2.62, .16), (.16, 2.62, .16), (.18, 1.7, .28), (-.1, 1.7, .28)]], ST)
        m.boule(.2, 2.56, .2, .11, ST, 7, 5, sy=1.4); m.boule(.2, 2.78, .22, .085, ST, 7, 5); m.tube([(-.2, 2.6, .05), (-.2, 2.4, .2), (.12, 2.42, .3)], .055, ST, 5); m.cadre(cercle(.24, 14, 0, 2.99), cercle(.2, 14, 0, 2.99), -.12, -.09, "or", dos=True)
        m.boite(0, .5, .62, 1.7, .06, .5, "noir"); m.boite(0, 0, .62, .1, .5, .1, "noir")
        for i in range(8):
            for j in range(2): x, z, h = -.72 + i * .205, .52 + j * .22, .1 + .06 * ((i * 3 + j) % 3); m.cylindre(x, .56, z, .045, h, ("blanc", "#e0453a", "#f6e8c9")[(i + j) % 3], 5); m.boule(x, .6 + h, z, .035, "lampe", 4, 3, sy=1.8, lum=True)
    with m.a(-2.35, SOL, -9.6, ry=18):                                   # ambon : le pupitre penche vers le lecteur, côté autel
        m.revolution([(.3, 0), (.26, .08), (.09, .18), (.08, .82)], "bois", 8); q = lambda x, z, a, b: [(-x, a, z[0]), (x, a, z[0]), (x, b, z[1]), (-x, b, z[1])]
        m.loft([q(.32, (.24, -.18), 1.02, .8), q(.32, (.24, -.18), 1.08, .86)], "bois_clair"); m.loft([q(.23, (.18, -.12), 1.06, .9), q(.23, (.18, -.12), 1.1, .94)], "blanc"); m.boite(0, .5, .13, .3, .3, .03, "or", biseau=.01)
    # lustres : couronnes de lumière suspendues dans la nef
    for z in (7.2, 0.0):
        m.tube([(.95 * math.cos(k * math.pi / 8), 6.6, z + .95 * math.sin(k * math.pi / 8)) for k in range(16)], .05, "or", 5, ferme=True); m.cylindre(0, 7.8, z, .025, 6.6, "noir", 4)
        for k in range(8): a = k * math.pi / 4; X, Z = .95 * math.cos(a), z + .95 * math.sin(a); m.barre((X, 6.62, Z), (0, 7.85, z), .025, .025, "or"); m.cylindre(X, 6.64, Z, .04, .24, "blanc", 5); m.boule(X, 6.95, Z, .05, "lampe", 5, 4, sy=1.7, lum=True)
    m.finir(DOSSIER, budget=60000, categorie="eglise", vues=((0, 0),))
    return m


# ================================================================= chaise, bouquet de bout de rang, décor du mariage
def chaise():
    m = Modele("eglise_chaise", ombre=.5, force_ombre=.45, graine=3); b, f = "#8a5732", "#6b4126"       # le dossier est vers +z : on s'assied tourné vers l'autel
    for x in (-.2, .2): m.boite(x, 0, -.18, .045, .45, .045, f, bas=False); m.barre((x, 0, .2), (x * 1.02, .98, .27), .045, .045, f)
    m.boite(0, .43, 0, .46, .05, .43, "#d9b36c"); m.boite(0, .41, -.2, .46, .06, .04, b); m.boite(0, .2, -.18, .4, .035, .03, b)
    for y, z in ((.62, .245), (.78, .257), (.92, .268)): m.boite(0, y, z, .42, .085, .025, b)
    m.finir(DOSSIER, budget=160, categorie="eglise", rendu=False)


def bouquet():
    m = Modele("eglise_bouquet", ombre=.6, force_ombre=.4, graine=9); rnd = m.rnd                       # accroché à une chaise de l'allée : pivot au nœud, fleurs vers +x
    for k in range(9): a = k * 2.4; r = .06 + .1 * math.sqrt(k / 9); m.boule(.1 + .06 * rnd.random(), .02 + r * math.sin(a), r * math.cos(a) * 1.1, .07 + .025 * rnd.random(), ("#fffaf0", "#f8ead0", "#fffdf7", "#f7dfd2")[k % 4], 7, 4)
    for k in range(9):                                                   # eucalyptus
        a = k * 2 * math.pi / 9 + .2; m.loft([[(.05, .16 * math.sin(a) , .17 * math.cos(a)), (.09, .16 * math.sin(a) + .03, .17 * math.cos(a) + .03), (.05, .15 * math.sin(a) - .03, .16 * math.cos(a) - .03)], [(.1, .3 * math.sin(a), .3 * math.cos(a))] * 3], ("#8fb39a", "#7da48c", "#a5c3ac")[k % 3])
    for s in (-1, 1): m.loft([[(.06, -.08, s * .02), (.075, -.08, s * .02), (.075, -.08, s * .1), (.06, -.08, s * .1)], [(.1, -.34, s * .06), (.115, -.34, s * .06), (.115, -.34, s * .14), (.1, -.34, s * .14)], [(.07, -.62, s * .1), (.085, -.62, s * .1), (.085, -.6, s * .18), (.07, -.6, s * .18)]], "#fffdf6")
    m.finir(DOSSIER, budget=700, categorie="eglise", rendu=False)


def fete():
    m = Modele("eglise_fete", ombre=1.2, force_ombre=.42, graine=21); BLA, CR, EU = "#fffdf6", "#f8ecd4", ("#8fb39a", "#7da48c", "#a5c3ac"); FL = ("#fffaf0", "#f8ead0", "#fffdf7", "#f7dfd2", "#fffaf0")
    def gerbe(x, y, z, r, n, tombe=.0):
        for k in range(n): a = k * 2.39996; u = math.sqrt((k + .5) / n); m.boule(x + r * u * math.cos(a), y + r * .75 * math.sqrt(max(0, 1 - u * u)) - tombe * u, z + r * u * math.sin(a), r * m.rnd.uniform(.2, .3), FL[k % 5], 6, 4)
        for k in range(n // 2 + 3): a = k * 2.1; L = r * m.rnd.uniform(1.15, 1.5); X, Z = math.cos(a), math.sin(a); m.loft([[(x + X * r * .5, y - .02, z + Z * r * .5), (x + X * r * .9 - Z * .06, y + .06, z + Z * r * .9 + X * .06), (x + X * r * .9 + Z * .06, y + .05, z + Z * r * .9 - X * .06)], [(x + X * L, y - .08 - tombe, z + Z * L)] * 3], EU[k % 3])
    # tapis clair, liseré doré, jusqu'à l'autel
    m.boite(0, .034, 2.2, 1.7, .025, 20.2, "#f3ead6"); [m.boite(s * .8, .054, 2.2, .06, .012, 20.2, "or") for s in (-1, 1)]
    for y, z, p in ((.17, -8.1, .42), (.34, -9.0, 1.42)): m.boite(0, y + .005, z, 1.7, .025, p, "#f3ead6")
    # autel avancé et sa nappe brodée
    with m.a(0, .34, -10.7):
        m.boite(0, 0, 0, 2.3, .95, .8, "#d8c7a4"); m.boite(0, .95, 0, 2.7, .07, 1.0, BLA); m.boite(0, .42, .49, 2.7, .56, .03, BLA); m.boite(0, .42, -.49, 2.7, .56, .03, BLA)
        for s in (-1, 1): m.boite(s * 1.34, .3, 0, .03, .68, 1.0, BLA)
        for k in range(14): m.extrusion([(-1.35 + k * .193, .43), (-1.35 + (k + 1) * .193, .43), (-1.35 + (k + .5) * .193, .3)], .475, .505, CR)
        m.boite(0, .62, .51, .06, .26, .012, "or"); m.boite(0, .74, .51, .19, .06, .012, "or")
        for x in (-1.08, 1.08): m.cylindre(x, 1.02, .1, .07, .06, "or", 8); m.cylindre(x, 1.08, .1, .035, .34, BLA, 7); m.boule(x, 1.48, .1, .04, "lampe", 5, 4, sy=1.8, lum=True)
        gerbe(-.72, 1.06, .2, .2, 11); m.revolution([(.09, 0), (.03, .08), (.03, .16), (.1, .24), (.11, .34)], "or", 9, .45, 1.02, .05, haut=False); m.boite(.0, 1.02, .1, .42, .05, .3, "#f6efe0"); m.boite(.0, 1.06, .1, .4, .02, .28, BLA)
    # cierge pascal sur son grand chandelier, fleuri au pied
    with m.a(2.45, .34, -9.75):
        m.revolution([(.26, 0), (.22, .08), (.06, .2), (.05, .8), (.12, .92), (.12, 1.0)], "or", 9); m.cylindre(0, 1.0, 0, .065, 1.15, "#fff6e0", 10); m.boule(0, 2.24, 0, .055, "lampe", 6, 5, sy=2.0, lum=True); m.boite(0, 1.62, .068, .022, .26, .012, RO); m.boite(0, 1.76, .068, .11, .022, .012, RO); gerbe(0, .1, .1, .32, 13)
    # deux fauteuils et deux prie-Dieu devant l'autel (les mariés regardent vers -z)
    for s in (-1, 1):
        with m.a(s * .62, 0, -5.55):
            for x in (-.27, .27):
                for z in (-.24, .26): m.boite(x, .0, z, .06, .42, .06, "or", bas=False)
                m.boite(x, .62, .0, .07, .06, .5, "or"); m.boite(x, .42, -.2, .05, .22, .05, "or")
            m.boite(0, .36, 0, .6, .12, .56, BLA, biseau=.04); m.boite(0, .46, 0, .52, .08, .48, CR, biseau=.04); m.extrusion([(-.28, .48), (.28, .48), (.28, 1.12), (.0, 1.3), (-.28, 1.12)], .24, .32, BLA, biseau=.02); m.boule(0, 1.33, .28, .05, "or", 6, 4)
        with m.a(s * .62, .0, -6.55):
            m.boite(0, 0, .16, .58, .14, .42, "bois"); m.boite(0, .14, .16, .54, .09, .38, CR, biseau=.03)
            for x in (-.26, .26): m.boite(x, 0, -.16, .06, .8, .2, "bois", bas=False)
            m.boite(0, .78, -.16, .64, .06, .3, "bois_fonce"); m.boite(0, .84, -.16, .56, .07, .24, CR, biseau=.03); gerbe(s * .0, .5, -.02, .13, 7)
    # petite table : registre, plume, coussin des alliances
    with m.a(-3.0, .34, -10.9, ry=30):
        m.boite(0, .72, 0, 1.1, .05, .66, BLA); m.boite(0, .02, 0, 1.04, .72, .6, CR); [m.boite(x, .772, 0, .3, .03, .4, BLA) for x in (-.06, .25)]; m.boite(.095, .77, 0, .64, .02, .44, "#7a2430"); m.barre((.3, .81, .1), (.46, 1.0, -.02), .02, .02, "#e9eef4")
    with m.a(1.75, .34, -10.55):                                         # guéridon et coussin, deux anneaux d'or
        m.revolution([(.24, 0), (.05, .12), (.05, .8), (.3, .86), (.3, .9)], "or", 10); m.boite(0, .9, 0, .36, .1, .36, BLA, biseau=.05)
        for t in (-1, 1): m.tube([(t * .055 + .05 * math.cos(q * math.pi / 5), 1.012, .05 * math.sin(q * math.pi / 5)) for q in range(10)], .012, "#ffd35c", 4, ferme=True)
        m.barre((-.12, 1.005, .1), (.12, 1.005, .1), .03, .012, "#f7dfd2")
    # grands bouquets du chœur, sur des colonnes, et guirlandes d'eucalyptus de la chaire à la Vierge
    for s in (-1, 1):
        with m.a(s * 1.95 if s < 0 else 3.3, .34, -12.6): m.revolution([(.3, 0), (.26, .1), (.18, .2), (.17, .85), (.27, .98), (.27, 1.05)], PC, 9); gerbe(0, 1.12, 0, .5, 26, .12)
        with m.a(s * 1.45, 0, -7.35): m.revolution([(.2, 0), (.16, .5), (.2, .55)], BLA, 9); gerbe(0, .6, 0, .3, 14, .06)
        with m.a(s * 2.0, 0, 11.7): m.revolution([(.22, 0), (.17, .6), (.22, .66)], BLA, 9); gerbe(0, .72, 0, .34, 15, .08)
        for k in range(12): m.cylindre(s * (1.6 + .16 * (k % 4)), .34 if k > 5 else .17, -8.12 if k <= 5 else -8.5 - .1 * (k % 3), .04, .1 + .04 * (k % 3), BLA, 6); m.boule(s * (1.6 + .16 * (k % 4)), (.34 if k > 5 else .17) + .14 + .04 * (k % 3), -8.12 if k <= 5 else -8.5 - .1 * (k % 3), .028, "lampe", 4, 3, sy=1.8, lum=True)
    # voile tendu et fleurs à la tribune
    for k in range(6): a, b = -3.9 + k * 1.3, -2.6 + k * 1.3; m.tube([(a + (b - a) * u, 6.45 - .5 * math.sin(math.pi * u), 10.75) for u in (0, .2, .4, .6, .8, 1)], [.05, .11, .14, .14, .11, .05], BLA, 6); gerbe(a, 6.4, 10.72, .17, 7)
    gerbe(3.9, 6.4, 10.72, .17, 7)
    m.finir(DOSSIER, budget=16000, categorie="eglise", rendu=False)


for nom, f_ in (("eglise_interieur", interieur), ("eglise_chaise", chaise), ("eglise_bouquet", bouquet), ("eglise_fete", fete)):
    if demande(nom): f_()
