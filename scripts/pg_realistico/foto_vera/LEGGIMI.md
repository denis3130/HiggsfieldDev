# Foto vera: la ragazza nel campo di grano, disegnata da un modello libero in locale

Perché esiste (2/1/2027): la figura intera in 3D (`../come_in_foto/`) è stata giudicata «sembra fake». Dopo tanti ritocchi il 3D fatto col
codice restava 3D: capelli da parrucca, viso da bambola, posa da manichino. Qui si cambia metodo: l'immagine la disegna un modello fotografico
**libero e gratuito, che gira sulla macchina di lavoro** (0 crediti, niente servizi esterni). Il codice 3D resta buono per i video, dove il
personaggio si deve muovere.

- **Il viso è inventato.** La foto dell'amica dell'utente **non si dà mai a un modello di immagini**, nemmeno un ritaglio o dati ricavati da lì:
  nel testo ci sono solo caratteristiche generali (capelli neri lisci, frangia piena, trucco scuro, sorriso appena accennato).
- La donna è adulta e vestita. Niente nomi di persone vere nei testi.
- È un'immagine generata: se si pubblica, non va presentata come la foto di una persona vera.

## Cosa serve

`prepara.sh [CARTELLA]` scarica tutto in una cartella (di serie `~/foto_vera`, circa 11 GB) e non tocca il repository.

| Pezzo | Cos'è | Licenza |
|---|---|---|
| Z-Image-Turbo (Tongyi-MAI), versioni OpenVINO `kascade/z-image-turbo-int8-ov` e `-int4-ov` | disegna la foto da un testo o rifà una parte di un'immagine, 8 passi | Apache 2.0 |
| FLUX.2 klein 4B (Black Forest Labs), `OpenVINO/FLUX.2-klein-4B-int4-ov` | da qui si usa il lettore del testo (Qwen3-4B, lo stesso per i due modelli); può anche rifare una scena partendo da un'immagine di riferimento (`klein.py`) | Apache 2.0 |
| OpenVINO 2026.5.1 | fa girare i modelli sul processore | Apache 2.0 |

Hugging Face limita quanto si scarica senza accesso: scaricare una volta sola.

## Rifare la foto consegnata

`scatti/mani_in_tasca/rifai.sh [CARTELLA]` la rifà dall'inizio a 3072×4608, in circa tre ore su 4 processori; se si ferma, riparte da dov'era.
Provata il 2/1/2027: i primi 19 passi rifatti da zero sono identici al pixel agli originali; la parte della testa, rimontata con i pezzi già
disegnati, dà la foto consegnata identica al pixel. Rifacendo da zero anche il pezzo della cima la foto
cambia in media di 1 livello su 255 (pochi al massimo): non si vede. Non è stata rifatta tutta dall'inizio alla fine in un colpo solo.

La cartella `scatti/mani_in_tasca/` è anche il modello da copiare per una foto nuova: i `.json` numerati sono i testi, i semi e le zone usati
davvero; gli altri `.py` sono i ritocchi a mano, con coordinate buone solo per questa foto. I passi da 7 a 13 pettinano i capelli col codice e sono
quelli poi scartati: servono ancora solo perché da lì vengono corpo, maglia e viso. **Per una foto nuova si saltano**: dal corpo si va dritti ai
capelli naturali (passo 14).

## Come si fa una foto nuova

