# Turno di notte

Sparatutto in prima persona nel browser (computer e telefono), in un ospedale di notte pieno di zombie. Due modalità: **Codice rosso** (salvare pazienti, da soli o in squadra fino a quattro, coi colleghi del computer o con gli amici in rete) e **Notte a ondate** (resistere da soli).

## Come si gioca

- **Computer:** WASD per camminare, mouse per guardare, clic per sparare, clic destro per mirare, R ricarica, F usa (porte, armi, macchine, assi), V coltello, C accucciato, Maiusc corre, Spazio salta, **I ispeziona** (la pistola gira sul dito come nel reel), 1-2 o rotella cambiano arma, Esc pausa.
- **Telefono:** levetta a sinistra per muoversi, dito a destra per guardare, tasti per sparare, mirare, ricaricare e usare.
- **Codice rosso:** arriva una chiamata, si segue la linea a terra fino al paziente, uno spinge la barella (F / tasto mano) e gli altri coprono, fino all'ambulanza. Il cuore del paziente cala. Dopo ogni salvataggio si sceglie una carta su tre. Chi cade si siede, spara e ha 30 secondi per farsi rialzare. Si perde con due pazienti persi o con tutti a terra. Gli zombie crescono a ogni chiamata e arrivano tipi nuovi (guardia col giubbotto, infermiera che urla, chirurgo che si muove quando non lo guardi, primario). I posti vuoti li prendono colleghi guidati dal computer.
- **Con gli amici:** menu «Con gli amici». Uno crea la squadra, gli altri aprono la stessa pagina, la vedono ed entrano, anche a turno iniziato: prendono il posto di un collega del computer, che torna quando escono. In squadra la pausa non ferma il turno. Se chi ospita chiude la pagina, il turno finisce per tutti. Per invitare qualcuno si usa Condividi della pagina; ognuno entra col suo account.
- **Classifica:** il turno migliore di ognuno da solo e di ogni squadra (pazienti salvati, a pari merito gli abbattuti).
- **Notte a ondate:** colpi e uccisioni danno punti; coi punti si aprono porte, si comprano armi e flebo (potenziamenti). Il generatore nel locale tecnico riaccende la corrente e tutto il reparto cambia luce.

## Com'è fatto

| Cartella | Cosa c'è |
|---|---|
| `index.html`, `src/principale.js` | pagina e regia del gioco |
| `src/logica/` | regole pure, senza grafica: ondate, punti, porte, armi, percorsi. Tutti i valori di bilanciamento in `config.js` |
| `src/render/` | motore, materiali, luce calcolata, riflessi, resa finale |
| `src/arma/`, `src/zombie/`, `src/effetti/`, `src/audio/`, `src/ui/`, `src/mondo/` | mani e armi, orda, sangue e fumo, suoni, schermate, ospedale |
| `src/vivi/` | Codice rosso in scena: colleghi e pazienti vivi, barella, ambulanza, linea a terra (`soccorso.js` li tiene insieme) |
| `src/rete/` | partita in rete: `stanza.js` trovarsi e prendere posto, `ospite.js` chi ospita, `specchio.js` la copia di chi entra, `foto.js` i messaggi, `classifica.js` |
| `dati/` | mappa, arredi, pose, rotaie della barella, crediti |
| `assets/` | modelli (formato «tdn1», `CONTRATTO.md`), texture, suoni, movimenti, luce |
| `strumenti/` | tutto quello che costruisce modelli, ospedale, luce e pacchetto |
| `lab/` | pagine di prova dei singoli pezzi (non si pubblicano) |
| `prove/` | prove automatiche delle regole, fotografo e registratore di clip |

## Lavorarci

