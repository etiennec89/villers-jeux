# Arbres, haies et fleurs, falaise des Vaches Noires, rochers, ammonite géante, et trois animaux.
#   blender -b --python outils/ville/decors_nature.py -- [ids...] [--rendu dossier]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from decors_outils import *
from mathutils import noise

TRONC = "#7a5638"


def tronc(m, x, z, r, h, c=TRONC, penche=0, r2=None):
    m.tube([(x, -.02, z), (x + penche * .25, h * .4, z), (x + penche, h, z)], r, 6, c, r2=r2 or r * .6)


def arbre_rond():
    m = Modele("arbre_rond", "vegetation", 600, ao=.7); tronc(m, 0, 0, .24, 2.4, penche=.1); m.barre((.08, 1.7, 0), (.95, 2.7, .1), .13, .13, TRONC); m.barre((.05, 1.9, 0), (-.75, 2.7, -.2), .12, .12, TRONC)
    m.touffe(0, 3.75, 0, 1.6, FEUILLE, e=(1, .92, 1), bosse=.1); m.touffe(1.15, 3.1, .35, 1.0, FEUILLE2, bosse=.12); m.touffe(-1.1, 3.15, -.1, 1.05, FEUILLE, bosse=.12); m.touffe(.1, 3.1, 1.0, .95, FEUILLE2, bosse=.12); m.touffe(-.1, 3.2, -1.1, .9, FEUILLE3, bosse=.12); return m


def arbre_pin():
    """Pin de bord de mer, penché par le vent, en étages."""
    m = Modele("arbre_pin", "vegetation", 600, ao=.7); c = "#3f7d5a"; m.tube([(0, -.02, 0), (.15, 1.4, 0), (.05, 2.8, .05), (.5, 4.3, 0)], .24, 7, "#8c5a3c", r2=.12)
    m.barre((.1, 2.6, 0), (-1.0, 3.35, .15), .12, .12, "#8c5a3c"); m.barre((.2, 3.3, 0), (1.35, 3.9, -.1), .11, .11, "#8c5a3c")
    for x, y, z, r, k in ((.55, 4.75, 0, 1.5, c), (-1.15, 3.6, .15, 1.0, "#4c8f63"), (1.55, 4.1, -.1, 1.05, "#4c8f63"), (.3, 4.1, .95, .85, c), (.2, 4.2, -.95, .85, "#356b4c")): m.touffe(x, y, z, r, k, e=(1.1, .5, 1), bosse=.1)
    return m


def arbre_pommier():
    m = Modele("arbre_pommier", "vegetation", 600, ao=.7); tronc(m, 0, 0, .2, 1.5, "#6f5a48", -.12); m.barre((-.1, 1.1, 0), (.7, 1.9, .1), .11, .11, "#6f5a48"); m.barre((-.1, 1.2, 0), (-.8, 1.9, 0), .11, .11, "#6f5a48")
    m.touffe(0, 2.45, 0, 1.25, "#7db35a", e=(1.15, .8, 1.1), bosse=.1); m.touffe(.95, 2.1, .2, .8, "#8cc065", bosse=.12); m.touffe(-.95, 2.1, -.05, .85, "#6fa651", bosse=.12)
    h = m.hasard
    for i in range(12):
        a, e = i * 2.4, h.uniform(-.35, .75); m.touffe(1.32 * math.cos(a) * math.cos(e) * 1.05, 2.4 + 1.0 * math.sin(e), 1.2 * math.sin(a) * math.cos(e), .14, "#e0483a" if i % 4 else "#f0c04a", sub=0, bosse=.04)
    return m


def saule():
    m = Modele("saule", "vegetation", 600, ao=.6); m.tube([(0, 0, 0), (.12, 1.3, 0), (-.05, 2.9, 0)], .3, 7, "#7d6a4e", r2=.17); m.touffe(0, 3.6, 0, 1.25, "#7fa84e", e=(1.1, .62, 1.1), bosse=.08)
    h = m.hasard; n = 15
    for e in (0, 1):           # branches en fontaine : elles partent du sommet, s'écartent et retombent
        for i in range(n):
            a = 2 * math.pi * (i + .5 * e) / n + h.uniform(-.06, .06); k = (1, .8)[e] * h.uniform(.94, 1.06); bas = h.choice((.5, .95, 1.5)) + h.uniform(-.1, .1); d, t = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a))); c = ["#8fb558", "#a3c76a", "#86ad52"][(i + e) % 3]
            v = []
            for r, y, w in ((.04, 4.66 - .1 * e, 1.6), (1.05, 4.32, .95), (1.66, 3.45, 1.0), (1.74, (3.45 + bas) / 2, .8), (1.6, bas, .1)):
                r *= k; l = r * math.pi / n * 1.2 * w; o = Vector((0, y, 0)) + d * r; v += [o - t * l, o + t * l]
            f = [[2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2] for q in range(4)]; f = [g[::-1] for g in f]; N = len(v)
            m.ajoute(v + [p - d * .02 for p in v], f + [[N + j for j in g][::-1] for g in f[1:]], [teinte(c, .2), teinte(c, .1), c, teinte(c, -.16)] + [teinte(c, -.15), teinte(c, -.2), teinte(c, -.28)], oriente=False, lisse=70, nom="rideau*")
    return m


