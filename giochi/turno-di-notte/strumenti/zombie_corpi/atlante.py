"""Dalla maglia alle mappe: per ogni punto della texture dove sta sul corpo, com'e' girato, quanto e' coperto. (Gira nell'ambiente con numba.)"""
import numpy as np
from numba import njit, prange
from scipy import ndimage


@njit(cache=True)
def _stendi(uv, att, L, fuori, chi):
    """Riempie i triangoli sulla texture (v in alto). uv: T,3,2  att: T,3,K."""
    K = att.shape[2]; doppi = 0
    for t in range(uv.shape[0]):
        x0, y0 = uv[t, 0, 0] * L - .5, (1 - uv[t, 0, 1]) * L - .5; x1, y1 = uv[t, 1, 0] * L - .5, (1 - uv[t, 1, 1]) * L - .5; x2, y2 = uv[t, 2, 0] * L - .5, (1 - uv[t, 2, 1]) * L - .5
        A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(A) < 1e-9: continue
        a, b = max(0, int(np.floor(min(x0, x1, x2))) - 1), min(L - 1, int(np.ceil(max(x0, x1, x2))) + 1); c, d = max(0, int(np.floor(min(y0, y1, y2))) - 1), min(L - 1, int(np.ceil(max(y0, y1, y2))) + 1)
        lun = max(np.hypot(x1 - x0, y1 - y0), np.hypot(x2 - x1, y2 - y1), np.hypot(x0 - x2, y0 - y2)); tol = min(.35, .7 * lun / abs(A))   # copre anche i punti a cavallo del bordo
        for y in range(c, d + 1):
            for x in range(a, b + 1):
                w0 = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / A; w1 = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / A; w2 = 1 - w0 - w1; m = min(w0, w1, w2)
                if m < -tol: continue
                if m < 0:
                    if chi[y, x] >= 0: continue
                    w0, w1, w2 = max(w0, 0), max(w1, 0), max(w2, 0); s = w0 + w1 + w2; w0 /= s; w1 /= s; w2 /= s
                elif chi[y, x] >= 0 and fuori[y, x, K] > .5: doppi += 1
                chi[y, x] = t; fuori[y, x, K] = 1. if m >= 0 else 0.
                for k in range(K): fuori[y, x, k] = w0 * att[t, 0, k] + w1 * att[t, 1, k] + w2 * att[t, 2, k]
    return doppi


def stendi(uv, att, L):
    """Ritorna (mappa L,L,K; triangolo di ogni punto o -1; punti coperti due volte)."""
    f = np.zeros((L, L, att.shape[2] + 1), np.float32); chi = np.full((L, L), -1, np.int32); d = _stendi(uv.astype(np.float64), att.astype(np.float64), L, f, chi); return f[..., :-1], chi, d


def riempi(img, pieni, quanto=None):
    """Allarga i colori oltre il bordo delle isole (niente righe scure sulle cuciture)."""
    d, ix = ndimage.distance_transform_edt(~pieni, return_indices=True); r = img[ix[0], ix[1]]
    if quanto is not None: r = np.where((d <= quanto)[..., None] if img.ndim == 3 else d <= quanto, r, img[pieni].mean(0))
    return r


def occlusione(forme, P, N, raggi=64, portata=.35, seme=1, luce_alta=.35):
    """Ombra di contatto: quota di raggi liberi attorno a ogni punto. forme: triangoli (n,3,3) che fanno ombra (metri)."""
    from embreex import rtcore_scene as rs
    from embreex.mesh_construction import TriangleMesh
    S = rs.EmbreeScene(); TriangleMesh(S, forme.astype(np.float32)); g = np.random.default_rng(seme); n = len(P); r = np.zeros(n, np.float32); tot = np.zeros(n, np.float32)
    T = np.where(np.abs(N[:, :1]) > .8, [[0., 1., 0.]], [[1., 0., 0.]]); T = np.cross(T, N); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(N, T); O = (P + N * .0012).astype(np.float32)
    for k in range(raggi):
        a = 2 * np.pi * ((k * .61803399 + g.random(n)) % 1); z = np.sqrt((k + g.random(n)) / raggi); s = np.sqrt(1 - z * z)   # piu' raggi verso l'alto della superficie
        D = T * (np.cos(a) * s)[:, None] + B * (np.sin(a) * s)[:, None] + N * z[:, None]; q = 1 + luce_alta * D[:, 2]; tot += q
        h = S.run(O, D.astype(np.float32), dists=np.full(n, portata, np.float32), query='OCCLUDED'); r += np.where(np.asarray(h) < 0, q, 0)
    return r / tot
