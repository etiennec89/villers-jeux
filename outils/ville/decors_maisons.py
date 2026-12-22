# Quatre petites maisons : pêcheur, brique, chaumière normande, maison de plage.
#   blender -b --python outils/ville/decors_maisons.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_archi import *

FL = [ROUGE, ROSE, "#f7e08a"]


def comble(m, l, p, h, y, c, k=None):
    pr = [(-p / 2, 0), (p / 2, 0), (0, h)] if k is None else [(-p / 2, 0), (p / 2, 0), (p / 2 * (1 - k), h * k), (-p / 2 * (1 - k), h * k)]
    with m.place(0, y, 0, ry=90): m.prisme(pr, -l / 2, l / 2, c, nom="comble")


def roses_tremieres(m, x, z, cs, n=3):
    for i in range(n):
        q = x + .28 * i; h = 1.25 + .22 * ((i * 2) % 3); m.cyl(q, 0, z, .03, h, 4, FEUILLE3, haut=False); m.touffe(q, .18, z, .2, FEUILLE, sub=0)
        for j in range(4): m.touffe(q + .05 * (-1) ** j, h * (.45 + .17 * j), z + .06, .13 - .015 * j, cs[i % len(cs)], sub=0, bosse=.05)


def pecheur():
    m = Modele("maison_pecheur", "maison"); l, p, c = 6.6, 5, "#2f6fa8"
    soubassement(m, 0, 0, l, p, .4, "#b9b1a2"); corps(m, 0, .35, 0, l, 2.75, p, ENDUIT); comble(m, l, p, 2.9, 3.1, ENDUIT)
    with m.place(0, 0, p / 2):
        porte(m, 0, .36, 1.1, 2.15, c=c, marches=2)
        for q in (-2.05, 2.05): fenetre(m, q, 1.05, 1.0, 1.25, volets=c, fleurs=FL)
        m.tore(-1.05, 2.45, .1, .27, .085, 12, 5, [ROUGE, ROUGE, BLANC], axe="z")
    for s in (-1, 1):
        with m.place(s * l / 2, 0, 0, ry=90 * s):
            fenetre(m, .9, 1.05, .95, 1.2, volets=c); fenetre(m, 0, 3.6, .8, 1.0, volets=c)
            for i in range(3): m.barre((-1.9 + .05 * i, 1.3 + .3 * i, .09), (-.6 + .05 * i, 1.45 + .3 * i, .09), .05, .07, BOISCLAIR) if s > 0 else None
    with m.place(0, 0, -p / 2, ry=180):
        for q in (-1.8, 0, 1.8): fenetre(m, q, 1.05, .95, 1.2)
    couvre(m, deux_pans(l, p, 2.9, .4, .25), 0, 3.1, 0, ARDOISE, rangs=8, rive=c)
    for q in (-1.7, 1.7): lucarne(m, q, 3.5, 2.15, 1.25, 1.1, 1.8, ARDOISE, ENDUIT, c, h_toit=.8)
    cheminee(m, -2.7, 4.7, 0, .7, .9, 2.0); cheminee(m, 2.7, 4.7, 0, .7, .9, 1.8, pots=1)
    roses_tremieres(m, .85, 2.95, [ROSE, ROUGE, "#f7e08a"], 2)
    return m


