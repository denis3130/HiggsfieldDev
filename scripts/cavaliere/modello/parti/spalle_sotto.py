# che cosa sta SOTTO la coppa sinistra (maglia, farsetto, manica, bretella, corazza), nel riferimento dello spallaccio, in tutte le pose e le mosse: quota massima per cella (x, y)
import sys, os, pickle; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, parti_io as IO, vedi as VE
from spalle_spazio import POSE, mosse, rel, _app, campiona, CAV
MEMO = os.path.join(CAV, 'ws/_spl_sotto.pkl')
def sotto(rifai=False):
    if os.path.exists(MEMO) and not rifai: return pickle.load(open(MEMO, 'rb'))
    E = {p.nome: p for n in ('elmo', 'busto', 'braccia') for p in IO.leggi(n)}; VE._carica_pose(); o = {}
    def matrici():
        for po in POSE: yield po, VE.matrici_posa(po)
        for n, fps, C in mosse():
            T = len(next(iter(C['q'].values())))
            for t in range(0, T, max(1, int(fps / 6))): yield f'{n}@{t / fps:.2f}', VE.matrici_posa(dict(_quat={b: v[t] for b, v in C['q'].items()}))
    ms = list(matrici())
    for gr, nomi in dict(maglia=['elm_camaglio'], stoffa=['bus_farsetto', 'bra_manica'], corazza=['bus_petto', 'bus_dorso1', 'bus_bretella_sx', 'bus_scaglia_sx0', 'bus_scaglia_sx1', 'bus_scaglia_sx2'], braccio=['bra_cannone_alto']).items():
        o[gr] = {}
        for nm, M in ms:
            I = np.linalg.inv(M['LeftSpallaccio']); L_ = []
            for n in nomi: V = VE.deforma(E[n].V, E[n].W, M); L_.append(_app(I, V))
            P = np.concatenate(L_); k = (P[:, 0] > .08) & (P[:, 0] < .42) & (np.abs(P[:, 1]) < .2) & (P[:, 2] > 1.36); o[gr][nm] = P[k].astype(np.float32)
    pickle.dump(o, open(MEMO, 'wb')); return o
if __name__ == '__main__':
    S = sotto('rifai' in sys.argv); xs = np.arange(.115, .32, .02); ys = np.arange(-.15, .16, .03)
    for gr in S:
        A = np.full((len(S[gr]), len(ys), len(xs)), np.nan)
        for i, P in enumerate(S[gr].values()):
            for a, y in enumerate(ys):
                for b, x in enumerate(xs):
                    m = (np.abs(P[:, 0] - x) < .012) & (np.abs(P[:, 1] - y) < .017)
                    if m.any(): A[i, a, b] = P[m][:, 2].max()
        for q, t in ((50, 'mediana'), (90, '90%'), (100, 'max')):
            print(gr, t, 'x:', *(f'{x:.3f}' for x in xs))
            with np.errstate(all='ignore'): B = np.nanpercentile(A, q, axis=0)
            for a, y in enumerate(ys): print(f'   y {y:+.2f}', *(f'{1000 * z:5.0f}' if np.isfinite(z) else '    -' for z in B[a]))
