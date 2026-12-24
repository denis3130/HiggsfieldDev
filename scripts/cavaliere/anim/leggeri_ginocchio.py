# lama contro i pezzi delle gambe, armatura vera
from mosse import *; from parti_io import leggi as pz; from vedi import deforma, matrici_posa; from scipy.spatial import cKDTree
X = {}
for n in ('gambe', 'fianchi', 'gonna', 'piedi', 'stoffe'):
    try: X[n] = pz(n)
    except Exception as e: print(n, 'non c e')
sp = [p for p in pz('armi') if any(k in ('Spada', 'PresaD') for k in p.W)]
for n in ('L1', 'L2', 'L3', 'RunAtk', 'RollAtk'):
    m = leggi('leggeri', n); o = {}
    for i in range(0, m.T, 2):
        M = matrici_posa(pose_vedi(m, i)); A = np.concatenate([deforma(p.V, p.W, M) for p in sp]); T = cKDTree(A)
        for k, l in X.items():
            d = 100 * min(T.query(deforma(p.V, p.W, M)[::2])[0].min() for p in l); o.setdefault(k, []).append((round(float(d), 1), round(i / 60, 2)))
    print(n, {k: (min(v), 'sotto 2 cm:', [t for d, t in v if d < 2]) for k, v in o.items()})
