#!/bin/bash
# foto in three.js: spalle_g.sh vicino|figura [notte]
cd ../cav; n=${2:-0}
if [ "$1" = vicino ]; then V='[{"az":180,"el":8,"centro":[0.24,1.55,-0.04],"alto":0.46},{"az":145,"el":12,"centro":[0.24,1.55,-0.04],"alto":0.46},{"az":100,"el":10,"centro":[0.24,1.55,-0.04],"alto":0.46},{"az":40,"el":12,"centro":[0.24,1.55,-0.04],"alto":0.46},{"az":215,"el":25,"centro":[0.24,1.55,-0.04],"alto":0.46},{"az":120,"el":50,"centro":[0.24,1.55,-0.04],"alto":0.46}]'; W=620; H=620; K=3; fi
if [ "$1" = figura ]; then V='[{"az":180,"el":8,"centro":[0,1.45,0],"alto":1.05},{"az":145,"el":10,"centro":[0,1.45,0],"alto":1.05},{"az":225,"el":10,"centro":[0,1.45,0],"alto":1.05},{"az":25,"el":5,"centro":[0,1.45,0],"alto":1.05},{"az":320,"el":5,"centro":[0,1.45,0],"alto":1.05},{"az":270,"el":8,"centro":[0,1.45,0],"alto":1.05}]'; W=620; H=620; K=3; fi
if [ "$1" = destra ]; then V='[{"az":180,"el":8,"centro":[-0.24,1.46,0],"alto":0.46},{"az":230,"el":12,"centro":[-0.24,1.46,0],"alto":0.46},{"az":275,"el":10,"centro":[-0.24,1.46,0],"alto":0.46},{"az":325,"el":10,"centro":[-0.24,1.46,0],"alto":0.46},{"az":5,"el":8,"centro":[-0.24,1.46,0],"alto":0.46},{"az":290,"el":50,"centro":[-0.24,1.46,0],"alto":0.46}]'; W=620; H=620; K=3; fi
banco/turno.sh node banco/guarda.mjs /prove/spa_g.glb prove/spa_g_$1$n.png "$V" "{\"notte\":$n,\"w\":$W,\"h\":$H,\"k\":$K,\"senzaTerra\":1}"
