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

## Dopo la prima versione: renderlo più divertente (proposta del 1/1/2027, in attesa dell'ok)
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
