# STATO gruppo D (cap. 9–11 + chiusura: righe 14–17, 330,16 → 454,006 s)

Ultimo aggiornamento: 15/12 18:55 ora italiana.

FINALE d 330-454 — lavoro finito: 54 inquadrature scritte e controllate, nessun buco dal 330,16 al 454,006; `--secco 330:454` = 0 errori; `gta_copertura.py` = «copertura OK». Non tocco più niente.

## Set (sets/gta_d.js, guida in sets/ANCORE_d.md)
- Miei: `camera_hotel` (usato anche dal gruppo C), `reparto` (ospedale sicuro + corridoio verso la luce), `covo` (hacker), più gli oggetti `crea…` (manette, tessera, scatoloni, cartellina, megafono, busta, valigetta, trofeo, coriandoli, torri di soldi, portatile, negozio, icone).
- Condivisi usati con alias (film.js costruisce un solo oggetto per nome, in ordine a, b, c, d: l'alias è lo stesso oggetto del proprietario): `strada_d` (A), `banco_d` (A), `tribunale_d` e `podio_d` (B), `albergo` e `ufficio` (Guè).
- Nessun file degli altri toccato. Una sola correzione in memoria, in cap/d.js: `alzaOttone` (vedi «Punti deboli»); poiché `banco_d` è lo stesso oggetto di `banco`, vale anche per i fermi degli altri gruppi sul tavolo.

## Inquadrature (cap/d.js: 54, 330,16 → 454,006 s, senza buchi)
Inizi (s):
  330.16, 332.12, 333.92, 335.62, 337.98, 339.98, 341.24, 342.80, 344.47
  345.70, 347.78, 352.38, 354.30, 355.36, 357.64, 359.98, 361.34, 363.72
  364.85, 365.88, 367.22, 370.35, 372.98, 374.30, 375.38, 377.14, 378.60
  380.40, 382.58, 384.52, 387.62, 390.25, 391.55, 394.45, 396.10, 397.90
  399.60, 401.90, 404.32, 407.66, 410.16, 412.02, 414.02, 416.40, 419.84
  422.01, 424.28, 426.94, 431.08, 436.12, 438.98, 441.00, 445.40, 447.51 (scheda finale, fino a 454,006)
- Cap. 9 (riga 14, 330,16 → 382,58): strada di notte con l'hotel e la volante (Settembre 2022), covo con tre hacker, manette sul banco accanto al portatile con l'allarme, hotel assegnato dalla polizia, reception, camera con TV/telefono/chiavetta/portatile e i filmati che volano via; tribunale (avvocata, giuria, ragazzo nel recinto, giudice col martello), torre di banconote, reparto chiuso (porta pesante, spia rossa, calendario senza data), calendario del 23 novembre 2026 e insegna «GTA 6», «7 ANNI», croci sul calendario, rilascio (spia verde) e corridoio verso la luce fino al bianco.
- Cap. 10 (riga 15, 382,58 → 407,66): strada davanti alla sede al tramonto (Ottobre 2025), otto persone con gli scatoloni, ufficio con la cartellina «RISERVATO», corteo con la sindacalista e il megafono, portavoce al leggio tra i flash, aula di Glasgow, busta sigillata sul banco.
- Cap. 11 (riga 16, 407,66 → 436,12): calendario che gira sul 19, fila di ragazzi davanti al negozio di notte («13 ANNI»), saracinesca e neon «GTA 6», ufficio col dirigente, torri di soldi, coppa e coriandoli, podio, analista col grafico a barre, carrellata nella via coi sei cartelloni che si accendono.
- Chiusura (riga 17 + coda, 436,12 → 454,006): titolo nella via accesa, sei cartelloni col «?», cinque scatole di giochi col fumetto dei commenti («PROSSIMO VIDEO?»), «Iscriviti per non perderlo», scheda finale che scende verso l'insegna e sfuma in nero negli ultimi 0,6 s (film.js).
- Regole rispettate (REGIA.md): una immagine per frase, 0,9–6,5 s (mediana 2,3), camera A≠B in ogni inquadratura, persone intere e lontane, primi piani solo sugli oggetti, niente violenza, niente marchi o copertine vere (i nomi solo come scritte nel nostro carattere dove li dice la voce), numeri e date a schermo solo quelli detti dalla voce, persone non pubbliche solo con etichette («Hacker», «Sindacato», «Portavoce»), sottotitoli (y ≈ 945) e angolo in alto a sinistra liberi, scritte centrate a y ≥ 290.

## Controlli fatti
- `--secco 330:454` (ultima prova alle 18:53, con A, B e C già finali): 3720 fotogrammi, 0 errori; nessuna camera in testa o muro.
- `python3 rr/gta_copertura.py vite-gta`: 183 inquadrature, film di 454,0 s, mediana 2,3 s, minima 0,9, massima 6,5; 95 frasi, 0 frasi lunghe senza cambio di inquadratura; «copertura OK» (l'unico errore di caricamento è il solito `[404] /vite-gta/modelli/dati/pezzi.json`, innocuo).
- Fermo immagine a metà di 50 delle 54 inquadrature (sette giri, fogli di contatto) e ai confini: 382,6 (bianco verso il cap. 10), 407,7 (pagina del calendario), 436,2 (inizio chiusura), 453,9 (nero). Nessun fotogramma nero, nessun buco, nessuna camera dentro un muro.
- Ritoccate dopo averle viste e riguardate: esterno dell'hotel (337,98–339,98), calendario con «GTA 6» (la scritta non è più coperta), scatole della chiusura (sfondo oro, tavolo spento), fila dei cartelloni (camera a 2,7 m, alone ridotto), busta della sentenza (camera alta), corridoio finale (camera larga), etichetta K6b.

## Punti deboli noti (nessuno è un errore)
- ~403 s (tribunale, folla): la pillola «Rockstar» passa un po' sopra la testa di un pupazzo della seconda fila.
- ~428,6 s (Take-Two e analisti): l'etichetta «Analisti» tocca appena una torre di soldi; leggibile.
- 368,9–372,7 s: il calendario di novembre 2026 mostra «2026» circa 1 s prima che la voce lo dica (la data intera è detta in 1,6 s): lasciato così.
- 441–445,4 s (scatole dei giochi col fumetto): è l'inquadratura più scura del gruppo (sfondo oro in basso, `luce` 1,8, `espo` 1,0); le scatole e il «?» si leggono. Se serve schiarirla: alzare `luce` e schiarire la tavolozza in `chiusura()`, inquadratura C3 (non provato).
- Esterno dell'hotel (337,98–339,98): i due personaggi sono piccoli (pupazzi di 1 m visti dall'altra parte della strada) ma interi, e la facciata col neon «HOTEL» è tutta in quadro. La hall accesa mostra sagome decorative (volute del set A).
- Il tavolo del banco aveva il bordo d'ottone «a scalini» (z-fighting tra le strisce e il piano nero, causa vera; non era acne d'ombra): riparato da cap/d.js con `alzaOttone` (strisce alzate di 1,5 mm e spinte in fuori, niente ombre ricevute). Se un altro gruppo usa una propria copia del banco (non l'alias) il difetto può restare ai margini del quadro, da vicino.
- Scala: i pupazzi adulti sono alti circa 1,0 m, non 1,7–1,85 (già corretto in REGIA.md/RICHIESTE.md dal gruppo A); i miei set sono costruiti così.

## Come rifare i controlli (da /home/user/lavoro3d, un solo render alla volta)
```
node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --secco 330:454 2>&1 | grep -E "prova a vuoto|ERRORE|cap/d\.js|camera non|Error|set «" | grep -v 404
python3 rr/gta_copertura.py vite-gta
node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --at 338.8,356.6,371.6,407.7,428.6,442.2   # fermi in out/vite-gta/stills/t<t>.png
```
Se un'inquadratura lancia un errore a metà rendering il film non si ferma: nel log compare una riga `cap/d.js [nome] @t` (guardie `G()` su ogni prep).
