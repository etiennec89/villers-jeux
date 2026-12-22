"""Têtes, nez, oreilles, coiffures, lunettes et couvre-chefs (repère du nœud « tete » : le cou est à y = 0)."""
from fabrique import *

C = Vector((0, .275, 0)); R = Vector((.243, .277, .262))        # crâne commun à toutes les têtes
AXE = lambda p: (p - C) if p.y > C.y else Vector((p.x, 0, p.z))  # extérieur : radial en haut, horizontal sous les tempes


def S(a, lat, d=0.0, r=R):
    """Point du crâne : a = azimut (0 devant, +90 à droite), lat = hauteur (90 en haut), d = décollement."""
    a, l = rad(a), rad(lat); return C + Vector(((r.x + d) * math.cos(l) * math.cos(a), (r.y + d) * math.sin(l), (r.z + d) * math.cos(l) * math.sin(a)))


FORMES = {  # mâchoire (largeur gardée au menton), galbe des joues, menton (avance), longueur, carrure
    "ronde": (.94, .030, .010, 0.0, 2.0), "ovale": (.80, .014, .016, .004, 2.0), "longue": (.78, .004, .020, .030, 2.15),
    "carree": (.98, .010, .016, .012, 2.5), "coeur": (.66, .024, .018, .004, 2.0), "bebe": (.94, .070, -.004, -.03, 2.0),
}


def tete(nom):
    mach, joue, ment, long, car = FORMES[nom]; p = Piece("tete_" + nom, 80); na, nl = 26, 14; an = []
    for k in range(nl + 1):
        l = -90 + 180 * k / nl; ring = []
        for i in range(na):
            a = 360 * i / na; q = S(a, l) - C; t = max(0, -q.y / R.y)                       # t : 0 aux yeux, 1 sous le menton
            ca, sa = math.cos(rad(a)), math.sin(rad(a)); e = melange(2.0, car, doux(t * 1.6)); f = (abs(ca) ** e + abs(sa) ** e) ** (-1 / e)
            plein = 1 - (1 - math.sqrt(max(0, 1 - t * t))) * .55 if t < 1 else .45           # joues moins fuyantes que sur une boule
            rr = math.sqrt(max(0, 1 - t * t)); g = (rr ** .60 if t > 0 else 1) * melange(1, mach, doux(t * 1.05)) * f + joue * math.exp(-((t - .42) / .26) ** 2) * (1 if t > 0 else 0)
            if t > 0: q = Vector((R.x * g * ca, q.y, R.z * g * sa))
            if ca > 0: q.x = q.x * (.97 - .05 * ca) + ment * doux((t - .45) * 2.4) * ca * (1 if t < .97 else .4)
            if ca < 0: q.x *= 1 + .04 * -ca; q.y += .02 * doux(t) * -ca                       # nuque un peu relevée
            q.y -= long * doux(t * 1.1); ring.append(C + q)
        an.append(ring)
    p.loft(an, "visage", 1.0, False, False); return p


def nez():
    out = []; f = lambda y: C.x + R.x * .92 * math.sqrt(max(0, 1 - ((y - C.y) / R.y) ** 2))
    for nom, pont, bout, ailes in (("petit", None, (.024, .021, .025), 0), ("rond", None, (.034, .029, .034), 0), ("droit", (.018, .05, .015), (.031, .023, .025), .015),
                                   ("long", (.026, .064, .017), (.042, .026, .027), .018), ("retrousse", (.012, .038, .013), (.03, .02, .023), .012), ("large", (.017, .042, .017), (.034, .026, .031), .030)):
        p = Piece("nez_" + nom); y = .216; p.boule((f(y) + .004, y, 0), bout, "nez", 9, 6)
        if pont: p.boule((f(y + pont[1] * .8) - .004, y + pont[1] * .85, 0), pont, "nez", 7, 5)
        if ailes:
            for s in (-1, 1): p.boule((f(y) - .002, y - .006, s * ailes), (.017, .014, .014), "nez", 6, 4)
        out.append(p)
    return out


def oreilles():
    p = Piece("oreilles")
    for s in (-1, 1):
        from mathutils import Matrix
        rot = Matrix.Rotation(rad(-s * 24), 3, "Y") @ Matrix.Rotation(rad(-10), 3, "Z"); c = Vector((-.012, .245, s * .272))
        p.boule(c, (.036, .05, .017), "peau", 9, 4, 1, rot); p.boule(c + Vector((.006, .002, s * .0105)), (.022, .033, .011), "creux", 6, 4, 1, rot)
    return [p]


