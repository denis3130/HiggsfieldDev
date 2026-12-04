# _pieghe.py: find real folds (a triangle whose normal points against its edge neighbours) in a skin
import sys, numpy as np, scipy.sparse as sp
def normali_facce(P, T):
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15)
def vicine(T):
    """for each triangle its edge-adjacent triangles (sparse matrix)"""
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.sort(E, 1)
    f = np.tile(np.arange(len(T)), 3)
    key = E[:, 0].astype(np.int64) * 10_000_000 + E[:, 1]
    o = np.argsort(key); k = key[o]; f = f[o]
    same = k[1:] == k[:-1]; a = f[:-1][same]; b = f[1:][same]
    M = sp.csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), shape=(len(T), len(T)))
    return M
def pieghe(P, T, soglia=-0.2):
    n = normali_facce(P, T); M = vicine(T)
    m = M @ n; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-15)
    d = (n * m).sum(1)
    return np.where(d < soglia)[0], d
if __name__ == '__main__':
    import calva
    s0 = np.load('../pelle.npz'); P0, T, parte = s0['P'], s0['T'], s0['parte']
    for nm in ['../pelle.npz', 'pelle_b.npz', 'pelle_c.npz', 'finale']:
        if nm == 'finale':
            P1 = np.load('pelle_c.npz')['P']; N = calva.normali_disegno(P0, P1, T, parte); P, _ = calva.collo_liscio(P1, T, N)
        else: P = np.load(nm)['P']
        f, d = pieghe(P, T); c = P[T[f]].mean(1); keep = c[:, 1] > 1.42
        print(nm, 'folds (y>1.42):', keep.sum())
        for i in np.where(keep)[0][:30]: print('   ', c[i].round(4), round(d[f[i]], 2))
