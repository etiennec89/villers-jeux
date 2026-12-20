#!/bin/bash
# Tests rapides des nouveaux personnages, en parallèle. Usage: kquick.sh id1,id2,...  (2 premiers = joueurs téléphone)
IDS=$1; F=/tmp/kq_log; rm -f $F.*; t0=$(date +%s)
cd /tmp
F1() { timeout 400 node kq_phone.js > $F.phone 2>&1; echo "phone exit $?" >> $F.phone; }
F2() { J=$(python3 -c "import json,sys; ids=sys.argv[1].split(','); cfg=['eve','classique','bolide','atalante']; print(json.dumps([[i,cfg[k%4],k*2] for k,i in enumerate(ids)]))" $IDS); timeout 500 node kmine.js "$J" > $F.mine 2>&1; echo "mine exit $?" >> $F.mine; }
F3() { timeout 200 node kstand.js $IDS > $F.boum 2>&1; echo "boum exit $?" >> $F.boum; (cd /home/claude/site/boum && npm test 2>&1 | grep -E "^# (pass|fail)") >> $F.boum; timeout 200 node katl.js > $F.atl 2>&1; echo "atelier exit $?" >> $F.atl; }
F1 & F2 & F3 & wait
echo "durée totale: $(( $(date +%s) - t0 )) s"
for f in $F.*; do echo "== $f"; grep -v "proxy\|^-\|Allowed\|If a host\|Use the Read\|^\s*$" $f | tail -6; done
