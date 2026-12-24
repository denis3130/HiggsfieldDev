#!/bin/bash
cd ../cav/modello; P=../../umano/v/bin/python; T=../banco/turno.sh
$T $P parti/armi_tre.py tutti guardia; for g in mano vita intero; do $P parti/armi_guarda.py arm_tutti arm_g_$g $g guardia; done; $P parti/armi_guarda.py arm_tutti arm_g_notte intero notte guardia
$T $P parti/armi_vista.py incastri > ../prove/arm_incastri.txt
$T $P parti/armi_tre.py tutti; for g in spada intero vita; do $P parti/armi_guarda.py arm_tutti arm_t_$g $g; done; $P parti/armi_tre.py solo; $P parti/armi_guarda.py arm_solo arm_t_oggetti oggetti; $P parti/armi_guarda.py arm_solo arm_s_spada spada
echo FINITO
