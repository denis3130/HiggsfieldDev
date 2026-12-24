#!/bin/bash
# fuoco_lotto.sh "args1" "args2" ... : piu' fogli in un turno solo
cd ../cav; for a in "$@"; do eval ../umano/v/bin/python anim/fuoco_guarda.py $a; done
