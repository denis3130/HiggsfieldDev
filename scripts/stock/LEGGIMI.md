# Clip loop per i siti stock (16/12/2026)

Motore per sfondi in loop da vendere sui siti stock (vedi `data/guadagni/stock_loop.md` per regole, titoli e parole chiave).

- `loop-pioggia/`: film in canvas 2D (niente WebGL: un fotogramma 4K costa circa un secondo), funzione pura del tempo (`window.seek(t)`,
  `window.filmReady`, contratto di `render.mjs`). 20 secondi; ogni cosa che si muove è periodica con periodo 20 s (un numero intero di giri), quindi
  l'ultimo fotogramma continua nel primo. Dentro: città in bokeh (dischi additivi con scintilla lenta), auto con fari e fanali che attraversano lo
  schermo, tre semafori (le fasi sono scelte perché nessuno cambi colore nel punto di giro), vetro con gocce a lente (mostrano la scena nitida
  capovolta), gocce che scendono con partenze e fermate, scie sottili che sfumano, gocce lasciate lungo il percorso, bagliore, vignetta, grana
  (deterministica sul numero di fotogramma). Nessun file esterno, nessuna immagine di altri.
  Varianti con `?v=`: `calda` (strada di notte), `alba` (ora blu), `neon` (viola e blu). Ogni variante ha un seme diverso per luci e gocce.
- `render_loop.sh <film> <variante> <formato> [lavoratori]`: dalla cartella di lavoro (`/home/user/lavoro3d`, con `rr/`, `node_modules/` e il film)
  fa il rendering con `rr/render.mjs --video-only` e scrive `out/stock/<film>_<variante>_<formato>.mp4` (H.264 High, yuv420p, 30 fps, senza audio) più
  un fermo immagine JPG. 4K con 2 lavoratori: circa 14 minuti a clip da solo (0,7 fotogrammi al secondo, circa 40 MB); la prima versione, con le scie
  ancora dure, faceva 1,9 fotogrammi al secondo (5,7 minuti): la sfumatura delle scie (`filter: blur`) su ogni goccia che scende costa molto a 4K.
  Più clip insieme: ogni render ha bisogno di una cartella-collegamento sua (`ln -sfn .../scripts/stock/loop-pioggia loop-pioggia-b`) perché l'uscita
  è `out/<film>/video_<formato>.mp4`, uguale per tutte le varianti; poi si rinomina il file. Una pagina 4K pesa circa 0,5 GB e un render intero
  circa 3,5 GB: tre insieme stanno nel tetto di memoria (10,4 GB usati), ma la CPU è satura (carico 6–7 su 4 core). Il 16/12 le tre clip sono
  uscite in 34,5 minuti invece dei 43 in fila (18,4 / 20,7 minuti a clip con la macchina divisa). Per far finire prima una clip si abbassa la
  priorità dell'altra con `renice -n 10` sui suoi processi, per PID.
- `rr/render.mjs`, `rr/pw.mjs`: copie del renderer (aggiunti il formato `4k` = 3840×2160 e la variabile `FILM_QUERY`, che passa parametri alla pagina,
  per esempio `FILM_QUERY=v=neon`). Il film va messo nella cartella di lavoro (`ln -s .../scripts/stock/loop-pioggia loop-pioggia`) e ha bisogno di un
  `beats.json` minimo (c'è).
- `verifica_loop.py video.mp4`: confronta il salto fra l'ultimo e il primo fotogramma con i salti normali. Un loop buono sta sotto 1,25 volte il
  massimo normale. Il 16/12 la prima versione dava 1,23: un semaforo passava da rosso a verde esattamente nel punto di giro (un evento vero del suo
  ciclo, non un errore del film, ma con la stessa scena ripresa dall'inizio sembra uno stacco); spostate le fasi. Risultati finali dei tre file 4K:
  calda 1,18, alba 1,05, neon 1,03 volte il massimo normale (tutti "LOOP OK"). Su calda la differenza in più è diffusa su tutta l'immagine e non
  un oggetto che salta (anche il passo 0→1 è più alto del normale: il primo fotogramma è il fotogramma chiave del codificatore, con un rumore di
  compressione diverso); i punti in movimento della differenza sono solo auto e gocce, come in ogni altra coppia di fotogrammi.

Regole del 16/12 per questo materiale: niente loghi, marchi o persone; niente suoni (le clip vanno senza audio); la dichiarazione IA sul sito stock la
decide l'utente (il codice l'ha scritto un'IA: consigliata la spunta su Adobe Stock; Shutterstock e Pond5 non si usano).
