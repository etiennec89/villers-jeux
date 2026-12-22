"""L'église Saint-Martin de Villers-sur-Mer (néo-gothique, 1872-1898), pièce maîtresse de la ville.

Documenté : plan en croix latine, calcaire de Caen, clocher de 35 m, 51 verrières (il y en a bien 51 ici), toits d'ardoise ;
pignon du transept (grand arc, rosace, 5 lancettes, croix), chevet polygonal à deux niveaux avec balustrade ajourée, gâbles,
contreforts à pinacles et petite porte rouge de la sacristie d'après outils/maquettes/rue2.html, calée sur une photo.
Interprété : la façade du clocher-porche et sa flèche. L'emprise au sol est réduite, la hauteur est gardée.
Nœuds animables : « cloche » (tourne autour de x à son point d'accroche), « portail_G » et « portail_D » (tournent autour de y)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import *

m = Modele("eglise", ombre=3.2, force_ombre=.5, graine=11)
P, PC, PO, AR, AC = "pierre", "pierre_claire", "pierre_ombre", "ardoise", "ardoise_claire"
VERRE = ["#2f62b0", "#c43347", "#efb53a", "#2f8f72", "#7a4fa8", "#3f8fd0"]
vitraux = 0
HB, HN, HF = 5.6, 11.2, 16.8          # hauteurs : bas-côtés, murs de la nef, faîtage


def vitrail(x, y, z, l, h, rangs=4, cols=2, c=.16, archivolte=True, appui=True, pointe=1.0, decal=0):
    """Baie en ogive : encadrement, verres colorés sertis de plomb."""
    global vitraux; vitraux += 1
    with m.a(x, y, z):
        d = ogive(l, h, 4, pointe); m.plat(d, .03, "#27303f"); m.cadre(grossir(d, c), d, 0, .2, PC)
        e = .035; g = grossir(d, -.03)
        for r in range(rangs):
            for k in range(cols):
                q = g
                for axe, s, s2 in ((1, h * r / rangs + e, h * (r + 1) / rangs - e), (0, -l / 2 + l * k / cols + e, -l / 2 + l * (k + 1) / cols - e)): q = decoupe(decoupe(q, axe, s, 1), axe, s2, -1)
                if len(q) > 2: m.plat(q, .07, VERRE[(r * 2 + k * 3 + decal + (r * k)) % 6], lum=True)
        if cols > 1: m.boite(0, 0, .1, .07, h * .8, .1, PC, bas=False)
        if archivolte: m.cadre(grossir(ogive(l, h, 4, pointe), c + .16), grossir(d, c + .02), 0, .11, PO, ouvert=True, bas=0)
        if appui: m.boite(0, -c - .16, .14, l + 2 * c + .3, .2, .34, PC, biseau=.05)


def rosace(y, z, r):
    global vitraux; vitraux += 1
    with m.a(0, y, z):
        m.cadre(cercle(r + .32, 24), cercle(r, 24), 0, .3, PC); m.cadre(cercle(r + .5, 24), cercle(r + .34, 24), 0, .16, PO); m.plat(cercle(r, 24), .03, "#27303f")
        for k in range(12):
            a = k * math.pi / 6 + math.pi / 12; cx, cy = math.cos(a) * r * .735, math.sin(a) * r * .735; q = r * .185
            m.plat(cercle(q, 8, cx, cy), .08, VERRE[k % 4], lum=True); m.cadre(cercle(q * 1.22, 8, cx, cy), cercle(q, 8, cx, cy), .03, .17, PC)
        for k in range(6):
            a = k * math.pi / 3; b = a + math.pi / 6; cx, cy = math.cos(a) * r * .33, math.sin(a) * r * .33; q = r * .15
            m.plat(cercle(q, 8, cx, cy), .08, VERRE[(k + 2) % 6], lum=True); m.cadre(cercle(q * 1.25, 8, cx, cy), cercle(q, 8, cx, cy), .03, .17, PC)
            m.barre((math.cos(b) * r * .12, math.sin(b) * r * .12, .1), (math.cos(b) * r * .52, math.sin(b) * r * .52, .1), .09, .12, PC)
        m.plat(cercle(r * .13, 8), .12, "#efb53a", lum=True)


def fleuron(x, y, z, r, c=PC):
    m.revolution([(r * .45, 0), (r * .35, r * .5), (r, r * 1.1), (r * .5, r * 1.7), (0, r * 2.6)], c, 6, x, y, z, lisse=False)


def pinacle(x, y0, z, y1, r=.4, pointe=3.6):
    """Fût carré jusqu'à y1, corniche, pyramide et fleuron."""
    m.boite(x, y0, z, 2 * r, y1 - y0, 2 * r, P, bas=False); m.boite(x, y1 - .1, z, 2 * r + .22, .22, 2 * r + .22, PC, biseau=.06)
    q = lambda e, y: [(x - e, y, z - e), (x + e, y, z - e), (x + e, y, z + e), (x - e, y, z + e)]
    m.loft([q(r * .92, y1 + .12), q(r * .12, y1 + .12 + r * pointe)], PC, bas=False)
    for s in (-1, 1):
        for d in ((s, 0), (0, s)):                                     # petits gâbles au pied de la pyramide
            with m.a(x + d[0] * r, y1 + .12, z + d[1] * r, ry=math.degrees(math.atan2(d[0], d[1]))): m.extrusion([(-r * .8, 0), (r * .8, 0), (0, r * 1.5)], -r * .5, .05, P, dos=False)
    fleuron(x, y1 + .1 + r * pointe, z, r * .34)


