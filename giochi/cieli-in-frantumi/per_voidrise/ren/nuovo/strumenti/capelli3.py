# capelli3.py: Ren's hair, third version. Locks that FLOW: each starts near the crown, runs over the head at a small
# height above the scalp (so the locks lie on each other like the layers of his drawing), then leaves the head and
# ends in a curved point at the tip read from his drawings. Each lock is a flat, wide, tapered clump whose flat
# face looks the way it should (against the head for the layers, towards the front for the side flames); all locks
# and a mass over the skull are joined in one surface (smooth union of distance fields, then marching cubes).
import numpy as np, os, time
import scipy.ndimage as ndi
from scipy.spatial import cKDTree
import capelli as cp            # cranio(), Campo, C0, CROWN, BOX, HC

C0, CROWN = cp.C0, cp.CROWN

def unit(v):
    v = np.asarray(v, float); return v / np.linalg.norm(v, axis=-1, keepdims=True)

def slerp(a, b, t):
    a, b = unit(a), unit(b); om = np.arccos(np.clip(a @ b, -1, 1))
    if om < 1e-6: return a
    return (np.sin((1 - t) * om) * a + np.sin(t * om) * b) / np.sin(om)

class Scalpo:
    """radius of the skin seen from C0 along a direction (cached on a direction grid)"""
    def __init__(self, campo):
        self.campo = campo
    def r(self, d):
        p = cp.sullo_scalpo(self.campo, unit(d), dentro=0.0); return np.linalg.norm(p - C0)

def percorso(sc, tip, root_dir, off=0.012, s1=0.6, curl=(0, 0, 0), mid=None, n=48):
    """the centre line of a lock: from the scalp (root_dir) over the head at 'off' above the skin, then off the head
    to the tip. mid: an optional point the free part passes near (bends it); curl bows the free part."""
    tip = np.asarray(tip, float); dt = unit(tip - C0); rt = np.linalg.norm(tip - C0); dr = unit(root_dir)
    s = np.linspace(0, 1, n); pts = []
    for si in s:
        d = slerp(dr, dt, si); r_on = sc.r(d) + off * np.clip(si / 0.12, 0, 1) - 0.004 * (1 - np.clip(si / 0.12, 0, 1))
        if si <= s1: r = r_on
        else:
            u = (si - s1) / (1 - s1); e = u * u * (3 - 2 * u); r = r_on * (1 - e) + rt * e
        p = C0 + d * r
        if si > s1:
            u = (si - s1) / (1 - s1); p = p + np.asarray(curl, float) * np.sin(np.pi * u) * (1 - 0.3 * u)
        pts.append(p)
    pts = np.array(pts)                               # (the root a little inside the skin, rising to 'off')
    if mid is not None:
        mid = np.asarray(mid, float); k = np.argmin(np.linalg.norm(pts - mid, axis=1))
        w = np.exp(-((s - s[k]) / 0.18) ** 2); pts = pts + (mid - pts[k]) * w[:, None]
        pts[-1] = tip
    return pts

def ricampiona(pts, passo=0.0006):
    """the polyline resampled at an even spacing (Catmull-Rom through its points)"""
    P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); fine = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, 8, endpoint=False):
            fine.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    fine.append(pts[-1]); fine = np.array(fine)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))]
    m = max(int(L[-1] / passo), 8); t = np.linspace(0, L[-1], m)
    return np.stack([np.interp(t, L, fine[:, k]) for k in range(3)], -1), t / L[-1]

def cornici(C, faccia=None):
    """tangent, the axis the flat face looks along (thin) and the wide axis, per point: rotation-minimising frames
    started from the radial direction at the root, or the face given for the whole lock ('faccia')"""
    T = np.gradient(C, axis=0); T = unit(T)
    if faccia is not None:
        f = unit(np.broadcast_to(np.asarray(faccia, float), C.shape))
        N = f - (f * T).sum(1, keepdims=True) * T; N = unit(N); B = np.cross(T, N); return T, N, B
    N = np.zeros_like(C); n = unit(C[0] - C0); n = unit(n - (n @ T[0]) * T[0]); N[0] = n
    for i in range(1, len(C)):
        v = N[i - 1] - (N[i - 1] @ T[i]) * T[i]; N[i] = unit(v)
    B = np.cross(T, N); return T, N, B

def ciocca(sc, tip, root_dir=None, back=0.55, w=0.045, th=0.40, off=0.012, s1=0.6, curl=(0, 0, 0), mid=None,
           punta=1.15, base=0.55, faccia=None, pts=None):
    """one lock: its fine centre line, frames and width profile"""
    tip = np.asarray(tip, float)
    if pts is None:
        if root_dir is None:
            dt = unit(tip - C0); dc = unit(CROWN - C0); root_dir = unit(dt * (1 - back) + dc * back)
        pts = percorso(sc, tip, root_dir, off=off, s1=s1, curl=curl, mid=mid)
    C, s = ricampiona(pts)
    T, N, B = cornici(C, faccia)
    g = base + (1 - base) * np.clip(s / 0.3, 0, 1) ** 0.8
    tap = np.where(s < 0.3, 1.0, ((1 - s) / 0.7) ** punta)
    W = w * g * tap + 2e-4
    return dict(C=C, s=s, T=T, N=N, B=B, W=W, th=th)

def campo_ciocca(c, X):
    """approximate signed distance from X (m,3) to the lock (an elliptic section, wide along B, thin along N)"""
    tree = cKDTree(c['C']); d, k = tree.query(X, workers=-1)
    D = X - c['C'][k]; db = (D * c['B'][k]).sum(1); dn = (D * c['N'][k]).sum(1); dt = (D * c['T'][k]).sum(1)
    w = c['W'][k]; th = np.maximum(w * c['th'], 1.5e-4)
    e = np.sqrt((db / w) ** 2 + (dn / th) ** 2)
    out = (e - 1) * th
    # the offset along the tangent counts too (past the ends, and at bends where the nearest point is a corner)
    return np.sqrt(np.maximum(out, 0) ** 2 + dt ** 2) + np.minimum(out, 0)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

def capelli(locks, phi_c, assi, massa, linea, k=0.004):
    """the hair field: the mass over the skull (offset by 'massa(az, el)', above the hairline 'linea(az)'), then
    every lock joined with a smooth union"""
    xs, ys, zs = assi; X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); h = xs[1] - xs[0]
    D = np.stack([X - C0[0], Y - C0[1], Z - C0[2]], -1); r = np.linalg.norm(D, axis=-1) + 1e-9
    az = np.degrees(np.arctan2(D[..., 0], D[..., 2])); el = np.degrees(np.arcsin(np.clip(D[..., 1] / r, -1, 1)))
    phi = np.maximum(phi_c - massa(az, el), linea(az) - Y)
    phi = np.maximum(phi, -phi_c - 0.004)                  # a shell, not the whole head
    o = np.array([xs[0], ys[0], zs[0]])
    for c in locks:
        lo = c['C'].min(0) - c['W'].max() * 1.3 - 0.004; hi = c['C'].max(0) + c['W'].max() * 1.3 + 0.004
        i0 = np.clip(np.floor((lo - o) / h).astype(int), 0, None)
        i1 = np.minimum(np.ceil((hi - o) / h).astype(int) + 1, [len(xs), len(ys), len(zs)])
        sl = tuple(slice(a, b) for a, b in zip(i0, i1))
        P = np.stack([X[sl], Y[sl], Z[sl]], -1).reshape(-1, 3)
        f = campo_ciocca(c, P).reshape(X[sl].shape)
        phi[sl] = smin(phi[sl], f, k)
    return phi
