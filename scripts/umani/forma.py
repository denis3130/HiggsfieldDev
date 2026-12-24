# forma.py: la forma del personaggio dai dati MakeHuman (CC0): corpo + ritocchi del viso + braccia abbassate. Metri, z in su, il viso guarda -y.
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bivio', '3d', 'cast', 'sets', 'corpi'))
import mh

def lato(nome, k): return {nome % 'l': k, nome % 'r': k}
# un viso solo suo: niente media di MakeHuman, e i due lati non sono uguali
MARCO = {
    'macrodetails/caucasian-male-young': 0.65, 'macrodetails/caucasian-male-old': 0.35,
    'macrodetails/universal-male-young-averagemuscle-averageweight': 0.5, 'macrodetails/universal-male-old-averagemuscle-averageweight': 0.5,
    'head/head-oval': 0.3, 'head/head-fat-decr': 0.2, 'head/head-age-incr': 0.1, 'head/head-scale-vert-decr': 0.12, 'head/head-scale-horiz-incr': 0.1,
    'forehead/forehead-temple-decr': 0.2, 'forehead/forehead-nubian-decr': 0.15,
    'nose/nose-hump-incr': 0.2, 'nose/nose-scale-depth-decr': 0.35, 'nose/nose-volume-decr': 0.1, 'nose/nose-width2-incr': 0.2, 'nose/nose-point-width-incr': 0.25, 'nose/nose-flaring-incr': 0.15,
    'chin/chin-prominent-incr': 0.45, 'chin/chin-prognathism-incr': 0.25, 'chin/chin-width-incr': 0.3, 'chin/chin-cleft-incr': 0.2, 'chin/chin-bones-incr': 0.3,
    'mouth/mouth-scale-horiz-incr': 0.25, 'mouth/mouth-upperlip-volume-decr': 0.25, 'mouth/mouth-lowerlip-volume-decr': 0.1, 'mouth/mouth-laugh-lines-in': 0.25,
    'neck/neck-scale-horiz-incr': 0.1,
    **lato('cheek/%s-cheek-bones-incr', 0.35), **lato('cheek/%s-cheek-volume-decr', 0.35), **lato('cheek/%s-cheek-inner-decr', 0.2),
    **lato('eyes/%s-eye-bag-incr', 0.35), **lato('eyes/%s-eye-eyefold-down', 0.2), **lato('eyes/%s-eye-scale-decr', 0.15), **lato('ears/%s-ear-lobe-incr', 0.3),
    'asym/asym-brown-1-l': 0.35, 'asym/asym-nose-1-r': 0.25, 'asym/asym-mouth-1-l': 0.25, 'asym/asym-jaw-1-r': 0.3, 'asym/asym-eye-3-l': 0.25, 'asym/asym-ear-1-r': 0.4,
    # espressione: calma, un mezzo sorriso che non arriva a essere un sorriso, occhi appena stretti
    'expression/units/caucasian/mouth-corner-puller': 0.14, 'expression/units/caucasian/mouth-compression': 0.35, 'expression/units/caucasian/eye-left-opened-up': 0.34, 'expression/units/caucasian/eye-right-opened-up': 0.40,
    'expression/units/caucasian/eyebrows-left-down': 0.12, 'expression/units/caucasian/eyebrows-right-down': 0.05,
}

def ruota(P, c, asse, ang):
    a = asse / np.linalg.norm(asse); q = P - c; co, si = np.cos(ang)[:, None], np.sin(ang)[:, None]
    return c + q * co + np.cross(a, q) * si + a * (q @ a)[:, None] * (1 - co)

def carica(dati, ricetta=MARCO, giu=38):
    V, F, FT, UV, G, nomi = mh.carica_base(os.path.join(dati, '3dobjs', 'base.obj'))
    nomi = {v: k for k, v in nomi.items()} if 0 in nomi else nomi; n = len(V)
    for k, w in ricetta.items(): V = V + w * mh.target(os.path.join(dati, 'targets', k + '.target'), n)
    vg = lambda g: np.unique(F[G == nomi[g]])
    W = mh.pesi(os.path.join(dati, 'rigs', 'default_weights.mhw'), n)
    for s, segno in (('l', -1), ('r', 1)):                         # le braccia giù: la spalla segue per un terzo, il resto lo fa l'omero
        S = s.upper(); tot = np.zeros(n)
        for osso, w in W.items():
            b = osso.split('.')[0]
            if not osso.endswith('.' + S): continue
            if b.startswith(('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger')): tot += w
            elif b.startswith('shoulder01'): tot += 0.45 * w
            elif b.startswith('clavicle'): tot += 0.08 * w
        V = ruota(V, V[vg('joint-%s-shoulder' % s)].mean(0), np.array([0, 0, 1.0]), np.radians(giu) * segno * np.clip(tot, 0, 1))
    occhi = {}
    for s in 'lr':
        P = V[vg('helper-%s-eye' % s)]; A = np.c_[2 * P, np.ones(len(P))]; x = np.linalg.lstsq(A, (P ** 2).sum(1), rcond=None)[0]
        occhi[s] = (x[:3], np.sqrt(x[3] + x[:3] @ x[:3]))
    conv = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1) * 0.1
    return dict(V=conv(V), F=F, FT=FT, UV=UV, corpo=G == nomi['body'], occhi={k: (conv(c), r * 0.1) for k, (c, r) in occhi.items()},
                testa=conv(V[vg('joint-head')].mean(0)), G=G, nomi=nomi, ciglia={k: F[G == nomi[k]] for k in nomi if 'eyelashes' in k})
