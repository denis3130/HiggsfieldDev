# NOVITÀ DEL 24/12, ORE 21:20 — VINCE SU TUTTO QUELLO CHE SEGUE
l'utente ha visto il cavaliere e ha scritto: «perché ha delle candele sulla spalla?» e poi «togli le candele dalla spalla». Quindi:
1. **Niente candele addosso al cavaliere.** Spariscono portacero, corona, ventola, tre ceri, moncherini, cera colata, impronta nella cera, e tutto quello che ne parlava: gocce di cera e buchi bruciati sul mantello, gocce sulla corazza, macchie azzurro-brune del calore su elmo, corazza e spalla sinistra, palmo bruciato e polpastrelli incerati, cera sul piattello della spada, cordino coi mozziconi, spegnitoio. Il ricamo sulla schiena resta una finestra gotica a lancetta, ma SENZA cero dentro (solo il traforo della finestra, in filo dorato consumato).
2. **Spalla sinistra** = uno spallaccio vero, grande, più grande del destro, col guardacollo: la figura resta asimmetrica e si riconosce da dietro. Ossa e tre lame restano quelle (`LeftSpallaccio`, `LeftLama1/2/3`). I nodi `Cero1..3` e l'attributo `.luce` non esistono più.
3. **Le tre cariche** (cura o lama accesa) sono tre FIALE di vetro in una fondina di cuoio sul cinturone, davanti a sinistra: ossa `Fiala1..3` (padre `Hips`) e `FialaMano` (padre `LeftHand`). Parte nuova: `parti/fiale.py`, prefisso `fia_`. Cura = beve una fiala. Accensione = rompe una fiala sulla lama e ci passa sopra la mano: il fuoco segue la mano fino alla punta.
4. Lo stoppino nello sguscio della lama resta (è quello che prende fuoco). Tutto il resto del contratto vale ancora.

# L'Ultimo Cero — contratto degli animatori

Protagonista di un gioco d'azione stile Bloodborne / Dark Souls 3 (atmosfera e peso, mai copie). l'utente ha bocciato l'ultimo personaggio con «fa un pò cagare»: qui il **movimento** deve sembrare di un gioco vero. In gioco lo si vede quasi sempre da dietro, da 4 metri, sul telefono.
Lui è un cavaliere adulto con corazza, spada bastarda (lama 90 cm) nella destra e tre ceri accesi sulla spalla SINISTRA, che porta «come un vassoio»: è la parte più ferma del corpo.

## Dove
Cartella `../cav` (la shell torna sempre alla cartella del progetto: usa `cd` nello stesso comando). Python: `../umano/v/bin/python anim/x.py` lanciato da `cav`. Ogni comando oltre i 5 s: `banco/turno.sh ../umano/v/bin/python anim/x.py` (4 processori per tutti; ogni script sotto il minuto: dividi le mosse con un argomento). Se l'import si lamenta di un `ossa_extra*.json` a metà, riprova dopo qualche secondo (un collega lo sta scrivendo).
Scrivi SOLO `anim/mosse_<gruppo>.py` (+ `anim/<gruppo>_*.py` di prova) e immagini `prove/ani_<gruppo>_*.png`. Non toccare `mosse.py`, `chiavi.py`, `modello/`, `gioco/`, i file degli altri, né il repository. Se un modulo comune ha un difetto: aggiralo nel tuo file (sottoclasse, funzione tua) e segnalalo.
`modello/PARERI.md`, capitolo «# Animatore» (dalla riga 497): tutte le pose in numeri per ogni mossa, tempi, costi, tolleranze. Partono da lì. Se un numero dà una posa brutta, cambialo: conta l'immagine.

## Strumenti
- `chiavi.py` → `Chiavi(durata)`: mosse da pose chiave. Leggi `leggera1()` e `guardia()` in fondo al file e gli esempi in `anim/prova_tre.py` (pesante a due mani, accensione, cura). Canali: `B` bacino (imb, incl, piega, giù cm), `P` petto (imb, incl, piega), `testa`, `sguardo`, `M` centro del pugno destro e `L` direzione elsa→punta (assi del PETTO), `filo`, `S` mano sinistra, `mani2` (peso della presa a due mani), `manoD/D/palmoD/ditaD` (la destra lascia la spada), `passa` (la lama passa per lo stoppino), `radice` (x, z dello spostamento), `polo` {'D':(x,y,z)} direzione del gomito, `piede(lato, (t0,t1,x,z,angolo[,tallone]),…)`. Assi: x DESTRA, y su, z AVANTI; imb + gira a destra, incl + in avanti, piega + verso destra. `costruisci()` risolve gomito, polso, clavicole, piedi. `costruisci(base)` tiene corpo e gambe di una mossa registrata e rifà solo le braccia.
- `mosse.py` → `Mossa.da('cmu:79_01', a, b)` / `'stile:Neutral_FW'` / `'ual:Roll'`: riprese vere già portate sul nostro scheletro (elenco: `../hf/cmu/skel`, `../hf/stile/skel`, `anim/elenca.py`; indici utili più sotto). Poi `tempi, taglia, attacca, posa, verso, dita, liscia, specchia, braccio, gamba, impugna, due_mani, piedi, sul_posto, cicla, cresci`. `raccorda(M, posa)` porta inizio e fine sulla guardia; `catena((L1,.50),(L2,.46),(L3,None))` mostra le mosse una dentro l'altra come in gioco.
- Guardare: `foglio(M, 'prove/ani_x.png', n=12, viste=(180, 90, 35), w=170, h=230, t=[…])`. Con l'armatura (quando i pezzi ci sono): `from parti_io import altri; foglio(…, pezzi=altri('_nessuno'), spada=False)` (più lento: pochi fotogrammi). Vista di gioco: `viste=((180, 12),)`.
- Misurare: `difetti(M)` (piedi, polsi, lama nel corpo, scatti), `profilo(M)` (velocità della punta: UN picco, dentro `strike`), `passi(M)`, `velocita_ciclo(M)`.
- Consegnare: `salva('<gruppo>', {nome: Mossa})` (solo il tuo gruppo; una mossa già salvata da un altro si rilegge con `leggi(gruppo, nome)`).

