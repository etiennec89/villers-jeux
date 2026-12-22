# Six immeubles de centre-ville avec leur boutique. Les côtés sont des murs droits, sans débord : on peut les coller.
#   blender -b --python outils/ville/decors_commerces.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_archi import *

FL = [ROUGE, ROSE, "#f7e08a"]


def disque(m, x, y, z, r, ep, c, n=16, mat="peinture"):
    """Rond tourné vers +z."""
    with m.place(x, y, z, rx=90): m.cyl(0, 0, 0, r, ep, n, c, mat=mat, nom="disque")


# ---------------------------------------------------------------- dessins des enseignes (dans un cercle de rayon 1, vers +z)
def d_croissant(m):
    p = [(1.0 * math.cos(math.radians(a)), .1 + .8 * math.sin(math.radians(a))) for a in range(200, -21, -20)]
    q = [(.62 * math.cos(math.radians(a)), -.18 + .55 * math.sin(math.radians(a))) for a in range(-10, 191, 25)]
    m.prisme(p + q, 0, .22, "#e39a3f", b=.07, nom="dessin")
    for a in (50, 90, 130): m.barre((.62 * math.cos(math.radians(a)), .42 * math.sin(math.radians(a)), .22), (.93 * math.cos(math.radians(a)), .1 + .76 * math.sin(math.radians(a)), .22), .1, .05, "#b96f28", haut=(0, 0, 1), nom="dessin")


def d_crepe(m):
    m.prisme([(-.85, .45), (-.45, .72), (0, .8), (.45, .72), (.85, .45), (0, -.85)], 0, .2, "#f0c46c", b=.05, nom="dessin")
    m.prisme([(-.5, .4), (.5, .4), (.12, -.4), (-.12, -.4)], .2, .26, "#7a4326", nom="dessin"); m.boule(.1, .35, .3, .2, ROUGE, 7, 4, nom="dessin")


def d_poisson(m):
    m.prisme([(-.95, 0), (-.6, .3), (-.1, .45), (.35, .3), (.6, .06), (.98, .42), (.9, 0), (.98, -.42), (.6, -.06), (.35, -.3), (-.1, -.45), (-.6, -.3)], 0, .22, "#6fb3d6", b=.06, nom="dessin")
    m.boule(-.55, .08, .22, .09, BLANC, 6, 4); m.boule(-.57, .08, .28, .05, NOIR, 5, 3)
    m.prisme([(-.28, .3), (-.2, .3), (-.1, 0), (-.2, -.3), (-.28, -.3), (-.2, 0)], .21, .27, MARINE, nom="dessin")


def d_livre(m):
    for s in (-1, 1):
        m.prisme([(0, -.55), (s * .9, -.4), (s * .9, .62), (0, .47)], 0, .12, MARINE, nom="dessin"); m.prisme([(0, -.42), (s * .8, -.28), (s * .8, .62), (0, .5)], .12, .2, BLANC, nom="dessin")
        for y in (.3, .08, -.14): m.plaque([(s * .14, y - .02, .215), (s * .66, y + .07, .215), (s * .66, y + .13, .215), (s * .14, y + .04, .215)], GRIS, vers=(0, 0, 1), nom="dessin")


def d_tasse(m):
    m.prisme([(-.6, .3), (.45, .3), (.35, -.35), (.15, -.55), (-.3, -.55), (-.5, -.35)], 0, .25, BLANC, b=.06, nom="dessin"); m.tore(.5, -.05, .12, .24, .08, 8, 4, BLANC, axe="z")
    m.boite(-.07, -.74, .12, 1.3, .12, .24, BLANC, b=.04, nom="dessin")
    for x in (-.3, .08): m.tube([(x, .42, .1), (x + .1, .56, .1), (x, .7, .1), (x + .1, .86, .1)], .05, 4, "#d9c2a0")


def d_fleur(m):
    for i in range(6):
        a = 2 * math.pi * i / 6; m.boule(.48 * math.sin(a), .48 * math.cos(a), .08, .34, ROSE, 7, 4, e=(1, 1, .45), nom="dessin")
    m.boule(0, 0, .14, .3, JAUNE, 8, 4, e=(1, 1, .6), nom="dessin")


