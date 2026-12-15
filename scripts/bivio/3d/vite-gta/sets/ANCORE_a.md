# ANCORE_a — i set del gruppo A (`sets/gta_a.js`)

Scala «da pupazzetto»: adulto ≈ 1,0 m (testa a 0,865, seduta 0,395, tavolo 0,42, sedia 0,26, porta 1,3, soffitto 2,0). **`draw()` di film.js NON chiama `update`: ogni inquadratura deve chiamare `H.S.<set>.update(t, opzioni)` dentro il proprio `prep(t, k)`.**
I set CONDIVISI sono `banco` e `strada`. Servono a tutti: usateli come sono (`H.S.banco`, `H.S.strada`, sono già dichiarati in `cap/a.js`) oppure fatevi una istanza vostra (luci/stato indipendenti):

```js
// in cap/x.js — istanza propria
import { setBanco, setStrada } from '../sets/gta_a.js';
export const SETS = { strada_b: setStrada, banco_b: setBanco };            // nomi diversi = istanze diverse
export const TONO = { strada_b: { ombre: '#10182A', luci: '#FFE4C0', forza: 0.14 }, banco_b: { ombre: '#0A0610', luci: '#FFE0C0', forza: 0.14 } };
export const FILL = { strada_b: 0.7, banco_b: 0.5 };
export const ESPO = { strada_b: 1.15, banco_b: 1.15 };
```
Valori predefiniti dei set condivisi (in `cap/a.js`): `TONO.banco = { ombre:'#0A0610', luci:'#FFE0C0', forza:0.14 }`, `FILL.banco = 0.5`, `ESPO.banco = 1.15` · `TONO.strada = { ombre:'#10182A', luci:'#FFE4C0', forza:0.14 }`, `FILL.strada = 0.7`, `ESPO.strada = 1.15`.
Funzioni degli oggetti (giornale, scatola, banconote, timbro, calendario, martelletto, disco, pannello, monete) sono esportate da `sets/gta_a.js`; vanno aggiunte alla scena del set (`H.S.banco.scene.add(obj)`) e, se condividete l'istanza `banco`, **nascoste ogni fotogramma con `H.PRIMA.push(() => obj.visible = false)` e rese visibili nel `prep` dell'inquadratura** (così non compaiono nelle inquadrature degli altri).

---

## `banco` — lo studio degli oggetti (condiviso)

Un tavolino nero lucido col bordo d'ottone (1,5 × 0,8 m, piano a y = 0,42), in uno studio buio con un fondo che cambia colore, pavimento scuro lucido, luce forte laterale con ombre, controluce colorato, pulviscolo e un raggio di luce. Dietro, a z = −2,4, un MURO di 510 scatole di gioco identiche (le copie vendute) che si può far crescere dal basso.
Serve per: oggetti in primo piano (giornali, timbri, banconote, contratti, calendari, martelletto, dischi…), conteggi, titoli, e per i personaggi «in posa» dietro il tavolo (il fondo diventa lo sfondo).
Il fondo è un cilindro (raggio 7,5): la camera deve stare dentro. Camera tipica: da `[0, 0.85, 1.05]` a `[0, 0.45, 0]`, fov 36 (tavolo e oggetti), o larga `[0, 1.1, 2.6]` → `[0, 0.8, -1]`, fov 40.

### `update(t, opzioni)`
| opzione | valori | effetto |
|---|---|---|
| `fondo` | `'bordo'` (predefinito) · `'notte'` · `'nero'` · `'rosso'` · `'verde'` · `'oro'` · `'grigio'` · `'ghiaccio'` · `'viola'` · oppure un array di 3 colori `[scuro, luce, nero]` | colore dello sfondo e del controluce |
| `luce` | 0…1+ | forza della luce principale (1 = normale; 0 = buio, solo velo e controluce) |
| `polvere` | 0 / 1 | pulviscolo che fluttua |
| `muro` | 0…1 | il muro di scatole: 0 = nascosto, cresce dal basso con un «pop» fino a 1 (a 1 è un muro intero 5 m × 3 m) |
| `tavolo` | 0 / 1 | 0 = nasconde il tavolo (solo oggetti in aria o muro) |
| `rim` | colore `'#rrggbb'` o `null` | colore del controluce (di default si ricava dal fondo) |
| `raggio` | 0…1 | forza del raggio di luce che scende sul tavolo |

