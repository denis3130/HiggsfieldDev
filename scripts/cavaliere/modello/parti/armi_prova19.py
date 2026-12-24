"""spegnitoio: quanto le gambe (e scarselle, lame) vengono in fuori nelle mosse, per angolo e quota, nel riferimento del bacino: serve per sapere dove può stare un oggetto appeso che non dondola"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO, vedi as VE, misure as M
T = {'Idle': [0, 3, 6], 'Guardia': [0, 3, 6], 'Walk': np.linspace(0, 1.15, 10), 'Run': np.linspace(0, .7, 10), 'StrafeL': np.linspace(0, .95, 6), 'StrafeR': np.linspace(0, .95, 6), 'WalkBack': np.linspace(0, 1.1, 8), 'L1': np.linspace(0, .9, 6), 'L2': np.linspace(0, .85, 6), 'L3': np.linspace(0, 1.1, 6), 'H': np.linspace(0, 1.55, 10), 'Block': [1.], 'RestIn': np.linspace(0, 1.4, 5), 'Cura': [.9]}
P = [p for p in IO.leggi('gambe')] + [p for p in IO.leggi('busto') if p.nome.startswith('bus_scars') or p.nome.startswith('bus_falda')]
Q = []
for p in P:
    V = np.asarray(p.V); i = np.where((V[:, 2] > .55) & (V[:, 2] < 1.10) & (V[:, 0] < .03))[0]
    if len(i): Q.append((p.nome[:3], V[i], {n: np.asarray(v)[i] for n, v in p.W.items()}))
Z = np.array([.98, .94, .90, .86, .82, .78, .74]); TH = [240, 246, 252, 258, 264, 270]
for m, tt in T.items():
    R = np.zeros((len(TH), len(Z)))
    for t in tt:
        Mx = AM.matrici(m, float(t)); H = Mx['Hips']; Hr = AM.matrici('Idle', 0.)['Hips'] if False else H
        for nome, v, w in Q:
            u = (VE.deforma(v, w, Mx) - H[:3, 3]) @ H[:3, :3]; r = np.hypot(u[:, 0], u[:, 1] - M.Y0); a = np.degrees(np.arctan2(u[:, 0], -(u[:, 1] - M.Y0))) % 360
            for i, th in enumerate(TH):
                k = np.abs(a - th) < 3.
                for j, z in enumerate(Z):
                    kk = k & (np.abs(u[:, 2] - z) < .012)
                    if kk.any(): R[i, j] = max(R[i, j], r[kk].max())
    print(f'{m:9s}', '  '.join(f'{th}: ' + ' '.join(f'{v * 1000:3.0f}' for v in R[i]) for i, th in enumerate(TH)))
