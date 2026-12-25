# I cavalieri di pietra: scolpiti con le distanze (forme fuse una nell'altra), poi resi maglia (superficie sola), spezzati, alleggeriti e consumati.
#   python statue.py   -> S/statue.npz ; metti_statue(st) le mette nelle stanze
import sys; from utili import *; from numba import njit, prange
@njit(cache=True, fastmath=True)
def sm(a, b, k): h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25
@njit(cache=True, fastmath=True)
def cap(x, y, z, a, b, r0, r1):
    px, py, pz = x - a[0], y - a[1], z - a[2]; bx, by, bz = b[0] - a[0], b[1] - a[1], b[2] - a[2]; t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = min(1., max(0., t)); return ((px - bx * t) ** 2 + (py - by * t) ** 2 + (pz - bz * t) ** 2) ** .5 - (r0 + (r1 - r0) * t)
@njit(cache=True, fastmath=True)
def eli(x, y, z, cx, cy, cz, a, b, c): px, py, pz = (x - cx) / a, (y - cy) / b, (z - cz) / c; k = (px * px + py * py + pz * pz) ** .5; q = ((px / a) ** 2 + (py / b) ** 2 + (pz / c) ** 2) ** .5; return k * (k - 1) / max(q, 1e-6)
@njit(cache=True, fastmath=True)
def box(x, y, z, cx, cy, cz, a, b, c, r): px, py, pz = abs(x - cx) - a + r, abs(y - cy) - b + r, abs(z - cz) - c + r; o = (max(px, 0.) ** 2 + max(py, 0.) ** 2 + max(pz, 0.) ** 2) ** .5; return o + min(max(px, max(py, pz)), 0.) - r
@njit(cache=True, fastmath=True)
def sM(a, b, k): h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25
@njit(cache=True, fastmath=True)
def pieghe(an, n, f): c = np.cos(an * n + f); return 1. - abs(c) ** .7 if c > 0 else 1. - .35 * abs(c) ** .7   # creste tonde e solchi stretti, come la stoffa pesante
@njit(cache=True, fastmath=True)
def cavaliere(x, y, z, elmo, fine):   # alto 2.30 m, guarda verso +z, le mani una sull'altra sul pomo della spada piantata davanti. fine = incisioni (solo per la carta delle normali)
    ax = abs(x)
    # sopravveste lunga a pieghe, piena dentro: la pietra regge il peso
    an = np.arctan2(x, z); r = (x * x + (z * 1.12) ** 2) ** .5; t = min(1., max(0., (1.10 - y) / .95)); am = .010 + .050 * t; q = r - (.172 + .150 * t ** .85 - am * .55 + am * pieghe(an, 6.5, .4 * np.sin(y * 3.) + .3)); q = q * .8; d = sM(q, max(y - 1.12, .115 + .018 * np.sin(an * 6.) - y), .03)
    # piedi corazzati
    f = cap(ax, y, z, (.125, .060, .06), (.175, .045, .335), .075, .040); f = max(f, .0 - y); 
    if fine > 0: f += .0035 * np.sin(z * 95.)
    d = sm(d, f, .02)
    # busto: corazza, vita stretta, cintura e falde sovrapposte
    b = eli(x, y, z, 0., 1.50, .006, .258, .255, .176); b = sm(b, eli(x, y, z, 0., 1.19, .0, .176, .20, .140), .09); b = sm(b, eli(ax, y, z, .072, 1.53, .092, .125, .135, .095), .06); b = sm(b, cap(x, y, z, (0., 1.62, .150), (0., 1.24, .130), .020, .016), .05)
    if fine > 0: b += .005 * np.exp(-(max(0., abs(ax - .10 - .05 * np.sin((y - 1.3) * 9.)) - .003) / .0035) ** 2) * (1. if z > .05 and 1.28 < y < 1.68 else 0.) - .005 * np.exp(-((ax - .001) / .010) ** 2) * (1. if z > .05 and y > 1.2 else 0.)
    e = (x * x + (z * 1.22) ** 2) ** .5
    for i in range(4): h = 1.10 - i * .070; ro = .192 + i * .021; q = e - ro - .020 * max(0., 1. - abs(y - h + .034) / .040); b = min(b, max(q, abs(y - h + .034) - .041))
    b = min(b, max(e - .212, abs(y - 1.125) - .026)); d = sm(d, b, .03)
    # spallacci a lame
    for i in range(3): q = eli(ax, y, z, .318 + .034 * i, 1.660 - .070 * i, .0, .158 - .008 * i, .108, .152); q = sM(q, -(y - 1.592 + .070 * i), .012); d = min(d, q)
    # braccia piegate, cotta di maglia, gomitiere, bracciali
    a = cap(ax, y, z, (.345, 1.56, .0), (.382, 1.29, .040), .080, .066)
    if fine > 0: a += .0028 * np.sin(y * 210. + np.sin(np.arctan2(x, z) * 26.) * 1.6)
    d = sm(d, a, .03); d = sm(d, eli(ax, y, z, .392, 1.285, .026, .076, .080, .082), .015); a = cap(ax, y, z, (.375, 1.265, .075), (.150, 1.172, .315), .074, .054); d = sm(d, a, .02); d = min(d, cap(ax, y, z, (.178, 1.183, .286), (.150, 1.172, .315), .068, .064))
    # mani
    for i in range(2):
        s = 1. if i else -1.; hx, hy, hz = s * .038, 1.150 + i * .036, .372 - i * .004; d = sm(d, eli(x, y, z, hx, hy, hz, .078, .034, .060), .025)
        for j in range(4): u = -s * (.004) + s * (.050 - j * .030); d = sm(d, cap(x, y, z, (u, hy + .012, hz + .030), (u - s * .004, hy - .042, hz + .062), .0170, .0135), .007)
    d = min(d, eli(x, y, z, 0., 1.098, .386, .040, .038, .040))
    # mantello: pieno, dalle spalle a terra, a pieghe grosse
    t = min(1., max(0., (1.70 - y) / 1.66)); e = (x * x * (1. - .24 * t) + ((z + .03) * 1.05) ** 2) ** .5; an = np.arctan2(x, -z); am = .012 + .060 * t; q = (e - (.255 + .215 * t - am * .5 + am * pieghe(an, 5.5, .5 * np.sin(y * 2.2 + 1.)))) * .8; m = sM(q, z + .030 + .16 * t - .13 * min(1., ax / .36), .05); d = sm(d, sM(m, max(y - 1.70, .010 - y), .04), .02); d = sm(d, cap(ax, y, z, (.05, 1.705, -.09), (.27, 1.690, -.02), .072, .055), .05)
    # gorgiera ed elmo, chino in avanti
    d = sm(d, cap(x, y, z, (0., 1.70, .01), (0., 1.80, .03), .110, .092), .04); X, Y, Z_ = x, y - 1.985, z - .045; Y, Z_ = Y * .966 + Z_ * .259, Z_ * .966 - Y * .259
    if elmo == 0:   # elmo chiuso con la visiera a becco e la cresta
        h = eli(X, Y, Z_, 0., .015, -.01, .130, .178, .152); h = sm(h, max(cap(X, Y, Z_, (0., -.12, .02), (0., .03, .045), .108, .122), -(Y + .185)), .05); v = max(abs(X) * .82 + Z_ * .57 - .150, max(abs(Y + .035) - .115, -Z_)); h = sm(h, v, .03); f = max(abs(Y - .030 - .16 * abs(X)) - .012, .03 - Z_); h = sM(h, -max(f, abs(X) - .108), .006)
        for i in range(4): h = max(h, -max(max(abs(X - .022 - i * .020) - .005, abs(Y + .075 + i * .006) - .028), .04 - Z_))
        c = (Y * Y + (Z_ + .02) ** 2) ** .5; h = sm(h, max(abs(X) - .013, max(c - .250, -Y + .02 - Z_ * .2)), .02)
    elif elmo == 1:   # elmo a staio con la croce
        k = (X * X + (Z_ * .88) ** 2) ** .5; h = sM(k - .138 - .10 * max(0., -Y) * 0. - .012 * np.cos(np.arctan2(X, Z_) * 2.) * 0., abs(Y + .005) - .180, .03); h = sM(h, eli(X, Y, Z_, 0., -.06, 0., .20, .285, .21), .02); h = max(h, -max(abs(Y - .035) - .012, max(.05 - Z_, abs(X) - .102))); h = min(h, max(max(abs(X) - .016, abs(Y) - .176), max(k - .152, .02 - Z_))); h = min(h, max(max(abs(abs(Y - .035) - .030) - .010, k - .150), .0 - Z_))
        if fine > 0: h = max(h, -(((abs(X) - .06) ** 2 + (Y + .085) ** 2) ** .5 - .008)); h = max(h, -(((abs(X) - .035) ** 2 + (Y + .11) ** 2) ** .5 - .008)); h = max(h, -(((abs(X) - .085) ** 2 + (Y + .11) ** 2) ** .5 - .008))
        for i in range(7): w = (i - 3) * .62; h = sm(h, cap(X, Y, Z_, (np.sin(w) * .128, .150, np.cos(w) * .140), (np.sin(w) * .150, .245 + .03 * (i % 2 == 1), np.cos(w) * .164), .030, .006), .02)
    else:   # viso coperto dal cappuccio di maglia
        h = eli(X, Y, Z_, 0., .0, .0, .118, .168, .135); h = sm(h, eli(X, Y, Z_, 0., -.04, .055, .082, .130, .098), .04); h = sm(h, cap(X, Y, Z_, (0., .040, .145), (0., -.022, .170), .012, .020), .022); h = sm(h, cap(abs(X), Y, Z_, (.018, .058, .150), (.072, .056, .112), .012, .012), .014); h = sM(h, -eli(abs(X), Y, Z_, .040, .030, .165, .026, .015, .028), .015); h = sm(h, eli(abs(X), Y, Z_, .040, .028, .118, .024, .014, .018), .006); h = sm(h, cap(X, Y, Z_, (-.026, -.070, .148), (.026, -.070, .148), .009, .009), .012); c = eli(X, Y, Z_ + .035, 0., .015, 0., .160, .212, .178); 
        if fine > 0: c += .0025 * np.sin(Y * 200. + np.sin(np.arctan2(X, Z_) * 24.) * 1.6)
        h = sm(h, sM(sM(c, -eli(X, Y, Z_, 0., -.01, .13, .098, .150, .12), .02), Z_ - .115, .02), .012); h = sm(h, cap(X, Y, Z_, (0., -.17, .01), (0., -.24, .0), .130, .150), .03)
    return sm(d, h, .02) if elmo == 2 else min(d, h)
