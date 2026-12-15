#!/bin/bash
# gta_pezzi.sh FILM a:b ...: «Il lato oscuro di GTA» a pezzi (in out/vite-gta/pezzi/), dalla copia ferma FILM (vite-gta-r1, ...);
# se un pezzo c'è già ed è sano lo salta, così si riparte da dove si era fermato. WORKERS= (default 3). Al massimo 3 pezzi da 30 s per comando
# (un comando in background dura al massimo 2 ore: circa 28 minuti a pezzo con tre corsie in parallelo).
cd /home/user/lavoro3d
FILM=$1; shift
mkdir -p out/vite-gta/pezzi
for r in "$@"; do
  a=${r%:*}; b=${r#*:}; f=out/vite-gta/pezzi/range_${a}-${b}.mp4
  if [ -s "$f" ] && ffprobe -v error "$f" >/dev/null 2>&1; then echo "c'è già $f"; continue; fi
  rm -f "$f"; echo "pezzo $r $(TZ=Europe/Rome date +%H:%M:%S)"
  node rr/render.mjs --film $FILM --format 16x9 --video-only --fps 30 --workers ${WORKERS:-3} --range $r > out/gta_render_${a}.log 2>&1 || { echo "ERRORE nel pezzo $r"; tail -5 out/gta_render_${a}.log; exit 1; }
  f2=$(ls -t out/$FILM/range_${a}-${b}*.mp4 out/range_${a}-${b}*.mp4 out/*range*${a}-${b}*.mp4 2>/dev/null | head -1); [ -n "$f2" ] && mv "$f2" "$f"
  [ -s "$f" ] || { echo "manca l'uscita del pezzo $r"; exit 1; }
  echo "fatto $f $(TZ=Europe/Rome date +%H:%M:%S)"
done
echo "fatti $* $(TZ=Europe/Rome date +%H:%M:%S)"
