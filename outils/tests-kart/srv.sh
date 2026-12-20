#!/bin/sh
curl -s -o /dev/null http://localhost:8770/ || (cd /tmp/kt && setsid nohup python3 -m http.server 8770 >/dev/null 2>&1 &)
curl -s -o /dev/null http://localhost:8780/ || (cd /tmp/at && setsid nohup python3 -m http.server 8780 >/dev/null 2>&1 &)
sleep 1
