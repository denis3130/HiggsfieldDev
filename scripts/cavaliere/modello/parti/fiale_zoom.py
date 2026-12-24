# fiale_zoom.py: ingrandimenti rapidi di una fiala. python parti/fiale_zoom.py [nome] [pezzo]
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, fiale as F, fiale_vetro; fiale_vetro.metti()
import vedi as VE
nome = sys.argv[1] if len(sys.argv) > 1 else 'fia_z'; q = F.posti()[1]; C, a = q['C'], q['a']; pz = [p for p in IO.leggi('fiale') if p.nome != 'fia_mano']; T = C + a * .036
VE.vedi(pz, f'prove/{nome}.png', [dict(az=45, el=5, centro=tuple(T), alto=.040, nome='collo'), dict(az=75, el=15, centro=tuple(T), alto=.040, nome='collo 2'), dict(az=45, el=5, centro=tuple(C), alto=.060, nome='bocca della tasca'), dict(az=45, el=70, centro=tuple(C + a * .02), alto=.060, nome='da sopra')], corpo=False, w=700, h=700, colonne=2, ss=1)
