"""Corps, tenues, bijoux du cou et objets fétiches. Repères : torse (y = 0 à la taille), épaule, coude, poignet, hanche…"""
from fabrique import *
from mathutils import Matrix

DROIT = [(-.03, .100, .126), (.03, .113, .139), (.12, .114, .143), (.22, .119, .153), (.30, .113, .156), (.355, .094, .137), (.392, .068, .088), (.415, .054, .06)]
CINTRE = [(-.03, .100, .130), (.03, .108, .136), (.12, .098, .121), (.22, .114, .137), (.30, .106, .142), (.355, .086, .126), (.392, .062, .080), (.415, .050, .056)]
BEBE = [(-.03, .108, .125), (.03, .134, .148), (.09, .138, .151), (.15, .124, .143), (.20, .104, .128), (.235, .078, .10), (.262, .054, .06)]
P_ = DROIT                                   # profil courant (les plaques sont faites pour chaque corps)


def T(a, y, d=0.0, prof=None):
    """Point du torse : a = azimut (0 devant, 90 à droite), y = hauteur, d = décollement."""
    x, z = courbe(prof or P_, y); c, s = math.cos(rad(a)), math.sin(rad(a)); f = (abs(c) ** 2.35 + abs(s) ** 2.35) ** (-1 / 2.35); return Vector(((x * f + d) * c, y, (z * f + d) * s))


def plaque(p, y0, y1, g, d, role, d_=None, ny=8, na=6, ep=None, teinte=1.0, prof=None):
    """Plaque qui épouse le torse entre y0 et y1 ; g(y) = (azimut gauche, azimut droit) ; épaisseur d, bords retombants."""
    an = []; ep = d if ep is None else ep
    for i in range(ny + 1):
        y = melange(y0, y1, i / ny); a, b = g(y); q = [T(melange(a, b, j / na), y, d, prof) for j in range(na + 1)]
        an.append(q + [T(b, y, d - ep, prof), T(a, y, d - ep, prof)])
    p.loft(an, role, teinte)


def droites(y0, y1, a0, a1): return lambda y: melange(a0, a1, (y - y0) / (y1 - y0))


def torse():
    out = []
    for nom, prof in (("droit", DROIT), ("cintre", CINTRE), ("bebe", BEBE)):
        p = Piece("torse_" + nom, 80); ys = [-.032, -.015, .03, .09, .15, .22, .285, .33, .363, .392, .413] if nom != "bebe" else [-.032, -.01, .03, .07, .11, .15, .185, .215, .24, .26]
        an = [[T(360 * i / 18, y, -.02 if k == 0 else 0, prof) for i in range(18)] for k, y in enumerate(ys)]; p.loft(an, "haut", 1, True, True)
        h = ys[-1]; p.loft([[(r * math.cos(2 * math.pi * i / 12), y, r * math.sin(2 * math.pi * i / 12)) for i in range(12)] for y, r in ((h - .03, .056), (h, .05), (h + .085, .05))], "peau", 1, False, False); out.append(p)
    p = Piece("bassin_simple"); prof = [(.085, .09, .118), (.05, .108, .134), (0, .118, .142), (-.05, .108, .137), (-.085, .07, .10)]
    p.loft([[((f := (abs(math.cos(t)) ** 2.3 + abs(math.sin(t)) ** 2.3) ** (-1 / 2.3)) * x * math.cos(t), y, f * z * math.sin(t)) for t in [2 * math.pi * i / 18 for i in range(18)]] for y, x, z in prof], "bas"); out.append(p)
    p = Piece("bassin_jupe"); prof = [(.10, .098, .124), (.05, .118, .15), (-.03, .145, .178), (-.115, .172, .205), (-.125, .165, .198), (-.10, .10, .12)]
    p.loft([[(x * math.cos(t) * (1 + .03 * math.cos(6 * t) * k / 4), y, z * math.sin(t) * (1 + .03 * math.cos(6 * t) * k / 4)) for t in [2 * math.pi * i / 24 for i in range(24)]] for k, (y, x, z) in enumerate(prof)], "haut"); out.append(p)
    p = Piece("ceinture"); p.loft([[T(360 * i / 24, y, d) for i in range(24)] for y, d in ((-.012, .004), (-.010, .010), (.012, .010), (.014, .004))], "ceinture", 1, False, False); b = T(0, 0, .013); p.loft([[b + Vector((x, y, z)) for y, z in ((-.013, -.02), (-.013, .02), (.013, .02), (.013, -.02))] for x in (-.006, .005)], "metal"); out.append(p)
    return out


