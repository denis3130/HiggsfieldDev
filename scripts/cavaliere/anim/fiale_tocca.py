# fiale_tocca.py (gesti): controllo col guanto e la lama VERI: quanto dista il guanto dal piatto, se qualcosa passa dentro la lama, quanto dista la fiala. python anim/fiale_tocca.py [da a]
import mosse_fiale as F; from mosse_fiale import *; from fiale_attrezzi import *
def controlla(M, da=.50, a=1.0, passo=1):
    out = []; R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada'])
    for i in range(int(da * M.fps), int(a * M.fps) + 1, passo):
        m = matrici(M, i, 0.); N = nuvola(m, ('bra_guanto', 'bra_scaglia', 'bra_nocca', 'bra_dorso', 'bra_polsino', 'fia_mano')); g = np.concatenate([v for n, v in N.items() if not n.endswith('_dx') and n != 'fia_mano']); Rs = R['Spada'][i]; q = (g - o[i]) @ Rs; f = (N['fia_mano'] - o[i]) @ Rs if 'fia_mano' in N else None
        k = (np.abs(q[:, 2]) < LARG(q[:, 1])) & (q[:, 1] > .10) & (q[:, 1] < .974); su = (-q[k, 0] - np.interp(q[k, 1], [.09, .2, .575, .9, .972], [.0033, .0032, .0027, .0020, .0016])).min() if k.any() else 9; dentro = int((np.abs(q[k, 0]) < .0020).sum()) if k.any() else 0; sotto = int((q[k, 0] > .002).sum()) if k.any() else 0; gu = int(((np.abs(q[:, 1] - .075) < .017) & (np.abs(q[:, 2]) < .118) & (np.abs(q[:, 0]) < .008)).sum())
        kf = (np.abs(f[:, 2]) < .024) & (f[:, 1] > .09); fi = (-f[kf, 0] - .0035).min() if f is not None and kf.any() else 9; out.append((round(i / M.fps, 3), round(100 * float(su), 2), dentro, sotto, gu, round(100 * float(fi), 2)))
    return out
if __name__ == '__main__':
    M = F.accendi(); r = controlla(M, *[float(x) for x in sys.argv[1:3]]); print('t | guanto-piatto cm | punti dentro la lama | punti sotto | punti nella guardia | fiala-piatto cm (solo prima della rottura)')
    for a in r: print(*a, sep='  ')
