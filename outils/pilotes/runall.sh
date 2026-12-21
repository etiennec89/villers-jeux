#!/bin/bash
# construit les pilotes passés en argument, 2 à la fois
cd /home/claude/tools
printf "%s\n" "$@" | xargs -P 2 -I{} sh -c 'timeout 1200 python3 build_pilot.py {} > /tmp/b_{}.log 2>&1; echo "{} $(grep -c Traceback /tmp/b_{}.log) $(grep -o "OK .*" /tmp/b_{}.log)" >> /tmp/b_done.txt'
