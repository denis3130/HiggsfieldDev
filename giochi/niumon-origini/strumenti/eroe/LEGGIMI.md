# Dal modello grezzo al protagonista

Script scritti a tappe, su una macchina che non c'è più: i percorsi in cima (`/tmp/…/scratchpad/eroe`) vanno cambiati, e servono i file grezzi (modello Tripo del corpo, modello Seed3D della testa, movimenti FBX/GLB), che stanno tra le generazioni 3D dell'account Higgsfield. Servono `numpy`, `scipy`, `pillow`, `numba`, `embreex`, `meshoptimizer`, `xatlas`.

1. `zone*.py`, `bordi.py`, `pieghe.py`: riconoscono le stoffe (pelle, felpa, pantaloni, maglietta, scarpe, benda, bracciale, capelli) dalle pieghe vere, non dal colore.
2. `corpo1/2.py`, `testa1/2.py`, `unisci1/2.py`, `colletto2.py`, `collo_finale.py`, `cordini.py`: uniscono la testa nitida al corpo e puliscono i colori.
3. `mani_nuove.py`, `nocche3.py`, `dita5.py`, `mani_pesi.py`: mani e dita.
4. `rig.py`, `scheletro.py`: 22 ossa più le torsioni di braccia e capelli; `gioco1/2/3.py`: i tre livelli di dettaglio sugli stessi vertici e i pesi; `occhi2/3.py`: occhi con l'iride a parte.
5. `fogli.py corpo|testa`: i fogli dei colori (dentro chiama `orlo_dipingi.py`, che toglie le macchie chiare sotto l'orlo della maglietta). `esporta.py`: scrive `eroe.json` ed `eroe_m.json` (tacchi che seguono il piede, facce a cavallo di due stoffe girate dalla parte giusta).
6. `leggi_fbx.py`, `radice.py`, `mosse.py`, `impacca_mosse.py`: movimenti ripuliti e impacchettati in `eroe_vero_mosse.json`.

Per guardare: `vedi.py` (foto veloci), `posa2.py` e `posa_vera.py` (il modello in posa, anche con le matrici vere del gioco: `prove/sistema/ossa.mjs`), `fogliofoto.py` (più foto in un foglio; il terzo numero è la larghezza di **ogni** foto).
