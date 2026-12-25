# Niumon Origini

Gioco d'azione 3D da browser (PC e telefono). Ti svegli in una valle con un occhio diventato blu: il **Sistema** ti parla, ti dà missioni, livelli, punti e un rango da E a S. Si lotta di persona con la spada (schivata e parata perfette, colpi caricati, esecuzioni), si entra nei varchi, si scende nella Cripta delle Maschere, si batte il custode e lo si richiama dalla propria parte. Storia, regole e aspetto: `SISTEMA.md`.

- Pagina del gioco: `gioco/index.html` (codice in `gioco/js/sistema/`, tutti i numeri in `regole.js`, tutti i testi in `dati.js`).
- Prima versione, con le creature scolpite col codice e le lotte a turni: `gioco/atto1.html`. L'utente ha scartato quei personaggi: resta solo come prova tecnica. Motore, valle, effetti e suoni sono gli stessi.

```
cd giochi/niumon-origini/strumenti
node prove/server.mjs 8123      # poi aprire http://localhost:8123/
python3 pagina.py               # quali file servono alla pagina nuova e quanto pesano (con «json»: elenco per pubblicarla)
```

## Il protagonista

Modello `gioco/modelli/eroe_vero*` (380 mila triangoli da vicino, 122 e 37 mila da lontano, colori 4096), movimenti `eroe_vero_mosse.json` (46). Il disegno e le quattro prove 3D sono fatti con Higgsfield, l'utente ha scelto la prima (Tripo). Poi, qui: testa e capelli rifatti nitidi, mani e collo rifatti, colori ripuliti, pesi delle ossa, movimenti veri ripuliti (piedi fermi, testa alta, cicli senza scatti).

- `gioco/js/motore/attore.js`: come si vede (pelle, stoffe per zona, occhi con lo sguardo, capelli e cappuccio che si muovono, versione «ombra» per i mostri di adesso). `mosse.js`: movimenti e passaggi. `armi.js`: la spada nella mano.
- `strumenti/eroe/`: gli script che portano dal modello grezzo a quello da gioco, con l'ordine in cui usarli (`LEGGIMI.md` lì dentro). I file grezzi stanno tra le generazioni dell'account Higgsfield, non nel progetto.
- Il 25/12 l'utente ha scritto «devi anche migliorare le animazioni del pg le spalle per dirti sono tipo fatte male»: rifatti la pelle delle spalle e tutti e 46 i movimenti. Cause vere e regole trovate:
  - le spalle erano strette (21 cm invece di 33) perché trasferendo un movimento da un altro scheletro si copiava anche la posa di riposo delle **clavicole**: si allineano anche loro (`strumenti/eroe/mosse/spalle.py`), qui e su ogni modello nuovo;
  - la felpa si accartocciava perché i pesi erano tagliati a quattro ossa di colpo: `pesi4.py` toglie a tutti il peso della quinta, e a spalla, gomito, anca e ginocchio c'è una **giuntura di mezzo** girata a metà strada (`mod.mezze` in `attore.js`, 72 ossa);
  - due stoffe diverse che si toccano (maglietta, bordo della felpa, calzoni) prendono lo **stesso** peso, senno' piegando la gamba si apre uno strappo bianco: l'orlo è una cintura che segue bacino e gambe insieme. Dopo ogni modifica ai pesi: `guarda/orlo_misura.py` (deve dare circa 0) e `guarda/pieghe.py` (prima 426, ora circa 75: più basso è meglio);
  - una posa si giudica dalla camera del gioco, cioè da dietro: guardia, parata e affondo si **disegnano** (`mosse/disegna.py`, `mosse/guardia.py`) e poi si dà loro il respiro di un movimento vero; per terra braccia e spada si appoggiano, la punta della spada guarda il nemico;
  - quando un'azione finisce e ne parte subito un'altra, per un fotogramma si vedeva la posa in piedi: corretto in `mosse.js` (`aggiorna`). Dopo ogni modifica alle azioni: `prove/sistema/lampi.mjs` (lotte) e `lampi_storia.mjs` (tutta la storia), devono dare zero.
- I tempi dei colpi non sono cambiati: la difficoltà della lotta è la stessa di prima.
- Attenzione alle facce a cavallo di due stoffe: il gioco prende la stoffa dell'**ultimo** vertice. Se vince quella sbagliata compaiono triangoli chiari sui pantaloni; `esporta.py` gira le facce da solo.