def contrefort(x, z, ry, l, etages, y0=0.0, sommet=None):
    """Adossé à un mur dont la face est en z local 0 ; etages = [(hauteur du haut, saillie)] ; sommet = hauteur du pinacle."""
    with m.a(x, 0, z, ry=ry):
        if y0 == 0: m.boite(0, 0, etages[0][1] / 2, l + .24, .9, etages[0][1] + .24, PO, biseau=.1)
        for i, (h, d) in enumerate(etages):
            d2 = etages[i + 1][1] if i + 1 < len(etages) else (.05 if sommet is None else d); w = l / 2 * (1 - .07 * i)
            m.loft([[(-w, y, -.05), (w, y, -.05), (w, y, dd), (-w, y, dd)] for y, dd in ((y0, d), (h - (.55 if d2 < d else 0), d), (h, d2))], P, bas=False, haut=sommet is not None and i == len(etages) - 1)
            if d2 < d: m.boite(0, h - .68, d / 2 + .02, 2 * w + .14, .14, d + .12, PC)
            y0 = h
    if sommet:
        a = math.radians(ry); pinacle(x + math.sin(a) * etages[-1][1] / 2, etages[-1][0] - .02, z + math.cos(a) * etages[-1][1] / 2, sommet, l * .38)


def balustrade(a, b, y, h=.95, pas=.78, r=.09):
    """Balustrade ajourée (quatre-feuilles simplifiés en anneaux) entre deux points au sol."""
    (x0, z0), (x1, z1) = a, b; L = math.hypot(x1 - x0, z1 - z0); n = max(1, round(L / pas)); ry = math.degrees(math.atan2(-(z1 - z0), x1 - x0))
    with m.a((x0 + x1) / 2, y, (z0 + z1) / 2, ry=ry):
        m.boite(0, 0, 0, L, .16, .3, PC, bas=False); m.boite(0, h - .16, 0, L + .1, .18, .34, PC, biseau=.05); p = L / n; R = (h - .3) / 2
        for i in range(n):
            cx = -L / 2 + p * (i + .5); m.cadre(cercle(p / 2 * 1.0, 8, cx, .16 + R, math.pi / 8), cercle(p / 2 * .62, 8, cx, .16 + R, math.pi / 8), -r, r, P, dos=True)


def pierres(l, y0, y1, n, vides=()):
    """Quelques pierres apparentes, plus claires ou plus foncées, posées sur un mur en évitant les baies (x0, y0, x1, y1)."""
    pris = list(vides)
    for _ in range(n * 6):
        if n <= 0: break
        w, h = m.rnd.uniform(.5, .95), .3; x = m.rnd.uniform(-l / 2 + w / 2, l / 2 - w / 2); y = y0 + .4 * m.rnd.randrange(0, max(1, int((y1 - y0) / .4))); q = (x - w / 2 - .06, y - .02, x + w / 2 + .06, y + h + .02)
        if any(q[0] < v[2] and q[2] > v[0] and q[1] < v[3] and q[3] > v[1] for v in pris): continue
        pris.append(q); n -= 1; m.boite(x, y, .0, w, h, .09, m.rnd.choice([melange(P, PO, .55), melange(P, PC, .8), melange(P, PO, .3)]))


