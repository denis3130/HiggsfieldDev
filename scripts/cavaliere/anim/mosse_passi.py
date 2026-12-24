# mosse_passi.py: Idle, Guardia e i cicli (Walk, Run, Sprint, WalkBack, StrafeL, StrafeR). python anim/mosse_passi.py salva
from passi_base import *
from passi_base import _yxz, _frazione
c_ = lambda f, a=0., k=1: np.cos(TAU * k * (f - a)); GP = lambda **k: k
def _corpo(voce, a, b, dur, vel, tr, dis=None, fraz=None, alt=.03, terra=0., lim=.98, dila=None, sim=False, quota=.3, amm=(6, 4)):
    M = grezzo(voce, a, b, dur)
    if sim: M = simmetrico(M)
    if dila: M = ruota_ciclo(M, appoggio(M, 'S', alt, quota)[0]); M = dilata(M, *dila)
    M.liscia(['LeftToeBase', 'RightToeBase'], .02)
    if dis: M = disponi(M, **dis)
    M = tronco(M, **tr); n = M.T - 1; ap_ = {l: appoggio(M, l, alt, quota) for l in 'SD'}; ap_ = {l: stringi(v, n, fraz) if fraz else v for l, v in ap_.items()}; M.app = inchioda(M, vel, appo=ap_, terra=terra); molleggia(M, lim); ammorbida(M, M.app, *amm); asuolo(M); print(voce, 'appoggi', ap_, 'abbassa cm', round(100 * M.giu, 1)); dt = ((M.app['D'][0] - M.app['S'][0]) % n) / M.fps; M = ruota_ciclo(M, M.app['S'][0]); M.loop = True; M.ev = dict(passi=[[0., 'S'], [round(dt, 3), 'D']]); return M
def _fine(M, vel, **ev): M.loop = True; M.ev = dict(vel=vel, passi=M.ev['passi'], **ev); M.dita('D', 'presa'); return M
def Walk():
    M = _corpo('stile:Proud_FW', 2.73, 4.00, 1.20, (1.5, 0), dict(bacino=(4, 1, 0), petto=(9, 7, 0), k_p=(.8, .7, .5), testa=(0, 5, 0), giu=6.5, k_y=.5))
    M = braccia(M, lambda f: (.31 + .01 * c_(f, .5), -.42 - .008 * c_(f, .10, 2), .10 + .075 * c_(f, .06)), lambda f: (.34 + .05 * c_(f, .30), -.56 + .09 * c_(f, .17) - .03 * c_(f, .14, 2), .76), lambda f: (-.36, -.425 + .006 * c_(f, .1, 2), .13 - .065 * c_(f, .08))); return _fine(M, 1.5)
def Run():
    M = _corpo('ual:Jog_Fwd_Loop', 0, None, .7334, (4.4, 0), dict(bacino=(3, 8, 0), petto=(6, 17, 0), k_p=(.18, .3, .22), k_b=(1, .5, .7), testa=(0, 8, 0), k_y=.33, giu=3.5, avanti=.06), dila=(.2, .33), alt=.05, sim=True, quota=.55)
    M = braccia(M, lambda f: (.33, -.39 - .012 * c_(f, .12, 2), -.03 + .09 * c_(f, .06)), lambda f: (.62 + .05 * c_(f, .3), -.40 + .05 * c_(f, .2) - .035 * c_(f, .16, 2), -.66), lambda f: (-.335, -.17 - .03 * c_(f, .08), .23 - .10 * c_(f, .08)), fissa=.85); M.fps_uscita = 60; return _fine(M, 4.4)
