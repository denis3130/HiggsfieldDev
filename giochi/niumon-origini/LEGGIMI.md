# Niumon Origini

Gioco 3D da browser (PC e telefono): si esplora una valle aperta, ci si avvicina ai Niumon di nascosto, si lancia il Guscio per prenderli e si lotta sul posto, col tempo giusto (Sintonia e schivata). In fondo alla valle c'è un Guardiano da calmare. Una partita intera dura fra una e due ore.

Tutto è fatto col codice e con materiale gratuito: nessun modello comprato, nessun credito speso.

## Provarlo sul proprio computer

```
cd giochi/niumon-origini/strumenti
node prove/server.mjs 8123      # poi aprire http://localhost:8123/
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

Serve un Python con `bpy`, `xatlas`, `numpy`, `scipy`, `pillow` e `numba` (percorso nella variabile `PITONE`, altrimenti usa quello dell'ultima macchina).

Regole di gusto da rispettare: forme piene e continue, mai pezzi incollati; mani vere che stringono davvero; occhi vivi; stessi colori e tratti fra un'evoluzione e l'altra.

## Prove

`strumenti/prove/p1.mjs … p24.mjs` giocano da sole e scattano foto (server acceso sulla porta 8123). Le più utili: `p12` gioca tutta la partita, `p16` il tocco, `p17` tastiera e mouse, `p18` i casi strani, `p22` preme a caso. Il browser delle prove non ha scheda grafica: i fotogrammi al secondo che misura non valgono.