def ardoises(a, b, c, d, n, ep=.05):
    """Rangs d'ardoises sur un pan de toit plan : a→b le long de l'égout, d→c le long du faîte."""
    a, b, c, d = map(Vector, (a, b, c, d)); nr = (b - a).cross(d - a).normalized(); nr = -nr if nr.y < 0 else nr
    for k in range(1, n):
        t, u = k / n, k / n + .3 / n; q = lambda s: (a.lerp(d, s), b.lerp(c, s)); A, B = q(t); A2, B2 = q(u)
        if (A - B).length < .25: continue
        m.loft([[tuple(A), tuple(A + nr * ep), tuple(A2)], [tuple(B), tuple(B + nr * ep), tuple(B2)]], AC)


def pan(q, ep=.22):
    """Pan de toit épais à 4 points (égout a, b ; faîte c, d)."""
    m.loft([[(x, y, z) for x, y, z in q], [(x, y - ep, z) for x, y, z in q]], AR)


# ================================================================= bâti (z du chevet au portail, recentré à la fin)
with m.a(0, 0, 1.0):
    # --- soubassement et bas-côtés
    for s in (-1, 1):
        m.boite(s * 6.1, 0, 5.2, 3.2, HB, 10.6, P); m.boite(s * 6.1, 0, 5.2, 3.5, .8, 10.9, PO, biseau=.12)
        m.boite(s * 6.1, HB - .28, 5.2, 3.5, .3, 10.9, PC, biseau=.08); balustrade((s * 7.7, 10.4), (s * 7.7, .1), HB); balustrade((s * 4.6, 10.4), (s * 7.7, 10.4), HB)
        q = [(s * 7.45, HB + .05, 10.3), (s * 7.45, HB + .05, 0), (s * 4.4, HB + 1.15, 0), (s * 4.4, HB + 1.15, 10.3)]; pan(q); ardoises(*q, 4)
        with m.a(s * 7.7, 0, 5.2, ry=s * 90):
            for k in (-1, 0, 1): vitrail(k * 3.4, 1.7, 0, 1.45, 3.0, 4, 2, decal=k + 1)
            pierres(10, 1.0, 5.1, 26, [(k * 3.4 - 1.2, 1.2, k * 3.4 + 1.2, 5.2) for k in (-1, 0, 1)] + [(k * 3.4 + 1.2, 0, k * 3.4 + 2.2, 6) for k in (-2, -1, 0, 1)])
        for z in (10.05, 6.9, 3.5): contrefort(s * 7.65, z, s * 90, .85, [(3.0, 1.15), (HB + .1, .75)], sommet=HB + 1.7)
        with m.a(s * 6.1, 0, 10.5): vitrail(.1 * s, 1.7, 0, 1.2, 2.8, 4, 2, decal=3); pierres(2.9, 1, 5, 6, [(-1.1, 1.2, 1.2, 5)])
        # --- nef : fenêtres hautes et leurs gâbles
        with m.a(s * 4.5, 0, 5.2, ry=s * 90):
            for k in (-1, 0, 1):
                vitrail(k * 3.4, 7.25, 0, 1.5, 3.1, 4, 2, decal=k + 4)
                m.extrusion([(k * 3.4 - 1.25, HN - .5), (k * 3.4 + 1.25, HN - .5), (k * 3.4, HN + 2.1)], -.7, .28, P, biseau=.05); m.plat(cercle(.24, 8, k * 3.4, HN + .82), .31, VERRE[(k + 1) % 6], lum=True)
                for t in (-1, 1): m.barre((k * 3.4 + t * 1.42, HN - .55, .12), (k * 3.4, HN + 2.32, .12), .2, .5, PC)
                fleuron(k * 3.4, HN + 2.25, .1, .16)
            pierres(10, 6.9, 10.6, 16, [(k * 3.4 - 1.2, 6.8, k * 3.4 + 1.2, 11) for k in (-1, 0, 1)])
        for z in (6.9, 3.5): contrefort(s * 4.45, z, s * 90, .6, [(HN - .2, .55)], y0=HB + .5, sommet=HN + 1.0)
    m.boite(0, 0, -.7, 9, HN, 22.6, P); m.boite(0, HN - .25, -.7, 9.5, .34, 22.7, PC, biseau=.08)
    # --- toits de la croix latine
    m.toit(0, HN + .08, -.65, 9.9, HF - HN, 22.7, AR, faitage="z", rive=.16)
    for s in (-1, 1): ardoises((s * 4.95, HN + .25, 10.7), (s * 4.95, HN + .25, -12), (0, HF + .08, -12), (0, HF + .08, 10.7), 9)
    m.toit(0, HN + .08, -4, 22.6, HF - HN, 8.8, AR, faitage="x", rive=.16)
    for s in (-1, 1):
        for t in (-1, 1): ardoises((s * 11.0, HN + .25, -4 + t * 4.4), (s * 4.6, HN + .25, -4 + t * 4.4), (0, HF + .08, -4), (s * 11.0, HF + .08, -4), 9)
    for i in range(20): m.cone(0, HF + .1, 10.2 - i * 1.13, .13, .42, AC, 4, lisse=False)
    for i in range(18): m.cone(-10.2 + i * 1.2, HF + .1, -4, .13, .42, AC, 4, lisse=False)
    m.revolution([(1.0, -.6), (.8, .5), (.95, .55), (.62, 1.0), (.5, 1.9), (.7, 2.0), (.1, 5.0)], AR, 8, 0, HF - .1, -4, lisse=False); m.boite(0, HF + 4.8, -4, .1, 1.1, .1, "or"); m.boite(0, HF + 5.35, -4, .55, .1, .1, "or")   # épi de la croisée

    # --- transept : le pignon de la photo, des deux côtés
    m.boite(0, 0, -4, 22, HN, 8, P); m.boite(0, 0, -4, 22.3, .8, 8.3, PO, biseau=.12)
    for t in (-1, 1): m.boite(0, HN - .25, -4 + t * 4.0, 22, .34, .5, PC, biseau=.08)
    for s in (-1, 1):
        with m.a(s * 11.0, 0, -4, ry=s * 90):
            m.extrusion([(-4, 0), (4, 0), (4, HN + .2), (0, HF + .7), (-4, HN + .2)], -.5, .5, P); m.boite(0, 0, .5, 8.3, .8, .5, PO, biseau=.12)
            m.cadre(ogive(6.7, 11.6, 8, .85, 1.0), ogive(5.9, 11.1, 8, .85, 1.0), .5, .95, PC, ouvert=True, bas=.8); m.cadre(ogive(5.88, 11.08, 8, .85, 1.0), ogive(5.4, 10.75, 8, .85, 1.0), .5, .72, PO, ouvert=True, bas=.8)
            rosace(9.0, .5, 1.62)
            for k in range(-2, 3): vitrail(k * 1.04, 2.0, .5, .72, 4.6 - abs(k) * .42, 6, 1, .1, archivolte=False, appui=False, decal=k + 2)
            m.boite(0, 1.62, .62, 5.7, .24, .42, PC, biseau=.06); vitrail(0, 12.6, .5, .62, 1.9, 3, 1, .13, appui=False)
            for t in (-1, 1): m.barre((t * 4.35, HN + .05, .05), (t * .05, HF + .95, .05), .42, 1.3, PC)
            for t in (-1, 1): m.cylindre(t * 2.98, 1.0, .72, .12, 6.4, PC, 6)
            m.boite(0, HF + .8, .05, .7, .5, .7, PC, biseau=.08); m.boite(0, HF + 1.2, .05, .26, 1.9, .26, PC); m.boite(0, HF + 2.1, .05, 1.2, .26, .24, PC)
            pierres(7.4, 1.0, 10.8, 14, [(-3.45, 0, 3.45, 12.5)])
        for t in (-1, 1):
            contrefort(s * 11.45, -4 + t * 3.68, s * 90, 1.0, [(4.2, 1.4), (8.0, 1.0), (HN - .4, .8)], sommet=HN + 1.5)
            contrefort(s * 10.9, -4 + t * 3.95, 0 if t > 0 else 180, .9, [(4.2, 1.1), (HN - 1.0, .7)])
            with m.a(s * 9.15, 0, -4 + t * 4, ry=0 if t > 0 else 180): vitrail(-.1 * s * t, 3.4, 0, 1.4, 6.6, 7, 2, decal=2 + t); pierres(2.6, 1.0, 10, 8, [(-1.15, 3, 1.15, 10.6)])

    # --- chœur et chevet polygonal à 5 pans, déambulatoire à balustrade
    pt = lambda r, k, dz=-12: (r * math.cos(k * math.pi / 5), dz - r * math.sin(k * math.pi / 5))
    haut = [pt(4.5, k) for k in range(6)]; bas_ = [pt(7.7, k) for k in range(6)]
    def pans(r): return [(r, -7.6)] + [pt(r, k) for k in range(6)] + [(-r, -7.6)]
    m.prisme(pans(7.7), 0, HB, P); m.prisme(pans(7.86), 0, .8, PO); m.prisme(pans(7.86), HB - .28, HB + .02, PC); m.prisme(haut, 0, HN, P); m.prisme(pans(4.72), HN - .25, HN + .09, PC)
    A, B = pans(7.45), pans(4.4)
    for i in range(7): q = [(A[i][0], HB + .05, A[i][1]), (A[i + 1][0], HB + .05, A[i + 1][1]), (B[i + 1][0], HB + 1.15, B[i + 1][1]), (B[i][0], HB + 1.15, B[i][1])]; pan(q); ardoises(*q, 4); balustrade(pans(7.7)[i], pans(7.7)[i + 1], HB)
    T = [pt(4.95, k) for k in range(6)]; m.loft([[(x, HN + .09, z) for x, z in T], [(x, HN + .25, z) for x, z in T], [(0, HF + .08, -12)] * 6], AR)
    for i in range(5): ardoises((T[i][0], HN + .25, T[i][1]), (T[i + 1][0], HN + .25, T[i + 1][1]), (0, HF + .08, -12), (0, HF + .08, -12), 9)
    fleuron(0, HF + .1, -12, .32)
    for i in range(5):
        a = (i + .5) * math.pi / 5; r1, r2 = 7.7 * math.cos(math.pi / 10), 4.5 * math.cos(math.pi / 10); ry = math.degrees(math.atan2(math.cos(a), -math.sin(a)))
        with m.a(math.cos(a) * r1, 0, -12 - math.sin(a) * r1, ry=ry): vitrail(0, 1.6, 0, 1.6, 3.2, 4, 2, decal=i); pierres(3.4, 1, 5.1, 9, [(-1.3, 1.1, 1.3, 5.3)])
        with m.a(math.cos(a) * r2, 0, -12 - math.sin(a) * r2, ry=ry):
            vitrail(0, 7.25, 0, 1.3, 3.1, 4, 2, decal=i + 3); m.extrusion([(-1.1, HN - .5), (1.1, HN - .5), (0, HN + 2.1)], -.7, .28, P, biseau=.05); m.plat(cercle(.22, 8, 0, HN + .82), .31, VERRE[i], lum=True)
            for t in (-1, 1): m.barre((t * 1.25, HN - .55, .12), (0, HN + 2.32, .12), .2, .5, PC)
            fleuron(0, HN + 2.25, .1, .16)
    for k in range(6):
        x, z = pt(1, k, 0); ry = math.degrees(math.atan2(x, z)); contrefort(7.55 * x, -12 + 7.55 * z, ry, .95, [(3.0, 1.2), (HB + .1, .85)], sommet=HB + 1.9); contrefort(4.4 * x, -12 + 4.4 * z, ry, .55, [(HN - .2, .5)], y0=HB + .5, sommet=HN + 1.0)
    for s in (-1, 1):
        with m.a(s * 4.5, 0, -10, ry=s * 90): vitrail(0, 7.25, 0, 1.4, 3.1, 4, 2, decal=1)
    with m.a(-7.7, 0, -10.0, ry=-90): vitrail(0, 1.6, 0, 1.6, 3.2, 4, 2, decal=5)

    # --- sacristie et sa petite porte rouge
    with m.a(9.0, 0, -10.6, ry=90):
        m.boite(0, 0, 0, 3.4, 3.3, 3.4, P); m.boite(0, 0, 0, 3.65, .5, 3.65, PO, biseau=.1)
        m.extrusion([(-1.7, 3.3), (1.7, 3.3), (0, 5.2)], -1.7, 1.7, P)
        for t in (-1, 1):
            q = [(t * 2.05, 3.02, 2.0), (t * 2.05, 3.02, -1.7), (0, 5.32, -1.7), (0, 5.32, 2.0)]; pan(q, .16); ardoises(*q, 4, .04)
        m.porte(-.35, .3, 1.7, 1.25, 2.35, "rouge", PC, "ogive", c=.2, ep=.2); m.boite(-.35, 0, 2.25, 2.1, .3, 1.1, "pave", biseau=.05); fleuron(0, 5.25, 1.85, .16)
        m.boite(-.35 + .95, 2.0, 1.85, .2, .32, .2, "lampe", lum=True); m.boite(-.35 + .95, 2.3, 1.85, .28, .08, .28, "noir")
        with m.a(1.7, 0, 0, ry=90): vitrail(0, 1.2, 0, .8, 1.5, 3, 1, .12)

    # ================================================================= clocher-porche
    TZ, W = 13.5, 3.2; F = TZ + W; Y1, Y2, Y3 = 9.4, 13.4, 20.2
    with m.a(0, 0, TZ):
        # porche creusé dans la base : mur de face percé, fond chaud
        arc = ogive(3.0, 5.0, 6, .9); trou = [(-W, 0)] + [arc[0]] + arc[:1:-1] + [arc[1]] + [(W, 0), (W, Y1), (-W, Y1)]
        m.boite(0, 0, -.9, 2 * W, Y1, 2 * W - 1.8, P); m.extrusion(trou, W - 1.9, W, P, dos=False)
        m.plat(rect(3.4, 4.9, .2), W - 1.78, "#f2c877", lum=True); m.boite(0, 0, W - 1.0, 3.0, .32, 2.0, "pave")
        for i, r in enumerate((.5, 1.0)): m.plat(cintre(3.0 - r * 1.8, 4.3 - r * 1.3, 6, y0=.3), W - 1.76 + i * .03, ("#e0a95a", "#fff0c4")[i], lum=True)     # perspective de nef éclairée
        for i, (g, e, c) in enumerate(((.95, .42, PC), (.62, .3, PO), (.3, .16, PC))):                          # archivoltes en retrait
            m.cadre(grossir(arc, g), grossir(arc, g - .3), W - .02, W + e, c, ouvert=True, bas=0)
        m.extrusion(decoupe(arc, 1, 3.35, 1), W - .75, W - .42, P); m.boite(0, 3.2, W - .55, 3.0, .28, .5, PC, biseau=.06)    # tympan et linteau
        m.cadre(cercle(.52, 10, 0, 4.08), cercle(.38, 10, 0, 4.08), W - .42, W - .3, PC); m.boite(0, 3.78, W - .4, .13, .62, .12, "or"); m.boite(0, 4.08, W - .4, .42, .13, .12, "or")
        for t in (-1, 1):                                                                                        # colonnettes
            for i, xx in enumerate((1.72, 2.05, 2.38)): m.cylindre(t * xx, .55, W + .12 + i * .11, .13, 2.5, PC, 7); m.boite(t * xx, 3.0, W + .12 + i * .11, .36, .22, .36, PO, biseau=.05); m.boite(t * xx, .3, W + .12 + i * .11, .36, .28, .36, PO, biseau=.05)
        # gâble du portail
        for t in (-1, 1):
            m.barre((t * 3.0, 4.9, W + .28), (0, 8.95, W + .28), .3, .56, PC)
            for k in range(1, 6): m.boule(t * 3.0 * (1 - k / 6) + t * .2, 4.9 + 4.05 * k / 6 + .16, W + .3, .17, PC, 6, 4, lisse=False)
        m.extrusion([(-2.6, 5.2), (2.6, 5.2), (0, 8.7)], W, W + .14, P, dos=False); m.cadre(cercle(.55, 10, 0, 6.75), cercle(.4, 10, 0, 6.75), W, W + .26, PC); m.plat(cercle(.4, 10, 0, 6.75), W + .16, VERRE[0], lum=True)
        fleuron(0, 8.95, W + .28, .3)
        for i in range(3): m.boite(0, .0, W + .9 + (2 - i) * .42, 5.0 + (2 - i) * .8, .1 + i * .1, 1.9, "pave", biseau=.03)
        # étage de la rosace
        m.boite(0, Y1, 0, 2 * W - .3, Y2 - Y1, 2 * W - .3, P)
        for y, d in ((Y1, .12), (Y2, .16), (Y3, .3)): m.boite(0, y - .2, 0, 2 * W + 2 * d, .36, 2 * W + 2 * d, PC, biseau=.1)
        m.boite(0, 0, -.4, 2 * W + .3, .8, 2 * W - .8, PO, biseau=.12)
        rosace(11.3, W - .15, 1.32)
        for s in (-1, 1):
            with m.a(s * W, 0, 0, ry=s * 90): vitrail(.5 * -s, 2.2, 0, 1.3, 4.2, 5, 2, decal=1); vitrail(0, Y1 + .75, -.15, 1.2, 2.5, 4, 2, decal=3); pierres(5, 1, 9, 10, [(-1.7, 1.8, 1.7, 7)])
        with m.a(0, 0, W): pierres(5.6, 5.0, 9.0, 8, [(-2.6, 4.8, 2.6, 9.2)])
        # beffroi ouvert sur les quatre faces : on voit la cloche
        ab = ogive(2.7, 5.0, 6, .9, Y2 + .75); mur = [(-W + .15, Y2), (W - .15, Y2), (W - .15, Y3), (-W + .15, Y3)]
        for ry in (0, 90, 180, 270):
            with m.a(ry=ry):
                e = W - .15; hautb = ab[2:]; xm = ab[1][0]; zz = (W - .85, W - .15)
                for t in (-1, 1): m.boite(t * (e + xm) / 2, Y2, sum(zz) / 2, e - xm, Y3 - Y2, .7, P)
                m.boite(0, Y2, sum(zz) / 2, 2 * xm, .75, .7, P); m.extrusion([(xm, Y3), (-xm, Y3)] + hautb[::-1], *zz, P)
                m.cadre(grossir(ab, .3), ab, W - .15, W + .12, PC, ouvert=True, bas=Y2 + .72); m.cadre(grossir(ab, .5), grossir(ab, .32), W - .15, W + .02, PO, ouvert=True, bas=Y2 + .72)
                balustrade((-xm, W - .42), (xm, W - .42), Y2 + .72, h=.8, pas=.68, r=.07)
                m.extrusion([(-1.5, Y3 - .25), (1.5, Y3 - .25), (0, Y3 + 1.9)], W - .75, W + .1, P, biseau=.05); m.cadre(cercle(.42, 10, 0, Y3 + .5), cercle(.3, 10, 0, Y3 + .5), W, W + .2, PC); m.plat(cercle(.3, 10, 0, Y3 + .5), W + .13, VERRE[ry // 90], lum=True)
                for t in (-1, 1): m.barre((t * 1.7, Y3 - .3, W - .2), (0, Y3 + 2.12, W - .2), .2, .72, PC); balustrade((t * 1.55, W + .02), (t * 2.75, W + .02), Y3 + .14, h=.8, pas=.6, r=.07)
                fleuron(0, Y3 + 2.05, W - .2, .2)
                for t in (-1, 1): contrefort(t * (W - .5), W - .1, 0, .95, [(5.0, 1.3), (Y1 - .3, .95), (Y2 - .3, .7), (Y3 - .4, .45)])
        for sx in (-1, 1):
            for sz in (-1, 1): pinacle(sx * (W - .28), Y3 + .1, sz * (W - .28), Y3 + 1.7, .5, 4.4)
        m.boite(0, Y3 - .9, 0, 2 * W - 1.2, .8, 2 * W - 1.2, PO); m.boite(0, Y2 + .0, 0, 2 * W - 1, .12, 2 * W - 1, PO)
        # flèche octogonale en ardoise, à rangs, avec lucarnes
        a0 = math.pi / 8; YF, YS = Y3 + .15, 33.3; R0 = 2.85; m.revolution([(R0, 0), (R0 * .9, .7), (.16, YS - YF)], AR, 8, 0, YF, 0, lisse=False, a0=a0)
        ray = lambda y: .16 + (R0 * .9 - .16) * (YS - y) / (YS - YF - .7)
        for k in range(1, 12):
            y = YF + .7 + (YS - YF - .7) * k / 12.4; m.revolution([(ray(y) + .07, 0), (ray(y + .22) + .01, .26)], AC if k % 4 else PC, 8, 0, y, 0, lisse=False, a0=a0, bas=True, haut=False)
        for i in range(8):
            a = a0 + i * math.pi / 4; m.tube([(math.cos(a) * ray(y) * 1.0, y, math.sin(a) * ray(y) * 1.0) for y in (YF + .75, YS)], [.11, .05], AC, 4, lisse=False)
        for ry in (0, 90, 180, 270):
            with m.a(0, 0, 0, ry=ry):
                yl = YF + 3.0; zl = ray(yl) * math.cos(a0); m.extrusion([(-.5, yl), (.5, yl), (.5, yl + 1.15), (0, yl + 2.1), (-.5, yl + 1.15)], zl - 1.0, zl + .3, P, biseau=.04); d = ogive(.5, 1.15, 3, 1, yl + .2); m.plat(d, zl + .32, "#27303f"); m.cadre(grossir(d, .1), d, zl + .28, zl + .38, PC)
                for t in (-1, 1): m.barre((t * .66, yl + 1.02, zl - .3), (0, yl + 2.24, zl - .3), .14, 1.4, AR)
        fleuron(0, YS - .15, 0, .34, "or"); m.boite(0, YS + .5, 0, .13, 1.9, .13, "or"); m.boite(0, YS + 1.45, 0, .95, .13, .13, "or")
        # cloche de bronze, accrochée à son mouton de bois
        YC = Y2 + 5.1; m.boite(0, YC + .05, 0, 2 * W - 1.2, .28, .3, "bois_fonce")
        with m.objet("cloche", (0, YC, 0)):
            m.boite(0, YC - .35, 0, 1.5, .36, .34, "bois", biseau=.05)
            m.revolution([(0, 0), (.42, -.02), (.62, -.25), (.7, -.9), (.88, -1.45), (1.18, -1.85), (1.14, -1.98), (.9, -1.9)], "#eeb040", 14, 0, YC - .38, 0); m.revolution([(1.0, 0), (1.03, .1), (.9, .16)], melange("or", "#6a4a10", .35), 14, 0, YC - 2.0, 0)
            m.boule(0, YC - 2.38, 0, .24, "bois_fonce", 8, 5); m.cylindre(0, YC - 2.3, 0, .06, .9, "bois_fonce", 5)
        # vantaux du portail
        for t, nom in ((-1, "portail_G"), (1, "portail_D")):
            with m.objet(nom, (t * 1.5, .32, W - .62)):
                with m.a(t * .76, .34, W - .62):
                    m.boite(0, 0, 0, 1.44, 2.84, .16, "#8a4b2c", biseau=.02)
                    for k in range(4): m.boite(-.54 + k * .36, .06, .0, .3, 2.7, .22, ("#9c5835", "#934f2f")[k % 2], biseau=.03)
                    for y in (.5, 1.4, 2.3): m.boite(t * .1, y, .12, 1.16, .13, .06, "noir"); m.boule(-t * .5, y + .065, .13, .11, "noir", 6, 4, lisse=False)
                    m.tube([(-t * .52 + .13 * math.cos(q * math.pi / 4), 1.12 + .13 * math.sin(q * math.pi / 4), .15) for q in range(8)], .03, "or", 4, ferme=True)
    # tourelle d'escalier contre le clocher
    m.revolution([(1.15, 0), (1.15, .8), (1.0, .9), (1.0, 14.6), (1.2, 14.8), (1.2, 15.1)], P, 8, -4.0, 0, 11.0, lisse=False, a0=a0); m.revolution([(1.35, 0), (0, 3.9)], AR, 8, -4.0, 15.1, 11.0, lisse=False, a0=a0); fleuron(-4.0, 18.9, 11.0, .2, "or")
    for y in (6.5, 9.5, 12.5): m.revolution([(1.08, 0), (1.08, .2)], PC, 8, -4.0, y, 11.0, lisse=False, a0=a0); m.boite(-4.95, y - 1.8, 11.0, .1, 1.1, .3, "#27303f"); m.boite(-4.0, y - 1.8, 11.95, .3, 1.1, .1, "#27303f")

print("vitraux :", vitraux)
m.finir(os.path.join(RACINE, "commun", "modeles", "monuments"), budget=45000, centrer=True, categorie="eglise", vues=((32, 9), (-215, 22), (90, 10), (0, 5, .42, (0, 6, 16))))