def haie():
    """Module de haie taillée, 2 m : se met bout à bout."""
    m = Modele("haie", "vegetation", 600, ao=.8); n, k = 6, 6; h = m.hasard; L, H, W = 2, 1.1, .7; prof = [(-.5, 0), (-.52, .4), (-.47, .85), (-.3, 1.0), (.3, 1.0), (.47, .85), (.52, .4), (.5, 0)]; v, f, cs = [], [], []
    for i in range(n + 1):
        for j, (z, y) in enumerate(prof): b = 0 if i in (0, n) or y == 0 else h.uniform(-.045, .045); v.append((-L / 2 + L * i / n, y * H + (b if y > .9 else 0), z * W + (b if y <= .9 else 0)))
    for i in range(n):
        for j in range(len(prof) - 1): f.append([i * 8 + j, i * 8 + j + 1, (i + 1) * 8 + j + 1, (i + 1) * 8 + j]); cs.append([FEUILLE3, FEUILLE, FEUILLE2, FEUILLE2, FEUILLE2, FEUILLE, FEUILLE3][j])
    f += [list(range(8))[::-1], [n * 8 + j for j in range(8)]]; cs += [FEUILLE, FEUILLE]; m.ajoute(v, f, cs, lisse=50, nom="haie")
    for i in range(14): s = h.choice((-1, 1)); m.touffe(h.uniform(-.9, .9), h.uniform(.35, .95), s * W * .46, .13, h.choice([FEUILLE, FEUILLE2]), e=(1.2, 1, .5), sub=0)
    return m


def buisson():
    """Hortensias normands."""
    m = Modele("buisson_fleuri", "vegetation", 600, ao=.8); m.touffe(0, .5, 0, .72, "#4f9450", e=(1.15, .82, 1), bosse=.1); m.touffe(.55, .36, .15, .45, "#5fa55a", bosse=.1, sub=0); m.touffe(-.55, .38, .1, .46, "#5fa55a", bosse=.1, sub=0)
    cs = ["#6f9fe0", "#8fb4ee", "#b08be0", "#ee9ac4", "#7f8fe0"]
    for i in range(16):
        a, e = i * 2.4, .1 + 1.25 * ((i * 7) % 16) / 16; m.touffe(.82 * math.cos(a) * math.cos(e) * 1.05, .5 + .6 * math.sin(e), .74 * math.sin(a) * math.cos(e), .19, cs[i % 5], sub=0, bosse=.04, c2=teinte(cs[i % 5], .4))
    return m


def massif():
    m = Modele("massif", "vegetation", 600, ao=.7); m.revolution(0, 0, 0, [(1.3, 0), (1.3, .16), (1.14, .16), (1.1, .1), (0, .3)], 12, ["#e6d3b0", "#f1e4c8", "#e6d3b0", "#6b4a35"], lisse=30); m.touffe(0, .16, 0, 1.08, FEUILLE, e=(1, .42, 1), bosse=.09)
    for r, n, y, cs, t in ((.93, 11, .3, [ROUGE, "#f7e08a"], .16), (.55, 7, .46, [ROSE, BLANC], .17), (.17, 3, .6, ["#b98ad1"], .18)):
        for i in range(n): a = 2 * math.pi * i / n; x, z = r * math.sin(a), r * math.cos(a); m.touffe(x, y + .1, z, t, cs[i % len(cs)], sub=0, bosse=.05)
    return m


