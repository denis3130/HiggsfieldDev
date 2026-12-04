# capelli4.py: Ren's hair, fourth version. A mass shaped by his drawings' silhouettes (massa4) and, on it, locks that
# start near the whorl, lie along the mass, leave it where the drawing has the notches between the locks and end in
# the curved crescent read off the drawing (front: ren.png; side: the head panel, stretched to ren.png's volume).
# Mass and locks are joined in one surface (smooth union of distance fields, marching cubes).
import numpy as np, os
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
import capelli3 as c3, massa4, sagome
from capelli import C0
unit, slerp, smin = c3.unit, c3.slerp, c3.smin

DW = unit([0.0, 1.0, -0.30])                 # the whorl: on top, a little back
WMAX = 0.050                                 # widest lock (full width, m)

class Griglia:
    def __init__(self, phi, assi):
        self.phi, self.assi = phi, assi; self.o = np.array([a[0] for a in assi]); self.h = assi[0][1] - assi[0][0]
    def __call__(self, p):
        p = np.atleast_2d(p); return map_coordinates(self.phi, ((p - self.o) / self.h).T, order=1, mode='nearest')
    def raggio(self, d, tmax=0.26, p0=None):
        """distance from C0 (or p0) along d to where the field turns positive (leaves the mass)"""
        p0 = C0 if p0 is None else np.asarray(p0, float)
        d = unit(d); t = np.linspace(0, tmax, 521); f = self(p0 + t[:, None] * d)
        k = np.argmax(f > 0) if (f > 0).any() else len(t) - 1
        if k == 0: return 0.0
        a, b = f[k - 1], f[k]; return t[k - 1] + (t[k] - t[k - 1]) * (-a) / (b - a + 1e-12)

def ricampiona_attr(pts, attr, passo=0.0006):
    """Catmull-Rom through the points, resampled at an even spacing, with per-point attributes interpolated"""
    pts = np.asarray(pts, float); attr = np.asarray(attr, float)
    P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); fine, par = [], []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, 10, endpoint=False):
            fine.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
            par.append(i - 1 + t)
    fine.append(pts[-1]); par.append(len(pts) - 1); fine = np.array(fine); par = np.array(par)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))]
    m = max(int(L[-1] / passo), 8); t = np.linspace(0, L[-1], m)
    C = np.stack([np.interp(t, L, fine[:, k]) for k in range(3)], -1); q = np.interp(t, L, par)
    i0 = np.clip(np.floor(q).astype(int), 0, len(pts) - 2); f = (q - i0)[:, None]
    A = attr[i0] * (1 - f) + attr[i0 + 1] * f
    return C, A, t / L[-1]

def costruisci(pts, W, Nt, th):
    """a lock from control points with their half-widths and the direction its flat face should look at"""
    C, A, s = ricampiona_attr(pts, np.c_[W, Nt])
    T = unit(np.gradient(C, axis=0)); n = unit(A[:, 1:4]); N = unit(n - (n * T).sum(1, keepdims=True) * T)
    B = np.cross(T, N); return dict(C=C, s=s, T=T, N=N, B=B, W=np.maximum(A[:, 0], 0.0) + 7e-4, th=th)

def sulla_massa(G, d0, d1, lift, n=10, fine=None):
    """points over the mass surface from direction d0 to d1 (lift above it); the last one pulled onto 'fine'"""
    out = []
    for s in np.linspace(0, 1, n):
        d = slerp(d0, d1, s); out.append(C0 + d * (G.raggio(d) + lift))
    out = np.array(out)
    if fine is not None:
        s = np.linspace(0, 1, n); e = np.clip((s - 0.4) / 0.6, 0, 1); e = e * e * (3 - 2 * e)
        out = out + (np.asarray(fine) - out[-1]) * e[:, None]
    return out

def spina(G, cr, wr, nv, th=0.5, dentro=0.018):
    """a spike: the crescent cr (root first) with its half-widths, its flat face looking along nv, and a short root
    going into the mass so that it grows out of it"""
    ex = cr[0]; din = unit(C0 - ex)
    pts = np.vstack([ex + din * dentro, ex + din * dentro * 0.5, cr])
    W = np.r_[wr[0] * 0.85, wr[0] * 0.95, wr]
    Nt = np.repeat(unit(nv)[None], len(pts), 0)
    return costruisci(pts, W, Nt, th)

