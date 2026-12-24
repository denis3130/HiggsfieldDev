#!/bin/bash
# giro.sh lato pezzi...: rifà le parti nominate e monta (lato = grandezza delle texture)
cd "$(dirname "$0")/.."; l=$1; shift; for k in "$@"; do timeout 400 ../banco/turno.sh ../../umano/v/bin/python spento/$k.py > ../ws/spento/$k.log 2>&1 & done; wait; for k in "$@"; do echo "== $k"; tail -n 3 ../ws/spento/$k.log | cut -c1-600; done; timeout 500 ../banco/turno.sh ../../umano/v/bin/python spento/monta_spento.py lato=$l 2>&1 | grep -v "raster\|dipinto" | tail -n 12
