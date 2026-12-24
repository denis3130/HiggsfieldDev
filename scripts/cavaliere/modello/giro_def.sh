#!/bin/bash
# cavaliere definitivo: pezzi senza cera e montaggio, senza toccare i file degli altri. giro_def.sh <nome>
cd ../cav/modello; PY=../../umano/v/bin/python; L=../prove/giro_def.log; : > $L; t0=$(date +%s); N=${1:-cav_def}
passo() { echo "== $*" >> $L; "$@" >> $L 2>&1 || { echo "ERRORE $*" >> $L; echo fallito > ../prove/giro_def.fine; exit 1; }; echo "   $(( $(date +%s) - t0 )) s" >> $L; }
passo ../banco/turno.sh $PY mio_monta.py armi; passo ../banco/turno.sh $PY mio_monta.py fiale; passo ../banco/turno.sh $PY mio_monta.py monta lato=2048 nome=$N
echo fatto > ../prove/giro_def.fine