### Ancore (`H.su(nome, 'banco', 'ancora', {…})`)
Sul tavolo (punti per mettere oggetti: y = 0,42): `centro [0,0.42,0]`, `sinistra [-0.5,…]`, `destra [0.5,…]`, `tavolo`.
Per i personaggi (a terra): `dietro [0,0,-0.62]` (guarda la camera) · `dietro_s` / `dietro_d` (x ∓0,55) · `davanti [0,0,0.7]` (ry π, guarda il tavolo) · `davanti_s` / `davanti_d` · `lato_s [-1.1,0,0]` (ry π/2) · `lato_d [1.1,0,0]` (ry −π/2).
Oggetti: `H.S.banco.ripiano` = 0,42; `H.S.banco.tavolo` = il gruppo del tavolo; `H.S.banco.muro` = la `InstancedMesh` del muro; `H.S.banco.luci` = `{ chiave, rim, hemi }`.

### Inquadrature che funzionano
```js
// oggetti sul tavolo (fondo bordeaux)
sh(a, b, 'banco', C_([0, 0.85, 1.05], [0, 0.45, 0], 36), C_([0.15, 0.8, 0.95], [0, 0.45, 0], 36), io, (t) => { S.banco.update(t, { fondo: 'bordo' }); });
// il muro di scatole che si riempie (camera larga e bassa)
sh(a, b, 'banco', C_([0, 1.0, 3.0], [0, 1.4, -2.4], 42), C_([0, 1.2, 2.7], [0, 1.5, -2.4], 42), io, (t, k) => { S.banco.update(t, { fondo: 'nero', muro: k, tavolo: 0 }); });
// un personaggio dietro il tavolo
H.su('giudice', 'banco', 'dietro', { faccia: {…} });   // in piedi dietro il tavolo, guarda la camera; i personaggi stanno a terra, alti ~1 m (il tavolo gli arriva a metà busto)
```

---

## `strada` — una via di città, 30 m (condivisa)

Una via dritta di 34 m (z da +6 a −28), carreggiata larga 3,8 (x ±1,9), marciapiedi larghi 1,6, facciate dei palazzi in x = ±3,5. Cielo e luci per quattro momenti; 10 lampioni, strisce pedonali, tombini, idrante, cestini, skyline lontano; in alto la nebbia sfuma lo sfondo.
Camera tipica: in mezzo alla strada a z ≈ 3,5 guardando verso −z: `C_([0,0.9,3.5],[0,0.8,-10],40)`; laterale dal marciapiede: `C_([-2.8,0.55,-1],[2.5,0.7,-9],46)`.