def Sprint():
    M = _corpo('ual:Sprint_Loop', 0, None, .70, (5.8, 0), dict(bacino=(3, 14, 0), petto=(6, 27, 0), k_p=(.20, .4, .22), k_b=(1, .5, .7), testa=(0, 12, 0), k_y=.55, giu=3.5, avanti=.05), dila=(.18, .28), alt=.05, sim=True, quota=.55)
    M = braccia(M, lambda f: (.34, -.38 - .012 * c_(f, .12, 2), -.10 + .08 * c_(f, .06)), lambda f: (.52 + .05 * c_(f, .3), -.24 + .05 * c_(f, .2) - .035 * c_(f, .16, 2), -.82), lambda f: (-.335, -.13 - .04 * c_(f, .08), .22 - .13 * c_(f, .08)), fissa=.85); M.fps_uscita = 60; return _fine(M, 5.8)
TG = dict(bacino=(17, 4, 0), petto=(25, 9, 0), k_p=(.7, .6, .5), testa=(0, 5, 0), giu=5)
def _bg(M, a=1., ph=0.): return braccia(M, lambda f: (.27 + .008 * c_(f, .3), -.36 - .010 * a * c_(f, .12, 2), .20 + .018 * a * c_(f, .08 + ph)), lambda f: (-.56 + .03 * c_(f, .3 + ph), -.13 - .035 * a * c_(f, .18, 2) + .02 * c_(f, .2), .80), lambda f: (-.315, -.375 + .008 * c_(f, .15, 2), .17 - .025 * a * c_(f, .12 + ph)), polo_s=(-.45, -.60, -.66))
def WalkBack():
    M = _corpo('stile:Proud_BW', 4.80, 6.02, 1.1334, (-1.1, 0), dict(TG), dis=dict(S=(0, .05, 0), D=(.01, -.05, 22)), fraz=.64); return _fine(_bg(M), -1.1)
def StrafeR():
    M = _corpo('stile:Swat_SW', 47.95, 48.97, 1.0, (0, 1.05), dict(TG, petto=(26, 9, 2.5)), dis=dict(S=(.13, .11, 0), D=(-.12, -.13, 28), largo=1.1, sotto=(0, .0)), fraz=.62); return _fine(_bg(M), 1.05)
def StrafeL():
    M = _corpo('stile:Swat_SW', 51.93, 52.97, 1.0, (0, -1.05), dict(TG, petto=(24, 9, -2.5)), dis=dict(S=(.13, .11, 0), D=(-.12, -.13, 28), largo=1.1, sotto=(0, .0)), fraz=.62); return _fine(_bg(M), 1.05)
def _s(t, T, k=1, f=0.): return np.sin(TAU * k * (t / T) + f) - np.sin(f)                              # vale 0 a t=0: la guardia parte sempre dalla posa comune
def Guardia(T=7.2):
    K = Chiavi(T); x = np.linspace(0, T, 97); br = lambda t: .5 * (1 - np.cos(TAU * 2 * t / T)); pes = lambda t: _s(t, T, 1)                                  # due respiri, un cambio di peso
    G_ = G; ev = lambda t, a, b, c, d: lisciap((t - a) / (b - a)) * (1 - lisciap((t - c) / (d - c)))
    K.B = [(t, (20 + 1.6 * pes(t), 4 + .5 * br(t), 2.0 * pes(t), -7 - 1.6 * br(t - .1) - .5 * pes(t) ** 2)) for t in x]; K.anca = [(t, (.005 + .030 * pes(t), .018 * _s(t, T, 1, .6))) for t in x]; K.P = [(t, (28 + 2.0 * pes(t - .12) * (t > .12), 8 - 3.0 * br(t), -1.2 * pes(t))) for t in x]
    occ = lambda t: ev(t, 1.6, 1.95, 2.9, 3.4) * 9 - ev(t, 4.7, 5.0, 5.9, 6.5) * 11; K.testa = [(t, (occ(t), -1.2 * br(t) + 2 * ev(t, 4.7, 5.0, 5.9, 6.5), 0)) for t in x]
    rip = lambda t: ev(t, 3.85, 4.10, 4.15, 4.6); d = lambda t, q: max(0, t - q) if t < T - .4 else t - q * (T - t) / .4
    K.M = [(t, (.27 + .006 * pes(t), -.36 + .010 * br(d(t, .25)) + .012 * rip(t), .20 + .008 * pes(d(t, .2)))) for t in x]; K.L = [(t, (-.58 + .035 * pes(d(t, .4)), -.11 + .045 * br(d(t, .4)) + .09 * rip(t - .05), .80)) for t in x]; K.S = [(t, (-.30 - .006 * br(d(t, .2)), -.30 + .010 * br(d(t, .2)), .16 + .010 * pes(d(t, .3)))) for t in x]
    K.piede('S', (0, T, *G['piedeS'])); K.piede('D', (0, T, *G['piedeD'])); M = K.costruisci(); g = guardia().istante(0); raccorda(M, g, .10, .10); M.loop = True; M.ev = {}; M.L['LeftHand']; return M
