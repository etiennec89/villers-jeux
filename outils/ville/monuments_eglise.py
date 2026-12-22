"""L'église Saint-Martin de Villers-sur-Mer (néo-gothique, XIXe siècle), pièce maîtresse de la ville.

    blender --background --python outils/ville/monuments_eglise.py -- <dossier des rendus>

Refaite d'après des photos regardées à l'œil, jamais copiées ni utilisées comme textures. Merci à leurs auteurs, sur Wikimedia
Commons (CC BY-SA) : Doalex, Pymouss, GFreihalter et René Hourdry.
Documenté : haute tour carrée à toit plat au milieu de la façade (deux baies jumelles ouvertes entre deux arcatures aveugles,
frise, gargouilles, balustrade ajourée, coq), rangée de petits gâbles à sa base ; portail à voussures sous un gâble à crochets,
tympan de saint Martin partageant son manteau, vantaux à ferrures en volutes, rose à huit lobes ; deux travées latérales presque
aussi hautes (baies jumelles, galerie d'arcades, baie géminée dans un grand arc) ; bas-côtés, galerie, arcs-boutants, fenêtres
hautes ; transept en moellons ocre à pignon, croix et immense verrière (rose et huit lancettes).
Interprété : le chevet (deux niveaux et balustrade, d'après outils/maquettes/rue2.html), le dessin des vitraux, les couleurs un
peu plus franches et l'emprise réduite. Aucune flèche : l'église n'en a pas.
Nœuds animables : « cloche » (deux cloches sur un même axe, tourne autour de x), « portail_G » et « portail_D » (autour de y)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import *

m = Modele("eglise", ombre=3.0, force_ombre=.55, graine=11)
P, PC, PO, SB = "#ead6a7", "#f3e4be", "#cbb383", "#d6caac"            # pierre blonde, moulures, ombres, soubassement
DO, OR_, MO = "#e2c592", "#d9b06e", "#cba975"                           # bas-côtés dorés, pierres rousses, moellons du transept
AR, AC, NUIT = "ardoise", "ardoise_claire", "#232a39"
VERRE = ["#3f5f97", "#41608f", "#9a3f4d", "#3a5684", "#50698c", "#b08a45", "#3f6f72", "#46608a"]      # plutôt sombres le jour, vifs la nuit
HB, HG, HN, HF = 8.0, 9.3, 15.3, 20.6          # terrasse des bas-côtés, dessus de la galerie, murs de la nef, faîtage
T, PT, PF = 18.7, 19.55, 14.95                 # plan de la tour, plan du portail, centre de la tour


# ---------------------------------------------------------------- briques
def mur(x0, x1, y0, y1, baies, z0, z1, c, haut=None, dos=False, n=5):
    """Mur percé de baies en ogive qui partent du bas (centre, largeur, hauteur du sommet, pointe). haut = points du dessus, de droite à gauche."""
    p = [(x0, y0)]
    for cx, l, s, pt in baies:
        q = ogive(l, s - y0, n, pt, y0); p += [(cx + x, y) for x, y in [q[0]] + q[:1:-1] + [q[1]]]
    m.extrusion(p + [(x1, y0)] + (haut or [(x1, y1), (x0, y1)]), z0, z1, c, dos=dos)


def fut(x, y0, z, y1, r=.09, c=PC, n=5, chap=True):
    """Colonnette et son chapiteau."""
    m.revolution([(r, 0), (r, y1 - y0)], c, n, x, y0, z, bas=False, haut=False)
    if chap: m.boite(x, y1 - .06, z, r * 3.2, .2, r * 3.2, c, bas=True)


def verre(d, z, rangs, cols=1, decal=0, fond=NUIT, bord=.045):
    """Verres sertis dans un profil convexe : fond sombre puis carreaux."""
    m.plat(d, z, fond); g = grossir(d, -bord); xs, ys = [p[0] for p in g], [p[1] for p in g]; a, b, l, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys); e = .022
    for r in range(rangs):
        for k in range(cols):
            q = g
            if rangs > 1: q = decoupe(decoupe(q, 1, b + h * r / rangs + e, 1), 1, b + h * (r + 1) / rangs - e, -1)
            if cols > 1: q = decoupe(decoupe(q, 0, a + l * k / cols + e, 1), 0, a + l * (k + 1) / cols - e, -1)
            if len(q) > 2: m.plat(q, z + .025, VERRE[(r * 3 + k * 5 + decal) % 8], lum=True)


def oculus(x, y, z, r, n=12, decal=0, rayons=0, cad=.1):
    c = cercle(r, n, x, y); m.plat(c, z, NUIT)
    if rayons:
        for k in range(rayons):
            a0, a1 = 2 * math.pi * k / rayons + .06, 2 * math.pi * (k + 1) / rayons - .06; q = [(x + r * t * math.cos(a), y + r * t * math.sin(a)) for t, a in ((.42, a0), (.92, a0), (.95, (a0 + a1) / 2), (.92, a1), (.42, a1))]; m.plat(q, z + .025, VERRE[(k * 3 + decal) % 8], lum=True)
        m.plat(cercle(r * .34, 8, x, y), z + .025, VERRE[(decal + 2) % 8], lum=True)
    else: m.plat(cercle(r * .84, min(n, 7), x, y), z + .025, VERRE[decal % 8], lum=True)
    m.cadre(cercle(r + cad, n, x, y), c, z - .06, z + .1, PC)


def baie(x, y, z, l, h, rangs=5, decal=0, c=.2, gem=False, colonnes=True, larmier=True, coul=PC, appui=True):
    """Baie en ogive encadrée ; gem : deux lancettes et un petit œil sous l'arc."""
    with m.a(x, y, z):
        d = ogive(l, h, 4, 1.05)
        if gem:
            w = l * .42; hl = h - l * .72; m.plat(d, .02, PC)
            for s in (-1, 1): q = [(X + s * l * .245, Y) for X, Y in ogive(w, hl, 3, 1.1, .05)]; verre(q, .045, rangs, 1, decal + s)
            oculus(0, h - l * .56, .045, l * .17, 6, decal + 2, cad=.05); m.boite(0, 0, .08, .1, hl * .9, .12, PC, bas=False)
        else: verre(d, .03, rangs, 2 if l > .9 else 1, decal)
        m.cadre(grossir(d, c), d, 0, .2, coul)
        if larmier: m.cadre(grossir(d, c + .16), grossir(d, c + .02), 0, .28, PO, ouvert=True, bas=h - l * 1.12)
        if colonnes:
            for s in (-1, 1): fut(s * (l / 2 + c * .75), .05, .2, h - l * 1.05, .075, coul, 5)
        if appui: m.boite(0, -.24, .16, l + 2 * c + .24, .24, .36, coul, biseau=.05)


