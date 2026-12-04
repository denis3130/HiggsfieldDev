# orecchio_uv.py: where each point of the ear takes the drawing from. First the plain fit of the two ears (the
# model's rim box onto the drawn rim box, an affine map), then, around the middle of the ear, each direction stretched
# or shrunk so that the drawn outline falls exactly on the model's real rim: with the box fit alone the drawn outline
# lay a millimetre or two inside the rim, and with the model's own outline outside it the ear had a double line.
# Out: per vertex (z, y) in the drawing's profile coordinates (the decal's texture covers z 0..0.056, y 1.560..1.636).
import os, sys, numpy as np
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)

def affine(z, y):
    return 0.0127 + (z - 0.0128) / 0.872, 1.5818 + (y - 1.5712) / 1.173

C_M = (0.0238, 1.5967)                     # middle of the model's ear (side view)
C_D = affine(*C_M)                         # the same point on the drawing
NB = 72                                    # directions

def ang(dz, dy): return np.mod(np.arctan2(dy, dz), 2 * np.pi)

def bordo_modello(P, T, lato):
    """the rim of the ear flap as seen from the side, mapped onto the drawing: per direction, the farthest point
    of the flap (the triangles standing out of the skull by more than 2 mm), sampled densely along their edges"""
    import testa_pulita as tp
    sd = tp.sdf_uovo(P)
    flap = (sd > 0.002) & (lato * P[:, 0] > 0.050) & (P[:, 1] > 1.55) & (P[:, 1] < 1.64) & (P[:, 2] > -0.01) & (P[:, 2] < 0.06)
    tf = T[flap[T].all(1)]
    E = np.unique(np.sort(np.concatenate([tf[:, [0, 1]], tf[:, [1, 2]], tf[:, [2, 0]]]), 1), axis=0)
    t = np.linspace(0, 1, 12)[:, None, None]
    S = (P[E[:, 0]][None] * (1 - t) + P[E[:, 1]][None] * t).reshape(-1, 3)
    z, y = affine(S[:, 2], S[:, 1])
    dz, dy = z - C_D[0], y - C_D[1]
    r = np.hypot(dz, dy); b = (ang(dz, dy) / (2 * np.pi) * NB).astype(int) % NB
    rm = np.full(NB, np.nan)
    for i in range(NB):
        m = b == i
        if m.any(): rm[i] = r[m].max()
    return rm

def bordo_disegno():
    """the drawn rim: per direction, the farthest point of the drawn ear that borders the hair (the outer edge of
    its outline); where the ear runs into the face (in front) there is no rim"""
    import orecchio_tex as ot
    _, keep, _, _ = ot.costruisci()
    H, W = keep.shape
    est = keep & ndi.binary_dilation(~keep, iterations=2)              # ear pixels touching the hair
    ii, jj = np.nonzero(est)
    z = ot.Z1 - (jj + 0.5) / W * (ot.Z1 - ot.Z0); y = ot.Y1 - (ii + 0.5) / H * (ot.Y1 - ot.Y0)
    dz, dy = z - C_D[0], y - C_D[1]
    r = np.hypot(dz, dy); b = (ang(dz, dy) / (2 * np.pi) * NB).astype(int) % NB
    rd = np.full(NB, np.nan)
    for i in range(NB):
        a = (i + 0.5) * 360 / NB
        if not 30 <= a <= 275: continue           # in front and below-in-front the ear runs into the face: no rim
        m = (b == i) & (r < 0.024)
        if m.any(): rd[i] = r[m].max()            # the outer edge (the hair also comes into the ear at the top fold)
    return rd

def rapporto(rm, rd, lim=(0.6, 1.7), liscia=2.0):
    """drawn radius / model radius per direction; 1 where either is missing; smoothed around the circle"""
    q = rd / rm
    ok = np.isfinite(q)
    q = np.where(ok, np.clip(q, *lim), 1.0)
    w = ok.astype(float)
    # circular gaussian smoothing, the missing directions pulled to 1 softly
    k = np.exp(-0.5 * (np.arange(-8, 9) / liscia) ** 2)
    def conv(a): return np.array([np.sum(k * np.roll(a, -i + 8)[:17]) for i in range(NB)])
    num = conv(q * w) ; den = conv(w)
    qs = np.where(den > 0.3, num / np.maximum(den, 1e-9), 1.0)
    return qs, ok

def uv(P, T):
    """(z, y) on the drawing for every vertex: the affine fit, then per direction the radial correction (only on
    the ear side of the head; the rest of the head keeps the plain fit, it does not show the decal anyway)"""
    rd = bordo_disegno()
    out = np.zeros((len(P), 2))
    for lato in (1, -1):
        rm = bordo_modello(P, T, lato)
        q, ok = rapporto(rm, rd)
        m = lato * P[:, 0] > 0
        z, y = affine(P[m, 2], P[m, 1])
        dz, dy = z - C_D[0], y - C_D[1]
        a = ang(dz, dy) / (2 * np.pi) * NB - 0.5
        i0 = np.floor(a).astype(int) % NB; f = a - np.floor(a); i1 = (i0 + 1) % NB
        s = q[i0] * (1 - f) + q[i1] * f
        out[m, 0] = C_D[0] + dz * s; out[m, 1] = C_D[1] + dy * s
    return out

if __name__ == '__main__':
    from _leggi import leggi
    o, _ = leggi(os.path.join(HERE, '..', 'anteprima', '_calva_d.json'))
    rd = bordo_disegno()
    for lato in (1, -1):
        rm = bordo_modello(o['P'], o['T'], lato); q, ok = rapporto(rm, rd)
        print('side', lato)
        for i in range(0, NB, 3):
            print('  %5.0f deg  model %5s  drawing %5s  ratio %.2f' % (i * 360 / NB, '%.1f' % (1000 * rm[i]) if np.isfinite(rm[i]) else '-',
                  '%.1f' % (1000 * rd[i]) if np.isfinite(rd[i]) else '-', q[i]))
