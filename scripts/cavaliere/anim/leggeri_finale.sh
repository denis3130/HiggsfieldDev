cd ../cav; P="banco/turno.sh ../umano/v/bin/python"; V="((180,12),(90,6),(35,6))"
$P anim/mosse_leggeri.py > prove/ani_leggeri_numeri.txt 2>&1
$P anim/leggeri_ginocchio.py > prove/ani_leggeri_ginocchio.txt 2>&1 &
$P anim/leggeri_urti.py L1,L2,L3,RunAtk,RollAtk > prove/ani_leggeri_urti.txt 2>&1 &
$P anim/leggeri_vista.py L1 0,.14,.26,.37,.42,.54,.74 "$V" L1 arm 340,400 &
$P anim/leggeri_vista.py L2 .05,.16,.24,.29,.34,.44,.68 "$V" L2 arm 340,400 &
$P anim/leggeri_vista.py L3 .10,.28,.41,.46,.56,.76,.92 "$V" L3 arm 340,400 &
$P anim/leggeri_vista.py RunAtk 0,.08,.17,.32,.40,.60,.88 "$V" RunAtk arm 340,400 &
$P anim/leggeri_vista.py RollAtk 0,.06,.12,.20,.25,.31,.60 "$V" RollAtk arm 340,400 &
$P anim/leggeri_catena.py A > /dev/null 2>&1 & $P anim/leggeri_catena.py R > /dev/null 2>&1 &
wait; echo fatto
