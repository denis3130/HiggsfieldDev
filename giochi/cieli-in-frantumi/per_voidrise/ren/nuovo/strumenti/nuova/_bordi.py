# pairs along a mark's top and bottom edges, by length along them: the edges are measured per column on the two renders
# (the first dark run from the top inside a band of rows), each one from x0 to x1, then points at the same fractions of
# their lengths are paired. Usage: python3 _bordi.py <pairs.json> <spec.json>  (spec: list of
# {"lato": "su"|"giu", "a": [x0, x1], "b": [x0, x1], "y": [y0, y1], "n": k, "fine_a": [x, y], "fine_b": [x, y]})
import sys, json, numpy as np
from PIL import Image
cfg = json.load(open(sys.argv[1])); spec = json.load(open(sys.argv[2]))
def bordo(f, x0, x1, y0, y1, lato):
    d = np.asarray(Image.open(f).convert('RGB')).astype(float).mean(2) < 110
    pts = []
    for x in range(x0, x1 + 1, 3):
        col = d[y0:y1, x]
        if not col.any(): continue
        t = np.argmax(col)
        if lato == 'su': pts.append((x, y0 + t))
        else:
            e = t
            while e + 1 < len(col) and col[e + 1]: e += 1
            pts.append((x, y0 + e))
    return np.array(pts, float)
def lungo(p, k):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    f = np.linspace(0, 1, k + 2)[1:-1] * s[-1]
    return np.stack([np.interp(f, s, p[:, 0]), np.interp(f, s, p[:, 1])], 1)
nuove = []
for e in spec:
    pa = bordo(cfg['a'], *e['a'], *e['y'], e['lato']); pb = bordo(cfg['b'], *e['b'], *e['y'], e['lato'])
    if 'fine_a' in e: pa = np.vstack([pa, e['fine_a']]); pb = np.vstack([pb, e['fine_b']])
    qa, qb = lungo(pa, e['n']), lungo(pb, e['n'])
    for a, b in zip(qa, qb): nuove.append([[round(a[0], 1), round(a[1], 1)], [round(b[0], 1), round(b[1], 1)]])
print(json.dumps(nuove))
