# «L'Ultimo Cero»: il cavaliere da gioco souls-like

Richiesta dell'utente (24/12): «fai un pg nuovo umanoide fatto da dio per intero ed giocabile», dopo la domanda se un umanoide 3D reggerebbe
il suo souls-like. Lo stile è quello che ha scritto lui per Wild Souls: «voglio che assomigli tantissimo a bloodborne, dark souls remastered e
dark souls 3». La prima prova online gli è piaciuta («bravo»); poi «perché ha delle candele sulla spalla?» e «togli le candele dalla spalla»:
**niente candele addosso al cavaliere**, le tre cariche sono fiale di vetro in una fondina sul cinturone. Il titolo resta quello.

Tutto è fatto col codice, gratis: niente Blender, niente servizi a pagamento.

## Che cosa c'è qui

| cartella | che cosa contiene |
|---|---|
| `modello/` | il modello in Python e numpy: scheletro, corpo, armatura, viso, stoffe, texture, montaggio e scrittura del file glTF. Un file per parte in `modello/parti/` |
| `modello/spento/` | il nemico, «lo Spento»: stesso scheletro, vestito e consumato in un altro modo |
| `anim/` | le mosse: registrazioni vere (vedi licenze) adattate allo scheletro, più pose scritte a mano |
| `gioco/` | la prova giocabile nel browser: three.js, moduli JS, niente build |
| `gioco/strumenti/` | robot che giocano da soli e controllano numeri, tasti, tocco, regole severe della pagina |
| `banco/` | server locale, viste di prova, `turno.sh` (al massimo quattro lavori pesanti insieme) |
| `pubblica/` | preparazione della cartella da mandare online, foto di confronto, strisce di fotogrammi, video |
| `mosse/`, `gioco/assets/` | le mosse esportate e i file pronti del gioco |

Decisioni e misure: `modello/CONTRATTO.md` (le novità in cima vincono su tutto), `modello/SCHEDA.md`, `anim/CONTRATTO.md`, `gioco/CONTRATTO.md`.

## Rifare il modello

Ambiente: Python con numpy, scipy, Pillow, numba; node per lo sfoltimento dei triangoli. Si lavora da `modello/`:

- `./giro.sh pezzi`: busto, armi, fondina con le fiale (sempre dopo le stoffe: cinturone e fodero si appoggiano alla superficie vera);
- `./giro.sh stoffe`: gonnella, falda e coda, lento; da rifare solo se cambiano mosse o busto, e poi di nuovo `pezzi`;
- `./giro.sh mosse`: tutte le clip nell'ordine giusto;
- `./giro.sh monta [nome]`: scheletro, pelle, texture, mosse e file del gioco, pieno e leggero per il telefono (circa un minuto e mezzo). Con un nome
  diverso da `cavaliere` finisce in `gioco/assets/<nome>`: si confronta col vecchio prima di sostituirlo.

Un pezzo solo: `python parti/<nome>.py` scrive `ws/parti/<nome>.pkl` e le sue ossa in `ws/ossa_extra_<nome>.json`. Se cambiano busto, spalle o stoffe in
alto vanno rifatti anche `elmo_mis` ed `elmo`. Tre fogli di texture: `A` metalli e cuoio, `B` stoffe e maglia, `V` viso. Le ossa di scarselle e fondina non
stanno nelle mosse: le ricava `monta.py` da quelle vere (`parti/scarselle.py`, `parti/fondina.py`), così le clip non si riesportano.

Regole che hanno fatto la differenza:

- **Una superficie vera per pezzo**, con spessore e orlo, mai forme incollate. Ogni piastra sta tutta su un osso solo; si sfumano solo stoffa, maglia
  e cuoio. Eccezione voluta: le lame della falda che si aprono a ventaglio con la coscia.
- Le piastre hanno ossa loro (spallacci, lame, gomiti, ginocchia, scarselle, falda, fondina) calcolate dal corpo: è quello che evita
  l'effetto pupazzo di gomma.
