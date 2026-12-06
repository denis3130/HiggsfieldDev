# The nose line of the front drawing as a 3D curve on the nose, for the page to draw while the head turns.
# From about 22 degrees the bridge of the nose turns edge-on: the line, painted on the skin from the front drawing, is
# squeezed to a thread there (at the page's normal size a line one pixel wide, which breaks into dots) before the
# nose's own outline is born. The page then draws it from this curve instead, as a line of fixed width on the screen,
# and lets the outline take its place.
#
#   python3 linea_naso.py <model.json in> <model.json out> [naso_df.png] [viso_morf.json] [maps for the end.json] [W0,W1]
#
# viso_morf.json must be the maps the page uses: where his painted line hands over to the curve (21.5 to 22.65
# degrees) the two must lie on each other (computed with older maps, close up the edge of his line stood beside the
# curve as a faint second line). Maps for the end of the turn are for a hook his 3/4 drawing has and the page's maps
# do not: the sixth round's maps, made from pairs carried onto the head and the drawings as they are now, take the
# hook under the tip flat toward the nostril as the turn goes on, while in his 3/4 drawing it goes down, as does the
# nose's outline that takes it over from about 28 degrees, and the line jumped from one to the other there. Given
# such maps (the fifth round's), the curve hands over to them between the slides W0 and W1 (0.76 to 0.92: from 23 to
# 27 degrees, once his painted line has gone and before the outline is born), by where each point lies in the drawing
# before it is found on the skin.
#
# The line's middle and width come from the distance field of the nose line (naso_df.png, the same texture the page
# uses: texture columns C0..C0+CW, rows R0..R0+RH of the front drawing, distances in the line's half-widths, 0 to 8).
# Turning, the page slides the front drawing over the face (the morph field 'f' of viso_morf.json, by tA): the curve
# is computed where the line shows at the slides TT (tA from 0 to 1 in twentieths: close up the camera sees the nose
# from further round than the head is turned, so the curve is drawn while the drawing has slid only a little), on each
# side of the face (the field is mirrored for the head turned to its right). Each point is then found on the skin: the
# point whose p0 (where the drawing is laid) matches, front-most, at its true position p. Written into the model as
# pelle.ln: float32, for side + then side -, for each slide of TT (pelle.ln_t), N points of (x, y, z, half-width in
# metres); and which stretch of the curve is the bridge (ln_b) and which the hook under the tip (ln_c), in points.
import sys, json, base64, numpy as np
from PIL import Image

C0, CW, R0, RH = 472.0, 80.0, 392.0, 212.0       # where naso_df.png lies on the 1024 x 931 front drawing
TW, TH = 1024.0, 931.0
X0, XS, Y0, YS = -0.066, 0.132, 1.535, 0.12      # the front drawing on the face: x = X0 + u * XS, y = Y0 + v * YS
TT = [round(0.05 * k, 2) for k in range(21)]     # the slides the curve is computed at (tA: 0 front, 1 from 32 degrees)
B_, C_ = [9, 12], [18.5, 20]                      # the bridge bends into the tip at points 9-12; the hook ends at 18.5-20
W_ = (0.76, 0.92)                                 # the slides over which the curve hands over to the maps for the turn's end
N = 24

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0); return t * t * (3 - 2 * t)

def linea(df):
    """the line's middle (texture column, row) and half-width (texels), row by row, then resampled to N points"""
    H, W = df.shape
    rows = R0 + (np.arange(H) + 0.5) / H * RH; cols = C0 + (np.arange(W) + 0.5) / W * CW
    pts = []
    for j in range(H):
        d = df[j]
        if d.min() > 0.6: continue
        # the middle: the lowest point of the field, refined by a parabola through its neighbours
        k = int(np.argmin(d)); c = cols[k]
        if 0 < k < W - 1:
            a, b, e = d[k - 1], d[k], d[k + 1]; den = a - 2 * b + e
            if den > 1e-6: c += 0.5 * (a - e) / den * (CW / W)
        # half-width: where the field crosses 1 on each side (linear), in texels
        def bordo(passo):
            i = k
            while 0 <= i + passo < W and d[i + passo] < 1.0: i += passo
            if not (0 <= i + passo < W): return cols[i]
            f = (1.0 - d[i]) / max(d[i + passo] - d[i], 1e-6)
            return cols[i] + passo * f * (CW / W)
        hw = 0.5 * (bordo(1) - bordo(-1))
        pts.append((c, rows[j], hw))
    pts = np.array(pts)
    # resample by length along the line
    s = np.r_[0, np.cumsum(np.hypot(np.diff(pts[:, 0]), np.diff(pts[:, 1])))]
    t = np.linspace(0, s[-1], N)
    out = np.stack([np.interp(t, s, pts[:, k]) for k in range(3)], 1)
    # smooth the middle a little (the field is coarse: 1.25 texels a step across)
    for _ in range(2):
        out[1:-1, 0] = 0.25 * out[:-2, 0] + 0.5 * out[1:-1, 0] + 0.25 * out[2:, 0]
    return out