def enseigne(m, x, y, dessin, c, fond=BLANC):
    """Enseigne ronde en drapeau, lisible des deux côtés de la rue."""
    with m.place(x, y):
        m.barre((0, .62, 0), (0, .62, 1.2), .07, .08, NOIR, nom="potence"); m.barre((0, .2, .02), (0, .6, .5), .05, .05, NOIR, nom="potence")
        for z in (.42, 1.0): m.boite(0, .38, z, .04, .26, .04, NOIR, b=0, sans="bh", nom="potence")
        for s in (90, -90):
            with m.place(0, 0, .71, ry=s):
                disque(m, 0, 0, 0, .56, .06, c, 18)
                with m.place(0, 0, .055): disque(m, 0, 0, 0, .47, .025, fond, 18)
                with m.place(0, 0, .075, e=.4): dessin(m)


# ---------------------------------------------------------------- façade de boutique
def store(m, x, y, l, av, c1, c2, n=9, chute=.62):
    """Toile rayée et festonnée."""
    q = l / n; e = .05
    for i in range(n):
        a, b = x - l / 2 + q * i, x - l / 2 + q * (i + 1); c = c1 if i % 2 == 0 else c2
        for d in (0, 1):
            m.plaque([(a, y - d * e, 0), (b, y - d * e, 0), (b, y - chute - d * e, av), (a, y - chute - d * e, av)], teinte(c, -.18) if d else c, vers=(0, -1, -.2) if d else (0, 1, .2), nom="store")
    lambrequin(m, x, y - chute + .02, l, [c1, c2], .32, q, av)
    for s in (-1, 1): m.plaque([(x + s * l / 2, y, 0), (x + s * l / 2, y - chute, av), (x + s * l / 2, y - chute - .16, av), (x + s * l / 2, y - .1, 0)], c1, deux=True, nom="frise")


def devanture(m, l, c, mot, c_mot="#fff3d0", h=3.35, porte_x=0, l_porte=1.15, c2=None, filet=OR, vitrines=None):
    """Devanture de bois : bandeau avec le nom, vitrines et porte vitrée."""
    c2 = c2 or teinte(c, .15); hb = .72
    m.boite(0, .12, .06, l, h - .12, .12, c, b=0, sans="rb", nom="devanture"); m.boite(0, 0, .1, l + .1, .16, .24, PIERRE2, b=0, sans="br", nom="seuil")
    m.boite(0, h - hb, .15, l + .06, hb, .22, c, b=.04, sans="r", nom="bandeau"); m.boite(0, h - .03, .19, l + .3, .14, .42, teinte(c, -.15), b=.03, sans="r", nom="corniche")
    m.boite(0, h - hb + .06, .27, l - .24, .035, .02, filet, b=0, sans="r", nom="filet"); m.boite(0, h - .15, .27, l - .24, .035, .02, filet, b=0, sans="r", nom="filet")
    m.texte(mot, 0, h - hb / 2 - .03, .285, l - .9, .37, c_mot, gras=.012)
    bords = [-l / 2 + .1, porte_x - l_porte / 2 - .1, porte_x + l_porte / 2 + .1, l / 2 - .1]
    for q in [-l / 2 + .12, l / 2 - .12] + [b for b in bords[1:3]]:
        m.boite(q, .16, .14, .2, h - hb - .16, .16, c2, b=0, sans="rbh", nom="pilastre")
        m.boite(q, .16, .16, .26, .3, .2, c, b=0, sans="rb", nom="pilastre")
    for a, b in ((bords[0], bords[1]), (bords[2], bords[3])):
        L = b - a - .22; x = (a + b) / 2
        if L < .3: continue
        m.boite(x, .16, .12, L, .52, .12, c2, b=0, sans="rgdb", nom="soubassement"); m.boite(x, .25, .17, L - .2, .32, .04, teinte(c, .05), b=0, sans="r", nom="panneau"); m.boite(x, .66, .17, L, .07, .18, c2, b=0, sans="rgd", nom="appui")
        m.plaque([(x - L / 2, .7, .135), (x + L / 2, .7, .135), (x + L / 2, h - hb, .135), (x - L / 2, h - hb, .135)], VITRE, "lumiere", (0, 0, 1), nom="vitre")
        k = max(1, round(L / 1.1))
        for i in range(1, k): m.boite(x - L / 2 + L * i / k, .7, .15, .06, h - hb - .7, .05, c2, b=0, sans="rbh", nom="petit-bois")
        m.boite(x, 2.18, .153, L, .06, .05, c2, b=0, sans="rgd", nom="petit-bois")
    hp = h - hb
    m.plaque([(porte_x - l_porte / 2, .16, .13), (porte_x + l_porte / 2, .16, .13), (porte_x + l_porte / 2, hp, .13), (porte_x - l_porte / 2, hp, .13)], c2, vers=(0, 0, 1), nom="porte")
    for a, b in ((.82, 2.02), (2.2, hp - .06)): m.plaque([(porte_x - l_porte / 2 + .16, a, .15), (porte_x + l_porte / 2 - .16, a, .15), (porte_x + l_porte / 2 - .16, b, .15), (porte_x - l_porte / 2 + .16, b, .15)], VITRE, "lumiere", (0, 0, 1), nom="vitre")
    m.boite(porte_x, .3, .14, l_porte - .36, .4, .05, c, b=0, sans="r", nom="panneau"); m.boite(porte_x + l_porte / 2 - .09, 1.05, .18, .05, .34, .07, OR, b=0, sans="r", nom="poignee")
    m.boite(porte_x, 0, .36, l_porte + .3, .13, .5, PIERRE2, b=0, sans="br", nom="marche")


