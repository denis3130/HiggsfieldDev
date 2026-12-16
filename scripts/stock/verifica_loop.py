#!/usr/bin/env python3
"""Controlla che un video sia un loop senza stacco: confronta il salto fra l'ultimo e il primo fotogramma
con i salti normali fra fotogrammi vicini. Uso: verifica_loop.py video.mp4 [larghezza]
Un loop buono ha un salto «di giro» dentro la distribuzione normale (rapporto col massimo < 1,25)."""
import subprocess, sys
import numpy as np

path = sys.argv[1]
w = int(sys.argv[2]) if len(sys.argv) > 2 else 480
h = w * 9 // 16
raw = subprocess.run(
    ['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-'],
    stdout=subprocess.PIPE, check=True).stdout
n = len(raw) // (w * h)
fr = np.frombuffer(raw[: n * w * h], dtype=np.uint8).reshape(n, h, w).astype(np.float32)
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))          # salto tra fotogrammi vicini
wrap = float(np.abs(fr[-1] - fr[0]).mean())               # salto tra l'ultimo e il primo
print(f'{path}: {n} fotogrammi {w}x{h}')
print(f'salto tra vicini: media {d.mean():.3f}  p95 {np.percentile(d, 95):.3f}  max {d.max():.3f}')
print(f'salto di giro (ultimo -> primo): {wrap:.3f}  = {wrap / d.max():.2f} volte il massimo normale')
fermi = int((d < 0.0005).sum())
print(f'fotogrammi identici al precedente: {fermi}')
ok = wrap <= d.max() * 1.25 and fermi == 0
print('LOOP OK' if ok else 'LOOP DA CONTROLLARE')
sys.exit(0 if ok else 1)
