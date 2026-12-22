# Refait tous les décors d'un coup, chaque famille dans son propre Blender (une minute environ).
#   python outils/ville/decors_tout.py [chemin de blender]
import os, subprocess, sys, time

ICI = os.path.dirname(os.path.abspath(__file__))
BLENDER = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("BLENDER", "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe")
t0, soucis, n = time.time(), [], 0
for f in ("villas", "commerces", "maisons", "plage", "mobilier", "nature"):      # l'un après l'autre : ils écrivent tous dans liste.json
    r = subprocess.run([BLENDER, "--background", "--python", os.path.join(ICI, f"decors_{f}.py")], capture_output=True, text=True, encoding="utf-8", errors="replace")
    lignes = [l for l in r.stdout.splitlines() if l.startswith("DECOR")]; n += len(lignes); print("\n".join(lignes), flush=True)
    soucis += [l for l in lignes if not l.endswith(" ok")]
    if not lignes or "Traceback" in r.stderr + r.stdout: soucis.append(f"decors_{f}.py a échoué :\n" + (r.stderr or r.stdout)[-1500:])
print(f"\n{n} décors en {time.time() - t0:.0f} s", *(["", "À regarder :"] + soucis if soucis else []), sep="\n")
