# Strada 2: un Ren nuovo, modellato col codice (in lavorazione)

**Stato (5/12/2026, notte):** seconda tappa, la testa senza capelli, al quinto giro (dopo «Sistema ancora la testa» e gli 8 punti che Denis ha approvato). Niente è nel gioco.

Anteprima da girare col dito, accanto ai disegni di Denis: https://claude.ai/artifact/7uBYLKWCXcvzV89gNqwnVy (stesso link della prima tappa: ora mostra la versione 6, la testa calva del quinto giro).

In `strumenti/` c'è solo il codice. Dati e disegni restano fuori dal repository (vedi «Cosa non c'è»).

## Seconda tappa: la testa senza capelli

Sulla prima anteprima Denis ha detto che gli occhi erano perfetti e il resto no, poi: «riprendi il primo modello che hai creato… fai prima la testa impeccabile poi aggiungi i capelli vestiti ecc». Quindi:

- **Ordine:** testa calva, poi corpo nudo (MakeHuman), poi capelli, poi vestiti. Una tappa alla volta, ognuna con la sua anteprima, e niente nel gioco finché non dice «sì».
- **Occhi e faccia disegnata non si toccano:** la tessitura della faccia si stende dalle posizioni originali della pelle (`p0`), quindi da davanti la faccia è identica alla prima anteprima, pixel per pixel, anche se la forma sotto cambia.
- **Forma** (in `strumenti/nuova/`, si lanciano in quest'ordine):
  1. `forma_testa.py`: profilo, nuca e collo sui suoi disegni → `pelle_b.npz`;
  2. `testa_pulita.py` → `pelle_c.npz`;
  3. `mascella.py`: il mento a V dei suoi fogli → `pelle_d.npz`;
  4. `python3 calva.py pelle_d.npz ../anteprima/_calva_d.json`: toglie le pieghe (`spiega.pulisci`, poi `pieghe_viso` per quelle rimaste sulla faccia, come la fessura sotto il labbro), liscia l'interno delle orecchie, calcola l'ombra della mascella (`luce.ombra_v`) e dove ogni punto dell'orecchio prende il disegno.
  5. Per la pagina, `_calva_d.json` diventa `testa_calva.json` (stessa geometria, senza la mappa d'ombra, che la pagina calcola per pixel).
- **Orecchie:** il disegno interno viene dal suo profilo (`orecchio_tex.py` → `orecchio.png`) e si stende come un decalco visto di lato. `orecchio_uv.py` dà a ogni punto dell'orecchio il suo posto sul disegno, deformato in modo che il contorno disegnato cada sul bordo vero del modello. Il disegno vale solo sulla faccia esterna dell'orecchio: sul dorso, visto da dietro, faceva sbavature.
- **Controlli:** `anteprima/_calva.html` e `_calva.js` fanno le foto di qualsiasi vista (anche ingrandite, con `&dbg=1` i colori dicono la posizione 3D di ogni pixel); `_prova_pagina.js` apre la pagina come un portatile e come un telefono, preme i tasti delle viste e lo zoom, e stampa errori e FPS.

| Difetto (seconda tappa) | Causa | Rimedio |
|---|---|---|
| Fessura sotto il labbro inferiore, da davanti si vedeva il collo | Un triangolo del mento girato al contrario, senza piegarsi contro i vicini | `pieghe_viso` cerca anche i triangoli rovesciati davanti a bocca e mento e li liscia sul posto |
| Doppia riga sul bordo dell'orecchio di profilo | Il contorno disegnato e il bordo del modello non coincidevano | `orecchio_uv.py` deforma il disegno attorno al centro dell'orecchio, angolo per angolo |
| Righe bianche e cuneo marrone nell'orecchio | Riflessi sottili e l'ombra della mascella del disegno | In `orecchio_tex.py` niente più chiaro della pelle; sotto l'orecchio e davanti al trago solo pelle |
| Sbavature grigie sul dorso delle orecchie, viste da dietro | Il disegno di lato steso anche sulla piega del bordo che guarda indietro, e le macchie color pesca del disegno | Il disegno sfuma dove l'orecchio guarda indietro; le tinte a pochi punti dalla pelle diventano pelle; tolto un ciuffo di capelli rimasto davanti all'orecchio |
| Trattini neri dietro le orecchie | Il contorno nelle pieghe tra orecchio e testa | Attorno alla radice dell'orecchio il contorno va 6 mm più indietro: la sagoma contro il fondo resta |
| Righe grigie che correvano sulle spalle | Il contorno sfumava insieme alla pelle, ma una riga scura al 20% si vede, la pelle no | Il contorno sfuma poco prima della pelle (tra y 1,512 e 1,478) |

FPS della testa calva senza scheda video (SwiftShader): 22–30 nel portatile 1280×860, 25–43 nel telefono 390×844. Sul telefono di Denis si leggono in alto a destra della pagina.

## Secondo giro sulla testa calva: i quattro punti

Sulla testa calva Denis ha scritto «non ci siamo ancora bro». Gli ho mandato quattro punti e ha risposto «vai»:

1. occhi e sopracciglia si deformano quando la testa gira;
2. di tre quarti il naso è solo una riga;
3. l'ombra nera della mascella è troppo spessa vicino all'orecchio;
4. il collo è un tubo dritto.

Per l'1 e il 2 la faccia non è più un solo disegno proiettato da davanti: ci sono anche il suo disegno di tre quarti e quello di profilo, e mentre la testa gira si passa piano dall'uno all'altro. Davanti gli occhi restano quelli approvati.

- **Naso in 3D vero** (`naso.py`: `pelle_d.npz` → `pelle_e.npz`): stretto come nel suo profilo, così di tre quarti la cresta diventa il contorno. Il profilo ricalcato sul suo disegno non è nel repository: `naso.py` lo legge da `anteprima/_tracce.json` (o dal file indicato in `TRACCE`), che resta sulla macchina.
- **Collo e mascella:** il collo si allarga verso le spalle (`mascella.py`, `a_collo`); le linee dei muscoli del collo vengono dai suoi due disegni (`linee_collo.py`, anche queste lette da `_tracce.json`); l'ombra nera della mascella si assottiglia verso l'orecchio (nella pagina, per pixel).
- **Le altre due facce:** `viso_tq.png` (tre quarti) e `viso_pf.png` (profilo), ritagliate dai suoi disegni e proiettate ognuna dalla sua direzione (35° e 90°). Gli script che le fanno (`facce_viste.py`, `viste_tex.py` e gli aiuti `_tq_*`, `_pf_*`, `_piccoli.py`) contengono i contorni ricalcati e restano fuori dal repository. `vista_vis.py` scrive nel modello `vis`: per ogni punto, se è la prima superficie vista da quella direzione (così il lato del naso non prende un pezzo dell'occhio lontano).
- **Il passaggio** (`morfo.py` → `viso_morf.json`): coppie di punti corrispondenti tra i disegni, prese su foto dei soli disegni a 17° (davanti ↔ tre quarti) e a 60° (tre quarti ↔ profilo). Le principali sono a mano (sopracciglio con sopracciglio, palpebra con palpebra), poi si aggiungono i bordi (`_bordi.py`) e il flusso ottico (`_flusso.py`). `morfo.py` ne ricava i campi di spostamento nello spazio della tessitura: per ogni disegno lo spostamento intero e quello a metà strada, così le forme intermedie sono quelle dei disegni. Nella pagina ogni disegno scivola verso la forma del successivo (davanti → tre quarti tra 4° e 32°, tre quarti → profilo tra 48° e 82°) e i due si danno il cambio a metà. Dal lato destro della testa si usano gli stessi disegni specchiati.
- **Peso:** ogni disegno si legge solo dove si vede a quell'angolo; il resto della testa salta tutto.
- **Prove:**
  - `_morf_prova.py`: prova in 2D su una coppia di foto, a vari punti del passaggio, accanto alla dissolvenza semplice;
  - `_morf_meta.py`, `_morfo_diag.py`, `_morfo_vedi.py`: controllano la metà strada, i salti e le frecce;
  - `_foglio.py`: fogli di provini;
  - `_giro_pagina.js`: gira la testa nella pagina vera, trascinando;
  - `_fps.js`: confronta gli FPS di due pagine;
  - `_carica.js`: stampa gli errori della pagina.

Come si rifà (in `strumenti/nuova/`, con i dati locali):

1. `python3 naso.py`, poi `python3 calva.py pelle_e.npz ../anteprima/_calva_d.json`
2. `python3 linee_collo.py ../anteprima/_calva_d.json`
3. `python3 per_pagina.py ../anteprima/_calva_d.json ../anteprima/testa_calva.json`
4. `python3 vista_vis.py ../anteprima/_calva_d.json ../anteprima/testa_calva.json`
5. `python3 morfo.py ../anteprima/_calva_d.json _morf17_cd.json _morf60_cd.json ../anteprima/viso_morf.json`

| Difetto (secondo giro) | Causa | Rimedio |
|---|---|---|
| La pagina restava su «Carico il modello…» | Lo stesso nome (`VISTE`) usato due volte nel codice | Rinominato (`VTEX`) |
| Pagina più pesante: FPS da 26 a 14 senza scheda video | Ogni pixel della pelle leggeva tutti e tre i disegni | Ogni disegno si legge solo dove si vede: FPS come prima |
| Striscia marrone sulla punta dell'occhio tra 65° e 85° | Il disegno di profilo sfumava sulla pelle che guarda avanti: il suo nero, mezzo trasparente, diventava marrone e si allungava | Il profilo si ferma netto dove la pelle gira in avanti (normale tra 0,10 e 0,14 di lato) |
| Coda del sopracciglio vicino sdoppiata a 17–19° | Le coppie mandavano la coda lunga del sopracciglio di fronte sull'ala della palpebra di tre quarti | Sopracciglio con sopracciglio, ombra con l'incavo, palpebra con l'ala |
| Naso sparito tra 20° e 24° girando verso destra | Il naso di fronte se ne andava prima che si vedesse il contorno; tenerlo tutto lasciava un triangolo marrone rivolto verso di te | Resta solo la sua linea scura, fino a 27° |

FPS del secondo giro senza scheda video (SwiftShader): 21–29 nel portatile 1280×860, 30–40 nel telefono 390×844, come prima di questo giro.

## Terzo giro sulla testa calva

Sul secondo giro Denis ha scritto «non ci siamo ancora bro», poi «guarda bene bro dai fammi domande con rispo». Alle domande a scelta ha risposto:

- cosa non va: forma della testa, naso e faccia, orecchie, difetti mentre gira;
- le viste che contano: davanti, tre quarti, profilo;
- il cranio: «fallo normale»;
- le ombre: «vedi tu» (restano nette, come nei suoi disegni).

Cosa è cambiato:

- **Cranio normale** (`cranio.py`): la forma viene dal corpo base di MakeHuman (CC0), scalato perché occhi e mento coincidano con quelli di Ren e la fronte stia sulla sua. Si muove solo il cranio: cima, fronte sopra le sopracciglia, lati sopra le orecchie e nuca, lungo raggi da un punto dentro la testa. Faccia disegnata, mascella, orecchie e collo restano dove sono, con un bordo morbido. Il file di MakeHuman (`base.obj`) resta sulla macchina: `MH_OBJ` dice dov'è.
- **Orecchie modellate:**
  - `orecchio_via.py` toglie le vecchie e chiude il buco con pelle nuova che continua il lato della testa.
  - `orecchio_contorno.py` prende il contorno visto di lato dal suo disegno di fianco: il bordo della pelle dove l'orecchio tocca i capelli, più due linee messe a mano (la radice e il bordo del lobo). Linee e contorno sono ricalcati sul disegno e restano sulla macchina.
  - `orecchio_nuovo.py` ne fa una lamina chiusa col bordo arrotolato e la conca a scodella, che si stacca dalla testa fino a circa 1 cm sul bordo dietro, e la unisce alla testa con un'unione booleana (manifold3d). Testa e orecchie sono una superficie sola, niente pezzi incollati.
  - Il disegno dell'orecchio si stende diritto di lato (`ouv` = z, y), perché il contorno è già il suo; l'ombra della mascella non ci va sopra.
- **Fine della mascella** (`mascella_fine.py`): sotto l'orecchio la pelle è rifatta come la superficie più liscia che combacia col resto (bi-Laplaciano coi pesi cotangenti), così il bordo a V della mascella sfuma prima dell'orecchio invece di girare in su.
- **Naso:**
  - `naso_tex.py` ridisegna sulla tessitura della faccia la linea nera e l'ombra del naso, con le larghezze misurate sul suo disegno di fronte. Il profilo misurato (`_naso_profilo.json`) resta sulla macchina; il codice è generico.
  - Nella pagina, girando, la sua linea passa al contorno del naso senza linee doppie. Il contorno nasce dalla linea tra 26,5° e 29° (l'angolo a cui la camera vede davvero quel punto), spesso 1,4 volte quello della testa, e si assottiglia verso la base dei lati del naso (`tpF`).
- **Sopracciglia viste dall'alto:** più la camera è alta, più la pelle deve guardare avanti per prendere il disegno di fronte. Vista dritta non cambia niente.

| Difetto (terzo giro) | Causa | Rimedio |
|---|---|---|
| Cranio lungo dietro, fronte inclinata, cima a punta | Sopra e dietro non c'è un suo disegno: la forma l'avevo decisa io | Il cranio normale di MakeHuman, scalato su Ren (`cranio.py`) |
| Orecchie fuori posto e staccate dalla testa | Erano quelle del modello di partenza, col disegno steso sopra come un decalco | Orecchie nuove sul suo contorno, unite alla testa |
| Crepe nere dietro la mascella, girando la testa | Una piega a gancio dove il taglio della mascella incontrava la pelle sotto l'orecchio | `mascella_fine.py` |
| Naso troppo grande | Linea e ombra della prima faccia erano più grandi del suo disegno, circa del 20% | `naso_tex.py` con i suoi spessori |
| Due linee sul naso tra 20° e 30° | Il contorno del naso nasceva accanto alla sua linea, non sopra, e da quel lato si vedeva la guancia lontana in mezzo | Il contorno nasce dalla linea e si assottiglia verso la base dei lati del naso (più presto tra gli occhi, dove il naso è più basso) |
| Contorno del naso più marcato della sua linea | Spesso 1,8 volte quello della testa | 1,4 volte |
| Sopracciglia che salivano sui lati della fronte, viste dall'alto | Il disegno di fronte, steso sulle tempie che girano, si allungava | Più la camera è alta, meno il disegno va sulla pelle di lato |

Rimasto, piccolo: una «V» di 2–3 pixel in cima alla linea del naso a 25–27°; un tratto doppio in fondo alla linea a 20–23° e nelle viste dall'alto (c'era già nel secondo giro); qualche puntino isolato e tenue a pochi angoli larghi.

Come si rifà il terzo giro (in `strumenti/nuova/`, con i dati locali; servono anche `pip install triangle manifold3d`):

1. `python3 orecchio_via.py pelle_e.npz pelle_e2.npz`
2. `python3 cranio.py pelle_e2.npz pelle_f2.npz`
3. `python3 mascella_fine.py pelle_f2.npz pelle_f4.npz`
4. `python3 orecchio_contorno.py <linee a mano>.json _orecchio/contorno.json [foto.png]`
5. `python3 orecchio_nuovo.py _orecchio/contorno.json pelle_f4.npz pelle_g.npz`
6. `python3 calva.py pelle_g.npz ../anteprima/_calva_g.json`, poi `linee_collo.py`, `per_pagina.py`, `vista_vis.py` e `morfo.py` come nel secondo giro, su `_calva_g.json`
7. `python3 naso_tex.py _naso_profilo.json <faccia di prima>.png ../faccia_tex.png`, poi la stessa immagine in `anteprima/faccia.png`

Controlli nuovi:

- `_cmp/vista_geo.py`: guarda una pelle con le sue normali vere, senza i trucchi della pagina (creste, pieghe, scalini);
- `_cmp/sez_fianco.py` (con `_cmp/disegna_sezioni.py`) e `_sez_naso.py`: sezioni attorno all'orecchio e attraverso il naso;
- `_cal_naso.py` e `_sil_naso.py`: da una foto della pagina in cui il colore dice il punto della tessitura, quale punto della faccia mostra ogni pixel e dove finisce il naso visibile;
- `_foglio_naso.py`: fogli di provini del naso a vari angoli.

`_giro_pagina.js` e `_fps.js` servono da sé i file della cartella: per questi due il server su 8767 non serve più. Con `ROTTE` provano copie di prova dei file della pagina; `_giro_pagina.js` fa anche il telefono (`VW=390 VH=844 DPR=2 MOBILE=1`).

FPS del terzo giro senza scheda video (SwiftShader): 26 nel portatile 1280×860 (23 prima), 34,5 nel telefono 390×844 (34,2 prima).

## Quarto giro sulla testa calva

Sul terzo giro Denis ha scritto «ci sei quasi». Alle domande a scelta ha risposto:

- davanti: prima «Viso più lungo e largo»; misurato, però, il suo disegno di fronte sotto la bocca è più corto, e tra le due cose ha scelto «Come il disegno»;
- di fianco: «Profilo come il tuo», cioè come il suo disegno;
- girando la testa i difetti ci sono, «sul naso»;
- altro: le sopracciglia «si buggano» e il collo «deve esse uguale» in tutte le viste;
- e poi: «guardalo bene scannerizzalo ad ogni millimetro e fallo in quel modo».

Cosa è cambiato:

- **Una scala sola:** i suoi disegni non hanno tutti la stessa scala. Vale quella del foglio di fronte; il disegno di fianco è scalato perché da occhio a mento ci sia la stessa distanza (0,822 di prima, con l'occhio fermo). Mascella, profilo, gola, nuca, collo, naso e orecchio sono ricalcati a questa scala in file che restano sulla macchina (`mento_param.json`, `naso_param.json`, `_orecchio/contorno_h.json`, `_tracce.json`).
- **Mento, mascella e collo** (`mento.py`), con faccia disegnata e occhi fermi:
  - stringe i lati della testa sotto le orecchie verso la sua sagoma di fronte;
  - porta labbra e mento sul suo profilo e la nuca sulla sua linea;
  - taglia sotto la nuova V e la unisce al collo;
  - liscia la fine della mascella.
- **Naso** (`naso_profilo.py`): rifatto sulla nuova linea di profilo. I punti si muovono solo in profondità, così la faccia disegnata resta dov'è.
- **Orecchie** (`orecchio_nuovo.py`): conca, lobo e spessori seguono il riquadro del contorno (`in_scala`). Col contorno alla scala comune le orecchie vengono più avanti, col lobo più alto, e sporgono di più.
- **La piega sotto la mascella** (`piega.py`):
  - i triangoli che attraversano la piega, lo spigolo arrotondato del mento e la cresta della gola sono tagliati in 4×4;
  - i punti nuovi vanno sulla superficie giusta;
  - tutto il resto del modello resta identico.
- **Pagina:**
  - davanti, tre quarti e profilo si danno il cambio in circa 1,5°, dove il passaggio li ha già portati uno sull'altro;
  - del naso, la sua linea e il contorno sono un tratto solo;
  - l'ombra nera della mascella si calcola per pixel, da quanti millimetri il punto è sotto la V;
  - `spigolo_glsl.py` scrive nello shader lo spigolo della mascella preso da `mento_param.json`.

| Difetto (quarto giro) | Causa | Rimedio |
|---|---|---|
| Sopracciglia, occhi e bocca doppi girando la testa | Per 5–7° si vedevano due disegni insieme, mezzi trasparenti | Cambio in 1,5°, dove i due disegni coincidono |
| Striscia chiara a puntini tra sopracciglio e palpebra, a 20–35° | Presa male dal suo disegno di tre quarti | Marrone pieno come di fronte (in `viso_tq.png`) |
| Piccola V in cima al naso a 25–27°, tratto doppio a 20–23° e dall'alto | La sua linea finiva dove il contorno nasceva, un pixel o due più in là | La linea resta solo in un cuneo sotto la cima. La striscia tra linea e contorno prende il nero del contorno e lo lascia quando la linea se n'è andata |
| Bordo a dente di sega del nero sotto la mascella, visto dal basso | Triangoli di 5 mm messi a caso di traverso sulla piega, e i millimetri sotto la V mediati tra i loro angoli | `piega.py`; i millimetri sotto la V calcolati per pixel |
| Strisce nere che andavano e venivano sotto la mascella, da dietro o di lato | Se la mascella copriva un punto del suo sotto era questione di decimi di millimetro | Ombra solo dove la strada verso la luce sale nella mascella di almeno 0,75 mm |
| Gola 2–3 mm dietro la sua linea | L'arrotondamento della cresta ne porta indietro il mezzo di n·R/4 (2,2 mm) | La punta del cuneo va avanti di tanto (`mento.imposta`) |
| Fondo del mento 3 mm dietro la sua linea | Il bersaglio calcolato sui triangoli grossi mescolava il davanti del mento col sotto | Il bersaglio si calcola su una copia della pelle più fine in fondo al mento (`mento.bersaglio`). La pelle tiene i suoi triangoli: più fini, si piegavano |
| Spigolo del mento tagliato | Triangoli di traverso anche sullo spigolo arrotondato e sulla cresta della gola | `piega.py` taglia anche questi (`tagliano`) |
| Una riga vuota in più nella pagina a ogni passata di `spigolo_glsl.py` | Il modello del testo finiva con un a capo | Tolto: due passate danno la stessa pagina |

Misure, contro le sue linee:

- gola: in media −0,02 mm, al massimo 1,2 mm dove la gola incontra la piega;
- profilo di labbra e mento: in media −0,03 mm, al massimo 1,75 mm;
- nuca: −0,4 mm;
- collo: +0,4 mm.

La mappa del passaggio (`viso_morf.json`) non è stata rifatta, perché gli ultimi ritocchi muovono solo mento e gola. A 10°, 17°, 25°, 45°, 60° e 75° occhi, sopracciglia e bocca sono identici pixel per pixel.

Come si rifà il quarto giro (in `strumenti/nuova/`, con i dati locali):

1. `python3 mento.py mento_param.json pelle_f4.npz pelle_h4.npz`
2. `python3 naso_profilo.py naso_param.json pelle_h4.npz pelle_h4n.npz`
3. `python3 orecchio_nuovo.py _orecchio/contorno_h.json pelle_h4n.npz pelle_h.npz`
4. `python3 -c "import mento,json; mento.imposta(json.load(open('mento_param.json'))); import calva; calva.calva('pelle_h.npz', '../anteprima/_calva_h.json', v=True)"`: `calva.py` deve conoscere la V nuova.
5. `linee_collo.py`, `per_pagina.py` e `vista_vis.py` come nel secondo giro, su `_calva_h.json`, fino a `testa_calva.json`.
6. `python3 piega.py mento_param.json ../anteprima/testa_calva.json ../anteprima/testa_calva.json`. Se cambiano i bersagli, prima cancellare `_piega_campo.npz`.
7. `python3 spigolo_glsl.py mento_param.json ../anteprima/testa_ren.html`
8. `morfo.py` come nel secondo giro, solo se si muove la faccia (circa 25 minuti).

Controlli nuovi:

- `_telefono.js`: la pagina come la vede un telefono, avvolta come quando è pubblicata;
- `_conta.js`: triangoli e chiamate di disegno per fotogramma.

Le foto delle viste si fanno con `_giro_pagina.js`. I confronti punto per punto con le linee ricalcate restano sulla macchina.

FPS del quarto giro senza scheda video (SwiftShader): 21 nel portatile 1280×860 (26 nella versione 4), 28 nel telefono 390×844 (34). Pesano i triangoli in più della piega: da 17.736 a 23.162. Sul telefono di Denis si leggono in alto a destra della pagina.

## Quinto giro sulla testa calva

Sul quarto giro Denis ha scritto «Sistema ancora la testa», poi «guardalo bene scannerizzalo ad ogni millimetro e fallo in quel modo». Ho confrontato la testa coi suoi fogli vista per vista e gli ho mandato un foglio con otto differenze numerate:

1. davanti, le linee del collo, che nel suo disegno scendono a V;
2. davanti, il marrone sotto il mento;
3. davanti, la V nera sotto il mento;
4. davanti, la riga del naso;
5. di fianco, il sotto del mento;
6. di fianco, la fascia sotto la mascella;
7. di fianco, la linea del collo;
8. di tre quarti, l'orecchio.

Per i punti da 1 a 7 ha risposto «Sì, sistemali tutti». Per l'8 ha scelto «Si adatta girando»: di tre quarti l'orecchio viene avanti come nei suoi disegni, davanti e di profilo resta dov'è, e in mezzo si passa piano dall'uno all'altro, come fa già la faccia.

Cosa è cambiato:

- **Linee del collo, una per vista** (punti 1 e 7):
  - `linee_viste.py` prende la linea del muscolo del collo da ognuno dei suoi tre disegni (davanti, tre quarti, fianco). Per ogni vista scrive nel modello l'angolo attorno al collo, altezza per altezza (`linee.viste`). Le linee sono ricalcate, quindi lo script resta sulla macchina.
  - Nella pagina (`LINEA_VISTE`) le tre linee si mescolano secondo da dove guarda la camera: davanti è la sua V, di fianco la linea va in avanti, col marrone del suo profilo.
  - Girando, la linea tiene sullo schermo la sua larghezza ed è sottile alle due punte, come i suoi tratti.
- **Sotto il mento, davanti** (punti 2 e 3; `Q5` nella pagina):
  - il marrone è solo dove l'ha messo lui: una striscia lungo i bracci della V e un cuneo stretto sotto la punta;
  - il nero buttato sul collo si ferma 2 mm prima, ai lati del centro;
  - in mezzo il nero del mento comincia 3,2 mm più in basso;
  - tutto questo vale solo davanti e sfuma quando la luce gira di lato.
- **La riga del naso** (punto 4): più sottile e più corta, come la sua.
  - `tratti_tex.py` la ridisegna sulla tessitura della faccia dalle forme ricalcate (`_naso_q5.json`, sulla macchina).
  - `campo_tratto.py` ne fa una mappa delle distanze (`naso_df.png`, 64×256). Girando, la pagina ridisegna la riga da lì, larga quanto serve e col bordo netto (`NQ`).
- **Sotto il mento, di fianco** (punti 5 e 6):
  - `alza_sotto.py` alza il sotto del mento verso la gola come nel suo profilo, fino a 3,5 mm, e il bordo della V non si muove. Lo script stampa le costanti con cui la pagina alza allo stesso modo il livello della V (`SOTTO`).
  - La sua linea della mascella, dove comincia il nero, sta 1,2 mm sotto il bordo della V verso l'orecchio e 0,6 mm dal mezzo della mascella al mento. Sotto la fascia marrone non va niente di scuro.
  - All'angolo della gola il nero scende lungo la gola fino a una punta 3 mm più in basso, come nel suo disegno.
- **L'orecchio di tre quarti** (punto 8):
  - Nei suoi disegni di tre quarti l'orecchio è più avanti e più stretto: rispetto al modello il bordo davanti è circa 6 mm più vicino alla faccia, il mezzo da 9 a 11,5 mm, il bordo dietro da 16 a 18 mm, e il lobo è circa 4,5 mm più alto. Davanti e di profilo invece è dove l'ha il modello.
  - `slitta.py` calcola una volta sola, sulla pelle, come deve essere l'orecchio a 35°. Orecchio e pelle attorno scivolano avanti di 10° e in su di 4,5 mm lungo una testa liscia, e ogni punto tiene la sua altezza sopra di essa: la forma della testa e la sagoma non cambiano. Dietro il bordo davanti la lamina si avvicina alla radice (0,4 della distanza) e sporge meno (0,45).
  - Le ombre:
    - l'orecchio prende le normali della sua forma nuova;
    - la pelle spostata prende quelle della testa dove arriva;
    - la conca che l'orecchio più stretto lascia in vista è riempita;
    - dietro l'orecchio la pelle prende l'ombra da una superficie liscia fatta su di lei (un polinomio, scarto medio 1,2 mm).
  - Ogni punto spostato porta il suo spostamento nel modello (`pelle.ore`, 3466 punti). Nella pagina (`ORE`) lo spostamento entra secondo l'angolo, solo per l'orecchio dal lato della camera: niente a 0° e a 90°, tutto a 35°. Il contorno si sposta insieme alla pelle.
  - Le misure dell'orecchio vengono dai suoi disegni, quindi `slitta.py` resta sulla macchina.

| Difetto (quinto giro) | Causa | Rimedio |
|---|---|---|
| Dritto davanti, la linea del collo del lato lontano era quella vista da dietro | Per uno zero col segno meno, l'angolo della camera usciva 180° invece di 0° | L'angolo si calcola in un altro modo (`asin`) |
| La riga del naso si spezzava girando | Disegnata sottile come la sua, dove il dorso del naso si mette di taglio diventava un filo | Ridisegnata dalla mappa delle distanze, larga fino a 6 volte la sua |
| Un secondo dente accanto alla punta del naso, girando | La narice, un tratto scuro dentro l'ombra, restava accanto alla riga | Tra 6° e 14° la narice torna marrone come l'ombra |
| Una striscia di pelle dentro il nero del mento, da 20° | Il nero abbassato in mezzo, visto di lato sullo spigolo arrotondato | L'abbassamento vale solo davanti e torna su tra 2° e 9° |
| Una punta marrone sotto la striscia, vista di lato | La punta del cuneo restava fuori dal nero | Girando la punta sale nel nero e sparisce entro 19° |
| Una piega dove il sotto alzato incontra la gola, di fianco | La gola segue il sotto alzato solo in parte | La copre il nero dell'angolo della gola, sceso di 3 mm come nel suo disegno |
| Il bordo basso davanti dell'orecchio senza contorno, di tre quarti | La zona del contorno si calcolava dove il punto era prima di scivolare | Si calcola dove il punto è disegnato |
| Trattini neri nella fascia marrone dietro l'orecchio, di tre quarti | L'orecchio più stretto lascia in vista la pelle dietro, quasi di taglio, e le sue piccole onde disegnavano pezzi di contorno | Conca riempita; lì il contorno va 15 mm indietro lungo la vista e resta sul bordo della testa |
| Ombra a scalini dietro l'orecchio, tra 35° e 50° | La luce ci arriva quasi radente e i triangoli grossi fanno scalini | Ombra dalla superficie liscia |
| Un ponte marrone frastagliato dietro l'orecchio a 35° | La superficie liscia entrava troppo larga | Entra tra 90° e 98° attorno alla testa e tra 0,5 e 3 mm dall'orecchio |
| Il contorno del lobo rotto in due righine, di tre quarti | Il lobo più stretto sta più vicino alla testa: il contorno, spinto indietro dei soliti 3 mm, finiva dietro la pelle della mascella | Sul lobo il contorno va indietro solo 0,9 mm |

Gli 8 punti sono stati controllati sul foglio della lista, coi cerchi nello stesso posto sul suo disegno e sul modello. Restano differenze piccole: davanti il fondo del mento è 0,9 mm più alto del suo; di fianco la linea della gola è circa 1 mm più avanti; il contorno nero sotto il mento è più spesso della sua linea. Rimasti anche, come nella versione 5: qualche puntino in cima all'orecchio davanti e un piccolo uncino davanti al lobo a −35° e −50°. Dietro l'orecchio la fascia d'ombra di tre quarti andrà sotto i capelli.

Come si rifà il quinto giro (in `strumenti/nuova/`, con i dati locali, partendo da `testa_calva.json` della versione 5):

1. `python3 linee_viste.py <modello>.json scrivi`
2. `python3 alza_sotto.py <modello>.json <alzato>.json 3.5`, e nella pagina (`SOTTO`) le costanti che stampa
3. `python3 vista_vis.py <alzato>.json`, poi di nuovo `linee_viste.py <alzato>.json scrivi`: la geometria si è mossa
4. `python3 tratti_tex.py _naso_q5.json <faccia della versione 5>.png faccia_q5.png`, poi `python3 campo_tratto.py _naso_q5.json 2 472,392,552,604 64,256 ../anteprima/naso_df.png 8`
5. `python3 slitta.py --dati _ore.json 10 4.5 0.4 0.45`, poi `_ore.json` nel modello come `pelle.ore`
6. Il modello diventa `testa_calva.json`, `faccia_q5.png` diventa `faccia.png`.

Rifatto da capo, il quinto giro viene identico byte per byte alla versione 6 pubblicata, in 12 secondi.

Controlli nuovi (sulla macchina, perché usano le misure dell'orecchio): ingrandimenti prima/dopo dell'orecchio vista per vista, il chiaro-scuro ricostruito punto per punto, la luce su ogni punto per angolo e altezza, i punti della pelle sotto un pixel dello schermo e i trattini di contorno ritrovati sulla pelle.

FPS del quinto giro senza scheda video (SwiftShader): 20 nel portatile 1280×860 e 26 nel telefono 390×844; la versione 5, misurata nello stesso modo, 18,7 e 25,7: uguali, entro la variazione delle misure. Triangoli 23.162, come prima. L'orecchio che scivola non aggiunge triangoli: la pagina legge solo i dati già calcolati. Una tessitura in più, `naso_df.png` (64×256).

## Sesto giro sulla testa calva

Sulla versione 6 Denis ha scritto «bro dai anche tu. non farmi domande arrivaci da solo a tutti gli errori». Quindi niente liste da approvare: ho girato la testa da solo e ho tolto tutto quello che saltava, sfarfallava o non era come nei suoi disegni. I giri di controllo:

- mezzo grado alla volta, da 0° a 90° per lato;
- da lontano, a due scatti di zoom e ingrandita al massimo sul naso;
- su ogni giro un aiuto (sulla macchina) cerca i segni che durano un fotogramma solo e i salti più grandi tra un fotogramma e il successivo; poi li guardo ingranditi.

Cosa è cambiato:

- **Ai cambi di disegno niente salti** (davanti→tre quarti verso 19,5°, tre quarti→profilo verso 66,5°). Le coppie di punti che fanno combaciare i disegni erano prese sulla testa e sui disegni di prima. Ora:
  - `modifiche.py` trova come si sono spostati i segni di un disegno tra due sue versioni;
  - `orto.py` fa le foto di un disegno posato sulla testa, negli stessi quadri di `morfo.py`;
  - `riporta_coppie.py` porta le coppie sulla testa e sui disegni di adesso, poi `morfo.py` rifà le mappe.
- **Mappe al posto giusto.** In `morfo.py` il G-buffer scriveva per difetto e leggeva arrotondando: le mappe uscivano spostate di 0,2 mm.
- **Righe lisce da vicino.** Le mappe lette come byte filtrati tornano a 8 bit: da vicino ogni riga faceva scalini di 1,5 texel, fino a 6. Su WebGL2 la pagina le carica a mezza precisione, centrate sullo zero (`mappa()`).
- **La riga del naso tra 19° e 38°.** Dipinta sulla pelle, dove il dorso del naso si mette di taglio diventa un filo. `linea_naso.py` la calcola come curva sulla pelle (`pelle.ln`), dove la mostra il disegno davanti spostato dalle mappe della pagina: per 21 passi della dissolvenza e per tutti e due i lati. Va rifatta ogni volta che cambiano le mappe. Più avanti nel giro, però, le mappe nuove appiattiscono l'uncino sotto la punta verso la narice, mentre nel suo disegno di tre quarti scende, come il contorno del naso che lo prende da 28°. Così tra 23° e 27°, quando la riga dipinta è già sparita e il contorno non è ancora nato, la curva passa alla forma che le davano le mappe della versione 6. Nella pagina (`LINEA_NASO`):
  - da 21,5° la riga viene dalla curva, larga uguale sullo schermo;
  - tra 28,5° e 31° il dorso passa nel contorno del naso;
  - tra 35,5° e 37,5° il gancio sotto la punta lascia il posto al contorno.
- **Il contorno.** Per sapere quanto la pelle è di taglio usa le normali vere della superficie (`normali_geo.py`, `ng`), non quelle piegate per la luce. Sulla faccia e sulla fronte va 20 mm indietro lungo la vista. Sull'orecchio va indietro secondo quanto ogni punto sta sollevato sulla testa (`altezza_ore.py`, `oh`).
- **L'occhio di profilo.** Tre quarti e profilo non si mescolano più secondo l'angolo: passato il cambio di 1,5°, si va dall'uno all'altro con una dissolvenza di 0,1 s (`SCAMBI`). `vista_vis.py` calcola cosa sta davanti a 0,1 mm, con 0,8 mm di tolleranza.
- **Dietro.** `liscia_normali.py` liscia le normali di collo e nuca, tra 100° e 180° attorno alla testa e tra 1,44 e 1,58 m di altezza.

| Difetto (sesto giro) | Causa | Rimedio |
|---|---|---|
| Occhi, bocca e narice saltavano ai cambi di disegno (19,5° e 66,5°) | Le coppie delle mappe erano prese sulla testa e sui disegni di prima | Riportate su quelli di adesso, mappe rifatte |
| Mappe spostate di 0,2 mm | Il G-buffer di `morfo.py` scriveva per difetto e leggeva arrotondando | Legge per difetto anche lui |
| Da vicino tutte le righe a scalini | Le mappe lette come byte filtrati tornano a 8 bit | Su WebGL2 mappe a mezza precisione |
| La riga del naso tra 19° e 38° si spezzava; ingrandita faceva una piega a 21-22°, una coda a zig-zag, una bandierina e una seconda riga grigia | Dipinta sulla pelle, dove il dorso si mette di taglio diventa un filo | Curva sulla pelle (`linea_naso.py`) che la pagina disegna da 21,5° |
| Ingrandita, a 17-22° una seconda riga sbiadita e uno scalino sulla coda del naso | La curva calcolata con le mappe di prima: il bordo della riga dipinta restava fuori | Curva dalle mappe della pagina |
| A 27-28° l'uncino sotto la punta saltava da piatto a in giù | Le mappe nuove appiattiscono l'uncino verso la narice; il contorno e il suo disegno di tre quarti scendono | Tra 23° e 27° la curva passa alle mappe della versione 6 |
| Un filo marrone sotto la riga del naso tra 19° e 22° | L'ombra dell'ala lontana, schiacciata | Lì è larga un terzo, col bordo morbido |
| A 22° il marrone sotto la punta nera del mento tagliato di colpo, dal lato lontano | Le fasce di fianco cominciavano a 40 mm | Un margine di 190 mm che si esaurisce piano |
| Davanti, righine grigie su guance e tempie, e di lato all'angolo dell'occhio | Le piccole onde del contorno, viste di taglio | Sulla faccia e sulla fronte il contorno va 20 mm indietro |
| Puntini neri che bucavano la pelle (c'erano anche nella versione 6) | Il contorno guardava le normali piegate per la luce, fino a 50° | Normali vere (`ng`) |
| L'occhio doppio vicino a 65° | Tre quarti e profilo si mescolavano secondo l'angolo | Un disegno solo per volta, dissolvenza di 0,1 s |
| Di profilo, ciuffetti neri e una striscia marrone davanti all'occhio tra 68° e 80° | Code di tratti nel disegno di fianco; cosa sta davanti calcolato a 0,25 mm, e una piega di 0,7 mm sotto il sopracciglio | Code tolte dalla tessitura (sulla macchina); `vista_vis.py` a 0,1 mm e 0,8 mm di tolleranza |
| Dietro, ombre a dente di sega su collo e nuca | Con la luce radente, normali che oscillano di 1-2° spostano il bordo dell'ombra di un millimetro a grado | Normali lisciate (`liscia_normali.py`) |
| Il contorno dell'orecchio non seguiva l'orlo e il lobo | Spinto indietro della stessa misura dappertutto | Spinta secondo l'altezza sulla testa (`oh`) |
| Righe doppie sull'orecchio (un uncino in alto, righine sul bordo) | Il disegno dell'orecchio ha le sue righe sottili, e ora l'orlo lo disegna il contorno | Righe sottili tolte dal disegno: restano la conca marrone e i suoi tratti neri (sulla macchina) |

Restano le differenze piccole della versione 6: davanti il fondo del mento è 0,9 mm più alto del suo, di fianco la linea della gola è circa 1 mm più avanti e il contorno nero sotto il mento è più spesso della sua linea. Ingrandita al massimo, dove la riga passa nel contorno resta qualche segnetto che dura mezzo grado: sul ponte del naso tra 28° e 30°, e verso 26° una tacca di pochi pixel in fondo all'uncino (più piccola che nella versione pubblicata prima).

Come si rifà il sesto giro (in `strumenti/nuova/`, con i dati locali, partendo da `testa_calva.json` della versione 6):

1. `python3 altezza_ore.py <versione 6>.json <a>.json`
2. `python3 normali_geo.py <a>.json <b>.json 3`
3. `python3 liscia_normali.py <b>.json <c>.json 100,180,1.44,1.58 10`
4. Le mappe: `python3 modifiche.py <disegno di prima>.png <disegno di adesso>.png <spostamenti>.json` per ogni disegno ritoccato, `python3 riporta_coppie.py <config>.json`, poi `python3 morfo.py <c>.json <coppie 17>.json <coppie 60>.json viso_morf.json`
5. `python3 linea_naso.py <c>.json <d>.json naso_df.png viso_morf.json <mappe della versione 6>.json 0.76,0.92`, con le mappe del punto 4
6. `python3 vista_vis.py <d>.json`
7. `<d>.json` diventa `testa_calva.json`. La tessitura di fianco e il disegno dell'orecchio ripuliti sono sulla macchina.

FPS del sesto giro senza scheda video (SwiftShader): 21 nel portatile 1280×860 (versione 6: 21) e 27 nel telefono 390×844 (28-29). Triangoli 23.162, come prima; nessuna tessitura in più.

## Com'è fatta la testa

- **Pelle:** una superficie sola (`pelle.py`). Sotto il collo c'è il corpo MakeHuman (CC0); sopra, la testa anime del suo modello. Le due parti sono unite a y 1,495 m.
- **Faccia:** occhi, sopracciglia, naso e bocca vengono dal suo foglio dei dettagli della testa. Sono una tessitura proiettata da davanti (`decal.py`, `esporta.py`).
- **Capelli:** una superficie sola, scolpita su una griglia da 1,5 mm con le sagome dei suoi tre disegni: davanti, dietro e fianco.
  - Le regole di scultura sono in `classi.py`, `massa4.py` e `scolpisci7.py`.
  - Comanda il disegno davanti: ogni colonna di capelli che lui ha disegnato resta.
  - Gli occhi, le sopracciglia e le orecchie restano scoperti.
- **Colori dei capelli:** dipinti coi disegni stessi, ognuno dal suo lato (`dipingi.py`). Nella pagina, ogni disegno vale secondo quanto la camera guarda dalla sua parte. Così davanti si vede il suo disegno davanti, di lato il fianco e in mezzo una miscela.

## Come si rifà

1. `python3 scolpisci7.py` → `capelli10_mc.npz`, `capelli10_phi.npy`
2. `python3 -c "import esporta; esporta.esporta_dipinti(out='web/modello16k.json', tris_capelli=16000)"`
3. `python3 esporta_web.py` → `anteprima/`, con dentro:
   - `testa.json`: geometria in base64, normali a 16 bit;
   - le tessiture;
   - i ritagli dei disegni.
4. Servire la cartella su `127.0.0.1:8767`, poi `node anteprima/_prova.js`:
   - controlla errori, FPS e scroll orizzontale;
   - fa le foto delle viste.

## Cosa non c'è

Non sono nel repository e restano solo sulla macchina:

- i disegni di Denis: `ren.png`, `ren_retro.png`, `rif_profilo.png` e il foglio dei dettagli;
- i dati del suo modello: `attuale.json` e `pelle.npz`;
- la faccia `faccia_tex.png`;
- tutto quello che ne esce: le tessiture dei capelli, i ritagli `disegno_*.jpg` (anche quelli di tre quarti), `testa.json`, `modello*.json`;
- della seconda tappa: `pelle_b.npz`, `pelle_c.npz`, `pelle_d.npz`, `_calva*.json`, `testa_calva.json`, `orecchio.png` e tutte le foto di confronto;
- del secondo giro: `pelle_e.npz`, `viso_tq.png`, `viso_pf.png`, `viso_morf.json`, `_tracce.json` (le linee ricalcate del naso e del collo), le coppie `_morf17*.json`, `_morf60*.json` e `_bordi60.json`, i ritagli dei disegni e gli script con i contorni ricalcati (`facce_viste.py`, `viste_tex.py`, `_tq_*`, `_pf_*`, `_piccoli.py`);
- del terzo giro: `pelle_e2.npz`, `pelle_f*.npz`, `pelle_g.npz`, i `_calva_*.json`, il corpo base di MakeHuman (`mh/`), le linee dell'orecchio messe a mano e il contorno (`_orecchio/contorno*.json`), il profilo del naso misurato (`_naso_profilo.json`), le facce di prova (`faccia_v3.png`, `_faccia_*.png`), le pagine di prova `_t_*.html`, tutte le foto e i fogli di confronto, e gli aiuti di confronto con posizioni prese sul suo disegno (`_cmp_naso.py`, `_cmp_viso.py`);
- del quarto giro:
  - le pelli `pelle_h*.npz`, `_calva_h.json` e `_piega_campo.npz`;
  - i bersagli ricalcati: `mento_param.json`, `naso_param.json`, `_orecchio/contorno_h.json` e le tracce `tracce_*`;
  - gli strumenti di misura e confronto con le linee ricalcate: `proietta.py`, `parametri.py`, `misura_bersagli.py`, `sovrapponi_tracce.py`, `tq_fondi.py`, `cmp_davanti_tutto.py`, `_per_altezza.py`, `_foglio_cf.py` e `ricostruisci.sh`;
  - le copie di `naso.py` e `linee_collo.py` con le linee dentro (nel repository le leggono da `_tracce.json`);
  - le pagine e i modelli di prova `_t_*`, e tutte le foto.
- del quinto giro:
  - `linee_viste.py` (le linee del collo ricalcate sui tre disegni) e `alza_sotto.py` (la salita misurata sul suo profilo);
  - le forme del naso ricalcate (`_naso_q5.json`), la faccia `faccia_q5.png` e la mappa `naso_df.png`;
  - `slitta.py` e `dati.py` con le misure dell'orecchio di tre quarti, i dati `_ore_*.json`, e gli aiuti di controllo e di prova della cartella `_q5/`;
  - i fogli della lista delle differenze, i modelli di prova `_t_q5*.json` e `_t_q6.json`, le copie della versione 5 (`_v5_*`) e tutte le foto.
- del sesto giro:
  - le uscite di `modifiche.py`, le configurazioni di `riporta_coppie.py` e le coppie riportate (riquadri e spostamenti presi sui suoi disegni);
  - la tessitura di fianco con le code dei tratti tolte e il disegno dell'orecchio ripulito, con i loro script;
  - la curva del naso: sta solo nel modello (`pelle.ln`), non nella pagina;
  - i modelli e le pagine di prova `_t_*`, le copie della versione 6 e quelle di passaggio (`_v6_*`, `_v7_*`);
  - gli aiuti dei giri di controllo, i confronti tra un giro e l'altro e tutte le foto.

## Difetti trovati e tolti prima di mandargli la pagina

| Difetto | Causa | Rimedio |
|---|---|---|
| Spalle tagliate a zig zag, con schegge nere | Il taglio della pelle a y 1,43 | Il busto sfuma nel grigio del fondo tra y 1,505 e 1,465. Da nessun lato si vede un bordo. |
| Puntini neri alla base del collo | Triangoli rovesciati dalla semplificazione, sulla giunta tra corpo e testa. Non venivano disegnati e lasciavano vedere il contorno nero da dentro. | `gira_rovesciati` in `esporta_web.py` li rigira. |
| Bordo seghettato dell'ombra sotto il mento | La superficie lì era accartocciata: le piccole pieghe si sovrapponevano sullo schermo. Lisciare solo le normali non bastava, e non era colpa della precisione (provato a 16 bit). | `collo_liscio`: il collo lisciato davvero (Taubin) e le normali prese dalla superficie liscia. |
| Trascinando in su o in giù, la testa scappava fuori dallo schermo | Girava attorno all'origine del mondo, 1,6 m più in basso | Ora gira attorno al suo centro: prima si volta, poi si inclina verso di te. Dal basso si ferma a -10°, per non vedere dentro il busto. |
| Il contorno bucava la pelle nelle conche (gola, clavicole) | Guscio a 1,6 mm dalla pelle | Il contorno della pelle è spinto indietro di 3 mm lungo la vista. Ogni contorno ha il suo shader: prima i due contorni ne condividevano uno, perché il codice era uguale. |

## Cosa manca

- **Capelli di fianco:** nella prima tappa dietro erano più corti e meno a punte del suo disegno. Collo e profilo della testa invece seguono i suoi disegni dal quarto giro della testa calva.
- **Capelli attorno all'orecchio:** dal quinto giro, di tre quarti l'orecchio scivola avanti. I capelli vicini dovranno scivolare con lui, con gli stessi dati (`pelle.ore`).
- **Da sopra** non c'è un disegno: dal terzo giro il cranio è quello normale di MakeHuman, come ha chiesto lui («fallo normale»).
- **Poi:** corpo, vestiti e la scheda intera davanti, fianco e dietro. I vestiti sono gilet col colletto alto, maglia incrociata, fascia, pantaloni larghi, fasce e stivaletti.

FPS misurati senza scheda video (SwiftShader): 28–33 a 1200×900, 45–50 a 400×860. Sul telefono si leggono in alto a destra della pagina.
