# Boîte à outils des décors de Villers : on empile des volumes simples, puis Blender en fait un .glb.
# On écrit tout dans le repère du jeu : x à droite, y en haut, z vers celui qui regarde la façade.
# Un modèle = un maillage aux couleurs par sommet (matière « peinture ») + les vitres et lampes (matière « lumiere »).
#   blender -b --python outils/ville/decors_villas.py -- [ids...] [--rendu dossier] [--sans-export]
import bpy, json, math, os, random, sys
from contextlib import contextmanager
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun_blender import PALETTE, couleur as lineaire, ecrire_glb  # mêmes teintes, mêmes matières et même format que les monuments

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, "..", "..", "commun", "modeles", "decors"))

# ------------------------------------------------------------------ palette
PIERRE, PIERRE2, ARDOISE, TUILE = "#e6d3b0", "#d3bb91", "#575d64", "#b5533c"
BOIS, ENDUIT, BRIQUE, BLANC = "#5a3a28", "#f3f1ec", "#a9482f", "#fbfaf6"
EAU, BLEU, BLEU2, MARINE = "#8cc9bf", "#5b9bc4", "#a9d3e6", "#2f4a6b"
VITRE, LAMPE, OR = PALETTE["vitre"], PALETTE["lampe"], "#e0b24c"
METAL, NOIR, GRIS = "#4a5560", "#2c3036", "#a8abae"
ROUGE, JAUNE, ROSE, VERT, ORANGE = "#d9483b", "#f4c542", "#ee9ab0", "#5f9a55", "#ee8b3a"
FEUILLE, FEUILLE2, FEUILLE3 = "#6aa651", "#86bb5c", "#4d8a4a"
SABLE, BOISCLAIR = "#ecd9a6", "#c08a52"


def rvb(c):
    if isinstance(c, str):
        c = c.lstrip("#")
        return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(c)


def teinte(c, k):
    """k > 0 éclaircit vers le blanc, k < 0 assombrit."""
    r = rvb(c)
    return tuple(v + (1 - v) * k for v in r) if k >= 0 else tuple(v * (1 + k) for v in r)


def melange(a, b, t):
    a, b = rvb(a), rvb(b)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def normale(pts):
    n = Vector((0, 0, 0))
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    return n  # longueur = 2 × aire


class Piece:
    __slots__ = ("v", "f", "c", "mat", "n", "partie", "nom", "ao")


