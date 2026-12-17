# Short «Come si viveva davvero in Italia nel 1951?» (Spiegorama): stile da copiare

Il 17/12 l'utente ha mandato questo Short (https://youtube.com/shorts/Gsl3J4UW7KU) con «puoi copiare le animazioni ecc cioè tutto dal video?». Era la risposta a «wtf bro cos'è sta cagata» sulle mie «altre vie per guadagnare» (loop per i siti stock, servizi, libri): intendeva altri video come questo, non altri lavori. Quelle cose non si rifanno e non si riproporgono.

Canale: Spiegorama (@spiegorama).

Il video NON è ancora stato guardato in movimento (da qui YouTube blocca il download). Quello che sta qui sotto viene da oEmbed (titolo e canale), dai fermi immagine pubblici di i.ytimg.com (la copertina e `oar1.jpg`, `oar2.jpg`, `oar3.jpg`, 1080×1920, a circa 25%, 50% e 75% del video) e da quello che ha detto l'utente. I fermi immagine sono di un altro canale: stanno solo nella cartella di lavoro, mai nel repository.

## Cosa si vede

- Verticale 9:16. Illustrazioni dettagliate da fumetto: contorni neri spessi, tratteggio, crepe sui muri, oggetti d'epoca (letto di ferro con la coperta a toppe, crocifisso, brocca con il ghiaccio). Colori caldi dentro, blu di notte fuori.
- Un personaggio fisso in tutte le scene: ragazzino da caricatura con orecchie grandi, naso rosso che cola, berretto da notte a righe blu e bianche col pompon, coperta a toppe come mantello, guanti viola senza dita, calzini blu.
- Scene viste: la camera gelata (il ragazzino, su una sedia, soffia sul vetro ghiacciato), la stalla (le mucche scaldano con il fiato), il cortile di un casale innevato di notte (finestre accese, pozzo, gallo sul palo, corvi, neve, fumo dai camini).
- Copertina e gancio: «COME SI VIVEVA» (bianco, grassetto), «davvero in Italia» (bianco, corsivo con le grazie), «NEL 1951?» (giallo, grassetto) sopra l'illustrazione.
- Sottotitoli: giallo pieno, carattere tondo molto pesante con bordo nero e ombra, centrati, a circa il 60% dell'altezza (y ≈ 1180 su 1920), due o tre parole alla volta («c'è il ghiaccio», «nei commenti»).
- Finale: la domanda al pubblico in crema con bordo scuro («Tu ci torneresti, per una settimana?»), il nome del canale in giallo grande («@spiegorama») e il sottotitolo «nei commenti».

## Come si muove (detto dall'utente, 17/12)

«no è tutto animato non sono immagine in sequenza». Ogni scena è quindi una CLIP ANIMATA (immagine → video generato), non uno zoom o uno spostamento su un fermo immagine: i personaggi si muovono davvero (il ragazzino soffia sul vetro, le mucche respirano vapore). Col codice questo non si può fare: le clip vanno generate. Col codice restano solo titolo, sottotitoli, finale, montaggio e mix (9:16, 1080×1920).

## Cosa non si sa ancora

Voce (chi, che tono), musica, effetti sonori, durata dello Short, numero e durata delle scene, quanto si muove la camera. Serve vederlo: `vidiq_watch_shortform_content` (10 crediti vidIQ, solo testo, scena per scena) oppure una registrazione dello schermo su Dropbox (gratis). Il 17/12 su Dropbox non c'era (cercato «Spiegorama» e guardata la cartella `/Shorts`).

## Regole per noi

