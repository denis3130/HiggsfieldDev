# L1: quanto dista il polsino destro dalle fiale, istante per istante (positivo = aria)
import os, sys; os.environ['NUOVA_CINTA'] = '1'; os.environ['DESTRA'] = '1'; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, fiale_prova as FP, armi_misure as AM
P, I, W, nomi, ini, ossa = FP.nuvola(); So = FP.solidi(); P1 = np.c_[P, np.ones(len(P), np.float32)]
for t in np.arange(.30, .80, .03):
    M = AM.matrici('L1', t); G = np.linalg.inv(M['Falda']); A = np.stack([G @ M[n] for n in ossa]).astype(np.float32); Q = sum(W[:, k, None] * np.einsum('nij,nj->ni', A[I[:, k], :3], P1) for k in range(4)); r = {}
    for nome, C, a, h, ra in So:
        q = Q - C.astype(np.float32); y = q @ a; d = np.linalg.norm(q - y[:, None] * a, axis=1); l = d - np.interp(y, h, ra); fu = np.maximum(h[0] - y, y - h[-1]); s = np.where(fu > 0, np.hypot(fu, np.maximum(l, 0)), np.where(l > 0, l, np.maximum(l, fu))); mi = np.minimum.reduceat(s, ini)
        for j, k in enumerate(nomi): r[k] = min(r.get(k, 9), mi[j])
    print(round(float(t), 2), [(k, round(1000 * float(v))) for k, v in sorted(r.items(), key=lambda x: x[1])[:5]])