def membres():
    out = []
    def neuf(n): p = Piece(n, 70); out.append(p); return p
    p = neuf("bras_manche"); p.capsule(0, -.18, .066, .054, "manche", 10)
    p = neuf("bras_court"); p.capsule(0, -.18, .058, .043, "peau", 10); p.capsule(0, -.095, .068, .068, "manche", 10, bout1=False); p.tube([(.068 * math.cos(a), -.095, .068 * math.sin(a)) for a in [2 * math.pi * i / 12 for i in range(12)]], .007, "manche", 5, ferme=True, teinte=.92)
    p = neuf("bras_nu"); p.capsule(0, -.18, .058, .043, "peau", 10)
    p = neuf("bras_ballon"); p.capsule(0, -.17, .07, .066, "manche", 10)
    p = neuf("avant_manche"); p.capsule(0, -.145, .054, .046, "manche", 10, bout1=False); p.tube([(.045 * math.cos(a), -.142, .045 * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(10)]], .010, "poignet", 4, ferme=True); p.capsule(-.135, -.165, .034, .032, "peau", 7, bout0=False, bout1=False)
    p = neuf("avant_nu"); p.capsule(0, -.155, .044, .035, "peau", 10)
    p = neuf("avant_retrousse"); p.capsule(0, -.155, .044, .035, "peau", 10); p.capsule(0, -.035, .057, .056, "manche", 10, bout1=False); p.tube([(.055 * math.cos(a), -.04, .055 * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(10)]], .012, "poignet", 5, ferme=True)
    p = neuf("avant_ballon"); p.capsule(0, -.13, .062, .066, "manche", 10); p.tube([(.04 * math.cos(a), -.148, .04 * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(10)]], .012, "poignet", 5, ferme=True)
    # main ronde : paume, moufle de doigts à trois sillons, pouce dodu
    p = neuf("paume"); p.boule((.002, -.036, 0), (.031, .046, .041), "peau", 9, 6)
    p = neuf("doigts"); [p.boule((.003 + .004 * (i in (1, 2)), -.012 - .004 * (i in (1, 2)), -.029 + .0193 * i), (.018, .034, .0145), "peau", 5, 4) for i in range(4)]
    p = neuf("pouce"); p.boule((.012, -.018, 0), (.017, .034, .0165), "peau", 7, 5, 1, Matrix.Rotation(rad(34), 3, "Z"))
    p = neuf("cuisse"); p.capsule(0, -.21, .080, .064, "bas", 10)
    p = neuf("mollet"); p.capsule(0, -.175, .064, .056, "bas", 10, bout1=False); p.loft([[(q * math.cos(a), y, q * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(10)]] for y, q in ((-.168, .056), (-.172, .064), (-.186, .063), (-.188, .040))], "bas", .92, False)
    p = neuf("cuisse_courte"); p.capsule(0, -.21, .068, .054, "peau", 10); p.capsule(.01, -.10, .084, .082, "bas", 10, bout1=False)
    p = neuf("mollet_nu"); p.capsule(0, -.20, .054, .038, "jambe", 10)
    for nom, talon in (("basket", 0), ("soulier", 1)):
        p = neuf("pied_" + nom)
        L = [(-.058, .018, .010), (-.050, .038, .04), (-.02, .045, .058), (.03, .047, .056), (.075, .050, .042), (.11, .042, .030), (.128, .016, .014)] if not talon else [(-.055, .016, .010), (-.048, .035, .036), (-.02, .041, .05), (.03, .042, .044), (.08, .043, .034), (.118, .034, .024), (.136, .012, .010)]
        p.loft([[(x, -.034 + h * (math.sin(t) if math.sin(t) > 0 else .35 * math.sin(t)), w * math.cos(t)) for t in [2 * math.pi * i / 8 for i in range(8)]] for x, w, h in L], "chaussure")
        p.loft([[(x * (1.03 if y > -.062 else 1), y, w * 1.08 * s) for x, w, s in [(x, w, 1) for x, w, h in L] + [(x, w, -1) for x, w, h in L[::-1]]] for y in (-.064, -.038)], "semelle")
        if not talon: [p.tube([(x, y, -.02), (x + .003, y + .004, 0), (x, y, .02)], .005, "semelle", 3) for x, y in ((.048, .016), (.070, .007))]
    p = neuf("pied_nu"); p.boule((.028, -.036, 0), (.082, .032, .04), "peau", 12, 7); [p.boule((.103 - .008 * abs(i - 1), -.032, -.026 + .013 * i), (.016, .014, .0085 + (.004 if i == 0 else 0)), "peau", 6, 5) for i in range(5)]
    return out