@njit(parallel=True, cache=True, fastmath=True)
def campo(X, Y, Z, elmo, fine=0):
    o = np.empty((len(X), len(Y), len(Z)), np.float32)
    for i in prange(len(X)):
        for j in range(len(Y)):
            for k in range(len(Z)): o[i, j, k] = cavaliere(X[i], Y[j], Z[k], elmo, fine)
    return o
@njit(cache=True)
def reti(F, x0, h):   # superfici a rete: un vertice per cella attraversata
    nx, ny, nz = F.shape; idx = np.full((nx, ny, nz), -1, np.int64); V = []; n = 0
    for i in range(nx - 1):
        for j in range(ny - 1):
            for k in range(nz - 1):
                s = 0; a = b = c = 0.; m = 0
                for q in range(8): s += F[i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1)] < 0
                if s == 0 or s == 8: continue
                for e0, e1 in ((0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)):
                    f0, f1 = F[i + (e0 & 1), j + ((e0 >> 1) & 1), k + ((e0 >> 2) & 1)], F[i + (e1 & 1), j + ((e1 >> 1) & 1), k + ((e1 >> 2) & 1)]
                    if (f0 < 0) != (f1 < 0): t = f0 / (f0 - f1); a += (e0 & 1) + t * ((e1 & 1) - (e0 & 1)); b += ((e0 >> 1) & 1) + t * (((e1 >> 1) & 1) - ((e0 >> 1) & 1)); c += ((e0 >> 2) & 1) + t * (((e1 >> 2) & 1) - ((e0 >> 2) & 1)); m += 1
                idx[i, j, k] = n; n += 1; V.append((x0[0] + (i + a / m) * h, x0[1] + (j + b / m) * h, x0[2] + (k + c / m) * h))
    T = []
    for i in range(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                s = F[i, j, k] < 0
                for ax in range(3):
                    f1 = F[i + (ax == 0), j + (ax == 1), k + (ax == 2)] < 0
                    if s == f1: continue
                    if ax == 0: q = (idx[i, j - 1, k - 1], idx[i, j, k - 1], idx[i, j, k], idx[i, j - 1, k])
                    elif ax == 1: q = (idx[i - 1, j, k - 1], idx[i - 1, j, k], idx[i, j, k], idx[i, j, k - 1])
                    else: q = (idx[i - 1, j - 1, k], idx[i, j - 1, k], idx[i, j, k], idx[i - 1, j, k])
                    if s: T.append((q[0], q[1], q[2])); T.append((q[0], q[2], q[3]))
                    else: T.append((q[0], q[2], q[1])); T.append((q[0], q[3], q[2]))
    return np.array(V), np.array(T)
def alleggerisci(P, T, quanti):
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); m = bpy.data.meshes.new('m'); m.from_pydata(P.tolist(), [], T.tolist()); o = bpy.data.objects.new('m', m); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, quanti / len(T)); d.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); p = np.zeros(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', p); t = np.zeros(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', t); return p.reshape(-1, 3).astype(float), t.reshape(-1, 3)
def pezzi(P, T):   # tiene solo i pezzi grossi
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; n, l = connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), shape=(len(P), len(P))), False); c = np.bincount(l); k = c[l] > 60; return P, T[k[T[:, 0]]]
def tagli(v, xx, yy, zz, n1, n2):   # come e' rotta ogni statua: distanza da togliere
    if v == 1: return (yy - 1.79 + .28 * xx + n1 * .035 + n2 * .010) * .9
    if v == 2: return np.maximum((yy - 1.42 + .50 * xx - .2 * zz + n1 * .035 + n2 * .010) * .85, -(np.maximum(np.abs(xx + .43) - .17, np.abs(yy - 1.2) - .33) + n1 * .03))
    if v == 3: return -np.maximum(np.maximum(-(xx - .17 + n1 * .03), -(yy - 1.00 + n2 * .02 + .3 * (xx - .3))), -1.)
    if v == 4: return -np.maximum(-(yy - 1.93 + n1 * .02 - .6 * xx), -(xx + .02 + n2 * .02))
    return np.full(np.shape(xx), -9.)
