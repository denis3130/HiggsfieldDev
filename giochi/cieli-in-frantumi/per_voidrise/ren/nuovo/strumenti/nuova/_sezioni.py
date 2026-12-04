import numpy as np, sys
from PIL import Image, ImageDraw
def tagli(P, T, asse, val):
    """segments where the mesh crosses the plane P[:,asse] == val"""
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; segs = []
    s = P[:, asse] - val; sa, sb, sc = s[T[:, 0]], s[T[:, 1]], s[T[:, 2]]
    for (p, q, sp, sq) in ((A, B, sa, sb), (B, C, sb, sc), (C, A, sc, sa)):
        pass
    out = []
    for i in range(len(T)):
        v = [P[T[i, k]] for k in range(3)]; d = [s[T[i, k]] for k in range(3)]
        pts = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            if (d[a] > 0) != (d[b] > 0):
                t = d[a] / (d[a] - d[b]); pts.append(v[a] + (v[b] - v[a]) * t)
        if len(pts) == 2: out.append(pts)
    return out
files = sys.argv[1:]
cols = [(220, 0, 0), (0, 90, 220), (0, 150, 0)]
W, H = 900, 900; sc = 2600
im = Image.new('RGB', (W * 2, H), 'white'); d = ImageDraw.Draw(im)
for fi, f in enumerate(files):
    s = np.load(f); P, T = s['P'], s['T']; keep = P[T][:, :, 1].min(1) > 1.44; T = T[keep]
    # top view: sections at several heights, x right, z up
    for y in (1.56, 1.60, 1.64, 1.68, 1.70, 1.72):
        for a, b in tagli(P, T, 1, y):
            d.line([(W / 2 + a[0] * sc, H / 2 - (a[2] - 0.03) * sc), (W / 2 + b[0] * sc, H / 2 - (b[2] - 0.03) * sc)], fill=cols[fi], width=1)
    # side: mid-sagittal and x = 0.03, 0.05
    for x in (0.0, 0.03, 0.05):
        for a, b in tagli(P, T, 0, x):
            d.line([(W + W / 2 - (a[2] - 0.03) * sc, H / 2 - (a[1] - 1.62) * sc), (W + W / 2 - (b[2] - 0.03) * sc, H / 2 - (b[1] - 1.62) * sc)], fill=cols[fi], width=1)
d.text((10, 10), 'top view: sections y 1.56..1.72 (front up)  |  side: x=0, 0.03, 0.05 (face left)', fill=(0, 0, 0))
for fi, f in enumerate(files): d.text((10, 30 + 16 * fi), f, fill=cols[fi])
im.save('_sezioni.png')