class Modele:
    def __init__(self, id, categorie, triangles=5000, ao=1.0):
        self.id, self.categorie, self.max, self.ao = id, categorie, triangles, ao
        self.pieces, self.pile, self.partie = [], [Matrix.Identity(4)], ""
        self.pivots = {}
        self.hasard = random.Random(sum(map(ord, id)))

    # -------------------------------------------------------------- repères
    @contextmanager
    def place(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, e=1):
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X") @ Matrix.Rotation(math.radians(rz), 4, "Z")
        m = m @ (Matrix.Diagonal((*e, 1)) if isinstance(e, (tuple, list)) else Matrix.Scale(e, 4))
        self.pile.append(self.pile[-1] @ m)
        try:
            yield self
        finally:
            self.pile.pop()

    @contextmanager
    def pivot(self, nom, x=0, y=0, z=0):
        """Ce qui est ajouté dedans devient un nœud à part, qui tourne autour de (x, y, z)."""
        self.pivots[nom] = self.pile[-1] @ Vector((x, y, z))
        avant, self.partie = self.partie, nom
        try:
            yield self
        finally:
            self.partie = avant

    # -------------------------------------------------------------- ajout d'un volume
    def ajoute(self, v, f, c, mat="peinture", lisse=0, convexe=False, normales=None, oriente=True, deg=None, nom="", ao=True):
        """c : couleur, ou liste (une par face). lisse : angle en degrés sous lequel deux faces se fondent.
        deg : fonction (point local) -> facteur de clarté, pour les dégradés doux."""
        m = self.pile[-1]
        loc = [Vector(p) for p in v]
        w = [m @ p for p in loc]
        cen = sum(w, Vector((0, 0, 0))) / len(w)
        f = [list(t) for t in f]
        n = [normale([w[i] for i in t]) for t in f]
        bon = [k for k in range(len(f)) if n[k].length > 1e-9]
        f, n = [f[k] for k in bon], [n[k] for k in bon]
        cs = [rvb(x) for x in c] if isinstance(c, list) else None
        cs = [cs[k] for k in bon] if cs else [rvb(c)] * len(f)
        cf = [sum((w[i] for i in t), Vector((0, 0, 0))) / len(t) for t in f]
        if convexe:
            for k in range(len(f)):
                if n[k].dot(cf[k] - cen) < 0:
                    f[k].reverse(); n[k] = -n[k]
        elif oriente and sum(n[k].dot(cf[k] - cen) for k in range(len(f))) < 0:
            for k in range(len(f)):
                f[k].reverse(); n[k] = -n[k]
        elif not oriente and m.determinant() < 0:
            for k in range(len(f)):
                f[k].reverse(); n[k] = -n[k]
        nn = [x.normalized() for x in n]
        coins = []
        if normales:
            r = m.to_3x3().inverted().transposed()
            nv = [(r @ Vector(x)).normalized() for x in normales]
            coins = [[nv[i] for i in t] for t in f]
        elif lisse:
            seuil = math.cos(math.radians(lisse)); autour = {}
            for k, t in enumerate(f):
                for i in t:
                    autour.setdefault(i, []).append(k)
            for k, t in enumerate(f):
                ligne = []
                for i in t:
                    s = Vector((0, 0, 0))
                    for q in autour[i]:
                        if nn[q].dot(nn[k]) >= seuil - 1e-6:
                            s += n[q]
                    ligne.append(s.normalized() if s.length > 1e-9 else nn[k])
                coins.append(ligne)
        else:
            coins = [[nn[k]] * len(t) for k, t in enumerate(f)]
        p = Piece()
        p.v, p.f, p.n, p.mat, p.partie, p.nom, p.ao = w, f, coins, mat, self.partie, nom, ao
        p.c = [[tuple(min(1, x * deg(loc[i])) for x in cs[k]) for i in t] if deg else [cs[k]] * len(t) for k, t in enumerate(f)]
        self.pieces.append(p)
        return p

    # -------------------------------------------------------------- volumes de base
    def boite(self, x, y, z, l, h, p, c, b=None, sans="", mat="peinture", deg=None, nom="boite"):
        """Base centrée en (x, y, z). b : largeur du biseau. sans : faces à enlever, parmi b h g d a r."""
        if b is None:
            b = 0 if min(l, h, p) < .14 else min(.06, .2 * min(l, h, p))
        d = (l / 2, h / 2, p / 2); o = Vector((x, y + h / 2, z))
        enleve = {{"g": (0, -1), "d": (0, 1), "b": (1, -1), "h": (1, 1), "r": (2, -1), "a": (2, 1)}[q] for q in sans}
        coins = [(sx, sy, sz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        if not b:
            v = [o + Vector((s[0] * d[0], s[1] * d[1], s[2] * d[2])) for s in coins]
            f = []
            for a in range(3):
                u, w = [k for k in range(3) if k != a]
                for sg in (-1, 1):
                    if (a, sg) in enleve: continue
                    q = [i for i, s in enumerate(coins) if s[a] == sg]
                    q.sort(key=lambda i: math.atan2(coins[i][u], coins[i][w]))
                    f.append(q)
            return self._convexe(v, f, c, o, mat, deg, nom)
        v, nv, ind = [], [], {}
        for s in coins:
            for a in range(3):
                q = [s[k] * (d[k] if k == a else d[k] - b) for k in range(3)]
                ind[s, a] = len(v); v.append(o + Vector(q))
                nv.append([s[k] if k == a else 0 for k in range(3)])
        f = []
        for a in range(3):
            u, w = [k for k in range(3) if k != a]
            for sg in (-1, 1):
                if (a, sg) in enleve: continue
                q = sorted([s for s in coins if s[a] == sg], key=lambda s: math.atan2(s[u], s[w]))
                f.append([ind[s, a] for s in q])
            for su in (-1, 1):
                for sw in (-1, 1):
                    s1 = [0] * 3; s1[u], s1[w], s1[a] = su, sw, -1
                    s2 = list(s1); s2[a] = 1; s1, s2 = tuple(s1), tuple(s2)
                    f.append([ind[s1, u], ind[s1, w], ind[s2, w], ind[s2, u]])
        for s in coins:
            f.append([ind[s, 0], ind[s, 1], ind[s, 2]])
        return self._convexe(v, f, c, o, mat, deg, nom, nv)

    def _convexe(self, v, f, c, o, mat, deg, nom, nv=None):
        # orientation par rapport au centre donné (même si des faces manquent)
        f2 = []
        for t in f:
            n = normale([v[i] for i in t]); m = sum((v[i] for i in t), Vector((0, 0, 0))) / len(t)
            f2.append(list(t) if n.dot(m - o) >= 0 else list(reversed(t)))
        return self.ajoute(v, f2, c, mat, normales=nv, oriente=False, deg=deg, nom=nom)

    def revolution(self, x, y, z, profil, n, c, lisse=50, mat="peinture", deg=None, angle=0, nom="revolution", tour=360):
        """profil : [(rayon, hauteur)] du bas vers le haut ; c : couleur ou liste (une par anneau)."""
        v, f, cf, rangs = [], [], [], []
        plein = tour >= 360; m = n if plein else n + 1
        for r, h in profil:
            if r < 1e-6:
                rangs.append([len(v)]); v.append((x, y + h, z)); continue
            rangs.append(list(range(len(v), len(v) + m)))
            for i in range(m):
                a = math.radians(angle) + math.radians(tour) * i / n
                v.append((x + r * math.sin(a), y + h, z + r * math.cos(a)))
        for k in range(len(rangs) - 1):
            a, b = rangs[k], rangs[k + 1]
            for i in range(n):
                j = (i + 1) % m
                q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
                q = [w for h, w in enumerate(q) if w not in q[:h]]
                if len(q) > 2:
                    f.append(q); cf.append(c[k % len(c)] if isinstance(c, list) else c)
        return self.ajoute(v, f, cf, mat, lisse=lisse, oriente=False, deg=deg, nom=nom)

    def cyl(self, x, y, z, r, h, n, c, r2=None, haut=True, bas=False, lisse=50, mat="peinture", angle=0, deg=None, nom="cylindre"):
        r2 = r if r2 is None else r2
        pr = ([(0, 0)] if bas else []) + [(r, 0), (r2, h)] + ([(0, h)] if haut and r2 > 1e-6 else [])
        return self.revolution(x, y, z, pr, n, c, lisse, mat, deg, angle, nom)

    def boule(self, x, y, z, r, c, n=10, m=6, e=(1, 1, 1), mat="peinture", deg=None, bas=-90, haut=90, nom="boule"):
        pr = []
        for k in range(m + 1):
            a = math.radians(bas + (haut - bas) * k / m)
            pr.append((max(0, r * math.cos(a)) if abs(abs(math.degrees(a)) - 90) > .01 else 0, r * math.sin(a)))
        with self.place(x, y, z, e=e):
            return self.revolution(0, 0, 0, pr, n, c, 180, mat, deg, nom=nom)

    def touffe(self, x, y, z, r, c, e=(1, 1, 1), sub=1, bosse=.12, c2=None, nom="touffe"):
        """Boule de feuillage cabossée, claire dessus et sombre dessous. sub : 0 = 20 triangles, 1 = 80."""
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub + 1, radius=1)
        h = self.hasard
        v = []
        for p in bm.verts:
            k = 1 + h.uniform(-bosse, bosse)
            v.append((x + p.co.x * r * e[0] * k, y + p.co.y * r * e[1] * k, z + p.co.z * r * e[2] * k))
        f = [[q.index for q in t.verts] for t in bm.faces]
        bm.free()
        cl, so = rvb(c2 or teinte(c, .18)), teinte(c, -.24)
        def deg(p): return 1
        pc = self.ajoute(v, f, c, lisse=180, nom=nom)
        inv = self.pile[-1].inverted()
        for k, t in enumerate(pc.f):
            ligne = []
            for i in t:
                q = ((inv @ pc.v[i]).y - y) / (r * e[1])
                ligne.append(melange(c, cl, max(0, q) ** 1.2) if q > 0 else melange(c, so, min(1, -q)))
            pc.c[k] = ligne
        return pc

    def tube(self, pts, r, n, c, lisse=80, ferme=False, bouts=True, mat="peinture", nom="tube", r2=None):
        """Tuyau le long d'une ligne de points."""
        pts = [Vector(p) for p in pts]; v, f = [], []; N = len(pts)
        ref = Vector((0, 1, 0))
        for i, p in enumerate(pts):
            a = pts[(i - 1) % N] if ferme or i else p
            b = pts[(i + 1) % N] if ferme or i < N - 1 else p
            t = (b - a).normalized()
            u = t.cross(ref) if abs(t.dot(ref)) < .95 else t.cross(Vector((0, 0, 1)))
            u.normalize(); w = t.cross(u)
            if i and u.dot(uu) < 0 and abs(u.dot(uu)) > .5: u, w = -u, -w
            uu = u
            rr = r if r2 is None else r + (r2 - r) * i / (N - 1)
            for k in range(n):
                q = 2 * math.pi * (k + .5) / n
                v.append(p + (u * math.cos(q) + w * math.sin(q)) * rr)
        for i in range(N if ferme else N - 1):
            j = (i + 1) % N
            for k in range(n):
                l = (k + 1) % n
                f.append([i * n + k, i * n + l, j * n + l, j * n + k])
        if bouts and not ferme:
            f.append(list(range(n))[::-1]); f.append(list(range((N - 1) * n, N * n)))
        # sens : première face vers l'extérieur
        q = [v[i] for i in f[0]]; nn = normale(q); o = (pts[0] + pts[1]) / 2
        if nn.dot(sum(q, Vector((0, 0, 0))) / 4 - o) < 0:
            f = [t[::-1] for t in f]
        return self.ajoute(v, f, c, mat, lisse=lisse, oriente=False, nom=nom)

    def tore(self, x, y, z, r, ep, n, m, c, axe="y", mat="peinture", nom="tore"):
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            q = {"y": (r * math.sin(a), 0, r * math.cos(a)), "z": (r * math.cos(a), r * math.sin(a), 0), "x": (0, r * math.sin(a), r * math.cos(a))}[axe]
            pts.append((x + q[0], y + q[1], z + q[2]))
        cs = [c[i % len(c)] for i in range(n) for _ in range(m)] if isinstance(c, list) else c
        v, f = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            for k in range(m):
                b = 2 * math.pi * k / m; R, H = r + ep * math.cos(b), ep * math.sin(b)
                q = {"y": (R * math.sin(a), H, R * math.cos(a)), "z": (R * math.cos(a), R * math.sin(a), H), "x": (H, R * math.cos(a), R * math.sin(a))}[axe]
                v.append((x + q[0], y + q[1], z + q[2]))
        for i in range(n):
            for k in range(m):
                j, l = (i + 1) % n, (k + 1) % m
                f.append([i * m + k, j * m + k, j * m + l, i * m + l])
        q = [Vector(v[i]) for i in f[0]]; nn = normale(q); o = Vector(pts[0]).lerp(Vector(pts[1]), .5)
        if nn.dot(sum(q, Vector((0, 0, 0))) / 4 - o) < 0:
            f = [t[::-1] for t in f]
        return self.ajoute(v, f, cs, mat, lisse=80, oriente=False, nom=nom)

    def prisme(self, profil, z0, z1, c, b=0, sans="", c_cote=None, mat="peinture", lisse=0, nom="prisme"):
        """Profil [(x, y)] poussé de z0 à z1. b : biseau des arêtes de devant. sans : « a » ou « r » pour ôter une face."""
        n = len(profil); aire = sum(profil[i][0] * profil[(i + 1) % n][1] - profil[(i + 1) % n][0] * profil[i][1] for i in range(n))
        if aire < 0: profil = profil[::-1]
        v = [(x, y, z0) for x, y in profil] + [(x, y, z1 - b) for x, y in profil]
        f = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]; cs = [c_cote or c] * n
        haut = n
        if b:
            ins = rentre(profil, b); v += [(x, y, z1) for x, y in ins]
            f += [[n + i, n + (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i] for i in range(n)]; cs += [c] * n; haut = 2 * n
        if "a" not in sans: f.append(list(range(haut, haut + n))); cs.append(c)
        if "r" not in sans: f.append(list(range(n))[::-1]); cs.append(c)
        return self.ajoute(v, f, cs, mat, oriente=False, lisse=lisse, nom=nom)

    def barre(self, a, b, l, h, c, haut=(0, 1, 0), biseau=0, sans="", nom="barre"):
        """Poutre de a à b, de section l × h (h dans le sens « haut »)."""
        a, b = Vector(a), Vector(b); d = b - a; L = d.length; z = d.normalized()
        u = Vector(haut)
        if abs(u.dot(z)) > .98: u = Vector((0, 0, 1)) if abs(z.z) < .9 else Vector((1, 0, 0))
        x = u.cross(z).normalized(); y = z.cross(x)
        m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = (a + b) / 2
        self.pile.append(self.pile[-1] @ m)
        p = self.boite(0, -h / 2, 0, l, h, L, c, b=biseau, sans=sans, nom=nom)
        self.pile.pop()
        return p

    def plaque(self, pts, c, mat="peinture", vers=None, nom="plaque", deux=False):
        """Face plate. vers : direction (repère local) que la face doit regarder."""
        pts = [Vector(p) for p in pts]
        if vers is not None and normale(pts).dot(Vector(vers)) < 0: pts = pts[::-1]
        n = len(pts); f = [list(range(n))]
        if deux:       # l'envers est décalé d'un centimètre, sinon la toile se fait de l'ombre à elle-même
            d = normale(pts).normalized() * .01; pts += [p - d for p in pts]; f.append(list(range(n, 2 * n))[::-1]); nom += "*"
        return self.ajoute(pts, f, c, mat, oriente=False, nom=nom)

    # -------------------------------------------------------------- toits
    def pan(self, pts, c, rangs=6, ep=.07, contraste=.07, bas=.0):
        """Pan de toit (polygone convexe) couvert de rangs qui se chevauchent."""
        pts = [Vector(p) for p in pts]; n = normale(pts).normalized()
        if n.y < 0: n = -n
        u = (Vector((0, 1, 0)) - n * n.y).normalized(); t = u.cross(n)
        q = [(p.dot(t), p.dot(u)) for p in pts]; d = pts[0].dot(n)
        lo, hi = min(p[1] for p in q), max(p[1] for p in q)
        v, f, cs = [], [], []
        for i in range(rangs):
            a, b = lo + (hi - lo) * i / rangs, lo + (hi - lo) * (i + 1) / rangs
            poly = coupe(coupe(q, 1, a, 1), 1, b, -1)
            if len(poly) < 3: continue
            teint = teinte(c, contraste if i % 2 else -contraste * .6)
            k0 = len(v)
            for s, w in poly:
                v.append(t * s + u * w + n * (d + ep * (1.15 - (w - a) / (b - a))))
            f.append(list(range(k0, len(v)))); cs.append(teint)
            bord = [s for s, w in poly if w < a + 1e-5]
            if len(bord) >= 2 and max(bord) - min(bord) > .01:
                s0, s1 = min(bord), max(bord); k = len(v); e0 = -bas if i == 0 else -.0
                v += [t * s0 + u * a + n * (d + e0), t * s1 + u * a + n * (d + e0), t * s1 + u * a + n * (d + ep * 1.15), t * s0 + u * a + n * (d + ep * 1.15)]
                f.append([k, k + 1, k + 2, k + 3]); cs.append(teinte(c, -.28))
        for k, tt in enumerate(f):
            nn = normale([v[i] for i in tt])
            if nn.dot(n if abs(nn.normalized().dot(n)) > .5 else -u) < 0: f[k] = tt[::-1]
        return self.ajoute(v, f, cs, oriente=False, nom="pan")

    def toit(self, polys, c, rangs=6, ep=.16, rive=BLANC, l_rive=.12, h_rive=.24, faite=None, tuile=.07, sous=None, l_faite=.16, contraste=.07):
        """Toit à partir de ses pans : couverture, sous-face, rives et faîtages posés tout seuls."""
        polys = [[Vector(p) for p in q] for q in polys]; aretes = {}
        for k, q in enumerate(polys):
            L = max((p.y for p in q)) - min(p.y for p in q)
            r = rangs[k] if isinstance(rangs, (list, tuple)) else rangs
            self.pan(q, c, max(1, r), tuile, contraste)
            n = normale(q); self.plaque([p - Vector((0, ep, 0)) for p in q], sous or teinte(rive, -.25), vers=(-n if n.y > 0 else n), nom="sous-toit")
            for i, a in enumerate(q):
                b = q[(i + 1) % len(q)]
                cle = tuple(sorted((tuple(round(x, 3) for x in a), tuple(round(x, 3) for x in b))))
                aretes.setdefault(cle, []).append(k)
        for (a, b), ks in aretes.items():
            a, b = Vector(a), Vector(b)
            if (a - b).length < .02: continue
            plat = abs(a.y - b.y) < .01
            if len(ks) == 1:
                g = Vector((0, 0, 0))
                for p in polys[ks[0]]: g += p / len(polys[ks[0]])
                if plat:
                    q = [a, b, b - Vector((0, ep, 0)), a - Vector((0, ep, 0))]; e = (a + b) / 2 - g; e.y = 0
                    self.plaque(q, rive, vers=e, nom="egout")
                else:
                    e = (b - a).normalized(); a2, b2 = a, b
                    dy = tuile * 1.3 + .02
                    self.barre(a2 + Vector((0, dy - h_rive / 2, 0)), b2 + Vector((0, dy - h_rive / 2, 0)), l_rive, h_rive, rive, nom="rive")
            else:
                hauts = [max(p.y for p in polys[k]) for k in ks]
                if (plat and all(a.y > h - .01 for h in hauts)) or not plat:
                    h = l_faite * .8
                    self.barre(a + Vector((0, tuile * .5 + h * .2, 0)), b + Vector((0, tuile * .5 + h * .2, 0)), l_faite, h, faite or teinte(c, -.2), nom="faitage")

    # -------------------------------------------------------------- texte des enseignes
    def texte(self, mot, x, y, z, largeur, hauteur, c, mat="peinture", gras=.0):
        """Mot à plat, tourné vers +z, centré en (x, y), qui tient dans largeur × hauteur."""
        cu = bpy.data.curves.new("mot", "FONT"); cu.body = mot; cu.resolution_u = 1; cu.align_x = "CENTER"; cu.offset = gras
        ob = bpy.data.objects.new("mot", cu); bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.update()
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        v = [p.co.copy() for p in me.vertices]; f = [list(t.vertices) for t in me.polygons if t.normal.z > .5]
        x0, x1 = min(p.x for p in v), max(p.x for p in v); y0, y1 = min(p.y for p in v), max(p.y for p in v)
        e = min(largeur / (x1 - x0), hauteur / (y1 - y0))
        v = [(x + (p.x - (x0 + x1) / 2) * e, y + (p.y - (y0 + y1) / 2) * e, z) for p in v]
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
        return self.ajoute(v, f, c, mat, oriente=False, nom="texte", ao=False)

    def triangles(self):
        return sum(len(t) - 2 for p in self.pieces for t in p.f)


def coupe(poly, axe, val, sens):
    """Coupe un polygone convexe : garde ce qui est au-dessus (sens 1) ou au-dessous (-1) de val."""
    r = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]; da, db = (a[axe] - val) * sens, (b[axe] - val) * sens
        if da >= -1e-7: r.append(a)
        if (da > 1e-7 and db < -1e-7) or (da < -1e-7 and db > 1e-7):
            t = da / (da - db); r.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
    return r


