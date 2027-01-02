# «Turno di notte»: progetto

Sparatutto in prima persona con modalità zombie, giocabile nel browser su PC e telefono. Approvato il 31/12/2026
(mappa scelta: «Ospedale di notte»; dopo l'ok ha aggiunto: «deve essere mega realistico bro»).

## Perché
Denis vuole un gioco suo che faccia dire «sembra vero»: braccia, arma e animazioni al livello del reel che ha mandato, zombie che
sembrano persone vere, un ospedale di notte credibile. La qualità viene prima della quantità.

## Che cosa fa il giocatore
Sei il medico di guardia rimasto dentro. Gli zombie (pazienti, infermieri, medici, guardie) strappano le assi dalle finestre ed entrano a
ondate sempre più dure. Colpi e uccisioni danno punti; coi punti si aprono i reparti, si comprano armi, si prendono le flebo che
potenziano, si tenta la sorte al distributore automatico. Il pronto soccorso ha le luci d'emergenza; il resto è al buio finché non
si riaccende il generatore nel locale tecnico. Si muore, si guarda l'ondata raggiunta, si riprova.

## Obiettivi
1. Prima persona come nel reel: guanti di pelle senza dita, pelle vera, pistola col carrello bianco; tasto «ispeziona» = il numero del
   reel (rotazione sul dito, presa, seconda rotazione, controllo dell'otturatore). Poi mira, sparo, ricarica, corsa, coltello.
2. Zombie da persone vere (volti, pelle, vestiti), camminate registrate da attori, reazioni e cadute diverse secondo dove colpisci.
3. Ospedale fotorealistico: luce calcolata, neon che sfarfallano, pavimenti che riflettono, segni di vita e di sangue.
4. Suoni registrati veri, nello spazio (senti da che parte arrivano).
5. Fluido: obiettivo 60 fotogrammi al secondo su un PC normale e su un telefono di fascia media, con qualità che si adatta.

## Non obiettivi (per ora)
Altre mappe, multigiocatore, storia, smembramenti. Le altre modalità arrivano dopo, sulla stessa base.

## Cosa lo farebbe fallire
Un prototipo povero; mani finte o che non stringono; zombie tutti uguali o che pattinano; stanze a scatola coi muri lisci; sigle e
marchi veri; un gioco che sul telefono non parte.

## Modi considerati
- **Browser con three.js e luce calcolata prima (scelto).** Si gioca da un link, anche dal telefono; il realismo viene dalla luce
  calcolata con un vero motore di rendering e salvata nelle texture. Limite: niente luce che rimbalza in tempo reale.
- **Unreal Engine.** Qualità massima, ma serve un PC potente per farlo e giocarlo, niente telefono, niente link.
- **Tutto fatto col codice, senza modelli.** Zero dipendenze, ma le persone e gli oggetti sembrerebbero finti: scartato dopo «deve essere
  mega realistico».

## Mappa
Nove ambienti (circa 23×41 m) con tre giri completi per scappare: pronto soccorso, corridoio, ambulatorio, radiologia, locale tecnico,
farmacia, corridoio nord, degenza, sala operatoria. Pianta in `giochi/turno-di-notte/dati/pianta.mjs`.

## Regole di gioco
Punti per colpo, uccisione, testa, coltello, asse rimessa. Armi: pistola, pompa, mitra, fucile, coltello. Flebo: ossigeno (vita),
morfina (ricarica veloce), caffeina (corsa), adrenalina (danni). Distributore: arma a caso. Tavolo operatorio: potenzia l'arma.
Tutti i numeri stanno in un solo file di configurazione.

## Vincoli
Niente crediti. Solo materiale CC0, CC BY o MIT, con gli autori citati nel gioco e in `CREDITI.md`. Nessun marchio vero. Il reel e gli
altri file mandati da Denis non entrano nel repository. Pubblicazione come pagina privata di Claude: file `.webp`, `.json`, `.mp3`, `.js`.

## Come si verifica
Prove automatiche per le regole; un robot che gioca più ondate da solo; foto confrontate col reel per braccia e arma; critici che
guardano ogni ambiente e ogni zombie da vicino; prova su schermi da telefono; nessun errore e nessun blocco di sicurezza della pagina.

## Dopo la prima versione: renderlo più divertente (proposta del 1/1/2027, superata lo stesso giorno: vedi «Codice rosso»)
Denis: «come possiamo migliorarlo? per renderlo più intrattenente».

**Misure** (giocatore automatico, `prove/ritmo.mjs`; profilo «normale», 32 partite): 6,4 minuti, ondata 6 o 7, 8-10 mila punti contro
circa 20 mila di prezzi senza contare le porte; nessuno entro 10 m per più di un quarto del tempo, fino a 20-29 s di fila; mai entrato in
ambulatorio, radiologia, degenza e operatoria (21 partite controllate). Nel codice: gli undici aspetti degli zombie non cambiano il
comportamento, il numero con la pistola è solo da vedere, l'orologio compare solo nel referto finale, non si può vincere.

**Proposta: la notte a ore.** Un'ondata è un'ora, dalle 22 alle 6, con l'ora sempre visibile; ogni ora porta una cosa nuova e alle 6 si vince.
22 pazienti lenti · 23 guardie col giubbotto (conta la testa) · 24 va via la luce finché non si accende il generatore · 1 l'infermiera che
urla e fa correre gli altri · 2 il chirurgo che si muove solo quando non lo guardi · 3 il giro del primario (lento, non si uccide, si scappa) ·
4 tutti insieme · 5 il primario torna e si può abbattere · 6 alba, arrivano i soccorsi. Prezzi più bassi e pause più corte, così in una notte
si gira tutto l'ospedale. La luce lo permette già: due strati, emergenza e neon, regolabili (`CONTRATTO.md`); per l'alba ne serve un terzo.

**Dopo, nell'ordine:** premi lasciati dagli zombie; il numero con la pistola che, finito con uno zombie vicino, dà punti doppi; tre sfide a
notte che sbloccano guanti, pistole e numeri nuovi. **Non adesso:** un'altra mappa o altre modalità.

**Da sistemare se si fa:** il fucile si chiama già «Primario»: cambiargli nome.

## «Codice rosso»: partite in singolo, duo, trio e squadra (proposta e approvata l'1/1/2027: «vai bro, costruisci codice rosso»)
Risposta di Denis alla notte a ore: «ci serve qualcosa che funzioni davvero bro», «tipo una partita in singolo duo trio e squadre», «qualcosa
che non sia troppo lenta ma avvolgente e sempre più difficile».

**In una frase:** un paziente vivo è bloccato in un reparto; correte a prenderlo, spingete la barella fino all'ambulanza con l'orda addosso,
ripartite per il prossimo, ogni volta più lontano e più duro. Formula già provata: il carico da scortare (Overwatch, Team Fortress) più
l'orda in squadra (Left 4 Dead, World War Z).

- **Giro** (2 minuti circa): chiamata, corsa al reparto, barella (va avanti solo con qualcuno vicino, più veloce in due), carico, scelta di
  un potenziamento su tre, chiamata dopo. Mai pause: gli zombie nascono di continuo e il cuore del paziente scende.
- **Squadra:** da 1 a 4. Posti vuoti ai colleghi guidati dal computer (il cervello c'è già: `prove/logica_robot.mjs`). Chi cade striscia e
  spara con la pistola: 30 secondi per rialzarlo. Da tre in su, a volte due pazienti insieme.
- **Sempre più difficile:** a ogni paziente più zombie e più veloci, e uno nuovo: guardia col giubbotto, infermiera che urla e fa correre gli
  altri, chirurgo che si muove solo quando non lo guardi, primario. Poi combinati, al buio, con le strade bloccate.
- **Fine:** cadete tutti o perdete due pazienti. Record: pazienti salvati, uno per singolo, duo, trio, squadra.

**Modi considerati.** (1) Barella e orda, scelto: chiaro in una frase, sempre in movimento, fa vedere tutto l'ospedale. (2) Ondate senza fine
con potenziamenti: più facile, ma si sta sempre nella stessa sala. (3) Squadre che si sparano: col ritardo del collegamento i colpi non
sarebbero precisi; la sfida tra squadre si fa sulla classifica.

**Collegamento.** Capacità `room` degli artifact (`describe_capabilities`): stanze con un nome, stato di ognuno fino a 4 KiB e circa 30 volte al
secondo, niente server esterni. Uno ospita la partita, gli altri mandano posizione e colpi. Misurato: 24 zombie e un giocatore stanno in
356 byte, e far girare le regole costa 8 ms per ogni secondo di gioco. Entrano solo persone con un account Claude invitate da lui; non chi ha
il link pubblico. Dal cloud si può solo simulare: la prova vera è telefono più PC col suo account, poi un amico.

**Ordine:** prima la modalità nuova in singolo e coi colleghi guidati dal computer, poi gli amici in rete, poi classifica e sfide.

### Scelte fatte costruendo (mie, da correggere se dice altro)

- Ordine: singolo e squadra col computer, poi amici in rete, poi classifica. Piano: `docs/superpowers/plans/2027-01-01-codice-rosso.md`.
- La barella corre su una rotaia calcolata: chi la tiene spinge con «avanti» dovunque guardi, con la pistola nella destra e la sinistra sulla sbarra. In due va più forte. Si prende anche da davanti, così una porta stretta non blocca nessuno.
- L'ambulanza carica il paziente, chiude i portelloni, parte e ne torna una: ogni paziente ha il suo viaggio.
- Un paziente a cui si ferma il cuore si rialza e diventa uno di loro.
- Niente soldi in questa modalità: le armi alle pareti si staccano gratis, le munizioni si riempiono a ogni consegna, i miglioramenti sono le carte.
- Da soli si ha una siringa di adrenalina per rialzarsi; in squadra ti rialza un compagno entro 30 secondi; chi muore torna con l'ambulanza del paziente dopo.
- Il fucile si chiamava «Primario», come il capo degli zombie: in gioco diventa «Bisturi».
