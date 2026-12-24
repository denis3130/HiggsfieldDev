# fiale_vista.py: anteprime rapide. python parti/fiale_vista.py [soli|fuori] [nome]
import sys, os; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, fiale_vetro; fiale_vetro.metti()
import vedi as VE
come = sys.argv[1] if len(sys.argv) > 1 else 'fuori'; nome = sys.argv[2] if len(sys.argv) > 2 else 'fia_v'; pz = [p for p in IO.leggi('fiale') if p.nome != 'fia_mano']; c = np.mean([p.V.mean(0) for p in pz], 0)
if come == 'fuori': pz += [p for p in IO.leggi('armi') + IO.leggi('busto') + IO.leggi('gambe') if p.V[:, 2].max() > .85 and p.V[:, 2].min() < 1.2 and p.V[:, 0].max() > .02]
if come == 'cintura': pz += [p for p in IO.leggi('armi') if p.nome == 'arm_arme']
V = [dict(az=a, el=e, centro=tuple(c), alto=al, nome=n) for a, e, al, n in ((45, 5, .125, 'fronte'), (10, 5, .125, 'da destra'), (85, 5, .125, 'da sinistra'), (45, 60, .125, 'alto'), (45, -45, .125, 'basso'), (45, 88, .125, 'pianta'))]
VE.vedi(pz, f'prove/{nome}.png', V, corpo=False, w=620, h=620, colonne=3, ss=1)
if come == 'soli':
    m = [p for p in IO.leggi('fiale') if p.nome in ('fia_1', 'fia_2', 'fia_3')]; VE.vedi(m, f'prove/{nome}_soli.png', [dict(az=a, el=e, centro=tuple(np.mean([p.V.mean(0) for p in m], 0)), alto=.11, nome=n) for a, e, n in ((45, 5, 'fronte'), (225, 5, 'dietro'), (45, 60, 'alto'))], corpo=False, w=620, h=620, colonne=3, ss=1)
