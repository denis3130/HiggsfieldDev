"""ultime due lame davanti: come sfuma sul fianco il seguito della coscia. Per ogni variante: celle bucate nelle pose di tutti i giorni e anteprima di RestIn e H dal fianco. uso: armi_prova20.py uscita.png indice"""
import sys, os, copy; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, busto as BU
from raggi import Raggi
from lamiera import liscio
tutti = IO.leggi('busto'); gam = IO.leggi('gambe')
POSE = [('Idle', 1., 3), ('Guardia', 1., 4), ('Guardia', 4.5, 4), ('Block', 1., 1.5), ('Walk', 0., 2), ('Walk', .3, 2), ('Walk', .6, 2), ('Walk', .9, 2), ('Run', 0., 2), ('Run', .37, 2), ('Run', .5, 2), ('Run', .12, 2), ('Sprint', .1, 1), ('Sprint', .45, 1), ('StrafeL', .5, 2), ('StrafeR', .5, 2), ('WalkBack', .5, 2), ('L1', .35, .5), ('L2', .35, .5)]
th = np.radians(np.arange(-100, 101, 4.)); zz = np.arange(.925, 1.105, .010); A, Z = np.meshgrid(th, zz, indexing='ij'); D = np.stack([-np.sin(A), np.cos(A), 0 * A], -1).reshape(-1, 3); O = np.stack([0 * A, 0 * A + M.Y0, Z], -1).reshape(-1, 3) - D * .45
VAR = [((.70, 92, 74), (1., 92, 76), 0.), ((.70, 92, 60), (1., 92, 56), 0.), ((.62, 92, 50), (1., 92, 44), 0.), ((.70, 92, 60), (1., 92, 56), .022), ((.55, 92, 60), (.80, 92, 56), .022), ((.70, 92, 66), (1., 92, 63), .022), ((.70, 98, 66), (1., 102, 64), .022), ((.70, 92, 66), (1., 92, 63), .030)]
def fa(v3, v4, su):
    q = []
    for p in tutti:
        if p.nome in ('bus_falda_dav3', 'bus_falda_dav4'):
            p = copy.copy(p); p.V = p.V.copy(); a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - M.Y0)))
            if su and p.nome.endswith('4'): zt = p.V[:, 2].max(); k = np.clip((zt - .012 - p.V[:, 2]) / (zt - .012 - .925), 0, 1); p.V[:, 2] += su * liscio(np.abs(a), 52, 84) * k      # orlo basso piu' alto sul fianco
            p.W = {}; BU.pesi_vita(p, v3 if p.nome.endswith('3') else v4)
        q.append(p)
    return q
i = int(sys.argv[2]); q = fa(*VAR[i]); bus = [p for p in q if p.nome.startswith(('bus_falda', 'bus_scarsella', 'bus_panz'))]; tot, det = 0, []
for m, t, pe in POSE:
    MM = AM.matrici(m, t); H = MM['Hips']; loc = lambda V: (V - H[:3, 3]) @ H[:3, :3]; Vg, Tg, _ = AM.maglia(gam, MM); hg = Raggi(loc(Vg), Tg).distanza(O, D, .42); Vb, Tb, _ = AM.maglia(bus, MM); db = Raggi(loc(Vb), Tb).distanza(O, D, .45); b = np.isfinite(hg) & (hg < db - .0005) & np.isfinite(db); n = int(b.sum()); tot += n * pe; det.append(f'{m}{t}:{n}' if n else '')
print(i, VAR[i], 'bucate', tot, ' '.join(x for x in det if x))
AM.viste([p for p in q if not p.nome.startswith('bus_cot')] + gam, [('RestIn', 1.4, 90., 5.), ('RestIn', 1.4, 120., 5.), ('H', .75, 75., 5.), ('StrafeR', .5, 315., 5.), ('StrafeL', .0, 60., 5.)], sys.argv[1], w=460, h=460, colonne=5, alto=.50, dz=-.10)