def rentre(profil, b):
    """Contour (sens direct) rentré de b vers l'intérieur."""
    r = []; n = len(profil)
    for i in range(n):
        p0, p, p1 = (Vector((*profil[k % n], 0)) for k in (i - 1, i, i + 1))
        d0, d1 = (p - p0).normalized(), (p1 - p).normalized()
        n0, n1 = Vector((-d0.y, d0.x, 0)), Vector((-d1.y, d1.x, 0))
        m = n0 + n1; m = m / max(.35, m.dot(n0))
        r.append((p.x + m.x * b, p.y + m.y * b))
    return r


# ------------------------------------------------------------------ formes de toits (posées à y = 0 en haut des murs)
def deux_pans(l, p, h, d=.45, dx=.35, coyau=0):
    """Faîte le long de x. coyau : longueur du bas relevé (toit normand)."""
    k = h / (p / 2); X = l / 2 + dx; Z = p / 2 + d; yb = -d * k
    if not coyau:
        return [[(-X, yb, s * Z), (X, yb, s * Z), (X, h, 0), (-X, h, 0)] for s in (1, -1)]
    zc = p / 2 - coyau; yc = coyau * k; yb = yc - (d + coyau) * k * .5
    r = []
    for s in (1, -1):
        r += [[(-X, yc, s * zc), (X, yc, s * zc), (X, h, 0), (-X, h, 0)], [(-X, yb, s * Z), (X, yb, s * Z), (X, yc, s * zc), (-X, yc, s * zc)]]
    return r


