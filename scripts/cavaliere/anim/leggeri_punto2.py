from mosse import *; from parti_io import leggi as pz; from vedi import deforma, matrici_posa; from scipy.spatial import cKDTree
g = pz('gambe'); sp = [p for p in pz('armi') if any(k in ('Spada', 'PresaD') for k in p.W)]; bu = pz('busto'); print([(getattr(s, 'nome', '?'), len(s.V)) for s in sp]); L = lambda v: np.round(100 * (RB['PresaD'].T @ (v - PB['PresaD'])), 0).tolist()
print('spada a riposo', [ (s.nome, L(s.V.min(0)), L(s.V.max(0))) for s in sp][:12])
for n, F, C in (('RollAtk', range(13, 19), g), ('RunAtk', range(0, 5), bu)):
    m = leggi('leggeri', n)
    for i in F:
        M = matrici_posa(pose_vedi(m, i)); b = []; H = deforma(np.array([PB['PresaD'], PB['PresaD'] + RB['PresaD'][:, 1]]), {'PresaD': np.ones(2)}, M)
        for p in C:
            t = cKDTree(deforma(p.V, p.W, M))
            for s in sp:
                A = deforma(s.V, s.W, M)[::3]; d, j = t.query(A); k = d.argmin(); b.append((round(100 * float(d[k]), 1), s.nome, p.nome, 'in mano', L(s.V[::3][k]), 'quota mano', round(float(H[0][1]), 2), 'quota contatto', round(float(A[k][1]), 2), int((d < .012).sum())))
        print(n, i, sorted(b, key=lambda x: x[0])[:2])
