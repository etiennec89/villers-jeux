# Huit villas Belle Époque de bord de mer, toutes inventées.
#   blender -b --python outils/ville/decors_villas.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_archi import *

FL = [ROUGE, ROSE, "#f7e08a"]


def colombages():
    """Rez-de-chaussée de pierre, étage à pans de bois bruns, grand pignon et balcon."""
    m = Modele("villa_colombages", "villa"); c = BOIS
    soubassement(m, 0, 0, 9, 6.4)
    corps(m, 0, .5, 0, 9, 2.7, 6.4, PIERRE); corps(m, 0, 3.2, 0, 9, 2.6, 6.4, ENDUIT)
    corps(m, -2.4, .5, 2.6, 4, 2.7, 3, PIERRE); corps(m, -2.4, 3.2, 2.7, 4.2, 2.6, 3.2, ENDUIT)
    soubassement(m, -2.4, 2.6, 4, 3)
    bandeau(m, 0, 3.1, 0, 9, 6.4, c, .22, .08); bandeau(m, -2.4, 3.08, 2.7, 4.2, 3.2, c, .24, .08)
    chaines(m, 0, .55, 0, 9, 6.4, 2.55, faces=((1, 1), (1, -1), (-1, -1))); chaines(m, -2.4, .55, 2.6, 4, 3, 2.55, faces=((1, 1), (-1, 1)))
    # pignon de façade
    zf = 4.3
    m.prisme([(-4.5, 5.8), (-.3, 5.8), (-2.4, 8.9)], 0, zf, ENDUIT, nom="pignon")
    with m.place(-2.4, 0, zf):
        colombage(m, 0, 3.3, 4.2, 2.5, c, ["ux", "u", "ux"]); colombage_pignon(m, 0, 5.75, 4.2, 3.1, c, eventail=True, entrait=0)
        fenetre(m, 0, 4.3, 1.15, 1.25, volets=None, appui=None, nx=2, ny=2)
        for s in (-1, 1): fenetre(m, s * 1.4, 4.33, .75, 1.2, appui=None, nx=1, ny=2)
        jardiniere(m, 0, 4.1, 1.3, FL)
    with m.place(-2.4, 0, 4.1): bow(m, 0, .5, 2.6, .85, 2.5, mur=PIERRE, bois=BLANC, toit=TUILE, h_toit=.55, hf=1.35)
    with m.place(1.9, 0, 3.2):
        porte(m, -.9, .52, 1.15, 2.3, c="#7a3b32", arc=.3, marches=3); fenetre(m, 1.4, 1.15, 1.2, 1.45, arc=.3, volets="#7a3b32")
        colombage(m, 0, 3.3, 5, 2.5, c, ["ux", "", "ux"]); balcon(m, .1, 3.35, 4.2, 1.15, c, style="croix")
        fenetre(m, 0, 3.45, 1.15, 1.95, appui=None, ny=3)
        for s in (-1, 1): fenetre(m, s * 1.68, 4.35, .8, 1.1, appui=None, nx=1)
    # côtés et arrière
    for s in (-1, 1):
        with m.place(s * 4.5, 0, 0, ry=90 * s):
            colombage(m, 0, 3.3, 6.4, 2.5, c, ["x", "ux", "ux", "x"])
            colombage_pignon(m, 0, 5.75, 6.4, 2.6, c, n=4, entrait=0)
            for q in (-1, 1): fenetre(m, q * .8, 4.33, .85, 1.15, appui=None); fenetre(m, q * 1.5, 1.15, 1, 1.4, volets="#7a3b32")
    with m.place(0, 0, -3.2, ry=180):
        colombage(m, 0, 3.3, 9, 2.5, c, ["x", "u", "x", "u", "x"])
        for q in (-1.8, 1.8): fenetre(m, q, 4.33, 1.05, 1.15, appui=None)
        for q in (-2.6, 0, 2.6): fenetre(m, q, 1.15, 1.05, 1.4)
    with m.place(0, 5.8, 0, ry=90): m.prisme([(-3.2, 0), (3.2, 0), (1.44, 1.98), (-1.44, 1.98)], -4.5, 4.5, ENDUIT, nom="comble")
    couvre(m, demi_croupe(9, 6.4, 3.6, .5, .45, .55, 1.3), 0, 5.8, 0, TUILE, rangs=[9, 9, 4, 4], rive=c)
    couvre(m, deux_pans(4.9, 4.2, 3.1, .45, .35), -2.4, 5.8, 1.85, TUILE, ry=90, rangs=8, rive=c)
    lucarne(m, 2.1, 6.45, 2.65, 1.4, 1.1, 2, TUILE, ENDUIT, c)
    cheminee(m, 3.1, 7.2, -.9, 1.1, .7, 3.1); cheminee(m, -3.2, 8, -1.2, .8, .6, 2.2, pots=1)
    epi(m, -2.4, 9.05, 4.5, 1); epi(m, 3.6, 9.55, 0, 1); epi(m, -3.6, 9.55, 0, 1)
    for s in (-1, 1): m.barre((-2.4 + s * 1.85, 5.2, zf), (-2.4 + s * 1.85, 6.0, zf + .35), .13, .14, c, haut=(0, 1, -1))
    return m


