# ANCORE_c — i set del gruppo C (`sets/gta_c.js`)

Scala «da pupazzetto» (adulto ≈ 1 m: testa 0,87–0,91, seduta 0,26, tavolo 0,42, porta 1,3, soffitto 2,0). Tutto è una funzione pura di `update(t, opzioni)`.
**`draw()` di film.js NON chiama `update`: ogni inquadratura deve chiamare `H.S.<set>.update(t, opzioni)` dentro il proprio `prep(t, k)`.**

## `casa` — CONDIVISA (soggiorno + cucina, sera/giorno/notte)

```js
// in cap/x.js (qualunque gruppo)
import { setCasa, TONO as TC, FILL as FC, ESPO as EC } from '../sets/gta_c.js';
export const SETS  = { casa: setCasa };      // film.js costruisce UN set per nome (vince il primo gruppo che lo dichiara: a, b, c, d)
export const TONO  = { casa: TC.casa };      // più FILL = { casa: FC.casa } e ESPO = { casa: EC.casa }
// …oppure, se `cap/c.js` la dichiara già (sì, la dichiara), basta usare H.S.casa nelle inquadrature: non serve ridichiararla.
```
Chi vuole una SUA istanza (luci diverse, altro `sera`) la dichiari con un altro nome: `SETS = { casa_b: setCasa }` (e `FILL/ESPO/TONO` con quel nome).
Valori predefiniti: `TONO.casa = { ombre:'#121A2A', luci:'#FFE0B8', forza:0.14 }`, `FILL.casa = 2.3`, `ESPO.casa = 1.6`.

