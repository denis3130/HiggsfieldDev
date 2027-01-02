# In movimento: la ragazza del campo di grano cammina, gratis e in locale

Perché esiste (2/1/2027): vista la foto (`../foto_vera/`), l'utente ha scritto «damn ma possiamo anche muovere questo pg?». Sì: la foto
diventa il primo fotogramma di un video vero (lei cammina, respira, sbatte gli occhi, sorride; il vento muove grano e capelli), fatto da un
modello video libero che gira **sul processore di questa macchina**. 0 crediti, nessun servizio esterno, niente scheda grafica.

Non è la foto con gli effetti sopra: il modello ridisegna ogni fotogramma.

- **Il viso è inventato**, come nella foto. La foto dell'amica dell'utente **non si dà mai nemmeno a un modello video**, e non si anima con il
  filmato di una persona vera: il movimento si chiede a parole.
- La donna è adulta e vestita. Niente nomi di persone vere nei testi.
- È un video generato: **se si pubblica va detto che è fatto con l'intelligenza artificiale** (lo chiede anche la licenza del modello).

## Cosa serve

`prepara.sh [CARTELLA]` scarica e compila tutto (circa 30 GB, di serie in `~/in_movimento`). Serve un processore con AMX (Xeon recenti).

| Pezzo | Cos'è | Licenza |
|---|---|---|
| LTX-2.5 22B distillato, versione Q8_0 (`unsloth/LTX-2.5-GGUF`, 22,8 GB) | disegna il video: 8 passi, più 3 per l'alta definizione | LTX-2.x Community License: gratis in tutto il mondo sotto i 10 milioni di fatturato, i video sono di chi li fa, obbligo di dire che sono generati |
| Gemma 4 12B di LTX (26 GB) | legge la descrizione. Si legge dalla rete uno strato alla volta, **senza occupare disco** (`testo.py`, 2–6 minuti) | stessa licenza |
| VAE e raddoppiatore di LTX-2.5 (2,4 GB) | da e verso le immagini; da piccolo a grande | stessa licenza |
| YuNet e SFace di OpenCV | misurano se il viso resta lo stesso | MIT, Apache 2.0 |

Scartati: MiniMax-H3 e Hunyuan (le licenze escludono l'Unione Europea). Di riserva: Wan2.2 (Apache 2.0), più lento qui.

## Come si fa una clip

    export MUOVI=~/in_movimento; M=$MUOVI; P="$M/t/bin/python -I"; . ./amb.sh      # da questa cartella; senza amb.sh ogni passo dura molto di più
    $P testo.py DESCRIZIONI.json $M/testo                                          # {"nome": "descrizione in inglese"}
    $P genera.py PROVA --img $M/img/foto.png --testo $M/testo/nome.pt --w 448 --h 768 --seme 1 --eta 1
    $P anteprima.py PROVA                                                          # già al passo 4-5 si capisce se il movimento è giusto
    $P guarda.py PROVA                                                             # fotogrammi, mp4 e foglio in $M/usc
    $P genera.py FINE --da $M/lat/PROVA.pt --img $M/img/foto.png --testo $M/testo/nome.pt --w 896 --h 1536 --seme 11 --eta 1
    $P guarda.py FINE --finestra 9 --fasce 2                                       # l'alta definizione si apre a pezzi, se no la memoria finisce
    $P lente.py prepara FINE --foto $M/img/foto.png                                # viso ingrandito al doppio: latente, ritaglio della foto, strada del riquadro
    G="--base $M/lat/FINE_lente0.pt --img $M/img/FINE_lente.png --testo $M/testo/viso_vicino.pt --w 768 --h 896 --eta 1 --crf 12 --seme 21"
    $P genera.py VISO1 $G --sigma 0.725,0.421875,0                                 # fedele al video di prima: i battiti di palpebra restano quelli
    $P genera.py VISO2 $G --sigma 0.909375,0.725,0.421875,0                        # più libero: occhi e pelle più nitidi, ma cambia i battiti
    $P guarda.py VISO1 --finestra 9; $P guarda.py VISO2 --finestra 9
    $P misto.py $M/usc/VISO1.npy $M/usc/VISO2.npy $M/usc/VISO.npy "0:1 5:1 8:0 11:0 14:1 69:1 73:0 93:0 97:1 114:1 118:0"    # il meglio dei due (fotogramma:peso del secondo)
    $P lente.py rimetti FINE VISO                                                  # il viso torna al suo posto: $M/usc/FINE_lente.npy (già 1080×1920)
    $P finale.py $M/usc/FINE_lente.npy CLIP.mp4 --fps 30 --pronto misto.wav --pari # grana, nitidezza pari, suono vero (passi_taglia.py e suono.py)

I lavori lunghi si mettono in fila in `$MUOVI/coda.txt`, un comando per riga, e li esegue `coda.sh` uno alla volta: mai due pesanti insieme.

`clip/cammina.json` ha testo, ritaglio, semi e tempi della clip consegnata.

1. **Prova piccola** (448×768, circa 12 minuti). Il movimento si decide qui: se non va si cambia testo o seme, non si passa all'alta definizione.
2. **Si controlla il viso**: `volti.py` mette in fila i visi portati alla stessa grandezza, con la foto per prima; `stesso_viso.py` misura la
   somiglianza. Poi i fotogrammi uno dopo l'altro attorno ai battiti di palpebra e all'inizio, e le mani con `foglio.py`.
3. **Alta definizione** (896×1536, circa 30 minuti) sullo stesso movimento: il latente si raddoppia e si rifà con 3 passi, di nuovo con la foto vera
   come primo fotogramma. Il viso **migliora**: nella prova il sorriso le allargava la faccia (somiglianza 0,57), dopo è di nuovo lei (0,72, mai sotto 0,56).
4. **Apertura** (circa 12 minuti): `--finestra 9 --fasce 2`. Senza `--fasce` ha superato i 15 GB ed è stata uccisa; così ne usa 9. Le giunte non si
   vedono: scarto 0,2–0,4 livelli su 255, misurato e stampato a ogni pezzo.
5. **Viso con la lente** (`lente.py` e `misto.py`, circa 35 minuti): vedi sotto. È il passaggio che toglie gli occhi impastati.
6. **Velocità**: montata a **30 fotogrammi al secondo** invece di 24. A 24 faceva 74 passi al minuto con la testa che saliva e scendeva di 3–4 cm:
   sembra al rallentatore, ed è una delle cose che tradiscono i video generati. A 30 i passi sono 93 al minuto e i battiti di palpebra 0,2–0,3 secondi.
7. **Suono**: registrazioni vere CC0 (campo di grano nel vento, passi su terra battuta). I passi si mettono a tempo: `passi_video.py` trova quando la
   testa è più in basso, cioè subito dopo che il piede ha toccato terra; `passi_taglia.py` ritaglia i passi e li mette lì; `suono.py` li tiene circa 6 dB
   sopra il fruscio. L'audio che il modello genera insieme al video non si usa (l'utente vuole suoni registrati).