def tourelle():
    """Brique et pierre, toit d'ardoise très pentu, tour d'angle à flèche."""
    m = Modele("villa_tourelle", "villa")
    soubassement(m, 0, 0, 8.4, 6.6)
    corps(m, 0, .5, 0, 8.4, 6, 6.6, BRIQUE); bandeau(m, 0, 3.35, 0, 8.4, 6.6); bandeau(m, 0, 6.35, 0, 8.4, 6.6, PIERRE, .28, .2)
    [chaines(m, 0, y, 0, 8.4, 6.6, 2.8, hb=.46, faces=((-1, 1), (-1, -1), (1, -1))) for y in (.55, 3.55)]
    # avant-corps central à pignon
    corps(m, -1.5, .5, 3.4, 3.1, 6.4, .9, BRIQUE); chaines(m, -1.5, .55, 3.4, 3.1, .9, 6.3, hb=.46, faces=((1, 1), (-1, 1)))
    m.prisme([(-3.05, 6.9), (.05, 6.9), (-1.5, 9.5)], 0, 3.85, BRIQUE, nom="pignon")
    couvre(m, deux_pans(4.2, 3.1, 2.6, .3, .28), -1.5, 6.9, 1.8, ARDOISE, ry=90, rangs=7, rive=BLANC)
    with m.place(-1.5, 0, 3.85):
        porte(m, 0, .52, 1.3, 2.45, c=MARINE, arc=.45, marches=3); marquise(m, 0, 3.25, 2.3, 1.05, ARDOISE)
        balcon(m, 0, 4.0, 2.2, .8, BLANC, consoles=0); fenetre(m, 0, 4.05, 1.2, 2.1, arc=.45, appui=None, ny=3, linteau=None)
        fenetre(m, 0, 7.25, .75, 1.05, arc=.37, appui=PIERRE)
    with m.place(0, 0, 3.3):
        for y, h in ((1.15, 1.65), (4.05, 1.6)):
            fenetre(m, 1.35, y, 1, h, arc=.3, volets=None, linteau=PIERRE)
    with m.place(-4.2, 0, 0, ry=-90):
        for y, h in ((1.15, 1.65), (4.05, 1.6)):
            for q in (-1.7, 1.7): fenetre(m, q, y, 1.05, h, volets=MARINE, linteau=PIERRE)
    with m.place(4.2, 0, 0, ry=90):
        for y, h in ((1.15, 1.65), (4.05, 1.6)):
            for q in (0, 2): fenetre(m, q, y, 1, h, linteau=PIERRE)
    with m.place(0, 0, -3.3, ry=180):
        for y, h in ((1.15, 1.65), (4.05, 1.6)):
            for q in (-2.7, 0, 2.7): fenetre(m, q, y, 1.05, h, linteau=PIERRE)
    couvre(m, quatre_pans(8.4, 6.6, 4.1, 3.4, .35), 0, 6.5, 0, ARDOISE, rangs=[10] * 4, rive=BLANC)
    # tour d'angle octogonale
    tx, tz, r = 3.7, 2.8, 1.75; ap = r * math.cos(math.pi / 8)
    m.cyl(tx, 0, tz, r + .12, .6, 8, PIERRE2, angle=22.5, lisse=0, nom="tour"); m.cyl(tx, .5, tz, r, 8, 8, BRIQUE, haut=False, angle=22.5, lisse=0, nom="tour")
    for y, k in ((3.35, .1), (6.35, .1), (8.35, .2)): m.cyl(tx, y, tz, r + k, .22, 8, PIERRE, bas=True, angle=22.5, lisse=0, nom="cordon")
    for a in (0, 45, 90, -45, 135):
        with m.place(tx, 0, tz, ry=a):
            with m.place(z=ap):
                if a in (0, 45, 90):
                    fenetre(m, 0, 1.15, .7, 1.7, nx=1, ny=3, arc=.2, appui=PIERRE)
                    fenetre(m, 0, 4.05, .7, 1.65, nx=1, ny=3, arc=.2, appui=PIERRE)
                fenetre(m, 0, 6.9, .75, 1.15, nx=2, ny=2, arc=.3, appui=None)
    fleche(m, tx, 8.5, tz, 2.15, 4.4, ARDOISE, rangs=9, e_epi=1.25)
    lucarne(m, 1.0, 7.05, 3.1, 1.1, 1.05, 1.9, ARDOISE, BLANC, BLANC, h_toit=.8)
    cheminee(m, -3.2, 7.3, -1.2, .8, 1, 3.6); cheminee(m, 2.3, 8.2, -1.4, 1.1, .7, 3.1)
    epi(m, -1.5, 9.65, 4, .9); epi(m, -1.7, 10.65, 0, 1); epi(m, 1.7, 10.65, 0, 1)
    return m


