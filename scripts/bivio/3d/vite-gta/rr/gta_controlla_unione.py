#!/usr/bin/env python3
"""Controlla che un file unito abbia i fotogrammi dei pezzi nello stesso ordine e senza scarti alle giunture.

Uso: python3 rr/gta_controlla_unione.py unito.mp4 pezzo1.mp4 pezzo2.mp4 ...
Decodifica tutto a 320x180 in grigio, confronta ogni fotogramma dell'unito con quello dello stesso numero nei pezzi messi in fila
e con i due vicini: se il fotogramma giusto non è quello con lo stesso numero, c'è uno scarto (fotogramma perso, doppio o spostato).
Stampa anche l'errore alle giunture. Esce con 0 solo se non trova niente di strano.
"""
import subprocess
import sys

import numpy as np

W, H = 320, 180


def gray_frames(path):
    cmd = ['nice', '-n', '10', 'ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-an', '-vf',
           f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-']
    p = subprocess.run(cmd, stdout=subprocess.PIPE, check=True)
    a = np.frombuffer(p.stdout, np.uint8)
    n = a.size // (W * H)
    return a[:n * W * H].reshape(n, H, W)


def mse(a, b):
    out = np.empty(len(a), np.float32)
    for i in range(0, len(a), 200):
        d = a[i:i + 200].astype(np.float32) - b[i:i + 200].astype(np.float32)
        out[i:i + 200] = (d * d).mean(axis=(1, 2))
    return out


if len(sys.argv) < 3:
    sys.exit(__doc__)
unito = gray_frames(sys.argv[1])
pezzi = [gray_frames(p) for p in sys.argv[2:]]
conta = [len(p) for p in pezzi]
ref = np.concatenate(pezzi)
print(f'unito {len(unito)} fotogrammi; pezzi {conta} = {len(ref)}')
if len(unito) != len(ref):
    sys.exit('NUMERO DI FOTOGRAMMI DIVERSO: qualcosa è stato perso o raddoppiato')
n = len(ref)
m0 = mse(unito, ref)
mp = np.full(n, np.inf, np.float32)   # unito[k] contro ref[k+1]
mm = np.full(n, np.inf, np.float32)   # unito[k] contro ref[k-1]
mp[:-1] = mse(unito[:-1], ref[1:])
mm[1:] = mse(unito[1:], ref[:-1])
print(f'errore medio {m0.mean():.2f}  massimo {m0.max():.1f} (fotogramma {int(m0.argmax())})')
# un fotogramma è «fuori posto» se il vicino gli assomiglia chiaramente di più e l'errore è alto
sospetti = [k for k in range(n) if m0[k] > 20 and min(mp[k], mm[k]) < m0[k] * 0.5]
if sospetti:
    print('FOTOGRAMMI FUORI POSTO (indice, errore, errore col successivo, col precedente):')
    for k in sospetti[:20]:
        print(f'  {k}  {m0[k]:.1f}  {mp[k]:.1f}  {mm[k]:.1f}')
else:
    print('nessun fotogramma fuori posto')
print('giunture (ultimo e primo fotogramma di ogni giunta):')
c = 0
for i, k in enumerate(conta[:-1]):
    c += k
    for j in (c - 1, c):
        print(f'  {j}: errore {m0[j]:.2f} (col successivo {mp[j]:.1f}, col precedente {mm[j]:.1f})')
sys.exit(1 if sospetti else 0)
