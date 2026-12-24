---
name: personaggi-3d-humanoit
description: Metodo di Humanoit (editor 3D open source in three.js) per modellare e controllare mani, capelli a ciocche, viso, corpo e vestiti dei personaggi. Usala quando si crea, corregge o confronta con una foto un personaggio 3D de «Il Bivio» o di un altro video, o quando l'utente nomina Humanoit.
---

# Personaggi 3D col metodo di Humanoit

Fonte: https://github.com/azakhary/humanoit (letto il 24/12/2026, commit 933db0b), dal reel
https://www.instagram.com/reel/DhTIyKJyHnp/. Restano valide le regole di `CLAUDE.md` e di
`scripts/bivio/3d/LEGGIMI.md` («Come si fa un modello»): in caso di contrasto vincono quelle.

Stato: capelli provati su Elena il 24/12 (`scripts/bivio/3d/cast/sets/ciocche_mesh.js`, «Capelli a ciocche» nel
LEGGIMI); mani, viso e vestiti solo letti. Le istruzioni originali (inglese, licenza MIT) sono in `originali/`: i comandi
`humanoit_*` funzionano solo con l'editor aperto, il resto vale sempre.

## Regole generali

1. **Prima la sagoma, in piccolo.** Se da miniatura, tutta nera, la forma non si riconosce, non si
   passa ai dettagli. Prima misura, volume e proporzioni; ciocche, pieghe e colore dopo.
2. **Stessa inquadratura, stessa luce.** Accanto alla foto, stessa camera e stessa scala. Una
   modifica per volta; se peggiora si torna alla versione buona.
3. **Almeno due viste.** Fronte e profilo sempre, poi tre quarti e retro. Un fronte bello può
   nascondere un profilo rotto. Si giudica la vista peggiore.
4. **Posa e forma sono due problemi diversi.** Prima si mette giusta la posa (polso, gomito,
   bacino, piedi a terra), poi si cambiano lunghezze e spessori.
5. **Si controlla in movimento**, anche nei fotogrammi tra una posa e l'altra.

## Mani

- Ordine: asse del polso, attacco del pollice, fila delle nocche, pieghe, punta, radice dell'unghia.
- Punta giusta ma piega sbagliata: prima flessione e rotazione delle tre articolazioni; se resta
  sbagliata in tutte le viste, si sposta l'articolazione lungo il dito.
- Ogni dito si misura da solo: larghezza della nocca di mezzo divisa per quella a metà falange,
  confrontata con la foto. Una media giusta può nascondere un indice largo e un anulare stretto.
- I vuoti tra le dita contano quanto il contorno. Vista di lato per dita che bucano o galleggiano.
- Unghie: guardarle di profilo e da sotto, attaccate alla radice, e di nuovo a dito piegato.
- Da scartare: tendini a strisce bianche, solchi scuri scavati, pelle così liscia da perdere le pieghe.

## Capelli a ciocche

- Ogni ciocca è una curva dalla radice alla punta, con nome, larghezza, spessore e peso. Si parte
  dalle masse grandi (frangia, lati, nuca), poi poche ciocche libere e sottili.
- Le punte non finiscono tutte alla stessa altezza e le curve vicine non girano nello stesso punto:
  altrimenti si vede un gradino o una calotta.
- La curva esce dalla testa prima di scendere. Se due ciocche si incrociano, si dividono.
- Specchiare va bene come partenza; poi una o due ciocche si cambiano a mano.
- Generatore pronto, codice MIT: `src/hair-studio/author.js` e `scripts/fit/author-hair.mjs`.
  Ricetta `.locks.json`: punti in millimetri dal centro della testa (X destra di chi guarda, Y su,
  Z verso il naso), testa di circa 84 × 111 × 105 mm di raggio, prima distanza 50–150 mm, massimo
  128 ciocche. Formato completo in `skills/humanoit-hair/references/author.md`.
- Produce 20.000 fili sottili, un aspetto realistico. Per il nostro stile piatto conviene usare
  **le curve** come guida per ciocche scolpite, non i fili: è quello che fa `ciocche3d()`.

## Viso, mento e collo

- Misure in frazioni dell'altezza del viso: linea degli occhi, base del naso, bocca, mento, larghezza
  di tempie e mascella. Di profilo: fronte, nuca, distanza naso-mento.
- Riga scura su mento o collo: prima si cambia la luce, poi si toglie l'ombra dei capelli, poi il
  disegno. Si tocca la forma solo se la riga resta sul modello nudo.
- Controllare sotto il mento e l'attacco del collo a testa girata e bocca aperta.

## Stile disegnato

- Cosa dà lo stile: rapporto testa/corpo, larghezza delle spalle in «teste», linea degli occhi,
  mascella, spazi vuoti attorno alle braccia, masse dei capelli, bordo delle ombre.
- Le esagerazioni volute si tengono. Le ombre larghe devono seguire la luce principale.

## Vestiti

- Prima il taglio in tinta unita con le pieghe grandi, poi il tessuto.
- La trama segue il pezzo di stoffa e gira con maniche e polsini; misura in millimetri veri.
- Mai usare come texture la foto di una piega: pieghe e riflessi li fanno forma e luce.

## Usare l'editor vero

- Online: https://humanoit.dev (Chrome o Edge su computer). In locale: Node 22.12+, `npm ci`,
  `npm run setup:local`, `npm run dev`, poi localhost:5848.
- `setup:local` scarica dati MetaHuman di Epic e chiede di accettare i loro termini
  (https://www.unrealengine.com/eula/unrealengine). **Li accetta l'utente, mai Claude**: non usare
  `--accept-terms` senza un suo sì esplicito.
- La simulazione della stoffa vuole un programma a parte (Companion) sul computer.
- Il codice è MIT, ma modelli, texture e alcuni pacchetti no: leggere `LICENSES.md` prima di mettere
  un personaggio esportato in un video pubblicato. «SAFE-Hair» (capelli da foto) è solo per ricerca
  non commerciale. Nano Banana e Tripo, richiamabili dall'editor, sono a pagamento: non usarli.

Per approfondire: `originali/<hands|hair|face|body|clothing|stylization|smoothing|fitting>/istruzioni.md`.

## Se serve un umano vero, non un cartone

La strada provata il 24/12 è Blender via Python: `scripts/umani/LEGGIMI.md` (forma MakeHuman CC0, pelle con luce sotto pelle, occhi con cornea,
peli uno per uno). Ordine: creta da tre lati, viso, occhi ingranditi, profilo e nuca, poi lo scatto grande.
