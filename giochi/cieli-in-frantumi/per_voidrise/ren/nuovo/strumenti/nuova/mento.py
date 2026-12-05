# mento.py: Ren's chin, jaw and lower head as on his drawings, both at their common scale (his front sheet's, with
# his profile drawing scaled to the same eye-to-chin height). Works on the head without ears (pelle_f4.npz ->
# pelle_h4.npz); the targets come from a local file traced on his drawings (kept out of the repository):
#   {"bordo": {"x", "y", "z"}: the jaw's edge in 3D, from the chin out to the jaw's corner,
#    "larghezza": {"y", "w"}: the lower head's half-width under the ears,
#    "profilo": {"y", "z"}: the midline profile of lips and chin,  "gola": {"y", "z"}: the throat's front,
#    "collo": {"y", "w"}: the neck's half-width (front view),  "nuca": {"y", "z"}: the neck's back at the middle}
# Steps:
#   1. the lower head's sides drawn in (x only), toward his front outline under the ears; the face's middle (mouth,
#      nose) and the drawn eyes do not move;
#   2. the lower face taken back (z only): lips and chin to his profile, the chin's and jaw's sides to the edge;
#      the neck's back brought forward to his line (each height pressed toward a depth in front of it);
#   3. cut under the new V and joined to the neck: mascella.py's target (worked out on a copy of the skin made finer
#      at the chin's bottom, so that it follows his line there) and projection, with the new edge and throat;
#   4. the jaw's back end smoothed (mascella_fine.py), its zone moved to the new corner.
#   python3 mento.py param.json [in=pelle_f4.npz] [out=pelle_h4.npz]
import os, sys, json, time, numpy as np, scipy.ndimage as ndi
from scipy.interpolate import PchipInterpolator
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..'))
import mascella as M, mascella_fine as MF, spiega, luce

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- plane sections: the head's half-width per height ----
def sezione(P, T, y):
    d = P[:, 1] - y; dT = d[T]; s = np.sign(dT)
    c = (s.max(1) > 0) & (s.min(1) < 0); out = []
    for t in np.nonzero(c)[0]:
        for i, j in ((0, 1), (1, 2), (2, 0)):
            a, b = T[t, i], T[t, j]
            if (d[a] > 0) != (d[b] > 0): u = d[a] / (d[a] - d[b]); out.append(P[a] + u * (P[b] - P[a]))
    return np.array(out)

def larghezze(P, T, ys):
    return np.array([np.abs(sezione(P, T, y)[:, 0]).max() for y in ys])

# ---- 1. the sides drawn in ----
R0 = 0.024                     # the face's middle (mouth up to 20 mm out) is never drawn in; the neck is scaled evenly
def r0(y): return R0 * ss(1.530, 1.545, y)
def tabella(par):
    """the half-width wanted by height: the neck's up to the jaw's corner, his outline above"""
    c = par['collo']; cy, cw = np.array(c['y']), np.array(c['w'])
    l = par['larghezza']; ly, lw = np.array(l['y']), np.array(l['w'])
    k = ly > cy.max() + 0.004
    return np.r_[cy, ly[k]], np.r_[cw, lw[k]]
def stringi(P, T, par, verbose=True):
    ys = np.arange(1.486, 1.6301, 0.0025)
    W0 = larghezze(P, T, ys)
    ty, tw = tabella(par); Wt = np.interp(ys, ty, tw)
    R = r0(ys)
    k = np.clip((Wt - R) / np.maximum(W0 - R, 1e-6), 0.2, 1.0)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x)
    kv = np.interp(y, ys, k, left=1.0, right=1.0)
    # how much of it, by height: all of it under the ears, fading out at their height (in front, toward the drawn eyes
    # and the cheek bones, a little lower than behind)
    davanti = ss(0.030, 0.050, z)
    w = (1 - davanti) * (1 - ss(1.598, 1.628, y)) + davanti * (1 - ss(1.596, 1.612, y))
    w = w * ss(1.488, 1.498, y)                               # the shoulders below keep their width
    ke = 1 - w * (1 - kv)
    Rv = r0(y)
    Q = P.copy(); fuori = ax > Rv
    Q[fuori, 0] = np.sign(x[fuori]) * (Rv[fuori] + (ax[fuori] - Rv[fuori]) * ke[fuori])
    if verbose:
        W1 = larghezze(Q, T, ys)
        for i in range(0, len(ys), 4):
            print('  y %.4f: half-width %.1f -> %.1f mm (his %.1f)' % (ys[i], W0[i] * 1000, W1[i] * 1000, Wt[i] * 1000))
    return Q

