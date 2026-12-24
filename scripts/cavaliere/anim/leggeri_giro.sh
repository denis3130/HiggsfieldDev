cd ../cav; P=../umano/v/bin/python
banco/turno.sh $P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1
V="((180,12),90,35)"
banco/turno.sh $P anim/leggeri_vista.py L1 .10,.19,.26,.32,.37,.42,.50,.62,.78 "$V" L1 &
banco/turno.sh $P anim/leggeri_vista.py L2 0,.08,.15,.23,.29,.34,.42,.60,.75 "$V" L2 &
banco/turno.sh $P anim/leggeri_vista.py L3 .08,.22,.34,.41,.46,.52,.64,.78,.94 "$V" L3 &
banco/turno.sh $P anim/leggeri_vista.py RunAtk 0,.08,.18,.27,.32,.42,.56,.74,.90 "$V" RunAtk &
banco/turno.sh $P anim/leggeri_vista.py RollAtk 0,.10,.18,.25,.30,.36,.46,.62,.78 "$V" RollAtk &
wait; echo fatto
