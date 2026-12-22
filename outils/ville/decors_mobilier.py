# Mobilier de rue et vieux véhicules (sans marque).
#   blender -b --python outils/ville/decors_mobilier.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_archi import *
from decors_plage import banc_simple

VERTF = "#2f5d57"


def lanterne(m, x, y, z, c):
    """Lanterne suspendue : chapeau, verre, petite boule."""
    m.revolution(x, y, z, [(.21, -.08), (.23, -.03), (.09, .12), (.03, .2)], 8, c, lisse=40, nom="chapeau"); m.revolution(x, y, z, [(0, -.5), (.1, -.47), (.18, -.08)], 8, LAMPE, lisse=40, mat="lumiere", nom="verre"); m.boule(x, y - .52, z, .045, c, 5, 3)


def lampadaire():
    m = Modele("lampadaire", "mobilier", 800); c = VERTF
    m.revolution(0, 0, 0, [(.3, 0), (.3, .16), (.2, .24), (.17, .75), (.21, .82), (.1, .95), (.075, 2.4), (.12, 2.45), (.12, 2.55), (.07, 2.6), (.055, 4.35), (.12, 4.42), (.1, 4.55), (.03, 4.7), (0, 4.95)], 8, c, lisse=45, nom="fut")
    for s in (-1, 1):
        P = [(0, 3.75, 0), (s * .28, 4.05, 0), (s * .5, 4.42, 0), (s * .78, 4.56, 0), (s * .98, 4.42, 0), (s * 1.0, 4.18, 0)]
        m.tube(P, .04, 5, c); m.tore(s * .3, 4.4, 0, .15, .022, 9, 3, c, axe="z"); m.boule(s * .5, 4.42, 0, .06, OR, 6, 4); lanterne(m, s * 1.0, 4.02, 0, c)
    m.tore(0, 3.2, 0, .09, .03, 8, 4, OR); m.boule(0, 4.95, 0, .06, OR, 6, 4); return m


def banc():
    m = Modele("banc", "mobilier", 800); banc_simple(m, "#3f8fc4", BLANC, 2.1); return m


def jardiniere_rue():
    m = Modele("jardiniere", "mobilier", 800); l = 1.7
    m.boite(0, 0, 0, l, .55, .62, BLANC, b=.04, sans="b", nom="bac"); m.boite(0, .5, 0, l + .1, .1, .72, "#3f8fc4", b=.03, nom="bord"); m.boite(0, .56, 0, l - .12, .05, .5, "#6b4a35", b=0, sans="b")
    for s in (-1, 1):
        for q in (-.55, 0, .55): m.boite(q, .12, s * .31, .42, .3, .03, "#dfe9ee", b=0, nom="panneau")
    cs = [ROUGE, "#f7e08a", ROSE, "#b98ad1", BLANC]
    for i in range(5): m.touffe(-.62 + .31 * i, .72, -.03, .27, FEUILLE if i % 2 else FEUILLE2, sub=0, bosse=.1)
    for i in range(12): a = -.72 + .13 * i; m.touffe(a, .84 + .1 * ((i * 3) % 4) / 3, .14 * (-1) ** i + .03, .105, cs[i % 5], sub=0, bosse=.05)
    return m


def potelet():
    m = Modele("potelet", "mobilier", 800); m.revolution(0, 0, 0, [(.13, 0), (.13, .08), (.075, .14), (.065, .78), (.09, .82), (.09, .88), (.05, .92)], 8, [VERTF, VERTF, VERTF, BLANC, VERTF, VERTF], lisse=45); m.boule(0, 1.0, 0, .105, VERTF, 9, 6); return m


def panneau():
    m = Modele("panneau_direction", "mobilier", 1000); m.cyl(0, 0, 0, .16, .12, 8, NOIR, r2=.12); m.cyl(0, 0, 0, .06, 3.15, 8, BLANC); m.boule(0, 3.2, 0, .12, "#3f8fc4", 8, 5)
    for i, (mot, c, a, s) in enumerate((("PLAGE", "#3f8fc4", 14, 1), ("MARCHÉ", "#e2674a", -20, -1), ("ÉGLISE", "#4f9c86", 8, -1), ("FALAISES", "#5b6470", -12, 1))):
        y = 2.72 - .42 * i; L = 1.25
        with m.place(0, y, 0, ry=a):
            q = [(-.18 * s, -.16), (L * s, -.16), ((L + .22) * s, 0), (L * s, .16), (-.18 * s, .16)]
            m.prisme(q, .07, .12, c, nom="fleche"); m.texte(mot, s * (L + .02) / 2, 0, .128, L - .12, .17, BLANC, gras=.01)
            with m.place(ry=180): m.texte(mot, -s * (L + .02) / 2, 0, -.062, L - .12, .17, BLANC, gras=.01)
    return m