ELMO = [0, 1, 2, 2, 1]; QUANTI = [3600, 3200, 2600, 3300, 3400]; O1, O2 = Onde(5, 24, (.12, .5)), Onde(6, 24, (.04, .12))
def spadone(v):   # la spada: una maglia a parte, pulita
    b = [(.0, .030, .030), (-.075, .030, .030)]; C = [(1.085, .019, .019, 0), (.935, .019, .019, 0), (.925, .20, .028, 0), (.880, .215, .030, 0), (.868, .046, .020, 0), (.25, .040, .016, 0), (-.03, .034, .014, 0)]; a = np.array([0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2]) * np.pi; P = np.stack([np.stack([np.cos(a) * w, np.full(9, y), .386 + np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 1.0 * p], -1) for y, w, p, _ in C]); T = np.array([t for i in range(len(C) - 1) for j in range(8) for t in ((i * 9 + j, i * 9 + j + 1, i * 9 + 9 + j), (i * 9 + j + 1, i * 9 + 10 + j, i * 9 + 9 + j))]); return P.reshape(-1, 3), T
@njit(cache=True, fastmath=True)
def onda(p, K, F, A):
    o = 0.
    for i in range(len(F)): o += A[i] * np.sin(p[0] * K[i, 0] + p[1] * K[i, 1] + p[2] * K[i, 2] + F[i])
    return o
