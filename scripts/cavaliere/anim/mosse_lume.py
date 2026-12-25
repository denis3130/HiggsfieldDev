# mosse_lume.py: il gesto della lanterna di Wild Souls (libera ed evoca le anime, accende i camini), fatto da lui. python anim/mosse_lume.py salva
# Lui non ha una lanterna: pesca una fiala dal cinturone, la alza accanto all'elmo col vetro bene in vista sopra il pugno, la tiene ferma, la rimette nella fondina. Visiera chiusa.
# È un gesto calmo: parte e finisce sulla posa di riposo (Idle), non sulla guardia. In L'Ultimo Cero non serve.
from mosse_fiale import *
import mosse_passi as MP
from mosse import raccorda
_ID = None
def idle():
    global _ID
    if _ID is None: _ID = MP.Idle(8.0).istante(0)
    return _ID
def sinistra_di(g):
    """la mano sinistra di una posa, nel petto: centro della presa (assi delle chiavi), mano 3x3, direzione del gomito"""
    RP, O = mondoP(g); R, P = g.mondo(); Rt = RP[0].T; H = R['LeftHand'][0]; C = P['LeftHand'][0] + H @ OP_; a, e, w = [P['Left' + k][0] for k in ('Arm', 'ForeArm', 'Hand')]; u = nz(w - a); return ((Rt @ (C - O[0])) * FL, Rt @ H, tuple((Rt @ nz(e - a - u * ((e - a) @ u))) * FL))
class Lume(Fiale):
    rimessa = None                                                                                                     # (quando, in quanto): la fiala torna ESATTAMENTE dove stava
    def _fiala(s, M, x):
        super()._fiala(M, x); t1, dt = s.rimessa; i = min(M.T - 1, int(round(t1 * s.fps))); R, P = M.armatura().mondo(); L1 = R['LeftHand'][i].T @ R['Fiala2'][i]; p1 = R['LeftHand'][i].T @ (P['Fiala2'][i] - P['LeftHand'][i]); w = sm((x - t1 + dt) / dt); M.L[FM] = slerpR(M.L[FM], np.broadcast_to(L1, (M.T, 3, 3)), w); po = dict(M.pos); po[FM] = po[FM] * (1 - w)[:, None] + p1 * w[:, None]; M.pos = po
