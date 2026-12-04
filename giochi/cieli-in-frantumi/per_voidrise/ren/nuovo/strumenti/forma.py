# forma.py: Ren's body from MakeHuman (CC0): the shape (targets), in metres, y up, +z front, soles at y = 0
import sys, os, json, numpy as np
sys.path.insert(0, '/home/user/HiggsfieldDev/scripts/bivio/3d/cast/sets/corpi')
import mh
HERE = os.path.dirname(os.path.abspath(__file__))
MP = os.path.join(HERE, 'mh/anny_x/anny/data/mpfb2')
RICETTA = {
    'macrodetails/caucasian-male-young': 1.0,
    'macrodetails/universal-male-young-maxmuscle-averageweight': 1.0,
    'macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions': 1.0,
    'torso/torso-vshape-incr': 0.6, 'torso/measure-shoulder-dist-decr': 1.0, 'torso/torso-muscle-pectoral-incr': 0.7,
    'torso/torso-muscle-dorsi-incr': 0.7, 'torso/measure-waist-circ-decr': 0.4,
    'arms/l-upperarm-muscle-incr': 1.0, 'arms/r-upperarm-muscle-incr': 1.0, 'arms/l-upperarm-shoulder-muscle-incr': 1.0,
    'arms/r-upperarm-shoulder-muscle-incr': 1.0, 'arms/l-lowerarm-muscle-incr': 0.8, 'arms/r-lowerarm-muscle-incr': 0.8,
    'arms/measure-upperarm-circ-incr': 0.5,
    # the head and neck matched to his head panels (front and profile laid over them): V jaw, prominent chin,
    # thin lips (the anime fill removes them), a slim nose tip, a shorter back of the skull, a slimmer neck
    'head/head-invertedtriangular': 1.0, 'chin/chin-width-decr': 0.6, 'chin/chin-prominent-incr': 0.8, 'chin/chin-prognathism-incr': 0.6,
    'mouth/mouth-upperlip-volume-decr': 1.0, 'mouth/mouth-lowerlip-volume-decr': 1.0, 'mouth/mouth-scale-depth-decr': 0.6,
    'nose/nose-point-width-decr': 1.0, 'nose/nose-flaring-decr': 1.0, 'nose/nose-nostrils-width-decr': 1.0,
    'head/head-back-scale-depth-decr': 1.0, 'neck/measure-neck-circ-decr': 1.0, 'neck/neck-scale-horiz-decr': 0.6, 'neck/neck-scale-depth-decr': 0.5,
}
_cache = {}
def base():
    if 'b' not in _cache:
        V0, F0, FT0, UV0, G0, NOMI = mh.carica_base(os.path.join(MP, '3dobjs', 'base.obj'))
        GR = mh.carica_gruppi(os.path.join(MP, 'mesh_metadata', 'basemesh_vertex_groups.json'))
        RIG = json.load(open(os.path.join(MP, 'rigs', 'standard', 'rig.default.json')))
        _cache['b'] = (V0, F0, FT0, UV0, G0, NOMI, GR, RIG)
    return _cache['b']

def corpo(ricetta=RICETTA, extra=None):
    V0, F0, FT0, UV0, G0, NOMI, GR, RIG = base()
    r = dict(ricetta); r.update(extra or {})
    V = mh.forma(V0, MP, r)
    idb = [k for k, v in NOMI.items() if v == 'body'][0]; fb = G0 == idb
    used = np.unique(F0[fb].ravel()); sole = V[used, 1].min()
    J = {n: (mh.capo(V, GR, RIG[n]['head']) - [0, sole, 0]) * 0.1 for n in RIG}
    Jt = {n: (mh.capo(V, GR, RIG[n]['tail']) - [0, sole, 0]) * 0.1 for n in RIG}
    P = (V - [0, sole, 0]) * 0.1
    return P, F0, fb, J, Jt
