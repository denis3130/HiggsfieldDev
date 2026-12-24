# mosse_passi.py: Idle, Guardia e i cicli (Walk, Run, Sprint, WalkBack, StrafeL, StrafeR). python anim/mosse_passi.py salva
from passi_base import *
from passi_base import _yxz, _frazione
from chiavi import _piu
c_ = lambda f, a=0., k=1: np.cos(TAU * k * (f - a)); GP = lambda **k: k
def _corpo(voce, a, b, dur, vel, tr, dis=None, fraz=None, alt=.03, terra=0., lim=.98, dila=None, sim=False, quota=.3, amm=(6, 4)):
    M = grezzo(voce, a, b, dur)
    if sim: M = simmetrico(M)
    if dila: M = ruota_ciclo(M, appoggio(M, 'S', alt, quota)[0]); M = dilata(M, *dila)
    M.liscia(['LeftToeBase', 'RightToeBase'], .02)
    if sim: [M.L.__setitem__(LA + k, armR(M.L[LA + k], 6)[0]) for LA in ('Left', 'Right') for k in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]
    if dis: M = disponi(M, **dis)
    M = tronco(M, **tr); n = M.T - 1; ap_ = {l: appoggio(M, l, alt, quota) for l in 'SD'}; ap_ = {l: stringi(v, n, fraz) if fraz else v for l, v in ap_.items()}; M.app = inchioda(M, vel, appo=ap_, terra=terra); molleggia(M, lim); ammorbida(M, M.app, *amm); asuolo(M); stacca(M, vel, M.app); print(voce, 'appoggi', ap_, 'abbassa cm', round(100 * M.giu, 1)); dt = ((M.app['D'][0] - M.app['S'][0]) % n) / M.fps; M = ruota_ciclo(M, M.app['S'][0]); M.loop = True; M.ev = dict(passi=[[0., 'S'], [round(dt, 3), 'D']]); return M
def _fine(M, vel, **ev): M.loop = True; M.ev = dict(vel=vel, passi=M.ev['passi'], **ev); M.dita('D', 'presa'); return M
def Walk():
    M = _corpo('stile:Proud_FW', 2.73, 4.00, 1.20, (1.5, 0), dict(bacino=(4, 1, 0), petto=(9, 7, 0), k_p=(.8, .7, .5), testa=(0, 2, 0), giu=6.5, k_y=.5))
    M = braccia(M, lambda f: (.31 + .01 * c_(f, .5), -.42 - .008 * c_(f, .10, 2), .10 + .075 * c_(f, .06)), lambda f: (.34 + .05 * c_(f, .30), -.56 + .09 * c_(f, .17) - .03 * c_(f, .14, 2), .76), lambda f: (-.425 - .012 * c_(f, .08), -.375 - .022 * c_(f, .10) + .005 * c_(f, .1, 2), .175 - .105 * c_(f, .09)), polo_s=(-.50, -.55, -.67), mano_s=.20); return _fine(M, 1.5)
def Run():
    M = _corpo('ual:Jog_Fwd_Loop', 0, None, .7334, (4.4, 0), dict(bacino=(3, 8, 0), petto=(6, 16, 0), k_p=(.18, .3, .22), k_b=(1, .5, .7), testa=(0, 4, 0), k_y=.33, giu=3.5, avanti=.06), dila=(.2, .33), alt=.05, sim=True, quota=.55)
    M = busto(M, lambda f: (3 + 5.5 * c_(f, .0), 8 + 1.0 * c_(f, .16, 2), 2.6 * np.sin(TAU * (f - .03))), lambda f: (6 - 5.5 * c_(f, .03), 15.5 + 1.6 * c_(f, .20, 2), -1.3 * np.sin(TAU * (f - .05))), lambda f: (0 * f, 3.5 + .8 * c_(f, .24, 2), 0 * f))
    M = corsa(M, 4.4, .29, .945, .024, .155, volo=[(.17, -.70, .345), (.34, -.62, .455), (.51, -.27, .405), (.67, .09, .30), (.83, .37, .205), (.93, .40, .138)], giro=[(.17, 82), (.34, 90), (.51, 70), (.67, 31), (.83, -1), (.93, -9)], zc=.29)
    M = braccia(M, lambda f: (.33, -.39 - .012 * c_(f, .12, 2), -.03 + .09 * c_(f, .06)), lambda f: (.62 + .05 * c_(f, .3), -.40 + .05 * c_(f, .2) - .035 * c_(f, .16, 2), -.66), lambda f: (-.365 - .035 * c_(f, .08), -.185 - .065 * c_(f, .08), .235 - .135 * c_(f, .08)), polo_s=(-.50, -.62, -.60), mano_s=.30, fissa=.85); M.fps_uscita = 60; return _fine(M, 4.4)
