# Strumenti di rendering e controllo del film GTA

Copie degli script che stanno nella cartella di lavoro `/home/user/lavoro3d/rr/` (fuori dal repository: la cartella di lavoro
si perde se il contenitore viene ricreato). Per rimetterli al loro posto: `cp scripts/bivio/3d/vite-gta/rr/* /home/user/lavoro3d/rr/`.
`render.mjs` è la versione ritoccata il 15/12 (pezzi `--video-only` con x264 veryfast a 2 thread; `shootGuard` che rifà da solo i
fotogrammi col canvas 3D rimasto nero: non serve contro il baco dei pixel NaN qui sotto, che torna nero a ogni rifacimento). Le
procedure e le lezioni stanno nel punto «E'Calm» di `CLAUDE.md`.

## Rendering e unione

- `gta_copie.sh SIGLA`: copia ferma del film (senza audio) in `vite-gta-SIGLA`, da cui si rende (così si può continuare a modificare il codice).
- `gta_pezzi.sh COPIA a:b …`: rende i pezzi in `out/vite-gta/pezzi/` (`WORKERS=1` e `nice -n 5` con tre corsie; salta i pezzi sani).
- `gta_dopo.sh PID registro pezzi…`: accoda dei pezzi a una corsia che sta per finire.
- `gta_finale.sh USCITA.mp4`: unisce i pezzi decodificandoli in un solo x264 con `vite-gta/audio/mix.wav` (13.620 fotogrammi).
- `gta_controlla_unione.py unito.mp4 pezzi…`: controlla che alle giunture non ci siano scarti.
- `gta_copertura.py`, `gta_luce.py`, `gta_foglio_utente.py`, `prova_cam.mjs`: copertura delle inquadrature, luminosità, fogli per l'utente, fermi immagine puliti.

## Controllo di ogni pezzo finito (`gta_controlla_nuovi.sh` li fa tutti e ricorda i sani in `controllati.txt`)

- `gta_controlla_pezzo.py PEZZO [attesi]`: numero di fotogrammi, luminanza minima/mediana/massima, sbalzi isolati.
- `gta_trova_isolati.py`: confronta ogni fotogramma con i vicini (errore quadratico a 160x90 in grigio): serie di 1–3 fotogrammi fuori posto, bordi del
  pezzo, e tratti di fotogrammi di fila quasi tutti neri (oltre 0,62 di pixel a 0–1) che entrano e escono di colpo (un glitch dà 0,77–0,95, le scene buie volute
  arrivano a 0,50 e si scuriscono piano). I lampi voluti (flash dei fotografi, tagli all'ultimo fotogramma) si segnano in `out/vite-gta/pezzi/isolati_ok.txt`
  («range_0-30.mp4 570 583  # commento»).
- `gta_trova_macchie.py`: il controllo blocco per blocco (10x10 su 160x90) per le macchie scure o chiare in una sola parte dell'immagine, per serie di 1–8
  fotogrammi di fila; trova anche quello che sposta poco l'errore medio. Usa lo stesso `isolati_ok.txt`.

## Il fotogramma nero: causa e cura (15/12/2026)

- **Sintomo.** Ogni tanto un fotogramma (a volte 5 di fila, a volte nero solo in parte) esce col canvas 3D tutto nero: restano solo testi, carte e linea del
  tempo. Succede a tempi esatti: rifare lo stesso istante con `render.mjs --at` lo rifà nero (il `shootGuard` non serve), a ±4 ms torna buono.
- **Causa.** Un solo pixel NaN nel disegno 3D: un filo sottilissimo (il cavo di una lampada, raggio 3 mm, a 240,5 s: 75 pixel in una colonna) o il bordo di una
  superficie (un pixel a 379,5 s e a 388,233 s). Il bagliore (UnrealBloomPass, mezza precisione) spalma il NaN su tutto il fotogramma. Con l'occlusione, la
  profondità di campo o il colore da film spenti resta nero: il NaN è già nel disegno. Trovato con `pixel_nan.mjs`.
- **Cura (in `lib/gl.js`).** Un passaggio `pulisciPass` subito dopo il disegno sostituisce i pixel non finiti con la media dei vicini buoni (5×5); gli altri pixel passano
  uguali. È nella copia `vite-gta/lib/gl.js` e in `vite-gta-r2/lib/gl.js`; i film più vecchi hanno la loro `lib/gl.js` senza la cura (copiarla se serve).
- **Ripararne uno già reso.** Il pezzo `a:b` ha il fotogramma `i` al tempo `t = a + i/30`. Si rifà il fotogramma vero con la `gl.js` curata
  (`node rr/render.mjs --film vite-gta-r2 --format 16x9 --fps 30 --workers 1 --at t1,t2,…`) e si mette con
  `gta_ripara_pezzo.py PEZZO INDICE=out/vite-gta-r2/stills/t….png` (riparte dall'originale in `out/cmp/*.orig.mp4`). Senza fotogramma vero
  resta la sfumatura tra i vicini (`INDICE` o `a-b`), che per animazioni veloci si vede doppia.
- **Strumenti di diagnosi** (aprono il film una volta sola, `--workers` non serve):
  `pixel_nan.mjs FILM T` (disegna la sola scena su un bersaglio a virgola mobile e dice dove sono i pixel non finiti),
  `scansiona_nan.mjs FILM T1,T2,…` (cerca matrici, luci e materiali non finiti nella scena disegnata),
  `biseca_nero.mjs FILM T [percorso]` (nasconde un figlio della scena per volta e dice quale fa tornare viva l'immagine),
  `ispeziona_oggetto.mjs FILM T percorso` (descrive geometria, materiale e luci di un oggetto).
- **Dopo la cura** ci si aspetta zero fotogrammi neri; i controlli restano comunque (`gta_trova_isolati.py`, `gta_trova_macchie.py`) perché un baco nuovo
  esce solo in questo modo.
