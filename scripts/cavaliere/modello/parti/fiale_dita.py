# fiale_dita.py: la mano GUANTATA vera chiusa sulla fiala (cilindro di 2,4 cm: l'impugnatura della spada e' un ovale 3,0 x 2,4). Scrive parti/fiale_dita.json: "dita" (gradi, come ws/presa.json) e "in_piu" (differenza dalla presa della spada).
#   python parti/fiale_dita.py        (rilanciare se cambiano il guanto, la presa o la fiala)
import sys, os, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, braccia_presa as BP, fiale as F, scheletro as SC, corpo as CO
from scipy.optimize import least_squares; from scipy.spatial import cKDTree
VIA = os.path.join(QUI, 'fiale_dita.json')
def raggio(y):
    """raggio del vetro alla quota y dal centro del corpo (y verso il collo)"""
    h, r = np.array(F.PROF).T; return np.interp(np.asarray(y) + F.CZ, h, r)
class Mano(BP.Mano):
    def __init__(s, g): super().__init__(g); s.pp = s.pp + s.pR @ np.array([F.MANO['x'], F.MANO['su'], F.MANO['z']])
    def manico(s, P):
        """distanza con segno dalla fiala vera, fondo e bocca compresi"""
        q = (P - s.pp) @ s.pR; y, d = q[:, 1], np.hypot(q[:, 0], q[:, 2]); lato = d - raggio(y); f = np.maximum(-F.CZ - y, y - (.0655 - F.CZ)); return np.where(f > 0, np.hypot(f, np.maximum(lato, 0)), np.maximum(lato, f))
