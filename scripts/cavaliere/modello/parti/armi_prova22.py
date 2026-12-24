"""dove la cintura ha aria: per ogni posa gli angoli con contatto sopra 5 mm, contando o no le cinghiette del busto che le passano sotto"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO
nome = sys.argv[1] if len(sys.argv) > 1 else 'arm_vita'; p = {q.nome: q for q in IO.leggi('armi')}[nome]
def gruppi(g):
    g = sorted(int(round(x)) % 360 for x in g); r = []
    for x in g:
        if r and x - r[-1][1] <= 9: r[-1][1] = x
        else: r.append([x, x])
    return ' '.join(f'{a}-{b}' for a, b in r)
pose = [('Idle', 1.), ('Guardia', 1.), ('Walk', .3), ('Run', .18), ('Run', .37), ('L1', .35), ('H', .8), ('RestIn', 1.4)]
for et, fuori in (('senza cinghiette', ('bus_scarsella', 'bus_cinghia', 'bus_cing', 'bus_cinturino', 'bus_linguetta')), ('con cinghiette', ('bus_scarsella',))):
    T, o = AM.aria(p, AM.sotto_di(fuori), pose)
    for (m, t), a in o.items():
        b = np.where(np.isfinite(a), a, np.nan); mn = np.nanmin(b, 1); k = mn > 5; print(f'{et:17s} {m:8s}{t:5.2f} max {np.nanmax(mn):5.1f}  95% {np.nanpercentile(mn, 95):4.1f}  mediana {np.nanmedian(mn):4.1f}  sopra 5 mm: {k.mean():4.0%} [{gruppi(T[k])}]  sopra 8: [{gruppi(T[mn > 8])}]')
