"""Fabrique commun/avatars/pieces.glb : la boîte de pièces des avatars.
    blender --background --python outils/avatars/pieces.py [-- <fichier.glb>]"""
import os, sys, time
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI); sys.dont_write_bytecode = True
import fabrique as F, tetes, corps

t0 = time.time(); sortie = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.join(ICI, "..", "..", "commun", "avatars", "pieces.glb")
T = [tetes.tete(n) for n in tetes.FORMES]; crane = T[1]; coif = tetes.coiffures(); B = corps.torse(); buste = B[0]
par = {p.nom: p for p in coif}
def contexte(p):
    n = p.nom
    if n.startswith("coif_"): autre = par.get(n[:-7] if n.endswith("__libre") else n + "__libre"); return [crane] + ([autre] if autre else [])
    if n.startswith(("nez_", "lunettes_", "chapeau_", "oreille")): return [crane] if not n.startswith("nez_") else []
    if n.startswith(("bras", "avant", "paume", "doigts", "pouce", "cuisse", "mollet", "pied", "objet", "etoiles", "bassin", "torse", "tete", "motif", "raies", "bebe", "plastron", "encolure", "ecouteur")): return []
    return [buste]
P = T + tetes.nez() + tetes.oreilles() + coif + tetes.lunettes() + tetes.chapeaux() + tetes.bijoux_tete() + B + corps.membres() + corps.tenues() + corps.objets()

# ce que chaque coiffure cache du crâne (avatar.js ne pose pas ces faces) ; seule la partie fixe compte, les longueurs bougent
SOL = (crane.v, [q for q in crane.f if min(crane.v[i].y for i in q) > .25]); mc = crane.maillage(); mc.calc_loop_triangles(); extras = {}
for p in coif:
    if p.nom.endswith("__libre"): continue
    h = F.cachees(mc, [(crane.v, crane.f), (p.v, p.f)], lambda c: c.y > .24); extras[p.nom] = {"crane": "%x" % sum(1 << t.index for t in mc.loop_triangles if t.polygon_index in h)}
    # les deux yeux et le haut des joues, vus de face et à 40 degrés : part cachée par les cheveux
    V, G = [], []
    for q in [p] + [x for x in coif if x.nom == p.nom + "__libre"]: k = len(V); V += q.v; G += [[i + k for i in f] for f in q.f]
    from mathutils import Vector; from mathutils.bvhtree import BVHTree; import math
    ch, cr = BVHTree.FromPolygons(V, G), BVHTree.FromPolygons(crane.v, crane.f); r = {}
    for nom, y, z, ry, rz in (("oeil", .262, .092, .046, .042), ("joue", .165, .125, .03, .03)):
        for s in (-1, 1):
            for vue in (0, 40):
                d = Vector((math.cos(math.radians(vue)), 0, math.sin(math.radians(vue)))); n = t = 0
                for i in range(17):
                    a = i * 2.4; e = math.sqrt(i / 16); h0 = cr.ray_cast(Vector((1, y + ry * e * math.sin(a), s * z + rz * e * math.cos(a))), Vector((-1, 0, 0)))[0]
                    if h0 is None or cr.ray_cast(h0 + d * .004, d)[0] is not None: continue
                    t += 1; n += ch.ray_cast(h0 + d * .002, d)[0] is not None
                c = f"{nom}{vue}"; r[c] = max(r.get(c, 0), round(100 * n / t) if t else 0)
    print("VUE", p.nom[5:], r)
F.exporter(os.path.abspath(sortie), P, contexte, tetes.AXE, lambda p: [SOL] if p.nom.startswith("coif_") and not p.nom.endswith("__libre") else [], extras); print("DUREE %.1f s" % (time.time() - t0))
