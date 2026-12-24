# fiale_guanto.py (gesti): la manopola sinistra come punti nel riferimento della mano, dito per dito e per vari gradi di chiusura -> anim/fiale_guanto.npz. Serve a mosse_fiale.py per tenere il palmo SULLA lama. Da rilanciare solo se cambia la forma dei guanti
from mosse_fiale import *; from fiale_attrezzi import *
import mosse_fiale as F
LIV = np.array([-.15, 0, .15, .35, .6, .8, 1.05])
def punti_guanto(ch, pa=0.):
    """punti del guanto (e delle scaglie, e del polsino) con le chiusure ch = [pollice, indice, medio, anulare, mignolo] e il pollice steso di `pa`"""
    g = Mossa.ferma(.05)
    for d in DITA['S']: g.L[d] = LOC[d] @ euler(np.array(PRESA['dita'].get(d, (0, 0, 0)), float)[None] * np.full((g.T, 1), ch['TIMRP'.find(d[8])]))
    g.L[F.POLLICE] = F.palmo_aperto(np.full(g.T, pa)) @ g.L[F.POLLICE]; g.armatura(); m = matrici(g, 0); R, P = g.mondo(); V = np.concatenate([v for n, v in sorted(nuvola(m, ('bra_guanto', 'bra_scaglia', 'bra_polsino')).items()) if not n.endswith('_dx')]); return ((V - P['LeftHand'][0]) @ R['LeftHand'][0]).astype(np.float32)
if __name__ == '__main__':
    V0 = punti_guanto([0] * 5); D = np.array([[punti_guanto([c if j == i else 0 for j in range(5)]) - V0 for c in LIV] for i in range(5)]); DP = np.array([punti_guanto([c, 0, 0, 0, 0], 1.) - V0 for c in LIV]); k = ((V0 + D)[..., 2].max((0, 1)) > .012) | ((V0 + DP)[..., 2].max(0) > .012)
    np.savez(os.path.join(QUI, 'fiale_guanto.npz'), livelli=LIV, V0=V0[k], D=D[:, :, k], DP=DP[:, k]); print('guanto', V0[k].shape, D[:, :, k].shape)
    for ch in ((1.05,) * 5, (0, -.06, -.03, 0, .04), (.75, .38, .42, .48, .52)): a = punti_guanto(ch)[k]; b = V0[k] + sum(D[i][:, k][0] * 0 + np.array([np.interp(ch[i], LIV, D[i][:, v, c]) for v in np.where(k)[0] for c in range(3)]).reshape(-1, 3) for i in range(5)); print('errore della somma (mm): massimo', round(1000 * float(np.abs(a - b).max()), 1), 'medio', round(1000 * float(np.abs(a - b).mean()), 2))