def Sprint():
    M = _corpo('ual:Sprint_Loop', 0, None, .70, (5.8, 0), dict(bacino=(3, 13, 0), petto=(6, 26, 0), k_p=(.20, .4, .22), k_b=(1, .5, .7), testa=(0, 7, 0), k_y=.55, giu=3.5, avanti=.05), dila=(.18, .28), alt=.05, sim=True, quota=.55)
    M = busto(M, lambda f: (3 + 7 * c_(f, .0), 13 + 1.2 * c_(f, .14, 2), 2.8 * np.sin(TAU * (f - .02))), lambda f: (6 - 6.5 * c_(f, .03), 25.5 + 2.0 * c_(f, .18, 2), -1.5 * np.sin(TAU * (f - .04))), lambda f: (0 * f, 6.5 + 1.0 * c_(f, .22, 2), 0 * f))
    M = corsa(M, 5.8, .25, .925, .028, .135, volo=[(.17, -.765, .40), (.34, -.655, .53), (.51, -.26, .48), (.67, .17, .37), (.83, .47, .25), (.93, .47, .155)], giro=[(.17, 88), (.34, 98), (.51, 76), (.67, 32), (.83, 1), (.93, -9)], zc=.31)
    M = braccia(M, lambda f: (.34, -.38 - .012 * c_(f, .12, 2), -.10 + .08 * c_(f, .06)), lambda f: (.52 + .05 * c_(f, .3), -.24 + .05 * c_(f, .2) - .035 * c_(f, .16, 2), -.82), lambda f: (-.360 - .035 * c_(f, .08), -.150 - .070 * c_(f, .08), .225 - .165 * c_(f, .08)), polo_s=(-.50, -.62, -.60), mano_s=.42, fissa=.85); M.fps_uscita = 60; return _fine(M, 5.8)
TG = dict(bacino=(17, 5, 0), petto=(25, 11, 0), k_p=(.7, .6, .5), testa=(0, 3, 0), giu=6.5, k_y=.7)
def _bg(M, a=1., ph=0., via=0.):
    w = lambda f: via * (.5 + .5 * np.cos(TAU * (f - .52))) ** 1.5                                         # la mano destra si scosta quando la coscia destra si apre (StrafeR)
    return braccia(M, lambda f: (G['M'][0] + .040 * w(f) + .008 * c_(f, .3), G['M'][1] + .025 * w(f) - .010 * a * c_(f, .12, 2), G['M'][2] + .018 * a * c_(f, .08 + ph)), lambda f: (G['L'][0] + .06 * w(f) + .03 * c_(f, .3 + ph), G['L'][1] + .04 * w(f) - .035 * a * c_(f, .18, 2) + .02 * c_(f, .2), G['L'][2]), lambda f: (G['S'][0] + .012 * c_(f, .1 + ph), G['S'][1] - .006 + .010 * c_(f, .15, 2), G['S'][2] - .030 * a * c_(f, .12 + ph)), polo=G['poloD'], mano_s=G['manoS'])
def WalkBack():
    M = _corpo('stile:Proud_BW', 4.80, 6.02, 1.1334, (-1.1, 0), dict(TG), dis=dict(S=(0, .05, 0), D=(.01, -.05, 22)), fraz=.64); return _fine(_bg(M), -1.1)
