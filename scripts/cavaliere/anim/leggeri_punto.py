# quale punto della spada tocca la gamba in RollAtk, fotogramma per fotogramma
from mosse import *; from parti_io import leggi as pz; from vedi import deforma, matrici_posa; from scipy.spatial import cKDTree
g = pz('gambe'); sp = [p for p in pz('armi') if any(k in ('Spada', 'PresaD') for k in p.W)]; bu = pz('busto')
for n, F, C in (('RollAtk', range(13, 20), g), ('RunAtk', range(0, 8), bu)):
    m = leggi('leggeri', n)
    for i in F:
        q = m.istante(i / 60); R, P = q.mondo(); M = matrici_posa(pose_vedi(m, i)); b = []
        T = [(p, cKDTree(deforma(p.V, p.W, M))) for p in C]
        for s in sp:
            A = deforma(s.V, s.W, M)[::3]
            for p, t in T: d, _ = t.query(A); k = d.argmin(); b.append((100 * d[k], getattr(s, 'nome', '?'), getattr(p, 'nome', '?'), 100 * float((A[k] - P['PresaD'][0]) @ R['PresaD'][0][:, 1]), 100 * float((P['Spada'][0] - P['PresaD'][0]) @ R['PresaD'][0][:, 1])))
        print(n, i, [(round(x[0], 1), x[1], x[2], 'lungo la spada', round(x[3])) for x in sorted(b)[:2]])
