#!/bin/bash
# gta_controlla_nuovi.sh: controlla (gta_controlla_pezzo.py) i pezzi di out/vite-gta/pezzi/ non ancora controllati; ricorda i controllati in controllati.txt
cd /home/user/lavoro3d/out/vite-gta/pezzi || exit 1
touch controllati.txt
for f in range_*.mp4; do
  [ -s "$f" ] || continue
  grep -qx "$f" controllati.txt && continue
  ffprobe -v error "$f" >/dev/null 2>&1 || { echo "$f ancora in scrittura o rotto"; continue; }
  a=${f#range_}; a=${a%.mp4}; s=${a%-*}; e=${a#*-}
  n=$(( (e - s) * 30 ))
  r=$(python3 /home/user/lavoro3d/rr/gta_controlla_pezzo.py "$f" $n 2>&1)
  echo "$r" | tail -4
  echo "$r" | tail -1 | grep -qx OK && echo "$f" >> controllati.txt
done
