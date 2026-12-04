import numpy as np, time, json
import scipy.ndimage as ndi
from scipy.interpolate import RegularGridInterpolator
import griglia4, massa4, capelli4 as c4, ciocche5, rifai
t0 = time.time()
phi_c, assi = griglia4.griglia_fine()
V = massa4.viste(); M, E = massa4.massa(assi, V, phi_c=phi_c)
G = c4.Griglia(M, assi); Gs = c4.Griglia(phi_c, assi)
zsk = massa4.fronte_pelle(phi_c, assi); zsk = np.where(np.isnan(zsk), np.nanmin(zsk), zsk)
_zi = RegularGridInterpolator((assi[0], assi[1]), zsk, bounds_error=False, fill_value=None)
zpelle = lambda x, y: float(_zi([[x, y]])[0])
L, info = ciocche5.tutte(G, Gs, V, zpelle); print('locks', len(L), round(time.time() - t0, 1))
base = ciocche5.calotta(phi_c, assi)
# the union, with the lock ids
xs, ys, zs = assi; X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij'); h = xs[1] - xs[0]; o = np.array([xs[0], ys[0], zs[0]])
phi = base.astype(np.float64); lab = np.full(phi.shape, -1, np.int16)
for j, c in enumerate(L):
    lo = c['C'].min(0) - c['W'].max() * 1.3 - 0.004; hi = c['C'].max(0) + c['W'].max() * 1.3 + 0.004
    i0 = np.clip(np.floor((lo - o) / h).astype(int), 0, None); i1 = np.minimum(np.ceil((hi - o) / h).astype(int) + 1, phi.shape)
    sl = tuple(slice(a, b) for a, b in zip(i0, i1))
    f = c4.campo_ciocca(c, np.stack([X[sl], Y[sl], Z[sl]], -1).reshape(-1, 3)).reshape(X[sl].shape)
    lab[sl] = np.where(f < phi[sl], j, lab[sl]); phi[sl] = c4.smin(phi[sl], f, 0.0025)
print('field', round(time.time() - t0, 1))
phi = ndi.gaussian_filter(phi, 0.6)
V_, F_ = rifai.superficie(phi, assi, h)
# a soft version of the hair (blurred field): its gradient gives the big clean light and shadow shapes of a drawing,
# its value on the surface tells the hollows between the locks (negative) from the points (positive)
sig = 0.012 / h; pb = ndi.gaussian_filter(np.clip(phi, -0.03, 0.03), sig).astype(np.float32)
np.savez_compressed('capelli5_morbido.npz', phi=pb[::2, ::2, ::2], o=o, h=2 * h)
idx = np.clip(np.round((V_ - o) / h).astype(int), 0, np.array(lab.shape) - 1); ID = lab[idx[:, 0], idx[:, 1], idx[:, 2]]
np.savez('capelli5_mc.npz', V=V_, F=F_, ID=ID); json.dump([list(map(str, i)) for i in info], open('capelli5_info.json', 'w'))
print('surface', len(V_), round(time.time() - t0, 1))