def fanions():
    m = Modele("fanions", "mobilier", 800); L = 8; cs = [ROUGE, BLANC, "#3f8fc4", JAUNE, "#5fb3a1", ROSE]; n = 18
    for s in (-1, 1): m.cyl(s * L / 2, 0, 0, .06, 3.7, 6, BLANC, haut=False); m.boule(s * L / 2, 3.74, 0, .11, OR, 6, 4); m.cyl(s * L / 2, 0, 0, .2, .1, 8, VERTF, r2=.12)
    y = lambda t: 3.6 - .75 * (1 - (2 * t - 1) ** 2); P = [(-L / 2 + L * i / 9, y(i / 9), 0) for i in range(10)]; m.tube(P, .018, 3, BLANC, bouts=False)
    f = lambda x: next(P[i][1] + (P[i + 1][1] - P[i][1]) * (x - P[i][0]) / (P[i + 1][0] - P[i][0]) for i in range(9) if x <= P[i + 1][0] + 1e-6)
    for i in range(n): a = -L / 2 + L * (i + .5) / n; m.plaque([(a - .17, f(a - .17) - .01, 0), (a + .17, f(a + .17) - .01, 0), (a + .02, f(a) - .46, .05 * (-1) ** i)], cs[i % 6], deux=True, nom="fanion")
    return m


def boite_lettres():
    m = Modele("boite_lettres", "mobilier", 800); c = "#f4c430"
    m.boite(0, 0, 0, .16, .7, .16, "#4a5560", b=0, sans="bh"); m.boite(0, 0, 0, .42, .06, .34, "#4a5560", b=.015, sans="b"); m.boite(0, .62, 0, .66, .8, .44, c, b=.05, nom="caisse")
    with m.place(0, 1.4, 0, ry=90): m.prisme([(-.25, 0), (.25, 0), (.2, .1), (.1, .15), (-.1, .15), (-.2, .1)], -.35, .35, teinte(c, -.12), nom="chapeau")
    m.boite(0, 1.2, .222, .44, .055, .02, NOIR, b=0, sans="r"); m.boite(0, 1.27, .24, .5, .035, .07, teinte(c, -.15), b=0, sans="r"); m.boite(0, .72, .222, .42, .34, .02, BLANC, b=0, sans="r")
    m.barre((-.19, 1.03, .238), (0, .89, .238), .012, .022, "#3f6fa8", haut=(0, 0, 1)); m.barre((.19, 1.03, .238), (0, .89, .238), .012, .022, "#3f6fa8", haut=(0, 0, 1)); return m


