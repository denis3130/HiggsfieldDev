#!/bin/bash
# giro.sh pezzi|stoffe|mosse|monta [nome]: rifà il cavaliere nell'ordine giusto, un passo per volta. Log in ../prove/giro_<passo>.log, fine in ../prove/giro_<passo>.fine
#   stoffe: gonnella, falda e coda (lento: da rifare solo se cambiano le mosse o il busto); poi SEMPRE pezzi, perché cinturone e fodero ci si appoggiano
#   pezzi:  busto, armi, fondina con le fiale     mosse: tutte le clip, nell'ordine in cui si leggono l'una con l'altra     monta: pelle, texture, clip, file del gioco
cd "$(dirname "$0")"; PY=${PY:-../../umano/v/bin/python}; [ -x "$PY" ] || PY=python3; T=../banco/turno.sh; mkdir -p ../prove; L=../prove/giro_$1.log; F=../prove/giro_$1.fine; : > $L; rm -f "$F"; t0=$(date +%s); N=${2:-cavaliere}
passo() { echo "== $*" >> $L; "$@" >> $L 2>&1 || { echo "ERRORE in: $*" >> $L; echo fallito > "$F"; exit 1; }; echo "   $(( $(date +%s) - t0 )) s" >> $L; }
case $1 in
  stoffe) passo $T $PY parti/stoffe.py;;
  pezzi) passo $T $PY parti/busto.py --no; passo $T $PY parti/armi.py --no; passo $T $PY parti/fondina.py;;
  mosse) for k in "mosse_passi.py salva" "mosse_schivate.py salva" mosse_leggeri.py mosse_pesanti.py mosse_fuoco.py mosse_fiale.py mosse_spento.py "mosse_salto.py salva" "mosse_lume.py salva"; do passo $T $PY ../anim/$k; done;;
  monta) passo $T $PY monta.py lato=2048 nome=$N; passo node ../gioco/strumenti/clip_leggero.mjs ../gioco/assets/$N/$N.json;;
  *) echo "giro.sh pezzi|stoffe|mosse|monta [nome]"; exit 2;;
esac
echo "fatto in $(( $(date +%s) - t0 )) s" >> $L; echo fatto > "$F"
