#!/bin/bash
# gta_controlla_nuovi.sh: controlla i pezzi di out/vite-gta/pezzi/ non ancora controllati con gta_controlla_pezzo.py (fotogrammi, luminanza,
# sbalzi) e gta_trova_isolati.py (fotogrammi isolati fuori posto, a qualsiasi luminosità); ricorda i pezzi sani in controllati.txt
cd /home/user/lavoro3d/out/vite-gta/pezzi || exit 1
touch controllati.txt
for f in range_*.mp4; do
  [ -s "$f" ] || continue
  grep -qx "$f" controllati.txt && continue
  ffprobe -v error "$f" >/dev/null 2>&1 || { echo "$f ancora in scrittura o rotto"; continue; }
  a=${f#range_}; a=${a%.mp4}; s=${a%-*}; e=${a#*-}
  n=$(( (e - s) * 30 ))
  r=$(python3 /home/user/lavoro3d/rr/gta_controlla_pezzo.py "$f" $n 2>&1)
  r2=$(python3 /home/user/lavoro3d/rr/gta_trova_isolati.py "$f" 2>&1)
  echo "$r" | tail -4
  echo "$r2" | tail -5
  if echo "$r" | tail -1 | grep -qx OK && echo "$r2" | tail -1 | grep -qx "nessun fotogramma isolato"; then echo "$f" >> controllati.txt; fi
done