def velo():
    m = Modele("velo", "mobilier", 800); c = "#5fb8ab"; F, A = Vector((0, .34, .56)), Vector((0, .34, -.5))
    for p in (F, A):
        m.tore(0, .34, p.z, .31, .03, 14, 3, "#3a3a3e", axe="x"); m.boule(0, .34, p.z, .04, METAL, 5, 3)
        for k in range(5): a = k * math.pi / 5 + .2; m.barre((0, .34 - .3 * math.sin(a), p.z - .3 * math.cos(a)), (0, .34 + .3 * math.sin(a), p.z + .3 * math.cos(a)), .01, .01, "#cfd4d8", sans="ar")
    P, S, D = Vector((0, .3, -.06)), Vector((0, .82, -.22)), Vector((0, .84, .36))
    for a, b in ((P, S), (P, D), (S - Vector((0, .1, -.02)), D - Vector((0, .12, .02))), (D + Vector((0, .1, -.03)), F)): m.tube([a, b], .024, 5, c)
    for s in (-1, 1): m.tube([P + Vector((s * .03, 0, 0)), A + Vector((s * .035, 0, 0))], .014, 4, c); m.tube([S - Vector((0, .12, 0)), A + Vector((s * .035, 0, 0))], .014, 4, c)
    m.tube([S, S + Vector((0, .08, -.02))], .018, 5, METAL); m.boite(0, .9, -.25, .15, .06, .27, "#7a4a30", b=.02, nom="selle")
    m.tube([D + Vector((0, .1, -.03)), D + Vector((0, .2, -.05))], .018, 5, METAL); m.tube([(-.26, 1.04, .16), (-.2, 1.06, .3), (.2, 1.06, .3), (.26, 1.04, .16)], .017, 5, METAL)
    for s in (-1, 1): m.tube([(s * .26, 1.04, .2), (s * .27, 1.035, .08)], .024, 5, "#7a4a30"); m.barre((s * .04, .3, -.06), (s * .06, .3 + s * .15, -.04), .02, .03, METAL); m.boite(s * .1, .28 + s * .15, -.04, .09, .025, .07, NOIR, b=0)
    m.boite(.045, .22, -.06, .015, .16, .16, METAL, b=0)
    m.boite(0, .82, .56, .34, .22, .26, "#c99a5b", b=0, nom="panier"); m.boule(0, .76, .5, .05, LAMPE, 6, 4, mat="lumiere")
    for i in range(6): m.touffe(-.11 + .11 * (i % 3), 1.07 + .03 * (i % 2), .5 + .12 * (i // 3), .08, [ROSE, FEUILLE, JAUNE, FEUILLE, ROUGE, BLANC][i], sub=0, bosse=.06)
    m.barre((0, .34, -.5), (.18, .01, -.4), .02, .02, METAL); return m


# ------------------------------------------------------------------ véhicules (avant vers +z)
def flanc(m, profil, demi, c, b=.1, y0=0, nom="caisse"):
    """Profil de côté [(z, y)] épaissi de chaque côté de l'axe, aux bords adoucis."""
    for s in (1, -1):
        with m.place(0, y0, 0, ry=-90, e=(1, 1, -s)): m.prisme(profil, 0, demi, c, b=b, sans="r", lisse=50, nom=nom)


def arrondi(pts, r, n=1):
    """Adoucit les angles d'un profil par petites courbes."""
    q = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)]); p = Vector(p); rr = r if not isinstance(r, list) else r[i]
        d0, d1 = (a - p), (b - p); e = min(rr, d0.length * .48, d1.length * .48)
        if e < .01: q.append(tuple(p)); continue
        A, B = p + d0.normalized() * e, p + d1.normalized() * e
        for k in range(n + 1): t = k / n; w = A * (1 - t) ** 2 + p * 2 * t * (1 - t) + B * t * t; q.append((w.x, w.y))
    return q


def roue(m, x, y, z, r, l=.17, flanc_c=BLANC, jante=METAL):
    with m.place(x, y, z, rz=-90 if x > 0 else 90):
        m.revolution(0, -l / 2, 0, [(r, 0), (r, l * .9), (r * .74, l), (r * .5, l * 1.04), (0, l * 1.12)], 9, ["#33343a", "#33343a", flanc_c, jante], lisse=40, nom="roue")


