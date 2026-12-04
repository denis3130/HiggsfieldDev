# faccia.py: the MakeHuman face made an anime face (his drawing): the eye sockets and the lips filled with a smooth membrane
# (harmonic fill, the rim pinned), the nose made smaller, so the drawn eyes, brows and mouth lie on a calm surface.
import numpy as np, json, os
import scipy.sparse as sp, scipy.sparse.linalg as spl
import forma

def vicini(F, n):
    E = set()
    for f in F:
        f = list(f)
        for a, b in zip(f, f[1:] + f[:1]): E.add((min(a, b), max(a, b)))
    E = np.array(sorted(E)); A = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(n, n)).tocsr()
    return A

def riempi(P, A, dentro, quanto=1.0):
    """harmonic fill: the vertices 'dentro' moved to the average of their neighbours (Laplace, rim fixed); quanto blends"""
    n = len(P); idx = np.where(dentro)[0]; k = {v: i for i, v in enumerate(idx)}
    deg = np.asarray(A.sum(1)).ravel(); Ai = A[idx][:, idx]; L = sp.diags(deg[idx]) - Ai
    rhs = A[idx][:, ~dentro] @ P[~dentro]
    X = np.column_stack([spl.spsolve(L.tocsc(), rhs[:, c]) for c in range(3)])
    Q = P.copy(); Q[idx] = P[idx] * (1 - quanto) + X * quanto
    return Q

def anime(P, F, fb, J, cfg=None):
    c = dict(occhi=1.55, avanti=0.004, bocca=(0.026, 0.012), naso=0.55); c.update(cfg or {})
    V0, F0, FT0, UV0, G0, NOMI, GR, RIG = forma.base()
    used = np.unique(F[fb].ravel()); body = np.zeros(len(P), bool); body[used] = True
    A = vicini(F[fb], len(P))
    Q = P.copy()
    # the eyes: around each eyeball (helper-l-eye / helper-r-eye), the sockets and lids filled
    for side in ('l', 'r'):
        e = P[GR['helper-%s-eye' % side]]; cen = e.mean(0); r = np.linalg.norm(e - cen, axis=1).max()
        d = np.linalg.norm(P - cen, axis=1); m = body & (d < r * c['occhi']) & (P[:, 2] > cen[2] - r * 0.6)
        Q = riempi(Q, A, m)
        # the membrane a little forward, at the eyeball's front (anime eyes are not sunk)
        front = cen[2] + r * 0.85; t = np.clip(1 - d / (r * c['occhi']), 0, 1); Q[m, 2] = np.maximum(Q[m, 2], front * t[m] + Q[m, 2] * (1 - t[m]))
    # the mouth: the lips flattened (a box around the mouth below the nose)
    hw = (P[:, 2] > J['head'][2]) & body
    nose = np.where(hw)[0][np.argmax(P[hw, 2])]; np_ = P[nose]
    mouth_c = np.array([0.0, np_[1] - 0.024, np_[2] - 0.02])
    bx, by = c['bocca']; m = body & (np.abs(P[:, 0]) < bx) & (np.abs(P[:, 1] - mouth_c[1]) < by) & (P[:, 2] > np_[2] - 0.045)
    Q = riempi(Q, A, m)
    # the nose: its relief over a filled face, kept at 'naso'
    m = body & (np.abs(P[:, 0]) < 0.02) & (P[:, 1] > np_[1] - 0.012) & (P[:, 1] < np_[1] + 0.035) & (P[:, 2] > np_[2] - 0.035)
    flat = riempi(Q, A, m); Q[m] = flat[m] + (Q[m] - flat[m]) * c['naso']
    return Q

def riempi2(P, A, dentro):
    """biharmonic fill (thin plate): the vertices 'dentro' continue the surrounding surface with its curvature
    (no dent: the fill bulges like the face around it); the two rings outside are kept"""
    deg = np.asarray(A.sum(1)).ravel(); L = (sp.diags(deg) - A).tocsr(); L2 = (L @ L).tocsr()
    idx = np.where(dentro)[0]; fuori = ~dentro
    M = L2[idx][:, idx].tocsc(); rhs = -(L2[idx][:, fuori] @ P[fuori])
    X = np.column_stack([spl.spsolve(M, rhs[:, c]) for c in range(3)])
    Q = P.copy(); Q[idx] = X
    return Q