### `update(t, opzioni)`
| opzione | valori | effetto |
|---|---|---|
| `modo` | `'giorno'` (predefinito) · `'notte'` · `'alba'` · `'tramonto'` | cielo, nebbia, sole, lampioni (accesi da alba/tramonto/notte), finestre accese, insegne al neon |
| `facciata` | `'negozi'` (predefinito) · `'hotel'` · `'villette'` · `'grattacieli'` | stile dei palazzi su entrambi i lati; `facciataS` / `facciataD` cambiano un solo lato (S = x −3,5, D = x +3,5) |
| `folla` | 0…1 | la folla in carreggiata: 3 livelli (soglie 0,001 · 0,35 · 0,7); fino a ~150 persone (omini di folla con braccia che oscillano; di notte alcuni con telefono) |
| `follaSalta` | 0…1 | la folla salta |
| `cartelli` | true / false | cartelli di protesta (STOP, NO!, BASTA, !!: niente testi offensivi) che dondolano sopra la folla (serve `folla > 0`) |
| `polizia` | 0 · 1 · `{ p:[x,z], ry }` | auto della polizia (bianca, strisce blu/gialle, barra con lampeggio rosso/blu, luci vere sulla scena); predefinita `p [1.05,-4.6] ry π` |
| `luciPolizia` | 0 / 1 | spegne il lampeggio |
| `taxi` | 0 · 1 · `{ p, ry }` | taxi giallo (predefinito `p [-1,-10.5] ry 0`) |
| `civile` | 0 · 1 · `{ p, ry }` | auto rossa scura (predefinita `p [-1,-16] ry π`) |
| `palme` | true / false | palme alte lungo i marciapiedi (clima Miami/Florida) |
| `finestra` | `null` o `[piano, colonna]` | solo con `facciata: 'hotel'` sul lato D: accende di azzurro (luce da TV) una finestra dell'hotel (es. `[3,2]` = terzo piano) |
| `vetrine` | 0…1+ | luminosità delle vetrine dei negozi |

L'hotel (facciata `'hotel'`, a destra, centrato in z = −4,03, largo 6,4 m: z da −7,2 a −0,8; 6 piani da 1,1 m sopra il piano terra di 1,7: la finestra `[3,2]` sta a x 3,49, y 5,54, z −4,56): tettoia rossa con colonne d'ottone, ingresso illuminato e insegna al neon «HOTEL»; ancora `portone` sotto.

