# spiega.py: unfold the skin. Where a triangle points against its neighbours the surface has a tiny fold (some
# were already in the original skin at the neck seam, more came from reshaping the head on the neck): from the
# front those triangles are culled, so the background or the black outline behind shows through as specks.
# Each fold is relaxed with its neighbourhood (plain averaging of the vertices around it, a few rings wide, the rest
# of the skin fixed) until no triangle points backwards; the ear keeps its real creases.
import numpy as np, scipy.sparse as sp

def normali_facce(P, T):
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15)

def vicine_facce(T):
    """edge-adjacent triangles as a sparse matrix"""
    E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
    f = np.tile(np.arange(len(T)), 3); key = E[:, 0].astype(np.int64) * 10_000_000 + E[:, 1]
    o = np.argsort(key); k = key[o]; f = f[o]; same = k[1:] == k[:-1]; a = f[:-1][same]; b = f[1:][same]
    return sp.csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), shape=(len(T), len(T)))

def adiacenza(T, n):
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]; J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(n, n)); A.data[:] = 1.0
    return A

def orecchio(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    return np.exp(-(((x - 0.070) / 0.020) ** 2 + ((y - 1.597) / 0.030) ** 2 + ((z - 0.028) / 0.028) ** 2))

def pieghe(P, T, Mf, soglia=0.0, ymin=1.42):
    n = normali_facce(P, T); m = Mf @ n; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-15)
    d = (n * m).sum(1); c = P[T].mean(1)
    return np.where((d < soglia) & (c[:, 1] > ymin) & (orecchio(c) < 0.35))[0]

def normali_vertici(P, T, A, giri=3):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)
    for _ in range(giri):
        N = A @ N + N; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)
    return N