def mezzaluna3d(P, t, na, nb, vista, piano=None):
    """the drawing's crescent around the tip t lifted to its plane: points root first and half-widths"""
    sp, w, a, b = sagome.mezzaluna(P, t, na, nb, nf=24)
    over = np.where(w > WMAX)[0]; cut = over[0] if len(over) and over[0] > 6 else len(w) - 1
    sp, w = sp[:cut + 1], np.minimum(w[:cut + 1], WMAX)
    if vista == 'fronte':
        z = massa4.ZC if piano is None else piano
        cr = np.c_[sp[:, 0], sp[:, 1], np.full(len(sp), z)]; nv = np.array([0, 0, 1.0])
    else:
        x = 0.0 if piano is None else piano
        cr = np.c_[np.full(len(sp), x), sp[:, 1], sp[:, 0]]; nv = np.array([1.0, 0, 0])
    return cr[::-1], w[::-1] / 2, nv

def da_mezzaluna(G, P, t, na, nb, vista, th=0.45, avvio=0.30, piano=None):
    """the lock whose visible crescent is the drawing's, between the notches na and nb around the tip t"""
    sp, w, a, b = sagome.mezzaluna(P, t, na, nb, nf=24)
    over = np.where(w > WMAX)[0]; cut = over[0] if len(over) and over[0] > 6 else len(w) - 1
    sp, w = sp[:cut + 1], np.minimum(w[:cut + 1], WMAX)
    if vista == 'fronte':
        z = massa4.ZC if piano is None else piano
        cr = np.c_[sp[:, 0], sp[:, 1], np.full(len(sp), z)]; nv = np.array([0, 0, 1.0])
    else:
        x = 0.0 if piano is None else piano
        cr = np.c_[np.full(len(sp), x), sp[:, 1], sp[:, 0]]; nv = np.array([1.0, 0, 0])
    cr = cr[::-1]; wr = w[::-1] / 2                       # from the root (notches) to the tip
    ex = cr[0]; dex = unit(ex - C0)
    W0 = wr[0]; lift = 0.25 * th * W0
    su = sulla_massa(G, slerp(DW, dex, avvio), dex, lift, n=10, fine=ex)
    pts = np.vstack([su[:-1], cr]); Wl = np.r_[W0 * np.linspace(0.75, 1.0, len(su) - 1), wr]
    rad = unit(pts - C0); k = np.r_[np.zeros(len(su) - 1), np.clip(np.linspace(0, 1, len(cr)) / 0.35, 0, 1)]
    k = k * k * (3 - 2 * k); nvs = nv * np.sign((rad[len(su) - 1] @ nv) or 1.0)
    Nt = unit(rad * (1 - k[:, None]) + nvs * k[:, None])
    # keep the twist continuous if the plane normal is opposite to the radial
    return costruisci(pts, Wl, Nt, th)

def campo_ciocca(c, X):
    tree = cKDTree(c['C']); d, k = tree.query(X, workers=-1)
    D = X - c['C'][k]; db = (D * c['B'][k]).sum(1); dn = (D * c['N'][k]).sum(1); dt = (D * c['T'][k]).sum(1)
    w = c['W'][k]; th = np.maximum(w * c['th'], np.minimum(w, 0.0010))     # round, not paper thin, at the tip
    e = np.sqrt((db / w) ** 2 + (dn / th) ** 2); out = (e - 1) * th
    return np.sqrt(np.maximum(out, 0) ** 2 + dt ** 2) + np.minimum(out, 0)

def capelli(locks, M, phi_c, assi, linea, k=0.003, ids=False):
    """the hair field: the mass (above the hairline, outside the skin) and every lock, smooth union"""
    xs, ys, zs = assi; X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); h = xs[1] - xs[0]
    D = np.stack([X - C0[0], Y - C0[1], Z - C0[2]], -1)
    az = np.degrees(np.arctan2(D[..., 0], D[..., 2]))
    phi = np.maximum(M, linea(az) - Y); phi = np.maximum(phi, -phi_c - 0.004)
    lab = np.full(phi.shape, -1, np.int16) if ids else None
    o = np.array([xs[0], ys[0], zs[0]])
    for j, c in enumerate(locks):
        lo = c['C'].min(0) - c['W'].max() * 1.3 - 0.004; hi = c['C'].max(0) + c['W'].max() * 1.3 + 0.004
        i0 = np.clip(np.floor((lo - o) / h).astype(int), 0, None)
        i1 = np.minimum(np.ceil((hi - o) / h).astype(int) + 1, [len(xs), len(ys), len(zs)])
        sl = tuple(slice(a, b) for a, b in zip(i0, i1))
        P = np.stack([X[sl], Y[sl], Z[sl]], -1).reshape(-1, 3)
        f = campo_ciocca(c, P).reshape(X[sl].shape)
        if ids: lab[sl] = np.where(f < phi[sl], j, lab[sl])
        phi[sl] = smin(phi[sl], f, k)
    return (phi, lab) if ids else phi