def cordon(x0, x1, y, z, c=PC, dents=True, h=.26, p=.24, pas=.42):
    """Corniche et sa frise de petites dents."""
    m.boite((x0 + x1) / 2, y, z + p / 2 - .03, x1 - x0, h, p + .06, c)
    if dents:
        n = max(1, round((x1 - x0) / pas)); w = (x1 - x0) / n
        m.boite((x0 + x1) / 2, y - .34, z + .04, x1 - x0, .34, .14, melange(c, PO, .75), bas=True)
        m.nappe([[(x0 + w * (i + .5) - w * .3, y - .06, z + .125), (x0 + w * (i + .5), y - .3, z + .125), (x0 + w * (i + .5) + w * .3, y - .06, z + .125)] for i in range(n)], PC)


def galerie(x0, x1, y, z, h=HG - HB, pas=.76, c=PC, fond=None):
    """Galerie de petites arcades : appui, colonnettes, arcs trilobés simplifiés, main courante."""
    n = max(1, round((x1 - x0) / pas)); w = (x1 - x0) / n; L = x1 - x0; cx = (x0 + x1) / 2
    m.boite(cx, y - .02, z, L, .16, .36, c, bas=False); m.boite(cx, y + h - .2, z, L, .22, .42, c, biseau=.05)
    mur(x0, x1, y + h * .5, y + h - .18, [(x0 + w * (i + .5), w * .66, y + h - .3, .8) for i in range(n)], z - .11, z + .11, c, dos=fond is None, n=2)
    for i in range(n + 1): m.revolution([(.07, 0), (.06, h * .36), (.12, h * .5)], c, 4, x0 + w * i, y + .14, z, bas=False, haut=False, lisse=False)
    if fond: m.plat([(x0, y + .1), (x1, y + .1), (x1, y + h - .1), (x0, y + h - .1)], z - .1, fond)


def fleuron(x, y, z, r, c=PC):
    m.revolution([(r * .35, 0), (r, r * 1.1), (r * .4, r * 1.8), (0, r * 2.8)], c, 4, x, y, z, lisse=False, bas=False)


def coiffe(x, y, z, l, p=None, h=None, c=PC):
    """Petits pignons croisés qui coiffent les contreforts."""
    p = p or l; h = h or l * .95; m.boite(x, y - .16, z, l + .2, .18, p + .2, c)
    m.extrusion([(x - l / 2 - .08, y), (x + l / 2 + .08, y), (x, y + h)], z - p / 2 - .1, z + p / 2 + .1, c)
    with m.a(x, y, z, ry=90): m.extrusion([(-p / 2 - .08, 0), (p / 2 + .08, 0), (0, h)], -l / 2 - .1, l / 2 + .1, c)


def pinacle(x, y, z, l, h, c=PC):
    """Petite pyramide sur quatre gâbles, avec fleuron."""
    coiffe(x, y, z, l, h=l * .7, c=c); q = lambda e, yy: [(x - e, yy, z - e), (x + e, yy, z - e), (x + e, yy, z + e), (x - e, yy, z + e)]
    m.loft([q(l * .42, y + .1), q(l * .07, y + h)], c, bas=False); fleuron(x, y + h - .05, z, l * .19, c)


def contrefort(x, z, ry, l, etages, y0=0.0, coul=P, roux=None, coiffe_=None):
    """Adossé à un mur dont la face est en z local 0 ; etages = [(hauteur du haut, saillie)], glacis entre deux ; coiffe_ = largeur des pignons."""
    with m.a(x, 0, z, ry=ry):
        if y0 == 0: d0 = etages[0][1]; m.boite(0, 0, d0 / 2, l + .2, 2.5, d0 + .2, melange(SB, PO, .4), bas=False)
        for i, (h, d) in enumerate(etages):
            der = i + 1 == len(etages); d2 = d if der else etages[i + 1][1]; w = l / 2 * (1 - .05 * i)
            m.loft([[(-w, y, -.05), (w, y, -.05), (w, y, dd), (-w, y, dd)] for y, dd in ((y0, d), (h - (.5 if d2 < d else 0), d), (h, d2))], roux if roux and i == 0 else coul, bas=False, haut=der)
            if d2 < d: m.boite(0, h - .62, d / 2 + .03, 2 * w + .14, .14, d + .14, PC)
            y0 = h
        if coiffe_: d = etages[-1][1]; coiffe(0, etages[-1][0], (d - .05) / 2, coiffe_, max(.5, d + .05))


def pierres(x0, x1, y0, y1, z, n, teintes, vides=(), h=.36, w0=.45, w1=1.05):
    """Pierres apparentes : petites taches claires ou foncées posées à plat, rangées par assises, sans toucher les baies."""
    pris = list(vides); f = {}
    for _ in range(n * 5):
        if n <= 0: break
        w = m.rnd.uniform(w0, w1); x = m.rnd.uniform(x0, max(x0, x1 - w)); y = y0 + h * m.rnd.randrange(max(1, int((y1 - y0) / h))); q = (x - .03, y - .01, x + w + .03, y + h - .02)
        if x + w > x1 or any(q[0] < v[2] and q[2] > v[0] and q[1] < v[3] and q[3] > v[1] for v in pris): continue
        pris.append(q); n -= 1; e = .035; f.setdefault(m.rnd.choice(teintes), []).append([(x + e, y + e, z), (x + w - e, y + e, z), (x + w - e, y + h - e, z), (x + e, y + h - e, z)])
    for c, l in f.items(): m.nappe(l, c)


BLOND = [melange(P, PO, .35), melange(P, PC, .7), melange(P, OR_, .22), melange(P, PO, .2)]
DORE = [melange(DO, OR_, .6), melange(DO, PC, .5), melange(DO, "#a98a5c", .45), OR_, melange(DO, PO, .5)]
MOEL = [melange(MO, "#8f7350", .55), melange(MO, "#8f7350", .3), melange(MO, PC, .4), melange(MO, OR_, .7), "#b99462", "#dcc296", "#c0a47a"]


def ardoises(a, b, c, d, n, ep=.05):
    """Rangs d'ardoises sur un pan de toit plan : a→b le long de l'égout, d→c le long du faîte."""
    a, b, c, d = map(Vector, (a, b, c, d)); nr = (b - a).cross(d - a).normalized(); nr = -nr if nr.y < 0 else nr
    for k in range(1, n):
        t, u = k / n, k / n + .3 / n; q = lambda s: (a.lerp(d, s), b.lerp(c, s)); A, B = q(t); A2, B2 = q(u)
        if (A - B).length < .25: continue
        m.loft([[tuple(A), tuple(A + nr * ep), tuple(A2)], [tuple(B), tuple(B + nr * ep), tuple(B2)]], AC)


