# Dal modello grezzo al protagonista

Script scritti a tappe, su una macchina che non c'è più: i percorsi in cima (`/tmp/…/scratchpad/eroe`) vanno cambiati, e servono i file grezzi (modello Tripo del corpo, modello Seed3D della testa, movimenti FBX/GLB), che stanno tra le generazioni 3D dell'account Higgsfield. Servono `numpy`, `scipy`, `pillow`, `numba`, `embreex`, `meshoptimizer`, `xatlas`.

1. `zone*.py`, `bordi.py`, `pieghe.py`: riconoscono le stoffe (pelle, felpa, pantaloni, maglietta, scarpe, benda, bracciale, capelli) dalle pieghe vere, non dal colore.
2. `corpo1/2.py`, `testa1/2.py`, `unisci1/2.py`, `colletto2.py`, `collo_finale.py`, `cordini.py`: uniscono la testa nitida al corpo e puliscono i colori.
3. `mani_nuove.py`, `nocche3.py`, `dita5.py`, `mani_pesi.py`: mani e dita.
4. `rig.py`, `scheletro.py`: 22 ossa più le torsioni di braccia e capelli; `gioco1/2/3.py`: i tre livelli di dettaglio sugli stessi vertici e i pesi; `occhi2/3.py`: occhi con l'iride a parte.
5. `fogli.py corpo|testa`: i fogli dei colori (dentro chiama `orlo_dipingi.py`, che toglie le macchie chiare sotto l'orlo della maglietta). `esporta.py`: scrive `eroe.json` ed `eroe_m.json` (tacchi che seguono il piede, facce a cavallo di due stoffe girate dalla parte giusta).
6. `pesi4.py`: i pesi definitivi (zone disegnate e sfumate lungo la stoffa, giunture di mezzo, orlo a cintura), da `gioco_unito.npz` e `gioco_pesi2.npz` a `gioco_pesi4.npz`; poi di nuovo `esporta.py`, e `eroe.json`/`eroe_m.json` si copiano come `gioco/modelli/eroe_vero.json`/`eroe_vero_m.json`. `macchie_lato.py`: toglie dal colore le chiazze lucide dipinte, prima di `fogli.py corpo`.
7. `leggi_fbx.py`, `radice.py`: lettura dei movimenti. La cartella `mosse/` li rifa' tutti e 46: `sh tutte.sh` (circa 80 secondi; `guardia.py rifai` va prima, `mosse.py` prima di capriola, salto e furtivo), `spalle.py` alla fine, `tutto.py` la tabella dei difetti (piedi che scivolano, cose sotto terra, cicli che non chiudono). Poi `DA=<cartella dei movimenti> impacca_mosse.py` scrive `eroe_vero_mosse.json`.
8. `guarda/`: `vedo.sh foglio.jpg "posa:fotogramma …" "mosse da dietro" "mosse da davanti"` (tutto in un foglio), `orlo_foto.py`, `orlo_misura.py`, `pieghe.py` (confrontano due o più tipi di pesi).

Per guardare: `vedi.py` (foto veloci), `posa2.py` e `posa_vera.py` (il modello in posa, anche con le matrici vere del gioco: `prove/sistema/ossa.mjs`), `fogliofoto.py` (più foto in un foglio; il terzo numero è la larghezza di **ogni** foto).
