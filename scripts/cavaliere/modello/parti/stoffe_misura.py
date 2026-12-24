# stoffe_misura.py: sezioni e ingombri attorno alla schiena (solo numeri)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, parti_io as IO, misure as M
from raggi import Raggi; from vedi import triangoli
P = {n: IO.leggi(n) for n in ('busto', 'armi', 'elmo', 'gambe', 'spalle', 'stoffe')}
def racc(nomi): 
    V, T, chi, o = [], [], [], 0
    for q in P.values():
        for p in q:
            if any(p.nome.startswith(n) for n in nomi): t = triangoli(p)[0]; V.append(p.V); T.append(t + o); chi += [p.nome] * len(t); o += len(p.V)
    return Raggi(np.concatenate(V), np.concatenate(T)), chi
B, _ = racc(['bus_dorso', 'bus_falda_die', 'bus_farsetto', 'bus_petto', 'bus_cing', 'bus_cerniera', 'bus_brete', 'bus_scaglia', 'bus_panz', 'bus_falda_dav', 'bus_scars']); C, _ = racc(['elm_camaglio']); A, _ = racc(['arm_vita']); AR, _ = racc(['arm_arme']); G, _ = racc(['gam_']); S, _ = racc(['sto_manto', 'sto_coda', 'sto_coll'])
def r(R, th, z, lon=.45):
    d = np.stack([-np.sin(th), np.cos(th), 0 * th], -1); O = np.stack([0 * th, 0 * th + M.Y0, 0 * th + z], -1) - d * lon; x = R.distanza(O, d, lon); return np.where(np.isfinite(x), lon - x, np.nan)
g = np.arange(100, 266, 15.); th = np.radians(g); np.set_printoptions(linewidth=220, precision=3, suppress=True); print('gradi', g)
for z in (1.52, 1.50, 1.48, 1.46, 1.44, 1.40, 1.35, 1.30, 1.25, 1.20, 1.16, 1.145, 1.13, 1.122, 1.11, 1.10, 1.08, 1.06, 1.04, 1.02, 1.0, .98, .96, .94, .90, .8, .7, .6, .5, .4):
    print(f'z {z:.3f} busto ', r(B, th, z)); print('        camag ', r(C, th, z)) if z > 1.43 else None; print('        vita  ', r(A, th, z)) if 1.09 < z < 1.15 else None; print('        arme  ', r(AR, th, z)) if .98 < z < 1.09 else None; print('        gambe ', r(G, th, z)) if z < 1.0 else None; print('        stoffa', r(S, th, z))
for n in ('sto_borchia_grande', 'sto_borchia_piccola'): p = next(p for p in P['stoffe'] if p.nome == n); print(n, p.V.mean(0), p.V.min(0), p.V.max(0))
