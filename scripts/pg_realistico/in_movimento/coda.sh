#!/bin/bash
# esegue una alla volta le righe di coda.txt (si possono aggiungere righe mentre gira)
QUI=$(cd "$(dirname "$0")" && pwd); cd "${MUOVI:-$HOME/in_movimento}"; . "$QUI/amb.sh"; touch coda.txt; i=0
while true; do i=$((i+1)); r=$(sed -n "${i}p" coda.txt); if [ -z "$r" ]; then i=$((i-1)); sleep 2; [ -f coda.stop ] && exit; continue; fi
 echo "$(date +%T) INIZIO $i: $r" >> coda.log; bash -c "$r"; echo "$(date +%T) FINE $i ($?)" >> coda.log; done