def pan(q, ep=.2, c=AR):
    m.loft([[(x, y, z) for x, y, z in q], [(x, y - ep, z) for x, y, z in q]], c)


def gargouille(x, y, z, ry, L=1.0, r=.15):
    """Bête de pierre qui se penche : corps, tête, oreilles."""
    with m.a(x, y, z, ry=ry): m.tube([(0, 0, -.1), (0, .04, L * .55), (0, .12, L * .85)], [r, r * .85, r * .7], PO, 4, lisse=False); m.boule(0, .16, L * .98, r * 1.05, PO, 5, 3, lisse=False); m.boite(0, .06, L * 1.12, r, r * .8, r * 1.3, PO)


# ================================================================= deux travées latérales de la façade
def panneau(x0, x1, F, decal, gauche=False):
    """Une face de travée (repère local : face vers +z, plan F) : baies jumelles, galerie, grande baie dans son arc."""
    L = x1 - x0; c = (x0 + x1) / 2; b = L / 4
    m.boite(c, 0, F - .3, L, 2.75, .9, SB, biseau=.05); m.boite(c, 2.72, F + .02, L, .2, .46, PC)
    mur(x0, x1, 2.8, 7.75, [(c - b, L * .4, 7.0, .95), (c + b, L * .4, 7.0, .95)], F - .28, F, P)
    for s in (-1, 1):
        baie(c + s * b, 3.25, F - .28, L * .185, 3.05, 5, decal + s, .16, larmier=False)
        m.cadre([(X + c + s * b, Y) for X, Y in grossir(ogive(L * .4, 4.2, 5, .95, 2.8), .12)], [(X + c + s * b, Y) for X, Y in ogive(L * .4, 4.2, 5, .95, 2.8)], F - .02, F + .1, PC, ouvert=True, bas=5.1)
    for xx in (c - L * .45, c - L * .05, c + L * .05, c + L * .45): fut(xx, 3.0, F + .06, 5.1, .09)
    cordon(x0, x1, 7.72, F, pas=.55); galerie(x0, x1, HB, F + .06, 1.3, .72, fond=melange(P, PO, .8)); m.boite(c, HG - .05, F - .12, L, .22, .5, PC)
    mur(x0, x1, HG + .1, HN - .1, [(c, L * .84, 14.6, .62)], F - .28, F, P); a = ogive(L * .84, 14.6 - HG - .1, 5, .62, HG + .1)
    m.cadre([(X + c, Y) for X, Y in grossir(a, .14)], [(X + c, Y) for X, Y in a], F - .02, F + .09, PC, ouvert=True, bas=10.6)
    baie(c, 9.75, F - .28, L * .27, 4.1, 5, decal + 3, .2, gem=True)
    pierres(x0 + .1, x1 - .1, .2, 2.6, F + .16, 9, [melange(SB, PO, .5), melange(SB, "#a89f8c", .5), PC]); pierres(c - L * .4, c + L * .4, 9.7, 14, F - .26, 14, BLOND, [(c - L * .27, 9, c + L * .27, 15), (c - L * .5, 12.2, c - L * .3, 15), (c + L * .3, 12.2, c + L * .5, 15)])
    pierres(x0 + .05, x1 - .05, 7.0, 7.5, F + .02, 3, BLOND); pierres(x0 + .05, x1 - .05, 14.55, 15, F + .02, 4, BLOND)
    cordon(x0, x1, HN - .02, F, pas=.55)


X0, X1, ZA, ZF = 3.7, 10.15, 11.5, 18.35            # travées : du flanc de la tour à l'angle, du bas-côté à la façade
for s in (-1, 1):
    m.boite(s * (X0 + X1 - .3) / 2, 0, (ZA + ZF) / 2 - .15, X1 - X0 - .3, HN + .1, ZF - ZA - .3, P, bas=False)
    panneau(min(s * X0, s * X1), max(s * X0, s * X1), ZF, 1 + s)
    q = [(s * (X1 + .06), HN + .75), (s * X0, 18.55), (s * X0, HN + .2), (s * (X1 + .06), HN + .2)]; m.extrusion(q, ZF - .5, ZF, P); m.extrusion([(s * X1, HN + .2), (s * X1, HN + .75), (s * X0, 18.55), (s * X0, HN + .2)], ZA, ZA + .45, DO)
    for z, d in ((ZF - .22, .74), (ZA + .22, .66)): m.barre((s * (X1 + .12), HN + .82, z), (s * X0, 18.68, z), .2, d, PC)
    pierres(*sorted((s * 4.2, s * 7.2)), 15.6, 16.6, ZF + .02, 4, BLOND)
    r = [(s * (X1 + .02), HN + .42, ZF - .4), (s * (X1 + .02), HN + .42, ZA + .3), (s * X0, 18.25, ZA + .3), (s * X0, 18.25, ZF - .4)]; pan(r); ardoises(*r, 6)
    with m.a(s * X1, 0, (ZA + ZF) / 2, ry=s * 90): L = (ZF - ZA) / 2; panneau(-L, L, 0, 4); m.boite(0, HN + .2, -.2, 2 * L, .42, .5, PC)
    with m.a(s * 0, 0, ZA, ry=180): pierres(*sorted((s * -9.9, s * -5.2)), 9.6, 15, .02, 10, DORE)
    # contreforts d'angle : deux par coin, coiffés de petits pignons
    et = [(4.4, 1.0), (9.0, .78), (13.0, .58), (17.1, .42)]
    contrefort(s * (X1 - .28), ZF, 0, .95, et, coiffe_=.8); contrefort(s * X1, ZF - .3, s * 90, .95, et, coiffe_=.8)
    contrefort(s * X1, ZA + .45, s * 90, .95, et, coiffe_=.8); m.boite(s * (X1 + .02), 0, ZF - .02, .62, 17.0, .62, P, bas=False)

