# braccia_presa.py: la mano GUANTATA chiusa davvero sull'impugnatura (ovale 3,0 x 2,4 cm). Riscrive solo le flessioni ("dita") di ws/presa.json; il centro della presa resta com'è.
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import json, math, numpy as np
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
import scheletro as SC, lamiera as L, corpo as C
EA, EB = .0123, .0152                                             # semiassi: spessore (X della presa), verso il filo (Z della presa)
def rot(g):
    a = np.radians(g); cx, sx, cy, sy, cz, sz = math.cos(a[0]), math.sin(a[0]), math.cos(a[1]), math.sin(a[1]), math.cos(a[2]), math.sin(a[2])
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
class Mano:
    """sinistra; punti nel riferimento della mano"""
    def __init__(s, g):
        S = SC.costruisci(); s.S = S; s.H = S['R']['LeftHand']; s.o = S['P']['LeftHand']; s.V = (SC.b2g(g.V) - s.o) @ s.H; s.W = {k: w for k, w in g.W.items() if 'Hand' in k and k != 'LeftHand'}; s.w0 = 1 - sum(s.W.values()); f = [q for x in g.F for q in ((x[0], x[1], x[2]),) + (((x[0], x[2], x[3]),) if len(x) == 4 else ())]; s.F = np.array(f)
        b = json.load(open(os.path.join(os.path.dirname(os.path.dirname(QUI)), 'ws/presa.json')))['presa']['Left']; s.pR, s.pp = np.array(b['R']), np.array(b['p']); s.dom = np.array(['LeftHand'] + list(s.W))[np.argmax(np.stack([s.w0] + list(s.W.values())), 0)]
        s.fi = {d: np.where(np.maximum.reduce([s.W[f'LeftHand{d}{k}'] for k in (1, 2, 3)]) > .02)[0] for d in C.DITA}
    def mat(s, d, g):
        """matrici (R,t) nel riferimento della mano per le tre falangi; g = 3 terne di gradi"""
        o = []; Rg = np.eye(3); tg = np.zeros(3); Rp, pp = np.eye(3), np.zeros(3)                                   # genitore: a riposo Rp0
        Rw, pw = np.eye(3), np.zeros(3); R0p, p0p = np.eye(3), np.zeros(3)
        for k in (1, 2, 3):
            n = f'LeftHand{d}{k}'; R0 = s.H.T @ s.S['R'][n]; p0 = (s.S['P'][n] - s.o) @ s.H; loc = R0p.T @ R0 @ rot(g[k - 1]); pw = pw + Rw @ (R0p.T @ (p0 - p0p)); Rw = Rw @ loc; A = Rw @ R0.T; o.append((A, pw - A @ p0)); R0p, p0p = R0, p0
        return o
    def posa(s, d, g):
        i = s.fi[d]; V = s.V[i]; m = s.mat(d, g); ws = [s.W[f'LeftHand{d}{k}'][i] for k in (1, 2, 3)]; r = V * (1 - sum(ws))[:, None]
        for (A, t), w in zip(m, ws): r = r + w[:, None] * (V @ A.T + t)
        return i, r, m
    def manico(s, P):
        q = (P - s.pp) @ s.pR; x, z = q[:, 0], q[:, 2]; f = np.sqrt((x / EA) ** 2 + (z / EB) ** 2) + 1e-9; gr = np.hypot(x / EA ** 2, z / EB ** 2) / f; return (f - 1) / gr * np.where(f < 1, 1, 1)
