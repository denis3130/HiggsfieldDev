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
