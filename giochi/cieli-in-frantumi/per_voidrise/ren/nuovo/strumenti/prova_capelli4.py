import numpy as np, time, os, sys, json
import scipy.ndimage as ndi
import griglia4, massa4, capelli4 as c4, ciocche4, rifai
t0 = time.time()
phi_c, assi = griglia4.griglia_fine(); print('grid', phi_c.shape, round(time.time() - t0, 1))
V = massa4.viste(); M, E = massa4.massa(assi, V, phi_c=phi_c, rientro=0.003); print('mass', round(time.time() - t0, 1))
G = c4.Griglia(M, assi); Gs = c4.Griglia(phi_c, assi)
from scipy.interpolate import RegularGridInterpolator
zsk = massa4.fronte_pelle(phi_c, assi); zsk = np.where(np.isnan(zsk), np.nanmin(zsk), zsk)
_zi = RegularGridInterpolator((assi[0], assi[1]), zsk, bounds_error=False, fill_value=None)
zpelle = lambda x, y: float(_zi([[x, y]])[0])
L, info = ciocche4.tutte(G, Gs, V, zpelle); print('locks', len(L), round(time.time() - t0, 1))
phi, lab = c4.capelli(L, M, phi_c, assi, ciocche4.linea, k=0.003, ids=True); print('field', round(time.time() - t0, 1))
phi = ndi.gaussian_filter(phi, 0.6)
V_, F_ = rifai.superficie(phi, assi, assi[0][1] - assi[0][0]); print('surface', len(V_), round(time.time() - t0, 1))
# lock id per vertex (nearest voxel)
o = np.array([a[0] for a in assi]); h = assi[0][1] - assi[0][0]
idx = np.clip(np.round((V_ - o) / h).astype(int), 0, np.array(lab.shape) - 1)
ID = lab[idx[:, 0], idx[:, 1], idx[:, 2]]
np.savez('capelli4_mc.npz', V=V_, F=F_, ID=ID)
json.dump([list(map(str, i)) for i in info], open('capelli4_info.json', 'w'))
print('done', round(time.time() - t0, 1))