# ---- 2. the lower face taken back ----
def mappa_fronte(P, T, h=0.0005):
    keep = P[T][:, :, 1].min(1) > 1.48
    o = np.array([-0.10, 1.48]); W, H = int(0.20 / h), int(0.17 / h)
    return luce._rasterizza(P[:, :2], T[keep], P[:, 2], W, H, o, h), o, h

def fronte_z(f, o, h, x, y):
    i = np.clip(np.round((y - o[1]) / h - 0.5).astype(int), 0, f.shape[0] - 1)
    j = np.clip(np.round((x - o[0]) / h - 0.5).astype(int), 0, f.shape[1] - 1)
    return f[i, j]

def spingi(P, T, par, verbose=True):
    # a. lips and chin to his profile: the midline now, his line, the difference spread out sideways
    f, o, h = mappa_fronte(P, T)
    yy = np.arange(1.536, 1.590, 0.0005)
    ora = np.nanmax(np.stack([fronte_z(f, o, h, np.full_like(yy, dx), yy) for dx in (-0.0005, 0.0, 0.0005)]), 0)
    pr = par['profilo']; py, pz = np.array(pr['y']), np.array(pr['z']); s = np.argsort(py); py, pz = py[s], pz[s]
    suo = np.interp(yy, py, pz)
    d = np.clip(ora - suo, -0.001, 0.012)
    # under the V's level the cut takes the chin away: the push there is held at the V's own, or the smoothing carried
    # his line's underside (8 mm back) up into the chin's front, 1.5 mm behind his line over its last 4 mm. And over
    # the rounded corner itself (the V's level to 2 mm over it) the push changes fast: there it is not smoothed at all
    y0 = float(M.y_v(0.0))
    d = np.where(yy < y0, np.interp(y0, yy, d), d)
    w = ss(y0 + 0.002, y0 + 0.004, yy)
    d = (d * (1 - w) + ndi.gaussian_filter1d(d, 2, mode='nearest') * w) * (1 - ss(1.572, 1.578, yy))
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    dz_a = np.interp(y, yy, d, left=d[0], right=0.0) * np.exp(-(x / 0.018) ** 2) * ss(0.085, 0.105, z)
    if verbose:
        for yv in (1.542, 1.546, 1.550, 1.555, 1.560, 1.565, 1.570, 1.575, 1.580):
            i = int(round((yv - yy[0]) / 0.0005))
            print('  midline y %.3f: now z %.4f, his %.4f, back by %.1f mm' % (yv, ora[i], suo[i], 1000 * d[i]))
    P1 = P.copy(); P1[:, 2] -= dz_a
    # b. the chin's and jaw's sides back to the edge (as mascella.ritira, with the new edge)
    f, o, h = mappa_fronte(P1, T)
    xs = np.linspace(0, M.XV[-1], 100)
    fa = np.maximum(fronte_z(f, o, h, xs, M.y_v(xs) + 0.0015), fronte_z(f, o, h, -xs, M.y_v(xs) + 0.0015))
    fa = np.where(np.isfinite(fa), fa, M.z_e(xs))
    de = ndi.gaussian_filter1d(np.maximum(fa - M.z_e(xs), 0), 2, mode='nearest')
    if verbose:
        for xm in (0, 5, 10, 15, 20, 25, 30, 35, 40, 44):
            i = int(round(xm / 1000 / (xs[1] - xs[0]))); i = min(i, len(xs) - 1)
            print('  edge x %2d mm: y %.4f, face z %.4f, wanted %.4f, back by %.1f mm' % (xm, M.y_v(xs[i]), fa[i], M.z_e(xs[i]), 1000 * de[i]))
    x, y, z = P1[:, 0], P1[:, 1], P1[:, 2]; ax = np.abs(x)
    d_e = np.interp(ax, xs, de, right=de[-1]) * (1 - ss(M.XV[-1], M.XV[-1] + 0.006, ax))
    yv = M.y_v(np.minimum(ax, M.XV[-1]))
    ytop = yv + 0.016 + 0.10 * np.minimum(ax, 0.045)
    w_y = 1 - ss(yv, ytop, y)
    w_z = ss(0.028, 0.046, z)
    w_s = ss(1.50, 1.52, y)
    P2 = P1.copy(); P2[:, 2] -= d_e * w_y * w_z * w_s
    return P2