def spiega(P, T, anelli=2, giri=12, round_max=12, soglia=0.0, anelli_max=5, tangente=False, verbose=True):
    """the vertices around each fold are smoothed (Taubin: one step in, one a little bigger out, so the skin does not
    shrink); with tangente=True they only slide along the surface (for uneven triangles on a smooth shape)"""
    Q = P.copy(); Mf = vicine_facce(T); A = adiacenza(T, len(P))
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; Nv = normali_vertici(P, T, A)
    mosso = np.zeros(len(P), bool)
    f = pieghe(Q, T, Mf, soglia)
    if verbose: print('folds before:', len(f))
    r = 0
    while len(f) and r < round_max:
        reg = np.zeros(len(P), bool); reg[np.unique(T[f])] = True
        for _ in range(min(anelli + r // 3, anelli_max)):       # wider each few rounds if a fold resists
            reg = reg | (A @ reg.astype(float) > 0)
        w = reg[:, None].astype(float)
        for _ in range(giri):
            for lam in ((0.5,) if tangente else (0.5, -0.53)):
                dl = (A @ Q) / deg - Q
                if tangente: dl -= (dl * Nv).sum(1, keepdims=True) * Nv
                Q = Q + lam * w * dl
        mosso |= reg; r += 1
        f = pieghe(Q, T, Mf, soglia)
    if verbose:
        print('folds after: %d (%d rounds), moved verts %d, max shift %.2f mm'
              % (len(f), r, mosso.sum(), 1000 * np.linalg.norm(Q - P, axis=1).max()))
        for i in f: print('   left:', Q[T[i]].mean(0).round(4))
    return Q, mosso

def orienta(T, P):
    """one winding for the whole skin: walking from triangle to triangle across shared edges, each neighbour is
    turned so that the shared edge runs the other way (a consistently oriented surface); then the whole skin faces
    out (positive volume). The stitch between head and neck and a few triangles of the decimated head were wound
    the wrong way: seen from the front they were culled, and the background or the outline showed through."""
    from collections import deque
    T = T.copy(); n = len(T)
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); s = np.sort(E, 1)
    key = s[:, 0].astype(np.int64) * 10_000_000 + s[:, 1]; f = np.tile(np.arange(n), 3)
    o = np.argsort(key, kind='stable'); k = key[o]; fo = f[o]
    nb = [[] for _ in range(n)]
    same = np.where(k[1:] == k[:-1])[0]
    for i in same: a, b = fo[i], fo[i + 1]; nb[a].append(b); nb[b].append(a)
    def lati(t): return {(t[0], t[1]), (t[1], t[2]), (t[2], t[0])}
    fatto = np.zeros(n, bool); girati = 0
    for seme in range(n):
        if fatto[seme]: continue
        fatto[seme] = True; q = deque([seme])
        while q:
            a = q.popleft(); la = lati(T[a])
            for b in nb[a]:
                if fatto[b]: continue
                lb = lati(T[b])
                if la & lb: T[b] = T[b][::-1]; girati += 1          # same direction on the shared edge: turn b
                fatto[b] = True; q.append(b)
    v = np.einsum('ij,ij->i', P[T[:, 0]], np.cross(P[T[:, 1]], P[T[:, 2]])).sum() / 6
    if v < 0: T = T[:, ::-1]
    return T, girati

def _dot(u, v): return np.einsum('ij,ij->i', u, v)

def punto_triangolo(p, a, b, c):
    """closest point on triangle abc to p (vectorised, Ericson's regions)"""
    ab, ac, ap = b - a, c - a, p - a
    d1, d2 = _dot(ab, ap), _dot(ac, ap)
    bp = p - b; d3, d4 = _dot(ab, bp), _dot(ac, bp)
    cp = p - c; d5, d6 = _dot(ab, cp), _dot(ac, cp)
    va = d3 * d6 - d5 * d4; vb = d5 * d2 - d1 * d6; vc = d1 * d4 - d3 * d2
    den = np.maximum(va + vb + vc, 1e-30)
    v = vb / den; w = vc / den
    out = a + ab * v[:, None] + ac * w[:, None]                                   # inside
    # edges
    m = (vc <= 0) & (d1 >= 0) & (d3 <= 0); t = d1 / np.where(d1 - d3 == 0, 1, d1 - d3); out[m] = (a + ab * t[:, None])[m]
    m = (vb <= 0) & (d2 >= 0) & (d6 <= 0); t = d2 / np.where(d2 - d6 == 0, 1, d2 - d6); out[m] = (a + ac * t[:, None])[m]
    m = (va <= 0) & ((d4 - d3) >= 0) & ((d5 - d6) >= 0)
    t = (d4 - d3) / np.where((d4 - d3) + (d5 - d6) == 0, 1, (d4 - d3) + (d5 - d6)); out[m] = (b + (c - b) * t[:, None])[m]
    # vertices
    m = (d1 <= 0) & (d2 <= 0); out[m] = a[m]
    m = (d3 >= 0) & (d4 <= d3); out[m] = b[m]
    m = (d6 >= 0) & (d5 <= d6); out[m] = c[m]
    return out

def proietta_su(Q, P, T, k=16):
    """each point of Q onto the nearest point of the surface (P, T)"""
    from scipy.spatial import cKDTree
    C = P[T].mean(1); _, J = cKDTree(C).query(Q, k=k, workers=-1)
    best = Q.copy(); bd = np.full(len(Q), np.inf)
    for j in range(k):
        t = T[J[:, j]]; c = punto_triangolo(Q, P[t[:, 0]], P[t[:, 1]], P[t[:, 2]])
        d = np.linalg.norm(c - Q, axis=1); m = d < bd; best[m] = c[m]; bd[m] = d[m]
    return best

def spiana(P, T, fermi=None, round_max=10, verbose=True):
    """the folds taken out by sliding the vertices around them along the skin, then laid back exactly on the
    surface they came from (the shape does not change, only how the triangles cover it); `fermi`: vertices that
    must not move (the drawn face)"""
    Q = P.copy(); Mf = vicine_facce(T); A = adiacenza(T, len(P))
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; Nv = normali_vertici(P, T, A)
    libero = np.ones(len(P)) if fermi is None else (~fermi).astype(float)
    f = pieghe(Q, T, Mf); n0 = len(f); r = 0; mosso = np.zeros(len(P), bool)
    while len(f) and r < round_max:
        reg = np.zeros(len(P), bool); reg[np.unique(T[f])] = True
        for _ in range(min(2 + r // 2, 6)): reg = reg | (A @ reg.astype(float) > 0)
        w = (reg * libero)[:, None]
        for _ in range(12):
            dl = (A @ Q) / deg - Q; dl -= (dl * Nv).sum(1, keepdims=True) * Nv; Q = Q + 0.5 * w * dl
        m = reg & (libero > 0); Q[m] = proietta_su(Q[m], P, T); mosso |= m
        r += 1; f = pieghe(Q, T, Mf)
    if verbose:
        d = np.linalg.norm(Q - P, axis=1)
        print('folds %d -> %d (%d rounds); moved %d verts, slide max %.1f mm' % (n0, len(f), r, mosso.sum(), 1000 * d.max()))
        for i in f: print('   left:', Q[T[i]].mean(0).round(4))
    return Q, mosso

def viso_disegnato(P0, parte):
    """the vertices under the drawn features of the face (mouth, nose, eyes and brows, measured on faccia.png):
    these must not slide, or the approved drawing would slide with them"""
    x, y, z = np.abs(P0[:, 0]), P0[:, 1], P0[:, 2]
    bocca = (y > 1.553) & (y < 1.585) & (x < 0.020)
    naso = (y > 1.576) & (y < 1.605) & (x < 0.014)
    occhi = (y > 1.595) & (y < 1.646) & (x < 0.062)
    return (parte == 1) & (z > 0.045) & (bocca | naso | occhi)

def pulisci(P, T, P0, parte, verbose=True):
    """winding first, then the folds slid out along the skin; what still folds (a real crease) is smoothed in
    place, never on the drawn face"""
    T, girati = orienta(T, P0)
    fermi = viso_disegnato(P0, parte)
    Q, m1 = spiana(P, T, fermi, verbose=verbose)
    Mf = vicine_facce(T)
    if len(pieghe(Q, T, Mf)):
        A = adiacenza(T, len(P)); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
        for r in range(8):
            f = pieghe(Q, T, Mf)
            if not len(f): break
            reg = np.zeros(len(P), bool); reg[np.unique(T[f])] = True
            for _ in range(2 + r // 2): reg = reg | (A @ reg.astype(float) > 0)
            w = (reg & ~fermi)[:, None].astype(float)
            for _ in range(10):
                for lam in (0.5, -0.53): Q = Q + lam * w * ((A @ Q) / deg - Q)
        if verbose: print('after smoothing the creases: folds %d, max shift %.1f mm'
                          % (len(pieghe(Q, T, Mf)), 1000 * np.linalg.norm(Q - P, axis=1).max()))
    return Q, T, girati
