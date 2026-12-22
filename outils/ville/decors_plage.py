# La plage : cabines, parasols, bateaux, manège, kiosque, glaces, pétanque, volley…
#   blender -b --python outils/ville/decors_plage.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_archi import *
from decors_commerces import parasol_rond, store


def cabine(id, c, porte_c, motif):
    def f():
        m = Modele(id, "plage", 800); l, p, h = 1.9, 1.8, 2.15
        for a in (-1, 1):
            for b in (-1, 1): m.boite(a * .78, 0, b * .72, .16, .24, .16, "#8d7a64", b=0, sans="bh", nom="pied")
        m.boite(0, .2, .12, l + .1, .12, p + .34, BOISCLAIR, b=.03, nom="plancher")
        m.boite(0, .3, 0, l, h, p, BLANC, b=0, sans="bh", nom="mur"); m.prisme([(-l / 2, h + .3), (l / 2, h + .3), (0, h + 1.05)], -p / 2, p / 2, BLANC, nom="pignon")
        n = 9; q = l / n
        for i in range(0, n, 2):       # planches verticales de couleur, coupées par la pente du toit
            a, b = -l / 2 + q * i, -l / 2 + q * (i + 1); hh = lambda x: h + .3 + .75 * (1 - abs(x) / (l / 2))
            for zz, ve in ((p / 2 + .012, 1), (-p / 2 - .012, -1)): m.plaque([(a, .32, zz), (b, .32, zz), (b, hh(b), zz), ((a + b) / 2, hh((a + b) / 2), zz), (a, hh(a), zz)], c, vers=(0, 0, ve), nom="planche")
            for s in (-1, 1):
                z0 = -p / 2 + p / n * i; m.plaque([(s * (l / 2 + .012), .32, z0), (s * (l / 2 + .012), .32, z0 + p / n), (s * (l / 2 + .012), h + .3, z0 + p / n), (s * (l / 2 + .012), h + .3, z0)], c, vers=(s, 0, 0), nom="planche")
        with m.place(0, 0, p / 2 + .012):
            m.boite(0, .32, .04, 1.0, 1.9, .08, BLANC, b=0, sans="rb", nom="cadre"); m.boite(0, .34, .06, .82, 1.78, .08, porte_c, b=0, sans="rb", nom="porte")
            for y in (.55, 1.72): m.boite(0, y, .105, .7, .09, .03, teinte(porte_c, .3), b=0, sans="r", nom="traverse")
            m.barre((-.3, .66, .105), (.3, 1.7, .105), .03, .08, teinte(porte_c, .3), haut=(-1, .5, 0), nom="traverse"); m.boule(.32, 1.2, .13, .045, OR, 5, 4)
            with m.place(0, 2.62, .01):
                if motif == "coeur": m.prisme([(0, -.17), (.17, .02), (.16, .13), (.08, .17), (0, .1), (-.08, .17), (-.16, .13), (-.17, .02)], 0, .05, porte_c, nom="motif")
                elif motif == "etoile": m.prisme([(math.sin(math.pi * k / 5) * (.19 if k % 2 == 0 else .085), math.cos(math.pi * k / 5) * (.19 if k % 2 == 0 else .085)) for k in range(10)], 0, .05, porte_c, nom="motif")
                elif motif == "poisson": m.prisme([(-.2, 0), (-.08, .1), (.06, .07), (.12, .01), (.21, .1), (.21, -.1), (.12, -.01), (.06, -.07), (-.08, -.1)], 0, .05, porte_c, nom="motif")
                elif motif == "ancre": m.boite(0, -.15, .025, .045, .28, .05, porte_c, b=0, sans="r", nom="motif"); m.boite(0, .05, .027, .2, .045, .05, porte_c, b=0, sans="r", nom="motif"); m.prisme([(-.17, -.03), (-.13, -.02), (-.08, -.1), (.08, -.1), (.13, -.02), (.17, -.03), (.1, -.17), (-.1, -.17)], 0, .045, porte_c, nom="motif")
                else:
                    with m.place(rx=90): m.cyl(0, 0, 0, .15, .05, 10, porte_c); m.cyl(0, .05, 0, .09, .01, 10, VITRE, mat="lumiere")
        couvre(m, deux_pans(p, l, .75, .18, .16), 0, h + .3, 0, c, ry=90, rangs=4, rive=BLANC, ep=.09, l_rive=.07, h_rive=.17, tuile=.045, l_faite=.1)
        m.boule(0, h + 1.33, p / 2 + .12, .09, porte_c, 6, 4); m.boite(0, 0, p / 2 + .42, .9, .14, .3, BOISCLAIR, b=0, sans="b", nom="marche")
        return m
    return f


def parasol(id, c1, c2):
    def f():
        m = Modele(id, "plage", 800); m.cyl(0, 0, 0, .3, .12, 8, SABLE, r2=.12)
        with m.place(0, 0, 0, rz=7): parasol_rond(m, 0, .02, 0, 1.35, 2.35, c1, c2, n=12)
        return m
    return f


