# leggeri_urti.py: distanze vere tra i pezzi dell'armatura (cm) durante le mosse
import sys; from mosse import *; from parti_io import leggi as pz; from vedi import deforma, matrici_posa; from scipy.spatial import cKDTree
X = {n: pz(n) for n in ('elmo', 'busto', 'braccia', 'spalle', 'armi')}; dx = lambda p: sum(w.sum() for k, w in p.W.items() if k.startswith('Right')) > sum(w.sum() for k, w in p.W.items() if k.startswith('Left'))
def nv(l, M): return np.concatenate([deforma(p.V, p.W, M) for p in l])
avb = [p for p in X['braccia'] if dx(p) and sum(w.sum() for k, w in p.W.items() if k == 'RightArm') < .5 * sum(w.sum() for w in p.W.values())]; sp = [p for p in X['armi'] if any(k in ('Spada', 'PresaD') for k in p.W)]; spS = [p for p in X['spalle'] if not dx(p)]
for n in sys.argv[1].split(','):
    m = leggi('leggeri', n); o = []
    for i in range(0, m.T, 3):
        M = matrici_posa(pose_vedi(m, i)); el, bu, br, ls, sw = nv(X['elmo'], M), nv(X['busto'], M), nv(avb, M), nv(spS, M), nv(sp, M); d = lambda A, B: 100 * cKDTree(A).query(B[::3])[0].min(); o.append([i / 60, d(el, br), d(el, sw), d(ls, br), d(ls, sw), d(bu, br), d(bu, sw)])
    o = np.array(o); print(n, 'elmo-avambr, elmo-spada, ceri/spall.S-avambr, ceri/spall.S-spada, busto-avambr, busto-spada'); print('   min', [(round(float(o[:, k].min()), 1), round(float(o[o[:, k].argmin(), 0]), 2)) for k in range(1, 7)]); print('   busto-avambr <1.5:', [(round(float(a[0]), 2), round(float(a[5]), 1)) for a in o if a[5] < 1.5])
