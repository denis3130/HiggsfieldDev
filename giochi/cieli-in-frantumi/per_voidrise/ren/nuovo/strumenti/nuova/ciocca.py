# ciocca.py: one lock of hair as a distance field: a curve from the root (inside the hair body) to the tip, a flat
# lens-shaped section (wide across, thin through) that narrows to a sharp point; many locks are joined by a soft min.
import numpy as np
from scipy.spatial import cKDTree

def catmull(P, n=64):
    """centripetal Catmull-Rom through the points P (k,3), resampled to n points evenly along its length"""
    P = np.asarray(P, float)
    if len(P) == 2: P = np.vstack([P[0], (P[0] + P[1]) / 2, P[1]])
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        def tj(ti, a, b): return ti + max(np.linalg.norm(b - a), 1e-6) ** 0.5
        t0 = 0; t1 = tj(t0, p0, p1); t2 = tj(t1, p1, p2); t3 = tj(t2, p2, p3)
        for t in np.linspace(t1, t2, 24, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    out.append(P[-1]); C = np.array(out)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, C[:, k]) for k in range(3)], -1)

class Ciocca:
    """punti: control points root -> tip. w: half-width where it leaves the body (at fraction t_base of the length),
    k_h: thickness / width. piatto: the direction the lock is thin along (a fixed vector, e.g. the view direction),
    or None for 'radial from centro' (the lock lies flat on the head). curva: how the width narrows to the tip."""
    def __init__(self, punti, w, t_base=0.3, k_h=0.42, piatto=None, centro=(0.0, 1.64, 0.01), gonfia=0.22,
                 esp=0.85, nome='', n=64, gruppo=''):
        self.C = catmull(punti, n); self.n = n; self.nome = nome; self.gruppo = gruppo
        d = np.gradient(self.C, axis=0); self.T = d / np.linalg.norm(d, axis=1, keepdims=True)
        t0 = np.linspace(0, 1, n); s0 = np.clip((t0 - t_base) / (1 - t_base), 0, 1)
        Rr = self.C - np.asarray(centro); Rr /= np.maximum(np.linalg.norm(Rr, axis=1, keepdims=True), 1e-9)
        if piatto is None: R = Rr
        else:
            pv = np.asarray(piatto, float); pv = pv / np.linalg.norm(pv)
            # radial along the head, turning to the given direction (the drawing's view) towards the tip
            sg = np.sign((Rr * pv).sum(1, keepdims=True)); sg[sg == 0] = 1
            R = Rr * (1 - s0[:, None]) + (pv[None] * sg) * s0[:, None]
        N = R - (R * self.T).sum(1, keepdims=True) * self.T
        # keep the thin direction continuous (no flips along the lock)
        for i in range(1, n):
            if (N[i] * N[i - 1]).sum() < 0: N[i] = -N[i]
        self.N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        self.B = np.cross(self.T, self.N)
        t = np.linspace(0, 1, n); s = np.clip((t - t_base) / (1 - t_base), 0, 1)
        self.w = w * (1 - s) ** esp * (1 + gonfia * np.sin(np.pi * s)) + 0.0003
        self.h = np.maximum(self.w * k_h, 0.0004)
        self.t = t; self.tree = cKDTree(self.C)
        self.lo = self.C.min(0) - self.w.max() - 0.004; self.hi = self.C.max(0) + self.w.max() + 0.004

    def locale(self, Q):
        """for each point: parameter t on the curve, across (a), through (b), along beyond the ends (s)"""
        _, i = self.tree.query(Q, workers=-1)
        i0 = np.clip(i - 1, 0, self.n - 2); best_f = np.zeros(len(Q)); best_d = np.full(len(Q), np.inf); best_j = i0.copy()
        for o in (0, 1):                                  # the two segments around the nearest sample
            j = np.clip(i0 + o, 0, self.n - 2); A = self.C[j]; Bv = self.C[j + 1] - A
            f = np.clip(((Q - A) * Bv).sum(1) / np.maximum((Bv * Bv).sum(1), 1e-12), 0, 1)
            dd = np.linalg.norm(Q - (A + Bv * f[:, None]), axis=1)
            m = dd < best_d; best_d[m] = dd[m]; best_f[m] = f[m]; best_j[m] = j[m]
        j, f = best_j, best_f[:, None]
        lerp = lambda X: X[j] * (1 - f) + X[j + 1] * f
        c, T, N, B = lerp(self.C), lerp(self.T), lerp(self.N), lerp(self.B)
        w, h = lerp(self.w[:, None])[:, 0], lerp(self.h[:, None])[:, 0]
        D = Q - c; a = (D * B).sum(1); b = (D * N).sum(1); s = (D * T).sum(1)
        tt = (j + f[:, 0]) / (self.n - 1)
        return tt, a, b, s, w, h

    def sdf(self, Q):
        tt, a, b, s, w, h = self.locale(Q)
        r = np.sqrt((a / w) ** 2 + (b / h) ** 2)
        e = (r - 1) * np.minimum(w, h) * np.where(r > 1, 1.0, 1.0)
        # past the tip (or the root) the distance grows along the curve too
        fuori = ((tt >= 0.999) & (s > 0)) | ((tt <= 0.001) & (s < 0))
        e = np.where(fuori, np.sqrt(np.maximum(e, 0) ** 2 + s ** 2), e)
        return e

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def tubo(c, lati=10):
    """a quick mesh of the lock (elliptic tube), for previews"""
    ang = np.linspace(0, 2 * np.pi, lati, endpoint=False)
    P = (c.C[:, None, :] + np.cos(ang)[None, :, None] * c.w[:, None, None] * c.B[:, None, :]
         + np.sin(ang)[None, :, None] * c.h[:, None, None] * c.N[:, None, :]).reshape(-1, 3)
    F = []
    for i in range(c.n - 1):
        for j in range(lati):
            a = i * lati + j; b = i * lati + (j + 1) % lati; cc = a + lati; d = b + lati
            F += [[a, b, d], [a, d, cc]]
    return P, np.array(F, np.int64)
