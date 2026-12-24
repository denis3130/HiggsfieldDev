cd ../cav; P="banco/turno.sh ../umano/v/bin/python"
$P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1; grep -E "^RunAtk|^RollAtk|Error" prove/ani_leggeri_numeri.txt | cut -c1-430
$P anim/leggeri_giri.py RunAtk 0 12; echo; $P anim/leggeri_giri.py RollAtk 0 17; $P anim/leggeri_inizi.py | grep -E "^(Run|Sprint|Roll) "
