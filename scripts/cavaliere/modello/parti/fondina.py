# fondina.py: le fiale non stanno su Falda (in guardia le lame salgono con la coscia e le coprono) ma su un osso loro, «Fondina», che segue la cintura: a meta' strada tra Falda e LeftScarsella.
# La traccia si ricava da quelle due al montaggio (la aggancia monta.py), percio' le mosse non si riesportano.   python parti/fondina.py: costruisce fondina e fiale (al posto di fiale.py) e scrive ws/ossa_extra_fiale.json
import os, json, numpy as np
PERNO, META = [.115, 1.075, .090], .5
def costruisci(IO, ws):
    """fondina e fiale sull'osso nuovo; ws: la cartella dove scrivere ossa_extra_fiale.json"""
    import fiale as F; os.environ['FIALE_OSSA'] = ws; F.portante = lambda: 'Fondina'; pz = F.costruisci(); IO.salva('fiale', pz); e = F.ossa()
    f = os.path.join(ws, 'ossa_extra_fiale.json'); json.dump({'Fondina': dict(padre='Hips', p=PERNO), **e}, open(f, 'w'), indent=1); return pz
def metti(m):
    from scipy.spatial.transform import Rotation as Ro, Slerp
    vecchia = m.mosse
    def mosse(S, *a, **k):
        C, J = vecchia(S, *a, **k)
        if 'Fondina' not in S['nomi']: return C, J
        for n, (fps, Q, Po) in C.items():
            i = sorted(set().union(*[set(np.asarray(Q[o][0]).tolist()) for o in ('Falda', 'LeftScarsella') if o in Q]))
            if not i: continue
            def leggi(o):
                if o not in Q: return Ro.from_quat(np.tile([0, 0, 0, 1.], (len(i), 1)))
                t, q = np.asarray(Q[o][0]), np.asarray(Q[o][1]); return Slerp(t, Ro.from_quat(q))(np.clip(i, t[0], t[-1])) if len(t) > 1 else Ro.from_quat(np.repeat(q, len(i), 0))
            A, L = leggi('Falda'), leggi('LeftScarsella'); q = (A * Ro.from_rotvec((A.inv() * L).as_rotvec() * META)).as_quat()
            for j in range(1, len(q)):
                if (q[j] * q[j - 1]).sum() < 0: q[j] = -q[j]
            Q['Fondina'] = (np.asarray(i), q)
        return C, J
    m.mosse = mosse
if __name__ == '__main__':
    import sys; Q = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [Q, os.path.dirname(Q)]; import parti_io as IO; print({p.nome: p.tri() for p in costruisci(IO, os.path.join(Q, '../../ws'))})
