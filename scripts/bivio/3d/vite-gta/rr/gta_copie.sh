#!/bin/bash
# gta_copie.sh <sigle...>: fa le copie ferme del film «Il lato oscuro di GTA» (vite-gta-<sigla>) dal repository, senza audio e senza dati_*,
# così si può continuare a lavorare sul codice mentre un pezzo si renderizza. Esempio: gta_copie.sh r1 r2 r3
# Le copie risolvono ../../vite-gue/ ecc. attraverso i link di /home/user/lavoro3d (vite-gue, taxi-ep1, taxi-ep2, vite-tesla).
set -e
cd /home/user/lavoro3d
for n in "$@"; do
  rm -rf vite-gta-$n; mkdir vite-gta-$n; cp -r vite-gta/. vite-gta-$n/
  rm -rf vite-gta-$n/personaggi/dati_* vite-gta-$n/personaggi/__pycache__ vite-gta-$n/audio vite-gta-$n/modelli/__pycache__
  mkdir vite-gta-$n/audio
done
du -sh vite-gta-$1
