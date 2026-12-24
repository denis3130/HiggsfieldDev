"""la fondina delle fiale su un osso di mezzo («Fondina»: padre Hips, perno delle scarselle, rotazione = una parte k tra Falda e LeftScarsella): quanto resta coperta, quanto si scosta dalla cintura d'arme e quanto si sposta rispetto a oggi, per mossa"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO, vedi as VE
from raggi import Raggi
from lamiera import nz
from scipy.spatial.transform import Rotation as Ro
from scipy.spatial import cKDTree
T = [('Idle', 1.), ('Guardia', 1.), ('Walk', .9), ('Run', 0.), ('Run', .37), ('Run', .55), ('Sprint', .45), ('L1', .35), ('Block', 1.), ('H', .8), ('Cura', .3), ('Cura', .9), ('Cura', 1.4), ('RestIn', 1.4)]
F = {p.nome: p for p in IO.leggi('fiale')}; B = [p for n in ('busto', 'armi') for p in IO.leggi(n) if p.nome.startswith(('bus_falda', 'bus_scars', 'bus_cing', 'bus_ling', 'arm_vita', 'arm_arme'))]
P0 = np.array([.115, -.090, 1.075]); AR = [p for p in B if p.nome == 'arm_arme'][0]; fo = F['fia_fondina']; fi = F['fia_2']
def osso(M, k):
    A, L, H = M['Falda'], M['LeftScarsella'], M['Hips']; Ra = Ro.from_matrix(A[:3, :3]); d = (Ra.inv() * Ro.from_matrix(L[:3, :3])).as_rotvec(); R = (Ra * Ro.from_rotvec(d * k)).as_matrix(); p = H[:3, :3] @ P0 + H[:3, 3]; o = np.eye(4); o[:3, :3] = R; o[:3, 3] = p - R @ P0; return o
dist0 = cKDTree(AR.V).query(fo.V)[0]; vic = dist0 < .006
for k in [float(a) for a in sys.argv[1:]] or [0., .42, 1.]:
    print('== quota', k, '(0 = quasi come oggi, 1 = tutta sulla scarsella)')
    for m, t in T:
        M = AM.matrici(m, t); O = M['Falda'] if k == 0 else osso(M, k); f = VE.triangoli(fo)[0]; V = fo.V @ O[:3, :3].T + O[:3, 3]; N = nz(np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])); G = V[f].mean(1); a = np.radians(47); fu = M['Hips'][:3, :3] @ np.array([np.sin(a), -np.cos(a), 0.]); s = (N @ fu) > .5; G = G[s]; d = np.full(len(G), np.inf); g = VE.triangoli(fi)[0]; Vv = fi.V @ O[:3, :3].T + O[:3, 3]; Gv = Vv[g].mean(1); dv = np.full(len(Gv), np.inf)
        for q in B: R = Raggi(VE.deforma(q.V, q.W, M), VE.triangoli(q)[0]); d = np.minimum(d, R.distanza(G + fu * .0008, np.repeat(fu[None], len(G), 0), .12)); dv = np.minimum(dv, R.distanza(Gv + fu * .0008, np.repeat(fu[None], len(Gv), 0), .12))
        Va = VE.deforma(AR.V, AR.W, M); st = cKDTree(Va).query(V[vic])[0] - dist0[vic]; F0 = M['Falda']; C = fi.V.mean(0); sp = 1000 * np.linalg.norm((O[:3, :3] @ C + O[:3, 3]) - (F0[:3, :3] @ C + F0[:3, 3]))
        print(f'  {m:8s}{t:5.2f}  fondina coperta {100*np.isfinite(d).mean():3.0f}%   fiala di mezzo coperta {100*np.isfinite(dv).mean():3.0f}%   scostamento dalla cintura medio {1000*st.mean():5.1f} max {1000*st.max():5.1f} mm   spostata di {sp:4.0f} mm')