### Stanza
6,8 × 4,8 × 2,0 m: x −3,4…3,4 · z −2,4…2,4 (+z = verso la camera, il lato aperto) · y 0…2,0. Muro di fondo z = −2,4 con la finestra (x −1,21…−0,09, y 0,8…1,58).
Da sinistra a destra: **cucina** (frigo, mobili verdi con piano, lavello, fornelli, pensili, bollitore, frutta) a x −3,2…−1,4 · **tavolo di cucina** al centro-sinistra (x −1,75, z −0,55) con 4 sedie e lampada a sospensione ·
**scrivania** sotto la finestra (x −0,65) con sedia, lampada, tazza, fogli, cornice · **palma** (x 0,42) · **quadri** (x 0,9–1,8) · **libreria** (x 2,7) ·
**divano** giallo girato verso la TV (centro x 1,3, z −1,3; ruotato 0,8 rad) con tavolino, tappeto, lampada a stelo · **TV** sul muro destro (x 3,0, z 0,28), muro destro a righe verde-petrolio con orologio ·
**porta d'ingresso** + attaccapanni sul muro sinistro (x −3,35, z 1,3). Pavimento: parquet; piastrelle in cucina.
Il lato +z è aperto: camera tipica da z ≈ 3,5–4,5 per i campi larghi (la stanza riempie l'inquadratura), da z ≈ 1–2 per i medi.

### `update(t, opzioni)` — tutte le opzioni
| opzione | valori | effetto |
|---|---|---|
| `sera` | 0 (giorno) … 1 (notte), predefinito **0,85** | cielo dalla finestra (monti/casette/lampioni), sole, lampade accese in automatico da `sera ≥ 0,3` |
| `lampade` | `null` (auto) o 0…1 | forza di lampada a stelo e lampada a sospensione |
| `luceSole` | 0…1 | 0 = niente sole/raggio dalla finestra |
| `portatile` | `'tavolo_b'` (predefinito) · `'tavolo_a'` · `'scrivania'` · `null` | dove sta il portatile (lo schermo guarda verso chi lo usa) |
| `schermo` | `'lettera'` · `'sito'` · `'commenti'` · `'posta'` · `'buio'` · `'nessuno'` (nasconde il portatile) | contenuto dello schermo |
| `scrivi` | 0…1 | quanto è già «digitato» (lettera/posta/commenti) |
| `titolo`, `firma`, `url`, `oggetto` | testo | titolo della pagina, firma in fondo alla lettera, barra indirizzi, oggetto della mail |
| `scorri` | px | scorrimento dei commenti (`'commenti'`) |
| `evidenzia` | indice | evidenzia una riga (lettera/commenti) |
| `seme` | numero | cambia il testo finto |
| `tv` | `'nero'` · `'notiziario'` · `'film'` | schermo della TV (notiziario: conduttore + striscia; film: scena colorata). La TV accesa illumina il muro |
| `tvTitolo`, `tvTicker` | testo | titolo grande/ticker del notiziario |

Schermi: niente loghi né marchi (solo scritte generiche). Il testo che compare lo decide chi chiama (`titolo`, `firma`…).

### Ancore (`H.su(nome, 'casa', 'ancora', { seduto: true|false, faccia, guarda, dx, dz, ry })`)
Seduti (`p[1]` = altezza della seduta): `divano_s`, `divano_c`, `divano_d` (tre posti, ry = 0,8 verso la TV), `divano` (= `divano_c`) ·
`tavolo_a` (lato nord, guarda +z, lo schermo del portatile `'tavolo_a'` gli sta davanti) · `tavolo_b` (lato sud, guarda −z, portatile `'tavolo_b'`) · `tavolo_c` (lato sinistro) · `tavolo_d` (lato destro) · `scrivania` (davanti alla finestra, di schiena alla camera, portatile `'scrivania'`).
In piedi: `cucina` (davanti al piano, guarda il muro di fondo), `frigo`, `finestra` (davanti alla finestra), `tv` (davanti alla TV), `porta` (all'ingresso, guarda +x), `centro`, `soglia` (sul bordo aperto, guarda la camera… ry 0 = verso +z).
Chi guarda la TV dal divano: `{ seduto: true, guarda: new H.THREE.Vector3(3.0, 0.5, 0.28) }`.

### Inquadrature che funzionano (camera → bersaglio, fov)
- **Campo largo della stanza**: `C_([-0.2,1.25,4.3],[0.1,0.6,-0.6],46)` → `C_([0.4,1.2,4.0],…)` (si vedono cucina, scrivania, divano e TV).
- **Divano + TV** (TV accesa): da `[-0.4,0.9,0.9]` a `[2.0,0.45,-0.6]`, fov 40.
- **Tavolo con il portatile** (`tavolo_b`, schermo verso la camera da dietro la spalla): da `[-0.6,0.9,1.7]` a `[-1.9,0.4,-0.9]`.
- **Scrivania di schiena** (portatile `'scrivania'`): la testa di chi siede copre lo schermo se la camera è all'altezza della testa: usare una camera alta e laterale (es. `[0.3,1.5,0.4]` → `[-0.65,0.5,-2.0]`) oppure stare di fronte (camera a z −1,3, schermo verso +z).
- **Finestra con il tramonto/alba**: `sera` 0,55 (tramonto) · 0,0 (giorno).
- **TV da vicino**: `[1.6,0.65,0.7]` → `[3.0,0.5,0.3]`.

### Avvertenze
- Il soffitto si vede dal basso nei campi larghi: tenere la camera ≤ 1,4 m e il tilt verso il basso.
- Il muro destro (TV) e la porta a sinistra sono pieni: non c'è nulla fuori dal muro di fondo oltre alla veduta dipinta (si vede solo dalla finestra).
- La polvere (granelli luminosi) è in tutta la stanza: va bene da lontano, da vicino lasciarla.

---
## Gli altri set del gruppo C (non condivisi, ma usabili da tutti con `import { setNY, … }` o `SETS = { ny: setNY }`)

Valori predefiniti: `TONO`, `FILL`, `ESPO` sono esportati da `sets/gta_c.js` con la chiave del set (`TONO.ny`, `FILL.torre`…). Stesse regole di `casa`: **`update` si chiama nel `prep`**.

### `ny` — terrazzo sul tetto di un grattacielo, New York di notte
Pavimento 9,4 × 6,6 (x ±4,7, z ±3,3), parapetto di mattoni sul fondo (z −3,3, alto 0,5), laterali bassi, fronte aperto (z +3,3). Dietro: lo skyline notturno a quattro file (finestre accese, un corridoio più basso verso il centro così si vede lontano), l'Empire State a destra in fondo con le luci rosse che lampeggiano, luna grande. Sul terrazzo: casotto dell'ascensore a sinistra (porta accesa, luce calda), serbatoio di legno a destra, antenna con luce rossa, tre condizionatori, tubo con vapore, tavolino rotondo con due sedie, bicchieri, bottiglia e lanterna, vasi, due festoni di lampadine. Nebbia viola-blu.
`update(t, { lucine = 1, luceCasotto = 1 })`: lampadine dei festoni e luce della porta del casotto (0 = spente), lucine rosse che lampeggiano, vapore, polvere.
Ancore (in piedi, `ry` = verso dove guarda): `parapetto` [0,0,−2,65] ry π (di spalle alla camera, guarda lo skyline), `parapetto_s` (x −1,1), `parapetto_d` (x +1,1) · `tavolo_a` [0,38,0,26,0,9] ry π/2 e `tavolo_b` [1,62,…] ry −π/2 (**seduti**: `seduto: true`, si guardano) · `porta` [−3,35,0,−0,9] ry 0 (davanti al casotto, guarda +x) · `centro` [0,0,0,4] ry π · `bordo` [0,0,2,7] ry 0 (sul bordo aperto, guarda la camera).
Funziona: coppia al parapetto da dietro `C_([-1.0,1.0,0.8],[0,0.65,-2.65],48)`, tavolino `C_([0.3,0.95,2.6],[1.0,0.55,0.9],44)`, veduta dello skyline `C_([-1,1.3,5.5],[14,16,-78],50)` (con l'Empire State) · Avvertenze: i personaggi al parapetto sono piccoli se la camera sta a più di 4 m; la camera non deve superare il parapetto di fondo (z < −3,0).

### `torre` — facciata di un grattacielo di giorno (22 piani) con la strada davanti
Una torre di 22 piani (alta ~39,6 + corona e guglia dorata fino a ~50), facciata di vetro riflettente con lesene e cornicioni, base di pietra con ingresso a porte girevoli, pensilina, bandiera USA sul palo; sulla destra e sinistra altri palazzi; davanti marciapiede, aiuole con alberi, lampioni, idrante, vapore arancione dal tombino, strada a due corsie con 4 auto in movimento (due taxi), strisce pedonali. Cielo azzurro con nuvole, sole alto a sinistra.
`update(t, { piano = 0, attico = null, vento = 1 })`: `piano` 0→1 accende i piani dal basso (la luce dell'ascensore sale: il piano corrente pulsa con un alone); `attico` 0..1 forza l'accensione delle 5 finestre dell'ultimo piano (se nullo si accendono da sole quando `piano ≥ 0,999`); `vento` ondeggio di bandiera e alberi.
Ancore: `ingresso` [0,0,1,9] ry π (davanti alla porta girevole, guarda la camera) · `marciapiede` [−3,4,0,2,2] ry π/2 · `marciapiede_d` [3,2,0,2,4] ry −π/2 · `strada` [0,0,6,5] ry 0. Il set restituisce anche `alto` (39,6) e `piani` (22).
**Usare `{ fill: 0 }` nelle inquadrature della facciata** (il PointLight di riempimento che segue la camera la sbianca). Camera che sale: da `[0,1.2,10]` a `[0,36,10]` guardando `[0, y+2, −1,5]`, fov 62 (3 s). Per i personaggi sul marciapiede: camera `C_([0,1.0,6.8],[0,0.8,1.0],46)`.

### `ufficio_notte` — open space dello studio di sviluppo, di notte
Stanza 9,0 × 6,4 × 2,1 (x ±4,5, z ±3,2, aperta davanti), fascia di finestre sul fondo (x −2,4…2,3) con la città di notte dietro il vetro, **lavagna bianca a sinistra (x −3,45): «12 ORE» poi «6 GIORNI SU 7»**, orologio a muro (x 3,4, y 1,62; lancette ferme sull'ora data, secondi rossi), **calendario a muro (x 3,4, y 0,95)** con la settimana L M M G V S D e le X rosse sui primi giorni, 6 scrivanie in due file (fila a: z −1,55, i pupazzi guardano la camera; fila b: z 0,45, di schiena con gli schermi pieni di codice), lampade da scrivania, glow dei monitor, tazze/lattine/cartone della pizza, distributore dell'acqua (x 4,15), porta a destra (x 4,455, z 1,6), pianta.
`update(t, { ora = null, giorni = 0, lavagna = 1, lampade = 1, schermi = 1, luna = 1 })`: `ora` = ore dell'orologio (numero, es. 23,5; se nullo scorre da 23 con `t`), `giorni` = quante X sul calendario (0…7; con 6 se ne vedono sei), `lavagna` 0..1 disegna le scritte (<0,5 «12 ORE», poi «6 GIORNI SU 7»), `lampade`/`schermi`/`luna` accendono luci, monitor e chiarore della luna.
Ancore (**sedute**, `seduto: true`): `posto_a1…a3` (fila a, x −2,4 / 0 / 2,4, ry 0: guardano la camera) · `posto_b1…b3` (fila b, ry π: di schiena). In piedi: `lavagna` [−2,5,0,−2,65] ry π+0,5 · `finestra` [0,0,−2,6] ry π · `porta` [3,9,0,1,6] ry π/2 · `centro` [0,0,2] ry π · `soglia` · `calendario` [3,4,0,−2,6] ry π.
Funziona: campo largo `C_([0,1.15,5.3],[0,0.75,-1.5],50)`, orologio+calendario `C_([2.0,1.1,-0.5],[3.4,1.3,-3.2],42)`, sopra la spalla di chi lavora a `posto_b2`: `C_([0.3,0.95,2.2],[0,0.55,-0.8],44)`. Le lampade danno chiazze calde sui piani: va bene, ma non avvicinare troppo la camera a una lampada.

### `sandiego` — sede di uno studio al tramonto (San Diego, gennaio 2010)
Edificio basso a due piani color sabbia con due file di vetrate che riflettono il tramonto (alcune finestre accese di giallo), pensilina d'ingresso con porta a vetri e targa **senza scritte**, siepi, sei palme che ondeggiano, aiuola, marciapiede, parcheggio con le righe bianche e sette auto, quattro lampioni, cielo viola-arancione con il sole che tocca le colline (anello di colline lontane), luce arancione radente da sinistra.
`update(t)`: solo animazione (palme, luci delle finestre).
Ancore: `ingresso` [0,0,2,6] ry π · `parcheggio` [−2,0,0,5,2] ry π · `marciapiede` [−5,4,0,3,8] ry π/2 · `marciapiede_d` [5,4,0,3,8] ry −π/2.
Funziona: facciata frontale `C_([2.0,1.4,12.5],[0,2.2,-1],55)` → `C_([-2.0,1.6,11.0],[0,2.4,-1],55)`; laterale bassa `C_([-9,1.1,8],[-1,2,0],50)`; sole e colline `C_([-4,1.0,5.5],[-20,4,-60],55)`. Il parcheggio in primo piano è molto scuro (tramonto): inquadrare l'edificio e le palme, non l'asfalto.