def jumelle():
    """Deux pignons vert d'eau, galerie de bois au milieu et clocheton."""
    m = Modele("villa_clocheton", "villa"); c, mur = "#4f9c92", ENDUIT
    soubassement(m, 0, 0, 10, 6)
    corps(m, 0, .5, 0, 10, 2.7, 6, "#f0e2c6"); corps(m, 0, 3.2, 0, 10, 2.5, 6, mur)
    bandeau(m, 0, 3.1, 0, 10, 6, c, .2, .07)
    for s in (-1, 1):
        x = 3.3 * s
        soubassement(m, x, 2.9, 3.4, 2.2); corps(m, x, .5, 2.9, 3.4, 2.7, 2.2, "#f0e2c6"); corps(m, x, 3.2, 2.95, 3.4, 2.5, 2.3, mur); bandeau(m, x, 3.09, 2.95, 3.4, 2.3, c, .22, .08)
        m.prisme([(x - 1.75, 5.7), (x + 1.75, 5.7), (x, 8.7)], 0, 4.1, mur, nom="pignon")
        couvre(m, deux_pans(4.6, 3.5, 3.0, .4, .35), x, 5.7, 1.8, ARDOISE, ry=90, rangs=8, rive=c)
        with m.place(x, 0, 4.1):
            colombage(m, 0, 3.3, 3.5, 2.4, c, ["/", "u", "\\"]); colombage_pignon(m, 0, 5.65, 3.5, 3, c, n=3, entrait=.42)
            fenetre(m, 0, 4.25, .95, 1.3, appui=None); jardiniere(m, 0, 4.08, 1.05, FL)
            fenetre(m, 0, 6.05, .62, .8, appui=None, nx=2, ny=1)
        with m.place(x, 0, 4.0): fenetre(m, 0, 1.1, 1.7, 1.6, arc=.4, nx=3, ny=2)
        epi(m, x, 8.85, 4.25, .9)
        with m.place(5 * s, 0, 0, ry=90 * s):
            colombage(m, 0, 3.3, 6, 2.4, c, ["x", "u", "u", "x"])
            for q in (-.75, .75): fenetre(m, q, 4.25, .85, 1.2, appui=None)
            for q in (-1.4, 1.4): fenetre(m, q, 1.15, 1, 1.45, volets=c)
    # galerie centrale
    with m.place(0, 0, 3):
        porte(m, 0, .52, 1.3, 2.3, c=c, marches=3)
        for s in (-1, 1): m.barre((s * 1.45, 2.4, .95), (s * .8, 3.0, .95), .1, .12, c, haut=(1, 1, 0)); m.boite(s * 1.5, .1, .95, .16, 3, .16, c, b=.03)
        balcon(m, 0, 3.35, 3.1, 1.1, c, style="croix", consoles=0); lambrequin(m, 0, 3.05, 3, BLANC, .25, .3, 1.12)
        for q in (-.72, .72): fenetre(m, q, 3.45, .85, 1.95, appui=None, ny=3)
    with m.place(0, 0, -3, ry=180):
        colombage(m, 0, 3.3, 10, 2.4, c, ["x", "u", "x", "u", "u", "x", "u"])
        for q in (-2.85, 0, 2.85): fenetre(m, q, 4.25, 1, 1.2, appui=None); fenetre(m, q, 1.15, 1.1, 1.45, volets=c)
    couvre(m, deux_pans(10, 6, 3.5, .45, .4), 0, 5.7, 0, ARDOISE, rangs=9, rive=c)
    with m.place(0, 5.7, 0, ry=90): m.prisme([(-3, 0), (3, 0), (0, 3.5)], -5, 5, mur, nom="comble")
    for s in (-1, 1):
        with m.place(5 * s, 0, 0, ry=90 * s): colombage_pignon(m, 0, 5.65, 6, 3.5, c, n=4, entrait=.45)
    # clocheton
    y = 8.6
    m.boite(0, y, 0, 1.8, 1.2, 1.8, mur, b=.05, sans="bh", nom="clocheton"); bandeau(m, 0, y + 1.15, 0, 1.8, 1.8, c, .14, .12)
    for sx in (-1, 1):
        for sz in (-1, 1): m.boite(sx * .75, y + 1.25, sz * .75, .17, 1.2, .17, c, b=0, sans="bh")
    m.boite(0, y + 1.27, 0, .9, 1.1, .9, VITRE, b=.03, mat="lumiere", nom="lanterne")
    for a in range(4):
        with m.place(0, y, 0, ry=90 * a):
            with m.place(z=.9): colombage(m, 0, .3, 1.7, .85, c, ["x"], e=.1, ep=.05)
            with m.place(z=.75): lambrequin(m, 0, 2.42, 1.4, c, .22, .28, .09)
    fleche(m, 0, y + 2.4, 0, 1.55, 2.6, ARDOISE, n=4, rangs=6, evase=.3, angle=45, e_epi=1.1, rive=c)
    for s in (-1, 1): cheminee(m, 3.6 * s, 7.2, -1.3, .9, .7, 2.9)
    return m


