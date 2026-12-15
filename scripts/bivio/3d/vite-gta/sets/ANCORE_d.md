# ANCORE_d — i set del gruppo D (`sets/gta_d.js`) e come cap/d.js usa quelli condivisi

Scala «da pupazzetto» (adulto ≈ 1 m: testa 0,87–0,91 in piedi, 0,75 seduto, tavolo 0,42, sedia 0,26, porta 1,3, soffitto 2,0).
Ogni set è `{ scene, update(t, opzioni), ancore, dim }`. **`draw()` di film.js NON chiama `update`: ogni inquadratura deve chiamare
`H.S.<set>.update(t, opzioni)` dentro il proprio `prep(t, k)`.** Tutto è una funzione pura di `t` e delle opzioni (si può saltare a un tempo qualsiasi).
In `cap/d.js` ogni `prep` sta dentro una guardia `G(nome, f)`: se lancia un errore il film non si ferma e nel log di `--secco` compare una riga `cap/d.js [nome] @t`.

## I miei tre set (dichiarati in `SETS` di gta_d.js, con `TONO`, `FILL`, `ESPO`)

| set | TONO ombre / luci / forza | FILL | ESPO | dove serve |
|---|---|---|---|---|
| `camera_hotel` | `#0A1428` / `#FFD8B0` / 0,14 | 1,0 | 1,15 | la camera d'albergo del 2022 (Cap. 9, 341–352 s) — usato anche dal gruppo C |
| `reparto` | `#0C1A22` / `#E8F4FF` / 0,12 | 1,1 | 1,15 | il reparto chiuso dell'ospedale sicuro + il corridoio verso la luce (Cap. 9, 363–382 s) |
| `covo` | `#0A0818` / `#B8FFD8` / 0,14 | 0,9 | 1,3 | il covo degli hacker (Cap. 9, 332–336 s) |

### `camera_hotel` — stanza 3,4 × 3,0 × 2,0 m (`dim`: `w 3.4, d 3.0, h 2.0, zf, sx, bx`)
Muro di fondo a `z = −1,45` (`zf`); il lato +z è aperto. A sinistra la **scrivania** (x = `sx`) col portatile, il telefono e la chiavetta; al centro-sinistra la **TV** sul muro;
al centro in fondo la **finestra** (x = 0,37, la città di notte dietro il vetro, tende di velluto); a destra il **letto** (x = `bx` = 1,22). Lampada da scrivania, polvere nell'aria.
`update(t, { tv, laptop, telefono, rete, filmati, manette, lampada, accesso, chiave })`
| opzione | valori | effetto |
|---|---|---|
| `tv` | `'spento'` (predefinito) · `'codice'` · `'acceso'` | schermo della TV; acceso illumina il muro (luce blu) |
| `laptop` | `'spento'` · `'codice'` · `'accesso'` · `'filmati'` | schermo del portatile; `'accesso'` mostra la barra «ROCKSTAR» che si riempie con `accesso` 0…1; `'filmati'` mostra le miniature |
| `telefono` | `'spento'` · `'chat'` | schermo del telefono |
| `rete` | 0…1 | la rete di linee/nodi che si accende (le linee escono a gruppi di 1/4) |
| `filmati` | secondi dall'inizio, oppure `null` | i dodici «filmati» (miniature) che escono dal portatile e volano via; `null` li nasconde |
| `manette` | `true`/`false` | le manette appoggiate sulla scrivania |
| `lampada` | 0…1 | forza della lampada |
| `chiave` | `true`/`false` | la chiavetta sul portatile |
Ancore (`su(nome,'camera_hotel','…')`): `sedia` (seduto davanti alla scrivania, ry π), `scrivania`, `letto`, `centro`.
Camere che funzionano (da `cap/d.js`): campo largo dal fondo a destra `C_([1.5,1.45,1.38],[-0.5,0.95,-0.5],58)` → `C_([1.35,1.35,1.0],[-0.45,0.95,-0.55],54)`; sul portatile
`C_([-0.05,1.12,-0.7],[-0.62,0.98,-1.42],38)`; sulla TV `C_([-0.1,1.2,0.3],[-1.0,1.0,-1.4],44)`.

