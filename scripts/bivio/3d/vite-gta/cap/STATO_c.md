# STATO gruppo C (cap. 5–8: righe 7–13, 194,6 → 330,1 s)

Ultimo aggiornamento: 15/12 18:12 ora italiana. **Lavoro finito: tutte le inquadrature scritte, controllate e senza errori.**

## Set (tutti pronti: sets/gta_c.js, guida sets/ANCORE_c.md)
- Miei: `casa`, `ny`, `torre`, `ufficio_notte`, `sandiego` + `tavoloFirme()` (il tavolino delle firme). Riusati: `strada` (A), `negozio` e `tribunale` (B), `camera_hotel` (D), `ufficio` e `tv` del Guè (sets/luoghi.js).
- Solo in memoria, a ogni fotogramma, nessun file degli altri toccato: nella strada il sole è spostato a sinistra (cap. 5; `update` lo rimette a posto da solo); nel set `tv` (lo usa solo il cap. 7) pedana, pavimento, poltrone e parete LED sono schiariti la prima volta che passa dal prep.

## Inquadrature (cap/c.js: 43, 194,62 → 330,10 s senza buchi)
Inizi (s): 
  194.62, 198.6, 201.9, 205.2, 207.6, 211.2, 213.5, 218.4, 221.4
  224.0, 226.9, 228.3, 230.6, 232.9, 235.2, 237.0, 240.0, 243.5
  246.0, 249.0, 251.4, 254.0, 258.1, 261.5, 265.4, 269.4, 272.7
  275.9, 277.9, 280.2, 284.5, 288.3, 291.9, 296.9, 301.2, 304.3
  306.9, 310.4, 313.4, 316.0, 319.4, 322.9, 324.9
- Nessuna inquadratura «di prova»: una immagine per frase, 2–5,2 s, ogni inquadratura ha camera A≠B (si muove). Persone intere e lontane, oggetti vicini; niente violenza; numeri e date a schermo solo quelli detti dalla voce (al Kmart la pagina del calendario dice «IL GIORNO DOPO», non «4»; 3 DICEMBRE, 12 ORE, 6 GIORNI SU 7, 100 ORE, 40.000+ / 16.000+ e ROYALTY fino a 150.000.000+ sono contatori che arrivano al numero detto).
- Schede luogo/anno: Australia 2014 (194,62–218,3), San Diego · gennaio 2010 (232,9–264,9), New York · ottobre 2018 (265,4–296,4), New York 2016 (296,9–315,9), New York 2018 (316,0–322,9). Nel Loop 3 nessuna scheda (la linea del tempo resta al 2018: la prima scheda del gruppo D è «Inghilterra · settembre 2022»).

## Luce (REGIA: media 45–120 su 255, niente metà immagine nera, volti leggibili)
- Tabella `LUCI` dentro `inquadrature()` di cap/c.js: per ogni set `espo` (esposizione), `fill` (luce che segue la camera), `buio` (vignetta, negativo = più chiara); le opzioni di una singola inquadratura vincono. Per cambiare la luce di un set basta quella riga.
- Misura sui 43 fermi a metà di ogni inquadratura (ultimo giro): media da 52,6 a 115,2; nessuno sotto 45 né sopra 120; nero (<18) sopra il 30% solo a 274,5 (primo piano di Dan Houser, 35%: parete di fondo, volto leggibile).
- Strada 200–206 s: mattina piena di sole (sole a sinistra, firmatari in fila davanti al tavolo e rivolti alla camera, nessuna nuca nera in primo piano), media 66–73.

## Controlli fatti
- `--secco 194:330`: 4080 fotogrammi, 0 errori. Scansione corretta camera-testa (aggiorna le matrici dei pupazzi): 0 collisioni, 0 teste entro 0,25 m oltre il limite.
- Guardato un fermo a metà di ogni inquadratura (11 fogli da 4) e di nuovo quelli ritoccati: strada, negozio, casa, San Diego (esterno e ufficio), ufficio di notte, ny, tv, torre, ufficio, tribunale, camera d'albergo.

## Punti deboli
- Da dietro la spalla al portatile (224,0, 226,9, 228,3, 237,0, 240,0): si vede la nuca (capelli castani) per tenere leggibile lo schermo e la lettera; i volti si vedono nelle altre.
- 249,0: solo orologio e calendario (nessuna persona) per tenere in primo piano 12 ORE e 6 GIORNI SU 7. 296,9: la torre che sale, senza persone.
- Ufficio di notte (246–295 s) volutamente più scuro (media 55–110, aloni forti dalle lampade); studio TV: il nero che resta è la parete di fondo blu notte.
- Se cambiano la luce del negozio (B) o della camera d'albergo (D), ritoccare `LUCI.negozio` / `LUCI.camera_hotel` in cap/c.js.

## Come si riprova (da /home/user/lavoro3d, un solo browser alla volta)
- Prova a vuoto: `node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --secco 194:330 2>&1 | grep -v "mancante\|404\|INQUADRATURE"` (deve dire «0 errori»).
- Fermi immagine: `node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --at 200.2,271.3,315.0` (escono in out/vite-gta/stills/); strisce: `--strip a:b:8 --name sc`.
- Controllo sintassi prima di ogni ritocco (un errore in cap/c.js blocca tutto il film): `cp cap/c.js /tmp/x_check.mjs && node --check /tmp/x_check.mjs`.
- Il `--secco` di film.js dà falsi «camera dentro la testa» quando la camera passa vicino a x≈0, z≈0 e non vede le collisioni vere (legge `p.testa.matrixWorld` senza aggiornare `p.g.matrixWorld`): la richiesta è in cap/RICHIESTE.md. Nei miei 194–330 l'ho evitato spostando la panoramica iniziale.

FINALE c 194-330
