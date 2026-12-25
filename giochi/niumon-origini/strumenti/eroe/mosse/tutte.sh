# rifa' tutto: pose, corse, colpi, schivate, gesti, spalle  (circa 50 s)
S=/tmp/claude-0/s/894799763055/scratchpad; P=$S/eroe/ve/bin/python; cd $S/eroe/mosse_n; $P guardia.py rifai zitta > log_g.txt 2>&1; $P mosse.py tutte > log_m.txt 2>&1
( $P mosse_a.py combo affondo colpo_caricato montante > log_a.txt 2>&1 ) & ( $P mosse_a.py giudizio parata para estrae > log_a2.txt 2>&1; $P mosse_b.py > log_b.txt 2>&1 ) & ( $P mosse_c.py > log_c.txt 2>&1 ) & ( $P mosse_d.py > log_d.txt 2>&1 ) & wait
$P spalle.py > log_s.txt 2>&1; grep -h "ERRORE\|Error" log_*.txt; ls gioco2 | wc -l
