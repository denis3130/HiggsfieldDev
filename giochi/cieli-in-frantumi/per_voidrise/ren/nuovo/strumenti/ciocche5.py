# ciocche5.py: Ren's hair, fifth version: no solid mass. Every lock is rooted on the scalp, lies along it for a while,
# lifts off through the inner outline of the drawing (where the drawn locks overlap) and ends in the crescent read off
# the drawing (front: ren.png, profile: the head panel stretched to ren.png's volume; shorter turned copies on the
# diagonals). A thin cap covers the scalp. The fringe: flat pointed locks down the forehead.
import numpy as np
import capelli4 as c4, massa4, sagome
from capelli import C0
unit, slerp = c4.unit, c4.slerp

def linea(az):
    a = np.abs(az)
    return np.interp(a, [0, 35, 55, 75, 95, 120, 150, 180], [1.664, 1.656, 1.634, 1.622, 1.650, 1.605, 1.572, 1.566])

def ease(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

def assottiglia(n, base=1.0, inizio=0.45, esp=1.1):
    s = np.linspace(0, 1, n); e = np.clip((s - inizio) / (1 - inizio), 0, 1); return base * (1 - e) ** esp

def ciocca(Gs, cr, wr, nv, th=0.32, a_root=0.40, off=0.006, u_lift=0.45, gonfia=1.7, wmin=0.024, gira=0.25):
    """root on the scalp -> along it -> up through the overlap to the crescent's root -> the crescent"""
    ex = cr[0]; d_ex = unit(ex - C0); r_ex = np.linalg.norm(ex - C0)
    d_r = slerp(c4.DW, d_ex, a_root); pts = []; us = np.linspace(0, 1, 9)
    for u in us:
        d = slerp(d_r, d_ex, u); rs = Gs.raggio(d)
        r_on = rs + off * min(u / 0.15, 1.0) - 0.002 * (1 - min(u / 0.15, 1.0))
        e = ease((u - u_lift) / (1 - u_lift)); pts.append(C0 + d * (r_on * (1 - e) + r_ex * e))
    pts = np.array(pts); pts[-1] = ex
    W0 = wr[0]; Wm = np.interp(us, [0, 0.5, 0.8, 1], [max(0.6 * W0, 0.6 * wmin), max(gonfia * W0, wmin), max(1.2 * W0, 0.7 * wmin), W0])
    allp = np.vstack([pts[:-1], cr]); W = np.r_[Wm[:-1], wr]
    rad = unit(allp - C0); nvs = unit(nv) * np.sign((rad[len(pts) - 1] @ nv) or 1.0)
    k = np.r_[ease((us[:-1] - gira) / (1 - gira)) * 0.9, 0.9 + 0.1 * ease(np.linspace(0, 1, len(cr)) / 0.3)]
    Nt = unit(rad * (1 - k[:, None]) + nvs * k[:, None])
    return c4.costruisci(allp, W, Nt, th)

def tutte(G, Gs, V, zpelle):
    L = []; info = []
    P = V['fronte']['P']
    for t, na, nb in V['fronte']['ciocche']:
        if P[t, 1] < 1.555: continue
        cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'fronte')
        L.append(ciocca(Gs, cr, wr, nv, wmin=0.026 if P[t, 1] > 1.62 else 0.014)); info.append(('fronte', tuple(P[t])))
    P = V['profilo']['P']
    for t, na, nb in V['profilo']['ciocche']:
        if P[t, 1] < 1.555 or (P[t, 1] < 1.64 and P[t, 0] > 0.12): continue
        cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'profilo')
        L.append(ciocca(Gs, cr, wr, nv)); info.append(('profilo', tuple(P[t])))
    P = V['fronte']['P']
    for t, na, nb in V['fronte']['ciocche']:
        if P[t, 1] < 1.585 or P[t, 1] > 1.75 or abs(P[t, 0]) < 0.11: continue
        cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'fronte'); side = 1.0 if P[t, 0] > 0 else -1.0
        for az in (40.0, 140.0):
            ang = np.radians(az) * side
            r_side = np.array([G.raggio([side, 0, 0], p0=[0, y, massa4.ZC]) for y in cr[:, 1]])
            r_diag = np.array([G.raggio([np.sin(ang), 0, np.cos(ang)], p0=[0, y, massa4.ZC]) for y in cr[:, 1]])
            rh = r_diag + (np.abs(cr[:, 0]) - r_side) * 0.55
            Q = np.c_[rh * np.sin(ang), cr[:, 1], massa4.ZC + rh * np.cos(ang)]
            L.append(ciocca(Gs, Q, wr * 0.9, np.array([np.cos(ang), 0, -np.sin(ang)]))); info.append(('diag%d' % az, tuple(P[t])))
    # the fringe
    for xt, yt, w, xr in ((-0.026, 1.628, 0.013, -0.020), (0.026, 1.622, 0.013, 0.022), (-0.052, 1.633, 0.014, -0.045),
                          (0.050, 1.640, 0.014, 0.046), (-0.074, 1.604, 0.013, -0.062), (0.074, 1.610, 0.013, 0.062),
                          (0.000, 1.606, 0.011, 0.000)):
        top = np.array([xr, 1.722, zpelle(xr, 1.722) + 0.024]); mid = np.array([(xr + xt) / 2, 1.676, zpelle((xr + xt) / 2, 1.676) + 0.016])
        low = np.array([xt * 0.97, (1.676 + yt) / 2, zpelle(xt, (1.676 + yt) / 2) + 0.010]); tip = np.array([xt, yt, zpelle(xt, yt) + 0.006])
        d_top = unit(top - C0); d_r = slerp(c4.DW, d_top, 0.5); root = C0 + d_r * (Gs.raggio(d_r) - 0.002)
        d_m = slerp(d_r, d_top, 0.5); m1 = C0 + d_m * (Gs.raggio(d_m) + 0.008)
        pts = np.vstack([root, m1, top, mid, low, tip])
        W = np.array([0.6, 0.9, 1.0, 1.0, 0.65, 0.0]) * w
        rad = unit(pts - C0); k = np.array([0, 0, 0.4, 0.8, 1, 1])
        Nt = unit(rad * (1 - k[:, None]) + np.array([0, 0.2, 1.0]) * k[:, None])
        L.append(c4.costruisci(pts, W, Nt, 0.30)); info.append(('frangia', (xt, yt)))
    return L, info

def calotta(phi_c, assi, spessore=0.007):
    """a thin cap over the scalp above the hairline"""
    xs, ys, zs = assi; X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    az = np.degrees(np.arctan2(X - C0[0], Z - C0[2]))
    phi = np.maximum(phi_c - spessore, linea(az) - Y); return np.maximum(phi, -phi_c - 0.003)
