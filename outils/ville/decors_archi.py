# Éléments d'architecture balnéaire partagés par les villas, les boutiques et les maisons.
# Tout se dessine sur un mur : origine sur le mur, x à droite, y en haut, z qui sort du mur (m.place(..., ry=90) pour les côtés).
import math
from mathutils import Vector
from decors_outils import *


def contour(l, h, arc=0, n=5):
    """Contour d'une baie, posée sur y = 0 ; arc : hauteur du cintre."""
    if not arc: return [(-l / 2, 0), (l / 2, 0), (l / 2, h), (-l / 2, h)]
    r = [(-l / 2, 0), (l / 2, 0)]
    return r + [(l / 2 * math.cos(math.pi * i / n), h - arc + arc * math.sin(math.pi * i / n)) for i in range(n + 1)]


def cadre(m, pts, w, z0, z1, c, bas=True):
    """Encadrement en relief autour d'un contour (sens direct)."""
    ext = rentre(pts, -w); n = len(pts); v = [(x, y, z1) for x, y in pts] + [(x, y, z1) for x, y in ext] + [(x, y, z0) for x, y in pts] + [(x, y, 0) for x, y in ext]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [[i + n, j + n, j, i], [i, j, j + 2 * n, i + 2 * n], [i + 3 * n, j + 3 * n, j + n, i + n]]
    m.ajoute(v, f, c, oriente=False, nom="cadre")


def lame(m, x0, y0, x1, y1, e, z, c, nom="petit-bois"):
    """Petit bois : bande en relief sans face arrière."""
    a, b = (min(x0, x1), max(x0, x1)), (min(y0, y1), max(y0, y1))
    if abs(x1 - x0) < 1e-6: a = (x0 - e / 2, x0 + e / 2)
    else: b = (y0 - e / 2, y0 + e / 2)
    m.boite((a[0] + a[1]) / 2, b[0], z - .02, a[1] - a[0], b[1] - b[0], .04, c, b=0, sans="r", nom=nom)


def fenetre(m, x, y, l=1.0, h=1.5, c=BLANC, arc=0, volets=None, appui=PIERRE, fleurs=None, nx=2, ny=2, w=.11, linteau=None):
    with m.place(x, y):
        pts = contour(l, h, arc)
        m.plaque([(a, b, .035) for a, b in pts], VITRE, "lumiere", (0, 0, 1), nom="vitre")
        cadre(m, pts, w, .03, .11, c)
        for i in range(1, nx): lame(m, -l / 2 + l * i / nx, 0, -l / 2 + l * i / nx, h - (.02 if arc else 0), .06, .078, c)
        for i in range(1, ny): m.boite(0, (h - arc * .6) * i / ny - .03, .053, l, .06, .04, c, b=0, sans="rgd", nom="petit-bois")
        if appui: m.boite(0, -w - .1, .12, l + 2 * w + .16, .13, .24, appui, b=0, sans="r", nom="appui")
        if linteau: m.boite(0, h + w - .01, .07, l + 2 * w + .14, .16, .14, linteau, b=0, sans="r", nom="linteau")
        if volets:
            lv = l / 2 + .02
            for s in (-1, 1):
                xv = s * (l / 2 + w + lv / 2 + .02)
                m.boite(xv, -.02, .055, lv, h - arc + .04, .09, volets, b=0, sans="r", nom="volet")
                for q in (.09, .54): m.plaque([(xv - lv * .33, (h - arc) * q, .113), (xv + lv * .33, (h - arc) * q, .113), (xv + lv * .33, (h - arc) * (q + .37), .113), (xv - lv * .33, (h - arc) * (q + .37), .113)], teinte(volets, -.2), nom="panneau")
        if fleurs: jardiniere(m, 0, -.02, l + .1, fleurs)


