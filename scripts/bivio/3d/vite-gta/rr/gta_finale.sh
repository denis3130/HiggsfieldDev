#!/bin/bash
# gta_finale.sh <uscita.mp4>: «Il lato oscuro di GTA» finito. Decodifica i 17 pezzi di out/vite-gta/pezzi/ uno dopo l'altro e manda i
# fotogrammi (senza nessuna conversione di colore) in un solo x264 con l'audio definitivo (vite-gta/audio/mix.wav, fatto da mix_gta.py):
# crf 20 con al massimo 6 Mbit/s (il file deve stare sotto i 400 MiB), AAC 256k. I tempi li fa il numero dei fotogrammi, quindi non ci sono
# giunture di pacchetti da far tornare (l'unione dei file con -c copy dava un avviso sui tempi). Alla fine controlla che i fotogrammi
# siano 454 s x 30 = 13620. Si cambia con CRF=, MAXRATE=, PRESET=; per le prove R= (elenco dei pezzi), ATTESI= e AUDIO=.
set -e
set -o pipefail
mkdir -p /home/user/lavoro3d/out/vite-gta/finale
cd /home/user/lavoro3d/out/vite-gta/finale
OUT=${1:?uscita}
R=${R:-"0:30 30:60 60:90 90:120 120:150 150:180 180:210 210:240 240:270 270:300 300:330 330:360 360:390 390:420 420:435 435:450 450:454"}
ATTESI=${ATTESI:-13620}
for r in $R; do
  a=${r%:*}; b=${r#*:}; f=../pezzi/range_${a}-${b}.mp4
  [ -s "$f" ] || { echo "manca $f"; exit 1; }
done
AUD=${AUDIO:-/home/user/lavoro3d/vite-gta/audio/mix.wav}
[ -s "$AUD" ] || { echo "manca l'audio $AUD"; exit 1; }
echo "codifico $(TZ=Europe/Rome date +%H:%M:%S)"
for r in $R; do
  a=${r%:*}; b=${r#*:}
  ffmpeg -nostdin -v error -i ../pezzi/range_${a}-${b}.mp4 -f rawvideo -pix_fmt yuv420p -
done | nice -n 5 ffmpeg -v error -y -f rawvideo -pix_fmt yuv420p -s 1920x1080 -r 30 -i - -i "$AUD" -map 0:v -map 1:a \
  -c:v libx264 -preset ${PRESET:-medium} -crf ${CRF:-20} -maxrate ${MAXRATE:-6}M -bufsize $((2*${MAXRATE:-6}))M -pix_fmt yuv420p -profile:v high \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "fatto $OUT $(TZ=Europe/Rome date +%H:%M:%S)"
n=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$OUT")
echo "fotogrammi $n (attesi $ATTESI)"
[ "$n" = "$ATTESI" ] || { echo "ATTENZIONE: il numero di fotogrammi non torna"; exit 1; }
ffprobe -v error -show_entries format=duration,size,bit_rate -of default=nw=1 "$OUT"
ffmpeg -hide_banner -nostats -i "$OUT" -map 0:a -af ebur128=peak=true -f null - 2>&1 | grep -A 12 "Summary" | grep -E "I:|LRA:|Peak:"
sz=$(stat -c %s "$OUT"); [ $sz -lt 419430400 ] && echo "peso $((sz/1048576)) MiB: si può mandare" || echo "ATTENZIONE: $((sz/1048576)) MiB, sopra i 400 MiB che si possono mandare"