def demi_croupe(l, p, h, d=.45, dx=.35, k=.55, recul=1.0):
    """Deux pans dont les pignons sont coupés en haut par une petite croupe."""
    pe = h / (p / 2); X = l / 2 + dx; Z = p / 2 + d; yb = -d * pe; zc = p / 2 * (1 - k); yc = h * k; F = X - recul
    r = [[(-X, yb, s * Z), (X, yb, s * Z), (X, yc, s * zc), (F, h, 0), (-F, h, 0), (-X, yc, s * zc)] for s in (1, -1)]
    return r + [[(s * X, yc, zc), (s * X, yc, -zc), (s * F, h, 0)] for s in (1, -1)]


def quatre_pans(l, p, h, faite=None, d=.45):
    k = h / (p / 2); X, Z, yb = l / 2 + d, p / 2 + d, 0
    F = (l - p) / 2 if faite is None else faite / 2; F = max(F, 0)
    if F < .02:
        return [[(-X, yb, Z), (X, yb, Z), (0, h, 0)], [(-X, yb, -Z), (X, yb, -Z), (0, h, 0)], [(X, yb, Z), (X, yb, -Z), (0, h, 0)], [(-X, yb, Z), (-X, yb, -Z), (0, h, 0)]]
    return [[(-X, yb, s * Z), (X, yb, s * Z), (F, h, 0), (-F, h, 0)] for s in (1, -1)] + [[(s * X, yb, Z), (s * X, yb, -Z), (s * F, h, 0)] for s in (1, -1)]


