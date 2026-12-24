# SCHEDA definitiva della giuria (sintesi di cinque specialisti)

**L'Ultimo Cero (grado nella storia: Ceroferario, Custode delle Lanterne; il pezzo sulla spalla si chiama «il Tenebrario»)**

Un Custode delle Lanterne di 43 anni, alto 1,86 m, porta sulla spalla sinistra tre ceri da altare accesi: sono la sua vita e la sua arma. Armatura credibile, Lombardia 1415-1425 con riparazioni; le invenzioni dichiarate sono tre (Tenebrario, visiera a spegnitoio, spada-candeliere).
TRE REGOLE DI FORMA. 1) L'uomo è un candeliere: ceri sulla spalla, visiera a cono di spegnitoio (quando la abbassa spegne il proprio viso), spada con piattello salvagocce e stoppino nello sguscio. 2) Sopra la cintura ogni forma è una FIAMMA con la punta in su, sotto è una GOCCIA che cola. 3) Mondo freddo, uomo caldo: acciaio neutro-caldo, mai grigio-blu; vivo è solo il fuoco.
SI PROGETTA DA DIETRO, dove sta la camera. Ordine di lettura a 200 px: tre fiamme che scendono dall'elmo alla spalla come un arco rampante; elmo tondo e collo snello staccati; mantello in diagonale stretto in vita con lo scudo ricamato; due code diverse e gambe sempre visibili; lama che esce a destra di circa 55 cm.
STORIA NEGLI OGGETTI, senza scritte: undici mozziconi e un dodicesimo cappio vuoto; undici tacche sul pomolo-spegnitoio (i compagni li ha spenti lui); l'impronta di una mano piccola nella cera, dietro; la lanterna ricamata con la fiamma scucita; il lato sinistro del viso segnato dal calore; il ginocchio destro consumato da mille lanterne.
PRIMO PROVINO DA MANDARE A l'utente: vista da dietro a grandezza di gioco, accanto al tre quarti davanti con la visiera alzata.

