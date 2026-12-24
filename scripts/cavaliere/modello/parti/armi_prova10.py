# perno della scarsella sinistra: per ogni candidato, quanto il cosciale esce dalla scarsella (mm) e quanto sale/avanza il suo bordo alto rispetto alla falda (mm)
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
gam = [p for p in IO.leggi('gambe') if p.nome in ('gam_brache', 'gam_cosciale', 'gam_lama_su', 'gam_perno0', 'gam_perno1')]; p = {q.nome: q for q in IO.leggi('busto')}['bus_scarsella_sx']; S = AM.S()
r = np.array([[np.linalg.norm(p.V[:, :2] - [x, -.6], axis=1)] for x in (0,)]); V0 = p.V; n0 = None
top = np.where(V0[:, 2] > .9660)[0]; bordo = V0[top].mean(0); print('bordo alto', bordo)
POSE = [('Walk', .0), ('Run', .0), ('Run', .1), ('Sprint', .45), ('Guardia', 1.), ('L3', .5), ('Block', 1.), ('H', .6), ('H', .8), ('RestIn', 1.4)]
C = [(y, z) for y in (-.18, -.16, -.14, -.12, -.09, -.06) for z in (.99, 1.02, 1.05, 1.075, 1.10)]; base = {}
for m, t in POSE:
    S['P']['LeftScarsella'] = np.array([.115, 1.075, .09]); MM = AM.matrici(m, t); V, T, _ = AM.maglia(gam, MM); R = Raggi(V, T); inv = np.linalg.inv(MM['Hips']); A = MM['LeftScarsella']; riga = []
    for y, z in C:
        S['P']['LeftScarsella'] = np.array([.115, z, -y]); A = AM.matrici(m, t)['LeftScarsella']; Q = V0 @ A[:3, :3].T + A[:3, 3]; n = A[:3, :3] @ np.array([.12, -.99, 0]); D = np.broadcast_to(n, Q.shape); d = R.distanza(Q + D * .10, -D, .101); e = np.where(np.isfinite(d), .10 - d, 0) * 1000; b = inv[:3, :3] @ (A[:3, :3] @ bordo + A[:3, 3]) + inv[:3, 3] - bordo; riga.append((e.max(), b[2] * 1000, -b[1] * 1000))
    base[(m, t)] = riga
print('perno (y,z)  ' + ' '.join(f'{m}{t:.2f}'.rjust(14) for m, t in POSE))
for i, c in enumerate(C): print(f'{c[0]:5.2f} {c[1]:5.3f}  ' + ' '.join(f'{base[k][i][0]:4.0f}/{base[k][i][1]:4.0f}/{base[k][i][2]:4.0f}' for k in POSE))
