import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import json, math, numpy as np, scheletro as SC, lamiera as L, vedi as VV, cv2
S = SC.costruisci(); CAV = os.path.dirname(os.path.dirname(QUI))
def dita(k=1.):
    d = json.load(open(CAV + '/ws/presa.json'))['dita']; return {n: [x * k for x in g] for n, g in d.items()}
def posa(nome, mani='presa'):
    p = dict(VV._carica_pose()[nome]) if isinstance(nome, str) else dict(nome or {}); q = p['_quat'] = dict(p.get('_quat', {})); [q.pop(n) for n in list(q) if 'Hand' in n and n[-1] in '123']; [q.pop(n, None) for n in ('PresaD', 'PresaS')]
    d = dita(1.0); r = dita(.40); p.update({n: (d if n.startswith('Right') or mani == 'due' else r)[n] for n in d}); return p
def manico(lato='Right', da=-.105, a=.115):
    b = json.load(open(CAV + '/ws/presa.json'))['presa'][lato]; H, o = S['R'][lato + 'Hand'], S['P'][lato + 'Hand']; R = H @ np.array(b['R']); q = o + H @ np.array(b['p']); th = np.linspace(0, 2 * np.pi, 20, endpoint=False); t = np.linspace(da, a, 14)
    P = q + t[:, None, None] * R[:, 1] + (.0120 * np.cos(th))[None, :, None] * R[:, 0] + (.0150 * np.sin(th))[None, :, None] * R[:, 2]; P = SC.g2b(P); A = SC.g2b(q); ax = SC.g2b(R[:, 1]); p = L.piastra(P, chiuso_u=True, fuori=lambda P: A + ax * ((P - A) @ ax)[..., None], interno=0, mat='legno', nome='manico' + lato); return p.osso('Spada' if lato == 'Right' else lato + 'Hand')
def viste(lato, posa_=None, alto=.21, spost=0.):
    n = lato + 'Hand'; b = json.load(open(CAV + '/ws/presa.json'))['presa'][lato]; H = SC.g2b(S['R'][n].T).T; o = SC.g2b(S['P'][n]); c = o + H @ np.array(b['p']) - H[:, 1] * spost
    if posa_ is not None: A = VV.matrici_posa(posa_)[n]; c = A[:3, :3] @ c + A[:3, 3]; H = A[:3, :3] @ H
    s = 1 if lato == 'Left' else -1; Z = H[:, 2] * -s; X = H[:, 0]; Y = H[:, 1]              # dorso = -Z a sinistra
    Z = -H[:, 2] if lato == 'Left' else H[:, 2]
    o = []
    for nome, v in (('dorso', Z), ('palmo', -Z), ('indice', -X), ('mignolo', X), ('dita', Y), ('tre quarti', Z + Y * .8 - X * .6), ('palmo indice', -Z - X * .9 + Y * .3), ('dorso polso', Z - Y * .6 + X * .5)):
        v = v / np.linalg.norm(v); o.append(dict(az=math.degrees(math.atan2(v[0], -v[1])), el=max(-84, min(84, math.degrees(math.asin(v[2])))), centro=tuple(c), alto=alto, nome=nome))
    return o
def clip(nome, posa_):
    """posa ferma come clip di glb (per guarda.mjs)"""
    from scipy.spatial.transform import Rotation as Ro
    M = VV.matrici_posa(posa_ or {}); G = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]); R, P, Q, T = {}, {}, {}, {}
    for n in S['nomi']: A = M[n]; Ag = G @ A[:3, :3] @ G.T; R[n] = Ag @ S['R'][n]; P[n] = Ag @ S['P'][n] + G @ A[:3, 3]
    for n in S['nomi']: g = S['genitore'][n]; L_ = R[n] if g is None else R[g].T @ R[n]; Q[n] = np.tile(Ro.from_matrix(L_).as_quat(), (2, 1)); T[n] = np.tile(P[n] if g is None else R[g].T @ (P[n] - P[g]), (2, 1))
    return dict(nome=nome, fps=1, Q=Q, pos=T)
def tre(via, uscita, viste_, w=480, h=480, k=4, notte=0):
    """via: glb in prove/; viste in coordinate Blender (+ clip)"""
    import subprocess
    v = [dict(x, centro=[x['centro'][0], x['centro'][2], -x['centro'][1]]) for x in viste_]; print(subprocess.run(['node', 'banco/guarda.mjs', '/prove/' + via, 'prove/' + uscita, json.dumps(v), json.dumps(dict(notte=notte, w=w, h=h, k=k, senzaTerra=1))], cwd=CAV, capture_output=True, text=True).stdout[-300:])
