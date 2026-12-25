# mosse_salto.py: il salto del cavaliere, da una ripresa vera (CMU 127_28, corre e scavalca un ostacolo). python anim/mosse_salto.py salva
# Serve in Wild Souls (L'Ultimo Cero non ha il salto). Il corpo resta sul posto: su e giù lo porta il gioco, qui c'è solo quello che fa il corpo.
# Tempi suoi: 0 spinta, .33 in cima con le gambe raccolte, .51 gambe distese un attimo prima di toccare terra, .66 ginocchia piegate
from chiavi import *
from chiavi import _yxz, _frazione


def salto(voce='cmu:127_28', a=.44, b=1.24, via=(.50, .985)):
    M = Mossa.da(voce, 0, None); M.liscia([n for n in NOMI if 'Hand' not in n], .012); y = M.p[:, 1].copy(); t = M.t
    # via = (stacca, tocca): in mezzo il bacino vola su una parabola; la tolgo, resta quanto è lungo il corpo sotto il bacino
    s0, s1 = via; u = np.clip((t - s0) / (s1 - s0), 0, 1); y0, y1 = np.interp(s0, t, y), np.interp(s1, t, y); m = (t > s0) & (t < s1); q = y - (y0 + (y1 - y0) * u); alto = (q[m] * (4 * u[m] * (1 - u[m]))).sum() / ((4 * u[m] * (1 - u[m])) ** 2).sum(); print('stacco', round(y0, 3), 'tocco', round(y1, 3), 'alto', round(alto, 3), 'resto', np.round((q[m] - alto * 4 * u[m] * (1 - u[m]))[::4], 3).tolist())
    M.p[:, 1] = y - alto * 4 * u * (1 - u); M.sul_posto(medio=False); M.taglia(a, b); [delattr(M, k) for k in ('strada',) if hasattr(M, k)]
    # busto e testa: più raccolti, lo sguardo avanti (nella ripresa guarda l'ostacolo per terra)
    R, P = M.mondo(); f = lambda n: np.degrees(np.unwrap(np.radians(_yxz(R[n] @ RB[n].T)), axis=0)); B, T, H = f('Hips'), f('Spine'), f('Head'); print('bacino', np.round(B[::8]).tolist(), '\npetto', np.round(T[::8]).tolist(), '\ntesta', np.round(H[::8]).tolist())
    h0 = B[:, :1] * 0 + B[:, 0].mean(); B[:, 0] -= h0[:, 0]; T[:, 0] -= h0[:, 0]
    B = B * [.6, .8, .6]; T = np.stack([T[:, 0] * .5 + 4, np.clip(T[:, 1], 6, 40) * .75 + 5, T[:, 2] * .5], 1); H = np.stack([T[:, 0] * .15, T[:, 1] * .30 - 2, T[:, 2] * .3], 1)
    piedi = {l: (P[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'Foot'].copy(), R[LATO[l] + 'ToeBase'].copy(), P[LATO[l] + 'Leg'].copy()) for l in LATO}; Rb, Rt, Rh = Rang(B), Rang(T), Rang(H); D = np.swapaxes(Rb, -1, -2) @ Rt
    Rb0 = R['Hips'] @ RB['Hips'].T; gira = Rang(np.stack([-h0[:, 0], 0 * h0[:, 0], 0 * h0[:, 0]], 1))
    W = {'Hips': Rb, 'Spine02': Rb @ _frazione(D, .42), 'Spine01': Rb @ _frazione(D, .74), 'Spine': Rt, 'neck': Rt @ _frazione(np.swapaxes(Rt, -1, -2) @ Rh, .45), 'Head': Rh}; M.da_mondo({k: v @ RB[k] for k, v in W.items()}, list(W))
    for l, (c, rf, rt, g) in piedi.items():      # le gambe restano quelle della ripresa, girate con lui
        L_ = LATO[l]; c = ap(gira, c - M.p * [1, 0, 1]) + M.p * [1, 0, 1]; g = ap(gira, g - M.p * [1, 0, 1]) + M.p * [1, 0, 1]; R2, P2 = M.mondo(); M._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', c, g - P2[L_ + 'UpLeg'], gira @ rf, np.ones(M.T)); M.da_mondo({L_ + 'ToeBase': gira @ rt}, [L_ + 'ToeBase'])
    M.tempi([(0, 0), (.56 - a, .10), (.75 - a, .33), (.98 - a, .51), (1.10 - a, .66), (b - a, .80)])
    K = Chiavi(M.dur); K.B = K.P = None
    K.M = [(0, (.33, -.36, .02)), (.14, (.37, -.27, .05)), (.33, (.42, -.22, .06)), (.51, (.42, -.27, .06)), (.66, (.35, -.41, .09)), (.80, (.33, -.40, .06))]
    K.L = [(0, (.62, -.36, -.68)), (.14, (.70, -.26, -.64)), (.33, (.80, -.24, -.52)), (.51, (.78, -.14, -.58)), (.66, (.62, -.40, -.66)), (.80, (.62, -.38, -.66))]
    K.S = [(0, (-.36, -.12, .34)), (.12, (-.36, -.02, .38)), (.33, (-.47, -.10, .24)), (.51, (-.52, -.12, .16)), (.66, (-.42, -.28, .20)), (.80, (-.38, -.22, .24))]; K.manoS = [(0, .32), (.33, .22), (.66, .30), (.8, .32)]; K.polo['S'] = (-.55, -.62, -.50); K.costo_filo = .4
    N = K.costruisci(M); N.ev.update(cima=.33, terra=.51, piega=.66); N.fps_uscita = 60; return N
if __name__ == '__main__':
    M = salto(); R, P = M.mondo(); print('dur', M.dur, 'bacino', np.round(M.p[::5, 1], 3).tolist()); su = {l: np.minimum(*M._suola(LATO[l], R, P)) for l in LATO}; print('suole', {l: np.round(v[::5], 2).tolist() for l, v in su.items()})
    for l, n in (('S', 'Left'), ('D', 'Right')):
        a = nz(P[n + 'ForeArm'] - P[n + 'Arm']); print('braccio', l, 'dalla verticale', np.round(np.degrees(np.arccos(-a[:, 1]))[::5]).tolist())
    if 'salva' in sys.argv: salva('salto', {'Salto': M})
    foglio(M, 'prove/ani_salto.png', n=9, t=[0, .1, .2, .33, .42, .51, .58, .66, .8], viste=(180, 90, 35), w=190, h=250)
