cd ../cav; P=../umano/v/bin/python
banco/turno.sh $P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1
(banco/turno.sh $P anim/leggeri_catena.py A si; banco/turno.sh $P anim/leggeri_catena.py R) > prove/ani_leggeri_catena.txt 2>&1 &
banco/turno.sh $P anim/leggeri_vista.py L1 .14,.24,.34,.38,.42,.54,.76 "((180,12),(90,6))" L1_arm arm 340,400 &
banco/turno.sh $P anim/leggeri_vista.py L3 .10,.22,.36,.41,.46,.54,.76 "((180,12),(90,6))" L3_arm arm 340,400 &
wait; echo fatto
