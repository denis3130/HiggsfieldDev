# Niumon Origini: il Sistema

Gioco d'azione in terza persona nella valle che c'è già. Richiesta: «il gioco dovrà avere tipo un sistema come quello di Shangri-La Frontier e Solo Leveling». Nomi, testi, mostri e grafica sono originali. Il gioco vecchio (creature e persone scolpite col codice, lotte a turni) non si usa più: l'utente ha scartato quei personaggi. Restano il motore, la valle, gli effetti e i suoni.

## La storia in quattro righe
Da tre notti nella valle si aprono i **Varchi**. Da uno sei uscito tu, con un occhio diventato blu: da allora il **Sistema** ti parla, e solo tu lo vedi. Ti chiama **Portatore**. Chiudi i varchi, sali di livello, e scopri che i mostri battuti possono risponderti: quelli che rispondono sono i **Niumon**, i primi della storia. Alcuni mostri però il Sistema non riesce a leggerli: livello «???». Sono i **Fuori Sistema**.

Voce del Sistema: asciutta, formale, ogni tanto cattiva. Frasi brevi. Mai spiegazioni lunghe.

## Come si gioca
Valle → varco → tre stanze → boss → livelli, materiali, abilità → armi e punti → varco più alto. Intorno: missione giornaliera (chi la salta finisce nella Zona di Penalità), mostri Fuori Sistema con missione segreta, Niumon che combatte con te.

| Cosa | PC | Telefono |
|---|---|---|
| muoversi, correre | WASD, Shift | levetta a sinistra (oltre il bordo si corre) |
| camera | mouse | trascinare a destra |
| colpo leggero (4 in fila) | clic sinistro | tasto grande |
| colpo pesante, tenuto si carica | clic destro | secondo tasto |
| schivata nella direzione | Spazio | tasto |
| parata: al momento giusto è perfetta, tenuta protegge | Q | tasto |
| aggancio al nemico | R o rotella | tasto piccolo |
| abilità | 1 2 3 4 | quattro tasti piccoli ad arco |
| usa, entra, richiama | E | tasto che compare |
| Niumon dentro/fuori | F | tasto piccolo |
| finestra del Portatore | Tab | tasto in alto |

- **Schivata perfetta**: il colpo ti sfiora mentre schivi. Il mondo rallenta un secondo, il colpo dopo è critico.
- **Parata perfetta**: scintille, il nemico perde l'equilibrio.
- **Tenuta**: ogni nemico ha una barra sottile sotto la vita. Quando finisce resta aperto: un colpo pesante diventa **esecuzione**.
- **Abilità che nascono da come lotti**: non si comprano. Dieci schivate perfette fanno nascere una cosa, dieci parate un'altra. Finché non nascono si vede solo «???» e un indizio.
- **Richiamo**: caduto un mostro forte, resta una fiamma blu. Tre tentativi. Se risponde si rialza fatto di notte e luce blu, ed è il tuo Niumon.

## I file (tutti in `gioco/js/sistema/`)
| File | Cosa fa |
|---|---|
| `regole.js` | ogni numero di bilanciamento |
| `dati.js` | abilità, armi, materiali, mostri, missioni, testi del Sistema |
| `stato.js` | la partita: livello, punti, zaino, missioni, salvataggio, eventi |
| `corpo.js` | muoversi e non attraversare niente, uguale nella valle e nei varchi |
| `combattente.js` | chi lotta: vita, tenuta, colpi presi, spinte |
| `portatore.js`, `avversario.js`, `niumon.js` | il protagonista, i mostri, il compagno |
| `colpi.js` | chi colpisce chi, proiettili, il peso dei colpi |
| `camera.js` | dietro le spalle, agganciata, filmati |
| `varco.js` | i varchi nella valle, l'ingresso, le stanze, le ondate, il boss |
| `cripta.js` | l'interno del varco: la **Cripta delle Maschere** |
| `finestre.js` + `css/sistema.css` | finestre del Sistema, barre, menu, tasti a schermo |
| `storia.js`, `regia.js` | il filo della storia e le scene |
| `viso.js` | le maschere di porcellana dei nemici |
| `gioco.js` | mette insieme tutto |

Riuso: `motore/` (motore, comune, effetti, attore, mosse, armi, ingressi), `mondo/` (la valle), `audio.js`.

## Un luogo (la valle o l'interno di un varco)
Ogni luogo offre le stesse cose, così chi si muove e chi lotta non sa dove si trova:
```
scena                THREE.Scene da disegnare
base(x, z)           altezza del pavimento
libera(p, r)         sposta p {x,z} fuori da muri e colonne (raggio r); torna true se ha toccato
vista(a, b)          0..1: a che punto del segmento a→b (Vector3) c'è un muro (1 = libero), per la camera
entra() esci()       accende e spegne luce, nebbia, cielo di quel luogo
aggiorna(dt, cam, centro)
```
La cripta in più: `stanze [{ id, x, z, r, ingresso: {x, z, giro}, punti: [{x, z}] }]`, `porta(id, aperta)`, `trono` (dove aspetta il boss), `luce(p, colore, forza)` per accendere una lampada di scena.

## Aspetto dell'interno: la Cripta delle Maschere
Sotto la valle c'è una cripta di pietra chiara. Sulle pareti, centinaia di maschere di porcellana bianca con le crepe riempite d'oro. Candele, radici che scendono dal soffitto, statue di cavalieri spezzate, un velo d'acqua sul pavimento che riflette. Blu notte profondo e freddo, oro caldo dove c'è fuoco, mai grigio piatto. Percorso: arrivo → corridoio di candele → sala rotonda delle maschere (18 m) → scala → sala con due file di colonne e canale d'acqua (24×16 m) → porta che è una maschera gigante e si apre lungo le crepe d'oro → arena rotonda (30 m) con l'acqua a specchio, il soffitto sfondato, un raggio di luna e polvere che scende.

## Aspetto del Sistema
Il segno è una **spirale a occhio** (la chiocciola della valle dentro un'iride). Ogni finestra nasce da lì: una linea di luce si allarga, poi il pannello si apre. Vetro quasi nero blu notte `#070b16`, luce ghiaccio `#58b8ff`, oro `#ffc766` per le ricompense, rosso brace `#ff5a3c` per le missioni urgenti e i pericoli. Testo che si scrive in fretta, si può saltare. Niente emoji, niente cornici da gestionale: deve sembrare un oggetto di luce appeso nell'aria, leggibile anche a 360 px.
