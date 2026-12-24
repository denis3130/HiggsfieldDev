# dove le spalle si attraversano con tutto il resto, posa per posa. python parti/spalle_incastri.py [vecchio] [sx|dx] [min mm]
import sys, os, pickle, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO; from vedi import incastri
POSE = (None, 'in_piedi', 'guardia', 'cammina', 'corsa', 'scatto', 'capriola', 'capriola2', 'carica', 'affondo', 'pesante_alto', 'pesante_basso', 'accovacciato', 'morte', 'a_terra', 'testa_sx', 'testa_dx', 'testa_giu', 'testa_su')
def controlla(pz, al, pose=POSE, minimo=.003, lato='sx'):
    f = (lambda p: not p.nome.endswith('_dx') and p.nome not in ('spa_coppa', 'spa_rotella', 'spa_rotella_laccio') and '_dx_' not in p.nome) if lato == 'sx' else (lambda p: True)
    pz = [p for p in pz if f(p)]; al = [p for p in al if p.V[:, 2].max() > 1.15 and p.V[:, 0].max() > .04 and p.nome[:3] in ('elm', 'bus', 'bra', 'sto', 'can', 'arm', 'cin', 'fia')]
    o = {}
    for r in incastri(pz + al, pose, minimo):
        if not ('spa_' in r[1] or 'spa_' in r[2]): continue
        k = tuple(sorted((r[1], r[2]), key=lambda x: not x.startswith('spa_'))); o.setdefault(k, {}); o[k][r[0]] = max(o[k].get(r[0], (0,))[0:1] + (r[4],)), r[5]
    return o
def stampa(o):
    for k, v in sorted(o.items(), key=lambda x: -max(a[0] for a in x[1].values())): print(f'{k[0]:28s} {k[1]:24s}', '  '.join(f'{p}:{a[0]:.0f}@{a[1]}' if a[0] == max(b[0] for b in v.values()) else f'{p}:{a[0]:.0f}' for p, a in v.items()))
if __name__ == '__main__':
    t0 = time.time(); pz = pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')) if 'vecchio' in sys.argv else IO.leggi('spalle'); o = controlla(pz, IO.altri('spalle')); stampa(o); print(round(time.time() - t0), 's')
