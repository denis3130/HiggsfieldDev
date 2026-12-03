# Cieli in frantumi (nome provvisorio)

Picchiaduro anime 3D a squadre, 3 contro 3, per browser, PC e telefono. Gioco nuovo e separato da Voidrise.
Le meccaniche, i tempi e la struttura dei menu seguono la scheda dei due video di riferimento di Denis
(Dropbox `/Shorts/gioco picchiaduro/`, 1/12). Personaggi, arene, nomi, interfaccia e suoni sono **originali**:
dai video si prendono solo regole, tempi e ordine delle schermate.

Metodo: quello della guida Higgsfield «Claude Built a Dragon-Riding Game». Immagine di riferimento, poi un primo
round giocabile, poi giri con le note di Denis e i «critici» (prove automatiche con i numeri) prima di ogni consegna.

## Come si gioca
Apri `index.html` da un server statico (es. `python3 -m http.server` in questa cartella). Nessuna build.

| Azione | Tastiera (G1) | Tastiera (G2) | Gamepad | Tocco |
|---|---|---|---|---|
| Muoversi / saltare | A D / W (anche frecce e Spazio da solo) | frecce | levetta / croce | levetta a sinistra |
| Leggero (tienilo premuto = combo automatica) | J | Num1 | A | L |
| Medio / Forte | K / L | Num2 / Num3 | X / Y | M / F |
| Energia | U | Num4 | B | E |
| Scatto (vola contro l'avversario) | I | Num5 | RB | Scatto |
| Lampo (1 livello: appari alle sue spalle) | O, oppure K+L | Num6 | — | Lampo |
| Super (1 livello) / Ultra (3 livelli) | P / ; | Num9 / Num8 | RT / giù+RT | Super / Ultra |
| Aiuto 1 / 2 (tieni premuto = cambio) | Q / E | Num7 / Num0 | LB / LT | A1 / A2 |
| Pausa | Esc | Backspace | Start | II |

Parata: tieni la direzione opposta all'avversario.

## Cosa c'è dai video (scheda del 1/12)
- Squadre da 3, round unico, timer 300 fermo durante i filmati.
- Aiuti (il compagno entra, colpisce ed esce) e cambio (il ritratto scorre in alto).
- Scatto in volo che insegue: scoppio bianco ~15 fotogrammi, fermo ~14 fotogrammi se colpisce.
- Combo lunghe con lancio in aria e inseguimento, contatore e parole di lode.
- Barra super a livelli numerati (fino a 7).
- Vita: barra grande dell'attivo e due piccole dei compagni, con la parte recuperabile.
- Pronti / via ~40 fotogrammi; colpo pesante con zoom ~20 fotogrammi.
- K.O.: fermo con zoom ~55 fotogrammi, il perdente vola contro lo sfondo che si rompe, il prossimo entra
  con un filmato di ~1,2 s; K.O. finale con la scritta ~1,5 s e la posa di vittoria.
- Super grande: nero ~10 fotogrammi, poi 1,5–2 s di primi piani, poi l'impatto a tutto schermo.
- Menu: scelta di 3 lottatori con tipo di aiuto e colore, scelta dell'arena con «a caso» e musica, caricamento, VS.

## Struttura del codice (`js/`)
- `config.js`: tutti i numeri del bilanciamento e le mosse (fotogrammi, danni, spinte).
- `modelli.js`: i lottatori modellati di Voidrise (Ren e Kael, personaggi di Denis): carica i pacchetti json+bin+texture,
  calcola il fotogramma d'impatto di ogni animazione e mette la posa giusta per ogni stato e mossa (`Lotta.clipDi`).
- `lottatori.js`: il roster (Ren e Kael più i 6 lottatori fatti col codice, oggi fuori dal roster), corpi a superficie unica (forme morbide fuse e trasformate
  in maglia con il marching cubes, pesi delle ossa per vertice), pose con cinematica inversa, ritratti.
- `pose.js`: libreria delle pose. `lotta.js`: regole della lotta e filmati. `camera.js`: regia.
- `fx.js`: effetti. `input.js`: tastiera, gamepad, tocco. `ia.js`: computer. `audio.js`: suoni.
- `arene.js`: la lista delle arene (`ARENE`, nell'ordine del menu), `creaArena`, miniature dei menu, crepe del K.O.,
  `registraArena` (con cui ogni modulo aggiunge le sue arene) e il `KIT` di attrezzi comuni.
- `kit_dipinti.js`: `KIT_DIPINTI`, gli attrezzi delle arene dipinte (cielo su cupola, livelli dipinti su archi di
  cilindro, terreno con quota, veli di nebbia, particelle, rocce, tronchi, uccelli). Le immagini delle arene si dipingono
  col codice: ogni cartella ha il suo `pittura.py`, che usa la libreria `assets/arene_voidrise2/dipingi.py`.
- Le 14 arene, due per modulo. L'ordine del menu è l'ordine degli import in `main.js`. Ogni `pittura.py` è
  deterministico (rifarlo dà gli stessi file):
  - `arene_tetti_saline.js`: Tetti di Porto Vela e Saline di Cristallo. Immagini da `assets/arene_tetti_saline/pittura.py`
    (`python3 -B pittura.py [tetti|saline|tutte]`, serve anche opencv).
  - `arene_cascata_rovine.js`: Cascata e Rovine sui dipinti di Denis per Voidrise, usati così come sono
    (`assets/arene_voidrise/`: i piani tagliati `cascata_*.webp` e `rovine_*.webp`), con davanti e attorno cose
    modellate e animate.
  - `arene_deserto_foresta.js`: Dune dell'Arco Rosso e Radura dei Giganti, fedeli alle miniature di Voidrise di Denis.
    Il Deserto usa anche cinque immagini di prima (`assets/arene_voidrise2/deserto_*.webp`, da `dipingi.py deserto`);
    le tre della Foresta vengono da `assets/arene_deserto_foresta/pittura.py`
    (`PYTHONDONTWRITEBYTECODE=1 python3 pittura.py [fondo|ciuffi|lettiera|tutte]`).
  - `arene_montagne_lanterne.js`: Cengia delle Nebbie (dalla miniatura di Voidrise) e Gola delle Lanterne. Immagini da
    `assets/arene_montagne_lanterne/pittura.py` (`python3 pittura.py [montagne|lanterne|tutte]`).
  - `arene_caldera_faro.js`: Caldera di Brace e Faro della Tempesta. Immagini da `assets/arene_caldera_faro/pittura.py`
    (`PYTHONDONTWRITEBYTECODE=1 python3 pittura.py [caldera|faro|tutte]`). Se ridipingi la costa del faro, ricopia nel
    modulo la riga `COSTA_PROFILO` che lo script stampa.
  - `arene_neon_abisso.js`: Viale dei Neon e Abisso di Corallo. Immagini da `assets/arene_neon_abisso/pittura.py`
    (`python3 pittura.py [neon|abisso|tutte]`, serve anche opencv).
  - `arene_cielo_giardino.js`: Il Cielo Spezzato e Giardino dei Petali. Immagini da
    `assets/arene_cielo_giardino/pittura.py` (`python3 pittura.py [cielo|giardino|comune|tutte]`).
- I disegni di Denis (`assets/arene_voidrise/`: i dipinti di Cascata e Rovine, i loro piani e le miniature di Deserto,
  Foresta e Montagne) non si modificano e non si ridipingono: le arene li leggono soltanto.
- Le arene dipinte caricano le immagini a parte: `creaArena(id).pronta` si risolve quando sono arrivate e il gioco
  le aspetta con `aspettaArena` (al massimo 12 s) prima di mostrare un'arena o farne la miniatura.
- `ui.js` + `css/ui.css`: menu e HUD. `main.js`: avvio e flusso delle schermate.
- `test/`: `foglio_pose.html` (foglio delle pose), `lotta.html` (lotta computer contro computer senza menu),
  `arena.html?id=cascata&lottatori=1` (un'arena da sola, con Ren e Kael).
- `anteprime/`: un'immagine per arena, numerata nell'ordine del menu (`01_tetti.jpg` … `14_giardino.jpg`), con tre
  viste del gioco (durante la lotta, inquadratura larga, di lato); per quelle di Voidrise (03-07) sopra c'è il disegno
  di Denis.

## Prove
- `test/lotta.html` + Playwright: partita intera computer contro computer con i numeri (fasi, vite, combo).
- `index.html?bot=1`: il gioco vero con due computer; `&veloce=4` per farlo andare 4 volte più veloce.