# ---------------------------------------------------------------- coiffures
COURT = [(0, 43), (32, 42), (50, 34), (63, 16), (74, -8), (86, -9), (98, 10), (108, -4), (122, -28), (180, -36)]
HAUT = [(0, 47), (32, 46), (50, 38), (64, 24), (76, 8), (100, 12), (120, -4), (180, -14)]          # côtés dégagés
FEMME = [(0, 50), (26, 45), (48, 32), (66, 12), (80, -14), (180, -42)]
BEBE = [(0, 58), (40, 52), (70, 30), (90, 14), (120, -10), (180, -24)]
DEGARNI = [(0, 74), (30, 70), (55, 48), (68, 18), (76, -8), (86, -9), (98, 10), (108, -4), (122, -28), (180, -36)]


def ligne(L, a): return courbe(L, abs((a + 180) % 360 - 180))


def nuque(a, lat):
    """Le crâne est plus bombé derrière que l'ellipsoïde de S() : épaisseur à ajouter pour ne pas laisser percer la peau."""
    return .015 * max(0, -math.cos(rad(a))) * math.cos(rad(lat)) ** .5 if lat < 89 else 0


def calotte(p, L, d, na=24, nr=6, role="cheveux", teinte=1.0, sommet=None):
    """Volume lisse posé sur le crâne jusqu'à la ligne L ; d(a, lat) = épaisseur."""
    an = [[S(360 * i / na, ligne(L, 360 * i / na) - 1, -.006) for i in range(na)]]; base = lambda a, lat: d(a, lat) + .003 + nuque(a, lat)
    for k in range(nr + 1):
        t = k / nr; r = []
        for i in range(na):
            a = 360 * i / na; b = ligne(L, a); lat = melange(b, ligne(sommet, a) if sommet else 89, t ** .9); r.append(S(a, lat, base(a, lat) * (.85 if k == 0 else 1)))
        an.append(r)
    p.loft(an, role, teinte, False, not sommet)


def semis(n, L, graine=1, haut=90, marge=4):
    """n points répartis sur la zone chevelue (spirale régulière)."""
    k = 0; out = []; tot = n
    while True:
        out = []
        for i in range(tot):
            y = 1 - 2 * (i + .5) / tot; lat = math.degrees(math.asin(y)); a = (i * 137.508 + graine * 40) % 360
            if ligne(L, a) + marge < lat < haut: out.append((a, lat))
        if len(out) >= n: return out[:n] if len(out) < n + 3 else out
        tot += max(2, (n - len(out)))


def olive(p, c, o, r, rnd, role, garde=-.62, n=8, m=5):
    """Boucle : olive bien ronde, couchée sur le volume (o = extérieur). Ce qui est enfoncé de plus de « garde » n'est pas fabriqué."""
    from mathutils import Matrix
    u = o.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-.4, 1), rnd.uniform(-1, 1)))).normalized(); g = r * rnd.uniform(.88, 1.14)
    k = len(p.f); p.boule(c, (g * 1.04, g * rnd.uniform(1.2, 1.45), g * 1.12), role, n, m, rnd.uniform(.94, 1.08), Matrix((o, u, o.cross(u))).transposed())
    for i in range(len(p.f) - 1, k - 1, -1):
        if (sum((p.v[j] for j in p.f[i]), Vector()) / len(p.f[i]) - c).dot(o) < garde * g: del p.f[i], p.r[i], p.t[i]


def boucles(p, pts, r, dec, rnd, role="cheveux", roles=None, garde=-.62):
    """Boucles posées sur le crâne : une olive par point (azimut, hauteur)."""
    for a, lat in pts: c = S(a, lat, dec + r * rnd.uniform(-.18, .12)); olive(p, c, (c - C).normalized(), r, rnd, (roles or [role])[rnd.randrange(len(roles or [role]))], garde)


