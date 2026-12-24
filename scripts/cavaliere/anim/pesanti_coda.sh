cd ../cav; P="banco/turno.sh ../umano/v/bin/python"; V="((180,12),-90,35)"
P="banco/turno.sh ../umano/v/bin/python"; V="((180,12),-90,35)"; $P anim/mosse_pesanti.py
$P anim/pesanti_arm.py fin "H:0,.2,.44,.54,.60,.6333,.70,.7667,1.0,1.2;Kick:.10,.18,.23,.27,.30,.34,.40,.47,.56,.66" "$V" 190 235
$P anim/pesanti_arm.py fin "Parry:0,.05,.0833,.12,.15,.1833,.25,.35,.45,.6167;Block:0,1.0;BlockHit:0,.0333,.05,.0833,.1333,.2,.3" "$V" 190 235
$P anim/pesanti_arm.py fin "Riposte:.15,.32,.38,.42,.55,.70,.87,.93,1.0,1.10,1.15,1.20,1.36,1.6,1.8" "$V" 190 235