def loggia():
    """Haute et étroite : bow-window sur deux niveaux, loggia de bois bleue sous un toit débordant."""
    m = Modele("villa_loggia", "villa"); c, mur = "#3f78a8", ENDUIT
    soubassement(m, 0, 0, 6.6, 7)
    corps(m, 0, .5, 0, 6.6, 6, 7, mur); chaines(m, 0, .55, 0, 6.6, 7, 5.9, BRIQUE, hb=.52); bandeau(m, 0, 3.35, 0, 6.6, 7, BRIQUE, .16, .06); bandeau(m, 0, 6.35, 0, 6.6, 7, c, .24, .14)
    corps(m, 0, 6.5, -.7, 6.4, 2.3, 5.6, "#dfeaf0")
    # loggia
    with m.place(0, 6.6, 3.5):
        rambarde(m, -3.1, -.1, 3.1, -.1, 1, c, pas=.27)
        for s in (-1, 1): rambarde(m, 3.1 * s, -1.4, 3.1 * s, -.1, 1, c, pas=.3, poteaux=False)
        for q in (-3.1, -1.05, 1.05, 3.1): m.boite(q, 0, -.1, .17, 2.3, .17, c, b=.03, nom="poteau")
        m.boite(0, 2.15, -.1, 6.5, .2, .2, c, b=.03)
        for q in (-3.1, -1.05, 1.05):
            m.barre((q + .05, 1.6, -.1), (q + .55, 2.2, -.1), .09, .11, c, haut=(-1, 1, 0)); m.barre((q + 2.0, 1.6, -.1), (q + 1.5, 2.2, -.1), .09, .11, c, haut=(1, 1, 0))
        with m.place(z=-1.4):
            for q in (-2, 0, 2): fenetre(m, q, .15 if q == 0 else .75, 1.1, 1.85 if q == 0 else 1.25, appui=None, ny=3 if q == 0 else 2)
    with m.place(1.35, 0, 3.5): bow(m, 0, .5, 3, 1.05, 2.95, mur=mur, bois=c, toit=None, etages=2, hf=1.5, colombes=c)
    with m.place(-1.95, 0, 3.5):
        porte(m, 0, .52, 1.2, 2.35, c=c, arc=.3, marches=3); marquise(m, 0, 3.05, 2, 1, TUILE, c)
        fenetre(m, 0, 4.1, 1.05, 1.6, volets=c, fleurs=FL)
    for s in (-1, 1):
        with m.place(3.3 * s, 0, 0, ry=90 * s):
            for q in (-2, .4): fenetre(m, q, 1.15, 1.05, 1.6, volets=c); fenetre(m, q, 4.1, 1.05, 1.5, volets=c)
        with m.place(3.2 * s, 0, -.7, ry=90 * s): colombage(m, 0, 6.55, 5.6, 2.2, c, ["x", "|", "|", "x"])
    with m.place(0, 0, -3.5, ry=180):
        colombage(m, 0, 6.55, 6.4, 2.2, c, ["x", "", "x"]); fenetre(m, 0, 7.3, 1.2, 1.2, appui=None)
        for q in (-1.6, 1.6): fenetre(m, q, 1.15, 1.05, 1.6); fenetre(m, q, 4.1, 1.05, 1.5)
    # grand toit, faîte vers la mer
    with m.place(0, 8.75, 0): m.prisme([(-3.3, 0), (3.3, 0), (0, 3.9)], -3.5, 2.2, "#dfeaf0", nom="pignon")
    couvre(m, deux_pans(7, 6.6, 3.9, .6, .75), 0, 8.75, 0, TUILE, ry=90, rangs=10, rive=c, h_rive=.3)
    with m.place(0, 0, 2.2): colombage_pignon(m, 0, 8.8, 6.4, 3.75, c, n=4, entrait=.4); fenetre(m, 0, 9.15, .8, .95, appui=None)
    with m.place(0, 0, -3.5, ry=180): colombage_pignon(m, 0, 8.8, 6.4, 3.75, c, n=4, entrait=.4)
    # ferme décorative
    with m.place(0, 8.9, 4.1):
        m.boite(0, 1.75, 0, 3.6, .16, .14, c, b=.03); m.boite(0, 1.2, 0, .16, 2.4, .14, c, b=.03)
        for s in (-1, 1): m.barre((0, 1.3, 0), (s * 1.35, 2.35, 0), .1, .12, c, haut=(-s, 1, 0)); m.barre((s * 3.05, -.6, -.6), (s * 3.05, .2, .05), .12, .13, c, haut=(0, 1, -1))
    lucarne(m, 2.8, 9.3, -.6, 1.3, 1.05, 1.8, TUILE, ENDUIT, c, ry=90); lucarne(m, -2.8, 9.3, -.6, 1.3, 1.05, 1.8, TUILE, ENDUIT, c, ry=-90)
    cheminee(m, 1.4, 10.6, -2.2, .7, .9, 3.0); epi(m, 0, 12.8, 4.05, 1.2); epi(m, 0, 12.8, -4.05, 1)
    return m


