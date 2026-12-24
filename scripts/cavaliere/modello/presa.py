# presa.py: la mano chiusa davvero sull'impugnatura. Calcola gli angoli delle dita e la posizione della presa (osso PresaD/PresaS) una volta per tutti.
# Uscita: ws/presa.json {dita:{osso:[gx,gy,gz] gradi nel riferimento dell'osso}, presa:{R:3x3, p:[3]} nel riferimento della mano}. Impugnatura ovale 3.1 x 2.5 cm.
import json, os, math
import numpy as np
from scipy.optimize import least_squares
import scheletro as SC, corpo as C
from raggi import Raggi
S = SC.costruisci(); CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); RHO = .0142; CUOIO = .0016      # raggio medio dell'impugnatura, spessore del guanto
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def prepara(L):
    l = 'L' if L == 'Left' else 'R'; H = S['R'][L + 'Hand']; o = S['P'][L + 'Hand']; loc = lambda p: H.T @ (np.asarray(p) - o); d = S['dati']; V = SC.b2g(d['V']); F = d['F'][d['G'] == d['nid']['body']]; R = Raggi(V, F); dita = {}
    for i, dn in enumerate(C.DITA):
        os_ = [f'{L}Hand{dn}{k}' for k in (1, 2, 3)]; P = [S['P'][x] for x in os_] + [S['J'][f'finger{i+1}-3.{l}____tail']]; Rl = [H.T @ S['R'][os_[0]], S['R'][os_[0]].T @ S['R'][os_[1]], S['R'][os_[1]].T @ S['R'][os_[2]]]; off = [loc(P[0])] + [S['R'][os_[k]].T @ (P[k + 1] - P[k]) for k in range(3)]; r = []
        for k in range(3):                                                        # spessore verso il palmo, misurato sulla carne
            m = (P[k] + P[k + 1]) / 2; Z = S['R'][os_[k]][:, 2]; pal = H[:, 2] * (1 if L == 'Left' else -1); v = Z if Z @ pal > 0 else -Z; t = R.distanza([m], [v], .03)[0]; r.append(float(t if np.isfinite(t) else .008))
        dita[dn] = dict(ossa=os_, Rl=Rl, off=off, r=r)
    return dita
def catena(f, ang, base=(0, 0)):
    """punti (4,3) nel riferimento della mano con le flessioni ang; base = apertura e torsione della prima falange"""
    R = f['Rl'][0] @ ry(base[1]) @ rz(base[0]) @ rx(ang[0]); p = f['off'][0]; o = [p, p + R @ f['off'][1]]; Rk = [R]
    for k in (1, 2): R = R @ f['Rl'][k] @ rx(ang[k]); o.append(o[-1] + R @ f['off'][k + 1]); Rk.append(R)
    return np.array(o), Rk
