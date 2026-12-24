"""chi buca davvero le lame (visto da fuori, con tutte le lame insieme): per angolo e quota, il pezzo di gamba piu' esterno delle falde, in posa"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE
from raggi import Raggi
gam = IO.leggi('gambe') + [p for p in IO.leggi('busto') if p.nome.startswith('bus_farsetto')]; bus = [p for p in IO.leggi('busto') if p.nome.startswith(('bus_falda', 'bus_scarsella', 'bus_panz'))]
for m, t in [('Idle', 1.), ('Walk', .3), ('L2', .35), ('StrafeL', .5), ('Guardia', 1.), ('Guardia', 4.5), ('Block', 1.), ('Run', 0.), ('Run', .37), ('Sprint', .45), ('Walk', 0.), ('L1', .35), ('H', .5), ('H', .8), ('RestIn', 1.4)]:
    MM = AM.matrici(m, t); H = MM['Hips']; loc = lambda V: (V - H[:3, 3]) @ H[:3, :3]
    Vg, Tg, cg = AM.maglia(gam, MM); Vb, Tb, cb = AM.maglia(bus, MM); Rg, Rb = Raggi(loc(Vg), Tg), Raggi(loc(Vb), Tb); th = np.radians(np.arange(-100, 101, 4.)); zz = np.arange(.925, 1.105, .010); A, Z = np.meshgrid(th, zz, indexing='ij'); D = np.stack([-np.sin(A), np.cos(A), 0 * A], -1).reshape(-1, 3); O = np.stack([0 * A, 0 * A + M.Y0, Z], -1).reshape(-1, 3) - D * .45
    hg = Rg.sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); db = Rb.distanza(O, D, .45); buca = (hg['primID'] >= 0) & (hg['tfar'] < .42) & (hg['tfar'] < db - .0005) & np.isfinite(db); s = np.where(buca, (db - hg['tfar']) * 1000, 0).reshape(A.shape); chi = {}
    for i in np.where(buca)[0]: n = gam[cg[hg['primID'][i]]].nome; chi.setdefault(n, []).append((int(round(np.degrees(A.ravel()[i]))), round(float(Z.ravel()[i]), 2), int(s.ravel()[i])))
    print(m, t, 'aree bucate', int(buca.sum()), 'celle da', '0.8x1 cm;', {n: f'{len(v)} celle, max {max(x[2] for x in v)} mm, angoli {min(x[0] for x in v)}..{max(x[0] for x in v)}, quote {min(x[1] for x in v)}..{max(x[1] for x in v)}' for n, v in chi.items()})
