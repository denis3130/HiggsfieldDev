# Strada 2: un Ren nuovo, modellato col codice (in lavorazione)

**Stato (5/12/2026, sera):** seconda tappa, la testa senza capelli, al quarto giro (dopo «ci sei quasi» e le risposte di Denis alle domande a scelta). Niente è nel gioco.

Anteprima da girare col dito, accanto ai disegni di Denis: https://claude.ai/artifact/7uBYLKWCXcvzV89gNqwnVy (stesso link della prima tappa: ora mostra la versione 5, la testa calva del quarto giro).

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
- **Da sopra** non c'è un disegno: dal terzo giro il cranio è quello normale di MakeHuman, come ha chiesto lui («fallo normale»).
- **Poi:** corpo, vestiti e la scheda intera davanti, fianco e dietro. I vestiti sono gilet col colletto alto, maglia incrociata, fascia, pantaloni larghi, fasce e stivaletti.

FPS misurati senza scheda video (SwiftShader): 28–33 a 1200×900, 45–50 a 400×860. Sul telefono si leggono in alto a destra della pagina.