def transat(id, c1, c2):
    def f():
        m = Modele(id, "plage", 800); b = BOISCLAIR
        for s in (-1, 1):
            x = s * .33; m.barre((x, .03, .72), (x, 1.05, -.62), .05, .07, b); m.barre((x * .86, .03, -.55), (x * .86, .62, .55), .05, .07, b); m.barre((x * .86, .5, -.42), (x * .86, .06, -.18), .035, .05, b)
        for (y, z) in ((1.03, -.6), (.6, .53), (.06, .68), (.06, -.53)): m.barre((-.37, y, z), (.37, y, z), .055, .055, b)
        P = [(1.06, -.6), (.78, -.42), (.52, -.2), (.37, .02), (.35, .22), (.43, .4), (.62, .54)]; n = 6
        for i in range(len(P) - 1):
            (ya, za), (yb, zb) = P[i], P[i + 1]
            for k in range(n):
                a, d = -.27 + .54 * k / n, -.27 + .54 * (k + 1) / n; m.plaque([(a, ya, za), (d, ya, za), (d, yb, zb), (a, yb, zb)], c1 if k % 2 == 0 else c2, deux=True, nom="toile")
        m.boite(0, .88, -.44, .42, .14, .12, c1, b=.04, nom="coussin")
        return m
    return f


def serviette(id, c1, c2, c3):
    def f():
        m = Modele(id, "plage", 800); n = 9; L = 1.9
        def y(t): return .035 + .02 * math.sin(t * 9)
        for i in range(n):
            a, b = i / n, (i + 1) / n; c = [c1, c1, c2, c3, c2, c3, c2, c1, c1][i]
            v = [(-.5, y(a), -L / 2 + L * a), (.5, y(a), -L / 2 + L * a), (.5, y(b), -L / 2 + L * b), (-.5, y(b), -L / 2 + L * b)]
            m.plaque(v, c, vers=(0, 1, 0), nom="tissu")
            for s in (-.5, .5): m.plaque([(s, 0, v[0][2]), (s, 0, v[2][2]), (s, y(b), v[2][2]), (s, y(a), v[0][2])], teinte(c, -.15), vers=(s, 0, 0), nom="tissu")
        for s in (-1, 1):
            m.plaque([(-.5, 0, s * L / 2), (.5, 0, s * L / 2), (.5, y(.5 + s / 2), s * L / 2), (-.5, y(.5 + s / 2), s * L / 2)], c1, vers=(0, 0, s), nom="tissu")
            for k in range(8): m.plaque([(-.48 + .125 * k, .012, s * L / 2), (-.4 + .125 * k, .012, s * L / 2), (-.42 + .125 * k, .012, s * (L / 2 + .1))], BLANC, vers=(0, 1, 0), nom="frange")
        # tongs, lunettes et livre posé
        for q, a in ((.68, 8), (.86, -6)):
            with m.place(q, 0, .35, ry=a, e=(1, 1, 1)):
                with m.place(rx=-90): m.prisme([(-.05, -.14), (.05, -.14), (.065, .06), (.04, .15), (-.04, .15), (-.065, .06)], 0, .045, c1, nom="tong")
                for s in (-1, 1): m.barre((0, .05, -.09), (s * .05, .055, .04), .02, .025, c2)
        with m.place(.22, .055, -.55, ry=20): m.boite(0, 0, 0, .3, .05, .22, "#f2b13c", b=0, nom="livre"); m.boite(.01, .012, 0, .3, .028, .2, BLANC, b=0, nom="livre")
        return m
    return f


def chateau():
    m = Modele("chateau_sable", "plage", 800); s2 = "#dcc084"; k = SABLE
    m.revolution(0, 0, 0, [(1.35, 0), (1.15, .16), (.95, .2)], 14, "#e3cc92", lisse=60, nom="motte"); m.cyl(0, .19, 0, .96, .01, 14, "#cfb478")
    m.boite(0, .18, 0, 1.15, .42, 1.15, k, b=0, sans="b", nom="rempart")
    for a in range(4):
        with m.place(0, 0, 0, ry=90 * a):
            for i in range(3): m.boite(-.25 + .25 * i, .58, .51, .12, .11, .12, k, b=0, sans="b", nom="creneau")
            with m.place(.57, .18, .57):
                m.cyl(0, 0, 0, .23, .62, 8, k, r2=.19, haut=False); m.cyl(0, .6, 0, .24, .06, 8, s2, bas=True, haut=False); m.cyl(0, .66, 0, .24, .38, 8, [k, s2][a % 2], r2=0)
    with m.place(0, .18, 0): m.prisme(contour(.3, .32, .14, 4), .5, .6, "#8c6f3e", nom="porte")
    m.cyl(0, .55, 0, .34, .62, 10, s2, r2=.28); m.cyl(0, 1.15, 0, .35, .07, 10, k, bas=True)
    for i in range(6):
        a = i * math.pi / 3; m.boite(.27 * math.sin(a), 1.2, .27 * math.cos(a), .11, .11, .11, k, b=0, sans="b", nom="creneau")
    m.cyl(0, 1.2, 0, .02, .55, 4, BOISCLAIR); m.plaque([(.02, 1.74, 0), (.02, 1.5, 0), (.38, 1.62, .04)], ROUGE, deux=True)
    for a, r, c in ((.5, 1.12, ROSE), (1.9, 1.15, BLANC), (3.4, 1.1, ORANGE), (4.6, 1.16, BLANC)): m.boule(r * math.sin(a), .17, r * math.cos(a), .08, c, 6, 3, e=(1, .6, 1), nom="coquillage")
    # seau et pelle
    with m.place(1.35, 0, .75, rz=-6): m.cyl(0, 0, 0, .16, .34, 9, BLEU, r2=.22, haut=False); m.cyl(0, .3, 0, .2, .01, 9, k); m.tore(0, .34, 0, .22, .025, 9, 3, JAUNE)
    m.barre((-1.25, .02, .9), (-1.0, .62, .8), .05, .05, ROUGE); m.boite(-1.27, 0, .91, .2, .2, .05, ROUGE, b=0, sans="b"); m.boite(-.99, .6, .795, .17, .05, .05, ROUGE, b=0)
    return m