def StrafeR():
    M = _corpo('stile:Swat_SW', 47.95, 48.97, 1.0, (0, 1.05), dict(TG, petto=(26, 9, 2.5)), dis=dict(S=(.13, .11, 0), D=(-.12, -.13, 28), largo=1.1, sotto=(0, .0)), fraz=.62); return _fine(_bg(M, via=1.), 1.05)
def StrafeL():
    M = _corpo('stile:Swat_SW', 51.93, 52.97, 1.0, (0, -1.05), dict(TG, petto=(24, 9, -2.5)), dis=dict(S=(.13, .11, 0), D=(-.12, -.13, 28), largo=1.1, sotto=(0, .0)), fraz=.62); return _fine(_bg(M), 1.05)
def _s(t, T, k=1, f=0.): return np.sin(TAU * k * (t / T) + f) - np.sin(f)                              # vale 0 a t=0: la guardia parte sempre dalla posa comune
def Guardia(T=7.2):
    W = .3; K = Chiavi(T + 2 * W); x = np.linspace(-W, T + W, 105); rit = lambda f, q: (lambda t: f((t - q) % T) - f(-q % T)); br = lambda t: .5 * (1 - np.cos(TAU * 2 * t / T)); pes = lambda t: _s(t, T, 1)                                  # due respiri, un cambio di peso
    G_ = G; ev = lambda t, a, b, c, d: lisciap((t - a) / (b - a)) * (1 - lisciap((t - c) / (d - c)))
    K.B = [(t, _piu(G['B'], 2.4 * pes(t), .5 * br(t), 2.0 * pes(t), -2.0 * rit(br, .1)(t) - .5 * pes(t) ** 2)) for t in x]; K.anca = [(t, (.005 + .030 * pes(t), .018 * _s(t, T, 1, .6))) for t in x]; K.P = [(t, _piu(G['P'], 3.0 * rit(pes, .12)(t), -3.8 * br(t), -1.2 * pes(t))) for t in x]
    occ = lambda t: ev(t, 1.6, 2.0, 2.9, 3.5) * 15 - ev(t, 4.7, 5.0, 5.9, 6.5) * 19; K.testa = [(t, (occ(t), -1.2 * br(t) + 2 * ev(t, 4.7, 5.0, 5.9, 6.5), 0)) for t in x]
    rip = lambda t: ev(t, 3.85, 4.10, 4.15, 4.6);
    K.M = [(t, _piu(G['M'], .006 * pes(t), .016 * rit(br, .25)(t) + .012 * rip(t), .008 * rit(pes, .2)(t))) for t in x]; K.L = [(t, _piu(G['L'], .035 * rit(pes, .4)(t), .05 * rit(br, .4)(t) + .09 * rip(t - .05), 0)) for t in x]; K.S = [(t, _piu(G['S'], -.010 * rit(br, .2)(t) + .010 * rit(pes, .35)(t), .018 * rit(br, .25)(t) + .008 * rip(t - .1), .012 * rit(pes, .3)(t))) for t in x]; K.polo['D'] = G['poloD']; K.manoS = [(t, G['manoS'] + .10 * rit(br, .5)(t) - .08 * rip(t - .1)) for t in x]
    [setattr(K, c, [(k[0] + W, *k[1:]) for k in getattr(K, c)]) for c in ('B', 'anca', 'P', 'testa', 'M', 'L', 'S', 'manoS')]; K.piede('S', (0, K.dur, *G['piedeS'])); K.piede('D', (0, K.dur, *G['piedeD'])); M = K.costruisci(); [delattr(M, q) for q in ('radice', 'strada') if hasattr(M, q)]; M.taglia(W, W + T); g = guardia().istante(0); print('stacco dalla guardia comune, gradi', max((round(float(np.degrees(np.arccos(np.clip((np.trace(g.L[k][0].T @ M.L[k][0]) - 1) / 2, -1, 1)))), 2), k) for k in NOMI)); raccorda(M, g, .16, .16); M.loop = True; M.ev = {}; return M
