# polsi.py: la svasatura della manopola ha un osso suo (LeftPolsino, RightPolsino, figlio dell'avambraccio, perno nel polso). Segue la mano solo per i primi
# gradi e poi si ferma, come una manopola vera: attaccata alla mano, a polso piegato l'avambraccio le usciva da una parete.
#   python parti/polsi.py   riscrive i pesi in ws/parti/braccia.pkl e ws/ossa_extra_braccia.json (lo fa gia' braccia.py: serve a non rimodellare tutto)
# La stessa formula sta in polsi.js, che nel gioco la rifa' a ogni fotogramma e raddrizza anche la mano che tiene la spada.
import os, json, numpy as np
MASSIMO = 16      # gradi: oltre, l'orlo largo tocca il bracciale
def ossa(S):
    """le due ossa, a riposo identiche alla mano"""
    return {X + 'Polsino': dict(padre=X + 'ForeArm', p=[round(float(v), 6) for v in S['P'][X + 'Hand']], y=[float(v) for v in S['R'][X + 'Hand'][:, 1]], z=[float(v) for v in S['R'][X + 'Hand'][:, 2]]) for X in ('Left', 'Right')}
def formula(H, H0):
    """H: rotazione della mano nell'avambraccio (N,3,3); H0: a riposo. La torsione la prende tutta, della piega solo i primi gradi"""
    from scipy.spatial.transform import Rotation as Ro
    y, y0 = H[..., 1], H0[:, 1]; ax = np.cross(np.broadcast_to(y0, y.shape), y); s = np.linalg.norm(ax, axis=-1, keepdims=True); an = np.arctan2(s[..., 0], y @ y0); ax = ax / np.maximum(s, 1e-9); m = np.radians(MASSIMO)
    piega = lambda t: Ro.from_rotvec(ax * t[..., None]).as_matrix(); return piega(m * np.tanh(an / m)) @ np.swapaxes(piega(an), -1, -2) @ H
def metti(m):
    """in monta.py: aggiunge le tracce alle clip, ricavandole da quelle della mano (le mosse non si riesportano)"""
    from scipy.spatial.transform import Rotation as Ro
    vecchia = m.mosse
    def mosse(S, *a, **k):
        C, J = vecchia(S, *a, **k); R, G = S['R'], S['genitore']
        if 'LeftPolsino' not in S['nomi']: return C, J
        for n, (fps, Q, Po) in C.items():
            for X in ('Left', 'Right'):
                if X + 'Hand' not in Q: continue
                i, q = Q[X + 'Hand']; o = Ro.from_matrix(formula(Ro.from_quat(q).as_matrix(), R[G[X + 'Hand']].T @ R[X + 'Hand'])).as_quat()
                for j in range(1, len(o)):
                    if (o[j] * o[j - 1]).sum() < 0: o[j] = -o[j]
                Q[X + 'Polsino'] = (np.asarray(i), o)
        return C, J
    m.mosse = mosse
def scrivi(S, ws): json.dump(ossa(S), open(os.path.join(ws, 'ossa_extra_braccia.json'), 'w'), indent=1)
if __name__ == '__main__':
    import sys; Q = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [Q, os.path.dirname(Q)]; import parti_io as IO, scheletro as SC; ws = os.path.join(Q, '../../ws'); scrivi(SC.costruisci(), ws); pz = IO.leggi('braccia'); k = 0
    for p in pz:
        for X in ('Left', 'Right'):
            if 'bra_polsino' in p.nome and X + 'Hand' in p.W: p.W = {X + 'Polsino': p.W[X + 'Hand']}; k += 1
    IO.salva('braccia', pz); print('polsini rimessi sul loro osso:', k)