def coque(m, sections, bandes, interieur, ep=.06, c_bord=None):
    """Coque ouverte. sections : [(z, demi-largeur, hauteur du bord, y du fond, demi-largeur du fond)] de l'arrière vers l'avant.
    bandes : couleurs du bord vers la quille (2)."""
    ex, inn = [], []
    for z, w, h, f, wf in sections:
        ex.append([(-w, h, z), (-(w * .55 + wf * .45) - .02, f + (h - f) * .42, z), (-wf, f, z), (wf, f, z), ((w * .55 + wf * .45) + .02, f + (h - f) * .42, z), (w, h, z)])
        a, g = max(.004, w - ep), max(.002, wf - ep); inn.append([(-a, h, z), (-g, f + ep, z), (g, f + ep, z), (a, h, z)])
    def bande(A, c, inverse=False):
        v = [p for r in A for p in r]; k = len(A[0]); fc, cs = [], []
        for i in range(len(A) - 1):
            for j in range(k - 1):
                q = [i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j]; fc.append(q[::-1] if inverse else q); cs.append(c[j])
        m.ajoute(v, fc, cs, oriente=False, lisse=40, nom="coque")
    bande(ex, [bandes[0], bandes[1], bandes[1], bandes[1], bandes[0]]); bande(inn, [interieur] * 3, True)
    cb = c_bord or teinte(bandes[0], .25)
    for s in (0, -1):
        for i in range(len(ex) - 1): m.barre(Vector(ex[i][s]) + Vector((0, .01, 0)), Vector(ex[i + 1][s]) + Vector((0, .01, 0)), ep * 1.5, .06, cb, nom="liston")
    m.plaque(ex[0], bandes[0], vers=(0, 0, -1), nom="tableau"); z = sections[0][0]
    m.plaque([(p[0], p[1], z + ep) for p in inn[0]], interieur, vers=(0, 0, 1), nom="tableau"); m.barre(Vector(ex[0][0]) + Vector((0, .01, 0)), Vector(ex[0][-1]) + Vector((0, .01, 0)), .09, .06, cb, nom="liston")


def barque():
    m = Modele("barque", "plage", 800)
    coque(m, [(-2.1, .62, .78, .12, .4), (-1.0, .86, .74, .04, .5), (.3, .9, .78, .03, .5), (1.4, .62, .92, .08, .28), (2.35, .04, 1.18, .3, .02)], ["#2f78a8", "#f3f1ec"], BOISCLAIR, c_bord="#e2674a")
    for z, w in ((-1.35, .72), (-.1, .84), (1.05, .66)): m.boite(0, .5, z, 2 * w - .04, .06, .32, "#a46f40", b=0, nom="banc")
    for s in (-1, 1): m.barre((s * .28, .66, -1.7), (s * .34, .74, 1.0), .05, .05, "#d9a566"); m.boite(s * .35, .7, 1.25, .16, .05, .55, "#d9a566", b=0)
    m.touffe(0, .3, -.7, .34, "#4c8f7c", e=(1.3, .55, .9), bosse=.2); [m.boule(q, .42, -.55 + abs(q), .09, ORANGE, 6, 4) for q in (-.3, .05, .33)]
    m.boite(.1, .12, .5, .6, .3, .4, "#c9a06c", b=0, sans="b", nom="casier"); m.tore(-.86, .52, -.2, .19, .06, 9, 4, [BLANC, ROUGE, BLANC], axe="x")
    return m


def optimist():
    m = Modele("optimist", "plage", 800)
    coque(m, [(-1.1, .5, .46, .06, .38), (-.2, .57, .44, .02, .44), (.6, .5, .5, .05, .36), (1.1, .32, .56, .2, .24)], [BLANC, "#e2674a"], "#e9eef0", c_bord=BLEU)
    m.plaque([(-.32, .56, 1.1), (.32, .56, 1.1), (.24, .2, 1.1), (-.24, .2, 1.1)], BLANC, vers=(0, 0, 1)); m.boite(0, .3, .1, 1.0, .06, .22, BOISCLAIR, b=0, nom="banc")
    m.cyl(0, .1, .72, .035, 2.55, 6, BOISCLAIR); m.barre((0, .78, .7), (.1, .72, -1.25), .045, .05, BOISCLAIR); m.barre((0, 1.1, .7), (.1, 3.05, -.75), .035, .04, BOISCLAIR)
    A, B, C, D = Vector((0, .85, .68)), Vector((.16, .82, -1.2)), Vector((.16, 3.05, -.78)), Vector((0, 2.6, .68)); n = 6; g = []
    for i in range(n + 1):
        r = []
        for j in range(4):
            u, v = i / n, j / 3; p = A.lerp(B, u).lerp(D.lerp(C, u), v); p.x += .3 * math.sin(math.pi * u) * (.5 + .5 * math.sin(math.pi * v)); r.append(p)
        g.append(r)
    for i in range(n):
        for j in range(3): m.plaque([g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]], [BLANC, BLANC, "#f4c542"][j] if i < n else BLANC, deux=True, nom="voile")
    p = g[2][1].lerp(g[3][2], .5)
    for s in (-1, 1):
        with m.place(p.x + s * .03, p.y + .12, p.z, ry=90 * s): m.prisme([(math.sin(math.pi * k / 5) * (.26 if k % 2 == 0 else .11), math.cos(math.pi * k / 5) * (.26 if k % 2 == 0 else .11)) for k in range(10)], -.02, .03, BLEU, sans="r")
    m.barre((0, .5, -1.05), (0, .56, -.45), .04, .04, BOISCLAIR); m.boite(0, .02, -1.16, .05, .5, .22, BOISCLAIR, b=0)
    return m


