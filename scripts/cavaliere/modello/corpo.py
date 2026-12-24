# corpo.py: corpo nudo di riferimento (MakeHuman, CC0) in posa ad A, scheletro coi nomi di Wild Souls più le ossa extra, pesi.
# Metri, z in su, il viso guarda -y (Blender). La SINISTRA del personaggio è +x.
import os, sys, json
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); SCR = os.path.dirname(os.path.dirname(QUI))
sys.path.insert(0, '/home/user/HiggsfieldDev/scripts/bivio/3d/cast/sets/corpi')
import mh
DATI = os.path.join(SCR, 'repos/makehuman/makehuman/data')
ALTEZZA = 1.835   # scalzo; con suole e bacinetto arriva a circa 1,92

def lato(n, k): return {n % 'l': k, n % 'r': k}
G, V_ = 0.70, 0.30   # giovane / vecchio: circa 43 anni
RICETTA = {
    'macrodetails/caucasian-male-young': G, 'macrodetails/caucasian-male-old': V_,
    'macrodetails/universal-male-young-maxmuscle-averageweight': G * .62, 'macrodetails/universal-male-young-averagemuscle-averageweight': G * .38,
    'macrodetails/universal-male-old-maxmuscle-averageweight': V_ * .62, 'macrodetails/universal-male-old-averagemuscle-averageweight': V_ * .38,
    'macrodetails/height/male-young-maxmuscle-averageweight-maxheight': G * .45, 'macrodetails/height/male-old-maxmuscle-averageweight-maxheight': V_ * .45,
    'macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions': G * .75, 'macrodetails/proportions/male-old-maxmuscle-averageweight-idealproportions': V_ * .75,
    # viso: duro, scavato, naso rotto una volta, mai simmetrico
    'head/head-oval': .15, 'head/head-rectangular': .25, 'head/head-fat-decr': .35, 'head/head-age-incr': .15,
    'forehead/forehead-temple-decr': .25, 'forehead/forehead-nubian-decr': .2,
    'nose/nose-hump-incr': .35, 'nose/nose-scale-depth-decr': .15, 'nose/nose-width2-incr': .15, 'nose/nose-point-width-incr': .2, 'nose/nose-flaring-incr': .1,
    'chin/chin-prominent-incr': .35, 'chin/chin-width-incr': .35, 'chin/chin-bones-incr': .45, 'chin/chin-cleft-incr': .15,
    'mouth/mouth-scale-horiz-incr': .15, 'mouth/mouth-upperlip-volume-decr': .35, 'mouth/mouth-lowerlip-volume-decr': .2, 'mouth/mouth-laugh-lines-in': .35,
    **lato('cheek/%s-cheek-bones-incr', .5), **lato('cheek/%s-cheek-volume-decr', .6), **lato('cheek/%s-cheek-inner-decr', .35),
    **lato('eyes/%s-eye-bag-incr', .45), **lato('eyes/%s-eye-eyefold-down', .3), **lato('eyes/%s-eye-scale-decr', .12),
    'asym/asym-brown-1-l': .35, 'asym/asym-nose-1-r': .45, 'asym/asym-mouth-1-l': .3, 'asym/asym-jaw-1-r': .3, 'asym/asym-ear-1-r': .4,
    'neck/neck-scale-horiz-incr': .1,
    'expression/units/caucasian/eyebrows-left-down': .22, 'expression/units/caucasian/eyebrows-right-down': .15, 'expression/units/caucasian/mouth-compression': .3,
    'expression/units/caucasian/eye-left-opened-up': .2, 'expression/units/caucasian/eye-right-opened-up': .24,
}
DITA = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
# osso mio -> (genitore, giunto MakeHuman di testa, giunto di coda)
OSSA = {
    'Hips': (None, None, None), 'Spine02': ('Hips', 'spine04____head', 'spine04____tail'), 'Spine01': ('Spine02', 'spine03____head', 'spine02____tail'),
    'Spine': ('Spine01', 'spine01____head', 'spine01____tail'), 'neck': ('Spine', 'neck01____head', 'neck03____tail'), 'Head': ('neck', 'head____head', 'head____tail'),
}
for L, l in (('Left', 'L'), ('Right', 'R')):
    OSSA.update({
        L + 'Shoulder': ('Spine', f'clavicle.{l}____head', f'clavicle.{l}____tail'), L + 'Arm': (L + 'Shoulder', f'upperarm01.{l}____head', f'upperarm02.{l}____tail'),
        L + 'ForeArm': (L + 'Arm', f'lowerarm01.{l}____head', f'lowerarm02.{l}____tail'), L + 'Hand': (L + 'ForeArm', f'wrist.{l}____head', f'finger3-1.{l}____head'),
        L + 'UpLeg': ('Hips', f'upperleg01.{l}____head', f'upperleg02.{l}____tail'), L + 'Leg': (L + 'UpLeg', f'lowerleg01.{l}____head', f'lowerleg02.{l}____tail'),
        L + 'Foot': (L + 'Leg', f'foot.{l}____head', f'toe2-1.{l}____head'), L + 'ToeBase': (L + 'Foot', f'toe2-1.{l}____head', f'toe2-3.{l}____tail'),
    })
    for i, d in enumerate(DITA):
        for k in (1, 2, 3):
            OSSA[f'{L}Hand{d}{k}'] = (L + 'Hand' if k == 1 else f'{L}Hand{d}{k-1}', f'finger{i+1}-{k}.{l}____head', f'finger{i+1}-{k}.{l}____tail')

