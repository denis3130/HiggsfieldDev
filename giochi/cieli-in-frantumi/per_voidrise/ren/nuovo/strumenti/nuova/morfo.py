# morfo.py: the maps that let the page slide his drawn features from one view to the next while the head turns
# (front -> 3/4 -> side), so the drawings cross-fade only once their eyes, brows and mouths lie on top of each other.
#
# Input: two lists of corresponding points picked on renders of the same view with one texture only (front-only and
# 3/4-only at 17 degrees, 3/4-only and side-only at 60 degrees; files given on the command line). Through each list
# a thin-plate spline gives, at every point of the screen, where the same thing is in the other drawing ("back": at a
# point shaped like the second drawing, where it is in the first; "fwd": the other way round), zero at the anchors.
#
# The page needs those shifts in each texture's own coordinates. For every texel of a map: the skin point the
# texture lays there (rasterized views of the skin: G-buffers), where that point is seen in the in-between view, the
# shift there, the skin point seen at the shifted place, and that point's coordinates in the same texture:
#   front (uv from the original position p0):   G_F  = uv(p0 at s17(P) + back17)      - uv      (front -> 3/4 shape)
#   3/4   (uv from the 35-degree projection):   G_34 = uv(P  at s17(P) + fwd17)       - uv      (3/4 -> front shape)
#                                               G_34P= uv(P  at s60(P) + back60)      - uv      (3/4 -> side shape)
#   side  (uv from the 90-degree projection):   G_P  = uv(P  at s60(P) + fwd60)       - uv      (side -> 3/4 shape)
# Each map also comes as it is halfway (the same, from the shape halfway between the two drawings: each pair's middle),
# because a fraction of the full shift is not the in-between shape when the shifts change fast from place to place (the
# halfway drawings would not lie on each other). The page bends the shift with the slide t through the three:
#   D(t) = (4 Dh - D1) t + (2 D1 - 4 Dh) t^2   (0 at t = 0, Dh at 1/2, D1 at 1)
# front with t = tA, 3/4 with 1 - tA (toward the front) and tB (toward the side), side with 1 - tB.
# Output: one JSON with four 128 x 128 RGBA byte maps (base64), each (full, halfway): 'f' front, 't' 3/4 toward the
# front, 'tp' 3/4 toward the side, 'p' side; range +-R (in the JSON too).
# Usage: python3 morfo.py <model.json> <pairs 17.json> <pairs 60.json> <out.json>
import sys, json, base64, numpy as np
from scipy.interpolate import RBFInterpolator
N = 128; R = 0.15
# the frames the picks were made on (orthographic renders of _calva.html: screen X = x cos th - (z - 0.03) sin th)
QUADRI = {17: dict(th=17.0, x0=-0.095, y1=1.665, px=0.000125), 60: dict(th=60.0, x0=-0.125, y1=1.665, px=0.000125)}
RIS = 0.0002                                                     # G-buffer pixel (m)
def carica(f):
    A = json.load(open(f))['pelle']; dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    P0 = dec('p0', np.float32).reshape(-1, 3).astype(float)
    return P, I, P0
class GBuffer:
    """the front-most surface of the skin seen along a direction: per pixel, the attributes of that surface point"""
    def __init__(self, X, Y, D, I, attr):
        self.ris = RIS                                           # (its own pixel size: RIS may be changed for another one)
        self.x0, self.y0 = X.min() - 4 * RIS, Y.min() - 4 * RIS
        W = int((X.max() - self.x0) / RIS) + 8; H = int((Y.max() - self.y0) / RIS) + 8
        self.W, self.H = W, H
        zb = np.full(H * W, -np.inf); out = np.full((H * W, attr.shape[1]), np.nan)
        A, B, C = I[:, 0], I[:, 1], I[:, 2]
        lung = np.max([np.hypot(X[A] - X[B], Y[A] - Y[B]), np.hypot(X[B] - X[C], Y[B] - Y[C]), np.hypot(X[C] - X[A], Y[C] - Y[A])], 0)
        n = np.maximum(1, np.ceil(lung / (0.5 * RIS))).astype(int)
        passi = []
        for k in np.unique(n):
            t = np.nonzero(n == k)[0]
            i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij'); m = i + j <= k
            a = (i[m] / k)[None]; b = (j[m] / k)[None]; c = 1 - a - b
            px = a * X[A[t], None] + b * X[B[t], None] + c * X[C[t], None]
            py = a * Y[A[t], None] + b * Y[B[t], None] + c * Y[C[t], None]
            pd = a * D[A[t], None] + b * D[B[t], None] + c * D[C[t], None]
            pix = (((py - self.y0) / RIS).astype(int) * W + ((px - self.x0) / RIS).astype(int)).ravel()
            np.maximum.at(zb, pix, pd.ravel())
            passi.append((t, a, b, c, pix, pd.ravel()))
        for t, a, b, c, pix, pd in passi:                         # second pass: the attributes of the front-most sample
            ok = pd >= zb[pix] - 1e-9
            av = (a[..., None] * attr[A[t]][:, None] + b[..., None] * attr[B[t]][:, None] + c[..., None] * attr[C[t]][:, None]).reshape(-1, attr.shape[1])
            out[pix[ok]] = av[ok]
        # fill the holes of one pixel (samples land on a grid finer than the pixel, but to be safe)
        self.zb = zb.reshape(H, W); self.at = out.reshape(H, W, -1)
    def __call__(self, X, Y):
        # (a sample is filed under floor(position / pixel), and looked up the same way: rounded, every look-up read the
        # pixel half a step up and to the right, and the maps came out a fifth of a millimetre off)
        c = np.floor((X - self.x0) / self.ris); r = np.floor((Y - self.y0) / self.ris)
        ok = np.isfinite(c) & np.isfinite(r)
        c = np.where(ok, c, -1).astype(int); r = np.where(ok, r, -1).astype(int)
        ok &= (c >= 0) & (c < self.W) & (r >= 0) & (r < self.H)
        res = np.full((len(X), self.at.shape[2]), np.nan)
        res[ok] = self.at[r[ok], c[ok]]
        return res