def planche():
    m = Modele("planche_voile", "plage", 800)
    P = [(-1.25, .2), (-1.15, .3), (-.3, .36), (.6, .33), (1.15, .17), (1.4, .0)]
    with m.place(0, .1, 0, rx=90): m.prisme([(x, -z) for z, x in P] + [(-x, -z) for z, x in P[::-1][1:]], -.13, 0, "#f3f1ec", b=0, nom="planche")
    with m.place(0, .235, 0, rx=-90): m.prisme([(x * .75, -z) for z, x in P[:4]] + [(-x * .75, -z) for z, x in P[:4][::-1]], -.01, .004, "#e2674a", nom="planche")
    with m.place(0, .235, 0, rx=-90): m.prisme([(.23, -.78), (.12, -1.12), (-.12, -1.12), (-.23, -.78)], -.01, .005, BLEU, nom="planche")
    m.cyl(0, .22, .25, .06, .1, 6, NOIR)
    A, H, B = Vector((0, .3, .25)), Vector((.05, 4.0, -.15)), Vector((.55, 1.2, -1.75))
    m.tube([A, A.lerp(H, .5) + Vector((0, 0, .12)), H], .03, 5, NOIR, r2=.015)
    cs = ["#e8505b", "#f6c445", "#2f9fb0", "#f3f1ec", "#e8505b", "#2f9fb0"]; n = 6
    for i in range(n):
        a, b = i / n, (i + 1) / n
        def mat(t): return A.lerp(H, t) + Vector((0, 0, .24 * math.sin(math.pi * t)))
        def chute(t): return (A.lerp(B, t / .28) if t < .28 else B.lerp(H, (t - .28) / .72)) + Vector((0, 0, -.18 * math.sin(math.pi * max(0, t - .28) / .72)))
        def ventre(t): return mat(t).lerp(chute(t), .45) + Vector((.22 * math.sin(math.pi * min(1, t * 1.1)), 0, 0))
        for p, q in ((mat, ventre), (ventre, chute)): m.plaque([p(a), q(a), q(b), p(b)], cs[i], deux=True, nom="voile")
    for s in (0, .34): m.tube([(-.02 + s * .1, 1.3, .3), (.3 * (1 if s else -1) + .18, 1.27, -.7), (.52, 1.22, -1.75)], .022, 4, NOIR)
    return m


def bouee():
    m = Modele("bouee", "plage", 800)
    m.revolution(0, 0, 0, [(.3, 0), (.85, .12), (.95, .3), (.85, .5), (.62, .6)], 14, [ROUGE, ROUGE, BLANC, ROUGE], lisse=70); m.revolution(0, .58, 0, [(.62, 0), (.4, .85), (.36, .87), (.24, 1.5)], 12, [ROUGE, BLANC, BLANC], lisse=50); m.cyl(0, 2.08, 0, .32, .08, 12, METAL, bas=True)
    m.cyl(0, 2.16, 0, .17, .32, 8, LAMPE, mat="lumiere"); m.cyl(0, 2.48, 0, .24, .16, 10, ROUGE, r2=.05, bas=True); m.boule(0, 2.68, 0, .06, OR, 6, 4)
    for i in range(4):
        a = i * math.pi / 2 + .4; m.barre((.26 * math.sin(a), 2.16, .26 * math.cos(a)), (.2 * math.sin(a), 2.5, .2 * math.cos(a)), .03, .03, METAL)
        m.tore(.93 * math.sin(a), .42, .93 * math.cos(a), .1, .03, 6, 4, METAL, axe="z")
    return m


def bouee_sauvetage():
    m = Modele("bouee_sauvetage", "plage", 800); m.boite(0, 0, 0, .14, 1.9, .14, BLANC, b=.03, sans="b"); m.boite(0, .95, .06, .95, 1.0, .06, BLEU, b=.02, nom="panneau"); m.boite(0, 1.95, .06, 1.1, .1, .34, BLANC, b=.03)
    m.tore(0, 1.45, .16, .31, .095, 16, 6, [ROUGE, ROUGE, BLANC, BLANC], axe="z"); m.tube([(.28, 1.2, .2), (.33, .9, .22), (.1, .75, .22), (-.2, .88, .22), (-.3, 1.2, .2)], .02, 4, "#e9d9a8"); return m