def morbida(d, k=.0007): return -k * np.log(np.exp(-(d - d.min()) / k).sum()) + d.min() + k * np.log(8)
def risolvi(g, stampa=True):
    """indice e medio avvolgono il vetro, anulare e mignolo si chiudono sotto il fondo, il pollice chiude davanti. Le punte seguono la nocca di mezzo (0,55) come in una mano vera"""
    m = Mano(g); b = json.load(open(os.path.join(CAV, 'ws/presa.json')))['dita']; ris, nubi = {}, {}
    pal = m.V[(m.dom == 'LeftHand')]; kp = cKDTree(pal[:, :2])
    def dal_palmo(P):
        """quanto la punta sta sopra la pelle del palmo (z della mano = verso chi la guarda aperta); negativo = ci entra"""
        o = np.full(len(P), .05); [o.__setitem__(i, P[i, 2] - pal[v, 2].max()) for i, v in enumerate(kp.query_ball_point(P[:, :2], .006)) if len(v)]; return o
    for d, (a0, p0), pesa in (('Index', (62, 48), 1.), ('Middle', (66, 62), 1.), ('Ring', (72, 84), .35), ('Pinky', (66, 82), .25)):
        lat = b[f'LeftHand{d}1'][1:]; do = m.dom[m.fi[d]]; altre = np.concatenate(list(nubi.values())) if nubi else None
        def pose(x): return m.posa(d, [(x[0], lat[0], lat[1]), (x[1], 0, 0), (x[2], 0, 0)])[1]
        def res(x):
            P = pose(x); h = m.manico(P); r = []
            for k, w in ((1, .5), (2, 1.), (3, 1.)): e = (morbida(h[do == f'LeftHand{d}{k}']) + .0012) * 1000; r.append((2.5 if e < 0 else w * pesa) * e)
            e = (morbida(dal_palmo(P[(do == f'LeftHand{d}3') | (do == f'LeftHand{d}2')])) - .0010) * 1000; r.append(4. * min(e, 0) + .5 * max(min(e, 12), 0) * (1 - pesa)); return np.array(r + [.08 * (x[0] - a0), .08 * (x[1] - p0), .30 * (x[2] - .55 * x[1])])
        q = min((least_squares(res, (a0 + u, p0 + v, .55 * (p0 + v)), bounds=([20, 30, 5], [92, 105, 70]), diff_step=.006, max_nfev=80) for u in (-8, 0, 6) for v in (-16, -6, 4)), key=lambda q: q.cost); x = q.x; P = pose(x); nubi[d] = P; ris[f'{d}1'], ris[f'{d}2'], ris[f'{d}3'] = [x[0], *lat], [x[1], 0, 0], [x[2], 0, 0]
        if stampa: h = m.manico(P); print(d, x.round(0), 'vuoto dal vetro mm', [round(1000 * float(h[do == f'LeftHand{d}{k}'].min()), 1) for k in (1, 2, 3)], 'dal palmo', round(1000 * float(dal_palmo(P[do == f'LeftHand{d}3']).min()), 1))
    ii, Pi, _ = m.posa('Index', [ris[f'Index{k}'] for k in (1, 2, 3)]); im, Pm, _ = m.posa('Middle', [ris[f'Middle{k}'] for k in (1, 2, 3)]); dita = np.concatenate([Pi, Pm]); kd = cKDTree(dita); t0 = [b['LeftHandThumb1'][i] for i in (0, 1, 2)] + [b['LeftHandThumb2'][0], b['LeftHandThumb3'][0]]; do = m.dom[m.fi['Thumb']]; cen = Pi[m.dom[ii] == 'LeftHandIndex3'].mean(0) * .5 + Pm[m.dom[im] == 'LeftHandMiddle3'].mean(0) * .5
    pt = lambda x: m.posa('Thumb', [(x[0], x[1], x[2]), (x[3], 0, 0), (x[4], 0, 0)])[1]
    def rt(x):
        P = pt(x); h = m.manico(P); v = kd.query(P)[0]; r = []
        for k in (2, 3): q = do == f'LeftHandThumb{k}'; e = (morbida(h[q]) + .0004) * 1000; r.append((4. if e < 0 else 1.) * e)
        e = (np.sort(v[do == 'LeftHandThumb3'])[:4].mean() - .004) * 1000; r.append(2. * min(e, 0)); r.append(.05 * 1000 * np.linalg.norm(P[do == 'LeftHandThumb3'].mean(0) - cen)); return np.array(r + list(.05 * (x - t0)))
    best = min((least_squares(rt, np.array(t0) + s, bounds=([-35, -50, -45, -5, -5], [50, 50, 45, 65, 70]), diff_step=.004, max_nfev=80) for s in ([0, 0, 0, 0, 0], [10, 10, 5, 10, -20], [-10, -10, -5, 10, -10])), key=lambda q: q.cost); x = best.x; ris.update(Thumb1=list(x[:3]), Thumb2=[x[3], 0, 0], Thumb3=[x[4], 0, 0])
    if stampa: P = pt(x); h = m.manico(P); print('Thumb', x.round(0), 'vuoto dal vetro mm', [round(1000 * float(h[do == f'LeftHandThumb{k}'].min()), 1) for k in (1, 2, 3)], 'dalle dita', round(1000 * float(kd.query(P)[0].min()), 1)); h = m.manico(pal); q = (dita - m.pp) @ m.pR; print('palmo nel vetro mm', round(1000 * h.min(), 1), '; l\'indice arriva a', round(1000 * q[:, 1].max(), 1), 'mm dal centro del corpo, la bocca e\' a', round(1000 * (.0655 - F.CZ), 1))
    return ris
CAV = F.CAV
def calcola():
    g = {p.nome: p for p in IO.leggi('braccia')}['bra_guanto']; d = BP.dita(risolvi(g)); b = json.load(open(os.path.join(CAV, 'ws/presa.json')))['dita']; o = dict(dita=d, in_piu={k: [round(v[i] - b[k][i], 1) for i in range(3)] for k, v in d.items()}); json.dump(o, open(VIA + '.tmp', 'w'), indent=1); os.replace(VIA + '.tmp', VIA); return o
if __name__ == '__main__':
    o = calcola()
    for d in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'): print(d, 'dalla presa della spada:', [o['in_piu'][f'LeftHand{d}{k}'] for k in (1, 2, 3)])