## Dati per il gioco, in `M.ev`
`strike:[da,a]` lama che ferisce; `cancel` da quando si può fare altro; `catena` da quando parte il colpo successivo della combo; `dist` spostamento totale in metri (= ultimo valore di `avanza`); `avanza` curva dello spostamento a 30 al secondo (la mette da sola `Chiavi`; per le riprese vere calcolala da `sul_posto(medio=False)`); `lato` idem di lato (+ = destra); `vel` per i cicli (m/s, da `velocita_ciclo`); `inv:[da,a]` invulnerabilità; `finestra` parata; `effetto` istante che conta (cura, accensione); `carica` dove ci si ferma tenendo premuto; `passi` si calcola da solo. Le clip sono SUL POSTO.
Tutte le mosse del protagonista partono e finiscono nella stessa guardia: `guardia().istante(0)` (tranne Idle/Rest/Dead e i cicli). Cicli: primo e ultimo fotogramma uguali; Walk, WalkBack, StrafeL, StrafeR, Run, Sprint con la stessa fase (piede SINISTRO che tocca a t=0) così il gioco li può mescolare.

## Regole (dal parere dell'animatore, obbligatorie)
1. Un solo picco di velocità della punta, al contatto; il piede tocca terra 0,03-0,04 s prima della lama; oltrepasso 8-12% per 0,07 s; tenute 0,06-0,10 s con deriva di 2-3 gradi, mai a zero.
2. Il colpo nasce dal bacino: bacino, petto, spalla, mano, punta, in quest'ordine. Bacino giù di 3-5 cm prima di ogni spinta.
3. Spalla sinistra ferma: mai il braccio sinistro sopra i 100 gradi, mai la lama dentro i ceri (stoppini a riposo, glTF: (.325,1.642,−.018) (.262,1.693,−.050) (.196,1.742,−.070)) tranne che nell'accensione.
4. Caricato mai sopra la testa: dalla spalla DESTRA. Capriola sulla spalla destra, morte sul fianco destro. Non si specchiano le mosse con la spada.
5. Da dietro, a 4 metri, ogni mossa deve dire subito da che parte arriva il colpo. Niente affondi di punta come colpo principale (spariscono dietro il corpo).
6. Mani: la destra stringe sempre l'impugnatura (lama perpendicolare al pugno, polso sotto i 60°, al colpo massimo 75°); la sinistra libera è rilassata e segue in ritardo, mai rigida.
7. Vietato l'effetto manichino: tutto che parte e si ferma insieme, curve simmetriche, bacino sempre alla stessa altezza, braccia che si muovono da sole col corpo fermo.
8. Piedi: d'appoggio fermi (meno di 1 cm), mai sotto terra, ginocchia nella direzione della punta.

## Riprese utili
CMU: 02_07 02_08 02_09 fendenti di spada, 79_01 80_71 spaccalegna, 124_07 battuta, 127_24 128_11 tuffo e capriola, 90_33 90_34 capriole, 140_04 140_08 140_09 111_06 139_16 rialzarsi, 144_17 144_18 affondi, 144_07 144_26 parate, 74_03 144_05 calci, 22_12 23_12 105_59 urti, 90_16 90_18 cadute, 77_09 134_01 139_09 abbassarsi, 79_38 80_40 13_09 14_37 bere, 62_08 martello, 64_01 mazza.
100STYLE (`stile:<Nome>_<FW|BW|SW|ID|FR|BR|SR>`: cammino avanti, indietro, di lato, fermo, corse): Neutral, Proud, Heavyset, BentKnees, ShieldedLeft, Swat; per il nemico Zombie, DragLeftLeg, DragRightLeg, Drunk, LimpRight, LimpLeft, Old, Depressed.
UAL: Idle_Loop Sword_Idle Walk_Loop Jog_Fwd_Loop Sprint_Loop Roll Sword_Attack Hit_Chest Hit_Head Death01 Crouch_Idle_Loop Jump_* Interact PickUp_Table Punch_* Push_Loop.
Una ripresa vera ha già il peso giusto: quando c'è, usala per corpo e gambe (`costruisci(base)`, `verso`) e metti le chiavi solo dove serve; quando non c'è, chiavi da zero.


## CORREZIONE GAMBE (19:47 UTC)
`Mossa._due_ossa` girava coscia e stinco di 180 gradi sul proprio asse (ginocchiere dietro). Corretto in `anim/mosse.py`: le posizioni dei piedi non cambiano. Chi aveva già salvato rilanci il proprio `mosse_<gruppo>.py`; chi aveva messo una correzione sua la tolga.