def roseaux():
    m = Modele("roseaux", "vegetation", 600, ao=.5); h = m.hasard
    for i in range(26):
        a, r = h.uniform(0, 6.28), .65 * math.sqrt(h.random()); x, z = r * math.cos(a), r * math.sin(a); H = h.uniform(1.0, 1.9); dx, dz = h.uniform(-.25, .25) + .12, h.uniform(-.2, .2); c = h.choice(["#8fae5a", "#a4bd68", "#7a9a4c"]); w = .045; t = h.uniform(0, 3.14); u = Vector((math.cos(t), 0, math.sin(t))) * w
        A, B, C = Vector((x, 0, z)), Vector((x + dx * .35, H * .6, z + dz * .35)), Vector((x + dx, H, z + dz)); m.plaque([A - u, A + u, B + u * .8, C, B - u * .8], c, deux=True, nom="feuille")
        if i % 3 == 0: P = Vector((x - dx * .3, H + .15, z - dz * .3)); m.barre((x, 0, z), P, .025, .025, "#93a35a"); m.cyl(P.x, P.y - .1, P.z, .05, .32, 5, "#8a5a38", r2=.035); m.cyl(P.x, P.y + .2, P.z, .012, .14, 3, "#c9a86a", r2=0)
    return m


def tamaris():
    m = Modele("tamaris", "vegetation", 600, ao=.6); h = m.hasard
    for dx, dz, H in ((-.6, .1, 2.0), (.5, .2, 2.1), (.1, -.45, 2.0)): m.tube([(dx * .1, -.02, dz * .1), (dx * .5, H * .5, dz * .5), (dx, H, dz)], .1, 5, "#8a5f4a", r2=.05)
    for i in range(20):
        a = i * 2.4; r = .25 + .85 * ((i * 7) % 20) / 20; y = 2.75 - .85 * (r / 1.3) ** 2 + h.uniform(-.12, .12); c = ["#eaa0bd", "#f3bfd2", "#a9c48a", "#e48aad"][i % 4]
        with m.place(r * math.cos(a), y, r * math.sin(a), rz=-math.degrees(math.cos(a)) * .6 * r, rx=math.degrees(math.sin(a)) * .6 * r): m.touffe(0, 0, 0, .44, c, e=(.95, .85, .95), sub=0, bosse=.16, c2=teinte(c, .3))
    m.touffe(0, 2.35, 0, .85, "#9dbb7e", e=(1.15, .75, 1.1), bosse=.12); return m


