#!/bin/bash
# prova in parallelo le mosse date (due alla volta)
cd ../cav; for n in "$@"; do (banco/turno.sh ../umano/v/bin/python anim/mosse_passi.py $n > prove/ani_passi_$n.txt 2>&1) & done; wait; for n in "$@"; do tail -5 prove/ani_passi_$n.txt | cut -c1-900; done
