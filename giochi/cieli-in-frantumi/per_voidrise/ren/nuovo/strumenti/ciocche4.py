# ciocche4.py: the locks of the fourth version. Spikes: the crescents of the front drawing (coronal plane) and of the
# profile (middle plane, the low front ones over the eyes), and shorter copies of the side crescents turned to the
# diagonals; all grow straight out of the mass. Layers: flat locks lying in the mass surface from the whorl outwards
# (the lines between the locks inside the outline). The fringe: flat pointed locks down the forehead.
import numpy as np
import capelli4 as c4, massa4, sagome
from capelli import C0
unit, slerp = c4.unit, c4.slerp

def linea(az):
    """the hairline (y) by azimuth (0 front, 90 his left, 180 back): where the mass may start"""
    a = np.abs(az)
    return np.interp(a, [0, 35, 55, 75, 95, 120, 150, 180], [1.664, 1.656, 1.634, 1.622, 1.650, 1.605, 1.572, 1.566])

def assottiglia(n, base=1.0, punta=0.0, inizio=0.45):
    """a width profile along n points: full up to 'inizio', then down to the point"""
    s = np.linspace(0, 1, n); e = np.clip((s - inizio) / (1 - inizio), 0, 1)
    return base * (1 - e) ** 1.1 + punta * e

def tutte(G, Gs, V, zpelle):
    L = []; info = []
    # 1) spikes of the front (ren.png), coronal plane
    P = V['fronte']['P']
    for t, na, nb in V['fronte']['ciocche']:
        if P[t, 1] < 1.555: continue
        cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'fronte')
        L.append(c4.spina(G, cr, wr, nv, th=0.5)); info.append(('fronte', tuple(P[t])))
    # 2) spikes of the profile, middle plane (the low ones in front of the face over each eye)
    P = V['profilo']['P']
    for t, na, nb in V['profilo']['ciocche']:
        if P[t, 1] < 1.555: continue
        piani = (-0.032, 0.032) if (P[t, 1] < 1.64 and P[t, 0] > 0.12) else (None,)
        for x in piani:
            cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'profilo', piano=x)
            L.append(c4.spina(G, cr, wr, nv, th=0.5)); info.append(('profilo', tuple(P[t])))
    # 3) the diagonals: the side crescents turned to 40 and 140 degrees, sticking out half as much
    P = V['fronte']['P']
    for t, na, nb in V['fronte']['ciocche']:
        if P[t, 1] < 1.585: continue
        cr, wr, nv = c4.mezzaluna3d(P, t, na, nb, 'fronte'); side = 1.0 if P[t, 0] > 0 else -1.0
        for az in (40.0, 140.0):
            ang = np.radians(az) * side
            r_side = np.array([G.raggio([side, 0, 0], p0=[0, y, massa4.ZC]) for y in cr[:, 1]])
            r_diag = np.array([G.raggio([np.sin(ang), 0, np.cos(ang)], p0=[0, y, massa4.ZC]) for y in cr[:, 1]])
            ax_ = np.abs(cr[:, 0]); rh = r_diag + (ax_ - r_side) * 0.55
            Q = np.c_[rh * np.sin(ang), cr[:, 1], massa4.ZC + rh * np.cos(ang)]
            L.append(c4.spina(G, Q, wr * 0.9, np.array([np.cos(ang), 0, -np.sin(ang)]), th=0.5))
            info.append(('diag%d' % az, tuple(P[t])))
    # 4) layers in the mass surface, from the whorl outwards (flat, half sunk: ridges, not bulk)
    for az in np.arange(-170, 181, 20.0):
        for el_end, w in ((-5.0, 0.016), (22.0, 0.018)):
            a = np.radians(az + (10 if el_end > 0 else 0)); e = np.radians(el_end)
            d1 = unit([np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)])
            if abs(az + (10 if el_end > 0 else 0)) < 45 and el_end < 30: continue      # not over the face
            pts = c4.sulla_massa(G, slerp(c4.DW, d1, 0.15), d1, -0.0015, n=12)
            W = assottiglia(len(pts), w, 0.0, 0.55) * np.r_[np.linspace(0.6, 1, 4), np.ones(len(pts) - 4)]
            Nt = unit(pts - C0)
            L.append(c4.costruisci(pts, W, Nt, 0.22)); info.append(('strato', (az, el_end)))
    # 5) the fringe: flat pointed locks out of the front of the mass, down along the forehead, tips at the brows
    for xt, yt, w in ((-0.026, 1.628, 0.010), (0.026, 1.622, 0.010), (-0.052, 1.633, 0.011), (0.050, 1.640, 0.011),
                      (-0.074, 1.604, 0.010), (0.074, 1.610, 0.010), (0.000, 1.606, 0.009)):
        ys_ = np.array([1.724, 1.708, 1.692, 1.676, 1.660, 1.646])
        ys_ = ys_[ys_ > yt + 0.006]
        xs_ = xt * (0.75 + 0.25 * (1.724 - ys_) / (1.724 - yt))
        off = np.interp(ys_, [1.646, 1.724], [0.008, 0.026])
        giu = np.array([[x, y, zpelle(x, y) + o] for x, y, o in zip(xs_, ys_, off)])
        tip = np.array([xt, yt, zpelle(xt, yt) + 0.006])
        dex = unit(giu[0] - C0)
        su = c4.sulla_massa(G, slerp(c4.DW, dex, 0.45), dex, -0.002, n=6, fine=giu[0])
        pts = np.vstack([su[:-1], giu, tip])
        n1, n2 = len(su) - 1, len(giu) + 1
        W = np.r_[w * np.linspace(0.7, 1, n1), assottiglia(n2, w * 1.1, 0.0, 0.25)]
        rad = unit(pts - C0); k = np.r_[np.zeros(n1), np.linspace(0.6, 1, n2)]
        Nt = unit(rad * (1 - k[:, None]) + np.array([0, 0.2, 1.0]) * k[:, None])
        L.append(c4.costruisci(pts, W, Nt, 0.30)); info.append(('frangia', (xt, yt)))
    return L, info
