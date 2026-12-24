# anteprima vera in three.js: python parti/spalle_gioco.py [lato] [tutti]
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, parti_io as IO, integra as I
la = int(sys.argv[1]) if len(sys.argv) > 1 else 1024; pz = IO.leggi('spalle'); al = IO.altri('spalle')
for p in al: p.tele = None; p.densita = .35; p.pronto = None; p.foglio = 'Z' if getattr(p, 'foglio', 'A') != 'B' else 'Y'
al = [p for p in al if p.V[:, 2].max() > 1.2 and p.nome[:3] in ('elm', 'bus', 'bra', 'can', 'cub', 'pol')]
for p in al: p.foglio = 'Z'; p.mat = np.array(['maglia' if 'camaglio' in p.nome else 'lino' if 'farsetto' in p.nome or 'cuffia' in p.nome else m for m in p.mat], object)
K = dict(cera=.55, ottone=.45)
for p in pz:
    if getattr(p, 'luce', None) is not None: k = np.repeat([K.get(m, .22) for m in p.mat], [len(f) for f in p.F]); p.luce = (np.clip(p.luce.sum(1), 0, 1.4) * k)[:, None] * np.array([1., .52, .17])
I.integra(pz + al, 'prove/spa_g', lato=la)
