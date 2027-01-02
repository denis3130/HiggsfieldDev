#!/bin/bash
# coda.sh PROGRAMMA LAVORI LOG : aspetta che il modello che gira adesso abbia finito, poi parte (uno alla volta: la memoria non basta per due)
QUI="$(cd "$(dirname "$0")" && pwd)"; CASA="${FOTO_VERA:-$HOME/foto_vera}"
while pgrep -f "/(klein|zimage)[.]py" >/dev/null; do sleep 2; done
exec "$CASA/v/bin/python" -I "$QUI/$1" "$2" </dev/null > "$3" 2>&1
