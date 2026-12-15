# Il cast del film «Il lato oscuro di GTA»

Fork «cast», 15/12. Tutti i personaggi sono **inventati**: nessuno somiglia a una persona vera (i nomi veri compaiono solo come scritte,
`H.pill`/`H.bolla`). Stesso stile e stesso generatore dei pupazzetti di Guè (`pupazzi_gta.py`, copia di `pupazzi_gue.py`): testa ovale color pelle
con la faccia disegnata, vestiti e scarpe veri di MakeHuman-style (una superficie sola), mani modellate (quelle di Guè, già approvate), ossa del
pupazzo che c'era già. I pezzi stanno in `personaggi/dati/` (con i generici di Guè letti da `vite-gue/personaggi/dati/`, vedi sotto).

## SCALA (importante: non sono metri veri)
I pupazzetti sono «da giocattolo»: **un adulto in piedi è alto circa 1,0** (cima della testa 0,95–1,06 secondo il personaggio, occhi a 0,82–0,93;
un'adolescente 0,92–0,96), le spalle stanno a circa 0,70–0,76. Seduto: la seduta è a **0,26** (`H.siede(..., cuscino = 0.26)`), scrivania/tavolo a 0,42, porta
alta 1,3. Un bambino è alto 0,75–0,78 (i generici di Guè `bullo*`/`bimba*`). Le altezze di ogni personaggio sono nella tabella qui sotto.
(Il berretto della polizia aggiunge circa 0,02 sopra la testa.)

## Come si usano
```js
import { NOMI } from './personaggi/cast.js';      // nome → 'base' oppure ['base', { colori, faccia }]  (film.js lo fa già: P[nome])
```
- `H.P[nome]` è un pupazzo: `p.posa({ faccia: {...}, braccia: {...}, seduto: true, passo: ±1, chino: [x, z], testa: [x, y, z] })` come nel film del Guè.
- **Facce.** Ogni personaggio ha la sua faccia in `FACCE` (`sets/pupazzo.js`): occhi che sbattono, sopracciglia, bocca. Per cambiare espressione:
  `faccia: { bocca: 'sorrisone' | 'triste' | 'o' | 'urlo' | 'aperta' | 'ghigno' | 'piatta' | 'mezzo' | 'sorriso', sopracciglia: 'su' | 'giu' | 'preoccupate' | 'grosse' | 'alzate' }`.
- **Colori.** Una ricolorazione è `nome: ['base', { colori: { maglia: '#…' } }]` (in `NOMI` del tuo `cap/x.js` o qui in `cast.js`). I colori ricolorabili di ogni
  personaggio sono nella tabella (chiavi = pezzi del personaggio): `maglia` (giacca/maglione/felpa), `pettorina` (la camicia nel V della giacca), `sotto` (pantaloni o
  gonna), `capelli`, `cappello`, `stemma` (lo stemma d'oro del berretto della polizia), `cravatta`, `cordino` (il nastro del cartellino), `catena` (distintivo/perle), `cuffie`, `scarpaS`/`scarpaD`. Con `faccia: {...}`
  si ritocca anche la faccia (occhiali, barba, baffi: `{ occhiali: true, barba: '#8A8680', barbaTipo: 'curata', baffi: '#8A8680' }`).
- **La pelle e la forma del corpo NON si ricolorano**: per un'altra pelle o un'altra altezza serve un altro personaggio (ce ne sono 6 toni: chiara → scura).
- I giudici (toga) e `donna_b` (gonna lunga) non hanno le gambe del passo: stanno fermi in piedi o seduti. Gli altri camminano (`passo`).
- `produttore`: i capelli sono in due colori (lati e sopra), non ricolorare `capelli`.

## Personaggi nuovi (nomi fissi di REGIA.md)
<!--TABELLA-->
| nome | chi è | alto (cima della testa) | occhi a | colori ricolorabili (`colori`) | a cosa serve |
|---|---|---|---|---|---|
| `hacker` | ragazzo ~17, felpa grigia col cappuccio, jeans, capelli scuri spettinati | 0.98 | 0.85 | maglia, sotto, capelli, scarpaS, scarpaD | l'hacker del cap. 9 (hotel), in camera o in tribunale |
| `modder` | giovane con cuffie sulle orecchie, felpa verde, capelli rossi, occhiali spessi | 0.95 | 0.83 | maglia, sotto, capelli, cuffie, scarpaS, scarpaD | chi trova e mostra i file (cap. 9) o un fan al computer |
| `poliziotto` | divisa blu scuro, berretto con visiera e stemma, cravatta nera, distintivo d'oro, baffi | 1.03 | 0.91 | maglia, pettorina, sotto, capelli, cappello, stemma, cravatta, catena, scarpaS, scarpaD | arresti, perquisizioni, guardia in tribunale e all'hotel |
| `poliziotta` | divisa blu scuro, berretto, cravatta nera, distintivo, capelli lunghi scuri | 1.00 | 0.88 | maglia, pettorina, sotto, capelli, cappello, stemma, cravatta, catena, scarpaS, scarpaD | arresti, scorta, guardia |
| `pr` | uomo ~55, completo grigio, cravatta blu, occhiali, capelli grigi all'indietro | 0.99 | 0.86 | maglia, pettorina, sotto, capelli, cravatta, scarpaS, scarpaD | il PR del 1997 (cap. 1), il consulente dello scandalo |
| `dirigente` | uomo ~50, completo blu, cravatta rossa, capelli castani, tra i più alti (con l'autore) | 1.06 | 0.93 | maglia, pettorina, sotto, capelli, cravatta, scarpaS, scarpaD | i dirigenti della casa di giochi (licenziamenti, causa, debutto) |
| `dirigente2` | donna ~45, tailleur bordeaux, caschetto scuro | 0.98 | 0.85 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | la portavoce / dirigente (cap. 10, 11, stampa) |
| `avvocato` | uomo ~40, completo nero, cravatta bordeaux, barba corta | 1.03 | 0.90 | maglia, pettorina, sotto, capelli, cravatta, scarpaS, scarpaD | avvocato dell'accusa o della difesa (cap. 3, 4, 8) |
| `avvocata` | donna ~38, tailleur grigio, capelli rossi raccolti, occhiali sottili | 0.96 | 0.84 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | avvocata (cap. 4, 8, 10) |
| `giudice` | uomo ~60, toga nera, capelli bianchi, occhiali | 1.01 | 0.89 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | giudice di tribunale e Corte Suprema |
| `giudice2` | donna, toga nera, caschetto grigio, occhiali sottili | 0.98 | 0.85 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | giudice / Corte Suprema |
| `giudice3` | uomo calvo, pelle scura, toga nera, barba corta | 1.03 | 0.91 | maglia, pettorina, sotto, scarpaS, scarpaD | giudice / Corte Suprema |
| `giudice4` | donna, toga nera, capelli neri raccolti, pelle scura | 0.96 | 0.84 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | giudice / Corte Suprema |
| `senatrice` | donna ~55, tailleur blu, capelli corti castani, filo di perle | 0.97 | 0.84 | maglia, pettorina, sotto, capelli, catena, scarpaS, scarpaD | senatrice nelle audizioni (cap. 3, 4) |
| `produttore` | uomo ~45, giacca scura su camicia bianca (niente cravatta), jeans, barba corta | 1.02 | 0.89 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | produttore / uomo dei media (cap. 7, 11) |
| `autore` | uomo ~48, maglietta scura, occhiali spessi, barba grigia, alto e un po' tondo | 1.06 | 0.93 | maglia, sotto, capelli, scarpaS, scarpaD | l'autore dei giochi (cap. 7 «cento ore», interviste) |
| `dev1` | uomo ~30, maglietta verde acqua, capelli lunghi castani, barba, cordino arancione col cartellino | 1.01 | 0.88 | maglia, sotto, capelli, cordino, scarpaS, scarpaD | sviluppatore Rockstar (cap. 6, 7, 10) |
| `dev2` | donna ~30, maglione senape, capelli ricci rossi, occhiali tondi, cordino blu | 0.96 | 0.83 | maglia, sotto, capelli, cordino, scarpaS, scarpaD | sviluppatrice (cap. 6, 7, 10) |
| `dev3` | uomo ~25, felpa blu scuro, capelli neri corti, pelle scura, cordino viola | 1.00 | 0.88 | maglia, sotto, capelli, cordino, scarpaS, scarpaD | sviluppatore giovane (cap. 7, 10) |
| `moglie` | donna ~35, maglione verde, capelli lunghi castani, jeans | 0.97 | 0.84 | maglia, sotto, capelli, scarpaS, scarpaD | le mogli (cap. 6), la moglie dello sviluppatore |
| `commesso` | uomo ~25, maglietta rossa da negozio, cartellino, pantaloni cargo kaki, capelli castani in su | 0.99 | 0.87 | maglia, sotto, capelli, cordino, scarpaS, scarpaD | il commesso del negozio (cap. 3, 5, 11) |
| `donna_a` | donna ~38, capelli biondi lunghi, maglione verde acqua, jeans | 0.99 | 0.86 | maglia, sotto, capelli, scarpaS, scarpaD | le donne dell'Australia (cap. 5) |
| `donna_b` | donna ~45, capelli neri ricci, maglione senape, gonna lunga prugna | 0.95 | 0.83 | maglia, sotto, capelli, scarpaS, scarpaD | le donne dell'Australia (cap. 5) |
| `donna_c` | donna ~55, capelli grigi, blazer viola, occhiali | 0.95 | 0.82 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | le donne dell'Australia (cap. 5) |
| `lord` | uomo ~70, capelli bianchi, baffi bianchi, completo scuro, cravatta viola, occhiali, un po' più basso | 0.97 | 0.85 | maglia, pettorina, sotto, capelli, cravatta, scarpaS, scarpaD | il Lord del 1997 (cap. 1) |
| `sindacalista` | donna ~40, giubbotto giallo, caschetto nero, pelle scura | 0.99 | 0.86 | maglia, sotto, capelli, scarpaS, scarpaD | il sindacato (cap. 10, licenziamenti) |
| `testimone` | uomo ~35, camicia azzurra, pantaloni beige, occhiali sottili, sopracciglia preoccupate | 1.00 | 0.88 | maglia, sotto, capelli, scarpaS, scarpaD | testimone (cap. 4, 8, 10) |
| `gente_d` | adulto, felpa rossa, cappellino nero, pelle scura | 1.02 | 0.90 | maglia, sotto, cappello, scarpaS, scarpaD | comparsa colorata (folla, coda) |
| `gente_e` | donna, maglione arancione, capelli lunghi neri, pelle scura | 0.96 | 0.83 | maglia, sotto, capelli, scarpaS, scarpaD | comparsa colorata |
| `gente_f` | uomo ~60, piumino verde oliva, capelli grigi, baffi, un po' tondo | 0.97 | 0.84 | maglia, sotto, capelli, scarpaS, scarpaD | comparsa colorata |
| `ragazza_fila` | adolescente, felpa rosa, capelli lunghi castani | 0.92 | 0.80 | maglia, sotto, capelli, scarpaS, scarpaD | coda al lancio (cap. 11) |
| `ragazzo_fila` | adolescente, maglietta blu, cappellino rosso all'indietro | 0.96 | 0.84 | maglia, sotto, cappello, scarpaS, scarpaD | coda al lancio (cap. 11) |
| `tassista` | uomo ~45, camicia bianca a maniche corte, cappellino giallo, baffi grigi, pelle scura, un po' tondo | 0.98 | 0.85 | maglia, sotto, cappello, scarpaS, scarpaD | tassista (cap. 9) |
<!--/TABELLA-->

## I nove giudici della Corte Suprema
`giudice`, `giudice2`, `giudice3`, `giudice4` (quattro corpi e pelli diversi, in toga) più cinque ricolorazioni in `cast.js`: `giudice5` (= giudice2 con capelli castani
e occhiali tondi), `giudice6` (= giudice con capelli grigi e baffi), `giudice7` (= giudice4 con capelli grigi), `giudice8` (= giudice3 con barba bianca),
`giudice9` (= giudice2 con capelli bianchi). Mettili sul banco in ordine sparso per variare altezze e capelli.

## Ricolorazioni pronte (`cast.js`, `NOMI`)
`ex_dev1`, `ex_dev2` (sviluppatori che se ne vanno), `collega1`, `collega2`, `collega3` (colleghi in ufficio), `dirigente3` (completo antracite, cravatta gialla, capelli grigi),
`dirigente4` (tailleur blu), `avvocato2`, `avvocata2`, `poliziotto2`, `poliziotta2` (polizia con altri capelli), `receptionist` (tailleur verde acqua), `dottore` (camice bianco
semplice), `cliente1`, `cliente2`, `cliente3`, `passante`, `passante2`, `passante3`, `passante4`, `fan1`…`fan4` (in coda), `giornalista`, `pubblico1`…`pubblico4`.
Se ti serve un'altra persona **ricolora** (`NOMI[nuovo] = ['base', { colori }]` nel tuo `cap/x.js`) oppure scrivi la richiesta in `cap/RICHIESTE.md`.

## Generici già fatti per il film su Guè (letti da `vite-gue/personaggi/dati/`, nessuna copia)
<!--GUE-->
| nome | chi è | alto (cima della testa) | occhi a | colori ricolorabili (`colori`) | a cosa serve |
|---|---|---|---|---|---|
| `gente_a` | ragazzo, felpa blu-grigia col cappuccio, capelli neri | 0.99 | 0.86 | maglia, sotto, capelli, scarpaS, scarpaD | comparsa |
| `gente_b` | donna, capelli lunghi castani, maglione viola, gonna lunga scura | 0.98 | 0.85 | maglia, sotto, capelli, scarpaS, scarpaD | comparsa |
| `gente_c` | persona abbronzata, capelli neri ricci, maglietta senape, jeans | 1.01 | 0.89 | maglia, sotto, capelli, scarpaS, scarpaD | comparsa |
| `intervistatrice` | donna, caschetto nero, tutto nero | 0.98 | 0.85 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | giornalista, intervistatrice |
| `papa` | uomo anziano, capelli grigi, occhiali, baffi, cardigan marrone | 1.01 | 0.89 | maglia, pettorina, sotto, capelli, scarpaS, scarpaD | nonno, anziano, testimone |
| `bullo1` | bambino biondo, maglione verde (alto 0,75 come un bambino) | 0.78 | 0.66 | maglia, sotto, capelli, scarpaS, scarpaD | bambino |
| `bullo2` | bambino coi capelli castani ricci, maglietta senape | 0.77 | 0.65 | maglia, sotto, capelli, scarpaS, scarpaD | bambino |
| `bullo3` | bambino coi capelli rossi, maglione blu | 0.75 | 0.63 | maglia, sotto, capelli, scarpaS, scarpaD | bambino |
| `bimba1` | bambina col caschetto nero, maglione fucsia, gonna viola | 0.75 | 0.63 | maglia, sotto, capelli, scarpaS, scarpaD | bambina |
| `bimba2` | bambina coi capelli lunghi neri, maglione giallo, jeans | 0.76 | 0.64 | maglia, sotto, capelli, scarpaS, scarpaD | bambina |
<!--/GUE-->

`sets/pupazzo.js` cerca un personaggio prima in `vite-gta/personaggi/dati/` poi in `vite-gue/personaggi/dati/` (i pezzi con lo stesso nome vincono quelli di GTA).
Le mani sono quelle di Guè (`mano`, `mano_pugno`, `mano_indice`, `mano_artiglio`, `mano_presa`), colorate con la pelle del personaggio.

## Accessori e vestiti speciali (nel generatore)
Berretto della polizia con fascia e visiera lucida (`kepi`) più lo stemma d'oro come pezzo a parte (`_stemma`, sulla testa), cravatta (`cravatta`, pezzo `_cravatta`), cordino col cartellino con la foto (`cordino`, pezzo
`_cordino`), distintivo d'oro (`distintivo`, pezzo `_catena`), toga (`toga()`: giacca nera larga + gonna nera lunga + maniche larghe), capelli raccolti (`chignon`).
`sets/pupazzo.js` li mette sul busto (`_maglia`, `_pettorina`, `_catena`, `_cuffie`, `_cravatta`, `_cordino` seguono il torso quando il pupazzo si china).

## Come si aggiunge un personaggio
1. In `pupazzi_gta.py` aggiungi la riga in `PERSONAGGI` (corpo, pelle, capelli, vestiti, colori) e in `LOOK` (sopra/taglio/scarpe/accessori).
2. `python3 pupazzi_gta.py /home/user/HiggsfieldDev/scripts/bivio/3d/vite-gta/personaggi/dati_x nome` (circa 25–40 secondi), poi `python3 unisci.py` (copia `dati_*` in `dati/`).
3. Aggiungi la faccia in `FACCE` (`sets/pupazzo.js`) e il nome in `cast.js` (`NOMI`).
4. Prova con la scheda: `personaggi/scheda/` (`viste.json` dice cosa guardare; `node rr/render.mjs --film gta-scheda --format 16x9 --fps 30 --workers 1 --at 0.5,1.5`).
