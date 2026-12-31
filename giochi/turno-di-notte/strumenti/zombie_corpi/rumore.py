"""Rumori in tre dimensioni valutati sul corpo (niente cuciture tra le isole della texture). P: punti in metri, f: ripetizioni per metro."""
import numpy as np
from numba import njit, prange, set_num_threads

set_num_threads(2)


@njit(inline='always')
def _h(x, y, z, s):
    n = (x * 374761393 + y * 668265263 + z * 1274126177 + s * 974634787) & 0xffffffff; n = ((n ^ (n >> 13)) * 1103515245) & 0xffffffff; n = ((n ^ (n >> 15)) * 2654435761) & 0xffffffff; return n ^ (n >> 16)


@njit(inline='always')
def _g(h, x, y, z):
    h &= 15; u = x if h < 8 else y; v = y if h < 4 else (x if h == 12 or h == 14 else z); return (u if h & 1 == 0 else -u) + (v if h & 2 == 0 else -v)


@njit(parallel=True, fastmath=True, cache=True)
def _fbm(P, fx, fy, fz, ott, gua, seme, cresta):
    n = P.shape[0]; r = np.empty(n, np.float32)
    for i in prange(n):
        x, y, z = P[i, 0] * fx + 71.3, P[i, 1] * fy + 13.7, P[i, 2] * fz + 41.9; a, t, s = 1., 0., 0.
        for o in range(ott):
            xi, yi, zi = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - xi, y - yi, z - zi; k = seme * 57 + o
            fu, fv, fw = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10), w * w * w * (w * (w * 6 - 15) + 10)
            c00 = _g(_h(xi, yi, zi, k), u, v, w); c10 = _g(_h(xi + 1, yi, zi, k), u - 1, v, w); c01 = _g(_h(xi, yi + 1, zi, k), u, v - 1, w); c11 = _g(_h(xi + 1, yi + 1, zi, k), u - 1, v - 1, w)
            d00 = _g(_h(xi, yi, zi + 1, k), u, v, w - 1); d10 = _g(_h(xi + 1, yi, zi + 1, k), u - 1, v, w - 1); d01 = _g(_h(xi, yi + 1, zi + 1, k), u, v - 1, w - 1); d11 = _g(_h(xi + 1, yi + 1, zi + 1, k), u - 1, v - 1, w - 1)
            a0 = c00 + fu * (c10 - c00); a1 = c01 + fu * (c11 - c01); b0 = d00 + fu * (d10 - d00); b1 = d01 + fu * (d11 - d01); p = a0 + fv * (a1 - a0); q = b0 + fv * (b1 - b0); m = p + fw * (q - p)
            if cresta: m = 1 - 2 * abs(m)
            t += a * m; s += a; a *= gua; x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; z = z * 2.03 + 9.2
        r[i] = t / s
    return r


def fbm(P, f, ott=4, gua=.5, seme=0): fx, fy, fz = (f, f, f) if np.isscalar(f) else f; return _fbm(P, fx, fy, fz, ott, gua, seme, False)        # circa -0,6..0,6
def creste(P, f, ott=4, gua=.5, seme=0): fx, fy, fz = (f, f, f) if np.isscalar(f) else f; return _fbm(P, fx, fy, fz, ott, gua, seme, True)     # 1 sulle creste


@njit(parallel=True, fastmath=True, cache=True)
def _celle(P, fx, fy, fz, seme, caos):
    n = P.shape[0]; r = np.empty((n, 3), np.float32)
    for i in prange(n):
        x, y, z = P[i, 0] * fx + 71.3, P[i, 1] * fy + 13.7, P[i, 2] * fz + 41.9; X, Y, Z = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = 9., 9., 0
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                for dz in range(-1, 2):
                    h = _h(X + dx, Y + dy, Z + dz, seme); px = X + dx + .5 + caos * ((h & 1023) / 1023. - .5) - x; py = Y + dy + .5 + caos * (((h >> 10) & 1023) / 1023. - .5) - y; pz = Z + dz + .5 + caos * (((h >> 20) & 1023) / 1023. - .5) - z; d = px * px + py * py + pz * pz
                    if d < a: b = a; a = d; c = h
                    elif d < b: b = d
        r[i, 0] = np.sqrt(a); r[i, 1] = np.sqrt(b); r[i, 2] = (_h(c & 65535, c >> 16, 7, 3) & 65535) / 65535.
    return r


def celle(P, f, seme=0, caos=1.):
    """Distanze dal seme piu' vicino e dal secondo (in celle), e un numero a caso per cella."""
    fx, fy, fz = (f, f, f) if np.isscalar(f) else f; r = _celle(P, fx, fy, fz, seme, caos); return r[:, 0], r[:, 1], r[:, 2]


def storto(P, quanto, f, ott=2, seme=9):
    """Punti spostati a caso: rende irregolari le forme che ci si disegnano sopra."""
    return (P + quanto * np.stack([fbm(P, f, ott, seme=seme + k) for k in range(3)], 1)).astype(np.float32)


def rampa(x, a, b):
    """0 sotto a, 1 sopra b, curva morbida (funziona anche con a > b)."""
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
