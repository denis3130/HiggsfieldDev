# forma_testa.py: Ren's head reshaped on his drawings (profile rif_profilo.png, front: the FRONTE panel of
# ren_testa_3viste.png). The skin (pelle.npz) is deformed in place, same vertices and triangles:
#   1. the head sits 3.4 cm further back on the neck (in his profile the ear is above the middle of the neck;
#      the neck itself already matches and does not move);
#   2. the face is deeper in front of the ear (x 1.10-1.16), with the nose, lips and chin of his profile;
#   3. the chin is a V seen from the front, the neck a little slimmer;
#   4. the skull gets a back (occiput) and a rounder top, for the hair to sit on.
# Every weight is a smooth step, so the surface stays smooth; the body below the neck is untouched.
import os, sys, numpy as np
from scipy.interpolate import PchipInterpolator as Pchip
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))

E0, E1 = 0.060, 0.026            # ear centre z: before, after (his profile: the ear above the middle of the neck)

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def curva(pts):
    y, v = np.array(pts, float).T; f = Pchip(y, v, extrapolate=False)
    return lambda q: f(np.clip(q, y[0], y[-1]))

# his profile, relative to the ear (z - ear), measured on rif_profilo.png (0.402 mm/px, eye row 1.615, chin 1.525)
PROFILO = curva([(1.520, 0.098), (1.525, 0.1005), (1.529, 0.1045), (1.540, 0.1053), (1.548, 0.1070), (1.556, 0.1097),
                 (1.562, 0.1085), (1.568, 0.1138), (1.576, 0.1106), (1.584, 0.1266), (1.592, 0.1206), (1.598, 0.1126),
                 (1.605, 0.1040), (1.615, 0.1040), (1.622, 0.1050), (1.630, 0.1010), (1.645, 0.0970), (1.660, 0.0910),
                 (1.680, 0.0790), (1.700, 0.0500)])
# the old skin's midline front, relative to the old ear (measured on pelle.npz, |x| < 4 mm)
VECCHIO = curva([(1.520, 0.053), (1.525, 0.075), (1.530, 0.0906), (1.540, 0.0980), (1.545, 0.0955), (1.550, 0.0918),
                 (1.556, 0.0905), (1.562, 0.0912), (1.568, 0.0919), (1.576, 0.0945), (1.584, 0.1055), (1.590, 0.1054),
                 (1.598, 0.1005), (1.605, 0.0940), (1.610, 0.0901), (1.615, 0.0885), (1.620, 0.0890), (1.630, 0.0918),
                 (1.640, 0.0910), (1.650, 0.0888), (1.660, 0.0843), (1.670, 0.0782), (1.680, 0.0698), (1.690, 0.0512),
                 (1.700, 0.0300)])
# the depth of the whole face in front of the ear (smooth in y: the cheeks follow it, no ridges)
AG = curva([(1.50, 1.10), (1.535, 1.10), (1.556, 1.16), (1.605, 1.16), (1.635, 1.10), (1.70, 1.06), (1.75, 1.0)])
# the back of the skull after the change (absolute z, |x| small): a real occiput under the hair
DIETRO = curva([(1.545, -0.012), (1.560, -0.020), (1.580, -0.032), (1.600, -0.042), (1.620, -0.047), (1.640, -0.047),
                (1.660, -0.042), (1.680, -0.030), (1.700, -0.010), (1.720, 0.020)])
VDIETRO = curva([(1.545, -0.0040), (1.560, -0.0026), (1.580, -0.0032), (1.600, -0.0006), (1.620, 0.0030),
                 (1.640, 0.0068), (1.660, 0.0119), (1.680, 0.0258), (1.690, 0.0385), (1.700, 0.060), (1.720, 0.080)])
# the chin seen from the front: half-width now / in his drawing (FRONTE panel, 0.545 mm/px)
MENTO = curva([(1.505, 1.0), (1.515, 0.62), (1.525, 0.55), (1.533, 0.84), (1.540, 0.93), (1.548, 1.0)])

def deforma(P):
    x, y, z = P[:, 0].copy(), P[:, 1].copy(), P[:, 2].copy()
    # head vs neck: a slanted band (the under-chin in front, the top of the nape behind)
    s = (y - 1.530) + 0.30 * (z - 0.040)
    w = ss(-0.010, 0.012, s) * ss(1.44, 1.47, y)
    rel = z - E0
    # front half: the face deeper, then his profile on the midline (a narrow band: the nose stays a nose)
    a = AG(y); zf = rel * a
    resid = PROFILO(y) - AG(y) * VECCHIO(y)
    sig = 0.0115 + 0.007 * (1 - ss(1.570, 1.578, y) * (1 - ss(1.600, 1.608, y)))
    mid = np.exp(-(x / sig) ** 2) * ss(0.050, 0.075, rel)
    zf = zf + np.nan_to_num(resid) * mid
    # back half: the occiput, strongest on the midline, following the skull round to the sides
    ab = (DIETRO(y) - E1) / np.minimum(VDIETRO(y) - E0, -1e-3)
    ab = np.clip(np.nan_to_num(ab, nan=1.0), 1.0, 2.4)
    lato = np.exp(-(x / 0.045) ** 2) * 0.55 + 0.45
    ab = 1 + (ab - 1) * lato * ss(1.535, 1.565, y)
    zb = rel * ab
    t = ss(-0.012, 0.012, rel)                       # front/back blended around the ear line
    znew = E1 + zb * (1 - t) + zf * t
    # the top of the skull a little higher and rounder (eyes at mid-height of the head)
    top = ss(1.640, 1.695, y) * np.exp(-((z - 0.04) / 0.06) ** 2) * np.exp(-(x / 0.05) ** 2)
    ynew = y + 0.009 * top
    z_out = z + w * (znew - z)
    y_out = y + w * (ynew - y)
    # the V of the chin (front part of the jaw only), the neck a little slimmer (his neck: half-width 4.1 cm)
    g = np.where((y > 1.505) & (y < 1.548), MENTO(y), 1.0)
    gm = 1 + (g - 1) * ss(0.100, 0.125, z)
    collo = 1 - 0.10 * ss(1.475, 1.500, y) * (1 - ss(1.545, 1.565, y)) * (1 - ss(0.085, 0.11, z))
    x_out = x * gm * collo
    return np.stack([x_out, y_out, z_out], 1)

if __name__ == '__main__':
    s = np.load(os.path.join(HERE, '..', 'pelle.npz')); P, T, parte = s['P'], s['T'], s['parte']
    Q = deforma(P)
    np.savez(os.path.join(HERE, 'pelle_b.npz'), P=Q, T=T, parte=parte)
    d = np.linalg.norm(Q - P, axis=1)
    print('moved max %.4f m, mean %.4f, body (y<1.44) max %.6f' % (d.max(), d.mean(), d[P[:, 1] < 1.44].max()))