PR, ALTO, GIU, FINE = .36, .92, 1.80, 2.20                                                                              # prende, vetro in alto, rimette, fine
def lume():
    K = Lume(FINE); g = idle(); cI, hI, gI = sinistra_di(g); f = tuple(FIALA); ap_ = lambda giu: OP_ - LOC['PresaS'][:, 1] * giu
    K.B = [(0, (10, 1, 4.5, -.1)), (.18, (19, 6, 1, -3.0)), (PR, (22, 8, 0, -4.4)), (.62, (12, 2, 2, -1.6)), (ALTO, (4, -2, 3, .1)), (1.36, (4, -2.5, 3, .1)), (1.56, (13, 3, 1, -1.8)), (GIU, (21, 7, 0, -4.0)), (FINE, (10, 1, 4.5, -.1))]
    K.P = [(0, (12, 3, -3.2)), (.16, (28, 12, -3)), (PR, (32, 16, -5)), (.62, (12, 5, 0)), (ALTO, (-6, -7, 4)), (1.10, (-7, -8.5, 4.5)), (1.36, (-7, -8, 4.5)), (1.56, (14, 5, -1)), (GIU, (30, 15, -5)), (FINE, (12, 3, -3.2))]
    K.anca = [(0, (.072, -.045)), (PR, (.03, -.02)), (ALTO, (.05, -.02)), (1.36, (.05, -.02)), (GIU, (.03, -.02)), (FINE, (.072, -.045))]
    K.testa = [(0, (0, 0, 0)), (.13, (-28, 18, -3)), (PR, (-36, 27, -4)), (.62, (-26, 6, -2)), (ALTO, (-17, -11, 0)), (1.36, (-14, -12, 0)), (1.58, (-24, 12, -2)), (GIU, (-34, 25, -4)), (1.95, (-16, 12, -2)), (FINE, (0, 0, 0))]; K.sguardo = [(0, .8), (.14, .15), (ALTO, .25), (1.36, .25), (1.60, .1), (1.90, .3), (FINE, .8)]
    K.M = [(0, (.289, -.44, .07)), (PR, (.31, -.42, .02)), (ALTO, (.32, -.43, .01)), (1.36, (.32, -.43, .01)), (GIU, (.31, -.42, .02)), (FINE, (.289, -.44, .07))]; K.L = [(0, (.26, -.70, .62)), (PR, (.40, -.52, .72)), (ALTO, (.42, -.70, .56)), (1.36, (.42, -.70, .56)), (GIU, (.40, -.52, .72)), (FINE, (.26, -.70, .62))]
    K.S = [(0, G['S'])]; K.poli['D'] = [(0, GPD)]; K.kpolo = 3.; K.piede('S', (0, FINE, -.13, .17, -9)); K.piede('D', (0, FINE, .15, -.17, 34))
    su = mano((.10, .34, .93), (.98, .0, -.10)); mez = mano((.62, .22, .75), (.70, -.22, -.56)); fuori = mano((.90, -.12, .42), (.38, -.10, -.92))
    K.sin = [(0, 'petto', tuple(cI), hI), (.25, 'bacino', (f[0] + .040, f[1] + .035, f[2] + .060), ARRIVO_H, None, ap_(SOPRA)), (PR, 'bacino', tuple(FIALA + AVANTI), PRESA_H, 0, ap_(SOPRA)), (.47, 'bacino', (f[0] + .010, f[1] + .10, f[2] + .045), fuori, None, ap_(SOPRA * .6)),
             (.66, 'petto', (-.26, .06, .43), mez), (.84, 'petto', (-.345, .36, .37), su), (ALTO + .06, 'petto', (-.355, .425, .345), su, .3), (1.36, 'petto', (-.355, .43, .34), su, .3), (1.56, 'petto', (-.28, .10, .43), mez), (1.69, 'bacino', (f[0] + .012, f[1] + .095, f[2] + .050), fuori, None, ap_(SOPRA * .7)),
             (GIU, 'bacino', tuple(FIALA + AVANTI), PRESA_H, 0, ap_(SOPRA)), (1.91, 'bacino', (f[0] + .045, f[1] + .030, f[2] + .080), ARRIVO_H, None, ap_(SOPRA)), (FINE, 'petto', tuple(cI), hI)]
    K.gom = [(0, gI), (PR, (-.84, -.03, -.54)), (.60, (-.88, -.40, -.20)), (.84, (-.82, -.56, -.10)), (ALTO, (-.80, -.60, -.08)), (1.36, (-.80, -.60, -.08)), (1.58, (-.88, -.40, -.20)), (GIU, (-.84, -.03, -.54)), (FINE, gI)]
    m0 = .2; K.chiude['S'] = [(0, 1)]; K.chiude[('S', 'dita')] = [[(0, m0)] + [(PR + t, v) for t, v in l] + [(.50, 1.05), (1.68, 1.05)] + [(GIU - t, v) for t, v in l[::-1][1:]] + [(FINE, m0)] for l in PESCA]
    V_ = float(os.environ.get('VETRO', .066)) - SU0; K.fiala = (PR, .30, [(0, V_), (FINE, V_)]); K.rimessa = (GIU, .24)
    M = K.costruisci(); p = M.pos; raccorda(M, g, .08, .14); w = np.maximum(sm(1 - M.t / .08), sm((M.t - M.dur + .14) / .14)); M.pos = dict(p, Spada=p['Spada'] * (1 - w)[:, None] + OFF['Spada'] * w[:, None]) if 'Spada' in p else p
    [delattr(M, q) for q in ('radice', 'strada') if hasattr(M, q)]; M.ev.update(prende=PR, alto=ALTO, rimette=GIU, cancel=1.92, dist=0.); M.fps_uscita = 60; return M
def mosse(): return dict(Lume=lume())
if __name__ == '__main__':
    q = mosse(); M = q['Lume']; R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']); tip = o + R['Spada'][..., 1] * TIP; print('punta della spada, quota minima', round(float(tip[:, 1].min()), 3)); ii = [int(t * 60) for t in (.25, .36, .47, .66, .84, .92, 1.1, 1.36, 1.56, 1.69, 1.8, 1.91)]; print('polso', np.round(M.polso_S[ii]).tolist(), '\ngiro', np.round(M.giro_S[ii]).tolist()); fi = P['LeftHand'] + ap(R['LeftHand'], M.pos[FM]); print('vetro alto', np.round(fi[ii][:, 1], 2).tolist()); A = M.armatura().mondo()[1]['Fiala2']; print('scarto dalla fondina a presa e rimessa (mm)', [round(1000 * float(np.linalg.norm(fi[i] - A[i])), 2) for i in (int(round(PR * 60)), int(round(GIU * 60)))])
    if 'salva' in sys.argv: salva('lume', q)
