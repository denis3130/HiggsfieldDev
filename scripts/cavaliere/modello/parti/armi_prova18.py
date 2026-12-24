"""dove appendere lo spegnitoio: per angolo, pendenza che impone quello che sta sotto e distanza della campana dalla superficie"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi as AR, misure as M
from lamiera import rad
print('orli', AR.orli())
for a in range(236, 306, 4):
    th = rad(a); p0, y = AR.appeso(th, .007, .010, .74, ('bus', 'gam', 'sto'), spess=.021); k = np.hypot(y[0], y[1]) / -y[2]; zz = np.array([.98, .94, .90, .86, .82, .78, .74]); r = {}
    for g in ('bus', 'gam', 'sto'): r[g] = np.nan_to_num(np.fmax.reduce([AR.sotto(g, tutto=True)(th + rad(d), zz)[0] for d in (-3., 0., 3.)]))
    tot = np.max(list(r.values()), 0); rp = np.hypot(p0[0], p0[1] - M.Y0); print(a, 'z attacco %.3f r %.3f' % (p0[2], rp), 'pendenza %.3f' % k, ' sporge dal perno (mm):', ' '.join(f'{(v - rp) * 1000:4.0f}' for v in tot), ' chi:', ' '.join(max(r, key=lambda g: r[g][i])[0] for i in range(7)))
