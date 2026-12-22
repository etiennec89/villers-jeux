"""Boîte à outils commune des décors 3D de Villers (Blender 5, sans dépendance).

    blender --background --python outils/ville/<script>.py -- [dossier des rendus de contrôle]

Tout s'écrit dans le REPÈRE DU JEU : x vers la droite, y en haut, façade vers +z, base à y = 0, unité = mètre.
La conversion vers Blender (z en haut) est faite à la fin, personne n'a à y penser.

    from commun_blender import *
    m = Modele("cabane", ombre=2.5)                  # ombre = portée (m) de l'ombre douce cuite dans les couleurs
    m.boite(0, 0, 0, 4, 2.5, 3, "enduit", biseau=.08)  # centre x, base y, centre z, largeur, hauteur, profondeur
    m.toit(0, 2.5, 0, 4.6, 1.8, 3.6, "tuile")
    m.fenetre(0, 1, 1.5, 1, 1.2, volets="bleu")      # posée sur un mur dont la face est en z = 1.5
    with m.a(5, 0, 0, ry=90): ...                    # repère local (déplacement, rotations en degrés, échelle)
    with m.objet("cloche", (0, 9, 0)): ...           # nœud séparé, animable, pivot au point donné
    m.finir(DOSSIER, budget=3000)                    # .glb + mesures + rendu de contrôle sous 2 angles

Couleurs par sommet : 2 matières au plus par modèle, « peinture » et « lumiere » (vitres et lampes, lum=True).
Les faces posées au sol (invisibles) sont retirées, et chaque volume fermé est remis à l'endroit tout seul.
"""
import bpy, json, math, os, random, struct, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tour_de_rendu  # noqa: F401,E402 (deux rendus à la fois au plus)
from contextlib import contextmanager
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon  # noqa: F401 (utile aux scripts)

RACINE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
PALETTE = {
    "pierre": "#e6d3b0", "pierre_claire": "#f1e4c8", "pierre_ombre": "#cdb68d", "ardoise": "#575d64", "ardoise_claire": "#6d757d",
    "tuile": "#b5533c", "tuile_claire": "#c9694e", "brique": "#a9482f", "brique_claire": "#bf5f42", "enduit": "#f3f1ec", "creme": "#f6e8c9",
    "colombage": "#5a3a28", "colombage_vert": "#5f9a8f", "colombage_bleu": "#4a7ba6", "bois": "#a9774a", "bois_clair": "#cfa06a", "bois_fonce": "#6e4a30",
    "vert_eau": "#8cc7b8", "bleu": "#3f7fb5", "bleu_pale": "#a9d3e8", "bleu_nuit": "#2b4364", "rouge": "#c8402f", "rose": "#f08bab", "rose_vif": "#e23f7a",
    "jaune": "#f6c445", "orange": "#ee8a3c", "violet": "#8a63b5", "blanc": "#fffdf7", "or": "#e8b84a", "metal": "#8d959c", "noir": "#2b2d33",
    "herbe": "#79b356", "feuille": "#4c9446", "feuille_claire": "#82bf57", "feuille_sombre": "#2f6e3b", "sable": "#ead9a8", "gris": "#b9b5ae", "pave": "#cfc7b8",
    "vitre": "#8fc3dc", "vitre_sombre": "#4d7391", "lampe": "#ffe3a0",
}