@njit(cache=True, fastmath=True)
def forma(p, v, elmo, K1, F1, A1, K2, F2, A2):   # la stessa forma della maglia, con le incisioni e la rottura granulosa
    x, y, z = p[0], p[1], p[2]; d = cavaliere(x, y, z, elmo, 1.); n1 = onda(p, K1, F1, A1); d += n1 * .0020
    if v == 0: return d
    n2 = onda(p, K2, F2, A2)
    if v == 1: t = (y - 1.79 + .28 * x + n1 * .035 + n2 * .010) * .9
    elif v == 2: t = max((y - 1.42 + .50 * x - .2 * z + n1 * .035 + n2 * .010) * .85, -(max(abs(x + .43) - .17, abs(y - 1.2) - .33) + n1 * .03))
    elif v == 3: t = -max(-(x - .17 + n1 * .03), -(y - 1.00 + n2 * .02 + .3 * (x - .3)))
    else: t = -max(-(y - 1.93 + n1 * .02 - .6 * x), -(x + .02 + n2 * .02))
    return max(d, t)
@njit(parallel=True, cache=True, fastmath=True)
def guarda(P, N, v, elmo, K1, F1, A1, K2, F2, A2):
    n = len(P); G_ = np.zeros((n, 3)); C = np.zeros(n)
    for i in prange(n):
        p, d = P[i], N[i]; a = .035; fa = forma(p + d * a, v, elmo, K1, F1, A1, K2, F2, A2); s = a
        for _ in range(9):
            if abs(fa) < .0004 or s < -.045: break
            s -= max(-.02, min(.02, fa * .9)); fa = forma(p + d * s, v, elmo, K1, F1, A1, K2, F2, A2)
        q = p + d * s; g = np.zeros(3); h = .0022
        for k in range(3): e = np.zeros(3); e[k] = h; g[k] = forma(q + e, v, elmo, K1, F1, A1, K2, F2, A2) - forma(q - e, v, elmo, K1, F1, A1, K2, F2, A2)
        l = (g[0] ** 2 + g[1] ** 2 + g[2] ** 2) ** .5; g = g / l if l > 1e-9 else d.copy(); G_[i] = g; o = 0.
        for k in range(4): h = .012 * 2 ** k; o += max(0., h - forma(q + g * h, v, elmo, K1, F1, A1, K2, F2, A2)) / h * .5 ** (k * .5)
        C[i] = max(0., 1. - o * .42)
    return G_, C