## Emblema
LA LANTERNA VUOTA. Una lanterna ad arco gotico che cola: la stessa forma va usata per le lanterne del mondo e per l'icona del riposo. La fiamma dentro è stata scucita: ora la porta sulla spalla.
Coordinate in cm viste da dietro, x a destra, y in alto; origine a q 129,5, 2 cm a destra della colonna.
CAMPO (#1F1214): per y da 0 in su, i punti a distanza fino a 20 sia da (-10; 0) sia da (10; 0): arco a sesto acuto con punta in (0; 17,3). Per y da -9 a 0, x fra -10 e 10. Sotto, tre gocce: centri x -6,1 / 0 / 6,2, mezze larghezze 2,0 / 2,4 / 1,8, fondo a y -12 / -16 / -11, estremità a semicerchio, raccordi concavi 1,0. Totale 20 x 33,3.
BORDO: fascia di filo dorato larga 1,6, a 0,7 dal contorno.
FIAMMA: funzione unica di tutto il personaggio, con t da 0 a 1: y = H t; centro xc = s 0,14 H t sen(2 pi t); mezza larghezza m = 0,5 L (sen(pi t^0,55))^0,9; bordo = xc più o meno m. Qui H 15, L 7,5, s +1, base (0; -5,5), punta (0; 9,5): il collo piega a sinistra, verso i ceri. Del filo resta solo il contorno, largo 0,7 e presente al 60%; dentro si vede la lana rossa mai scolorita #8E2C2C con i buchi dell'ago ogni 0,4.
Solo queste tre forme: niente raggi, croci o scritte. Si disegna come campo di distanza; la stessa maschera dà colore, rilievo 0,15 e metallo 0,4. La stessa funzione fa la punta della panziera, le cuspidi delle lame e i bracci della guardia.

## Meccanica
UNA REGOLA IN QUATTRO FRASI. Tocco breve: beve una fiamma e recupera il 50% della vita. Tocco lungo: strofina la lama sul cero, 20 s di fuoco e +50% di danno. Ogni nemico ucciso con la lama accesa riaccende un cero (massimo 2 per ogni accensione). La lanterna li riaccende tutti e tre.
ORDINE: si spende sempre il più basso acceso: BASSO (esterno), MEDIO, ALTO (vicino al viso). Il cero spento non si accorcia: perde fiamma e luce. Corsa, vento, pioggia, colpi e capriola non spengono mai niente.
TASTO CANDELA: 64 px, con dentro 3 fiammelle da 12 x 18 nello stesso ordine e con le stesse altezze della spalla. Accesa #FFB45A; spenta diventa uno stoppino grigio con fumo: cambia la forma, non solo il colore. Rilascio entro 0,30 s cura, oltre accende. I primi 0,16 s dei due gesti sono uguali, quindi non c'è attesa.
PROTEZIONI: a vita piena il tocco breve non consuma; a lama accesa il tocco lungo non consuma; colpito prima che la fiamma sparisca, il cero resta acceso; con 0 ceri il primo nemico ucciso, anche a lama spenta, ne riaccende uno.
STAMINA 100, torna a 45/s dopo 0,5 s; memoria dei tasti 0,30 s. Quattro tasti: Attacco (tocco leggera, tenuto 0,25 s pesante), Schivata, Parata, Candela.
BOSS: tre tacche a fiamma sulla barra al 75, 50 e 25%: superarne una con la lama accesa restituisce un cero.
LUCE = BARRA DELLE CURE: con 3 / 2 / 1 / 0 ceri intensità 1 / 0,7 / 0,4 / 0,05 e raggio 4,0 / 3,2 / 2,4 / 1,2 m. A lama accesa la stessa luce passa sulla spada. I nemici tengono sempre un contorno chiaro, anche con 0 ceri.
PRIMO MINUTO: si parte con 2 ceri su 3 e la camera bassa dietro la spalla sinistra per 3 s; la prima lanterna accende il terzo. Dopo il primo colpo: «Tocca: ti curi». Al secondo nemico: «Tieni: lama accesa».
Danni, durate e recuperi sono valori di partenza da provare in gioco: il bilanciamento va bene se si arriva alla lanterna dopo con un cero acceso in media.

## Palette
- materiale: Acciaio armatura · scuro: #2B2927 · medio: #68635B · chiaro: #B0A99C · rugosita: 0,45; spigoli 0,32; incavi 0,65; mai sotto 0,35 sul telefono · metallo: 0.85 · usura: Spigoli consumati, 70% dei segni sul lato sinistro, ruggine bruna #4E3324 solo dove ristagna l'acqua (massimo 6%). Serve una mappa d'ambiente propria da 128 px (luna fredda in alto a destra, macchia calda a sinistra), se no diventa nero.
- materiale: Acciaio più chiaro (gambe, spallaccio destro) · scuro: #322F2B · medio: #756F65 · chiaro: #BBB4A6 · rugosita: 0,45 · metallo: 0.85 · usura: Più nudo e lucido; fango secco fino a 16 cm da terra.
- materiale: Acciaio della lama · scuro: #3A3B3C · medio: #8A8B89 · chiaro: #CFCFC9 · rugosita: 0,28 · metallo: 0.95 · usura: Tacche nel terzo centrale, fuliggine e fasce del calore ai lati dello sguscio.
- materiale: Maglia di ferro · scuro: #1C1B1A · medio: #4B4A47 · chiaro: #8D8A83 · rugosita: 0,55; 0,60 da lontano · metallo: 0.85 · usura: Anelli più lucidi dove sfrega l'elmo.
- materiale: Ottone vecchio · scuro: #35281A · medio: #7A5E36 · chiaro: #B8935A · rugosita: 0,42; 0,25 solo sulla ventola verso le fiamme · metallo: 0.9 · usura: Lucido solo dove tocca la mano: linguetta, pomolo, fibbia. Verderame #4F5E4E al massimo 3%.
- materiale: Cuoio scuro · scuro: #1E1511 · medio: #432F24 · chiaro: #6E4E38 · rugosita: 0,62; 0,45 dove stringe · metallo: 0 · usura: Crepe ai fori delle fibbie, palmo destro e impugnatura lucidi.
- materiale: Cuoio della cintura · scuro: #3A281C · medio: #6E4E38 · chiaro: #94704F · rugosita: 0,55 · metallo: 0 · usura: Bordi scuriti, segno della vecchia fibbia spostata di un foro.
- materiale: Lana rosso vino · scuro: #2A1316 · medio: #5A2A2D · chiaro: #86504B · rugosita: 0,92, con peluria finta sul bordo · metallo: 0 · usura: Chiara sulle spalle, media in vita, scura e bagnata negli ultimi 18 cm. Sotto i ceri non deve superare #8A4636.
- materiale: Stoffa della gonnella · scuro: #181513 · medio: #38322E · chiaro: #5A524B · rugosita: 0,95 · metallo: 0 · usura: Polvere chiara in basso, una toppa.
- materiale: Lino del farsetto e della cuffia · scuro: #231F1A · medio: #4A4339 · chiaro: #7A705F · rugosita: 0,95 · metallo: 0 · usura: Aloni di sudore e ruggine sotto i bordi delle piastre.
- materiale: Cera · scuro: #755A38 · medio: #BF9F68 · chiaro: #E6D2A4 · rugosita: 0,42; 0,15 nella pozza fusa · metallo: 0 · usura: Tre età: scura sotto, miele in mezzo, chiara solo nei 3 cm sotto lo stoppino. Mai bianca o uniforme.
- materiale: Stoppino e fuliggine · scuro: #0F0C0A · medio: #1A1512 · chiaro: #2A231D · rugosita: 0,90 · metallo: 0 · usura: Alone sfumato entro 4 cm dagli stoppini e dentro il pomolo.
- materiale: Pelle · scuro: #523529 · medio: #96694F · chiaro: #C79C7E · rugosita: 0,50; 0,38 su naso e fronte · metallo: 0 · usura: Lato sinistro più rosso #A9705C con segni lucidi di cera.
- materiale: Barba e sopracciglia · scuro: #1F1914 · medio: #3B3029 · chiaro: #8E877C · rugosita: 0,70 · metallo: 0 · usura: 25% di grigi sul mento, strinata a sinistra.
- materiale: Occhi · scuro: #1C2220 · medio: #6E7568 · chiaro: #CFC4B8 · rugosita: 0,12 · metallo: 0 · usura: Bianco mai puro, ombra delle palpebre dipinta, venature leggere negli angoli.
- materiale: Filo dorato del ricamo · scuro: #4A3C28 · medio: #8A744A · chiaro: #B59B66 · rugosita: 0,60 · metallo: 0.4 · usura: Manca il 30%, in tre strisce verticali e nell'angolo basso a destra.
- materiale: Campo dello scudo e fiamma scucita · scuro: #1F1214 · medio: #5E1E22 · chiaro: #8E2C2C · rugosita: 0,92 · metallo: 0 · usura: Il rosso vivo è la lana rimasta coperta dal filo per anni: unico punto saturo della stoffa.
- materiale: Fiamma · scuro: #3C5A8C · medio: #FFB347 · chiaro: #FFF1C4 · rugosita: non si applica (additiva); bordo #E8611C, luce #FF9A3C · metallo: 0 · usura: Cero appena spento: brace #E8611C per 1,2 s e fumo #8C8F94 per 1,5 s.

## Rischi
- PRIMA DI TUTTO IL MANICHINO: piastre rozze (circa 600 triangoli) con le 100 ossa su TUTTE le mosse, e un misuratore di compenetrazione in numpy a 30 fps per Tenebrario-elmo, Tenebrario-braccio, ceri-suolo, scarsella-coscia, falda-coscia, mantello-corpo, fodero-suolo, lama-elmo. Soglia 0,5 cm; in capriola 1,5 per 3 fotogrammi al massimo. Nessun dettaglio prima che passi.
- Lama contro elmo nell'accensione, soprattutto col cero ALTO: distanza minima 3 cm in ogni fotogramma. Se non basta, la piega della testa sale da 12 a 18 gradi; non si spostano i ceri.
- Fiamme che non si contano: da dietro, con la camera girata da -35 a +50 gradi e a grandezza di gioco, se ne devono contare 3 su 3. Oltre -35 le nasconde l'elmo: lì vale il tasto.
- Uomo scuro su notte scura: in scala di grigi, sui fondi #3A4450, #2C333B e #1B222C, almeno 12 punti di luminosità di differenza sull'80% del contorno. Se manca, alzare il filo di luce fredda #9FB4CA (potenza 3, forza 0,5), non schiarire i materiali. Prova sul telefono vero al 40% di luminosità.
- Visiera alzata che allarga la testa o fa due punte: controllo in sagoma nera di profilo e da dietro.
- Mani: ogni posa ingrandita a grandezza piena, con attenzione al palmo sulla lama nella parata, alla sinistra sull'impugnatura nella pesante e alle dita che si aprono nella morte.
- Occhi strabici: prima di ogni render controllare che le due pupille guardino lo stesso punto, da davanti e a tre quarti.
- Coda destra che entra nelle gambe o nel suolo in capriola e in affondo: il piano dorsale vince sempre sul suolo; se la radice salta più di 0,8 m le molle si azzerano.
- Cera che sembra guano o gelato: guardarla a 1 px per cm prima di dipingere il dettaglio. Se è una macchia piatta, servono più acciaio scoperto e gocce appese più grosse, non più colore.
- Prestazioni: 60 fps sul telefono sono una stima finché non si misura. Dal primo giorno un segnaposto da 20.000 triangoli e 100 ossa sul telefono vero, tempo del 95esimo percentile sotto 16,6 ms anche dopo 10 minuti a caldo. Il modello da 74.750 si carica solo nel menu.
- Somiglianze: regola dei due segni, mai più di due in comune con lo stesso personaggio famoso. Vietati cupola con stemma, pergamene, teschi, catene, cappuccio a cono, nastri lunghi, lanterna in mano o in cintura, occhi luminosi. I confronti con altri giochi sono a memoria: prima di pubblicare controllare in rete L'Ultimo Cero e Tenebrario.
- Tempo: se bisogna tagliare, l'ordine di importanza è Tenebrario e ceri, sagoma e mantello da dietro, elmo e visiera, mani, spada. Le ultime cose da rifinire sono borsa, chiave, gonnella e parte coperta del dorso.

## Decisioni sui contrasti
- TRE CERI, NON CINQUE (contro il progetto e quattro specialisti, a favore dell'originalità). Da dietro la spalla offre circa 20 cm: cinque fiamme diventano una macchia, tre si contano. Tre stanno nei canali rosso, verde e blu della luce cotta. La ricchezza da vicino la danno i 4 moncherini spenti.
- CERI IN FILA DI LATO, ALTEZZE CHE SCENDONO VERSO FUORI, non allineati da davanti a dietro. L'armaiolo li voleva su una retta per la lama, ma visti da dietro-sinistra si coprirebbero. Con l'alto più interno e più arretrato, la lama passa su uno senza mai tagliare gli altri.
- LA LAMA TOCCA SOLO IL CERO CHE SI SPENDE, non tutti. Così causa ed effetto sono chiari: strofina quello, si spegne quello. Vale il metodo dell'animatore: si parte dal punto della fiamma e si ricava la mano.
- CERI FISSI AL BUSTO, non al braccio. Proposte fra 12 e 35 gradi di inclinazione: scelgo quella dell'armaiolo (portacero sul torace, 25% della clavicola) più il compenso da vassoio dell'animatore, ridotto a 8 gradi perché la cinghia deve restare credibile.
- VASSOIO, NON CUPOLA. Originalità batte progetto: una cupola col bordo rialzato è Warhammer. Il bordo alto resta solo di lato e non dietro, dove nasconderebbe cera e ceri alla camera.
- VENTOLA ALTA 5,5: via di mezzo fra 7,5 (armaiolo) e 4,5 circa sul piano (direttore). Copre il viso dal calore ma lascia vedere il collo e girare la visiera.
- CURA SENZA MANI (direttore). La mano sinistra non arriva alla propria spalla (minimo 32 cm con 125 gradi di gomito); la destra dovrebbe passare la spada in 1,8 s con contatti rischiosi; lo spegnitoio lungo aggiunge un oggetto. Bere la fiamma mostra il percorso dal cero al corpo e dura 1,2 s. L'ho corretta girando il busto a destra: così da dietro il fuoco si vede di lato.
- VISIERA A SPEGNITOIO, CORTA. Unisce le due proposte: forma e fori a goccia dell'originalità, alzata a 100 gradi del direttore. Con un coppo tondo la visiera stessa fa la punta: niente doppie corna, e lo scatto si legge da dietro come voleva l'animatore. Niente fori a fiamma: fanno zucca.
- MANTELLO: diagonale (armaiolo, originalità) E stretto sotto la cintura con due code (direttore). La diagonale libera la spalla del fuoco, la cintura mostra la vita, tiene piatto l'emblema e toglie molle. Orlo a 38, fra i 28 del tecnico e i 42 dell'animatore.
- EMBLEMA: cornice e geometria del direttore, storia dell'originalità. Una fiamma tutta scucita al buio sparirebbe, quindi resta il contorno dorato attorno al rosso.
- 100 OSSA, NON 70. Il tecnico ha ragione: il costo per vertice non cambia e sul processore è circa un decimo di millisecondo, mentre senza mezzi gomiti, torsioni e dita separate le piastre si bucano e le mani si vedono finte. Ne chiedeva 120: ne bastano 100 perché sopra la vita il mantello non ha molle.
- SPEGNITOIO: via dalla cintura, diventa il pomolo con le undici tacche. Restano tre cose appese (mozziconi, borsa, chiave) più il fodero.
- NESSUNA SCRITTA SULLA LAMA: lo sguscio serve allo stoppino, che spiega perché l'acciaio brucia. Il fuoco copre 58 cm e non arriva alla punta, così la lama si legge; cala dalla punta alla guardia come un cero vero.
- SPADA DA 118 (proposte da 112 a 122): tiene valide le pose dell'animatore e ospita due manopole. Larga 5,6 come chiede il direttore, perché più stretta a 200 px sparisce.
- GUARDIA CAMBIATA rispetto all'animatore: la sua lama puntava avanti e da dietro restava nascosta dal corpo. Ora esce a destra di circa 55 cm.
- SCHIVATA DOPPIA (tecnico): capriola senza aggancio, passo rapido con l'aggancio. Contatto sempre sulla spalla destra; pesante dalla spalla destra: i ceri non toccano mai terra né elmo.
- FALDE IN 3 LAME DA 5,4, non 5 da 4: sotto i 4 cm in movimento sfarfallano. Finiscono a q 96,8, il limite del tecnico per la coscia. Dorso curato solo a sinistra, perché il resto è coperto.
- CAMAGLIO SOTTO TUTTI E DUE GLI SPALLACCI, anche se a destra l'uso storico è sopra: collo più snello (15,4) e meno compenetrazioni. l'utente il collo lo guarda.
- ACCIAIO NEUTRO-CALDO del direttore, non i grigi freddi degli altri: sulla notte blu è l'unico contrasto che resta quando tutto è scuro.
- RIACCENSIONE: 1 nemico = 1 cero (originalità) ma con tetto di 2 per accensione, al posto dei 3 nemici dell'animatore: con tre ceri soli chi attacca va premiato subito, senza rendere infinite le cure.
- NOME: «L'Ultimo Cero» si capisce subito e si lega a «La luce si spegne» e «l'ultima lanterna». «Ceroferario» resta il grado nella storia.

## Pezzi
### P00 Regole comuni e corpo di base (leggere prima)
- **forma**: Misure in cm. q = altezza da terra; x = distanza dalla mezzeria verso il lato del pezzo (S sinistra, D destra del personaggio); y = avanti (+) o dietro (-) rispetto al piano verticale che passa per le due spalle. Le piastre si costruiscono e si giudicano col braccio a 15 gradi dal corpo, poi si riportano nella posa ad A per i pesi.
- **misure_cm**: Uomo 186 scalzo, suola 1: cranio q 187, occhi q 175, mento q 163,5, acromion x 20,5 q 154, centro spalla x 19,5 q 150,5, gomito q 118,5, polso q 91, vita q 113, anca x 9 q 98, ginocchio q 53, caviglia q 9. Testa 23,5 (7,9 teste). Sagoma da dietro, mezza larghezza S / D: q186 7,4/7,4; q177 10,5/10,5; q164 9,6/9,6; q160 7,7/7,7 (collo); q158,5 36,5/13; q147 31,5/29,5; q128 busto 18,5/18,5 con almeno 4 di vuoto dal braccio; q111 15,5/15,5; q97 20,5/20,5.
- **materiali**: Tre atlanti 2048 (1024 sul telefono): A metallo e cuoio, B stoffe, C viso 1024. Maglia: tessera 512 ripetuta. Cera senza texture. KTX2.
- **osso**: 100 ossa: 23 di corpo dalle clip, 30 dita, 47 aggiunte.
- **triangoli**: 0
- **fissaggio**: Strati dalla pelle: farsetto 1,2; maglia 1,6; piastre 2,2-3; gonnella 3,5; scarselle 4,5; cintura 5. Aria minima fra strati 0,4. Ogni piastra mostra almeno una cinghia, fibbia, laccio o perno.
- **dettagli**: Bordo libero spesso 0,25; bordo arrotolato a tubo 0,9 (principale) o 0,6 (piccolo). Lama ripetuta: altezza vera = parte visibile + 1,2. Verso: spalle sopra copre sotto; falde e dorso sotto copre sopra; gomito e ginocchio la coppa sta fuori; dita copre quella verso il polso; scarpe copre quella davanti. Pesi COSTANTI su ogni piastra (100% a un osso, o 50/50). Sotto 0,8 cm niente geometria, va nella normale. Togliere il corpo nascosto lasciando 3 cm sotto i bordi. Livelli: 74.750 menu, circa 36.000 PC, circa 20.000 telefono, rigenerando i loft con meno passi e gli stessi UV; ombra da una sagoma di 2.400. Una sola skin, 7 chiamate di disegno.
### P01 Testa e viso
- **forma**: Testa MakeHuman scolpita: uomo di 43 anni, guance scavate 0,4, naso con gobba e 3 gradi di deviazione, due rughe verticali fra le sopracciglia, tre pieghe all'angolo di ogni occhio. Cuffia di lino che spunta attorno al viso.
- **misure_cm**: Alta 23,5, larga 15,5, profonda 19,8 (y da +10 a -9,8). Finestra visibile 14,5 x 17. Occhi a q 175, distanza 6,4, iride 1,18, palpebra che la copre di 0,2, niente bianco sopra o sotto. Barba 0,8-1,2; strinata a 0,3 in una zona 4 x 5 a sinistra. Cuffia visibile per 1,2.
- **materiali**: Pelle, barba, occhi, lino.
- **osso**: testa; occhio_S/D, palpebra_S/D, mandibola
- **triangoli**: 8000
- **fissaggio**: Collo tagliato 3 cm sotto il bordo del camaglio.
- **dettagli**: Occhi puntati tutti e due sullo STESSO punto a 6 m, differenza massima 1 grado, riflesso alla stessa ora in tutti e due. Lato sinistro segnato dai ceri: pelle più rossa #A9705C, manca il terzo esterno del sopracciglio, 4 segni lucidi da 0,4-0,8. Grigi sul mento 25%. Barba dipinta più ciocche corte solo nel menu. Con la visiera chiusa la mesh del viso si spegne.
### P02 Bacinetto (coppo tondo)
- **forma**: Un pezzo solo, volta tonda, non a punta. Di profilo, da fronte a cocuzzolo, è un arco di raggio 11,5 centrato sul perno della visiera (y +1; q 178), da -8 a 112 gradi; dietro è un quarto di ellisse fino a y -12,5, poi scende alla nuca. Sezione orizzontale a uovo 1:1,19, più stretta davanti. Costola centrale alta 0,5.
- **misure_cm**: Largo 21, profondo 25, da q 163 a q 190. Semilarghezze: q164 9,6; q170 10,2; q176 10,5; q182 9,6; q186 7,4; q189 3,6. Apertura del viso 14,5 x 17 (q 180-163). Lamiera 0,3, orlo 0,7.
- **materiali**: Acciaio armatura; vervelle e perni in ottone.
- **osso**: testa, peso 1
- **triangoli**: 2600
- **fissaggio**: 14 vervelle d'ottone 0,9 ogni 3,6 lungo l'orlo basso, con laccio di cuoio che regge il camaglio. Perni della visiera alle tempie, diametro 2,2.
- **dettagli**: Zona calma: una ammaccatura 4 x 3 alla tempia S e tre graffi. A sinistra una macchia 7 x 9 con i colori del ferro scaldato (paglia #A88A4E, viola #6B4650, blu #4B5C74). Interno con imbottitura di lino visibile. Mai più largo di 21: non deve tornare la testa enorme.
### P03 Visiera a spegnitoio
- **forma**: Cono corto e smussato, orlo svasato di 0,8, bottone d'ottone in punta; nervatura centrale appena accennata (160 gradi). Alzata si infila sul coppo e gli fa da punta, una sola.
- **misure_cm**: Larga 22,4 ai bracci, 20 sul guscio, alta 17 (q 181-164). Punta a 19,5 dal perno, 20 gradi sotto l'orizzontale: y +19,3 q 171,3. Orlo basso a y +12 q 164. Due fessure 6,5 x 0,9 a q 175, ponte 1,4, labbro 0,5. 15 fori a goccia 0,5 x 0,9 in tre file da cinque, solo a destra. Bottone 0,9. Lamiera 0,25, aria sul coppo 0,6.
- **materiali**: Acciaio armatura, bottone e perni in ottone.
- **osso**: visiera (figlio di testa): 0 chiusa, 100 gradi alzata
- **triangoli**: 2200
- **fissaggio**: Due perni alle tempie sull'asse y +1 q 178; linguetta 2,2 a destra per la mano.
- **dettagli**: Alzata: punta a y +4,4 q 197, orlo a y +12,9 q 191,3: da dietro la sagoma cresce di 7 cm, quando cade si accorcia e lo scatto si legge. Interno modellato. A sinistra metallo pieno con 5 graffi: è il lato che prende i colpi. Fessure tagliate davvero, fori in texture. Controllo di profilo: una punta sola; da dietro mai più larga di 19 a q 186.
### P04 Camaglio
- **forma**: Tenda di maglia sagomata: scende dall'orlo dell'elmo, rientra sul collo stretta da un laccio di cuoio, poi si apre sul petto. Mai un cono dritto.
- **misure_cm**: Semilarghezza: q163,5 9,6; q159,5 7,7 (sezione 15,4 x 16); q155 11; q151 15. Orlo davanti q 145, dietro q 150. Passa 1,5 sotto il mento. Spessore 0,9. Laccio largo 1,5 a q 159,5.
- **materiali**: Maglia di ferro; ultime due file d'ottone, solo davanti; laccio cuoio scuro.
- **osso**: testa in alto, collo e collo_meta in mezzo, colonna_3 al 100% sotto q 156
- **triangoli**: 2000
- **fissaggio**: Alle vervelle in alto. Sta SOPRA lo scollo del petto e SOTTO Tenebrario, spallaccio destro e mantello.
- **dettagli**: Anelli da 0,8 solo in normale, con mipmap che in lontananza diventano colore piatto #4B4A47 e ruvidità 0,6, così non sfarfalla. Da dietro devono vedersi circa 8 cm di collo fra elmo e colletto. È l'unico metallo che può deformarsi.
### P05 Petto e panziera
- **forma**: Petto bombato in basso, spigolo centrale 150 gradi con raggio 0,4. Sopra, la panziera separata: fascia bassa che al centro sale in una punta a fiamma (funzione dell'emblema).
- **misure_cm**: Da q 149,5 a q 113. Semilarghezza / sporgenza davanti y: q143 14/11,5; q136 17,6/15; q128 18,5/17; q120 17/16; q113 15/14. Fra i giri manica 28. Panziera: ai fianchi fino a q 124, punta a q 135, larga 12 alla base. Tre scanalature a ventaglio per lato larghe 1,4. Scollo e giri manica arrotolati 0,9.
- **materiali**: Acciaio armatura, cinghie cuoio scuro.
- **osso**: colonna_3, peso 1 su tutti i vertici
- **triangoli**: 3000
- **fissaggio**: Cinghia 2,2 con fibbia che tiene la panziera al centro; due cerniere sul fianco S, due fibbie sul fianco D; bretelle dal dorso con fibbia a x 11 q 147.
- **dettagli**: Niente pettorali o addominali scolpiti, niente incisioni. A sinistra 70% dei segni: graffi da 4-14 cm inclinati 30-50 gradi dalla spalla S al fianco D, due ammaccature da 3-5.
### P06 Dorso
- **forma**: Due piastre, quella sotto copre quella sopra; canale della colonna largo 3 profondo 1; scapole in rilievo di 1,5 con curva continua. Cura vera solo sulla metà sinistra, che il mantello lascia scoperta.
- **misure_cm**: Da q 152 a q 113, giunta a q 125. Semilarghezza / y dietro: q143 15/-11,5; q136 18/-12,5; q128 18,5/-12,3; q120 17/-10,5; q113 15/-12 (svasatura che porta le falde).
- **materiali**: Acciaio armatura, bretelle di cuoio.
- **osso**: colonna_3, peso 1
- **triangoli**: 1800
- **fissaggio**: Due bretelle di cuoio 3 x 0,35 a x 11 con tre scaglie di ferro ciascuna. Porta il perno del Tenebrario (x 14 S, q 147) e i due bottoni del mantello.
- **dettagli**: Bordo della piastra bassa con una punta a fiamma alta 1,2 larga 3 a x 13 S. Le giunture hanno una maschera luminosa che si accende per 0,45 s nella cura. Parte coperta dal mantello: liscia, 300 triangoli.
### P07 Falde
- **forma**: Tre lame a campana davanti e tre dietro; quella sotto è più larga e copre quella sopra.
- **misure_cm**: Parte visibile 5,4 l'una, da q 113 a q 96,8: mai più in basso, o la coscia le buca. Larghezza x profondità: 30 x 26 in alto, 41 x 33 in basso. Ultima lama con orlo 0,9 e incavo centrale 14 x 3 davanti e dietro.
- **materiali**: Acciaio armatura.
- **osso**: lama 1 colonna_1, lama 2 falda_meta, lama 3 bacino (pesi 100%)
- **triangoli**: 2000
- **fissaggio**: Correggiole interne: fuori si vedono tre colonne di ribattini. Cerniera S, due fibbie D. La prima lama sta sotto la cintura.
- **dettagli**: Ruggine bruna solo sotto i bordi. Torsione massima corazza-falde 20 gradi, il resto va su bacino e colonna_1.
### P08 Scarselle
- **forma**: Due piastre a goccia con la punta in basso, curvate sulla coscia, costola centrale 155 gradi.
- **misure_cm**: Alte 18, larghe 15,5, da q 98 a q 80, raggio di curvatura 14, distanza fra le due 4, orlo 0,8.
- **materiali**: Acciaio armatura.
- **osso**: scarsella_S, scarsella_D (figlie di bacino)
- **triangoli**: 800
- **fissaggio**: Ognuna appesa all'ultima falda con due cinghie 2,2 lunghe 6 e fibbia visibile.
- **dettagli**: Solo davanti. La sinistra ha due graffi lunghi, la destra tre gocce di cera secca.
### P09 IL TENEBRARIO (vassoio dei ceri, spalla sinistra)
- **forma**: Non una cupola: un vassoio raccogli-cera. Piano sopra, che piega con raggio 4 in tre ali: davanti, esterna, dietro. Contorno del piano (x;y): 15,5;+6 / 24;+7 / 32;+5 / 36;0 / 36,5;-6 / 34;-13 / 28;-15,5 / 20;-14,5 / 15,5;-10. Bordo alto 3 solo sul lato esterno (da 36;0 a 34;-13), 0,6 dietro, zero davanti. Beccuccio largo 4 nell'angolo 33;-13,5, labbro sporgente 2. Verso il collo la VENTOLA: lamina verticale d'ottone, curva attorno al collo.
- **misure_cm**: Piano a q 158,5, inclinato 3 gradi verso il beccuccio. Ala davanti fino a q 146, ferma a x 13. Ala esterna fino a q 151. Ala dietro fino a q 139, ferma a x 10. Ventola a x 15, da y +5 a -10, alta 2 davanti, 5,5 a y -2 (cima q 164), 4 dietro. Lamiera 0,3, orlo 0,9. Aria di 3 sopra la prima lama del braccio.
- **materiali**: Acciaio armatura; ventola in ottone, lucida solo verso le fiamme.
- **osso**: portacero (figlio di colonna_3, NON del braccio)
- **triangoli**: 3200
- **fissaggio**: Cinghia 2,5 con fibbia alla bretella davanti (x 11) e perno a molla 1,2 con testa visibile sul dorso (x 14 q 147).
- **dettagli**: Spiega perché non si brucia: la ventola ripara il viso e fa da specchio. Colori del calore attorno alla cera. Nessuno stemma, catena o pergamena sopra: è ciò che lo tiene lontano da Warhammer. È il punto più curato del modello: 18 px per cm.
### P10 Tre ceri, moncherini e cera colata
- **forma**: Tre ceri grossi e irregolari, altezze che scendono dal collo verso fuori. Quattro moncherini mai accesi affogati nella cera. Massa colata in un volume solo (unione a voxel 0,25, poi ridotta).
- **misure_cm**: x; y; altezza sopra la cera; diametro. ALTO 20,5; -5; 14; 4,4. MEDIO 26,5; -3; 9,5; 3,8. BASSO 32,5; -1; 6; 4,0. Letto di cera 1, stoppino 1,2: punte a q 174,7 / 170,2 / 166,7. Pendenza 2 gradi indietro, 3 verso il collo, 4 in fuori. Moncherini: 17,5;+2;1,5;3 - 23,5;+2,5;2,2;3,2 - 29,5;+1,5;1,2;2,8 - 25;-9,5;2,5;3,4. Cera spessa 0,6-2,2. Dal beccuccio tre colate libere lunghe 12 / 8 / 5, spesse 0,8-1,6 con goccia tonda; altre 7 corte da 3-6.
- **materiali**: Cera color miele; fuliggine entro 4 cm dagli stoppini.
- **osso**: portacero
- **triangoli**: 5400
- **fissaggio**: Ogni cero in un bocciolo di ferro alto 1,5 che affiora dalla cera. La cera affonda di 0,2 nel metallo.
- **dettagli**: La cera copre il 50% del piano e una larga colata vecchia sull'ala dietro (x 15-27, fino a q 142); non tocca MAI le lame del braccio. Lì c'è l'impronta di una mano sinistra piccola, 15,5 x 7,5, profonda 0,35, dita in su, centro x 20 q 149. Chiaro solo nei 3 cm sotto lo stoppino, che si illuminano da dentro a cero acceso. Attributo per vertice con il numero del cero: si spengono uno a uno nella stessa chiamata.
### P11 Fiammelle, fumo e luce
- **forma**: Per ogni cero un quadrato verso la camera con il nucleo e uno con l'alone, sempre verticali nel mondo.
- **misure_cm**: Fiamma 5 x 1,6 nel menu, cresce fino a 9 x 3,2 a distanza di gioco. Alone 20, forza massima 0,35, più uno comune da 30 al 12%. Centri distanti 6 visti da dietro.
- **materiali**: Fiamma, miscela additiva, fuori dalla nebbia.
- **osso**: portacero (posizione), orientamento nel mondo
- **triangoli**: 100
- **fissaggio**: Sugli stoppini.
- **dettagli**: Piega = arcotangente(velocità in m/s diviso 2,2), massimo 65 gradi, ritardo 0,12 s, ognuna con la sua fase. UNA sola PointLight #FF9A3C sempre presente, regolata solo in intensità, 17 cm sopra il piano e 12 dietro. In più luce calda cotta nei colori dei vertici: rosso = basso, verde = medio, blu = alto, così ogni cero che muore si porta via la sua luce da elmo e schiena.
### P12 Lame del braccio sinistro
- **forma**: Tre lame che escono da sotto il Tenebrario e avvolgono il braccio per 230 gradi, aperte verso l'ascella.
- **misure_cm**: Visibili 4,0 l'una, da q 151 a q 139. Diametro 15,5 in alto, 14,2 in basso; filo esterno a x 31,5. Punta a fiamma centrale alta 1,2 larga 3. Orlo 0,8 solo sull'ultima.
- **materiali**: Acciaio armatura.
- **osso**: lama_S1, lama_S2, braccio_S (una lama ciascuno)
- **triangoli**: 1500
- **fissaggio**: Tre correggiole interne; cinghia 2,2 con fibbia attorno al bicipite.
- **dettagli**: Braccio sinistro mai alzato oltre 80 gradi, gomito mai sopra la spalla.
### P13 Spallaccio destro a lame
- **forma**: Coppa leggera più tre lame, preso da un'altra armatura: bordi semplici, niente ottone. È il braccio che lavora.
- **misure_cm**: Coppa visibile 6,5 poi lame da 4,2: da q 154 a q 135. Avvolge 230 gradi. Sporge 3 dal deltoide (x 29,5 a q 147). Comincia a x 17. Orlo 0,9 su coppa e ultima lama.
- **materiali**: Acciaio più nudo.
- **osso**: spallaccio_D (coppa), lama_D1, lama_D2, braccio_D
- **triangoli**: 2600
- **fissaggio**: Laccio 0,5 alla bretella destra e cinghia 2,4 con fibbia davanti al bicipite.
- **dettagli**: Deve lasciare salire il braccio a 150 gradi. Graffi radi e lucido da sfregamento sotto la coppa.
### P14 Bracciali (cannone alto e basso, due braccia)
- **forma**: Alto: manicotto aperto all'interno. Basso: due valve che seguono l'avambraccio, cresta sull'ulna 150 gradi, mai un cono.
- **misure_cm**: Alto lungo 9, da 20 a 29 sotto l'acromion, 12,4 x 11,6. Basso lungo 21, da 4 sotto il gomito: 11,8 x 10,8 che scende a 8,2 x 7,2 al polso. Orlo al gomito 0,6, al polso liscio.
- **materiali**: Acciaio armatura, cinghie cuoio scuro.
- **osso**: alto braccio_S/D; basso avambraccio_tors_S/D
- **triangoli**: 2400
- **fissaggio**: Alto una cinghia 2,2 interna. Basso due cerniere esterne 3 x 1,6 e due cinghie interne con fibbia.
- **dettagli**: Sul sinistro graffi diagonali più fitti e 5 gocce di cera.
### P15 Cubitiere
- **forma**: Coppa con cresta 120 gradi, una lama sopra e una sotto infilate dentro la coppa, ala esterna: a cuore a destra, a ventaglio più grande a sinistra (lato della parata).
- **misure_cm**: Coppa 10,5 x 10,5 x 6,5, punta sporgente 3,5. Lame visibili 2,2. Ala destra 9 x 10, sinistra 12 x 12. Incavo del gomito libero per 9.
- **materiali**: Acciaio armatura; perni d'ottone 1,2.
- **osso**: cubitiera_S/D (metà angolo); lame 50/50 con braccio o avambraccio
- **triangoli**: 2200
- **fissaggio**: Perni visibili sull'asse del gomito e cinghia interna 1,8.
- **dettagli**: Flessione massima 125 gradi. Il gomito piegato si deve leggere in sagoma nera.
### P16 Manopole a clessidra (due mani)
- **forma**: Polsino svasato, piastra del dorso con quattro rilievi, nocche in un pezzo, dita con lame solo sul dorso; sotto, guanto di cuoio vero con palmo, cuscinetto del pollice e cuciture. Mano in superficie unica chiusa dalle ossa.
- **misure_cm**: Lunghe 26. Polsino lungo 9,5, apertura 12,5, strozzatura 8,2 x 6,6. Dorso 10 x 9,5. Bozze delle nocche 1,4. Tre lame per dito visibili 2,0 (due sul pollice). Dito finito 2,2. Impugnatura da stringere 3,2 x 2,6.
- **materiali**: Acciaio armatura, nocche in ottone, cuoio scuro lucido nel palmo.
- **osso**: mano_S/D più 15 ossa di dita per mano
- **triangoli**: 8800
- **fissaggio**: Lame cucite su strisce di cuoio; cinghietta 1,4 con fibbia sul polso.
- **dettagli**: Pose risolte per contatto, mai prese dalle clip: ogni falange ruota finché tocca (aria 0-0,1), polpastrelli a 0,5 dal palmo, pollice sopra la seconda falange dell'indice, polso piegato al massimo 25 gradi. Sinistra: polpastrelli induriti dalla cera. Si controllano ingrandite in ogni posa.
### P17 Farsetto, maglia delle ascelle e calze
- **forma**: Farsetto trapuntato a canali, solo dove si vede: ascelle, incavo del gomito, retro coscia, sotto le falde. Triangolo di maglia a ogni ascella. Calze di lana sotto le gambe d'acciaio.
- **misure_cm**: Spesso 1,0, canali ogni 2,8 (verticali sul busto, lungo l'arto su braccia e cosce). Maglia ascella 20 x 17.
- **materiali**: Lino, maglia, lana scura.
- **osso**: ossa del corpo e di torsione, 4 influenze sfumate
- **triangoli**: 3000
- **fissaggio**: 14 lacci 0,3 con puntali d'ottone 2,2 che reggono spallaccio destro, bracciali e cosciali.
- **dettagli**: Aloni di ruggine e sudore sotto i bordi delle piastre. Corpo nascosto eliminato.
### P18 Cosciali
- **forma**: Piastra davanti e fuori, che avvolge il 60% della coscia; dietro si vedono lino e cinghie. Costola mediana 160 gradi.
- **misure_cm**: Da q 86 davanti (88 di lato, 81 dentro) a q 61. Larghi 19,5. Orlo alto 0,8.
- **materiali**: Acciaio più chiaro.
- **osso**: coscia_S/D, peso 1
- **triangoli**: 1800
- **fissaggio**: Linguetta di cuoio 10 x 5 allacciata al farsetto; due cinghie 2,2 dietro con fibbia (si vedono da dietro).
- **dettagli**: Zona calma: due graffi a sinistra, 6 gocce di cera a destra.
### P19 Ginocchielli
- **forma**: Coppa con costola 130 gradi, una lama sopra e una sotto dentro la coppa, piastra bassa arrotondata sopra lo schiniere, ala esterna con piega.
- **misure_cm**: Coppa 12,5 x 12,5 x 7,5, centro q 53. Lame visibili 2,6. Piastra bassa fino a q 40. Ala 10 x 9, sporgente 3,5.
- **materiali**: Acciaio armatura, perni d'ottone 1,2.
- **osso**: ginocchiello_S/D (metà angolo); lame 50/50 con coscia o tibia
- **triangoli**: 2800
- **fissaggio**: Perni visibili ai lati, cinghia 2,0 dietro.
- **dettagli**: DESTRO consumato fino al metallo nudo #B0A99C in 6 x 5 con graffi orizzontali: è quello che posa a terra davanti a ogni lanterna. Piega fino a 135 gradi.
### P20 Schinieri
- **forma**: Due valve chiuse che seguono il polpaccio; cresta della tibia 140 gradi in alto che si spegne in basso.
- **misure_cm**: Da q 45,5 a q 9,5. Larghezza x profondità: q45 11,6 x 12,4; q36 13,4 x 14,2 (baricentro 1,5 indietro); q24 10,4 x 11,6; q14 8,4 x 9,8; q9,5 9,2 x 11. Orlo 0,6.
- **materiali**: Acciaio più chiaro: da dietro fanno leggere i passi.
- **osso**: tibia_S/D, peso 1
- **triangoli**: 1800
- **fissaggio**: Due cerniere esterne 3 x 1,6; due cinghie 2,2 con fibbia d'ottone verso dietro.
- **dettagli**: Schizzi di fango in basso, bordo di umido fino a q 16.
### P21 Scarpe a lame
- **forma**: Puntale arrotondato, quattro lame, tallone in un pezzo, suola di cuoio senza tacco. Quella davanti copre quella dietro.
- **misure_cm**: Lunghe 30,5, larghe 11, puntale lungo 8 alto 5,5, lame visibili 4,0, tallone alto 7, suola 1.
- **materiali**: Acciaio armatura, suola cuoio scuro.
- **osso**: puntale e lama 1 punta_S/D; lama 2 50/50; il resto piede_S/D
- **triangoli**: 3200
- **fissaggio**: Cinghia 1,6 sotto l'arco, ribattini ai lati.
- **dettagli**: Fango #2F2A22 negli incavi. L'ultima lama entra 1,5 sotto lo schiniere.
### P22 Mantello in diagonale, stretto in vita
- **forma**: Sopra la cintura aderisce al dorso (solo pesi, nessuna molla): orlo alto in diagonale dal bottone destro alla scapola sinistra, colletto ripiegato 4. Passa SOTTO la cintura con uno sbuffo di 2,5. Sotto si apre in due code diverse. Lingue a goccia, tonde, in geometria.
- **misure_cm**: Bottone destro x 15 D q 152 y -6; bottone sinistro x 8 S q 146 y -12,5. In vita da x 15 D a x 12 S. Spacco da q 100 a x 4 S. Coda sinistra: 9 in vita, 17 all'orlo, finisce a q 64-70 con 3 lingue bruciate. Coda destra: 19 in vita, 33 all'orlo, finisce a q 38-48 con 5 lingue larghe 5-9 lunghe 4-12. Panno 0,5.
- **materiali**: Lana vino; gallone di filo dorato 4 sui bordi esterni, rimasto al 40% a destra e 15% a sinistra.
- **osso**: sopra colonna_3 80% e colonna_2 20%; sotto coda_D (2 colonne x 4) e coda_S (2 x 3)
- **triangoli**: 4600
- **fissaggio**: Due bottoni d'ottone (4 e 3) sul dorso, mai sulle clavicole né sul Tenebrario. In vita lo tiene la cintura.
- **dettagli**: Forma a riposo da simulazione in Blender, pieghe profonde al massimo 3. Spalle scolorite, ultimi 18 bagnati e infangati. Coda sinistra: 5 bruciature da 1,5-5 e 10 gocce di cera. Mai stoffa a meno di 12 dalle fiamme.
### P23 Scudo ricamato (emblema sulla schiena)
- **forma**: Pannello rigido come lo scudo di un piviale: arco a sesto acuto che in basso cola in tre gocce. Disegno esatto nella voce emblema.
- **misure_cm**: 20 x 33,3, spesso 0,5, staccato 0,4 dal mantello. Centro 2 a destra della colonna, da q 146,8 a q 113,5.
- **materiali**: Campo quasi nero, filo dorato, lana rossa della fiamma scucita.
- **osso**: colonna_3 70%, colonna_2 30% (costanti)
- **triangoli**: 400
- **fissaggio**: Cucito al mantello: punti ogni 1,5 lungo il bordo.
- **dettagli**: 24 px per cm. Stessa maschera per colore, rilievo 0,15 e metallo 0,4. Non deve mai piegarsi.
### P24 Gonnella
- **forma**: Quattro teli di stoffa scura sotto le falde, con orlo a gocce tonde; spacchi davanti, dietro e ai lati.
- **misure_cm**: Da q 99 a q 64 davanti e ai lati, q 72 dietro. Due o tre lingue per telo larghe 5-8. Spessore 0,3.
- **materiali**: Stoffa della gonnella.
- **osso**: gonna_AS, gonna_AD, gonna_PS, gonna_PD (figlie di bacino)
- **triangoli**: 1600
- **fissaggio**: 8 lacci al farsetto, sopra i cosciali e sotto le scarselle.
- **dettagli**: Una toppa 9 x 7 cucita a mano sul telo davanti destro.
### P25 Cintura
- **forma**: Fascia di cuoio chiaro nella gola di vita, sopra mantello e prima falda; fibbia ad anello, coda che pende.
- **misure_cm**: Larga 4,5, spessa 0,5, centro q 111. Fibbia diametro 6,5 a x 2 D. Coda pendente 14 con puntale d'ottone.
- **materiali**: Cuoio della cintura, ottone.
- **osso**: colonna_1 50%, bacino 50% (costanti)
- **triangoli**: 1000
- **fissaggio**: La gola della corazza le impedisce di scivolare.
- **dettagli**: Deve staccare dal mantello di almeno 10 punti di luminosità: è la riga che fa leggere la vita da dietro. Solo tre cose appese più il fodero.
### P26 Cordino dei mozziconi
- **forma**: Cordino con 12 cappi: undici mozziconi spenti tutti diversi, il dodicesimo cappio già annodato e vuoto.
- **misure_cm**: Lungo 32, da q 108 a q 76, a x 17 D y -7. Mozziconi diametro 1,8-3,2, alti 1,2-3,5.
- **materiali**: Cere sporche #8C7A5A, #6E5B45, #5A4A3A: mai avorio, non devono sembrare cariche.
- **osso**: mozziconi_1, mozziconi_2
- **triangoli**: 1300
- **fissaggio**: Passante di cuoio alla cintura, subito fuori dal bordo del mantello.
- **dettagli**: In basso a destra: bilancia i ceri in alto a sinistra.
### P27 Borsa e chiave
- **forma**: Borsa di cuoio con patta, una sola chiave da lanterna appesa sotto.
- **misure_cm**: Borsa 14 x 12 x 5,5 davanti a destra (x 12 D, y +11). Chiave lunga 10.
- **materiali**: Cuoio scuro, ottone.
- **osso**: borsa rigida su bacino; chiave
- **triangoli**: 900
- **fissaggio**: Due passanti sulla cintura.
- **dettagli**: L'occhio della chiave ha la forma dell'arco dell'emblema.
### P28 Fodero
- **forma**: Due assicelle rivestite di cuoio, costola centrale 0,3, bocchetta e puntale d'ottone a goccia.
- **misure_cm**: Lungo 93, da 6,6 x 2,2 a 3,6 x 1,5. Bocca a x 20 S q 107 y +4, inclinato 32 gradi indietro e 7 in fuori, punta a q 29. Bocchetta 6, puntale 9.
- **materiali**: Cuoio scuro, ottone.
- **osso**: fodero (figlio di bacino)
- **triangoli**: 1000
- **fissaggio**: Due cinghie 2,0 alla cintura a 7 e 27 dalla bocca.
- **dettagli**: Da dietro esce sotto la coda corta. Primi 8 cm bruciacchiati.
### P29 Spada-candela: lama e stoppino
- **forma**: Lama dritta a due fili, sezione esagonale poi a rombo verso la punta. Nello sguscio, su tutte e due le facce, uno stoppino ritorto annegato in cera scura: è quello che brucia.
- **misure_cm**: Spada totale 118. Lama 90: larga 5,6 alla guardia, 4,6 a metà, 3,4 a 15 dalla punta; spessa 0,65 / 0,5 / 0,3. Sguscio 1,7 x 64, profondo 0,18. Stoppino 0,5, da 4 a 62 dalla guardia. Punta a 97 dal centro della mano destra.
- **materiali**: Acciaio della lama, stoppino.
- **osso**: spada (figlio di mano_D)
- **triangoli**: 1200
- **fissaggio**: Tre coppie di fori passanti 0,3 legano lo stoppino.
- **dettagli**: Tacche 0,1-0,2 nel terzo centrale. Fasce del calore ai lati dello sguscio. Nessuna scritta. Più chiara dell'armatura di 16 punti.
### P30 Spada-candela: guardia, impugnatura, pomolo
- **forma**: Due bracci a lingua di fuoco che salgono verso la lama; al centro piattello salvagocce ovale; pomolo a campanella di spegnitoio, cavo verso l'esterno.
- **misure_cm**: Guardia larga 22, bracci che salgono 3, sezione da 1,3 a 0,8. Piattello 9 x 6,5 con bordo 0,6. Guardia più piattello 2. Impugnatura 21, ovale 3,2 x 2,6 che scende a 2,9 x 2,4, cordino a spirale passo 0,9, anello a metà. Pomolo alto 5, base 4,8, cavità 2,5.
- **materiali**: Acciaio, ottone vecchio, cuoio scuro.
- **osso**: spada
- **triangoli**: 1400
- **fissaggio**: Pomolo ribattuto sul codolo. Mano destra col centro a 5,5 sotto la guardia, sinistra 11 più in basso.
- **dettagli**: Crosta di cera vecchia nel piattello, due colate. Undici tacche sull'orlo del pomolo, dentro nero di fuliggine. Cuoio lucido dove stringe.
### P31 Fuoco della lama
- **forma**: Due nastri incrociati lungo lo stoppino più 14 scintille.
- **misure_cm**: Fiamma alta 4-7, lunga 58 a inizio, si accorcia dalla punta verso la guardia in 20 s come un cero che cala. Gli ultimi 28 di lama restano scuri.
- **materiali**: Fiamma, additiva.
- **osso**: spada
- **triangoli**: 150
- **fissaggio**: Segue lo stoppino.
- **dettagli**: La lunghezza è il timer: nessun numero a schermo. Trema negli ultimi 4 s. La luce unica passa dalla spalla alla lama con intensità 1,6.

## Ossa in più
- nome: portacero · genitore: colonna_3 · tipo: calcolato · nota: Tenebrario, ceri e cera. 25% dell'alzata della clavicola S (massimo 12 gradi) meno il 35% dell'inclinazione del petto (massimo 8): porta la spalla come un vassoio. Non legge mai il braccio.
- nome: lama_S1, lama_S2 · genitore: clavicola_S · tipo: calcolato · nota: 35% e 70% di alzata e avanti/indietro del braccio, mai la torsione. La terza lama è sul braccio.
- nome: spallaccio_D, lama_D1, lama_D2 · genitore: clavicola_D · tipo: calcolato · nota: 30%, 60%, 85% del braccio destro. Sopra i 90 gradi la coppa trasla 2 in fuori e 1 in su.
- nome: braccio_tors_S, braccio_tors_D · genitore: braccio · tipo: calcolato · nota: -50% della torsione del braccio, solo farsetto della spalla.
- nome: avambraccio_tors_S, avambraccio_tors_D · genitore: avambraccio · tipo: calcolato · nota: 50% della torsione della mano, porta il cannone basso.
- nome: cubitiera_S, cubitiera_D · genitore: braccio · tipo: calcolato · nota: Metà piega del gomito, massimo 125 gradi totali.
- nome: ginocchiello_S, ginocchiello_D · genitore: coscia · tipo: calcolato · nota: Metà piega del ginocchio, massimo 135 totali.
- nome: collo_meta · genitore: collo · tipo: calcolato · nota: 50% della testa, evita che il camaglio si strizzi.
- nome: falda_meta · genitore: bacino · tipo: calcolato · nota: 50% fra bacino e colonna_1, più fino a 12 gradi in su quando la coscia supera 95.
- nome: scarsella_S, scarsella_D · genitore: bacino · tipo: calcolato · nota: Flessione della coscia meno 12 gradi, da 0 a 95. Salgono subito, scendono a molla (8 Hz, smorzamento 0,5).
- nome: visiera · genitore: testa · tipo: animato · nota: 100 alzata, 0 chiusa. Perno y +1 q 178.
- nome: occhio_S, occhio_D · genitore: testa · tipo: calcolato · nota: Tutti e due verso lo stesso punto a 6 m, differenza massima 1 grado. Solo menu, lanterna e morte.
- nome: palpebra_S, palpebra_D · genitore: testa · tipo: animato · nota: Battito ogni 3-6 s, 0,14 s.
- nome: mandibola · genitore: testa · tipo: animato · nota: Fino a 10 gradi: respiro, cura a visiera alzata, morte.
- nome: dita: 5 x 3 falangi x 2 mani (30) · genitore: mano_S, mano_D · tipo: animato · nota: Cinque pose fisse risolte per contatto, sfumate in 0,10 s: stretta destra, stretta sinistra a due mani, pugno morbido, coppa davanti alle fiamme, palmo sulla lama. Le tracce della libreria si buttano.
- nome: coda_D_a1-a4, coda_D_b1-b4 · genitore: bacino · tipo: molla · nota: Coda destra, ossa da 18,5. Verlet a 60 Hz fissi, 3 iterazioni, vincoli anche fra le due colonne. Piega massima 35 gradi per osso.
- nome: coda_S_a1-a3, coda_S_b1-b3 · genitore: bacino · tipo: molla · nota: Coda sinistra, ossa da 15. Collisori comuni: bacino, cosce, tibie, fodero, piano dorsale e suolo a 1,5; se litigano vince il piano dorsale.
- nome: gonna_AS, gonna_AD, gonna_PS, gonna_PD · genitore: bacino · tipo: molla · nota: 60% della flessione della coscia vicina più molla di 12 gradi.
- nome: fodero · genitore: bacino · tipo: molla · nota: Molla di 15 gradi più angolo calcolato: punta mai sotto 6 cm da terra; in capriola si allinea alla schiena.
- nome: mozziconi_1, mozziconi_2 · genitore: bacino · tipo: molla · nota: Pendolo, massimo 25 gradi, collide con la coscia destra.
- nome: chiave · genitore: bacino · tipo: molla · nota: Pendolo, massimo 25 gradi.
- nome: spada · genitore: mano_D · tipo: animato · nota: Fissa nella presa. La mano sinistra la raggiunge con IK a due ossa, errore massimo 0,5 cm.

## Mosse
- nome: 0. CONVENZIONI (leggere prima) · durata: 0 · tempi: Secondi dall'inizio della mossa. Curve: carica 1-(1-u)^3, colpo u^2,5 con velocità massima AL contatto, dopo 1-e^(-9t). · pose: Metri: x destra, y su, z avanti; origine a metà sterno (q 138). In three.js (guarda +Z) converti in (-x, y, z); in Blender (guarda -Y) in (-x, -z, y). B = bacino [imbardata/inclinazione/piega, abbassamento cm]; P = petto, stessi angoli rispetto alla radice; + è verso destra, avanti, verso destra. M = centro mano destra, L = direzione dall'elsa alla punta: negli assi del PETTO. Piedi (x, z, angolo) negli assi della radice. Spalla destra (0,195; 0,125; 0): M deve stare fra 0,31 e 0,64 da lì. Mano sinistra a due mani = M - 0,11 L. Gomito sinistro mai sopra y 0,10. · gioco: Ritardi su partenze e arresti: testa -0,08, petto +0,04, gomito +0,08, mano +0,09, lama +0,11, stoffe +0,15. M si interpola in coordinate sferiche attorno alla spalla, L con quaternioni; oltre 120 gradi serve una chiave in mezzo. Molle mai sulla mano della spada.
- nome: 1. Guardia (visiera giù) · durata: 3.6 · tempi: Ciclo; il peso si sposta di 1,5 cm ogni 5,3 s, così il ciclo non si vede. · pose: B [+20/4/0, -7], P [+28/8/0], testa -28 sul petto. M (0,27; -0,36; 0,20), L (0,20; -0,34; 0,92). Mano sinistra (-0,30; -0,30; 0,16) chiusa al 40%. Piedi: S (-0,13; +0,24; -5), D (0,15; -0,24; +45), ginocchia 28 e 32. · gioco: Da dietro la lama esce a destra di circa 55 cm con la punta a 60 cm da terra. Ogni clip di libreria viene corretta su questa posa nei primi e ultimi 0,12 s.
- nome: 2. Riposo in esplorazione (visiera su) · durata: 4.2 · tempi: Ciclo. Ogni 12-18 s la mano sinistra fa coppa davanti ai ceri per 1,5 s. · pose: B [+8/2/0, -2], P [+10/4/0], M (0,26; -0,44; 0,06), L (0,10; -0,80; 0,59). Coppa: mano sinistra (-0,26; 0,20; 0,30), gomito y -0,02, palmo verso le fiamme a circa 25 cm, dita unite; fiamme che si raddrizzano. · gioco: Qui si vede il viso. Clavicola sinistra sempre al 60% della destra: è il suo modo di camminare e stare.
- nome: 3. Cammino, corsa, scatto · durata: 1.18 · tempi: Cammino 1,5 m/s a 1,7 passi/s; corsa 4,4 m/s a 2,7; scatto 5,6. Fermata in 0,35 s con due passi. Durata indicata: ciclo del cammino. · pose: Clip di libreria più correzioni: bacino che sale e scende 3,5 cm, in corsa P inclinato +12. Spada bassa a destra M (0,30; -0,40; 0,02), L (0,25; -0,45; -0,86) in corsa. · gioco: Fiamme piegate fino a 65 gradi e più corte del 45%. Il vento non le spegne mai.
- nome: 4. Leggera 1, fendente da destra · durata: 0.9 · tempi: Carica 0-0,20, tenuta a 0,26; piede destro a terra 0,33; contatto 0,37; fine 0,46; recupero a 0,90. · pose: CARICA B [+36/2/+4, -9], P [+56/0/+6], M (0,50; 0,24; -0,14), L (0,35; 0,62; -0,70). CONTATTO B [-8/6/0, -13], P [+4/12/-4], M (0,12; 0,06; 0,57), L (-0,10; 0,02; 0,99), piedi D (0,12; +0,36; +5), S (-0,15; -0,42; -35), ginocchio davanti 52. FINE B [-30/10/-4, -15], P [-40/16/-8], M (-0,12; -0,20; 0,38), L (-0,86; -0,42; 0,28). · gioco: Avanza 0,60 m, stamina 16, danno 100. Seconda da 0,50, schivata da 0,54, cammino da 0,72. Fermo immagine 0,06.
- nome: 5. Leggera 2, rovescio da sinistra · durata: 0.86 · tempi: Carica 0,14; piede sinistro 0,25; contatto 0,29; fine 0,38; recupero a 0,86. · pose: CARICA B [-40/6/-2, -12], P [-58/8/-4], M (-0,16; -0,14; 0,30), L (-0,66; 0,06; -0,75), gomito sinistro dietro (-0,32; -0,04; -0,23): la lama passa sotto il Tenebrario e fuori dal braccio. CONTATTO B [+12/6/0, -13], P [+2/10/+3], M (0,14; -0,02; 0,57), L (0,08; 0,10; 0,99). FINE B [+34/6/+4, -12], P [+52/8/+6], M (0,54; 0,02; 0,22), L (0,92; 0,12; -0,37). · gioco: Avanza 0,50, stamina 15, danno 95. Terza da 0,46, schivata da 0,50.
- nome: 6. Leggera 3, montante · durata: 1.1 · tempi: Carica 0,24; piede destro 0,37; contatto 0,41; fine 0,50; recupero a 1,10. · pose: CARICA B [+42/12/+6, -20], P [+60/22/+10], M (0,42; -0,40; -0,06), L (0,30; -0,66; -0,69). CONTATTO B [-10/6/0, -11], P [+2/8/-2], M (0,12; -0,10; 0,55), L (-0,08; 0,10; 0,99). FINE B [-30/0/-4, -4], P [-46/-6/-8], M (-0,20; 0,28; 0,34), L (-0,50; 0,62; -0,60). · gioco: Finisce con la lama già sopra i ceri: da 0,52 parte l'accensione rapida. Avanza 0,65, stamina 22, danno 130.
- nome: 7. Pesante a due mani · durata: 1.5 · tempi: Posa del cero 0,36; piede destro 0,60; contatto 0,63; fine 0,74; recupero a 1,50. · pose: POSA DEL CERO B [+34/0/+3, -10], P [+46/-5/+4], M (0,30; 0,24; 0,28), L (0,06; 0,98; -0,19), 75% del peso sul piede destro. CONTATTO B [-10/14/0, -16], P [0/22/0], M (0,02; -0,02; 0,50), L (0; 0,06; 1). FINE B [-18/18/-2, -24], P [-20/34/-4], M (0; -0,30; 0,38), L (-0,08; 0,02; 1), piedi D (0,13; +0,46; +5), S (-0,16; -0,44; -35), ginocchio 70. · gioco: Si carica dalla spalla DESTRA con la lama dritta come un cero, mai sopra la testa. Avanza 0,75, stamina 28, danno 180, fermo immagine 0,10.
- nome: 8. Pesante caricato · durata: 2.24 · tempi: Posa a 0,36; carica piena 0,95; si tiene fino a 1,40; discesa 0,22; colpo 0,12; recupero 0,95. · pose: Come la pesante; durante la tenuta il bacino scende altri 4 cm e il petto gira di 4 gradi. Fine con L (-0,08; -0,07; 1): la punta batte sulla pietra e resta incastrata 0,16 s. · gioco: A 0,95 le tre fiamme si allungano insieme di 1,7 volte: pronto, senza icone. Avanza 1,05, stamina 40, danno 290. I colpi leggeri non lo interrompono da 0,60.
- nome: 9. Attacco in corsa · durata: 1.1 · tempi: Carica 0,16 in volo; piede destro 0,29; contatto 0,32; fine 0,42; recupero a 1,10. · pose: CARICA B [+30/14/+4, -8], P [+58/18/+8], M (0,50; 0,02; -0,16), L (0,52; 0,10; -0,85). CONTATTO B [-6/14/0, -18], P [+4/20/0], M (0,14; -0,06; 0,57), L (-0,05; 0,22; 0,97). FINE B [-36/10/-6, -20], P [-56/16/-10], M (-0,12; -0,10; 0,40), L (-0,92; -0,10; 0,38). · gioco: Avanza 2,3 m con 0,3 di scivolata e scintille sotto le scarpe. Stamina 20, danno 130.
- nome: 10. Attacco dopo la capriola · durata: 0.88 · tempi: Carica 0,10; contatto 0,25; fine 0,34; recupero a 0,88. · pose: CARICA B [+30/20/+4, -34], P [+48/28/+6], M (0,46; -0,26; -0,04), L (0,60; -0,10; -0,79). CONTATTO B [-6/16/0, -28], P [+2/26/0], M (0,14; -0,22; 0,48), L (-0,05; 0,36; 0,93). FINE B [-28/12/-4, -22], P [-46/18/-6], M (-0,12; -0,22; 0,36), L (-0,90; -0,05; 0,43). · gioco: Falciata bassa che si alza. Avanza 0,70, stamina 15, danno 110, continua nella leggera 2 da 0,46.
- nome: 11. Capriola (senza bersaglio agganciato) · durata: 0.7 · tempi: Invulnerabile 0,05-0,38; attacco da 0,50. · pose: Clip di libreria con, fra 0,16 e 0,46, piega +35 a destra e radice alzata di 6 cm: tocca terra la spalla DESTRA, stoppini mai sotto 6 cm da terra. Mento al petto +40. Spada di lato M (0,34; -0,30; 0,10), L (0,85; -0,35; 0,40). Fodero parallelo alla schiena. · gioco: 3,2 m, stamina 22. Fiamme al 25%, tornano in 0,25 s; non si spengono.
- nome: 12. Passo rapido (bersaglio agganciato) e passo indietro · durata: 0.54 · tempi: Spinta 0,08, volo 0,22, atterraggio 0,24. Invulnerabile 0,04-0,26; attacco da 0,34. Indietro: 0,52, attacco da 0,30. · pose: LATERALE: bacino piegato 14 gradi verso dove va e -14 cm, atterra con ginocchio 62, il secondo piede arriva 0,08 dopo; petto sul nemico entro 10 gradi. INDIETRO: 0,06 B [+20/10/0, -16]; 0,16 B [+16/-4/0, -2], P [+20/14/0], piedi a 5 cm; 0,28 D (0,16; -0,40; +50), S (-0,12; +0,16; 0), M (0,30; -0,30; 0,24). · gioco: Laterale 2,3 m, stamina 16; indietro 1,7 m, stamina 12. A sinistra si specchiano solo le gambe: spada e ceri non cambiano lato.
- nome: 13. Parata · durata: 0.62 · tempi: Entrata 0,10; finestra perfetta 0,10-0,27; tenendo premuto resta blocco; uscita 0,22. · pose: Mezza spada: B [+6/4/0, -12], P [+10/6/0], M (0,26; 0,10; 0,34), L (-0,97; 0,22; 0,06), palmo sinistro sul piatto della lama in (-0,27; 0,22; 0,37). Con la lama ACCESA due mani sull'impugnatura: M (0,20; -0,02; 0,38), L (-0,28; 0,95; 0,14). · gioco: Impatto: M rientra di 7 cm in 0,04 s. Stamina 18-30, perfetta 0 e nemico aperto 1,1 s, risposta 350. Mai parare col Tenebrario.
- nome: 14. CURA: beve la fiamma · durata: 1.2 · tempi: 0-0,16 guarda la spalla (uguale all'accensione); 0,36 spalla al volto; 0,36-0,62 inspira; 0,62 il cero si spegne; 0,70 la vita risale in 0,5 s; schivata da 0,80; guardia a 1,20. · pose: 0,16: P [+34/8/0], testa -35. 0,36: B [+26/2/0, -7], P [+40/6/-6], testa [-50/+2/-10] sul petto: gira il corpo a destra e porta la spalla alla bocca, il volto resta verso il nemico. 0,50: P inclinazione -4, spalle su 1,5 cm. M e L di guardia: la spada non si muove. La fiamma del cero più basso acceso si allunga di 18-22 cm ed entra nella fessura (nella bocca, mandibola 8 gradi, se la visiera è su). · gioco: Da dietro si vede il fuoco passare dalla spalla all'elmo e poi una luce che scende lungo le giunture del dorso in 0,45 s. Mezza barra di vita. Colpito prima di 0,62 il cero resta acceso. Cammina a 1,1 m/s. Nessun contatto di mani.
- nome: 15. ACCENSIONE della spada · durata: 1.4 · tempi: A 0-0,16 sguardo; B 0,16-0,36 salita; C 0,36-0,46 appoggio; D 0,46-0,66 strappo; E 0,66-0,86 frustata; F 0,86-0,96 fermo; G guardia a 1,40. · pose: F = stoppino del cero più basso acceso + 2 cm: BASSO (-0,325; 0,307; -0,01), MEDIO (-0,265; 0,342; -0,03), ALTO (-0,205; 0,387; -0,05). Lama L = (-0,927 sen a; 0,375; -0,927 cos a), mano SEMPRE M = F - s L. C: s 0,24, a 27 gradi (ALTO 10); M viene (-0,22; 0,22; 0,19), (-0,16; 0,25; 0,17), (-0,17; 0,30; 0,17). B [+12/4/0, -10], P [+18/4/+4], testa -25 e piega +12. D: s da 0,24 a 0,69 con u^2,2, a sale a 35 (ALTO 25). B: M passa da (0,14; 0,02; 0,44) e scende sulle fiamme dall'alto. E: chiavi di L 0,70 (-0,45; 0,88; -0,12), 0,74 (-0,25; 0,72; 0,65), 0,80 (0,30; 0,10; 0,95), 0,86 (0,55; -0,45; 0,70); M 0,80 (0,42; 0; 0,48), 0,86 (0,46; -0,30; 0,26). Piede sinistro avanti 0,30, tocca a 0,70. · gioco: Come un fiammifero lungo. Il fuoco segue s con 0,03 s di ritardo; a 0,66 quel cero è spento: la fiamma si è spostata. Frustata attiva 0,70-0,84, danno 120. Annullabile fino a 0,40 senza spendere. Rapida dopo la leggera 3: 1,12 s.
- nome: 16. Colpo subito leggero · durata: 0.4 · tempi: Picco 0,05; libero da 0,30. Si somma alla mossa in corso. · pose: Petto inclinazione -10 e imbardata 12 dal lato opposto al colpo, testa -16 con 0,04 di ritardo, M giù di 8 cm, punta giù di 25 gradi. · gioco: -0,15 m, fiamme al 60% per 0,3 s.
- nome: 17. Colpo subito pesante · durata: 1 · tempi: 0-0,08 colpo; passi 0,22 e 0,42; 0,45-0,70 giù; 0,70-1,00 si rialza. · pose: Petto inclinazione -22 e imbardata 35; due passi indietro; bacino -34, ginocchio destro a 12 cm da terra, spada piantata come appoggio. · gioco: -0,95 m, invulnerabile 0-0,40, capriola da 0,62. Fiamme al 25%, tornano una alla volta.
- nome: 18. Morte · durata: 3.6 · tempi: Colpo 0,25; ginocchio destro 0,62, sinistro 0,85; spada piantata 1,10; fronte verso l'elsa 1,60. Ceri: basso 0,55, medio 1,15, alto trema a 2,05 / 2,25 / 2,40 e muore a 2,55. Cade 3,10. · pose: 1,10: M (0,08; -0,18; 0,42), lama verticale in giù. 1,60: petto +30; la visiera si alza da sola in 0,35 s. Dopo 2,55 molla tutto: spalle -8 cm, testa +28 con due oscillazioni, dita aperte una dopo l'altra ogni 0,05, fianco DESTRO a terra con rimbalzo di 1,5 cm. · gioco: La camera gira in 1,4 s verso il suo davanti sinistro: l'ultimo cero illumina il viso per un secondo. Scritta «LA LUCE SI SPEGNE» a 2,70, avorio #D8CBB0 che si scioglie in fumo. L'ultima brace resta rossa 1,2 s e diventa la lanterna dove ci si rialza.
- nome: 19. Visiera giù e su · durata: 0.34 · tempi: Giù: testa -8 a 0,06, +18 a 0,15, +4 a 0,34; visiera da 100 a 0 fra 0,07 e 0,16 con u^2; rimbalzi 5 gradi in 0,05 e 2 in 0,04. Su: 0,50 s, solo dopo 4 s senza nemici. · pose: Solo testa e visiera, sommate a cammino o guardia. Nessuna mano. · gioco: Scatta con l'aggancio o un nemico entro 9 m. Suono secco a 0,16. Da dietro la sagoma si accorcia di 7 cm.
- nome: 20. Riposo alla lanterna · durata: 2.6 · tempi: Ginocchio a terra 0,70; inclinazione 1,10; ceri accesi 1,30 / 1,60 / 1,90; fermo. · pose: Ginocchio DESTRO a terra, bacino -46, petto piega -20 (offre la spalla), spada piantata a destra, mano sinistra sul ginocchio sinistro. Visiera su. · gioco: Fiamma delle lanterne del gioco a 1,10 m da terra. Riaccende tutti e tre.