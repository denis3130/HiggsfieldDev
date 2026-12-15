# Set del gruppo B: `tribunale` e `podio` (CONDIVISI), `negozio`, `corte`

File: `sets/gta_b.js`. Tutto in **scala giocattolo** (un adulto è alto ~1,0 m: testa a 0,87–0,91, spalle a 0,66–0,70, portata del braccio 0,27 m; sedute a 0,26, tavoli a 0,42, porte a 1,3). Ogni set è una funzione `async setX()` → `{ scene, update(t, opzioni), ancore }`; `update` è una funzione pura di `t` e delle opzioni, quindi la **inquadratura deve chiamarlo dentro `prep`** (film.js non lo chiama).

## Come farsi un'istanza propria (gruppi A, C, D)

```js
import { setPodio, setTribunale, TONO as TB, FILL as FB, ESPO as EB } from '../sets/gta_b.js';
export const SETS = { podio_c: setPodio, tribunale_c: setTribunale };      // un'istanza = una scena Three.js tutta tua
export const TONO = { podio_c: TB.podio, tribunale_c: TB.tribunale };
export const FILL = { podio_c: FB.podio, tribunale_c: FB.tribunale };
export const ESPO = { podio_c: EB.podio, tribunale_c: EB.tribunale };
```
Poi `H.S.podio_c.update(t, {...})` e `su('nome', 'podio_c', 'leggio', …)`. Se aggiungi oggetti tuoi alla scena di un'istanza (`H.S.podio_c.scene.add(x)`), accendili e spegnili con `H.PRIMA.push(() => { x.visible = … })` (film.js stacca tutto a ogni fotogramma e poi lancia i PRIMA).

## 1. `tribunale` — `update(t, { stile, martello, luce, corte9, fronte })`

Interno: x −4,1…4,1 · z −4,9…4,5 · altezza 2,8. Macchina sempre dentro x ±3,9, z −4,7…4,3, y 0,2…2,6 (un adulto in piedi ha la testa a 0,91 sopra il suo pavimento: 1,26 sulla pedana del giudice). Il banco del giudice sta in fondo (z −3,5), la giuria a sinistra (x −3), il banco dei testimoni a destra (x +2,7, z −3,3), tre finestre sulla parete destra con il sole (ombre vere), le panche del pubblico davanti (z 1,3…3,2).

| opzione | valori | effetto |
|---|---|---|
| `stile` | `'usa'` (default, legno caldo, pelle marrone, moquette bordeaux, bandiere) · `'uk'` (legno scuro, pelle verde, moquette verde, niente bandiere) | tribunale americano / britannico |
| `martello` | `k` da 0 a 1 (fuori da 0..1 il martello è fermo sul blocco) | il giudice batte **due colpi**: il primo a `k = 0,5`, il secondo a `k = 0,66`. Per battere a un tempo `T` con durata `D = 1,2 s`: `k = (t − (T − 0,5·D)) / D` (secondo colpo a T + 0,19 s) |
| `luce` | 0…1 (default 1) | luminosità generale (anche i fari e i raggi del sole) |
| `corte9` | `true`/`false` | **Corte Suprema**: nove poltrone di pelle nera su pedana a ventaglio, sipario rosso, colonne di marmo; spariscono banco del giudice, sigillo, bandiere, martello |
| `fronte` | `false` toglie la parete d'ingresso | per mettere la macchina fuori dalla sala (z > 4,5) |

`S.tribunale.martelloMano(k)` → punto 3D del manico: dà la mano al giudice con `mira: { S: { p: S.tribunale.martelloMano(k), forma: 'pugno' } }` (provato: il pugno stringe il manico).

### Ancore (`su(nome, 'tribunale', 'ancora', o)`)

*Sedute* (y = quota della seduta → `{ seduto: true }`):

| ancora | dove | `ry` (guarda) |
|---|---|---|
| `giudice` | dietro il banco, su pedana 0,35 (x 0, z −4,0) | 0 (verso la sala) |
| `testimone` | banco dei testimoni (x 2,7, z −3,3, y 0,41) | −π/2 + 0,3 |
| `tavoloA`, `tavoloA2` | tavolo di sinistra (x −1,82 / −1,08, z −0,45) | π (guarda il giudice) |
| `tavoloB`, `tavoloB2` | tavolo di destra (x 1,08 / 1,82, z −0,45) | π |
| `imputati0…2` | recinto a destra (x 2,85 / 3,25 / 3,65, z −0,85, y 0,36) | π |
| `giuria0…5` | prima fila, a sinistra (x −3,0, z −3,65 → −1,45, passo 0,44) | π/2 (guarda +x, verso la sala) |
| `giuria6…11` | seconda fila sul gradino (x −3,58, y 0,41) | π/2 |
| `pubblico0…47` | panche: indice = fila·12 + blocco·6 + posto. Righe z = 1,30 · 1,94 · 2,58 · 3,22; blocco sinistro x = −2,9 … −0,9, destro x = 0,9 … 2,9 (passo 0,4) | π (guarda il banco) |
| `corte0…8` | solo con `corte9:true`: x = −2,48 … 2,48 (passo 0,62) su pedana (y 0,71), a ventaglio | verso il centro |