- Provarlo: `node prove/server.mjs` e aprire la pagina; con `?prova=1` il gioco non parte da solo e si comanda da fuori (`window.gioco`).
- Prove delle regole: `node prove/logica_regole.mjs`, `logica_spazio.mjs`, `logica_partite.mjs`, `rosso_regole.mjs`.
- Codice rosso nelle regole (`src/logica/`): `rosso.js` la missione, `barella.js` e `rotaia.js` la barella su percorsi pronti (`dati/rotaie.json`, li fa `strumenti/genera_rotaie.mjs`), `persona.js` chiunque sia vivo, `collega.js` chi è guidato dal computer, `doti.js` le carte, `azioni.js` cosa si può fare col tasto F, `config_rosso.js` tutti i numeri. Quanto è dura: `node prove/rosso_ritmo.mjs 3 normale 4` (squadra, bravura, partite) fa giocare il computer e conta i salvati.
- In rete (`src/rete/`): le regole girano da una parte sola, da chi ospita. Chi ospita manda 15 fotografie al secondo della partita (sotto 1 KB); chi entra ha uno `Specchio` (una `Partita` che copia) e manda 18 volte al secondo dove sta, dove guarda e che colpi ha messo a segno. Tutto passa dalla `presence` del canale `room` degli artifact (limite 4 KB a messaggio): la saletta comune dice chi c'è e quali squadre sono aperte, ogni squadra ha la sua stanza `sq-<sigla>`. Chi sta zitto 4 secondi lo guida il computer, dopo 40 perde il posto.
- La classifica sta nell'archivio `db` dell'artifact (raccolta `turni`). Gli invitati da fuori non ci possono scrivere: mostrano il risultato nella saletta e lo scrive la prima pagina che ne ha il permesso (quella di chi ha fatto il gioco), anche giorni dopo.
- Prove della rete: `node --test prove/rete_regole.mjs`, `rete_stanza.mjs`, `classifica.mjs` (canale e archivio finti, con ritardi e messaggi persi). Nella pagina, con amici finti: `prove/lab_amici.js`. Due pagine vere insieme, in tempo reale: `node prove/due_pagine.mjs /opt/lab/pubblica 25 /opt/lab/foto/due`.
- L'artifact deve dichiarare `room`, `user` e `db` (strumento `declare_capabilities`, sempre prima di caricare il codice che li usa). Ogni aggiornamento ricarica la pagina a tutti e svuota le stanze: non si aggiorna mentre qualcuno gioca.
- Stati degli zombie: ogni stato nuovo nelle regole va aggiunto anche al corpo (`src/zombie/orda.js`: tabella `SGUARDO` e `switch` di `vive`). All'urlo dell'infermiera mancava: la posa diventava NaN e lei spariva, intoccabile, dalla terza chiamata in poi. Lo controlla `node prove/corpi.mjs 5,6,8 230` (circa un minuto e mezzo), da rifare dopo ogni cambio agli zombie.
- I colleghi mirano al corpo vero (`bersagli.centro(zombie, 'testa' | 'busto')`), non al punto delle regole: il busto può stare anche 60 cm più in là. La durezza quindi si misura nella pagina, non solo in Node. Misure del 2/1/2027, giocatore medio: da solo 4-5 salvati in 4 minuti, in tre o quattro 7 in 5 minuti e mezzo.
- Coraggio dei colleghi (`CORAGGIO` in `src/logica/collega.js`): prima nessuno spingeva se aveva due zombie vicini, e in quattro la barella restava ferma anche 13 secondi col paziente che moriva. Ora chi è coperto dai compagni ne sopporta di più, e sotto il 35% di cuore o negli ultimi cinque metri si spinge e basta. Misurato su 14 partite per squadra (prima → adesso): barella ferma 20% → 15% del tempo, soste oltre sei secondi quasi dimezzate, pazienti salvati uguali o poco più (in due 6,2 → 6,1, in tre 6,0 → 6,7, in quattro 6,9 → 7,4).
- Un solo NaN in una luce resta per sempre e l'immagine diventa nera fino a fine partita: è successo passando sopra uno zombie con la torcia accesa (distanza negativa elevata a potenza). Prima di una potenza o di una radice: `Math.max(0, …)`. Lo controlla `prove/corpi.mjs`, insieme alla mano di chi spinge: la barella aveva un valore `quota` (strada fatta) con lo stesso nome dell'altezza del pavimento, e la mano saliva in aria verso l'ambulanza. Con squadra 1 chi gioca spinge sempre: `node prove/corpi.mjs 5 45 1`.
- Le voci dell'orda (`src/audio/voci.js`): lamenti, respiri e passi vicini, al massimo pochi insieme, dal punto in cui sta ogni zombie, così si sente chi arriva alle spalle. Chi muore tace subito.
- Per sapere che partita è: `partita.modo === 'rosso'`, mai `partita.missione` (esiste sempre).
- Arredi: posizioni in `strumenti/arreda.py` (deve dire «nessun problema»).
- Ospedale: `strumenti/guscio/costruisci.py <scena.blend>`, poi la luce con `strumenti/luce/tutto.sh <scena.blend> <lavoro> <uscita>` (circa 20 minuti con 4 processori liberi) e l'uscita va in `assets/mondo/`. Se cambia un modello o una texture di un arredo la luce va rifatta, altrimenti i colori non combaciano.
- Pubblicarlo: `node strumenti/crediti.mjs`, poi `node strumenti/impacchetta.mjs <cartella>` (circa due minuti): prende solo i file usati e mette immagini, modelli e dati in pochi pacchi (`pacchi/*.json`, li legge `src/render/pacchi.js`), uno per area, con le versioni `tel_` (immagini leggere) e `pc_` (piene). I pacchi di Codice rosso (`rosso`, `@rosso`, `@v_<persona>`) non si aspettano: si scaricano mentre si è già nel menu. Lo strumento avvisa se manca un file importato (era successo con `src/vivi`: la pagina restava ferma sul caricamento senza dire niente). Escono circa 130 file invece di 1000 e `pubblica_gruppi.json` con l'elenco da caricare (al massimo 60 MB per volta).
- Provare il pacchetto come lo apre chi gioca: `prove/server.mjs` usa le stesse regole severe della pagina pubblicata.
- È un artifact privato su claude.ai: slug `0a64e6ec-0bc4-42ea-b120-604d0bb67d65`. Per aggiornarlo si caricano solo i file cambiati (e i pacchi toccati, con `pacchi/indice.json`).
- Memoria del telefono: le texture stanno a circa 415 MB (prima erano 815, troppe per un iPhone). Le misure sono la voce `telefono` di `src/render/lati.js`; sul telefono si caricano 8 persone a caso su 11 e al massimo 12 zombie vivi.
- Se il telefono chiude la pagina o ferma la grafica per troppo peso, la volta dopo il gioco riparte da solo più leggero (`PESO` in `src/principale.js`: livello 1 = immagini a metà, 6 persone, 10 zombie, qualità bassa; livello 2 = 4 persone, 8 zombie). Il livello resta scritto nel telefono (`turno-di-notte-peso`); per provarlo: `index.html?prova=1&tocco=1&peso=1`.
- Suoni: ogni suono di `assets/suoni/indice.json` deve essere chiesto da qualcuno. I nomi `['suono', …]` nelle animazioni passano dalla tabella in `src/principale.js` (`uscita`): un nome che lì manca resta muto senza dare errore (era successo al giro della pistola sul dito). I piccoli rumori d'ambiente stanno in `src/audio/atmosfera.js`: i neon crepitano quando sfarfallano davvero, gocce, monitor, lamenti da fuori, fiato corto.
- Prese delle mani: si descrivono in `strumenti/mani/prese.py` e si calcolano con `presa.py <nome>` (serve scipy), che le scrive in `dati/pose.json`. Il pollice ha un segno suo nello scheletro (l'unghia sta a -Z): in cinque prese era finito con l'unghia contro l'arma, e in quella a due mani della pistola nascosto dentro l'altra mano. Ora lo strumento avvisa da solo; comunque ogni presa si guarda ingrandita da tre lati (`lab/braccia.html`) e poi nel gioco, durante la ricarica.
- Varchi: il giocatore è largo 60 cm. Dopo aver spostato un mobile, un varco di quella misura esatta lo blocca (è successo nell'atrio): lo controlla la prova «varchi» di `prove/logica_partite.mjs`, che fa giocare il robot e misura quanto resta piantato.
- Clip di gioco vera col suono vero: `node prove/clip.mjs uscita.mp4` (prima il numero con la pistola, poi la lotta; una ventina di minuti senza scheda video, quindi in sottofondo). Seme, durate e larghezza si cambiano: sono spiegati in cima al file.
- Partita vera sul pacchetto pronto: `node prove/vero.mjs /opt/lab/pubblica tel 740 360` (o `pc 640 360`; in fondo `rosso` o `ondate`): regole severe della pagina, tocchi o mouse veri, peso scaricato, errori e tre foto. Da rifare dopo ogni pacchetto, prima di aggiornare la pagina.
- Quanto è varia una partita: `node prove/ritmo.mjs normale 1 4` dà durata, tempi morti, stanze e novità viste dal giocatore automatico. Da rifare prima e dopo ogni cambio alle regole.

Regole tecniche comuni in `CONTRATTO.md`, autori e licenze in `CREDITI.md`.
