#!/bin/bash
# chiude il cavaliere senza candele, a lavori degli altri finiti: pezzi, mosse, montaggio, leggero. Un passo per volta: chiudi_cavaliere.sh pezzi|mosse|monta|spento
cd "$(dirname "$0")"; PY=../../umano/v/bin/python; L=../prove/chiudi_$1.log; : > $L; t0=$(date +%s)
giro() { echo "== $*" >> $L; "$@" >> $L 2>&1 || { echo "ERRORE in: $*" >> $L; echo fallito > ../prove/chiudi_$1.fine; exit 1; }; echo "   $(( $(date +%s) - t0 )) s" >> $L; }
case $1 in
  pezzi) giro ../banco/turno.sh $PY parti/busto.py; giro ../banco/turno.sh $PY parti/armi.py; giro ../banco/turno.sh $PY parti/fiale.py;;
  mosse) cd ..; for k in "mosse_fiale.py" "mosse_passi.py salva" "mosse_pesanti.py" "mosse_spento.py"; do echo "== $k" >> prove/chiudi_mosse.log; ./banco/turno.sh ../umano/v/bin/python anim/$k >> prove/chiudi_mosse.log 2>&1 || echo "ERRORE in $k" >> prove/chiudi_mosse.log; echo "   $(( $(date +%s) - t0 )) s" >> prove/chiudi_mosse.log; done; cd modello;;
  monta) giro ../banco/turno.sh $PY monta.py cavaliere lato=2048 nome=cavaliere; giro node ../gioco/strumenti/clip_leggero.mjs ../gioco/assets/cavaliere/cavaliere.json;;
  spento) giro spento/giro.sh 2048 cera; giro node ../gioco/strumenti/clip_leggero.mjs ../gioco/assets/spento/spento.json;;
esac
echo "fatto in $(( $(date +%s) - t0 )) s" >> $L; echo fatto > ../prove/chiudi_$1.fine