### `reparto` — stanza 3,2 × 2,8 × 2,0 m + corridoio (`dim.corridoio` = lunghezza)
Muro di fondo a `z = −1,4` con la **porta pesante** (cerniera a sinistra, si apre verso la stanza: lastra grigio-verde, oblò, due chiavistelli, maniglione, strisce gialle); dietro,
il **corridoio** freddo (neon al soffitto, porte ai lati) con la luce bianca in fondo. Letto spoglio a destra, calendario sul muro, spia della serratura (rossa/verde) col suo alone, neon al soffitto.
`update(t, { porta, luce, lock, neon, cal, fondo })`
| opzione | valori | effetto |
|---|---|---|
| `porta` | 0…1 | apertura della porta (rotazione fino a −1,75 rad) |
| `luce` | 0…1 | forza del neon/lampada della stanza |
| `lock` | `'rosso'` (predefinito) · `'verde'` | colore della spia della serratura |
| `neon` | 1 · `<1` | `<1` = il neon sfarfalla (tratteggio a 18 Hz) |
| `cal` | `−1` · 0, 1, 2… | calendario sul muro: `−1` nessun giorno sbarrato, `n` = n giorni sbarrati (uno al secondo di inquadratura se lo si anima da fuori) |
| `fondo` | 0…1 | luminosità della luce in fondo al corridoio (`<1` la smorza: si vede la silhouette) |
Ancore: `letto` (seduto, ry −π/2), `porta` (davanti alla porta, ry π), `corridoio` (in fondo al corridoio, ry 0), `centro`.
Camere che funzionano: stanza larga `C_([0.75,0.95,0.95],[0,0.65,-1.6],46)` → `C_([0.45,0.9,0.6],[0.05,0.62,-1.6],42)`; serratura `C_([-0.55,1.02,-0.85],[-1.53,1.0,-1.05],40)`;
carrellata nel corridoio (luce in fondo) `C_([0,1.05,0.75],[0,0.8,-4.0],46)` → `C_([0,0.98,-0.95],[0,0.85,-6.5],44)` con `lin`.

### `covo` — stanza buia 4,8 × … (`dim`: `w, d, h, zf, tz`)
Tavolo lungo con **tre portatili** (dorso verso la camera, le facce degli hacker illuminate di verde dagli schermi), **schermo grande** sul fondo (codice a sinistra + rete di nodi a destra),
parete di fogli colorati con fili rossi, finestra a destra con luce magenta/ciano da fuori.
`update(t, { codice, titolo, kt, portatili })`: `titolo` = testo grande sullo schermo (es. `'LAPSUS'`, con sdoppiamento rosso/ciano a scatti) · `kt` 1/0 = attiva il titolo · `portatili` 0…1 = luminosità dei tre schermi.
Ancore: `s1`, `s2`, `s3` (le tre sedute dietro il tavolo, ry 0), `davanti`.
Camere che funzionano: `C_([1.1,1.05,1.3],[-0.05,0.8,-1.2],46)` → `C_([0.5,0.95,0.95],[0,0.82,-1.25],42)` (largo); sul titolo `C_([0.5,1.0,1.4],[0,1.0,-1.6],46)` → `C_([0.15,1.05,0.95],[0,1.05,-1.8],42)`.

## Gli oggetti (`export function crea…` in gta_d.js; `cap/d.js` li mette in `H.OGG` con prefisso `d_` e li appoggia con `metti(nome, scena, x, y, z, ry, scala)`)
`creaManette`, `creaTessera`, `creaScatolone(v)` (4 varianti, 8 usati), `creaCartellina('RISERVATO')`, `creaMegafono`, `creaCartello`, `creaBusta`, `creaValigetta(pilaBanconote)`, `creaTrofeo`,
`creaCoriandoli(n)` (particelle), `creaSportiva()` (async), `creaTorreSoldi(pilaBanconote, n, col)` (torre di banconote), `creaPortatile`, `creaNegozio()` (il negozio del lancio: vetrina, porta, insegna senza marchi),
`creaIcona(tipo)` (cartellone a icona: `'tazza'` `'martello'` `'scatolone'` `'giornale'` `'portatile'` `'megafono'` `'punto'`; `o.accendi(0…1)` lo accende: alone sobrio, `dim*1,9`).
- **Il negozio** sta nella strada a sinistra, `metti('d_negozio', sc, -3.5, 0.07, -4.9, PI/2)`: la fila (`d_coda`, 30 ragazzi con telefoni) si mette davanti, `folla(postiFolla(-3.15,-2.05,-6.5,-3.3,0.36,-3.6,-4.9,5))`.
- **Le icone** del finale: sei cartelloni in fila sul marciapiede a sinistra, `metti(n, sc, -2.15, 0.07, -2.0 - 0.9*i, PI/2 - 0.15, 1.5)`; camera a 2,7 m dalla fila (da vicino il primo riempie lo schermo).
- **Il laptop `grafico`/`d_portatile`**: schermo con grafico a barre; si appoggia sul tavolo del banco a y = 0,42.