def phare():
    m = Modele("phare", "plage", 5000)
    m.cyl(0, 0, 0, 1.9, .5, 12, "#b9ab90", r2=1.8, lisse=0, nom="socle"); m.cyl(0, .5, 0, 1.55, .25, 16, BLANC, r2=1.45)
    pr = [(1.32, 0)] + [(1.32 - .47 * (i / 5) ** .85, 1.0 * i) for i in range(1, 6)]; m.revolution(0, .7, 0, pr, 16, [ROUGE, BLANC, ROUGE, BLANC, ROUGE], lisse=50)
    m.revolution(0, 5.7, 0, [(.85, 0), (1.2, .3), (1.2, .42), (0, .42)], 16, [BLANC, BLANC, "#c9c4b8"], lisse=40)
    for i in range(12):
        a = 2 * math.pi * i / 12; b = 2 * math.pi * (i + 1) / 12; q = lambda t, y: (1.12 * math.sin(t), y, 1.12 * math.cos(t)); m.barre(q(a, 6.1), q(a, 6.75), .045, .045, METAL)
        for y in (6.42, 6.75): m.barre(q(a, y), q(b, y), .04, .05, METAL)
    m.cyl(0, 6.1, 0, .66, .3, 12, BLANC, haut=False); m.cyl(0, 6.4, 0, .6, .9, 12, LAMPE, haut=False, mat="lumiere")
    for i in range(6): a = 2 * math.pi * i / 6; m.barre((.62 * math.sin(a), 6.35, .62 * math.cos(a)), (.62 * math.sin(a), 7.32, .62 * math.cos(a)), .06, .06, ROUGE)
    m.revolution(0, 7.28, 0, [(0, 0), (.82, 0), (.8, .1), (.45, .5), (.12, .72), (0, .74)], 14, ROUGE, lisse=50); m.boule(0, 8.08, 0, .13, OR, 8, 5); m.cyl(0, 8.1, 0, .025, .7, 4, METAL)
    with m.place(0, .7, 1.27, rx=-5): porte(m, 0, .02, .75, 1.5, c=BLEU, arc=.25, imposte=False, marches=0)
    for i in (1, 2): m.boite(0, 0, 1.75 + .28 * i, 1.2, .72 - .22 * i, .5, "#b9ab90", b=.03, sans="b", nom="marche")
    for y, a in ((2.6, 40), (3.6, -50), (4.4, 15), (3.0, 180)):
        r = 1.32 - .47 * ((y - .7) / 5) ** .85
        with m.place(0, y, 0, ry=a): 
            with m.place(z=r - .05, rx=-5): fenetre(m, 0, 0, .34, .55, arc=.15, appui=None, nx=1, ny=1, w=.08)
    return m


def brise_lames():
    m = Modele("brise_lames", "plage", 800); n = 9; L = 6
    h = m.hasard
    for i in range(n):
        x = -L / 2 + L * (i + .5) / n; t = 1.15 + h.uniform(-.12, .16)
        with m.place(x, 0, .0 + .02 * (-1) ** i, rz=h.uniform(-2.5, 2.5)):
            m.cyl(0, 0, 0, .17, .42, 7, "#5d7a4c", haut=False); m.cyl(0, .42, 0, .165, t - .42, 7, "#8b6a4a", r2=.15); m.cyl(0, t - .04, 0, .16, .05, 7, "#b99a72", r2=.12)
    for y, z, c in ((.18, .2, "#6d7f55"), (.5, .2, "#9a7850"), (.34, -.2, "#7f7a55"), (.7, -.2, "#a5835b")): m.boite(0, y, z, L, .2, .1, c, b=0, nom="planche")
    for i in range(12): m.touffe(h.uniform(-2.6, 2.6), h.uniform(.1, .5), h.choice((-.25, .25)), .09, h.choice(["#3f4650", "#4a6a3c", "#55704a"]), sub=0)
    return m


def cheval(m, robe, criniere, selle):
    with m.place(rx=0):
        m.boule(0, 0, 0, .3, robe, 8, 5, e=(.72, .82, 1.45)); m.barre((0, .1, .3), (0, .55, .55), .17, .24, robe, haut=(0, 0, 1), biseau=.04); m.barre((0, .56, .46), (0, .42, .86), .15, .19, robe, biseau=.04)
        m.barre((0, .1, .16), (0, .72, .44), .07, .13, criniere, haut=(0, 0, 1)); m.barre((0, .1, -.4), (0, -.3, -.58), .09, .12, criniere)
        for s in (-1, 1):
            m.barre((s * .12, -.08, .28), (s * .12, -.32, .48), .09, .11, robe); m.barre((s * .12, -.3, .48), (s * .12, -.5, .32), .07, .08, robe); m.barre((s * .12, -.08, -.28), (s * .12, -.36, -.36), .1, .12, robe); m.barre((s * .12, -.34, -.36), (s * .12, -.58, -.5), .07, .08, robe); m.boule(s * .08, .53, .68, .025, NOIR, 4, 3); m.boite(s * .05, .62, .47, .04, .1, .04, robe, b=0)
        m.boule(0, .16, -.02, .2, selle, 7, 4, e=(1.15, .6, 1.1)); m.boite(0, -.02, -.02, .46, .16, .28, teinte(selle, .35), b=0, nom="tapis")