# ------------------------------------------------------------------ fabrication, contrôles, export
def matieres():
    r = {}
    for nom in ("peinture", "lumiere"):
        m = bpy.data.materials.get(nom)
        if not m:
            m = bpy.data.materials.new(nom); m.use_nodes = True; m.use_backface_culling = True
            nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
            bs.inputs["Roughness"].default_value = .85 if nom == "peinture" else .25; bs.inputs["Metallic"].default_value = 0
            bs.inputs["Specular IOR Level"].default_value = .25
            a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Color"
            nt.links.new(a.outputs["Color"], bs.inputs["Base Color"])
        r[nom] = m
    return r


def _arbre(mod):
    v, f, src = [], [], []
    for p in mod.pieces:
        o = len(v); v += p.v
        for t in p.f:
            for a, b, c in triangule([p.v[i] for i in t]):
                f.append((o + t[a], o + t[b], o + t[c])); src.append(p)
    return v, f, src, BVHTree.FromPolygons(v, f, all_triangles=True)


def ombre_douce(mod, force=.42, portee=1.6, rayons=20):
    """Assombrit un peu les recoins (occlusion par sommet), pour un relief lisible sans textures."""
    if not mod.ao: return
    v, f, src, arbre = _arbre(mod); h = random.Random(5); dirs = []
    for i in range(rayons):
        a = math.pi * (3 - math.sqrt(5)) * i; q = math.sqrt((i + .5) / rayons); dirs.append((q * math.cos(a), q * math.sin(a), math.sqrt(1 - q * q)))
    cache = {}
    for p in mod.pieces:
        if not p.ao: continue
        for k, t in enumerate(p.f):
            cen = sum((p.v[i] for i in t), Vector((0, 0, 0))) / len(t); ligne = []
            doux = min(1, 1.5 / max(.1, math.sqrt(normale([p.v[i] for i in t]).length / 2)))   # un grand mur ne doit pas noircir en entier
            for j, i in enumerate(t):
                n = p.n[k][j]; o = p.v[i].lerp(cen, .04) + n * .015
                cle = (round(p.v[i].x, 3), round(p.v[i].y, 3), round(p.v[i].z, 3), round(n.x, 1), round(n.y, 1), round(n.z, 1), id(p))
                if cle not in cache:
                    a = n.orthogonal().normalized(); b = n.cross(a); s = 0; dedans = 0
                    for d in dirs:
                        w = a * d[0] + b * d[1] + n * d[2]
                        loc, nn, idx, dist = arbre.ray_cast(o, w, portee)
                        if loc is not None:
                            if nn.dot(w) > 0: dedans += 1
                            else: s += 1 - dist / portee
                        elif w.y < -.05 and o.y / -w.y < portee: s += .5 * (1 - o.y / -w.y / portee)
                    cache[cle] = 1 - force * mod.ao * min(1, s / rayons * 1.5) if dedans < rayons * .35 else None   # coin noyé dans un autre volume
                ligne.append(cache[cle])
            vus = [q for q in ligne if q is not None]; q0 = max(vus) if vus else .95; qs = [q0 if q is None else q for q in ligne]
            # l'ombre tire un peu vers le bleu-violet : plus doux qu'un gris
            p.c[k] = [(c[0] * q, c[1] * (q * .985 + .015), c[2] * (q * .93 + .07)) for c, q in ((c, 1 - (1 - q) * doux) for c, q in zip(p.c[k], qs))]