@njit(cache=True)
def _raster(uv, T, L, W, Y, X, I):
    n = 0
    for t in range(len(T)):
        a, b, c = uv[T[t, 0]], uv[T[t, 1]], uv[T[t, 2]]; D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-12: continue
        x0, x1 = max(0, int(min(a[0], b[0], c[0]) - 1.5)), min(L - 1, int(max(a[0], b[0], c[0]) + 1.5)); y0, y1 = max(0, int(min(a[1], b[1], c[1]) - 1.5)), min(L - 1, int(max(a[1], b[1], c[1]) + 1.5))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px, py = x + .5, y + .5; u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / D; v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / D
                if u < -.02 or v < -.02 or u + v > 1.02 or n >= len(I): continue
                W[n, 0] = 1 - u - v; W[n, 1] = u; W[n, 2] = v; Y[n] = y; X[n] = x; I[n] = t; n += 1
    return n
def raster(uv, T, L): m = L * L; W, Y, X, I = np.zeros((m, 3)), np.zeros(m, np.int64), np.zeros(m, np.int64), np.zeros(m, np.int64); n = _raster(np.asarray(uv, float), T, L, W, Y, X, I); return Y[:n], X[:n], I[:n], W[:n]
def normali(P, T): n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], n) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def metti_statue(st):
    f = S + '/statue.npz'
    if not getattr(st, 'statue', None) or not os.path.exists(f): return
    z = np.load(f); r = np.random.default_rng(3); sp, st_ = spadone(0)
    for i, q in enumerate(st.statue):
        v = q['v']; P, T, N, U_ = (z[f'{v}{k}'] for k in 'PTNU'); s, g = q['s'], q['g']; c, n = np.cos(g), np.sin(g); gi = lambda p: np.stack([p[:, 0] * c + p[:, 2] * n, p[:, 1], -p[:, 0] * n + p[:, 2] * c], -1); o = np.array(q['p'], float)
        m = st.metti(gi(P) * s + o, T, U_, 8, stort=0, ang=80); m['N'] = gi(N); m['statua'] = i
        w = gi(sp) * s + o; st.metti(w, st_, np.stack([sp[:, 0] + sp[:, 2], sp[:, 1]], -1) * s, 2, stort=0, ang=36, fuori=w.mean(0))
        if v == 3: from stanze import appendi; f_ = gi(np.array([[0, 1.985, .205]]))[0] * s + o; d = gi(np.array([[0, -.24, .97]]))[0]; appendi(st, f_, d, .30 * s, 900 + i, tipo=['vuota', 'pianto', 'serena'][i % 3], alta=True, rolla=0, sporge=0)
