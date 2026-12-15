# Strumenti di rendering e controllo del film GTA

Copie degli script che stanno nella cartella di lavoro `/home/user/lavoro3d/rr/` (fuori dal repository: la cartella di lavoro
si perde se il contenitore viene ricreato). Per rimetterli al loro posto: `cp scripts/bivio/3d/vite-gta/rr/* /home/user/lavoro3d/rr/`.
`render.mjs` è la versione ritoccata il 15/12 (pezzi `--video-only` con x264 veryfast a 2 thread; `shootGuard` che rifà da solo i
fotogrammi col canvas 3D rimasto nero). Le procedure e le lezioni stanno nel punto «E'Calm» di `CLAUDE.md`.

- `gta_copie.sh SIGLA`: copia ferma del film (senza audio) in `vite-gta-SIGLA`, da cui si rende (così si può continuare a modificare il codice).
- `gta_pezzi.sh COPIA a:b …`: rende i pezzi in `out/vite-gta/pezzi/` (`WORKERS=1` e `nice -n 5` con tre corsie; salta i pezzi sani).
- `gta_dopo.sh PID registro pezzi…`: accoda dei pezzi a una corsia che sta per finire.
- `gta_controlla_pezzo.py`, `gta_trova_isolati.py` e `gta_controlla_nuovi.sh`: controllo di ogni pezzo finito (numero di fotogrammi, luminanza, fotogrammi neri o a metà neri isolati). `gta_trova_isolati.py` confronta ogni fotogramma con i vicini (errore quadratico a 160x90) e trova anche serie di 1–3 fotogrammi e i bordi del pezzo, a qualsiasi luminosità; i lampi voluti (es. i flash dei fotografi) si segnano in `out/vite-gta/pezzi/isolati_ok.txt` («range_0-30.mp4 570 583»).
- `gta_ripara_pezzo.py PEZZO INDICE…`: ripara fotogrammi neri con la media dei due vicini; una serie di fila si indica `a-b` (sfumatura lineare tra il fotogramma prima e quello dopo). L'originale resta in `out/cmp/`.
- `gta_finale.sh USCITA.mp4`: unisce i pezzi decodificandoli in un solo x264 con `vite-gta/audio/mix.wav` (13.620 fotogrammi).
- `gta_controlla_unione.py unito.mp4 pezzi…`: controlla che alle giunture non ci siano scarti.
- `gta_copertura.py`, `gta_luce.py`, `gta_foglio_utente.py`, `prova_cam.mjs`: copertura delle inquadrature, luminosità, fogli per l'utente, fermi immagine puliti.
