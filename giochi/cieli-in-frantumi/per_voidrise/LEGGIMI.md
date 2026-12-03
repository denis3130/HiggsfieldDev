# Le arene di «Cieli in frantumi» dentro Voidrise

Le 14 arene 3D di Cieli in frantumi, rifatte per three.js **r128** (quello di Voidrise), in un pacchetto da mettere
accanto alla pagina del gioco. Le arene restano scritte una volta sola, in `../js`: qui cambia solo come vengono unite.

| Cosa | A cosa serve |
|---|---|
| `pacchetto/` | **Il pacchetto**: in Voidrise si copia così com'è nella cartella `arene/`, accanto a `index.html`. |
| `pacchetto/arene_cieli.js` | Un file solo (1,4 MB): si carica con `<script>` dopo `three.min.js` e crea l'oggetto globale `VoidriseArene`. |
| `pacchetto/assets/` | Le 83 immagini che le arene caricano (8,9 MB, webp). |
| `pacchetto/miniature/` | Le 14 carte del menu (480×300), fatte con la camera di Voidrise a 8 m. |
| `voidrise.patch` | Le modifiche a Voidrise fatte e provate qui sulla versione GitHub (vedi sotto). |
| `costruisci.mjs`, `ingresso.js`, `stile_r128.js`, `asset_usati.json` | Come si rifà il pacchetto. |
| `prova.html` | Un'arena da sola con la camera di Voidrise: `prova.html?id=neon&dist=6.5&x=0` (`?id=elenco` le elenca). |
| `anteprima_in_voidrise.jpg` | Come devono venire dentro Voidrise: le 14 arene a inizio lotta, un K.O. e il dopo. |

Le arene, nell'ordine del menu di Cieli: tetti, saline, cascata, rovine, deserto, foresta, montagne, lanterne,
caldera, faro, neon, abisso, cielo, giardino. Sei hanno lo stesso id di un'arena di Voidrise (cascata, rovine,
montagne, tetti, foresta, deserto): nel menu prendono il suo posto e tengono il suo nome. Le altre otto si
aggiungono in fondo con i nomi di Cieli (Saline di Cristallo, Gola delle Lanterne, Caldera di Brace, Faro della
Tempesta, Viale dei Neon, Abisso di Corallo, Il Cielo Spezzato, Giardino dei Petali).

## L'API

```js
VoidriseArene.versione            // es. "2026-12-03 (27eb62a)": data e commit delle arene
VoidriseArene.elenco              // [{ id, nome, descrizione, coloreTema, miniatura }]
const a = VoidriseArene.crea(id)  // { id, gruppo, nebbia, sfondoHex, luci, pronta, aggiorna, impatto, azzeraImpatti, dispose }
VoidriseArene.aspetta(a, ms)      // Promise: true quando i dipinti sono arrivati; false dopo ms o se un'immagine non arriva
VoidriseArene.ordineTrasparenti(camera)   // il confronto per renderer.setTransparentSort
```

Coordinate in metri come in Voidrise: suolo `y = 0`, lottatori sul piano `z = 0`, camera verso `-z`.
Facoltativi, da mettere prima dello script: `window.VOIDRISE_ARENE_CARTELLA = 'arene/'` (se lo script è scritto
dentro la pagina e non ha un `src`) e `window.VOIDRISE_ARENE_RISOLVI = (url) => url` (per servire le immagini da un
altro posto). Senza, le immagini si cercano accanto a `arene_cieli.js`.

## Come si usano (le regole che servono)

1. **WebGL2.** Le immagini delle arene sono texture sRGB (`SRGB8_ALPHA8`): senza WebGL2 i colori verrebbero
   sbagliati, quindi lì si resta sullo sfondo dipinto (`RD_ARENE` nella patch).
2. **Una volta sola**, dopo aver creato renderer e camera:
   `renderer.setTransparentSort(VoidriseArene.ordineTrasparenti(camera))`. Rifà l'ordine dei veli trasparenti
   come in r160 solo per i pezzi delle arene; gli oggetti di Voidrise restano nell'ordine di prima.
3. **Mettere in scena un'arena:** `scene.add(a.gruppo)`, `scene.fog = a.nebbia`,
   `renderer.setClearColor(a.sfondoHex ?? 0x000000)`, `camera.far = 1000` (le arene arrivano lontano; con lo sfondo
   dipinto Voidrise usa 60). Niente sfondo dipinto né foglie: l'arena è tutto intorno.
4. **A ogni disegno:** `a.aggiorna(dt, t)`, in secondi, con un orologio dell'arena: parte da 0 quando l'arena entra
   in scena e avanza al massimo di 0,1 s per fotogramma, come in Cieli (dopo uno scatto lungo non salta).