- **Ombre dipinte nella texture:** ogni pezzo deve sfumare solo con sé stesso. Mediando coi pezzi vicini venivano bande nere sulle piastre
  (`integra.py`, ricerca dei vicini con l'indice del pezzo come sesta coordinata).
- Mantello e gonna sono catene di ossa a molla (`gioco/js/molle.js`): la stoffa si tiene fuori dalle gambe anche tra un perno e l'altro, e il fodero
  si ferma sul pavimento con la sua punta vera.
- **La manopola non è attaccata alla mano.** La svasatura seguiva la mano: a polso piegato (40-60 gradi in quasi tutte le mosse) l'avambraccio le usciva
  da una parete, e da dietro si vedeva sempre. Ora ha un osso suo (`LeftPolsino`, `RightPolsino`: `modello/parti/polsi.py`), figlio dell'avambraccio, che segue
  la mano solo per i primi 16 gradi; `gioco/js/polsi.js` raddrizza anche il polso (da 43-57 a 31-42 gradi) girando la mano attorno all'impugnatura,
  così la spada resta dov'è e i colpi non cambiano.
- **Lo spallaccio non segue il braccio allo stesso modo in tutti i versi.** Con una quota sola, a braccio teso davanti (bevuta, lancia, falce) la coppa restava
  giù come una scodella aperta e il braccio le usciva da sopra. Ora: avanti 72%, attorno alla verticale 60%, di lato 40-45% (di più il guardacollo entra
  nell'elmo), all'indietro 30%; le tre lame si dividono quello che resta (`modello/parti/spallacci.py`). A braccio piegato la cubitiera rientra di 3 cm e si
  stringe del 5%, se no restava una punta nel vuoto; da supino la scarsella si posa sulla coscia.
- **La stoffa sotto una cintura non è un paralume.** Il mantello usciva dal cinturone come una mensola, con una fascia chiara che da dietro si vedeva sempre.
  Tre cause e tre rimedi: le molle ora si piegano per gradi (0, 18, 30, 40: `PIEGA` in `molle.js`); la lana non riflette più il cielo; sotto la cintura
  la tinta è più scura dove la stoffa guarda in su (`modello/ombra_manto.py`). Si giudica con la luce dall'alto e la telecamera di gioco, non in studio.
- **Un gesto deve capirsi da davanti.** La prima bevuta teneva il pugno dritto davanti alla bocca: polso giusto, ma faccia e fiala coperte. La fiala
  arriva di lato (56 gradi), gomito basso, mento su: si vedono tutte e due. Le pose si guardano con la visiera nella posizione vera.
- La lama e le piastre si guardano nel gioco e in movimento, non solo da ferme: quasi tutti i difetti trovati si vedevano solo in capriola,
  a terra o in guardia.

## Le mosse

`anim/mosse_*.py` legge le registrazioni, le porta sullo scheletro, blocca i piedi a terra, chiude le mani sull'impugnatura e scrive clip e tempi
(`mosse.json`: durata, istanti del colpo, annullamento, invulnerabilità). Il gioco non inventa tempi: legge quelli.
Per rigenerarle: `mosse_passi.py salva`, `mosse_schivate.py salva`, `mosse_leggeri.py`, `mosse_pesanti.py`, `mosse_fuoco.py`, `mosse_fiale.py`,
`mosse_spento.py` (lo fa `modello/giro.sh mosse`). Fluidità: passo fisso a 1/60 con interpolazione, strati di animazione con dissolvenze, inclinazione nelle curve, testa che guarda il
nemico, blocco dell'immagine di 60-110 ms sui colpi. Quando ci si ferma i piedi si piantano dove sono (`gioco/js/piedi.js`), appena la levetta è
ferma e la velocità scende: senza, scivolavano di 20-30 cm. E quando riparte, o comincia una mossa, lo scarto tra il piede disegnato e quello della clip si
scioglie in 0,15 s: prima il piede a mezz'aria saltava al suo posto in un fotogramma (71 salti oltre 10 cm su 189 prove, ora nessuno).

`mosse_salto.py` (un salto vero, preso da una corsa con ostacolo) e `mosse_lume.py` (alza la fiala accanto all'elmo) servono solo in Wild Souls.

## Provare il gioco

`node banco/server.mjs . 8123` dalla cartella che contiene `gioco/`, poi `http://localhost:8123/gioco/`.
Controlli: `node gioco/strumenti/prova_motore.mjs`, `prova_ingressi.mjs [tocco]`, `partita.mjs [largo] [alto] [qualità]` (sul telefono dura 5 minuti), tutti sotto le stesse regole severe
(`default-src 'self'`) che hanno le pagine online. I fotogrammi al secondo misurati nel cloud non contano: lì la grafica è software.
Online i `.glb` non vengono serviti: il modello è glTF in `.json` con i dati in base64, le texture sono `.webp` a parte.

## Il cavaliere dentro Wild Souls

Wild Souls è un altro progetto dell'utente e non sta in questo repository (che è pubblico). Il cavaliere ci entra con una cartella di moduli sua e
poche righe nei file esistenti. Quello che serve sapere se si rifà con un altro gioco:

- le mosse che il cavaliere non ha si ricavano da quelle dell'eroe **ricalcandole** sul suo scheletro (rotazioni nel mondo, piedi e mani corretti);
- versioni diverse di three.js non si mescolano: si usa quella del gioco;
- le altezze scritte a mano nel gioco (telecamera, luci, effetti) vanno moltiplicate per il rapporto tra le due stature;
- un materiale fisico in un gioco pensato per colori piatti viene quasi nero: gli serve una luce d'ambiente sua, presa dalle luci del luogo, con un minimo e
  un tetto (senza tetto la lama brucia di bianco);
- **girando attorno al nemico le gambe seguono il verso dei piedi, il petto la guardia**: con la clip di fianco sola i piedi scivolavano a 1,5-3,7 m/s. Si gira
  il bacino verso la direzione del passo (molla sull'angolo, niente salti), si torce il petto indietro entro un limite, si rallenta o accorcia il passo:
  resta sotto 0,4 m/s. Cambiando direzione le due andature devono ripartire dalla stessa fase, altrimenti le gambe saltano in un fotogramma;
- un osso ritoccato a mano va rimesso com'era prima della posa dopo: il mescolatore di three.js lo riscrive solo se il suo valore è cambiato;
- **chi non ha dita può piegare il polso a 110 gradi, chi le ha no.** Nelle mosse ricalcate la mano gira attorno all'impugnatura finché è in linea con
  l'avambraccio e il gomito si sposta un poco; l'arma resta esattamente dov'era. La seconda mano sulle armi lunghe ha un verso (pollice verso la punta
  o verso il fondo) e una base fissa: calcolata ogni volta tra due direzioni quasi opposte, girava a caso;
- **la seconda mano si chiude, non si appoggia.** Con le dita morbide della guardia a una mano, sulle armi a due mani la sinistra stava solo posata sull'asta
  (dita piegate la metà della destra) e nemmeno la giuria l'aveva visto: si vede solo ingrandendo ogni mano da quattro lati. Le dita chiuse sono quelle
  della destra allo specchio, e si aprono e si chiudono insieme al peso con cui la mano sta sull'asta;
- **con l'arco la mano deve arrivare alla corda.** Ricalcata dall'eroe, la destra passava a 7-24 cm dalla freccia senza toccarla. Da poco prima che la
  freccia arrivi sulla corda fino allo scatto, e per tutta la mira, le dita a uncino stanno sulla cocca e la mano è in linea con la freccia. Se il polso si
  piega troppo gira prima il gomito, che va dietro alla freccia, poi la mano attorno alla cocca (mai oltre 42 gradi; prima arrivava a 139). Dopo lo scatto
  la mano riparte dalla posa in cui si trova, vista dal petto, e torna alla clip in 0,13-0,30 s secondo la strada: niente strappi nemmeno con due tiri
  attaccati, una schivata o un colpo preso. Per provarlo servono le frecce nello zaino, se no non tira;
- il respiro alza le due spalle in versi opposti: con un'arma a due mani allontanava la sinistra dall'asta di 1,3 cm. Lì respira solo il petto;
- **un gesto pensato per un altro oggetto si rifà, non si ricalca.** Al posto della lanterna lui alza una fiala: ricalcando il gesto la mano copriva tutto e
  sembrava che si riparasse gli occhi. Si è fatta la mossa con la spada, e con le altre armi il corpo resta quello della loro clip e solo la mano libera
  fa il gesto (due cinematiche inverse: alla cintura segue il bacino, in alto la spalla e lo sguardo, non il petto, che in guardia è di tre quarti);
- **tra una posa e l'altra la spada gira per la strada giusta.** Una dissolvenza mescola spalla, gomito e polso ognuno per conto suo: passando dalla
  corsa (lama dietro) alla guardia (lama davanti) la punta faceva mezzo giro in un decimo di secondo. Entrando in una posa tranquilla (fermo, passi,
  salto) il braccio va dalla posa che si vede a quella nuova in 0,16-0,30 s, secondo quanto deve girare: con le armi a una mano ogni pezzo rispetto al petto
  (strada più corta), con quelle a due mani osso per osso, se no la lama passava dentro la testa. Da 115 gradi a fotogramma si è scesi a 14;
- **ogni osso ritoccato a mano deve avere una traccia in tutte le clip.** Alla riattivazione il mescolatore di three.js salva come «valore originale» quello
  ritoccato: dopo una decina di cambi d'arma la spada restava storta nel pugno di 36 gradi. Basta una traccia costante a riposo;
- due andature che tengono l'arma girata al contrario (passo e corsa delle lame gemelle) non si mescolano: se ne suona una e si passa all'altra;
- **l'arma di riserva si appoggia davvero alla schiena:** mappa delle altezze della corazza a celle di un centimetro, si prova l'inclinazione da -14 a 14
  gradi e si tiene quella col minor stacco, poi due passanti di cuoio attorno alla sezione vera dell'arma. Il posto si calcola una volta sola per arma;
- armi di colori piatti in mano a un corpo di materiali veri sembrano di plastica: acciaio, ottone, cuoio e brace veri anche per loro;
- **la portata deve essere quella della lama.** Con la portata dell'eroe (testa grande, lama corta) la metà dei colpi segnava senza toccare. Ora il danno
  parte solo dove arriva la lama, e un passo in più porta il corpo fin lì (mai verso un vuoto o un gradino). Si misura la distanza tra lama e corpo
  nell'istante del danno, per ogni mossa e per sei distanze di partenza;
- più il corpo è alto, più copre: nemici bassi, porte, lanterne appese e soffitti vanno riprovati tutti. La telecamera si sposta di lato di mezzo metro coi
  nemici bassi e guarda più in basso sotto i soffitti;
- su un ascensore l'aria viaggia con la cabina, se no scendendo la gonna gli si rovescia in vita;
- arrivate sulla scheda video le immagini si chiudono (36 MB in meno sul telefono) e si tiene il file compresso per quando il telefono si riprende la
  scheda. Quando la scheda torna three.js ricarica da solo le immagini ancora in memoria, ma non quelle chiuse né i bersagli disegnati: il cielo dei
  riflessi va ridipinto e su ogni texture si chiama `dispose()` prima di darle l'immagine nuova, se no riserva zero pixel e l'armatura resta nera;
- il riflesso del sole sul metallo ha bisogno di un tetto (una lama vista di sbieco diventava bianca) e il velo di luce attorno all'eroe si disegna prima di
  lui, se no gli copre le scarpe;
- la scia di una lama infuocata deve colorare anche l'aria smossa, che nel gioco era grigia: col fuoco addosso veniva color sabbia;
- alla fine una giuria: sei giudici separati (occhio, stile, fluidità, telefono, combattimento, mondo), ognuno coi suoi fotogrammi e le sue misure, e due
  contro-prove che cercano di smentirli. Ha trovato una trentina di difetti che le prove automatiche non vedevano;
- un artifact tiene al massimo 512 file: modello, texture, mosse e suoni si impacchettano in due soli file (qualità piena e leggera);
- prima di pubblicare si gioca una partita nuova intera coi tasti e col dito, sotto le regole severe della pagina, e si confrontano gli sha256 online;
- si prova sempre che l'eroe originale resti identico, fotogramma per fotogramma.

## Licenze

Vedi `LICENZE.md`. In breve: corpo di partenza MakeHuman (CC0); mosse CMU Graphics Lab (con la frase richiesta), 100STYLE di Ian Mason (CC BY 4.0) e
Quaternius (CC0); suoni registrati da Freesound attraverso FSD50K (CC0 e CC BY 3.0, autori in `gioco/assets/suoni/LICENZE.md` e nei crediti del gioco);
three.js e meshoptimizer (MIT). Le basi Bandai Namco e LaFAN1 non sono state usate: non permettono usi commerciali.