def castel():
    """Pierre de Caen, fronton central, véranda vitrée et balustrades."""
    m = Modele("villa_castel", "villa")
    soubassement(m, 0, 0, 10.4, 6.4, .6, "#c9b182")
    corps(m, 0, .5, 0, 10.4, 6.2, 6.4, PIERRE); bandeau(m, 0, 3.5, 0, 10.4, 6.4, BLANC, .2, .1); bandeau(m, 0, 6.6, 0, 10.4, 6.4, BLANC, .3, .25)
    chaines(m, 0, .6, 0, 10.4, 6.4, 5.9, BLANC, hb=.5)
    corps(m, 0, .5, 3.5, 3.8, 6.9, 1, PIERRE); chaines(m, 0, 3.75, 3.5, 3.8, 1, 3.5, BLANC, hb=.42, faces=((1, 1), (-1, 1))); bandeau(m, 0, 7.3, 3.4, 3.8, 1.2, BLANC, .24, .2)
    m.prisme([(-1.9, 7.5), (1.9, 7.5), (0, 9.6)], 0, 4, PIERRE, nom="fronton")
    couvre(m, deux_pans(4.6, 3.8, 2.1, .32, .3), 0, 7.5, 2, ARDOISE, ry=90, rangs=6, rive=BLANC)
    # véranda
    with m.place(0, 0, 4):
        m.boite(0, 0, .95, 5, .62, 1.9, "#c9b182", b=.06, sans="br", nom="socle"); m.boite(0, .6, .9, 4.6, .55, 1.7, BLANC, b=.03, sans="bhr", nom="allege")
        m.boite(0, 1.1, .9, 4.5, 1.85, 1.6, VITRE, b=0, sans="bhr", mat="lumiere", nom="veranda")
        m.boite(0, 2.9, .9, 4.8, .3, 1.9, BLANC, b=.05, sans="r", nom="corniche")
        for i in range(7):
            q = -2.27 + 4.54 * i / 6; m.boite(q, .6, 1.72, .12, 2.35, .12, BLANC, b=0, sans="bhr", nom="montant")
        for s in (-1, 1):
            for z in (.1, .62, 1.15): m.boite(2.27 * s, .6, z, .12, 2.35, .1, BLANC, b=0, sans="bh", nom="montant")
        m.boite(0, 2.3, 1.72, 4.5, .08, .1, BLANC, b=0, sans="r", nom="traverse")
        m.boite(0, .6, 1.76, 1.35, 1.72, .1, MARINE, b=.02, sans="r", nom="porte"); m.boite(0, .95, 1.8, 1.0, 1.2, .06, VITRE, b=0, sans="r", mat="lumiere", nom="vitre"); m.boite(0, .62, 1.82, .07, 1.68, .08, MARINE, b=0, sans="r", nom="battant")
        for i in range(3): m.boite(0, 0, 2.0 + .3 * i, 2.2 + .2 * i, .48 - .16 * i, .4, PIERRE2, b=.03, sans="b", nom="marche")
        with m.place(0, 3.2, 0):
            rambarde(m, -2.25, 1.7, 2.25, 1.7, .85, BLANC, pas=.25)
            for s in (-1, 1): rambarde(m, 2.25 * s, .05, 2.25 * s, 1.7, .85, BLANC, pas=.25, poteaux=False)
        fenetre(m, 0, 3.75, 1.5, 2.6, arc=.7, appui=None, nx=2, ny=3, c=BLANC)
        with m.place(0, 8.3, .03, rx=90): m.cyl(0, 0, 0, .52, .08, 14, BLANC, nom="oculus")
        with m.place(0, 8.3, .115, rx=90): m.cyl(0, 0, 0, .38, .02, 14, VITRE, mat="lumiere", nom="oculus")
    for s in (-1, 1):
        with m.place(3.55 * s, 0, 3.2):
            fenetre(m, 0, 1.2, 1.35, 1.95, arc=.5, nx=2, ny=3, linteau=None); fenetre(m, 0, 4.25, 1.15, 1.75, volets="#7fa3b5", linteau=BLANC, fleurs=[BLANC, ROSE])
        with m.place(5.2 * s, 0, 0, ry=90 * s):
            for q in (-1.6, 1.6): fenetre(m, q, 1.2, 1.15, 1.8, volets="#7fa3b5", linteau=BLANC); fenetre(m, q, 4.25, 1.15, 1.7, volets="#7fa3b5", linteau=BLANC)
        lucarne(m, 3.15 * s, 7.25, 3.05, 1.3, 1.15, 1.7, ARDOISE, BLANC, BLANC, arc=.25)
        cheminee(m, 3.9 * s, 7.9, -1.2, .8, 1, 3.2, c=PIERRE)
        epi(m, 2.35 * s, 10.35, 0, 1.1)
    with m.place(0, 0, -3.2, ry=180):
        for q in (-3.6, -1.2, 1.2, 3.6): fenetre(m, q, 1.2, 1.1, 1.8, linteau=BLANC); fenetre(m, q, 4.25, 1.1, 1.7, linteau=BLANC)
    couvre(m, quatre_pans(10.4, 6.4, 3.5, 4.7, .4), 0, 6.75, 0, ARDOISE, rangs=[9] * 4, rive=BLANC, faite="#8a9097")
    epi(m, 0, 9.75, 4.15, .9)
    return m


