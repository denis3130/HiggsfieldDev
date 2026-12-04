import numpy as np, sys
import griglia4, massa4, capelli4 as c4, ciocche4, sagome
from PIL import Image
phi_c, assi = griglia4.griglia(); V = massa4.viste(); M, E = massa4.massa(assi, V)
G = c4.Griglia(M, assi); Gs = c4.Griglia(phi_c, assi)
L, info = ciocche4.tutte(G, Gs, V)
ims = []
for nome, ax in (('fronte', (0, 1)), ('profilo', (2, 1))):
    P = V[nome]['P']; T = sagome.Tela(-0.25, 0.25, 1.48, 1.86, px=900)
    T.linea(np.vstack([P, P[:1]]) if nome == 'fronte' else np.vstack([P, P[:1]]), (150, 150, 150), 1)
    E2 = massa4.inviluppo(V[nome]); T.linea(np.vstack([E2, E2[:1]]), (255, 150, 150), 1)
    for c, (kind, tip) in zip(L, info):
        col = {'fronte': (0, 0, 255), 'profilo': (0, 150, 0), 'frangia': (200, 0, 200)}.get(kind, (230, 140, 0))
        Q = c['C'][:, list(ax)]
        T.linea(Q, col, 1)
        # the width at each point drawn as the projected B axis every 20 samples
        for i in range(0, len(Q), 25):
            b = c['B'][i][list(ax)] * c['W'][i]; p = Q[i]; T.linea(np.array([p - b, p + b]), col, 1)
    ims.append(T.im)
c = Image.new('RGB', (1800, ims[0].size[1]), 'white'); c.paste(ims[0], (0, 0)); c.paste(ims[1], (900, 0)); c.save('debug4.png')