def couleur(c):
    """« pierre », « #rrggbb » ou (r, v, b) 0..1 en sRVB → (r, v, b) linéaire."""
    if isinstance(c, str):
        h = PALETTE.get(c, c).lstrip("#")
        c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def melange(a, b, t):
    """Mélange de deux couleurs, en sRVB (renvoie « #rrggbb »)."""
    f = lambda c: [int(PALETTE.get(c, c).lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join("%02x" % round(x + (y - x) * t) for x, y in zip(f(a), f(b)))


# ---------------------------------------------------------------- profils 2D (listes de (x, y), sens direct)
def rect(l, h, y0=0.0):
    return [(-l / 2, y0), (l / 2, y0), (l / 2, y0 + h), (-l / 2, y0 + h)]


def cercle(r, n=16, cx=0.0, cy=0.0, a0=0.0):
    return [(cx + r * math.cos(a0 + 2 * math.pi * i / n), cy + r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]


def ogive(l, h, n=5, pointe=1.0, y0=0.0):
    """Baie en arc brisé : largeur l, hauteur totale h ; pointe = hauteur de l'arc rapportée à la largeur."""
    b = min(h * .8, l * pointe); y1 = y0 + h - b; w = l / 2
    r = (w * w + b * b) / (2 * w); amax = math.asin(min(1, b / r))          # arcs centrés sur la ligne de naissance
    droite = [(w - r + r * math.cos(amax * i / n), y1 + r * math.sin(amax * i / n)) for i in range(n + 1)]
    droite[-1] = (0.0, y0 + h)
    return [(-w, y0), (w, y0)] + droite + [(-x, y) for x, y in droite[-2::-1]]


def cintre(l, h, n=8, y0=0.0, fleche=None):
    """Baie en plein cintre (ou arc surbaissé avec fleche < l/2)."""
    w = l / 2; f = w if fleche is None else fleche; y1 = y0 + h - f
    r = (w * w + f * f) / (2 * f); a = math.asin(min(1, w / r)); cy = y1 + f - r
    arc = [(r * math.sin(a - 2 * a * i / n), cy + r * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]
    return [(-w, y0), (w, y0)] + arc


def grossir(p, d):
    """Décale un profil de d vers l'extérieur (d < 0 : vers l'intérieur), à nombre de points constant. Points doubles admis."""
    n = len(p); s = 1 if sum(p[i][0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * p[i][1] for i in range(n)) > 0 else -1; out = []
    for i in range(n):
        a = b = p[i]; j = i
        while math.dist(a, p[i]) < 1e-6: j -= 1; a = p[j % n]
        j = i
        while math.dist(b, p[i]) < 1e-6: j += 1; b = p[j % n]
        u = Vector((p[i][0] - a[0], p[i][1] - a[1])).normalized(); v = Vector((b[0] - p[i][0], b[1] - p[i][1])).normalized()
        n1 = Vector((u.y, -u.x)) * s; n2 = Vector((v.y, -v.x)) * s; k = n1 + n2
        k = n1 if k.length < 1e-6 else k / max(.35, k.dot(k) / 2)
        out.append((p[i][0] + k.x * d, p[i][1] + k.y * d))
    return out


def decoupe(p, axe, seuil, garder):
    """Coupe un polygone convexe : garde le côté garder (+1 / -1) de la droite axe = seuil (axe 0 = x, 1 = y)."""
    out = []
    for i in range(len(p)):
        a, b = p[i - 1], p[i]; da, db = (a[axe] - seuil) * garder, (b[axe] - seuil) * garder
        if da * db < 0: t = da / (da - db); out.append(tuple(a[k] + (b[k] - a[k]) * t for k in (0, 1)))
        if db >= 0: out.append(b)
    return out


class Modele:
    def __init__(self, nom, ombre=3.0, force_ombre=.5, graine=1):
        self.nom, self.ombre, self.force = nom, ombre, force_ombre
        self.rnd = random.Random(graine); self.mats = [Matrix.Identity(4)]
        self.objets = {"corps": self._obj((0, 0, 0))}; self.ordre = ["corps"]; self.cur = "corps"

    @staticmethod
    def _obj(pivot):
        return {"pivot": Vector(pivot), "v": [], "f": [], "c": [], "lum": [], "lisse": []}

    # ---- repères
    @contextmanager
    def a(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
        s = (s, s, s) if isinstance(s, (int, float)) else s
        r = Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X") @ Matrix.Rotation(math.radians(rz), 4, "Z")
        self.mats.append(self.mats[-1] @ Matrix.Translation((x, y, z)) @ r @ Matrix.Diagonal((*s, 1)))
        try: yield self
        finally: self.mats.pop()

    @contextmanager
    def objet(self, nom, pivot):
        """Nœud séparé ; pivot dans le repère local courant. Les coordonnées restent celles du repère courant."""
        if nom not in self.objets: self.objets[nom] = self._obj(self.mats[-1] @ Vector(pivot)); self.ordre.append(nom)
        avant, self.cur = self.cur, nom
        try: yield self
        finally: self.cur = avant

    # ---- base
    def solide(self, v, f, coul, lum=False, lisse=False, retirer=(), var=0.0):
        """Ajoute un volume fermé (sommets, faces) ; retirer = numéros de faces cachées à ne pas garder."""
        o = self.objets[self.cur]; M = self.mats[-1]; P = [M @ Vector(p) for p in v]; c0 = sum(P, Vector()) / len(P); vol = 0
        for q in f:
            for i in range(1, len(q) - 1): vol += (P[q[0]] - c0).dot((P[q[i]] - c0).cross(P[q[i + 1]] - c0))
        k = len(o["v"]); o["v"] += P; g = 1 + self.rnd.uniform(-var, var)
        multi = isinstance(coul, list); base = None if multi else couleur(coul)
        for i, q in enumerate(f):
            if i in retirer: continue
            q = [a for j, a in enumerate(q) if a != q[j - 1] and (P[a] - P[q[j - 1]]).length_squared > 1e-7]      # points confondus (pôles)
            if len(q) < 3: continue
            o["f"].append([a + k for a in (q if vol >= 0 else q[::-1])])
            c = couleur(coul[i]) if multi else base
            o["c"].append(tuple(min(1, x * g) for x in c)); o["lum"].append(lum); o["lisse"].append(lisse)

    def plat(self, profil, z, coul, lum=False, lisse=False):
        """Une seule face verticale tournée vers +z (sens direct du profil)."""
        self.nappe([[(x, y, z) for x, y in profil]], coul, lum, lisse)

    def nappe(self, faces, coul, lum=False, lisse=False):
        """Faces isolées (listes de points 3D), visibles du côté d'où leur contour tourne en sens direct."""
        o = self.objets[self.cur]; M = self.mats[-1]; inv = M.to_3x3().determinant() < 0; c = couleur(coul)
        for q in faces:
            k = len(o["v"]); o["v"] += [M @ Vector(p) for p in q]; i = list(range(k, k + len(q)))
            o["f"].append(i[::-1] if inv else i); o["c"].append(c); o["lum"].append(lum); o["lisse"].append(lisse)

    def loft(self, anneaux, coul, bas=True, haut=True, **o):
        """Relie des anneaux de points 3D (même nombre de points) ; bas/haut = garder les bouchons."""
        n = len(anneaux[0]); v = [p for a in anneaux for p in a]; f = []
        for k in range(len(anneaux) - 1):
            for i in range(n): j = (i + 1) % n; f.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
        ret = set(o.pop("retirer", ()))
        f.append(list(range(n))[::-1]); f.append([(len(anneaux) - 1) * n + i for i in range(n)])
        if not bas: ret.add(len(f) - 2)
        if not haut: ret.add(len(f) - 1)
        self.solide(v, f, coul, retirer=ret, **o)

    # ---- volumes
    def boite(self, x, y, z, l, h, p, coul, biseau=0.0, bas=True, **o):
        if biseau <= 0:
            q = [(-l / 2, -p / 2), (l / 2, -p / 2), (l / 2, p / 2), (-l / 2, p / 2)]
            return self.loft([[(x + a, yy, z + b) for a, b in q] for yy in (y, y + h)], coul, bas=bas, **o)
        b = min(biseau, l * .45, p * .45, h * .8)
        def octo(d):
            L, P = l / 2 - d, p / 2 - d; k = b
            return [(-L + k, -P), (L - k, -P), (L, -P + k), (L, P - k), (L - k, P), (-L + k, P), (-L, P - k), (-L, -P + k)]
        k = b * .55
        an = [(0, y), (0, y + h - b), (b, y + h)]
        def anneau(d, yy):
            L, P = l / 2 - d, p / 2 - d; e = k
            return [(x + a, yy, z + c) for a, c in [(-L + e, -P), (L - e, -P), (L, -P + e), (L, P - e), (L - e, P), (-L + e, P), (-L, P - e), (-L, -P + e)]]
        self.loft([anneau(d, yy) for d, yy in an], coul, bas=bas, **o)

    def prisme(self, poly, y0, y1, coul, haut_poly=None, **o):
        """Polygone au sol [(x, z)] monté de y0 à y1 ; haut_poly = polygone du haut (toit, fruit)."""
        self.loft([[(x, y0, z) for x, z in poly], [(x, y1, z) for x, z in (haut_poly or poly)]], coul, **o)

    def extrusion(self, profil, z0, z1, coul, dos=True, biseau=0.0, **o):
        """Profil vertical [(x, y)] épaissi de z0 (dos) à z1 (face). dos=False : face arrière cachée, retirée."""
        an = [[(x, y, z0) for x, y in profil]]
        if biseau: an += [[(x, y, z1 - biseau) for x, y in profil], [(x, y, z1) for x, y in grossir(profil, -biseau)]]
        else: an += [[(x, y, z1) for x, y in profil]]
        self.loft(an, coul, bas=dos, **o)

    def cadre(self, dehors, dedans, z0, z1, coul, dos=False, ouvert=False, bas=None, **o):
        """Encadrement entre deux profils de même nombre de points. ouvert=True : pas de traverse basse (porte) ; bas = hauteur plancher."""
        if bas is not None: dehors, dedans = ([(x, max(y, bas)) for x, y in p] for p in (dehors, dedans))
        n = len(dehors); v = [(x, y, z) for z in (z0, z1) for p in (dehors, dedans) for x, y in p]; f = []; ret = []
        for i in range(n):
            j = (i + 1) % n; D0, d0, D1, d1 = i, n + i, 2 * n + i, 3 * n + i; E0, e0, E1, e1 = j, n + j, 2 * n + j, 3 * n + j
            q = [[D1, E1, e1, d1], [D0, d0, e0, E0], [D0, E0, E1, D1], [d0, d1, e1, e0]]
            if not dos: ret.append(len(f) + 1)
            if ouvert and i == 0: ret += [len(f) + k for k in range(4)]
            f += q
        self.solide(v, f, coul, retirer=ret, **o)

    def revolution(self, profil, coul, n=12, x=0, y=0, z=0, lisse=True, a0=0.0, bas=True, haut=True, **o):
        """Profil [(rayon, hauteur)] tourné autour de l'axe vertical."""
        an = [[(x + max(r, 1e-4) * math.cos(a0 + 2 * math.pi * i / n), y + h, z + max(r, 1e-4) * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)] for r, h in profil]
        if isinstance(coul, list): coul = [c for c in coul for _ in range(n)] + [coul[0], coul[-1]]
        self.loft(an, coul, lisse=lisse, bas=bas and profil[0][0] > .001, haut=haut and profil[-1][0] > .001, **o)

    def cylindre(self, x, y, z, r, h, coul, n=12, r2=None, **o):
        self.revolution([(r, 0), (r if r2 is None else r2, h)], coul, n, x, y, z, **o)

    def cone(self, x, y, z, r, h, coul, n=12, **o):
        self.revolution([(r, 0), (0, h)], coul, n, x, y, z, **o)

    def boule(self, x, y, z, r, coul, n=10, m=6, sy=1.0, bosse=0.0, **o):
        """Sphère (ou galet : sy) ; bosse > 0 : surface irrégulière, pour les buissons."""
        an = []
        for k in range(m + 1):
            t = math.pi * k / m; an.append([])
            for i in range(n):
                a = 2 * math.pi * (i + .5 * (k % 2)) / n; g = r * (1 + (self.rnd.uniform(-bosse, bosse) if 0 < k < m else 0)); s = max(math.sin(t), 1e-4)
                an[-1].append((x + g * s * math.cos(a), y - g * math.cos(t) * sy, z + g * s * math.sin(a)))
        self.loft(an, coul, bas=False, haut=False, lisse=o.pop("lisse", True), **o)

    def dome(self, x, y, z, r, coul, n=5, sy=.85):
        """Demi-boule à facettes, sans dessous : fleur ou touffe posée au sol (13 triangles)."""
        self.revolution([(r * .98, 0), (r * .55, r * .82 * sy)], coul, n, x, y, z, lisse=False, bas=False, a0=self.rnd.uniform(0, 6))

    def tube(self, pts, r, coul, n=6, ferme=False, lisse=True, **o):
        """Tube le long de points 3D ; r = rayon ou liste de rayons."""
        P = [Vector(p) for p in pts]; an = []; N = None; rs = r if isinstance(r, (list, tuple)) else [r] * len(P)
        for i, p in enumerate(P):
            if ferme: t = (P[(i + 1) % len(P)] - P[i - 1]).normalized()
            else: t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if N is None: N = t.orthogonal().normalized()
            N = (N - t * N.dot(t)).normalized(); B = t.cross(N)
            an.append([tuple(p + (N * math.cos(2 * math.pi * k / n) + B * math.sin(2 * math.pi * k / n)) * rs[i]) for k in range(n)])
        if ferme: an.append(an[0])
        self.loft(an, coul, bas=not ferme, haut=not ferme, lisse=lisse, **o)

    def barre(self, a, b, l, e, coul, **o):
        """Poutre carrée entre deux points (l = largeur, e = épaisseur vers la face)."""
        a, b = Vector(a), Vector(b); t = (b - a).normalized(); ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))
        s = t.cross(ref).normalized() * l / 2; d = s.cross(t).normalized() * e / 2
        self.loft([[tuple(p - s - d), tuple(p + s - d), tuple(p + s + d), tuple(p - s + d)] for p in (a, b)], coul, **o)

    # ---- toits
    def toit(self, x, y, z, l, h, p, coul, faitage="x", rive=.18, croupe=0.0, sous=None, tete=None, **o):
        """Toit à 2 pans (croupe=0) ou à croupes : emprise l × p (débords compris), hauteur h, planche de rive en dessous."""
        L, P = (l, p) if faitage == "x" else (p, l)
        with self.a(x, y, z, ry=0 if faitage == "x" else 90):
            base = [(-L / 2, -P / 2), (L / 2, -P / 2), (L / 2, P / 2), (-L / 2, P / 2)]; e = L / 2 - croupe
            v = [(a, 0, b) for a, b in base] + [(a, rive, b) for a, b in base] + [(-e, h, 0), (e, h, 0)]
            f = [[0, 1, 2, 3], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 9, 8], [6, 7, 8, 9], [5, 6, 9], [7, 4, 8]]
            c = melange(coul, "#000000", .14) if isinstance(coul, str) else coul; s = sous or c
            self.solide(v, f, [s, c, c, c, c, coul, coul, coul if croupe else (tete or coul), coul if croupe else (tete or coul)], **o)
            if tete is None or croupe or True: self.boite(0, h - .07, 0, 2 * e + .06, .2, .3, c, bas=False)

    def rangs(self, x, y, z, l, h, p, coul, n=5, faitage="x", ep=.06, croupe=0.0, rive=.18):
        """Lignes de tuiles ou d'ardoises posées sur les 2 grands pans d'un toit() de mêmes dimensions (et même rive)."""
        L, P = (l, p) if faitage == "x" else (p, l)
        with self.a(x, y, z, ry=0 if faitage == "x" else 90):
            for s in (-1, 1):
                for k in range(1, n):
                    t = k / n; yy = rive + (h - rive) * t; zz = s * P / 2 * (1 - t); w = L / 2 - croupe * t; dz = P / 2 / n * .28; dy = (h - rive) / n * .28
                    nrm = Vector((0, P / 2, s * (h - rive))).normalized() * ep
                    A = Vector((0, yy, zz)); B = Vector((0, yy + dy, zz - s * dz))
                    self.loft([[(X, A.y, A.z), (X, (A + nrm).y, (A + nrm).z), (X, B.y, B.z)] for X in (-w, w)], coul)

    # ---- façades (posées sur un mur dont la face est en z)
    def fenetre(self, x, y, z, l, h, cadre="blanc", vitre="vitre", forme="rect", volets=None, croix=(1, 1), appui="pierre_claire", ep=.12, c=.12, linteau=None):
        prof = {"rect": rect, "ogive": ogive, "cintre": cintre, "surbaisse": lambda a, b: cintre(a, b, 6, fleche=a * .18)}[forme]
        with self.a(x, y, z):
            d = prof(l, h); self.extrusion(d, -.02, .05, vitre, dos=False, lum=True)
            self.cadre(grossir(d, c), d, 0, ep, cadre)
            for i in range(croix[0]): self.boite(-l / 2 + l * (i + 1) / (croix[0] + 1), 0, .06, .06, h * (.97 if forme == "rect" else .9), .06, cadre, bas=False)
            for i in range(croix[1]): self.boite(0, h * (i + 1) / (croix[1] + 1) * (1 if forme == "rect" else .9) - .03, .055, l, .06, .06, cadre)
            if appui: self.boite(0, -c - .1, ep * .8, l + 2 * c + .24, .14, ep * 1.6 + .1, appui, biseau=.03)
            if linteau: self.boite(0, h + c, ep * .5, l + 2 * c + .3, .24, ep + .06, linteau, biseau=.03)
            if volets:
                for s in (-1, 1):
                    vl = l / 2 * .92; xx = s * (l / 2 + c + vl / 2 + .04); self.boite(xx, -.02, .05, vl, h + .04, .1, volets, biseau=.03)
                    for k in (.25, .7): self.boite(xx, h * k, .11, vl * .8, .09, .04, melange(volets, "#000000", .18))

    def porte(self, x, y, z, l, h, coul="bleu", cadre="blanc", forme="rect", imposte=0.0, bouton="or", ep=.14, c=.16, double=False):
        prof = {"rect": rect, "ogive": ogive, "cintre": cintre}[forme]
        with self.a(x, y, z):
            d = prof(l, h); self.extrusion(d, -.02, .05, coul, dos=False); self.cadre(grossir(d, c), d, 0, ep, cadre, ouvert=True, bas=0)
            if imposte:
                self.boite(0, h - imposte - .1, .08, l, .1, .1, cadre)
                self.boite(0, h - imposte + .06, .06, l * .86, imposte - .14, .04, "lampe", lum=True)
            f = h - imposte - .1; fonce = melange(coul, "#000000", .2)
            for s in ((-1, 1) if double else (0,)):
                w = l / 2 if double else l
                for y0, hh in ((.18, f * .32), (f * .32 + .32, f * (.5 if forme == "rect" else .3))): self.boite(s * l / 4, y0, .06, w * .68, hh, .05, fonce, biseau=.015)
                self.boule(s * .12 + (0 if double else l * .36), f * .46, .13, .06, bouton, 6, 4)
            if double: self.boite(0, 0, .06, .05, f, .06, fonce)

    def colombage(self, x, y, z, l, h, coul="colombage", travees=3, croix=(0,), ep=.09, larg=.17, milieu=True):
        """Pans de bois sur un rectangle de façade (coin bas = y, centre = x) ; croix = travées à croix de Saint-André."""
        with self.a(x, y, z + ep / 2 - .01):
            for yy in (0, h - larg) + ((h * .5 - larg / 2,) if milieu else ()): self.boite(0, yy, 0, l, larg, ep, coul)
            w = l / travees
            for i in range(travees + 1): self.boite(max(-l / 2 + larg / 2, min(l / 2 - larg / 2, -l / 2 + w * i)), 0, .012, larg, h, ep, coul)
            for i in range(travees):
                if i in croix or i - travees in croix:
                    a, b = -l / 2 + w * i + larg / 2, -l / 2 + w * (i + 1) - larg / 2
                    self.barre((a, larg, -.012), (b, h - larg, -.012), larg * .85, ep, coul); self.barre((b, larg, -.022), (a, h - larg, -.022), larg * .85, ep, coul)

    def texte(self, t, x, y, z, taille, coul, ep=.08, lum=False, resolution=2, espace=1.05):
        """Lettres en relief, centrées, face vers +z (police intégrée de Blender, libre)."""
        c = bpy.data.curves.new("txt", "FONT"); c.body = t; c.size = taille; c.align_x = "CENTER"; c.extrude = ep / 2; c.resolution_u = resolution; c.space_character = espace
        o = bpy.data.objects.new("txt", c); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get()
        e = o.evaluated_get(dg); me = e.to_mesh(); v = [(p.co.x + x, p.co.y + y, p.co.z + z + ep / 2) for p in me.vertices]
        f = [list(q.vertices) for q in me.polygons]; ret = [i for i, q in enumerate(me.polygons) if q.normal.z < -.9]
        e.to_mesh_clear(); bpy.data.objects.remove(o); self.solide(v, f, coul, lum=lum, retirer=ret)

    def fleurs(self, pts, r=.12, coul=("rose_vif", "rose", "blanc", "jaune", "rouge"), n=5):
        for p in pts: self.boule(p[0], p[1], p[2], r * self.rnd.uniform(.8, 1.25), self.rnd.choice(coul), n, 3, lisse=False)

    # ---- petits ornements normands
    def chaine(self, x, z, y0, y1, coul="pierre_claire", c=.5, ep=.07, pas=.42):
        """Chaîne d'angle : pierres alternées autour d'un coin de mur (x, z)."""
        n = max(1, int((y1 - y0) / pas))
        for i in range(n):
            a, b = (c, c * .62) if i % 2 else (c * .62, c); h = (y1 - y0) / n; self.boite(x - math.copysign(a / 2 - ep, x), y0 + i * h + .02, z - math.copysign(b / 2 - ep, z), a, h - .04, b, coul)

    def lambrequin(self, x, y, z, l, coul="blanc", pas=.36, h=.34, ep=.06, pente=0.0, demi=None):
        """Dentelle de bois sous une rive ; pente ≠ 0 : le long d'un rampant (hauteur gagnée jusqu'au bout l)."""
        n = max(1, round(l / pas)); p = l / n; self.barre((x - l / 2, y, z), (x + l / 2, y + pente, z), .14, ep * 1.5, coul)
        for i in range(n): c = x - l / 2 + p * (i + .5); yy = y + pente * (i + .5) / n; self.extrusion([(c - p * .42, yy), (c - p * .3, yy - h * .6), (c, yy - h), (c + p * .3, yy - h * .6), (c + p * .42, yy)], z - ep / 2, z + ep / 2, coul)

    def store(self, x, y, z, l, coul="bleu", coul2="blanc", av=1.0, chute=.55, n=6):
        """Store rayé accroché au mur (z = face du mur), avec festons."""
        for i in range(n):
            a, b = x - l / 2 + l * i / n, x - l / 2 + l * (i + 1) / n; c = coul if i % 2 == 0 else coul2; e = .05
            self.loft([[(X, y, z), (X, y - e, z), (X, y - chute - e, z + av), (X, y - chute, z + av)] for X in (a, b)], c)
            self.extrusion([(a, y - chute), (a, y - chute - .16), ((a + b) / 2, y - chute - .28), (b, y - chute - .16), (b, y - chute)], z + av - .02, z + av + .03, c)

    def gardecorps(self, x0, z0, x1, z1, y, h=.9, coul="blanc", pas=.3, plein=.07, main=.12):
        L = math.hypot(x1 - x0, z1 - z0); n = max(1, round(L / pas))
        with self.a((x0 + x1) / 2, y, (z0 + z1) / 2, ry=math.degrees(math.atan2(-(z1 - z0), x1 - x0))):
            self.boite(0, h - main, 0, L + main, main, main * 1.3, coul); self.boite(0, .08, 0, L, .07, main * .8, coul)
            for i in range(n + 1): g = plein * (1.8 if i in (0, n) else 1); self.boite(-L / 2 + L * i / n, 0, 0, g, h - main * .5, g, coul, bas=False)

    def buisson(self, x, z, r=.6, coul="feuille", fleurs=None, y=0.0, n=9):
        y += r * .86; self.boule(x, y, z, r, coul, 9, 6, sy=.86, bosse=.06)
        for i in range(n if fleurs else 0):
            a = self.rnd.uniform(0, 6.283); e = self.rnd.uniform(.15, 1.25); q = r * .97; self.boule(x + q * math.cos(a) * math.cos(e), y + q * math.sin(e) * .86, z + q * math.sin(a) * math.cos(e), r * .24, fleurs if isinstance(fleurs, str) else self.rnd.choice(fleurs), 5, 3)

    def drapeau(self, x, y, z, h=2.2, coul=("#2f5fae", "blanc", "#d8413a"), l=1.3, ht=.8, onde=.12, ry=0, mat="blanc"):
        with self.a(x, y, z, ry=ry):
            self.cylindre(0, 0, 0, .045, h, mat, 6); self.boule(0, h + .05, 0, .09, "or", 6, 4); n = len(coul)
            for i in range(n):
                a, b = i / n, (i + 1) / n; za, zb = (onde * math.sin(t * 5.2) for t in (a, b)); d = .04 * (i + 1); q = lambda t, zz, e, dy: [(.04 + l * t, h - .1 - ht - dy, zz - e), (.04 + l * t, h - .1 - dy, zz - e), (.04 + l * t, h - .1 - dy, zz + e), (.04 + l * t, h - .1 - ht - dy, zz + e)]
                self.loft([q(a, za, .02, .04 * i), q(b, zb, .02, d)], coul[i])

    def marches(self, x, z, l, n=3, h=.17, pr=.36, coul="pave", cote=.25):
        """Perron : z = face du mur ; monte à n × h."""
        for i in range(n): self.boite(x, 0, z + (n - i) * pr / 2, l + 2 * cote * (n - 1 - i), h * (i + 1), (n - i) * pr, coul, biseau=.03)

    # ---------------------------------------------------------------- fabrication
    def _maillage(self, nom):
        """Maillage Blender (repère Blender) + triangles (sommet, normale, couleur, lum) dans le repère du jeu."""
        o = self.objets[nom]; f, c, lum, li = [], [], [], []
        for q, cc, lu, l in zip(o["f"], o["c"], o["lum"], o["lisse"]):      # faces posées au sol : jamais vues
            if all(o["v"][i].y < .012 for i in q): continue
            f.append(q); c.append(cc); lum.append(lu); li.append(l)
        me = bpy.data.meshes.new(nom); me.from_pydata([(p.x, -p.z, p.y) for p in o["v"]], [], f); me.update()
        me.polygons.foreach_set("use_smooth", li); me.set_sharp_from_angle(angle=math.radians(62)); me.update()
        return me, c, lum

    def _ombres(self, lots):
        """Ombre douce cuite dans la couleur : rayons lancés autour de chaque coin de face."""
        if self.force <= 0: return {}
        V, F = [], []
        for _, me, _, _ in lots:
            k = len(V); V += [v.co.copy() for v in me.vertices]; F += [[i + k for i in p.vertices] for p in me.polygons]
        k = len(V); g = 400; V += [Vector((-g, -g, 0)), Vector((g, -g, 0)), Vector((g, g, 0)), Vector((-g, g, 0))]; F.append([k, k + 1, k + 2, k + 3])
        bvh = BVHTree.FromPolygons(V, F); N = 18; dirs = []
        for i in range(N): u = (i + .5) / N; a = i * 2.39996; r = math.sqrt(u); dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
        res = {}
        for nom, me, _, _ in lots:
            cn = me.corner_normals; out = [1.0] * len(me.loops); cache = {}
            for p in me.polygons:
                ce = p.center
                for li in p.loop_indices:
                    n = cn[li].vector; co = me.vertices[me.loops[li].vertex_index].co; cle = (round(co.x, 2), round(co.y, 2), round(co.z, 2), round(n.x, 1), round(n.y, 1), round(n.z, 1))
                    if cle not in cache:
                        d = ce - co; q = co + d * min(.25, .3 / max(d.length, .01)) + p.normal * .02; t = n.orthogonal().normalized(); b = n.cross(t); s = dedans = 0
                        for x, y, z in dirs:
                            r = t * x + b * y + n * z; _, nh, _, h = bvh.ray_cast(q, r, self.ombre)
                            if h is not None: s += 1 - h / self.ombre * .8; dedans += nh.dot(r) > 0
                        cache[cle] = None if dedans > N * .3 else 1 - self.force * min(1, s / N) ** 1.1      # coin noyé dans un autre volume : ignoré
                    out[li] = cache[cle]
                vus = [out[li] for li in p.loop_indices if out[li] is not None]; moy = max(vus) if vus else 1 - self.force * .3
                for li in p.loop_indices:
                    if out[li] is None: out[li] = moy
            res[nom] = out
        return res

    def finir(self, dossier, budget=12000, rendu=True, vues=((28, 14), (-150, 26)), categorie="monument", fichier=None, centrer=False):
        """Fabrique le .glb, met à jour liste.json et rend les vues (azimut, hauteur en degrés[, zoom[, cible]]). centrer : origine au milieu de l'emprise."""
        t0 = time.time()
        if centrer:
            pts = [o["v"][i] for o in self.objets.values() for q in o["f"] for i in q]; d = Vector([-(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 if i != 1 else 0 for i in range(3)])
            for o in self.objets.values(): o["v"] = [p + d for p in o["v"]]; o["pivot"] = o["pivot"] + d if o is not self.objets["corps"] else o["pivot"]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        lots = [(n, *self._maillage(n)) for n in self.ordre if self.objets[n]["f"]]; omb = self._ombres(lots); noeuds = []; tri = 0; mn = [1e9] * 3; mx = [-1e9] * 3
        for nom, me, coul, lum in lots:
            me.calc_loop_triangles(); cn = me.corner_normals; pv = self.objets[nom]["pivot"]; geo = {}; O = omb.get(nom)
            at = me.color_attributes.new("Couleur", "FLOAT_COLOR", "CORNER"); mi = me.attributes.new("lum", "FLOAT", "FACE")
            for p in me.polygons:
                mi.data[p.index].value = 1.0 if lum[p.index] else 0.0
                for li in p.loop_indices:
                    k = O[li] if O and not lum[p.index] else 1; c = coul[p.index]; at.data[li].color = (c[0] * k ** .92, c[1] * k, c[2] * k ** 1.04, 1)
            for t in me.loop_triangles:
                g = geo.setdefault("lumiere" if lum[t.polygon_index] else "peinture", ({}, [], [])); tri += 1
                for li, vi in zip(t.loops, t.vertices):
                    p = me.vertices[vi].co; n = cn[li].vector; P = (p.x, p.z, -p.y); c = at.data[li].color
                    for i in range(3): mn[i] = min(mn[i], P[i]); mx[i] = max(mx[i], P[i])
                    e = (round(P[0] - pv.x, 4), round(P[1] - pv.y, 4), round(P[2] - pv.z, 4), round(n.x * 127), round(n.z * 127), round(-n.y * 127), *(min(65535, round(x * 65535)) for x in c[:3]))
                    if e not in g[0]: g[0][e] = len(g[1]); g[1].append(e)
                    g[2].append(g[0][e])
            noeuds.append((nom, tuple(pv), geo))
        os.makedirs(dossier, exist_ok=True); f = os.path.join(dossier, (fichier or self.nom) + ".glb"); ecrire_glb(f, noeuds)
        infos = {"id": self.nom, "fichier": os.path.basename(f), "l": round(mx[0] - mn[0], 2), "p": round(mx[2] - mn[2], 2), "h": round(mx[1], 2), "categorie": categorie, "triangles": tri, "noeuds": [n[0] for n in noeuds if n[0] != "corps"]}
        liste = os.path.join(dossier, "liste.json"); verrou = liste + ".verrou"; L = []
        for _ in range(100):                                                # deux scripts peuvent tourner en même temps
            try: os.mkdir(verrou); break
            except OSError: time.sleep(.05)
        if os.path.exists(liste):
            with open(liste, encoding="utf-8") as h: L = [e for e in json.load(h) if e["id"] != self.nom]
        with open(liste, "w", encoding="utf-8", newline="\n") as h: json.dump(sorted(L + [infos], key=lambda e: e["id"]), h, ensure_ascii=False, indent=1)
        try: os.rmdir(verrou)
        except OSError: pass
        print(f"MODELE {self.nom} : {tri} triangles (budget {budget}), {infos['l']} x {infos['p']} x {infos['h']} m, {os.path.getsize(f) // 1024} Ko, {time.time() - t0:.1f} s" + ("  *** TROP LOURD ***" if tri > budget else "") + (f"  *** sous le sol : {mn[1]:.2f} ***" if mn[1] < -.02 else ""), flush=True)
        if rendu and not os.environ.get("SANS_RENDU"): self._rendu(lots, mn, mx, vues)
        return infos

    def _rendu(self, lots, mn, mx, vues, larg=1000, haut=900):
        sc = bpy.context.scene; W = bpy.data.worlds.new("W"); sc.world = W; W.use_nodes = True
        bg = next(n for n in W.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (.42, .62, .85, 1); bg.inputs[1].default_value = .75
        mats = []
        for lu in (0, 1):
            m = bpy.data.materials.new("lumiere" if lu else "peinture"); m.use_nodes = True; m.use_backface_culling = True; b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            a = m.node_tree.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Couleur"; m.node_tree.links.new(a.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .25 if lu else .8; mats.append(m)
        for nom, me, _, lum in lots:
            for m in mats: me.materials.append(m)
            me.polygons.foreach_set("material_index", [int(x) for x in lum]); sc.collection.objects.link(bpy.data.objects.new(nom, me))
        c = Vector(((mn[0] + mx[0]) / 2, -(mn[2] + mx[2]) / 2, mx[1] / 2)); R = max(mx[i] - mn[i] for i in range(3))
        sol = bpy.data.meshes.new("sol"); g = R * 40; sol.from_pydata([(-g, -g, -.005), (g, -g, -.005), (g, g, -.005), (-g, g, -.005)], [], [[0, 1, 2, 3]]); ms = bpy.data.materials.new("sol"); ms.use_nodes = True
        next(n for n in ms.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (.30, .42, .20, 1); sol.materials.append(ms); sc.collection.objects.link(bpy.data.objects.new("sol", sol))
        S = bpy.data.lights.new("soleil", "SUN"); S.energy = 3.4; S.angle = .03; S.color = (1, .94, .82); so = bpy.data.objects.new("soleil", S); so.rotation_euler = (math.radians(48), 0, math.radians(38)); sc.collection.objects.link(so)
        cam = bpy.data.cameras.new("cam"); cam.lens = 50; cam.clip_end = 2000; co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
        for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
            try: sc.render.engine = eng; break
            except TypeError: pass
        sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = "Standard"; sc.render.resolution_x, sc.render.resolution_y = larg, haut; d = rendus()
        coins = [Vector((x, -z, y)) for x in (mn[0], mx[0]) for y in (0, mx[1]) for z in (mn[2], mx[2])]
        for i, vue in enumerate(vues):
            az, el = math.radians(vue[0]), math.radians(vue[1]); dr = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
            q = dr.to_track_quat("Z", "Y"); co.rotation_mode = "QUATERNION"; co.rotation_quaternion = q; X, Y = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0)); tx = 18 / 50; ty = tx * haut / larg
            cible = c if len(vue) < 4 else Vector((vue[3][0], -vue[3][2], vue[3][1]))
            dist = max(max(abs((p - c).dot(X)) / tx, abs((p - c).dot(Y)) / ty) + (p - c).dot(dr) for p in coins) * 1.04 * (vue[2] if len(vue) > 2 else 1)
            co.location = cible + dr * dist; so.rotation_euler[2] = az + math.radians(38 if i % 2 == 0 else -35)
            sc.render.filepath = os.path.join(d, f"{self.nom}_{i + 1}.png"); bpy.ops.render.render(write_still=True)


def rendus():
    """Dossier des rendus de contrôle : argument après « -- », sinon dossier temporaire (jamais dans le dépôt)."""
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; a = [x for x in a if not x.startswith("seul=")]
    d = a[0] if a else os.path.join(tempfile.gettempdir(), "villers-rendus"); os.makedirs(d, exist_ok=True); return d


def demande(nom):
    """« -- dossier seul=mairie,gare » : ne refaire que certains modèles d'un script."""
    s = next((x[5:].split(",") for x in sys.argv if x.startswith("seul=")), None); return s is None or nom in s


def ecrire_glb(fichier, noeuds):
    """glTF binaire compact : positions flottantes, normales sur 8 bits, couleurs linéaires sur 16 bits (KHR_mesh_quantization)."""
    bin_, vues, acc, meshes, nds = bytearray(), [], [], [], []
    def bloc(d, cible, **a):
        while len(bin_) % 4: bin_.append(0)
        vues.append({"buffer": 0, "byteOffset": len(bin_), "byteLength": len(d), "target": cible, **({"byteStride": a.pop("pas")} if "pas" in a else {})}); bin_.extend(d); acc.append({"bufferView": len(vues) - 1, **a}); return len(acc) - 1
    noms = ["peinture", "lumiere"]
    for nom, pivot, geo in noeuds:
        prims = []
        for mat in noms:
            if mat not in geo: continue
            _, S, I = geo[mat]; n = len(S)
            pos = bloc(b"".join(struct.pack("<3f", *s[:3]) for s in S), 34962, componentType=5126, count=n, type="VEC3", min=[min(s[i] for s in S) for i in range(3)], max=[max(s[i] for s in S) for i in range(3)])
            nor = bloc(b"".join(struct.pack("<4b", *s[3:6], 0) for s in S), 34962, componentType=5120, normalized=True, count=n, type="VEC3", pas=4)
            col = bloc(b"".join(struct.pack("<4H", *s[6:9], 65535) for s in S), 34962, componentType=5123, normalized=True, count=n, type="VEC4")
            ind = bloc(struct.pack(f"<{len(I)}{'H' if n < 65535 else 'I'}", *I), 34963, componentType=5123 if n < 65535 else 5125, count=len(I), type="SCALAR")
            prims.append({"attributes": {"POSITION": pos, "NORMAL": nor, "COLOR_0": col}, "indices": ind, "material": noms.index(mat)})
        meshes.append({"name": nom, "primitives": prims}); nds.append({"name": nom, "mesh": len(meshes) - 1, **({"translation": [round(x, 4) for x in pivot]} if any(pivot) else {})})
    js = {"asset": {"version": "2.0", "generator": "villers-jeux outils/ville"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nds)))}],
          "nodes": nds, "meshes": meshes, "materials": [{"name": "peinture", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .82}}, {"name": "lumiere", "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .28}}],
          "accessors": acc, "bufferViews": vues, "buffers": [{"byteLength": len(bin_) + (-len(bin_)) % 4}]}
    j = json.dumps(js, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); b = bytes(bin_) + b"\0" * (-len(bin_) % 4)
    with open(fichier, "wb") as f: f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(b)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(b), b"BIN\0") + b)