def tenues():
    out = []
    def neuf(n, angle=50): p = Piece(n, angle); out.append(p); return p
    A = lambda n, a0=0: [a0 + 2 * math.pi * i / n for i in range(n)]
    # encolures
    V = lambda y0, w: (lambda y: (-w * ((y - y0) / (.40 - y0)) ** .8, w * ((y - y0) / (.40 - y0)) ** .8))
    p = neuf("encolure_v"); plaque(p, .27, .41, V(.268, 46), .0055, "peau", ny=5, na=5)
    p = neuf("encolure_ronde"); plaque(p, .355, .413, lambda y: (-62 * math.sqrt(max(0, (y - .353) / .06)), 62 * math.sqrt(max(0, (y - .353) / .06))), .004, "peau", ny=6, na=8); p.tube([T(a, .352 + .055 * (abs(a) / 62) ** 2, .004) for a in range(-62, 63, 12)], .006, "haut", 5, teinte=.9)
    p = neuf("col_rond"); p.tube([(.062 * math.cos(a), .398 + .012 * -math.cos(a), .068 * math.sin(a)) for a in A(18)], .012, "haut", 6, ferme=True, teinte=.92)
    p = neuf("col_roule")
    for k, (y, r) in enumerate(((.400, .07), (.428, .066), (.452, .062))): p.tube([(r * math.cos(a), y, r * 1.03 * math.sin(a)) for a in A(18)], .02 - .002 * k, "haut", 6, ferme=True, teinte=1 + .05 * k)
    for nom, role in (("col_chemise", "col"),):
        p = neuf(nom); p.tube([(.060 * math.cos(rad(a)), .418 + .012 * (1 - math.cos(rad(a))) * .5, .064 * math.sin(rad(a))) for a in range(28, 333, 30)], .012, role, 4)
        for s in (-1, 1):
            q = [Vector((.066, .428, s * .010)), Vector((.02, .440, s * .067)), Vector((.072, .388, s * .102)), Vector((.103, .362, s * .058))]; n = Vector((.9, .5, s * .25)).normalized() * .009; p.loft([[x - n * .3 for x in q], [x + n for x in q]], role)
    p = neuf("boutons"); [p.boule(T(0, y, .004), (.005, .008, .008), "bouton", 6, 3) for y in (.05, .115, .18, .245)]
    p = neuf("patte"); plaque(p, -.02, .268, lambda y: (-7.5, 7.5), .0045, "haut", ny=9, na=2, teinte=1.06)
    p = neuf("poche"); plaque(p, .20, .272, lambda y: (30, 54), .0055, "haut", ny=2, na=3, teinte=.93)
    p = neuf("zip"); plaque(p, -.02, .37, lambda y: (-3.2, 3.2), .006, "metal", ny=9, na=2); p.boule(T(0, .345, .012), (.006, .016, .007), "metal", 6, 5)
    # vestes : plastron de chemise + revers + pans
    W = lambda y0, w: (lambda y: (-w * ((y - y0) / (.40 - y0)) ** .85, w * ((y - y0) / (.40 - y0)) ** .85))
    p = neuf("plastron"); plaque(p, .10, .413, W(.098, 50), .0065, "dedans", ny=7, na=4)
    p = neuf("plastron_col_v"); plaque(p, .10, .413, W(.098, 50), .0065, "dedans", ny=7, na=4); plaque(p, .30, .413, V(.298, 34), .0095, "peau", ny=5)
    p = neuf("revers")
    for s in (-1, 1):
        def g(y, s=s):
            a = 50 * ((y - .098) / .302) ** .85 if y > .098 else 0; w = 23 * doux((y - .09) / .16) * (1.0 if y < .315 else max(.45, 1 - (y - .315) * 6)) + 2; return (a, a + w) if s > 0 else (-a - w, -a)
        plaque(p, .10, .405, g, .013, "revers", ny=8, na=2, ep=.012)
    p.tube([(.064 * math.cos(rad(a)), .414, .072 * math.sin(rad(a))) for a in range(62, 299, 29)], .016, "revers", 5)
    p = neuf("pans"); plaque(p, -.05, .10, lambda y: (0, 178), .011, "haut", ny=2, na=9, ep=.012); plaque(p, -.05, .10, lambda y: (-178, 0), .010, "haut", ny=2, na=9, ep=.012); p.boule(T(4, .085, .014), (.006, .010, .010), "bouton", 7, 4); p.boule(T(4, .035, .014), (.006, .010, .010), "bouton", 7, 4)
    p = neuf("cravate"); plaque(p, .10, .372, lambda y: (-melange(9.5, 4.5, (y - .10) / .272), melange(9.5, 4.5, (y - .10) / .272)), .0125, "cravate", ny=4, na=2); p.boule(T(0, .386, .011), (.014, .018, .019), "cravate", 8, 5, .9)
    p = neuf("pochette"); q = T(42, .262, .016); p.loft([[q + Vector((x, y, z)) for y, z in ((-.006, -.022), (-.006, .022), (.012, .018), (.007, 0), (.014, -.018))] for x in (-.008, .006)], "col")
    p = neuf("gilet_ouvert")                                                  # veste ou gilet porté ouvert : dedans visible sur toute la hauteur
    plaque(p, -.045, .413, lambda y: (-30 - 16 * doux(y / .4), 30 + 16 * doux(y / .4)), .0070, "dedans", ny=8, na=5)
    for s in (-1, 1):
        def g(y, s=s): a = 30 + 16 * doux(y / .4); w = 12 + 9 * doux((y - .16) / .1) * (1 - doux((y - .33) / .1)); return (a, a + w) if s > 0 else (-a - w, -a)
        plaque(p, -.055, .405, g, .013, "revers", ny=8, na=2, ep=.012)
    p.tube([(.064 * math.cos(rad(a)), .412, .074 * math.sin(rad(a))) for a in range(58, 303, 30)], .016, "revers", 5)
    p = neuf("encolure_dedans"); plaque(p, .325, .413, lambda y: (-54 * math.sqrt(max(0, (y - .323) / .09)), 54 * math.sqrt(max(0, (y - .323) / .09))), .0105, "peau", ny=5, na=5)
    p = neuf("tshirt_dedans"); p.tube([T(a, .378 + .03 * (abs(a) / 50) ** 2, .008) for a in range(-50, 51, 10)], .007, "dedans", 5, teinte=.88)
    p = neuf("peignoir")
    for s, e in ((-1, .011), (1, .017)):
        def g(y, s=s): c = melange(-34, 40, doux(y / .40)) ; return (c - 3, c + 19) if s > 0 else (-c - 19, -c + 3)
        plaque(p, .02, .405, g, e, "revers", ny=11, na=3, ep=.012)
    plaque(p, .25, .413, V(.248, 42), .004, "peau", ny=6); p.tube([(.07 * math.cos(rad(a)), .412, .078 * math.sin(rad(a))) for a in range(50, 311, 20)], .02, "revers", 7)
    p.tube([T(a, .035, .012) for a in range(0, 360, 20)], .015, "revers", 6, ferme=True, teinte=.92); [p.tube([T(6 * s, .035, .018), T(10 * s, 0, .03), T(12 * s, -.07, .035)], .012, "revers", 5, 5) for s in (-1, 1)]
    p = neuf("capuche"); p.tube([Vector((.078 * math.cos(rad(a)) - .016, .392 + .026 * (1 - math.cos(rad(a))) * .5, .098 * math.sin(rad(a)))) for a in range(28, 333, 16)], [.018, .034, .046, .05, .046, .034, .018], "haut", 8); p.boule((-.115, .335, 0), (.045, .07, .085), "doublure", 10, 7)
    [p.tube([T(s * 14, .372, .012), T(s * 13, .32, .014), T(s * 12, .27, .010)], .005, "cordon", 5, 5) for s in (-1, 1)]
    p = neuf("poche_ventre"); plaque(p, .02, .115, lambda y: (-44 + 90 * max(0, y - .07), 44 - 90 * max(0, y - .07)), .010, "haut", ny=4, na=8, teinte=.92)
    p = neuf("ourlet"); p.tube([T(a, -.018, .004) for a in range(0, 360, 18)], .013, "haut", 6, ferme=True, teinte=.92)
    p = neuf("ourlet_blanc"); p.tube([T(a, -.034, .002) for a in range(0, 360, 18)], .010, "blanc", 5, ferme=True)
    p = neuf("col_marin"); plaque(p, .275, .405, lambda y: (112, 248), .013, "haut", ny=5, na=10, ep=.012)
    for s in (-1, 1): plaque(p, .24, .405, lambda y, s=s: (lambda a: (a, a + 26) if s > 0 else (-a - 26, -a))(58 * ((y - .24) / .165) ** .8), .013, "haut", ny=7, na=3, ep=.012); plaque(p, .245, .40, lambda y, s=s: (lambda a: (a + 19, a + 22) if s > 0 else (-a - 22, -a - 19))(58 * ((y - .24) / .165) ** .8), .0155, "blanc", ny=7, na=1, ep=.004)
    plaque(p, .285, .292, lambda y: (114, 246), .0155, "blanc", ny=1, na=10, ep=.004); p.boule(T(0, .245, .016), (.02, .022, .026), "haut", 9, 6, .85); [p.meche([T(0, .245, .02), T(s * 7, .20, .022), T(s * 10, .145, .012)], .026, .012, "haut", lambda v: (1, 0, 0), 5, .85, (.5, 1, 1.1, 1.1, .7)) for s in (-1, 1)]
    p = neuf("raies_marin"); [plaque(p, y, y + .013, (lambda y: (-50 * ((y - .238) / .165) ** .8, 50 * ((y - .238) / .165) ** .8)), .0085, "raie", ny=1, na=4, ep=.004) for y in (.27, .30, .33, .36, .388)]
    # motifs posés sur le tissu
    p = neuf("motif_raies"); [plaque(p, y, y + h, lambda y: (-180, 0), .003, r, ny=1, na=12, ep=.004) or plaque(p, y, y + h, lambda y: (0, 180), .003, r, ny=1, na=12, ep=.004) for y, h, r in ((.205, .016, "raie"), (.232, .012, "raie2"), (.254, .016, "raie"))]
    p = neuf("motif_rayures"); [plaque(p, -.02, y1, lambda y, a=a: (a - 1.6, a + 1.6), .003, "raie" if i % 2 else "raie2", ny=4, na=1, ep=.004) for i, a in enumerate(range(15, 360, 30)) for y1 in (.35,)]
    p = neuf("motif_fleurs"); rnd = random.Random(5); P = []
    for i in range(200):
        a, y = rnd.uniform(-180, 180), rnd.uniform(-.01, .34); q = T(a, y, .003)
        if all((q - o).length > .066 for o, _, _ in P): P.append((q, a, y))
    for q, a, y in P[:24]:
        n = (T(a, y, .02) - T(a, y)).normalized(); u = n.cross(Vector((0, 1, 0))).normalized(); w = u.cross(n); f = rnd.uniform(.85, 1.15); a0 = rnd.uniform(0, 6)
        V_ = [q + n * .003] + [q + (u * math.cos(a0 + math.pi * j / 5) + w * math.sin(a0 + math.pi * j / 5)) * f * (.026 if j % 2 == 0 else .013) for j in range(10)]; p.faces(V_, [[0, 1 + j, 1 + (j + 1) % 10] for j in range(10)], "fleur", 1, q - n * .1)
        V_ = [q + n * .006] + [q + n * .0035 + (u * math.cos(math.pi * j / 3) + w * math.sin(math.pi * j / 3)) * .008 * f for j in range(6)]; p.faces(V_, [[0, 1 + j, 1 + (j + 1) % 6] for j in range(6)], "coeur", 1, q - n * .1)
    p = neuf("motif_fleurs_devant")
    for a, y in ((-12, .13), (13, .165), (-10, .205), (12, .245), (-20, .265), (0, .29), (-26, .325), (24, .315), (2, .09)):
        q = T(a, y, .0095); n = (T(a, y, .02) - T(a, y)).normalized(); u = n.cross(Vector((0, 1, 0))).normalized(); w = u.cross(n); V_ = [q + n * .003] + [q + (u * math.cos(math.pi * j / 5 + a) + w * math.sin(math.pi * j / 5 + a)) * (.021 if j % 2 == 0 else .010) for j in range(10)]; p.faces(V_, [[0, 1 + j, 1 + (j + 1) % 10] for j in range(10)], "fleur", 1, q - n * .1)
    p = neuf("motif_torsades")
    for a in (-38, 0, 38, 160, 200):
        for k in range(5): y = .01 + .062 * k; s = 1 if k % 2 else -1; p.meche([T(a - s * 4.5, y, .002), T(a, y + .036, .010), T(a + s * 4.5, y + .072, .002)], .017, .012, "haut", lambda v: (v.x, 0, v.z), 3, 1.12, (.6, 1, .6))
    p = neuf("motif_rosace"); c = T(0, .19, .004)
    for r, ro in ((.074, "raie"), (.060, "raie2"), (.048, "raie"), (.034, "raie2"), (.020, "raie")): p.faces([T(0, .19, .005 + (.08 - r) * .05)] + [(lambda z, y: T(math.degrees(math.asin(max(-1, min(1, z / .153)))) * .93, y, .004 + (.08 - r) * .05))(r * math.cos(t), .19 + r * math.sin(t)) for t in A(18)], [[0, 1 + j, 1 + (j + 1) % 18] for j in range(18)], ro, 1, Vector((0, .19, 0)))
    # accessoires du cou et du buste
    p = neuf("collier"); p.tube([T(a, .378 - .085 * math.cos(rad(a * 1.55)) ** 2, .0085) for a in range(-56, 57, 14)], .0036, "chaine", 4); p.boule(T(0, .286, .014), (.009, .015, .013), "pendentif", 8, 6)
    p = neuf("collier_long"); p.tube([T(a, .378 - .155 * math.cos(rad(a * 1.55)) ** 1.5, .0085) for a in range(-56, 57, 14)], .005, "chaine", 4); p.boule(T(0, .212, .018), .024, "pendentif", 8, 5); p.boule(T(4, .262, .013), .010, "pendentif", 7, 5)
    p = neuf("collier_perles"); [p.boule(T(a, .386 - .048 * math.cos(rad(a * 1.5)) ** 2, .010), .0115, "perle" if i % 2 else "ambre", 5, 3) for i, a in enumerate(range(-56, 57, 14))]
    p = neuf("stetho"); p.tube([T(a, .372 - .16 * math.cos(rad(a * 1.05)) ** 2 + (0 if abs(a) < 80 else .03), .012) for a in [-150, -120, -90, -64, -44]] + [T(-34, .22, .014), T(-30, .16, .014)], .0095, "caoutchouc", 5, 9)
    p.tube([T(a, .372 - .16 * math.cos(rad(a * 1.05)) ** 2 + (0 if abs(a) < 80 else .03), .012) for a in [150, 120, 90, 64, 44]] + [T(34, .24, .014), T(30, .19, .014)], .0095, "caoutchouc", 5, 9); p.tube([T(-150, .39, .02), T(180, .40, .022), T(150, .39, .02)], .0095, "caoutchouc", 6, 6)
    p.boule(T(30, .175, .016), (.012, .026, .026), "metal", 12, 6); [p.tube([T(-30, .165, .014), T(-30 + s * 12, .135, .014), T(-30 + s * 10, .085, .014)], .006, "metal", 5, 6) for s in (-1, 1)]; [p.boule(T(-30 + s * 10, .08, .014), .010, "caoutchouc", 6, 5) for s in (-1, 1)]
    p = neuf("echarpe"); p.tube([(.082 * math.cos(a), .402 + .008 * math.sin(2 * a), .09 * math.sin(a)) for a in A(18)], .03, "echarpe", 7, ferme=True); p.meche([T(26, .39, .03), T(26, .30, .03), T(24, .18, .022), T(25, .05, .022)], .046, .016, "echarpe", lambda v: (v.x, 0, v.z), 8, 1.04, (.7, 1, 1, 1.05, 1)); p.meche([T(8, .385, .035), T(6, .30, .034), T(4, .21, .026)], .04, .014, "echarpe", lambda v: (v.x, 0, v.z), 6, .94, (.7, 1, 1, 1, .95))
    [p.boule(T(a, y, .036), (.004, .008, .008), "fleur", 6, 4) for a, y in ((18, .33), (31, .28), (20, .22), (30, .15), (22, .09), (2, .32), (8, .26))]
    p = neuf("tablier"); plaque(p, .02, .262, lambda y: (-40, 40), .012, "tablier", ny=6, na=8, ep=.012); plaque(p, -.05, .035, lambda y: (-84, 84), .016, "tablier", ny=3, na=14, ep=.014); [p.tube([T(s * 38, .258, .012), T(s * 42, .33, .012), T(s * 58, .39, .010), T(s * 120, .405, .008)], .010, "tablier", 5, 8) for s in (-1, 1)]; p.tube([T(a, .035, .014) for a in range(80, 281, 20)], .010, "tablier", 5)
    [p.boule(T(a, y, .0135), (.004, .009, .009), r, 6, 4) for a, y, r in ((-20, .19, "tache1"), (14, .10, "tache2"), (24, .17, "tache1"), (-8, .06, "tache3"))]
    p = neuf("bandouliere"); p.tube([T(a, y, .016) for a, y in ((-62, .375), (-40, .335), (-14, .26), (14, .165), (44, .07), (70, .0))] , .017, "sac", 5, 9, plat=.35); p.tube([T(a, y, .016) for a, y in ((-62, .375), (-110, .39), (-150, .32), (-180, .20), (-220, .09), (-262, .0))], .017, "sac", 5, 9, plat=.35)
    p.loft([[Vector((x, y, .175 + z)) for x, y in ((-.085, -.13), (.075, -.13), (.09, -.10), (.082, .015), (-.09, .015), (-.10, -.10))] for z in (-.02, .025, .034)], "sac", .96)
    p = neuf("boutonniere"); [p.boule(T(34 + dx, y, .024), r, ro, 6, 4) for dx, y, r, ro in ((0, .285, .017, "rose1"), (8, .262, .015, "rose2"), (11, .292, .012, "blanc"), (3, .312, .010, "blanc"))]; p.tube([T(34, .275, .02), T(36, .235, .018), T(36, .205, .014)], .006, "tige", 5, 4); [p.boule(T(34 + dx, y, .017), (.004, .016, .008), "tige", 6, 4) for dx, y in ((-6, .272), (14, .272), (0, .245))]
    p = neuf("ecouteur"); p.boule((.012, .238, .292), .014, "noir", 7, 5)
    p = neuf("fourrure"); [p.boule(Vector((.078 * math.cos(rad(a)) , .408 + .012 * (1 - math.cos(rad(a))), .094 * math.sin(rad(a)))), .03, "fourrure", 6, 4, .92 + .08 * (i % 3)) for i, a in enumerate(range(24, 340, 21))]
    p = neuf("bracelets"); [p.tube([(.040 * math.cos(a), y, .040 * math.sin(a)) for a in A(10)], .006, r, 4, ferme=True) for y, r in ((-.125, "bleu"), (-.140, "perle"))]
    # bébé
    global P_; P_ = BEBE
    p = neuf("bebe_barboteuse"); plaque(p, -.03, .20, lambda y: (-52 + 16 * doux(y / .2), 52 - 16 * doux(y / .2)), .010, "salopette", ny=8, na=8, ep=.009, prof=BEBE); plaque(p, -.03, .13, lambda y: (0, 180), .008, "salopette", ny=5, na=12, prof=BEBE); plaque(p, -.03, .13, lambda y: (-180, 0), .008, "salopette", ny=5, na=12, prof=BEBE)
    for s in (-1, 1): p.tube([T(s * 30, .19, .012, BEBE), T(s * 46, .228, .014, BEBE), Vector((-.02, .262, s * .085)), T(s * 150, .20, .012, BEBE), T(s * 158, .12, .010, BEBE)], .015, "salopette", 6, 10, plat=.55); p.boule(T(s * 32, .206, .022, BEBE), (.018, .022, .024), "salopette", 8, 6, 1.1)
    q = T(0, .10, .013, BEBE); [p.boule(q + Vector((-.012 * 1, .045 * math.sin(a), .045 * math.cos(a))), (.008, .017, .017), "soleil", 6, 4) for a in A(12)]; p.boule(q + Vector((-.004, 0, 0)), (.012, .042, .042), "soleil2", 14, 7); [p.boule(q + Vector((.008, .010, s * .014)), (.003, .006, .005), "noir", 5, 4) for s in (-1, 1)]; p.tube([q + Vector((.0075, -.010, -.016)), q + Vector((.009, -.018, 0)), q + Vector((.0075, -.010, .016))], .003, "noir", 4, 5)
    P_ = DROIT; return out


