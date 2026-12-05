# sections of several skins around the ear's place: horizontal (x against z) and vertical (x against y)
import sys, numpy as np
sys.path.insert(0, '_cmp')
from disegna_sezioni import tavola
def taglio(P, T, asse, val):
    """points where the triangles' edges cross the plane coordinate[asse] = val (dense along the edges)"""
    E = np.unique(np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1), axis=0)
    a, b = P[E[:, 0]], P[E[:, 1]]; da, db = a[:, asse] - val, b[:, asse] - val
    m = da * db < 0; t = da[m] / (da[m] - db[m])
    return a[m] + (b[m] - a[m]) * t[:, None]
files = sys.argv[1].split(','); out = sys.argv[2]
cols = [(150, 150, 150), (30, 90, 230), (230, 30, 30), (0, 160, 0)]
meshes = [np.load(f) for f in files]
pan, tit = [], []
for y in (1.56, 1.575, 1.59, 1.605, 1.62, 1.635):
    p = []
    for d, c in zip(meshes, cols):
        S = taglio(d['P'], d['T'], 1, y); S = S[S[:, 0] > 0]
        p.append((np.c_[S[:, 2], S[:, 0]], c))
    pan.append(p); tit.append('y %.3f: x (up) against z (right = front); ' % y + ' / '.join(f.split('.')[0] for f in files))
tavola(pan, tit, out + '_oriz.png', xl=(-0.05, 0.08), yl=(0.03, 0.085), scala=3000, colonne=2)
pan, tit = [], []
for z in (-0.01, 0.0, 0.01, 0.02, 0.03, 0.04):
    p = []
    for d, c in zip(meshes, cols):
        S = taglio(d['P'], d['T'], 2, z); S = S[(S[:, 0] > 0) & (S[:, 1] > 1.50) & (S[:, 1] < 1.70)]
        p.append((np.c_[S[:, 1], S[:, 0]], c))
    pan.append(p); tit.append('z %.3f: x (up) against y (right = up)' % z)
tavola(pan, tit, out + '_vert.png', xl=(1.51, 1.69), yl=(0.03, 0.085), scala=3000, colonne=2)
