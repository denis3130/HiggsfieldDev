# fiale_spada_braccio.py (gesti): distanza vera (cm) tra spada (lama, guardia, pomo) e braccio sinistro / corpo con l'armatura addosso. python anim/fiale_spada_braccio.py Accendi [da a passo]
import mosse_fiale as F; from mosse_fiale import *; from fiale_attrezzi import *
def scatola(q, y0, y1, zx, sx):
    """distanza dei punti q (assi della spada) da una lama a sezione rettangolare: y in [y0,y1], |z|<zx(y), |x|<sx"""
    y = np.clip(q[:, 1], y0, y1); return np.sqrt(np.maximum(0, np.abs(q[:, 0]) - sx) ** 2 + (q[:, 1] - y) ** 2 + np.maximum(0, np.abs(q[:, 2]) - zx(y)) ** 2)
if __name__ == '__main__':
    n = sys.argv[1]; a, b, p = [float(v) for v in (sys.argv[2:5] or (0, 9, .0333))]; M = F.FAI[n](); R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada'])
    for t in np.arange(a, min(b, M.dur) + 1e-6, p):
        i = min(M.T - 1, int(round(t * M.fps))); m = matrici(M, i, vis(M, t)); riga = []
        for nome, ini, se in (('braccio S', ('bra_', 'spa_'), ()), ('corpo', ('bus_', 'gam_', 'arm_vita', 'arm_arme', 'arm_borsa', 'arm_fodero', 'elm_', 'sto_'), ())):
            be = []
            for k, v in nuvola(m, ini).items():
                if k.endswith('_dx') or (nome == 'braccio S' and k.startswith('spa_') and not k.endswith('_sx')): continue
                q = (v - o[i]) @ R['Spada'][i]; d = min(float(scatola(q, .10, .972, LARG, .003).min()), float(scatola(q, .058, .092, lambda y: .118 + 0 * y, .008).min()), float(scatola(q, -.17, .058, lambda y: .012 + 0 * y, .012).min())); be.append((round(100 * d, 1), k))
            riga.append((nome, sorted(be)[:2]))
        print(round(float(t), 3), riga)