def immeuble(m, l, p, h, mur, c_bas=PIERRE2):
    m.boite(0, 0, 0, l, h, p, mur, b=.03, sans="bh", nom="mur"); m.boite(0, 0, -.03, l + .02, .4, p + .04, c_bas, b=0, sans="bh", nom="soubassement")


def arriere(m, l, p, ys, volets=None, qs=(-1.5, 1.5)):
    with m.place(0, 0, -p / 2, ry=180):
        for y in ys:
            for q in qs: fenetre(m, q, y, 1, 1.4, volets=volets)


def toit_mitoyen(m, l, p, h, y, c, rangs=8, d=.4, rive=None):
    """Deux pans sans débord sur les côtés, avec murs de refend."""
    with m.place(0, y, 0, ry=90): m.prisme([(-p / 2, 0), (p / 2, 0), (0, h)], -l / 2 + .03, l / 2 - .03, BRIQUE, nom="refend")
    couvre(m, deux_pans(l - .2, p, h, d, .0), 0, y, 0, c, rangs=rangs, rive=rive or BLANC, l_rive=.1)


def corbeille(m, x, y, z, r, c, h=.3):
    m.cyl(x, y, z, r * .8, h, 8, c, r2=r, haut=True, nom="corbeille"); m.tore(x, y + h, z, r, .035, 8, 3, teinte(c, -.15))


def boulangerie():
    m = Modele("boulangerie", "commerce"); l, p, c = 6.4, 6, "#a8442f"
    immeuble(m, l, p, 6.4, "#f7e7c4"); bandeau(m, 0, 6.3, .0, l - .2, p, PIERRE, .22, .08)
    with m.place(0, 0, p / 2):
        devanture(m, l - .3, c, "BOULANGERIE", porte_x=1.35); store(m, -.85, 2.66, 3.6, 1.15, "#e9b44c", BLANC, 9)
        for q in (-1.9, 0, 1.9): fenetre(m, q, 4.15, 1.05, 1.6, arc=.25, volets="#b8663c", fleurs=FL if q else None, w=.1)
        enseigne(m, 2.85, 4.35, d_croissant, c)
        for s in (-1, 1): m.boite(s * (l / 2 - .14), 3.5, .03, .28, 2.8, .1, PIERRE, b=0, sans="rbh", nom="pilastre")
        # panier de baguettes et table de brioches
        m.boite(-1.9, .0, 1.0, 1.7, .72, .7, BOISCLAIR, b=.04, sans="b", nom="table"); m.boite(-1.9, .7, 1.0, 1.85, .08, .85, BLANC, b=0, nom="nappe")
        for i in range(5): m.boule(-2.55 + .3 * i, .86, .85, .14, "#d98f3d" if i % 2 else "#e8ab55", 7, 4, e=(1, .75, 1))
        for i in range(4): m.boule(-2.42 + .32 * i, .86, 1.2, .15, "#e8ab55" if i % 2 else "#c97f33", 7, 4, e=(1, .8, 1))
        corbeille(m, 2.55, .0, .75, .34, "#b98a4e", .62)
        for i in range(6):
            a = i * 1.05; m.tube([(2.55 + .12 * math.cos(a), .3, .75 + .12 * math.sin(a)), (2.55 + .3 * math.cos(a), 1.25 + .05 * (i % 3), .75 + .26 * math.sin(a))], .065, 5, "#dd9d4c")
    arriere(m, l, p, (1.2, 4.1))
    toit_mitoyen(m, l, p, 3.0, 6.5, ARDOISE)
    for s in (-1, 1): lucarne(m, 1.45 * s, 6.85, 2.55, 1.3, 1.25, 1.9, ARDOISE, BLANC, BLANC, arc=.25, h_toit=.75)
    cheminee(m, -2.7, 8.0, -.7, .75, 1.1, 2.4); cheminee(m, 2.7, 8.0, -.7, .75, 1.1, 2.1, pots=1)
    return m


