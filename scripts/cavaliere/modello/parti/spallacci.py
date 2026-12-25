# spallacci.py: quanto lo spallaccio e le sue lame seguono il braccio. Di lato poco (il guardacollo finirebbe nell'elmo), in avanti e di traverso molto: col braccio
# teso davanti (falce, lancia, bevuta) la coppa restava giù come una scodella aperta e il braccio le usciva da sopra. Le lame dividono in parti uguali quello che resta.
# Le tracce si ricalcolano al montaggio dalle ossa vere, come le scarselle: le aggancia monta.py. La stessa formula sta in piastre.js di Wild Souls.
import numpy as np
#                avanti (x)   torsione attorno alla verticale (y)   di lato (z): quota, massimo in gradi
QUOTE = dict(Left=((.72, 80), (.6, 60), (.4, 32)), Right=((.72, 80), (.6, 60), (.45, 35))); INDIETRO = .3      # quando il braccio va dietro la schiena
LAME = dict(Spallaccio=0., Lama1=.33, Lama2=.67, Lama3=1.)
def formula(d, d0, A, lato):
    """d (N,3): direzione del braccio nella clavicola; d0: a riposo; A: rotazione a riposo della clavicola nel mondo. Rende {pezzo: vettori rotazione (N,3) nella clavicola}"""
    ax = np.cross(np.broadcast_to(d0, d.shape), d); s = np.linalg.norm(ax, axis=-1, keepdims=True); an = np.arctan2(s[..., 0], d @ d0)[..., None]; r = ax / np.maximum(s, 1e-9) * an
    w = r @ A.T; w[..., 0] *= np.where(w[..., 0] > 0, INDIETRO / QUOTE[lato][0][0], 1); q = np.stack([np.radians(m) * np.tanh(k * w[..., i] / np.radians(m)) for i, (k, m) in enumerate(QUOTE[lato])], -1) @ A
    return {n: q + (r - q) * f for n, f in LAME.items()}
def metti(m):
    from scipy.spatial.transform import Rotation as Ro, Slerp
    vecchia = m.mosse
    def mosse(S, *a, **k):
        C, J = vecchia(S, *a, **k); R, G = S['R'], S['genitore']; tot = 0
        for n, (fps, Q, Po) in C.items():
            for X in ('Left', 'Right'):
                b = X + 'Arm'
                if b not in Q: continue
                r0 = R[G[b]].T @ R[b]; V = formula(Ro.from_quat(np.asarray(Q[b][1])).apply([0, 1, 0]), r0[:, 1], R[G[b]], X)
                for p, v in V.items():
                    o = X + p
                    if o not in G: continue
                    q = (Ro.from_rotvec(v) * Ro.from_matrix(R[G[o]].T @ R[o])).as_quat()
                    for j in range(1, len(q)):
                        if (q[j] * q[j - 1]).sum() < 0: q[j] = -q[j]
                    Q[o] = (np.asarray(Q[b][0]), q); tot += 1
        print('spallacci ricalcolati:', tot, 'tracce'); return C, J
    m.mosse = mosse
