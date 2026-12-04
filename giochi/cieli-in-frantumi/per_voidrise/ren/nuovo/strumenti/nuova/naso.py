# naso.py: the nose as in his drawings (pelle_d.npz -> pelle_e.npz). His profile draws a straight bridge down to a
# sharp tip and a short underside that slants back to the lip; his 3/4 view draws the bridge as one clean line with
# the tip standing out of the far cheek. That needs a narrow nose: seen from 35 degrees, a nose whose sides are
# steeper than 35 degrees from the face's direction hides its far side, and its ridge becomes the outline. The old
# nose was round (about 50 degrees near the ridge), so at 3/4 its far side showed and the outline ran along its foot.
#
# The skin's triangles there were 5 mm and not symmetric (no vertices on the middle line), too coarse for a ridge.
# So the nose is remeshed: the triangles over the nose are taken out and the hole is filled again by a constrained
# triangulation (the hole's own border kept exactly, so the rest of the skin is untouched) through a symmetric grid
# that is dense near the middle line. Each new point gets its height from the target surface (seen from the front
# the nose is a height field) and its original position (p0, which lays the drawn face) from the old triangle under
# it, so the drawn face does not move.
#
# Target: the face without the nose (each row of the skin beside the nose, continued under it as a parabola) and the
# nose as a wedge, joined with a smooth maximum; its ridge is his profile line, its sides 27 degrees from straight
# ahead, the root between the eyes blunter and both ends fading into the old skin.
import os, sys, numpy as np
import triangle
import json as _json, os as _os
# (lines traced on Denis's drawings stay out of the repository: they are read from a file kept next to the drawings)
_TRACCE = _json.load(open(_os.environ.get('TRACCE', _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'anteprima', '_tracce.json'))))
HERE = os.path.dirname(os.path.abspath(__file__))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
# his profile (rif_profilo.png, the skin's edge of the drawn outline: y, z), from the root to the lip
PROFILO = [tuple(p) for p in _TRACCE['naso.PROFILO']]
ALFA = 27.0                       # the sides, degrees from straight ahead
R_CRESTA = 0.0006                 # the ridge's rounding
K_UNIONE = 0.0015                 # the smooth maximum where the nose rises from the face
Y_SU, Y_GIU = (1.6000, 1.6075), (1.5772, 1.5752)   # where the new nose fades into the old skin (full, none)
X_NASO = 0.0175                   # the area that is remeshed: |x| < X_NASO (past the old nose's foot, which
                                  # reached 13-14 mm: a border on it left a ridge and a groove beside the nose) ...
Y_NASO = (1.5745, 1.6085)         # ... between these heights
def cresta(y):
    yy = np.array([p[0] for p in PROFILO][::-1]); zz = np.array([p[1] for p in PROFILO][::-1])
    return np.interp(y, yy, zz)
def alfa(y):                      # blunter toward the root
    return ALFA + 18.0 * ss(1.597, 1.606, y)
def cuneo(x, y):
    a = np.abs(x); r = R_CRESTA
    return cresta(y) - (np.sqrt(a * a + r * r) - r) / np.tan(np.radians(alfa(y)))
def smax(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1); return a * h + b * (1 - h) + k * h * (1 - h)
def zbuffer(P, T, box, ris):
    """the skin's front-most depth seen from the front, on a grid over box = (x0, x1, y0, y1)"""
    x0, x1, y0, y1 = box
    W = int(round((x1 - x0) / ris)) + 1; H = int(round((y1 - y0) / ris)) + 1
    zb = np.full(H * W, -np.inf)
    A, B, C = T[:, 0], T[:, 1], T[:, 2]
    X, Y, D = P[:, 0], P[:, 1], P[:, 2]
    keep = (np.maximum.reduce([X[A], X[B], X[C]]) > x0) & (np.minimum.reduce([X[A], X[B], X[C]]) < x1) & \
           (np.maximum.reduce([Y[A], Y[B], Y[C]]) > y0) & (np.minimum.reduce([Y[A], Y[B], Y[C]]) < y1)
    A, B, C = A[keep], B[keep], C[keep]
    lung = np.max([np.hypot(X[A] - X[B], Y[A] - Y[B]), np.hypot(X[B] - X[C], Y[B] - Y[C]), np.hypot(X[C] - X[A], Y[C] - Y[A])], 0)
    n = np.maximum(1, np.ceil(lung / (0.5 * ris))).astype(int)
    for k in np.unique(n):
        t = np.nonzero(n == k)[0]
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij'); m = i + j <= k
        a = (i[m] / k)[None]; b = (j[m] / k)[None]; c = 1 - a - b
        px = a * X[A[t], None] + b * X[B[t], None] + c * X[C[t], None]
        py = a * Y[A[t], None] + b * Y[B[t], None] + c * Y[C[t], None]
        pd = a * D[A[t], None] + b * D[B[t], None] + c * D[C[t], None]
        ci = np.round((px - x0) / ris).astype(int).ravel(); ri = np.round((py - y0) / ris).astype(int).ravel()
        ok = (ci >= 0) & (ci < W) & (ri >= 0) & (ri < H)
        np.maximum.at(zb, ri[ok] * W + ci[ok], pd.ravel()[ok])
    return zb.reshape(H, W)
