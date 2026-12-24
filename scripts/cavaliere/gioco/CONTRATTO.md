# Prova giocabile de «L'Ultimo Cero»: contratto tra i moduli

> **Dal 24/12 sera niente candele addosso al cavaliere** (richiesta dell'utente: «togli le candele dalla spalla»). Le tre cariche sono FIALE sul cinturone. Dove qui sotto si leggono ancora ceri, `fiammella`, `luceCeri`, nodi `Cero1..3` o `A_luce.webp`, vale la sezione «Fiale» in fondo.

Cartella del gioco: `../cav/gioco/`. Server già acceso: `http://localhost:8123/gioco/` (radice = `cav/`; se non risponde: `cd cav && node banco/server.mjs . 8123 &`).
Three.js r188 in `gioco/tre/` (`three.module.min.js`, `three.core.min.js`). Addon che servono: copiarli da `banco/package/examples/jsm/` in `gioco/tre/` cambiando gli import in `./three.module.min.js`. Moduli ES, niente build, niente librerie esterne, niente CDN.

## Cos'è
Una prova curata, non un prototipo: un'arena sola (chiostro gotico in rovina, notte, nebbia) dove l'utente vede e usa il nuovo protagonista da souls like: si muove, schiva, combatte contro gli Spenti, si cura con le fiammelle dei ceri che porta sulla spalla sinistra, accende la spada. Atmosfera adulta e scura (il riferimento dell'utente è Bloodborne / Dark Souls 3: si prende l'atmosfera, mai nomi, forme o schermate). Luci calde solo dal fuoco.
Testi in italiano, brevi. Niente emoji. Niente trattini lunghi nei testi.

## Vincoli tecnici (si pubblica come artifact di Claude)
- CSP `default-src 'self'`: niente URL `data:`/`blob:`, niente script o stili in linea (CSS e JS in file), niente worker da blob, niente font esterni (usare font di sistema con gusto: serif tipo `"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`).
- `.glb` non servito: i modelli sono glTF `.json` (campo `b64` = buffer base64, vedi `GLB.salva_json` in `modello/glb.py`) che il gioco trasforma in GLB in memoria e passa a `GLTFLoader.parse`. Texture `.webp` a parte, assegnate a mano ai materiali (nome materiale `FoglioA` -> `assets/cavaliere/A_colore.webp`, `A_orm.webp`, `A_normale.webp`, `A_luce.webp` se c'è). Il caricatore deve accettare anche `.glb` durante lo sviluppo.
- Suoni `.mp3` (o `.m4a`). Pointer lock e audio solo dopo un clic. `localStorage` in try/catch.
- Peso totale obiettivo sotto 25 MB, prima schermata veloce.
- 60 fps su un telefono medio: poche draw call (istanze, geometrie unite), 1 sola luce con ombre (1024-2048), risoluzione automatica, livelli `alta|media|bassa`. In questo cloud la GPU è finta: gli fps misurati qui non contano, contano draw call, triangoli e ms di JS.

## Moduli e chi li scrive
| file | chi | cosa esporta |
|---|---|---|
| `index.html`, `css/stile.css`, `js/main.js`, `config.js`, `input.js`, `camera.js`, `personaggio.js`, `giocatore.js`, `nemico.js`, `combattimento.js`, `molle.js`, `ui.js`, `guarda.js`, `post.js` | motore | il gioco |
| `js/arena.js`, `assets/arena/*`, `strumenti/arena/*.py` | arena | `export async function creaArena({THREE, scena, renderer, qualita, base})` |
| `js/effetti.js`, `js/suoni.js`, `assets/effetti/*`, `assets/suoni/*`, `strumenti/effetti/*` | effetti | `export function creaEffetti({THREE, scena, camera, renderer, qualita, base})`, `export function creaSuoni({base})` |
Ognuno scrive solo i suoi file. Finché manca un modulo altrui se ne usa uno finto minimo dentro i propri file di prova (`prove_<nome>.html`), mai al posto del vero.

### Arena
`creaArena` ritorna:
```js
{ muovi(pos, raggio) /* corregge pos (Vector3) contro muri e colonne e la riporta al suolo */, suolo(x,z) /* quota */, vista(da, a, raggio) /* distanza libera della camera da `da` verso `a` */,
  partenza:{x,z,ry}, nemici:[{x,z,ry}], lanterna:{pos:Vector3, accesa:bool, accendi(), spegni()}, luna: DirectionalLight, ambiente: Texture /* PMREM */, superficie(x,z) /* 'pietra'|'terra'|'acqua' per i passi */,
  aggiorna(dt, t, giocatorePos) , liberazione() }
```
Area di gioco circa 26 x 20 m, pavimento quasi piatto (±10 cm), 4-8 colonne o rovine che fanno da riparo, spazio libero al centro di almeno 12 m, confini credibili (muri, archi crollati, cancello). La lanterna di riposo sta vicino alla partenza.
### Effetti
```js
fiammella(genitore /* Object3D */, {alta:.065, larga:.024}) -> { accendi(), spegni(), forza /*0..1*/, oggetto }   // segue l'inerzia: si piega in corsa e nella capriola
luceCeri(genitore) -> { imposta(n /*0..3*/) }                                   // UNA luce puntuale calda, senza ombre
viaggia(da /*()=>Vector3*/, a /*()=>Vector3*/, durata, alTermine)              // la fiammella che si stacca e va dove serve (cura)
scia(puntoA /*()=>Vector3*/, puntoB, {}) -> { attiva(bool), fuoco(bool) }       // scia della lama, sottile ed elegante
lama(genitore, {da, a, larga}) -> { livello /*0..1*/ , fronte /*0..1: quanto è già accesa dalla guardia alla punta */ }   // fuoco lungo la lama
impatto(pos, dir, tipo /*'armatura'|'corpo'|'parata'|'pietra'*/), polvere(pos, forza), passi(pos, superficie), cenere(pos /* il nemico si disfa */, altezza), brace(pos, n)
aggiorna(dt, camera)
```
Suoni: `sblocca()`, `suona(nome, {pos, vol=1, tono=1, ritardo=0})`, `ascolta(camera)`, `ambiente(acceso)`, `battito(bool)` (poca vita), `volume(v)`. Nomi: `passo_pietra`, `passo_terra`, `passo_acqua`, `armatura` (tintinnio leggero di maglia e piastre quando si muove), `fendente_leggero`, `fendente_pesante`, `lama_carne`, `lama_armatura`, `parata`, `critico`, `capriola`, `caduta`, `cero_spegni`, `cura`, `lama_accendi`, `lama_brucia` (ciclo), `visiera_giu`, `visiera_su`, `colpito`, `morte`, `nemico_passo`, `nemico_avviso`, `nemico_colpito`, `nemico_morte`, `lanterna`, `menu`, `ambiente` (ciclo). Solo suoni VERI registrati, CC0 o CC BY (regola dell'utente: niente suoni sintetici), 2-4 varianti per passi e fendenti.
### Personaggio (motore)
Modello di prova: `/ws/mosse_provvisorie.glb` (manichino con lo stesso scheletro e gli stessi nomi di clip del finale), dati delle mosse `/ws/mosse_provvisorie.json` (`durata, loop, vel, dist, strike:[da,a], cancel, inv, finestra, effetto, carica`). I definitivi arriveranno come `assets/cavaliere/cavaliere.json` + `assets/cavaliere/mosse.json` + `assets/spento/...` con lo stesso formato: il gioco deve prendere tutti i tempi dal json, mai scritti nel codice.
Scheletro: nomi in `modello/scheletro.py` (22 ossa come l'eroe di Wild Souls + dita + `Visiera`, `LeftSpallaccio`, `RightSpallaccio`, `LeftScarsella`, `RightScarsella`, `PresaD`, `PresaS`). Guarda +Z, Y in su, metri, alto 1,94 con l'elmo. `PresaD`: origine nel centro del pugno destro, asse Y lungo la lama verso la punta, asse Z verso il filo. La spada sarà un nodo `Spada` figlio di `PresaD`. Le ossa a molla hanno nomi `Manto<colonna>_<n>`, `Gonna<colonna>_<n>`, e pezzi appesi `Fodero`, `Borsa`, `Chiave`, `Cordino`: il gioco le riconosce dal nome e le muove con molle (verlet) con capsule di collisione su busto e gambe; se non ci sono, niente errori. Nodi `Cero1`, `Cero2`, `Cero3` (figli di `LeftSpallaccio`): punta dello stoppino, Y in su: lì si attaccano le fiammelle. Finché non esistono, metterli a mano sopra la spalla sinistra.
Le clip sono sul posto (niente spostamento orizzontale): lo spostamento lo dà il gioco da `vel` (cicli) e `dist` + `strike` (mosse).

## Meccanica (decisa)
- Tre ceri. Tocco del tasto cura: una fiammella lascia la spalla e guarisce mezza barra (clip `Cura`, istante `effetto`); niente cura a vita piena; se lo colpiscono prima di `effetto` il cero non si consuma. Tasto lama: passa la spada sulle fiamme (clip `Accendi`): 20 s di lama accesa, +50% di danno, consuma un cero; niente consumo se la lama è già accesa. Ogni nemico finito con la lama accesa riaccende un cero. La lanterna (tasto usa) li riaccende tutti, rimette la vita e fa tornare i nemici.
- Visiera: giù quando c'è un nemico in allerta o agganciato, su da fermo dopo 4 s senza nemici, alla lanterna e nel menu.
- Attacco leggero x3, pesante (tenuto = caricato), in corsa, dopo la capriola; capriola con invulnerabilità, passo indietro da fermo; parata con finestra e colpo di risposta; aggancio; resistenza; colpi che interrompono; vita persa recuperabile colpendo subito.
- Numeri di partenza collaudati in Wild Souls: resistenza 90, rigenera 45/s dopo 0,5 s, capriola 22, passo indietro 14, finestra comandi in coda 0,4 s, camera distanza 3,6-4,3 m e altezza 1,5-2 m (personaggio alto 1,94), aggancio 18 m perso a 24, critici x3, blocco immagine 60-110 ms sui colpi, scossa leggera.
- Morte: i ceri si spengono uno a uno, buio, la scritta «LA LUCE SI SPEGNE» (grafica propria: niente rosso in maiuscole su banda nera), si torna alla lanterna.
- Nemici: «gli Spenti» (stesso scheletro, clip `E_*`): 1 all'inizio, poi 2 insieme, poi uno più forte. Segnali d'attacco leggibili.
## Comandi
Come Wild Souls (`../ws/js/input.js`): WASD/frecce, mouse camera, sinistro/J leggero, destro/K pesante, Maiusc capriola (tenuto = corsa), Q parata, R cura, F accende la lama, Tab o tasto centrale aggancio, E usa, Esc pausa; controller standard; touch: leva virtuale a sinistra, trascinamento a destra per la camera, tasti grandi (leggero, pesante, capriola, parata, cura, lama, aggancio) che non coprono il personaggio, area sicura dei telefoni, verticale e orizzontale, prova a 360-400 px.
## Modalità «Guarda»
Dal titolo: il personaggio su un piedistallo di pietra, orbita e zoom a due dita fino al primo piano, elenco delle mosse da far partire, luce «Notte / Studio», visiera su/giù, ceri 0-3, lama accesa, «Scheletro», conteggio triangoli.
## Appiglio per le prove automatiche
`window.PROVA = { pronto, ferma(), passo(dt), stato(), imposta({...}), premi(azione, secondi), scena(nome) }`: a tempo fermo si avanza a passi fissi (uguali ogni volta) così le schermate headless sono ripetibili. `?prova=1` salta il titolo.


## Novità sui dati (24/12, dopo l'inizio dei lavori: VALGONO, e le applica chi unisce il gioco)
1. **`avanza`**: nel json delle mosse ogni colpo, schivata o reazione ha `avanza` = spostamento in metri lungo l'avanti, cumulativo, campionato a 30 al secondo dall'inizio della clip (e `lato` per quello laterale, se c'è). Quando c'è, il corpo si sposta con le DIFFERENZE di `avanza` (interpolate nel passo fisso) e non con `percorso()`: solo così i piedi non pattinano. Se manca, resta il metodo di prima.
2. **Nomi di clip in più**, da usare se ci sono: `VisieraGiu`, `VisieraSu`, `RestIn`, `RestOut`, `HitForte`, `Kick`, `WalkFL`, `WalkFR`; nemico `E_Guardia`, `E_Stagger`, `E_Riposte`. L'elenco completo vero è quello dentro `assets/<nome>/mosse.json`.
3. **Spada**: è l'osso `Spada` (figlio di `PresaD`) ed è animato: nella cura passa alla mano sinistra. Lama, scia e fuoco leggono quello, mai `PresaD`.
4. **`A_luce.webp` non è un colore**: i canali R, G, B dicono quanto ogni punto è illuminato dal cero 1, 2, 3. Sul cavaliere: `float k = dot(mappa.rgb, uCeri)` con `uCeri` = intensità di ora delle tre fiamme (0 se spente, con lo stesso tremolio), colore da `vec3(1.0,.42,.12)` (debole) a `vec3(1.0,.72,.38)` (forte), sommato a `totalEmissiveRadiance`. Texture NON sRGB. Nel GLB da consegnare è invece già colorata.
5. **Versioni leggere**: `cavaliere_leggero.json` e `spento_leggero.json` (circa 45% dei triangoli, stesse ossa e texture, senza clip: le clip si prendono dal modello pieno) e texture `*_m.webp` a metà lato. Pieno solo per il cavaliere con qualità alta; leggero per nemici sempre e per il cavaliere con qualità media o bassa.
6. **Contorno freddo**: sul cavaliere e sui nemici un filo di luce ai bordi `#9FB4CA` (potenza 3, forza 0,5, più forte verso l'alto) così non spariscono nel buio.
7. Regole di gioco dalla giuria (`modello/SCHEDA.md`, capitoli «Meccanica» e «Mosse»): tocco breve sul tasto Candela = cura (consuma il cero più basso acceso), tenuto oltre 0,30 s = lama accesa 20 s; a vita piena o a lama già accesa non consuma; colpito prima dell'effetto non consuma; con 0 ceri il primo nemico ucciso ne riaccende uno; con la lama accesa ogni nemico ucciso ne riaccende uno, massimo 2 per accensione.

## Fiale (24/12 sera, al posto dei tre ceri: VINCE su tutto quello che c'è sopra)
- **Regole**: 3 fiale. Tocco breve = ne beve una e torna mezza barra di vita, in 0,7 s da `effetto`; tenuto oltre 0,30 s (o tasto lama) = la rompe sulla lama e la spada arde 20 s, +50% di danno. Colpito prima di `effetto` la fiala torna al cinturone. Un nemico finito con la lama accesa ne riempie una (due al massimo per accensione); a mani vuote il primo caduto ne riempie una: una brace vola dal suo petto alla fondina. La lanterna le riempie tutte.
- **Ossa**: `Fiala1..3` (nella fondina, figlie di `Hips`), `FialaMano` (figlia di `LeftHand`). Il gioco le mostra o le nasconde con la scala. Si prende per prima quella di mezzo.
- **Tempi nel json**: `Cura` = `prende`, `visiera: [su, giù]`, `effetto`, `lascia`, `cancel`; `Accendi` = `prende`, `rompe`, `fuoco: [[t, quota]]` (il fuoco segue la mano dalla guardia alla punta), `effetto` (mano alla punta), `strike`, `cancel`, `catena`.
- **Effetti**: `accompagna(dove, {forza, colore})`, `vetro(p, dir, {quanto, gocce})`, `getta(p, v, fine)`; tolti `fiammella` e `luceCeri`. **Suoni**: `fiala_prendi`, `fiala_stappa`, `fiala_bevi`, `fiala_rompi`, `fiala_terra`; tolto `cero_spegni`.
- **Risposta alla parata**: `Riposte` ed `E_Riposte` vanno allo stesso passo (`_trafitto` in `nemico.js`): la lama entra a `affondo`, esce a `strike`; chi muore finisce in ginocchio e cade da lì, chi resta vivo si tira su con `E_Rialza`.