def brique():
    m = Modele("maison_brique", "maison"); l, p, c = 7, 5.4, "#3f7a5c"
    soubassement(m, 0, 0, l, p, .5); corps(m, 0, .4, 0, l, 2.8, p, BRIQUE); chaines(m, 0, .5, 0, l, p, 2.6, hb=.4); bandeau(m, 0, 3.05, 0, l, p, PIERRE, .2, .1)
    comble(m, l, p, 3.1, 3.2, BRIQUE, .55)
    with m.place(0, 0, p / 2):
        porte(m, -1.0, .5, 1.15, 2.2, c=c, arc=.35, marches=3); marquise(m, -1.0, 2.85, 1.9, .95, TUILE, BLANC, .42)
        fenetre(m, 1.55, 1.05, 1.7, 1.5, nx=3, linteau=PIERRE, volets=None, fleurs=FL); fenetre(m, -2.6, 1.15, .7, 1.3, nx=1, linteau=PIERRE)
    for s in (-1, 1):
        with m.place(s * l / 2, 0, 0, ry=90 * s):
            for q in (-1.3, 1.3): fenetre(m, q, 1.1, .95, 1.4, volets=c, linteau=PIERRE)
            fenetre(m, 0, 3.55, 1.05, 1.0, appui=PIERRE)
    with m.place(0, 0, -p / 2, ry=180):
        for q in (-2.2, 0, 2.2): fenetre(m, q, 1.1, 1.0, 1.4, linteau=PIERRE)
    couvre(m, demi_croupe(l, p, 3.1, .45, .35, .55, .95), 0, 3.2, 0, TUILE, rangs=[8, 8, 3, 3], rive=BLANC)
    lucarne(m, 1.55, 3.72, 2.3, 1.6, 1.15, 1.9, TUILE, BLANC, BLANC, arc=.25, h_toit=.95); lucarne(m, -1.3, 3.65, 2.2, 1.15, 1.0, 1.7, TUILE, BLANC, BLANC, h_toit=.7)
    cheminee(m, -2.3, 5.0, -.7, .8, .8, 2.5)
    for s, q in ((1, -1.95), (1, -.05)): m.cyl(q, 0, 3.05, .2, .36, 8, TUILE, r2=.26); m.touffe(q, .55, 3.05, .3, FEUILLE, bosse=.08)
    return m


def chaumiere():
    m = Modele("maison_chaumiere", "maison"); l, p, c, ch = 7.6, 5.2, BOIS, "#c0a064"
    soubassement(m, 0, 0, l, p, .5, "#b9a888"); corps(m, 0, .45, 0, l, 2.5, p, "#fbf3dc"); comble(m, l, p, 3.4, 2.9, "#fbf3dc", .5)
    with m.place(0, 0, p / 2):
        colombage(m, 0, .5, l, 2.4, c, ["x", "", "|", "", "", "x"]); porte(m, .63, .5, 1.05, 2.05, c="#3f7a78", encadre=c, imposte=False, marches=2)
        for q in (-1.9, 1.9): fenetre(m, q, 1.2, .85, 1.1, appui=None, volets=None); jardiniere(m, q, 1.02, 1, FL)
    for s in (-1, 1):
        with m.place(s * l / 2, 0, 0, ry=90 * s):
            colombage(m, 0, .5, p, 2.4, c, ["x", "", "", "x"]); [fenetre(m, q, 1.2, .8, 1.1, appui=None) for q in (-.65, .65)]
            m.boite(0, 2.86, .03, p - .1, .17, .07, c, b=0, sans="r", nom="sabliere")
            for q in (-1.1, 1.1): m.boite(q, 3.0, .025, .14, 1.35, .07, c, b=0, sans="rb", nom="potelet")
            fenetre(m, 0, 3.2, .8, .9, appui=None)
    with m.place(0, 0, -p / 2, ry=180): colombage(m, 0, .5, l, 2.4, c, ["x", "", "|", "|", "", "x"]); [fenetre(m, q, 1.2, .85, 1.1, appui=None) for q in (-1.9, 1.9)]
    # chaume épais, avec des iris plantés sur le faîte comme dans le pays d'Auge
    couvre(m, demi_croupe(l, p, 3.4, .55, .4, .5, 1.25), 0, 2.95, 0, ch, rangs=[4, 4, 2, 2], rive=teinte(ch, -.12), ep=.5, tuile=.16, l_rive=.3, h_rive=.62, l_faite=.42, faite="#8d7443", contraste=.05)
    n = 13; L = l + .8 - 2.5
    for i in range(n):
        x = -L / 2 + L * i / (n - 1); m.touffe(x, 6.72, (.06 if i % 2 else -.06), .3, FEUILLE if i % 2 else FEUILLE2, sub=0, e=(1.1, .9, .9))
        if i % 2 == 0: m.touffe(x + .1, 6.98, .04, .14, "#8a6cc4" if i % 4 else "#b79be0", sub=0, bosse=.05)
    # lucarne « capucine » sous le chaume
    lucarne(m, 0, 3.4, 2.35, 1.45, 1.1, 2, ch, "#fbf3dc", c, h_toit=.8); cheminee(m, 2.1, 5.2, -.3, .9, .8, 2.3)
    roses_tremieres(m, -.75, 2.95, [ROSE, "#b79be0", ROUGE], 3)
    for q in (2.9, -3.1): m.touffe(q, .42, 3.0, .45, FEUILLE, e=(1.2, .9, .8)); [m.touffe(q + a, .55 + b, 3.32, .15, "#7fa8dd", sub=0, bosse=.05) for a, b in ((-.25, 0), (.05, .12), (.3, -.05))]
    return m


