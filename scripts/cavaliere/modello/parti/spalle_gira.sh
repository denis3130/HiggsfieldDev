#!/bin/bash
# costruisce, monta e fotografa nel gioco: spalle_gira.sh <prefisso>   (salta la costruzione con NO=1)
cd ../cav/modello; PY=../umano/v/bin/python
[ -z "$NO" ] && { ../banco/turno.sh $PY parti/spalle.py | cut -c1-90; }
../banco/turno.sh $PY monta.py cavaliere lato=${LATO:-1024} nome=bozza_spallaccio 2>&1 | tail -1; cd ..
MODELLI=bozza_spallaccio banco/turno.sh node pubblica/foto_def.mjs sito_nuovo $1 '[["dietro",{"az":3.14,"dist":3.0,"alto":1.05,"visiera":true,"ceri":0}],["guardia",{"az":2.8,"dist":3.2,"alto":1.0,"visiera":true,"ceri":0,"mossa":"Guardia","t":1.0}],["davanti",{"az":0.0,"dist":3.0,"alto":1.05,"visiera":true,"ceri":0}],["vicino",{"az":2.9,"dist":1.5,"alto":1.45,"visiera":true,"ceri":0}],["fianco",{"az":2.2,"dist":1.5,"alto":1.45,"visiera":true,"ceri":0}],["petto",{"az":0.5,"dist":1.5,"alto":1.45,"visiera":true,"ceri":0}]]' 700 900 1 2>&1 | tail -1
$PY ../cav/modello/parti/spalle_collage.py $1
