# ritara.py: porta mosse registrate (CMU, 100STYLE) e la libreria UAL (Quaternius, CC0) sullo scheletro del cavaliere.
# Idea: nella posa di riposo della fonte (T) ogni osso ha una terna anatomica (direzione, asse secondario); la mia, nella posa ad A, ne ha una uguale.
# Allineate le terne una volta sola, l'orientamento nel mondo si copia: R_mio(t) = R_fonte(t) · R_fonte(T)^-1 · Q · R_mio(riposo).
import os, sys, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(QUI); SCR = os.path.dirname(CAV)
sys.path.insert(0, os.path.join(CAV, 'modello'))
import scheletro as SK, glb
from scheletro import nz, terna_yx, terna_y
S = SK.costruisci(); NOMI, PAD, RB, PB = S['nomi'], S['genitore'], S['R'], S['P']
OFF = {n: (RB[PAD[n]].T @ (PB[n] - PB[PAD[n]]) if PAD[n] else PB[n]) for n in NOMI}        # posizione locale a riposo
LOC = {n: (RB[PAD[n]].T @ RB[n] if PAD[n] else RB[n]) for n in NOMI}                         # rotazione locale a riposo
DITA = [n for n in NOMI if 'Hand' in n and n[-1].isdigit()]

MAPPE = {
 'cmu': dict(Hips='root', Spine02='lowerback', Spine01='upperback', Spine='thorax', neck='lowerneck', Head='head', LeftShoulder='lclavicle', LeftArm='lhumerus', LeftForeArm='lradius', LeftHand='lhand', RightShoulder='rclavicle', RightArm='rhumerus', RightForeArm='rradius', RightHand='rhand',
   LeftUpLeg='lfemur', LeftLeg='ltibia', LeftFoot='lfoot', LeftToeBase='ltoes', RightUpLeg='rfemur', RightLeg='rtibia', RightFoot='rfoot', RightToeBase='rtoes'),
 'stile': dict(Hips='Hips', Spine02='Chest', Spine01='Chest2', Spine='Chest4', neck='Neck', Head='Head', LeftShoulder='LeftCollar', LeftArm='LeftShoulder', LeftForeArm='LeftElbow', LeftHand='LeftWrist', RightShoulder='RightCollar', RightArm='RightShoulder', RightForeArm='RightElbow', RightHand='RightWrist',
   LeftUpLeg='LeftHip', LeftLeg='LeftKnee', LeftFoot='LeftAnkle', LeftToeBase='LeftToe', RightUpLeg='RightHip', RightLeg='RightKnee', RightFoot='RightAnkle', RightToeBase='RightToe'),
}
_U = dict(Hips='DEF-hips', Spine02='DEF-spine.001', Spine01='DEF-spine.002', Spine='DEF-spine.003', neck='DEF-neck', Head='DEF-head')
for L, l in (('Left', 'L'), ('Right', 'R')):
    _U.update({L + 'Shoulder': f'DEF-shoulder.{l}', L + 'Arm': f'DEF-upper_arm.{l}', L + 'ForeArm': f'DEF-forearm.{l}', L + 'Hand': f'DEF-hand.{l}', L + 'UpLeg': f'DEF-thigh.{l}', L + 'Leg': f'DEF-shin.{l}', L + 'Foot': f'DEF-foot.{l}', L + 'ToeBase': f'DEF-toe.{l}'})
    for d, u in (('Thumb', 'thumb'), ('Index', 'f_index'), ('Middle', 'f_middle'), ('Ring', 'f_ring'), ('Pinky', 'f_pinky')):
        for k in (1, 2, 3): _U[f'{L}Hand{d}{k}'] = f'DEF-{u}.0{k}.{l}'
MAPPE['ual'] = _U
FIGLIO = {'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot', 'LeftFoot': 'LeftToeBase', 'RightFoot': 'RightToeBase'}

