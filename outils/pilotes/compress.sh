#!/bin/bash
# compresse les modèles (meshopt) : brut dans /home/claude/pilotes_raw → jeu dans kart/pilotes
mkdir -p /home/claude/pilotes_raw
for f in "$@"; do grep -q EXT_meshopt_compression /home/claude/kart/pilotes/$f.glb || cp /home/claude/kart/pilotes/$f.glb /home/claude/pilotes_raw/$f.glb; /tmp/gt/node_modules/.bin/gltf-transform meshopt /home/claude/pilotes_raw/$f.glb /home/claude/kart/pilotes/$f.glb > /dev/null 2>&1 && echo "$f $(stat -c %s /home/claude/kart/pilotes/$f.glb)"; done