def Idle(T=8.0):
    K = Chiavi(T); x = np.linspace(0, T, 129); br = lambda t: .5 * (1 - np.cos(TAU * 2 * t / T)); ev = lambda t, a, b, c, d: lisciap((t - a) / (b - a)) * (1 - lisciap((t - c) / (d - c)))
    p = lambda t: 1 - 1.7 * ev(t, 2.1, 3.0, 5.6, 6.6)                                                  # peso: 1 gamba destra, -.7 sinistra
    ce = lambda t: ev(t, 3.3, 3.8, 4.7, 5.3); gu = lambda t: ev(t, .7, 1.2, 1.8, 2.5); pr = lambda t: ev(t, 6.2, 6.42, 6.5, 6.95)
    K.B = [(t, (6 + 4 * p(t), 1 + .4 * br(t), 4.5 * p(t), -.6 - .5 * br(t) + .5 * p(t) ** 2 - 1.2 * np.exp(-((t - 2.5) / .25) ** 2) - 1.2 * np.exp(-((t - 6.1) / .3) ** 2))) for t in x]; K.anca = [(t, (.012 + .060 * p(t), -.005 - .040 * p(t))) for t in x]
    K.P = [(t, (10 + 2 * p(t - .1) - 9 * ce(t) + 4 * gu(t), 3 - 2.2 * br(t) + 1.5 * pr(t) + 2 * ce(t), -3.2 * p(t - .1) - 1.5 * ce(t))) for t in x]; K.testa = [(t, (-44 * ce(t) + 26 * gu(t), 4 + 12 * ce(t) - 1.0 * br(t) + 6 * pr(t), -7 * ce(t))) for t in x]; K.sguardo = [(0, .8)]
    K.M = [(t, (.285 + .004 * p(t), -.44 + .010 * br(t - .25) + .045 * pr(t), .06 + .04 * pr(t) + .010 * p(t))) for t in x]; K.L = [(t, (.22 + .04 * p(t - .3), -.70 + .03 * br(t - .4) + .34 * pr(t - .06), .62)) for t in x]; K.S = [(t, (-.355, -.44 + .010 * br(t - .2), .12 + .02 * p(t - .2) + .02 * ce(t))) for t in x]; K.polo['S'] = (-.45, -.60, -.66)
    K.piede('S', (0, T, -.13, .17, -9)); K.piede('D', (0, T, .15, -.17, 34)); M = K.costruisci(); M.cicla(.2); M.loop = True; M.ev = {}; return M
ELENCO = dict(Idle=Idle, Guardia=Guardia, Walk=Walk, Run=Run, Sprint=Sprint, WalkBack=WalkBack, StrafeL=StrafeL, StrafeR=StrafeR)
def mosse(solo=None): return {n: f() for n, f in ELENCO.items() if solo is None or n in solo}
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['salva']: salva('passi', mosse())
    else:
        n8 = dict(Idle=[0, 1.4, 2.5, 3.2, 4.2, 5.2, 6.1, 6.46], Guardia=[0, .9, 1.8, 2.6, 3.6, 4.12, 5.3, 6.4]); viste = (180, 90, 35)
        for n in a: M = ELENCO[n](); controllo(n, M); foglio(M, f'prove/ani_passi_{n}.png', n=9, t=n8.get(n) or np.linspace(0, M.dur, 9)[:-1], viste=viste, w=170, h=230)
