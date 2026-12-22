"""Deux rendus Blender à la fois au plus sur l'ordinateur (chacun prend environ 2 Go).
Le premier rendu d'un processus prend une place et la garde jusqu'à sa fin ; Windows la libère même s'il plante."""
import os, tempfile, time
import bpy

PLACES = 2
_garde = []


def _prendre(*_):
    if _garde or os.name != "nt":
        return
    import msvcrt
    fin = time.time() + 480
    while time.time() < fin:
        for i in range(PLACES):
            f = open(os.path.join(tempfile.gettempdir(), f"villers_rendu_{i}.verrou"), "a+")
            try:
                f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
                _garde.append(f); return
            except OSError:
                f.close()
        time.sleep(1.5)
    print("tour_de_rendu : attente trop longue, rendu lancé quand même")


bpy.app.handlers.render_init.append(_prendre)