def risolvi(g, stampa=True):
    m = Mano(g); D = C.DITA[1:]; pri = np.array([[50, 60, 32], [55, 62, 34], [55, 60, 34], [50, 55, 34]], float); X = m.S['R']; ris = {}
    base = np.array([[0, 0]] * 4, float); x0 = np.c_[pri, base].ravel()
    def pose(x): x = x.reshape(4, 5); return [m.posa(d, [(x[i, 0], x[i, 4], x[i, 3]), (x[i, 1], 0, 0), (x[i, 2], 0, 0)]) for i, d in enumerate(D)]
    smin = lambda d, k=.0007: -k * np.log(np.exp(-(d - d.min()) / k).sum()) + d.min() + k * math.log(8)
    def res(x):
        r = []; po = pose(x); cen = []
        for i, d in enumerate(D):
            idx, P, M = po[i]; dist = m.manico(P); do = m.dom[idx]
            for k in (1, 2, 3): q = dist[do == f'LeftHand{d}{k}']; e = (.5 * (q.min() + np.sort(q)[:5].mean()) - .0003) * 1000; r.append((.5 if k == 1 and e > 0 else 4.0 if e < 0 else 1.6) * e)
            cen.append([P[do == f'LeftHand{d}{k}'].mean(0) for k in (1, 2, 3)])
        for i in range(3):                                        # dita accostate: i centri delle falangi a una larghezza di dito
            for k in (1, 2): a, b = cen[i][k], cen[i + 1][k]; ax = m.pR[:, 1]; r.append(.55 * 1000 * (abs((a - b) @ ax) - [.0192, .0190, .0176][i]))
        q = x.reshape(4, 5); r += list(.010 * (q[:, :3] - pri).ravel()) + list(.04 * q[:, 3:].ravel()); return np.array(r)
    lo = np.tile([15, 25, 2, -18, -18], 4).astype(float); hi = np.tile([88, 98, 62, 18, 18], 4).astype(float); q = least_squares(res, x0, bounds=(lo, hi), diff_step=.004, max_nfev=60); x = q.x.reshape(4, 5); po = pose(q.x)
    for i, d in enumerate(D):
        ris[f'{d}1'] = [x[i, 0], x[i, 4], x[i, 3]]; ris[f'{d}2'] = [x[i, 1], 0, 0]; ris[f'{d}3'] = [x[i, 2], 0, 0]
        if stampa: di = m.manico(po[i][1]); do = m.dom[po[i][0]]; print(d, x[i].round(0), 'vuoto mm', [round(1000 * float(di[do == f'LeftHand{d}{k}'].min()), 1) for k in (1, 2, 3)])
    # pollice: chiude davanti all'indice; la polpa tocca la seconda falange dell'indice (o il medio), la prima falange il manico
    ii, Pi, _ = po[0]; im, Pm, _ = po[1]; allP = np.concatenate([Pi, Pm]); nn = []
    def norm(P, idx): V = m.V.copy(); V[idx] = P; q = V[m.F]; n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); o = np.zeros_like(V); [np.add.at(o, m.F[:, k], n) for k in range(3)]; o = o[idx]; return o / (np.linalg.norm(o, axis=1, keepdims=True) + 1e-12)
    allN = np.concatenate([norm(Pi, ii), norm(Pm, im)]); kt = cKDTree(allP)
    def sd(P): d, j = kt.query(P, k=3); return np.where(((P[:, None] - allP[j]) * allN[j]).sum(2).mean(1) < 0, -1, 1) * d.min(1) if 0 else ((P[:, None] - allP[j]) * allN[j]).sum(2).mean(1) * (d[:, 0] < .02) + .03 * (d[:, 0] >= .02)
    pt = lambda x: m.posa('Thumb', [(x[0], x[3], x[4]), (x[1], 0, 0), (x[2], 0, 0)])
    i2 = Pi[m.dom[ii] == 'LeftHandIndex2'].mean(0); i3 = Pi[m.dom[ii] == 'LeftHandIndex3'].mean(0)
    pal = m.V[:, 2].mean()
    def rt(x):
        idx, P, M = pt(x); do = m.dom[idx]; h = m.manico(P); s = sd(P); r = []
        for k, bersaglio in ((2, .0010), (3, .0010)): q = np.minimum(h, s)[do == f'LeftHandThumb{k}']; r.append(1.6 * 1000 * ((.5 * q.min() + .5 * np.sort(q)[:5].mean()) - bersaglio * .4))
        c3 = P[do == 'LeftHandThumb3'].mean(0); r.append(.10 * 1000 * np.linalg.norm(c3 - (i2 * .55 + i3 * .45 + (c3 - (i2 * .55 + i3 * .45)) * 0))); return np.array(r + list(.022 * (x - np.array([5, 35, 30, 0, 0]))))
    best = None
    for s0 in ([5, 35, 30, 0, 0], [20, 45, 20, 10, 10], [10, 30, 40, -20, -15], [0, 50, 40, 20, -20], [0, 40, 30, -25, 20]):
        t = least_squares(rt, s0, bounds=([-35, -5, -5, -50, -45], [50, 65, 70, 50, 45]), diff_step=.004, max_nfev=60)
        if best is None or t.cost < best.cost: best = t
    x = best.x; ris.update(Thumb1=[x[0], x[3], x[4]], Thumb2=[x[1], 0, 0], Thumb3=[x[2], 0, 0]); idx, P, _ = pt(x); do = m.dom[idx]
    if stampa: print('Thumb', x.round(0), 'costo', round(best.cost, 2), 'manico', [round(1000 * float(m.manico(P)[do == f'LeftHandThumb{k}'].min()), 1) for k in (1, 2, 3)], 'dita', [round(1000 * float(sd(P)[do == f'LeftHandThumb{k}'].min()), 1) for k in (1, 2, 3)]); h = m.manico(m.V[m.dom == 'LeftHand']); print('palmo-manico mm', round(1000 * h.min(), 1))
    return ris
def dita(ris):
    o = {}
    for n, g in ris.items(): o['LeftHand' + n] = [round(float(v), 2) for v in g]; o['RightHand' + n] = [round(float(g[0]), 2), round(float(-g[1]), 2), round(float(-g[2]), 2)]
    return o
def scrivi(d): f = os.path.join(os.path.dirname(os.path.dirname(QUI)), 'ws/presa.json'); j = json.load(open(f)); j['dita'] = d; json.dump(j, open(f + '.tmp', 'w'), indent=1); os.replace(f + '.tmp', f)
if __name__ == '__main__':
    import braccia as B; d = dita(risolvi(B.guanto())); scrivi(d); print('scritto ws/presa.json')