## Il gioco nuovo, pezzo per pezzo

- `storia.js` tiene il filo: risveglio, prima lotta, primo varco, richiamo, missioni, varchi che si riaprono, penalità, sconfitta. `regia.js` sono le scene: un copione che si scrive riga per riga (`yield 1.2` aspetta, `yield () => …` aspetta che succeda qualcosa) e si può saltare.
- `varco.js`: ingresso, tre stanze, ondate, custode in tre fasi. `cripta.js` e `cripta_vista.js`: l'interno. Le pietre, le statue, le maschere e la luce «cotta» nascono da `strumenti/cripta/*.py` con Blender. `viso.js`: le maschere di porcellana dei nemici.
- `niumon.js`: chi cammina con te. Quanti insieme dipende dal rango (`regole.js`, `niumon.insieme`): uno al rango E, due al D, tre dal C. Ognuno sceglie un nemico che nessun altro sta già colpendo.
- Missioni (`dati.js`): occhi, varco1, risposta, esame D, «Una lama tua», «Non più da solo», esame C. Quando non c'è altro torna «Ancora» (`ripete`): sullo schermo c'è sempre qualcosa da fare. I due mostri leggendari con missione segreta sono pronti in `SEGRETE_PROSSIME`, senza modello.
- La cripta (11 MB) arriva mentre si guarda la copertina: prima si aspettano circa 17 MB. Se uno entra in un varco prima che sia arrivata, il Sistema glielo dice e poi lo fa entrare.
- Al tocco il primo colpo aggancia da solo il nemico più vicino; il tasto dell'aggancio lo scioglie.

- Schermo dritto (telefono in mano): ogni inquadratura si adatta da sola. `regia.js` stringe lo scarto di lato, e quando due persone si guardano passa dietro le spalle di uno dei due (`_traDritto`); se una scena ha bisogno di misure sue si scrivono li' accanto: `{ ..., dritto: { lato: 0, y0: 2 } }`. Dopo ogni scena nuova si guarda `inquadrature.mjs` a 390x844, 844x390 e 1280x720: una finestra non deve mai stare sul viso di chi parla.

## Prove del gioco nuovo

Pagine in `strumenti/prove/`: `storia.html` (tutto il gioco: `?da=inizio|titolo|sfida|varco|boss|dopo&liv=5&bot=1&q=0..3&ui=1`), `duello.html`, `attore.html` (il protagonista da vicino), `cripta.html`, `finestre.html`, `scena_eroe.html`. Gli script di `strumenti/prove/sistema/` le usano da soli; hanno dentro i percorsi della macchina su cui sono nati, da cambiare:

- `corri.mjs` gioca da solo senza disegnare (venti minuti di gioco in pochi minuti veri) e stampa livello, missione, nemici; `missioni.mjs` controlla la fila delle missioni in un secondo;
- `momenti.mjs` fotografa i momenti importanti (abilità, compagno, sconfitta, penalità, richiamo, menu, tocco); `posti.mjs`, `terra.mjs`, `piano.mjs`, `mappa.mjs` guardano i luoghi dei varchi;
- `prova.mjs` apre la pagina vera con le regole severe del sito e segna ogni errore; `peso.mjs` conta quanto si scarica e quando;
- `racconto.mjs` gioca da solo e scatta una foto ogni pochi secondi, come un video; `gruppi.mjs` i nemici nella valle; `auto.mjs` la qualità automatica sulla pagina vera; `attesa.mjs` entra in un varco prima che la cripta sia arrivata, anche con la rete che cade;
- `inquadrature.mjs` fotografa solo le scene dirette e i colpi di grazia (`TOCCO=1` per il telefono); `sito.mjs` prova una copia dei soli file che servono alla pagina e dice se ne manca uno;
- `strumenti/prove/finestre/`: i controlli delle finestre (`prova.cjs` 1333 controlli generali, `prova2.cjs` ogni misura di schermo, `scorre.cjs` le pagine del menu che si scorrono col dito); vogliono la pagina di prova accesa sulla porta 8123;
- `lampi.mjs` e `lampi_storia.mjs` cercano le pose che durano un fotogramma solo; `foto_posa.mjs` fotografa il protagonista in una posa con la grafica vera; `bordo.mjs` controlla che le scritte grandi della lotta stiano dentro lo schermo del telefono; `varco.mjs` guarda l'apertura del varco da otto punti (la camera scarta da sola le inquadrature coperte dai rami: `velato` in `mondo.js`);
- `misura.mjs` fa lottare un giocatore automatico contro ogni nemico molte volte: serve per la difficoltà; `film.mjs` e `suono_gioco.py` fanno un video con l'audio.