# ------------------------------------------------------------------ falaise des Vaches Noires
def falaise(id, graine, blocs):
    def f():
        """Module de 20 m : les deux bords ont tous le même profil, on les met bout à bout dans n'importe quel ordre."""
        m = Modele(id, "falaise", 2500, ao=.8); L, nu = 20, 22
        # profil commun, du haut du plateau au pied : (recul z, hauteur y)
        prof = [(-6, 13.2), (-3.2, 13.2), (-1.9, 13.0), (-1.55, 12.3), (-1.3, 11.0), (-1.05, 9.8), (-.1, 9.3), (.25, 8.2), (.5, 7.1), (1.6, 6.5), (2.1, 5.4), (2.5, 4.3), (3.7, 3.6), (4.6, 2.4), (5.7, 1.3), (7.2, .45), (8.6, 0)]
        cs = ["#86b85c", "#7aac52", "#8f9a5a", "#f2ecd8", "#e6ddc2", "#f4efde", "#b3aa94", "#878480", "#6f6e70", "#7b7876", "#5c5d63", "#66666b", "#56575e", "#4b4d55", "#5d5c5e", "#a08f72"]
        v, ff, cc = [], [], []; k = len(prof)
        for i in range(nu + 1):
            x = -L / 2 + L * i / nu; w = min(1, 4 * (1 - abs(2 * i / nu - 1)))        # 0 aux deux bords
            for j, (z, y) in enumerate(prof):
                dz = dy = 0
                if 1 < j < k - 1:
                    p = Vector((x * .42 + graine * 17, y * .3, graine * 5)); ravine = -abs(noise.noise(Vector((x * .55 + graine * 9, y * .06, 1)))) * 2.6 + .7; force = min(1, j / 5) * (1 - .35 * (j / k))
                    dz = w * (ravine * force * 1.5 + noise.noise(p) * 1.3); dy = w * noise.noise(p * 1.7 + Vector((3, 1, 2))) * (.75 if j < k - 2 else .25); dy = min(dy, .1) if j == 2 else dy
                elif j == 1: dz = w * noise.noise(Vector((x * .3 + graine * 9, 2, 7))) * .9
                xx = x + (w * noise.noise(Vector((x + graine, y, 3))) * .28 if 1 < j < k - 1 else 0)
                v.append((xx, max(.0, y + dy), z + dz))
        for i in range(nu):
            for j in range(k - 1):
                a, b, c, d = i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j; ton = noise.noise(Vector((i * .9 + graine * 3, j * 1.3, 2))) * .16
                for t in (([a, b, c], [a, c, d]) if (i + j) % 2 else ([a, b, d], [b, c, d])): ff.append(t); cc.append(teinte(cs[j], ton + (.05 if t[0] == b else 0)))
        if normale([Vector(v[i]) for i in ff[0]]).y < 0: ff = [t[::-1] for t in ff]
        m.ajoute(v, ff, cc, oriente=False, nom="falaise")
        n = nu * k; g = [(-L / 2, 0, -6)] + [v[j] for j in range(k)]; d = [(L / 2, 0, -6)] + [v[n + j] for j in range(k)]
        m.plaque([(-L / 2, 0, -6), (L / 2, 0, -6), (L / 2, 13.2, -6), (-L / 2, 13.2, -6)], "#6f6e70", vers=(0, 0, -1)); m.plaque(g, "#6f6e70", vers=(-1, 0, 0), nom="tranche"); m.plaque(d, "#6f6e70", vers=(1, 0, 0), nom="tranche")
        h = random.Random(graine)
        for i in range(blocs):       # éboulis : blocs de craie et de marne au pied
            x, z = h.uniform(-9, 9), h.uniform(4.8, 8.6); r = h.uniform(.35, 1.05) * (1 if z > 6 else .8); y = max(0, (8.6 - z) * .36) + r * .25; m.touffe(x, y, z, r, h.choice(["#e9e1c9", "#5a5b61", "#6c6b6d", "#d8ceb2", "#4b4d55"]), e=(h.uniform(.9, 1.3), h.uniform(.6, .85), 1), sub=0, bosse=.22)
            m.pieces[-1].n = [[normale([m.pieces[-1].v[i] for i in t]).normalized()] * len(t) for t in m.pieces[-1].f]
        for i in range(9): x = h.uniform(-9, 9); m.touffe(x, 13.25, h.uniform(-5.2, -3.4), h.uniform(.35, .7), h.choice([FEUILLE, FEUILLE3, "#c9b34a"]), e=(1.2, .7, 1), sub=0)
        for i in range(8): x, j = h.uniform(-8.5, 8.5), h.choice((6, 9, 12)); q = v[round((x + L / 2) / L * nu) * k + j]; m.touffe(q[0], q[1] + .1, q[2], h.uniform(.35, .6), h.choice([FEUILLE, "#8f9a5a", FEUILLE2]), e=(1.4, .5, .9), sub=0)
        return m
    return f


def facettes(m, x, y, z, r, c, e, bosse=.18, sub=1):
    """Rocher taillé à facettes nettes, posé au sol."""
    p = m.touffe(x, y, z, r, c, e=e, sub=sub, bosse=bosse, c2=teinte(c, .22)); sol = m.pile[-1].translation.y
    for q in p.v: q.y = max(sol, q.y)
    p.n = [[(normale([p.v[i] for i in t]).normalized() if normale([p.v[i] for i in t]).length > 1e-9 else Vector((0, 1, 0)))] * len(t) for t in p.f]; p.nom = "rocher"


def rochers():
    m = Modele("rochers", "falaise", 800); facettes(m, -.5, .55, 0, 1.25, "#7d7a76", (1.2, .85, .95)); facettes(m, 1.05, .35, .35, .8, "#68676b", (1.1, .8, 1)); facettes(m, .35, .25, 1.05, .52, "#d9cfb3", (1.2, .75, 1)); facettes(m, -1.55, .2, .85, .45, "#5a5b61", (1.1, .8, 1), sub=0); facettes(m, 1.7, .12, 1.0, .28, "#8a8580", (1.1, .8, 1), sub=0)
    h = m.hasard
    for i in range(9): a = h.uniform(0, 6.28); m.touffe(-.45 + 1.4 * math.cos(a), .12 + .12 * h.random(), 1.05 * math.sin(a), .13, h.choice(["#4a6a3c", "#5f8a45"]), e=(1.4, .7, 1), sub=0)
    for x, y, z in ((-.2, .68, 1.02), (-.75, .55, 1.03), (.98, .55, 1.02)): m.touffe(x, y, z, .09, BLANC, sub=0)
    return m