1. **Prove piccole** (512×768, circa 2 minuti l'una): pose, luce e inquadratura diverse, con `zimage.py LAVORI.json`. Testi pronti in `testi.py`.
2. **Si sceglie lo scatto**, non il dettaglio: gesto, luce, inquadratura. I particolari si rifanno dopo. Meglio farlo scegliere a occhi nuovi.
3. **Base** (1024×1536, 8–9 minuti): stesso scatto come partenza (`da`), `forza` 0,6, testo che descrive proprio quella foto.
4. **Ritocchi a mano** dove serve, prima di ingrandire: un difetto lasciato qui viene ridisegnato con cura al passo dopo.
5. **Corpo a zone** (`rifinisci.py`): grano, sentiero, maglia, jeans, poi frangia, mani, stivali. Ogni zona si ingrandisce, si rifà con `forza`
   0,25–0,3 e si incolla con i bordi sfumati e il colore di fondo della base.
6. **Testa**: cima dei capelli (0,42), testa e spalle (0,27), volto (0,25), frangia (0,33), occhi (0,5). Gli occhi per ultimi e da soli: a
   figura intera sono grandi pochi punti, e sono la prima cosa che si guarda.
7. **Capelli** (vedi sotto): si tengono quelli naturali dello scatto piccolo e li si fa ridisegnare al modello. È il passaggio che ha fatto la differenza.
8. **Sviluppo** (`sviluppo.py`): cielo liscio, verdi e blu meno «filtro», un filo di nitidezza, grana fine da pellicola.
9. **Controllo**: `giudizio.py FOTO CARTELLA` prepara la foto com'è sul telefono più undici ritagli ingranditi; si guardano tutti, poi li si
   fa guardare a giudici che non sanno da dove viene l'immagine.

## Capelli

La parte più difficile, e quella che l'utente guarda di più. Ci sono volute diciassette versioni; questo è quello che funziona.

**La regola: i capelli non si pettinano col codice.** Nei giri di mezzo avevo disegnato e pettinato le ciocche (`ciocche.py`, `pettine.py`,
`intreccio.py`) e poi passato il modello sopra: ogni volta più ordinati, e ogni volta più «parrucca» per chi guardava (giudizi scesi da 78 a 66).
I capelli belli erano già nella prova piccola di partenza: irregolari, asciugati all'aria, frangia con dei buchi, un ciuffo fuori posto.

1. **Si riparte dai capelli naturali dello scatto piccolo** (`14_capelli_veri.json`, `testa_base.py`), messi attorno al viso buono con i colori
   della foto grande. Sgranati e con i bordi brutti: non importa, serve il disegno.
2. **Testa intera rifatta dal modello in una volta** (`15_testa_naturale.json`), due passate: una più libera (`forza` 0,56) per i capelli, una più
   fedele (0,46) per il viso, poi unite (`unisci_viso.py`). Nel ritaglio ci devono stare il cielo sopra la testa e le spalle.
3. **Traccia leggibile prima di ingrandire ancora.** Il modello ridisegna nitido solo quello che riesce a leggere: se la ciocca è morbida la
   prende per sfocato e la restituisce sfocata. `testa_contrasto.py` apre un po' i neri e rafforza le ciocche che ci sono, senza disegnarne di nuove.
   Ingrandimento 1,6–1,8 per le lunghezze, fino a 2,1 per cima e viso.
4. **Il sole sui capelli neri va smorzato prima** (`castano.py`): se la traccia è arancione il modello fa «porporina» dorata e macchie. Castano
   spento prima, modello dopo. I puntini chiari che restano li toglie `luccichii.py`.
5. **Ogni pezzo si incolla solo dove ci sono capelli e cielo** (`testa_maschere.py`, `maschere_punte.py`): lana e viso restano quelli di prima,
   altrimenti cambiano trama ed espressione (il pezzo della cima, senza maschera, cambiava gli occhi).
6. **Il viso si rifà dopo i capelli**, a `forza` 0,30, con la frangia già al suo posto: così sopracciglia e pelle si vedono davvero tra i capelli.
   Prima si mescola il viso che piaceva di più (`viso_dolce.py`).
7. **Un pezzo venuto «a paglia»** (succede dove batte il sole) si rifà dando una traccia di fili lunghi e continui: `testa_guida3.py` li ottiene
   trascinando i colori della ciocca lungo il verso che ha già (`scia.py`).
8. **La cima.** Si dà una traccia grezza a raggiera, con i fili che partono dal punto in cui nascono i capelli (`cima_guida.py`), e il modello a
   `forza` 0,50 ne fa una vertigine vera (`25_cima.json`). Si incolla solo sopra la frangia, sfumando in alto sulla fronte: più giù la frangia viene
   «fumosa». Chiudere o spostare la cima col solo codice lascia un taglietto scuro che tutti notano.
9. **Ultimi ritocchi, piccoli e misurati** (`ritocchi_testa.py`, `ultimi_ritocchi.py`): un riflesso netto e uguale nei due occhi (senza, lo sguardo è
   spento), la riga senza macchie grigie, il cielo riportato a una sfumatura sola (ogni pezzo incollato lascia un alone che si vede alzando il
   contrasto), i bordi dei jeans, l'ombra dei capelli sulla lana. Poi basta: oltre questo punto si peggiora.

**Colore.** Anche i capelli neri prendono la luce della scena. Si misura il calore, `(R−B)/Y`: pelle 0,55, maglia 0,25. Un nero freddo in mezzo a una
luce calda sembra incollato: 0,10 nelle parti scure, castano dove batte il sole. Più di 0,13 e diventano castani dappertutto.

**Maglia di una tinta e di una trama sola**: i pezzi rifatti in momenti diversi si riconoscono dalla lana.

Le maschere devono sfumare fino a zero: una tagliata a metà lascia una riga dritta che sul telefono non si vede e ingrandendo sì.
`scalini.py PRIMA.png DOPO.png` cerca questi salti in tutta la foto e dice dove sono.

### I giudizi, in ordine

Ogni volta quattro giudici (agenti, non persone) che non sanno da dove viene l'immagine («quanto è probabile che sia una foto vera?») e confronti alla cieca tra versioni.

| Versione | Probabilità «foto vera» | Cosa dicevano dei capelli |
|---|---|---|
| 6, i capelli lasciati al modello | 74–80 | «una macchia nera piatta», sul collo sfuma «come fumo» |
| 7, ciocche disegnate dal codice | 75–79 | «una parrucca» |
| 9, pettinati meglio | 69–73 | parrucca |
| 10, ancora più ordinati | 64–68 | parrucca |
| 11, cima a ventaglio | 66–68 | parrucca |
| 12, si riparte dai capelli naturali | 77–80 | naturali; la ciocca al sole sembra «paglia» |
| 13, ciocca al sole rifatta | 76–80 | naturali; una tacca in cima |
| 14, tacca chiusa col codice | 73–77 | un taglietto scuro in cima |
| 15, cima rifatta dal modello | 79–82 | si vede da dove nascono; una macchiolina grigia sulla riga, occhi spenti |
| 16, riga e occhi a posto | 74–77 | bene; cielo a chiazze attorno alla testa, pieghette ai lati della bocca |
| **17, consegnata** | **76–82** | credibili anche ingranditi; le punte sono un po' a uncino |

Il voto da solo inganna, perché da un giro all'altro balla di qualche punto: la 16 ha preso 5 punti meno della 15, ma nel confronto alla cieca ha
vinto la 16. Conta il confronto diretto tra due versioni. La 17 batte la 15 in cima, sul telefono e nell'insieme.

**Quello che resta** nella foto consegnata, visibile solo ingrandendo: le punte delle due ciocche finiscono alla stessa altezza e un po' a uncino, la
trama della maglia cambia tra il collo e il petto, la pelle è molto liscia.

## Lavoro di `zimage.py`

```json
{"modello": "zimage-int8", "testi": "klein4-int4", "lavori": [
  {"out": "foto.png", "w": 1024, "h": 1536, "seme": 61, "passi": 8, "prompt": "...",
   "da": "prova.png", "ritaglio": [0, 0, 512, 768], "forza": 0.6, "masc": "maschera.png"}]}
```

`da`, `ritaglio`, `forza` e `masc` sono facoltativi. `forza` è quanto si ridisegna: 1 tutto, 0,6 stessa scena con particolari nuovi, 0,25–0,3 solo
dettagli fini. Nella maschera il bianco si rifà, il nero resta. Larghezza e altezza: (w/16)·(h/16) deve essere multiplo di 32
(512×768, 832×1248, 896×1152, 1024×1536, 1024×640, 1152×512…).

## Cose imparate

- **Memoria.** Con le misure libere OpenVINO tiene in memoria tutti gli strati (oltre 13 GB a 832×1248: processo ucciso). Con le misure fissate
  prima (`reshape`) la riusa: 1024×1536 sta in 5 GB con la versione int4 e in 7 con la int8. L'attenzione divisa a gruppi (`grafo.py`) dà lo stesso
  identico risultato e toglie le tabelle da 5 GB. Testo, lettura e disegno finale delle immagini girano in processi a parte (`pezzi.py`).
- **int8 meglio di int4**: a parità di seme il sorriso è più vivo, i capelli si aprono in punta e il grano è più vero; costa solo l'8% di tempo.
- **Il modello piccolo con riferimento** (klein) copia anche i difetti della scena 3D (capelli a tenda, posa rigida): meglio partire dal testo.
- **Cosa sembra finto a chi guarda** (tre giudici, sette scatti): la mano nei capelli col vento, lo sguardo all'orizzonte e la spiga in mano sono
  «la solita ricetta» delle immagini finte. Vince chi sta ferma con le mani in tasca e guarda chi scatta, con la luce morbida dopo il tramonto.
- Nei testi: frasi normali, non elenchi di parole; macchina, pellicola e distanza; imperfezioni concrete (stivali impolverati, orli sfrangiati).
  Per avere gli stivali dentro la foto bisogna dirlo («both boots are fully visible… with a stretch of empty dirt path below them»).
  «slight redness» fa guance da influenza.
- **Capelli neri al sole**: il modello fa «porporina» dorata nella frangia e sul lato illuminato, e torna a farla a ogni passata. Nel testo della
  frangia si scrive «deep-black… in soft even shade, faint cool sheen»; quello che resta si copre con la metà buona della frangia, specchiata.
- **Sole caldo sui jeans blu** = macchie viola; **ombra dei capelli sulla lana** = grigio-azzurra. Si correggono cambiando solo la tinta, non la luce.
- **Cose senza senso per terra** (molle, riccioli, palline): nascono nelle zone ridisegnate del prato. Si cercano a grandezza piena e si coprono.
- **Prima di correggere un colore si misura**: tra capelli neri e lana calda l'occhio vede un filo azzurro che nei numeri non c'è.
- Nelle zone piatte (cielo) il modello lascia una trama regolare finissima: si liscia e si copre con la grana. Grana: 1,7 con `finezza` 0,7 a
  3072×4608; a 2,7 copriva la pelle.
