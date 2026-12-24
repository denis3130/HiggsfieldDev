#!/bin/bash
# guarda.sh uscita: sei viste in three.js
cd "$(dirname "$0")/../.."; ./banco/turno.sh node banco/guarda.mjs ${2:-/ws/spento.glb} prove/$1.png '[{"az":0,"el":4,"centro":[0,1.0,0],"alto":2.2},{"az":40,"el":4,"centro":[0,1.0,0],"alto":2.2},{"az":180,"el":4,"centro":[0,1.0,0],"alto":2.2},{"az":0,"el":3,"centro":[0,1.70,0.05],"alto":0.62},{"az":-32,"el":3,"centro":[0,1.66,0.05],"alto":0.62},{"az":190,"el":8,"centro":[0,1.40,0],"alto":0.7}]' "{\"notte\":${3:-0},\"w\":640,\"h\":760,\"k\":3}" | tail -1