def rideau(p, L, yfin, l, h, onde=0.0, nb=3, azs=range(96, 266, 21), evase=.02, rnd=None, roles=("cheveux",), dep=34, pointe=(.8, 1, 1, .92, .12), fond=True):
    """Longueurs qui tombent dans le dos et sur les côtés, en larges mèches."""
    if fond:
        an = []
        for k in range(6):
            t = k / 5; y = melange(C.y + .10, yfin + .04, t); an.append([Vector(((R.x + .004 + evase * t) * math.cos(rad(a)), y, (R.z + .002 + evase * t) * math.sin(rad(a)))) for a in range(100, 261, 16)])
        ext = an; inn = [[q * 1 - Vector((q.x, 0, q.z)).normalized() * .02 for q in r] for r in an]; n = len(an[0]); V = [q for r in ext for q in r] + [q for r in inn for q in r]; F = []; m = len(ext) * n
        for k in range(5):
            for i in range(n - 1): x = k * n + i; F += [[x, x + 1, x + n + 1, x + n], [m + x, m + x + n, m + x + n + 1, m + x + 1]]
        for i in range(n - 1): x = 5 * n + i; F.append([x, x + 1, m + x + 1, m + x])
        for k in range(5): x = k * n; F += [[x, x + n, m + x + n, m + x], [x + n - 1, m + x + n - 1, m + x + 2 * n - 1, x + 2 * n - 1]]
        k0 = len(p.v); p.v += V; p.f += [[i + k0 for i in q] for q in F]; p.r += [roles[0]] * len(F); p.t += [.86] * len(F)
        # sens des faces : vérifié contre l'axe de la tête
        for j in range(len(p.f) - len(F), len(p.f)):
            q = p.f[j]; ce = sum((p.v[i] for i in q), Vector()) / len(q); nn = (p.v[q[1]] - p.v[q[0]]).cross(p.v[q[2]] - p.v[q[0]]); hor = Vector((ce.x, 0, ce.z)); ref = hor if hor.length > R.x * .97 else -hor
            if nn.dot(ref) < 0: p.f[j] = q[::-1]
    for i, a in enumerate(azs):
        pts = [S(a, 66, -.006), S(a, 42, .012)]; ph = rnd.uniform(0, 6.3); yf = yfin + rnd.uniform(-.02, .025); m = 6
        for k in range(1, m + 1):
            t = k / m; y = melange(C.y + .05, yf, t); e = evase * t + .014; w = onde * math.sin(ph + t * nb * math.pi * 2 / 2) * (.3 + .7 * t); az = a + w / R.z * 57 * .8
            pts.append(Vector(((R.x + e + w * .35) * math.cos(rad(az)), y, (R.z + e + w * .35) * math.sin(rad(az)))))
        p.meche(pts, l * rnd.uniform(.9, 1.1), h, roles[i % len(roles)], AXE, 7 if onde else 4, rnd.uniform(.94, 1.08), pointe, 1)


def pans(p, cotes, depart, yfin, l, h, onde=0.0, nb=3, rnd=None, roles=("cheveux",), front=(74, 90), pointe=(.45, .9, 1, .9, .1), decolle=.016, evase=.02, lat0=82, vo=.026):
    """Mèches de devant : de la raie, elles filent au-dessus du front, passent derrière la tempe et tombent devant l'oreille.
    Les deux yeux doivent rester visibles jusqu'à 40 degrés de rotation (mesuré par pieces.py)."""
    for s in cotes:
        for i, a in enumerate(front):
            ph = rnd.uniform(0, 3) + i; a *= s; pts = [S(melange(depart + s * 4, a, u ** 1.5), melange(lat0 - i * 7, 26, u), vo - .009 - .004 * i) for u in (0, .2, .4, .6, .8, 1)]; yf = yfin + rnd.uniform(-.015, .03) + i * -.01
            for k in range(1, 6):
                t = k / 5; y = melange(C.y + .04, yf, t); w = onde * math.sin(ph + t * nb * math.pi) * (.35 + .65 * t); az = melange(a, s * max(abs(a), 84), doux(t * 1.4)); e = decolle + evase * t + w * .5
                pts.append(Vector(((R.x + e) * math.cos(rad(az)) + w * .6, y, (R.z + e) * math.sin(rad(az)))))
            p.meche(pts, l * rnd.uniform(.92, 1.08), h, roles[i % len(roles)], AXE, 9 if onde else 6, rnd.uniform(.95, 1.08), pointe, 1)


