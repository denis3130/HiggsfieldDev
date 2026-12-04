# testa_pulita.py: a clean skull for the bald head. The skin's own skull (MakeHuman's, then stretched back in
# forma_testa.py) had a flat top with a corner at the back, a flat back with a bulge in the middle and a step at
# the nape. Here the top and the back of the head are laid on a smooth egg (an ellipsoid with its own half-axes in
# front/behind and above/below its centre), joined to the neck (an upright elliptic cylinder leaning forward like
# his neck) by a soft fillet (smooth minimum of the two distance fields): one round curve from the crown down to the
# neck, as on a real head. The face, the ears and the front of the neck do not move; vertices only move (same
# triangles), so the face texture and the body stay as they are.
import os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import calva

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# the egg: centre and half-axes (metres); a: half width, b: up / down, c: front / back
CS = np.array([0.0, 1.615, 0.030])
A = 0.0685; B_SU, B_GIU = 0.093, 0.087; C_AV, C_IND = 0.1006, 0.080
# the neck: elliptic cylinder, centre z leaning forward going up
COLLO_Z0, COLLO_PEND, COLLO_A, COLLO_B = 0.037, 0.25, 0.043, 0.047
RACCORDO = 0.022                                    # width of the fillet between skull and neck
COLLO_TAPPO = 1.575
ESP_FRONTE = 2.5          # seen from the front (and from behind) the dome is a rounded square, not an egg: a real
                          # skull is widest above the ears and full at the top (2 = plain ellipse)
# the ear, measured on his profile: lobe to top y 1.574-1.620, back to front z 0.014-0.042 (the skin's was 1.584-1.620
# and 0.016-0.037): 1.28 times bigger around its top, a little more out from the head
ORECCHIO_C = np.array([0.064, 1.621, 0.0265]); ORECCHIO_S = np.array([1.10, 1.28, 1.28])

def semiassi(d):
    b = np.where(d[:, 1] >= 0, B_SU, B_GIU); c = np.where(d[:, 2] >= 0, C_AV, C_IND)
    return np.stack([np.full(len(d), A), b, c], -1)

def norm_uovo(P):
    d = P - CS; return d / semiassi(d)

def k_uovo(P):
    """1 on the dome: a superellipse (ESP_FRONTE) across x-y, an ellipse in the profile and from above"""
    q = norm_uovo(P)
    rxy = (np.abs(q[:, 0]) ** ESP_FRONTE + np.abs(q[:, 1]) ** ESP_FRONTE) ** (1 / ESP_FRONTE)
    return np.sqrt(rxy ** 2 + q[:, 2] ** 2)

def sdf_uovo(P, h=1e-4):
    """distance to the dome (first order: the level divided by its gradient)"""
    k = k_uovo(P); g = np.zeros_like(P)
    for i in range(3):
        e = np.zeros(3); e[i] = h; g[:, i] = (k_uovo(P + e) - k_uovo(P - e)) / (2 * h)
    return (k - 1) / np.maximum(np.linalg.norm(g, axis=1), 1e-9)

def orecchie(P):
    """both ears scaled around their top (the top stays where it is, the lobe goes down); the weight is 1 on the
    whole flap and fades out over the skin around its root"""
    Q = P.copy()
    for sgn in (1, -1):
        c = ORECCHIO_C * np.array([sgn, 1, 1])
        g = np.exp(-(((P[:, 0] - sgn * 0.070) / 0.020) ** 2 + ((P[:, 1] - 1.600) / 0.030) ** 2 + ((P[:, 2] - 0.026) / 0.024) ** 2))
        w = ss(0.05, 0.55, g) * (sgn * P[:, 0] > 0.040)
        Q = Q + w[:, None] * ((P - c) * ORECCHIO_S + c - P)
    return Q

def sdf_collo(P):
    cz = COLLO_Z0 + COLLO_PEND * (P[:, 1] - 1.50)
    q = np.stack([P[:, 0], P[:, 2] - cz], -1); r = np.array([COLLO_A, COLLO_B])
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    cil = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return np.maximum(cil, P[:, 1] - COLLO_TAPPO)        # closed on top inside the skull (it leans forward:
                                                         # left open it came out of the forehead)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def bersaglio(P):
    return smin(sdf_uovo(P), sdf_collo(P), RACCORDO)

def proietta(P, f, giri=6, h=1e-4):
    Q = P.copy()
    for _ in range(giri):
        v = f(Q); g = np.zeros_like(Q)
        for k in range(3):
            e = np.zeros(3); e[k] = h; g[:, k] = (f(Q + e) - f(Q - e)) / (2 * h)
        Q = Q - (v / np.maximum((g * g).sum(1), 1e-12))[:, None] * g
    return Q

def peso(P, parte):
    """1 on the top and the back of the skull and on the nape, 0 on the face, the forehead below the hairline,
    the ears, the jaw and the front of the neck"""
    n = norm_uovo(P); r = np.maximum(np.linalg.norm(n, axis=1), 1e-9)
    el = np.degrees(np.arcsin(np.clip(n[:, 1] / r, -1, 1)))
    az = np.degrees(np.arctan2(np.abs(n[:, 0]), n[:, 2]))            # 0 front, 90 side, 180 back
    AZ = [0, 45, 90, 112, 135, 180]
    lo = np.interp(az, AZ, [30, 25, 14, 6, -28, -40])                 # below: kept as it is
    hi = np.interp(az, AZ, [52, 45, 32, 26, -8, -20])                 # above: on the egg
    w_cranio = ss(lo, hi, el)
    # the nape: the back half of the neck between the jaw line and the skull, away from the ears
    y, z, x = P[:, 1], P[:, 2], P[:, 0]
    cz = COLLO_Z0 + COLLO_PEND * (y - 1.50)
    dietro = ss(cz - 0.006, cz - 0.030, z)                            # behind the neck's middle
    orecchio = np.exp(-(((np.abs(x) - 0.068) / 0.022) ** 2 + ((y - 1.597) / 0.030) ** 2 + ((z - 0.028) / 0.030) ** 2))
    w_nuca = ss(1.497, 1.515, y) * (1 - ss(1.585, 1.605, y)) * dietro * (1 - orecchio)
    w = np.maximum(w_cranio, w_nuca)
    return w * (y > 1.45)

def adiacenza(T, n):
    return calva.adiacenza(T, n)

def liscia(P, T, w, giri=30):
    """Taubin smoothing weighted by w (no shrinking)"""
    Adj, deg = adiacenza(T, len(P)); Q = P.copy(); w = w[:, None]
    for _ in range(giri):
        for lam in (0.5, -0.53): Q = Q + lam * w * ((Adj @ Q) / deg - Q)
    return Q

def pulisci(P, T, parte, giri=30):
    w = peso(P, parte)
    m = w > 0
    Q = P.copy(); Q[m] = P[m] + w[m, None] * (proietta(P[m], bersaglio) - P[m])
    Q = liscia(Q, T, np.clip(w * 1.6, 0, 1) * 0.9, giri)
    return Q, w

if __name__ == '__main__':
    s = np.load(os.path.join(HERE, 'pelle_b.npz')); P, T, parte = s['P'], s['T'], s['parte']
    Q, w = pulisci(P, T, parte)
    Q = orecchie(Q)
    d = np.linalg.norm(Q - P, axis=1)
    print('moved: max %.4f m, verts > 1 mm: %d; still (w=0) max %.5f' % (d.max(), (d > 0.001).sum(), d[w == 0].max()))
    np.savez(os.path.join(HERE, 'pelle_c.npz'), P=Q, T=T, parte=parte)
