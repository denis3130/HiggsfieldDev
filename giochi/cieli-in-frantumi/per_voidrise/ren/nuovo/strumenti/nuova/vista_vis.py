# vista_vis.py: for every point of the skin, whether it is the first surface seen along the directions the face
# textures are projected from (viste_tex.py: 3/4 at +35 and -35 degrees, the side at +90 and -90). A texture
# projected along a direction paints every surface its rays cross; the page shows it only where this says the point
# is the one in front (otherwise the nose's side would carry a piece of the far eye, and so on). Orthographic z-buffer
# at 0.1 mm, each triangle filled with barycentric samples dense enough to leave no holes.
# Writes 'vis' into the model (4 bytes per point: +35, -35, +90, -90; 255 = in front).
# (sixth round: the pixel was 0.25 mm. Skin seen at a slant lies, inside its own pixel, up to the pixel's width times
# the slope in front of the point itself, so the steep skin in front of the eye, seen from the side, came out 85 to 95 %
# in front: the side drawing lay on it a little transparent, and turning toward the side its black marks there showed as
# a dark brown band across the front of the eye, between 68 and 80 degrees. At 0.1 mm the skin's own triangles stay
# within TOL0 down to the slant where the page's facing test takes over. A tolerance that grows with the slope was tried
# and dropped: it also let through points really hidden behind the nose. TOL0 then went from 0.6 to 0.8 mm: a fold of
# the skin under the brow, 0.7 mm deep, still hid one point 8 % from the side, and the triangles around it let 5 % of
# the skin through the drawing's black as a light streak across the corner of the eye. A drawing has no fold that
# shallow; points really hidden lie much deeper, and none of them gained more than 37 of 255.)
# Usage: python3 vista_vis.py ../anteprima/_calva_d.json [more models with the same geometry]
import sys, json, base64, numpy as np
ANGOLI = (35.0, -35.0, 90.0, -90.0)
RIS = 0.0001                       # z-buffer pixel (m)
TOL0, TOL1 = 0.0008, 0.0020        # depth behind the front surface: up to TOL0 in front, past TOL1 hidden
def carica(f):
    M = json.load(open(f)); A = M['pelle']
    dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    return M, P, I
def zbuffer(X, Y, D, I):
    x0, y0 = X.min() - 4 * RIS, Y.min() - 4 * RIS
    W = int((X.max() - x0) / RIS) + 8; H = int((Y.max() - y0) / RIS) + 8
    zb = np.full(H * W, -np.inf)
    A, B, C = I[:, 0], I[:, 1], I[:, 2]
    lung = np.max([np.hypot(X[A] - X[B], Y[A] - Y[B]), np.hypot(X[B] - X[C], Y[B] - Y[C]),
                   np.hypot(X[C] - X[A], Y[C] - Y[A])], axis=0)
    n = np.maximum(1, np.ceil(lung / (0.5 * RIS))).astype(int)
    for k in np.unique(n):
        t = np.nonzero(n == k)[0]
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij'); m = i + j <= k
        a = (i[m] / k)[None]; b = (j[m] / k)[None]; c = 1 - a - b
        px = a * X[A[t], None] + b * X[B[t], None] + c * X[C[t], None]
        py = a * Y[A[t], None] + b * Y[B[t], None] + c * Y[C[t], None]
        pd = a * D[A[t], None] + b * D[B[t], None] + c * D[C[t], None]
        ci = ((px - x0) / RIS).astype(int).ravel(); ri = ((py - y0) / RIS).astype(int).ravel()
        np.maximum.at(zb, ri * W + ci, pd.ravel())
    return zb.reshape(H, W), x0, y0
def visibile(P, I, th):
    t = np.radians(th)
    X = P[:, 0] * np.cos(t) - P[:, 2] * np.sin(t); Y = P[:, 1]; D = P[:, 0] * np.sin(t) + P[:, 2] * np.cos(t)
    zb, x0, y0 = zbuffer(X, Y, D, I)
    ci = ((X - x0) / RIS).astype(int); ri = ((Y - y0) / RIS).astype(int)
    # (its own pixel only: on a slope its own triangles are up to slope x the pixel's diagonal in front of it, which TOL0
    # covers up to about 80 degrees; steeper skin is grazing and the page's facing test leaves it out anyway)
    dietro = zb[ri, ci] - D
    v = 1 - np.clip((dietro - TOL0) / (TOL1 - TOL0), 0, 1)
    return v
if __name__ == '__main__':
    M, P, I = carica(sys.argv[1])
    V = np.stack([visibile(P, I, th) for th in ANGOLI], 1)
    for th, c in zip(ANGOLI, V.T):
        print('%+4.0f: in front %d of %d points' % (th, (c > 0.5).sum(), len(c)))
    b = (V * 255 + 0.5).astype(np.uint8).ravel()
    for f in sys.argv[1:]:
        M2, P2, _ = carica(f)
        assert np.allclose(P2, P), f + ': not the same geometry'
        M2['pelle']['vis'] = base64.b64encode(b.tobytes()).decode()
        json.dump(M2, open(f, 'w'), separators=(',', ':')); print(f, ': vis')
