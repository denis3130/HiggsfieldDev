# fiale_info.py: misure dei pezzi veri attorno alla fondina (solo lettura)
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, misure as M, scheletro as SC
np.set_printoptions(precision=4, suppress=True, linewidth=180)
for q in ('armi', 'busto', 'gambe', 'stoffe'):
    for p in IO.leggi(q):
        lo, hi = p.V.min(0), p.V.max(0)
        if hi[0] < .02 or lo[0] > .30 or hi[2] < .85 or lo[2] > 1.16 or lo[1] > .02: continue
        print(f'{p.nome:26s} tri {p.tri():5d} x {lo[0]:.3f}..{hi[0]:.3f} y {lo[1]:.3f}..{hi[1]:.3f} z {lo[2]:.3f}..{hi[2]:.3f} ossa {[ (k, round(float(w.mean()),2)) for k, w in p.W.items()][:4]}')
b = [p for p in IO.leggi('armi') if p.nome == 'arm_arme'][0]; print(len(b.V), len(b.F), b.V[:10])
