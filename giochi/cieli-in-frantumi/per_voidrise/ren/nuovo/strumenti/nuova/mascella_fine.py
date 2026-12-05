# mascella_fine.py: the back end of Ren's jaw, under the ear, made smooth.
# mascella.py cuts the jaw's underside with a solid that ends against two upright walls (|x| 0.056 and z_lim), and
# its first step (taking the sides of the lower face back) also stops at |x| 0.056. Where these meet the skin under
# the ear they left a hook-shaped crease, and along it a few folded triangles: in the page, thin black lines behind
# the jaw when the head turns. In his side drawing the jaw's edge runs back to the lobe and nothing goes up to the
# ear. Here the skin around the jaw's back end is re-made as the smoothest surface that meets the skin around it
# (bi-Laplacian with cotangent weights, everything else held still), and blended in with a soft weight, so the V
# edge fades out over a few millimetres before the ear instead of turning up toward it.
#   python3 mascella_fine.py [in=pelle_f2.npz] [out=pelle_f4.npz]
import os, sys, numpy as np, scipy.sparse as sp, scipy.sparse.linalg as spla
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from orecchio_via import laplaciano_cot

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# where the skin is re-made (both sides): out from the middle past the jaw's last straight stretch, between the
# throat and the ear's middle, between the back of the lobe and the cheek. The V edge itself stays up to |x| 0.047
X_FADE = (0.047, 0.053)
Y_LO, Y_HI = (1.548, 1.556), (1.600, 1.610)
Z_LO, Z_HI = (0.018, 0.026), (0.068, 0.078)

def peso(P, parte):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    return (ss(*X_FADE, x) * ss(*Y_LO, y) * (1 - ss(*Y_HI, y)) * ss(*Z_LO, z) * (1 - ss(*Z_HI, z))
            * (parte == 1))

def umbrella(T, n):
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]
    J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(n, n)); A.data[:] = 1.0
    deg = np.asarray(A.sum(1)).ravel()
    return (A - sp.diags(deg)).tocsr(), np.maximum(deg, 1)

def liscia(P, T, U, giri_cot=2):
    """the positions inside U re-made as the smoothest surface that meets the rest"""
    n = len(P); I = np.where(U)[0]; F = np.where(~U)[0]; Q = P.copy()
    L, deg = umbrella(T, n); K = (L @ sp.diags(1.0 / deg) @ L).tocsr()
    Q[I] = spla.splu(K[I][:, I].tocsc()).solve(-(K[I][:, F] @ Q[F]))
    for _ in range(giri_cot):                     # cotangent weights, taken from the smooth surface of the round before
        C, M = laplaciano_cot(Q, T); K = (C @ sp.diags(1.0 / M) @ C).tocsr()
        Q[I] = spla.splu(K[I][:, I].tocsc()).solve(-(K[I][:, F] @ Q[F]))
    return Q

def diedri(P, T):
    """per edge with two faces: the angle between their normals (degrees) and the edge's middle"""
    E = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; fi = np.tile(np.arange(len(T)), 3)
    k = np.sort(E, 1); o = np.lexsort((k[:, 1], k[:, 0])); k, fi = k[o], fi[o]
    s = (k[1:] == k[:-1]).all(1); a, b, e = fi[:-1][s], fi[1:][s], k[:-1][s]
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-18)
    return np.degrees(np.arccos(np.clip((fn[a] * fn[b]).sum(1), -1, 1))), P[e].mean(1)

def mascella_fine(P, T, parte, verbose=True):
    w = peso(P, parte)
    U = w > 0.005
    F = liscia(P, T, U)
    Q = P + w[:, None] * (F - P)
    if verbose:
        for nome, X in (('before', P), ('after', Q)):
            ang, m = diedri(X, T)
            zona = (np.abs(m[:, 0]) > 0.040) & (m[:, 1] > 1.545) & (m[:, 1] < 1.615) & (m[:, 2] > 0.0) & (m[:, 2] < 0.08)
            print('  %-6s creased edges near the jaw end: >25 deg %3d, >60 deg %3d, folded (>120) %3d'
                  % (nome, (zona & (ang > 25)).sum(), (zona & (ang > 60)).sum(), (zona & (ang > 120)).sum()))
        d = np.linalg.norm(Q - P, axis=1)
        print('  re-made %d vertices (weight > 0.5: %d), moved max %.1f mm, mean %.1f mm'
              % (U.sum(), (w > 0.5).sum(), d.max() * 1000, d[U].mean() * 1000))
    return Q, w

if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else 'pelle_f2.npz'; dst = sys.argv[2] if len(sys.argv) > 2 else 'pelle_f4.npz'
    d = np.load(os.path.join(HERE, src)); P, T, parte, P0 = d['P'], d['T'], d['parte'], d['P0']
    Q, w = mascella_fine(P, T, parte)
    np.savez(os.path.join(HERE, dst), P=Q, T=T, parte=parte, P0=P0)
    print('saved', dst)