# ---- 2c. the neck's back brought forward ----
ZP, SP = 0.060, 0.006          # the depth each height is pressed toward, and how softly the press starts
NUCA = None                     # (heights, press) of the last run, for the neck's target
def nuca(P, T, par, verbose=True):
    """each height's points behind ZP pressed toward it, so that the neck's back at the middle lands on his line;
    in front of ZP (throat, jaw) nothing moves, and the press starts softly (no crease where it begins). With the
    press p(d) = d - SP tanh(d / SP) of the distance d behind ZP: z' = z + c p(d), c < 1 (never folds)."""
    global NUCA
    tab = par['nuca']; ty, tz = np.array(tab['y']), np.array(tab['z']); o = np.argsort(ty); ty, tz = ty[o], tz[o]
    ys = np.arange(ty[0], ty[-1] + 1e-9, 0.002)
    zb = np.full(len(ys), np.nan)
    for i, y in enumerate(ys):
        sz = sezione(P, T, y); m = sz[np.abs(sz[:, 0]) < 0.004] if len(sz) else sz
        if len(m): zb[i] = m[:, 2].min()
    ok = np.isfinite(zb); zb = np.interp(ys, ys[ok], zb[ok])
    zn = np.maximum(np.interp(ys, ty, tz), zb)                     # never pushed back
    d0 = ZP - zb; g0 = d0 - SP * np.tanh(d0 / SP)
    c = np.clip((zn - zb) / np.maximum(g0, 1e-6), 0, 0.95)
    c = ndi.gaussian_filter1d(c, 1.5, mode='nearest')
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    cv = np.interp(y, ys, c, left=0.0, right=0.0)
    d = np.maximum(ZP - z, 0)
    Q = P.copy(); Q[:, 2] += cv * (d - SP * np.tanh(d / SP))
    NUCA = (ys, c, zb + c * g0)
    if verbose:
        for i in range(0, len(ys), 4):
            print('  y %.3f: back %.4f -> %.4f (his %.4f)' % (ys[i], zb[i], zb[i] + c[i] * g0[i], np.interp(ys[i], ty, tz)))
    return Q

def collo_nuovo(par):
    """the neck's target (mascella's egg and throat) as the pressed neck: the egg's widest depth goes where the press
    took it, its back stays just inside the new back, its half-width just inside the wanted one"""
    ys, c, zb = NUCA
    p30 = (ZP - M.COLLO_ZC) - SP * np.tanh((ZP - M.COLLO_ZC) / SP)
    ZC = M.COLLO_ZC + c * p30
    B = np.maximum(ZC - zb - 0.0015, 0.006)
    cy, cw = np.array(par['collo']['y']), np.array(par['collo']['w'])
    a_vecchio = M.a_collo
    def a(y): return np.minimum(np.interp(y, cy, cw), a_vecchio(y)) - 0.0005
    fronte = M.COLLO_ZC + M.COLLO_BF
    def collo(G):
        x, y, z = G[:, 0], G[:, 1], G[:, 2]
        zc = np.interp(y, ys, ZC); b = np.interp(y, ys, B)
        e = M.sdf_ellisse(x, z - zc, a(y), np.where(z >= zc, fronte - zc, b))
        n = np.sqrt(1 + M.GOLA_K ** 2); zg = M.z_gola(y)
        w = M.smax((z - zg + M.GOLA_K * x) / n, (z - zg - M.GOLA_K * x) / n, M.R_GOLA)
        return M.smax(M.smax(e, w, 0.006), y - M.TAPPO, 0.010)
    M.collo = collo

# ---- 3. the new edge and throat in mascella's cut ----
def imposta(par):
    b = par['bordo']; XV, YV, ZE = (np.array(b[k], float) for k in ('x', 'y', 'z'))
    M.XV, M.YV, M.ZE = XV, YV, ZE
    _yv = PchipInterpolator(XV, YV, extrapolate=True); _ze = PchipInterpolator(XV, ZE, extrapolate=True)
    xl = XV[-1]
    M.y_v = lambda ax: _yv(np.clip(ax, 0, xl)) + np.maximum(ax - xl, 0) * 3.0
    M.z_e = lambda ax: _ze(np.clip(ax, 0, xl))
    g = par['gola']; gy, gz = np.array(g['y']), np.array(g['z']); s = np.argsort(gy); gy, gz = gy[s], gz[s]
    gz = ndi.gaussian_filter1d(gz, 3, mode='nearest'); pend = np.polyfit(gy[:20], gz[:20], 1)[0]
    # the throat's ridge is rounded (the smax with R_GOLA in collo_nuovo), and the rounding takes its middle back from
    # the wedge's point by n R_GOLA / 4 (n = the planes' normal length): the traced line is where the middle must be,
    # so the wedge's point goes that much in front of it
    avanti = np.sqrt(1 + M.GOLA_K ** 2) * M.R_GOLA / 4
    def z_gola(y):
        return np.where(y < gy[0], gz[0] + (y - gy[0]) * pend, np.interp(y, gy, gz)) + avanti
    M.z_gola = z_gola
    M.z_lim = lambda ax: 0.030 + 0.6 * np.maximum(ax - 0.036, 0)
    LARGO = xl + 0.006
    def sotto(G):
        x, y, z = G[:, 0], G[:, 1], G[:, 2]; ax = np.abs(x)
        a = M.y_v(ax) - y; bb = z - M.z_lim(ax); c = LARGO - ax; d = y - 1.470
        return M.smin(M.smin(a, bb, 0.003), np.minimum(c, d), 0.004)
    M.sotto = sotto
    M.TAPPO = 1.580
    M.R_TAGLIO = 0.0020

