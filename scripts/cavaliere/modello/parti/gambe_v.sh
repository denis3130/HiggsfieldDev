#!/bin/bash
# gambe_v.sh nome glb : viste in three.js
cd ../cav; G=${2:-gambe_tex}
case $1 in
 giro) V='[{"az":0,"el":5,"centro":[0,0.5,0],"alto":1.1},{"az":40,"el":5,"centro":[0,0.5,0],"alto":1.1},{"az":90,"el":5,"centro":[0,0.5,0],"alto":1.1},{"az":180,"el":8,"centro":[0,0.5,0],"alto":1.1},{"az":215,"el":8,"centro":[0,0.5,0],"alto":1.1}]'; O='{"notte":0,"w":380,"h":760,"k":5}';;
 vicino) V='[{"az":20,"el":5,"centro":[0,0.55,0.03],"alto":0.4},{"az":180,"el":8,"centro":[0,0.36,0],"alto":0.5},{"az":70,"el":8,"centro":[0.17,0.55,0.02],"alto":0.3},{"az":60,"el":15,"centro":[0.18,0.08,0.07],"alto":0.3},{"az":300,"el":20,"centro":[-0.18,0.08,0.07],"alto":0.3},{"az":215,"el":10,"centro":[0,0.12,0],"alto":0.34}]'; O='{"notte":0,"w":640,"h":560,"k":3}';;
 stretto) V='[{"az":350,"el":5,"centro":[0,0.55,0.03],"alto":0.4},{"az":62,"el":5,"centro":[0.18,0.7,0.02],"alto":0.42},{"az":10,"el":8,"centro":[0,0.75,0],"alto":0.4},{"az":320,"el":10,"centro":[-0.16,0.55,0.03],"alto":0.24}]'; O='{"notte":0,"w":700,"h":560,"k":2}';;
 dietro) V='[{"az":180,"el":14,"centro":[0,0.95,0],"alto":2.2},{"az":205,"el":14,"centro":[0,0.95,0],"alto":2.2},{"az":35,"el":8,"centro":[0,0.95,0],"alto":2.2}]'; O='{"notte":0,"w":620,"h":900,"k":3}';;
 notte) V='[{"az":180,"el":14,"centro":[0,0.95,0],"alto":2.2},{"az":205,"el":14,"centro":[0,0.95,0],"alto":2.2},{"az":35,"el":8,"centro":[0,0.95,0],"alto":2.2}]'; O='{"notte":1,"w":620,"h":900,"k":3}';;
esac
banco/turno.sh node banco/guarda.mjs /prove/$G.glb prove/gambe_3_$1.png "$V" "$O"
