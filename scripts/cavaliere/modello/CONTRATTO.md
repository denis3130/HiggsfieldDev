# NOVITÀ DEL 24/12, ORE 21:20 — VINCE SU TUTTO QUELLO CHE SEGUE
l'utente ha visto il cavaliere e ha scritto: «perché ha delle candele sulla spalla?» e poi «togli le candele dalla spalla». Quindi:
1. **Niente candele addosso al cavaliere.** Spariscono portacero, corona, ventola, tre ceri, moncherini, cera colata, impronta nella cera, e tutto quello che ne parlava: gocce di cera e buchi bruciati sul mantello, gocce sulla corazza, macchie azzurro-brune del calore su elmo, corazza e spalla sinistra, palmo bruciato e polpastrelli incerati, cera sul piattello della spada, cordino coi mozziconi, spegnitoio. Il ricamo sulla schiena resta una finestra gotica a lancetta, ma SENZA cero dentro (solo il traforo della finestra, in filo dorato consumato).
2. **Spalla sinistra** = uno spallaccio vero, grande, più grande del destro, col guardacollo: la figura resta asimmetrica e si riconosce da dietro. Ossa e tre lame restano quelle (`LeftSpallaccio`, `LeftLama1/2/3`). I nodi `Cero1..3` e l'attributo `.luce` non esistono più.
3. **Le tre cariche** (cura o lama accesa) sono tre FIALE di vetro in una fondina di cuoio sul cinturone, davanti a sinistra: ossa `Fiala1..3` (padre `Hips`) e `FialaMano` (padre `LeftHand`). Parte nuova: `parti/fiale.py`, prefisso `fia_`. Cura = beve una fiala. Accensione = rompe una fiala sulla lama e ci passa sopra la mano: il fuoco segue la mano fino alla punta.
4. Lo stoppino nello sguscio della lama resta (è quello che prende fuoco). Tutto il resto del contratto vale ancora.
5. **La svasatura della manopola ha un osso suo** (25/12): `LeftPolsino`, `RightPolsino`, figli dell'avambraccio col perno nel polso. Segue la mano in torsione, ma della piega prende solo i primi 16 gradi (`parti/polsi.py`): prima l'avambraccio usciva da una parete della manopola. Le mosse non si riesportano, le tracce le aggiunge `monta.py`.

# L'Ultimo Cero — contratto dei modellatori

