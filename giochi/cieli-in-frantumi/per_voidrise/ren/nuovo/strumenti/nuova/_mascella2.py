import json, base64, sys, numpy as np, spiega, luce
M = json.load(open('../anteprima/_calva.json')); p = M['pelle']
P = np.frombuffer(base64.b64decode(p['p']), np.float32).reshape(-1, 3).astype(float)
T = np.frombuffer(base64.b64decode(p['i']), np.uint32 if p['i32'] else np.uint16).reshape(-1, 3).astype(np.int64)
A = spiega.adiacenza(T, len(P)); N = luce.media(A, luce.normali(P, T), 2)
x, y, z = P.T; zc = luce.COLLO_Z0 + luce.COLLO_PEND * (y - 1.5)
th = np.degrees(np.arctan2(np.abs(x), z - zc)); r = np.hypot(x, z - zc)
rho = np.stack([x, np.zeros_like(x), z - zc], 1) / np.maximum(r, 1e-9)[:, None]
t = np.degrees(np.arctan2(-N[:, 1], (N * rho).sum(1)))
k = luce.k_collo(P); orecchio = spiega.orecchio(P)
# the rim: on each side of the 45-degree line, the outermost down-facing vertices and the lowest outward-facing ones of the
# lower face; the junction: the innermost down-facing ones. Use the triangles' edges: points where t crosses 45 along
# an edge, interpolated (no single-vertex noise)
E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0)
a, b = E[:, 0], E[:, 1]
cr = ((t[a] - 45) * (t[b] - 45) < 0)
f = (45 - t[a]) / np.where(cr, t[b] - t[a], 1)
X = P[a] + (P[b] - P[a]) * f[:, None]
X = X[cr]
xx, yy, zz = X.T; zcx = luce.COLLO_Z0 + luce.COLLO_PEND * (yy - 1.5)
thx = np.degrees(np.arctan2(np.abs(xx), zz - zcx)); rx = np.hypot(xx, zz - zcx); kx = luce.k_collo(X)
ok = (yy > 1.50) & (yy < 1.556) & (kx > 1.0) & (spiega.orecchio(X) < 0.2) & (thx < 60)
print('crossings', ok.sum())
rim, jun = [], []
for tb in np.arange(0, 56, 2.0):
    s = ok & (np.abs(thx - tb) < 2.0)
    if s.sum() < 2: continue
    i = np.where(s)[0]; o = np.argsort(rx[i])
    ro, ri = i[o[-1]], i[o[0]]
    rim.append((tb, yy[ro], rx[ro])); jun.append((tb, yy[ri], rx[ri]))
    print('th %4.1f  rim y %.4f r %.4f  | junction y %.4f r %.4f  (%d)' % (tb, yy[ro], rx[ro], yy[ri], rx[ri], len(i)))
np.save('_bordo_mascella.npy', np.array([[a[0], a[1], a[2], b[1], b[2]] for a, b in zip(rim, jun)]))
