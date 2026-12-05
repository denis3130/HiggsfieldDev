# _sez_naso.py <model.json> <y> ...: horizontal cross-sections of the head mesh near the nose (x, z) and a picture
import sys, json, base64, numpy as np
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1]))['pelle']
P = np.frombuffer(base64.b64decode(d['p']), np.float32).reshape(-1, 3)
I = np.frombuffer(base64.b64decode(d['i']), np.uint32 if d.get('i32') else np.uint16).reshape(-1, 3)
out = sys.argv[2]
W, H, S = 760, 760, 9000          # px, px per metre (z from 0.07 at the bottom)
img = Image.new('RGB', (W, H), 'white'); dr = ImageDraw.Draw(img)
cols = [(200, 0, 0), (0, 120, 0), (0, 0, 200), (150, 0, 150)]
for k, y in enumerate(float(v) for v in sys.argv[3:]):
    segs = []
    for t in I:
        p = P[t]; s = p[:, 1] - y
        pts = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            if (s[a] < 0) != (s[b] < 0):
                u = s[a] / (s[a] - s[b]); pts.append(p[a] + u * (p[b] - p[a]))
        if len(pts) == 2 and all(abs(q[0]) < 0.04 and q[2] > 0.07 for q in pts): segs.append(pts)
    for a, b in segs:
        f = lambda q: (W / 2 + q[0] * S, H - 60 - (q[2] - 0.07) * S)
        dr.line([f(a), f(b)], fill=cols[k % 4], width=2)
    zs = [q[2] for s_ in segs for q in s_]
    print(f'y={y}: {len(segs)} segments, z max {max(zs):.4f}')
for xm in range(-40, 41, 5):
    X = W / 2 + xm / 1000 * S; dr.line([(X, H - 50), (X, H - 40)], fill='black'); dr.text((X - 8, H - 36), f'{xm}', fill='black')
for zm in range(70, 150, 5):
    Y = H - 60 - (zm / 1000 - 0.07) * S; dr.line([(0, Y), (10, Y)], fill='black'); dr.text((12, Y - 6), f'z{zm}', fill='black')
img.save(out); print(out)