def creperie():
    m = Modele("creperie", "commerce"); l, p, c = 5.6, 6, "#2f6f8f"
    immeuble(m, l, p, 3.4, PIERRE); m.boite(0, 3.4, .15, l, 2.74, p + .3, ENDUIT, b=.03, sans="h", nom="etage")
    with m.place(0, 0, p / 2):
        devanture(m, l - .3, c, "CRÊPERIE", porte_x=-1.4); store(m, .65, 2.66, 3.3, 1.1, c, BLANC, 9)
        with m.place(z=.3):
            colombage(m, 0, 3.45, l, 2.7, BOIS, ["x", "u", "u", "x"]); fenetre(m, -.7, 4.55, 1.05, 1.3, appui=None); fenetre(m, .7, 4.55, 1.05, 1.3, appui=None); jardiniere(m, 0, 4.4, 2.6, FL)
            for i in range(5): m.barre((-l / 2 + .3 + (l - .6) * i / 4, 3.52, -.3), (-l / 2 + .3 + (l - .6) * i / 4, 3.52, .1), .16, .18, BOIS, nom="solive")
            colombage_pignon(m, 0, 6.1, l, 3.3, BOIS, n=4, entrait=.45); fenetre(m, 0, 6.5, .85, 1.0, appui=None)
        enseigne(m, -2.35, 4.3, d_crepe, c)
        # deux tables rondes et leurs crêpes
        for q in (.1, 1.75):
            m.cyl(q, .0, 1.35, .28, .06, 8, NOIR); m.cyl(q, .05, 1.35, .05, .72, 5, NOIR, haut=False); m.cyl(q, .74, 1.35, .46, .06, 12, BLANC, bas=True); m.cyl(q, .8, 1.35, .25, .03, 9, "#e9b75a")
            for s in (-1, 1): m.cyl(q + .55 * s, 0, 1.75, .17, .46, 7, c); m.cyl(q + .55 * s, .44, 1.75, .2, .07, 8, JAUNE)
    with m.place(0, 6.15, 0): m.prisme([(-l / 2, 0), (l / 2, 0), (0, 3.4)], -3, 3.3, ENDUIT, nom="pignon")
    couvre(m, deux_pans(p + .3, l, 3.4, -.02, .3), 0, 6.15, .15, TUILE, ry=90, rangs=8, rive=BOIS)
    arriere(m, l, p, (1.2, 4.2), qs=(-1.3, 1.3)); cheminee(m, 1.6, 7.4, -1.3, .8, .8, 2.7); epi(m, 0, 9.65, 3.5, .9)
    return m