*In piedi* (y = pavimento → niente `seduto`):

| ancora | dove | `ry` |
|---|---|---|
| `leggio` | davanti al leggio al centro (0, 0, −1,58): **l'avvocato che parla al giudice** (di spalle alla sala) | π |
| `banco` | sulla pedana davanti al banco del giudice (0, 0,35, −3,0) | π |
| `ingresso` | in fondo alla sala davanti alla porta (0, 0, 4,1) | π |
| `martello` | punto del blocco del martello (−0,2, 0,75, −3,8) | solo posizione |

Inquadrature **provate** (a figura intera, niente teste/muri): campo largo dal fondo `C_([0,1.3,3.6],[0,0.7,−3.0],50)`; primo piano martello `C_([−0.2,1.0,−0.6],[0.2,0.75,−3.6],40)` → `C_([0.4,1.1,−0.6],[0,0.75,−3.6],40)`; corte9 frontale `C_([−1,1,3.8],[0.4,0.8,−3],50)`; giuria in stile uk `C_([3.6,1.2,0.5],[−3,0.5,−2],55)`; panche del pubblico `C_([−2.2,1.3,2.4],[−1.6,0.7,0],50)`.
Cautele: i pupazzetti seduti nelle panche mostrano testa e spalle sopra lo schienale (0,62); la camera non deve stare a meno di 0,3 m da una testa. Con `corte9:true` restano visibili tavoli, panche e balaustra (sono davanti alla pedana).

## 2. `podio` — `update(t, { flash, vuoto, luce, alo, chiave })`

Conferenza stampa: pedana x −4…4, fondale blu-notte a rombi a z −2,6 (nessuna scritta, nessun logo), **leggio a z −1,3** con nove microfoni (schiuma, canna, fascia colorata), due bandiere generiche (blu con fascia dorata, bordeaux con rombo), la **folla dei fotografi a z 1,6…3,4** (guarda il leggio, braccia alzate con le macchine), luci delle telecamere sfocate e spie rosse in fondo (z ≈ 4,1…4,7).

| opzione | valori | effetto |
|---|---|---|
| `flash` | 0…1 oppure `fn(t) → 0..1` | quanti fotografi scattano (a **raffiche**, non a caso): 0 niente · 0,5 buoni scatti · 1 pioggia continua. È anche la luce bianca che balena sul leggio e sulla faccia di chi parla |
| `vuoto` | `true` | leggio vuoto: niente fogli, bicchiere, spie dei microfoni («nessun commento») |
| `luce` | 0…1 | luminosità generale |
| `alo` | 0…1 (default 1) | quanto si vedono gli aloni dei flash. **1** nei controcampi sulla folla; **0,1** nel campo largo dalle spalle dei fotografi (da dietro i flash non si vedono, si vede solo la luce sul leggio) |
| `chiave` | 0…1 (default 1) | moltiplicatore del faro che cade su chi parla al leggio: **0,3 per chi ha la pelle molto chiara** (la senatrice: con 1 la testa si brucia e sparisce la faccia) |

Ancore: `leggio` = (0, 0, −1,58) `ry 0` → il pupazzetto sta **dietro il leggio** e guarda +z (si vedono testa e spalle sopra il leggio; le mani si possono appoggiare con `mira` a (±0,15, 0,56, −1,45)). `fotografi` = (0, 0, 2,6) `ry π` (un pupazzetto tra i fotografi, guarda il leggio).

Inquadrature **provate**: campo largo dalle spalle dei fotografi `C_([0.5,1.15,4.4],[0,0.7,−1.3],42)` → `C_([0.1,1.15,4.0],…)` con `alo: 0.1` (silhouette scure in primo piano, leggio illuminato al centro; la macchina non deve scendere sotto z = 4 perché la prima fila è a z 3,4); controcampo dal leggio sulla folla `C_([0.3,0.9,−1.0],[0,0.85,2.4],50)` con `flash: 0.9`; **leggio vuoto con i microfoni in primo piano** `C_([0.35,0.78,−1.95],[0,0.8,2.4],36)` → `C_([−0.1,0.78,−1.8],…)` con `vuoto: true, flash: 0.9` e `{ dof: 0.4 }`. Per il leggio dal davanti (pozzo dei fotografi) la macchina sta a z ≈ 1,3 (davanti alla folla).

Il pavimento è nero lucido: i riflessi sono tenui; il fondale e le bandiere si vedono bene con `luce: 1`.

## 3. `negozio` — `update(t, { sgombero, vuoto, luce, gta })`