def plage():
    m = Modele("maison_plage", "maison"); l, p, c, mur = 5.6, 5.6, BLANC, "#f7c9a8"
    for a in (-2.4, 0, 2.4):
        for b in (-2.4, 0, 2.4): m.boite(a, 0, b, .3, .5, .3, "#8d7a64", b=0, sans="bh", nom="pilotis")
    m.boite(0, .42, .75, l + .3, .2, p + 1.8, BOISCLAIR, b=.04, nom="plancher")
    corps(m, 0, .6, 0, l, 2.7, p, mur)
    for i in range(8): m.boite(0, .85 + .32 * i, 0, l + .03, .035, p + .03, teinte(mur, -.16), b=0, sans="bh", nom="bardage")
    for a in (-1, 1):
        for b in (-1, 1): m.boite(a * (l / 2 - .06), .6, b * (p / 2 - .06), .22, 2.7, .22, c, b=0, sans="bh", nom="cornier")
    m.prisme([(-l / 2, 3.3), (l / 2, 3.3), (0, 5.5)], -p / 2, p / 2, mur, nom="pignon")
    couvre(m, deux_pans(p + 1.6, l, 2.2, .45, .25), 0, 3.3, .8, "#4fa39b", ry=90, rangs=7, rive=c)
    m.prisme([(-1.5, 4.32), (1.5, 4.32), (0, 5.5)], p / 2 + 1.3, p / 2 + 1.5, c, nom="tympan"); m.prisme([(-.55, 4.65), (.55, 4.65), (0, 5.1)], p / 2 + 1.5, p / 2 + 1.54, "#4fa39b", nom="tympan")
    with m.place(0, 0, p / 2):
        porte(m, 0, .64, 1.1, 2.1, c="#e2674a", marches=0); [fenetre(m, q, 1.35, 1.1, 1.2, volets="#4fa39b", appui=c) for q in (-1.75, 1.75)]
        with m.place(0, 3.95, .02, rx=90): m.cyl(0, 0, 0, .42, .09, 14, c)
        with m.place(0, 3.95, .115, rx=90): m.cyl(0, 0, 0, .3, .02, 14, VITRE, mat="lumiere")
        with m.place(0, .62, 0):
            for q in (-2.65, -.95, .95, 2.65): m.boite(q, 0, 1.45, .17, 3.1 if abs(q) < 2 else 2.7, .17, c, b=.03, sans="bh", nom="poteau")
            for s in (-1, 1): rambarde(m, s * .95, 1.45, s * 2.65, 1.45, .85, c, pas=.28, poteaux=False); rambarde(m, s * 2.65, .1, s * 2.65, 1.45, .85, c, pas=.3, poteaux=False)
        for i in range(3): m.boite(0, .02, 1.85 + .3 * i, 1.7, .42 - .14 * i, .32, BOISCLAIR, b=.02, sans="b", nom="marche")
    lambrequin(m, 0, 3.62, 5.3, c, .22, .32, p / 2 + 1.52)
    for s in (-1, 1):
        with m.place(s * l / 2, 0, 0, ry=90 * s):
            for q in (-1.3, 1.3): fenetre(m, q, 1.35, 1.05, 1.2, volets="#4fa39b", appui=c)
    with m.place(0, 0, -p / 2, ry=180): [fenetre(m, q, 1.35, 1.05, 1.2, appui=c) for q in (-1.4, 1.4)]
    # chaise longue et planche posée contre le mur
    with m.place(2.15, .62, 3.35, rx=-8): m.prisme([(-.22, .05), (.22, .05), (.3, .9), (.24, 1.7), (0, 2.1), (-.24, 1.7), (-.3, .9)], 0, .07, "#f4c542", b=.02); m.plaque([(-.29, .95, .075), (.29, .95, .075), (.285, 1.15, .075), (-.285, 1.15, .075)], ROUGE, vers=(0, 0, 1))
    return m


if __name__ == "__main__":
    lance({"maison_pecheur": pecheur, "maison_brique": brique, "maison_chaumiere": chaumiere, "maison_plage": plage})