def poissonnerie():
    m = Modele("poissonnerie", "commerce"); l, p, c = 6, 6, "#1f7a8c"
    immeuble(m, l, p, 6.2, "#eaf3f2"); bandeau(m, 0, 6.05, 0, l - .2, p, c, .26, .08)
    for y in (3.75, 4.35, 4.95, 5.55): m.boite(0, y, 0, l + .02, .12, p + .02, "#bfe0de", b=0, sans="bh", nom="rayure")
    with m.place(0, 0, p / 2):
        devanture(m, l - .3, c, "POISSONNERIE", porte_x=1.6, c2="#bfe0de"); store(m, -.6, 2.66, 3.9, 1.3, c, BLANC, 11)
        for q in (-1.5, 1.5): fenetre(m, q, 4.1, 1.15, 1.55, arc=.55, volets=c)
        with m.place(0, 4.95, .02): disque(m, 0, 0, 0, .52, .1, c, 16); disque(m, 0, 0, .1, .4, .02, VITRE, 16, "lumiere"); m.boite(0, -.4, .125, .05, .8, .03, c, b=0, sans="r"); m.boite(0, -.025, .127, .8, .05, .03, c, b=0, sans="r")
        enseigne(m, 2.62, 4.25, d_poisson, c)
        # étal de glace
        m.boite(-.6, 0, 1.05, 3.3, .62, .8, BLANC, b=.04, sans="b", nom="etal"); m.boite(-.6, .1, 1.46, 3.1, .3, .04, c, b=0, sans="r", nom="etal")
        with m.place(-.6, .62, 1.08, rx=14):
            m.boite(0, 0, 0, 3.4, .14, 1.0, "#dff1f7", b=.05, nom="glace")
            for i in range(5):
                with m.place(-1.35 + .55 * i, .19, .08, rx=-90, rz=12 if i % 2 else -14, e=.27): 
                    k = ["#6fa7c9", "#e88f72", "#8fa3ad"][i % 3]; m.prisme([(-.95, 0), (-.5, .34), (.1, .36), (.6, .06), (.98, .4), (.98, -.4), (.6, -.06), (.1, -.36), (-.5, -.34)], 0, .3, k, b=.1, nom="poisson"); m.boule(-.6, .1, .3, .08, NOIR, 4, 3)
            for i in range(3): m.boule(1.35, .2, -.28 + .24 * i, .11, JAUNE, 6, 4, e=(1.3, 1, 1))
        for q in (2.35,): m.boite(q, 0, 1.0, .7, .3, .5, "#4aa3c7", b=.03, sans="b"); m.boite(q, .3, 1.0, .7, .3, .5, "#f0a24a", b=.03, sans="b")
    arriere(m, l, p, (1.2, 4.0)); toit_mitoyen(m, l, p, 2.7, 6.3, ARDOISE)
    lucarne(m, 0, 6.6, 2.65, 1.7, 1.3, 2, ARDOISE, "#eaf3f2", BLANC, h_toit=1.05); cheminee(m, -2.5, 7.7, -.6, .75, 1.1, 2.2); cheminee(m, 2.5, 7.7, -.6, .75, 1.1, 2.0, pots=1)
    return m


def librairie():
    m = Modele("librairie", "commerce"); l, p, c = 6, 6, "#2e5a46"
    immeuble(m, l, p, 9.0, BRIQUE); bandeau(m, 0, 3.4, 0, l - .2, p, PIERRE, .2, .09); bandeau(m, 0, 8.85, 0, l - .2, p, PIERRE, .32, .12)
    with m.place(0, 0, p / 2):
        for s in (-1, 1):
            for i in range(11): m.boite(s * (l / 2 - (.25 if i % 2 else .17)), 3.65 + .47 * i, .04, .48 if i % 2 else .32, .44, .09, PIERRE, b=0, sans="r", nom="chaine")
        devanture(m, l - .3, c, "LIBRAIRIE", porte_x=0)
        for y in (4.15, 6.6):
            for q in (-1.55, 0, 1.55): fenetre(m, q, y, .95, 1.65, arc=.0 if y < 5 else .3, linteau=PIERRE if y < 5 else None, volets=None, appui=PIERRE)
        balcon(m, 0, 4.05, 1.9, .65, "#2c3036", consoles=2, plancher=PIERRE, h=.85)
        enseigne(m, -2.55, 4.4, d_livre, c)
        # bacs de livres et étagère
        for q in (-1.85, 1.85):
            m.boite(q, .35, .85, 1.35, .32, .6, BOISCLAIR, b=0, nom="bac"); [m.boite(q + a, 0, .85 + b, .07, .36, .07, BOISCLAIR, b=0, sans="bh", nom="pied") for a in (-.6, .6) for b in (-.22, .22)]
            for i in range(9): m.boite(q - .56 + .14 * i, .42, .85, .105, .42 + .06 * (i % 3), .42, [ROUGE, BLEU, JAUNE, BLANC, VERT, ORANGE][(i * 5 + (q > 0)) % 6], b=0, sans="b", nom="livre")
    arriere(m, l, p, (1.2, 4.1, 6.6))
    # toit brisé : bas raide, haut doux
    y = 9.12; Z = p / 2 + .1
    with m.place(0, y, 0, ry=90): m.prisme([(-3, 0), (3, 0), (2.35, 1.8), (0, 2.7), (-2.35, 1.8)], -l / 2 + .03, l / 2 - .03, BRIQUE, nom="refend")
    X = l / 2 - .1
    with m.place(0, y + .1, 0): m.toit(sum([[[(-X, 0, s * Z), (X, 0, s * Z), (X, 1.8, s * 2.42), (-X, 1.8, s * 2.42)], [(-X, 1.8, s * 2.42), (X, 1.8, s * 2.42), (X, 2.72, 0), (-X, 2.72, 0)]] for s in (1, -1)], []), ARDOISE, rangs=[5, 4, 5, 4], rive=BLANC, l_rive=.1)
    m.boite(0, y + 1.84, 2.42, l - .1, .1, .16, BLANC, b=0, nom="brisis")
    for q in (-1.55, 0, 1.55): lucarne(m, q, y + .12, 3.0, 1.05, 1.0, 1.1, ARDOISE, BLANC, BLANC, arc=.25, h_toit=.5)
    cheminee(m, 2.5, 10.6, -.9, .75, 1.2, 2.4); return m