def adagia(P, T, P0, parte, F, ax, verbose=True):
    """mascella.adagia without its guess at the ears (this head has none yet)"""
    old = spiega.orecchio
    spiega.orecchio = lambda Q: np.zeros(len(Q))
    try: return M.adagia(P, T, P0, parte, F, ax, verbose=verbose)
    finally: spiega.orecchio = old

# ---- 4. the jaw's back end ----
def fine(P, T, parte, verbose=True):
    xl = M.XV[-1]
    MF.X_FADE = (xl - 0.004, xl + 0.002)
    MF.Y_LO, MF.Y_HI = (1.556, 1.564), (1.598, 1.608)
    MF.Z_LO, MF.Z_HI = (0.012, 0.020), (0.064, 0.074)
    return MF.mascella_fine(P, T, parte, verbose=verbose)

# ---- the target, on a skin made finer at the chin's bottom ----
def affina(P, T, N=4, verbose=True):
    """the chin's bottom (from 3 mm under the V's level to 14 mm over it, 12 mm to either side of the middle, its
    front) cut into N x N, the new points on the old triangles (the shape does not change)"""
    import piega
    y0 = float(M.y_v(0.0)); c = P[T].mean(1)
    rossi = (np.abs(c[:, 0]) < 0.012) & (c[:, 1] > y0 - 0.003) & (c[:, 1] < y0 + 0.014) & (c[:, 2] > float(M.z_e(0.0)) - 0.026)
    P2, T2, _, nuovi, nr, nv, _ = piega.raffina(P, T, {}, rossi, N, lambda Q: Q)
    if verbose: print('  target: %d triangles of the chin cut into %d each, %d beside them into fans' % (nr, N * N, nv))
    return P2, T2

def bersaglio(P1, T, par, verbose=True):
    """the jaw's target (mascella's: the cut under the new V joined to the neck) on the skin as steps 2 and 2c leave
    it, worked out on a copy made finer at the chin's bottom: there the push to his profile changes by 2 mm over 2 mm
    of height, and the skin's own triangles (about 5 mm) mixed the pushes of rows that far apart, so the chin's front
    came out up to 1.5 mm behind his line over its last 4 mm. Only the target: the skin laid on it keeps its own
    triangles (finer ones there folded when laid, and moved the jaw's edge about)"""
    Pr, Tr = affina(P1, T, verbose=verbose)
    Q = spingi(Pr, Tr, par, verbose=False); Q = nuca(Q, Tr, par, verbose=False); collo_nuovo(par)
    return M.bersaglio(Q, Tr)

if __name__ == '__main__':
    a = sys.argv[1:]
    par = json.load(open(a[0])); src = a[1] if len(a) > 1 else 'pelle_f4.npz'; dst = a[2] if len(a) > 2 else 'pelle_h4.npz'
    t0 = time.time()
    d = np.load(os.path.join(HERE, src)); P, T, parte, P0 = d['P'], d['T'], d['parte'], d['P0']
    imposta(par)
    print('1. sides drawn in'); P1 = stringi(P, T, par)
    P0 = P0 + (P1 - P)           # the front texture stays where it is on screen (P0 lays it), the skin moves under it
    print('2. lower face taken back'); P2 = spingi(P1, T, par)
    print('2c. the neck\'s back brought forward'); P2 = nuca(P2, T, par); collo_nuovo(par)
    print('3. cut under the new V, joined to the neck')
    F, phi, ax = bersaglio(P1, T, par)
    P3, m = adagia(P2, T, P0, parte, F, ax)
    print('4. the jaw\'s back end'); P4, w = fine(P3, T, parte)
    np.savez(os.path.join(HERE, dst), P=P4, T=T, parte=parte, P0=P0)
    np.savez(os.path.join(HERE, dst.replace('.npz', '_passi.npz')), P1=P1, P2=P2, P3=P3)
    print('saved %s in %.0f s' % (dst, time.time() - t0))
