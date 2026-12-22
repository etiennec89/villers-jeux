#!/bin/bash
# Tests rapides des nouveaux personnages. Usage : kquick.sh id1,id2,...   (rien à installer ; GPU=1 par défaut, un seul Chrome à la fois)
cd "$(dirname "$0")" || exit 1; IDS=${1:-theo,christelle}; export GPU=${GPU-1}; t0=$(date +%s); ko=0
titre() { echo; echo "== $1"; }
lancer() { titre "$1"; shift; timeout 200 "$@" || { echo "ÉCHEC : $*"; ko=1; }; }
J=$(node -e 'const c=["eve","classique","bolide","atalante"];console.log(JSON.stringify(process.argv[1].split(",").map((x,k)=>[x,c[k%4],(k*2)%12])))' "$IDS")
lancer "manette et course" node kq_phone.js
lancer "pilotes en jeu" node kmine.js "$J"
[ -f ../../boum/t_stand.html ] && lancer "Boum debout et marche" node kstand.js "$IDS"
lancer "atelier" node katl.js
titre "Boum : npm test"; (cd ../../boum && npm test 2>&1 | grep -E "(pass|fail) [0-9]+")
echo; echo "durée totale : $(( $(date +%s) - t0 )) s"; exit $ko