def slerp(a, b, t):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); d = (a * b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.clip(np.abs(d), 0, 1); th = np.arccos(d); s = np.sin(th); t = np.asarray(t, float)[..., None] if np.ndim(t) else t
    k = s > 1e-5; q = np.where(k, (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.where(k, s, 1), (1 - t) * a + t * b); return q / np.linalg.norm(q, axis=-1, keepdims=True)
def mescola(Ra, Rb_, t): return glb.mat(slerp(glb.quat(Ra), glb.quat(Rb_), t))
def rot(asse, a):
    """matrici di rotazione attorno a un asse (…,3) di a radianti (…)"""
    a = np.asarray(a, float); asse = np.asarray(asse, float); asse = asse / np.maximum(np.linalg.norm(asse, axis=-1, keepdims=True), 1e-12); q = np.concatenate([asse * np.sin(a / 2)[..., None], np.broadcast_to(np.cos(a / 2)[..., None], asse.shape[:-1] + (1,)) if asse.ndim > 1 else np.cos(a / 2)[..., None]], -1) if asse.ndim > 1 or a.ndim == 0 else np.concatenate([asse[None] * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], -1)
    return glb.mat(q)

class Fonte:
    """legge una fonte e dà gli orientamenti nel mondo (T,3,3) e le posizioni (T,3) di ogni giunto"""
    _cache = {}
    def __init__(s, tipo, via, clip=None):
        s.tipo = tipo; j, acc = Fonte._cache.get(via) or Fonte._cache.setdefault(via, glb.leggi(via)); N = j['nodes']; s.N = N; s.nome = [n.get('name') for n in N]; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; s.par = par
        an = next((a for a in j['animations'] if a['name'] == clip), None) if clip else j['animations'][0]; assert an, clip
        t = acc(an['samplers'][0]['input'])[:, 0]; T = max(len(acc(c['input'])) for c in an['samplers']); s.t = max((acc(c['input'])[:, 0] for c in an['samplers']), key=len); s.T = T
        q = {}; p = {}
        for c in an['channels']:
            sa = an['samplers'][c['sampler']]; A = acc(sa['output']); tt = acc(sa['input'])[:, 0]; k = c['target']['node']
            if c['target']['path'] == 'rotation': A = glb.continui(np.asarray(A)); q[k] = A if len(A) == T else np.stack([np.interp(s.t, tt, A[:, i]) for i in range(4)], 1); q[k] = q[k] / np.linalg.norm(q[k], axis=1, keepdims=True)
            elif c['target']['path'] == 'translation': p[k] = np.stack([np.interp(s.t, tt, A[:, i]) for i in range(3)], 1)
        s.R, s.P, s.R0, s.P0 = {}, {}, {}, {}
        def loc(i, rip):
            n = N[i]; r = glb.mat(np.array(n.get('rotation', [0, 0, 0, 1.]))); o = np.array(n.get('translation', [0, 0, 0.])); sc = np.array(n.get('scale', [1, 1, 1.]))
            if rip: return r, o, sc[0]
            return (glb.mat(q[i]) if i in q else np.broadcast_to(r, (T, 3, 3))), (p[i] if i in p else np.broadcast_to(o, (T, 3))), sc[0]
        ordine = []; 
        def giu(i): ordine.append(i); [giu(c) for c in N[i].get('children', [])]
        for i in range(len(N)):
            if i not in par: giu(i)
        sR, sP, sS, r0, p0 = {}, {}, {}, {}, {}
        for i in ordine:
            r, o, sc = loc(i, False); a, b, _ = loc(i, True)
            if i in par: g = par[i]; sP[i] = sP[g] + np.einsum('tij,tj->ti', sR[g], o) * sS[g]; sR[i] = sR[g] @ r; sS[i] = sS[g] * sc; p0[i] = p0[g] + r0[g] @ b * sS[g]; r0[i] = r0[g] @ a
            else: sR[i], sP[i], sS[i], r0[i], p0[i] = r, np.array(o), sc, a, b
        K = np.diag([-1., 1, -1]) if tipo == 'ual' else np.eye(3)      # la libreria UAL guarda -Z: si gira di 180 gradi
        for i in ordine: s.R[s.nome[i]], s.P[s.nome[i]], s.R0[s.nome[i]], s.P0[s.nome[i]] = K @ sR[i], sP[i] @ K, K @ r0[i], p0[i] @ K
        s.fps = (T - 1) / (s.t[-1] - s.t[0]) if T > 1 else 30

def allineamenti(f):
    """R_fonte(T)^-1 · Q · R_mio(riposo) per ogni osso mappato"""
    M = MAPPE[f.tipo]; A = {}; P0 = f.P0
    for n in NOMI:
        if n not in M: continue
        src = M[n]; Q = np.eye(3)
        if n in FIGLIO or n.endswith('Hand') or n in DITA:
            L = 'Left' if n.startswith('Left') else 'Right'; s = 1 if L == 'Left' else -1
            if n.endswith('Arm'):                                  # nella T il gomito piega in avanti: asse = direzione x avanti
                ds = nz(P0[M[FIGLIO[n]]] - P0[src]); mio = terna_yx(RB[n][:, 1], RB[n][:, 0]); sr = terna_yx(ds, np.cross(ds, [0, 0, 1])); Q = sr @ mio.T
            elif n.endswith('Hand'):                               # palmo in giù nella T: la fila delle nocche va da indice (avanti) a mignolo (indietro)
                ds = nz(P0[M[n]] - P0[M[L + 'ForeArm']]) if f.tipo != 'ual' else nz(P0[M[L + 'HandMiddle1']] - P0[src]); fila = [0, 0, -1] if f.tipo != 'ual' else nz(P0[M[L + 'HandPinky1']] - P0[M[L + 'HandIndex1']]); Q = terna_yx(ds, fila) @ terna_yx(RB[n][:, 1], RB[n][:, 0]).T
            elif n in DITA:
                k = int(n[-1]); d0 = P0[M[n[:-1] + str(min(k + 1, 3))]] - P0[M[n[:-1] + str(min(k, 2))]]; fila = nz(P0[M[L + 'HandPinky1']] - P0[M[L + 'HandIndex1']]); Q = terna_yx(d0, fila if 'Thumb' not in n else RB[n][:, 0]) @ terna_yx(RB[n][:, 1], fila_mia(L) if 'Thumb' not in n else RB[n][:, 0]).T
            elif n.endswith('Leg'): ds = nz(P0[M[FIGLIO[n]]] - P0[src]); Q = terna_yx(ds, [1, 0, 0]) @ terna_yx(RB[n][:, 1], [1, 0, 0]).T
            elif n.endswith('Foot'):                                # piede piatto in tutte e due le pose: si pareggia solo la direzione della punta
                a = P0[M[FIGLIO[n]]] - P0[src]; b = RB[n][:, 1]; g = np.arctan2(a[0], a[2]) - np.arctan2(b[0], b[2]); Q = rot(np.array([0, 1., 0]), np.array(g))
        elif n.endswith('ToeBase'): Q = np.eye(3)
        A[n] = f.R0[src].T @ Q @ RB[n]
    return A
def fila_mia(L): return RB[L + 'Hand'][:, 0]

def mondo(f, i0=0, i1=None, passo=1, tronco=.45):
    """orientamenti nel mondo del mio scheletro + traiettoria del bacino. tronco: quota della torsione presa dalle lombari (il torace è rigido: porta la corazza)"""
    M = MAPPE[f.tipo]; A = allineamenti(f); sl = slice(i0, i1, passo); R = {n: f.R[M[n]][sl] @ A[n] for n in A}
    R['Spine01'] = R['Spine']; R['Spine02'] = mescola(R['Hips'], R['Spine'], tronco)
    T = len(R['Hips']); k = gamba_mia() / gamba(f); p = f.P[M['Hips']][sl] * k
    # il mio bacino sta sopra le anche di quanto dice il mio scheletro
    an = (f.P[M['LeftUpLeg']][sl] + f.P[M['RightUpLeg']][sl]) / 2 * k; mio = (PB['LeftUpLeg'] + PB['RightUpLeg']) / 2 - PB['Hips']; p = an - np.einsum('tij,j->ti', R['Hips'], mio)
    return R, p, f.fps / passo
def gamba(f): M = MAPPE[f.tipo]; P = f.P0; return np.linalg.norm(P[M['LeftLeg']] - P[M['LeftUpLeg']]) + np.linalg.norm(P[M['LeftFoot']] - P[M['LeftLeg']])
def gamba_mia(): return np.linalg.norm(PB['LeftLeg'] - PB['LeftUpLeg']) + np.linalg.norm(PB['LeftFoot'] - PB['LeftLeg'])

def cinematica(R, p):
    """posizioni nel mondo di tutte le ossa; le ossa senza orientamento seguono il genitore a riposo"""
    P = {}; T = len(p)
    for n in NOMI:
        g = PAD[n]
        if g is None: P[n] = p; R.setdefault(n, np.broadcast_to(RB[n], (T, 3, 3)))
        else:
            P[n] = P[g] + np.einsum('tij,j->ti', R[g], OFF[n])
            if n not in R: R[n] = R[g] @ LOC[n]
    return P

def locali(R):
    return {n: glb.continui(glb.quat(R[n] if PAD[n] is None else np.swapaxes(R[PAD[n]], -1, -2) @ R[n])) for n in NOMI}

def ricampiona(R, p, fps, nuovo=30, i0=None, i1=None):
    T = len(p); t = np.arange(T) / fps; n = max(2, int(round((T - 1) / fps * nuovo)) + 1); u = np.linspace(0, t[-1], n); i = np.minimum((u * fps).astype(int), T - 2); a = np.clip(u * fps - i, 0, 1)
    return {k: glb.mat(slerp(glb.quat(v[i]), glb.quat(v[i + 1]), a)) for k, v in R.items()}, np.stack([np.interp(u, t, p[:, c]) for c in range(3)], 1)

def a_terra(R, p):
    """alza o abbassa tutto perché il piede più basso tocchi terra"""
    P = cinematica(R, p); y = np.min([P[L + 'ToeBase'][:, 1] - PB[L + 'ToeBase'][1] for L in ('Left', 'Right')] + [P[L + 'Foot'][:, 1] - PB[L + 'Foot'][1] for L in ('Left', 'Right')], 0)
    return y

if __name__ == '__main__':
    import manichino as MA
    out = []
    H = os.path.join(SCR, 'hf')
    def agg(nome, f, a=0, b=None, dritto=True):
        i0, i1 = int(a * f.fps), int(b * f.fps) if b else None; R, p, fps = mondo(f, i0, i1); R, p = ricampiona(R, p, fps)
        y = a_terra(dict(R), p); p = p - [p[0, 0], np.percentile(y, 10), p[0, 2]]; cinematica(R, p); out.append((nome, 30, locali(R), {'Hips': p}))
    import glob
    voce = sys.argv[1:]
    for v in voce:
        tipo, nome, *r = v.split(':'); a, b = (float(x) for x in r[0].split('-')) if r else (0, None)
        via = glob.glob(f'{H}/cmu/skel/{nome}-*')[0] if tipo == 'cmu' else f'{H}/stile/skel/{nome}_skeleton.glb' if tipo == 'stile' else f'{QUI}/ual.glb'
        agg(v, Fonte(tipo, via, nome if tipo == 'ual' else None), a, b)
    print(MA.scrivi(os.path.join(CAV, 'ws', 'prova_anim.glb'), out))
