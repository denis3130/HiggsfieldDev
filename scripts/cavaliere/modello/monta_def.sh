#!/bin/bash
# solo il montaggio definitivo coi pezzi già fatti in ws/mie. monta_def.sh <nome> [lato]
cd ../cav/modello; PY=../../umano/v/bin/python; L=../prove/monta_def.log; N=${1:-cav_def}
../banco/turno.sh $PY mio_monta.py monta lato=${2:-2048} nome=$N > $L 2>&1; echo "esito $?" >> $L; echo fatto > ../prove/monta_def.fine
