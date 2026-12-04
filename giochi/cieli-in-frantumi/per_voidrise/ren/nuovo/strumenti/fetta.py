# fetta.py: a slice of a mesh by the plane x = x0 (or another axis), drawn as lines: to see pockets inside the head
import numpy as np
from PIL import Image, ImageDraw
def segmenti(P, T, asse=0, x0=0.0):
    d = P[:, asse] - x0; S = []
    for t in T:
        s = d[t]; pts = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]; da, db = d[a], d[b]
            if (da < 0) != (db < 0):
                u = da / (da - db); pts.append(P[a] + u * (P[b] - P[a]))
        if len(pts) == 2: S.append(pts)
    return np.array(S)
def disegna(segs_list, box, size=600, colori=((0, 0, 0), (220, 0, 0), (0, 0, 220)), assi=(2, 1)):
    x0, x1, y0, y1 = box; sc = size / max(x1 - x0, y1 - y0); W = int((x1 - x0) * sc); H = int((y1 - y0) * sc)
    im = Image.new('RGB', (W, H), (255, 255, 255)); dr = ImageDraw.Draw(im)
    for k, S in enumerate(segs_list):
        for a, b in S:
            dr.line([((a[assi[0]] - x0) * sc, H - (a[assi[1]] - y0) * sc), ((b[assi[0]] - x0) * sc, H - (b[assi[1]] - y0) * sc)], fill=colori[k % 3], width=1)
    return im