8. **Nitidezza pari** (`finale.py --pari`, cioè `pari.py`): il primo fotogramma è la foto, molto più nitida di quelli disegnati dal modello, e lo
   stacco si vedeva. I primi 8 fotogrammi si abbassano un po', gli altri si alzano, lungo una curva liscia.
9. **Giudici**: `schede.py` prepara la cartella (clip e fogli numerati), `giudici.js` si lancia con lo strumento Workflow: quattro agenti che non sanno
   da dove viene il video. Non lo vedono scorrere, lo guardano per fotogrammi: non sono persone e sul ritmo non decidono loro. Per scegliere tra due
   versioni c'è `confronto.js` (cartelle `uno` e `due`): tre confronti a ordine scambiato, un perito che cerca ritocchi e i quattro giudici.

Suoni usati: «Wheat in the Wind» di bdvictor e «Sneakers onDirt Path:Driveway.wav» di goochiano, da Freesound, tutti e due CC0 1.0 (pagine e tempi
in `clip/cammina.json`).

## Quello che ha fatto la differenza

- **Il viso deve essere grande già nella prova piccola.** Una zona di 32×32 punti è un gettone solo: con la figura intera il viso erano 45
  punti, il corpo camminava benissimo ma già dopo pochi fotogrammi era un'altra persona (somiglianza media 0,23). Dalle ginocchia in su, con il viso
  da 82 a 118 punti, resta lei (sotto 0,36 è un'altra persona).
- **Il testo fa il movimento.** «Turns her head and looks out over the field» l'ha fatta girare di spalle. «Breeze», «lifting in the wind» con
  lei che viene avanti danno capelli sparati ai due lati come col phon. Funziona: «keeps her eyes on the lens», «her hair hangs down and sways
  softly with each step», «a light breeze from the side moves a few thin strands», «small closed-mouth smile», un gesto per frase, in ordine.
- Cominciare con «Use the provided start image as the first frame», dire l'inquadratura e che la camera indietreggia alla stessa velocità.
  Frasi in positivo: le negazioni non le capisce. Non nominare cose fuori campo: entrano in scena.
- `--eta 1` (un po' di rumore nuovo a ogni passo) è il modo ufficiale per la 2.5; i gettoni del primo fotogramma vogliono il loro segno
  (`keyframes_abs_pos_embedding`), se no il modello non sa che è una foto di partenza.

## La lente sul viso

Difetto della prima clip consegnata, trovato da quattro giudici su quattro: a ogni passo, quando la testa scende, **gli occhi si impastavano** e poi
tornavano nitidi. Motivo: nel video il viso è largo circa 200 punti e l'occhio meno di due gettoni, quindi il modello non ha spazio per disegnarlo.

Rimedio (`lente.py`): un riquadro di 384×448 punti segue la testa, si ingrandisce al doppio e si fa ridisegnare al modello da solo.

1. Il riquadro segue il viso con una strada liscia (media su 3 fotogrammi) e a punti interi: se traballa lui, traballa il viso.
2. Il primo fotogramma del riquadro è **tagliato dalla foto a piena definizione**, non dal video: è da lì che il modello prende iride, ciglia e pelle.
3. Si riparte dal video di prima con un po' di rumore. **Quanto rumore decide tutto**, e nessuno dei due valori basta da solo:
   - 0,725 (due passi, 7 minuti): movimento, battiti e sorriso restano quelli, ma il viso eredita un po' della morbidezza di partenza;
   - 0,909 (tre passi, 10 minuti): iride, ciglia e pelle molto più nitide, ma il modello si inventa i suoi battiti di palpebra. Qui ne aveva messo uno di
     un fotogramma solo (8-9), che sembrava uno sfarfallio, e uno in più (74-77).
4. `misto.py` prende il meglio dei due fotogramma per fotogramma. Si può perché il movimento è lo stesso: **si passa dall'uno all'altro dove gli occhi
   sono nella stessa posizione**, sfumando su 2-3 fotogrammi. Per scegliere i punti si mettono gli occhi dei due in fila, uno sotto l'altro.
5. Si rimette al suo posto con i bordi sfumati su 96 punti, e si corregge solo ciò che varia piano (colore e luce), così il viso non sembra incollato.
6. L'ultimo fotogramma conta più degli altri: sul telefono il video si ferma lì. Per il finale si è preso il disegno con il sorriso più caldo.
7. `--incidi 0.9,0.35` rende più leggibili iride e ciglia, di più nei fotogrammi dove il viso è morbido; solo sulla luminosità e con un tetto di 22
   livelli. Va quasi tutta sugli occhi (`--pelle 0.3`): messa uguale su tutto il viso induriva le pieghe del sorriso e faceva vedere come un graffio
   il capello sottile che sta sulla guancia.

| | Prima clip | Con la lente |
|---|---|---|
| somiglianza del viso con la foto (sotto 0,36 è un'altra persona) | media 0,72, minimo 0,56 | media 0,77, minimo 0,54 |
| dettaglio fine del viso | 2,66 | 3,09 |
| confronto alla cieca, tre agenti, ordine scambiato | 0 voti | **3 voti su 3** |
| «sembra un video vero», quattro agenti sulla clip da sola | 68–72% | 70–72% |

I voti sono di agenti che guardano fotogrammi, non di persone che vedono scorrere il video. Il ritocco finale (incisione solo sugli occhi e ultimi
fotogrammi) è venuto dopo i loro appunti ed è stato controllato solo da me, sui fotogrammi.

Difetti rimasti, dal più visto: la trama di lana e jeans si ridisegna a ogni passo (sui jeans sembra acquerello); le ciocche più sottili diventano
semitrasparenti; col sorriso il viso si allarga un po'; i battiti di palpebra cadono a tempo con i passi. Se serve, la stessa lente si può mettere su
maglione e jeans: circa 20 minuti a riquadro.

## Scartato: l'altro decodificatore

LTX-2.5 ha anche un decodificatore «a diffusione», che promette più dettaglio. Riscritto per il processore e controllato contro quello ufficiale
(scarto massimo 1,1 milionesimi), sul viso è risultato **più morbido** di quello normale in quattro confronti su quattro (dettaglio fine 1,04 contro
1,45 nel caso peggiore), con righine nei capelli, e avrebbe chiesto circa 30 minuti a clip. Non riprovarlo.

## Il motore

Il modello intero in memoria non ci sta (42 GB, qui ce ne sono 15): `motore.py` legge i 48 strati dal disco uno alla volta e li applica subito.
Un passo a 448×768 per 5 secondi di video: circa 90 secondi. Controllato contro il programma originale (diffusers):

| Prova | Risultato |
|---|---|
| uno strato, precisione piena, contro diffusers | scarto massimo 3,3 milionesimi |
| due strati, versione veloce contro precisione piena | errore relativo 0,35% |
| foto → latente → foto | 37 dB |
| apertura a finestre contro apertura intera | scarto medio 0,2–0,4 livelli su 255 |

Lezioni di velocità (da 172 a circa 55 secondi a passo, a 352×640):

- La memoria grande presa e resa a ogni operazione costava più dei conti: `jemalloc` che la tiene (`amb.sh`).
- Fili fermi sui loro processori (`KMP_AFFINITY`), niente attesa attiva.
- Norma, modulazione, rotazione e porte in un giro solo, in C (`c/op.c`); lettura Q8_0 → bf16 in C (`c/q8.c`). Le tabelle di seno e coseno
  vanno rese contigue prima di passarle al C: senza, l'errore era del 22% e si vedeva solo nel confronto.
- Una cosa pesante alla volta: ogni prova fatta di fianco allunga il passo del 20–30%.
