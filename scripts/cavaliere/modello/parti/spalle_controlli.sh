#!/bin/bash
# incastri in tutte le pose, distanze dall'elmo, ingombro dell'ala dietro
cd ../cav/modello; PY=../umano/v/bin/python
../banco/turno.sh $PY parti/spalle_incastri.py > ../ws/_spl_inc.txt 2>&1; ../banco/turno.sh $PY parti/spalle_misure.py pkl > ../ws/_spl_mis.txt 2>&1