def morfo_campo(Mj, chiave):
    n = Mj['n']; r = Mj['r']
    F = np.frombuffer(base64.b64decode(Mj[chiave]), np.uint8).reshape(n, n, 4).astype(float) / 255.0
    def g(u, v, t):
        x = u * n - 0.5; y = v * n - 0.5
        x0, y0 = int(np.floor(x)), int(np.floor(y)); fx, fy = x - x0, y - y0
        def q(i, j): return F[min(max(j, 0), n - 1), min(max(i, 0), n - 1)]
        m = q(x0, y0) * (1 - fx) * (1 - fy) + q(x0 + 1, y0) * fx * (1 - fy) + q(x0, y0 + 1) * (1 - fx) * fy + q(x0 + 1, y0 + 1) * fx * fy
        d1 = (m[:2] - 0.5) * 2 * r; dh = (m[2:] - 0.5) * 2 * r
        return (4 * dh - d1) * t + (2 * d1 - 4 * dh) * t * t
    return g

def dove(g, u, v, t, lato):
    """the skin's (u, v) that shows the drawing's (u, v) at slide t: s + g(s) = target, by fixed point"""
    s = np.array([u, v])
    for _ in range(40):
        if lato > 0: d = g(s[0], s[1], t)
        else: d = g(1.0 - s[0], s[1], t); d = np.array([-d[0], d[1]])
        s = np.array([u, v]) - d
    return s

def main():
    inp, out = sys.argv[1], sys.argv[2]
    fdf = sys.argv[3] if len(sys.argv) > 3 else 'naso_df.png'
    fmo = sys.argv[4] if len(sys.argv) > 4 else 'viso_morf.json'
    fmo2 = sys.argv[5] if len(sys.argv) > 5 else None
    W0, W1 = (float(x) for x in sys.argv[6].split(',')) if len(sys.argv) > 6 else W_
    M = json.load(open(inp)); P = M['pelle']
    p = np.frombuffer(base64.b64decode(P['p']), np.float32).reshape(-1, 3).astype(float)
    p0 = np.frombuffer(base64.b64decode(P['p0']), np.float32).reshape(-1, 3).astype(float)
    T = np.frombuffer(base64.b64decode(P['i']), np.uint32 if P.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    df = np.asarray(Image.open(fdf).convert('L')).astype(float) / 255.0 * 8.0
    L = linea(df)
    g = morfo_campo(json.load(open(fmo)), 'f')
    g2 = morfo_campo(json.load(open(fmo2)), 'f') if fmo2 else None
    # the skin's triangles in front, by their p0 (where the drawing is laid)
    A, B, C = p0[T[:, 0]], p0[T[:, 1]], p0[T[:, 2]]
    fronte = (np.cross(B - A, C - A)[:, 2] > 0) & (np.minimum(np.minimum(A[:, 2], B[:, 2]), C[:, 2]) > 0.05)
    Tf = T[fronte]
    def sulla_pelle(x, y):
        a, b, c = p0[Tf[:, 0]], p0[Tf[:, 1]], p0[Tf[:, 2]]
        v0, v1 = b[:, :2] - a[:, :2], c[:, :2] - a[:, :2]; v2 = np.array([x, y]) - a[:, :2]
        den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
        ok = np.abs(den) > 1e-14
        l1 = np.where(ok, (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / np.where(ok, den, 1), -1)
        l2 = np.where(ok, (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / np.where(ok, den, 1), -1)
        l0 = 1 - l1 - l2
        dentro = ok & (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not dentro.any(): return None
        idx = np.where(dentro)[0]
        z = l0[idx] * a[idx, 2] + l1[idx] * b[idx, 2] + l2[idx] * c[idx, 2]
        k = idx[np.argmax(z)]
        tri = Tf[k]
        return l0[k] * p[tri[0]] + l1[k] * p[tri[1]] + l2[k] * p[tri[2]]
    tutto = []
    for lato in (1, -1):
        for t in TT:
            w = float(ss(W0, W1, t)) if g2 else 0.0
            for c, r, hw in L:
                u, v = c / TW, 1.0 - r / TH
                s = dove(g, u, v, t, lato)
                if w > 0: s = (1 - w) * s + w * dove(g2, u, v, t, lato)
                q = sulla_pelle(X0 + s[0] * XS, Y0 + s[1] * YS)
                if q is None: raise SystemExit('a point of the line is off the skin: u %.4f v %.4f' % (s[0], s[1]))
                tutto.append([q[0], q[1], q[2], hw * XS / TW])
    tutto = np.array(tutto, np.float32)
    P['ln'] = base64.b64encode(tutto.tobytes()).decode(); P['ln_n'] = N; P['ln_t'] = TT; P['ln_b'] = B_; P['ln_c'] = C_
    json.dump(M, open(out, 'w'), separators=(',', ':'))
    a = tutto.reshape(2, len(TT), N, 4)
    print('nose line: %d points at %d slides; half-width %.2f to %.2f mm; side + at tA 1 from (%.4f, %.4f, %.4f) to (%.4f, %.4f, %.4f)'
          % (N, len(TT), a[..., 3].min() * 1000, a[..., 3].max() * 1000, *a[0, -1, 0, :3], *a[0, -1, -1, :3]))
    print(out)

if __name__ == '__main__':
    main()