def aile(m, x, z, r, l, c, a0=0, a1=180, ep=.07, n=6):
    """Garde-boue arrondi au-dessus d'une roue centrée en (x, r0, z)."""
    P = [(z + r[0] * math.cos(math.radians(a0 + (a1 - a0) * k / n)), r[1] + r[0] * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    Q = [(z + (r[0] - ep) * math.cos(math.radians(a0 + (a1 - a0) * k / n)), r[1] + (r[0] - ep) * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    v = [(xx, y, zz) for xx in (x - l / 2, x + l / 2) for zz, y in P] + [(xx, y, zz) for xx in (x - l / 2, x + l / 2) for zz, y in Q]; k = n + 1; f = []
    for i in range(n): f += [[i, i + 1, k + i + 1, k + i], [2 * k + i, 3 * k + i, 3 * k + i + 1, 2 * k + i + 1], [k + i, k + i + 1, 3 * k + i + 1, 3 * k + i] if x > 0 else [i, 2 * k + i, 2 * k + i + 1, i + 1]]
    f += [[0, k, 3 * k, 2 * k], [n, 2 * k + n, 3 * k + n, k + n]]
    f2 = []
    for t in f:       # chaque face doit regarder loin du milieu de l'épaisseur
        p = [Vector(v[i]) for i in t]; g = sum(p, Vector((0, 0, 0))) / len(p); d = Vector((0, g.y - r[1], g.z - z)); mil = Vector((x, r[1], z)) + d.normalized() * (r[0] - ep / 2)
        f2.append(t if normale(p).dot(g - mil) >= 0 else t[::-1])
    m.ajoute(v, f2, c, oriente=False, lisse=40, nom="aile")


def phares(m, x, y, z, r=.12, c=METAL):
    for s in (-1, 1):
        with m.place(s * x, y, z, rx=90): m.revolution(0, 0, 0, [(0, -.16), (r * .8, -.1), (r, .02)], 7, c, lisse=60, nom="phare"); m.revolution(0, 0, 0, [(r, .02), (0, .06)], 7, LAMPE, lisse=60, mat="lumiere", nom="phare")


def vitres_cote(m, demi, polys):
    for s in (-1, 1):
        for q in polys: m.plaque([(s * demi, y, z) for z, y in q], VITRE, "lumiere", (s, 0, 0), nom="vitre")


def berline():
    m = Modele("voiture_berline", "vehicule", 1000); c, c2 = "#7fc0b4", "#fff4df"
    flanc(m, arrondi([(-1.75, .35), (1.75, .35), (1.8, .72), (1.65, .95), (.75, 1.02), (-1.2, 1.02), (-1.78, .8)], [.05, .05, .1, .16, .3, .3, .16]), .66, c, .06)
    flanc(m, arrondi([(.88, .86), (.45, 1.58), (-.85, 1.6), (-1.42, .86)], [.02, .3, .4, .02], 2), .6, c2, .09, nom="toit")
    vitres_cote(m, .607, [[(.52, 1.04), (.3, 1.46), (-.1, 1.48), (-.1, 1.04)], [(-.2, 1.04), (-.2, 1.48), (-.66, 1.46), (-.94, 1.04)]])
    def pente(z0, y0, z1, y1, l0, l1, d): n = Vector((0, abs(z1 - z0), (y1 - y0) * (1 if d > 0 else -1))).normalized() * .02; m.plaque([(s * l, y + n.y, z + n.z) for s, l, y, z in ((-1, l0, y0, z0), (1, l0, y0, z0), (1, l1, y1, z1), (-1, l1, y1, z1))], VITRE, "lumiere", (0, 1, d), nom="vitre")
    pente(.79, 1.03, .565, 1.41, .44, .4, 1); pente(-1.235, 1.1, -1.004, 1.4, .38, .34, -1)
    for z in (1.08, -1.1):
        for s in (-1, 1): roue(m, s * .66, .34, z, .34); aile(m, s * .68, z, (.44, .34), .3, c)
    phares(m, .42, .82, 1.72, .13); m.boite(0, .5, 1.76, .5, .3, .06, METAL, b=0, nom="calandre"); [m.boite(-.16 + .16 * i, .53, 1.8, .05, .24, .02, NOIR, b=0, sans="r") for i in range(3)]
    for z in (1.86, -1.82): m.boite(0, .36, z, 1.5, .1, .1, "#d8dde0", b=0, nom="pare-chocs")
    for s in (-1, 1): m.boite(s * .672, .66, -.1, .02, .04, 1.4, c2, b=0, nom="filet"); m.boite(s * .68, .86, -.02, .03, .035, .16, METAL, b=0); m.boite(s * .5, .62, -1.79, .1, .1, .04, ROUGE, b=0)
    m.boite(0, .5, -1.8, .4, .12, .03, BLANC, b=0); return m


def cabriolet():
    m = Modele("voiture_cabriolet", "vehicule", 1000); c, cuir = "#d9483b", "#c98a4f"
    flanc(m, arrondi([(-1.8, .35), (1.8, .35), (1.88, .7), (1.75, .95), (.62, 1.0), (-1.1, .98), (-1.72, .82)], [.05, .05, .1, .16, .3, .3, .16]), .62, c, .06)
    m.boite(0, .955, -.3, .98, .06, 1.35, "#6b4030", b=0, sans="b", nom="habitacle")
    for z, y in ((-.2, .62), (-.92, .66)): m.boite(0, y, z, .94, .4, .16, cuir, b=0, nom="siege"); m.boite(0, 1.0, z, .92, .25, .13, cuir, b=0, nom="siege")
    with m.place(0, .98, .52, rx=-18): m.boite(0, 0, 0, 1.06, .42, .035, "#d8dde0", b=0, sans="b", nom="pare-brise"); m.boite(0, .04, 0, .96, .33, .05, VITRE, b=0, mat="lumiere", nom="pare-brise")
    m.boite(0, .98, -1.2, 1.12, .17, .34, "#fff4df", b=.05, nom="capote")
    with m.place(-.24, 1.08, .22, rx=62): m.tore(0, 0, 0, .15, .02, 7, 3, NOIR)
    for z in (1.15, -1.1):
        for s in (-1, 1): roue(m, s * .66, .35, z, .35); aile(m, s * .7, z, (.46, .35), .28, teinte(c, -.12), 10 if z > 0 else 0, 175)
    for s in (-1, 1): m.boite(s * .72, .3, .02, .24, .05, 1.35, teinte(c, -.12), b=0, nom="marchepied"); m.boite(s * .63, .8, -.05, .02, .035, .16, "#d8dde0", b=0)
    phares(m, .4, .95, 1.86, .14, "#d8dde0"); m.boite(0, .45, 1.86, .42, .48, .06, "#d8dde0", b=0, nom="calandre"); m.boite(0, .5, 1.9, .3, .36, .02, NOIR, b=0, sans="r"); m.boite(0, 1.0, 1.15, .05, .03, 1.1, "#d8dde0", b=0)
    for z in (1.98, -1.86): m.boite(0, .36, z, 1.42, .09, .09, "#d8dde0", b=0, nom="pare-chocs")
    with m.place(0, .72, -1.84, rx=90): m.cyl(0, -.06, 0, .25, .1, 9, "#33343a", bas=True, nom="secours"); m.cyl(0, -.075, 0, .13, .03, 7, METAL, bas=True, haut=False, nom="secours")
    for s in (-1, 1): m.boite(s * .5, .6, -1.8, .09, .09, .06, "#8f1f1a", b=0)
    return m


def camionnette():
    m = Modele("camionnette", "vehicule", 1000); c, c2 = "#fff4df", "#4a90c2"
    flanc(m, [(-1.9, .4), (1.55, .4), (1.95, .55), (1.85, .85), (1.45, 1.2), (1.05, 1.98), (.6, 2.12), (-1.75, 2.12), (-1.95, 1.9)], .78, c, .1)
    flanc(m, arrondi([(-1.915, .38), (1.6, .38), (1.98, .53), (1.95, .93), (1.8, 1.02), (-1.965, 1.02)], .06), .8, c2, .08, nom="bas")
    m.plaque([(s * a, y + .018, z + .03) for s, a, y, z in ((-1, .6, 1.27, 1.41), (1, .6, 1.27, 1.41), (1, .56, 1.86, 1.115), (-1, .56, 1.86, 1.115))], VITRE, "lumiere", (0, 0, 1), nom="vitre"); vitres_cote(m, .787, [[(1.22, 1.22), (.92, 1.8), (.5, 1.8), (.5, 1.22)]])
    for s in (-1, 1):
        with m.place(s * .785, 0, -.75, ry=90 * s): m.boite(0, 1.2, .01, 1.7, .6, .03, "#fffdf7", b=0, sans="r", nom="ecriteau"); m.texte("FRUITS", 0, 1.61, .034, 1.5, .22, c2, gras=.02); [m.plaque([(-.45 + .3 * i + .095 * math.cos(q * math.pi / 3), 1.35 + .095 * math.sin(q * math.pi / 3), .034) for q in range(6)], k, vers=(0, 0, 1), nom="fruit") for i, k in enumerate((ROUGE, ORANGE, "#5f9a55", JAUNE))]
        m.boite(s * .81, .8, .72, .02, .04, .16, METAL, b=0); m.boite(s * .5, .7, -1.95, .1, .16, .04, ROUGE, b=0)
    for z in (1.2, -1.2):
        for s in (-1, 1): roue(m, s * .74, .36, z, .36); aile(m, s * .78, z, (.46, .36), .2, teinte(c2, -.14))
    phares(m, .52, .82, 1.95, .13); m.boite(0, .6, 1.97, .46, .3, .05, METAL, b=0, nom="calandre")
    for z in (2.04, -2.0): m.boite(0, .4, z, 1.62, .11, .09, "#d8dde0", b=0, nom="pare-chocs")
    m.boite(0, .6, -1.96, .02, 1.35, .03, teinte(c, -.3), b=0); [m.plaque([(s * .14, 1.35, -1.968), (s * .55, 1.35, -1.968), (s * .55, 1.75, -1.968), (s * .14, 1.75, -1.968)], VITRE, "lumiere", (0, 0, -1), nom="vitre") for s in (-1, 1)]
    # galerie et cageots sur le toit
    for i, k in enumerate(("#c99a5b", "#b98a4e")):
        m.boite(-.3 + .6 * i, 2.13, -.7, .52, .22, .7, k, b=0, nom="cageot"); [m.touffe(-.3 + .6 * i, 2.36, -.86 + .32 * j, .19, [[ROUGE, "#e25a48"], [FEUILLE2, "#a7cf6a"]][i][j % 2], sub=0, bosse=.05) for j in range(2)]
    return m


if __name__ == "__main__":
    lance({"lampadaire": lampadaire, "banc": banc, "jardiniere": jardiniere_rue, "potelet": potelet, "panneau_direction": panneau, "fanions": fanions, "boite_lettres": boite_lettres, "velo": velo, "voiture_berline": berline, "voiture_cabriolet": cabriolet, "camionnette": camionnette})
