# Strumenti di rendering e controllo del film GTA

Copie degli script che stanno nella cartella di lavoro `/home/user/lavoro3d/rr/` (fuori dal repository: la cartella di lavoro
si perde se il contenitore viene ricreato). Per rimetterli al loro posto: `cp scripts/bivio/3d/vite-gta/rr/* /home/user/lavoro3d/rr/`.
`render.mjs` è la versione ritoccata il 15/12 (pezzi `--video-only` con x264 veryfast a 2 thread; `shootGuard` che rifà da solo i
fotogrammi col canvas 3D rimasto nero). Le procedure e le lezioni stanno nel punto «E'Calm» di `CLAUDE.md`.

- `gta_copie.sh SIGLA`: copia ferma del film (senza audio) in `vite-gta-SIGLA`, da cui si rende (così si può continuare a modificare il codice).
- `gta_pezzi.sh COPIA a:b …`: rende i pezzi in `out/vite-gta/pezzi/` (`WORKERS=1` e `nice -n 5` con tre corsie; salta i pezzi sani).
- `gta_dopo.sh PID registro pezzi…`: accoda dei pezzi a una corsia che sta per finire.
- `gta_controlla_pezzo.py` e `gta_controlla_nuovi.sh`: controllo di ogni pezzo finito (fotogrammi, luminanza, fotogrammi neri isolati).
- `gta_ripara_pezzo.py PEZZO INDICE…`: ripara un fotogramma nero con la media dei due vicini.
- `gta_finale.sh USCITA.mp4`: unisce i pezzi decodificandoli in un solo x264 con `vite-gta/audio/mix.wav` (13.620 fotogrammi).
- `gta_controlla_unione.py unito.mp4 pezzi…`: controlla che alle giunture non ci siano scarti.
- `gta_copertura.py`, `gta_luce.py`, `gta_foglio_utente.py`, `prova_cam.mjs`: copertura delle inquadrature, luminosità, fogli per l'utente, fermi immagine puliti.
