import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE, itertools
from raggi import Raggi
from lamiera import nz
B = {p.nome: p for p in IO.leggi('busto')}; G = [p for p in IO.leggi('gambe')]
POSE = [('Idle', 1.), ('Guardia', 1.), ('Walk', .0), ('Walk', .6), ('Run', 0.), ('Run', .18), ('Run', .37), ('Run', .55), ('Sprint', .1), ('Sprint', .28), ('Sprint', .45), ('Sprint', .62), ('L2', .35), ('H', .5), ('H', .6), ('H', .7), ('H', .8), ('H', 1.), ('RestIn', 1.4), ('Rest', 2.), ('Roll', .12), ('Roll', .25), ('Roll', .4), ('Block', 1.), ('Kick', .4)]
# punti della faccia interna della scarsella (griglia) e normale verso la gamba
dati = []
for m, t in POSE:
    X = AM.matrici(m, t); H = np.linalg.inv(X['Hips'])
    for s, lab in (('Left', 'sx'), ('Right', 'dx')):
        a = H @ X[s + 'UpLeg']; g0 = M.G(s + 'Leg') - M.G(s + 'UpLeg'); d = a[:3, :3] @ nz(g0); fl = np.degrees(np.arctan2(-d[1], -d[2]) - np.arctan2(-g0[1], -g0[2]))
        if fl < 14: continue
        q = [p for p in G if ('_dx' in p.nome) == (lab == 'dx') and p.nome != 'gam_brache' and p.V[:, 2].max() > .72]; V, T, _ = AM.maglia(q, X); V = V @ H[:3, :3].T + H[:3, 3]; dati.append((m, t, s, fl, Raggi(V, T), (H @ X[s + 'Scarsella'])[:3, :3]))
P = {}
for s, lab in (('Left', 'sx'), ('Right', 'dx')):
    p = B['bus_scarsella_' + lab]; V = p.V; k = np.abs(V[:, 0] - np.sign(V[:, 0].mean()) * .0945) < .055; P[s] = V[k][::3]
print({s: len(v) for s, v in P.items()}, len(dati))
def prova(C, stampa=False, dz=0.):
    c = []
    for m, t, s, fl, R, A in dati:
        Cc = np.array([M.G(s + 'Scarsella')[0], *C]); V = (P[s] - Cc) @ A.T + Cc; n = A @ np.array([0, 1., 0]); o = V - n * .12; dd = R.distanza(o, np.tile(n, (len(o), 1)), .30) - .12; f = np.isfinite(dd); mn = dd[f].min() * 1000 if f.any() else np.nan; md = np.median(dd[f]) * 1000 if f.any() else np.nan; c.append((mn, md))
        if stampa: print(f'   {m:8s}{t:5.2f} {s:5s} coscia {fl:5.1f}  aria min {mn:6.1f}  mediana {md:6.1f} mm')
    return np.array(c)
print('adesso (-.10, 1.055)'); prova((-.10, 1.055), True)
ris = []
for cy, cz in itertools.product(np.arange(-.20, .021, .02), np.arange(.95, 1.16, .015)):
    c = prova((cy, cz)); mn = c[:, 0]; ris.append((np.nansum(np.clip(6 - mn, 0, None) ** 2) + .12 * np.nansum(np.clip(mn - 10, 0, None) ** 2), cy, cz, np.nanmin(mn), np.nanmax(mn), np.nanmean(c[:, 1])))
ris.sort(); print('\n'.join(f'costo {a:8.0f}  C=({b:.3f},{c:.3f})  aria min {d:.1f} max {e:.1f} mediana {f:.1f}' for a, b, c, d, e, f in ris[:14])); prova(ris[0][1:3], True)
