"""profilo per angolo dell'aria ai due bordi e in mezzo"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO
nome = sys.argv[1] if len(sys.argv) > 1 else 'arm_vita'
pz = {p.nome: p for p in IO.leggi('armi')}; so = AM.sotto_di(); T, o = AM.aria(pz[nome], so, [('Idle', 1.0), ('Guardia', 1.0), ('Run', .37), ('H', .5)])
i = np.argsort(T)
for k, a in o.items():
    print(k)
    for nm, j in (('basso', 0), ('mezzo', a.shape[1] // 2), ('alto', -1)): print('  ', nm, ' '.join(f'{int(T[q])}:{a[q, j]:.0f}' for q in i))
