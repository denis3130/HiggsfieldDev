# Ren per Voidrise: tre strade (4/12/2026)

**Stato:** niente è nel gioco. Va nel gioco solo dopo un «sì» scritto di Denis. Senza quello non si tocca `src/` e non si pubblica niente.

Storia della richiesta:

1. Denis ha chiesto: «migliorami ren come hai fatto per le mappe, prima di confermare se ci sta mandami un'anteprima a parte».
2. La prima proposta (`ren_plus.js`, più sotto) l'ha bocciata: «no, lo voglio fatto come un vero modello 3d fedelissimo all'immagine o comunque senza bug o sfarfallii».
3. Alla domanda su come procedere ha risposto «prova tutte». Le strade sono tre:
   - **1. Il Ren di adesso, senza sfarfallii** (`ren_pulito.js`): pronta. Anteprima con video prima/dopo: https://claude.ai/artifact/YNHtmfHb2itghh33Dcog9M
   - **2. Un Ren nuovo, modellato a mano col codice**, gratis: in lavorazione, dettagli in `nuovo/LEGGIMI.md`.
     - Prima tappa, solo la testa, mandata a Denis il 4/12: https://claude.ai/artifact/7uBYLKWCXcvzV89gNqwnVy
     - Gli ho chiesto se la strada va bene prima di fare corpo e vestiti.
     - Alla fine ci sarà la scheda davanti, fianco e dietro accanto ai suoi disegni.
   - **3. Un Ren fatto dall'IA 3D su Higgsfield:** solo il preventivo. Costa 44 crediti con colori e scheletro, 50 con più dettaglio; il saldo era 541. Non si spende niente finché non scrive «vai IA». Il mio consiglio, già detto a lui, è di non farla: il Ren di adesso è già un modello Meshy fatto dai suoi disegni e gli stessi difetti tendono a tornare.

## Strada 1: `ren_pulito.js`

Gli sfarfallii avevano due cause, tutte e due sulla testa (il modello fatto dal suo foglio a tre viste). Ogni rimedio si accende e si spegne a parte in `RENC`.

| Rimedio | Cosa faceva lo sfarfallio | Cosa fa il modulo |
|---|---|---|
| `rim` | La luce di contorno delle arene (`ar3Rim` in `d2_arena.js`) illumina il bordo che si gira via dalla camera. La testa ha centinaia di ciocche sottili, ognuna girata a modo suo: a ogni fotogramma la luce ne prendeva qualcuna diversa e venivano fuori schegge crema che si accendevano e si spegnevano nei capelli e lungo la guancia. | Sulla testa la luce è spenta (`k` 0) sopra il collo. Scende sfumata lungo il collo (`neck`, y di bind 1,50–1,54 m), dove la mesh della testa è colletto e cappotto. I suoi disegni non hanno quella luce né sui capelli né sulla faccia. Il corpo la tiene. Calcolare la luce sulla forma tonda della testa invece che sulle ciocche dava una patina grigia sulle ciocche laterali (provato il 4/12). |
| `line` | Il contorno della testa è un guscio di facce rovesciate dietro la testa. Dove la faccia si gira via (mascella, orecchio, occhio visto di lato) e tra le ciocche spuntava davanti come puntini e schegge nere. | Il guscio è spinto più lontano dalla camera lungo la linea di vista: .02 m, come il contorno del corpo (prima `MD_HEAD_LINE[1]` = .006). Provati .012, .02 e .03 sugli stessi fotogrammi. Attorno alla testa resta largo come prima; spinto dritto lungo z si assottigliava. |

Cosa non c'entrava (provato):

- le normali della testa sono già saldate;
- le mipmap da vicino cambiano poco;
- la frangia serve: senza, sulla fronte resta una macchia nera.

La scalettatura dei bordi c'è ancora, perché il gioco disegna senza antialiasing. Sul telefono, con DPR 2, si vede meno; è un'impostazione di tutto il gioco e non si tocca qui.

### Come si mette (dopo il «sì» di Denis)

1. Il codice va dentro lo script del gioco **dopo** `modelBuildSteps` (`e_model.js`) e `ar3Rim` (`d2_arena.js`), e **prima** di `boot()`. In `src/` è un file nuovo che si unisce dopo quei due.
2. Non cambia nessun file esistente:
   - avvolge il generatore `modelBuildSteps`, per cui vale per tutte le copie di Ren: la lotta, il secondo Ren dello specchio e la vetrina delle mosse;
   - avvolge `ar3Rim`.
3. Con `?renpulito=0` nell'indirizzo si spegne: è il «prima» dei confronti.
4. Tocca solo Ren (`RENC.key`). Kael e gli altri lottatori restano uguali.

### Prove fatte qui

Prove sul gioco del PC del 1/12 girato in locale, con la grafica senza scheda video (SwiftShader):

- **Errori:** nessuno nella pagina, né prima né dopo.
- **Video prima/dopo:** la stessa prova girata due volte con un orologio finto, un passo di gioco per fotogramma: entrata, guardia, passi, pugni, calcio, mossa speciale, salto. Un video con la camera del gioco, uno da vicino.
- **Fotogrammi:** quattro di fila ingranditi, in guardia. Prima le schegge cambiano posto a ogni fotogramma, dopo la testa resta uguale.
- **FPS** in una lotta Ren contro Kael (8 s, due giri per versione): **4,9 prima → 5,0 dopo**, cioè uguali. Vale solo come confronto: sul telefono vero va rimisurato dopo l'integrazione.

## Prima proposta, bocciata: `ren_plus.js`

Lo stesso Ren del PC (versione del 1/12) con tre cambi, ognuno con un suo interruttore in `RENP`:

- **`vol`:** capelli spinti fuori dal cranio di 1,6 volte;
- **`shade`:** ombre col colore stesso, più carico;
- **`wind`:** vento in guardia sui gruppi `hair` e `cloth`.

FPS: 4,9 → 4,7. Anteprima: https://claude.ai/artifact/F8fqJNUq2Xh3VA6TNaFD9m

Resta qui solo come riferimento: Denis l'ha bocciata.

## File

- `ren_pulito.js`: il modulo della strada 1.
- `ren_plus.js`: la proposta bocciata.
- `bibbia.md`: la scheda di Ren presa dai disegni e il confronto punto per punto.
- `nuovo/`: la strada 2. Ci sono solo il codice (`nuovo/strumenti/`) e le sue istruzioni.
- I dati del modello di Denis e i suoi disegni restano fuori dal repository.