5. **K.O.:** `a.impatto(x, y + 0.8, 1)` con la posizione di chi cade (in metri): crepe nell'aria dietro i lottatori,
   polvere e detriti, come in Cieli. **A ogni partita nuova:** `a.azzeraImpatti()`.
6. **Cambio d'arena:** `a.dispose()` prima di crearne un'altra (la toglie dalla scena e libera forme, materiali e
   texture); poi `scene.fog = null` e il colore di pulizia di prima.
7. **Prima di combattere** si aspettano i dipinti (`aspetta`), altrimenti compaiono a partita iniziata. Nella patch:
   la VS aspetta il caricamento; l'allenamento parte subito se l'arena è già pronta, altrimenti scrive
   «Caricamento dell'arena…» e parte appena arriva.
8. **Le luci restano quelle di Voidrise.** Le arene hanno le loro luci per i lottatori (`a.luci`), ma usarle
   cambierebbe l'aspetto dei lottatori da un'arena all'altra: serve il permesso di Denis. Per lo stesso motivo i
   detriti del K.O. sono un po' più scuri che in Cieli (li illuminano le luci di Voidrise): voluto.
9. **Le immagini si leggono da file accanto alla pagina:** serve http(s). Da `file://` Chrome le blocca (le arene
   leggono anche i pixel di qualche immagine): i test di Voidrise girano con `--allow-file-access-from-files`.

## La patch per Voidrise (`voidrise.patch`)

Fatta sulla versione GitHub di Voidrise (`claude/cool-fermi-fkx4iq`, commit 8e47f0c, 13/11). Il Voidrise vero è
più avanti: la patch è il riferimento, le stesse cose vanno rifatte dove il codice ora è diverso.

- `src/d_render.js`: `CIELI` (l'arena in scena), `renderArena(id)` (la mette in scena e aspetta i dipinti; un id
  che il pacchetto non ha = lo sfondo dipinto), `renderArenaReady(id)`, `rdArenaKO(x, y)`; in `renderFrame` l'arena
  si aggiorna col suo orologio e lo sfondo dipinto e le foglie non si disegnano; `setTransparentSort` in `renderInit`.
- `src/f_fx.js`: al K.O. anche `rdArenaKO(e.x, e.y)` (gli eventi hanno x e y in mm).
- `src/u9_bridge.js`: `bridgeWarm` e `bridgePreload` per tutte le arene del pacchetto (subito se l'arena è pronta,
  altrimenti dopo i dipinti); l'elenco delle arene del menu unito a quello del pacchetto, ognuna con la sua miniatura.
- `src/u5_play.js`: l'allenamento aspetta l'arena (vedi sopra); le carte usano la miniatura. Con 14 arene la riga
  delle carte non sta più nello schermo: scorre di lato (dito, rotella, trackpad), le frecce e il controller la seguono
  una carta alla volta (`arenaRow`, `arenaInView`), su da «Conferma» si torna all'arena scelta, e i bordi sfumano dove
  ci sono altre carte (`src/u_style.css`, `.arCards`). Senza pacchetto le sei carte restano centrate come prima.
- `src/z_main.js`: `renderArena`, `renderArenaReady`, `CIELI`, `arenaInView` e `AR_SEL` in `window.__VF` per i test.
- `build.py`: `<script src="arene/arene_cieli.js"></script>` dopo three, solo se la cartella `arene/` c'è (senza,
  il gioco funziona come prima con lo sfondo dipinto). `tools/make_play.py`: copia `arene/` anche in `play/` (e la
  toglie se non c'è più), e il nome della cache del service worker cambia anche quando cambiano le arene (prima
  seguiva solo la pagina). Fuori rete restano le arene già viste: le immagini si tengono la prima volta che servono,
  non tutte all'installazione.
- `tests/`: `--allow-file-access-from-files` in `run.py`; in `lib.js` `arena3D()` (la cascata 3D caricata una volta,
  in tempo reale) e `until(cond)`; `ui_flow`, `menu`, `touch`, `ui_menu` e `ui_touch` caricano prima la cascata;
  `ui_flow` controlla le 14 carte con le miniature, la riga che segue le frecce fino all'ultima carta e un'arena mai
  vista sia dalla VS sia dall'allenamento; `ui_layout` porta ogni carta nella parte visibile della riga prima di
  misurarla.

**Pubblicare:** `index.html` di Voidrise pesa già 13 MB e un artifact accetta al massimo 16 MB per file, quindi le
arene vanno pubblicate come file a parte: la pagina più la cartella `arene/` (98 file, 11 MB).

