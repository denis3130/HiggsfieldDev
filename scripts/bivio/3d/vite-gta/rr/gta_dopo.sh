#!/bin/bash
# gta_dopo.sh PID LOG pezzi...: aspetta che il processo PID (una corsia di rendering) finisca e poi fa partire i pezzi indicati dalla copia r2.
# Serve a non lasciare vuota una corsia mentre io sto facendo altro.
pid=$1; log=$2; shift 2
while kill -0 "$pid" 2>/dev/null; do sleep 10; done
cd /home/user/lavoro3d
echo "parto $* $(TZ=Europe/Rome date +%H:%M:%S)" > "$log"
WORKERS=1 nice -n 5 bash rr/gta_pezzi.sh vite-gta-r2 "$@" >> "$log" 2>&1
