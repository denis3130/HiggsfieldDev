# «L'Ultimo Cero»: il cavaliere da gioco souls-like

Richiesta dell'utente (24/12): «fai un pg nuovo umanoide fatto da dio per intero ed giocabile», dopo la domanda se un umanoide 3D reggerebbe
il suo souls-like. Lo stile è quello che ha scritto lui per Wild Souls: «voglio che assomigli tantissimo a bloodborne, dark souls remastered e
dark souls 3». La prima prova online gli è piaciuta («bravo»); poi «perché ha delle candele sulla spalla?» e «togli le candele dalla spalla»:
**niente candele addosso al cavaliere**, le tre cariche sono fiale di vetro in una fondina sul cinturone. Il titolo resta quello.

Tutto è fatto col codice, gratis: niente Blender, niente servizi a pagamento.

## Che cosa c'è qui

| cartella | che cosa contiene |
|---|---|
| `modello/` | il modello in Python e numpy: scheletro, corpo, armatura, viso, stoffe, texture, montaggio e scrittura del file glTF. Un file per parte in `modello/parti/` |
| `modello/spento/` | il nemico, «lo Spento»: stesso scheletro, vestito e consumato in un altro modo |
| `anim/` | le mosse: registrazioni vere (vedi licenze) adattate allo scheletro, più pose scritte a mano |
| `gioco/` | la prova giocabile nel browser: three.js, moduli JS, niente build |
| `gioco/strumenti/` | robot che giocano da soli e controllano numeri, tasti, tocco, regole severe della pagina |
| `banco/` | server locale, viste di prova, `turno.sh` (al massimo quattro lavori pesanti insieme) |
| `pubblica/` | preparazione della cartella da mandare online, foto di confronto, strisce di fotogrammi, video |
| `mosse/`, `gioco/assets/` | le mosse esportate e i file pronti del gioco |

Decisioni e misure: `modello/CONTRATTO.md` (le novità in cima vincono su tutto), `modello/SCHEDA.md`, `anim/CONTRATTO.md`, `gioco/CONTRATTO.md`.

## Rifare il modello

Ambiente: Python con numpy, scipy, Pillow, numba; node per lo sfoltimento dei triangoli. Si lavora da `modello/`:

- `./giro.sh pezzi`: busto, armi, fondina con le fiale (sempre dopo le stoffe: cinturone e fodero si appoggiano alla superficie vera);
- `./giro.sh stoffe`: gonnella, falda e coda, lento; da rifare solo se cambiano mosse o busto, e poi di nuovo `pezzi`;
- `./giro.sh mosse`: tutte le clip nell'ordine giusto;
- `./giro.sh monta [nome]`: scheletro, pelle, texture, mosse e file del gioco, pieno e leggero per il telefono (circa un minuto e mezzo). Con un nome
  diverso da `cavaliere` finisce in `gioco/assets/<nome>`: si confronta col vecchio prima di sostituirlo.

Un pezzo solo: `python parti/<nome>.py` scrive `ws/parti/<nome>.pkl` e le sue ossa in `ws/ossa_extra_<nome>.json`. Se cambiano busto, spalle o stoffe in
alto vanno rifatti anche `elmo_mis` ed `elmo`. Tre fogli di texture: `A` metalli e cuoio, `B` stoffe e maglia, `V` viso. Le ossa di scarselle e fondina non
stanno nelle mosse: le ricava `monta.py` da quelle vere (`parti/scarselle.py`, `parti/fondina.py`), così le clip non si riesportano.

Regole che hanno fatto la differenza:

- **Una superficie vera per pezzo**, con spessore e orlo, mai forme incollate. Ogni piastra sta tutta su un osso solo; si sfumano solo stoffa, maglia
  e cuoio. Eccezione voluta: le lame della falda che si aprono a ventaglio con la coscia.
- Le piastre hanno ossa loro (spallacci, lame, gomiti, ginocchia, scarselle, falda, fondina) calcolate dal corpo: è quello che evita
  l'effetto pupazzo di gomma.
