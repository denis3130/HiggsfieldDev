# stoffe_posa.py: la posa come nel gioco: le stesse regole di gioco/js/molle.js (catene di Manto e Gonna, capsule del corpo), fermate all'equilibrio. posa('corsa') -> dizionario per vedi/incastri
import numpy as np, os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import vedi as VD, scheletro as SC
from lamiera import nz
TIPI = dict(Manto=(5, 1.7), Gonna=(15, 3.2)); CORPO = [('Hips', 'Spine', .185), ('Spine', 'neck', .17), ('LeftUpLeg', 'LeftLeg', .115), ('RightUpLeg', 'RightLeg', .115), ('LeftLeg', 'LeftFoot', .085), ('RightLeg', 'RightFoot', .085)]
CORSA = dict(corsa=5.0, scatto=8., cammina=1.6, affondo=1.5)
def _q(R):
    from scipy.spatial.transform import Rotation as Ro; return Ro.from_matrix(R).as_quat()
def _tra(a, b): a, b = nz(a), nz(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
def posa(nome, extra=None, passi=150):
    import copy; from scipy.spatial.transform import Rotation as Ro
    base = copy.deepcopy(VD._carica_pose()[nome]) if isinstance(nome, str) else copy.deepcopy(nome); S = VD.scheletro(); G = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); M = VD.matrici_posa(base); W = {n: G @ M[n] @ G.T for n in ('Hips', 'Spine', 'neck', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot')}; pos = lambda n: W[n][:3, :3] @ S['P'][n] + W[n][:3, 3]; caps = [(pos(a), pos(b), r) for a, b, r in CORPO]; v = np.array([0, 0, CORSA.get(nome, 0.) if isinstance(nome, str) else 0.]); av = W['Hips'][:3, :3] @ [0, 0, 1.]; v = np.linalg.norm(v) * nz(av * [1, 0, 1]); cat = {}
    for n in S['nomi']:
        if n[:5] in ('Manto', 'Gonna') and '_' in n: k, i = n.split('_'); cat.setdefault(k, []).append(n)
    A = W['Hips'][:3, :3]; yaw = math.atan2(av[0], av[2]); Ry = Ro.from_euler('y', yaw).as_matrix(); Rp = Ro.from_rotvec(Ro.from_matrix(Ry.T @ A).as_rotvec() * .2).as_matrix(); Rf = Ry @ Rp; C = {}
    for k, ns in cat.items():
        P = np.array([S['P'][n] for n in ns]); d = np.diff(P, axis=0); d = np.r_[d, [nz(S['R'][ns[-1]][:, 1]) * np.linalg.norm(d[-1])]]; r0 = A @ P[0] + W['Hips'][:3, 3]; f = r0 + np.cumsum(d @ Rf.T, 0); C[k] = dict(ns=ns, d=d, l=np.linalg.norm(d, axis=1), r0=r0, f=f, p=f.copy(), v=np.zeros_like(f), tipo=k[:5])
    h = 1 / 60; coppie = []
    for tipo, giro in (('Manto', False), ('Gonna', True)):
        ks = sorted(k for k in C if k.startswith(tipo)); cc = list(zip(ks, ks[1:])) + ([(ks[-1], ks[0])] if giro and ks else [])
        for a, b in cc:
            for i in range(min(len(C[a]['ns']), len(C[b]['ns']))): coppie.append((a, b, i, np.linalg.norm(C[a]['f'][i] - C[b]['f'][i])))
    def catena(c):
        q = c['r0']
        for i in range(len(c['l'])): c['p'][i] = q + nz(c['p'][i] - q) * c['l'][i]; q = c['p'][i]
    for _ in range(passi):
        for c in C.values():
            rig, aria = TIPI[c['tipo']]; k = 1 - math.exp(-rig * h); q = c['p'].copy(); c['p'] = c['p'] + c['v'] * math.exp(-aria * h) * .9 + np.array([0, -9.8, 0]) * h * h - v * aria * h * h
            for i in range(len(c['l'])): c['p'][i] += (c['f'][i] - c['p'][i]) * k / (1 + .55 * i)
            catena(c); c['q'] = q
        for g in range(3):
            for a, b, i, l in coppie:
                e = C[b]['p'][i] - C[a]['p'][i]; d = np.linalg.norm(e); x = (d - l) / d * .45
                if x > 0 or x < -.2: C[a]['p'][i] += e * x; C[b]['p'][i] -= e * x
            for c in C.values():
                for i in range(len(c['l'])):
                    for a, b, r in caps:
                        u = b - a; t = np.clip((c['p'][i] - a) @ u / (u @ u), 0, 1); e = c['p'][i] - a - u * t; d = np.linalg.norm(e)
                        if d < r: c['p'][i] += e * (r - d) / d
                    c['p'][i][1] = max(c['p'][i][1], .02)
                catena(c)
        for c in C.values(): c['v'] = c['p'] - c['q']
    Q = base.setdefault('_quat', {}) if '_quat' in base else base.setdefault('_quat', {})
    for c in C.values():
        q = c['r0']; Rg = A @ S['R']['Hips']; Rg0 = S['R']['Hips']
        for i, n in enumerate(c['ns']): D = _tra(Rg @ Rg0.T @ c['d'][i], c['p'][i] - q); Rn = D @ Rg @ Rg0.T @ S['R'][n]; Q[n] = _q(Rg.T @ Rn); Rg, Rg0 = Rn, S['R'][n]; q = c['p'][i]
    return base
