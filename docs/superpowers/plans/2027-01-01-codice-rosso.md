# «Codice rosso» — piano di costruzione

> **Per chi lavora:** si esegue in questa sessione, un pezzo alla volta (superpowers:executing-plans). Niente gruppi di agenti: il consumo importa.

**Scopo:** partite veloci da soli o in squadra (duo, trio, quattro): correre dal paziente, spingere la barella fino all'ambulanza con gli zombie addosso, ripartire subito, sempre più difficile.

**Come:** le regole restano separate dalla grafica e girano in Node. La partita passa da un giocatore solo a una squadra di `Persona`; la missione `CodiceRosso` prende il posto di `Ondate` con la stessa interfaccia, così la modalità «A ondate» resta identica. La barella corre su una rotaia calcolata sulla griglia dei passi e si muove solo se qualcuno la tiene.

**Strumenti:** three.js già nel progetto, moduli JS senza build, Python per modelli e movimenti, prove in Node e nel browser.

**Progetto:** `docs/superpowers/specs/2026-12-31-turno-di-notte-design.md`, parte «Codice rosso».

## Regole per tutti i pezzi

- Le 58 prove delle regole di oggi restano verdi: la modalità a ondate non cambia.
- Scaricato ≤ 90 MB su PC (oggi 85,8), ≤ 40 MB per cominciare sul telefono; ≤ 250 chiamate di disegno; sul telefono al massimo 12 zombie.
- Tutti i numeri in `config.rosso`. Comandi: tastiera e mouse, e tocco; si legge a 360 px.
- Niente crediti, niente voci finte: radio = fruscio più scritta. Suoni registrati veri con autore in `CREDITI.md`.
- Mani, pose e oggetti stretti guardati ingranditi prima di consegnare.
- Mentre spingi: `avanti` = verso l'ambulanza dovunque guardi; lo sguardo è libero.

## Da non dimenticare (dove si rompe di solito)

1. Chi tiene la barella cade, muore o cambia idea: la barella deve restare libera, mai agganciata a un fantasma.
2. Barella ferma in una porta da 1,3 m e tu dalla parte dell'ambulanza: si deve poter tirare anche da davanti.
3. Il paziente muore nell'istante in cui arriva, o mentre cadono tutti: un esito solo, contato una volta.
4. Un collega nel vano di una porta non deve tappare la strada a chi gioca: cede sempre il passo.
5. Scheda in secondo piano o pausa: il cuore del paziente non deve scendere.

## Pezzi

### 1. Squadra nelle regole
**File:** nuovo `src/logica/persona.js`; `partita.js`, `giocatore.js`, `armi.js`, `zombie.js`, `campo.js`, `spazio.js`; prove `prove/rosso_regole.mjs`.
**Dà:** `new Persona(partita, { id, tipo: 'umano'|'collega', nome, corpo, inizio })` con `comandi, premuti, tenuti, giocatore, armi, stato: 'vivo'|'a_terra'|'morto', effetto(nome), occhi(), ferisci(danno, da)`; `partita.squadra`, `partita.io` (le vecchie `partita.giocatore/armi/comandi` sono le sue); eventi delle persone con `chi`; `Campo.inizia(fonti)`; `spazio.mobili` (solidi che si muovono); `branco.preda(z)`.
**Prove:** due persone e gli zombie vanno dal più vicino · chi è a terra striscia a 0,6 m/s, spara solo con la pistola, dopo 30 s muore · un compagno la rialza tenendo premuto 2,5 s con metà vita · in due non si attraversano · le 58 vecchie prove.

### 2. Barella, missione, difficoltà
**File:** nuovi `rotaia.js`, `barella.js`, `rosso.js`, `doti.js`, `speciali.js`; `config.js`; `dati/pianta.mjs` (posti dei pazienti, piazzale).
**Dà:** `partita.missione` `{ fase: 'corri'|'spingi'|'carica'|'respiro'|'fine', numero, salvati, persi, paziente: { corpo, nome, eta, stanza, vita }, barella: { x, z, giro, s, lungo, v, dietro, davanti }, ambulanza: { fase, u }, carte }`; `new Partita({ …, modo: 'rosso', squadra: 1..4 })`.
**Numeri:** barella 1,7 m/s (in due ×1,35), 2 s per sbloccarla; colpo di zombie −6% al paziente; due persi = fine; una carta su tre dopo ogni salvataggio, 14 s per scegliere.
**Prove:** rotaia libera dai mobili per ogni reparto (scatola 0,72 × 1,98 m, al massimo 3 cm di sfioro) · la barella si muove solo se tenuta · da davanti e da dietro · chi cade la molla · salvato una volta sola · due persi = fine · chi muore torna col paziente dopo · speciali: giubbotto, urlo, chirurgo fermo se guardato, primario che blocca.

### 3. Colleghi guidati dal computer
**File:** nuovo `src/logica/collega.js`; `prove/rosso_ritmo.mjs`.
**Dà:** `new Collega(persona, profilo)` con `pensa(dt)` che scrive i comandi della persona.
**Prove:** rialza chi cade, spinge se nessuno spinge, non tappa le porte; partite intere col giocatore automatico: da soli 5-9 minuti per un giocatore normale, in quattro più pazienti che da soli, mai più di 6 s senza niente da fare.

### 4. Persone vive, barella e ambulanza in scena
**File:** `strumenti/zombie_corpi` (ricette «vive»), `strumenti/zombie_moto` (clip armate e spinta), nuovi `src/persone/`, `src/mondo/barella.js`, `src/mondo/ambulanza.js`; `src/arma/vista.js` (sinistra sulla sbarra).
**Prove:** foto ingrandite di mani, facce, paziente sotto la coperta, portelloni; confronto con foto vere.

### 5. Menu e schermo di gioco
**File:** `index.html`, `src/ui/`, nuovo `src/ui/rosso.js`, `src/principale.js`.
**Dà:** scelta Da solo / Duo / Trio / Squadra e «A ondate»; missione con distanza, tracciato del cuore, segnale sul posto, carte, compagni, rapporto finale. Foto a 740×360 e 360×740.

### 6. Suoni veri
Barella, monitor, lamenti, urlo, portelloni, motore, radio (CC0/CC BY), misurati contro gli altri.

### 7. Prove, pacchetto, consegna
Partita vera sul pacchetto (telefono e PC), peso, `LEGGIMI.md`, `CREDITI.md`, `CLAUDE.md`, mappa graphify, artifact aggiornato, clip breve.

### 8. Amici in rete · 9. Classifica
Dopo la consegna del pezzo 7: canale `room` (chi invita fa girare le regole, gli altri ne vedono una copia), poi `db`.
