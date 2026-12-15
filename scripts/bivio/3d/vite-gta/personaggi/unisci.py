# unisci.py: mette insieme i pezzi generati in parallelo (dati_a, dati_b, dati_c, ...) nella cartella dati/ letta da sets/pupazzo.js
import json, os, shutil, glob, sys
QUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(QUI, 'dati'); os.makedirs(OUT, exist_ok=True)
tutto = json.load(open(os.path.join(OUT, 'pezzi.json'))) if os.path.exists(os.path.join(OUT, 'pezzi.json')) else dict(pezzi={}, scheletri={})
for d in sorted(glob.glob(os.path.join(QUI, 'dati_*'))):
    j = os.path.join(d, 'pezzi.json')
    if not os.path.exists(j): print('manca', j); continue
    J = json.load(open(j)); tutto['pezzi'].update(J['pezzi']); tutto['scheletri'].update(J['scheletri'])
    for b in glob.glob(os.path.join(d, '*.bin')): shutil.copy2(b, OUT)
    print(d, len(J['pezzi']), 'pezzi', len(J['scheletri']), 'personaggi')
tutto['nota'] = 'pezzi dei pupazzetti del film «Il lato oscuro di GTA» (stile dei pupazzetti di Guè): ogni pezzo una superficie sola'
json.dump(tutto, open(os.path.join(OUT, 'pezzi.json'), 'w'), indent=1)
print('in tutto', len(tutto['pezzi']), 'pezzi,', len(tutto['scheletri']), 'personaggi')
