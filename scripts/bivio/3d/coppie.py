# coppie.py <video> <cartella> i1 i2 ...: per ogni indice i salva una striscia con i fotogrammi i-1, i, i+1, i+2 e la mappa delle differenze tra i e i+1
import sys, subprocess, numpy as np
from PIL import Image, ImageDraw
v, out = sys.argv[1], sys.argv[2]; ids = [int(x) for x in sys.argv[3:]]
need = sorted({j for i in ids for j in (i - 1, i, i + 1, i + 2) if j >= 0})
W, H = 270, 480
sel = '+'.join(f'eq(n\\,{j})' for j in need)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f"select='{sel}',scale={W}:{H}", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3); F = dict(zip(need, fr))
for i in ids:
    tiles = [F.get(j, np.zeros((H, W, 3), np.uint8)) for j in (i - 1, i, i + 1, i + 2)]
    d = np.abs(F[i + 1].astype(int) - F[i].astype(int)).max(2); d = np.clip(d * 4, 0, 255).astype(np.uint8)
    hm = np.stack([d, d // 3, d // 3], 2)
    im = Image.fromarray(np.concatenate(tiles + [hm], 1)); dr = ImageDraw.Draw(im)
    for k, j in enumerate((i - 1, i, i + 1, i + 2)): dr.text((k * W + 6, 6), f'{j}  t={j / 30:.2f}', fill=(255, 255, 0))
    dr.text((4 * W + 6, 6), f'diff {i}->{i + 1}', fill=(255, 255, 0))
    im.save(f'{out}/c{i:04d}.jpg', quality=85)
print('ok', len(ids))
