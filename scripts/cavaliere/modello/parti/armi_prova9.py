# quanta parte di LeftScarsella serve alla cintura d'arme davanti a sinistra perche' la coscia non la buchi (mm di sporgenza della coscia oltre la cintura), per quota k
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
from lamiera import rad
gam = IO.leggi('gambe'); th = rad(np.array([25, 35, 45, 55, 65, 75.])); z = 1.040 - .034 * np.sin(th - .15); P = M.punto_falda(th, z, .010); n = np.stack([np.sin(th), -np.cos(th), 0 * th], -1)
for m, t in [('Walk', .0), ('Run', .0), ('Run', .1), ('Sprint', .45), ('L3', .5), ('H', .6), ('H', .8), ('RestIn', 1.4), ('Roll', .25), ('Block', 1.), ('Guardia', 1.)]:
    MM = AM.matrici(m, t); V, T, _ = AM.maglia(gam, MM); R = Raggi(V, T); r = []
    for k in (0, .15, .3, .45, .6, .8, 1.):
        W = {'Hips': np.full(len(P), 1 - k), 'LeftScarsella': np.full(len(P), k)}; Q = VE.deforma(P, W, MM); q1 = VE.deforma(P + n * .01, W, MM) - Q; q1 /= np.linalg.norm(q1, axis=1, keepdims=True); d = R.distanza(Q + q1 * .10, -q1, .101); r.append(np.where(np.isfinite(d), .10 - d, 0) * 1000)
    print(f'{m:8s}{t:4.2f} ' + ' | '.join(f'k{k:.2f} ' + ' '.join(f'{x:3.0f}' for x in v) for k, v in zip((0, .15, .3, .45, .6, .8, 1.), r)))