def manege():
    m = Modele("manege", "attraction", 5000); R = 3.1; n = 12
    m.cyl(0, 0, 0, R + .45, .16, 24, "#c9b896", nom="socle"); m.cyl(0, .16, 0, R + .2, .1, 24, "#b04a5a", haut=True)
    with m.pivot("plateau", 0, .26, 0):
        m.revolution(0, .26, 0, [(R, 0), (R, .16), (R - .12, .18), (0, .18)], 24, ["#f3e3bd", OR, "#d9a566"], lisse=30, nom="plancher")
        m.cyl(0, .4, 0, .62, 2.9, 12, "#f6e8c9", haut=False, lisse=0)
        for i in range(12):
            a = 30 * i + 15
            with m.place(0, 0, 0, ry=a):
                with m.place(z=.62 * math.cos(math.pi / 12)):
                    m.plaque([(-.12, .75, .012), (.12, .75, .012), (.12, 1.75, .012), (0, 1.95, .012), (-.12, 1.75, .012)], [ROSE, EAU, JAUNE][i % 3], vers=(0, 0, 1)); m.plaque([(-.1, 2.15, .012), (.1, 2.15, .012), (.1, 2.75, .012), (-.1, 2.75, .012)], LAMPE, "lumiere", (0, 0, 1))
        m.cyl(0, .42, 0, .75, .16, 12, OR); m.cyl(0, 2.95, 0, .85, .2, 12, OR, bas=True)
        robes = [("#fdfaf3", OR, ROUGE), ("#b9794a", "#4a2d1c", BLEU), ("#8f99a3", "#f3f1ec", ROSE), ("#f2d9a6", "#a9662f", "#3f8f86")]
        for i in range(8):
            a = 45 * i
            with m.place(ry=a):
                z = R - .72; y = 1.28 + (.16 if i % 2 else -.06); m.cyl(0, .42, z, .032, 2.75, 5, OR, haut=False, nom="barre")
                with m.place(0, y, z, ry=90, e=.98): cheval(m, *robes[i % 4])
        # chapiteau rayé
        for i in range(2 * n):
            a, b = math.pi * i / n, math.pi * (i + 1) / n; c = "#d8465a" if i % 2 == 0 else "#fff4df"; P = lambda r, y, t: (r * math.sin(t), y, r * math.cos(t)); q = (a + b) / 2; ex = (math.sin(q), .4, math.cos(q))
            m.plaque([P(R + .25, 3.5, a), P(R + .25, 3.5, b), P(1.5, 4.25, b), P(1.5, 4.25, a)], c, vers=ex, nom="toile"); m.plaque([P(1.5, 4.25, a), P(1.5, 4.25, b), P(.12, 5.35, b), P(.12, 5.35, a)], c, vers=ex, nom="toile")
            m.plaque([P(R + .25, 3.42, a), P(R + .25, 3.42, b), P(.8, 3.12, b), P(.8, 3.12, a)], teinte("#fff4df", -.08), vers=(0, -1, 0), nom="plafond")
            m.plaque([P(R + .3, 3.52, a), P(R + .3, 3.12, a), P(R + .3, 2.96, q), P(R + .3, 3.12, b), P(R + .3, 3.52, b)], "#fff4df" if i % 2 == 0 else "#d8465a", vers=(math.sin(q), 0, math.cos(q)), deux=True, nom="frise"); m.boule((R + .34) * math.sin(q), 3.34, (R + .34) * math.cos(q), .06, LAMPE, 5, 3, mat="lumiere", nom="ampoule")
        m.tore(0, 3.54, 0, R + .28, .06, 24, 4, OR)
        m.boule(0, 5.42, 0, .2, OR, 8, 5); m.cyl(0, 5.5, 0, .025, .8, 4, OR); m.plaque([(.02, 6.28, 0), (.02, 5.95, 0), (.55, 6.12, .05)], BLEU, deux=True)
    return m


def kiosque():
    m = Modele("kiosque", "attraction", 5000); R = 3.2; ap = math.cos(math.pi / 8); c = "#3f8f86"
    m.cyl(0, 0, 0, R + .25, .12, 8, PIERRE2, angle=22.5, lisse=0); m.cyl(0, .1, 0, R + .1, .7, 8, PIERRE, angle=22.5, lisse=0); m.cyl(0, .78, 0, R + .2, .14, 8, "#c9a06c", bas=True, angle=22.5, lisse=0, nom="plancher")
    P = lambda r, t: (r * math.sin(math.radians(t)), r * math.cos(math.radians(t)))
    for i in range(8):
        a = 22.5 + 45 * i; x, z = P(R - .05, a); m.cyl(x, .9, z, .09, 2.75, 8, BLANC, haut=False, nom="colonne"); m.cyl(x, .9, z, .15, .3, 8, c); m.cyl(x, 3.4, z, .1, .22, 8, OR, r2=.17)
        with m.place(ry=45 * i):
            with m.place(z=(R - .05) * ap):
                larg = 2 * (R - .05) * math.sin(math.pi / 8)
                if i: 
                    with m.place(0, .9, 0): rambarde(m, -larg / 2, 0, larg / 2, 0, .85, c, pas=.27, poteaux=False)
                for s in (-1, 1): m.barre((s * (larg / 2 - .06), 3.0, 0), (s * (larg / 2 - .55), 3.5, 0), .06, .08, c, haut=(s, 1, 0)); m.tore(s * (larg / 2 - .24), 3.4, 0, .1, .02, 7, 3, OR, axe="z")
                lambrequin(m, 0, 3.62, larg + .1, BLANC, .24, .3, .3); m.boite(0, 3.55, 0, larg + .14, .16, .16, c, b=0, sans="rgd")
                m.boite(0, 3.12, .0, .16, .2, .16, LAMPE, b=0, mat="lumiere", nom="lampion"); m.boite(0, 3.32, 0, .03, .25, .03, NOIR, b=0, sans="bh")
        fleche(m, 0, 3.66, 0, R + .42, 1.7, ARDOISE, rangs=7, evase=.35, e_epi=.01, rive=BLANC); m.cyl(0, 5.35, 0, .55, .5, 8, BLANC, angle=22.5, lisse=0)
    for i in range(8):
        with m.place(ry=45 * i): m.plaque([(-.13, 5.45, .515), (.13, 5.45, .515), (.13, 5.78, .515), (-.13, 5.78, .515)], LAMPE, "lumiere", (0, 0, 1))
    fleche(m, 0, 5.85, 0, .78, 1.05, ARDOISE, rangs=4, evase=.3, e_epi=1.1, rive=c)
    with m.place(0, 0, R * ap + .15):
        for i in range(4): m.boite(0, 0, .2 + .32 * i, 1.9 - .06 * i, .9 - .21 * (i + 0), .42, PIERRE2, b=.03, sans="b", nom="marche")
    # pupitre et chaise du chef
    m.cyl(0, .92, .3, .03, 1.0, 5, NOIR); m.cyl(0, .92, .3, .22, .04, 8, NOIR)
    with m.place(0, 1.9, .3, rx=25): m.boite(0, 0, 0, .55, .4, .04, NOIR, b=0); m.boite(0, .05, -.03, .44, .3, .02, BLANC, b=0)
    return m