Il browser delle prove non ha scheda grafica: i fotogrammi al secondo veri, su un telefono o su un PC, sono ancora da misurare. Se il gioco va piano, in automatico abbassa prima la nitidezza e poi i dettagli, e risale quando avanza potenza; riconosce gli schermi fermi a 30 fotogrammi (risparmio energetico) e lì non toglie niente (`sistema/qualita.js`, provata su dispositivi finti con `node strumenti/prove/qualita.mjs`).

---

# Prima versione (`gioco/atto1.html`)

Gioco 3D da browser (PC e telefono): si esplora una valle aperta, ci si avvicina ai Niumon di nascosto, si lancia il Guscio per prenderli e si lotta sul posto, col tempo giusto (Sintonia e schivata). In fondo alla valle c'è un Guardiano da calmare. Il giocatore automatico, che va dritto e non si guarda attorno, arriva al finale in circa quindici minuti di gioco: una persona ci mette di più (tempo vero mai misurato).

Tutto è fatto col codice e con materiale gratuito: nessun modello comprato, nessun credito speso.

## Provarlo sul proprio computer

```
cd giochi/niumon-origini/strumenti
node prove/server.mjs 8123      # poi aprire http://localhost:8123/atto1.html
```

La cartella da mettere in rete è solo `gioco/` (niente da compilare).

| | PC | Telefono |
|---|---|---|
| Muoversi, guardare | W A S D, mouse | pollice sinistro, pollice destro |
| Mirare e lanciare | tasto sinistro tenuto, poi lasciato | pulsante grande tenuto, poi lasciato |
| Schivare / accovacciarsi | Spazio / C | pulsanti |
| Parlare, raccogliere | E | pulsante che appare |
| Menu | Esc o Tab | pulsante in alto |

## Dove stanno le cose

- `gioco/js/gioco.js`: il ciclo del gioco e il filo della storia.
- `gioco/js/partita/`: eroe, compagno, selvatici, lanci, lotte, guardiano, camera, scena d'apertura. **Tutti i numeri** (vita, danni, tempi, premi, livelli) sono in `partita/dati.js`.
- `gioco/js/mondo/`: terreno, erba, alberi, acqua, cielo, oggetti.
- `gioco/js/motore/`: disegno (luce, ombre morbide, bagliori), modelli, animazioni, effetti.
- `gioco/js/ui/` e `gioco/css/`: tutto quello che si legge e si tocca.
- `gioco/suoni/`: registrazioni vere e gratuite; autori e licenze in `gioco/suoni/LICENZE.md`.

## Come nasce un modello

Ogni personaggio, creatura e oggetto è una scultura scritta in `strumenti/specie/*.mjs` (una sola superficie, ossa, colori, pelo). Si «cuoce» così:

```
cd strumenti
node genera.mjs fiammino volpe        # definitivi, da 30 secondi a 6 minuti l'uno
BOZZA=1 node genera.mjs fiammino      # prova veloce
node prove/scatta.mjs "vetrina.html?id=fiammino&giri=0.45&vis=0.9&cy=0.5" foto.png 1200 800
node ritratti.mjs                     # da rifare quando cambia un modello: le facce del menu sono foto dei modelli veri
```

Dopo la cottura `genera.mjs` prepara da solo anche i modelli leggeri per quando la figura è lontana (`strumenti/dettagli.mjs`; da solo: `node dettagli.mjs [id…]`, 3 secondi per tutti). I triangoli lontani usano sempre un pezzo solo della pittura: se no da lontano compaiono strisce e macchie.