## Le prove fatte qui (Chrome senza scheda video, SwiftShader)

- **Fedeltà:** tutte e 14 le arene identiche pixel per pixel tra Cieli (three r160) e il pacchetto (r128) con quattro
  camere di Voidrise (vicina 6,5 m, lontana 9,6 m, a destra, a sinistra): differenza media massima 0,02 su 255.
- **Dentro Voidrise** (versione GitHub con la patch): tutte e 14 caricano in 0,5-1,7 s, una partita intera con
  inizio, colpi, K.O. con crepe e detriti e dopo il K.O.; nessun errore in console.
- **Peso** (`strati` = quante volte, in media, viene dipinto ogni pixel; sfondo dipinto 1,1):
  montagne 1,1 · tetti 1,3 · rovine 1,4 · giardino 1,4 · deserto 1,4 · cielo 1,5 · abisso 1,6 · foresta 1,6 ·
  lanterne 1,8 · faro 1,8 · saline 2,0 · caldera 2,2 · cascata 2,3 · neon 3,7 (lì il 45% dei pixel ha 4 strati o più).
  Il JavaScript delle arene costa meno di 0,02 ms a fotogramma e three ne spende 0,2-0,5 per mandarlo alla scheda
  video; 65-74 chiamate di disegno (sfondo dipinto 63) e 120-196 mila triangoli coi lottatori (83 mila).
  (In Saline, in fondo alla passerella a destra, poche centinaia di pixel vengono dipinti più di 200 volte: le assi
  che si allontanano finiscono una sopra l'altra. Pesa poco; si può alleggerire nel codice dell'arena, anche per Cieli.)
- **FPS qui:** 30 con lo sfondo dipinto, 7-12 con le arene 3D. Non è il numero del telefono: qui la scheda video la
  imita il processore, e gli shader delle arene (luci, nebbia, acqua) gli costano molto più del quadro dipinto.
  Il numero vero si legge sul telefono con `?fps=1` («FPS · sim · disegno»).
- **Test di Voidrise** (i 42 comandi di «Build e test» in `docs/HANDOFF.md` e `docs/HANDOFF-UI.md`, più `play_check`
  e `viewer_check`), con la patch e il pacchetto: 518 prove, tutte passate, compresi `ui_layout` a 640×360, 844×390,
  1280×720 e 1920×1080 e `ui_flow` con la riga delle arene che scorre; `play_check` passato, anche fuori rete.
  `viewer_check` (viewer.html e viewer_kael.html) fallisce allo stesso modo anche sul Voidrise originale senza la
  patch: in console ci sono i messaggi del driver grafico simulato («GPU stall due to ReadPixels»), quindi non
  dipende dalle arene.
- **Telefono simulato** (915×412 e 640×360, tocco vero): il dito fa scorrere la riga delle arene senza sceglierne
  una, un tocco su una carta la sceglie e porta alla VS.

## Se il telefono non tiene i 60 FPS

In ordine, dal meno visibile:
1. Risoluzione della lotta: Voidrise disegna a `min(devicePixelRatio, 2)`; con un'arena 3D si può scendere a 1,5
   (`renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))` quando l'arena entra in scena, e di nuovo 2 quando
   esce). Sui telefoni con densità 2 o più sono il 44% di pixel in meno; si vede appena.
2. Le arene più pesanti sono Neon (riflessi e veli di foschia), Cascata (acqua e spruzzi) e Caldera: lì si possono
   togliere veli trasparenti, ma cambia l'aspetto, quindi solo col permesso di Denis.

## Rifare il pacchetto

```bash
cd giochi/cieli-in-frantumi/per_voidrise
npm install --no-save esbuild@0.24.2
node costruisci.mjs     # → pacchetto/: arene_cieli.js, assets/ (le immagini di asset_usati.json), miniature/
```

`stile_r128.js` prende il posto di `js/stile.js` e rende r128 uguale a r160 dove le arene se ne accorgono: colori
convertiti da sRGB a lineare; texture sRGB col formato interno `SRGB8_ALPHA8`; i pezzi di shader di r160
(`colorspace_fragment`, `vFogDepth`) tradotti in quelli di r128; luci divise per π come in r160; `InstancedMesh` mai
tagliate fuori dalla camera; `removeFromParent` e `applyQuaternion`; `forceSinglePass`; `LatheGeometry` di r160 (le
normali vengono dal profilo). La nebbia resta la `THREE.Fog` di r128 col colore scritto (r160 la passa in sRGB).
Le immagini dei dipinti di Voidrise non si toccano.
