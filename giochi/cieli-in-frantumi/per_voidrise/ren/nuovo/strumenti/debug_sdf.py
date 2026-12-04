import numpy as np, time, adatta, vista, forma, rifai, scipy.ndimage as ndi
from scipy.spatial import cKDTree
P, F, fb, Wt, names, T, J, gp = adatta.adatta()
T3 = vista.tris(F[fb])
# is the body group closed? count edges used once
E = np.sort(np.vstack([T3[:, [0, 1]], T3[:, [1, 2]], T3[:, [2, 0]]]), 1)
u, c = np.unique(E, axis=0, return_counts=True)
print('edges', len(u), 'boundary (count 1):', (c == 1).sum(), 'nonmanifold (>2):', (c > 2).sum())
bnd = u[c == 1]
if len(bnd): print('boundary verts y range', P[np.unique(bnd)][:, 1].min(), P[np.unique(bnd)][:, 1].max(), 'z', P[np.unique(bnd)][:, 2].min(), P[np.unique(bnd)][:, 2].max(), 'x', P[np.unique(bnd)][:, 0].min(), P[np.unique(bnd)][:, 0].max())
