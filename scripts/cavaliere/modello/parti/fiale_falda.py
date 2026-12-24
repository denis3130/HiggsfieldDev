# quanto si sposta la Falda rispetto al bacino nei tre posti delle fiale, mossa per mossa (mm): serve a decidere di chi sono figlie le fiale quando il cinturone segue la falda
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, armi_misure as AM
C = np.array([[.1107, -.1782, 1.0541, 1], [.1389, -.1647, 1.0486, 1], [.1646, -.1471, 1.0414, 1]]); passo = .05; r = {}
for m, (fps, T) in AM._mosse().items():
    if m.startswith('E_'): continue
    for t in np.arange(0, max(len(v) for v in T.values()) / fps, passo):
        M = AM.matrici(m, t); D = np.linalg.inv(M['Hips']) @ M['Falda']; q = (D @ C.T).T[:, :3] - C[:, :3]; r.setdefault(m, []).append(q)
for m, v in sorted(r.items(), key=lambda x: -np.linalg.norm(np.array(x[1]), axis=2).max()): v = np.array(v) * 1000; n = np.linalg.norm(v, axis=2); i = np.unravel_index(n.argmax(), n.shape); print(f'{m:10s} max {n.max():5.1f} mm  medio {n.mean():5.1f}  nel massimo (x sinistra, y dietro, z su) {v[i].round(0)}')
