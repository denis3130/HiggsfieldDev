#!/bin/bash
# Tutta la luce dell'ospedale dall'inizio alla fine. Ogni passo si puo' rifare da solo: basta togliere il suo file «fatto_…» dalla cartella di lavoro.
#   strumenti/luce/tutto.sh [scena.blend] [lavoro] [uscita]        FILI=4 QUALITA=prova|buona|finale DENSITA=40 STANZE=a,b (solo queste nell'uscita)
tutto() {  # dentro una funzione: bash la legge intera prima di partire, e il file si puo' cambiare mentre gira
  set -e
  QUI=$(cd "$(dirname "$0")" && pwd); S=${1:-/opt/lab/guscio/ospedale.blend}; L=${2:-/opt/lab/luce/lavoro}; U=${3:-$QUI/../../assets/mondo}; F=${FILI:-2}; PY=${PYTHON:-/opt/blender/venv/bin/python}
  if [ "${QUALITA:-finale}" = prova ]; then R="--diretta 36 --raggi 100 --raggi_blocchi 64 --raggi_fini 256 --raggi_vertici 256"; RS="--raggi_sonde 1024"; elif [ "$QUALITA" = buona ]; then R="--diretta 64 --raggi 256 --raggi_blocchi 128 --raggi_fini 768 --raggi_vertici 512"; RS="--raggi_sonde 4096"; else R="--diretta 100 --raggi 324 --raggi_blocchi 128 --raggi_fini 1024 --raggi_vertici 768"; RS="--raggi_sonde 4096"; fi
  bash "$QUI/attrezzi.sh"; mkdir -p "$L" "$U"; T0=$(date +%s)
  [ -n "$(find "$L" -name indice.json -newer "$S" 2>/dev/null)" ] || rm -f "$L"/fatto_*   # scena cambiata: si rifa' tutto
  passo() { local n=$1; shift; if [ -e "$L/fatto_$n" ]; then echo "$n: gia' fatto"; return; fi; local t=$(date +%s); pesante $PY -I "$QUI/cuoci.py" "$@"; touch "$L/fatto_$n"; echo "== $n: $(( $(date +%s) - t )) s"; }
  passo prepara prepara "$S" "$L" --densita ${DENSITA:-40}
  passo luce luce "$L" --fili $F $R
  passo sonde sonde "$L" --fili $F $RS --sonda ${SONDA:-.5}
  passo rifinisci rifinisci "$L" "$U" --fili $F --stanze "$STANZE"
  passo esporta esporta "$L" "$U" --stanze "$STANZE"
  echo "tutto in $(( ($(date +%s) - T0) / 60 )) minuti"
}
tutto "$@"; exit
