# Strada 2: un Ren nuovo, modellato col codice (in lavorazione)

**Stato (4/12/2026):** prima tappa, solo la testa. Niente è nel gioco.

Anteprima da girare col dito, accanto ai disegni di Denis: https://claude.ai/artifact/7uBYLKWCXcvzV89gNqwnVy

In `strumenti/` c'è solo il codice. Dati e disegni restano fuori dal repository (vedi «Cosa non c'è»).

## Com'è fatta la testa

- **Pelle:** una superficie sola (`pelle.py`). Sotto il collo c'è il corpo MakeHuman (CC0); sopra, la testa anime del suo modello. Le due parti sono unite a y 1,495 m.
- **Faccia:** occhi, sopracciglia, naso e bocca vengono dal suo foglio dei dettagli della testa. Sono una tessitura proiettata da davanti (`decal.py`, `esporta.py`).
- **Capelli:** una superficie sola, scolpita su una griglia da 1,5 mm con le sagome dei suoi tre disegni: davanti, dietro e fianco.
  - Le regole di scultura sono in `classi.py`, `massa4.py` e `scolpisci7.py`.
  - Comanda il disegno davanti: ogni colonna di capelli che lui ha disegnato resta.
  - Gli occhi, le sopracciglia e le orecchie restano scoperti.
- **Colori dei capelli:** dipinti coi disegni stessi, ognuno dal suo lato (`dipingi.py`). Nella pagina, ogni disegno vale secondo quanto la camera guarda dalla sua parte. Così davanti si vede il suo disegno davanti, di lato il fianco e in mezzo una miscela.

## Come si rifà

1. `python3 scolpisci7.py` → `capelli10_mc.npz`, `capelli10_phi.npy`
2. `python3 -c "import esporta; esporta.esporta_dipinti(out='web/modello16k.json', tris_capelli=16000)"`
3. `python3 esporta_web.py` → `anteprima/`, con dentro:
   - `testa.json`: geometria in base64, normali a 16 bit;
   - le tessiture;
   - i ritagli dei disegni.
4. Servire la cartella su `127.0.0.1:8767`, poi `node anteprima/_prova.js`:
   - controlla errori, FPS e scroll orizzontale;
   - fa le foto delle viste.

## Cosa non c'è

Non sono nel repository e restano solo sulla macchina:

- i disegni di Denis: `ren.png`, `ren_retro.png`, `rif_profilo.png` e il foglio dei dettagli;
- i dati del suo modello: `attuale.json` e `pelle.npz`;
- la faccia `faccia_tex.png`;
- tutto quello che ne esce: le tessiture dei capelli, i ritagli `disegno_*.jpg`, `testa.json`, `modello*.json`.

## Difetti trovati e tolti prima di mandargli la pagina

| Difetto | Causa | Rimedio |
|---|---|---|
| Spalle tagliate a zig zag, con schegge nere | Il taglio della pelle a y 1,43 | Il busto sfuma nel grigio del fondo tra y 1,505 e 1,465. Da nessun lato si vede un bordo. |
| Puntini neri alla base del collo | Triangoli rovesciati dalla semplificazione, sulla giunta tra corpo e testa. Non venivano disegnati e lasciavano vedere il contorno nero da dentro. | `gira_rovesciati` in `esporta_web.py` li rigira. |
| Bordo seghettato dell'ombra sotto il mento | La superficie lì era accartocciata: le piccole pieghe si sovrapponevano sullo schermo. Lisciare solo le normali non bastava, e non era colpa della precisione (provato a 16 bit). | `collo_liscio`: il collo lisciato davvero (Taubin) e le normali prese dalla superficie liscia. |
| Trascinando in su o in giù, la testa scappava fuori dallo schermo | Girava attorno all'origine del mondo, 1,6 m più in basso | Ora gira attorno al suo centro: prima si volta, poi si inclina verso di te. Dal basso si ferma a -10°, per non vedere dentro il busto. |
| Il contorno bucava la pelle nelle conche (gola, clavicole) | Guscio a 1,6 mm dalla pelle | Il contorno della pelle è spinto indietro di 3 mm lungo la vista. Ogni contorno ha il suo shader: prima i due contorni ne condividevano uno, perché il codice era uguale. |

## Cosa manca

- **Di fianco non è ancora come il disegno:**
  - i capelli dietro sono più corti e meno a punte;
  - il collo è lungo;
  - la faccia di profilo è più lunga.
- **Da sopra** non c'è un disegno: la forma lì è decisa da me.
- **Poi:** corpo, vestiti e la scheda intera davanti, fianco e dietro. I vestiti sono gilet col colletto alto, maglia incrociata, fascia, pantaloni larghi, fasce e stivaletti.

FPS misurati senza scheda video (SwiftShader): 28–33 a 1200×900, 45–50 a 400×860. Sul telefono si leggono in alto a destra della pagina.
