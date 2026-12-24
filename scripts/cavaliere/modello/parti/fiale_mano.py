# fiale_mano.py: guarda la mano chiusa sulla fiala. python parti/fiale_mano.py [nome]  (dita da parti/fiale_dita.json)
import sys, os, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, fiale as F, scheletro as SC, misure as M, fiale_vetro, braccia_presa as BP, fiale_dita as FD; fiale_vetro.metti()
import vedi as VE
nome = sys.argv[1] if len(sys.argv) > 1 else 'fia_mano'; d = json.load(open(FD.VIA))['dita']; g = [p for p in IO.leggi('braccia') if p.nome.startswith('bra_') and not p.nome.endswith('_dx') and p.V[:, 0].mean() > 0 and p.V[:, 2].min() < 1.30]; fm = [p for p in IO.leggi('fiale') if p.nome == 'fia_mano']
posa = {k: tuple(v) for k, v in d.items() if k.startswith('Left')}; C, Y, Z, X = F.mano(); az = lambda v: float(np.degrees(np.arctan2(v[0], -v[1]))); el = lambda v: float(np.degrees(np.arcsin(v[2])))
V = [dict(az=az(v), el=el(v), centro=tuple(C), alto=.17, nome=n) for v, n in ((X, '+x'), (-X, '-x'), (Z, '+z'), (F.nz(-X * .7 + Y * .5 + Z * .5), "tre quarti"), (F.nz(Y + .4 * Z), 'dal pollice'), (F.nz(-Y + .4 * Z), "dal mignolo"))]
VE.vedi(g + fm, f'prove/{nome}.png', V, posa=posa, corpo=False, w=440, h=440, colonne=3, ss=1)