def controles(mod):
    """Cherche les faces retournées et les plans confondus de couleurs différentes. Renvoie la liste des soucis."""
    v, f, src, arbre = _arbre(mod); soucis = []
    lo = Vector([min(p[i] for p in v) for i in range(3)]); hi = Vector([max(p[i] for p in v) for i in range(3)])
    if lo.y < -.02: soucis.append(f"descend sous le sol ({lo.y:.2f})")
    if mod.triangles() > mod.max: soucis.append(f"{mod.triangles()} triangles > {mod.max}")
    h = random.Random(3); cen, R = (lo + hi) / 2, (hi - lo).length; mauvais = {}; tirs = 6000
    for _ in range(tirs):
        a, y = h.uniform(0, 2 * math.pi), h.uniform(.02, .9); q = math.sqrt(1 - y * y)
        o = cen + Vector((q * math.cos(a), y, q * math.sin(a))) * R
        t = f[h.randrange(len(f))]; but = (v[t[0]] + v[t[1]] + v[t[2]]) / 3; d = (but - o).normalized()
        loc, n, i, dist = arbre.ray_cast(o, d)
        if loc is not None and n.dot(d) > .05 and not src[i].nom.endswith("*"): mauvais[src[i].nom] = mauvais.get(src[i].nom, 0) + 1
    if sum(mauvais.values()) > tirs * .002: soucis.append(f"faces vues de dos : {mauvais}")
    plans = {}
    for i, t in enumerate(f):
        n = normale([v[k] for k in t]); aire = n.length / 2
        if aire < 2e-4 or max(v[k].y for k in t) < .012: continue
        n.normalize(); d = n.dot(v[t[0]])
        plans.setdefault((round(n.x, 2) + 0, round(n.y, 2) + 0, round(n.z, 2) + 0), []).append((d, i, n))
    coul = [pc.c[k][0] for pc in mod.pieces for k, t in enumerate(pc.f) for _ in range(len(t) - 2)]
    paires = {}
    for lst in plans.values():
        lst.sort(key=lambda q: q[0])
        for a in range(len(lst)):
            for b in range(a + 1, len(lst)):
                if lst[b][0] - lst[a][0] > .004: break
                i, j, n = lst[a][1], lst[b][1], lst[a][2]
                if src[i] is src[j] or max(abs(x - y) for x, y in zip(coul[i], coul[j])) < .04 and src[i].mat == src[j].mat: continue
                g = recouvre([v[k] for k in f[i]], [v[k] for k in f[j]], n)
                if g is None: continue
                loc, nn, q, dist = arbre.ray_cast(g + n * .012, n, 60)
                if loc is not None and nn.dot(n) > 0: continue
                cle = tuple(sorted((src[i].nom, src[j].nom))); paires[cle] = paires.get(cle, 0) + 1
                if paires[cle] == 1: paires[cle, "ou"] = tuple(round(x, 2) for x in g)
    if paires: soucis.append(f"plans confondus : {paires}")
    return soucis


