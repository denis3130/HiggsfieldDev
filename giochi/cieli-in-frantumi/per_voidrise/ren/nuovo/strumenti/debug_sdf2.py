import numpy as np, time, adatta, vista, forma, rifai, scipy.ndimage as ndi
from scipy.spatial import cKDTree
P, F, fb, Wt, names, T, J, gp = adatta.adatta()
T3 = vista.tris(F[fb])
box = ((-0.11, 1.47, -0.07), (0.11, 1.76, 0.20)); h = 0.003
xs, ys, zs = rifai.griglia(box, h); banda = 0.03
lo = np.array([xs[0], ys[0], zs[0]]) - banda; hi = np.array([xs[-1], ys[-1], zs[-1]]) + banda
c = (P[T3].min(1) < hi).all(1) & (P[T3].max(1) > lo).all(1); pts = rifai.campiona(P, T3[c], h * 0.35)
print('tris', c.sum(), 'pts', len(pts))
tree = cKDTree(pts); G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
d, _ = tree.query(G, distance_upper_bound=banda, workers=-1); d[np.isinf(d)] = banda; d = d.reshape(len(xs), len(ys), len(zs))
guscio = d < h * 0.8; lab, n = ndi.label(~guscio)
print('labels', n, 'sizes', np.bincount(lab.ravel())[:10])
for k, f in {'x0': lab[0], 'x1': lab[-1], 'y0': lab[:, 0], 'y1': lab[:, -1], 'z0': lab[:, :, 0], 'z1': lab[:, :, -1]}.items():
    print(k, np.unique(f)[:10])
# label of the head centre
ic = [np.argmin(abs(xs - 0)), np.argmin(abs(ys - 1.62)), np.argmin(abs(zs - 0.06))]
print('centre label', lab[tuple(ic)], 'd there', d[tuple(ic)])
