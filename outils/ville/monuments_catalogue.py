"""Met à jour la liste de commun/modeles/catalogue.js à partir des liste.json écrits par les scripts Blender.

    python outils/ville/monuments_catalogue.py            (à relancer après chaque ajout de décor)

Vérifie au passage que chaque fichier existe et qu'aucun identifiant n'est en double."""
import json, os, re, sys

BASE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "commun", "modeles"))
modeles, vus, soucis = [], set(), []
for dossier in ("monuments", "decors"):
    f = os.path.join(BASE, dossier, "liste.json")
    if not os.path.exists(f): soucis.append(f"absent : {dossier}/liste.json"); continue
    with open(f, encoding="utf-8") as h: liste = json.load(h)
    for m in liste:
        nom = os.path.basename(m["fichier"])
        if m["id"] in vus: soucis.append("en double : " + m["id"]); continue
        if not os.path.exists(os.path.join(BASE, dossier, nom)): soucis.append(f"fichier absent : {dossier}/{nom}"); continue
        vus.add(m["id"]); modeles.append({"id": m["id"], "fichier": f"{dossier}/{nom}", "l": m["l"], "p": m["p"], "h": m["h"], "categorie": m["categorie"], "triangles": m.get("triangles", 0), "noeuds": m.get("noeuds", [])})
lignes = ",\n".join("  { " + ", ".join(f"{c}: {json.dumps(v, ensure_ascii=False)}" for c, v in m.items() if c != "noeuds" or v) + " }" for m in modeles)
cible = os.path.join(BASE, "catalogue.js")
with open(cible, encoding="utf-8") as h: js = h.read()
js = re.sub(r"// <liste>.*?// </liste>", lambda _: f"// <liste>\nexport const MODELES = [\n{lignes}\n];\n// </liste>", js, flags=re.S)
with open(cible, "w", encoding="utf-8", newline="\n") as h: h.write(js)
print(f"{len(modeles)} modèles, {sum(m['triangles'] for m in modeles)} triangles au total")
for s in soucis: print("ATTENTION", s)
sys.exit(1 if soucis else 0)