Negozio di videogiochi anonimo (nessun marchio, nessuna copertina vera): interno x −3,2…3,2 · z −3,2…2,8 · altezza 2,1 (macchina dentro x ±3,0, z −3,0…2,6, y 0,25…2,0). Scaffali a muro di scatole colorate generiche: tre moduli da 2 m sul fondo (z −3,2: il centrale ha le scatole «GTA» gialle e nere), uno a sinistra (x −3,2); due cestoni al centro; il **bancone con la cassa a destra** (x 1,3…3,0, z −0,75…−0,25); il **carrello a sinistra** (x −1,3, z −2,1) dove finiscono le scatole ritirate; la parete d'ingresso ha vetrata e porta (fuori: giorno chiaro). Pannelli luminosi al soffitto.

| opzione | valori | effetto |
|---|---|---|
| `sgombero` | 0…1 (usa `EA.inOutCubic(K(t, t0, t1))`) | le 21 scatole «GTA» del modulo centrale spariscono una dopo l'altra (in ordine sparso) e riempiono il carrello |
| `vuoto` | 0…1 | toglie anche una parte delle altre scatole di tutti gli scaffali (0 = pieni, 1 = scaffali nudi) |
| `luce` | default 1 | luminosità generale |
| `gta` | 0 o 1 (default 1) | 0 = le scatole centrali non hanno la scritta (sono come le altre) |

`S.negozio.carrello` è il gruppo 3D del carrello (il set lo restituisce insieme a `scene`, `update`, `ancore`).

### Ancore (in piedi, `su(nome, 'negozio', 'ancora', o)`)

| ancora | dove | `ry` |
|---|---|---|
| `scaffale` | davanti al modulo centrale (0, 0, −2,5) | π (guarda il fondo) |
| `scaffale_s`, `scaffale_d` | davanti ai moduli laterali (±1,9, 0, −2,5) | π |
| `cassa` | **dietro il bancone** (2,3, 0, −1,05): il commesso | 0 (guarda la sala) |
| `bancone` | davanti al bancone (2,1, 0, 0,1): il cliente | π |
| `carrello` | accanto al carrello (−1,3, 0, −1,7) | π |
| `ingresso` | verso la porta (1,4, 0, 2,5) | π |

Inquadrature **provate** (niente teste, niente muri): scaffali da lontano `C_([-0.4,0.95,1.4],[0.2,0.75,-2.5],52)` → `C_([0.2,0.9,0.9],[0.1,0.75,-2.5],50)`; lo sgombero con il commesso alla cassa `C_([-0.5,1.0,1.4],[-0.4,0.7,-2.4],50)` → `C_([-0.2,0.95,0.7],[-0.5,0.7,-2.4],48)`; il carrello da vicino (senza persone davanti) `C_([-2.4,0.8,0.2],[-1.3,0.5,-2.0],44)` → `C_([-1.9,0.75,-0.4],[-1.3,0.5,-2.0],42)`; commesso e ragazzino al bancone `C_([-0.3,0.95,-0.3],[2.2,0.55,-0.45],48)` → `C_([0.4,0.9,-0.3],[2.2,0.55,-0.45],44)` (commesso su `cassa`, cliente su `bancone`). Le etichette sopra il carrello vanno a y mondo 0,6 (più su finiscono sotto la linea del tempo).

## 4. `corte` — `update(t, { ora, luce, folla })`

La Corte Suprema, **esterno**: facciata neoclassica di marmo bianco tutta liscia (nessuna scritta, nessuna statua), scalinata larga di 14 gradini (0,07 × 0,2), otto colonne scanalate, trabeazione e frontone alto fino a y 6, porta di bronzo a z −1,45, ali laterali, bandiera generica, lampioni, alberi, la piazza. Misure: piazza z 3,2…12 · gradini z 3,2 → 0,4 (cima a y 0,98) · colonne a z −0,4 (x −2,8…2,8, passo 0,8).

| opzione | valori | effetto |
|---|---|---|
| `ora` | `'giorno'` (default) · `'sera'` | cielo, sole e nebbia (la sera è arancione, con ombre lunghe) |
| `luce` | default 1 | luminosità generale |
| `folla` | 1 (default) · 0 | la piccola folla sulla piazza (z 5,0…7,6, omini a 1,0 m) che guarda la corte; 0 la toglie |

Ancore (guardano la piazza, `ry π`): `scalinata` (0, 0,49, 1,8: a metà gradinata) · `cima` (0, 0,98, 0,2: il pianerottolo tra le colonne) · `piazza` (0, 0, 4,4).

Inquadratura **provata**: dalla piazza, una gru verso il frontone `C_([0.4,0.5,8],[0,3.6,-0.5],42)` → `C_([0,1.9,6.6],[0,3.9,-0.5],42)` con `ora: 'giorno', folla: 0`.
