# vista.py: quick orthographic renders of triangle meshes (z-buffer, Lambert + toon steps, flat colours per vertex), for checks
import numpy as np
from PIL import Image

def rot_y(deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

def normali(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    l = np.linalg.norm(N, axis=1); l[l == 0] = 1; return N / l[:, None]

def render(parts, yaw=0.0, size=(600, 900), box=None, light=(-0.4, 0.6, 0.7), toon=True, bg=(205, 205, 210), outline=True, pitch=0.0, smooth=False):
    """parts: list of (P (n,3), T (m,3) int, C (n,3) 0..1 or (3,)) in metres, y up, +z front. yaw: degrees, the model turned
    (0 = front, 90 = its left side to the camera, 180 = back). box: (xmin, xmax, ymin, ymax) of the view in model metres."""
    W, H = size; R = rot_y(-yaw)
    if pitch:
        a = np.radians(pitch); c, s = np.cos(a), np.sin(a); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) @ R
    allP = np.vstack([p[0] for p in parts]) @ R.T
    if box is None:
        lo, hi = allP.min(0), allP.max(0); m = 0.05 * (hi[1] - lo[1])
        box = (lo[0] - m, hi[0] + m, lo[1] - m, hi[1] + m)
    x0, x1, y0, y1 = box; sc = min(W / (x1 - x0), H / (y1 - y0)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    img = np.zeros((H, W, 3)); img[:] = np.array(bg) / 255; zb = np.full((H, W), -1e9); idb = np.full((H, W), -1, np.int64)
    L = np.array(light, float); L /= np.linalg.norm(L); base = 0
    for P, T, C in parts:
        Q = P @ R.T; C = np.broadcast_to(np.asarray(C, float), P.shape) if np.ndim(C) == 1 else np.asarray(C, float)
        sx = (Q[:, 0] - cx) * sc + W / 2; sy = H / 2 - (Q[:, 1] - cy) * sc; sz = Q[:, 2]
        a, b, c = T[:, 0], T[:, 1], T[:, 2]
        n = np.cross(Q[b] - Q[a], Q[c] - Q[a]); nl = np.linalg.norm(n, axis=1); nl[nl == 0] = 1; n = n / nl[:, None]
        lam = np.clip(n @ L, 0, 1)
        if toon: sh = np.where(lam > 0.45, 1.0, np.where(lam > 0.12, 0.78, 0.62))
        else: sh = 0.55 + 0.45 * lam
        col = (C[a] + C[b] + C[c]) / 3 * sh[:, None]
        if smooth:
            Nv = normali(Q, T); lv = np.clip(Nv @ L, 0, 1)
        for i in range(len(T)):
            if n[i, 2] <= 0 and False: continue
            xs = sx[T[i]]; ys = sy[T[i]]; zs = sz[T[i]]
            mnx, mxx = int(max(0, np.floor(xs.min()))), int(min(W - 1, np.ceil(xs.max())))
            mny, mxy = int(max(0, np.floor(ys.min()))), int(min(H - 1, np.ceil(ys.max())))
            if mnx > mxx or mny > mxy: continue
            X, Y = np.meshgrid(np.arange(mnx, mxx + 1) + 0.5, np.arange(mny, mxy + 1) + 0.5)
            d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
            if abs(d) < 1e-12: continue
            w0 = ((ys[1] - ys[2]) * (X - xs[2]) + (xs[2] - xs[1]) * (Y - ys[2])) / d
            w1 = ((ys[2] - ys[0]) * (X - xs[2]) + (xs[0] - xs[2]) * (Y - ys[2])) / d
            w2 = 1 - w0 - w1; inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
            if not inside.any(): continue
            z = w0 * zs[0] + w1 * zs[1] + w2 * zs[2]
            sub = zb[mny:mxy + 1, mnx:mxx + 1]; upd = inside & (z > sub)
            sub[upd] = z[upd]
            if smooth:
                t = T[i]; lp = w0 * lv[t[0]] + w1 * lv[t[1]] + w2 * lv[t[2]]
                shp = np.where(lp > 0.45, 1.0, np.where(lp > 0.12, 0.78, 0.62)) if toon else 0.55 + 0.45 * lp
                cp = (w0[..., None] * C[t[0]] + w1[..., None] * C[t[1]] + w2[..., None] * C[t[2]]) * shp[..., None]
                img[mny:mxy + 1, mnx:mxx + 1][upd] = cp[upd]
            else: img[mny:mxy + 1, mnx:mxx + 1][upd] = col[i]
            idb[mny:mxy + 1, mnx:mxx + 1][upd] = base + i
        base += len(T)
    if outline:   # black where the depth jumps or the part changes (a cheap ink line)
        e = np.zeros((H, W), bool); dz = 0.012
        for sh_ in ((0, 1), (1, 0)):
            z2 = np.roll(zb, sh_, (0, 1)); e |= (np.abs(zb - z2) > dz) & ((zb > -1e8) | (z2 > -1e8))
        img[e] = 0.08
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)), box

def tris(F):
    """quads/tris (list or array) -> triangles (m,3)"""
    out = []
    for f in F:
        f = list(f)
        for j in range(1, len(f) - 1): out.append([f[0], f[j], f[j + 1]])
    return np.array(out, np.int64)
