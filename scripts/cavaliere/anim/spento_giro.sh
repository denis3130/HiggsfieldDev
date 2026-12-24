#!/bin/bash
# spento_giro.sh: rende più mosse una per volta (turno per ognuna), stampa i numeri
cd ../cav
for a in "$@"; do banco/turno.sh timeout 200 ../umano/v/bin/python anim/spento_vedi.py $a 2>&1 | grep -v "^prove\|^    " | sed -E "s/'(sottoterra|torsione|gomito)_[SD](_cm)?': (\[[^]]*\]|[-0-9.]+), //g; s/np.float64\(([-0-9.]+)\)/\1/g" | cut -c1-900 & done; wait
