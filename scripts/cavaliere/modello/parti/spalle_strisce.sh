#!/bin/bash
# strisce di fotogrammi da dietro con molle e dissolvenze vere: spalle_strisce.sh <prefisso>
cd ../cav; export MODELLI=bozza_spallaccio
banco/turno.sh node pubblica/filmato.mjs sito_nuovo $1 '[["Run",3.14,0.06,16,4.0,1.0]]' 300 2>&1 | tail -1 &
banco/turno.sh node pubblica/filmato.mjs sito_nuovo $1 '[["H",3.14,0.07,20,4.0,1.0]]' 300 2>&1 | tail -1 &
banco/turno.sh node pubblica/filmato.mjs sito_nuovo $1 '[["Roll",3.14,0.055,16,4.0,0.8]]' 300 2>&1 | tail -1 &
wait