# ================================================================= tour
B = 3.75
m.boite(0, 0, (11.2 + 15.6) / 2, 2 * B, 22.2, 4.4, P, bas=False)
# vestibule et portail : quatre retraits de plus en plus larges
m.extrusion([(-B, 0), (-1.32, 0), (-1.32, 5.0), (1.32, 5.0), (1.32, 0), (B, 0), (B, HG), (-B, HG)], 15.6, 17.35, P, dos=False)
m.boite(0, HG, (15.6 + T - .25) / 2, 2 * B, HN - HG, T - .25 - 15.6, P, bas=False); m.boite(0, HN - .02, (15.6 + T - .3) / 2, 2 * B, 7.0, T - .3 - 15.6, P)
m.boite(0, 0, 16.6, 2.6, .16, 2.4, "pave"); m.plat(rect(2.64, 5.0), 15.64, "#8a6235", lum=True)
for i, (l, h, c) in enumerate(((2.3, 4.7, "#d99d4c"), (1.7, 3.9, "#f0c06a"), (1.0, 2.9, "#fff0c4"))): m.plat(ogive(l, h, 4, .8, .16), 15.67 + i * .03, c, lum=True)
ORD = [(17.35, 17.8, 3.2, 8.0), (17.8, 18.25, 3.8, 8.35), (18.25, T, 4.4, 8.7)]
for z0, z1, l, h in ORD: mur(-B, B, 0, HG, [(0, l, h, (h - 5.25) / l)], z0, z1, P)
gab = [(3.72, 0), (3.72, 7.0), (3.0, 7.0), (0, 11.0), (-3.0, 7.0), (-3.72, 7.0), (-3.72, 0)]
mur(-3.72, 3.72, 0, 0, [(0, 5.0, 9.05, .76)], T, PT, PC, haut=gab[1:-1])
for i, (l, h, z) in enumerate(((3.2, 8.0, 17.8), (3.8, 8.35, 18.25), (4.4, 8.7, T), (5.0, 9.05, PT))):
    b = (h - 5.25) / l; a = ogive(l, h, 6, b); r = l / 2 + .02
    m.tube([(x, y, z - .02) for x, y in [(l / 2, 5.3)] + a[2:]], .105, (PC, P)[i % 2], 4)
    for s in (-1, 1): fut(s * (r + .02), .75, z - .02, 5.2, .1, PC, 6); m.boite(s * r, 0, z - .05, .36, .78, .4, SB, biseau=.05)
m.cadre(grossir(ogive(5.0, 9.05, 6, .76), .3), grossir(ogive(5.0, 9.05, 6, .76), .12), PT - .02, PT + .1, PC, ouvert=True, bas=5.25)
for s in (-1, 1):                                                    # gâble du portail : rampants, crochets
    m.barre((s * 3.12, 6.95, PT - .28), (0, 11.12, PT - .28), .26, .9, PC)
    for k in range(1, 7): t = k / 7; m.boule(s * 3.05 * (1 - t) + s * .2, 7.1 + 4.05 * t + .16, PT - .02, .17, PO if k % 2 else PC, 6, 4, lisse=False)
fleuron(0, 11.05, PT - .25, .34)
for k in range(4): a = k * math.pi / 2 + math.pi / 4; m.plat(cercle(.2, 8, .21 * math.cos(a), 9.86 + .21 * math.sin(a)), PT + .025, PO); m.cadre(cercle(.27, 8, .21 * math.cos(a), 9.86 + .21 * math.sin(a)), cercle(.2, 8, .21 * math.cos(a), 9.86 + .21 * math.sin(a)), PT, PT + .07, P)
m.boite(0, 4.98, 17.45, 3.0, .3, .34, PC, biseau=.05)                # linteau et sa frise de feuilles
for k in range(7): m.boule(-1.26 + k * .42, 5.13, 17.64, .09, PO, 5, 3, lisse=False)
for s in (-1, 1):                                                    # piles du portail : niche, clocheton, bête de pierre
    x = s * 3.3; m.boite(x, 0, PT - .1, .92, 2.5, .95, melange(SB, PO, .4), bas=False); m.boite(x, 2.45, PT - .1, .84, 4.55, .86, P); m.boite(x, 6.95, PT - .1, 1.0, .2, 1.02, PC); m.boite(x, 7.1, PT - .15, .66, 1.95, .66, P)
    mur(x - .3, x + .3, 4.6, 6.9, [(x, .4, 6.5, 1)], PT + .33, PT + .43, PC); mur(x - .33, x + .33, 7.3, 9.1, [(x, .4, 8.8, 1)], PT + .18, PT + .28, PC); pinacle(x, 9.1, PT - .15, .66, 1.9); gargouille(s * 3.7, 7.05, PT - .1, s * 78, .95)
m.boite(0, .0, PT + .2, 7.4, .1, .5, "pave", biseau=.03)

# tympan : saint Martin à cheval partage son manteau avec un pauvre
TY, REL, REO = 17.36, "#f3e7c9", "#d3bf96"
m.plat(ogive(2.98, 2.62, 6, .9, 5.3), TY, "#b9a176")
with m.a(.02, 5.3, TY + .02, s=(1.0, 1.0, .42)):
    m.boule(.05, .98, .16, .44, REL, 8, 5, sy=.72); m.boule(.38, 1.0, .16, .38, REL, 7, 5, sy=.8); m.tube([(-.28, 1.08, .16), (-.52, 1.4, .2), (-.66, 1.66, .2)], [.3, .21, .16], REL, 7); m.tube([(-.62, 1.66, .2), (-.86, 1.46, .22), (-.95, 1.34, .22)], [.16, .12, .08], REL, 6)
    for k in range(4): m.boule(-.28 - k * .11, 1.5 + k * .1, .12, .1, REO, 5, 3, lisse=False)                              # crinière
    for q in ([(-.3, .8, .3), (-.62, .74, .34), (-.66, .42, .34)], [(-.12, .75, .1), (-.2, .38, .1), (-.12, .04, .1)], [(.52, .8, .3), (.6, .42, .3), (.5, .04, .3)], [(.68, .85, .08), (.82, .45, .08), (.72, .04, .08)]): m.tube(q, [.13, .08, .07], REL, 5)
    m.tube([(.72, 1.1, .16), (.98, .95, .16), (1.02, .5, .16)], [.09, .12, .04], REO, 5)                                 # queue
    m.loft([[(-.1, 1.2, .1), (.3, 1.2, .1), (.3, 1.2, .5), (-.1, 1.2, .5)], [(-.14, 1.72, .12), (.24, 1.72, .12), (.24, 1.72, .44), (-.14, 1.72, .44)]], REL, lisse=True); m.boule(.04, 1.96, .28, .18, REL, 8, 6); m.revolution([(.2, 0), (.2, .08), (.12, .22), (.03, .36)], REO, 7, .04, 1.99, .28)
    m.tube([(-.1, 1.62, .4), (-.34, 1.52, .5), (-.14, 1.36, .52)], .075, REL, 5); m.tube([(.2, 1.62, .4), (.46, 1.74, .5), (.4, 1.9, .5)], .075, REL, 5); m.tube([(-.14, 1.36, .54), (.44, 1.52, .56)], .035, PC, 4)
    m.loft([[(.18, 1.7, .34), (.42, 1.78, .5), (.36, 1.7, .5)], [(.34, 1.2, .4), (.66, 1.26, .55), (.5, 1.18, .55)], [(.2, .74, .44), (.6, .7, .6), (.42, .66, .6)]], "#d9c6a0")   # le manteau
    m.boule(.16, .74, .62, .14, REL, 7, 5); m.loft([[(.0, .6, .5), (.36, .6, .5), (.36, .6, .78), (.0, .6, .78)], [(-.1, .02, .5), (.5, .02, .5), (.5, .02, .82), (-.1, .02, .82)]], REO, lisse=True); m.tube([(.3, .56, .7), (.42, .8, .72), (.36, .98, .66)], .055, REL, 5)