def glaces():
    m = Modele("marchand_glaces", "plage", 1600); c = "#f08fb0"
    m.boite(0, .42, 0, 2.0, .95, 1.0, "#fff4df", b=.07, nom="caisse"); m.boite(0, 1.34, .04, 2.2, .1, 1.2, c, b=.03, nom="comptoir"); m.boite(0, .55, 0, 2.04, .12, 1.04, c, b=0, sans="bh")
    for i in range(6): m.boite(-.75 + .3 * i, .67, .5, .15, .62, .03, c if i % 2 == 0 else EAU, b=0, sans="rbh", nom="rayure")
    m.texte("GLACES", 0, 1.03, .545, 1.35, .3, "#b03a5c", gras=.03); m.boite(0, .84, .52, 1.55, .4, .04, "#fffdf7", b=0, sans="r", nom="ecriteau")
    for s in (-1, 1):
        with m.place(s * .7, .42, .0): m.tore(0, 0, .56, .36, .05, 12, 4, "#5a4a48", axe="z"); [m.barre((0, 0, .56), (.34 * math.cos(k * math.pi / 3), .34 * math.sin(k * math.pi / 3), .56), .03, .03, OR) for k in range(6)]; m.boule(0, 0, .58, .07, OR, 6, 4)
    for i, k in enumerate(["#f7b7c8", "#fff0c2", "#8a5a3c", "#a8dcc3", "#f4a259"]): m.cyl(-.72 + .36 * i, 1.42, .18, .15, .07, 8, METAL); m.boule(-.72 + .36 * i, 1.48, .18, .14, k, 7, 3, bas=0)
    for s in (-1, 1): m.cyl(s * .95, 1.4, -.35, .035, 1.35, 5, BLANC, haut=False)
    with m.place(0, 0, -.42): store(m, 0, 2.95, 2.4, 1.3, c, "#fffdf7", 9, .38); m.plaque([(-1.2, 2.95, 0), (1.2, 2.95, 0), (1.2, 2.62, 0), (-1.2, 2.62, 0)], c, vers=(0, 0, -1), nom="frise"); m.plaque([(-1.2, 2.9, .01), (1.2, 2.9, .01), (1.2, 2.62, .01), (-1.2, 2.62, .01)], c, vers=(0, 0, 1), nom="frise")
    # cornet géant sur le toit
    with m.place(0, 2.85, -.1, rz=-8):
        m.revolution(0, 0, 0, [(.04, 0), (.36, .85)], 9, "#d9973f", lisse=60); m.tore(0, .85, 0, .34, .06, 9, 4, "#c5802e"); m.boule(-.17, 1.03, .05, .29, "#f7b7c8", 9, 5); m.boule(.18, 1.03, .05, .29, "#fff0c2", 9, 5); m.boule(0, 1.38, .02, .28, "#8a5a3c", 9, 6); m.boule(.03, 1.69, .04, .09, ROUGE, 7, 4)
    m.barre((-1.0, .9, -.1), (-1.45, 1.0, -.1), .05, .05, METAL); m.barre((-1.45, 1.0, -.4), (-1.45, 1.0, .3), .06, .06, "#7a4a30")
    return m