def cafe():
    m = Modele("cafe", "commerce"); l, p, c = 7.4, 6, "#c23b2e"
    z0 = -1.6  # la terrasse fait partie du modèle : le bâtiment recule un peu
    with m.place(0, 0, z0):
        immeuble(m, l, p, 6.4, "#fbe3c8"); bandeau(m, 0, 6.25, 0, l - .2, p, PIERRE, .26, .08)
        with m.place(0, 0, p / 2):
            devanture(m, l - .3, c, "CAFÉ DU PORT", porte_x=0, l_porte=1.4); [store(m, s * 2.15, 2.66, 2.7, 1.2, c, "#ffe9c9", 7) for s in (-1, 1)]
            for q in (-2.5, -.83, .83, 2.5): fenetre(m, q, 4.1, .95, 1.65, volets="#3f8f86" if abs(q) > 1 else None, arc=.0)
            balcon(m, 0, 4.0, 3.0, .75, NOIR, consoles=2, plancher=PIERRE, h=.85); enseigne(m, 3.35, 4.4, d_tasse, c)
        arriere(m, l, p, (1.2, 4.1), qs=(-2.3, 0, 2.3)); toit_mitoyen(m, l, p, 2.8, 6.45, TUILE)
        for s in (-1, 1): lucarne(m, 1.8 * s, 6.8, 2.6, 1.35, 1.2, 1.9, TUILE, "#fbe3c8", BLANC, h_toit=.85)
        cheminee(m, 0, 8.4, -.8, 1.3, .7, 2.0, pots=3)
    # terrasse : plancher, tables, parasol
    m.boite(0, 0, 2.9, l - .24, .1, 2.9, "#c9a06c", b=0, sans="b", nom="terrasse")
    for i in range(1, 6): m.plaque([(-l / 2 + .12, .108, 1.45 + .48 * i), (l / 2 - .12, .108, 1.45 + .48 * i), (l / 2 - .12, .108, 1.49 + .48 * i), (-l / 2 + .12, .108, 1.49 + .48 * i)], "#a27c4e", vers=(0, 1, 0), nom="joint")
    for q, z in ((-2.55, 3.1), (0.95, 3.25), (2.7, 2.7)):
        m.cyl(q, .1, z, .05, .72, 5, NOIR, haut=False); m.cyl(q, .8, z, .5, .06, 12, BLANC, bas=True, nom="table")
        m.cyl(q - .15, .86, z + .1, .07, .12, 6, c); m.cyl(q + .18, .86, z - .1, .07, .12, 6, JAUNE)
        for a in (60, -60):
            with m.place(q, .1, z, ry=a):
                m.boite(0, .4, .75, .42, .07, .42, "#e7c37a", b=0, nom="chaise"); m.boite(0, .47, .94, .42, .5, .06, "#e7c37a", b=0, sans="b", nom="chaise")
                for a1 in (-.17, .17):
                    for b1 in (.58, .93): m.boite(a1, 0, b1, .05, .4, .05, c, b=0, sans="bh", nom="pied")
    for q, z, k in ((-2.55, 3.1, c), (1.8, 2.95, c)): parasol_rond(m, q if q < 0 else 1.75, .1, z, 1.35, 2.5, k, "#fff1d6")
    for s in (-1, 1): m.boite(s * (l / 2 - .3), .1, 4.05, .4, .4, .55, "#7a4a30", b=0, sans="b", nom="bac"); m.touffe(s * (l / 2 - .3), .75, 4.05, .38, FEUILLE, bosse=.08)
    return m


