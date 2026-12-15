#!/bin/bash
# gta_controlla_uno.sh PEZZO.mp4: controlla un pezzo di out/vite-gta/pezzi/ con gta_controlla_pezzo.py (fotogrammi, luminanza, sbalzi), gta_trova_isolati.py
# (fotogrammi isolati e tratti neri) e gta_trova_macchie.py (macchie in una parte dell'immagine); se passa tutti e tre lo ricorda in controllati.txt.
# Stampa il resoconto in un colpo solo (si può lanciare in parallelo, vedi gta_controlla_nuovi.sh).
cd /home/user/lavoro3d/out/vite-gta/pezzi || exit 1
f=$1
[ -s "$f" ] || exit 0
ffprobe -v error "$f" >/dev/null 2>&1 || { echo "$f ancora in scrittura o rotto"; exit 1; }
a=${f#range_}; a=${a%.mp4}; s=${a%-*}; e=${a#*-}
n=$(( (e - s) * 30 ))
r=$(python3 /home/user/lavoro3d/rr/gta_controlla_pezzo.py "$f" $n 2>&1)
r2=$(python3 /home/user/lavoro3d/rr/gta_trova_isolati.py "$f" 2>&1)
r3=$(python3 /home/user/lavoro3d/rr/gta_trova_macchie.py "$f" 2>&1)
esito=DA_CONTROLLARE
if echo "$r" | tail -1 | grep -qx OK && echo "$r2" | tail -1 | grep -qx "nessun fotogramma isolato" && echo "$r3" | tail -1 | grep -qx "nessuna macchia"; then
  echo "$f" >> controllati.txt; esito=OK
fi
printf '=== %s: %s\n%s\n%s\n%s\n' "$f" "$esito" "$(echo "$r" | tail -4)" "$(echo "$r2" | tail -6)" "$(echo "$r3" | tail -6)"