## I set condivisi che uso (alias: si usa l'oggetto del proprietario se esiste già, se no una copia)
`strada_d` = `strada` del gruppo A · `banco_d` = `banco` del gruppo A (`alzaOttone` lo ripulisce, vedi sotto) · `tribunale_d` = `tribunale` del gruppo B · `podio_d` = `podio` del gruppo B · `albergo`, `ufficio` = set del Guè (`sets/luoghi.js`).
- **strada_d**: l'albergo è a destra (x ≈ 3,5), facciata larga 6,4 m centrata su z = −4,03 (z −7,2 … −0,8), tenda a 1,6 m con due colonne d'ottone a x ≈ 2,25 (z ≈ −2,8 e −5,3),
  insegna «HOTEL» sopra la tenda, portone in `[3.05, 0.07, −4.03]`; la hall accesa mostra sagome decorative (volute).
  **Ricetta per l'esterno dell'hotel** (è l'unica che funzionava): la camera sta DI FRONTE alla strada, a 1,3 m, `C_([-1.0,1.3,-0.2],[3.0,1.4,-4.1],56) → C_([-0.3,1.35,-1.5],[3.0,1.5,-4.1],52)`, e i due personaggi camminano
  su una linea che passa in mezzo alle colonne (`z = −4,3` e `−3,7`, da x = 1,2/1,5 a x = 2,75/3,0). Una camera alta li nasconde sotto la tenda; una camera al livello del marciapiede li nasconde dietro le colonne.
  Opzioni: `update(t,{ modo:'notte'|'tramonto'|…, facciataD:'hotel'|'negozi'|'grattacieli', facciataS, facciata, finestra:[colonne,righe] })`.
- **banco_d**: fondale cilindrico (RC = 7,5, gradiente a tela), pavimento nero lucido, **tavolo 1,5 × 0,8 m con piano a y = 0,42 e quattro strisce d'ottone** sui bordi; luce spot dall'alto.
  `update(t,{ fondo: nome | [c0,c1,c2], luce, polvere, muro, tavolo, rim, raggio })`: `fondo` = nome della tavolozza (`'rosso'`, `'ghiaccio'`, `'oro'`, `'viola'`, `'grigio'`, `'bordo'`…) **oppure un array di tre colori `[alto, centro, basso]`**;
  `tavolo: 0` nasconde il tavolo (le scatole stanno sul pavimento lucido); `rim` = colore del controluce.
  **Il fondale visto da una camera bassa è quasi nero** (si vede solo il fondo del cilindro): per uno sfondo caldo e chiaro dietro oggetti sul pavimento usa la tavolozza personalizzata (es. `['#2A1E06','#E0B034','#8A6418']`, `luce: 1.8`, `espo: 1.0`).
- **Bug trovato e riparato: bordo del tavolo «a scalini»**. Le quattro strisce d'ottone (`box` alte 0,054) avevano la faccia di sopra alla stessa quota del piano (y = 0,42) e le facce di fuori sullo stesso piano delle facce laterali del piano nero:
  z-fighting che da vicino faceva il bordo a righe nere e ottone. **`alzaOttone(b)`** in cap/d.js (usato da `banco_d`, e quindi dallo stesso oggetto che usano gli altri gruppi) le alza di 1,5 mm, le spinge in fuori di 1,5 mm (z per davanti/dietro, x per i lati) e toglie loro e a
  tutte le parti d'ottone del tavolo il ricevere ombre. Il file di A non è toccato: si cambia solo l'oggetto già costruito, una volta sola (`userData.alzatoD`). Controllato a 356,6 · 371,6 · 407,7.
- **tribunale_d** (`uk(tt, o)` = `update(tt, { stile: 'uk', …o })`), **podio_d** (`update(tt, { flash: 0.55, alo: 0.5 })`): usati così come sono.

## Cosa NON fare (lezioni di questo gruppo)
- Titoli, pillole e cartelli a schermo centrati devono stare a `y ≥ ~290 px` (la linea del tempo sta in alto a destra, y 60–160, etichette a y ≈ 142; i sottotitoli a y ≈ 945). L'angolo in alto a sinistra (x < 700, y < 200) resta libero.
- `D.commenti` (il fumetto) è fisso a `(W/2, H·0.42)`: gli oggetti vanno sotto di lui e sopra i sottotitoli.
- Carta/etichette chiare: `espo` 0,7–0,85, altrimenti si bruciano. Un oggetto deve riempire il 50–70 % dell'inquadratura quando è il soggetto.
- Glow additivi (sprite/aloni) da vicino sono deboli: aumenta la dimensione (`dim*1,9`), non l'opacità.
- Camera calcolata a ogni fotogramma: usa `camF(t) → {p, l, f}`; i `V` interpolati vanno clonati (`.clone()`), altrimenti si sporcano le ancore.
- Una camera non deve mai entrare in una testa o in un muro: `--secco` segnala le teste (righe «camera non…»).