Serve un Python con `bpy`, `xatlas`, `numpy`, `scipy`, `pillow` e `numba` (percorso nella variabile `PITONE`, altrimenti usa quello dell'ultima macchina).

Regole di gusto da rispettare: forme piene e continue, mai pezzi incollati; mani vere che stringono davvero; occhi vivi; stessi colori e tratti fra un'evoluzione e l'altra.

## Come parte

Prima del titolo si scaricano solo le cose che si vedono lì (circa 15 MB); il resto arriva mentre si legge il titolo e si sceglie chi essere (`gioco.js`: `genteQui`, `tuttoQui`, `dopo`; `mondo/cose.js`: `gruppoCose` mette subito il posto e `arriva()` ci mette il modello). Se uno va più veloce della rete, una spirale aspetta con lui (`attendi()` in `ui/schermo.js`). Le immagini si danno alla scheda video una per fotogramma, così il gioco non si inceppa.

Davanti alla vista non deve mai restare niente: rami e rocce fra la camera e chi conta si bucano (`davanti()` in `motore/comune.js`, due varchi: uno sul centro della scena e uno sul nemico), erba, cespugli e felci si abbassano dove si lotta (`uRadura`, `quanto()` in `mondo/cose.js`).

## Prove

`strumenti/prove/p1.mjs … p50.mjs` giocano da sole e scattano foto (server acceso sulla porta 8123; al massimo tre insieme). Ognuna dice in cima come si usa. Le più utili:

- `p12` gioca tutta la partita, dal titolo al finale; `p7` solo il Guardiano; `p5` lotte intere; `p32` l'inizio della storia, passo per passo (con `SUBITO=1` va più veloce del caricamento);
- `p16` il tocco, `p17` tastiera e mouse, `p18` i casi strani, `p22` preme a caso nei momenti sbagliati;
- `p14` lotte in posti a caso (si vedono sempre tutte e due le creature?), `p15` e `p40` tutte le scritte e le schermate a ogni grandezza, `p21` un giro di foto;
- `perdite` cerca memoria che non torna indietro, `tempo_js` misura il lavoro del processore, `perso` spegne e riaccende la scheda video, `peso_rete` conta quanto si scarica.

Il browser delle prove non ha scheda grafica: i fotogrammi al secondo che misura non valgono. Quelli veri su un telefono o su un PC sono ancora da misurare.

## Lo schermo bianco sul PC (25/12)

Denis gioca anche sul PC, dentro il pannello dell'app di Claude per Windows: lì il gioco era tutto bianco, con finestre e lotta che andavano avanti (foto sua). Non dipendeva dall'aggiornamento di quel giorno: con la versione prima era uguale.

- **Cosa succede**: il browser perde la scheda video (`webglcontextlost`), butta via l'immagine e la tela resta bianca. Rifatto qui togliendo la scheda apposta (`WEBGL_lose_context`): la schermata è uguale alla foto, bianca e piatta fino agli angoli (il gioco invece gli angoli li scurisce sempre).
- **Perché la sua scheda si ferma non lo so ancora.** Escluso il compilatore di Windows: i 61 effetti passati al vero compilatore (ANGLE con Direct3D 11 e `d3dcompiler_47`, sotto Wine) riescono tutti, 21 secondi in tutto, il più lento `raggio` 4,4 s e `attore` 2,2 s; nessun ciclo senza fine. Nessun numero rotto (NaN) nell'immagine. A qualità alta le trame occupano circa 690 MB.
- **Rimedio** (`gioco/js/sistema/luce.js`): la partita si congela e la tela si copre; si aspetta 2,5 s che il browser ridia la luce, altrimenti si accende una tela nuova sotto la vecchia (che resta a sentire mouse e dita); tutto risale dalla memoria del gioco, un gradino di qualità più giù, e la partita riprende dov'era. Il gradino che regge si ricorda (`niumon-luce`). Su un PC si parte da "media" (1080 righe, trame a 2048) e si passa ad "alta" alla partita dopo, se sono andati bene due minuti di gioco a 50 fps. Tolte dall'avvio la scheda di prova accesa e spenta e la richiesta `high-performance`.
- **Come si legge**: in Opzioni, sotto Qualità, una riga dice scheda, gradino e quante volte si è persa la luce. Se il bianco (o la schermata scura) torna, farsi mandare la foto di quella riga.
- **Prove**: `strumenti/prove/sistema/luce.mjs torna|nuova|bloccata` (sul gioco vero; la pagina `storia.html` ha l'orologio finto e qui non serve). Banco Windows in `strumenti/prove/windows/`: `dump.mjs` estrae gli effetti, `prova.c` (mingw) li cronometra, `vai.sh` lancia Wine con un ambiente pulito (senza `env -i` Wine si rompe). Il browser intero per Windows (Electron 37) sotto Wine si pianta all'apertura della finestra.
