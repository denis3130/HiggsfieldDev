import numpy as np
import classi, scolpisci as sc, griglia4
phi_c, assi = griglia4.griglia_fine(); xs, ys, zs = assi
phi = np.load('capelli6_phi.npy')
Cf = classi.carica('fronte')[1]
s = np.load('pelle.npz'); P = s['P']
for (x, y) in ((-0.050, 1.615), (-0.060, 1.612), (-0.045, 1.625), (0.050, 1.615), (0.060, 1.612)):
    i = np.argmin(np.abs(xs - x)); j = np.argmin(np.abs(ys - y))
    c = sc.campiona(Cf, *sc.px_fronte(np.array([x]), np.array([y])))[0]
    col_c = phi_c[i, j]; col_h = phi[i, j]
    head = zs[col_c < 0]; hair = zs[col_h < 0]
    near = P[(np.abs(P[:, 0] - x) < 0.003) & (np.abs(P[:, 1] - y) < 0.003)]
    print('x %.3f y %.3f class %d | cranio z %s | hair z %s | pelle z max %s' % (x, y, c,
          ('%.3f..%.3f' % (head.min(), head.max())) if len(head) else '-',
          ('%.3f..%.3f (%d)' % (hair.min(), hair.max(), len(hair))) if len(hair) else '-',
          ('%.3f' % near[:, 2].max()) if len(near) else '-'))