- **Ombre dipinte nella texture:** ogni pezzo deve sfumare solo con sé stesso. Mediando coi pezzi vicini venivano bande nere sulle piastre
  (`integra.py`, ricerca dei vicini con l'indice del pezzo come sesta coordinata).
- Mantello e gonna sono catene di ossa a molla (`gioco/js/molle.js`): la stoffa si tiene fuori dalle gambe anche tra un perno e l'altro, e il fodero
  si ferma sul pavimento con la sua punta vera.
- **Un gesto deve capirsi da davanti.** La prima bevuta teneva il pugno dritto davanti alla bocca: polso giusto, ma faccia e fiala coperte. La fiala
  arriva di lato (56 gradi), gomito basso, mento su: si vedono tutte e due. Le pose si guardano con la visiera nella posizione vera.
- La lama e le piastre si guardano nel gioco e in movimento, non solo da ferme: quasi tutti i difetti trovati si vedevano solo in capriola,
  a terra o in guardia.

## Le mosse

`anim/mosse_*.py` legge le registrazioni, le porta sullo scheletro, blocca i piedi a terra, chiude le mani sull'impugnatura e scrive clip e tempi
(`mosse.json`: durata, istanti del colpo, annullamento, invulnerabilità). Il gioco non inventa tempi: legge quelli.
Per rigenerarle: `mosse_passi.py salva`, `mosse_schivate.py salva`, `mosse_leggeri.py`, `mosse_pesanti.py`, `mosse_fuoco.py`, `mosse_fiale.py`,
`mosse_spento.py` (lo fa `modello/giro.sh mosse`). Fluidità: passo fisso a 1/60 con interpolazione, strati di animazione con dissolvenze, inclinazione nelle curve, testa che guarda il
nemico, blocco dell'immagine di 60-110 ms sui colpi. Quando ci si ferma i piedi si piantano dove sono (`gioco/js/piedi.js`), appena la levetta è
ferma e la velocità scende: senza, scivolavano di 20-30 cm.

## Provare il gioco

`node banco/server.mjs . 8123` dalla cartella che contiene `gioco/`, poi `http://localhost:8123/gioco/`.
Controlli: `node gioco/strumenti/prova_motore.mjs`, `prova_ingressi.mjs [tocco]`, `partita.mjs [largo] [alto] [qualità]`, tutti sotto le stesse regole severe
(`default-src 'self'`) che hanno le pagine online. I fotogrammi al secondo misurati nel cloud non contano: lì la grafica è software.
Online i `.glb` non vengono serviti: il modello è glTF in `.json` con i dati in base64, le texture sono `.webp` a parte.

## Il cavaliere dentro Wild Souls

Wild Souls è un altro progetto dell'utente e non sta in questo repository (che è pubblico). Il cavaliere ci entra con una cartella di moduli sua e
poche righe nei file esistenti. Quello che serve sapere se si rifà con un altro gioco:

- le mosse che il cavaliere non ha si ricavano da quelle dell'eroe **ricalcandole** sul suo scheletro (rotazioni nel mondo, piedi e mani corretti);
- versioni diverse di three.js non si mescolano: si usa quella del gioco;
- le altezze scritte a mano nel gioco (telecamera, luci, effetti) vanno moltiplicate per il rapporto tra le due stature;
- un materiale fisico in un gioco pensato per colori piatti viene quasi nero: gli serve una luce d'ambiente sua, presa dalle luci del luogo, con un minimo e
  un tetto (senza tetto la lama brucia di bianco);
- **girando attorno al nemico le gambe seguono il verso dei piedi, il petto la guardia**: con la clip di fianco sola i piedi scivolavano a 1,5-3,7 m/s. Si gira
  il bacino verso la direzione del passo (molla sull'angolo, niente salti), si torce il petto indietro entro un limite, si rallenta o accorcia il passo:
  resta sotto 0,4 m/s. Cambiando direzione le due andature devono ripartire dalla stessa fase, altrimenti le gambe saltano in un fotogramma;
- un osso ritoccato a mano va rimesso com'era prima della posa dopo: il mescolatore di three.js lo riscrive solo se il suo valore è cambiato;
- un artifact tiene al massimo 512 file: modello, texture, mosse e suoni si impacchettano in due soli file (qualità piena e leggera);
- prima di pubblicare si gioca una partita nuova intera coi tasti e col dito, sotto le regole severe della pagina, e si confrontano gli sha256 online;
- si prova sempre che l'eroe originale resti identico, fotogramma per fotogramma.

## Licenze

Vedi `LICENZE.md`. In breve: corpo di partenza MakeHuman (CC0); mosse CMU Graphics Lab (con la frase richiesta), 100STYLE di Ian Mason (CC BY 4.0) e
Quaternius (CC0); suoni registrati da Freesound attraverso FSD50K (CC0 e CC BY 3.0, autori in `gioco/assets/suoni/LICENZE.md` e nei crediti del gioco);
three.js e meshoptimizer (MIT). Le basi Bandai Namco e LaFAN1 non sono state usate: non permettono usi commerciali.
