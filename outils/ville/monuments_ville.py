"""Les lieux de Villers-sur-Mer : casino, mairie, villa Durenne, Paléospace, gare, office de tourisme, marché couvert.

    blender --background --python outils/ville/monuments_ville.py -- <dossier des rendus> [seul=mairie,gare]

Aspect réel peu documenté : ce sont des interprétations dans le style de la station. Points de départ connus :
villa de 1854, mairie de 1887, gare de style « Ouest », Paléospace (2011) bas et étiré le long de la ligne du méridien, tourné vers le marais."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import *

SORTIE = os.path.join(RACINE, "commun", "modeles", "monuments")
PC, AR, AC = "pierre_claire", "ardoise", "ardoise_claire"
HORTENSIAS = ("rose", "#7f9be0", "#b58be0", "rose_vif", "#9fc0f0")


def lucarne(m, x, y, z, l, h, mur="enduit", toit=AR, vitre="vitre", prof=1.6, cadre="blanc"):
    """Lucarne à fronton, face en z."""
    m.extrusion([(x - l / 2, y), (x + l / 2, y), (x + l / 2, y + h), (x, y + h + l * .5), (x - l / 2, y + h)], z - prof, z, mur)
    m.fenetre(x, y + .2, z, l * .5, h * .86, cadre, vitre, "surbaisse", appui=None, c=.08, croix=(1, 1))
    for t in (-1, 1): m.barre((x + t * (l / 2 + .2), y + h - .17, z - prof / 2 + .12), (x, y + h + l * .5 + .1, z - prof / 2 + .12), .13, prof + .24, toit)


def epi(m, x, y, z, h=1.0, coul="metal"):
    m.revolution([(.16, 0), (.07, .25 * h), (.15, .38 * h), (.06, .5 * h), (0, h)], coul, 6, x, y, z)


def mansarde(m, x, y, z, l, h, p, coul=AR, rentre=.55, plat=PC):
    """Toit à la Mansart : pans raides et terrasson."""
    q = lambda d, yy: [(x - l / 2 + d, yy, z - p / 2 + d), (x + l / 2 - d, yy, z - p / 2 + d), (x + l / 2 - d, yy, z + p / 2 - d), (x - l / 2 + d, yy, z + p / 2 - d)]
    m.loft([q(0, y), q(0, y + .15), q(rentre * .7, y + h * .55), q(rentre, y + h)], coul); m.loft([q(rentre - .12, y + h - .06), q(rentre - .12, y + h + .12)], plat); m.loft([q(rentre + .05, y + h + .1), q(rentre + min(l, p) * .3, y + h + min(l, p) * .14)], AC)


# ================================================================= CASINO
def casino():
    m = Modele("casino", ombre=2.6, graine=2); BL, BE, CU = "enduit", "#7fb9d6", "#6fb7a6"
    m.boite(0, 0, 0, 25, .7, 13.4, PC, biseau=.1); m.marches(0, 6.7, 6.4, 4, .175, .38)
    for s in (-1, 1):
        m.gardecorps(s * 12.35, 6.55, s * 3.6, 6.55, .7, .9, "blanc", .64, .1, .14)
        m.boite(s * 6.4, .7, -1.2, 6.6, 5.2, 8.4, BL); m.boite(s * 6.4, .7, -1.2, 6.8, .5, 8.6, BE); m.boite(s * 6.4, 5.9, -1.2, 7.0, .35, 8.9, "blanc", biseau=.1)
        for i in range(2):
            x = s * (5.05 + i * 2.35); m.fenetre(x, 1.5, 3.0, 1.55, 3.3, "blanc", "vitre", "cintre", None, (1, 2), "blanc", c=.16); m.store(x, 5.15, 3.12, 2.1, "#d9534a", "blanc", 1.25, .5, 5)
        for x in (3.75, 6.2, 8.6): m.boite(s * x, .7, 3.05, .42, 5.2, .3, "blanc", biseau=.05)
        m.gardecorps(s * 3.4, 3.1, s * 9.3, 3.1, 6.2, .8, "blanc", .7, .13, .16)
        # pavillons d'angle
        x = s * 10.6; m.boite(x, .7, .4, 3.7, 7.1, 6.2, BL, biseau=.08); m.boite(x, .7, .4, 3.95, .5, 6.45, BE); m.boite(x, 4.6, .4, 3.9, .22, 6.4, "blanc"); m.boite(x, 7.7, .4, 4.2, .35, 6.7, "blanc", biseau=.1)
        mansarde(m, x, 8.05, .4, 4.0, 2.2, 6.4); epi(m, x, 10.9, .4, 1.2, "or"); m.drapeau(x, 11.4, .4, 2.0, coul=(BE, "blanc", BE), l=1.5, ht=.9)
        m.fenetre(x, 1.5, 3.5, 1.6, 2.7, "blanc", "vitre", "cintre", None, (1, 2), "blanc", c=.16); m.fenetre(x, 5.15, 3.5, 1.5, 1.9, "blanc", "vitre", "surbaisse", None, (1, 1), "blanc"); m.gardecorps(x - 1.1, 3.95, x + 1.1, 3.95, 5.0, .7, "#e8b84a", .24, .05, .09); m.boite(x, 4.86, 3.75, 2.4, .16, .7, "blanc", biseau=.05)
        lucarne(m, x, 8.25, 3.5, 1.3, 1.1, "blanc", AR, "vitre", 1.2)
        with m.a(s * 12.45, 0, .4, ry=s * 90):
            for t in (-1, 1): m.fenetre(t * 1.5, 1.6, 0, 1.3, 2.5, "blanc", "vitre", "surbaisse", None, (1, 1)); m.fenetre(t * 1.5, 5.15, 0, 1.2, 1.9, "blanc", "vitre", "surbaisse", None, (1, 1))
        for t in (-1, 1): m.buisson(s * (5.0 + t * .9 + 1.4), 5.8, .5, "feuille", HORTENSIAS, .65, 6)
        with m.a(s * 6.4, 0, -5.4, ry=180):
            for t in (-1, 1): m.fenetre(t * 1.6, 1.6, 0, 1.4, 2.6, "blanc", "vitre", "surbaisse", None, (1, 1))
    with m.a(0, 0, -5.57, ry=180):
        m.porte(0, .7, 0, 1.8, 2.7, "#2f6d8f", "blanc", double=True)
        for t in (-1, 1): m.fenetre(t * 2.2, 1.6, 0, 1.3, 2.6, "blanc", "vitre", "surbaisse", None, (1, 1))
        for t in (-1, 0, 1): m.fenetre(t * 2.2, 5.0, 0, 1.3, 1.3, "blanc", "vitre", "surbaisse", None, (1, 0))
    # rotonde centrale à coupole
    R, Z = 4.4, .9; ap = R * math.cos(math.pi / 10)
    m.boite(0, .7, -3.07, 7, 6.2, 5.0, BL); m.revolution([(R, 0), (R, 7.4)], BL, 10, 0, .7, Z, lisse=False); m.revolution([(R + .12, 0), (R + .12, .5)], BE, 10, 0, .7, Z, lisse=False); m.revolution([(R + .1, 0), (R + .35, .2), (R + .35, .45)], "blanc", 10, 0, 7.9, Z, lisse=False)
    m.revolution([(R + .1, 0), (R * .98, .9), (R * .85, 1.9), (R * .62, 2.75), (R * .32, 3.3), (.8, 3.45)], CU, 20, 0, 8.35, Z)
    for i in range(10):
        a = i * math.pi / 5; m.tube([(math.cos(a) * r * 1.01, 8.35 + y, Z + math.sin(a) * r * 1.01) for r, y in ((R + .1, .02), (R * .98, .9), (R * .85, 1.9), (R * .62, 2.75), (R * .32, 3.3))], .1, "#a9ddcf", 4, lisse=False)
    m.revolution([(.95, 0), (.95, .2), (.7, .25), (.7, 1.2), (.95, 1.3), (.6, 1.8), (0, 2.2)], ["blanc", "blanc", "blanc", "blanc", CU, CU], 10, 0, 11.7, Z); epi(m, 0, 13.8, Z, 1.3, "or")
    for i in range(6): a = i * math.pi / 3 + .2; m.boule(math.cos(a) * .72, 12.5, Z + math.sin(a) * .72, .16, "lampe", 6, 4, lum=True)
    for i in range(-2, 3):
        with m.a(math.sin(i * math.pi / 5) * ap, 0, Z + math.cos(i * math.pi / 5) * ap, ry=i * 36):
            if i: m.fenetre(0, 1.5, 0, 1.5, 3.1, "blanc", "vitre", "cintre", None, (1, 2), "blanc", c=.16)
            else: m.porte(0, .7, 0, 2.0, 3.1, "#2f6d8f", "blanc", "rect", .7, double=True)
            if abs(i) < 2: m.fenetre(0, 5.75, 0, 1.6, 1.8, "blanc", "vitre", "cintre", None, (1, 1), "blanc")
            m.boite(R * math.sin(math.pi / 10), .7, -.05, .34, 7.3, .34, "blanc", biseau=.05)
    # marquise et enseigne lumineuse
    ZM = Z + ap + 1.1; m.boite(0, 4.3, ZM, 6.4, .3, 2.7, "#2f6d8f", biseau=.08); m.boite(0, 4.18, ZM, 5.9, .12, 2.3, "lampe", lum=True); m.lambrequin(0, 4.32, ZM + 1.36, 6.4, "or", .4, .3)
    for s in (-1, 1): m.cylindre(s * 2.9, .7, ZM + 1.0, .11, 3.6, "or", 8); m.cylindre(s * 2.9, .7, ZM + 1.0, .2, .3, "blanc", 8)
    m.boite(0, 4.6, ZM + .75, 6.0, 1.45, .24, "#1f4a66", biseau=.08); m.texte("CASINO", 0, 4.93, ZM + .87, 1.15, "#ffd97a", .1, lum=True, espace=1.15)
    for i in range(13):
        for y in (4.68, 5.93): m.boule(-2.82 + i * .47, y, ZM + .9, .08, "lampe", 4, 3, lum=True, lisse=False)
    for s in (-1, 1): m.boule(s * 3.35, 1.75, 6.55, .26, "lampe", 8, 5, lum=True); m.cylindre(s * 3.35, .7, 6.55, .09, .85, "noir", 6)
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((26, 12), (-140, 25)))


# ================================================================= MAIRIE
def mairie():
    m = Modele("mairie", ombre=2.4, graine=3); BR, Y0, Y1, Y2 = "brique", .8, 4.6, 8.5
    m.boite(0, 0, 0, 14.4, Y0, 8.8, PC, biseau=.1); m.boite(0, Y0, 0, 14, Y2 - Y0, 8.4, BR)
    m.boite(0, Y0, 2.2, 5.0, Y2 - Y0 + .6, 5.4, BR); m.boite(0, 0, 2.2, 5.3, Y0, 5.8, PC, biseau=.1); F = 4.9
    for y, h, d in ((Y1 - .15, .3, .14), (Y2 - .1, .4, .3)): m.boite(0, y, 0, 14 + 2 * d, h, 8.4 + 2 * d, PC, biseau=.08); m.boite(0, y + (.6 if y > 6 else 0), 2.2, 5.0 + 2 * d, h, 5.4 + 2 * d, PC, biseau=.08)
    for sx in (-1, 1):
        for z in (-4.2, 4.2): m.chaine(sx * 7, z, Y0, Y1 - .15, PC, .62); m.chaine(sx * 7, z, Y1 + .15, Y2 - .1, PC, .62)
        m.chaine(sx * 2.5, F, Y0, Y1 - .15, PC, .56); m.chaine(sx * 2.5, F, Y1 + .15, Y2 + .5, PC, .56)
    for s in (-1, 1):
        for k in (3.75, 5.75):
            m.fenetre(s * k, Y0 + .8, 4.2, 1.0, 2.05, "blanc", "vitre", "surbaisse", None, (1, 2), PC, linteau=PC); m.fenetre(s * k, Y1 + .9, 4.2, 1.0, 2.05, "blanc", "vitre", "rect", None, (1, 2), PC, linteau=PC)
            with m.a(s * k, 0, -4.2, ry=180): m.fenetre(0, Y0 + .8, 0, 1.0, 2.05, "blanc", linteau=PC, croix=(1, 2)); m.fenetre(0, Y1 + .9, 0, 1.0, 2.05, "blanc", linteau=PC, croix=(1, 2))
        with m.a(s * 7, 0, 0, ry=s * 90):
            for x in (-2.2, 0, 2.2): m.fenetre(x, Y0 + .8, 0, 1.0, 2.05, "blanc", linteau=PC, croix=(1, 2)); m.fenetre(x, Y1 + .9, 0, 1.0, 2.05, "blanc", linteau=PC, croix=(1, 2))
    with m.a(ry=180):
        for x in (-1.2, 1.2): m.fenetre(x, Y1 + .9, 4.2, 1.0, 2.05, "blanc", linteau=PC, croix=(1, 2))
        m.porte(0, Y0, 4.2, 1.5, 2.6, "bleu", PC, double=True)
    # avant-corps : porte, balcon, drapeaux, horloge
    m.marches(0, F + .1, 3.0, 4, .2, .36); m.porte(0, Y0, F, 1.9, 3.1, "bleu", PC, "cintre", double=True, c=.24); m.boite(0, Y0 + 2.12, F + .07, 1.8, .12, .1, PC)
    for s in (-1, 1): m.boite(s * 1.75, Y0 + 2.2, F + .3, .3, .5, .3, "lampe", lum=True); m.boite(s * 1.75, Y0 + 2.7, F + .3, .42, .12, .42, "noir"); m.boite(s * 1.75, Y0 + 2.08, F + .2, .16, .12, .5, "noir")
    m.boite(0, Y1 - .15, F + .55, 4.4, .3, 1.3, PC, biseau=.06); m.gardecorps(-2.1, F + 1.1, 2.1, F + 1.1, Y1 + .15, .9, "noir", .22, .045, .09)
    for s in (-1, 1): m.gardecorps(s * 2.1, F, s * 2.1, F + 1.1, Y1 + .15, .9, "noir", .3, .045, .09); m.extrusion([(s * 1.7 - .14, Y1 - .15), (s * 1.7 - .14, Y1 - .8), (s * 1.7 + .14, Y1 - .8), (s * 1.7 + .14, Y1 - .15)], F, F + .7, PC)
    for x in (-1.45, 0, 1.45): m.fenetre(x, Y1 + .2, F, .92, 2.4, "blanc", "vitre", "cintre", None, (1, 2), None, c=.14)
    for i, a in enumerate((-38, 0, 38)):
        with m.a(math.sin(math.radians(a)) * 2.6, Y1 + 1.0, F + 1.1, ry=a, rx=34): m.drapeau(0, 0, 0, 1.9, l=1.1, ht=.75, ry=-a * .7)
    m.boite(0, Y2 - .72, F + .02, 4.3, .86, .16, PC, biseau=.05); m.texte("MAIRIE", 0, Y2 - .55, F + .1, .74, "bleu_nuit", .08, espace=1.2)
    m.extrusion([(-2.85, Y2 + .9), (2.85, Y2 + .9), (0, Y2 + 3.5)], F - 4.0, F, PC); m.toit(0, Y2 + .82, 2.6, 6.3, 3.0, 5.3, AR, faitage="z", rive=.2, tete=PC)
    with m.a(0, Y2 + 1.95, F + .28, rx=90): m.revolution([(.98, 0), (.98, .12), (.84, .2)], "or", 20)
    m.plat(cercle(.82, 20, 0, Y2 + 1.95), F + .49, "#fff6d8", lum=True)
    for i in range(12): a = i * math.pi / 6; m.boite(math.sin(a) * .68, Y2 + 1.95 + math.cos(a) * .68 - .05, F + .5, .08, .1, .04, "noir")
    m.barre((0, Y2 + 1.95, F + .54), (-.38, Y2 + 2.25, F + .54), .1, .04, "noir"); m.barre((0, Y2 + 1.95, F + .56), (.12, Y2 + 2.55, F + .56), .07, .04, "noir")
    # toit, lucarnes, campanile
    m.toit(0, Y2 + .28, 0, 15.0, 3.6, 9.4, AR, croupe=4.0, rive=.2); m.rangs(0, Y2 + .28, 0, 15.0, 3.6, 9.4, AC, 7, croupe=4.0, rive=.2)
    for s in (-1, 1): lucarne(m, s * 4.7, Y2 + .7, 3.9, 1.35, 1.35, PC, AR); m.boite(s * 4.6, Y2 + 1.4, -2.2, .9, 3.0, .7, BR); m.boite(s * 4.6, Y2 + 4.3, -2.2, 1.1, .25, .9, PC, biseau=.06); epi(m, s * 3.5, Y2 + 3.85, 0, 1.2)
    y = Y2 + 3.6; m.boite(0, y, 0, 1.7, .9, 1.7, PC, biseau=.06)
    for sx in (-1, 1):
        for sz in (-1, 1): m.boite(sx * .62, y + .9, sz * .62, .24, 1.5, .24, "blanc")
    m.boite(0, y + 2.4, 0, 1.75, .25, 1.75, PC, biseau=.06); q = lambda e, yy: [(-e, yy, -e), (e, yy, -e), (e, yy, e), (-e, yy, e)]; m.loft([q(.95, y + 2.65), q(.5, y + 3.3), q(.05, y + 4.6)], AR); epi(m, 0, y + 4.4, 0, 1.0, "or")
    m.revolution([(0, 0), (.22, -.06), (.3, -.5), (.46, -.75), (.4, -.8)], "or", 10, 0, y + 2.3, 0)
    for s in (-1, 1):
        for k in (3.5, 4.7, 5.9): m.buisson(s * k, 5.0, .48, "feuille", ("rouge", "blanc", "#4a6fd0"))
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((24, 10), (-145, 24)))


# ================================================================= VILLA DURENNE
def villa():
    m = Modele("villa_durenne", ombre=2.2, graine=4); CR, VE, Y0, Y1, Y2 = "#f7e6c4", "#5fae9f", .7, 4.0, 7.2
    m.boite(0, 0, 0, 11.4, Y0, 7.4, PC, biseau=.1); m.boite(0, Y0, 0, 11, Y2 - Y0, 7, CR)
    m.boite(0, Y0, 1.5, 3.9, Y2 - Y0 + .4, 5.4, CR); F = 4.2; m.boite(0, 0, 1.5, 4.2, Y0, 5.8, PC, biseau=.1)
    m.boite(0, Y1 - .1, 0, 11.25, .24, 7.25, "tuile_claire"); m.boite(0, Y1 - .1, 1.5, 4.12, .24, 5.62, "tuile_claire"); m.boite(0, Y2 - .1, 0, 11.4, .3, 7.4, "blanc", biseau=.08)
    for sx in (-1, 1):
        for z in (-3.5, 3.5): m.chaine(sx * 5.5, z, Y0, Y1 - .1, "brique_claire", .5); m.chaine(sx * 5.5, z, Y1 + .14, Y2 - .1, "brique_claire", .5)
        m.chaine(sx * 1.95, F, Y0, Y1 - .1, "brique_claire", .46); m.chaine(sx * 1.95, F, Y1 + .14, Y2 + .3, "brique_claire", .46)
    m.fenetre(3.75, Y0 + .75, 3.5, 1.05, 1.95, "blanc", "vitre", "rect", VE, (1, 2), linteau="brique_claire"); m.fenetre(3.75, Y1 + .75, 3.5, 1.05, 1.75, "blanc", "vitre", "rect", VE, (1, 2), linteau="brique_claire")
    with m.a(0, 0, -3.5, ry=180):
        for x in (-3.8, -1.3, 1.3, 3.8): m.fenetre(x, Y0 + .75, 0, .95, 1.9, "blanc", "vitre", "rect", None, (1, 2), linteau="brique_claire"); m.fenetre(x, Y1 + .75, 0, .95, 1.75, "blanc", "vitre", "rect", None, (1, 2), linteau="brique_claire")
    with m.a(5.5, 0, 0, ry=90):
        for x in (-1.8, 1.8): m.fenetre(x, Y0 + .75, 0, .95, 1.9, "blanc", "vitre", "rect", VE, (1, 2)); m.fenetre(x, Y1 + .75, 0, .95, 1.75, "blanc", "vitre", "rect", VE, (1, 2))
    with m.a(-5.5, 0, -1.6, ry=-90): m.fenetre(0, Y0 + .75, 0, .95, 1.9, "blanc", "vitre", "rect", None, (1, 2), linteau="brique_claire"); m.fenetre(0, Y1 + .75, 0, .95, 1.75, "blanc", "vitre", "rect", None, (1, 2), linteau="brique_claire")
    # travée centrale : perron, porte, balcon de bois, pignon à dentelle
    m.marches(0, F + 1.5, 2.2, 4, .175, .34); m.boite(0, 0, F + .75, 4.0, .7, 1.6, "pave", biseau=.05); m.porte(0, Y0, F, 1.4, 2.7, VE, "blanc", "cintre", double=True)
    for s in (-1, 1):
        m.boite(s * 1.75, Y0, F + 1.35, .17, 3.0, .17, "blanc"); m.boite(s * 1.75, Y0, F + 1.35, .3, .3, .3, "blanc"); m.barre((s * 1.75, Y0 + 2.2, F + 1.35), (s * 1.05, Y1 - .3, F + 1.35), .12, .1, "blanc")
        m.boite(s * 1.35, Y0 + 1.9, F + .2, .22, .36, .22, "lampe", lum=True); m.boite(s * 1.35, Y0 + 2.24, F + .2, .3, .08, .3, "noir"); m.gardecorps(s * 1.85, F + .05, s * 1.85, F + 1.45, Y1, .85, "blanc", .26, .06)
    m.boite(0, Y1 - .28, F + .75, 4.1, .28, 1.6, "blanc", biseau=.05); m.lambrequin(0, Y1 - .28, F + 1.52, 4.0, "blanc", .33, .28); m.gardecorps(-1.85, F + 1.45, 1.85, F + 1.45, Y1, .85, "blanc", .26, .06)
    m.porte(0, Y1, F, 1.3, 2.5, "vitre", "blanc", "cintre", c=.14)
    for s in (-1, 1): m.boite(s * 1.12, Y1 + .1, F + .06, .55, 2.1, .1, VE, biseau=.03)
    m.extrusion([(-1.95, Y2 + .3), (1.95, Y2 + .3), (0, Y2 + 3.1)], 0, F, CR); m.toit(0, Y2 + .18, 2.5, 5.0, 3.3, 4.6, AR, faitage="z", rive=.16, tete=CR)
    m.extrusion([(-1.7, Y2 + .42), (1.7, Y2 + .42), (0, Y2 + 2.85)], F + .3, F + .82, CR); m.fenetre(0, Y2 + .75, F + .82, .8, 1.15, "blanc", "vitre", "cintre", None, (1, 1), None)
    for s in (-1, 1): m.lambrequin(s * 1.2, Y2 + (.42 if s < 0 else 3.4) - (.18 if s < 0 else .0), F + 1.0, 2.4, "blanc", .34, .3, pente=s * -3.05 if s > 0 else 3.05)
    epi(m, 0, Y2 + 3.4, F + .75, 1.2, "blanc")
    # grand toit d'ardoise à croupes, lucarnes, cheminées
    m.toit(0, Y2 + .2, 0, 11.9, 3.3, 7.9, AR, croupe=2.7, rive=.18); m.rangs(0, Y2 + .2, 0, 11.9, 3.3, 7.9, AC, 6, croupe=2.7)
    lucarne(m, 3.75, Y2 + .55, 3.2, 1.25, 1.2, "blanc", AR)
    with m.a(0, 0, 0, ry=180): lucarne(m, 2.6, Y2 + .55, 3.2, 1.25, 1.2, "blanc", AR); lucarne(m, -2.6, Y2 + .55, 3.2, 1.25, 1.2, "blanc", AR)
    m.boite(3.6, Y2 + 1.2, -1.3, .8, 3.0, .7, "brique_claire"); m.boite(3.6, Y2 + 4.1, -1.3, 1.0, .22, .9, PC, biseau=.05)
    for t in (-1, 1): m.cylindre(3.6 + t * .22, Y2 + 4.3, -1.3, .13, .4, "tuile", 7)
    # tourelle d'angle
    a0 = math.pi / 8; X, Z = -5.0, 2.9; ap = 1.75 * math.cos(a0)
    m.revolution([(1.9, 0), (1.9, Y0), (1.75, Y0 + .02), (1.75, 8.6)], [PC, PC, CR], 8, X, 0, Z, lisse=False, a0=a0)
    for y in (Y1 - .1, 7.1, 8.5): m.revolution([(1.84, 0), (1.84, .24)], "tuile_claire" if y < 8 else "blanc", 8, X, y, Z, lisse=False, a0=a0)
    m.revolution([(2.15, 0), (2.15, .15), (1.55, 1.3), (.1, 5.0)], AR, 8, X, 8.7, Z, lisse=False, a0=a0); m.revolution([(1.28, 0), (1.2, .28)], AC, 8, X, 10.7, Z, lisse=False, a0=a0); m.revolution([(.88, 0), (.8, .28)], AC, 8, X, 11.8, Z, lisse=False, a0=a0); epi(m, X, 13.5, Z, 1.4, "or")
    for a in (0, -45, -90):
        with m.a(X + math.sin(math.radians(a)) * ap, 0, Z + math.cos(math.radians(a)) * ap, ry=a):
            m.fenetre(0, Y0 + .8, 0, .75, 1.9, "blanc", "vitre", "cintre", None, (1, 2)); m.fenetre(0, Y1 + .7, 0, .75, 1.7, "blanc", "vitre", "cintre", None, (1, 2)); m.fenetre(0, 7.45, 0, .7, .85, "blanc", "vitre", "rect", None, (1, 0), None)
    for x, z in ((2.7, 4.1), (3.8, 4.25), (4.9, 4.1), (-2.6, 4.9)): m.buisson(x, z, .55, "feuille", HORTENSIAS, n=8)
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((26, 10), (-145, 24)))


# ================================================================= PALÉOSPACE
def paleospace():
    m = Modele("paleospace", ombre=2.4, graine=5); BO, BC, BF, VI = "#c08a55", "#d6a871", "#8f6238", "#9fd0e2"
    m.boite(0, .35, 0, 27, .35, 11.5, "bois_clair", biseau=.04)                                   # plateforme sur pilotis, au-dessus du marais
    for i in range(10):
        for z in (-5, 0, 5): m.cylindre(-12.6 + i * 2.8, 0, z, .16, .4, "bois_fonce", 6)
    # aile d'exposition en lames de bois
    m.boite(-6.6, .7, -.8, 12.6, 4.2, 7.6, BF)
    for i in range(48):
        h = 4.1 if i % 3 else 3.9; m.boite(-12.75 + i * .262, .72, 3.06, .17, h, .2, (BO, BC, "#b37b48")[(i * 7) % 5 % 3], bas=False)
    for i in range(29): m.boite(-12.95, .72, -4.45 + i * .262, .2, 4.1 if i % 3 else 3.9, .17, (BO, BC, "#b37b48")[(i * 7) % 5 % 3], bas=False)
    for i in range(24): m.boite(-12.6 + i * .524, .72, -4.66, .34, 4.1, .16, (BO, BC, "#b37b48")[(i * 7) % 5 % 3], bas=False)
    # hall vitré
    m.boite(4.6, .7, -.4, 9.8, 4.4, 7.2, VI, lum=True)
    for i in range(8): x = -.3 + i * 1.4; m.boite(x, .7, 3.24, .13, 4.4, .16, "#4c5963", bas=False); m.boite(x, .7, -4.04, .13, 4.4, .16, "#4c5963", bas=False)
    for i in range(6): m.boite(9.54, .7, 3.1 - i * 1.4, .16, 4.4, .13, "#4c5963", bas=False)
    for y in (.7, 2.95): m.boite(4.6, y, -.4, 9.98, .14, 7.4, "#4c5963")
    for x in (2.5, 7.0): m.tube([(x, .7, 1.5), (x - .5, 3.0, 1.5)], .16, BO, 6)
    # toits plats débordants et végétalisés, en légère pente opposée
    m.loft([[(-13.6, 4.75, z), (.2, 5.35, z), (.2, 5.75, z), (-13.6, 5.15, z)] for z in (-5.3, 4.6)], BF); m.loft([[(-13.3, 5.15, z), (-.1, 5.74, z), (-.1, 5.92, z), (-13.3, 5.33, z)] for z in (-5.0, 4.3)], "herbe")
    m.loft([[(-1.0, 5.0, z), (11.2, 5.75, z), (11.2, 6.1, z), (-1.0, 5.35, z)] for z in (-5.0, 5.4)], "blanc"); m.loft([[(-.6, 5.36, z), (10.8, 6.08, z), (10.8, 6.2, z), (-.6, 5.48, z)] for z in (-4.6, 5.0)], "#8b99a3")
    for i in range(26): x = m.rnd.uniform(-12.6, -1.2); m.boule(x, 5.9 + (x + .1) * .0447, m.rnd.uniform(-4.5, 3.9), m.rnd.uniform(.14, .3), m.rnd.choice(("feuille", "feuille_claire", "feuille_claire", "jaune", "rose")), 6, 3, sy=.8)
    for i in range(3): m.barre((10.6, .7, -4 + i * 4.1), (10.6, 5.75, -4 + i * 4.1), .2, .2, BO)
    # planétarium
    m.revolution([(3.0, 0), (3.0, .8), (2.9, .82), (2.9, 5.0)], ["pierre_claire", "pierre_claire", "enduit"], 20, -8.4, 0, -5.2); m.revolution([(3.05, 0), (2.95, .9), (2.45, 1.9), (1.6, 2.6), (.7, 2.95), (0, 3.0)], "#dfe7ec", 20, -8.4, 4.9, -5.2)
    for i in range(12): a = m.rnd.uniform(0, 6.28); e = m.rnd.uniform(.3, 1.2); m.boule(-8.4 + math.cos(a) * math.cos(e) * 3.0, 4.95 + math.sin(e) * 2.95, -5.2 + math.sin(a) * math.cos(e) * 3.0, .15, "lampe", 6, 4, lum=True)
    # ammonite géante sur le bardage
    with m.a(-9.8, 2.85, 3.2):
        pts, r = [], []
        for i in range(40): t = i / 39; a = t * math.pi * 4.6 - .6; R = .16 + 1.35 * t ** 1.35; pts.append((math.cos(a) * R, math.sin(a) * R, .1)); r.append(.07 + .36 * t ** 1.3)
        m.tube(pts, r, "#f2d6a2", 7)
        for i in range(10, 40, 2): p = pts[i]; m.boite(p[0] * (1 + r[i] * .15 / max(.1, math.hypot(*p[:2]))), p[1] - .04, .08 + r[i], .09, .09, .09, "#c98f4e")
    # ligne du méridien : traverse le parvis, le toit et la façade
    XM = 1.2; m.boite(XM, .68, 4.6, .3, .06, 2.4, "#1f7fd6"); m.boite(XM, .7, 3.36, .3, 4.5, .1, "#1f7fd6"); m.loft([[(XM - .15, 5.36 + .07, z), (XM + .15, 5.36 + .1, z), (XM + .15, 5.68, z), (XM - .15, 5.66, z)] for z in (-5.05, 5.45)], "#1f7fd6")
    m.porte(4.6, .7, 3.22, 2.2, 2.9, "#5f8ea6", "blanc", double=True, bouton="blanc"); m.boite(4.6, 3.75, 3.9, 3.4, .18, 1.5, BO, biseau=.04)
    m.texte("PALÉOSPACE", -4.35, 3.05, 3.2, .98, "blanc", .16, lum=True, espace=1.02)
    # rampe et garde-corps, roseaux
    m.loft([[(x, 0, 9.0), (x, .02, 9.0), (x, .68, 5.75), (x, .3, 5.75)] for x in (3.1, 6.1)], "bois_clair")
    for a, b in ((-13.3, 2.9), (6.3, 13.3)): m.gardecorps(a, 5.6, b, 5.6, .7, .85, BF, .9, .08, .1)
    for i in range(90):
        c = m.rnd.choice(((-13.6, -9.5), (-4.5, 0.5), (8, 13.6))); x, z = m.rnd.uniform(*c), m.rnd.uniform(6.1, 7.4); h = m.rnd.uniform(1.1, 2.1); d = m.rnd.uniform(-.2, .2)
        m.loft([[(x - .08, 0, z), (x + .08, 0, z), (x, 0, z + .09)], [(x + d, h, z)] * 3], m.rnd.choice(("feuille", "feuille_claire", "#9aa84a")))
        if i % 3 == 0: m.cylindre(x + d * .9, h * .85, z, .08, .45, "#7a4a2c", 5)
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((24, 13), (-145, 28)))


# ================================================================= GARE
def gare():
    m = Modele("gare", ombre=2.2, graine=6); EN, BR, TU, Y1, Y2 = "#f6ead0", "brique_claire", "tuile", 3.9, 6.9
    m.boite(0, 0, -.6, 16.6, .3, 9.8, "pave", biseau=.06)
    m.boite(0, .3, 0, 6.6, Y2 - .3, 5.8, EN); m.boite(0, .3, 0, 6.8, .6, 6.0, "pierre_ombre", biseau=.05); m.boite(0, Y1 - .1, 0, 6.76, .24, 5.96, BR)
    for s in (-1, 1):
        for z in (-2.9, 2.9): m.chaine(s * 3.3, z, .9, Y1 - .1, BR, .5); m.chaine(s * 3.3, z, Y1 + .14, Y2 - .1, BR, .5)
        # ailes basses
        m.boite(s * 5.3, .3, 0, 4.0, 3.2, 5.0, EN); m.boite(s * 5.3, .3, 0, 4.15, .6, 5.15, "pierre_ombre", biseau=.05); m.chaine(s * 7.3, 2.5, .9, 3.45, BR, .46); m.chaine(s * 7.3, -2.5, .9, 3.45, BR, .46)
        m.toit(s * 5.45, 3.48, 0, 4.5, 1.9, 6.0, TU, rive=.16); m.rangs(s * 5.45, 3.48, 0, 4.5, 1.9, 6.0, "tuile_claire", 5, rive=.16)
        m.fenetre(s * 5.3, 1.2, 2.5, 1.5, 1.7, "blanc", "vitre", "surbaisse", None, (1, 1), linteau=None, c=.16)
        with m.a(s * 5.3, 0, -2.5, ry=180): m.fenetre(0, 1.2, 0, 1.5, 1.7, "blanc", "vitre", "surbaisse", None, (1, 1), c=.16)
        with m.a(s * 7.3, 0, 0, ry=s * 90): m.fenetre(0, 1.2, 0, 1.1, 1.7, "blanc", "vitre", "surbaisse", "vert_eau", (1, 1))
        m.fenetre(s * 2.05, Y1 + .7, 2.9, .9, 1.45, "blanc", "vitre", "rect", "vert_eau", (1, 1), linteau=BR)
        with m.a(s * 1.7, 0, -2.9, ry=180): m.fenetre(0, Y1 + .7, 0, .9, 1.45, "blanc", "vitre", "rect", "vert_eau", (1, 1), linteau=BR); m.porte(0, .3, 0, 1.3, 2.6, "#4f8f86", BR, "cintre")
    # pignon à colombages au-dessus de l'entrée, grand toit
    m.toit(0, Y2 - .05, 0, 8.0, 2.9, 7.1, TU, rive=.18); m.rangs(0, Y2 - .05, 0, 8.0, 2.9, 7.1, "tuile_claire", 7)
    for s in (-1, 1):
        with m.a(0, 0, 0, ry=0 if s > 0 else 180):
            m.extrusion([(-1.7, Y2 - .1), (1.7, Y2 - .1), (1.7, Y2 + .5), (0, Y2 + 2.6), (-1.7, Y2 + .5)], 0, 3.0, "enduit")
            for t in (-1, 1): m.barre((t * 2.1, Y2 + .15, 1.75), (0, Y2 + 2.78, 1.75), .2, 3.1, TU); m.barre((t * 1.55, Y2 + .42, 3.06), (0, Y2 + 2.35, 3.06), .16, .1, "colombage"); m.barre((t * .85, Y2 + .1, 3.05), (t * .85, Y2 + 1.2, 3.05), .15, .1, "colombage")
            m.boite(0, Y2 - .05, 3.05, 3.4, .16, .1, "colombage"); epi(m, 0, Y2 + 2.8, 3.1, .9, "blanc")
            with m.a(0, Y2 + 1.12, 3.02, rx=90): m.revolution([(.6, 0), (.6, .14), (.52, .2)], "bleu_nuit", 16)
            m.plat(cercle(.51, 16, 0, Y2 + 1.12), 3.24, "#fff6d8", lum=True)
            for i in range(4): a = i * math.pi / 2; m.boite(math.sin(a) * .4, Y2 + 1.08 + math.cos(a) * .4, 3.25, .08, .09, .03, "noir")
            m.barre((0, Y2 + 1.12, 3.27), (.22, Y2 + 1.25, 3.27), .08, .03, "noir"); m.barre((0, Y2 + 1.12, 3.29), (0, Y2 + 1.5, 3.29), .06, .03, "noir")
    m.fenetre(0, Y1 + .7, 2.9, 1.2, 1.45, "blanc", "vitre", "rect", None, (2, 1), linteau=BR)
    for x in (-3.0, 3.0): m.boite(x * .75, Y2 + 1.2, -.9, .7, 2.6, .6, BR); m.boite(x * .75, Y2 + 3.7, -.9, .9, .2, .8, PC, biseau=.05)
    # entrée et marquise de fer et verre
    m.porte(0, .3, 2.9, 2.0, 2.75, "#4f8f86", BR, "cintre", double=True)
    for s in (-1, 1): m.fenetre(s * 2.25, 1.2, 2.9, .95, 1.7, "blanc", "vitre", "surbaisse", None, (1, 1), c=.14)
    m.loft([[(x, 3.62, 2.9), (x, 3.52, 2.9), (x, 3.2, 4.9), (x, 3.3, 4.9)] for x in (-3.3, 3.3)], "#4f8f86"); m.lambrequin(0, 3.3, 4.93, 6.6, "blanc", .33, .28)
    for s in (-1, 1): m.cylindre(s * 3.0, .3, 4.65, .08, 2.95, "#4f8f86", 8); m.cylindre(s * 3.0, .3, 4.65, .16, .35, "#4f8f86", 8); m.barre((s * 3.0, 2.6, 4.65), (s * 2.3, 3.25, 4.65), .08, .08, "#4f8f86")
    # nom de la gare sur la marquise
    m.boite(0, 3.42, 4.78, 5.9, .78, .14, "bleu_nuit", biseau=.05); m.texte("VILLERS-SUR-MER", 0, 3.62, 4.85, .56, "blanc", .05, lum=True, espace=1.04)
    # quai (côté voies), auvent et bancs
    with m.a(0, 0, 0, ry=180):
        m.loft([[(x, 3.72, 2.5), (x, 3.6, 2.5), (x, 3.15, 5.0), (x, 3.27, 5.0)] for x in (-7.4, 7.4)], TU); m.lambrequin(0, 3.27, 5.02, 14.8, "blanc", .4, .3)
        for x in (-6.9, -2.3, 2.3, 6.9): m.boite(x, .0, 4.7, .16, 3.25, .16, "#4f8f86")
    for x in (-4.2, 4.2): m.boite(x, .72, 3.5, 1.6, .1, .5, "bois"); m.boite(x, .95, 3.28, 1.6, .4, .08, "bois"); m.boite(x - .6, .3, 3.5, .1, .45, .45, "noir"); m.boite(x + .6, .3, 3.5, .1, .45, .45, "noir")
    for s in (-1, 1): m.boite(s * 7.3, .3, 3.6, .7, .5, .7, "bois_fonce", biseau=.04); m.buisson(s * 7.3, 3.6, .42, "feuille", ("rouge", "rose_vif"), .7)
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((25, 11), (-150, 22)))


# ================================================================= OFFICE DE TOURISME
def office():
    m = Modele("office_tourisme", ombre=2.0, graine=7); CO, TU, Y1 = "colombage_vert", "tuile", 3.1
    m.boite(0, 0, 0, 9.6, .3, 7.4, "pave", biseau=.05); m.boite(0, .3, 0, 8.6, .8, 6.0, "brique_claire", biseau=.04); m.boite(0, 1.1, 0, 8.4, 2.2, 5.8, "enduit"); m.boite(0, 1.06, 0, 8.7, .14, 6.1, PC)
    # étage en encorbellement à colombages
    m.boite(0, 3.3, 0, 8.9, 2.3, 6.3, "enduit"); m.boite(0, 3.2, 0, 9.0, .2, 6.4, CO)
    for i in range(10): m.boite(-4.2 + i * .933, 3.0, 0, .18, .22, 6.6, melange(CO, "#000000", .15))
    for ry, l, z in ((0, 8.9, 3.15), (180, 8.9, 3.15), (90, 6.3, 4.45), (-90, 6.3, 4.45)):
        with m.a(ry=ry): m.colombage(0, 3.4, z, l, 2.2, CO, 7 if l > 7 else 5, (0, -1), milieu=False, larg=.16)
    for x in (-2.54, 0, 2.54): m.fenetre(x, 4.0, 3.17, .9, 1.1, "blanc", "vitre", "rect", None, (1, 1), None); m.boite(x, 3.68, 3.42, 1.15, .22, .3, "bois_fonce"); m.fleurs([(x - .45 + .18 * i, 3.98 + (i % 2) * .06, 3.45) for i in range(6)], .12)
    with m.a(ry=180):
        for x in (-2.54, 0, 2.54): m.fenetre(x, 4.0, 3.17, .95, 1.1, "blanc", "vitre", "rect", None, (1, 1), None); m.fenetre(x, 1.5, 2.9, 1.1, 1.3, "blanc", "vitre", "rect", None, (1, 1))
    for s in (-1, 1):
        with m.a(s * 4.2, 0, 0, ry=s * 90): m.fenetre(0, 1.5, 0, 1.3, 1.3, "blanc", "vitre", "rect", None, (2, 1)); m.fenetre(0, 4.0, .27, .95, 1.1, "blanc", "vitre", "rect", None, (1, 1), None)
    # vitrines et porte
    for s in (-1, 1): m.fenetre(s * 2.55, 1.15, 2.9, 2.3, 1.6, "blanc", "vitre", "rect", None, (2, 0), None); m.store(s * 2.55, 3.1, 3.05, 2.7, "#5fae9f", "blanc", .95, .45, 8)
    m.porte(0, .3, 3.03, 1.2, 2.45, "#e0673f", "blanc", "rect", .5)
    for s in (-1, 1): m.boite(s * 2.55, .3, 3.2, 2.3, .45, .45, "bois_fonce", biseau=.04); m.fleurs([(s * 2.55 - .95 + .21 * i, .86 + (i % 2) * .07, 3.2 + (i % 3 - 1) * .1) for i in range(10)], .15)
    # toit normand : grand toit à demi-croupes, pignon de façade, épis
    m.toit(0, 5.55, 0, 10.0, 3.3, 7.5, TU, croupe=1.7, rive=.18); m.rangs(0, 5.55, 0, 10.0, 3.3, 7.5, "tuile_claire", 7, croupe=1.7)
    m.extrusion([(-1.85, 5.5), (1.85, 5.5), (0, 8.15)], 0, 3.32, "enduit")
    for t in (-1, 1): m.barre((t * 2.25, 5.36, 1.95), (0, 8.38, 1.95), .22, 3.5, TU); m.barre((t * 1.7, 5.62, 3.4), (0, 7.95, 3.4), .17, .14, CO); epi(m, t * 3.3, 8.8, 0, 1.0, "vert_eau")
    m.boite(0, 5.5, 3.38, 3.7, .17, .12, CO); epi(m, 0, 8.35, 3.45, .9, "vert_eau")
    with m.a(0, 6.62, 3.34, rx=90): m.revolution([(.62, 0), (.62, .16), (.54, .2)], "blanc", 18)
    m.plat(cercle(.53, 18, 0, 6.62), 3.56, "#2476c8", lum=True); m.boule(0, 6.9, 3.56, .1, "blanc", 8, 5, lum=True); m.boite(0, 6.28, 3.58, .16, .44, .08, "blanc", lum=True); m.boite(-.05, 6.64, 3.58, .24, .1, .08, "blanc", lum=True); m.boite(0, 6.23, 3.58, .34, .1, .08, "blanc", lum=True)
    # enseigne
    m.boite(0, 3.0, 3.42, 6.9, .62, .14, "#2f7f78", biseau=.04); m.texte("OFFICE DE TOURISME", 0, 3.16, 3.49, .44, "blanc", .05, lum=True, espace=1.05)
    # présentoir de plans et panneau « bienvenue »
    m.boite(-4.35, .3, 3.9, .1, 1.7, .1, "bois_fonce"); m.boite(-3.25, .3, 3.9, .1, 1.7, .1, "bois_fonce"); m.boite(-3.8, 1.0, 3.9, 1.3, .95, .1, "blanc"); m.boite(-3.8, 1.06, 3.965, 1.14, .83, .06, "#bfe0ee"); m.extrusion([(-4.35, 1.1), (-3.3, 1.1), (-3.3, 1.55), (-3.7, 1.45), (-4.0, 1.6), (-4.35, 1.5)], 3.95, 4.03, "herbe"); m.boule(-3.75, 1.4, 4.04, .06, "rouge", 6, 4); m.toit(-3.8, 1.98, 3.9, 1.6, .3, .5, TU, rive=.06)
    for x, z in ((4.3, 3.3), (4.5, -2.8), (-4.55, -2.8)): m.buisson(x, z, .5, "feuille", HORTENSIAS, .2, 8)
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((24, 11), (-145, 22)))


# ================================================================= MARCHÉ COUVERT
def marche():
    m = Modele("marche_couvert", ombre=2.6, graine=8); BO, BF, TU = "bois", "bois_fonce", "tuile"
    m.boite(0, 0, 0, 17.4, .16, 11.4, "pave", biseau=.05); m.boite(0, .14, 0, 16.4, .08, 10.4, melange("pave", "pierre_ombre", .4))
    HX, HZ, H = 7.6, 4.7, 3.9
    for i in range(6):
        x = -HX + i * HX * 2 / 5
        for z in (-HZ, HZ):
            m.boite(x, .2, z, .8, .7, .8, PC, biseau=.08); m.boite(x, .85, z, .42, H - .85, .42, BO, biseau=.05)
            for t in (-1, 1):
                if -HX - .1 < x + t * 1.2 < HX + .1: m.barre((x, H - 1.25, z), (x + t * 1.2, H - .05, z), .24, .22, BF)
            m.barre((x, H - 1.25, z), (x, H - .05, z - math.copysign(1.2, z)), .24, .22, BF)
        # fermes de la charpente
        m.boite(x, H + .02, 0, .3, .34, 2 * HZ + .5, BO)
        if i in (0, 5): continue
        m.boite(x, H + .3, 0, .3, 3.0, .32, BO)
        for t in (-1, 1): m.barre((x, H + .25, t * (HZ + .1)), (x, H + 3.3, 0), .28, .3, BO); m.barre((x, H + .5, t * .1), (x, H + 1.75, t * 2.2), .2, .2, BF)
    for z in (-HZ, HZ): m.boite(0, H, z, 2 * HX + .8, .38, .42, BO, biseau=.05)
    for t in (-1, 1): m.boite(0, H + 1.7, t * 2.35, 2 * HX - 2.6, .24, .26, BF)
    # grand toit de tuiles : deux pans, lanterneau, petites croupes
    m.toit(0, H + .28, 0, 17.4, 3.6, 11.6, TU, croupe=2.3, rive=.2, sous="bois_clair"); m.rangs(0, H + .28, 0, 17.4, 3.6, 11.6, "tuile_claire", 8, croupe=2.3, rive=.2)
    m.boite(0, H + 3.0, 0, 7.0, 1.55, 2.2, "enduit"); m.toit(0, H + 4.5, 0, 7.8, 1.2, 3.0, TU, rive=.14, croupe=.8)
    for s in (0, 180):
        with m.a(ry=s):
            for i in range(6): m.boite(-2.75 + i * 1.1, H + 3.72, 1.1, .85, .55, .1, "lampe", lum=True); m.boite(-2.75 + i * 1.1, H + 3.68, 1.12, .06, .62, .12, "blanc")
    for s in (-1, 1): epi(m, s * 6.4, H + 3.85, 0, 1.2, "vert_eau"); epi(m, s * 3.1, H + 5.65, 0, .9, "vert_eau")
    # pignon d'entrée et enseigne
    m.extrusion([(-2.5, H + .3), (2.5, H + .3), (0, H + 2.9)], 2.0, 5.95, "enduit")
    for t in (-1, 1): m.barre((t * 2.95, H + .1, 4.2), (0, H + 3.15, 4.2), .24, 4.0, TU); m.barre((t * 2.3, H + .42, 6.02), (0, H + 2.7, 6.02), .2, .16, "colombage")
    m.boite(0, H + .28, 6.0, 5.1, .22, .18, "colombage"); m.boite(0, H + 1.55, 6.02, .18, 1.1, .1, "colombage"); m.boite(0, H + 1.6, 6.02, 2.1, .16, .12, "colombage"); epi(m, 0, H + 3.15, 6.05, 1.0, "vert_eau")
    m.boite(0, H + .55, 6.08, 3.5, .84, .16, "bleu_nuit", biseau=.05); m.texte("MARCHÉ", 0, H + .72, 6.16, .66, "#ffe9b8", .07, lum=True, espace=1.12)
    # guirlande de lampions
    for i in range(15): x = -7 + i; m.boule(x, H - .5 - .16 * math.sin((i % 5) / 4 * math.pi), HZ + .35, .13, ("lampe", "#ff9d7a", "#a8e0d0")[i % 3], 6, 4, lum=True)
    # étals : store rayé, cageots de couleurs
    def etal(x, z, ry, c, tas):
        with m.a(x, .22, z, ry=ry):
            m.boite(0, 0, 0, 2.5, .75, 1.0, "bois_clair"); m.boite(0, .75, .08, 2.7, .08, 1.2, BO); m.store(0, 2.35, -.4, 2.7, c, "blanc", 1.2, .4, 6)
            for s in (-1, 1): m.boite(s * 1.28, 0, -.42, .08, 2.35, .08, "blanc"); m.boite(s * 1.28, .8, .72, .06, 1.15, .06, "blanc")
            for i, t in enumerate(tas):
                xx = -.84 + i * .84; m.boite(xx, .83, .15, .74, .16, .8, "bois_fonce")
                for k in range(7): m.boule(xx + (-.2, .06, .24, -.1, .18, -.22, .04)[k], .99 + (k > 4) * .13, (-.1, -.14, -.02, .14, .22, .34, .06)[k] + .12, .14, t, 6, 4)
    etal(-5.6, 2.6, 0, "#d9534a", ("#d8413a", "#8fbf3f", "#f0b83c")); etal(5.6, 2.6, 0, "#3f8fc4", ("#a9cfe0", "#f29a78", "#c9d6dc")); etal(-2.3, -2.6, 0, "#5fae9f", ("#f4d06a", "#f7ecc8", "#e8a33c")); etal(2.3, -2.6, 0, "#e88a3c", ("rose_vif", "violet", "jaune")); etal(-5.6, -2.6, 180, "#7a63b5", ("#e8a33c", "#c98a4e", "#efc27a")); etal(5.6, -2.6, 180, "#d9534a", ("#6fae46", "#e0673f", "#7a3f8f"))
    m.finir(SORTIE, categorie="lieu", centrer=True, vues=((26, 10), (-150, 20), (15, 3, .55)))


for nom, f in (("casino", casino), ("mairie", mairie), ("villa_durenne", villa), ("paleospace", paleospace), ("gare", gare), ("office_tourisme", office), ("marche_couvert", marche)):
    if demande(nom): f()