def recouvre(a, b, n):
    """Centre du recouvrement de deux triangles d'un même plan, ou None s'il est négligeable."""
    t = n.orthogonal().normalized(); u = n.cross(t)
    A = [(p.dot(t), p.dot(u)) for p in a]; B = [(p.dot(t), p.dot(u)) for p in b]
    s = sum(B[i][0] * B[(i + 1) % 3][1] - B[(i + 1) % 3][0] * B[i][1] for i in range(3))
    if s < 0: B.reverse()
    r = A
    for i in range(3):
        p, q = B[i], B[(i + 1) % 3]; nx, ny = -(q[1] - p[1]), q[0] - p[0]; s = []
        for k in range(len(r)):
            c, d = r[k], r[(k + 1) % len(r)]
            dc, dd = (c[0] - p[0]) * nx + (c[1] - p[1]) * ny, (d[0] - p[0]) * nx + (d[1] - p[1]) * ny
            if dc >= 0: s.append(c)
            if dc * dd < 0: w = dc / (dc - dd); s.append((c[0] + (d[0] - c[0]) * w, c[1] + (d[1] - c[1]) * w))
        r = s
        if len(r) < 3: return None
    ar = abs(sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))) / 2
    if ar < 4e-4: return None
    gx, gy = sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)
    return t * gx + u * gy + n * a[0].dot(n)


def fabrique(mod):
    """Crée les objets Blender : un maillage racine, et un enfant par pivot."""
    mats = matieres(); racine = None
    for partie in [""] + list(mod.pivots):
        pcs = [p for p in mod.pieces if p.partie == partie]
        if not pcs and partie: continue
        o = mod.pivots.get(partie, Vector((0, 0, 0)))
        noms = [n for n in ("peinture", "lumiere") if any(p.mat == n for p in pcs)]
        v, f, cols, nors, mi = [], [], [], [], []
        for p in pcs:
            k = len(v); v += [(q.x - o.x, -(q.z - o.z), q.y - o.y) for q in p.v]
            for t, c, n in zip(p.f, p.c, p.n):
                f.append([k + i for i in t]); mi.append(noms.index(p.mat))
                for x in c: cols += [*x, 1]
                nors += [(q.x, -q.z, q.y) for q in n]
        me = bpy.data.meshes.new(partie or mod.id); me.from_pydata(v, [], f)
        for n in noms: me.materials.append(mats[n])
        me.polygons.foreach_set("material_index", mi)
        at = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER"); at.data.foreach_set("color_srgb", cols)
        me.update(); me.normals_split_custom_set(nors)
        ob = bpy.data.objects.new(partie or mod.id, me); bpy.context.collection.objects.link(ob)
        if partie: ob.parent = racine; ob.location = (o.x, -o.z, o.y)
        else: racine = ob
    return racine


def exporte(mod, chemin):
    """Écrit le .glb avec la même fonction que les monuments : un nœud « corps », puis un nœud par pivot."""
    noeuds = []
    for partie in [""] + list(mod.pivots):
        o = mod.pivots.get(partie, Vector((0, 0, 0))); geo = {}
        for p in mod.pieces:
            if p.partie != partie: continue
            deja, S, I = geo.setdefault(p.mat, ({}, [], []))
            for t, cs, ns in zip(p.f, p.c, p.n):
                if all(p.v[i].y < .012 for i in t) and ns[0].y < 0: continue        # posé au sol : jamais vu
                ind = []
                for i, c, n in zip(t, cs, ns):
                    q = p.v[i] - o; e = (round(q.x, 4), round(q.y, 4), round(q.z, 4), round(n.x * 127), round(n.y * 127), round(n.z * 127), *(min(65535, round(x * 65535)) for x in lineaire(c)))
                    if e not in deja: deja[e] = len(S); S.append(e)
                    ind.append(deja[e])
                for a, b, c in triangule([p.v[i] for i in t]): I += [ind[a], ind[b], ind[c]]
        if geo: noeuds.append((partie or "corps", tuple(o), geo))
    ecrire_glb(chemin, noeuds)


