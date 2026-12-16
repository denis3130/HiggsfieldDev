#!/bin/bash
# Uso: render_loop.sh <film> <variante> <formato> [lavoratori]
#   es.: render_loop.sh loop-pioggia calda 4k 2
# Va lanciato dalla cartella di lavoro (quella con rr/, node_modules/ e la cartella del film).
# Scrive out/stock/<film>_<variante>_<formato>.mp4 (H.264 yuv420p, 30 fps, senza audio) e un fermo immagine JPG.
set -euo pipefail
FILM="$1"; VAR="$2"; FMT="${3:-16x9}"; WORKERS="${4:-2}"
mkdir -p out/stock
export FILM_QUERY="v=${VAR}"
export ENC_PRESET="${ENC_PRESET:-medium}" ENC_THREADS="${ENC_THREADS:-2}"
rm -f "out/${FILM}"/video*.mp4
node rr/render.mjs --film "$FILM" --format "$FMT" --fps 30 --noblur --video-only --workers "$WORKERS"
SRC=$(ls -t "out/${FILM}"/video*.mp4 | head -1)
OUT="out/stock/${FILM}_${VAR}_${FMT}.mp4"
mv "$SRC" "$OUT"
ffmpeg -hide_banner -loglevel error -y -ss 6 -i "$OUT" -frames:v 1 -q:v 2 "out/stock/${FILM}_${VAR}_${FMT}.jpg"
ls -la "$OUT"
