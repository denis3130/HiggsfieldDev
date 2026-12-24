import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO
pz = {p.nome: p for p in IO.leggi('armi')}; so = AM.sotto_di(); T, o = AM.aria(pz['arm_vita'], so, [('Idle', 1.0), ('Run', .37), ('H', .8)], n=72, quote=3)
for k, a in o.items(): b = np.nanmin(np.where(np.isfinite(a), a, np.nan), 1); print(k, ' '.join(f'{int(t)}:{x:.0f}' for t, x in zip(T, b)))