# rose à huit lobes dans son grand arc
mur(-B, B, HG, HN, [(0, 5.5, 15.0, .72)], T - .25, T, P); a = ogive(5.5, 15.0 - HG, 6, .72, HG); m.cadre(grossir(a, .14), a, T - .02, T + .08, PC, ouvert=True, bas=11.2)
with m.a(0, 12.35, T - .25):
    R = 1.62; m.cadre(cercle(R + .36, 20), cercle(R + .12, 20), 0, .24, PC); m.cadre(cercle(R + .12, 20), cercle(R, 20), 0, .14, PO); m.plat(cercle(R, 20), .02, PC); oculus(0, 0, .05, R * .34, 10, 4, cad=.08)
    for k in range(8): a = k * math.pi / 4 + math.pi / 8; oculus(R * .7 * math.cos(a), R * .7 * math.sin(a), .05, R * .215, 8, k * 3, cad=.06)
for s in (-1, 1): contrefort(s * 3.62, T, 0, .92, [(7.4, .95), (12.8, .72), (21.0, .5)]); pinacle(s * 3.62, 21.0, T + .22, .72, 2.3)
pierres(-2.5, 2.5, 10, 14.4, T - .23, 12, BLOND, [(-2.05, 9, 2.05, 14.4)]); cordon(-3.2, 3.2, HN - .02, T, pas=.55)

# arcature et petits gâbles au pied du beffroi
def arcature(e, y0, detail, dos):
    n = 5; L = 6.1; w = L / n; xs = [-L / 2 + w * (i + .5) for i in range(n)]; top = [(3.15, 20.55)]
    for x in reversed(xs): top += [(x + w / 2, 20.55), (x, 22.5)]
    mur(-3.15, 3.15, y0, 0, [(x, w * .72, 21.45, 1.15) for x in xs], e - .3, e, P, haut=top + [(-L / 2, 20.55), (-3.15, 20.55)])
    for i in range(n + 1 if dos else 0): fut(-L / 2 + w * i, y0 + .1, e + .02, 20.45, .085, PC, 5)
    for x in xs:
        for s in (-1, 1): m.barre((x + s * w / 2, 20.55, e - .08), (x, 22.6, e - .08), .11, .5, PC)
        if dos: fleuron(x, 22.5, e - .08, .14)
    if detail:
        for x in (-w, w): m.boite(x, 16.7, e - .3, .18, 2.3, .05, NUIT)
        m.plat(cercle(.2, 8, 0, 18.1), e - .27, NUIT); m.cadre(cercle(.34, 8, 0, 18.1), cercle(.2, 8, 0, 18.1), e - .3, e - .18, PC); m.cadre(grossir(cintre(.9, .5, 5, 18.5), .1), cintre(.9, .5, 5, 18.5), e - .3, e - .14, PC, ouvert=True, bas=18.7)
