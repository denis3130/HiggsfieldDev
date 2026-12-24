#!/bin/bash
# turno.sh comando...: al massimo 4 lavori pesanti insieme (4 processori per tutti), in fila per ordine d'arrivo. Usalo per Chromium, ffmpeg, Blender, script python lunghi.
exec 8>"/tmp/.cav_coda"; flock -w 1500 8 || { echo "turno: attesa troppo lunga"; exit 99; }
for i in $(seq 1 9000); do for k in 0 1 2 3; do exec 9>"/tmp/.cav_pesante_$k"; if flock -n 9; then exec 8>&-; export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 NUMBA_NUM_THREADS=${NUMBA_NUM_THREADS:-2}; "$@" 9>&-; exit $?; fi; exec 9>&-; done; sleep 0.1; done; echo "turno: attesa troppo lunga"; exit 99
