"""larghezza del fodero che la camera vede davvero (cm, alla bocca e a 3/4), nelle pose vere e girandogli attorno; per scegliere il giro sull'asse (ROT)"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, armi as AR
from lamiera import nz, rad
T = {'Idle': [0, 2, 4, 6], 'Guardia': [0, 2, 4, 6], 'Walk': np.linspace(0, 1.1, 6), 'Run': np.linspace(0, .7, 6), 'Sprint': np.linspace(0, .6, 5), 'L1': np.linspace(0, .9, 5), 'H': np.linspace(0, 1.5, 6), 'StrafeL': [0, .3, .6], 'StrafeR': [0, .3, .6]}
AZ = np.arange(0, 360, 20); H = {m: [AM.matrici(m, float(t))['Hips'][:3, :3] for t in tt] for m, tt in T.items()}
def terna(al, fu, gi):
    FD = nz(np.array([np.tan(rad(fu)) * np.cos(rad(al)), np.sin(rad(al)), -np.cos(rad(al))])); o = nz(np.array([1., 0, 0]) - FD * FD[0]); q = np.cross(FD, o); q = q * np.sign(q[1]); FN = o * np.cos(rad(gi)) + q * np.sin(rad(gi)); w = np.cross(FD, FN); return FD, FN, (w if w[1] < 0 else -w)
def larga(R, D, N, W, az, t):
    # camera ad azimut az (0 davanti, 90 il suo fianco sinistro, 180 dietro), alta 6 gradi
    c = np.array([np.sin(rad(az)) * np.cos(rad(6)), -np.cos(rad(az)) * np.cos(rad(6)), np.sin(rad(6))]); d, n, w = R @ D, R @ N, R @ W; e = np.cross(c, d); l = np.linalg.norm(e); e = e / max(l, 1e-6); return 200 * np.hypot(AR.fr(t) * (w @ e), AR.fs(t) * (n @ e)), l
for gi in (40, 48, 56, 64, 72, 80):
    D, N, W = terna(45, 3, gi); r = []
    for m in T: r.append([np.mean([larga(R, D, N, W, az, .2)[0] for R in H[m]]) for az in AZ])
    r = np.array(r); print('giro', gi, ' media su tutte le pose per azimut:', ' '.join(f'{a}:{v:.1f}' for a, v in zip(AZ, r.mean(0)))); print('      dietro 140-220 per mossa:', ' '.join(f'{m} {r[i][(AZ >= 140) & (AZ <= 220)].min():.1f}/{r[i][(AZ >= 140) & (AZ <= 220)].mean():.1f}' for i, m in enumerate(T)), ' fianco sx 60-120:', round(r[:, (AZ >= 60) & (AZ <= 120)].mean(), 1))