def coiffures():
    out = []
    def neuf(nom, graine=3, libre=False): p = Piece("coif_" + nom + ("__libre" if libre else ""), 130); out.append(p); return p, random.Random(graine)
    vol = lambda f, s, b=None: (lambda a, lat: melange(s if b is None or abs((a + 180) % 360 - 180) < 100 else b, f, doux((lat - 5) / 60)))

    def court(nom, dh, dc, meches, l=.062, h=.026, graine=3, L=COURT, sens=1, releve=.0, avance=0):
        """Cheveux courts : calotte + mèches couchées dans le sens du peigne."""
        p, r = neuf(nom, graine); calotte(p, L, vol(dh, dc))
        for i in range(meches):                                            # frange et dessus, en rangs
            rang = i % 3; u = (i // 3 + .5 * (rang % 2) + .25) / (meches / 3); a = -62 + 124 * u; b = ligne(L, a); d = dh
            q = [S(a - sens * 30, 84 - rang * 4, d - .004), S(a - sens * 12, 70 - rang * 3, d + releve), S(a, b + 14 + rang * 13, d + releve * 1.2), S(a + sens * 9, b - avance + rang * 13, d * .45 + releve * .5)]
            p.meche(q, l * r.uniform(.95, 1.25), h, "cheveux", AXE, 5, r.uniform(.92, 1.12), (.5, 1, 1.05, .85, .12), 1 if releve else 0)
        for s in (-1, 1):                                                   # côtés
            for a in (70, 104, 128): p.meche([S(s * a, 58, dc + .004), S(s * a, 34, dc), S(s * (a + 3), ligne(L, a) + 3, dc * .3)], l * .85, h * .55, "cheveux", AXE, 4, r.uniform(.92, 1.06), (.6, 1, 1, .8, .15))
        for a in (150, 180, 210): p.meche([S(a, 66, dh - .002), S(a, 30, dc + .018), S(a, -8, dc + .014), S(a, -30, dc * .8 + .011)], l * 1.1, h * .6, "cheveux", AXE, 5, r.uniform(.92, 1.06), (.6, 1, 1, .8, .1))
        return p, r

    court("courte", .026, .012, 15, .064, .036, 3, COURT, 1, .004, 5)
    court("sage", .034, .016, 15, .074, .032, 5, COURT, -1, .006, 4)
    court("ebouriffee", .036, .018, 18, .056, .036, 7, COURT, 1, .012, 7)
    court("houppe", .05, .014, 21, .056, .042, 9, HAUT, -1, .03, -6)
    court("degarnie", .012, .012, 0, L=DEGARNI)
    p, r = neuf("rasee"); calotte(p, COURT, lambda a, l: .006)
    # rideau : raie au milieu, deux grandes ailes
    p, r = neuf("rideau", 11); RAIE = [(0, 62), (16, 56), (38, 40), (56, 26), (68, 8), (76, -8), (86, -9), (98, 10), (108, -4), (122, -28), (180, -36)]; calotte(p, RAIE, vol(.055, .03))
    for s in (-1, 1):
        for i, (a, l) in enumerate(((14, .06), (32, .072), (52, .075), (72, .07), (92, .062), (114, .065), (138, .065), (162, .06))):
            b = max(ligne(COURT, a), 6 if a < 80 else -30); p.meche([S(s * 6, 80 - i * 1.5, .040), S(s * (a * .7 + 8), 72 - i * 2.5, .098), S(s * (a + 14), 50 - (6 if a < 40 else 0), .092 - .005 * i), S(s * (a + (34 if a < 40 else 16)), (30 if a < 40 else b + 3 if a < 80 else b), .030)], l * 1.1, .050, "cheveux", AXE, 7, r.uniform(.84, 1.2), (.35, 1, 1.1, .95, .10), 1)
    # boucles
    def bouclee(nom, dh, dc, n, rr, graine, L=COURT, L2=None):
        p, r = neuf(nom, graine); calotte(p, L, vol(dh, dc), 22, 6, teinte=.92); D = vol(dh, dc); [boucles(p, [q], rr, D(*q), r) for q in semis(n, L2 or L, graine, 90, 4)]
        for i in range(5): a = -50 + 25 * i; boucles(p, [(a, ligne(L2 or L, a) + r.uniform(-3, 4))], rr * .9, dh * .62, r)
        return p, r
    bouclee("boucles_courtes", .036, .008, 27, .039, 2, COURT, HAUT)
    bouclee("boucles", .040, .026, 30, .046, 4)
    bouclee("boucles_folles", .064, .042, 32, .049, 6)
    p, r = bouclee("boucles_volume", .088, .090, 32, .064, 8, COURT); boucles(p, [(s * a, l) for s in (-1, 1) for a, l in ((106, -8), (128, -27), (158, -31))], .062, .070, r)
    p, r = neuf("degrade", 5); calotte(p, HAUT, vol(.062, .016), 24, 5); calotte(p, COURT, lambda a, l: .004, 26, 3, "ombre", sommet=[(x, y + 12) for x, y in HAUT])
    for a, lat in semis(31, [(0, 47), (32, 46), (50, 42), (64, 40), (180, 28)], 3, 90, 1): boucles(p, [(a, lat)], .032, .054 if lat > 52 else .046, r)
    # longues
    def longue(nom, yfin, onde, nb, l, h, graine, evase, roles=("cheveux",), raie=0, vo=.026, pts=(.45, .9, 1, .9, .1), front=(72, 92), k=21):
        p, r = neuf(nom, graine); calotte(p, FEMME, vol(vo, vo * .8)); pans(p, (-1, 1), raie, yfin, l, h, onde, nb, r, roles, front, pts, .018, evase, vo=vo)
        for s in (-1, 1): p.meche([S(raie, 84, vo - .016), S(s * 40 + raie, 66, vo - .012), S(s * 80, 42, vo - .012), S(s * 104, 12, vo - .004)], l * 1.15, h * .9, roles[-1], AXE, 6, 1.05, (.4, 1, 1, .9, .4))
        q, r = neuf(nom, graine + 1, True); rideau(q, FEMME, yfin, l * 1.12, h, onde, nb, range(90, 271, k + 1), evase, r, roles, pointe=(.8, 1, 1.05, 1, .35)); return p, q, r
    longue("longue_raide", -.22, .0, 1, .06, .02, 21, .012, pts=(.45, .9, 1, .95, .35))
    longue("longue_ondulee", -.20, .056, 3.0, .076, .042, 22, .066, ("cheveux", "cheveux", "meches"), vo=.034, pts=(.45, .9, 1.05, 1, .30))
    longue("longue_souple", -.18, .040, 2.4, .070, .042, 23, .065, ("cheveux", "meches", "cheveux"), vo=.040, raie=14, pts=(.45, .9, 1.05, 1, .25))
    longue("mi_longue", -.02, .012, 1.4, .068, .028, 24, .040, ("cheveux", "meches", "cheveux"), vo=.034, raie=-8, pts=(.45, .9, 1, .95, .2))
    longue("mi_longue_ondulee", -.055, .046, 2.8, .070, .044, 25, .075, ("cheveux", "meches", "cheveux"), vo=.050, raie=-14, pts=(.45, .9, 1.05, 1, .3))
    # carré : casque lisse et net
    for nom, frange in (("carre", False), ("frange", True)):
        p, r = neuf(nom, 31); calotte(p, FEMME, vol(.034, .03)); ra = -16
        for s in (-1, 1):
            for i, a in enumerate((74, 88, 104)):
                e = s * a; f = .046 + .006 * i; p.meche([S(ra + s * 3, 82 - 3 * i, .036), S(melange(ra, e, .55), 60, .044), S(e, 28, .034), Vector(((R.x + f) * math.cos(rad(e * 1.02)), .17, (R.z + f) * math.sin(rad(e * 1.02)))), Vector(((R.x + f * .8) * math.cos(rad(e)), .055, (R.z + f * .72) * math.sin(rad(e))))], .058, .026, "cheveux", AXE, 8, r.uniform(.94, 1.1), (.4, .95, 1.05, 1.1, .5), 1)
        rideau(p, FEMME, .05, .062, .024, 0, 1, range(112, 250, 17), .036, r, pointe=(.8, 1, 1, 1.05, .55))
        if frange:
            for i in range(9): a = -40 + 10 * i; p.meche([S(a * .3, 84, .036), S(a * .8, 62, .05), S(a, 38, .042), S(a, 17, .02)], .044, .022, "cheveux", AXE, 6, r.uniform(.94, 1.1), (.5, 1, 1, .95, .45))
    # chignons
    def tiree(p, r, d=.022, roles=("cheveux",)):
        calotte(p, FEMME, lambda a, l: d * (1 if l > -10 else .6))
        for i in range(13): a = -78 + 13 * i; b = ligne(FEMME, a); p.meche([S(a, b + 2, d * .5), S(a * 1.06, b + 22, d + .008), S(melange(a, 180 * (1 if a >= 0 else -1), .42), 58 - abs(a) * .4, d + .006), S(180, 28, d)], .05, .018, roles[i % len(roles)], AXE, 6, r.uniform(.92, 1.12), (.5, 1, 1, .8, .3))
    p, r = neuf("chignon", 41); tiree(p, r, .026, ("cheveux", "meches", "cheveux")); c = Vector((-.235, .30, 0))
    for i in range(14): a = 2 * math.pi * i / 14; q = c + Vector((-.045 - .02 * (i % 2), .105 * math.sin(a), .125 * math.cos(a))); p.boule(q, (.05, .042, .046), ("cheveux", "meches", "cheveux")[i % 3], 6, 4, r.uniform(.9, 1.1))
    p.boule(c + Vector((-.05, 0, 0)), (.055, .085, .1), "cheveux", 10, 6, .95)
    for s in (-1, 1): p.meche([S(s * 34, 56, .03), S(s * 62, 30, .03), Vector((.10, .20, s * .272)), Vector((.115, .10, s * .262)), Vector((.09, .02, s * .285))], .02, .014, "meches", AXE, 9, 1.05, (.6, 1, .8, .7, .1))
    p, r = neuf("chignon_flou", 43); tiree(p, r, .03); boucles(p, [(180 + x, y) for x, y in ((0, 46), (-20, 40), (20, 40), (0, 28), (-26, 24), (26, 24), (-10, 60), (12, 58), (0, 12))], .048, .085, r); p.boule(S(180, 36, .05), .085, "cheveux", 10, 7, .85)
    for s in (-1, 1): p.meche([S(s * 38, 54, .028), S(s * 66, 26, .028), Vector((.07, .19, s * .285)), Vector((.085, .11, s * .28))], .015, .012, "cheveux", AXE, 7, 1.08, (.6, 1, .8, .6, .1)); p.meche([S(s * 96, 8, .02), Vector((-.03, .15, s * .285)), Vector((-.02, .08, s * .27))], .014, .01, "cheveux", AXE, 5, 1.05, (.6, 1, .8, .6, .1))
    p, r = neuf("queue", 45); tiree(p, r); p.boule(S(180, 40, .045), (.035, .04, .045), "elastique", 8, 6)
    q, r = neuf("queue", 46, True); b = S(180, 40, .05)
    for i in range(6): z = (i - 2.5) * .022; q.meche([b, b + Vector((-.09, .02, z)), b + Vector((-.13, -.10, z * 1.7)), b + Vector((-.10, -.26, z * 1.3)), b + Vector((-.06, -.38, z * .5))], .034, .032, "cheveux", lambda v: (v.x + .2, 0, v.z * 3), 9, r.uniform(.92, 1.1), (.6, 1, 1.1, .8, .05))
    # boucles longues (frange bouclée) et crinière tirée en arrière
    def criniere(nom, bas, rr, graine, larg, roles=("cheveux",)):
        """Longueurs bouclées : une masse sombre, couverte de boucles rondes."""
        q, r = neuf(nom, graine, True); V = []
        if larg > .1:                                                         # deux grosses touffes et la nuque
            for s in (-1, 1):
                c, d = Vector((-.05, .19, s * (R.z + .035))), Vector((.135, .235, .095)); q.boule(c, d, "cheveux", 10, 6, .78)
                for a, l in ((8, 46), (18, 4), (12, -42), (62, 66), (66, 22), (70, -20), (70, -64), (124, 40), (124, -8), (126, -52)):
                    o = Vector((math.cos(rad(l)) * math.cos(rad(a)), math.sin(rad(l)), s * math.cos(rad(l)) * math.sin(rad(a)))); V.append((c + Vector((o.x * d.x, o.y * d.y, o.z * d.z)) * .97, o))
            q.boule((-R.x * .8, .17, 0), (.17, .27, .27), "cheveux", 10, 6, .76)
            for a, y in ((180, .36), (158, .22), (202, .22), (180, .07), (155, -.04), (205, -.04)): V.append((Vector((-.12 + .22 * math.cos(rad(a)), y, .30 * math.sin(rad(a)))), Vector((math.cos(rad(a)), 0, math.sin(rad(a))))))
        else:
            e = lambda t: larg * .55 * math.sin(math.pi * min(1, .3 + t * .6)) - .075 * max(0, t - .8) / .2
            an = [[Vector(((R.x + e(t)) * math.cos(rad(a)), melange(.42, bas + .03, t), (R.z + e(t)) * math.sin(rad(a)))) for a in range(94, 267, 19)] for t in (0, .25, .5, .8, 1)]; an[0] = [Vector((x.x * .82, x.y + .03, x.z * .82)) for x in an[0]]
            q.loft([r0 + [Vector((x.x * .8, x.y, x.z * .8)) for x in reversed(r0)] for r0 in an], "cheveux", .80)
            for k, (y, n, z) in enumerate(((.24, 5, 97), (.11, 6, 93), (-.01, 6, 92), (bas + .02, 5, 99))):
                for i in range(n): a = melange(z, 360 - z, i / (n - 1)); o = Vector((math.cos(rad(a)), 0, math.sin(rad(a)))); V.append((Vector(((R.x + larg * .62) * o.x, y + r.uniform(-.02, .02), (R.z + larg * .62) * o.z)), o))
        for v, o in V: olive(q, v, o, rr, r, roles[r.randrange(len(roles))], -.72)
        return r
    p, r = neuf("boucles_longues", 51); calotte(p, FEMME, vol(.04, .036), 22, 5, teinte=.8); boucles(p, semis(15, [(0, 52), (40, 40), (70, 26), (180, 24)], 2, 90, 0), .046, .036, r)
    boucles(p, [(-26, 44), (-9, 40), (9, 41), (25, 45), (-42, 36), (42, 36)], .036, .030, r)
    boucles(p, [(s * a, l) for s in (-1, 1) for a, l in ((58, 20), (70, 0), (80, -18), (82, -36))], .042, .034, r, garde=-.85); criniere("boucles_longues", -.10, .058, 52, .07)
    p, r = neuf("criniere", 53); calotte(p, FEMME, lambda a, l: .012 if abs((a + 180) % 360 - 180) < 95 else .035, 24, 5, "racines")
    for i in range(7): a = -63 + 21 * i; p.meche([S(a, ligne(FEMME, a) + 3, .008), S(a * 1.05, 62, .018), S(180 if a >= 0 else -180, 70 - abs(a) * .2, .03)], .058, .012, "racines", AXE, 4, r.uniform(.9, 1.1), (.5, 1, 1, .9, .4))
    boucles(p, [(s * a, l) for s in (-1, 1) for a, l in ((106, 46), (132, 58), (165, 64), (108, 20), (104, -8))], .066, .030, r, roles=["cheveux", "meches"], garde=-.85); criniere("criniere", -.13, .070, 54, .15, ("cheveux", "cheveux", "meches"))
    p, r = neuf("bebe", 61); calotte(p, BEBE, lambda a, l: .010 + .008 * nuque(a, 0) / .015, 28, 6)
    p.meche([S(150, 86, .008), S(20, 84, .03), S(8, 72, .03), S(2, 62, .008)], .035, .016, "cheveux", AXE, 7, 1.08, (.4, 1, 1, .7, .05))
    for s in (-1, 1): p.meche([S(s * 60, 84, .008), S(s * 26, 74, .02), S(s * 20, 60, .006)], .028, .012, "cheveux", AXE, 5, 1.0, (.4, 1, 1, .7, .05))
    return out


# ---------------------------------------------------------------- lunettes et couvre-chefs
YEUX_Y, YEUX_Z = .262, .092
def lunettes():
    out = []
    for nom, l, h, ex, ep, demi in (("rondes", .066, .060, 2.0, .0056, 0), ("pantos", .070, .056, 2.6, .0072, 0), ("rectangle", .073, .048, 4.2, .0068, 0), ("demi", .073, .044, 3.4, .0058, 1)):
        p = Piece("lunettes_" + nom); X = .268
        for s in (-1, 1):
            P = []
            for i in range(16): a = 2 * math.pi * i / 16; c, q = math.cos(a), math.sin(a); f = (abs(c) ** ex + abs(q) ** ex) ** (-1 / ex); P.append(Vector((X - .11 * (abs(s * YEUX_Z + c * f * l) / .16) ** 2.2, YEUX_Y + q * f * h * (1 if q > 0 else 1.06), s * YEUX_Z + c * f * l)))
            if demi: p.tube(P[15:] + P[:9], ep * 1.25, "monture", 5); p.tube(P[8:] + P[:1], ep * .45, "metal", 4)
            else: p.tube(P, ep * 1.05, "monture", 4, ferme=True)
            p.tube([(X - .110, YEUX_Y + .016, s * (YEUX_Z + l - .002)), (.128, YEUX_Y + .016, s * .222), (.05, YEUX_Y + .012, s * .266), (-.015, YEUX_Y + .004, s * .274)], ep * .8, "monture", 4, 5)
        p.tube([(X - .012, YEUX_Y + .012, -(YEUX_Z - l) - .002), (X + .012, YEUX_Y + .02, 0), (X - .012, YEUX_Y + .012, YEUX_Z - l + .002)], ep * .9, "monture", 5, 4); out.append(p)
    p = Piece("lunettes_soleil")                                            # relevées sur les cheveux
    for s in (-1, 1): p.boule(S(s * 21, 60, .066), (.02, .042, .062), "noir", 12, 6, 1.0, __import__("mathutils").Matrix.Rotation(rad(48), 3, "Z")); p.tube([S(s * 40, 58, .062), S(s * 74, 48, .05), S(s * 96, 30, .035)], .007, "or", 5, 5)
    p.tube([S(-8, 59, .07), S(8, 59, .07)], .007, "or", 5, 2); out.append(p); return out


def chapeaux():
    out = []
    p = Piece("chapeau_beret"); an = []                                      # grand béret de marin, porté droit
    for y, r in ((.412, .240), (.398, .258), (.415, .272), (.440, .276), (.450, .292), (.464, .322), (.505, .345), (.560, .330), (.610, .262), (.636, .15), (.642, .01)): an.append([(r * math.cos(2 * math.pi * i / 28) * .98 - .012 - (y - .415) * .30, y + (.02 + .16 * max(0, y - .45)) * math.cos(2 * math.pi * i / 28) + .10 * max(0, y - .45) * math.sin(2 * math.pi * i / 28), r * math.sin(2 * math.pi * i / 28)) for i in range(28)])
    p.loft(an, "chapeau", 1, False, True); out.append(p)
    p = Piece("chapeau_casque"); L = [(0, 40), (30, 39), (52, 26), (64, 2), (72, -26), (100, -34), (180, -34)]; calotte(p, L, lambda a, l: .05, 28, 7, "chapeau")
    p.tube([S(a, ligne(L, a) + 1, .046) for a in range(0, 360, 15)], .011, "noir", 5, ferme=True); p.meche([S(0, 44, .055), S(0, 62, .062), S(0, 84, .058), S(180, 60, .058), S(180, 20, .055)], .04, .008, "bande", AXE, 9, 1, (.8, 1, 1, 1, .8))
    an = []                                                                   # écran relevé : épais, translucide simulé par une teinte claire
    for l, d in ((58, .082), (74, .128), (88, .16)): an.append([S(a, l - abs(a) * .24, d) for a in range(-66, 67, 12)] + [S(a, l - abs(a) * .24, d - .012) for a in range(66, -67, -12)])
    p.loft(an, "ecran"); [p.boule(S(s * 74, 34, .056), .024, "noir", 8, 5) for s in (-1, 1)]
    p.tube([S(-72, -24, .02), Vector((.10, .035, -.17)), Vector((.13, -.002, 0)), Vector((.10, .035, .17)), S(72, -24, .02)], .009, "noir", 5, 10); out.append(p)
    p = Piece("chapeau_bob"); an = [[(r * math.cos(2 * math.pi * i / 26), y, r * math.sin(2 * math.pi * i / 26) * 1.03) for i in range(26)] for y, r in ((.395, .37), (.385, .375), (.42, .30), (.47, .288), (.55, .24), (.585, .16), (.59, .01))]; p.loft([[(x * .97, y - .004, z * .97) for x, y, z in an[0]]] + an, "chapeau", 1, True, False)
    p.tube([(.294 * math.cos(2 * math.pi * i / 26), .435, .30 * math.sin(2 * math.pi * i / 26)) for i in range(26)], .011, "bande", 5, ferme=True); out.append(p)
    p = Piece("chapeau_paille"); prof = ((.40, .40), (.392, .40), (.405, .30), (.42, .277), (.53, .262), (.56, .235), (.562, .01)); p.loft([[(r * math.cos(2 * math.pi * i / 28), y, r * math.sin(2 * math.pi * i / 28) * 1.03) for i in range(28)] for y, r in prof], "chapeau", 1, True, False)
    p.loft([[(r * math.cos(2 * math.pi * i / 28), y, r * math.sin(2 * math.pi * i / 28) * 1.03) for i in range(28)] for y, r in ((.415, .278), (.418, .285), (.46, .28), (.463, .27))], "bande", 1, False, False); out.append(p)
    return out


def bijoux_tete():
    out = []; B = lambda s: Vector((-.004, .196, s * .283))
    p = Piece("oreille_perles"); [p.boule(B(s), .013, "perle", 8, 6) for s in (-1, 1)]; [p.boule(B(s) + Vector((0, .016, -s * .004)), .006, "or", 6, 4) for s in (-1, 1)]; out.append(p)
    p = Piece("oreille_creoles"); [p.tube([B(s) + Vector((.03 * math.cos(a), -.026 + .03 * math.sin(a), s * .004)) for a in [2 * math.pi * i / 14 for i in range(14)]], .0055, "or", 5, ferme=True) for s in (-1, 1)]; out.append(p)
    p = Piece("oreille_fleurs")
    for s in (-1, 1): [p.boule(B(s) + Vector((.017 * math.cos(a), -.012 + .017 * math.sin(a), s * .004)), (.012, .012, .008), "or", 7, 4) for a in [2 * math.pi * i / 5 for i in range(5)]]; p.boule(B(s) + Vector((0, -.012, s * .01)), .008, "or", 6, 4, 1.2)
    out.append(p); p = Piece("etoiles")
    for i in range(5):
        a = 2 * math.pi * i / 5; c = Vector((.24 * math.cos(a), 0, .24 * math.sin(a))); o = Vector((math.cos(a), 0, math.sin(a))); u = Vector((-o.z, 0, o.x)); P = [c + (u * math.cos(q) + Vector((0, 1, 0)) * math.sin(q)) * (.052 if j % 2 == 0 else .024) for j, q in enumerate([math.pi / 2 + math.pi * j / 5 for j in range(10)])]
        V = P + [c + o * .018, c - o * .018]; p.faces(V, [[j, (j + 1) % 10, 10] for j in range(10)] + [[(j + 1) % 10, j, 11] for j in range(10)], "etoile")
    out.append(p); return out
