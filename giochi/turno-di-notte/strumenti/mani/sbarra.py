"""La mano che spinge la barella: presa calcolata su una sbarra di gomma (lungo x, origine al centro dell'impugnatura, -z = dove si va, y su). -> dati/pose.json «barella_s»
La sbarra e' una formula, non un modello: distanza con segno da un cilindro. Uso: python strumenti/mani/sbarra.py [raggio in metri]"""
import sys, os, json
import numpy as np
import presa
R = float(sys.argv[1]) if len(sys.argv) > 1 else .0165
campo = lambda P: np.hypot(P[:, 1], P[:, 2]) - R
DITA = ('indice', 'medio', 'anulare', 'mignolo')
# come chi spinge un carrello: dorso in alto, palmo sopra e dietro la sbarra, dita che girano davanti e sotto, pollice che passa da sotto
POLL = [-.038, -R * .75, R * .70]
def presa_da(y, z, su):
    """polso a y sopra e z dietro la sbarra; su = quanto le dita puntano in alto"""
    return dict(insieme=1, passi=60, polso_libero=1.6, polso=[.004, y, z], dita=[-.06, su, -.99], dorso=[.05, .99, su], coppa=.10, pollice=[.2, .2, .2, .3, .3],
                prima=dict(chiudi={'indice': .03, 'medio': .01, 'anulare': 0, 'mignolo': -.03}, punti={'pollice': dict(p=POLL, x0=([.1, .3, 0, .3, .3], [0, 0, 0, .1, .1], [.5, .6, .2, .4, .6], [-.3, .5, 0, .2, .3], [.4, 0, -.3, .4, .5], [.8, .2, .6, .3, .4], [-.6, -.2, .4, .3, .4]), tocca=(0, .5, 1.))}),
                tocca={d + n: w for d in DITA for n, w in zip('123', (.5, 1., 1.))} | {'palmo': 1., 'pollice2': .3, 'pollice3': 1.}, punti=[('pollice3', [0, .016, -.0105], POLL, .5)])
def voto(mano, c, parla=False):
    posa, x, _ = presa.insieme(mano, campo, c, parla); M0 = np.eye(4); M0[:3, :3] = presa.base(c['dita'], c['dorso']); M0[:3, 3] = c['polso']; W, _ = mano.ossa(x, M0); d = campo(mano.pelle(W)); g = presa.gruppi_di(mano); via = sum(max(0, np.sort(d[g[o + n]])[:5].mean() * 1000 - 1.5) for o in DITA for n in '23') / 8; a, b = presa.pollice(mano, campo, posa)
    return max(0, -d.min() * 1000 - 2) + via + .15 * max(0, a - 3) + (5 if b < a else 0), posa, [round(float(v), 1) for v in (-d.min() * 1000, via, a, b)]
if __name__ == '__main__':
    from multiprocessing import Pool
    mano = presa.Mano(passo=3); C = [presa_da(y, z, su) for y in (.048, .056, .064) for z in (.066, .080, .092) for su in (-.25, .05, .35)]
    with Pool(3) as P: R_ = P.starmap(voto, [(mano, c) for c in C])
    o = sorted(range(len(C)), key=lambda i: R_[i][0]); [print(round(R_[i][0], 2), C[i]['polso'], C[i]['dita'][1], 'dentro, lontane, pollice, unghia (mm):', R_[i][2]) for i in o[:6]]; posa = R_[o[0]][1]; voto(mano, C[o[0]], True)
    f = os.path.join(presa.G, 'dati', 'pose.json'); D = json.load(open(f)); D['barella_s'] = posa; json.dump(D, open(f + '.tmp', 'w'), separators=(',', ':')); os.replace(f + '.tmp', f)
