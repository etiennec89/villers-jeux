"""Curiosités et décors de fête : dinosaure végétal et son petit, belvédère du méridien, voiture ancienne fleurie, arche fleurie.

    blender --background --python outils/ville/monuments_fete.py -- <dossier des rendus> [seul=dinosaure]

Documenté : le dinosaure de verdure (environ 12 m de long) et son petit, tournés vers la mer sur un parterre fleuri ; la ligne bleue
du méridien de Greenwich sur la digue. Le belvédère, la voiture et l'arche sont des créations."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import *

SORTIE = os.path.join(RACINE, "commun", "modeles", "monuments")
VERTS = ("#5ea54d", "#66ad50", "#569c49", "#6fb555")


def courbe(cles, n):
    """Interpolation Catmull-Rom de clés (x, y, z, rayon…)."""
    out = []; m = len(cles) - 1
    for i in range(n + 1):
        t = i / n * m; k = min(int(t), m - 1); u = t - k; P = [cles[max(0, min(m, k + d))] for d in (-1, 0, 1, 2)]
        out.append(tuple(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3) for a, b, c, d in zip(*P)))
    return out


def dino(m, s, x, z, ry, rubans, tufts, petit=False):
    """Diplodocus en topiaire : corps en tube, touffes de feuillage, bandes et rosaces de fleurs. Regarde vers +x local."""
    with m.a(x, 0, z, ry=ry, s=s):
        cles = [(-6.6, .75, .9, .07), (-5.4, .55, .55, .2), (-4.0, 1.0, .15, .42), (-2.6, 1.95, 0, .85), (-1.1, 2.55, 0, 1.32), (.3, 2.65, 0, 1.38), (1.5, 2.75, 0, 1.02), (2.35, 3.5, 0, .68), (2.95, 4.6, 0, .5), (3.4, 5.6, 0, .43), (4.0, 6.3, 0, .42)]
        P = courbe(cles, 40); N = 10 if petit else 14; pas = 2 if petit else 1; pts = [Vector(p[:3]) for p in P]; rs = [p[3] for p in P]
        col = []; B1, B2, B3 = rubans
        for i in range(40):
            for k in range(N):
                c = m.rnd.choice(VERTS)
                col.append(c)
        m.loft_tube(pts, rs, col, N)
        # pattes
        for px, pz, pr in ((-1.75, .78, .5), (-1.75, -.78, .5), (.95, .72, .46), (.95, -.72, .46)):
            Q = [(px, 0, pz * 1.12), (px, .25, pz * 1.12), (px + .02, .9, pz * 1.08), (px + .04, 1.7, pz * .95), (px, 2.4, pz * .8)]; m.loft_tube([Vector(q) for q in Q], [pr * 1.08, pr * 1.05, pr * .86, pr, pr * 1.15], [m.rnd.choice(VERTS) for _ in range(4 * 9)], 9)
            for k in range(3): a = (k - 1) * .6; m.boule(px + math.cos(a) * pr * 1.05, .1, pz * 1.12 + math.sin(a) * pr * 1.05, .13, B3, 5, 3, sy=.9, lisse=False)
        # tête, sourire, yeux
        m.boule(4.42, 6.42, 0, .62 if not petit else .8, "#6fb553", 10, 7, sy=.82); m.boule(4.95, 6.25, 0, .46 if not petit else .52, "#7cc05c", 9, 6, sy=.78)
        g = 1.0 if not petit else 1.35
        for t in (-1, 1):
            m.boule(4.6, 6.74, t * .38 * (1 if not petit else 1.18), .2 * g, "blanc", 8, 6); m.boule(4.72, 6.78, t * .45 * (1 if not petit else 1.2), .11 * g, "noir", 6, 5); m.boule(5.28, 6.42, t * .14, .055, "#2f6e3b", 5, 4)
            m.boule(4.78, 6.2, t * .44, .13, "rose", 6, 4)
        m.tube([(5.0 + .42 * math.cos(a), 6.12 - .02, .42 * math.sin(a)) for a in [(-1.25 + 2.5 * i / 8) for i in range(9)]], .035, "#2f6e3b", 4)
        # crête de fleurs le long du dos, du crâne à la queue
        def repere(i):
            t = (pts[min(i + 1, 40)] - pts[max(i - 1, 0)]).normalized(); lat = Vector((0, 0, 1)) if abs(t.z) < .5 else t.cross(Vector((0, 1, 0))).normalized(); lat = (lat - t * lat.dot(t)).normalized(); return pts[i], rs[i], lat.cross(t).normalized() * (1 if lat.cross(t).y >= 0 or abs(t.y) > .75 else -1), lat
        def pose(i, ang, r, c, enfonce=.72, n=5):
            p, R, h, l = repere(i); h = Vector((-abs(h.x), h.y, h.z)) if i > 27 else h; q = p + (h * math.cos(ang) + l * math.sin(ang)) * (R + r * (enfonce - .45)); m.boule(q.x, q.y, q.z, r, c, n, 3, lisse=False)
        for i in range(3, 40, pas): pose(i, 0, .1 + .11 * min(1, rs[i]), (B1, B2)[i // pas % 2])
        for i in range(8, 38, 3 * pas - 1):
            for t in (-1, 1): pose(i, t * .46, .08 + .09 * min(1, rs[i]), B3)
        # rosaces fleuries sur les flancs
        for i, a0, c1 in ((16, 1.25, B1), (21, 1.35, B2), (11, 1.2, B2), (25, 1.4, B1))[:2 if petit else 4]:
            for t in (-1, 1):
                p, R, h, l = repere(i); u = (h * math.cos(a0) + l * math.sin(a0) * t); base = p + u * (R + .02); tx = (pts[i + 1] - pts[i - 1]).normalized(); ty = u.cross(tx); e = .3 if R > .9 else .2
                for k in range(6): a = k * math.pi / 3; q = base + (tx * math.cos(a) + ty * math.sin(a)) * e; m.boule(q.x, q.y, q.z, e * .5, c1, 5, 3, lisse=False)
                m.boule(base.x + u.x * .05, base.y + u.y * .05, base.z + u.z * .05, e * .5, "jaune", 5, 3, lisse=False)
        # touffes
        for _ in range(tufts):
            i = m.rnd.randrange(3, 39); pose(i, m.rnd.uniform(.7, 5.58), m.rnd.uniform(.11, .2) * min(1, .5 + rs[i] * .5), m.rnd.choice(VERTS + ("#84c564",)), .5, 5)


def loft_tube(self, pts, rs, coul, n):
    """Tube à facettes avec une couleur par face (topiaires)."""
    an = []; Nn = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); Nn = t.orthogonal().normalized() if Nn is None else (Nn - t * Nn.dot(t)).normalized(); B = t.cross(Nn)
        an.append([tuple(p + (Nn * math.cos(2 * math.pi * k / n) + B * math.sin(2 * math.pi * k / n)) * rs[i]) for k in range(n)])
    self.loft(an, coul + [coul[0], coul[-1]], lisse=True)


Modele.loft_tube = loft_tube


def dinosaure():
    m = Modele("dinosaure", ombre=1.6, force_ombre=.5, graine=21)
    # parterre ovale : bordure de pierre, massifs concentriques
    ov = lambda a, b, n=36: [(a * math.cos(2 * math.pi * i / n), b * math.sin(2 * math.pi * i / n)) for i in range(n)]
    m.prisme(ov(8.2, 4.4), 0, .3, "pierre_claire"); m.prisme(ov(7.9, 4.12), .28, .36, "#8a6a48"); m.prisme(ov(6.6, 3.0), .3, .42, "herbe")
    for ring, (a, b, n, c) in enumerate(((7.62, 3.86, 58, ("rouge", "rose_vif")), (7.2, 3.48, 52, ("jaune", "orange")), (6.8, 3.12, 46, ("blanc", "#b9a2ea")))):
        for i in range(n): t = 2 * math.pi * (i + .5 * (ring % 2)) / n; m.dome(a * math.cos(t), .35, b * math.sin(t), .27, c[(i // 3) % 2])
    dino(m, .98, -.6, -.45, 0, ("rose_vif", "jaune", "blanc"), 46)
    with m.objet("petit", (3.3, .38, 1.85)): dino(m, .44, 3.3, 1.85, -10, ("orange", "blanc", "jaune"), 10, True)
    m.finir(SORTIE, categorie="curiosite", centrer=True, vues=((12, 10), (-160, 22), (50, 10)))


# ================================================================= BELVÉDÈRE DU MÉRIDIEN
def belvedere():
    m = Modele("belvedere_meridien", ombre=1.8, graine=22); PC, BL = "pierre_claire", "#1f7fd6"; R = 5.0
    c = lambda r, n=32: [(r * math.cos(2 * math.pi * i / n + math.pi / n), r * math.sin(2 * math.pi * i / n + math.pi / n)) for i in range(n)]
    m.prisme(c(R + .5), 0, .2, "pave"); m.prisme(c(R), .18, .4, PC); m.prisme(c(R - .45), .38, .44, "sable"); m.prisme(c(R - 1.6), .42, .48, PC); m.prisme(c(R - 1.75), .46, .52, melange("sable", "blanc", .4))
    # rose des vents incrustée
    for k in range(8):
        a = k * math.pi / 4; L = 3.1 if k % 2 == 0 else 2.1; w = .42 if k % 2 == 0 else .3; d, n = (math.sin(a), math.cos(a)), (math.cos(a), -math.sin(a))
        for t in (-1, 1): m.prisme([(0, 0), (d[0] * w + n[0] * w * t, d[1] * w + n[1] * w * t), (d[0] * L, d[1] * L)], .5, .55, ("bleu_nuit", "bleu_pale")[(t > 0) ^ (k % 2)])
    # ligne bleue du méridien : nord-sud (axe z), sur le sol puis sur le parapet côté mer (-z)
    m.boite(0, .02, R + .28, .34, .2, 1.3, BL); m.boite(0, .43, 0, .34, .15, 2 * R + .02, BL); m.boite(0, .18, R - .02, .34, .39, .12, BL)
    # parapet en arc côté mer, ouvert vers l'arrivée (+z)
    n = 20; A = lambda i: math.radians(-222 + i * 264 / n)
    for i in range(n):
        a, b = A(i), A(i + 1); p, q = (math.cos(a) * (R - .18), math.sin(a) * (R - .18)), (math.cos(b) * (R - .18), math.sin(b) * (R - .18)); L = math.dist(p, q); ry = math.degrees(math.atan2(-(q[1] - p[1]), q[0] - p[0]))
        with m.a((p[0] + q[0]) / 2, .4, (p[1] + q[1]) / 2, ry=ry):
            m.boite(0, 0, 0, L + .02, .16, .36, PC, bas=False); m.boite(0, .8, 0, L + .06, .18, .46, PC, biseau=.05)
            for k in (-.25, .25): m.revolution([(.09, 0), (.13, .2), (.06, .42), (.1, .66)], "blanc", 6, k * L, .15, 0, bas=False, haut=False)
        if i % 4 == 0 or i == n - 1: e = b if i == n - 1 else a; X, Z = math.cos(e) * (R - .18), math.sin(e) * (R - .18); m.boite(X, .4, Z, .56, 1.12, .56, PC, biseau=.07); m.boule(X, 1.68, Z, .2, PC, 8, 6) if i not in (0, n - 1) else m.boule(X, 1.72, Z, .24, "lampe", 8, 6, lum=True)
    m.boite(0, .5, -(R - .18), .36, .95, .6, BL)
    # grande sphère armillaire : globe, cercle bleu du méridien
    m.revolution([(1.0, 0), (1.0, .2), (.72, .3), (.5, .5), (.42, 1.15), (.62, 1.35), (.62, 1.5)], PC, 12, 0, .5, 0); GY, GR = 3.35, 1.05
    m.boule(0, GY, 0, GR, "#58b2de", 20, 12)
    rnd = random.Random(5)
    for lon, lat, r in ((10, 48, .32), (22, 60, .26), (18, 8, .4), (22, -14, .3), (48, 28, .25), (70, 55, .42), (95, 40, .4), (78, 20, .22), (110, 60, .34), (135, -25, .28), (-60, -10, .34), (-65, -34, .22), (-100, 45, .42), (-85, 60, .32), (-110, 62, .28), (-42, 70, .2), (-3, 53, .13), (-4, 40, .13), (100, 0, .14), (120, 4, .14)):
        la, lo = math.radians(lat), math.radians(lon); d = Vector((math.cos(la) * math.sin(lo), math.sin(la), math.cos(la) * math.cos(lo))); u = d.orthogonal().normalized(); v = d.cross(u); k = 9; bord = []
        for i in range(k): a = 2 * math.pi * i / k; q = (d + (u * math.cos(a) + v * math.sin(a)) * r * rnd.uniform(.7, 1.15) / GR * .9).normalized(); bord.append(q)
        m.loft([[tuple(Vector((0, GY, 0)) + q * GR * .97) for q in bord], [tuple(Vector((0, GY, 0)) + q * (GR + .035)) for q in bord], [tuple(Vector((0, GY, 0)) + d.lerp(q, .5).normalized() * (GR + .05)) for q in bord], [tuple(Vector((0, GY, 0)) + d * (GR + .055))] * k], "#7dbb5a", lisse=True)
    m.tube([(0, GY + math.sin(a) * 1.42, math.cos(a) * 1.42) for a in [i * math.pi / 16 for i in range(32)]], .1, BL, 6, ferme=True)
    m.tube([(math.sin(a) * 1.3, GY + math.sin(a) * .0, math.cos(a) * 1.3) for a in [i * math.pi / 14 for i in range(28)]], .05, "or", 5, ferme=True)
    m.tube([(.0, GY - 1.75, 0), (0, GY - 1.0, 0)], .13, "or", 8); m.tube([(0, GY + .95, 0), (0, GY + 1.75, 0)], .06, "or", 6); m.revolution([(.0, 0), (.16, .3), (0, .75)], "or", 4, 0, GY + 1.6, 0, lisse=False)
    # plaque « 0° » face au visiteur
    m.loft([[(x, .5, 1.5), (x, .5, 2.05), (x, 1.15, 2.05), (x, 1.5, 1.5)] for x in (-.95, .95)], PC)
    with m.a(0, 1.335, 1.79, rx=-57.5): m.boite(0, -.3, -.02, 1.7, .6, .06, "bleu_nuit", biseau=.02); m.texte("0°", 0, -.2, .05, .5, "blanc", .04, lum=True)
    with m.a(0, .62, 2.05): m.texte("GREENWICH", 0, .1, 0, .27, BL, .04)
    # longues-vues face à la mer, banc, mât
    for s in (-1, 1):
        with m.a(s * 2.7, .44, -3.35, ry=180 + s * -28):
            m.cylindre(0, 0, 0, .22, .12, "metal", 8); m.cylindre(0, .1, 0, .08, 1.0, "metal", 8); m.boule(0, 1.2, 0, .16, "metal", 8, 5)
            for t in (-1, 1): m.tube([(t * .12, 1.3, -.32), (t * .12, 1.36, .5)], [.09, .13], BL, 8); m.tube([(t * .12, 1.355, .48), (t * .12, 1.365, .54)], .145, "or", 8)
        with m.a(s * 3.7, .44, .9, ry=-s * 90):
            for z in (-.16, .0, .16): m.boite(0, .42, z, 1.7, .06, .13, "bois")
            for y in (.62, .8): m.boite(0, y, -.3, 1.7, .13, .06, "bois")
            for x in (-.65, .65): m.boite(x, 0, 0, .1, .42, .45, "noir"); m.boite(x, .42, -.33, .1, .52, .06, "noir")
    with m.a(0, 0, 0): m.drapeau(-4.75, .4, 2.0, 4.6, coul=(BL, "blanc", BL), l=1.7, ht=1.0); m.drapeau(4.75, .4, 2.0, 4.6, coul=("blanc", BL, "blanc"), l=1.7, ht=1.0)
    m.finir(SORTIE, categorie="curiosite", centrer=False, vues=((24, 20), (180, 26)))


# ================================================================= VOITURE ANCIENNE DÉCORÉE
def voiture():
    """Torpédo des années 1920, avant vers +z. Assises à y = 1.05 : deux places à l'arrière (x = ±0.33, z = -0.88), conducteur devant (x = -0.3, z = 0.57)."""
    m = Modele("voiture_fleurie", ombre=.9, force_ombre=.45, graine=23); CA, CF, CU = "#f7ecd2", "#5fae9f", "#9c4a35"
    coupe = lambda z, l, y0, y1: [(-l / 2, y0, z), (l / 2, y0, z), (l / 2 + .02, y0 + (y1 - y0) * .55, z), (l / 2 - .06, y1 - .05, z), (l / 2 - .2, y1, z), (-l / 2 + .2, y1, z), (-l / 2 + .06, y1 - .05, z), (-l / 2 - .02, y0 + (y1 - y0) * .55, z)]
    m.loft([coupe(.95, 1.22, .55, 1.28), coupe(1.3, 1.06, .55, 1.26), coupe(2.0, .84, .55, 1.2)], CA)                                 # capot
    m.loft([coupe(-1.75, 1.1, .6, 1.05), coupe(-1.45, 1.4, .5, 1.22), coupe(-1.4, 1.42, .5, .9), coupe(-.2, 1.5, .5, .9), coupe(.86, 1.3, .5, .9), coupe(.88, 1.28, .5, 1.28), coupe(.95, 1.26, .5, 1.28)], CA)        # caisse
    for t in (-1, 1): m.loft([[(t * (l / 2 - .09), .8, z), (t * l / 2, .8, z), (t * (l / 2 - .01), 1.2, z), (t * (l / 2 - .09), 1.2, z)] for z, l in ((-1.42, 1.42), (-.2, 1.51), (.9, 1.3))], CA)
    m.boite(0, .86, -.27, 1.3, .06, 2.24, "#6a2f22"); m.boite(0, .86, .06, 1.34, .34, .07, CA)
    # flancs relevés et bourrelets des baquets
    for z0, z1, l in ((-1.35, .02, 1.42), (.1, .85, 1.34)):
        m.tube([(-l / 2 + .04, 1.2, z1), (-l / 2 + .03, 1.24, z0 + .25), (-l / 2 + .2, 1.36, z0), (l / 2 - .2, 1.36, z0), (l / 2 - .03, 1.24, z0 + .25), (l / 2 - .04, 1.2, z1)], .075, CU, 7)
        m.boite(0, .9, z0 + .47, l - .2, .15, .52, CU, biseau=.06)
        with m.a(0, .94, z0 + .2, rx=-10):
            for k in range(4): m.boite((k - 1.5) * (l - .34) / 4, 0, 0, (l - .36) / 4, .56, .18, CU, biseau=.05)
    m.boite(0, .42, .0, 1.1, .16, 3.7, "noir"); m.boite(0, .52, -.05, 1.53, .1, 2.6, CF)                                                        # châssis, filet
    # calandre, phares, pare-chocs, pare-brise, volant
    m.extrusion(cintre(.84, .84, 8, .5, .2), 2.0, 2.1, "or", biseau=.02); m.plat(cintre(.68, .68, 8, .58, .16), 2.11, "#3a4148")
    for i in range(7): m.boite(-.27 + i * .09, .6, 2.12, .025, .62, .02, "or")
    m.cylindre(0, 1.32, 2.03, .05, .1, "or", 8); m.boule(0, 1.46, 2.03, .06, "or", 6, 4)
    for t in (-1, 1):
        with m.a(t * .56, 1.02, 2.02, rx=90): m.revolution([(.02, -.24), (.13, -.16), (.18, .04), (.19, .08)], "or", 12); m.revolution([(.165, 0), (.12, .05), (0, .07)], "lampe", 12, 0, .08, 0, lum=True)
        m.boite(t * .5, .84, 1.95, .2, .06, .06, "or"); m.boite(t * .38, .42, 2.2, .08, .1, .34, "metal")
        m.boite(t * .62, .86, -1.78, .12, .16, .08, "rouge", lum=True)
    m.tube([(-.82, .5, 2.3), (-.6, .47, 2.38), (.6, .47, 2.38), (.82, .5, 2.3)], .055, "or", 6); m.tube([(-.75, .55, -2.0), (.75, .55, -2.0)], .05, "or", 6)
    m.boite(0, 1.26, .93, 1.14, .06, .06, "or"); m.boite(0, 1.7, .86, 1.14, .05, .05, "or")
    for t in (-1, 1): m.barre((t * .56, 1.26, .93), (t * .56, 1.74, .86), .05, .05, "or")
    m.loft([[(-.54, 1.32, .925), (.54, 1.32, .925), (.54, 1.32, .915), (-.54, 1.32, .915)], [(-.54, 1.7, .865), (.54, 1.7, .865), (.54, 1.7, .855), (-.54, 1.7, .855)]], "#cfe9f2", lum=True)
    with m.a(-.3, 1.33, .62, rx=-62):
        m.tube([(.19 * math.cos(i * math.pi / 7), 0, .19 * math.sin(i * math.pi / 7)) for i in range(14)], .025, "bois_fonce", 5, ferme=True); m.boite(0, -.01, 0, .36, .03, .04, "or"); m.boite(0, -.01, 0, .04, .03, .36, "or"); m.cylindre(0, -.4, 0, .025, .4, "noir", 5)
    # ailes galbées et marchepieds
    for t in (-1, 1):
        for zc, r in ((1.42, .53), (-1.2, .53)):
            an = []
            for i in range(11):
                a = math.radians(-8 + i * 19.6) if zc > 0 else math.radians(-16 + i * 19.6); y, z = .42 + math.sin(a) * r, zc + math.cos(a) * r; e = .055; d = (math.sin(a), math.cos(a)); xi, xe = t * .56, t * .93; an.append([(xi, y, z), (xe, y - .03 * d[0], z), (xe, y + d[0] * e, z + d[1] * e), (xi, y + d[0] * (e + .03), z + d[1] * (e + .03))])
            m.loft(an, CF, lisse=False)
        m.boite(t * .76, .32, .12, .34, .07, 1.62, CF, biseau=.02); m.boite(t * .76, .38, .12, .28, .02, 1.5, "noir")
    # roues à rayons (nœuds animables, axe x)
    for nom, t, z in (("roue_avG", -1, 1.42), ("roue_avD", 1, 1.42), ("roue_arG", -1, -1.2), ("roue_arD", 1, -1.2)):
        with m.objet(nom, (t * .76, .42, z)):
            with m.a(t * .76, .42, z):
                m.tube([(0, math.sin(i * math.pi / 9) * .34, math.cos(i * math.pi / 9) * .34) for i in range(18)], .08, "noir", 7, ferme=True); m.tube([(0, math.sin(i * math.pi / 9) * .27, math.cos(i * math.pi / 9) * .27) for i in range(18)], .035, "blanc", 5, ferme=True)
                for i in range(8): a = i * math.pi / 4; m.barre((0, 0, 0), (0, math.sin(a) * .27, math.cos(a) * .27), .035, .035, "or")
                with m.a(rz=-t * 90): m.revolution([(.09, -.07), (.09, .06), (.05, .1)], "or", 9)
    # roue de secours fleurie, cœur, rubans, guirlandes et bouquets
    def bouquet(x, y, z, r, n=9):
        for i in range(n): a = i * 2.4; q = r * math.sqrt(i / n); m.boule(x + q * math.cos(a), y + m.rnd.uniform(0, r * .45), z + q * math.sin(a), r * .4, m.rnd.choice(("rose", "blanc", "rose_vif", "#ffd9e2", "jaune")), 6, 4, lisse=False)
        for i in range(5): a = i * 1.26; m.boule(x + r * 1.05 * math.cos(a), y - r * .15, z + r * 1.05 * math.sin(a), r * .34, "feuille", 5, 3, sy=.6, lisse=False)
    bouquet(0, 1.3, 1.62, .26, 12); bouquet(0, 1.12, -1.68, .3, 12)
    for t in (-1, 1):
        for i in range(12): u = i / 11; m.boule(t * (.76 - .02), 1.17 + .0 - .13 * math.sin(u * math.pi * 3) ** 2, .85 - u * 2.1, .075, ("rose", "blanc", "feuille_claire")[i % 3], 5, 4, lisse=False)
        m.loft([[(t * .02, 1.33, 1.9), (t * .09, 1.33, 1.9), (t * .09, 1.345, 1.9), (t * .02, 1.345, 1.9)], [(t * .5, 1.33, .98), (t * .57, 1.33, .98), (t * .57, 1.345, .98), (t * .5, 1.345, .98)]], "blanc")           # rubans du capot
        bouquet(t * .74, 1.0, 1.42, .13, 5)
    coeur = [(16 * math.sin(a) ** 3, 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) for a in [-2 * math.pi * i / 20 for i in range(20)]]
    with m.a(0, .82, -1.86, ry=180): m.extrusion([(x * .021, y * .021 + .02) for x, y in coeur], -.02, .08, "rose_vif", biseau=.03); m.extrusion([(x * .027, y * .027 + .02) for x, y in coeur], -.08, .0, "blanc")
    # boîtes de conserve qui tintent derrière
    for i, (x, z, c) in enumerate(((-.42, -2.62, "metal"), (-.12, -2.86, "#d9534a"), (.2, -2.66, "metal"), (.46, -2.92, "#3f8fc4"))):
        m.tube([(x * .7, .52, -1.98), (x * .85, .16, (-1.98 + z) / 2), (x, .1, z + .1)], .014, "blanc", 4)
        with m.a(x, .105, z, rx=90, ry=x * 40): m.cylindre(0, -.12, 0, .1, .24, c, 9); m.cylindre(0, -.05, 0, .104, .1, "blanc", 9)
    m.finir(SORTIE, categorie="fete", vues=((38, 14), (-145, 20), (90, 6)))


