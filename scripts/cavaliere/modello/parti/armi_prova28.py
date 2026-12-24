"""quanto della fondina delle fiale (e dei colli) resta COPERTO da falda, scarselle e cinture, per mossa: raggi dalla camera davanti-sinistra e da fuori verso ogni punto della faccia esterna. Argomento: cartella con busto.pkl e armi.pkl (se manca: quelli consegnati)"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, parti_io as IO, vedi as VE
from raggi import Raggi
from lamiera import nz
T = [('Idle', 1.), ('Guardia', 1.), ('Walk', .3), ('Walk', .9), ('Run', 0.), ('Run', .18), ('Run', .37), ('Run', .55), ('Sprint', .1), ('Sprint', .45), ('L1', .35), ('L2', .35), ('L3', .5), ('Block', 1.), ('H', .5), ('H', .8), ('Cura', .9), ('RestIn', 1.4)]
VERI = IO.QUI; F = {p.nome: p for p in IO.leggi('fiale')}
if len(sys.argv) > 1: IO.QUI = os.path.abspath(sys.argv[1])
B = [p for n in ('busto', 'armi') for p in IO.leggi(n) if p.nome.startswith(('bus_falda', 'bus_scarsella', 'bus_cing', 'arm_vita', 'arm_arme', 'bus_'))]; IO.QUI = VERI
import json; e = json.load(open(os.path.join(VERI, '../ossa_extra_fiale.json')))
def stato(m, t):
    M = AM.matrici(m, t); M = dict(M)
    for k in ('Fiala1', 'Fiala2', 'Fiala3'): M.setdefault(k, M[e[k]['padre']])
    VV, TT, k0 = [], [], 0
    for p in B: V = VE.deforma(p.V, p.W, M); f = VE.triangoli(p)[0]; VV.append(V); TT.append(f + k0); k0 += len(V)
    R = Raggi(np.concatenate(VV), np.concatenate(TT)); C = M['Falda']; o = []
    for n in ('fia_fondina', 'fia_1', 'fia_2', 'fia_3'):
        p = F[n]; V = VE.deforma(p.V, p.W, M); f = VE.triangoli(p)[0]; N = nz(np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])); G = V[f].mean(1); H = M['Hips']; a = np.radians(45); fu = H[:3, :3] @ np.array([np.sin(a), -np.cos(a), 0.]); k = (N @ fu) > .5; G = G[k]; d = np.asarray(R.distanza(G + fu * .0008, np.repeat(fu[None], len(G), 0), .12)); c = np.isfinite(d) & (d < .12) & (d > 0); o.append((round(100 * float(c.mean())), round(1000 * float(d[c].max()) if c.any() else 0)))
    return o
if __name__ == '__main__':
    for m, t in T: r = stato(m, t); print(f'{m:8s}{t:5.2f}  fondina coperta {r[0][0]:3d}% (fino a {r[0][1]:3d} mm)   fiale {r[1][0]:3d}/{r[2][0]:3d}/{r[3][0]:3d}%')