def ammonite():
    """Fossile géant dressé sur son socle de marne."""
    m = Modele("ammonite", "falaise", 2500); c = "#c49a5e"; N, k, tours = 66, 7, 3.9; v, f, cs = [], [], []; cx, cy = 0, 1.72
    for i in range(N + 1):
        t = i / N; a = 2 * math.pi * tours * (t - 1) - .35; R = 1.12 * 1.72 ** (-tours * (1 - t)); r = R * .3; cote = 1 + (.13 if i % 2 else -.03) * min(1, t * 1.6); d = Vector((math.cos(a), math.sin(a), 0)); o = d * R
        for j in range(k):
            b = 2 * math.pi * j / k; p = o + d * r * cote * math.cos(b) + Vector((0, 0, r * 1.05 * cote * math.sin(b))); v.append((cx + p.x, cy + p.y, p.z))
    for i in range(N):
        for j in range(k): f.append([i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k]); cs.append(teinte(c, (.2 if i % 2 else -.1) - .1 * (1 - i / N)))
    f.append([N * k + j for j in range(k)]); cs.append("#5a4632"); f.append(list(range(k))); cs.append(c)
    q = [Vector(v[i]) for i in f[len(f) // 2]]; i = (len(f) // 2) // k; o = sum((Vector(v[i * k + j]) for j in range(k)), Vector((0, 0, 0))) / k
    if normale(q).dot(sum(q, Vector((0, 0, 0))) / 4 - o) < 0: f = [t[::-1] for t in f]
    q = [Vector(v[i]) for i in range(N * k, (N + 1) * k)]; o2 = sum((Vector(v[(N - 1) * k + j]) for j in range(k)), Vector((0, 0, 0))) / k; g = sum(q, Vector((0, 0, 0))) / k
    if normale([Vector(v[i]) for i in f[-2]]).dot(g - o2) < 0: f[-2] = f[-2][::-1]
    m.ajoute(v, f, cs, oriente=False, lisse=70, nom="ammonite")
    facettes(m, 0, .1, 0, 1.15, "#5a5b61", (1.35, .42, .85), bosse=.1); facettes(m, .95, .12, .55, .42, "#d9cfb3", (1.2, .7, 1), sub=0); facettes(m, -1.05, .1, .5, .34, "#7d7a76", (1.2, .7, 1), sub=0)
    return m


# ------------------------------------------------------------------ animaux (regardent vers +z)
def mouette():
    m = Modele("mouette", "animal", 800, ao=.5); g = "#a9b4bd"
    with m.place(0, .34, 0, rx=80): m.revolution(0, -.36, 0, [(0, 0), (.07, .06), (.13, .24), (.135, .4), (.09, .56), (0, .62)], 9, BLANC, lisse=180, nom="corps")
    m.boule(0, .5, .27, .095, BLANC, 9, 6, e=(.95, 1, 1.08)); m.barre((0, .43, .2), (0, .5, .27), .13, .13, BLANC)
    with m.place(0, .485, .35, rx=96): m.cyl(0, 0, 0, .032, .13, 6, "#f4b02e", r2=.008)
    m.boite(0, .455, .43, .02, .022, .03, ROUGE, b=0)
    for s in (-1, 1):
        m.boule(s * .072, .525, .325, .017, NOIR, 6, 4); m.barre((s * .05, .24, .02), (s * .055, .03, .04), .018, .018, "#f4a02e"); m.plaque([(s * .055, .014, .02), (s * .055 - .045, .012, .12), (s * .055 + .045, .012, .12)], "#f4a02e", vers=(0, 1, 0)); m.barre((s * .055, .04, .03), (s * .055, .012, .09), .02, .015, "#f4a02e")
        with m.pivot("aile_G" if s > 0 else "aile_D", s * .1, .42, .02):
            P = [(.0, .13, -.15), (.26, .15, -.13), (.52, .09, -.17), (.8, -.06, -.1)]; Y = [0, .05, .035, -.03]; v = []
            for (x, a, b), y in zip(P, Y): X = s * (.08 + x); v += [(X, .42 + y, a), (X, .42 + y + .022, a * .4 + b * .6), (X, .42 + y - .002, b), (X, .42 + y - .02, a * .4 + b * .6)]
            f, cs = [], []
            for i in range(3):
                for j in range(4): f.append([i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j]); cs.append(([g, g, "#eef1f3", "#eef1f3"] if i < 2 else [NOIR, NOIR, "#5a626a", "#5a626a"])[j])
            f += [[0, 1, 2, 3], [12, 13, 14, 15]]; cs += [BLANC, NOIR]; m.ajoute(v, f, cs, nom="aile")
    v = [(-.05, .33, -.33), (.05, .33, -.33), (.11, .32, -.52), (-.11, .32, -.52)]; m.ajoute(v + [(x, y - .025, z) for x, y, z in v], [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], BLANC, convexe=True, nom="queue"); return m


def crabe():
    m = Modele("crabe", "animal", 800, ao=.6); c = "#e8613c"
    m.boule(0, .17, 0, .2, c, 9, 6, e=(1.25, .6, .95), deg=lambda p: .8 + 1.1 * max(0, p.y)); m.boule(0, .13, .02, .17, "#f7c79a", 7, 4, e=(1.2, .5, .95))
    for s in (-1, 1):
        m.cyl(s * .08, .25, .13, .014, .11, 5, c, haut=False); m.boule(s * .08, .385, .13, .042, BLANC, 7, 5); m.boule(s * .08, .392, .162, .022, NOIR, 6, 4)
        for i in range(3): z = -.13 + .1 * i; a = Vector((s * .2, .16, z)); b = Vector((s * .36, .22, z * 1.3)); d = Vector((s * .45, .0, z * 1.6)); m.tube([a, b], .024, 5, c); m.tube([b, d], .022, 5, teinte(c, -.12), r2=.008)
        m.tube([(s * .2, .17, .11), (s * .34, .2, .22), (s * .3, .24, .33)], .032, 5, c)
        with m.place(s * .28, .27, .4, ry=-s * 25, rx=-25):
            m.boule(0, 0, 0, .085, c, 8, 5, e=(.9, .75, 1.1))
            for q, l in ((.045, .16), (-.04, .13)): 
                with m.place(q, 0, .06, rx=90, rz=-q * 150): m.cyl(0, 0, 0, .042, l, 6, teinte(c, .1), r2=.006)
    m.tube([(-.05, .15, .175), (0, .135, .188), (.05, .15, .175)], .008, 4, "#8a2f1c"); return m


def chien():
    m = Modele("chien", "animal", 800, ao=.6); c, c2 = "#d9964f", "#fbf1dd"
    m.boule(0, .42, -.02, .2, c, 8, 6, e=(.85, .85, 1.5)); m.boule(0, .4, .18, .165, c2, 7, 4, e=(.85, .95, .8)); m.barre((0, .46, .2), (0, .66, .33), .16, .17, c, biseau=.04); m.tore(0, .575, .275, .105, .022, 9, 3, "#3f8fc4")
    m.boule(0, .75, .36, .155, c, 9, 6, e=(1, .95, 1)); m.boule(0, .71, .5, .08, c2, 7, 5, e=(.95, .8, 1.25)); m.boule(0, .75, .595, .033, NOIR, 6, 4); m.boule(0, .665, .53, .035, "#ee7f8f", 5, 3, e=(.8, .5, 1.3))
    for s in (-1, 1):
        m.boule(s * .06, .79, .482, .022, NOIR, 6, 4); m.boule(s * .165, .74, .33, .085, teinte(c, -.3), 6, 3, e=(.42, 1.35, .85))
        for z, k in ((.2, c2), (-.24, c)): m.cyl(s * .1, .04, z, .048, .36, 6, k, r2=.062, haut=False); m.boule(s * .1, .045, z + .025, .06, c2, 6, 3, e=(1, .75, 1.3))
    m.tube([(0, .5, -.28), (.02, .62, -.4), (.05, .76, -.4), (.06, .84, -.33)], .042, 5, c, r2=.022); m.boule(.06, .85, -.32, .032, c2, 5, 3); m.boule(.07, .53, -.1, .11, teinte(c, -.3), 6, 4, e=(1, .55, 1.3)); return m


if __name__ == "__main__":
    lance({"arbre_rond": arbre_rond, "arbre_pin": arbre_pin, "arbre_pommier": arbre_pommier, "saule": saule, "haie": haie, "buisson_fleuri": buisson, "massif": massif, "roseaux": roseaux, "tamaris": tamaris,
           "falaise_1": falaise("falaise_1", 1, 16), "falaise_2": falaise("falaise_2", 4, 20), "falaise_3": falaise("falaise_3", 8, 13), "rochers": rochers, "ammonite": ammonite, "mouette": mouette, "crabe": crabe, "chien": chien})