with m.a(0, 0, PF):
    for ry in (0, 90, 180, 270):
        with m.a(ry=ry): arcature(B, HN + .3 if ry == 0 else 17.2, ry == 0, ry != 180)
    for sx in (-1, 1):
        contrefort(sx * B, T - PF - .5, sx * 90, .9, [(21.0, .42)], y0=15.5); pinacle(sx * (B + .2), 21.0, T - PF - .5, .7, 2.3)
        for d in ((sx * (B - .42), -B, 180), (sx * B, -B + .45, sx * 90)): contrefort(d[0], d[1], d[2], .85, [(21.0, .42)], y0=15.5); a = math.radians(d[2]); pinacle(d[0] + math.sin(a) * .2, 21.0, d[1] + math.cos(a) * .2, .66, 2.0)
    q = lambda e, y: [(-e, y, -e), (e, y, -e), (e, y, e), (-e, y, e)]; m.loft([q(B - .02, 20.9), q(B - .02, 21.4), q(3.5, 23.0), q(3.5, 23.3)], melange(P, PO, .3), bas=False)

    # beffroi : deux baies ouvertes entre deux arcatures aveugles, sur les quatre faces
    H, Y0, Y1 = 3.52, 23.2, 32.7; bx = (-2.42, -.88, .88, 2.42); lg = (1.0, 1.42, 1.42, 1.0); st = (31.0, 31.7, 31.7, 31.0)
    for ry in (0, 90, 180, 270):
        with m.a(ry=ry):
            e = H if ry % 180 == 0 else H - .001
            mur(-e, e, Y0, Y1, [(x, .98, 31.2, 1.1) for x in bx[1:3]], H - .75, H - .3, melange(P, PO, .25), dos=True); mur(-e, e, Y0, Y1, [(x, l, h, 1.05) for x, l, h in zip(bx, lg, st)], H - .3, H, P)
            for x, l, h in zip(bx, lg, st):
                a = [(X + x, Y) for X, Y in ogive(l, h - Y0, 5, 1.05, Y0)]; g = [(X + x, Y) for X, Y in grossir(ogive(l, h - Y0, 5, 1.05, Y0), .13)]; m.cadre(g, a, H - .02, H + .12, PC, ouvert=True, bas=h - l * 1.05)
                m.barre((x - l * .62, h - l * .5, H + .07), (x, h + .62, H + .07), .1, .16, PC); m.barre((x + l * .62, h - l * .5, H + .07), (x, h + .62, H + .07), .1, .16, PC); fleuron(x, h + .52, H + .07, .11)
                for s in (-1, 1): fut(x + s * (l / 2 + .02), Y0 + .5, H - .06, h - l * 1.02, .085, PC, 4 if ry == 180 else 5); fut(x + s * (l / 2 - .14), Y0 + .5, H - .26, h - l * 1.02, .065, PC, 4, chap=False)
            for x in bx[1:3]:
                fut(x, Y0 + .4, H - .5, 30.3, .075, PC, 5, chap=False); m.boite(x, 27.6, H - .5, .98, .16, .16, PC)
                for k in range(0 if ry == 180 else 5): m.boite(x, Y0 + .55 + k * .6, H - .56, .98, .07, .42, "#5d5148")                    # abat-sons, en bas seulement : on voit les cloches
            m.loft([[(-H, Y0 - .06, H - .02), (H, Y0 - .06, H - .02), (H, Y0 - .06, H + .2), (-H, Y0 - .06, H + .2)], [(-H, Y0 + .5, H - .02), (H, Y0 + .5, H - .02), (H, Y0 + .5, H + .02), (-H, Y0 + .5, H + .02)]], PC, bas=False)
            cordon(-H - .2, H + .2, Y1 - .02, H, h=.32, p=.34, pas=.4); pierres(-H + .05, H - .05, 24, 32, H + .015, 16, BLOND, [(x - l * .72, 20, x + l * .72, h + 1) for x, l, h in zip(bx, lg, st)])
            # balustrade ajourée : croisillons entre des potelets, deux gargouilles par face
            yb, hb = Y1 + .3, 1.15; m.boite(0, yb, H + .05, 2 * H + .3, .16, .3, PC, bas=False); m.boite(0, yb + hb - .18, H + .05, 2 * H + .34, .2, .34, PC, biseau=.05); n = 12; w = 2 * H / n
            for i in range(n):
                x = -H + w * i
                if i in (5, 6): [m.boite(x + w * t, yb + .1, H + .05, .13, hb - .2, .16, PC, bas=False) for t in (.2, .7)]; continue
                m.barre((x, yb + .1, H + .05), (x + w, yb + hb - .12, H + .05), .11, .14, PC); m.barre((x + w, yb + .1, H + .05), (x, yb + hb - .12, H + .05), .11, .15, PC)
            for x in (-1.18, 1.18): m.boite(x, yb, H + .05, .26, hb + .06, .3, PC, bas=False); gargouille(x, Y1 + .1, H + .2, 0, .75, .13)
    for sx in (-1, 1):
        for sz in (-1, 1): m.boite(sx * (H + .04), Y1 + .25, sz * (H + .04), .5, 1.42, .5, PC, biseau=.08); gargouille(sx * (H + .1), Y1 + .08, sz * (H + .1), math.degrees(math.atan2(sx, sz)), 1.15, .17)
    m.boite(0, Y1 - .12, 0, 2 * H, .5, 2 * H, "#a9a08c"); m.boite(0, Y0 - .1, 0, 2 * H, .16, 2 * H, "#6d5f4c")
    # girouette au coq
    m.cylindre(0, Y1 + .3, 0, .05, 2.05, "noir", 5); m.boite(0, Y1 + 1.75, 0, .8, .05, .05, "noir"); yq = Y1 + 2.5
    m.extrusion([(-.42, yq + .3), (-.3, yq), (-.08, yq - .14), (.16, yq - .1), (.3, yq + .12), (.34, yq + .34), (.46, yq + .4), (.33, yq + .46), (.24, yq + .5), (.12, yq + .24), (-.1, yq + .1), (-.2, yq + .34), (-.34, yq + .46)], -.03, .03, "or")
    # deux cloches de bronze sur un même axe, une derrière chaque baie
    YC = 29.6; m.boite(0, YC + .12, 0, 2 * H - 1.2, .26, .3, "bois_fonce")
    with m.objet("cloche", (0, YC, 0)):
        m.boite(0, YC - .3, 0, 3.6, .34, .32, "bois", biseau=.05)
        for x, s in ((-.95, 1.0), (.95, .86)):
            with m.a(x, YC - .32, 0, s=s): m.revolution([(0, 0), (.34, -.02), (.48, -.2), (.55, -.72), (.68, -1.14), (.9, -1.46), (.88, -1.58), (.7, -1.5)], "#eeb040", 12); m.revolution([(.8, -1.36), (.83, -1.28), (.72, -1.22)], melange("or", "#6a4a10", .35), 12, bas=False, haut=False); m.boule(0, -1.8, 0, .19, "bois_fonce", 6, 4); m.cylindre(0, -1.75, 0, .05, .7, "bois_fonce", 4)

# vantaux de bois et ferrures en volutes
for t, nom in ((-1, "portail_G"), (1, "portail_D")):
    with m.objet(nom, (t * 1.3, .17, 17.28)):
        with m.a(t * .655, .18, 17.28):
            m.boite(0, 0, 0, 1.27, 4.78, .14, "#6f3d26", biseau=.02)
            for k in range(5): m.boite(-.5 + k * .25, .05, 0, .21, 4.68, .19, ("#85492c", "#7a4228")[k % 2])
            m.boite(-t * .6, 0, .05, .09, 4.78, .2, "#5c3220")
            for y, g in ((.75, 1), (2.35, .72), (3.95, 1)):
                m.boite(t * .14, y - .03, .12, .92, .07, .05, "noir")
                for s in (-1, 1): m.tube([(t * (.5 - .62 * u * g) , y + s * (.42 * math.sin(u * 2.7)) * g, .13) for u in (0, .2, .42, .64, .84, 1)], .032, "noir", 4); m.tube([(t * (-.02 + .1 * math.cos(q)) , y + s * (.24 * g + .1 * math.sin(q)), .13) for q in (0, 1.3, 2.6, 3.9, 5.2)], .028, "noir", 4)
            m.tube([(-t * .42 + .1 * math.cos(q * math.pi / 3), 2.0 + .1 * math.sin(q * math.pi / 3), .15) for q in range(6)], .03, "or", 4, ferme=True)