def jardiniere(m, x, y, l, cs, z=.3):
    m.boite(x, y - .06, z, l, .2, .24, "#8a5a3c", b=0, sans="r", nom="bac")
    n = max(2, round(l / .38))
    for i in range(n):
        m.touffe(x - l / 2 + l * (i + .5) / n, y + .2, z + (.03 if i % 2 else -.03), .2, FEUILLE if i % 2 else cs[i // 2 % len(cs)], sub=0, bosse=.05)
        m.touffe(x - l / 2 + l * (i + .5) / n, y + .32, z + .07, .11, cs[i % len(cs)], sub=0, bosse=.05)


def porte(m, x, y, l=1.1, h=2.2, c=BLEU, encadre=BLANC, arc=0, imposte=True, marches=2, pierre=PIERRE2):
    with m.place(x, y):
        pts = contour(l, h, arc); hv = h * .74 if imposte else h
        m.plaque([(a, b, .035) for a, b in pts], teinte(c, -.05), vers=(0, 0, 1), nom="porte")
        cadre(m, pts, .14, .03, .14, encadre)
        if imposte:
            m.plaque([(-l / 2, hv, .06)] + [(l / 2, hv, .06)] + [(a, b, .06) for a, b in pts[2:]], VITRE, "lumiere", (0, 0, 1), nom="imposte")
            m.boite(0, hv - .05, .06, l, .1, .1, encadre, b=0, sans="rgd", nom="traverse")
        m.boite(0, .02, .05, .05, hv - .07, .05, teinte(c, -.35), b=0, sans="rb", nom="battant")
        for s in (-1, 1):
            for a, b in ((.08, .4), (.48, .9)): m.boite(s * l / 4, hv * a, .045, l * .32, hv * (b - a), .05, teinte(c, .14), b=0, sans="r", nom="panneau")
        m.boule(.12, hv * .44, .12, .05, OR, 6, 4)
        for i in range(marches):
            hh = .16
            m.boite(0, -hh * (i + 1) - .015, .22 + .16 * i, l + .5 + .3 * i, hh - .004 * i, .44 + .32 * i, pierre, b=0, sans="rb", nom="marche")


def colombage(m, x, y, l, h, c, travees, e=.17, ep=.07, bords=True):
    """Pan de bois posé sur un mur. travees : liste de motifs « x », « / », « \\ », « | », « k », « v », « u » (allège) ou « »."""
    n = len(travees); pas = l / n
    with m.place(x, y):
        for q in ((0, h - e) if bords else ()): m.boite(0, q, ep / 2, l + e * .4, e, ep, c, b=0, sans="r", nom="sabliere")
        for i in range(n + 1): m.boite(-l / 2 + pas * i, e * .9, ep / 2 - .008, e, h - e * 1.8, ep, c, b=0, sans="rbh", nom="poteau")
        for i, t in enumerate(travees):
            a, b = -l / 2 + pas * i + e / 2, -l / 2 + pas * (i + 1) - e / 2; y0, y1 = e, h - e; mx = (a + b) / 2
            def d(xa, ya, xb, yb, ee=.13, z=ep / 2 - .022): m.barre((xa, ya, z), (xb, yb, z), ep, ee, c, haut=(-(yb - ya), xb - xa, 0), sans="ar", nom="echarpe")
            if t == "x": d(a, y0, b, y1); d(a, y1, b, y0, z=ep / 2 - .03)
            elif t == "/": d(a, y0, b, y1)
            elif t == "\\": d(a, y1, b, y0)
            elif t == "|": m.boite(mx, y0 - .02, ep / 2 - .012, .13, y1 - y0 + .04, ep, c, b=0, sans="rbh", nom="potelet")
            elif t == "k": d(a, (y0 + y1) / 2, b, y1); d(a, (y0 + y1) / 2, b, y0, z=ep / 2 - .03)
            elif t == "v": d(mx, y0, a, y1); d(mx, y0, b, y1, z=ep / 2 - .03)
            elif t in ("u", "ux"):
                m.boite(mx, h * .36 - .05, ep / 2 - .012, b - a + .04, .13, ep, c, b=0, sans="rgd", nom="lisse")
                if t == "ux": d(a, y0, b, h * .36); d(a, h * .36, b, y0, z=ep / 2 - .03)
                else: m.boite(mx, y0 - .02, ep / 2 - .016, .11, h * .36 - y0 + .04, ep, c, b=0, sans="rbh", nom="potelet")


def colombage_pignon(m, x, y, l, h, c, n=4, e=.17, ep=.07, entrait=.45, eventail=False):
    """Pan de bois d'un pignon triangulaire (base l, hauteur h)."""
    with m.place(x, y):
        m.boite(0, 0, ep / 2, l - e * .5, e, ep, c, b=0, sans="r", nom="sabliere")
        lim = lambda q: h * (1 - abs(q) / (l / 2)) - .06
        if entrait: m.boite(0, h * entrait, ep / 2 - .004, l * (1 - entrait) - .1, .14, ep, c, b=0, sans="r", nom="entrait")
        m.boite(0, e * .8, ep / 2 - .01, e, h - e, ep, c, b=0, sans="rbh", nom="poincon")
        if eventail:
            for a in (28, 58):
                for s in (-1, 1):
                    r = min(h * .8, .92 / (math.sin(math.radians(a)) / (l / 2) + math.cos(math.radians(a)) / h)); q = math.radians(a) * s
                    m.barre((0, e * .5, ep / 2 - .02), (r * math.sin(q), e * .5 + r * math.cos(q), ep / 2 - .02), ep, .13, c, haut=(math.cos(q), -math.sin(q), 0), sans="ar", nom="eventail")
        else:
            for i in range(1, n):
                q = l / 2 * i / n
                for s in (-1, 1): m.boite(s * q, e * .8, ep / 2 - .014, .13, lim(q) - e * .8 + .02, ep, c, b=0, sans="rbh", nom="potelet")


def couvre(m, polys, x, y, z, c, ry=0, **o):
    with m.place(x, y + .15, z, ry=ry): m.toit(polys, c, **o)


def corps(m, x, y, z, l, h, p, c, b=.05):
    m.boite(x, y, z, l, h, p, c, b=b, sans="bh", nom="mur")


def soubassement(m, x, z, l, p, h=.55, c=PIERRE2):
    m.boite(x, 0, z, l + .14, h, p + .14, c, b=.06, sans="b", nom="soubassement")


def bandeau(m, x, y, z, l, p, c=PIERRE, h=.18, s=.1):
    m.boite(x, y, z, l + 2 * s, h, p + 2 * s, c, b=.03, nom="bandeau")


def chaines(m, x, y, z, l, p, h, c=PIERRE, hb=.34, faces=((1, 1), (-1, 1), (1, -1), (-1, -1))):
    """Chaînes d'angle : pierres en harpe aux coins d'un mur."""
    n = max(2, round(h / hb)); hb = h / n
    for sx, sz in faces:
        for i in range(n):
            a, b = (.46, .3) if i % 2 else (.3, .46)
            m.boite(x + sx * (l / 2 - a / 2 + .045), y + hb * i + .015, z + sz * (p / 2 - b / 2 + .045), a, hb - .03, b, c if i % 2 else teinte(c, -.05), b=0, sans="bh", nom="chaine")


def cheminee(m, x, y, z, l=.9, p=.6, h=2, c=BRIQUE, pots=2):
    m.boite(x, y, z, l, h, p, c, b=.04, sans="bh", nom="souche")
    m.boite(x, y + h * .55, z, l + .08, .12, p + .08, PIERRE, b=0, nom="cordon")
    m.boite(x, y + h - .02, z, l + .22, .2, p + .22, PIERRE, b=.04, nom="couronne")
    for i in range(pots): m.cyl(x + (i - (pots - 1) / 2) * .36, y + h + .16, z, .13, .34, 7, TUILE, r2=.1, nom="mitron")


def epi(m, x, y, z, e=1, c=OR, base=ARDOISE):
    """Épi de faîtage."""
    m.revolution(x, y, z, [(.15 * e, -.1 * e), (.11 * e, .14 * e), (.05 * e, .22 * e), (.16 * e, .45 * e), (.045 * e, .66 * e), (.075 * e, .8 * e), (0, 1.35 * e)], 6, [base, base, c, c, c, c], lisse=60, nom="epi")


def fleche(m, x, y, z, r, h, c, n=8, rangs=7, evase=.22, angle=22.5, e_epi=1, rive=BLANC, c_epi=OR):
    """Toit pointu de tourelle, un peu évasé en bas, avec son épi."""
    R = lambda t: r * ((1 - t) * (1 - evase) + (1 - t) ** 4 * evase)
    pr, cs = [(0, 0), (r, 0), (r + .02, .14)], [teinte(rive, -.25), rive]
    for i in range(rangs):
        a, b = i / rangs, (i + 1) / rangs
        if i: pr.append((R(a) + .07 * (1 - a * .5), .14 + a * h - .02)); cs.append(teinte(c, -.28))
        pr.append((max(.03, R(b)), .14 + b * h)); cs.append(teinte(c, .07 if i % 2 else -.04))
    m.revolution(x, y, z, pr, n, cs, lisse=0 if n <= 8 else 50, angle=angle, nom="fleche")
    epi(m, x, y + .14 + h - .12, z, e_epi, c_epi)


def lucarne(m, x, y, z, l=1.3, h=1.3, p=2, toit=ARDOISE, mur=ENDUIT, bois=BLANC, ry=0, arc=0, h_toit=.9):
    with m.place(x, y, z, ry=ry):
        m.boite(0, 0, -p / 2, l, h, p, mur, b=.03, sans="bhr", nom="lucarne")
        m.prisme([(-l / 2, h), (l / 2, h), (0, h + h_toit)], -p, 0, mur, sans="r", nom="lucarne")
        with m.place(0, 0, 0): fenetre(m, 0, .18, l * .58, h - .3, c=bois, arc=arc, appui=None, nx=2, ny=2, w=.09)
        couvre(m, deux_pans(p, l, h_toit, .22, .2), 0, h - .02, -p / 2, toit, ry=90, rangs=4, rive=bois, ep=.12, l_rive=.1, h_rive=.2, l_faite=.13)
        epi(m, 0, h + h_toit + .16, .12, .55)


def rambarde(m, x0, z0, x1, z1, h, c, pas=.24, style="barreaux", poteaux=True, e=.09):
    """Garde-corps de bois entre deux points du plancher."""
    a, b = Vector((x0, 0, z0)), Vector((x1, 0, z1)); L = (b - a).length; d = (b - a) / L
    H = Vector((0, 1, 0))
    m.barre(a + H * h, b + H * h, .13, .1, c, nom="main")
    m.barre(a + H * .14, b + H * .14, .07, .08, c, nom="lisse")
    if style == "barreaux":
        n = max(1, round(L / pas))
        for i in range(n):
            q = a + d * L * (i + .5) / n
            m.cyl(q.x, .16, q.z, .038, h - .2, 4, c, haut=False, lisse=0, angle=45 + math.degrees(math.atan2(d.x, d.z)), nom="barreau")
    else:
        n = max(1, round(L / (h * .95)))
        for i in range(n):
            p, q = a + d * L * i / n, a + d * L * (i + 1) / n; mi = (p + q) / 2
            m.barre(p + H * .18, q + H * (h - .05), .05, .07, c, haut=(0, 1, 0), sans="ar", nom="croix"); m.barre(p + H * (h - .05), q + H * .18, .045, .07, c, sans="ar", nom="croix")
            if style == "soleil": m.boule(mi.x, h * .52, mi.z, .11, c, 5, 3)
            if i: m.boite(p.x, .1, p.z, .07, h - .1, .07, c, b=0, sans="bh", nom="montant")
    if poteaux:
        for q in (a, b): m.boite(q.x, 0, q.z, .13, h + .14, .13, c, b=.025, nom="poteau")


def balcon(m, x, y, l, p, c=BLANC, h=.95, style="barreaux", plancher=BOISCLAIR, consoles=3, pas=.24):
    """Balcon de bois accroché au mur."""
    with m.place(x, y):
        m.boite(0, -.18, p / 2, l, .18, p, plancher, b=.03, sans="r", nom="plancher")
        m.boite(0, -.3, p - .1, l - .06, .13, .14, c, b=0, sans="r", nom="solive")
        q = .08
        rambarde(m, -l / 2 + q, p - q, l / 2 - q, p - q, h, c, pas, style)
        for s in (-1, 1): rambarde(m, s * (l / 2 - q), .02, s * (l / 2 - q), p - q, h, c, pas, style, poteaux=False)
        for i in range(consoles):
            xx = -l / 2 + .25 + (l - .5) * i / max(1, consoles - 1)
            m.barre((xx, -.95, .05), (xx, -.24, p - .18), .12, .13, c, haut=(0, 1, -1), sans="ar", nom="console")
            m.boite(xx, -1.05, .065, .125, .85, .13, c, b=0, sans="r", nom="console")


def bow(m, x, y, l, p, h, mur=ENDUIT, bois=BLANC, toit=ARDOISE, etages=1, h_toit=.8, hf=1.35, allege=.75, colombes=None):
    """Bow-window à trois pans, sur un ou plusieurs niveaux de hauteur h."""
    q = min(p, l * .28); pts = [(-l / 2, 0), (-l / 2 + q, p), (l / 2 - q, p), (l / 2, 0)]
    with m.place(x, y):
        H = h * etages
        v = [(a, t, b) for t in (0, H) for a, b in pts]
        m.ajoute(v, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 2, 1, 0]], mur, oriente=False, nom="bow")
        for a in (1, 2): m.cyl(pts[a][0], 0, pts[a][1] - .01, .09, H, 6, bois, haut=False, nom="montant")
        for e in range(etages + 1):
            s = 1.07; k = [(a * s, b + .08) for a, b in pts[1:3]]; k = [(pts[0][0] * 1.04, 0)] + k + [(pts[3][0] * 1.04, 0)]
            with m.place(0, h * e - (.18 if e else .02), 0):
                vv = [(a, t, b) for t in (0, .2) for a, b in k]
                m.ajoute(vv, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [4, 5, 6, 7], [3, 2, 1, 0]], bois, oriente=False, nom="corniche")
        for e in range(etages):
            for i in range(3):
                a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0)); c = (a + b) / 2; L = (b - a).length; ang = math.degrees(math.atan2(-(b - a).y, (b - a).x))
                with m.place(c.x, h * e + allege, c.y, ry=ang):
                    fenetre(m, 0, 0, max(.35, L - .5), hf, c=bois, appui=None, nx=2 if L > 1.1 else 1, ny=2, w=.09)
                    if colombes and L > .9:
                        colombage(m, 0, -allege + .2, L - .1, allege - .28, colombes, ["x"] * (2 if L > 1.6 else 1), e=.09, ep=.05)
        if toit:
            k = [(pts[0][0] * 1.12, 0)] + [(a * 1.12, b + .2) for a, b in pts[1:3]] + [(pts[3][0] * 1.12, 0)]
            t = [(pts[0][0] * .45, 0), (pts[3][0] * .45, 0)]
            K = [Vector((a, H + .02, b)) for a, b in k]; T = [Vector((a, H + h_toit, .0)) for a, b in t]
            m.toit([[K[0], K[1], T[0]], [K[1], K[2], T[1], T[0]], [K[2], K[3], T[1]]], toit, rangs=4, ep=.12, rive=bois, l_rive=.02, h_rive=.02, l_faite=.1)


