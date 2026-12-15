#!/usr/bin/env python3
"""Ripara fotogrammi neri isolati in un pezzo già reso (il canvas 3D rimasto nero, restano solo i testi).

Ogni fotogramma indicato si sostituisce con la media dei due vicini (a 30 fps, con la camera che si muove piano, non si vede) e il pezzo si ricodifica
con le stesse impostazioni dei pezzi veloci (x264 veryfast crf 16, yuv420p, bt709, tv). L'originale resta in out/cmp/ finché non lo si cancella.

Uso: python3 rr/gta_ripara_pezzo.py out/vite-gta/pezzi/range_30-60.mp4 219 [altri indici…]
     (l'indice è quello che stampa gta_controlla_pezzo.py: il numero del fotogramma dentro il pezzo, da 0)
Dopo: python3 rr/gta_controlla_pezzo.py <pezzo.mp4> per ricontrollare.
"""
import os
import shutil
import subprocess
import sys

import numpy as np

if len(sys.argv) < 3:
    sys.exit(__doc__)
src = sys.argv[1]
bad = sorted(set(int(x) for x in sys.argv[2:]))
W, H, FPS = 1920, 1080, 30
FS = W * H * 3 // 2
tmp = src + '.ripara.mp4'

dec = subprocess.Popen(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'],
                       stdout=subprocess.PIPE)
enc = subprocess.Popen(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', f'{W}x{H}',
                        '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-threads', '2',
                        '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                        '-color_trc', 'bt709', '-color_range', 'tv', '-an', '-movflags', '+faststart', tmp],
                       stdin=subprocess.PIPE)


def read_frame():
    chunks, n = [], 0
    while n < FS:
        b = dec.stdout.read(FS - n)
        if not b:
            break
        chunks.append(b)
        n += len(b)
    if n == 0:
        return None
    if n != FS:
        raise SystemExit(f'fotogramma incompleto ({n} byte)')
    return b''.join(chunks)


def media(a, b):
    x = np.frombuffer(a, np.uint8).astype(np.uint16)
    y = np.frombuffer(b, np.uint8).astype(np.uint16)
    return ((x + y + 1) >> 1).astype(np.uint8).tobytes()


prev, i, scritti, riparati = None, 0, 0, []
cur = read_frame()
while cur is not None:
    nxt = read_frame()
    out = cur
    if i in bad:
        a = prev if prev is not None else nxt
        b = nxt if nxt is not None else prev
        if a is None or b is None:
            raise SystemExit('pezzo di un solo fotogramma: niente da fare')
        out = media(a, b)
        riparati.append(i)
    enc.stdin.write(out)
    scritti += 1
    prev, cur, i = out, nxt, i + 1
enc.stdin.close()
if enc.wait() != 0 or dec.wait() != 0:
    raise SystemExit('ffmpeg ha dato errore: il pezzo originale è intatto')
if riparati != bad:
    os.remove(tmp)
    raise SystemExit(f'indici fuori dal pezzo (riparati {riparati}, chiesti {bad}): pezzo originale intatto')

orig = os.path.join('out', 'cmp', os.path.basename(src).replace('.mp4', '.orig.mp4'))
os.makedirs(os.path.dirname(orig), exist_ok=True)
if not os.path.exists(orig):
    shutil.copy2(src, orig)
os.replace(tmp, src)
print(f'riparati i fotogrammi {riparati} di {os.path.basename(src)} ({scritti} fotogrammi scritti); originale in {orig}')