def campiona(G, box, ris, x, y):
    x0, x1, y0, y1 = box
    fx = (x - x0) / ris; fy = (y - y0) / ris
    i0 = np.clip(np.floor(fy).astype(int), 0, G.shape[0] - 2); j0 = np.clip(np.floor(fx).astype(int), 0, G.shape[1] - 2)
    ty = fy - i0; tx = fx - j0
    return (G[i0, j0] * (1 - tx) * (1 - ty) + G[i0, j0 + 1] * tx * (1 - ty) + G[i0 + 1, j0] * (1 - tx) * ty + G[i0 + 1, j0 + 1] * tx * ty)
def senza_naso(Zc, box, ris):
    """the face under the nose: each row continued from the skin at |x| 14-20 mm with a parabola through x = 0"""
    x0, x1, y0, y1 = box
    xs = x0 + np.arange(Zc.shape[1]) * ris
    Z = Zc.copy()
    fuori = (np.abs(xs) >= 0.014) & (np.abs(xs) <= 0.020)
    for i in range(Zc.shape[0]):
        a = np.abs(xs[fuori]); z = Zc[i, fuori]
        ok = np.isfinite(z)
        if ok.sum() < 6: continue
        c = np.polyfit(a[ok] ** 2, z[ok], 1)                     # z = c0 x^2 + c1
        inside = np.abs(xs) < 0.014
        Z[i, inside] = np.polyval(c, xs[inside] ** 2)
    return Z
def bersaglio(Zc, box, ris, x, y):
    zc = campiona(Zc, box, ris, x, y)
    zr = campiona(senza_naso(Zc, box, ris), box, ris, x, y)
    zn = smax(zr, cuneo(x, y), K_UNIONE)
    w = ss(Y_SU[1], Y_SU[0], y) * ss(Y_GIU[1], Y_GIU[0], y) * ss(X_NASO - 0.0005, X_NASO - 0.004, np.abs(x))
    return zc + w * (zn - zc), zc
def vicini(T):
    """triangles that share an edge, as pairs"""
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e.sort(1)
    f = np.tile(np.arange(len(T)), 3)
    o = np.lexsort((e[:, 1], e[:, 0])); e, f = e[o], f[o]
    s = np.nonzero((e[1:] == e[:-1]).all(1))[0]
    return np.stack([f[s], f[s + 1]], 1)
def componente(n, coppie, semi, ammessi):
    import scipy.sparse as sp, scipy.sparse.csgraph as cg
    m = ammessi[coppie[:, 0]] & ammessi[coppie[:, 1]]
    a, b = coppie[m, 0], coppie[m, 1]
    G = sp.coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n))
    _, lab = cg.connected_components(G, directed=False)
    return np.isin(lab, lab[semi]) & ammessi
def un_pezzo(T, via, seme):
    """the selection as one disc: its piece that holds the seed, with any hole in it filled"""
    cp = vicini(T)
    via = componente(len(T), cp, [seme], via)
    fuori = ~via
    lontano = np.nonzero(fuori)[0][0]                       # a triangle outside, far from the nose
    raggiunti = componente(len(T), cp, [lontano], fuori)
    return ~raggiunti
def anello(Tr):
    """the border of a set of triangles as one closed loop of vertex indices (in order)"""
    e = np.sort(np.vstack([Tr[:, [0, 1]], Tr[:, [1, 2]], Tr[:, [2, 0]]]), 1)
    u, c = np.unique(e, axis=0, return_counts=True); b = u[c == 1]
    # directed border edges, as the triangles run them
    d = np.vstack([Tr[:, [0, 1]], Tr[:, [1, 2]], Tr[:, [2, 0]]])
    bs = set(map(tuple, b)); dd = [tuple(x) for x in d if tuple(sorted(x)) in bs]
    nxt = dict(dd)
    assert len(nxt) == len(dd), 'the border touches itself'
    start = dd[0][0]; loop = [start]; v = nxt[start]
    while v != start:
        loop.append(v); v = nxt[v]
        assert len(loop) <= len(dd), 'not one loop'
    assert len(loop) == len(dd), 'more than one border loop (%d of %d edges)' % (len(loop), len(dd))
    return np.array(loop)
def griglia():
    xs = np.array([0, 0.45, 0.9, 1.4, 2.0, 2.7, 3.5, 4.4, 5.5, 6.8, 8.3, 10.0, 11.8, 13.7, 15.6, 17.5]) / 1000
    xs = np.concatenate([-xs[:0:-1], xs])
    ys = np.arange(Y_NASO[0] + 0.0004, Y_NASO[1], 0.0009)
    X, Y = np.meshgrid(xs, ys); return np.stack([X.ravel(), Y.ravel()], 1)
def dist_bordo(q, poly):
    a = poly; b = np.roll(poly, -1, 0); ab = b - a
    t = np.clip(((q[:, None, :] - a[None]) * ab[None]).sum(2) / (ab * ab).sum(1)[None], 0, 1)
    pr = a[None] + t[..., None] * ab[None]
    return np.sqrt(((q[:, None, :] - pr) ** 2).sum(2)).min(1)