def beffroi():
    """Bandes de brique et de pierre, tour carrée à horloge et toit de tuiles."""
    m = Modele("villa_beffroi", "villa"); c = "#6b3f2c"
    soubassement(m, 1, 0, 7.4, 6.2)
    corps(m, 1, .5, 0, 7.4, 5.7, 6.2, PIERRE)
    for y in (.95, 1.75, 2.55, 3.75, 4.55, 5.35): m.boite(1, y, 0, 7.45, .3, 6.25, BRIQUE, b=0, sans="bh", nom="bande")
    bandeau(m, 1, 3.3, 0, 7.4, 6.2, BLANC, .16, .08)
    # tour
    tx, tz = -3.2, 1.5
    soubassement(m, tx, tz, 2.7, 2.7, .6); corps(m, tx, .5, tz, 2.7, 9, 2.7, PIERRE)
    for y in (.95, 1.75, 2.55, 3.75, 4.55, 5.35, 6.5, 7.3): m.boite(tx, y, tz, 2.75, .3, 2.75, BRIQUE, b=0, sans="bh", nom="bande")
    bandeau(m, tx, 3.3, tz, 2.7, 2.7, BLANC, .16, .08); bandeau(m, tx, 6.1, tz, 2.7, 2.7, BLANC, .16, .08); bandeau(m, tx, 7.95, tz, 2.7, 2.7, BLANC, .2, .14)
    bandeau(m, tx, 9.4, tz, 2.7, 2.7, c, .22, .2)
    for a in (0, 90, 180, 270):
        with m.place(tx, 0, tz, ry=a):
            with m.place(z=1.35):
                colombage(m, 0, 8.15, 2.7, 1.25, c, ["x", "", "x"], e=.13, ep=.06) if a % 180 else None
                if a == 0:
                    porte(m, 0, .52, 1.25, 2.35, c=c, arc=.5, marches=3)
                    with m.place(0, 8.75, .02, rx=90): m.cyl(0, 0, 0, .56, .1, 16, c, nom="horloge")
                    with m.place(0, 8.75, .125, rx=90): m.cyl(0, 0, 0, .45, .02, 16, LAMPE, mat="lumiere", nom="cadran")
                    m.boite(0, 8.72, .15, .05, .34, .03, NOIR, b=0, sans="r"); m.barre((0, 8.75, .165), (.22, 8.66, .165), .03, .05, NOIR, haut=(0, 1, 0))
                if a != 90: fenetre(m, 0, 3.85, .8, 1.5, arc=.4, nx=2); fenetre(m, 0, 6.5, .8, 1.15, nx=2)
                for s in (-1, 1): m.barre((s * 1.15, 8.9, .0), (s * 1.15, 9.5, .42), .11, .13, c, haut=(0, 1, -1))
    fleche(m, tx, 9.6, tz, 2.45, 3.6, TUILE, n=4, rangs=8, evase=.3, angle=45, e_epi=1.3, rive=c)
    with m.place(2.2, 0, 3.1):
        bow(m, 0, .5, 3, 1.05, 2.75, mur=PIERRE, bois=BLANC, toit=None, hf=1.5)
        with m.place(0, 3.3, 0): rambarde(m, -.78, 1.0, .78, 1.0, .85, c, pas=.24); [rambarde(m, s * 1.45, .05, s * .78, 1.0, .85, c, pas=.24, poteaux=False) for s in (-1, 1)]
        fenetre(m, 0, 3.75, 1.2, 1.95, nx=2, ny=3, appui=None)
        fenetre(m, 1.75, 4.15, .7, 1.4, nx=1)
    with m.place(-.9, 0, 3.1): fenetre(m, 0, 1.15, 1, 1.6, volets=c); fenetre(m, 0, 4.15, 1, 1.4, volets=c)
    with m.place(4.7, 0, 0, ry=90):
        for q in (-1.5, 1.5): fenetre(m, q, 1.15, 1, 1.6, volets=c); fenetre(m, q, 4.15, 1, 1.4, volets=c)
        colombage_pignon(m, 0, 6.2, 6.2, 3.4, c, n=4, entrait=.45)
    with m.place(-2.7, 0, 0, ry=-90): fenetre(m, -1.7, 1.15, .9, 1.6); fenetre(m, -1.7, 4.15, .9, 1.4); colombage_pignon(m, 0, 6.2, 6.2, 3.4, c, n=4, entrait=.45)
    with m.place(1, 0, -3.1, ry=180):
        for q in (-2.3, 0, 2.3): fenetre(m, q, 1.15, 1, 1.6); fenetre(m, q, 4.15, 1, 1.4)
    with m.place(1, 6.2, 0, ry=90): m.prisme([(-3.1, 0), (3.1, 0), (0, 3.4)], -3.7, 3.7, ENDUIT, nom="comble")
    couvre(m, deux_pans(7.4, 6.2, 3.4, .5, .45), 1, 6.2, 0, TUILE, rangs=9, rive=c)
    lucarne(m, 2.2, 6.75, 2.6, 1.5, 1.2, 2, TUILE, ENDUIT, c, h_toit=1.05); lucarne(m, -.4, 6.9, 2.35, 1, .9, 1.7, TUILE, ENDUIT, c, h_toit=.7)
    cheminee(m, 3.6, 7.6, -1.1, .8, .9, 3.2); epi(m, 5.1, 9.75, 0, 1)
    return m


