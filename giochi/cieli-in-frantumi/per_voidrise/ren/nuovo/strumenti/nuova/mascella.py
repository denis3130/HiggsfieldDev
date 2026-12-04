# mascella.py: Ren's jaw and neck as on his sheets. Seen from the front his jaw is a V: two straight lines from
# under the ears (about 50 mm out, at the height of the ear lobes) down to a narrow chin; seen from the side the same
# edge rises from the chin to the lobe at about 23 degrees, and under it the jaw's underside is a black wedge that
# meets the throat at a corner. The neck comes straight down from the jaw's corners (about 47 mm out), with a
# throat that stands forward in the middle and sides that go back from it (the two muscles from the ears to the
# collarbone), so the jaw's edge stands in front of the neck all the way from the chin to the corners.
#
# The skin's lower face was a soft U that ran into a narrow neck. Here (pelle_c.npz -> pelle_d.npz):
#   1. the sides of the lower face are taken back (only z, so the front view does not change) until the face meets
#      the edge where both drawings put it, fading out toward the cheekbones;
#   2. a target solid: that skin, cut under the V (the cut is upright along z: from the front it is seen edge-on, from
#      the side it is the underside of the jaw), joined to the new neck with a small fillet;
#   3. the vertices of the lower head laid on the target, then evened out along it (the drawn face does not move).
import os, sys, time, numpy as np, scipy.ndimage as ndi
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import rifai, spiega, luce

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- the edge, from his drawings (front: ren_testa_3viste.png; side: rif_profilo.png, paired by height) ----
XV = np.array([0.0, 13.4, 24.3, 39.0, 50.4, 53.0, 58.0]) / 1000            # out from the middle
YV = np.array([1.5247, 1.5311, 1.5399, 1.5529, 1.5660, 1.5740, 1.5900])   # height of the edge (front V)
ZE = np.array([0.1220, 0.1052, 0.0835, 0.0559, 0.0500, 0.0480, 0.0450])   # depth of the edge (side view)
_yv = PchipInterpolator(XV, YV, extrapolate=True); _ze = PchipInterpolator(XV, ZE, extrapolate=True)
def y_v(ax): return _yv(np.clip(ax, 0, 0.058)) + np.maximum(ax - 0.058, 0) * 3.0
def z_e(ax): return _ze(np.clip(ax, 0, 0.058))

# ---- the neck ----
COLLO_ZC, COLLO_A, COLLO_B, COLLO_BF = 0.030, 0.0475, 0.037, 0.080   # an egg: centre depth, half width,
                                                       # half depth behind (the nape) and in front (wide: the
                                                       # throat's front is the wedge below)
GOLA_K = 1.1                                           # the front: z <= z_gola(y) - K |x| (sides at 45 degrees)
R_GOLA = 0.006                                         # rounding of the throat's ridge
TAPPO = 1.585                                          # the neck ends inside the head
def z_gola(y): return np.minimum(0.0925, 0.0900 + 0.2 * (y - 1.51))
# the neck widens from under the jaw's corners toward the shoulders, as in his front drawing (a muscular neck that
# runs into the trapezius: about 47.5 mm out under the jaw, 53 at y 1.522, 59 at the base); before it was a tube
def a_collo(y): return COLLO_A + 0.012 * ss(1.552, 1.490, y) + 0.004 * ss(1.50, 1.46, y)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)

