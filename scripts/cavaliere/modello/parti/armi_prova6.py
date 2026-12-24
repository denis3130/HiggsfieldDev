import sys, os, copy; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import numpy as np, armi_misure as AM, misure as M, parti_io as IO, vedi as VE, json
from lamiera import liscio
P = [p for p in IO.leggi('busto') + IO.leggi('gambe') + IO.leggi('stoffe') + IO.leggi('armi') if not p.nome.startswith(('sto_manto', 'sto_coda', 'arm_lama', 'arm_borsa', 'bus_farsetto'))]
S = AM.S()
def angolo(V): return np.degrees(np.arctan2(V[:, 0], -(V[:, 1] - M.Y0)))
def finestra(a): return liscio(a, -25, 22) * liscio(a, 84, 48)
def pesi_vita(V, k):
    z = V[:, 2]; a = angolo(V); s = liscio(z, 1.050, 1.150); h = (1 - s) * liscio(z, 1.035, .985); f = 1 - s - h; L, R = k * finestra(a), k * finestra(-a); r = np.clip(1 - L - R, 0, 1); return dict(Spine=s * r, Falda=f * r, Hips=h * r, LeftScarsella=L, RightScarsella=R)
def prepara(C1, k, alfa):
    for s, x in (('Left', 1), ('Right', -1)): S['P'][s + 'Scarsella'] = np.array([x * .115, C1[1], -C1[0]])
    o = []
    for p in P:
        if p.nome.startswith('bus_falda_dav'): i = int(p.nome[-1]); p = copy.copy(p); p.W = pesi_vita(p.V, k[i])
        elif p.nome.startswith('bus_falda_die'): p = copy.copy(p); p.W = pesi_vita(p.V, 0)
        elif p.nome.startswith('bus_scarsella_') and 'lat' not in p.nome: s = 'Left' if p.nome.endswith('sx') else 'Right'; p = copy.copy(p); u = np.ones(len(p.V)); p.W = {s + 'Scarsella': (1 - alfa) * u, s + 'UpLeg': alfa * u}
        elif p.nome.startswith(('bus_linguetta', 'bus_cing_scars_')) and 'lat' not in p.nome:
            s = 'Left' if '_sx' in p.nome else 'Right'; p = copy.copy(p); w = pesi_vita(p.V, k[3] * .5 + k[4] * .5); g = liscio(p.V[:, 2], 1.0, .95); W = {n: x * (1 - g) for n, x in w.items()}; W[s + 'Scarsella'] = W[s + 'Scarsella'] + g * (1 - alfa); W[s + 'UpLeg'] = g * alfa; p.W = W
        elif p.nome.startswith('arm_arme'): p = copy.copy(p); z = p.V[:, 2]; p.W = pesi_vita(p.V, np.interp(z, [1.00, 1.03, 1.06, 1.09], [k[4], k[3], k[2], k[1]]))
        o.append(p)
    return o
if __name__ == '__main__':
    fo = []
    for C1, k, al in (((-.10, 1.055), (0, 0, 0, 0, 0), 0), ((-.09, 1.07), (0, .12, .4, .75, 1.), 0.), ((-.09, 1.08), (0, .15, .45, .8, 1.), .25)):
        q = prepara(C1, k, al); fo += [AM.sezione(q, m, t, 0, .0945, testo=f'C{C1} a{al}', centro=(-.17, 1.02), alto=.36, px=430) for m, t in (('Idle', 1.), ('Walk', .0), ('Run', .0), ('Sprint', .62), ('H', .8), ('RestIn', 1.4))]
    AM.foglio(fo, 6, 'prove/cin_sez1.png')