def chalet():
    """Large pignon de bois, deux grands balcons ajourés et frises découpées."""
    m = Modele("villa_chalet", "villa"); c, b = "#8a4f2d", "#d9a566"
    soubassement(m, 0, 0, 8.6, 6.6); corps(m, 0, .5, 0, 8.6, 2.7, 6.6, ENDUIT); corps(m, 0, 3.2, 0, 8.6, 2.7, 6.6, b)
    bandeau(m, 0, 3.1, 0, 8.6, 6.6, c, .2, .07)
    for i in range(6): # bardage : fines planches sombres
        m.boite(0, 3.6 + .4 * i, 0, 8.64, .06, 6.64, teinte(b, -.22), b=0, sans="bh", nom="bardage")
    m.prisme([(-4.3, 5.9), (4.3, 5.9), (0, 9.0)], -3.3, 3.3, b, nom="pignon")
    couvre(m, deux_pans(6.6, 8.6, 3.1, .75, 1.35), 0, 5.9, 0, TUILE, ry=90, rangs=10, rive=BLANC, h_rive=.34)
    for zz, r in ((3.3, 0), (-3.3, 180)):
        with m.place(0, 0, zz, ry=r):
            for s in (-1, 1): m.boite(4.1 * s, 3.3, .04, .22, 2.65, .12, c, b=0, sans="r", nom="poteau")
            m.boite(0, 5.85, .04, 8.5, .2, .1, c, b=0, sans="r", nom="sabliere")
            colombage_pignon(m, 0, 5.95, 8.4, 2.95, c, n=5, entrait=0)
            fenetre(m, 0, 6.35, 1.3, 1.35, arc=.4, appui=None, nx=2)
            for q in (-2.7, 0, 2.7): fenetre(m, q, 4.2 if q or r else 3.42, 1.05, 1.35 if q or r else 2.15, volets=EAU if q or r else None, appui=None)
            if r:
                for q in (-2.7, 0, 2.7): fenetre(m, q, 1.15, 1.1, 1.5, volets=EAU)
    with m.place(0, 0, 3.3):
        porte(m, 0, .52, 1.3, 2.3, c=EAU, marches=3)
        for q in (-2.6, 2.6): fenetre(m, q, 1.1, 1.5, 1.6, volets=EAU, nx=3, fleurs=None)
        balcon(m, 0, 3.4, 8.3, 1.25, BLANC, style="croix", consoles=0); lambrequin(m, 0, 3.12, 8.2, BLANC, .26, .32, 1.26)
        for q in (-4.05, -1.45, 1.45, 4.05):
            m.boite(q, 0, 1.17, .17, 3.15, .17, c, b=.03, sans="b", nom="poteau"); m.boite(q, 4.4, 1.17, .15, {4.05: 1.3, 1.45: 1.55}[abs(q)], .15, BLANC, b=.03, sans="bh", nom="poteau")
            for s in (-1, 1):
                if abs(q + s * .5) < 4.2: m.barre((q, 2.55, 1.17), (q + s * .5, 3.08, 1.17), .09, .11, c, haut=(-s, 1, 0))
        for q in (-3.0, 3.0): jardiniere(m, q, 4.05, 1.4, FL, z=1.42)
        balcon(m, 0, 6.15, 2.7, 1.2, BLANC, style="barreaux", consoles=0, h=.8); lambrequin(m, 0, 5.9, 2.6, BLANC, .22, .3, 1.21)
    # frise sous les rives du grand pignon
    for s in (-1, 1):
        for i in range(11):
            t = (i + .5) / 11.5; x = s * 5.05 * (1 - t); y = 5.35 + 3.75 * t + .02
            m.plaque([(x - .2, y + .05, 4.72), (x + .2, y + .05, 4.72), (x + .1, y - .33, 4.72), (x, y - .42, 4.72), (x - .1, y - .33, 4.72)], BLANC, vers=(0, 0, 1), deux=True, nom="frise")
        with m.place(4.3 * s, 0, 0, ry=90 * s):
            for q in (-1.7, 1.2): fenetre(m, q, 1.15, 1.1, 1.5, volets=EAU); fenetre(m, q, 4.1, 1.05, 1.35, volets=EAU)
    cheminee(m, 1.9, 7.4, -1.6, .8, 1, 2.6, c=PIERRE2); epi(m, 0, 9.15, 4.6, 1.2, BLANC, c)
    return m


