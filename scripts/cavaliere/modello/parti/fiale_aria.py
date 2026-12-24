# aria tra la fondina e quello che ha dietro (cinturone, falda): per ogni quota di ogni tasca, la distanza della sua schiena dal primo pezzo che incontra andando verso il corpo. Posa di riposo, mm.
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, fiale as FI
from raggi import Raggi; from vedi import triangoli
altri = {p.nome: p for q in ('armi', 'busto', 'gambe', 'stoffe', 'spalle', 'braccia') for p in IO.leggi(q)}; fo = {p.nome: p for p in IO.leggi('fiale')}['fia_fondina']; c = FI.cint()
V, F, W = [], [], []; o = 0
for n, p in altri.items(): T = triangoli(p)[0]; V.append(p.V); F.append(T + o); W += [n] * len(T); o += len(p.V)
V, F = np.concatenate(V), np.concatenate(F); R = Raggi(V, F); T = V[F]
def primo(O, D, mx=.03):
    d = R.distanza(O, D, mx); return d
def chi(P): i = np.argmin(np.linalg.norm(T.mean(1) - P, axis=1)); return W[i]
for i, q in enumerate(FI.posti()):
    print('tasca', i + 1)
    for t in (-.030, -.026, -.020, -.012, -.004, .002):
        r = FI.RT if t > -.0205 else np.interp(t, [-.0318, -.0304, -.0262, -.0120], [.0062, .0108, .0138, FI.RT]); O = q['C'] + q['a'] * t + q['f'] * .03; D = -q['f']; fo_ = Raggi(fo.V, triangoli(fo)[0])
        # schiena della fondina = ultimo punto della fondina lungo il raggio che va verso il corpo
        B = q['C'] + q['a'] * t - q['f'] * .035; s = fo_.distanza(B[None], q['f'][None], .06)[0]; x = B + q['f'] * s; h = R.distanza((x + q['f'] * .012)[None], D[None], .06)[0] - .012; P = x - q['f'] * h; print('  quota %+.0f mm: schiena z %.3f, aria %.1f mm (%s)' % (t * 1000, x[2], h * 1000, chi(P)))