# ---------------------------------------------------------------- objets fétiches, tenus dans la main droite
def objets():
    """Repère : le creux de la main ; y vers le haut de l'objet, x vers l'avant du personnage."""
    out = []
    def neuf(n): p = Piece("objet_" + n, 45); out.append(p); return p
    def boite(p, c, d, role, te=1.0, rot=None):
        x, y, z = (q / 2 for q in d); b = min(x, y, z) * .35; an = [[(-x + b, -z + b), (x - b, -z + b), (x - b, z - b), (-x + b, z - b)], [(-x, -z), (x, -z), (x, z), (-x, z)], [(-x, -z), (x, -z), (x, z), (-x, z)], [(-x + b, -z + b), (x - b, -z + b), (x - b, z - b), (-x + b, z - b)]]
        f = (lambda v: rot @ v) if rot else (lambda v: v); p.loft([[f(Vector((a, h, k))) + Vector(c) for a, k in r] for r, h in zip(an, (-y, -y + b, y - b, y))], role, te)
    def disque(p, c, r, e, role, n=16, axe="x", te=1.0):
        c = Vector(c); an = [[c + (Vector((h, q * math.sin(t), q * math.cos(t))) if axe == "x" else Vector((q * math.cos(t), h, q * math.sin(t)))) for t in [2 * math.pi * i / n for i in range(n)]] for h, q in ((-e / 2, r * .94), (-e / 4, r), (e / 4, r), (e / 2, r * .94))]; p.loft(an, role, te)
    def tour(p, prof, role, n=14, c=(0, 0, 0), te=1.0, bas=True, haut=True): p.loft([[Vector(c) + Vector((r * math.cos(2 * math.pi * i / n), y, r * math.sin(2 * math.pi * i / n))) for i in range(n)] for r, y in prof], role, te, bas, haut)
    def corde(p, larg, haut, y0, ep, role, table):
        an = []
        for h, f in ((-ep, .94), (-ep * .6, 1), (ep * .6, 1), (ep, .94)): an.append([(h, y0 + haut * math.sin(t), f * larg * (1 - .30 * math.exp(-((math.sin(t) - .12) / .24) ** 2)) * (1 if math.sin(t) < .1 else .82) * math.cos(t)) for t in [2 * math.pi * i / 22 for i in range(22)]])
        p.loft(an, role)
    p = neuf("violon"); corde(p, .078, .118, .02, .018, "bois", 0); boite(p, (.022, .165, 0), (.016, .19, .022), "noir"); p.boule((.018, .275, 0), .020, "bois", 8, 6, .9); [p.boule((.014, .238 + .02 * k, s * .02), (.006, .006, .012), "noir", 6, 4) for k in (0, 1) for s in (-1, 1)]; boite(p, (.026, -.01, 0), (.012, .012, .046), "clair"); boite(p, (.022, -.075, 0), (.010, .05, .028), "noir"); p.tube([(.05, -.19, -.07), (.05, .22, .09)], .005, "clair", 5)
    p = neuf("guitare"); corde(p, .112, .150, .0, .03, "bois", 0); disque(p, (.031, .03, 0), .036, .003, "noir"); boite(p, (.030, .235, 0), (.02, .24, .030), "noir"); boite(p, (.026, .385, 0), (.018, .08, .05), "bois", .8); [p.boule((.026, .365 + .02 * k, s * .032), .008, "clair", 6, 4) for k in range(3) for s in (-1, 1)]; boite(p, (.034, -.07, 0), (.012, .018, .07), "noir")
    p = neuf("boussole"); disque(p, (0, .02, 0), .062, .028, "laiton", 20, "y"); disque(p, (0, .035, 0), .050, .004, "blanc", 18, "y"); p.loft([[(-.036, .038, 0), (0, .038, -.010), (.0, .038, .010)], [(-.036, .043, 0), (0, .043, -.010), (0, .043, .010)]], "bleu"); p.loft([[(.036, .038, 0), (0, .038, .010), (0, .038, -.010)], [(.036, .043, 0), (0, .043, .010), (0, .043, -.010)]], "rouge"); disque(p, (-.066, .085, 0), .060, .010, "laiton", 20); p.tube([(-.062, .03, 0), (-.066, .045, 0)], .010, "laiton", 6)
    p = neuf("carnet"); r = Matrix.Rotation(rad(-18), 3, "Z"); [boite(p, (.0, .055, s * .058), (.014, .150, .108), "cuir", 1, Matrix.Rotation(rad(s * 13), 3, "Y")) for s in (-1, 1)]; [boite(p, (.012, .055, s * .054), (.010, .138, .094), "papier", 1, Matrix.Rotation(rad(s * 13), 3, "Y")) for s in (-1, 1)]; p.tube([(.02, .13, 0), (.022, .05, .002), (.02, -.05, 0)], .004, "rouge", 4, 6); p.tube([(.045, .02, .05), (.025, .10, .085)], .007, "laiton", 6)
    p = neuf("casque"); p.boule((0, .085, 0), (.105, .10, .095), "blanc", 16, 10); p.loft([[(.108 * math.cos(rad(a)) * f, y, .098 * math.sin(rad(a)) * f) for a in range(-70, 71, 14)] + [(.09 * math.cos(rad(a)), y, .08 * math.sin(rad(a))) for a in range(70, -71, -14)] for y, f in ((.045, 1.03), (.085, 1.05), (.122, 1.0))], "noir"); p.meche([(.075, .165, 0), (.0, .19, 0), (-.085, .14, 0)], .022, .006, "noir", lambda v: (v.x, v.y - .08, v.z), 7, 1, (.8, 1, 1, 1, .6)); boite(p, (.082, .015, 0), (.05, .035, .11), "noir")
    p = neuf("planche"); an = []
    for k in range(13): t = k / 12; w = .072 * math.sin(math.pi * (.06 + .90 * t)) ** .6; an.append([(.016 * math.sin(a) + .03 * (2 * t - .9) ** 4, -.24 + .72 * t, w * math.cos(a)) for a in [2 * math.pi * i / 12 for i in range(12)]])
    p.loft(an, "creme"); boite(p, (.017, .10, 0), (.006, .60, .012), "bleu"); boite(p, (-.03, -.16, 0), (.05, .05, .008), "bleu")
    p = neuf("partition"); [boite(p, (0, .06, s * .072), (.008, .185, .138), "noir", 1, Matrix.Rotation(rad(s * 16), 3, "Y")) for s in (-1, 1)]; [boite(p, (.010, .06, s * .068), (.006, .165, .118), "papier", 1, Matrix.Rotation(rad(s * 16), 3, "Y")) for s in (-1, 1)]
    for s in (-1, 1): [boite(p, (.0165, .115 - .042 * k, s * .068), (.003, .004, .10), "noir", 1, Matrix.Rotation(rad(s * 16), 3, "Y")) or p.boule((.02 , .105 - .042 * k + .012 * (j % 2), s * (.036 + .03 * j)), (.004, .008, .009), "noir", 4, 3) for k in range(3) for j in range(3)]
    p = neuf("pinceau"); p.tube([(0, -.10, 0), (0, .05, 0), (0, .115, 0)], [.004, .009, .007], "bois", 7, 6); tour(p, ((.0075, .11), (.009, .14)), "metal", 8); p.boule((0, .162, 0), (.012, .030, .012), "poil", 8, 6); p.boule((0, .180, 0), (.008, .016, .008), "rose", 7, 5)
    pal = [Vector((.045, .02 + .095 * math.sin(a), -.03 + .115 * math.cos(a) * (1 - .15 * math.sin(a)))) for a in [2 * math.pi * i / 18 for i in range(18)]]; p.loft([[v - Vector((.006, 0, 0)) for v in pal], [v + Vector((.006, 0, 0)) for v in pal]], "clair"); [p.boule((.052, .02 + .062 * math.sin(a), -.03 + .078 * math.cos(a)), (.008, .017, .017), ro, 7, 4) for a, ro in ((.3, "rouge"), (1.2, "jaune"), (2.1, "bleu"), (3.0, "vert"), (4.0, "rose"))]
    p = neuf("carte"); an = [[(.02 * math.sin(3 * t) + x, y, -.20 + .19 * t) for x, y in ((-.004, -.07), (.004, -.07), (.004, .125 + .008 * math.sin(9 * t)), (-.004, .125 + .008 * math.sin(9 * t)))] for t in [i / 6 for i in range(7)]]; p.loft(an, "parchemin"); [p.boule((.022, -.03 + .028 * k + .01 * math.sin(k * 2), -.17 + .026 * k), (.004, .006, .011), "rouge", 6, 4) for k in range(5)]; [p.tube([(.022, .105 + s * .014, -.065), (.022, .105 - s * .014, -.037)], .004, "rouge", 4) for s in (-1, 1)]
    p.tube([(.02, .125 + .052 * math.sin(a), .062 + .052 * math.cos(a)) for a in [2 * math.pi * i / 18 for i in range(18)]], .010, "laiton", 6, ferme=True); disque(p, (.02, .125, .062), .047, .006, "verre"); p.tube([(.012, .068, .046), (0, -.04, .018)], [.009, .013, .010], "cuir", 7, 5)
    p = neuf("parchemin"); r = Matrix.Rotation(rad(14), 3, "X"); p.tube([r @ Vector((0, y, 0)) for y in (-.09, .0, .16)], .036, "parchemin", 14); [p.tube([r @ Vector((.026 * math.cos(a), y, .026 * math.sin(a))) for a in [i * .7 for i in range(9)]], .008, "parchemin", 5, teinte=.85) for y in (.162, -.092)]; p.tube([r @ Vector((.038 * math.cos(a), .03, .038 * math.sin(a))) for a in [2 * math.pi * i / 12 for i in range(12)]], .008, "rouge", 5, ferme=True); [p.boule(r @ Vector((.045, .03 + .004, s * .018)), (.008, .012, .017), "rouge", 7, 5) for s in (-1, 1)]
    p = neuf("cafe"); tour(p, ((.040, -.01), (.044, 0), (.046, .095), (.041, .098), (.040, .080)), "creme", 16, haut=False); tour(p, ((.0405, .079), (.0405, .083)), "cafe", 16, bas=False); p.tube([(-.044, .075, 0), (-.078, .068, 0), (-.080, .025, 0), (-.044, .015, 0)], .009, "creme", 6, 9); [p.meche([(x, .10, z), (x + .012, .13, z), (x - .010, .16, z), (x + .004, .19, z)], .012, .006, "blanc", lambda v: (1, 0, 0), 7, 1, (.3, 1, .9, .6, .05)) for x, z in ((.012, -.014), (-.012, .016))]
    p = neuf("ordinateur"); boite(p, (.05, -.01, 0), (.150, .012, .215), "gris"); r = Matrix.Rotation(rad(16), 3, "Z"); boite(p, (-.048, .068, 0), (.010, .150, .215), "gris", 1, r); boite(p, (-.041, .070, 0), (.004, .130, .195), "ecran_o", 1, r); [boite(p, (-.040 - (y - .07) * .287 + .002, y, z), (.004, .009, l), ro, 1, r) for y, z, l, ro in ((.115, -.05, .07, "rose"), (.095, -.03, .10, "vert"), (.075, -.045, .08, "bleu"), (.055, .0, .12, "jaune"), (.035, -.05, .06, "vert"))]; [boite(p, (.035 + .022 * k, .0, 0), (.014, .006, .18), "noir") for k in range(3)]
    p = neuf("yaourts")
    for z, y in ((-.052, 0), (.052, .0)): tour(p, ((.032, -.03 + y), (.036, -.025 + y), (.043, .05 + y)), "verre", 14, (0, 0, z), haut=False); tour(p, ((.0425, .045 + y), (.043, .052 + y), (.034, .062 + y), (.028, .072 + y), (.016, .080 + y), (.014, .092 + y), (.002, .102 + y)), "blanc", 12, (0, 0, z), bas=False)
    p = neuf("appareil"); boite(p, (0, .03, 0), (.05, .078, .125), "noir"); boite(p, (0, .078, 0), (.04, .03, .045), "noir", 1.15); p.tube([(.02, .028, 0), (.09, .028, 0)], .036, "noir", 14); p.tube([(.066, .028, 0), (.082, .028, 0)], .039, "gris", 14); disque(p, (.091, .028, 0), .028, .004, "verre"); p.boule((.0, .075, .042), (.012, .008, .012), "rouge", 7, 4)
    p = neuf("bouquet"); p.tube([(0, -.07, 0), (0, .03, 0)], .020, "tige", 8); [p.boule((x, y, z), r, ro, 9, 6) for x, y, z, r, ro in ((0, .10, 0, .036, "rouge"), (.03, .075, .042, .031, "jaune"), (.02, .08, -.044, .032, "rose"), (-.034, .085, .02, .029, "blanc"), (.040, .06, -.004, .027, "blanc"), (-.03, .07, -.03, .028, "jaune"))]; [p.meche([(0, .02, 0), (x * .7, .05, z * .7), (x, .085, z)], .024, .006, "tige", lambda v: (0, 1, 0), 4, 1, (.5, 1, 1, .7, .05)) for x, z in ((.06, .05), (.06, -.05), (-.06, .04), (-.05, -.06), (.0, .085))]
    p = neuf("glace"); tour(p, ((.004, -.07), (.036, .045)), "gaufre", 12); p.tube([(.036 * math.cos(a), .045, .036 * math.sin(a)) for a in [2 * math.pi * i / 12 for i in range(12)]], .007, "gaufre", 5, ferme=True, teinte=.9); p.boule((0, .075, 0), .042, "rose", 12, 8); p.boule((0, .130, 0), .035, "creme", 12, 8); p.boule((0, .170, 0), .012, "rouge", 8, 5)
    p = neuf("moulin"); p.tube([(0, -.12, 0), (0, .13, 0)], .007, "blanc", 6)
    for i in range(4):
        a = math.pi / 2 * i; u, w = Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a))); c = Vector((.018, .13, 0)); q = [c, c + u * .085, c + u * .075 + w * .062 + Vector((.012, 0, 0)), c + u * .012 + w * .03 + Vector((.024, 0, 0))]; p.loft([[v - Vector((.003, 0, 0)) for v in q], [v + Vector((.003, 0, 0)) for v in q]], ("rouge", "jaune", "bleu", "vert")[i])
    p.boule((.034, .13, 0), .013, "blanc", 8, 5)
    p = neuf("seau"); tour(p, ((.042, -.03), (.044, -.025), (.058, .06), (.062, .06), (.062, .070), (.052, .070)), "rouge", 16, haut=False); tour(p, ((.052, .062), (.038, .078), (.004, .090)), "sable", 14, bas=False); p.tube([(0, .065, -.06), (0, .13, -.035), (0, .145, 0), (0, .13, .035), (0, .065, .06)], .006, "jaune", 6, 10); p.tube([(.02, .07, .02), (.03, .155, .028)], .007, "jaune", 6); boite(p, (.032, .17, .029), (.010, .05, .036), "jaune")
    p = neuf("ballon"); 
    for i in range(6):
        an = []
        for k in range(9): t = math.pi * k / 8; an.append([Vector((.085 * math.sin(t) * math.cos(a) , .075 - .085 * math.cos(t), .085 * math.sin(t) * math.sin(a))) for a in [math.pi / 3 * i + math.pi / 9 * j for j in range(4)]])
        V = [v for r in an for v in r]; p.faces(V, [[k * 4 + j, k * 4 + j + 1, k * 4 + j + 5, k * 4 + j + 4] for k in range(8) for j in range(3)], ("rouge", "blanc", "bleu", "blanc", "jaune", "blanc")[i], 1, Vector((0, .075, 0)))
    p = neuf("crepe"); disque(p, (0, .0, 0), .095, .012, "blanc", 20, "y"); disque(p, (.0, .012, 0), .078, .010, "gaufre", 18, "y", 1.12); disque(p, (.004, .021, .004), .072, .010, "gaufre", 18, "y", .98); disque(p, (0, .030, 0), .074, .010, "gaufre", 18, "y", 1.1); boite(p, (0, .041, 0), (.03, .014, .03), "jaune"); p.tube([(-.05, .037, -.03), (-.01, .038, .035), (.04, .037, -.01)], .008, "cafe", 5, 8)
    p = neuf("bocal"); tour(p, ((.042, -.03), (.050, -.024), (.052, .05), (.040, .068), (.040, .074)), "verre", 16); tour(p, ((.043, .072), (.044, .076), (.044, .092), (.040, .096)), "rouge", 16); [p.boule((.044 * math.cos(a), y, .044 * math.sin(a)), (.012, .012, .012), ro, 6, 4) for a, y, ro in ((0, -.01, "jaune"), (.9, .015, "rose"), (-.9, .02, "bleu"), (.4, .038, "vert"), (-.4, .0, "rouge"))]
    p = neuf("coquillage"); an = []
    for k in range(9): t = k / 8; a = rad(-62 + 124 * t); an.append([Vector((.010 * f + .018 * (1 - abs(2 * t - 1)) * f * (1 if e else -.4), -.02 + r * math.cos(a), r * math.sin(a))) for r, f, e in ((.012, 1, 1), (.06, 1.2, 1), (.105 * (1 if k % 2 else .93), .4, 1), (.105 * (1 if k % 2 else .93), .4, 0), (.06, 1.2, 0), (.012, 1, 0))])
    p.loft(an, "rose"); [p.tube([(.018, -.005, .012 * math.sin(rad(a))), (.030, .045, .062 * math.sin(rad(a))), (.012, -.02 + .10 * math.cos(rad(a)), .100 * math.sin(rad(a)))], .004, "blanc", 4, 5) for a in (-45, -22, 0, 22, 45)]
    p = neuf("hochet"); p.tube([(0, -.05, 0), (0, .05, 0)], .010, "blanc", 8); p.boule((0, .085, 0), .042, "bleu", 12, 8); p.loft([[(1.02 * .042 * math.cos(2 * math.pi * i / 14) * f, y, 1.02 * .042 * math.sin(2 * math.pi * i / 14) * f) for i in range(14)] for y, f in ((.076, .97), (.080, 1.04), (.090, 1.04), (.094, .97))], "jaune", 1, False, False); p.tube([(.020 * math.cos(a), -.065 + .020 * math.sin(a), 0) for a in [2 * math.pi * i / 10 for i in range(10)]], .008, "rouge", 5, ferme=True)
    p = neuf("cerf_volant"); q = [Vector((.02, .30, 0)), Vector((0, .17, .10)), Vector((.02, -.0, 0)), Vector((0, .17, -.10))]; c = Vector((.032, .17, 0)); [p.faces([c, q[i], q[(i + 1) % 4], c - Vector((.02, 0, 0))], [[0, 1, 2], [3, 2, 1]], ro) for i, ro in enumerate(("rouge", "jaune", "bleu", "blanc"))]; p.tube([(.01, .0, 0), (.03, -.06, .03), (-.01, -.11, -.02), (.02, -.17, .01)], .004, "blanc", 4, 9); [p.boule((x, y, z), (.006, .010, .020), ro, 6, 4) for x, y, z, ro in ((.03, -.06, .03, "rouge"), (-.01, -.11, -.02, "jaune"), (.02, -.165, .01, "bleu"))]
    return out
