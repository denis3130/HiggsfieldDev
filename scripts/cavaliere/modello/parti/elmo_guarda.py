import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import elmo, parti_io as IO, lamiera as L; from vedi import vedi, incastri, larghezze
C = (0, -.05, 1.70)
def V(az, el=5, c=C, a=.52, n=None): return dict(az=az, el=el, centro=c, alto=a, nome=n or f'{az}')
if __name__ == '__main__':
    m = sys.argv[1]; pz = IO.leggi('elmo'); alt = IO.altri('elmo')
    if 'g' in m: vedi(pz, 'prove/elm_giro.png', [V(0), V(35), V(90), V(145), V(180), V(215), V(270), V(320)], w=480, h=480, colonne=4, posa=None)
    if 'c' in m: vedi(pz, 'prove/elm_creta.png', [V(0), V(35), V(90), V(145), V(180), V(215), V(270), V(320, 25)], w=480, h=480, colonne=4, tinta='creta')
    if 'a' in m: vedi(pz, 'prove/elm_aperta.png', [V(0, 0, (0, -.05, 1.78), .62), V(35, 5, (0, -.05, 1.78), .62), V(90, 0, (0, -.05, 1.78), .62), V(180, 5, (0, -.05, 1.78), .62), V(300, -12, (0, -.05, 1.78), .62), V(20, -10, (0, -.13, 1.72), .30)], w=520, h=560, colonne=3, posa={'Visiera': (-104, 0, 0)})
    if 't' in m: vedi(pz + alt, 'prove/elm_tutti.png', [V(0, 5, (0, 0, 1.55), .9), V(40, 8, (0, 0, 1.55), .9), V(90, 5, (0, 0, 1.55), .9), V(180, 8, (0, 0, 1.55), .9), V(215, 10, (0, 0, 1.55), .9), V(270, 8, (0, 0, 1.55), .9)], w=600, h=560, colonne=3, corpo=True)
    if 'n' in m: vedi(pz + alt, 'prove/elm_nera.png', [V(a, 6, (0, 0, .98), 2.12) for a in (0, 40, 90, 180, 215, 270)], w=170, h=310, colonne=6, nero=True)
    if 'p' in m:
        for q in ('testa_sx', 'testa_dx', 'testa_giu', 'testa_su', 'guardia'): vedi(pz + alt, f'prove/elm_posa_{q}.png', [V(a, 6, (0, -.02, 1.60), .80) for a in (0, 60, 180, 270)], w=430, h=430, colonne=4, posa=q)
    if 'v' in m:
        vi = IO.altri('elmo', solo=('viso', 'busto', 'spalle')); q = {'Visiera': (-104, 0, 0)}
        vedi(pz + vi, 'prove/elm_viso.png', [V(0, 0, (0, -.1, 1.70), .30), V(35, 0, (0, -.1, 1.70), .30), V(-60, -8, (0, -.1, 1.70), .30)], w=640, h=640, colonne=3, posa=q, corpo=False)
    if 'q' in m:
        vi = [p for p in IO.altri('elmo') if p.V[:, 2].max() > 1.3]
        for i, q in enumerate(('testa_giu', 'testa_su', 'testa_sx', 'testa_dx')):
            vedi(pz + vi, f'prove/elm_q{i}.png', [V(a, 12, (0, -.03, 1.62), .42) for a in (180, 130, 20, -90)], w=520, h=520, colonne=4, posa=q, corpo=False)
