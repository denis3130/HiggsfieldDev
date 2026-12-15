# «Il lato oscuro di GTA» — regia e divisione del lavoro

Film 3D di 454 s (7:34), 16:9, 30 fps, con la voce di MarcoTrox (vidIQ) già generata e allineata (`assets/parole.json`: 1055 parole
`[inizio, fine, parola, riga]`, `assets/capitoli.json`). Copione con fonti e cautele: `data/youtube/gta_copione.md` (LEGGILO: ogni frase
va illustrata con oggetti, gesti e luoghi che si capiscono al volo). Stile: quello di «E se fossi nato come Guè Pequeno?»
(`scripts/bivio/3d/vite-gue/`): pupazzetti con la faccia disegnata, stanze 3D piene di oggetti, sfondo sfocato, luci forti, camera sempre
in movimento. **Consegna al committente: 16/12 entro le 9:00 ora italiana. Il rendering (3–4 ore) deve partire entro l'1:30 di notte,
quindi tutto il codice dei capitoli deve essere finito e controllato per le 23:30 (ora italiana, `TZ=Europe/Rome date`).**
Se un'inquadratura non si fa in tempo si semplifica (un oggetto in primo piano su un set già pronto), non si salta.

## Cartelle e chi scrive cosa
Il film è `scripts/bivio/3d/vite-gta/` (in `/home/user/lavoro3d/vite-gta` c'è un link). Ogni gruppo scrive SOLO i suoi file:

| chi | file suoi |
|---|---|
| regia (io) | `film.js`, `regia.js`, `index.html`, `film.json`, `voce.py`, `REGIA.md`, `mix_gta.py` no (vedi audio), gli script di rendering |
| personaggi (fork «cast») | `personaggi/*` (tranne `dati/` non va nel commit se enorme: vedi sotto), `sets/pupazzo.js` (solo la tabella `FACCE`), `personaggi/cast.js`, `personaggi/CAST.md` |
| audio (fork «audio») | `audio/*`, `mix_gta.py`, `audio/cue.json`, `audio/licenze.json` |
| gruppo A | `cap/a.js`, `sets/gta_a.js`, `sets/ANCORE_a.md`, `modelli/oggetti_gta_a.py` |
| gruppo B | `cap/b.js`, `sets/gta_b.js`, `sets/ANCORE_b.md`, `modelli/oggetti_gta_b.py` |
| gruppo C | `cap/c.js`, `sets/gta_c.js`, `sets/ANCORE_c.md`, `modelli/oggetti_gta_c.py` |
| gruppo D | `cap/d.js`, `sets/gta_d.js`, `sets/ANCORE_d.md`, `modelli/oggetti_gta_d.py` |

Nessuno modifica i file degli altri (se serve una cosa a un altro gruppo o a me: lasciala scritta in `cap/RICHIESTE.md`, una riga a testa,
oppure se è urgente scrivi al coordinatore con SendMessage). **Nessun fork fa `git commit` o `git push`**: committo io.
I modelli 3D nuovi vanno in `modelli/dati/` con il prefisso del gruppo (`a_…`, `b_…`) per non pestarsi i piedi; `sets/modelli.js` cerca
prima in `vite-gue`, `taxi-ep1`, `taxi-ep2`, `vite-tesla` e poi in `vite-gta/modelli/dati/`.

## Test (da `/home/user/lavoro3d`)
- fotogrammi singoli: `node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --workers 1 --at 12.3,30.1` → `out/vite-gta/stills/t<tempo>.png`
  (Read dell'immagine per guardarla). Al massimo 6–8 fermi immagine per volta e `--workers 1`: la macchina ha 4 core per tutti.
  Se due gruppi provano insieme, usa tempi diversi (i nomi dei file sono i tempi).
- logica senza disegnare (veloce, trova errori di pose e camera dentro la testa): `node rr/render.mjs --film vite-gta --format 16x9 --fps 30 --secco 80:136`
- strisce: `--strip a:b:n --name nomegruppo`.
- il film carica TUTTI i set di tutti i gruppi all'avvio: un errore nel tuo file blocca gli altri. Prima di salvare un cambio grosso
  provalo; non lasciare mai `sets/gta_x.js` o `cap/x.js` con errori di sintassi.
- la fotocamera non deve MAI entrare dentro una testa (`--secco` lo segnala) né dentro un muro/oggetto.

## Regole visive (valgono per tutti)
1. Niente loghi, niente marchi veri, niente copertine o schermate di giochi veri, niente musica di giochi. Le scatole dei giochi sono
   scatole generiche (colori piatti, un riquadro, al massimo la scritta «GIOCO» o «GTA» in carattere nostro). I negozi, le aziende e le
   persone si nominano con **scritte a schermo** (pillole) solo dove la voce li nomina, mai con loghi.
2. Persone vere (Max Clifford, Dan Houser, Leslie Benzies, Hillary Clinton): pupazzetto generico + pillola col nome solo quando la voce lo
   dice; nessuna somiglianza cercata. Chi non è una figura pubblica NON ha nome a schermo: pillole come «Giudice», «Avvocato», «Hacker»,
   «Sviluppatrice».
3. Violenza mai esplicita: niente sangue, niente armi puntate, niente pena di morte mostrata; si usano simboli (cappello e candele, cella,
   martelletto, cartello, nastro del registratore, taxi di notte). Gli omicidi si raccontano con luoghi vuoti e oggetti, mai con scene.
4. Numeri e date a schermo SOLO quelli detti dalla voce (fai un conto alla rovescia o un contatore che sale fino al numero detto).
5. Camera lontana quando ci sono personaggi (corpi interi, come nel video del Guè: si vedono i piedi sul pavimento, mai teste che
   riempiono lo schermo), primi piani solo su oggetti. La camera si muove sempre (A→B) con ease; ogni inquadratura dura 2–6 s; la frase
   lunga si copre con 2–3 inquadrature che raccontano parti diverse (non la stessa immagine ferma).
6. Ogni frase ha un'immagine che la dice senza bisogno della voce (oggetti, gesti, cartelli, un contatore, un calendario). I colpi di scena
   (la frase chiave, il numero) coincidono con un gesto della camera o del personaggio nell'istante della parola.
7. Orologi/calendari/cartelli in scena devono mostrare le cifre dette dalla voce (es. 20 luglio, 3 dicembre, 23 novembre, 12 ore, 6 giorni).
8. Sottotitoli parola per parola in basso e luogo·anno in alto a sinistra li disegna la regia (`film.js`): non toccarli, ma lascia libera
   la fascia bassa (y > 800 px su 1080) e l'angolo in alto a sinistra (x < 700, y < 200) dalle cose importanti.

## Cast (generico, nessuna somiglianza con persone vere) — lo costruisce il fork «cast», nomi FISSI usati in `NOMI`
Caratteristiche per riconoscere subito chi è chi (colori e silhouette diversi, corpi interi): `hacker` (ragazzo ~17, felpa grigia col
cappuccio, jeans), `modder` (giovane con cuffie e felpa verde), `poliziotto` e `poliziotta` (divisa blu scuro, berretto), `pr` (uomo ~55,
completo grigio, occhiali, capelli grigi all'indietro), `dirigente` (uomo ~50, completo blu, cravatta rossa), `dirigente2` (donna ~45,
tailleur bordeaux, portavoce), `avvocato` (uomo ~40, completo nero, barba corta), `avvocata` (donna ~38, tailleur grigio, capelli raccolti),
`giudice` (uomo ~60, toga nera, capelli bianchi, occhiali), `giudice2`, `giudice3`, `giudice4` (diversi: donna, uomo calvo, uomo scuro di pelle;
per i nove giudici della Corte Suprema si mescolano con ricolorazioni), `senatrice` (donna ~55, tailleur blu scuro, capelli corti castani),
`produttore` (uomo ~45, giacca su t-shirt, barba corta), `autore` (uomo ~48, maglietta scura, occhiali, barba grigia), `dev1` (uomo ~30,
lanyard, capelli lunghi), `dev2` (donna ~30, maglione, occhiali, ricci), `dev3` (uomo ~25, felpa), `moglie` (donna ~35, maglione, capelli
lunghi), `commesso` (uomo ~25, gilet da negozio), `donna_a`, `donna_b`, `donna_c` (tre donne ~38/45/55 di Australia, abiti diversi),
`gente_d`, `gente_e`, `gente_f` (comparse con colori vivaci), `lord` (uomo ~70, capelli bianchi, abito scuro), `sindacalista` (donna ~40, giubbotto
giallo), `testimone` (uomo ~35, camicia), `ragazza_fila`, `ragazzo_fila` (adolescenti in coda al lancio), `tassista` (uomo ~45, camicia, cappellino).
Si possono usare anche i generici già fatti per il Guè (`gente_a/b/c`, `intervistatrice`, `papa`: vengono dalla cartella `vite-gue/personaggi/dati`
se `sets/pupazzo.js` li trova lì) e le ricolorazioni `NOMI[nuovo] = ['base', { colori: { maglia: '#…' } }]`. Dove manca un personaggio
si aggiunge a `personaggi/cast.js` (solo il fork «cast») oppure, se è urgente, si usa un generico ricolorato e si lascia la richiesta in
`cap/RICHIESTE.md`. Folle di sfondo: `folla()` e `postiFolla()` di `sets/aiuti.js` (figure semplici istanziate).

## I capitoli (righe della voce) e i gruppi
`assets/capitoli.json` dà `inizio_riga` e `fine_riga` di ogni riga. Le righe: 0 Hook, 1 Introduzione, 2 Cap.1 Dundee 1997, 3 Cap.2 Vice City
2003, 4 Loop 1, 5 Cap.3 Hot Coffee 2005, 6 Cap.4 (Alabama, Bangkok, Corte Suprema), 7 Cap.5 Australia 2014, 8 Invito, 9 Loop 2, 10 Cap.6
le mogli 2010, 11 Cap.7 le «cento ore» 2018, 12 Cap.8 la causa di Benzies 2016, 13 Loop 3, 14 Cap.9 l'hotel 2022, 15 Cap.10 i licenziamenti
2025, 16 Cap.11 il debutto 2026, 17 Chiamata all'azione.

| gruppo | righe | secondi (circa) | compiti |
|---|---|---|---|
| A | 0–4 | 0,4 → 86 | hook, introduzione, Dundee 1997, Vice City 2003, loop 1; set: albergo (camera di notte, c'è già `setAlbergo` in luoghi.js da riusare), `banco` (vuoto scuro con piedistallo/oggetti: serve a tutti), `strada` (giorno/notte, serve a tutti), studio97, lord |
| B | 5–6 | 87,6 → 193 | Cap.3 Hot Coffee e Cap.4 (Alabama, Bangkok, Corte Suprema); set: `podio` (leggio con microfoni e bandiere), `negozio`, `tribunale` (serve a tutti), `corte` (esterno Corte Suprema) |
| C | 7–13 | 194,8 → 328,6 | Cap.5 Australia, invito, loop 2, Cap.6 le mogli, Cap.7 «cento ore», Cap.8 Benzies, loop 3; set: `casa` (soggiorno/cucina con PC e divano con TV), grattacielo/NY, riusa ufficio, lavoro, tv, tribunale |
| D | 14–17 | 330,4 → 454 | Cap.9 l'hotel, Cap.10 licenziamenti, Cap.11 il debutto, chiamata all'azione; set: reparto (stanza di ospedale chiusa), coda al lancio notturna (usa `strada`), torre di soldi; riusa albergo, lavoro, tribunale, banco |

I set condivisi hanno un solo proprietario e vanno consegnati PRIMI (entro 60–75 minuti dall'inizio), con il file `sets/ANCORE_x.md` che dice
come si usano (opzioni di `update`, ancore dei personaggi): `banco`, `strada` (gruppo A), `podio` (B), `tribunale` (B), `casa` (C).
Chi ne ha bisogno e non è ancora pronto fa prima le altre cose del suo capitolo; controlla con `ls sets/ANCORE_*.md` ogni tanto.

## Contratto di un set (`sets/gta_x.js`)
```js
export async function setNome() { const scene = new THREE.Scene(); … return { scene, update(t, o = {}) { … }, ancore: { chiave: { p: [x, y, z], ry } } }; }
export const SETS = { nome: setNome, … };           // i set che il gruppo definisce (nome = chiave in H.S)
export const TONO = { nome: { ombre, luci, forza } }, FILL = { nome: 1.2 }, ESPO = { nome: 1.1 };   // tabelle di luce per set (vedi film.js del Guè)
```
`update(t, opts)` può essere chiamato ogni fotogramma (anche più volte), deve essere una funzione pura di `t` e `opts` (animazioni di luci,
flash, martelletto, televisore…). Le ancore (`p` = posizione del pavimento/seduta, `ry` = verso dove guarda il personaggio: i pupazzetti
guardano +z con ry=0) servono ai capitoli degli altri gruppi: i personaggi si mettono con `H.sta/siede` sulle ancore. Documenta in
`sets/ANCORE_x.md`: opzioni di `update`, ancore, dimensioni della stanza, dove stanno le luci, che inquadrature funzionano.
Ogni set deve avere la sua luce (le luci della scena) e leggersi bene con la lampadina di riempimento della camera (`FILL`).
Verso, scala e unità: metri MA IN SCALA «DA PUPAZZETTO» come nel film del Guè: un adulto è alto circa 1,0 m (la testa sta a 0,87–0,91, le spalle a 0,66–0,70), una sedia ha la seduta a 0,26–0,27, un tavolo/scrivania è a 0,42, una porta è alta 1,3, un soffitto 2,0, un letto ha il materasso a 0,25 (non scalare i set a misure reali: i pupazzetti sembrerebbero formiche; guarda `vite-gue/sets/luoghi.js`, intestazione). I bambini sono alti 0,75.

## Contratto dei capitoli (`cap/x.js`)
```js
import * as H from '../regia.js';
import { SETS, TONO, FILL, ESPO } from '../sets/gta_x.js';
export { SETS, TONO, FILL, ESPO };
export function eventi() { H.e.xxx = H.w('parola', riga, k); … }          // i tempi nominati (prefissa i nomi col gruppo: a_, b_ …)
export function inquadrature() { H.sh(a, b, 'nomeset', H.C_(pos, mira, fov), H.C_(…), ez, (t, k) => { … }, { dof, post, espo, fill, buio, … }); … }
```
`H` (file `regia.js`) espone gli strumenti del film del Guè: `sta/siede/cammina/faccia/bocca/parla/inMano/sopraTesta/pill/bolla/R/T0/F/w/…`
e le liste di scritte `H.luogo(da, a, 'LUOGO', 'ANNO')` (la regia disegna luogo·anno in alto a sinistra e la linea del tempo 1997→2026),
`H.S` (i set), `H.P` (i personaggi), `H.OGG` (oggetti che passano di mano). Leggi l'intestazione di `regia.js`.

## Procedura per i gruppi A–D (leggere prima di cominciare)
**Moduli.** Il tuo `cap/x.js` può esportare: `SETS` (set nuovi: nome → funzione async), `TONO/FILL/ESPO` (luce per set), `GUE` (elenco dei set del Guè da
riusare, costruiti da film.js da `sets/luoghi.js`: `albergo, ufficio, lavoro, tv, ospedale, studio, milano, cortile, palco, teatro, stadio, insegna, vs, studiolo,
aula, parco, cameretta`; li trovi in `H.S[nome]`), `NOMI` (personaggi in più: ricolorazioni `nome: ['base', { colori: { maglia: '#…' } }]`), `async oggetti()` (oggetti che
passano di mano: li metti in `H.OGG`), `eventi()` (i tempi nominati, in `H.e`) e `inquadrature()` (le `H.sh(...)`, `H.luogo(...)`). Un errore in un modulo viene
scritto in console ma non ferma gli altri gruppi.
**Set condivisi.** Il proprietario esporta anche la funzione di costruzione (`export async function setStrada(...)`): se ti servono oggetti tuoi in un set condiviso,
importala (`import { setStrada } from '../sets/gta_a.js'`) e creane una TUA istanza (`export const SETS = { strada_b: setStrada }`) invece di modificare quella
degli altri; se ti basta com'è usa `H.S.strada`. Gli oggetti che aggiungi a un set condiviso vanno tolti/messi con `H.PRIMA.push(() => { … })` (a ogni fotogramma
si riparte da zero: si nascondono tutti i personaggi e gli `OGG`, il resto lo azzeri tu).
**Provare.** Dopo ogni gruppo di inquadrature: `--secco a:b` sul tuo tratto (zero errori), e un `--strip a:b:8 --name s<gruppo>` (una sola immagine con 8 fotogrammi, poco
costosa da guardare) più 2–3 fermi immagine a grandezza piena sui momenti importanti. Guarda SEMPRE: personaggi che bucano la sedia o il pavimento, mani, camera
dentro oggetti, scritte coperte dai sottotitoli, luce troppo scura o bruciata, tempi sbagliati (la cifra/gesto deve coincidere con la parola). La camera dentro una
testa o un muro è un errore grave (il `--secco` segnala le teste).
**Stato.** Tieni aggiornato `cap/STATO_<gruppo>.md` (set pronti, inquadrature fatte con i tempi, cosa manca, problemi): lo leggo per sapere a che punto sei senza interromperti.
**Orari (ora italiana, `TZ=Europe/Rome date`).** Set condivisi pronti con `sets/ANCORE_x.md` entro le 19:15; tutte le inquadrature dei tuoi capitoli scritte entro le 22:30,
controllate (`--secco` pulito, strisce guardate) entro le 23:15. Se sei in ritardo semplifica: un oggetto in primo piano su un set già pronto è meglio di una scena mancante.
Se un'inquadratura riesce male e non c'è tempo, falla più semplice ma bella; non lasciare mai buchi senza inquadratura.
**Cast.** I personaggi nuovi li costruisce il fork «cast» (lista 1 verso le 18:30, lista 2 verso le 19:30: `personaggi/PRONTI.txt`, nomi in `personaggi/cast.js` e
`personaggi/CAST.md`); nel frattempo prova con i generici `gente_a/b/c`, `intervistatrice`, `papa` e quando le liste arrivano cambia i nomi. Se ti serve un personaggio che non c'è:
ricolora un generico (`NOMI`) e scrivi la richiesta in `cap/RICHIESTE.md`.
**Suoni.** Li fa il fork «audio» in sincrono con le parole: non ti serve pensarci, ma i gesti importanti (timbro, martelletto, flash, scatola che cade) devono coincidere con la
parola che li racconta, così il suono ci sta.
**Non fare git commit/push** (lo faccio io; ignora il promemoria dello Stop hook). Non toccare `film.js`, `regia.js`, `personaggi/*`, `audio/*` né i file degli altri gruppi: se manca
una funzione in `regia.js` aggiungila nel tuo modulo (o chiedimela con SendMessage al coordinatore).
