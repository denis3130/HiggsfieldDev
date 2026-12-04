# Ren migliorato: proposta per Voidrise (4/12/2026)

**Stato:** anteprima mandata a Denis. **Non è nel gioco.** Va nel gioco solo dopo un suo «sì» scritto. Senza quello non si tocca `src/` e non si pubblica niente.

Richiesta di Denis: «migliorami ren come hai fatto per le mappe, prima di confermare se ci sta mandami un'anteprima a parte».

## Cosa fa `ren_plus.js`

Lo stesso Ren del PC (versione del 1/12), con tre cambi. Ognuno si accende e si spegne a parte in `RENP`.

| Cambio | Cosa | Come |
|---|---|---|
| `vol` | Capelli più pieni, come nei disegni | I capelli della testa nuova vengono spinti fuori dal cranio di `k` = 1,6 volte la loro distanza. Il cranio è un ellissoide nello spazio di bind. Restano ferme le parti che non sono capelli: faccia, orecchie, collo e il colletto con la fodera crema, riconosciuti dal colore della texture della testa. Succede una volta per geometria, **dopo** che il seguito ha pesato le ciocche (`folBuild`, `folLaterStep`), così i capelli si muovono come prima, solo più pieni. Le normali restano quelle di prima: la luce della testa è piatta e il contorno non si rompe. |
| `shade` | Ombre coi colori del disegno | Nel look inchiostro l'ombra di ogni colore non è più un solo grigio-viola: è il colore stesso, più carico e più scuro (`sat` .7, `dark` .8). Pelle marrone-arancio, gilet verde acqua profondo, fascia arancio-rosso. Su Ren l'ingrigimento dei colori è a metà (`desat` .5). Restano uguali tratteggio, bordo e forza (.5, «tienilo leggero»). |
| `wind` | Vento in guardia | Sopra le rotazioni del seguito, nei gruppi `hair` e `cloth` (capelli e lembi del gilet), un'oscillazione lenta a raffiche, più forte sulle punte. Si spegne insieme al seguito (qualità più bassa). |

## Come si mette (dopo il «sì» di Denis)

1. Il codice va dentro lo script del gioco **dopo** le definizioni di `mdInkShade`, `folBuild`, `folLaterStep` e `folSync`, e **prima** di `boot()`. In `src/` è un file nuovo che si unisce dopo `e_model.js` ed `e_follow.js`.
2. Non cambia nessun file esistente: sostituisce quelle quattro funzioni con versioni che chiamano le originali e poi aggiungono il loro pezzo.
3. Con `?renplus=0` nell'indirizzo si spegne: è il «prima» per i confronti.
4. Tocca solo Ren (`RENP.key`). Kael e gli altri lottatori restano uguali.

## Prove fatte qui

Prove sul gioco del PC del 1/12 girato in locale, con la grafica senza scheda video (SwiftShader):

- Nessun errore nella pagina, né prima né dopo.
- Foto da tutti i lati, accanto ai disegni. Corretto il colletto dietro il collo, che usciva insieme ai capelli: ora resta fermo perché è riconosciuto dal colore.
- Video prima/dopo con la stessa prova, girata con un orologio finto, un passo di gioco per fotogramma: entrata, guardia, passi, pugni, calcio, mossa speciale, salto.
- FPS in una lotta Ren contro Kael (8 s, due giri per versione, SwiftShader): **4,9 prima → 4,7 dopo** (circa −4%, i capelli più grandi da riempire). Vale solo come confronto: sul telefono vero va rimisurato dopo l'integrazione.
- Anteprima per Denis (privata): https://claude.ai/artifact/F8fqJNUq2Xh3VA6TNaFD9m

## File

- `ren_plus.js`: il modulo.
- `bibbia.md`: la scheda di Ren presa dai disegni e il confronto punto per punto.
- I dati del modello di Denis restano fuori dal repository.