def proietta(P, th):
    """orthographic view from yaw th (degrees): screen X, Y and depth toward the viewer"""
    t = np.radians(th)
    return P[:, 0] * np.cos(t) - P[:, 2] * np.sin(t), P[:, 1], P[:, 0] * np.sin(t) + P[:, 2] * np.cos(t)
def campi(f):
    c = json.load(open(f))
    pa = np.array([p[0] for p in c['coppie']], float) + 0.5; pb = np.array([p[1] for p in c['coppie']], float) + 0.5
    anc = np.array(c['ancore'], float) + 0.5
    def tps(src, dst):
        Pp = np.vstack([src, anc]); V = np.vstack([dst - src, np.zeros_like(anc)])
        return RBFInterpolator(Pp, V, kernel='thin_plate_spline', smoothing=0.0)
    pm = (pa + pb) / 2                       # the in-between shape: each pair's middle
    # back (at B-shaped points: where in A), fwd (at A-shaped points: where in B), and the same from the in-between shape
    return tps(pb, pa), tps(pa, pb), tps(pm, pa), tps(pm, pb)
def a_schermo(X, Y, q):
    """screen metres (X without the frame's 0.03 offset) -> picture px of the frame q"""
    s = np.sin(np.radians(q['th']))
    return np.stack([(X + 0.03 * s - q['x0']) / q['px'], (q['y1'] - Y) / q['px']], 1)
def da_schermo(c, q):
    s = np.sin(np.radians(q['th']))
    return c[:, 0] * q['px'] + q['x0'] - 0.03 * s, q['y1'] - c[:, 1] * q['px']
def finestra(p, punti, r0=60.0, r1=160.0):
    """1 near the picked points, 0 far from them (px): the splines grow away from their points"""
    from scipy.spatial import cKDTree
    d, _ = cKDTree(punti).query(p)
    t = np.clip((d - r0) / (r1 - r0), 0, 1); return 1 - t * t * (3 - 2 * t)
def sposta(P_tex, q, campo, gb, uv_di, uv0, punti):
    """for texels whose skin points are P_tex: seen in frame q, shifted by the field, the skin point there, its uv.
    Returns the shifts and which of them are trustworthy: a shift whose target is off the skin, or whose skin point
    lies much farther in 3D than the screen shift asked for (it jumped across a silhouette onto the skull, or onto
    another part of the face), is left out and filled from its neighbours afterwards"""
    ok = np.isfinite(P_tex).all(1)
    G = np.zeros((len(P_tex), 2)); valido = np.zeros(len(P_tex), bool)
    if not ok.any(): return G, valido
    X, Y, _ = proietta(P_tex[ok], q['th'])
    s = a_schermo(X, Y, q)
    d = campo(s) * finestra(s, punti)[:, None]
    Xs, Ys = da_schermo(s + d, q)
    at = gb(Xs, Ys)
    g = uv_di(at) - uv0[ok]
    dm = np.hypot(d[:, 0], d[:, 1]) * q['px']                       # the shift asked for, in metres on screen
    d3 = np.linalg.norm(at[:, :3] - P_tex[ok], axis=1)              # how far the fetched skin point is in 3D
    buono = np.isfinite(g).all(1) & (d3 <= 2.5 * dm + 0.0015)
    g[~buono] = 0.0
    G[ok] = g; valido[ok] = buono
    return G, valido