Un cavaliere umano adulto per un gioco stile Bloodborne / Dark Souls Remastered / Dark Souls 3 (parole dell'utente: «voglio che assomigli tantissimo a»).
l'utente ha chiesto «un pg nuovo umanoide fatto da dio per intero ed giocabile». Il personaggio precedente l'ha bocciato («fa un pò cagare»).
**Cosa guardall'utente:** le mani (devono stringere davvero), il collo (snello e staccato dalla mascella), gli occhi (mai strabici), pose naturali, niente pezzi incollati, niente plastica, mai low poly.
Il livello da battere è un modello di un gioco vero: chi lo vede deve pensare «questo viene da un gioco d'azione serio».

## Chi è
Ordine dei portatori di luce. Erano dodici: lui ha spento gli altri undici. Porta sulla spalla SINISTRA tre ceri accesi: sono la sua vita di riserva e il suo fuoco. In gioco lo si guarda quasi sempre **da dietro**, da 4 metri.
La figura si legge così: elmo appuntito, spalla sinistra coi tre ceri, mantello vino corto e diviso, vita stretta, gambe di ferro chiare, spada.

## Decisioni prese (vincono su PARERI.md, dove trovi misure e costruzione di ogni pezzo)
1. **Tre ceri**, non cinque: grossi, posizioni e misure in `misure.CERI` (dal più basso, fuori, al più alto, verso il collo). In più quattro moncherini spenti affogati nella cera.
2. **Spalla sinistra** = portacero: piastra-vassoio raccogli-cera fissa sulla spalla (osso `LeftSpallaccio`, quasi ferma), bordo rialzato dietro e di lato, beccuccio da cui la cera cola verso la schiena, «ventola» lucida tra collo e fiamme. Niente calotta tonda col bordo, niente stemmi, niente simboli. Sotto, tre lame che seguono il braccio.
3. **Spalla destra** = spallaccio a lame compatto, sporge 4 cm.
4. **Visiera a forma di spegnitoio**: cono corto, orlo svasato, piccolo bottone in punta; due fessure vere per gli occhi con labbra sporgenti; 15 fori a goccia solo sul lato destro. Si alza (osso `Visiera`), l'interno si vede.
5. **Mantello asimmetrico**: borchia d'ottone sulla bretella destra, borchia piccola sulla scapola sinistra; passa SOTTO il cinturone (vita stretta) e sotto si divide in due code diseguali: sinistra corta (orlo a 62 cm da terra), destra lunga (36 cm). La scapola sinistra resta scoperta. Mai a campana, mai fino a terra, mai brandelli dappertutto.
6. **Ricamo sulla schiena**: finestra gotica a lancetta con dentro un cero. La fiamma è stata scucita: al suo posto restano i buchi dell'ago, qualche filo e la stoffa più scura dove non ha preso luce. Alto circa 30 cm, sul pannello sopra la cintura, si legge da 4 metri.
7. **Spada-candeliere**: piattello salvagoccia d'ottone sopra la guardia, pomo a forma di spegnitoio, sguscio con dentro uno stoppino di lino ritorto e incerato.
8. **Cintura**: quattro cose e basta: fodero a sinistra, borsa piccola davanti a destra, spegnitoio dietro a destra (undici tacche sul manico), cordino con undici mozziconi e un dodicesimo cappio vuoto dietro a sinistra; più una chiave sola accanto alla borsa.
9. **Motivo unico**: il bordo esposto delle lame ha al centro una punta a fiamma (alta 1,2 cm, larga circa 3). Sopra la cintura forme a fiamma, sotto forme a goccia. Nient'altro di decorativo.
10. **Usura con una storia**: lato sinistro segnato dal calore (azzurro-bruno sull'acciaio, fuliggine, bordi scuri) e dai colpi parati (graffi diagonali); ginocchiello DESTRO consumato e lucido (mille inchini alle lanterne); mano destra col cuoio lucido nel palmo; ruggine bruna solo sotto i bordi e attorno ai ribattini; fango fino a 8 cm da terra. Impronta di una mano piccola nella cera, sul fianco del portacero.
11. Viso: uomo di 40-45 anni, scavato, barba corta con qualche filo grigio, occhi grigio-azzurri, metà sinistra con vecchie scottature leggere. Cuffia di lino sotto l'elmo (niente capelli).
**Vietato:** croci e simboli religiosi veri, teschi, catene, pergamene, corna, rune, occhi che brillano, candele sulla testa, muscoli scolpiti nel metallo, spuntoni, ingranaggi. Niente che ricordi un personaggio famoso.

## Spazio, scala, cartelle
- Coordinate **Blender**: z su, guarda **−y**, la SUA sinistra è **+x**, metri. Si modella nella posa di riposo (braccia a ~48°, avambracci piegati). Lo scheletro (`scheletro.py`) è in glTF: usa `misure.G('LeftHand')` per i giunti già in coordinate Blender.
- Cartella di lavoro: `../cav/modello`. Python: `../../umano/v/bin/python` (lanciato da lì dentro). La shell torna sempre alla cartella del progetto: usa `cd` o percorsi assoluti in ogni comando.
- Tu scrivi SOLO `parti/<tuo nome>.py` (+ eventuali `parti/<tuo nome>_*.py`) e immagini in `../prove/<tuo nome>_*.png`. **Non toccare** i file comuni (`lamiera.py`, `vedi.py`, `integra.py`, `misure.py`, `scheletro.py`, `dipingi.py`, `tela.py`, `ferramenta.py`, `derivate.py`) né le parti degli altri né `../gioco`, `../anim`, `../banco`, né il repository in `/home/user/HiggsfieldDev`. Se un file comune ha un difetto: aggiralo nel tuo file e segnalalo alla fine.
- Il computer ha 4 processori per tutti: ogni comando che dura più di 5 s va lanciato con `../banco/turno.sh ../../umano/v/bin/python …`. Ogni script deve finire entro un minuto. Niente installazioni, niente rete.

## La parte
`parti/<nome>.py` ha una funzione `costruisci()` che ritorna la lista dei `Pezzo` (lato sinistro + `L.specchia(p)` per il destro quando sono uguali: ossa e nomi si girano da soli e la texture si condivide). In fondo un `if __name__ == '__main__':` che costruisce, salva con `parti_io.salva('<nome>', pezzi)` e fa le anteprime. **Salva presto** una prima versione completa e poi migliora: gli altri la usano per gli ingombri (`parti_io.altri('<nome>')` ti dà i pezzi di tutti gli altri, veri se ci sono, altrimenti la sagoma).
Se ti serve spostare il perno di un osso dell'armatura (es. `Visiera`) riscrivilo nel tuo `ws/ossa_extra_<parte>.json`. Prefisso dei nomi dei pezzi = le prime tre lettere della parte (`elm_coppo`, `spa_vassoio`…): i nomi devono essere unici in tutto il cavaliere.

### Attributi di un Pezzo
- `.osso('Spine')` pesi al 100% su un osso; `.pesi(Hips=w1, Spine02=w2)` pesi per vertice (somma 1). **Il metallo non si piega: ogni piastra sta tutta su UN osso.** Sfumati solo stoffa, maglia, cuoio morbido (`L.pesi_dal_corpo(V, ossa)`).
- `.foglio`: `'A'` metalli, cuoio, cera, fodero (predefinito); `'B'` stoffe e maglia di ferro; `'V'` solo viso e occhi. Un foglio = una texture 2048 e una chiamata di disegno. Un pezzo con texture già fatte da te (viso) ha `.pronto = dict(colore=via, orm=via, normale=via)` e UV 0..1 (v in su).
- `.densita` (1 = normale; 1.5 per ciò che si guarda da vicino: elmo da dietro, portacero, mani; .6 per ciò che si vede poco); `.densita_interno` (.3 predefinito); `.angolo` soglia in gradi per gli spigoli vivi (40); `.ombra=False` se non deve scurire gli altri; `.luce` (numero di angoli di faccia, 3), stesso ordine di `.UV`: canale R/G/B = quanto quel punto è illuminato dal cero 1/2/3 (solo ceri, cera, ventola e ferro vicino alle fiamme).
- `.mat` materiale per faccia: `acciaio, acciaio_scuro, ferro, lama, ottone, cuoio, cuoio_chiaro, lana, lana_scura, lino, corda, maglia, cera, legno, nero, pelle, ruggine, fuliggine, sangue`. Con la `Tela` cambi materiale anche dentro una faccia.
- UV in METRI, già fatte da tutte le funzioni. Per maglie qualunque: `L.da_maglia(V, F, …)`.

### Ossa a disposizione (perno → cosa ci va)
Corpo: `Hips` (1.04) `Spine02` (1.115) `Spine` (petto) `neck` `Head`, `LeftShoulder LeftArm LeftForeArm LeftHand`, dita `LeftHandThumb1..3 …Index …Middle …Ring …Pinky`, `LeftUpLeg LeftLeg LeftFoot LeftToeBase` (e Right…). `Spine01` si muove come `Spine`.
Armatura (si muovono da sole, calcolate da `derivate.py`): `Visiera`; `LeftSpallaccio` (25% del braccio, max 18°: portacero, ceri, cera, ventola) e `LeftLama1/2/3` (45/72/100%); `RightSpallaccio` (45%, max 35°: coppa) e `RightLama1/2/3` (62/82/100%); `Left/RightPolsino` (svasatura della manopola, al massimo 16 gradi di piega); `Left/RightGomito` e `Left/RightGinocchio` (metà piega: cubitiera, ginocchiello); `Falda` (metà tra bacino e petto: lame alte delle falde); `Left/RightScarsella` (si alza con la coscia, cerniera a quota 1.00). Le lame intermedie tra due ossa si danno a uno dei due, mai sfumate.
A molla nel gioco (le crea chi modella le stoffe e la cintura, in `ws/ossa_extra_<parte>.json`: `{nome: {"padre": nome, "p": [x,y,z] in glTF, "y": [..], "z": [..]}}`, con `scheletro.b2g` per convertire; y = verso il pezzo dopo della catena, z = fuori): `Manto<colonna>_<n>`, `Gonna<colonna>_<n>`, `Fodero`, `Borsa`, `Chiave`, `Cordino`, `Spegnitoio`. `Spada` (figlia della presa destra, stesso perno di `PresaD`: tutta la spada). Nodi `Cero1..3` (padre `LeftSpallaccio`, sulla punta dello stoppino; Cero1 = il più basso).

### Strumenti
- `lamiera as L`: `piastra(P(nv,nu,3), sp, orlo=raggio o dict(su,giu,sx,dx), interno, fuori, mat, mat_orlo, nome, chiuso_u)` superficie con spessore, orlo arrotolato e interno, un pezzo solo (riga 0 = «giu»; `fuori` = punto o funzione(P) che dà il centro da cui le normali escono); `tubo, nastro, tornio, sdf_maglia` (forme fuse: cera, gocce), `tubo_veste` (maniche, calze), `Condotto` (asse curvo), `specchia, unisci, salda`; forme: `liscio, campana, spigolo, curva, rad, nz`.
- `misure as M`: superfici comuni. `M.punto_busto(th, z, gioco)`, `M.orlo_busto(th)`, `M.punto_falda`, `M.punto_elmo`, `M.vassoio(x,y)`, `M.dorso_mantello(x,z,gioco)`, `M.CERI`, `M.STRATO`, assi degli arti `M.CO` coscia `M.ST` stinco `M.BR` braccio `M.AV` avambraccio (`.raggio(th,t)`, `.punto(th,t,r)`, `.L`). Angolo 0 delle gambe = davanti, +90 = fuori; delle braccia 0 = fuori/dorso, +90 = davanti.
- `ferramenta as FE`: `cinghia` (con fibbia, coda, passante, cuciture), `fibbia`, `cerniera`, `borchia`, `giro` (punti di una cinghia attorno a un arto), `lama` (una lama con la punta a fiamma).
- `tela.Tela(pezzo, isola=0)`: disegni e rilievi fini sul pezzo in metri: `ribattino, linea, cucitura, rilievo, immagine, altezza, maschera(mat, m), colore(rgb, m), dentro(poligono)`. Solchi, sbalzi sotto 5 mm e ribattini si fanno qui, non coi triangoli.
- `vedi.vedi(pezzi, '../prove/x.png'?` → la via è relativa a `cav/`: scrivi `'prove/spa_1.png'`; viste `dict(az, el, centro, alto, nome)` (az 0 davanti, 90 sua sinistra, 180 dietro), `posa='guardia'|{osso:(gx,gy,gz)}`, `nero=True` sagoma, `corpo=False` senza corpo. Pose pronte: in_piedi guardia cammina corsa scatto capriola capriola2 carica affondo pesante_alto pesante_basso accovacciato morte a_terra testa_sx testa_dx testa_giu testa_su. Sotto il secondo a vista: guardane TANTE.
- `vedi.incastri(pezzi, (None,'guardia','corsa',…))` dove i pezzi si attraversano, con profondità in mm.
- `integra.integra(pezzi, 'prove/x', lato=1024)` fa le texture vere e il GLB; poi `node banco/guarda.mjs /prove/x.glb prove/x_vista.png '[{"az":180,"el":5,"centro":[0,1.3,0],"alto":1.0}]' '{"notte":0,"w":700,"h":700,"k":1}'` (da `cav/`, coordinate glTF) lo mostra in three.js come nel gioco: **il giudizio finale è lì**, non sull'anteprima.
- Esempio completo: `parti/_esempio.py`. Gli errori tipici: cresta viva (`spigolo`) che non cade su una colonna della griglia → zebrature (allinea una colonna o usa `campana`); superficie con meno di 8 colonne su una curva → si vede il poligono; `chiuso_u` con la prima colonna ripetuta → errore.

## Regole di qualità
1. **Prima la sagoma**: a 200 px, tutta nera, da dietro e di lato, il pezzo si riconosce? Poi volumi, poi bordi e fissaggi, poi texture.
2. Ogni piastra ha: curvatura doppia credibile, bordo arrotolato o smusso, una costola o una linea che prende la luce, un fissaggio visibile (cinghia, fibbia, cerniera, ribattini). Mai tubi lisci, mai lamiere piatte.
3. Spessori veri: bordo 2,5 mm, orlo arrotolato Ø 6-9 mm. Quello che è più piccolo di 5 mm va nella Tela.
4. Sormonti: aria minima 2 mm tra due strati, 12 mm di sovrapposizione. Spalle: la lama sopra copre quella sotto. Falde: la lama SOTTO copre quella sopra. Gomito e ginocchio: la coppa è il pezzo più esterno. Dita: la scaglia verso il polso copre la successiva. Scarpe: la lama davanti copre quella dietro.
5. In ogni posa della lista niente buchi (si vede il corpo o il vuoto) e niente compenetrazioni visibili oltre 5 mm (15 mm nella capriola). Il corpo nudo NON si esporta: sotto le aperture serve farsetto o maglia.
6. Asimmetria vera dove la scheda la chiede; usura non specchiata.
7. Confronta con pezzi veri (musei: Churburg, Wallace, Met) a memoria: proporzioni, linee, dove passano le cinghie. Se una cosa non si potrebbe indossare, è sbagliata.
8. Giudica la vista peggiore, non la migliore. Non dichiarare finito finché non hai guardato: 6 viste intorno, 3 dettagli, 6 pose, sagoma nera, versione in three.js.
