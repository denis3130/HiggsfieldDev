# rev_fondina.py (animatore revisore): quanto passano vicino alla fondina delle fiale (cinturone, davanti a sinistra) e al fodero le due braccia e la spada, coi pezzi veri, in tutte le mosse del cavaliere.
#   da cav/: ../umano/v/bin/python anim/rev_fondina.py [Mossa,Mossa]      sola lettura; la copia leggera dei pezzi sta in ws/_rev
#   «dentro» = quanto il punto piu' profondo entra nella scatola che racchiude fondina e fiale (fotogrammi in cui succede)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, json, mosse as MO, fiale_attrezzi as FA
from scipy.spatial import cKDTree
FA.COPIA = os.path.join(MO.CAV, 'ws/_rev/pezzi.pkl'); solo = sys.argv[1].split(',') if len(sys.argv) > 1 else None
nomi = sorted({p.nome for p in FA.P_()}); FIA = ('fia_1', 'fia_2', 'fia_3', 'fia_fondina')
COSE = dict(bracS=[n for n in nomi if n.startswith('bra_') and not n.endswith('_dx')], bracD=[n for n in nomi if n.startswith('bra_') and n.endswith('_dx')], elsa=['arm_guardia', 'arm_impugnatura', 'arm_piattello', 'arm_pomo'], lama=['arm_lama'])
TUTTI = FIA + ('arm_fodero',) + tuple(n for v in COSE.values() for n in v)
def nuvole(M, i, R, P, passo=5):
    """punti nel sistema del bacino, per nome esatto"""
    N = FA.nuvola(FA.matrici(M, i), TUTTI, ('@',), passo); return {n: (N[n] - P['Hips'][i]) @ R['Hips'][i] for n in TUTTI if n in N}
if __name__ == '__main__':
    G = MO.leggi('passi', 'Guardia'); N = nuvole(G, 0, *G.mondo(), 2); F = np.concatenate([N[n] for n in FIA]); c = F.mean(0); _, _, vt = np.linalg.svd((F - c)[:, [0, 2]], full_matrices=False); ax = np.array([[vt[0, 0], 0, vt[0, 1]], [0, 1, 0], [vt[1, 0], 0, vt[1, 1]]]); L = (F - c) @ ax.T; lo, hi = np.percentile(L, .5, 0), np.percentile(L, 99.5, 0); TF = cKDTree(F)
    for g in ('passi', 'leggeri', 'pesanti', 'schivate', 'fuoco', 'fiale'):
        for n in json.load(open(os.path.join(MO.CAV, 'ws/mosse', g + '.json'))):
            if (solo and n not in solo) or (g == 'fuoco' and n in ('Cura', 'Accendi')): continue
            M = MO.leggi(g, n); R, P = M.mondo(); pas = max(1, M.T // 40); D = {k: (9, 0) for k in COSE}; E = {k: [] for k in COSE}; fo = (9, 0)
            for i in range(0, M.T, pas):
                N = nuvole(M, i, R, P); TD = cKDTree(N['arm_fodero']); fo = min(fo, (float(TD.query(np.concatenate([N[n] for n in COSE['bracS'] if n in N]))[0].min()), i / M.fps))
                for k, v in COSE.items():
                    X = np.concatenate([N[n] for n in v if n in N]); d = float(TF.query(X)[0].min()); D[k] = min(D[k], (d, i / M.fps)); q = (X - c) @ ax.T; e = float(np.minimum(q - lo, hi - q).min(1).max())
                    if e > 0: E[k].append((round(i / M.fps, 2), round(100 * e, 1)))
            print(f'{n:10s}', ' '.join(f"{k} {100 * D[k][0]:5.1f} a {D[k][1]:.2f}" + (f" [dentro {max(x[1] for x in E[k])} da {E[k][0][0]} a {E[k][-1][0]}, {len(E[k]) * pas} fot.]" if E[k] else '') for k in COSE), f' | bracS-fodero {100 * fo[0]:.1f} a {fo[1]:.2f}', flush=True)
