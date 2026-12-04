# where the outline (inverted hull) shows inside the skin, seen from an angle: hull triangles that face away from the
# camera and still stand in front of the skin after the push. Prints their original positions (clusters)
import sys, json, base64, numpy as np
from vista_vis import zbuffer
def carica(f):
    A = json.load(open(f))['pelle']; dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    N = dec('n', np.int16).reshape(-1, 3) / 32767.0
    return P, I, N
P, I, N = carica(sys.argv[1]); th = float(sys.argv[2]); spingi = float(sys.argv[3]) if len(sys.argv) > 3 else 0.003
S = 0.0016; RIS = 0.00025
t = np.radians(th)
def proj(Q): return Q[:, 0] * np.cos(t) - Q[:, 2] * np.sin(t), Q[:, 1], Q[:, 0] * np.sin(t) + Q[:, 2] * np.cos(t)
X, Y, D = proj(P)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
BOX = [float(v) for v in sys.argv[4].split(',')] if len(sys.argv) > 4 else None   # extra,x0,x1,y0,y1,y2,y3,z0,z1
if BOX:
    e, xa, xb, ya, yb, yc, yd, za, zb_ = BOX; aP = np.abs(P)
    nas = (1 - ss(xa, xb, aP[:, 0])) * ss(ya, yb, P[:, 1]) * (1 - ss(yc, yd, P[:, 1])) * ss(za, zb_, P[:, 2])
else: e, nas = 0.0, 0.0
H = P + N * S; Xh, Yh, Dh = proj(H); Dh = Dh - spingi - e * nas
# back-facing hull triangles (screen winding clockwise: the skin's front faces are counter-clockwise)
a, b, c = I[:, 0], I[:, 1], I[:, 2]
area = (Xh[b] - Xh[a]) * (Yh[c] - Yh[a]) - (Xh[c] - Xh[a]) * (Yh[b] - Yh[a])
back = area < 0
# skin depth buffer on a common grid
x0 = min(X.min(), Xh.min()) - 4 * RIS; y0 = min(Y.min(), Yh.min()) - 4 * RIS
def zb(Xa, Ya, Da, II):
    XX = np.concatenate([Xa, [x0, x0 + 0.5]]); YY = np.concatenate([Ya, [y0, y0 + 0.5]]); DD = np.concatenate([Da, [-9, -9]])
    z, _, _ = zbuffer(XX, YY, DD, II); return z
zs = zb(X, Y, D, I); zh = zb(Xh, Yh, Dh, I[back])
h = min(zs.shape[0], zh.shape[0]); w = min(zs.shape[1], zh.shape[1])
vis = (zh[:h, :w] > zs[:h, :w] + 1e-5) & np.isfinite(zh[:h, :w]) & (zs[:h, :w] > -1)   # hull in front of skin (not silhouette)
ri, ci = np.nonzero(vis)
sx = x0 + ci * RIS; sy = y0 + ri * RIS
print('hull pixels in front of the skin: %d' % len(ri))
# which skin points are there (nearest projected skin vertex) -> 3D clusters
from scipy.spatial import cKDTree
kd = cKDTree(np.stack([X, Y], 1))
d, j = kd.query(np.stack([sx, sy], 1))
pts = P[j]
from scipy.cluster.hierarchy import fcluster, linkage
if len(pts) > 1:
    Z = linkage(pts[:5000], 'single'); lab = fcluster(Z, 0.003, 'distance')
    for k in np.unique(lab):
        q = pts[:5000][lab == k]
        if len(q) < 3: continue
        print('  %4d px around x=%+.4f y=%.4f z=%.4f  (span y %.4f-%.4f)' % (len(q), *q.mean(0), q[:, 1].min(), q[:, 1].max()))
