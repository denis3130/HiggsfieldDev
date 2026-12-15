#!/bin/bash
# gta_controlla_nuovi.sh: controlla i pezzi di out/vite-gta/pezzi/ non ancora controllati (gta_controlla_uno.sh: fotogrammi e luminanza, fotogrammi
# isolati e tratti neri, macchie in una parte dell'immagine) e ricorda i pezzi sani in controllati.txt. PARALLELI=3 per più pezzi insieme (di serie 2).
cd /home/user/lavoro3d/out/vite-gta/pezzi || exit 1
touch controllati.txt
for f in range_*.mp4; do grep -qx "$f" controllati.txt || echo "$f"; done | xargs -r -n1 -P "${PARALLELI:-2}" bash /home/user/lavoro3d/rr/gta_controlla_uno.sh