# ================================================================= nef, bas-côtés, arcs-boutants
ZT0, ZT1 = -10.9, -1.5; XB, XN = 9.3, 4.4; pas = (ZA - ZT1) / 4; zb = [ZT1 + pas * (i + .5) for i in range(4)]
m.boite(0, 0, 0, 2 * XN, HN, 23.0, DO, bas=False)
for s in (-1, 1):
    m.boite(s * (XB + XN) / 2, 0, (ZA + ZT1) / 2, XB - XN, HB, ZA - ZT1, DO, bas=False); m.boite(s * (XB + XN) / 2, HB - .02, (ZA + ZT1) / 2, XB - XN - .3, .1, ZA - ZT1, "#a8a294")
    with m.a(s * XB, 0, (ZA + ZT1) / 2, ry=s * 90):
        L = (ZA - ZT1) / 2; xb = [-L + pas * (i + .5) for i in range(4)]; m.boite(0, 0, 0, 2 * L, 2.5, .3, SB, biseau=.08); m.boite(0, 2.48, .06, 2 * L, .16, .3, PC)
        for i, x in enumerate(xb):
            baie(x, 3.0, 0, 1.25, 3.9, 6, i + 2, .26); galerie(x - pas / 2 + .4, x + pas / 2 - .4, HB, .02, 1.3, .72); cordon(x - pas / 2 + .4, x + pas / 2 - .4, HB - .3, 0, pas=.55)
        pierres(-L, L, .2, 2.4, .165, 26, [melange(SB, OR_, .4), melange(SB, "#a08a66", .5), OR_], [(-L + pas * i - .7, 0, -L + pas * i + .7, 3) for i in range(5)]); pierres(-L, L, 2.8, 7.3, .02, 30, DORE, [(x - 1.0, 2.5, x + 1.0, 7.6) for x in xb] + [(-L + pas * i - .5, 0, -L + pas * i + .5, 9) for i in range(5)])
        for i in range(4):
            x = -L + pas * i + (0 if s < 0 else pas)
            if abs(x) > L - .1: continue
            contrefort(x, 0, 0, .98, [(5.8, 1.35), (HG + .6, 1.1), (11.9, .92)], coul=DO, roux=melange(DO, OR_, .7), coiffe_=.9)
            with m.a(x, 0, 0, ry=90):                                   # arc-boutant : du pilier au mur de la nef (x local = -z local d'avant)
                D = XB - XN; arc = [(D + .05, 13.2)] + [(D - (D + .1) * math.sin(t), 9.7 + 3.4 * math.cos(t)) for t in (.18, .45, .75, 1.05, 1.32, 1.55)]
                m.extrusion([(-.5, 11.75), (-.5, 9.9), (-.1, 9.7)] + arc[::-1] + [(D + .05, 14.55)], -.27, .27, DO, biseau=0); m.barre((-.45, 11.85, 0), (D + .02, 14.68, 0), .18, .74, PC)
    with m.a(s * XN, 0, (ZA + ZT1) / 2, ry=s * 90):                     # fenêtres hautes
        for i, x in enumerate(xb): baie(x, 9.5, 0, 1.55, 4.4, 5, i + 5, .2, gem=True, colonnes=False, larmier=False)
        pierres(-L, L, 9.4, 14.6, .02, 26, DORE, [(x - 1.2, 9, x + 1.2, 15) for x in xb]); cordon(-L, L, HN - .1, 0)
        for i in range(1, 4): contrefort(-L + pas * i, 0, 0, .8, [(16.5, .5)], y0=HB, coul=DO, coiffe_=.75)

# toits de la croix latine
m.toit(0, HN + .1, .15, 2 * XN + .7, HF - HN, 22.6, AR, faitage="z", rive=.14); m.toit(0, HN + .1, (ZT0 + ZT1) / 2, 23.0, HF - HN, 8.9, AR, faitage="x", rive=.14); zt = (ZT0 + ZT1) / 2
for s in (-1, 1):
    ardoises((s * 4.72, HN + .26, 11.4), (s * 4.72, HN + .26, -11.2), (0, HF + .08, -11.2), (0, HF + .08, 11.4), 12)
    for t in (-1, 1): ardoises((s * 11.4, HN + .26, zt + t * 4.42), (s * 4.6, HN + .26, zt + t * 4.42), (0, HF + .08, zt), (s * 11.4, HF + .08, zt), 12)

# ================================================================= transept : pignon de moellons, croix, immense verrière
XT = 11.72; Z2 = (ZT1 - ZT0) / 2
m.boite(0, 0, zt, 2 * XT - .6, HN, 2 * Z2 - .3, MO, bas=False)
for s in (-1, 1):
    with m.a(s * XT, 0, zt, ry=s * 90):
        G = 4.75; HP = 21.4; m.extrusion([(-G, 0), (G, 0), (G, HN + .6), (0, HP), (-G, HN + .6)], -.6, 0, MO); m.boite(0, 0, 0, 2 * G, 2.9, .24, melange(MO, OR_, .45), biseau=.06)
        for t in (-1, 1): m.barre((t * (G + .22), HN + .55, -.28), (t * .02, HP + .14, -.28), .3, .95, PC)
        l, y0, h = 6.7, 3.15, 12.7; d = ogive(l, h, 7, .84, y0); m.plat(d, .02, PC); m.cadre(grossir(d, .32), d, 0, .3, PC); m.cadre(grossir(d, .56), grossir(d, .34), 0, .42, melange(MO, PC, .55), ouvert=True, bas=9.6); m.cadre(d, grossir(d, -.16), 0, .16, PO)
        for t in (-1, 1): fut(t * (l / 2 + .14), y0, .32, 10.1, .12, PC, 6)
        oculus(0, 13.35, .05, 1.42, 18, 2, rayons=8, cad=.16); m.boite(0, y0 - .3, .16, l + 1.1, .32, .5, PC, biseau=.06)
        for t in (-1, 1): oculus(t * 1.62, 11.2, .05, .72, 12, 5 + t, rayons=5, cad=.12); m.plat([(t * .35, 11.55), (t * .75, 11.95), (t * .1, 11.9)][::t], .05, NUIT)
        for k in range(4): oculus(-2.43 + k * 1.62, 10.12, .05, .27, 8, k * 3 + 1, cad=.06)
        for k in range(8):
            x = -2.835 + k * .81; q = [(X + x, Y) for X, Y in ogive(.62, 6.35, 3, 1, y0 + .1)]; verre(q, .05, 8, 1, k * 3)
            if k: m.boite(x - .405, y0, .1, .15 if k == 4 else .1, 6.3 if k % 2 else 6.7, .3 if k == 4 else .18, PC, bas=False)
        for k in range(4): a = [(X - 2.43 + k * 1.62, Y) for X, Y in ogive(1.62, 7.45, 4, .85, y0)]; m.cadre(a, grossir(a, -.08), .05, .16, PC, ouvert=True, bas=9.2)
        for t in (-1, 1): a = [(X + t * 1.62, Y) for X, Y in ogive(3.24, 9.05, 6, .85, y0)]; m.cadre(a, grossir(a, -.12), .05, .2, PC, ouvert=True, bas=9.4)
        baie(0, 17.3, 0, .66, 2.0, 3, 1, .16, colonnes=False, larmier=False); m.boite(0, HP + .1, -.25, .62, .42, .62, PC, biseau=.08); m.boite(0, HP + .5, -.25, .2, 1.75, .2, PO); m.boite(0, HP + 1.4, -.25, .95, .2, .2, PO)
        for x, y in ((-.42, 1.5), (.42, 1.5), (0, 2.25)): m.boule(x, HP + y, -.25, .16, PO, 5, 3, lisse=False)
        pierres(-G + .1, G - .1, .1, 2.8, .135, 62, MOEL + [OR_], h=.3, w0=.35, w1=.85); pierres(-G + .75, G - .75, 3.0, 15.4, .02, 70, MOEL, [(-3.95, 2.5, 3.95, 11.4), (-3.4, 11, 3.4, 13), (-2.6, 12.8, 2.6, 14.6), (-1.5, 14, 1.5, 16.4)], h=.3, w0=.35, w1=.9)
        for y in range(6): ly = 4.1 - y * .84; pierres(-ly, ly, 15.9 + y * .75, 16.6 + y * .75, .02, 13 - 2 * y, MOEL, [(-.75, 16.8, .75, 19.7)], h=.3, w0=.35, w1=.85)
    for t in (-1, 1):
        contrefort(s * (XT - .05), zt + t * (4.75 - .42), s * 90, 1.05, [(6.0, 1.2), (11.0, .9), (15.2, .55)], coul=P, roux=melange(P, OR_, .6)); contrefort(s * (XT - .5), zt + t * Z2, 0 if t > 0 else 180, .95, [(6.0, .8), (HN - 1, .5)], coul=P, roux=melange(P, OR_, .6))
        with m.a(s * 7.7 if t < 0 else s * 7.4, 0, zt + t * (Z2 - .15), ry=0 if t > 0 else 180): baie(0, 9.6 if t > 0 else 5.0, 0, 1.2, 4.3 if t > 0 else 7.5, 5, 3, .2, gem=True, colonnes=False, larmier=False); pierres(-2.8, 3.0, HG if t > 0 else 1, 14.6, .02, 30, MOEL, [(-1.0, 4.5, 1.0, 14.8)], h=.3)
        with m.a(0, 0, zt + t * (Z2 - .15), ry=0 if t > 0 else 180): [cordon(a, b, HN - .1, 0) for a, b in ((-11.2, -4.6), (4.6, 11.2))]

