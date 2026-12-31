"""Porta una registrazione (100STYLE, CMU) sullo scheletro del gioco, osso per osso.

Idea: per ogni osso si costruisce la stessa posa a T della registrazione (direzione dell'osso e «davanti» anatomico), poi gli si da'
la rotazione che l'attore ha rispetto alla sua posa a T. Le caviglie si rimettono dove le aveva l'attore, in proporzione alla gamba.
"""
import numpy as np
from base import *

STYLE = {'Pelvis': 'Hips', 'Spine': 'Chest', 'Spine1': 'Chest2', 'Spine2': 'Chest4', 'Neck': 'Neck', 'Head': 'Head',
         **{f'{a} {k}': f'{b}{v}' for a, b in (('L', 'Left'), ('R', 'Right')) for k, v in dict(Clavicle='Collar', UpperArm='Shoulder', Forearm='Elbow', Hand='Wrist', Thigh='Hip', Calf='Knee', Foot='Ankle', Toe0='Toe').items()}}
CMU = {'Pelvis': 'root', 'Spine': 'lowerback', 'Spine1': 'upperback', 'Spine2': 'thorax', 'Neck': 'upperneck', 'Head': 'head',
       **{f'{a} {k}': f'{b}{v}' for a, b in (('L', 'l'), ('R', 'r')) for k, v in dict(Clavicle='clavicle', UpperArm='humerus', Forearm='radius', Hand='wrist', Thigh='femur', Calf='tibia', Foot='foot', Toe0='toes').items()}}
CORPO = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{l} {k}' for l in 'LR' for k in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]


def telaio(lungo, davanti):
    x = norm(np.asarray(lungo, float)); y = np.asarray(davanti, float); y = norm(y - np.sum(x * y) * x); return np.stack([x, y, np.cross(x, y)], 1)


def pose_t(sk, reg, spalla=6.):
    """Rotazioni (3x3) che portano ogni osso del gioco dalla sua posa di riposo alla posa a T della registrazione."""
    A = {k: np.eye(3) for k in CORPO}; R0 = qmat(sk.W0); P0 = sk.P0; i = sk.i; Q = reg.riposo(); M = CMU if reg.cmu else STYLE; j = lambda k: Q[reg.i[M[k]]]
    for l, seg in (('L', 1), ('R', -1)):
        # clavicola: a riposo le spalle del gioco sono rilassate, a T l'attore le ha un poco piu' alte
        A[f'{l} Clavicle'] = qmat(qasse([0, 0, 1.], np.radians(spalla) * seg))
        su, av = norm(P0[i[f'{l} Forearm']] - P0[i[f'{l} UpperArm']]), norm(P0[i[f'{l} Hand']] - P0[i[f'{l} Forearm']]); perno = np.cross(su, av)
        dsu, dav = norm(j(f'{l} Forearm') - j(f'{l} UpperArm')), norm(j(f'{l} Hand') - j(f'{l} Forearm'))
        A[f'{l} UpperArm'] = telaio(dsu, [0, 0, 1]) @ telaio(su, np.cross(perno, su)).T
        A[f'{l} Forearm'] = telaio(dav, [0, 0, 1]) @ telaio(av, np.cross(perno, av)).T
        H = R0[i[f'{l} Hand']]; A[f'{l} Hand'] = telaio([seg, 0, 0], [0, -1, 0]) @ telaio(H[:, 0], H[:, 1]).T
        dco, dst = norm(j(f'{l} Calf') - j(f'{l} Thigh')), norm(j(f'{l} Foot') - j(f'{l} Calf'))
        for k, d in (('Thigh', dco), ('Calf', dst)):
            c = norm(P0[i[f'{l} Calf' if k == 'Thigh' else f'{l} Foot']] - P0[i[f'{l} {k}']]); A[f'{l} {k}'] = telaio(d, [0, 0, 1]) @ telaio(c, R0[i[f'{l} {k}']][:, 1]).T
        F = R0[i[f'{l} Foot']]; av0 = F[:, 1] * [1, 0, 1]; giu = dst if reg.cmu else np.array([0, -1., 0]); A[f'{l} Foot'] = telaio(giu, [0, 0, 1]) @ telaio([0, -1, 0], av0).T; A[f'{l} Toe0'] = A[f'{l} Foot']
    return A


def trasporta(sk, reg, a=0, b=None, passo=2, dita=None, spalla=6., torsione_polso=.5):
    """Ritorna W (F, 43, 4) rotazioni nel mondo, bacino (F, 3) e caviglie obiettivo {L, R: (F, 3)} gia' in scala."""
    A = pose_t(sk, reg, spalla); Ws, Ps = reg.fk(a, b, passo); M = CMU if reg.cmu else STYLE; F = len(Ws); i = sk.i; W = np.tile(sk.r[None], (F, 1, 1)); fatto = {}
    for k in CORPO: fatto[k] = qmul(Ws[:, reg.i[M[k]]], matq(A[k] @ qmat(sk.W0[i[k]])))
    if reg.cmu: fatto['Neck'] = slerp(qmul(Ws[:, reg.i['lowerneck']], sk.W0[i['Neck']]), fatto['Neck'], .5)
    else: fatto['Spine1'] = slerp(fatto['Spine1'], qmul(Ws[:, reg.i['Chest3']], sk.W0[i['Spine1']]), .5)
    # la torsione della mano si divide tra avambraccio e polso, come fa l'avambraccio vero
    for l in 'LR':
        rel0 = qmul(qinv(sk.W0[i[f'{l} Forearm']]), sk.W0[i[f'{l} Hand']]); rel = qmul(qmul(qinv(fatto[f'{l} Forearm']), fatto[f'{l} Hand']), qinv(rel0)); _, t = torsione(rel, np.array([1., 0, 0])); v = qlog(t)
        ang = np.unwrap(v[:, 0]); fatto[f'{l} Forearm'] = qmul(fatto[f'{l} Forearm'], qasse([1., 0, 0], ang * torsione_polso))
    # ossa non registrate (dita, mandibola): seguono il padre com'erano a riposo
    for k in range(sk.n):
        n = sk.nomi[k].replace('Bip01 ', ''); W[:, k] = fatto[n] if n in fatto else qmul(W[:, sk.p[k]], sk.r[k])
    Q = reg.riposo(); lg = np.linalg.norm(Q[reg.i[M['L Calf']]] - Q[reg.i[M['L Thigh']]]) + np.linalg.norm(Q[reg.i[M['L Foot']]] - Q[reg.i[M['L Calf']]]); s = sk.gamba / lg
    cav = {l: Ps[:, reg.i[M[f'{l} Foot']]] * s for l in 'LR'}; anche = (Ps[:, reg.i[M['L Thigh']]] + Ps[:, reg.i[M['R Thigh']]]) / 2 * s
    # il bacino del gioco sta sulla linea delle anche
    ax = (sk.P0[i['L Thigh']] + sk.P0[i['R Thigh']]) / 2 - sk.P0[i['Pelvis']]; bac = anche - qrot(qmul(W[:, i['Pelvis']], qinv(sk.W0[i['Pelvis']])), ax)
    return W, bac, cav, s


def ruota_mondo(W, bac, cav, q, sposta=np.zeros(3)):
    return qmul(q, W), qrot(q, bac) + sposta, {l: qrot(q, c) + sposta for l, c in cav.items()}
