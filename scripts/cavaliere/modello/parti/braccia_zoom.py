import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia_foto as Fo, braccia as B, vedi as VV, scheletro as SC, numpy as np
def J(n, p): A = VV.matrici_posa(p)[n]; return A[:3, :3] @ SC.g2b(Fo.S['P'][n]) + A[:3, 3], A[:3, :3]
v = []
for n in ('guardia', 'corsa', 'pesante_basso', 'pesante_alto'):
    for l in ('Left', 'Right'):
        c, A = J(l + 'ForeArm', Fo.posa(n)); s = np.array([1, 1, 1]) if l == 'Left' else np.array([-1, 1, 1]); A = VV.matrici_posa(Fo.posa(n))[l + 'Gomito'][:3, :3] if l + 'Gomito' in VV.matrici_posa(Fo.posa(n)) else A; d = A @ ((B.g_x - .3 * B.g_d) * s); v.append(dict(az=float(np.degrees(np.arctan2(d[0], -d[1]))), el=float(np.degrees(np.arcsin(np.clip(d[2] / np.linalg.norm(d), -1, 1)))), centro=[float(x) for x in c], alto=.26, clip=n))
Fo.tre('bra_t.glb', 'bra_t_zoom.png', v, 480, 480, 4)