def risolvi(L='Right'):
    D = prepara(L); s = 1 if L == 'Left' else -1                                    # palmo = +Z a sinistra, -Z a destra
    def pezzi(x):
        a = np.array([-1, x[2], s * x[3]]); a /= np.linalg.norm(a); c = np.array([.045, x[0], s * x[1]]); return c, a, x[4:16].reshape(4, 3), x[16:21]
    dist = lambda p, c, a: np.linalg.norm((p - c) - ((p - c) @ a) * a)
    def res(x):
        c, a, fl, th = pezzi(x); r = []
        for i, dn in enumerate(C.DITA[1:]):
            f = D[dn]; P, _ = catena(f, fl[i])
            for k in range(3):
                for u in (.35, .75): r.append(40 * (dist(P[k] * (1 - u) + P[k + 1] * u, c, a) - (RHO + f['r'][k] + CUOIO)) * (.35 if k == 0 else 1))
            r += list(.012 * (np.degrees(fl[i]) - np.array([[52, 62, 30], [56, 64, 32], [58, 62, 32], [60, 58, 32]][i])) * .25)
        f = D['Thumb']; P, _ = catena(f, th[:3], th[3:5]); 
        for k, u in ((1, .6), (2, .3), (2, .8)): r.append(40 * (dist(P[k] * (1 - u) + P[k + 1] * u, c, a) - (RHO + f['r'][k] + CUOIO)))
        # il pollice chiude davanti a indice e medio, dall'altra parte dell'impugnatura
        ind, _ = catena(D['Index'], fl[0]); md, _ = catena(D['Middle'], fl[1]); r.append(18 * max(0, .0165 - np.linalg.norm(P[3] - ind[2]))); r.append(18 * max(0, .0165 - np.linalg.norm(P[3] - md[2]))); r.append(6 * ((P[3] - c) @ a - .012)); r += list(.25 * th[:3] * .3) + list(.5 * th[3:5])
        r.append(8 * (x[1] - .031)); r.append(4 * (x[0] - .078)); r += [2.0 * (x[2] - .16), 2.0 * (x[3] - .06)]; return np.array(r)
    x0 = np.r_[.078, .031, .16, .06, np.radians(np.tile([52, 62, 30], 4)), np.radians([12, 25, 25]), 0, 0]; lo = np.r_[.06, .018, -.1, -.2, np.radians(np.tile([10, 20, 5], 4)), np.radians([-25, -10, -10]), -.6, -.9]; hi = np.r_[.095, .045, .45, .3, np.radians(np.tile([88, 100, 62], 4)), np.radians([50, 60, 75]), .6, .9]
    q = least_squares(res, x0, bounds=(lo, hi), max_nfev=400); c, a, fl, th = pezzi(q.x); ris = {}
    for i, dn in enumerate(C.DITA[1:]):
        P, _ = catena(D[dn], fl[i]); print(f'{dn:7s} flessioni {np.degrees(fl[i]).round(0)}  vuoto mm', [round(1000 * (dist(P[k] * .4 + P[k + 1] * .6, c, a) - RHO - D[dn]['r'][k] - CUOIO), 1) for k in range(3)])
        for k in range(3): ris[D[dn]['ossa'][k]] = [round(float(np.degrees(fl[i][k])), 2), 0, 0]
    P, Rk = catena(D['Thumb'], th[:3], th[3:5]); print('Thumb ', np.degrees(th).round(0), 'vuoto mm', [round(1000 * (dist(P[k] * .4 + P[k + 1] * .6, c, a) - RHO - D['Thumb']['r'][k] - CUOIO), 1) for k in (1, 2)])
    # la prima falange del pollice: apertura, torsione, flessione -> angoli x,y,z nell'ordine usato da vedi (Rz Ry Rx)
    M = ry(th[4]) @ rz(th[3]) @ rx(th[0]); gy = math.asin(-np.clip(M[2, 0], -1, 1)); gx = math.atan2(M[2, 1], M[2, 2]); gz = math.atan2(M[1, 0], M[0, 0]); ris[D['Thumb']['ossa'][0]] = [round(math.degrees(v), 2) for v in (gx, gy, gz)]
    for k in (1, 2): ris[D['Thumb']['ossa'][k]] = [round(float(np.degrees(th[k])), 2), 0, 0]
    # centro della presa a metà delle nocche; Y lungo la lama (dal lato dell'indice), Z verso il filo (in avanti, dalla parte delle nocche)
    n1, n4 = catena(D['Index'], fl[0])[0], catena(D['Pinky'], fl[3])[0]; m = (n1[1] + n4[1]) / 2; c0 = c + a * ((m - c) @ a); Y = a; Z = np.array([0, 1., 0]); Z = Z - Y * (Z @ Y); Z /= np.linalg.norm(Z); X = np.cross(Y, Z); return ris, dict(R=np.stack([X, Y, Z], 1).round(5).tolist(), p=c0.round(5).tolist()), q.cost
if __name__ == '__main__':
    o = dict(dita={}, presa={}); 
    for L in ('Right', 'Left'): print(L); a, b, c = risolvi(L); print('costo', round(c, 4), 'centro', b['p'], 'lama', np.array(b['R'])[:, 1].round(2)); o['dita'].update(a); o['presa'][L] = b
    json.dump(o, open(os.path.join(CAV, 'ws/presa.json'), 'w'), indent=1)
    from vedi import vedi, matrici_posa; import lamiera as LA
    pz = []; posa = dict(o['dita'])
    for L in ('Right', 'Left'):
        H, p = S['R'][L + 'Hand'], S['P'][L + 'Hand']; b = o['presa'][L]; R = H @ np.array(b['R']); q = p + H @ np.array(b['p']); t = np.linspace(-.11, .12, 24)[:, None]; T = LA.tubo(SC.g2b(q + R[:, 1] * t), RHO, 16, mat='cuoio', nome='man' + L).osso(L + 'Hand'); la = LA.tubo(SC.g2b(q + R[:, 1] * np.linspace(.12, .40, 8)[:, None] ), .012, 4, mat='lama', nome='lama' + L).osso(L + 'Hand'); pz += [T, la]
    M = SC.g2b(S['P']['RightHand'] + S['R']['RightHand'] @ np.array(o['presa']['Right']['p'])); dor = S['R']['RightHand'][:, 2]; az = math.degrees(math.atan2(dor[0], dor[2])); A = [dict(az=az + d, el=e, centro=tuple(M), alto=.24, nome=n) for d, e, n in ((0, 10, 'dorso'), (180, 10, 'palmo'), (90, 10, 'fianco'), (-90, 10, 'fianco 2'), (150, 50, 'sopra'))]
    vedi(pz, 'prove/presa.png', A, posa=posa, w=380, h=380); M = SC.g2b(S['P']['LeftHand'] + S['R']['LeftHand'] @ np.array(o['presa']['Left']['p'])); vedi(pz, 'prove/presa_s.png', [dict(v, az=-v['az'], centro=tuple(M)) for v in A], posa=posa, w=380, h=380)
