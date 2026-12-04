# Strada 2: un Ren nuovo, modellato col codice (in lavorazione)

**Stato (4/12/2026, notte):** seconda tappa, la testa senza capelli, al secondo giro (i quattro punti approvati da Denis con «vai»). Niente è nel gioco.

Anteprima da girare col dito, accanto ai disegni di Denis: https://claude.ai/artifact/7uBYLKWCXcvzV89gNqwnVy (stesso link della prima tappa: ora mostra la testa calva del secondo giro).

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
- del secondo giro: `pelle_e.npz`, `viso_tq.png`, `viso_pf.png`, `viso_morf.json`, `_tracce.json` (le linee ricalcate del naso e del collo), le coppie `_morf17*.json`, `_morf60*.json` e `_bordi60.json`, i ritagli dei disegni e gli script con i contorni ricalcati (`facce_viste.py`, `viste_tex.py`, `_tq_*`, `_pf_*`, `_piccoli.py`).

## Difetti trovati e tolti prima di mandargli la pagina

| Difetto | Causa | Rimedio |
|---|---|---|
| Spalle tagliate a zig zag, con schegge nere | Il taglio della pelle a y 1,43 | Il busto sfuma nel grigio del fondo tra y 1,505 e 1,465. Da nessun lato si vede un bordo. |
| Puntini neri alla base del collo | Triangoli rovesciati dalla semplificazione, sulla giunta tra corpo e testa. Non venivano disegnati e lasciavano vedere il contorno nero da dentro. | `gira_rovesciati` in `esporta_web.py` li rigira. |
| Bordo seghettato dell'ombra sotto il mento | La superficie lì era accartocciata: le piccole pieghe si sovrapponevano sullo schermo. Lisciare solo le normali non bastava, e non era colpa della precisione (provato a 16 bit). | `collo_liscio`: il collo lisciato davvero (Taubin) e le normali prese dalla superficie liscia. |
| Trascinando in su o in giù, la testa scappava fuori dallo schermo | Girava attorno all'origine del mondo, 1,6 m più in basso | Ora gira attorno al suo centro: prima si volta, poi si inclina verso di te. Dal basso si ferma a -10°, per non vedere dentro il busto. |
| Il contorno bucava la pelle nelle conche (gola, clavicole) | Guscio a 1,6 mm dalla pelle | Il contorno della pelle è spinto indietro di 3 mm lungo la vista. Ogni contorno ha il suo shader: prima i due contorni ne condividevano uno, perché il codice era uguale. |

## Cosa manca

- **Di fianco non è ancora come il disegno:**
  - i capelli dietro sono più corti e meno a punte;
  - il collo è lungo;
  - la faccia di profilo è più lunga.
- **Da sopra** non c'è un disegno: la forma lì è decisa da me.
- **Poi:** corpo, vestiti e la scheda intera davanti, fianco e dietro. I vestiti sono gilet col colletto alto, maglia incrociata, fascia, pantaloni larghi, fasce e stivaletti.

FPS misurati senza scheda video (SwiftShader): 28–33 a 1200×900, 45–50 a 400×860. Sul telefono si leggono in alto a destra della pagina.
