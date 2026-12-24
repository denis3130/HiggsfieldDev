import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
from lamiera import nz
print('anca', M.G('LeftUpLeg').round(3), 'ginocchio', M.G('LeftLeg').round(3), 'scarsella', M.G('LeftScarsella').round(3))
B = {p.nome: p for p in IO.leggi('busto')}; G = [p for p in IO.leggi('gambe')]; S = AM.S()
print([ (p.nome, {k: round(float(v.mean()),2) for k,v in p.W.items() if v.mean()>.02}, round(p.V[:,2].min(),3), round(p.V[:,2].max(),3)) for p in G if p.V[:,2].max()>.72 and p.nome.find('_dx')<0])
POSE = [('Idle', 1.), ('Guardia', 1.), ('Walk', .0), ('Walk', .3), ('Walk', .6), ('Walk', .9), ('Run', 0.), ('Run', .18), ('Run', .37), ('Run', .55), ('Sprint', .1), ('Sprint', .28), ('Sprint', .45), ('Sprint', .62), ('L2', .35), ('H', .5), ('H', .6), ('H', .7), ('H', .8), ('H', 1.), ('RestIn', 1.4), ('Rest', 2.), ('Roll', .12), ('Roll', .25), ('Roll', .4), ('Block', 1.), ('Kick', .4)]
# flessione e giro della scarsella, posa per posa
for m, t in POSE:
    X = AM.matrici(m, t); H = np.linalg.inv(X['Hips']); o = []
    for s in ('Left', 'Right'):
        a = H[:3, :3] @ X[s + 'UpLeg'][:3, :3]; b = H[:3, :3] @ X[s + 'Scarsella'][:3, :3]; g0 = M.G(s + 'Leg') - M.G(s + 'UpLeg'); d = a @ nz(g0); fl = np.degrees(np.arctan2(-d[1], -d[2]) - np.arctan2(-g0[1], -g0[2])); th = np.degrees(np.arctan2(-(b @ [0, 0, -1.])[1], -(b @ [0, 0, -1.])[2])); o.append(f'{s}: coscia {fl:6.1f} scarsella {th:6.1f}')
    print(f'{m:8s}{t:5.2f}', '  '.join(o))