def mappa_osso(b):
    n, _, s = b.partition('.'); L = {'L': 'Left', 'R': 'Right'}.get(s, '')
    if n in ('root', 'spine05', 'pelvis'): return 'Hips'
    if n == 'spine04': return 'Spine02'
    if n in ('spine03', 'spine02'): return 'Spine01'
    if n in ('spine01', 'breast'): return 'Spine'
    if n.startswith('neck'): return 'neck'
    if n.startswith(('clavicle', 'shoulder01')): return L + 'Shoulder'
    if n.startswith('upperarm'): return L + 'Arm'
    if n.startswith('lowerarm'): return L + 'ForeArm'
    if n.startswith(('wrist', 'metacarpal')): return L + 'Hand'
    if n.startswith('finger'): return f'{L}Hand{DITA[int(n[6])-1]}{n[8]}'
    if n.startswith('upperleg'): return L + 'UpLeg'
    if n.startswith('lowerleg'): return L + 'Leg'
    if n == 'foot': return L + 'Foot'
    if n.startswith('toe'): return L + 'ToeBase'
    return 'Head'

def rot(asse, a):
    a = np.asarray(a, float); x, y, z = np.asarray(asse, float) / np.linalg.norm(asse); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])

def carica(giu=None):
    """il corpo pronto (dalla copia in ws/corpo.pkl se è aggiornata)"""
    import pickle; f = os.path.join(os.path.dirname(QUI), 'ws', 'corpo.pkl')
    try:
        if os.path.getmtime(f) > os.path.getmtime(os.path.abspath(__file__)): return pickle.load(open(f, 'rb'))
    except Exception: pass
    d = _carica_vera(); t = f'{f}.{os.getpid()}'; pickle.dump(d, open(t, 'wb'), protocol=5); os.replace(t, f); return d
def _carica_vera():
    V, F, FT, UV, G_, nomi = mh.carica_base(os.path.join(DATI, '3dobjs', 'base.obj'))
    nid = {v: k for k, v in nomi.items()} if 0 in nomi else nomi; n = len(V)
    for k, w in RICETTA.items(): V = V + w * mh.target(os.path.join(DATI, 'targets', k + '.target'), n)
    J = {k: V[v].mean(0) for k, v in json.load(open(os.path.join(DATI, 'rigs', 'default.mhskel')))['joints'].items()}
    conv = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1) * .1
    corpo = np.unique(F[G_ == nid['body']]); V = conv(V); J = {k: conv(v) for k, v in J.items()}
    z0 = V[corpo][:, 2].min(); s = ALTEZZA / (V[corpo][:, 2].max() - z0); T = lambda P: (P - [0, 0, z0]) * s
    V = T(V); J = {k: T(v) for k, v in J.items()}
    W0 = mh.pesi(os.path.join(DATI, 'rigs', 'default_weights.mhw'), n); W = {k: np.zeros(n) for k in OSSA}
    for b, w in W0.items(): W[mappa_osso(b)] += w
    tot = sum(W.values()); W = {k: w / np.maximum(tot, 1e-9) for k, w in W.items()}
    return dict(V=V, F=F, FT=FT, UV=UV, G=G_, nid=nid, corpo=corpo, J=J, W=W)

if __name__ == '__main__':
    d = carica(); J = d['J']; np.set_printoptions(precision=3, suppress=True)
    for k in ('spine05____head','spine04____head','spine03____head','spine02____head','spine01____head','spine01____tail','neck01____head','head____head','head____tail','clavicle.L____head','clavicle.L____tail','shoulder01.L____head','shoulder01.L____tail','upperarm01.L____head','upperarm02.L____tail','lowerarm01.L____head','wrist.L____head','finger3-1.L____head','finger3-3.L____tail','upperleg01.L____head','lowerleg01.L____head','foot.L____head','foot.L____tail','toe2-1.L____head','toe2-3.L____tail'):
        print(k, J[k])
    P = d['V'][d['corpo']]; print('ingombro', P.min(0), P.max(0))
    a = J['upperarm02.L____tail'] - J['upperarm01.L____head']; print('braccio giù di', np.degrees(np.arctan2(-a[2], a[0])))
    a = J['lowerarm02.L____tail'] - J['lowerarm01.L____head']; print('avambraccio giù di', np.degrees(np.arctan2(-a[2], a[0])), 'lung', np.linalg.norm(a))