def sdf_ellisse(x, z, a, b):
    k0 = np.sqrt((x / a) ** 2 + (z / b) ** 2); k1 = np.sqrt((x / a ** 2) ** 2 + (z / b ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

def collo(G):
    x, y, z = G[:, 0], G[:, 1], G[:, 2]
    e = sdf_ellisse(x, z - COLLO_ZC, a_collo(y), np.where(z >= COLLO_ZC, COLLO_BF, COLLO_B))
    n = np.sqrt(1 + GOLA_K ** 2)
    zg = z_gola(y)
    w = smax((z - zg + GOLA_K * x) / n, (z - zg - GOLA_K * x) / n, R_GOLA)
    c = smax(e, w, 0.006)
    return smax(c, y - TAPPO, 0.010)

# ---- the cut under the V ----
R_TAGLIO = 0.0015          # how round the jaw's edge is
def z_lim(ax): return 0.030 + 0.6 * np.maximum(ax - 0.040, 0)
def sotto(G):
    """> 0 where the jaw is cut away: under the V, in front of the back of the head, within the jaw's width, above
    the shoulders"""
    x, y, z = G[:, 0], G[:, 1], G[:, 2]; ax = np.abs(x)
    a = y_v(ax) - y
    b = z - z_lim(ax)
    c = 0.056 - ax
    d = y - 1.470
    return smin(smin(a, b, 0.003), np.minimum(c, d), 0.004)

# ---- 1. the sides of the lower face taken back ----
def mappa_fronte(P, T, h=0.0005):
    o = np.array([-0.10, 1.43]); W, H = int(0.20 / h), int(0.22 / h)
    f = luce._rasterizza(P[:, :2], T, P[:, 2], W, H, o, h)
    return f, o, h

def ritira(P, T, verbose=True):
    keep = P[T][:, :, 1].min(1) > 1.42
    f, o, h = mappa_fronte(P, T[keep])
    def fr(x, y):
        i = np.clip(np.round((y - o[1]) / h - 0.5).astype(int), 0, f.shape[0] - 1)
        j = np.clip(np.round((x - o[0]) / h - 0.5).astype(int), 0, f.shape[1] - 1)
        return f[i, j]
    xs = np.linspace(0, 0.056, 113)
    # the face just above the edge: the front-most skin 1.5 mm over the V, both sides averaged
    fa = np.maximum(fr(xs, y_v(xs) + 0.0015), fr(-xs, y_v(xs) + 0.0015))
    fa = np.where(np.isfinite(fa), fa, z_e(xs))
    de = np.maximum(fa - z_e(xs), 0)
    de = ndi.gaussian_filter1d(de, 3, mode='nearest')
    if verbose:
        for xm in (0, 10, 20, 25, 30, 35, 40, 45, 50, 55):
            i = int(round(xm / 0.5)); print('  x %2d mm: edge y %.4f, face now z %.4f, wanted %.4f, back by %.1f mm'
                                            % (xm, y_v(xs[i]), fa[i], z_e(xs[i]), 1000 * de[i]))
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x)
    d_e = np.interp(ax, xs, de, right=0.0)
    ytop = 1.572 + 0.35 * np.minimum(ax, 0.05)                   # up to the cheekbones at the sides
    yv = y_v(ax)
    w_y = 1 - ss(yv, np.maximum(ytop, yv + 0.012), y)
    w_z = ss(0.028, 0.046, z)
    w_s = ss(1.50, 1.52, y)
    Q = P.copy(); Q[:, 2] -= d_e * w_y * w_z * w_s
    return Q, d_e * w_y * w_z * w_s

# ---- 2. the target ----
BOX = ((-0.096, 1.475, -0.085), (0.096, 1.625, 0.170))   # above the shoulders (they leave the box)
def sdf_veloce(P, T, box, h, aperto=('y0',), banda=0.004):
    """as rifai.sdf, but the exact distance only in a thin band around the skin (the kd-tree is slow far from it);
    further out the distance transform of the shell (good to about one cell)"""
    from scipy.spatial import cKDTree
    xs, ys, zs = rifai.griglia(box, h); lo = np.array([xs[0], ys[0], zs[0]]) - 0.01; hi = np.array([xs[-1], ys[-1], zs[-1]]) + 0.01
    c = (P[T].min(1) < hi).all(1) & (P[T].max(1) > lo).all(1); pts = rifai.campiona(P, T[c], h * 0.35)
    tree = cKDTree(pts); G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
    d, _ = tree.query(G, distance_upper_bound=banda, workers=-1); d = d.reshape(len(xs), len(ys), len(zs))
    guscio = d < h * 0.8; lab, n = ndi.label(~guscio)
    facce = {'x0': lab[0], 'x1': lab[-1], 'y0': lab[:, 0], 'y1': lab[:, -1], 'z0': lab[:, :, 0], 'z1': lab[:, :, -1]}
    fuori_lab = set()
    for k, f in facce.items():
        if k not in aperto: fuori_lab |= set(np.unique(f).tolist())
    fuori_lab.discard(0)
    fuori = np.isin(lab, list(fuori_lab)); dentro = ~fuori & ~guscio
    s = ndi.uniform_filter(dentro.astype(float), 3) > ndi.uniform_filter(fuori.astype(float), 3)
    segno = np.where(fuori, 1.0, np.where(dentro, -1.0, np.where(s, -1.0, 1.0)))
    lontano = ndi.distance_transform_edt(~guscio) * h + 0.5 * h
    d = np.where(np.isfinite(d), d, np.maximum(lontano, banda))
    return d * segno, (xs, ys, zs)

def bersaglio(P1, T, h=0.001):
    keep = P1[T][:, :, 1].min(1) > 1.42
    t0 = time.time()
    phi, ax = sdf_veloce(P1, T[keep], BOX, h, aperto=('y0', 'y1', 'x0', 'x1'))   # the shoulders leave by the sides
    print('  skin distance field %s in %.0f s' % (phi.shape, time.time() - t0))
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    mascella = smax(phi.reshape(-1), sotto(G), R_TAGLIO)
    F = smin(mascella, collo(G), 0.003)
    return F.reshape(phi.shape).astype(np.float32), phi.astype(np.float32), ax

def campo(F, ax, P):
    o = np.array([a[0] for a in ax]); h = ax[0][1] - ax[0][0]
    return map_coordinates(F, ((P - o) / h).T, order=1, mode='nearest')

def gradiente(F, ax, P, e=0.0005):
    g = np.zeros_like(P)
    for k in range(3):
        d = np.zeros(3); d[k] = e; g[:, k] = (campo(F, ax, P + d) - campo(F, ax, P - d)) / (2 * e)
    return g

def proietta(F, ax, Q, giri=8):
    Q = Q.copy()
    for _ in range(giri):
        v = campo(F, ax, Q); g = gradiente(F, ax, Q)
        Q -= (v / np.maximum((g * g).sum(1), 1e-12))[:, None] * g
    return Q

# ---- 3. vertices onto the target, evened out ----
def adagia(P, T, P0, parte, F, ax, verbose=True):
    A = spiega.adiacenza(T, len(P)); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    fermi = spiega.viso_disegnato(P0, parte) | (spiega.orecchio(P) > 0.3)
    v = campo(F, ax, P)
    zona = (np.abs(v) > 0.0003) & (P[:, 1] > 1.482) & (P[:, 1] < 1.61) & ~fermi
    w = zona.astype(float)
    for _ in range(3): w = np.maximum(w, (A @ w) / deg * 0.999)      # two-three rings around what must move
    m = (w > 0.05) & ~fermi & (P[:, 1] > 1.479)
    Q = P.copy(); Q[m] = proietta(F, ax, P[m])
    sfuma = ss(1.479, 1.492, P[:, 1])[:, None]; Q = P + (Q - P) * sfuma        # fades out toward the shoulders
    if verbose: print('  moved %d vertices, the furthest by %.1f mm' % (m.sum(), 1000 * np.linalg.norm(Q - P, axis=1).max()))
    # even out: each moved vertex slides toward the middle of its neighbours (along the surface) and back onto it
    L = (A > 0).astype(float); dg = np.maximum(np.asarray(L.sum(1)).ravel(), 1)[:, None]
    lib = m[:, None].astype(float)
    for r in range(25):
        Nv = spiega.normali_vertici(Q, T, A, giri=1)
        dl = (L @ Q) / dg - Q; dl -= (dl * Nv).sum(1, keepdims=True) * Nv
        Q = Q + 0.5 * lib * sfuma * dl
        Qp = proietta(F, ax, Q[m], giri=3); Q[m] = Q[m] + (Qp - Q[m]) * sfuma[m]
    Mf = spiega.vicine_facce(T)
    if verbose:
        f = spiega.pieghe(Q, T, Mf); print('  folds after evening out: %d' % len(f))
    return Q, m

if __name__ == '__main__':
    t0 = time.time()
    s = np.load(os.path.join(HERE, 'pelle_c.npz')); P, T, parte = s['P'], s['T'], s['parte']
    P0 = np.load(os.path.join(HERE, '..', 'pelle.npz'))['P']
    print('1. the sides of the lower face taken back')
    P1, dz = ritira(P, T)
    print('   moved back: max %.1f mm, %d vertices over 1 mm' % (1000 * dz.max(), (dz > 0.001).sum()))
    print('2. target (cut under the V + neck)')
    F, phi, ax = bersaglio(P1, T)
    np.savez(os.path.join(HERE, '_mascella_campo.npz'), F=F, xs=ax[0], ys=ax[1], zs=ax[2])
    print('3. onto the target')
    Q, m = adagia(P1, T, P0, parte, F, ax)
    np.savez(os.path.join(HERE, 'pelle_d.npz'), P=Q, T=T, parte=parte)
    print('done in %.0f s' % (time.time() - t0))
