"""Mette musiche ed effetti finiti nella cartella del gioco e scrive l'indice con tempi e crediti.
   python consegna.py musiche/ effetti/ clip_info.json ../../gioco/suoni/"""
import sys, os, json, shutil, html
from musica import giri
M, E, INFO, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True); I = json.load(open(f'{E}/indice_effetti.json')); info = json.load(open(INFO)); usati = I.pop('usati')
I['musiche'] = giri(); I['crediti'] = [[html.escape(info[k]['titolo']), html.escape(info[k]['autore'])] for k in usati]
for n in I['musiche']: shutil.copy(f'{M}/{n}.mp3', OUT)
for n in ['rumori', 'segnali'] + ['a_' + k for k in I['ambienti']]: shutil.copy(f'{E}/{n}.mp3', OUT)
json.dump(I, open(f'{OUT}/indice.json', 'w'), separators=(',', ':'), ensure_ascii=False)
with open(f'{OUT}/LICENZE.md', 'w') as f:
    f.write('# Suoni di Niumon Origini\n\nMusiche e segnali: originali, scritti in `strumenti/suoni/musica.py` ed `effetti.py`, suonati con **Fluid R3 GM** (Frank Wen, licenza MIT).\n\nRumori, versi e ambienti: registrazioni **CC0 1.0** (pubblico dominio) caricate su Freesound e raccolte nell\'archivio **FSD50K** (E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra, CC BY 4.0). Tagliate, mescolate e ripulite.\n\n| Freesound | Titolo | Autore |\n|---|---|---|\n' + ''.join(f"| [{k}](https://freesound.org/s/{k}/) | {info[k]['titolo'].replace('|', '/')} | {info[k]['autore']} |\n" for k in usati))
print(len(usati), 'registrazioni nei crediti;', round(sum(os.path.getsize(f'{OUT}/{x}') for x in os.listdir(OUT)) / 1e6, 1), 'MB in', len(os.listdir(OUT)), 'file')
