#!/bin/bash
# stoffe_banco.sh <prefisso> [modello]: le foto e i filmati di controllo delle stoffe, sempre con gli stessi parametri (prima e dopo). foto | film | tutto
CAV=../cav; cd $CAV; P=$1; export MODELLI=$2; [ -z "$MODELLI" ] && unset MODELLI; COSA=${3:-tutto}
A='[["dietro",{"az":3.14,"dist":3.0,"alto":1.05,"visiera":true}],["guardia",{"az":2.8,"dist":3.2,"alto":1.0,"visiera":true,"mossa":"Guardia","t":1.0}],["schiena",{"az":3.14,"dist":1.25,"alto":1.30,"visiera":true}],["code",{"az":3.14,"dist":1.45,"alto":0.68,"visiera":true}]]'
B='[["gsx",{"az":1.57,"dist":3.2,"alto":1.0,"visiera":true,"mossa":"Guardia","t":1.0}],["gdx",{"az":-1.57,"dist":3.2,"alto":1.0,"visiera":true,"mossa":"Guardia","t":1.0}],["gfr",{"az":0.3,"dist":3.2,"alto":1.0,"visiera":true,"mossa":"Guardia","t":1.0}],["g34",{"az":-2.5,"dist":3.2,"alto":1.0,"visiera":true,"mossa":"Guardia","t":1.0}],["fsx",{"az":2.2,"dist":1.6,"alto":0.85,"visiera":true}],["fdx",{"az":-2.2,"dist":1.6,"alto":0.85,"visiera":true}]]'
C='[["Run",3.14,0.06,16,4.0,1.0],["Walk",3.14,0.09,16,4.0,1.0],["Roll",3.14,0.06,16,4.0,0.8]]'
D='[["H",3.14,0.09,16,4.0,1.0],["L2",3.14,0.06,16,4.0,1.0],["Knockdown",2.6,0.09,16,4.2,0.7]]'
E='[["Run",1.57,0.06,16,4.0,1.0],["Walk",1.57,0.09,16,4.0,1.0]]'
[ "$COSA" != film ] && { banco/turno.sh node pubblica/foto_def.mjs ${SITO:-cav/gioco} $P "$A" 900 1100 1 & banco/turno.sh node pubblica/foto_def.mjs ${SITO:-cav/gioco} $P "$B" 700 900 1 & }
[ "$COSA" != foto ] && { banco/turno.sh node pubblica/filmato.mjs ${SITO:-cav/gioco} ${P}_d "$C" 300 & banco/turno.sh node pubblica/filmato.mjs ${SITO:-cav/gioco} ${P}_d "$D" 300 & banco/turno.sh node pubblica/filmato.mjs ${SITO:-cav/gioco} ${P}_l "$E" 300 & }
wait
