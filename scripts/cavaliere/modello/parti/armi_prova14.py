import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi as AR
print('orli', AR.orli()); V, H = AR.vita(), AR.arme()
for n, g in (('vita', V), ('arme', H)):
    print(n, 'scostata mm (basso, mezzo, alto) ogni 7.5 gradi'); su = g.scostata[::5] * 1000
    for k in range(3): print('   ', ' '.join(f'{x:.0f}' for x in su[:, k]))
    print('    grezzo', [(int(np.degrees(t)), [round(float(x) * 1000) for x in r], chi) for t, r, chi in zip(np.degrees(g.th[::2]) * 0 + g.th[::2], g.grezzo, g.quale) if r.max() > .0065][:60])
    print('    pesi al bordo basso:', [(int(t), {o: round(float(w), 2) for o, w in zip(g.ossa, g.pesi(np.radians(t), -1.)) if w > .03}) for t in (0, 30, 47, 60, 90, 140, 200, 300, 330)])