def Idle(T=8.0):
    W = .3; K = Chiavi(T + 2 * W); x = np.linspace(-W, T + W, 139); br = lambda t: .5 * (1 - np.cos(TAU * 2 * t / T)); ev = lambda t, a, b, c, d: lisciap((t - a) / (b - a)) * (1 - lisciap((t - c) / (d - c)))
    p = lambda t: 1 - 1.7 * ev(t, 2.1, 3.0, 5.6, 6.6)                                                  # peso: 1 gamba destra, -.7 sinistra
    ce = lambda t: ev(t, 3.3, 3.8, 4.7, 5.3); gu = lambda t: ev(t, .7, 1.2, 1.8, 2.5); pr = lambda t: ev(t, 6.2, 6.42, 6.5, 6.95)
    K.B = [(t, (6 + 4 * p(t), 1 + .4 * br(t), 4.5 * p(t), -.6 - .5 * br(t) + .5 * p(t) ** 2 - 1.2 * np.exp(-((t - 2.5) / .25) ** 2) - 1.2 * np.exp(-((t - 6.1) / .3) ** 2))) for t in x]; K.anca = [(t, (.012 + .060 * p(t), -.005 - .040 * p(t))) for t in x]
    K.P = [(t, (10 + 2 * p(t - .1) - 9 * ce(t) + 4 * gu(t), 3 - 2.2 * br(t) + 1.5 * pr(t) + 2 * ce(t), -3.2 * p(t - .1) - 1.5 * ce(t))) for t in x]; K.testa = [(t, (-44 * ce(t) + 26 * gu(t), 1.5 + 13 * ce(t) - 1.0 * br(t) + 6 * pr(t), -7 * ce(t))) for t in x]; K.sguardo = [(0, .8)]
    K.M = [(t, (.285 + .004 * p(t), -.44 + .010 * br(t - .25) + .045 * pr(t), .06 + .04 * pr(t) + .010 * p(t))) for t in x]; K.L = [(t, (.22 + .04 * p(t - .3), -.70 + .03 * br(t - .4) + .34 * pr(t - .06), .62)) for t in x]; K.S = [(t, (-.430 - .008 * p(t - .2) - .02 * ce(t), -.375 + .012 * br(t - .2) + .02 * ce(t), .165 + .02 * p(t - .2) + .03 * ce(t))) for t in x]; K.polo['S'] = (-.50, -.55, -.67); K.manoS = [(0, .22)]
    [setattr(K, c, [(k[0] + W, *k[1:]) for k in getattr(K, c)]) for c in ('B', 'anca', 'P', 'testa', 'M', 'L', 'S')]; K.piede('S', (0, K.dur, -.13, .17, -9)); K.piede('D', (0, K.dur, .15, -.17, 34)); M = K.costruisci(); [delattr(M, q) for q in ('radice', 'strada') if hasattr(M, q)]; M.taglia(W, W + T); M.cicla(.2); M.loop = True; M.ev = {}; return M
ELENCO = dict(Idle=Idle, Guardia=Guardia, Walk=Walk, Run=Run, Sprint=Sprint, WalkBack=WalkBack, StrafeL=StrafeL, StrafeR=StrafeR)
def mosse(solo=None): return {n: f() for n, f in ELENCO.items() if solo is None or n in solo}
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['salva']: salva('passi', mosse())
    else:
        n8 = dict(Idle=[0, 1.4, 2.5, 3.2, 4.2, 5.2, 6.1, 6.46], Guardia=[0, .9, 1.8, 2.6, 3.6, 4.12, 5.3, 6.4]); viste = (180, 90, 35)
        for n in a: M = ELENCO[n](); controllo(n, M); foglio(M, f'prove/ani_passi_{n}.png', n=9, t=n8.get(n) or np.linspace(0, M.dur, 9)[:-1], viste=viste, w=170, h=230)