# ================================================================= ARCHE FLEURIE
def arche():
    m = Modele("arche_fleurie", ombre=1.0, force_ombre=.45, graine=24); R, H = 1.75, 2.2
    chemin = lambda n: [(-R, H * i / 4, 0) for i in range(4)] + [(-R * math.cos(math.pi * i / n), H + R * .92 * math.sin(math.pi * i / n), 0) for i in range(n + 1)] + [(R, H * (3 - i) / 4, 0) for i in range(4)]
    for z in (-.32, .32):
        m.tube([(x, y, z) for x, y, _ in chemin(14)], .065, "blanc", 6)
        for t in (-1, 1): m.boite(t * R, 0, z, .3, .16, .3, "blanc", biseau=.03)
    for i in range(1, 6):
        for t in (-1, 1): m.boite(t * R, i * .4, 0, .06, .06, .64, "blanc")
    for i in range(1, 14): a = math.pi * i / 14; m.boite(-R * math.cos(a), H + R * .92 * math.sin(a) - .03, 0, .06, .06, .64, "blanc")
    for t in (-1, 1):
        for i in range(5): m.barre((t * R, .4 * i + .1, -.32), (t * R, .4 * i + .5, .32), .035, .035, "blanc")
    # guirlande de feuillage et de fleurs, plus dense en haut et d'un côté
    P = chemin(22); L = [Vector(p) for p in P]
    for i, p in enumerate(L):
        d = .25 + .75 * max(0, (p.y - 1.2) / 2.6); k = 2 + int(3 * d)
        if p.y < .3: continue
        for _ in range(k):
            q = p + Vector((m.rnd.uniform(-.2, .2), m.rnd.uniform(-.16, .16), m.rnd.uniform(-.44, .44))); m.boule(q.x, q.y, q.z, m.rnd.uniform(.17, .27), m.rnd.choice(("feuille", "feuille_claire", "#5fa552")), 5, 3, sy=.8, lisse=False)
        for _ in range(k):
            s = m.rnd.choice((-1, 1, 1)); q = p + Vector((m.rnd.uniform(-.24, .24), m.rnd.uniform(-.1, .24), s * m.rnd.uniform(.3, .5))); r = m.rnd.uniform(.11, .19); c = m.rnd.choice(("rose", "rose_vif", "blanc", "blanc", "#ffd3df", "#ffe9a8", "#c6a4ea")); m.boule(q.x, q.y, q.z, r, c, 6, 4, lisse=False); m.boule(q.x, q.y, q.z + s * r * .8, r * .36, "jaune", 5, 3, lisse=False)
    # voilages noués, nœuds, lanternes
    for t in (-1, 1):
        for z0 in (-.36, .36):
            an = []
            for i in range(9):
                u = i / 8; y = 2.95 - u * 2.75; x = t * (1.5 + .22 * u + (.16 * math.sin(u * math.pi) * -1)); w = .2 + .16 * u - .15 * math.exp(-((u - .42) / .1) ** 2); z = z0 * (1.12 + .12 * u); an.append([(x - w, y, z), (x - w * .3, y, z + .07), (x + w * .3, y, z - .02), (x + w, y, z + .05), (x + w, y, z + .02), (x + w * .3, y, z - .05), (x - w * .3, y, z + .04), (x - w, y, z - .03)])
            m.loft(an, "#fff6f3", lisse=True)
        m.boule(t * 1.44, 1.8, .45, .1, "rose_vif", 6, 4)
        for s in (-1, 1): m.boule(t * 1.44 + s * .13, 1.84, .45, .1, "rose", 6, 4, sy=.7)
        m.cylindre(t * 2.25, 0, .3, .24, .1, "bois_fonce", 8, .2); m.boite(t * 2.25, .1, .3, .3, .05, .3, "or"); m.boite(t * 2.25, .15, .3, .24, .36, .24, "lampe", lum=True); m.cone(t * 2.25, .51, .3, .23, .2, "or", 4, lisse=False, a0=math.pi / 4)
        for i in range(5): a = i * 1.257; m.boule(t * 2.25 + math.cos(a) * .3, .1, .3 + math.sin(a) * .3, .1, ("rose", "blanc", "feuille")[i % 3], 5, 3, lisse=False)
    for i in range(9): a = math.pi * (i + 1.5) / 11; x = -R * .92 * math.cos(a); y = H + R * .8 * math.sin(a); d = .25 + .12 * (i % 2); m.barre((x, y, 0), (x, y - d, 0), .015, .015, "or"); m.boule(x, y - d - .07, 0, .075, "lampe", 6, 5, lum=True)
    for _ in range(46): x, z = m.rnd.uniform(-1.4, 1.4), m.rnd.gauss(.3, .8); s = m.rnd.uniform(.05, .09); m.boite(x, 0, max(-1.4, min(1.9, z)), s, .025, s, m.rnd.choice(("rose", "blanc", "#ffd3df", "rose_vif")))
    m.finir(SORTIE, categorie="fete", vues=((24, 8), (-150, 18)))


for nom, f in (("dinosaure", dinosaure), ("belvedere_meridien", belvedere), ("voiture_fleurie", voiture), ("arche_fleurie", arche)):
    if demande(nom): f()
