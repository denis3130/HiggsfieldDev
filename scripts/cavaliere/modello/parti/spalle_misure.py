# distanze del guardacollo dall'elmo (tutte le pose, le mosse e gli sguardi) e ingombro dell'ala dietro rispetto al vecchio pezzo
import sys, os, pickle; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, spalle_spazio as SP
from raggi import Raggi
def fitti(p, passo=.004):
    T = np.concatenate([np.array(f)[None, [0, 1, 2]] if len(f) == 3 else np.array([[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) for f in p.F]); V = p.V[T]; o = [p.V]
    for a in np.linspace(0, 1, 6):
        for b in np.linspace(0, 1 - a, max(2, int(6 * (1 - a)))): o.append(V[:, 0] * a + V[:, 1] * b + V[:, 2] * (1 - a - b))
    return np.unique(np.round(np.concatenate(o), 4), axis=0)
def collo(gu, N=None):
    N = N or SP.nuvola(); V = fitti(gu); d = SP.distanza(V, N)
    for g, x in d.items(): o = sorted(x.items(), key=lambda t: t[1]); print(g, 'piu vicini (mm):', *(f'{n}={v}' for n, v in o[:7]), '| richieste:' if g == 'pose' else '', *(f'{n}={x[n]}' for n in ('testa_sx', 'testa_giu', 'guardia', 'testa_dx', 'testa_su') if n in x) if g == 'pose' else ())
    pm = {}
    for n, v in d['mosse'].items(): k = n.split('@')[0]; pm[k] = min(pm.get(k, (999, '')), (v, n))
    print('per_mossa (mm):', *(f'{k}={v[0]}@{v[1].split(chr(64))[1]}' for k, v in sorted(pm.items(), key=lambda t: t[1][0])[:16])); return d
def dietro(c):
    """di quanto l'ala dietro esce dalla vecchia piastra (raggi da dietro): righe z, colonne x; + = sporge in fuori, mm"""
    v = {p.nome: p for p in pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb'))}['spa_vassoio']; tri = lambda p: np.concatenate([np.array(f)[None, [0, 1, 2]] if len(f) == 3 else np.array([[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) for f in p.F]); A, B = Raggi(v.V, tri(v)), Raggi(c.V, tri(c)); xs = np.arange(.112, .29, .012); zs = np.arange(1.40, 1.60, .0125)[::-1]; X, Z = np.meshgrid(xs, zs); O = np.stack([X.ravel(), np.full(X.size, .3), Z.ravel()], 1); D = np.tile([0, -1., 0], (X.size, 1)); a, b = .3 - A.distanza(O, D, 1.), .3 - B.distanza(O, D, 1.); a[a < .03] = -np.inf; b[b < .03] = -np.inf
    print('ala dietro rispetto alla vecchia piastra (mm): x', *(f'{1000 * x:.0f}' for x in xs)); a, b = a.reshape(X.shape), b.reshape(X.shape)
    for i, z in enumerate(zs): print(f'  z {1000 * z:.0f}', *('   .' if not np.isfinite(b[i, j]) else ' NEW' if not np.isfinite(a[i, j]) else f'{1000 * (b[i, j] - a[i, j]):4.0f}' for j in range(len(xs))))
if __name__ == '__main__':
    import parti_io as IO; z = {p.nome: p for p in IO.leggi('spalle')}; collo(z.get('spa_guardacollo', z['spa_coppa_sx'])); dietro(z['spa_coppa_sx'])
    for n in ('spa_coppa_sx', 'spa_cinghia_bretella'): print(n, z[n].V.min(0).round(3), z[n].V.max(0).round(3))
def dove(c, quali=('testa_sx', 'testa_giu', 'guardia')):
    """punto del pezzo piu' vicino all'elmo nelle pose chieste"""
    N = SP.nuvola(); V = fitti(c); V = V[V[:, 2] > 1.54]; from scipy.spatial import cKDTree
    for g in N:
        for n, Q in N[g].items():
            if n in quali or n.split('@')[0] in quali: d, i = cKDTree(np.asarray(Q)).query(V); k = np.argsort(d)[:400:80]; print(g, n, *(f'{1000 * d[j]:.0f}mm@{(1000 * V[j]).round(0).astype(int).tolist()}' for j in k))