def triangule(pts):
    """Triangles d'une face (concave ou non), dans le même sens qu'elle."""
    if len(pts) == 3: return [(0, 1, 2)]
    n = normale(pts); ok = True
    for i in range(len(pts)):
        if (pts[(i + 1) % len(pts)] - pts[i]).cross(pts[(i + 2) % len(pts)] - pts[(i + 1) % len(pts)]).dot(n) < -1e-9: ok = False
    if ok: return [(0, i, i + 1) for i in range(1, len(pts) - 1)]
    r = []
    for t in tessellate_polygon([pts]):
        r.append(t if (pts[t[1]] - pts[t[0]]).cross(pts[t[2]] - pts[t[0]]).dot(n) > 0 else (t[0], t[2], t[1]))
    return r


def studio():
    sc = bpy.context.scene; sc.render.engine = "BLENDER_EEVEE"; sc.render.resolution_x = 720; sc.render.resolution_y = 640
    sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format = "PNG"
    try: sc.eevee.taa_render_samples = 24
    except AttributeError: pass
    w = bpy.data.worlds.new("ciel"); sc.world = w; w.use_nodes = True
    fond = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); fond.inputs[0].default_value = (.55, .74, .95, 1); fond.inputs[1].default_value = .75
    s = bpy.data.lights.new("soleil", "SUN"); s.energy = 3.0; s.color = (1, .95, .85); s.angle = .05
    so = bpy.data.objects.new("soleil", s); so.rotation_euler = (math.radians(48), 0, math.radians(38)); sc.collection.objects.link(so)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.lens = 60; cam.data.clip_end = 2000; sc.collection.objects.link(cam); sc.camera = cam
    m = bpy.data.materials.new("sol"); m.use_nodes = True
    next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (.62, .6, .5, 1)
    me = bpy.data.meshes.new("sol"); me.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new("sol", me))
    return cam


def rendu(cam, mod, dossier):
    v = [q for p in mod.pieces for q in p.v]
    lo = Vector([min(p[i] for p in v) for i in range(3)]); hi = Vector([max(p[i] for p in v) for i in range(3)]); c = (lo + hi) / 2
    c = Vector((c.x, -c.z, c.y))
    for k, (az, el) in enumerate(((28, 13), (-142, 32))):
        a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        inv = cam.rotation_euler.to_matrix().transposed(); dist = 0
        for q in v:
            p = inv @ (Vector((q.x, -q.z, q.y)) - c); dist = max(dist, p.z + max(abs(p.x) / .3 * 1.06, abs(p.y) / .266 * 1.06))
        cam.location = c + d * dist
        bpy.context.scene.render.filepath = os.path.join(dossier, f"{mod.id}_{k + 1}.png")
        bpy.ops.render.render(write_still=True)


def lance(modeles):
    """modeles : { id: fonction qui renvoie un Modele }. Met à jour liste.json pour ceux qui sont refaits."""
    arg = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    dossier = None
    if "--rendu" in arg:
        i = arg.index("--rendu"); dossier = arg[i + 1]; del arg[i:i + 2]; os.makedirs(dossier, exist_ok=True)
    export = "--sans-export" not in arg; ids = [a for a in arg if not a.startswith("--")] or list(modeles)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    cam = studio() if dossier else None
    os.makedirs(SORTIE, exist_ok=True); lignes = {}
    for id in ids:
        m = modeles[id]()
        for p in m.pieces:                       # rien ne dépasse sous le sol
            for q in p.v:
                if -.4 < q.y < 0: q.y = 0
        s = controles(m); ombre_douce(m)
        r = fabrique(m); v = [q for p in m.pieces for q in p.v]; t = m.triangles()
        dim = [round(max(p[i] for p in v) - min(p[i] for p in v), 2) for i in range(3)]
        poids = 0
        if export:
            chemin = os.path.join(SORTIE, id + ".glb"); exporte(m, chemin); poids = os.path.getsize(chemin) / 1024
            lignes[id] = {"id": id, "fichier": id + ".glb", "l": dim[0], "p": dim[2], "h": dim[1], "categorie": m.categorie, "triangles": t}
            if m.pivots: lignes[id]["noeuds"] = list(m.pivots)
        if dossier: rendu(cam, m, dossier)
        for o in [*r.children, r]: bpy.data.objects.remove(o)
        if "--detail" in arg:
            n = {}
            for p in m.pieces: n[p.nom] = n.get(p.nom, 0) + sum(len(q) - 2 for q in p.f)
            print("DETAIL", id, sorted(n.items(), key=lambda q: -q[1])[:12])
        print(f"DECOR {id:22} {t:5} tri {poids:6.0f} Ko  {dim[0]}x{dim[2]}x{dim[1]}", " ; ".join(s) or "ok", flush=True)
    if export:
        ch = os.path.join(SORTIE, "liste.json"); vieux = {}
        if os.path.exists(ch):
            with open(ch, encoding="utf-8") as g: vieux = {d["id"]: d for d in json.load(g)}
        vieux.update(lignes)
        l = sorted(vieux.values(), key=lambda d: (d["categorie"], d["id"]))
        with open(ch, "w", encoding="utf-8", newline="\n") as g:
            g.write("[\n" + ",\n".join("  " + json.dumps(d, ensure_ascii=False) for d in l) + "\n]\n")
