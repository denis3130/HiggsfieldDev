# dove_diff.py <video> i1 i2 ...: per ogni coppia (i, i+1) dice quanta differenza sta nella fascia dei sottotitoli (in alto) e dove sta il resto
import sys, subprocess, numpy as np
v = sys.argv[1]; ids = [int(x) for x in sys.argv[2:]]; W, H = 216, 384
need = sorted({j for i in ids for j in (i, i + 1)}); sel = '+'.join(f'eq(n\\,{j})' for j in need)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f"select='{sel}',scale={W}:{H}", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
F = dict(zip(need, np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)))
for i in ids:
    d = np.abs(F[i + 1] - F[i]); top = d[:int(H * 0.27)].sum(); rest = d[int(H * 0.27):]; tot = d.sum() + 1e-6
    ys, xs = np.nonzero(rest > 12)
    box = f'resto: y {ys.min() + int(H * 0.27)}-{ys.max() + int(H * 0.27)}, x {xs.min()}-{xs.max()} ({len(ys)} px > 12)' if len(ys) else 'resto: niente sopra 12'
    print(f'{i}->{i + 1} t={(i + 1) / 30:.2f}: fascia sottotitoli {100 * top / tot:.0f}%  max fuori fascia {rest.max():.0f}  {box}')
