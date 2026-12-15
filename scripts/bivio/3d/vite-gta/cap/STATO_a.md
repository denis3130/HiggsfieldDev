# STATO gruppo A (hook, introduzione, cap.1 Dundee 1997, cap.2 2003, loop 1: 0 → 87,38 s)

**FINALE a 0-87** — 15/12, ore 17:55 ora italiana (fork del gruppo A).

## Cosa c'è, tutto nel repository
- `cap/a.js`: 40 inquadrature che coprono 0 → 87,38 s (= T0 della riga 5) senza buchi. Controlli fatti sul film vero `vite-gta`: `python3 rr/gta_copertura.py vite-gta` → nessun problema sotto 87,4 s (i problemi che elenca sono di altri gruppi: l'inquadratura cortissima a 365,1 s, il buco dopo 382,58 s e l'ultima inquadratura lunga 73,6 s del set «reparto»); `node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --secco 0:90` → «prova a vuoto 2700 fotogrammi: 0 errori».
- `sets/gta_a.js`: `banco` e `strada` (condivisi), `hotel`, `studio97`, `lord` e tutti gli oggetti (giornale, scatolaGioco, pilaBanconote / banconota / monete, timbro, calendario, martelletto, disco, pannello, cartella, scatoloneLicenziato, piedistallo, bottoneRosso, leggio). Guida con ancore e opzioni: `sets/ANCORE_a.md`.

## Le inquadrature (secondi del film)
| tempo | cosa |
|---|---|
| 0 – 11,26 | HOOK (5): gru sulla via verso la finestra accesa dell'hotel · il ragazzo sul letto davanti alla TV · primo piano della chiavetta · l'auto della polizia con l'agente · il ragazzo si volta (luce rossa, polizia a 0,33) |
| 11,26 – 28,28 | INTRODUZIONE (9): il muro di scatole col contatore «373.841.659 COPIE» · tavolo con i giornali · giudice col martelletto · senatrice al leggio con i lampi · giornali che volano · ventaglio di giornali dall'alto · timbro «ACCUSA» con l'impronta · scatolone di chi è stato licenziato · piedistallo |
| 28,28 – 61,60 | CAP. 1, DUNDEE 1997 (15): calendario e scatola rosa · studio97 largo · monitor a tubo · la fuga vista dall'alto · la scatola che dondola · Camera dei Lord larga · il lord in piedi («vietarne») · i due creatori · il PR che dirige i giornali · pillola «Max Clifford» · cartellone «PUBBLICITÀ» · stretta di mano con le banconote · pioggia di giornali e muro · giornale gigante «SCANDALO!» (colpo con scossa a 57,04) · il calendario che gira (1997, pagine vuote, 2003) |
| 61,60 – 78,96 | CAP. 2, 2003 (7): calendario 2003 e scatola verde acqua · grattacieli e taxi · villette con palme e protesta · pannello «DIALOGO» (testo oscurato, mai stampato) · la folla che sfila · cartella «CAUSA» e martelletto · il dirigente che cancella la frase (pillola «Take-Two») |
| 78,96 – 87,38 | LOOP 1 (4): il disco che gira · avvicinamento al disco («San Andreas») · il modder col disco in mano · il bottone rosso premuto a «accenderlo» con il lampo bianco |

## Controllato a grandezza piena
Mani (martelletto, leggio, tastiere, disco, bottone: il pugno ora poggia sulla cupola), pose, nessun pupazzo che spunta dalle scrivanie, nessuna camera dentro le teste (`--secco`), luci (giornali non più bruciati, polizia a 0,33, disco e cornici opachi, studio97 con scrivanie e sedie chiare).

## Punti deboli (da guardare solo se avanza tempo)
- Il pannello «DIALOGO» ha le barre oscurate disegnate come rettangoli col bordo chiaro su fondo scuro: si leggono come testo coperto, ma non sono barre piene.
- Le folle (D3, D6) sono di spalle e senza facce, di proposito.
- Il disco è color crema/rosa, quasi opaco (l'arcobaleno si vede poco): era la cura contro il bagliore a tutto schermo.
- C9: il PR che dirige con le braccia incrociate sopra la testa è una posa strana a piccola scala.
- A 55,0 e 60,8 s c'è un lampo di luce vicino all'angolo in alto (il vertice del fascio di luce): non copre i sottotitoli.

## Per rifare le prove
- Fermi immagine del film vero: `cd /home/user/lavoro3d && node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --at 3.0,33.0,41.5,86.0` (poi `out/vite-gta/stills/t<tempo>.png`). Un solo render alla volta (circa 2,5 GB di memoria per pagina).
- Film privato del solo gruppo A (0–87,4 s): `--film vite-gta-a`; il suo `cap/a.js` è una copia, dopo ogni modifica va rimessa nel repository con `cp /home/user/lavoro3d/vite-gta-a/cap/a.js /home/user/HiggsfieldDev/scripts/bivio/3d/vite-gta/cap/a.js`.
- Copertura: `python3 rr/gta_copertura.py vite-gta` · prova a vuoto: `--secco 0:90`.
