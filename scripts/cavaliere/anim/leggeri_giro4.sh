cd ../cav; P=../umano/v/bin/python
banco/turno.sh $P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1
banco/turno.sh $P anim/leggeri_urti.py L3 > prove/ani_leggeri_urti.txt 2>&1 &
banco/turno.sh $P anim/leggeri_vista.py RunAtk 0,.05,.10,.15,.20,.26,.32,.37 "((180,12),90,35)" RunAtk 260,310 &
banco/turno.sh $P anim/leggeri_vista.py RollAtk 0,.05,.09,.13,.18,.25,.32,.42 "((180,12),90,35)" RollAtk 260,310 &
banco/turno.sh $P anim/leggeri_vista.py L3 .41,.46,.50,.60,.76,.90 "((180,12),(35,6))" L3 arm 340,400 &
wait; echo fatto
