"""chi copre la fondina delle fiale e di quanto si sposta la cintura d'arme rispetto all'osso Falda nel punto della fondina, per mossa"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO, vedi as VE
from raggi import Raggi
from lamiera import nz
T = [('Idle', 1.), ('Guardia', 1.), ('Walk', .9), ('Run', 0.), ('Run', .18), ('Run', .37), ('Run', .55), ('Sprint', .45), ('L1', .35), ('Block', 1.), ('H', .8), ('Cura', .3), ('Cura', .9), ('Cura', 1.4), ('RestIn', 1.4)]
F = {p.nome: p for p in IO.leggi('fiale')}; B = [p for n in ('busto', 'armi') for p in IO.leggi(n) if p.nome.startswith(('bus_falda', 'bus_scars', 'bus_cing', 'bus_ling', 'arm_vita', 'arm_arme'))]
AR = [p for p in B if p.nome == 'arm_arme'][0]; C = np.array([.142, -.167, 1.02]); k = np.linalg.norm(AR.V - C, axis=1) < .025
for m, t in T:
    M = AM.matrici(m, t); V = VE.deforma(AR.V, AR.W, M)[k].mean(0); H = M['Falda']; v0 = AR.V[k].mean(0); r = H[:3, :3] @ v0 + H[:3, 3]; d = np.linalg.inv(H[:3, :3]) @ (V - r); a, b = M['LeftScarsella'][:3, :3], H[:3, :3]; ang = np.degrees(np.arccos(np.clip((np.trace(a.T @ b) - 1) / 2, -1, 1)))
    p = F['fia_fondina']; Vf = VE.deforma(p.V, p.W, M if all(x in M for x in p.W) else {**M, **{x: M['Falda'] for x in p.W if x not in M}}); f = VE.triangoli(p)[0]; N = nz(np.cross(Vf[f[:, 1]] - Vf[f[:, 0]], Vf[f[:, 2]] - Vf[f[:, 0]])); G = Vf[f].mean(1); aa = np.radians(47); fu = M['Hips'][:3, :3] @ np.array([np.sin(aa), -np.cos(aa), 0.]); s = (N @ fu) > .5; G = G[s]; best = np.full(len(G), np.inf); chi = np.full(len(G), '', object)
    for q in B:
        d_ = np.asarray(Raggi(VE.deforma(q.V, q.W, M), VE.triangoli(q)[0]).distanza(G + fu * .0008, np.repeat(fu[None], len(G), 0), .12)); z = d_ < best; best[z] = d_[z]; chi[z] = q.nome
    n, c = np.unique(chi[np.isfinite(best)], return_counts=True); o = np.argsort(-c)[:3]
    print(f"{m:8s}{t:5.2f} scarsella {ang:4.0f} gradi | cintura vs Falda avanti {-1000*d[1]:5.1f} su {1000*d[2]:5.1f} fuori {1000*d[0]:5.1f} mm | coperta {100*np.isfinite(best).mean():3.0f}%:", ', '.join(f'{n[i]} {100*c[i]/len(G):.0f}%' for i in o))
