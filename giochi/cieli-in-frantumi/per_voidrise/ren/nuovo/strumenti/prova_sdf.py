import numpy as np, time, adatta, vista, faccia, forma, rifai, fetta, scipy.ndimage as ndi
import scipy.sparse.csgraph as csg
from PIL import Image
t0 = time.time()
P, F, fb, Wt, names, T, J, gp = adatta.adatta()
V0, F0, FT0, UV0, G0, NOMI, GR, RIG = forma.base()
T3 = vista.tris(F[fb])
A = faccia.vicini(F[fb], len(P)); used = np.unique(F[fb].ravel()); body = np.zeros(len(P), bool); body[used] = True
def regione(pred, seme):
    """the vertices satisfying pred connected (through mesh edges inside pred) to the seed"""
    idx = np.where(pred)[0]; sub = A[idx][:, idx]; n, lab = csg.connected_components(sub, directed=False)
    k = {v: i for i, v in enumerate(idx)}; ls = lab[k[seme]]; m = np.zeros(len(P), bool); m[idx[lab == ls]] = True; return m
Q = P.copy()
for s in 'lr':
    e = P[GR['helper-%s-eye' % s]]; cen = e.mean(0); r = np.linalg.norm(e - cen, axis=1).max()
    d = np.linalg.norm(P - cen, axis=1); m = body & (d < r * 1.55)
    Q = faccia.riempi2(Q, A, m)
# mouth: the front patch between nose and chin plus the whole mouth bag behind it (found by its depth under the
# front surface: a z-buffer of dense samples seen from the front)
pts = rifai.campiona(P, T3, 0.0004); px = 0.0005
ij = np.floor(pts[:, :2] / px).astype(np.int64); o = ij.min(0); ij -= o; zb = np.full(ij.max(0) + 1, -1.0)
np.maximum.at(zb, (ij[:, 0], ij[:, 1]), pts[:, 2])
vij = np.floor(P[:, :2] / px).astype(np.int64) - o; vij = np.clip(vij, 0, np.array(zb.shape) - 1)
depth = zb[vij[:, 0], vij[:, 1]] - P[:, 2]
pred = body & (P[:, 2] > -0.01) & (((np.abs(P[:, 0]) < 0.045) & (P[:, 1] > 1.535) & (P[:, 1] < 1.578)) | ((np.abs(P[:, 0]) < 0.05) & (P[:, 1] > 1.528) & (P[:, 1] < 1.605) & (depth > 0.003)))
fr = np.where(pred & (np.abs(P[:, 0]) < 0.004) & (P[:, 1] < 1.575))[0]; seme = fr[np.argmax(P[fr, 2])]
m = regione(pred, seme); print('mouth region', m.sum(), 'z range', P[m, 2].min().round(3), P[m, 2].max().round(3), 'y', P[m, 1].min().round(3), P[m, 1].max().round(3))
np.save('bocca_regione.npy', m)
Q = faccia.riempi2(Q, A, m)
print('fill', time.time() - t0)
box = ((-0.11, 1.47, -0.07), (0.11, 1.76, 0.20)); h = 0.0015
phi, assi = rifai.sdf(Q, T3, box, h, aperto=('y0', 'x0', 'x1'))
phi = ndi.gaussian_filter(phi, 0.7)
print('sdf', phi.shape, time.time() - t0)
V, Fm = rifai.superficie(phi, assi, h)
print('mc', len(V), len(Fm), time.time() - t0)
np.savez('testa_mc.npz', V=V, F=Fm, Q=Q)
col = np.array([0.98, 0.74, 0.53]); box2 = (-0.13, 0.13, 1.47, 1.76)
ims = []
for PP, TT in ((P, T3), (V, Fm)):
    for yaw in (0, 35, 90):
        ims.append(vista.render([(PP, TT, col)], yaw=yaw, size=(300, 340), box=box2)[0])
c = Image.new('RGB', (900, 680)); [c.paste(im, ((i % 3) * 300, (i // 3) * 340)) for i, im in enumerate(ims)]; c.save('prova_sdf.png')
S0 = fetta.segmenti(V, Fm, 0, 0.0); S1 = fetta.segmenti(V, Fm, 0, 0.0258); S2 = fetta.segmenti(P, T3, 0, 0.0)
fetta.disegna([S0, S1, S2], (-0.04, 0.20, 1.50, 1.72), 700).save('fetta_sdf.png')
print('done', time.time() - t0)
