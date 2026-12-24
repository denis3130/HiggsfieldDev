cd ../cav; P=../umano/v/bin/python
banco/turno.sh $P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1
banco/turno.sh $P anim/leggeri_urti.py L1,L2,L3,RunAtk,RollAtk > prove/ani_leggeri_urti.txt 2>&1 &
banco/turno.sh $P anim/leggeri_vista.py L3 .30,.41,.48,.56,.70,.82,.95 "((35,6),(-40,6))" L3_arm arm 340,400 &
banco/turno.sh $P anim/leggeri_vista.py RunAtk .02,.18,.32,.42,.54,.72,.92 "((180,12),(90,6),(35,6))" RunAtk_arm arm 340,400 &
banco/turno.sh $P anim/leggeri_vista.py RollAtk .02,.12,.20,.25,.31,.42,.66 "((180,12),(90,6),(35,6))" RollAtk_arm arm 340,400 &
banco/turno.sh $P anim/leggeri_vista.py L2 .05,.16,.24,.29,.34,.44,.68 "((180,12),(90,6),(35,6))" L2_arm arm 340,400 &
wait; echo fatto
