# misure degli ingombri attorno alla spalla sinistra: python parti/spalle_ingombri.py
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, parti_io as IO, misure as M
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../copie/spallaccio/spalle.pkl')
import pickle
v = pickle.load(open(C, 'rb')); f = lambda p: (np.round(p.V.min(0), 3).tolist(), np.round(p.V.max(0), 3).tolist())
print('--- vecchie spalle'); [print(p.nome, p.tri(), *f(p), list(p.W)) for p in v]
for n in ('elmo', 'busto', 'stoffe', 'braccia', 'armi'):
    print('---', n); [print(p.nome, p.tri(), *f(p), list(p.W)[:6], getattr(p, 'foglio', 'A')) for p in IO.leggi(n) if p.V[:, 2].max() > 1.2 and p.V[:, 0].max() > .05]
print('giunti', {k: np.round(M.G(k), 4).tolist() for k in ('LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftSpallaccio', 'LeftLama1', 'LeftLama2', 'LeftLama3', 'neck', 'Head', 'Spine')}); print('BR', M.BR.A, M.BR.a, M.BR.f, M.BR.s, M.BR.L)