def dentro(q, poly):
    x, y = q[:, 0], q[:, 1]; c = np.zeros(len(q), bool)
    for (xa, ya), (xb, yb) in zip(poly, np.roll(poly, -1, 0)):
        s = ((ya > y) != (yb > y)); xi = xa + (y - ya) * (xb - xa) / np.where(yb != ya, yb - ya, 1)
        c ^= s & (x < xi)
    return c
def bary_xy(q, Pa, Pb, Pc):
    """for each point q, the triangle (of those given) that covers it in x-y and its barycentric coordinates"""
    d = (Pb[:, 1] - Pc[:, 1]) * (Pa[:, 0] - Pc[:, 0]) + (Pc[:, 0] - Pb[:, 0]) * (Pa[:, 1] - Pc[:, 1])
    l1 = ((Pb[None, :, 1] - Pc[None, :, 1]) * (q[:, None, 0] - Pc[None, :, 0]) + (Pc[None, :, 0] - Pb[None, :, 0]) * (q[:, None, 1] - Pc[None, :, 1])) / d[None]
    l2 = ((Pc[None, :, 1] - Pa[None, :, 1]) * (q[:, None, 0] - Pc[None, :, 0]) + (Pa[None, :, 0] - Pc[None, :, 0]) * (q[:, None, 1] - Pc[None, :, 1])) / d[None]
    l3 = 1 - l1 - l2
    worst = np.minimum(np.minimum(l1, l2), l3)
    k = np.argmax(worst, 1); r = np.arange(len(q))
    return k, np.stack([l1[r, k], l2[r, k], l3[r, k]], 1), worst[r, k]
def rifai(P, T, parte, P0, verbose=True):
    box = (-0.030, 0.030, 1.560, 1.625); ris = 0.0002
    Zc = zbuffer(P, T, box, ris)
    # the triangles over the nose: centroid inside the area and on the front-most layer
    c = P[T].mean(1)
    zf = campiona(Zc, box, ris, c[:, 0], c[:, 1])
    via = (np.abs(c[:, 0]) < X_NASO) & (c[:, 1] > Y_NASO[0]) & (c[:, 1] < Y_NASO[1]) & (c[:, 2] > zf - 0.002) & (c[:, 2] > 0.10)
    via = un_pezzo(T, via, np.argmax(np.where(via, c[:, 2], -1)))
    Tr = T[via]
    loop = anello(Tr)
    poly = P[loop][:, :2]
    if verbose: print('nose: %d triangles out, border of %d points' % (len(Tr), len(loop)))
    # new points: the grid inside the hole, kept away from its border
    g = griglia()
    g = g[dentro(g, poly) & (dist_bordo(g, poly) > 0.0009)]
    pts = np.vstack([poly, g])
    seg = np.stack([np.arange(len(loop)), (np.arange(len(loop)) + 1) % len(loop)], 1)
    tri = triangle.triangulate({'vertices': pts, 'segments': seg}, 'pY')
    assert len(tri['vertices']) == len(pts), 'the triangulation added points'
    Tn = tri['triangles']
    # the loop's direction: triangle gives counter-clockwise triangles (normal toward +z, outward like the skin's)
    nv = len(P); idx = np.concatenate([loop, nv + np.arange(len(g))])
    Tn = idx[Tn]
    # heights and original positions of the new points
    zt, _ = bersaglio(Zc, box, ris, g[:, 0], g[:, 1])
    k, l, worst = bary_xy(g, P[Tr[:, 0]], P[Tr[:, 1]], P[Tr[:, 2]])
    if verbose: print('new points %d; worst barycentric %.3f (>= -0.01: every point over an old triangle)' % (len(g), worst.min()))
    G0 = l[:, :1] * P0[Tr[k, 0]] + l[:, 1:2] * P0[Tr[k, 1]] + l[:, 2:] * P0[Tr[k, 2]]
    Pn = np.vstack([P, np.column_stack([g, zt])]); P0n = np.vstack([P0, G0])
    partn = np.concatenate([parte, np.ones(len(g), parte.dtype)])
    # the border points stay; the old skin's points next to the nose follow the target too (within the fade)
    Tn_all = np.vstack([T[~via], Tn])
    # drop the points no triangle uses any more
    used = np.unique(Tn_all); remap = np.full(len(Pn), -1); remap[used] = np.arange(len(used))
    out = dict(P=Pn[used], T=remap[Tn_all], parte=partn[used], P0=P0n[used])
    if verbose:
        print('skin: %d -> %d points, %d -> %d triangles' % (len(P), len(used), len(T), len(Tn_all)))
    return out
if __name__ == '__main__':
    s = np.load(os.path.join(HERE, 'pelle_d.npz')); P, T, parte = s['P'], s['T'], s['parte']
    P0 = np.load(os.path.join(HERE, '..', 'pelle.npz'))['P']
    o = rifai(P, T, parte, P0)
    np.savez(os.path.join(HERE, 'pelle_e.npz'), **o)
    print('pelle_e.npz')
