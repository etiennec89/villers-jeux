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
F.exporter(os.path.abspath(sortie), P, contexte); print("DUREE %.1f s" % (time.time() - t0))