def parasol_rond(m, x, y, z, r, h, c1, c2, n=10, mat=BOISCLAIR):
    m.cyl(x, y, z, .05, h, 6, mat, haut=False, nom="mat"); b = y + h - r * .42
    R = [(r, b), (r * .55, b + r * .3), (0, b + r * .42)]
    for i in range(n):
        a, d = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; c = c1 if i % 2 == 0 else c2
        P = lambda k, t, dy=0: (x + R[k][0] * math.sin(t), R[k][1] - dy, z + R[k][0] * math.cos(t))
        for dy, k, ve in ((0, c, 1), (.05, teinte(c, -.22), -1)):
            m.plaque([P(0, a, dy), P(0, d, dy), P(1, d, dy), P(1, a, dy)], k, vers=(0, ve, 0), nom="toile"); m.plaque([P(1, a, dy), P(1, d, dy), P(2, a, dy)], k, vers=(0, ve, 0), nom="toile")
        q = (a + d) / 2; m.plaque([P(0, a), P(0, a, r * .12), (x + r * math.sin(q), b - r * .17, z + r * math.cos(q)), P(0, d, r * .12), P(0, d)], c, vers=(math.sin(q), 0, math.cos(q)), deux=True, nom="frise")
    m.boule(x, b + r * .44, z, .08, c1, 6, 4)


def fleuriste():
    m = Modele("fleuriste", "commerce"); l, p, c = 5.4, 6, "#6d9a5b"
    immeuble(m, l, p, 5.9, "#fbe9ee"); bandeau(m, 0, 5.75, 0, l - .2, p, BLANC, .24, .08)
    with m.place(0, 0, p / 2):
        devanture(m, l - .3, c, "FLEURISTE", porte_x=.0, c_mot=BLANC, c2="#dcebd0"); store(m, 0, 2.66, 4.7, .95, "#ee9ab0", BLANC, 11)
        for q in (-1.25, 1.25): fenetre(m, q, 3.95, 1.05, 1.5, arc=.3, volets=c, fleurs=[ROSE, BLANC, "#b98ad1"])
        enseigne(m, 2.4, 4.0, d_fleur, c)
        # glycine qui grimpe
        for i in range(7): m.touffe(-2.45 + .12 * (i % 2), 3.6 + .29 * i, .1, .26 - .012 * i, FEUILLE if i % 2 else "#b79be0", sub=0, e=(1, 1, .7))
        for i in range(5): m.touffe(-2.1 + .42 * i, 5.42 + .06 * (i % 2), .16, .25, "#b79be0" if i % 2 else FEUILLE2, sub=0, e=(1.1, .9, .7))
        # seaux de fleurs sur gradins
        for s in (-1, 1):
            m.boite(s * 1.7, 0, .75, 1.6, .5, .5, BOISCLAIR, b=0, sans="b", nom="gradin"); m.boite(s * 1.7, 0, 1.25, 1.6, .24, .5, BOISCLAIR, b=0, sans="b", nom="gradin")
            for i in range(6):
                q = s * 1.7 - .52 + .52 * (i % 3); y, z = ((.5, .75) if i < 3 else (.24, 1.25)); k = [ROSE, JAUNE, ROUGE, "#b98ad1", BLANC, ORANGE][(i + (s > 0) * 2) % 6]
                m.cyl(q, y, z, .13, .26, 7, "#9fb4bd", r2=.18, haut=False, nom="seau"); m.touffe(q, y + .34, z, .2, FEUILLE, sub=0)
                for a in range(4): m.touffe(q + .13 * math.cos(a * 1.6 + i), y + .48 + .04 * (a % 2), z + .13 * math.sin(a * 1.6 + i), .11, k, sub=0, bosse=.03)
    arriere(m, l, p, (1.2, 3.9), qs=(-1.25, 1.25))
    toit_mitoyen(m, l, p, 3.1, 5.95, TUILE); lucarne(m, 0, 6.3, 2.6, 1.6, 1.3, 2, TUILE, "#fbe9ee", BLANC, arc=.3, h_toit=1); cheminee(m, 2.2, 7.6, -.7, .75, 1, 2.4)
    return m


if __name__ == "__main__":
    lance({"boulangerie": boulangerie, "creperie": creperie, "poissonnerie": poissonnerie, "librairie": librairie, "cafe": cafe, "fleuriste": fleuriste})