def manoir():
    """Colombages ocre, long toit qui descend, tour octogonale et grande cheminée."""
    m = Modele("villa_manoir", "villa"); c, mur = "#7d3e2b", "#f6e3b8"
    soubassement(m, .4, 0, 8.6, 6.2); corps(m, .4, .5, 0, 8.6, 2.6, 6.2, BRIQUE); corps(m, .4, 3.1, 0, 8.6, 2.4, 6.2, mur); bandeau(m, .4, 3.0, 0, 8.6, 6.2, c, .2, .07)
    chaines(m, .4, .55, 0, 8.6, 6.2, 2.4, faces=((1, 1), (1, -1), (-1, -1)))
    # pignon de droite, avec avancée sur poteaux
    corps(m, 2.6, 3.1, 2.9, 3.6, 2.4, 2.4, mur); bandeau(m, 2.6, 2.95, 2.9, 3.6, 2.4, c, .24, .09)
    m.prisme([(.8, 5.5), (4.4, 5.5), (2.6, 8.4)], 0, 4.1, mur, nom="pignon")
    couvre(m, deux_pans(4.9, 3.6, 2.9, .42, .38), 2.6, 5.5, 1.75, TUILE, ry=90, rangs=8, rive=c)
    with m.place(2.6, 0, 4.1):
        colombage(m, 0, 3.2, 3.6, 2.3, c, ["k", "u", "/"]); colombage_pignon(m, 0, 5.45, 3.6, 2.85, c, n=3, entrait=.4)
        fenetre(m, 0, 4.12, .95, 1.2, appui=None); jardiniere(m, 0, 3.95, 1.05, FL)
        for s in (-1, 1):
            m.boite(1.6 * s, 0, -.2, .22, 3, .22, c, b=.04, sans="b", nom="poteau"); m.barre((1.6 * s, 2.2, -.2), (.95 * s, 2.95, -.2), .12, .15, c, haut=(s, 1, 0))
    with m.place(2.6, 0, 3.1): porte(m, -.75, .52, 1.15, 2.2, c="#3f6b52", arc=.35, marches=3); fenetre(m, .95, 1.2, .9, 1.35)
    with m.place(-.3, 0, 3.1):
        fenetre(m, -.05, 1.15, 1.5, 1.45, nx=3, volets=None, linteau=PIERRE); colombage(m, 0, 3.2, 2.2, 2.3, c, ["u"]); fenetre(m, 0, 4.15, 1.4, 1.15, appui=None, nx=3)
    # tour d'angle octogonale
    tx, tz, r = -3.4, 2.1, 1.95; ap = r * math.cos(math.pi / 8)
    m.cyl(tx, 0, tz, r + .1, .58, 8, PIERRE2, angle=22.5, lisse=0, nom="tour"); m.cyl(tx, .5, tz, r - .04, 2.6, 8, BRIQUE, haut=False, angle=22.5, lisse=0, nom="tour"); m.cyl(tx, 3.1, tz, r, 3.6, 8, mur, haut=False, angle=22.5, lisse=0, nom="tour")
    m.cyl(tx, 2.98, tz, r + .1, .22, 8, c, bas=True, angle=22.5, lisse=0, nom="cordon"); m.cyl(tx, 6.5, tz, r + .1, .22, 8, c, bas=True, angle=22.5, lisse=0, nom="cordon")
    larg = 2 * r * math.sin(math.pi / 8)
    for a in (-135, -90, -45, 0, 45):
        with m.place(tx, 0, tz, ry=a):
            with m.place(z=ap):
                fenetre(m, 0, 1.2, .8, 1.4, nx=1, arc=.25, linteau=None) if a > -135 else None
                m.boite(0, 3.95, .03, larg, .13, .07, c, b=0, sans="r", nom="lisse"); colombage(m, 0, 3.2, larg - .16, .8, c, ["x"], e=.1, ep=.06, bords=False)
                fenetre(m, 0, 4.25, .9, 1.6, appui=None, nx=2, ny=3); m.boite(-larg / 2, 3.2, .0, .17, 3.3, .1, c, b=0, sans="rbh", nom="poteau"); m.boite(larg / 2, 3.2, .0, .17, 3.3, .1, c, b=0, sans="rbh", nom="poteau")
    fleche(m, tx, 6.7, tz, 2.45, 4.3, TUILE, rangs=9, evase=.28, e_epi=1.3, rive=c)
    with m.place(4.7, 0, 0, ry=90):
        colombage(m, 0, 3.2, 6.2, 2.3, c, ["x", "u", "u", "x"]); colombage_pignon(m, 0, 5.45, 6.2, 3.3, c, n=4, entrait=.42)
        for q in (-.78, .78): fenetre(m, q, 4.12, .85, 1.15, appui=None)
        for q in (-1.5, 1.5): fenetre(m, q, 1.15, 1, 1.4)
    with m.place(-3.9, 0, 0, ry=-90): colombage(m, -1.4, 3.2, 3.2, 2.3, c, ["x", "u"]); fenetre(m, -.6, 4.12, .85, 1.15, appui=None); fenetre(m, -1.5, 1.15, 1, 1.4); colombage_pignon(m, 0, 5.45, 6.2, 3.3, c, n=4, entrait=.42)
    # long toit arrière
    with m.place(.4, 5.5, 0, ry=90): m.prisme([(-3.1, 0), (3.1, 0), (0, 3.3)], -4.3, 4.3, mur, nom="comble")
    k = 3.3 / 3.1; Z = 5.3; X = 4.3 + .4
    soubassement(m, .4, -4, 8.2, 2.2); corps(m, .4, .5, -4, 8.2, 2.9, 2.2, BRIQUE)
    for s in (-1, 1): m.plaque([(.4 + 4.1 * s, 3.4, -5.1), (.4 + 4.1 * s, 3.4, -3), (.4 + 4.1 * s, 5.5, -3.1)], BRIQUE, vers=(s, 0, 0))
    couvre(m, [[(-X, -.45 * k, 3.55), (X, -.45 * k, 3.55), (X, 3.3, 0), (-X, 3.3, 0)], [(-X, 3.3 - Z * k, -Z), (X, 3.3 - Z * k, -Z), (X, 3.3, 0), (-X, 3.3, 0)]], .4, 5.5, 0, TUILE, rangs=[8, 14], rive=c)
    with m.place(.4, 0, -5.1, ry=180):
        for q in (-2.8, -.9, .9, 2.8): fenetre(m, q, 1.1, 1, 1.35, volets="#3f6b52" if abs(q) > 1 else None)
    lucarne(m, 2.3, 5.55, -3.05, 1.4, 1.1, 2, TUILE, mur, c, ry=180); lucarne(m, -1.6, 5.55, -3.05, 1.4, 1.1, 2, TUILE, mur, c, ry=180)
    # cheminée extérieure
    m.boite(4.95, 0, -2.1, .8, 3.6, 1.7, BRIQUE, b=.05, sans="b"); m.prisme([(4.55, 3.55), (5.35, 3.55), (5.1, 4.4), (4.55, 4.4)], -2.8, -1.4, BRIQUE) ; cheminee(m, 4.79, 4.2, -2.1, .62, 1, 5.2)
    epi(m, 2.6, 8.55, 4.4, 1); epi(m, -2.6, 8.95, 0, .9)
    return m


if __name__ == "__main__":
    lance({"villa_colombages": colombages, "villa_tourelle": tourelle, "villa_clocheton": jumelle, "villa_loggia": loggia, "villa_castel": castel, "villa_beffroi": beffroi, "villa_chalet": chalet, "villa_manoir": manoir})