def riempi(G, valido):
    """fill the left-out texels (and those off the skin) from the trustworthy ones nearby (normalized convolution with a
    growing radius), so the map has no tears; then a light blur against the G-buffer's pixel steps"""
    from scipy import ndimage as ndi
    g = G.reshape(N, N, 2); m = valido.reshape(N, N).astype(float)
    out = g * m[..., None]; fatto = m > 0
    for sg in (1.5, 3.0, 6.0, 12.0, 24.0, 48.0):
        den = ndi.gaussian_filter(m, sg)
        num = np.dstack([ndi.gaussian_filter(g[..., i] * m, sg) for i in range(2)])
        nuovo = (~fatto) & (den > 1e-4)
        out[nuovo] = num[nuovo] / den[nuovo][:, None]; fatto |= nuovo
    out = np.dstack([ndi.median_filter(out[..., i], 3) for i in range(2)])
    out = np.dstack([ndi.gaussian_filter(out[..., i], 0.8) for i in range(2)])
    return out.reshape(-1, 2)
def griglia():
    u = (np.arange(N) + 0.5) / N; U, V = np.meshgrid(u, u)        # row = v (texture rows from the bottom, as GL)
    return np.stack([U.ravel(), V.ravel()], 1)
def byte(G):
    return np.round((np.clip(G / R, -1, 1) * 0.5 + 0.5) * 255).astype(np.uint8)   # (R: set from the maps before writing)
if __name__ == '__main__':
    fm, f17, f60, out = sys.argv[1:5]
    P, I, P0 = carica(fm)
    back17, fwd17, mba17, mbb17 = campi(f17); back60, fwd60, mba60, mbb60 = campi(f60)
    c17 = json.load(open(f17)); c60 = json.load(open(f60))
    pts17 = np.array([p[k] for p in c17['coppie'] for k in (0, 1)], float); pts60 = np.array([p[k] for p in c60['coppie'] for k in (0, 1)], float)
    q17, q60 = QUADRI[17], QUADRI[60]
    att = np.hstack([P, P0])
    # the views: from the front by the ORIGINAL position (how faccia.png is laid), and at 17, 35, 60, 90 degrees
    gF = GBuffer(P0[:, 0], P0[:, 1], P0[:, 2], I, att)
    vista = {}
    for th in (17, 35, 60, 90):
        X, Y, D = proietta(P, th); vista[th] = GBuffer(X, Y, D, I, att)
    uv = griglia()
    # texture coordinates of each map, and the skin point each texel lays its colour on
    uvF = lambda a: np.stack([(a[:, 3] + 0.066) / 0.132, (a[:, 4] - 1.535) / 0.12], 1)
    def uv34(a):
        X, Y, _ = proietta(a[:, :3], 35); return np.stack([(X + 0.135) / 0.14, (Y - 1.535) / 0.14], 1)
    uvP = lambda a: np.stack([(0.165 - a[:, 2]) / 0.14, (a[:, 1] - 1.535) / 0.14], 1)
    PF = gF(uv[:, 0] * 0.132 - 0.066, uv[:, 1] * 0.12 + 1.535)[:, :3]
    P34 = vista[35](uv[:, 0] * 0.14 - 0.135, uv[:, 1] * 0.14 + 1.535)[:, :3]
    # (the side view looks from +x: its screen X is -z, its texture u runs along -z too)
    PP = vista[90](-(0.165 - uv[:, 0] * 0.14), uv[:, 1] * 0.14 + 1.535)[:, :3]
    campi_ = {}
    for k, args in (('G_F', (PF, q17, back17, vista[17], uvF)), ('G_34', (P34, q17, fwd17, vista[17], uv34)),
                    ('G_34P', (P34, q60, back60, vista[60], uv34)), ('G_P', (PP, q60, fwd60, vista[60], uvP)),
                    ('H_F', (PF, q17, mba17, vista[17], uvF)), ('H_34', (P34, q17, mbb17, vista[17], uv34)),
                    ('H_34P', (P34, q60, mba60, vista[60], uv34)), ('H_P', (PP, q60, mbb60, vista[60], uvP))):
        pts = pts17 if args[1] is q17 else pts60
        G, valido = sposta(*args, uv, pts)
        G = riempi(G, valido); campi_[k] = G
        m = np.abs(G).max(1)
        print('%-6s left out %d, max %.3f uv, moved > 0.002: %d, clipped: %d' % (k, (np.isfinite(args[0]).all(1) & ~valido).sum(), m.max(), (m > 0.002).sum(), (m > R).sum()))
    m = max(np.abs(G).max() for G in campi_.values())
    R = float(np.ceil(m * 1.05 / 0.01) * 0.01); print('range R = %.2f' % R)
    mappa = lambda a, b: base64.b64encode(np.hstack([byte(campi_[a]), byte(campi_[b])]).reshape(N, N, 4).tobytes()).decode()
    json.dump(dict(n=N, r=R, f=mappa('G_F', 'H_F'), t=mappa('G_34', 'H_34'), tp=mappa('G_34P', 'H_34P'), p=mappa('G_P', 'H_P')),
              open(out, 'w'))
    np.savez('_morfo_campi.npz', **campi_)
    print(out)