### Ancore (`H.su(nome, 'strada', 'ancora', {…})`)
`marciapiede_s [-2.7,0.07,-4]` (ry π/2, guarda la strada) · `marciapiede_d [2.7,0.07,-4]` (ry −π/2) · `marciapiede_s2 [-2.7,0.07,-10]` · `marciapiede_d2 [2.7,0.07,-12]` · `strada_centro [0,0,-6]` · `strada_fondo [0,0,-20]` · `strada_davanti [0,0,-1.5]` (ry π, guarda la camera) ·
`portone [3.05,0.07,-4.03]` (ry π/2: davanti alla porta dell'hotel, guarda il portone) · `portone_fuori [2.75,0.07,-4.03]` (ry −π/2: appena uscito, guarda la strada).
Altro dal set: `H.S.strada.polizia / taxi / civile` (i gruppi delle auto), `H.S.strada.hotel` (`{ portone, neon, zc, w, nF }`).

### Inquadrature che funzionano
```js
// giorno, folla con i cartelli, vista lungo la strada
sh(a, b, 'strada', C_([0,0.9,3.5],[0,0.8,-10],40), C_([0,0.9,3.4],[0,0.8,-10],40), io, (t) => { S.strada.update(t, { modo:'giorno', facciata:'negozi', folla:0.8, cartelli:true }); });
// notte, hotel con la finestra azzurra (alta 5,5 m: guardare in su) e la polizia sotto (rosso/blu sulla facciata)
sh(a, b, 'strada', C_([-2.2,0.6,-1],[2.6,3.0,-4.4],66), C_([-2.2,0.6,-1],[2.6,3.0,-4.4],66), io, (t) => { S.strada.update(t, { modo:'notte', facciata:'hotel', polizia:1, finestra:[3,2] }); });
// Florida: villette con le palme e un taxi
sh(a, b, 'strada', C_([0,1.0,3.5],[0,0.9,-10],42), C_([0,1.0,3.5],[0,0.9,-10],42), io, (t) => { S.strada.update(t, { modo:'giorno', facciata:'villette', palme:true, taxi:1 }); });
// città di notte, grattacieli con le finestre accese
sh(a, b, 'strada', C_([0,1.2,3.5],[0,2.0,-10],42), C_([0,1.2,3.5],[0,2.0,-10],42), io, (t) => { S.strada.update(t, { modo:'notte', facciata:'grattacieli' }); });
// tramonto (San Diego, la sera)
sh(a, b, 'strada', C_([-0.5,0.9,3.5],[0,0.9,-10],42), C_([-0.5,0.9,3.5],[0,0.9,-10],42), io, (t) => { S.strada.update(t, { modo:'tramonto', facciata:'negozi', taxi:1, palme:true }); });
```

### Avvertenze
- I palazzi hanno la fronte in x = ±3,5 e alti ~5–8 m: dal basso si vedono bene; sopra c'è il cielo disegnato. Camera ≥ 0,45 m da terra: i marciapiedi sono a 0,07.
- La luce dei lampioni di notte è un cono con alone: non mettere la camera vicino a una testa di lampione (diventa un disco). I 10 lampioni stanno sui marciapiedi a x = ±2,45 (alti 2,8; testa a y 2,7): lato sinistro z = 2 · −4,2 · −10,4 · −16,6 · −22,8; lato destro z = −1 · −7,2 · −13,4 · −19,6 · −25,8.
- Folla e cartelli lavorano in carreggiata tra z −2,2 e −15,5: tenerli davanti alla camera.
- Il set costruisce le facciate la prima volta che servono (la prima inquadratura che usa `'hotel'` o `'grattacieli'` costa ~1 s in più al caricamento di quel fotogramma).
- Niente marchi: le insegne sono generiche (BAR, CAFÉ, SHOP, FIORI, HOTEL).

---

## Oggetti esportati da `sets/gta_a.js` (per il banco o per ogni altro set)
Tutti sono `THREE.Group` posati con la base a y = 0 (il «fondo» dell'oggetto, tranne `pannello`: centrato sul proprio centro e rivolto verso +z): metteteli a `y = H.S.banco.ripiano` (0,42) per il tavolo.
| funzione | cosa | metodi |
|---|---|---|
| `giornale(titolo, { sotto, testata, data, foto, seme, carta, larg=0.2, alto=0.28 })` | prima pagina di giornale (foto: `'folla'` · `'tribunale'` · `'scatola'` · `'uomo'` · `'schermo'`), sdraiato sul piano (si ruota con `rotation.y`) | `g.titolo(t, sotto)` ridisegna la prima pagina |
| `scatolaGioco(colore, { titolo, dim=1 })` | scatola di un gioco generico (senza marchi), in piedi; `texScatola(colore, titolo)` = solo la texture | `g.larg`, `g.alto` |
| `pilaBanconote(n, { colonne })` | n mazzette a mattoni; `banconota()` una sola che vola; `monete(n, { r, colore })` pila di monete d'oro | `g.altezza(k)` mostra le prime k (anche frazionario) |
| `timbro(testo, { colore, larg })` | timbro di legno con impronta | `g.premi(k)` 0 = alzato … 1 = premuto (compare l'impronta) |
| `calendario(giorno, mese, anno)` | calendario da tavolo | `g.imposta(g,m,a)`, `g.volta(k, g0, m0, a0)` (la pagina vola via) |
| `martelletto()` | martelletto del giudice col blocco | `g.batti(k)` 0 = alzato … 1 = colpo |
| `disco(r)` | CD/DVD argentato con arcobaleno | `g.disco` (la mesh: la si gira con `rotation.y`) |
| `pannello(larg, alto, { sfondo, cornice, px })` | schermo/cartello con tela da ridisegnare (contatori, scritte) | `p.disegna(chiave, (ctx, w, h) => …)`, `p.tela` |
| `scrittaIn(ctx, testo, x, y, w, h, opz)` · `righe` · `luci` · `punto` | utilità di canvas e di luci | |

Nessun marchio, nessuna copertina, nessuna schermata di gioco: tutte le texture sono disegnate col codice.


---

## `hotel` — la camera della chiavetta (solo gruppo A: `SETS.hotel` in `cap/a.js`)

Camera d'albergo di notte, piccola (x ±1,8 · z da −1,4 a 1,2 · alta 1,9): carta da parati a righe viola, moquette, letto a sinistra con i cuscini, tende rosse e finestra sul fondo con la città che brilla, mobile basso con la TV a destra e una lampada accesa. Nel film: `FILL 0,3`, `ESPO 1,5` (è buia di proposito).
`H.S.hotel.update(t, { polizia, tv, tvK, lampada, buio })`
| opzione | valori | effetto |
|---|---|---|
| `polizia` | 0…1 | lampeggio rosso/blu della polizia da fuori (luci vere + tende che si accendono). **A 1 abbaglia la faccia: usare 0,33** |
| `tv` | `'codice'` (predefinito: l'elenco dei file che si trasferiscono) · `'bianco'` · `'buio'` (TV spenta) · `'nessuno'` (schermo nascosto) | cosa mostra la TV |
| `tvK` | 0…1 | luminosità della TV |
| `lampada` | 0…1+ | la lampada sul mobile |
| `buio` | 0…1 | 1 normale; 0 = tutto spento (resta solo la polizia) |

Ancore: `letto_bordo [-1,0.26,-0.22]` (ry π: seduti sul bordo del letto, guardano la TV) · `letto_bordo_s [-1.35,…]` · `letto_cuscini [-1.5,0.3,0.15]` (ry π/2) · `tv_davanti [0.4,0,-0.5]` (ry π) · `finestra [-0.95,0,-1]` (ry π) · `porta [1.45,0,0.55]` (ry −π/2) · `centro [0,0,0.2]`. Oggetti del set: `H.S.hotel.tv / chiavetta / schermo / rossa / blu`.
Inquadratura che funziona (il ragazzo che si volta verso la polizia, luce rossa sulla faccia): `C_([-0.05,0.92,-0.95],[-1,0.7,-0.2],52)` → `C_([-0.25,0.9,-0.85],[-1,0.7,-0.25],48)` con `polizia: 0.33`.

## `studio97` — lo studio di Dundee, 1997 (solo gruppo A: `SETS.studio97`)

Stanza d'ufficio (x ±2,0 · z da −1,6 a 1,4 · alta 2,0): pareti a intonaco chiaro, moquette grigia neutra, finestra sul fondo (x da −0,5 a 0,9, con la pioggia e i tetti), mappa «LA CITTÀ» e orologio sul fondo, lavagna col cartello «POLIZIA» e uno schema sulla parete sinistra, scaffale con le scatole dei giochi sulla parete destra (4 ripiani), tre scrivanie di legno chiaro (x −1,35 / −0,35 / 0,65, piano a 0,42) con un computer a tubo ciascuna e tre sedie azzurre, un tavolo scuro a destra con un vaso e due tazze. Nel film: `FILL 0,5`, `ESPO 1,25`.
`H.S.studio97.update(t, { luce, monitor })`: `luce` 0…1+ (neon e luce della finestra), `monitor` 0/1 (schermi accesi: il codice scorre, uno mostra un gioco visto dall'alto con le auto che scappano).
Ancore: `sedia1 / sedia2 / sedia3` (`[x,0.26,-0.75]`, ry π: seduti alla scrivania, di spalle alla camera) · `sedia1_fronte / …2_fronte / …3_fronte` (ry 0: seduti rivolti alla camera) · `lavagna [-1.45,0,-0.1]` (ry π/2) · `tavolo [0.8,0,0.1]` (ry π/2) · `centro [0,0,0.6]` · `scaffale [1.55,0,0.5]` (ry π/2).
Sviluppatori che scrivono: `H.su('a_dev1','studio97','sedia1',{ seduto: true, mira: { S: {p, forma}, D: {p, forma} } })` con le mani sulla tastiera (vedi `dev()` in `cap/a.js`). Camere provate (tutte buone): larga `C_([0.1,1.0,2.3],[0,0.75,-1.4],50)`, dall'alto `C_([0,1.7,1.3],[0,0.5,-1],58)`, bassa di lato `C_([-0.95,0.5,-0.2],[-0.4,0.35,-0.8],52)`.

## `lord` — la Camera dei Lord (solo gruppo A: `SETS.lord`)

Aula (x ±2,8 · z da −3,4 a 2,8 · alta 2,6): pannelli di quercia scura, vetrate a quadretti colorati con una corona, tre file di panche di pelle rossa per lato su gradini, il woolsack (sacco di lana rosso), il trono in fondo, un tavolo, lampadari a candele con la fiamma che oscilla, fasci di luce e polvere. Nel film: `FILL 0,4`, `ESPO 1,2`.
`H.S.lord.update(t, { luce, polvere, raggi })`: `luce` 0…1+, `polvere` 0/1, `raggi` 0…1 (i fasci dalle vetrate).
Ancore: `centro [0,0,0.6]` · `woolsack [0,0.26,-1.95]` (seduti, ry 0) · `trono [0,0.34,-2.85]` · `tavolo [0,0,-0.85]` · `tavolo_davanti [0,0,0]` (ry π) · `corridoio_in_fondo [0,0,0.4]` (ry π) · `corridoio_vicino [0,0,1.6]` (ry π). Panche: `sx{k}_{i}` e `dx{k}_{i}` (k = fila 0…2 dal corridoio verso il muro, i = posto 0…9 dal fondo al fronte; `sx` sta a −x con ry π/2, `dx` a +x con ry −π/2; x = ±(1,2 + 0,58·k), z = −2,1 + 0,44·i, gradino y = 0,14·k): seduti a y = gradino + 0,26; con il suffisso `_su` (`sx1_4_su`) è lo stesso posto ma in piedi, coi piedi sul gradino.
Un lord che si alza a parlare si vede in faccia con la camera dal lato del presidente: `C_([0.9,0.95,-1.3],[-1.2,0.75,-0.3],36)` → `C_([0.7,0.9,-1],[-1.2,0.75,-0.3],34)`.

## Altri oggetti (gruppo A, in `sets/gta_a.js`, stesse regole degli altri: base a y = 0)
| funzione | cosa | metodi |
|---|---|---|
| `cartella(testo = 'CAUSA', { colore, larg, lung })` | cartella di cartone con l'etichetta, sul tavolo | `g.larg`, `g.lung` (un timbro premuto sopra lascia l'impronta a y ≈ 0,0105) |
| `scatoloneLicenziato()` | lo scatolone di chi se ne va: cartone aperto con una tazza, una pianta e una cornice che sporgono | |
| `piedistallo()` | piedistallo nero lucido con l'anello d'oro, per un solo oggetto in luce forte (cima a y = 0,5) | |
| `bottoneRosso()` | il bottone rosso con la cupola lucida (cima a y ≈ 0,05 sul tavolo, scala 1,2 nel film) | `g.premi(k)` 0 = su … 1 = giù · `g.luce(k)` lo fa brillare |
| `leggio()` | leggio di legno col piano inclinato | |
Pugno sul bottone: il pupazzo dev'essere vicino (`dz: 0.08` dietro il tavolo, bottone a z = −0,4) e la mano mira a `TAV + 0,05`: da più lontano il braccio non arriva e il pugno resta in aria.

## Lezioni sulle luci (15/12), valgono per tutti i set
- Un metallo o un oggetto lucido che guarda la camera nell'angolo di riflessione di una luce dà valori HDR enormi, e il bagliore (soglia 1,0) mangia l'inquadratura (il disco bianco a tutto schermo). Si evita con `rough ≥ 0,45` e `metal < 0,2` (con `metal ≥ 0,2` `pbr()` aggiunge la luce d'ambiente dei metalli). `disco()` ora è così; le cornici di `pannello()` hanno `rough 0,5`; le scatole del muro del banco `rough 0,55`.
- `banco` con `muro > 0`: un faro stretto (`luceMuro`, cono 0,42, intensità 60) illumina il muro dall'alto; prima inondava il tavolo e bruciava i giornali.
- Luci della polizia sull'hotel: a 1 bruciano la faccia, usare 0,33.
