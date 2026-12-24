#!/bin/bash
# armi_giro.sh: rifà la parte, anteprime e viste in three.js; uscita in prove/arm_log.txt
cd ../cav/modello; P=../../umano/v/bin/python; T=../banco/turno.sh
$T $P parti/armi.py; [ -n "$1" ] && $T $P parti/armi_vista.py $1
[ -n "$2" ] && $T $P parti/armi_tre.py solo && for g in $2; do $P parti/armi_guarda.py arm_solo arm_t_$g $g; done
[ -n "$3" ] && $T $P parti/armi_tre.py tutti && for g in $3; do $P parti/armi_guarda.py arm_tutti arm_t_$g $g; done
echo FINITO
