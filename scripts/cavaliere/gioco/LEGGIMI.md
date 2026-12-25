# L'Ultimo Cero, prova giocabile

Gioco d'azione in terza persona, nel browser, senza compilazione: moduli ES e three.js r188 in `tre/`. Tutto arriva dalla stessa origine, quindi gira con `Content-Security-Policy: default-src 'self'`.

## Come si prova

- Server: `node banco/server.mjs . 8123` dalla cartella che contiene `gioco/`. Gioco: `http://localhost:8123/gioco/`.
- Stesso gioco con la CSP severa: `http://localhost:8123/severo/gioco/index.html` (se il server era già acceso prima della modifica va riavviato).
- Nell'indirizzo: `?qualita=alta|media|bassa`, `?modelli=...` (vedi sotto), `?prova=1` salta il titolo.

| Prova | Comando (da `gioco/`) |
|---|---|
| Partita intera con tastiera e mouse veri, sotto CSP (server sulla 8124, o `PORTA=`) | `node strumenti/partita.mjs [largo] [alto] [qualita]` |
| Regole del combattimento, una per una | `node strumenti/prova_motore.mjs [parte...]` |
| Tastiera, mouse, tocco, posizione dei tasti | `node strumenti/prova_ingressi.mjs` |
| Chiamate, triangoli, millisecondi, peso scaricato | `node strumenti/pesi.mjs [qualita]` |
| Un copione qualunque con fotografie | `node strumenti/insieme/prova.mjs copione.mjs [l] [a] [tocco] [qualita]` |

Le prove usano `window.PROVA` (in fondo a `js/main.js`): `ferma()`, `passo(secondi, disegna)`, `premi(azione)`, `imposta({...})`, `nemico(i, mossa)`, `stato()`.

## Comandi

| | Tastiera e mouse | Tocco |
|---|---|---|
| Muoversi, guardare | WASD, mouse | leva a sinistra, trascinare |
| Leggero, pesante (tenuto si carica) | clic sinistro, destro | tasti spada |
| Capriola, tenuto corre | Maiusc | tasto capriola |
| Parata, poi colpire | Q | tasto parata |
| Beve una fiala (cura); tenuto la rompe sulla lama e l'accende | R | tasto fiala |
| Lama accesa subito | F | tasto lama |
| Aggancio, lanterna, pausa | Tab, E, Esc | tasti dedicati |

## Com'è fatto

- `main.js`: avvio, passo fisso a 1/60 con disegno interpolato, ondate, lanterna, morte e ritorno, menu.
- `giocatore.js`, `nemico.js`, `combattimento.js`: regole. `personaggio.js`: modello, clip mescolate, ombre, fiale che si vedono e si nascondono. `molle.js`: stoffe e cose appese. `polsi.js`: gira la mano attorno all'impugnatura per raddrizzare il polso (la spada resta esattamente dov'è) e muove la svasatura della manopola. `viso.js`: occhi e palpebre.
- `camera.js`, `input.js`, `ui.js`, `guarda.js`, `post.js` (bagliore e colore), `crediti.js`.
- `arena.js`, `effetti.js`, `suoni.js`: chiostro, fuoco della lama, vetri e scintille, suoni registrati.
- Le tre cariche sono fiale sul cinturone: ossa `Fiala1..3` e `FialaMano` (quella che ha in mano). Quando si prende, si beve, si rompe e si lascia lo dicono `prende`, `effetto`, `rompe`, `lascia` e `visiera` nel json delle mosse `Cura` e `Accendi`.
- `accompagna()` in `effetti.js` è una luce tenue senza ombre, dalla parte della camera, che segue il protagonista (`lume` in `config.js`): senza, di schiena e di notte diventa una sagoma nera.

## Dove si cambiano i numeri

- `js/config.js`: danni, fermo immagine, scosse, resistenza, vita, camera, morte, ondate, livelli di grafica.
- `assets/<modello>/mosse.json`: durata, finestra del colpo (`strike`), da quando si può annullare (`cancel`), spostamento (`avanza`), passi. Il motore legge i tempi solo da qui.

## Cambiare modello e mosse

Ogni personaggio è una cartella: `assets/cavaliere/` e `assets/spento/`, con `<nome>.json` (glTF col buffer in `buffers[0].b64`), `<nome>_leggero.json`, `mosse.json`, texture `A_`, `B_`, `V_` in WebP e le stesse a metà lato (`_m`).

1. Si sostituiscono i file tenendo i nomi di ossa e clip.
2. `node strumenti/clip_leggero.mjs` mette le clip dentro `cavaliere_leggero.json`. Va rifatto dopo ogni esportazione: senza, il gioco funziona ma sul telefono scarica circa 3,5 MB in più.
3. `node strumenti/prova_motore.mjs` e `node strumenti/partita.mjs`.

Se manca un modello, o gli manca una clip, entra da solo il manichino di `assets/prova_manichino/` (`js/prove_ripiego.js`). `?modelli=definitivi` lo vieta e mostra l'errore, `?modelli=manichino` lo forza, `?modelli=<cartella>` prova un'altra esportazione al posto del cavaliere.

## Da non pubblicare

`strumenti/`, `LEGGIMI.md`, `CONTRATTO.md`, `prove_*.html`, `js/prove_*.js`, `assets/prova_*`, `assets/bozza`, `assets/anteprima`, `assets/spento/spento.json` (basta quello leggero, che ha già le clip).
