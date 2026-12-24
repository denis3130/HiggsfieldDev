# quanto la coscia (e il cosciale) escono dalle lame davanti, lama per lama e per angolo, con i pesi attuali
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
gam = [p for p in IO.leggi('gambe')]; print([p.nome for p in gam][:40])
bus = {p.nome: p for p in IO.leggi('busto')}
POSE = [('Idle', 1.), ('Guardia', 1.), ('Guardia', 4.5), ('Block', 1.), ('Walk', .0), ('Walk', .3), ('Walk', .6), ('Run', .0), ('Run', .1), ('Run', .37), ('Sprint', .1), ('Sprint', .45), ('L1', .35), ('L3', .5), ('H', .6), ('H', .8), ('RestIn', 1.4)]
fas = [-88, -75, -60, -45, -30, -15, 0, 15, 30, 45, 55, 62, 69, 76, 83, 90]
for m, t in POSE:
    MM = AM.matrici(m, t); V, T, _ = AM.maglia(gam, MM); R = Raggi(V, T)
    for i in (1, 2, 3, 4):
        p = bus[f'bus_falda_dav{i}']; a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0))); W = VE.deforma(p.V, p.W, MM); n = np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a)), 0 * a], -1); n1 = VE.deforma(p.V + n * .01, p.W, MM) - W; n1 /= np.linalg.norm(n1, axis=1, keepdims=True)
        d = R.distanza(W - n1 * .001, n1, .12); d2 = R.distanza(W + n1 * .12, -n1, .121); esce = np.where(np.isfinite(d2), .12 - d2, 0) * 1000           # quanto sporge la gamba oltre la lama
        print(f'{m:7s}{t:4.2f} lama{i} ' + ' '.join(f'{esce[(np.abs(a - f) < 4.6)].max() if (np.abs(a - f) < 4.6).any() else 0:5.0f}' for f in fas))
