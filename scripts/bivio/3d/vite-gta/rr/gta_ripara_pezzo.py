#!/usr/bin/env python3
"""Ripara fotogrammi neri isolati in un pezzo già reso (il canvas 3D rimasto nero, restano solo i testi).

Ogni fotogramma indicato si sostituisce con la media dei due vicini (a 30 fps, con la camera che si muove piano, non si vede) e il pezzo si ricodifica
con le stesse impostazioni dei pezzi veloci (x264 veryfast crf 16, yuv420p, bt709, tv). L'originale resta in out/cmp/ finché non lo si cancella.
Una serie di fotogrammi di fila (a-b) si sostituisce con una sfumatura lineare tra il fotogramma prima e quello dopo.
Se si ha il fotogramma vero (reso a parte con `render.mjs --at`), lo si mette con INDICE=file.png: viene convertito come nel rendering
(scale=out_color_matrix=bt709:out_range=tv,format=yuv420p) e messo al posto di quello rovinato, senza sfumature.

Uso: python3 rr/gta_ripara_pezzo.py out/vite-gta/pezzi/range_30-60.mp4 219 [altri indici, serie a-b o INDICE=file.png…]
     (l'indice è quello che stampano gta_controlla_pezzo.py e gta_trova_isolati.py: il numero del fotogramma dentro il pezzo, da 0)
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
bad, vero = set(), {}
W, H, FPS = 1920, 1080, 30
FS = W * H * 3 // 2
for tok in sys.argv[2:]:
    if '=' in tok:                            # INDICE=file.png: fotogramma vero
        idx, _, png = tok.partition('=')
        r = subprocess.run(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-i', png, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
                            '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'], stdout=subprocess.PIPE)
        if r.returncode != 0 or len(r.stdout) != FS:
            raise SystemExit(f'{png}: non è un fotogramma {W}x{H} leggibile ({len(r.stdout)} byte)')
        vero[int(idx)] = r.stdout
        continue
    a, _, b = tok.partition('-')
    bad.update(range(int(a), int(b or a) + 1))
if set(vero) & bad:
    raise SystemExit('un fotogramma non può essere sia sfumato sia sostituito col vero')
bad = sorted(bad)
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


def sfuma(a, b, w):
    x = np.frombuffer(a, np.uint8).astype(np.float32)
    y = np.frombuffer(b, np.uint8).astype(np.float32)
    return np.rint(x * (1 - w) + y * w).astype(np.uint8).tobytes()


badset = set(bad)
prev, i, scritti, riparati, attesa, messi = None, 0, 0, [], [], []
cur = read_frame()
while cur is not None:
    if i in vero:
        cur = vero[i]
        messi.append(i)
    if i in badset:
        attesa.append(i)                      # si scrive quando arriva il fotogramma buono dopo la serie
    else:
        if attesa:
            L = len(attesa)
            for k in range(L):
                out = sfuma(prev, cur, (k + 1) / (L + 1)) if prev is not None else cur
                enc.stdin.write(out)
                scritti += 1
            riparati += attesa
            attesa = []
        enc.stdin.write(cur)
        scritti += 1
        prev = cur
    cur, i = read_frame(), i + 1
if attesa:                                    # la serie arriva fino alla fine del pezzo: si ripete l'ultimo fotogramma buono
    if prev is None:
        raise SystemExit('tutto il pezzo è da riparare: niente da fare')
    for _ in attesa:
        enc.stdin.write(prev)
        scritti += 1
    riparati += attesa
enc.stdin.close()
if enc.wait() != 0 or dec.wait() != 0:
    raise SystemExit('ffmpeg ha dato errore: il pezzo originale è intatto')
if riparati != bad or messi != sorted(vero):
    os.remove(tmp)
    raise SystemExit(f'indici fuori dal pezzo (sfumati {riparati} su {bad}, veri {messi} su {sorted(vero)}): pezzo originale intatto')

orig = os.path.join('out', 'cmp', os.path.basename(src).replace('.mp4', '.orig.mp4'))
os.makedirs(os.path.dirname(orig), exist_ok=True)
if not os.path.exists(orig):
    shutil.copy2(src, orig)
os.replace(tmp, src)
print(f'riparati i fotogrammi {riparati} e messi quelli veri {messi} di {os.path.basename(src)} ({scritti} fotogrammi scritti); originale in {orig}')
