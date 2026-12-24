# base.py: strumenti comuni dello Spento (percorsi, colori nuovi, griglie di distanza, taglio dei triangoli nascosti). Non tocca i file comuni.
import sys, os
QUI = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.dirname(QUI); CAV = os.path.dirname(MOD); WS = os.path.join(CAV, 'ws', 'spento'); os.makedirs(WS, exist_ok=True)
for p in (MOD, QUI):
    if p not in sys.path: sys.path.insert(0, p)
import numpy as np, dipingi as D, lamiera as L
from lamiera import nz, rad, liscio, campana, curva
D.TINTE.update(cera_morta=('#3E382C', '#8B8370', '#B5AE9C'), sudario=('#1D1C1A', '#4B4843', '#77736B'), benda=('#24211C', '#5A544A', '#857D70'))
import vedi as _V
_V.METALLI.setdefault('cera_morta', .6) if False else None
class Griglia:
    """campo di distanza su una griglia, con scritture locali veloci (capsule, sfere, incavi)"""
    def __init__(s, lo, hi, passo):
        s.lo, s.passo = np.asarray(lo, float), passo; s.n = np.ceil((np.asarray(hi) - lo) / passo).astype(int) + 1; s.ax = [s.lo[k] + np.arange(s.n[k]) * passo for k in range(3)]; s.d = np.full(s.n, .05, np.float32)
    def campo(s, f, passo=.003):
        """valuta f(P) su una griglia più rada e interpola"""
        from scipy.ndimage import map_coordinates
        hi = s.lo + (s.n - 1) * s.passo; m = np.ceil((hi - s.lo) / passo).astype(int) + 1; G = np.stack(np.meshgrid(*[s.lo[k] + np.arange(m[k]) * passo for k in range(3)], indexing='ij'), -1); v = f(G.reshape(-1, 3)).reshape(m).astype(np.float32)
        r = s.passo / passo; o = np.empty(s.n, np.float32); Y, Z = np.meshgrid(np.arange(s.n[1]) * r, np.arange(s.n[2]) * r, indexing='ij')
        for i in range(s.n[0]): o[i] = map_coordinates(v, [np.full(Y.shape, i * r), Y, Z], order=1, mode='nearest')
        return o
    def P(s, sl=(slice(None),) * 3): return np.stack(np.meshgrid(*[s.ax[k][sl[k]] for k in range(3)], indexing='ij'), -1)
    def riquadro(s, a, b, m):
        lo = np.minimum(a, b) - m; hi = np.maximum(a, b) + m; i = np.clip(np.floor((lo - s.lo) / s.passo).astype(int), 0, s.n - 1); j = np.clip(np.ceil((hi - s.lo) / s.passo).astype(int) + 1, 1, s.n); return tuple(slice(x, max(y, x + 1)) for x, y in zip(i, j))
    def capsula(s, a, b, r0, r1=None, k=.004):
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1; q = s.riquadro(a, b, max(r0, r1) + k * 1.5 + .004); P = s.P(q); d = b - a; h = np.clip(((P - a) @ d) / (d @ d + 1e-12), 0, 1); v = np.linalg.norm(P - a - h[..., None] * d, axis=-1) - (r0 + (r1 - r0) * h); s.d[q] = L.unione(s.d[q], v, k)
    def colata(s, pts, r, k=.005):
        for i in range(len(pts) - 1): s.capsula(pts[i], pts[i + 1], r[i], r[i + 1], k)
    def maglia(s):
        from skimage.measure import marching_cubes
        V, F, _, _ = marching_cubes(s.d, 0, spacing=(s.passo,) * 3); V = V + s.lo; a = V[F]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); c = a.mean(1); i = np.clip(np.round((c + nz(n) * s.passo * 1.5 - s.lo) / s.passo).astype(int), 0, s.n - 1); j = np.clip(np.round((c - nz(n) * s.passo * 1.5 - s.lo) / s.passo).astype(int), 0, s.n - 1); 
        if (s.d[tuple(i.T)] - s.d[tuple(j.T)]).mean() < 0: F = F[:, ::-1]
        return V, F
def fili(V, F):
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    n = len(V); g = sp.coo_matrix((np.ones(len(F) * 3), (F.reshape(-1), np.roll(F, 1, 1).reshape(-1))), (n, n)); return connected_components(g, False)[1]
def visibili(V, F, altri=(), raggi=48, dist=.35, minimo=1, seme=1):
    """facce da cui si vede il fuori: raggi attorno alla normale contro la maglia stessa e altre (V,F)"""
    from raggi import Raggi
    VV, FF, o = [V], [F], len(V)
    for v, f in altri: VV.append(v); FF.append(np.asarray(f) + o); o += len(v)
    R = Raggi(np.concatenate(VV), np.concatenate(FF)); a = V[F]; n = nz(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])); g = np.random.default_rng(seme); c = np.zeros(len(F), int)
    for k in range(raggi): d = nz(n * 1.02 + nz(g.normal(size=n.shape))); b = g.dirichlet((1, 1, 1), len(F)); o_ = (a * b[..., None]).sum(1) + n * .0008; c += ~np.isfinite(R.distanza(o_, d, dist))
    return c >= minimo
def pulisci(V, F):
    u, i = np.unique(F, return_inverse=True); return V[u], i.reshape(-1, 3)
def riduci(V, F, n):
    import fast_simplification as FS
    if len(F) <= n: return V, F
    v, f = FS.simplify(V.astype(np.float32), F.astype(np.int32), target_count=int(n), agg=4); return v.astype(float), f.astype(int)
def liscia(V, F, giri=2, l=.5):
    import scipy.sparse as sp
    n = len(V); g = sp.coo_matrix((np.ones(len(F) * 6), (np.r_[F.reshape(-1), np.roll(F, 1, 1).reshape(-1)], np.r_[np.roll(F, 1, 1).reshape(-1), F.reshape(-1)])), (n, n)).tocsr(); g.data[:] = 1; k = np.asarray(g.sum(1)).ravel().clip(1)
    for _ in range(giri): V = V + l * ((g @ V) / k[:, None] - V); V = V - l * 1.03 * ((g @ V) / k[:, None] - V)
    return V

# come lamiera.da_maglia, con isole più grandi: la cera ha tante colate e le isole piccole sprecano il foglio
def da_maglia_larga(V, F, mat='cera', nome='', facce=None, tipo=None):
    """una maglia qualunque (triangoli) con UV fatte da xatlas, in metri. facce: riduci a questo numero di triangoli prima"""
    import xatlas
    V, F = np.asarray(V, np.float32), np.asarray(F, np.uint32)
    if facce and len(F) > facce: import fast_simplification as FS; V, F = FS.simplify(V, F.astype(np.int32), target_count=int(facce)); F = F.astype(np.uint32)
    at = xatlas.Atlas(); at.add_mesh(V, F); co_ = xatlas.ChartOptions(); co_.max_cost = 9.; co_.normal_deviation_weight = 1.2; co_.max_iterations = 4; at.generate(chart_options=co_); vm, idx, uv = at[0]; idx = np.asarray(idx).reshape(-1, 3); uv = np.asarray(uv, float) * [at.width, at.height]; a, b = uv[idx[:, 1]] - uv[idx[:, 0]], uv[idx[:, 2]] - uv[idx[:, 0]]; A2 = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum(); q = V[F.astype(int)]; A3 = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1).sum(); vm = np.asarray(vm); return L.Pezzo(V.astype(float), vm[idx], (uv * np.sqrt(A3 / A2))[idx].reshape(-1, 2), np.zeros(len(idx)) if tipo is None else tipo, mat, nome)
