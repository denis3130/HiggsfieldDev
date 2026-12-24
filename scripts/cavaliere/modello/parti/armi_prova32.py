"""PROVA (scrive solo in ws/parti_cinture_fiale e in bozza_cinture_w): fondina e fiale su un osso «Fondina» a meta' strada tra Falda e LeftScarsella, con la traccia ricavata dalle due che ci sono gia'"""
import sys, os, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(QUI), QUI]; K = .5
os.environ['CINTURE_WS'] = 'parti_cinture_fiale'; WS = os.path.join(QUI, '../../ws/parti_cinture_fiale'); os.environ['FIALE_OSSA'] = WS; os.makedirs(WS, exist_ok=True)
import numpy as np, parti_io as IO, fiale as F
F.portante = lambda: 'Fondina'; pz = F.costruisci(); VERI = IO.QUI; IO.QUI = WS; IO.salva('fiale', pz); e = F.ossa(); IO.QUI = VERI
f = os.path.join(WS, 'ossa_extra_fiale.json'); json.dump({'Fondina': dict(padre='Hips', p=[.115, 1.075, .090]), **e}, open(f, 'w'), indent=1); print({p.nome: list(p.W) for p in pz})
import armi_banco as AB; AB.collega(); import monta as MO
from scipy.spatial.transform import Rotation as Ro, Slerp
vecchia = MO.mosse
def mosse(S, *a, **k):
    C, J = vecchia(S, *a, **k); print('osso Fondina nello scheletro:', 'Fondina' in S['nomi'], S['genitore'].get('Fondina'), '| figli', [n for n in S['nomi'] if S['genitore'][n] == 'Fondina'])
    for n, (fps, Q, Po) in C.items():
        i = sorted(set().union(*[set(np.asarray(Q[o][0]).tolist()) for o in ('Falda', 'LeftScarsella') if o in Q]))
        if len(i) == 0: continue
        def leggi(o):
            if o not in Q: return Ro.from_quat(np.tile([0, 0, 0, 1.], (len(i), 1)))
            t, q = np.asarray(Q[o][0]), np.asarray(Q[o][1]); return Slerp(t, Ro.from_quat(q))(np.clip(i, t[0], t[-1])) if len(t) > 1 else Ro.from_quat(np.repeat(q, len(i), 0))
        A, L = leggi('Falda'), leggi('LeftScarsella'); q = (A * Ro.from_rotvec((A.inv() * L).as_rotvec() * K)).as_quat(); [q.__setitem__(j, -q[j]) for j in range(1, len(q)) if (q[j] * q[j - 1]).sum() < 0]; Q['Fondina'] = (np.asarray(i), q)
    return C, J
MO.mosse = mosse
if __name__ == '__main__': MO.cavaliere(1024, 1, nome='bozza_cinture_w')