# ================================================================= chœur et chevet polygonal à deux niveaux
ZC = -11.74; pt = lambda r, k: (r * math.cos(k * math.pi / 5), ZC - r * math.sin(k * math.pi / 5)); HC = 6.9
pans = lambda r: [(r, -10.2)] + [pt(r, k) for k in range(6)] + [(-r, -10.2)]
m.prisme(pans(7.3), 0, HC, DO, bas=False); m.prisme(pans(7.46), 0, 1.6, SB); m.prisme(pans(7.5), HC - .3, HC + .02, PC); m.prisme([pt(XN, k) for k in range(6)], 0, HN, DO, bas=False); m.prisme(pans(XN + .24), HN - .24, HN + .09, PC)
A_, B_ = pans(7.1), pans(XN - .05)
for i in range(7): q = [(A_[i][0], HC + .05, A_[i][1]), (A_[i + 1][0], HC + .05, A_[i + 1][1]), (B_[i + 1][0], HC + 1.5, B_[i + 1][1]), (B_[i][0], HC + 1.5, B_[i][1])]; pan(q); ardoises(*q, 5)
R_ = [pt(XN + .5, k) for k in range(6)]; m.loft([[(x, HN + .09, z) for x, z in R_], [(x, HN + .24, z) for x, z in R_], [(0, HF + .08, ZC)] * 6], AR); fleuron(0, HF + .05, ZC, .3)
for i in range(5):
    ardoises((R_[i][0], HN + .24, R_[i][1]), (R_[i + 1][0], HN + .24, R_[i + 1][1]), (0, HF + .08, ZC), (0, HF + .08, ZC), 9); a = (i + .5) * math.pi / 5; r1, r2 = 7.3 * math.cos(math.pi / 10), XN * math.cos(math.pi / 10); ry = math.degrees(math.atan2(math.cos(a), -math.sin(a))); w = 7.3 * math.sin(math.pi / 10)
    with m.a(math.cos(a) * r1, 0, ZC - math.sin(a) * r1, ry=ry): baie(0, 2.4, 0, 1.35, 3.6, 5, i, .24); galerie(-w + .35, w - .35, HC, -.12, 1.15, .75); pierres(-w + .5, w - .5, 1.7, 6.4, .02, 16, DORE, [(-1, 2, 1, 6.6)])
    with m.a(math.cos(a) * r2, 0, ZC - math.sin(a) * r2, ry=ry): baie(0, 8.9, 0, 1.4, 5.4, 6, i + 3, .2, gem=True, colonnes=False, larmier=False); cordon(-1.3, 1.3, HN - .2, 0)
for k in range(6): x, z = math.cos(k * math.pi / 5), -math.sin(k * math.pi / 5); ry = math.degrees(math.atan2(x, z)); contrefort(7.15 * x, ZC + 7.15 * z, ry, .9, [(4.2, 1.25), (HC + 1.3, .85)], coul=DO, roux=melange(DO, OR_, .7), coiffe_=.8); contrefort((XN - .1) * x, ZC + (XN - .1) * z, ry, .6, [(HN + .9, .5)], y0=HC + .5, coul=DO, coiffe_=.62)

# sacristie à la petite porte rouge, d'un côté ; porche au gâble, de l'autre
for s in (1, -1):
    with m.a(s * 9.1, 0, -11.9, ry=s * 90):
        m.boite(0, 0, 0, 3.3, 3.5, 3.2, DO, bas=False); m.boite(0, 0, 0, 3.5, .7, 3.4, SB, biseau=.1); m.extrusion([(-1.65, 3.5), (1.65, 3.5), (0, 5.4)], -1.6, 1.62, DO)
        for t in (-1, 1): q = [(t * 2.0, 3.2, 1.9), (t * 2.0, 3.2, -1.6), (0, 5.52, -1.6), (0, 5.52, 1.9)]; pan(q, .16); ardoises(*q, 5, .04)
        for t in (-1, 1): m.barre((t * 1.95, 3.18, 1.75), (0, 5.62, 1.75), .24, .42, PC); fut(t * 1.2, .8, 1.68, 2.5, .1)
        m.boite(0, 0, 2.1, 2.0, .24, 1.0, "pave", biseau=.05); m.porte(0, .24, 1.62, 1.25, 2.3, "rouge" if s > 0 else "#34453f", PC, "cintre", c=.2, ep=.2); fleuron(0, 5.55, 1.75, .16)
        for k in range(3): a = k * 2.094 + 1.571; m.plat(cercle(.15, 7, .17 * math.cos(a), 4.25 + .17 * math.sin(a)), 1.64, "#6b5a3f")

m.finir(os.path.join(RACINE, "commun", "modeles", "monuments") if "essai" not in sys.argv else os.path.join(rendus(), "glb"), budget=45000, centrer=True, categorie="eglise",
        vues=((0, 4, .92), (38, 5, .9), (90, 4, .9), (-150, 14), (4, 3, .3, (0, 6, 17)), (30, -4, .42, (0, 27, 15))))