if __name__ == '__main__':
    h = .0115; X = np.arange(-.56, .56, h); Y = np.arange(-.03, 2.34, h); Z = np.arange(-.60, .52, h); x0 = np.array([X[0], Y[0], Z[0]]); xx, yy, zz = np.meshgrid(X, Y, Z, indexing='ij'); p = np.stack([xx, yy, zz], -1); n1 = O1(p).astype(np.float32); n2 = O2(p).astype(np.float32); R = {}
    for v in range(5):
        F = np.maximum(campo(X, Y, Z, ELMO[v]), tagli(v, xx, yy, zz, n1, n2)) + n1 * .0020; F = np.maximum(F, .004 - yy); P, T = reti(np.asarray(F, np.float32), x0, h); P, T = pezzi(P, T); n = len(T); q, t = alleggerisci(P, T, QUANTI[v]); R[f'{v}P'] = q; R[f'{v}T'] = t; print('cavaliere', v, n, '->', len(t), q.min(0).round(2), q.max(0).round(2), flush=True)
        if v == 0: R['fittoP'], R['fittoT'] = P, T
    # la carta delle normali: ogni punto della maglia leggera guarda la forma vera (distanze + incisioni) li' vicino
    import xatlas; A = xatlas.Atlas(); 
    for v in range(5): A.add_mesh(R[f'{v}P'].astype(np.float32), R[f'{v}T'].astype(np.uint32), normali(R[f'{v}P'], R[f'{v}T']).astype(np.float32))
    po = xatlas.PackOptions(); po.resolution = 2048; po.padding = 4; po.bilinear = True; co = xatlas.ChartOptions(); co.max_iterations = 2; A.generate(co, po); print('carta', A.width, A.height, 'uso', round(A.utilization, 2)); LA = 2048; img = np.zeros((LA, LA, 3), np.float32); img[..., 2] = .8; pieno = np.zeros((LA, LA), bool)
    for v in range(5):
        vm, ti, uv = A[v]; P = R[f'{v}P'][vm]; N = normali(R[f'{v}P'], R[f'{v}T'])[vm]; uv = uv * np.array([A.width, A.height]) / max(A.width, A.height); y, x, t, w = raster(uv * LA, ti.astype(np.int64), LA); p = np.einsum('nk,nkj->nj', w, P[ti[t]]); n = np.einsum('nk,nkj->nj', w, N[ti[t]]); n /= np.linalg.norm(n, axis=1, keepdims=True); g, c = guarda(p, n, v, ELMO[v], O1.k, O1.f, O1.a, O2.k, O2.f, O2.a)
        e1, e2 = P[ti[t, 1]] - P[ti[t, 0]], P[ti[t, 2]] - P[ti[t, 0]]; d1, d2 = uv[ti[t, 1]] - uv[ti[t, 0]], uv[ti[t, 2]] - uv[ti[t, 0]]; sg = np.sign(np.einsum('ni,ni->n', np.cross(e1, e2), n))[:, None]; a2, a1 = np.cross(e2, n), np.cross(n, e1); Tg, Bg = a2 * d1[:, :1] + a1 * d2[:, :1], a2 * d1[:, 1:] + a1 * d2[:, 1:]; q = np.sqrt(np.maximum((Tg ** 2).sum(1), (Bg ** 2).sum(1)))[:, None] * sg; Tg /= q; Bg /= q; s_ = np.linalg.solve(np.stack([Tg, Bg, n], -1), g[..., None])[..., 0]; s_[:, 2] = np.maximum(s_[:, 2], .15); s_ /= np.linalg.norm(s_, axis=1, keepdims=True); img[y, x, 0], img[y, x, 1], img[y, x, 2] = s_[:, 0], s_[:, 1], c; pieno[y, x] = True; R[f'{v}P'], R[f'{v}T'], R[f'{v}N'], R[f'{v}U'] = P, ti.astype(int), N, uv; print('normali', v, len(t), flush=True)
    from scipy.ndimage import distance_transform_edt; i = distance_transform_edt(~pieno, return_distances=False, return_indices=True); img = img[i[0], i[1]]; salva('cripta_statue.webp', np.dstack([img[..., :2] * 127 + 128, img[..., 2] * 255]), 90)
    np.savez(S + '/statue.npz', **R)