- Si copiano stile, struttura (gancio, un fatto alla volta, domanda finale), ritmo, sottotitoli e tipo di animazione.
- NON si copiano il loro testo, le loro immagini, il loro ragazzino né il titolo identico: stesso formato ma personaggio nostro e argomenti nostri. È roba di un altro canale e YouTube può togliere i guadagni ai video ripresi o ripetitivi; resta anche il rischio «inauthentic content» per i canali di immagini IA con voce IA fatti in serie.
- Illustrazioni e clip animate si generano (prima l'immagine, poi immagine → video con `start_image`); titolo, sottotitoli, voce e mix li facciamo noi.

## Costi (preventivi gratuiti del 17/12, nessun credito speso)

**Una illustrazione 9:16 su Higgsfield:** z_image 0,15; nano_banana 1; gpt_image_2_6 (qualità media, 1k) 1; nano_banana_2 (1k) 1,5; seedream_5_5 (2k) 1,5; nano_banana_pro (2k) 2.

**Una clip da 5 secondi, 9:16, senza audio, su Higgsfield:**

| Modello | Crediti |
|---|---|
| Hailuo 2.3 fast (`minimax_hailuo`, 6 s, 768) | 4 |
| Grok Imagine 1.5 Lite (720p) | 5 |
| Muse Video 2.0 | 5 |
| Seedance 2.0 Mini (720p) | 5 |
| Kling 2.6 | 5 |
| **Kling 3.0 std (`kling3_0`)** | **6,25** |
| Wan 2.6 (720p) | 7,5 |
| Kling 3.0 Turbo (720p) | 7,5 |
| Kling 4.0 Flash (720p, image-to-video) | 7,5 |
| MiniMax H3 Max (768p) | 12,5 |
| Seedance 2.0 fast (720p) | 12,5 |
| Happy Horse (720p) | 12,5 |
| Seedance 2.5, bozza 480p | 15 |
| Seedance 2.5 Flash (720p) | 25 |
| FLUX 3 Video (720p) | 30 |
| Seedance 2.5 (720p) | 35 |

**Una clip da 5 secondi su vidIQ** (`vidiq_generate_video` con `startFrameUrl`, prezzi da `vidiq_generation_models_list`, crediti vidIQ): MiniMax H3 30, FLUX 3.1 Video 35, Veo 3.1 Lite 48 (6 s), HappyWan 70, Gemini Omni Flash 85, Veo 3.1 Fast 102 (6 s), Seedance 2 Fast 125, Seedance 2 150, Seedance 2.5 190, Kling 4.5 200, Veo 3.1 396 (6 s). Immagini su vidIQ: gpt_image_2_6 12, nano_banana_3 18, nano_banana_pro 28.

**Uno Short da circa 11 clip** (45–55 secondi, numero da confermare guardando l'originale):
- con Kling 3.0 std: clip 69 + immagini 11–22 + voce di Luc circa 3 = 83–94 crediti Higgsfield;
- con Hailuo 2.3 fast: 44 + 11–22 + 3 = 58–69;
- i modelli migliori (Seedance 2.5 a 35 la clip) costano più di 380 a Short e non servono.
Saldo Higgsfield 283,45: quindi 3–4 Short, se non si rifanno troppe clip. vidIQ ha 1.787 crediti che si rinnovano ogni mese (2.000): con MiniMax H3 (30 a clip, circa 330 a Short) ne escono 5 Short e Higgsfield serve solo per immagini e voce.

**Errore da non ripetere:** la mia prima stima del 17/12 («uno Short circa 20–35 crediti, animazioni col codice gratis») era sbagliata: valeva solo per immagini ferme animate col codice, e lui ha detto che il video è tutto animato.

## Prova fatta il 17/12 (dopo il suo «ok prova a farlo da solo»: circa 12 crediti, tetto 15)

Scena originale nostra, non del canale Spiegorama: una bambina coi capelli rossi a trecce, occhiali tondi grossi, lentiggini, cardigan senape con le toppe ai gomiti, sciarpa verde di lana lunghissima e zoccoli di legno, inginocchiata davanti al camino che soffia sulla brace, in una cucina rustica italiana all'alba (aglio e salame appesi alle travi, pentola di rame col vapore, gatto che dorme sulla sedia, candela, finestra con luce blu).

| Passo | Modello | Crediti |
|---|---|---|
| Illustrazione 9:16 (752×1344) | `gpt_image_2_6`, `use_case: illustration` | 1 |
| Clip 5 s, 716×1280, 24 fps, muta | `kling3_0`, `mode: std`, `sound: off` | 6,25 |
| Clip 6 s (5,9 s reali), 768×1372, 24 fps | `minimax_hailuo`, `variant: minimax-2.3-fast`, `resolution: 768` | 4 |
| **Totale** | | **11,25** (saldo Higgsfield da 283,45 a 272,2) |

Le clip si fanno passando il job dell'immagine come `medias: [{value: <job_id>, role: "start_image"}]`; il preventivo con `estimate_video_cost` coincide con quello speso. Prompt dell'immagine: fumetto europeo a inchiostro, contorni neri spessi, tratteggio, colori caldi, personaggio a figura intera, «empty space in the bottom third» per i sottotitoli, «no text». Prompt delle clip: la bambina respira e soffia sulla brace con scintille, fiamme e luce che danzano sul muro, vapore dalla pentola, il gatto respira e muove la coda, la candela sfarfalla, lenta spinta in avanti della camera, «keep the exact comic-book ink illustration look… not a realistic photo style, no camera shake, no text».

Come sono venute (guardate a fotogrammi, non ancora giudicate da lui):
- Entrambe mantengono lo stile a fumetto, i colori e il viso della bambina dall'inizio alla fine, senza deformazioni.
- Kling 3.0 muove di più: soffio con una striscia di scintille ben visibile, vapore, fiamme; spostamento medio tra fotogrammi 1,18 (picco 2,61).
- Hailuo 2.3 fast è più sottile (soffio piccolo, movimento medio 0,94, picco 1,46) ma costa 4 invece di 6,25 e dura un secondo in più.
- Rispetto ai fermi immagine di Spiegorama l'illustrazione è più «dipinta» (contorni più sottili, sfumature morbide): per avvicinarsi si può chiedere nel prompt contorni neri più spessi, colori piatti da cartone e più tratteggio; da provare solo con un nuovo ok (1 credito a immagine).

I file stanno nella cartella di lavoro (`scratchpad/prova_short/`), non nel repository.

Cosa manca prima di uno Short intero: il suo giudizio sulla prova; quante clip e di quanti secondi ha l'originale, che voce e che musica usa (10 crediti vidIQ con `vidiq_watch_shortform_content`, da chiedere con ok); poi copione, personaggio fisso in tutte le scene, preventivo a voce alta con tetto.