def marquise(m, x, y, l, p, c=EAU, bois=BLANC, h=.55):
    """Petit auvent au-dessus d'une porte, sur deux consoles."""
    with m.place(x, y):
        m.toit([[(-l / 2, 0, p), (l / 2, 0, p), (l / 2, h, 0), (-l / 2, h, 0)]], c, rangs=3, ep=.1, rive=bois, l_rive=.1, h_rive=.18)
        for s in (-1, 1): m.barre((s * (l / 2 - .15), -.65, .04), (s * (l / 2 - .15), .02, p - .2), .1, .11, bois, haut=(0, 1, -1), sans="ar", nom="console")


def lambrequin(m, x, y, l, c, h=.22, pas=.28, z=0, rond=True):
    """Frise de bois découpée qui pend sous un bord de toit ou de store."""
    n = max(1, round(l / pas)); q = l / n
    for i in range(n):
        a = x - l / 2 + q * i; k = c[i % len(c)] if isinstance(c, list) else c
        p = [(a, y, z), (a, y - h * .55, z), (a + q * .2, y - h * .9, z), (a + q * .5, y - h, z), (a + q * .8, y - h * .9, z), (a + q, y - h * .55, z), (a + q, y, z)] if rond else [(a, y, z), (a + q / 2, y - h, z), (a + q, y, z)]
        m.plaque(p, k, vers=(0, 0, 1), deux=True, nom="frise")
