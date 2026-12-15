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
