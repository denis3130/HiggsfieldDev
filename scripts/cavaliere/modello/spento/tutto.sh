#!/bin/bash
# tutto.sh [pezzi...]: rifà le parti nominate, poi l'anteprima
cd "$(dirname "$0")/.."; for k in "$@"; do timeout 400 ../banco/turno.sh ../../umano/v/bin/python spento/$k.py > ../ws/spento/$k.log 2>&1 & done; wait; for k in "$@"; do echo "== $k"; tail -n 3 ../ws/spento/$k.log; done; timeout 300 ../banco/turno.sh ../../umano/v/bin/python spento/monta_spento.py vista=1 2>&1 | tail -n 6
