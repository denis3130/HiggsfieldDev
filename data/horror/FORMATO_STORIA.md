# IL BIVIO — bibbia della serie (formato obbligatorio per ogni storia)

Serie horror/thriller interattiva per Short di YouTube, in italiano. Ogni storia = 8 episodi da circa 2 minuti (formato del reel di riferimento, dal 24/11; i primi episodi di prova erano da 50–60 secondi).
Alla fine di ogni episodio il pubblico sceglie A o B nei commenti; l'episodio dopo segue la scelta più votata.
Obiettivo: qualità da cinema. Chi scorre deve fermarsi nei primi 2 secondi e voler vedere l'episodio dopo.

## 1. Voce
- Una sola voce: il narratore. Seconda persona singolare, presente («Apri gli occhi. È notte.»).
- Anche le battute e le urla del protagonista le dice il narratore, dentro la narrazione; le urla in MAIUSCOLO
  (es. «Gridi con tutte le tue forze: SONO QUI! SONO QUI, AIUTO!»). Le frasi degli altri le riferisce lui tra «».
- Frasi brevi, italiano parlato, concreto. Niente spiegoni: una rivelazione per episodio.
- **La voce non descrive l'immagine** (26/11, l'utente sulla frase «Sotto l'unico lampione, un uomo…» dell'episodio 1 de «Il testimone»: la prende
  «come esempio per farti capire come non vorrei i prossimi script», cioè «dire e scrivere cosa senza senso come in questo caso l'unico lampione non
  può essercene solo uno ma soprattutto riprendi un dettaglio trascurabile, non devi per forza descrivere ogni minima cosa che vedi ma usare bene
  quelle che ci sono»). Due regole:
  1. Ogni frase deve stare in piedi: niente affermazioni che nella realtà non reggono (un parcheggio non ha un lampione solo). Lui la logica la controlla.
  2. Niente dettagli di contorno detti solo perché si vedono (dove sta il lampione, com'è fatto il posto): quelli li mostra il video. La voce dice
     quello che conta: cosa succede, cosa capisci, cosa rischi. I dettagli sono pochi e scelti, e ognuno si usa bene. Mia lettura di «usare bene quelle
     che ci sono»: un dettaglio nominato deve servire, cioè fa paura subito oppure torna più avanti (i tre graffi sulla guancia che rivedi dallo spioncino).
  Le storie già scritte (comprese le puntate dalla 2 alla 8 de «Il testimone») si ripassano con queste due regole prima di produrre ogni episodio.
- Ritmo del reel: racconto continuo, circa 3 parole al secondo, con la voce nuova 2 «più chiara» (l'unica scelta dall'utente).
  Ogni episodio pubblicato ha circa 330 parole in tutto, bivio compreso.
- **La linea della voce «a onde»** (28/11: l'utente ha mandato uno screen con «Tonal» e «Great Rhythm», una linea a onde con due puntini in fondo
  a ogni onda, e ha scritto «vorrei che la linea vocale di Luc seguisse questo screen»). Ogni frase breve è un'onda: la voce sale e scende; in fondo a
  ogni onda una pausa breve e regolare. Luc su Higgsfield non ha comandi di espressività: l'onda si ottiene dal testo che gli si manda, spezzato in
  frasi brevi, una per riga con una riga vuota in mezzo, e i puntini «…» dove una frase lunga deve respirare (es. «La macchina è intestata… a un
  poliziotto.» / «Adesso ha un nome.» / «Dario Riva.»). Le parole restano quelle approvate. Esempio intero: `data/horror/il_testimone/ep3/testo_voce_onde.txt`.
  Provato il 28/11 (versione 3 di tre, 0,45 crediti) e voluto dall'utente su tutto l'episodio 3 («ok vai rifai l'ep con sto coso»): da qui in poi la
  narrazione di ogni episodio si manda a Luc così. Con questo modo di leggere Luc va a circa 2,2 parole al secondo mentre parla.
  **Superata il 1/12** dalla regola qui sotto.
- **La voce a frasi intere, tutta in una richiesta** (1/12, regola in vigore). Nell'episodio 5 la riga della C era ancora quella registrata da sola il
  27/11, letta a frasi intere: l'utente ha sentito che la voce cambiava e ha scelto quella: «cambiami totalmente la voce nel video con quella della fine
  quando parla della c», poi «ok vai, anche per i prossimi». Quindi a Luc si manda tutto l'episodio in una richiesta sola, finale compreso («Cosa fai?»,
  la A, la B, la C, «Scrivilo nei commenti…»), un paragrafo per riga del copione, a frasi intere: niente spezzature a onde, solo i «…» che stanno già
  nel copione. Così la voce è la stessa dall'inizio alla fine; non si riusano più righe di registrazioni vecchie. Esempio: `data/horror/il_testimone/ep5/voce_frasi_intere.json`
  (188 parole, 3,15 crediti, 88 s: Luc va a circa 2,7 parole al secondo mentre parla).

## 2. Immagini: si deve vedere ogni cosa
- Ogni battuta del narratore ha la sua inquadratura, e l'inquadratura mostra esattamente quello che la voce dice
  (se dice «la gamba fasciata ti brucia» si vede la gamba fasciata; se dice «l'erba bagnata ti fa scivolare» si vede lo scarpone che scivola sull'erba bagnata).
- Come nel reel, l'inquadratura cambia ogni 2–3 secondi (immagine nuova o stacco più stretto sulla stessa immagine) e niente resta mai fermo:
  vento, respiro, luce che trema, pulviscolo, pioggia, camera che si muove. Al massimo 2 inquadrature senza voce (solo suono), per dare respiro.
- Linguaggio da film: soggettiva (POV), dettagli ravvicinati, campi lunghi, lenti avanzamenti, luce motivata (torcia, luna, lanterna, schermo). Scrivi sempre cosa si vede, da dove, come si muove la camera e che luce c'è.
- Il protagonista è chi guarda: si vede in soggettiva (mani, gambe, ombra) o di spalle/in silhouette. Mai il volto.
- Scheda visiva: vestiti e oggetti del protagonista, luoghi, colori e motivi ricorrenti descritti una volta e ripetuti identici, così le immagini restano coerenti.
- Le immagini le genera un modello open-source in locale e poi vengono animate col codice (movimenti di camera, nebbia, pioggia, luci che tremano, grana). Preferisci ambienti, oggetti, dettagli, sagome; evita folle, volti in primo piano e mani complicate.
- Testo leggibile (messaggi sul telefono, biglietti, cartelli, scritte): non farlo generare al modello. Scrivilo nella colonna «Si vede» come TESTO A SCHERMO: «…»: lo aggiungiamo in montaggio su schermo o foglio vuoto.

- **Più creepy** (26/11, l'utente: «ed i video li renderei più creepy non so se sai che intendo»). Mia lettura, da farmi confermare da lui prima di
  rifare scene: meno cronaca raccontata in chiaro e più inquietudine. Si vede meno e peggio (buio vero, facce a metà nell'ombra, l'uomo come sagoma
  sotto la luce); il cattivo è lento e calmo, ti fissa troppo a lungo, sorride appena, fa piccoli gesti strani; inquadrature tenute e silenzi prima
  dei colpi; primi piani che disturbano (l'occhio nello spioncino, l'ombra dei piedi sotto la porta, una mano); camera che si avvicina piano, un po'
  storta; un suono basso che sale, respiro, battito. Sempre senza soprannaturale e senza sangue esplicito.

## 3. Suono
- Per ogni inquadratura i suoni reali che servono (passi sulle foglie, colpi alla porta, vibrazione, respiro, pioggia…): useremo registrazioni vere da librerie libere.
- Indica l'ambiente di fondo e i momenti di silenzio totale. La musica la sceglie l'utente.

## 4. Struttura
- **Le scelte cambiano davvero la storia (regola dell'utente del 26/11 notte, sull'episodio 2 de «Il testimone»: «secondo me non ha senso, dovrebbe influire veramente l'opzione che scegli così facendo invece torniamo sul primo punto»).** Il ramo votato porta in una situazione diversa da quella dell'altro ramo e non si torna al punto di partenza: se il pubblico sceglie di scappare, la fuga riesce (con un prezzo o un pericolo nuovo), non si annulla dopo un minuto. I rami NON si ricongiungono: la vecchia struttura a rombo (due aperture e poi una parte comune) è superata. Dopo ogni voto si scrive solo l'episodio del ramo vincente, quindi non costa di più. Anche la scelta nuova deve essere su un problema nuovo, non la stessa domanda di prima (nell'episodio 2 bocciato si tornava a «gli dai il telefono o no»). Ep. 7 finisce con la scelta finale, Ep. 8 ha due finali.
- Ogni apertura comincia con «Avete scelto A: …» (o B) in poche parole: fa anche da riassunto per chi arriva adesso.
- Parole: Ep. 1 = 100–125. Ep. 2–7: tutto l'episodio sul ramo vinto, apertura «Avete scelto…» brevissima (nei video prodotti un episodio è di circa 250-290 parole, 2 minuti e qualcosa). Ep. 8: ogni finale 100–125.
- **Lo schema in 8 parti** (30/11: l'utente ha mandato lo schema di un reel, «E sei arrivato qui», e ha scritto «rifalla con questo schema» per il
  copione dell'episodio 5 de «Il testimone»; mia lettura: vale anche per i prossimi copioni, finché non dice altro): 1 Hook · 2 Introduzione ·
  3 Corpo · 4 Loop aperto · 5 Corpo · 6 Loop aperto · 7 Corpo · 8 Chiamata all'azione. L'hook è il momento più forte dell'episodio nel suo tempo
  vero (non un riassunto né un'anticipazione: vale la regola qui sotto); l'introduzione dà il contesto in una o due righe («Avete scelto la B…» e
  dove sei); ogni loop aperto è una domanda che il corpo dopo chiude (un telefono che squilla: chi è?); la chiamata all'azione è il bivio con le
  tre carte e «Scrivilo nei commenti, e seguimi per vedere come continua». Nel copione si scrivono le otto etichette.
- Ogni episodio: si entra subito nella scena → una scoperta → la minaccia cresce → colpo finale + bivio. NIENTE aggancio iniziale che riassume o anticipa quello che succederà («Alle tre di notte vedi un uomo uccidere una donna. Dieci minuti dopo bussa alla tua porta…»): l'utente l'ha fatto tagliare dall'episodio 1 de «Il testimone» il 25/11 («taglia la parte iniziale dove riassumi ciò che succede»). La prima frase è già la storia.
- Il bivio è un vero dilemma: due scelte entrambe difendibili, da 50 e 50, su cui la gente litiga nei commenti. Ogni scelta cambia davvero l'apertura dell'episodio dopo.
- Chiusura degli Ep. 1–7 (dal 22/11): il narratore spiega le due scelte, una frase intera per ciascuna, in seconda persona:
  «Cosa fai? La A: vai verso la voce di tuo fratello. Oppure la B: resti in silenzio e ti nascondi. Scrivilo nei commenti.»
  (sempre «La A: …» e «Oppure la B: …»: con «O la B» la voce sintetica si impappina)
  Ogni frase 6–10 parole, chiara anche per chi non ha visto l'inizio: dice cosa fai, non solo un titolo.
- Scheda finale a schermo: due carte una sopra l'altra, ognuna con una miniatura quadrata, la lettera in un bollo (A oro, B azzurro) e un'etichetta di massimo 5 parole su due righe («Vai verso / la voce», «Ti nascondi / in silenzio»). Mentre il narratore legge la A si illumina la carta A e la frase compare in alto; poi la B. Alla fine «Scrivi A o B nei commenti». **Dal 27/11 le carte sono tre** (chiesto dall'utente sull'episodio 2 de «Il testimone»: «aggiungi solamente una terza opzione cioe la c ( dovrà esserci scritto solo) a vostra scelta, e il bot che legge dovra dire tipo oppure la c scegliete voi come continua, solo se un commento supera i like delle 2 opzioni»): sotto la B la carta C viola con scritto solo «A VOSTRA SCELTA», e dopo «Oppure la B: …» il narratore dice «Oppure la C: decidete voi come va avanti. Vale solo se il vostro commento supera i like delle altre due.»; alla fine «Scrivi A, B o C nei commenti». Quando si conta il voto si guarda anche il commento con più like: se supera i like della A e della B, l'episodio dopo segue quel commento (sempre con le regole delle storie: logica che regge, niente soprannaturale). Mia lettura: vale anche per i prossimi episodi, finché non dice altro.
- Una scelta può portare a una morte: l'episodio dopo la mostra in poche righe, poi «riavvolge» e riparte dall'altra scelta. Massimo una volta per storia.
- Colpo di scena finale preparato da almeno 3 indizi visibili negli episodi precedenti. I due finali devono essere entrambi soddisfacenti e l'ultima immagine deve richiamare la prima.
- Ambientazione italiana (luoghi credibili, anche inventati).
- Adatto a YouTube senza limiti di età: paura suggerita, niente sangue esplicito, violenza grafica, autolesionismo, sesso, marchi, persone reali o personaggi protetti.

## 5. Struttura del file (markdown)
# <Titolo>
**Logline** · **Ambientazione** · **La verità** (cosa succede davvero, regole del mistero, colpo di scena) · **Indizi** (dove sono seminati) · **Perché funziona**
## Scheda visiva
## Mappa dei bivi
## Episodio N — <titolo>
**Titolo YouTube:** … #horror #storiehorror #shorts
Ep. 2–7: **Apertura se ha vinto A**, **Apertura se ha vinto B**, **Parte comune**. Ep. 8: **Finale A**, **Finale B**.
Ogni parte è una tabella: `| # | Voce | Si vede | Suono |`
**Bivio:** etichetta A / etichetta B (quelle scritte sulle carte, max 5 parole) · **Frase A / Frase B** (quelle dette dal narratore: «La A: …», «Oppure la B: …») · **Immagine A / Immagine B** (le miniature delle due carte)
Nelle storie scritte prima del 22/11 il bivio è ancora nella forma breve «A: … B: …»: quando si produce l'episodio si riscrive nella forma nuova.
**Parole:** apertura A n · apertura B n · comune n
Solo per l'Episodio 1 aggiungi **Prompt immagini (inglese)**: un prompt per inquadratura, con lo stesso suffisso di stile per tutte.

## 5. Regia e racconto alla maniera dei grandi registi (richiesta dell'utente del 27/11: «broski impara dai migliori registi dei film da oscar ecc e prendi la loro arte»)
Quello che si prende da loro, trasformato in regole per un episodio di due minuti:
- **Suspense, non sorpresa** (Hitchcock, la bomba sotto il tavolo): il pubblico deve sapere del pericolo PRIMA del personaggio e aspettare con lui.
  Si mostra anche quello che il protagonista non vede (mentre scavalchi, la sua chiave che gira nella tua serratura).
- **Il silenzio fa più paura della musica** (i Coen, «Non è un paese per vecchi», Oscar al miglior film): nei momenti più tesi niente voce e
  niente musica, solo suoni veri (pioggia, respiro, uno scricchiolio). La luce sotto una porta e l'ombra di due piedi ferme valgono più di una frase.
- **Il cattivo educato** (Tarantino, «Bastardi senza gloria», Oscar a Christoph Waltz; Demme, «Il silenzio degli innocenti», Oscar al miglior
  film): non minaccia mai apertamente, è gentile, calmo e un passo avanti. Una volta per episodio guarda in macchina, cioè te.
- **Ogni dettaglio torna** (Bong Joon-ho, «Parasite», Oscar al miglior film: la pietra, l'odore): quello che si mostra o si nomina serve dopo,
  e lo spazio racconta (piani, scale, muri: si sa sempre dove sono tutti).
- **La voce non descrive l'immagine**: dice solo quello che l'immagine non può dire (cosa sai, cosa rischi, cosa pensi). Le azioni le
  raccontano le immagini; ci sono tratti senza voce.
- **Ogni episodio si rovescia**: alla fine la situazione è l'opposto dell'inizio (respiri, sei salvo → la telefonata che cambia tutto).
- **La scelta impossibile** («La scelta di Sophie», Oscar a Meryl Streep): tutte e due le strade costano qualcosa a qualcuno.
- **La camera** (Fincher): movimenti lenti e precisi, luci che vengono da fonti vere (lampade, schermi, la luce sotto una porta), buio vero;
  la camera può passare attraverso i muri («Panic Room») per mostrare due persone ai due lati di una parete.
