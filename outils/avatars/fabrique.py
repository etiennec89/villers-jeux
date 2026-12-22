"""Outils de modelage des avatars de Villers : formes simples, mèches, calottes, plaques posées sur le corps, export .glb.

Repère du jeu : le personnage regarde vers +x, y en haut, sa droite vers +z. Unité = celle de kart/pilots.js.
Une pièce = des faces rangées par RÔLE (« peau », « cheveux », « haut »…). La couleur n'est pas dans le fichier : avatar.js
la donne d'après la fiche ; le fichier ne garde qu'une valeur d'ombre douce par sommet (0 à 1).
"""
import bpy, json, math, os, random, struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PAS = 16000.0                       # positions en entiers de 16 bits : 1/16000 d'unité
rad = math.radians


def melange(a, b, t): return a + (b - a) * t
def doux(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def courbe(pts, x):
    """Interpolation douce d'une liste [(x, y…)] triée."""
    if x <= pts[0][0]: return pts[0][1:] if len(pts[0]) > 2 else pts[0][1]
    for a, b in zip(pts, pts[1:]):
        if x <= b[0]:
            t = doux((x - a[0]) / (b[0] - a[0])) if len(a) == 2 else (x - a[0]) / (b[0] - a[0])
            r = tuple(melange(p, q, t) for p, q in zip(a[1:], b[1:])); return r if len(r) > 1 else r[0]
    return pts[-1][1:] if len(pts[-1]) > 2 else pts[-1][1]


def spline(pts, n):
    """Catmull-Rom : n + 1 points régulièrement répartis."""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; k = len(P) - 3; out = []
    for i in range(n + 1):
        u = i / n * k; j = min(int(u), k - 1); t = u - j; a, b, c, d = P[j:j + 4]
        out.append(((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) * .5)
    return out


class Piece:
    def __init__(self, nom, angle=50):
        self.nom, self.angle = nom, angle; self.v, self.f, self.r, self.t = [], [], [], []

    def faces(self, V, F, role, teinte=1.0, sens=None):
        """Ajoute un maillage ; sens = point intérieur : les faces lui tournent le dos (sinon volume signé)."""
        V = [Vector(p) for p in V]; k = len(self.v); vol = 0
        c = sens if sens is not None else sum(V, Vector()) / len(V)
        for q in F:
            for i in range(1, len(q) - 1): vol += (V[q[0]] - c).dot((V[q[i]] - c).cross(V[q[i + 1]] - c))
        self.v += V
        for q in F:
            q = [a for j, a in enumerate(q) if (V[a] - V[q[j - 1]]).length_squared > 1e-10]
            if len(q) < 3: continue
            self.f.append([a + k for a in (q if vol >= 0 else q[::-1])]); self.r.append(role); self.t.append(teinte)

    def loft(self, an, role, teinte=1.0, bas=True, haut=True, ferme=True):
        n = len(an[0]); V = [p for a in an for p in a]; F = []
        for k in range(len(an) - 1):
            for i in range(n if ferme else n - 1):
                j = (i + 1) % n; F.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
        if bas: F.append(list(range(n))[::-1])
        if haut: F.append([(len(an) - 1) * n + i for i in range(n)])
        self.faces(V, F, role, teinte)

    def boule(self, c, r, role, n=10, m=7, teinte=1.0, rot=None):
        r = (r, r, r) if isinstance(r, (int, float)) else r; an = []
        for k in range(m + 1):
            t = math.pi * k / m; s = max(1e-4, math.sin(t)); a = []
            for i in range(n):
                q = 2 * math.pi * i / n; p = Vector((r[0] * s * math.cos(q), -r[1] * math.cos(t), r[2] * s * math.sin(q)))
                if rot: p = rot @ p
                a.append(p + Vector(c))
            an.append(a)
        self.loft(an, role, teinte, False, False)

    def tube(self, pts, r, role, n=6, k=None, teinte=1.0, ferme=False, plat=1.0):
        """Tube arrondi le long d'une courbe ; r = rayon ou liste ; plat < 1 : ruban (épaisseur selon l'extérieur)."""
        P = spline(pts, k) if k else [Vector(p) for p in pts]; m = len(P); an = []; N = None
        for i, p in enumerate(P):
            t = (P[(i + 1) % m] - P[i - 1]) if ferme else (P[min(i + 1, m - 1)] - P[max(i - 1, 0)]); t.normalize()
            if N is None: N = t.orthogonal().normalized()
            N = (N - t * N.dot(t)).normalized(); B = t.cross(N); q = r if isinstance(r, (int, float)) else courbe([(j / (len(r) - 1), x) for j, x in enumerate(r)], i / (m - 1))
            an.append([p + (N * math.cos(2 * math.pi * j / n) + B * math.sin(2 * math.pi * j / n) * plat) * q for j in range(n)])
        if ferme: an.append(an[0])
        self.loft(an, role, teinte, not ferme, not ferme)

    def capsule(self, y0, y1, r0, r1, role, n=12, x=0, z=0, bout0=True, bout1=True, teinte=1.0, sx=1.0):
        """Membre vertical : bouts en demi-sphère, rayon qui varie."""
        L = []
        if bout0: L += [(y0 + r0 * math.sin(rad(a)), r0 * math.cos(rad(a))) for a in (88, 58, 28)]
        L += [(y0, r0), (y1, r1)]
        if bout1: L += [(y1 - r1 * math.sin(rad(a)), r1 * math.cos(rad(a))) for a in (45, 88)]
        self.loft([[(x + r * sx * math.cos(2 * math.pi * i / n), y, z + r * math.sin(2 * math.pi * i / n)) for i in range(n)] for y, r in L], role, teinte)

    def meche(self, pts, l, h, role, ext, k=7, teinte=1.0, profil=(.55, 1, 1, .8, .04), creux=0):
        """Mèche sculptée : ruban bombé et souple. ext(p) = direction de l'extérieur. Si le profil finit fin, le bout est arrondi en spatule.
        creux = 0 : posée sur la tête, sans dessous ; creux > 0 : pend dans le vide, fermée derrière."""
        rond = profil[-1] < .5; G = spline(pts, 40); lon = [0.0]
        for a, b in zip(G, G[1:]): lon.append(lon[-1] + (b - a).length)
        fin = min(l * profil[-2] * 1.15, lon[-1] * .4) / lon[-1] if rond else 0; pr = profil[:-1] if rond else profil
        T = [(i / (k - 1) * (1 - fin), 1) for i in range(k)] + [(1 - fin * (1 - math.sin(a)), math.cos(a)) for a in (rad(42), rad(76))] if rond else [(i / k, 1) for i in range(k + 1)]
        def en(t):
            x = t * lon[-1]; i = max(1, next((i for i, q in enumerate(lon) if q >= x - 1e-9), 40)); return G[i - 1].lerp(G[i], (x - lon[i - 1]) / max(1e-9, lon[i] - lon[i - 1]))
        P = [en(t) for t, _ in T]; an = []; m = len(P)
        for i, p in enumerate(P):
            t = (P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized(); o = Vector(ext(p)); o = (o - t * o.dot(t)).normalized(); b = t.cross(o)
            s = courbe([(j / (len(pr) - 1), x) for j, x in enumerate(pr)], min(1, T[i][0] / (1 - fin))) * T[i][1]; L, H = l * s, h * (.35 + .65 * s)
            an.append([p + b * x * L + o * y * H for x, y in (((-1, .05), (-.60, .78), (0, 1.02), (.60, .78), (1, .05), (0, -.30)) if creux else ((-1, 0), (-.62, .72), (0, 1), (.62, .72), (1, 0)))])
        if creux: return self.loft(an, role, teinte)
        n = 5; V = [q for a in an for q in a]; F = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(m - 1) for i in range(n - 1)]
        k0 = len(self.v); self.v += V                                          # sens des faces : vers l'extérieur
        for q in F:
            ce = sum((V[i] for i in q), Vector()) / 4; nn = (V[q[2]] - V[q[0]]).cross(V[q[3]] - V[q[1]])
            ax = P[min(m - 1, q[0] // n)]; ref = Vector(ext(ax)).normalized() + (ce - ax) * 4
            self.f.append([i + k0 for i in (q if nn.dot(ref) >= 0 else q[::-1])]); self.r.append(role); self.t.append(teinte)

    # ---- fabrication
    def maillage(self):
        me = bpy.data.meshes.new(self.nom); me.from_pydata([tuple(p) for p in self.v], [], self.f); me.update()
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.set_sharp_from_angle(angle=rad(self.angle)); me.update(); return me


def ombres(piece, me, contexte, force=.5, portee=.16):
    """Occlusion douce cuite : rayons autour de chaque sommet, contre la pièce et son contexte."""
    V, F = [], []
    for p in [piece] + contexte:
        k = len(V); V += p.v; F += [[i + k for i in q] for q in p.f]
    bvh = BVHTree.FromPolygons(V, F); N = 22; D = []
    for i in range(N): u = (i + .5) / N; a = i * 2.39996; r = math.sqrt(u); D.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
    out = [1.0] * len(me.loops); cache = {}; cn = me.corner_normals
    for q in me.polygons:
        for li in q.loop_indices:
            i = me.loops[li].vertex_index; n = cn[li].vector; cle = (i, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if cle not in cache:
                co = me.vertices[i].co; o = co + (q.center - co) * .12 + n * .003; t = n.orthogonal().normalized(); b = n.cross(t); s = 0
                for x, y, z in D:
                    h = bvh.ray_cast(o, t * x + b * y + n * z, portee)[3]
                    if h is not None: s += 1 - h / portee * .75
                cache[cle] = 1 - force * min(1, s / N) ** 1.05
            out[li] = cache[cle]
    return out


def adoucir(me, om, normales, axe):
    """Cheveux : ombre étalée entre voisins, normales tirées vers le volume d'ensemble (reflets larges, sans facettes)."""
    n = len(me.vertices); so, nb = [0.0] * n, [0] * n
    for l in me.loops: so[l.vertex_index] += om[l.index]; nb[l.vertex_index] += 1
    val = [a / max(1, b) for a, b in zip(so, nb)]
    for _ in range(2):
        s2, n2 = list(val), [1] * n
        for e in me.edges: a, b = e.vertices; s2[a] += val[b]; s2[b] += val[a]; n2[a] += 1; n2[b] += 1
        val = [a / b for a, b in zip(s2, n2)]
    out = []
    for l in me.loops:
        o = Vector(axe(me.vertices[l.vertex_index].co)); q = normales[l.index]
        if o.length > 1e-6: o.normalize(); q = (q + o * .55 * max(0, q.dot(o))).normalized()
        out.append(q)
    return [val[l.vertex_index] for l in me.loops], out


SPHERE = [(math.cos(i * 2.39996) * math.sqrt(1 - z * z), z, math.sin(i * 2.39996) * math.sqrt(1 - z * z)) for i in range(110) for z in [1 - 2 * (i + .5) / 110]]
def cachees(me, obstacles, garde=lambda c: True):
    """Faces qu'on ne voit d'aucun côté : chaque direction de vue est bouchée par une face tournée vers l'œil."""
    V, F = [], []
    for vs, fs in obstacles: k = len(V); V += vs; F += [[i + k for i in q] for q in fs]
    bvh = BVHTree.FromPolygons(V, F); out = set(); D = [Vector(x) for x in SPHERE]
    def vu(o, d, moi):                                                     # moi : une face un peu gauche ne se cache pas elle-même
        for _ in range(12):
            h, n, i, t = bvh.ray_cast(o, d)
            if h is None: return True
            if i != moi and n.dot(d) > 1e-4: return False
            o = h + d * 2e-4
        return True
    me.calc_loop_triangles(); TR = {}
    for t in me.loop_triangles: TR.setdefault(t.polygon_index, []).append([me.vertices[i].co for i in t.vertices])
    for q in me.polygons:
        c = q.center; n = q.normal
        if q.area < 1e-9: out.add(q.index); continue
        if not garde(c): continue
        pts = []
        for T in TR[q.index]: g = (T[0] + T[1] + T[2]) / 3; pts += [g + n * 1e-3] + [g.lerp(x, .85) + n * 1e-3 for x in T]
        dirs = [d for d in D if d.dot(n) > .03]
        if not any(vu(p, d, q.index) for d in dirs for p in pts): out.add(q.index)
    return out


def exporter(fichier, pieces, contextes, axe=None, solides=lambda p: [], extras=None):
    bin_, vues, acc, meshes, nds, roles = bytearray(), [], [], [], [], []; bilan = []; retire = 0
    def bloc(d, cible, pas=None, **a):
        while len(bin_) % 4: bin_.append(0)
        vues.append({"buffer": 0, "byteOffset": len(bin_), "byteLength": len(d), "target": cible, **({"byteStride": pas} if pas else {})}); bin_.extend(d); acc.append({"bufferView": len(vues) - 1, **a}); return len(acc) - 1
    for p in pieces:
        me = p.maillage(); om = ombres(p, me, contextes(p)); me.calc_loop_triangles(); cn = [Vector(c.vector) for c in me.corner_normals]; geo = {}
        if axe and p.nom.startswith('coif_'): om, cn = adoucir(me, om, cn, axe)
        cache = set() if p.nom.startswith('tete') else cachees(me, [(p.v, p.f)] + solides(p)); retire += sum(len(me.polygons[i].vertices) - 2 for i in cache)
        for t in me.loop_triangles:
            if t.polygon_index in cache: continue
            g = geo.setdefault(p.r[t.polygon_index], ({}, [], [])); te = p.t[t.polygon_index]
            for li, vi in zip(t.loops, t.vertices):
                c = me.vertices[vi].co; n = cn[li]; o = max(0, min(255, round(om[li] * te * 200)))   # 200 = teinte normale, jusqu'à 255 = plus clair
                e = (*(round(x * PAS) for x in c), *(round(x * 127) for x in n), o)
                if e not in g[0]: g[0][e] = len(g[1]); g[1].append(e)
                g[2].append(g[0][e])
        prims = []
        for role, (_, S, I) in geo.items():
            if role not in roles: roles.append(role)
            n = len(S); pos = bloc(b"".join(struct.pack("<3hBB", *s[:3], s[6], 0) for s in S), 34962, 8, componentType=5122, count=n, type="VEC3", min=[min(s[i] for s in S) for i in range(3)], max=[max(s[i] for s in S) for i in range(3)])
            nor = bloc(b"".join(struct.pack("<4b", *s[3:6], 0) for s in S), 34962, 4, componentType=5120, normalized=True, count=n, type="VEC3")
            acc.append({"bufferView": acc[pos]["bufferView"], "byteOffset": 6, "componentType": 5121, "normalized": True, "count": n, "type": "SCALAR"}); omb = len(acc) - 1   # ombre rangée dans l'octet libre après la position
            ind = bloc(struct.pack(f"<{len(I)}H", *I), 34963, componentType=5123, count=len(I), type="SCALAR")
            prims.append({"attributes": {"POSITION": pos, "NORMAL": nor, "_OMBRE": omb}, "indices": ind, "material": roles.index(role)})
        meshes.append({"name": p.nom, "primitives": prims}); nds.append({"name": p.nom, "mesh": len(meshes) - 1, "scale": [1 / PAS] * 3, **({"extras": extras[p.nom]} if extras and p.nom in extras else {})}); bilan.append((p.nom, sum(len(g[2]) for g in geo.values()) // 3))
    js = {"asset": {"version": "2.0", "generator": "villers-jeux outils/avatars"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nds)))}],
          "nodes": nds, "meshes": meshes, "materials": [{"name": r} for r in roles], "accessors": acc, "bufferViews": vues, "buffers": [{"byteLength": len(bin_) + (-len(bin_)) % 4}]}
    j = json.dumps(js, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); b = bytes(bin_) + b"\0" * (-len(bin_) % 4)
    with open(fichier, "wb") as f: f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(b)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(b), b"BIN\0") + b)
    print("FACES CACHEES RETIREES", retire); print("PIECES", len(pieces), "ROLES", roles); print(" ".join(f"{a}:{b}" for a, b in bilan)); print("OCTETS", os.path.getsize(fichier), flush=True)
