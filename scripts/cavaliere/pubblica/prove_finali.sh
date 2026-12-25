#!/bin/bash
# tutte le prove de «L'Ultimo Cero» sul modello che sta in gioco/assets/cavaliere, due per volta. Esiti in prove/fin_*.log, fine in prove/fin.fine
cd ../cav; T=banco/turno.sh
($T timeout 500 node gioco/strumenti/prova_motore.mjs > prove/fin_motore.log 2>&1; $T timeout 300 node gioco/strumenti/partita.mjs 1280 720 media > prove/fin_partita.log 2>&1) &
($T timeout 300 node gioco/strumenti/prova_ingressi.mjs > prove/fin_ingressi.log 2>&1; $T timeout 300 node gioco/strumenti/prova_ingressi.mjs tocco > prove/fin_tocco.log 2>&1; $T timeout 420 node gioco/strumenti/partita.mjs 844 390 bassa > prove/fin_partita_tel.log 2>&1) &
wait; echo fatto > prove/fin.fine
