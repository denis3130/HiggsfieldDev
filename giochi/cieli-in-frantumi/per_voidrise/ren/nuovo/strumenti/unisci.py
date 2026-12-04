# unisci.py: two meshes joined into one surface: each cut exactly at a plane y = const (triangles split), the two
# cut loops bridged with a strip, the seam smoothed. Used for the anime head (above) on the MakeHuman body (below).
import numpy as np

def taglia(P, T, y, tieni='sotto', extra=None):
    """split the triangles at the plane y; keep 'sotto' (y <= plane) or 'sopra'. extra: per-vertex arrays (n, k) to
    interpolate on the new vertices. Returns P2, T2, loop (ordered vertex indices of the cut), extra2"""
    s = P[:, 1] - y
    if tieni == 'sopra': s = -s
    s = np.where(np.abs(s) < 1e-9, -1e-9, s)          # nothing exactly on the plane
    keep = s <= 0; nuovi = {}; Pn = [P]; En = [extra] if extra is not None else None; n0 = len(P)
    def taglio(a, b):
        k = (min(a, b), max(a, b))
        if k not in nuovi:
            t = s[a] / (s[a] - s[b]); nuovi[k] = n0 + len(nuovi)
            Pn.append((P[a] + t * (P[b] - P[a]))[None])
            if extra is not None: En.append((extra[a] + t * (extra[b] - extra[a]))[None])
        return nuovi[k]
    out = []; bordo = []
    for tri in T:
        k = keep[tri]
        if k.all(): out.append(tri); continue
        if not k.any(): continue
        # rotate so the pattern starts at a kept vertex followed by the odd one
        a, b, c = tri
        if k.sum() == 1:
            i = int(np.where(k)[0][0]); a, b, c = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]
            p, q = taglio(a, b), taglio(a, c); out.append([a, p, q]); bordo.append((p, q))
        else:
            i = int(np.where(~k)[0][0]); c, a, b = tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]   # c removed; a, b kept
            p, q = taglio(b, c), taglio(c, a); out.append([a, b, p]); out.append([a, p, q]); bordo.append((p, q))
    P2 = np.vstack(Pn); T2 = np.array(out, np.int64); E2 = np.vstack(En) if extra is not None else None
    # the loop: the cut edges chained (each new vertex has two)
    nxt = {}
    for p, q in bordo: nxt[p] = q
    start = bordo[0][0]; loop = [start]; v = nxt[start]
    while v != start and len(loop) <= len(bordo): loop.append(v); v = nxt[v]
    # drop vertices nobody uses
    used = np.unique(T2); remap = -np.ones(len(P2), np.int64); remap[used] = np.arange(len(used))
    return P2[used], remap[T2], remap[np.array(loop)], (E2[used] if E2 is not None else None)

def ponte(PA, la, PB, lb):
    """triangles joining loop la (mesh A, below) and loop lb (mesh B, above), both in the same plane; vertex indices of B
    are offset by len(PA). Walks the two loops by angle around their common centre."""
    c = np.vstack([PA[la], PB[lb]]).mean(0)
    def ang(Q): return np.arctan2(Q[:, 2] - c[2], Q[:, 0] - c[0])
    def ordina(P, l):
        a = ang(P[l]);
        if np.sum(np.sin(np.diff(np.r_[a, a[0]]))) < 0: l = l[::-1]; a = a[::-1]       # counter-clockwise (in x-z)
        i0 = int(np.argmin(a)); l = np.roll(l, -i0); a = np.unwrap(np.roll(a, -i0)); return l, a
    la, aa = ordina(PA, la); lb, ab = ordina(PB, lb)
    if ab[0] > aa[0]: pass
    n = len(PA); T = []; i = j = 0; na, nb = len(la), len(lb)
    while i < na or j < nb:
        ai = aa[i] if i < na else np.inf; bj = ab[j] if j < nb else np.inf
        a_n = aa[i + 1] if i + 1 < na else aa[0] + 2 * np.pi; b_n = ab[j + 1] if j + 1 < nb else ab[0] + 2 * np.pi
        if (a_n <= b_n and i < na) or j >= nb:
            T.append([la[i % na], la[(i + 1) % na], n + lb[j % nb]]); i += 1
        else:
            T.append([la[i % na], n + lb[(j + 1) % nb], n + lb[j % nb]]); j += 1
    return np.array(T, np.int64)

def orienta(P, T):
    """flip the bridge triangles whose normal points inward (towards the loop's centre axis)"""
    c = P[np.unique(T)].mean(0); out = T.copy()
    for k, t in enumerate(T):
        n = np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]); m = P[t].mean(0) - c; m[1] = 0
        if n @ m < 0: out[k] = t[::-1]
    return out

def liscia_zona(P, T, sel, iter=8, lam=0.5, mu=-0.53):
    """Taubin smoothing (uniform; lam then mu, so the neck does not shrink) of the selected vertices only"""
    import scipy.sparse as sp
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); n = len(P)
    A = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1
    deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1; Q = P.copy()
    for _ in range(iter):
        for f in (lam, mu):
            M = (A @ Q) / deg[:, None]; Q[sel] += f * (M[sel] - Q[sel])
    return Q

def bordi(T):
    """the boundary loops of a triangle mesh (edges used by one triangle), each ordered"""
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); k = np.sort(E, 1)
    u, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True)
    b = E[c[inv.ravel()] == 1]; nxt = {int(a): int(bb) for a, bb in b}; loops = []; seen = set()
    for s in list(nxt):
        if s in seen: continue
        l = [s]; seen.add(s); v = nxt[s]
        while v != s and v not in seen: l.append(v); seen.add(v); v = nxt.get(v, s)
        loops.append(np.array(l))
    return loops
