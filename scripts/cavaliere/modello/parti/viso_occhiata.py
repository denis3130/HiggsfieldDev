# viso_occhiata.py: sguardo veloce (solo forma) con luce radente, senza il contatto di vedi.py che nei primissimi piani è lento
import sys, os, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, cv2, vedi as VV
def creta(pezzi, via, viste, w=460, h=540, colonne=4, posa=None, fili=False, luce=(1.5, -1.3, 1.1), tinte=None):
    M = None if posa is None else VV.matrici_posa(posa); P, N, C = [], [], []
    for i, p in enumerate(pezzi): V, T, A, f, n = VV._prepara(p, M); P.append(V[T]); N.append(n); C.append(np.tile((tinte or {}).get(p.nome, (.62, .52, .46)), (len(T), 1)))
    P, N, C = np.concatenate(P), np.concatenate(N), np.concatenate(C); W, H = w * 2, h * 2; fu = []; L = np.array(luce) / np.linalg.norm(luce); L2 = np.array([-1, .7, .5]) / np.linalg.norm([-1, .7, .5])
    for v in viste:
        o, de, su, av, foc, dist = VV._inquadra(v, W, H); R = P - o; z = R @ av; S = np.stack([W / 2 + (R @ de) / z * foc, H / 2 - (R @ su) / z * foc], -1); zb = np.zeros((H, W)); ti = np.full((H, W), -1, np.int32); b0, b1 = np.zeros((H, W)), np.zeros((H, W)); VV._raster(S, 1 / np.maximum(z, 1e-3), W, H, zb, ti, b0, b1); im = np.full((H, W, 3), .10); jj, ii = np.where(ti >= 0); t = ti[jj, ii]
        B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1); n = np.einsum('ij,ijk->ik', B, N[t]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; vd = -av; die = (n @ vd) < -.05; h_ = L + vd; h_ /= np.linalg.norm(h_); c = C[t] * (np.clip(n @ L, 0, 1)[:, None] * [1.5, 1.35, 1.2] + np.clip(n @ L2, 0, 1)[:, None] * [.3, .45, .7] + .10 + .10 * n[:, 2:]) + .12 * np.clip(n @ h_, 0, 1)[:, None] ** 30; c[die] = [.5, .0, .5]; im[jj, ii] = c
        if fili: e = np.zeros((H, W), np.uint8); cv2.polylines(e, [np.round(S[k] * 8).astype(np.int32).reshape(-1, 1, 2) for k in np.unique(t)], True, 255, 1, cv2.LINE_AA, 3); im = im * (1 - .5 * (e[..., None] / 255.))
        im = cv2.resize((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].copy(); cv2.putText(im, v.get('nome', ''), (8, 18), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); fu.append(im)
    VV.foglio(fu, via, min(colonne, len(fu))); return via
v = lambda az, el, ce, al, nome='': dict(az=az, el=el, centro=ce, alto=al, nome=nome)
GIRO = [v(0, 0, (0, -.13, 1.695), .24), v(40, 0, (0, -.13, 1.695), .24), v(-40, 0, (0, -.13, 1.695), .24), v(90, 0, (0, -.11, 1.695), .24), v(0, 0, (.03, -.13, 1.725), .07), v(0, -10, (0, -.13, 1.66), .08), v(0, -35, (0, -.12, 1.68), .24), v(-25, 8, (-.03, -.13, 1.725), .07)]