def petanque():
    m = Modele("petanque", "plage", 1200); L, W = 10, 3.6
    m.boite(0, 0, 0, W, .05, L, "#dcc79e", b=0, sans="b", nom="terrain")
    for s in (-1, 1): m.boite(s * W / 2, 0, 0, .16, .22, L + .16, "#8a5f3a", b=.03, sans="b", nom="bordure"); m.boite(0, 0, s * L / 2, W - .16, .2, .16, "#8a5f3a", b=.03, sans="b", nom="bordure")
    h = m.hasard
    for i in range(18): x, z, r = h.uniform(-1.6, 1.6), h.uniform(-4.7, 4.7), h.uniform(.03, .07); m.plaque([(x + r * math.cos(k * 1.257), .058, z + r * math.sin(k * 1.257)) for k in range(5)], h.choice(["#c8ae7e", "#efe0bd"]), vers=(0, 1, 0), nom="gravier")
    m.tore(0, .052, 3.6, .42, .02, 14, 3, "#b3925c")
    for x, z, k in ((.1, -2.6, "#aab2b8"), (-.28, -2.9, "#aab2b8"), (.42, -2.35, "#8b949b"), (-.15, -2.2, "#8b949b"), (.8, -3.3, "#aab2b8"), (-.9, -1.6, "#8b949b")): m.boule(x, .145, z, .1, k, 8, 5, nom="boule")
    m.boule(.02, .1, -2.42, .055, "#e8562f", 7, 5, nom="cochonnet")
    # tableau de score et banc
    with m.place(W / 2 + .45, 0, -3.6, ry=-90):
        for s in (-1, 1): m.boite(s * .5, 0, 0, .09, 1.6, .09, "#8a5f3a", b=0, sans="b")
        m.boite(0, .85, 0, 1.2, .72, .05, MARINE, b=0); m.texte("13", -.27, 1.21, .045, .4, .38, BLANC, gras=.02); m.texte("7", .3, 1.21, .045, .3, .38, "#f4c542", gras=.02); m.boite(0, 1.6, 0, 1.35, .08, .2, "#8a5f3a", b=0)
    with m.place(W / 2 + .6, 0, .6, ry=-90): banc_simple(m)
    return m


def banc_simple(m, c=BLEU, pied=BLANC, l=1.9):
    for i in range(3): m.boite(0, .43, -.18 + .16 * i, l, .05, .13, c, b=0, nom="latte")
    for i in range(3): m.boite(0, .58 + .15 * i, -.27 - .035 * i, l, .11, .045, c, b=0, nom="latte")
    for s in (-1, 1): m.boite(s * (l / 2 - .22), 0, .1, .07, .44, .07, pied, b=0, sans="b"); m.barre((s * (l / 2 - .22), 0, -.2), (s * (l / 2 - .22), 1.0, -.4), .07, .07, pied); m.barre((s * (l / 2 - .22), .4, .17), (s * (l / 2 - .22), .4, -.28), .06, .06, pied); m.barre((s * (l / 2 - .22), .64, .16), (s * (l / 2 - .22), .64, -.32), .06, .05, pied); m.boite(s * (l / 2 - .22), .42, .14, .05, .22, .05, pied, b=0)


def volley():
    m = Modele("filet_volley", "plage", 800); L = 7
    for s in (-1, 1): m.cyl(s * L / 2, 0, 0, .07, 2.6, 7, "#f4c542"); m.boule(s * L / 2, 2.64, 0, .1, ROUGE, 7, 4); m.cyl(s * L / 2, 0, 0, .3, .1, 9, SABLE, r2=.12); m.barre((s * L / 2, 2.4, 0), (s * (L / 2 + .9), .03, 0), .02, .02, BLANC); m.boite(s * (L / 2 + .9), 0, 0, .08, .16, .08, BOISCLAIR, b=0, sans="b")
    for y, e, c in ((2.4, .1, BLANC), (1.45, .06, BLANC)): m.barre((-L / 2, y, 0), (L / 2, y, 0), .03, e, c, nom="ruban")
    for i in range(1, 28): m.barre((-L / 2 + L * i / 28, 1.45, 0), (-L / 2 + L * i / 28, 2.38, 0), .014, .02, "#56616b", haut=(1, 0, 0), sans="ar", nom="maille")
    for i in range(1, 5): m.barre((-L / 2, 1.45 + .19 * i, 0), (L / 2, 1.45 + .19 * i, 0), .014, .02, "#56616b", sans="ar", nom="maille")
    m.boule(1.6, .2, 1.1, .2, ["#f4c542", BLANC, BLEU, "#f4c542", BLANC, BLEU], 9, 6, nom="ballon")
    return m


if __name__ == "__main__":
    lance({
        "cabine_rouge": cabine("cabine_rouge", "#d9483b", "#2f6fa8", "coeur"), "cabine_bleue": cabine("cabine_bleue", "#4a90c2", "#e2674a", "ancre"), "cabine_verte": cabine("cabine_verte", "#5fb3a1", "#d9483b", "poisson"),
        "cabine_jaune": cabine("cabine_jaune", "#f2bd3f", "#2f8f8a", "etoile"), "cabine_rose": cabine("cabine_rose", "#ee8fae", "#5b7fc4", "hublot"),
        "parasol": parasol("parasol", ROUGE, BLANC), "parasol_bleu": parasol("parasol_bleu", "#3f86c0", "#fdf4dc"), "parasol_jaune": parasol("parasol_jaune", "#f4c542", "#3fa394"),
        "transat": transat("transat", "#d9483b", BLANC), "transat_bleu": transat("transat_bleu", "#3f86c0", "#fdf4dc"), "serviette": serviette("serviette", "#3fa394", BLANC, "#f4c542"), "serviette_corail": serviette("serviette_corail", "#e8705a", "#fdf4dc", "#5b9bc4"),
        "chateau_sable": chateau, "planche_voile": planche, "optimist": optimist, "barque": barque, "bouee": bouee, "bouee_sauvetage": bouee_sauvetage, "phare": phare, "brise_lames": brise_lames,
        "manege": manege, "kiosque": kiosque, "marchand_glaces": glaces, "petanque": petanque, "filet_volley": volley,
    })
