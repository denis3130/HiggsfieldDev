# capelli.py: Ren's hair as one surface: wide flat locks ending in points (flames), each a tapered ribbon along a
# curve from the scalp to its tip, joined to each other and to a thin cap over the skull with a smooth union, then
# marching cubes. The tips come from his drawings (ren.png front, ren_retro.png back: the same spikes, so the side
# locks fan out around the ear plane; the profile panel for the fringe in front and the locks behind).
import numpy as np, os, time, scipy.ndimage as ndi
import rifai
from scipy.ndimage import map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
C0 = np.array([0.0, 1.635, 0.072])          # head centre (between the ears, a little above the eyes)
CROWN = np.array([0.0, 1.70, 0.035])         # the whorl on top, a little back
BOX = ((-0.20, 1.49, -0.10), (0.20, 1.84, 0.235)); HC = 0.002

def cranio(h=HC):
    """distance field of the skin (head + neck) on the hair grid, cached"""
    f = os.path.join(HERE, 'cranio_b10_%d.npz' % int(h * 10000))
    if os.path.exists(f):
        d = np.load(f); return d['phi'], [d['xs'], d['ys'], d['zs']]
    s = np.load(os.path.join(HERE, 'pelle.npz')); P, T = s['P'], s['T']
    phi, assi = rifai.sdf(P, T, BOX, h, aperto=('y0', 'x0', 'x1'), banda=0.10)
    np.savez_compressed(f, phi=phi, xs=assi[0], ys=assi[1], zs=assi[2]); return phi, assi

class Campo:
    def __init__(self, phi, assi):
        self.phi, self.assi = phi, assi; self.o = np.array([a[0] for a in assi]); self.h = assi[0][1] - assi[0][0]
    def __call__(self, p):
        p = np.atleast_2d(p); idx = ((p - self.o) / self.h).T
        return map_coordinates(self.phi, idx, order=1, mode='nearest')
    def grad(self, p, e=0.002):
        g = np.stack([(self(p + e * np.eye(3)[k]) - self(p - e * np.eye(3)[k])) / (2 * e) for k in range(3)], -1)
        return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

def sullo_scalpo(campo, d, dentro=0.004):
    """the point where the ray from C0 along d leaves the skin, pushed 'dentro' back inside"""
    d = d / np.linalg.norm(d); t = np.linspace(0.0, 0.16, 321); P = C0 + t[:, None] * d
    f = campo(P); k = np.argmax(f > 0) if (f > 0).any() else len(t) - 1
    return C0 + max(t[k] - dentro, 0.0) * d

def catmull(pts, n=28):
    pts = np.asarray(pts, float); P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n // (len(pts) - 1), endpoint=False):
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1]); return np.array(out)

def ciocca(campo, tip, w=0.03, th=0.45, back=0.45, lift=0.022, root_dir=None, mid=None, curl=None, punta=1.2):
    """the curve of one lock: root on the scalp (its direction pulled 'back' toward the crown), a middle point lifted
    off the hair mass, the tip"""
    tip = np.asarray(tip, float); dt = tip - C0; dt /= np.linalg.norm(dt); dc = CROWN - C0; dc /= np.linalg.norm(dc)
    dr = (dt * (1 - back) + dc * back) if root_dir is None else np.asarray(root_dir, float)
    root = sullo_scalpo(campo, dr)
    if mid is None:
        if curl is None: curl = (0, -0.014, 0) if tip[1] > 1.665 else ((0, 0.010, 0) if tip[1] < 1.615 else (0, 0, 0))
        mid = C0 + (tip - C0) * 0.68 + np.asarray(curl, float)
        dm = mid - C0; dm /= np.linalg.norm(dm); rmin = np.linalg.norm(sullo_scalpo(campo, dm, -lift) - C0)
        if np.linalg.norm(mid - C0) < rmin: mid = C0 + dm * rmin
    return dict(curva=catmull([root, mid, tip]), w=w, th=th, punta=punta)

def campo_ciocca(c, X):
    """approximate distance from points X (m,3) to a flat tapered ribbon along c['curva']"""
    Cv = c['curva']; A = Cv[:-1]; B = Cv[1:]; AB = B - A; L2 = (AB ** 2).sum(1); n = len(A)
    seglen = np.sqrt(L2); cum = np.r_[0, np.cumsum(seglen)]; tot = cum[-1]
    best = np.full(len(X), np.inf); tb = np.zeros(len(X)); cb = np.zeros((len(X), 3)); kb = np.zeros(len(X), int)
    for k in range(n):
        u = np.clip(((X - A[k]) @ AB[k]) / L2[k], 0, 1); Pk = A[k] + u[:, None] * AB[k]; d = ((X - Pk) ** 2).sum(1)
        m = d < best; best[m] = d[m]; tb[m] = (cum[k] + u[m] * seglen[k]) / tot; cb[m] = Pk[m]; kb[m] = k
    T = AB[kb] / seglen[kb][:, None]
    out = cb - C0; out -= (out * T).sum(1)[:, None] * T; out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)
    Bn = np.cross(T, out); D = X - cb
    dn = (D * out).sum(1); db = (D * Bn).sum(1)
    w = c['w'] * (0.55 + 0.45 * np.clip(tb / 0.35, 0, 1) ** 0.7) * (1 - tb) ** c.get('punta', 1.2) + 1e-4
    th = np.maximum(w * c['th'], 1e-4)
    e = np.sqrt((db / w) ** 2 + (dn / th) ** 2)
    return (e - 1) * th

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

def capelli(ciocche, campo, phi_cranio, assi, cap=0.012, k=0.005, linea=None):
    xs, ys, zs = assi; X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); h = xs[1] - xs[0]
    # the cap: a thin shell over the skull, only above the hairline
    az = np.degrees(np.arctan2(X - C0[0], Z - C0[2]))
    yl = linea(az) if linea is not None else 1.62
    sopra = (yl - Y)                                  # >0 below the hairline
    capv = cap(az, Y) if callable(cap) else cap
    phi = np.maximum(phi_cranio - capv, sopra)
    phi = np.maximum(phi, -phi_cranio - 0.006)       # a shell, not the whole head (nothing inside the face)
    o = np.array([xs[0], ys[0], zs[0]])
    for c in ciocche:
        lo = c['curva'].min(0) - c['w'] * 1.2; hi = c['curva'].max(0) + c['w'] * 1.2
        i0 = np.clip(((lo - o) / h).astype(int), 0, None); i1 = np.minimum(((hi - o) / h).astype(int) + 2, [len(xs), len(ys), len(zs)])
        sl = tuple(slice(a, b) for a, b in zip(i0, i1))
        Xs = np.stack([X[sl], Y[sl], Z[sl]], -1).reshape(-1, 3)
        f = campo_ciocca(c, Xs).reshape(X[sl].shape)
        phi[sl] = smin(phi[sl], f, k)
    return phi
