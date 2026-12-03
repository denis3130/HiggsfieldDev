# Come sono stati tagliati i dipinti di Cascata e Rovine

Script Python usati per dividere i dipinti di Voidrise (`assets/arene_voidrise/sfondo-cascata.png`,
`sfondo-rovine.png`) nei piani che usa `js/arene_cascata_rovine.js` (`assets/arene_voidrise/cascata_*.webp`, `rovine_*.webp`).
Sono tenuti per riferimento: i file intermedi (`.npy`, circa 200 MB) non sono nel repository, quindi per rifare i piani
da zero vanno rilanciati nell'ordine.

- `geo.py`, `griglia.py`, `comune.py`: camera di riferimento, proiezione e funzioni comuni.
- Cascata: `cas_cielo.py`, `cas_maschere.py` → `cas_maschere2.py` (sagome con GrabCut partendo da contorni tracciati a
  mano), `cas_dx.py` → `cas_dx2.py`, `cas_erba.py`, poi `cas_livelli.py` (scrive i webp e `cas_meta.json`).
- Rovine: `rov_cielo.py`, `rov_maschere.py`, `rov_pavimento.py`, poi `rov_livelli.py` (scrive i webp e `rov_meta.json`).
- Pavimento: `pavimento.py`, `lastre.py`, `dettaglio.py` (dipinto proiettato, raddrizzato, fughe e grana).
