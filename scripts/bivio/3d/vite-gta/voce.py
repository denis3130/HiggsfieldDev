#!/usr/bin/env python3
# voce.py: «Il lato oscuro di GTA»: monta la voce di MarcoTrox (vidIQ) con le pause tra i capitoli e sposta i tempi delle parole.
# Entrata (cartella di lavoro, mai nel repository): /home/user/lavoro3d/voce_gta/{voce.wav, meta.json, parole.json}
#   voce.wav = la lettura continua delle 18 righe (48 kHz mono); meta.json = inizio e durata di ogni riga; parole.json = [[inizio, fine, parola], ...] per riga.
# Uscita: /home/user/lavoro3d/voce_gta/voce_finale.wav (la voce con le pause) e assets/parole.json = [[inizio, fine, parola, riga], ...] sui tempi nuovi,
#         più assets/capitoli.json (inizio di ogni riga e di ogni capitolo, durata totale) e assets/pause.json.
import json, os, sys
import numpy as np, soundfile as sf
LAV = '/home/user/lavoro3d/voce_gta'; QUI = os.path.dirname(os.path.abspath(__file__))
# pausa PRIMA di ogni riga: la prima è l'attacco, quelle dei capitoli numerati lasciano il tempo al cartello del luogo e dell'anno
PAUSE = [0.4, 0.8, 1.7, 1.5, 0.5, 1.5, 1.5, 1.5, 0.6, 0.5, 1.5, 1.5, 1.5, 0.5, 1.5, 1.5, 1.5, 0.9]
CODA = 6.5                                                                    # dopo l'ultima frase: la chiusura con «iscriviti»
meta = json.load(open(f'{LAV}/meta.json'))['righe']; parole = json.load(open(f'{LAV}/parole.json'))
x, sr = sf.read(f'{LAV}/voce.wav', dtype='float32'); assert sr == 48000 and x.ndim == 1
assert len(meta) == len(PAUSE) == len(parole) == 18
out, cum, inizi, capi = [], 0.0, [], {}
pos = 0.0
for i, r in enumerate(meta):
    a = int(round(r['inizio'] * sr)); b = int(round((r['inizio'] + r['durata']) * sr)) if i < 17 else len(x)
    out.append(np.zeros(int(round(PAUSE[i] * sr)), np.float32)); pos += PAUSE[i]
    inizi.append(round(pos, 3)); out.append(x[a:b]); pos += (b - a) / sr; cum += PAUSE[i]
    parole[i] = [[round(s + cum, 3), round(e + cum, 3), w, i] for s, e, w in parole[i]]
out.append(np.zeros(int(round(CODA * sr)), np.float32)); pos += CODA
y = np.concatenate(out); sf.write(f'{LAV}/voce_finale.wav', y, sr, subtype='PCM_16')
flat = [w for riga in parole for w in riga]
json.dump(flat, open(f'{QUI}/assets/parole.json', 'w'), ensure_ascii=False)
json.dump({'durata': round(len(y) / sr, 3), 'inizio_riga': inizi, 'fine_riga': [round(max(w[1] for w in riga), 3) for riga in parole], 'pause': PAUSE, 'coda': CODA},
          open(f'{QUI}/assets/capitoli.json', 'w'), indent=1)
print('durata', round(len(y) / sr, 2), 's  parole', len(flat)); print('inizio righe', inizi)
