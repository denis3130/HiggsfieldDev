# mosse_pesanti.py: H, Riposte, Kick, Parry, Block, BlockHit del cavaliere (gruppo «pesanti»). Assi e canali: vedi chiavi.py.
from chiavi import *
from chiavi import _risolvi
_g = None
def g0():
    """la guardia di tutto il gioco (T=1)"""
    global _g
    if _g is None: _g = guardia().istante(0)
    return _g
def strada(dist, strike, dur, fps=60):
    """la stessa curva di percorso() in gioco/js/combattimento.js: così i piedi non pattinano anche se il gioco usa solo ev.dist"""
    a, b = max(.02, strike[0] - .24), strike[1] + .05; t = np.arange(int(round(dur * fps)) + 1) / fps; u = np.clip((t - a) / (b - a), 0, 1); return [(x, (0, dist * v)) for x, v in zip(t, u ** 3 * (u * (6 * u - 15) + 10))]
def fine(M, dentro=.10, fuori=.14, **ev):
    raccorda(M, g0(), dentro, fuori); st = getattr(M, 'strada', None)
    ev.setdefault('dist', round(float(st[-1, 2]), 2) if st is not None else 0.); M.ev.update(ev)
    M.fps_uscita = 60
    if ev['dist'] == 0: M.ev.pop('avanza', None)
    return M
def palmo(M, k, peso, tilt=0., gomito=(-.45, -.85, -.10), dita=.30, spess=.030, fermo=None, lascia=None):
    """palmo sinistro sul piatto della lama a k metri dal pugno destro, dal lato del corpo, dita di traverso alla lama. peso: curva; tilt: gradi delle dita verso la punta"""
    w = M.curva(peso); R, P = M.mondo(); S_, o = R['Spada'], P['Spada']; y = S_[..., 1]; Rt = R['Spine'] @ RB['Spine'].T; av = Rt[..., 2]; n = S_[..., 0]; n = n * np.sign((n * av).sum(1))[:, None]; f = np.cross(n, y); f = f * np.sign((f * Rt[..., 1]).sum(1))[:, None]
    tl = np.radians(M.curva(tilt))[:, None]; Y = nz(f * np.cos(tl) + y * np.sin(tl)); C = o + y * M.curva(k)[:, None] - n * spess; Rm = terna(Y, n); Rm = np.stack([np.cross(Y, n), Y, n], -1); W = C - Y * .078; i = 0 if fermo is None else int(round(fermo * M.fps)); Rm[:i] = Rt[:i] @ (Rt[i].T @ Rm[i]); O = P['Spine']; W[:i] = O[:i] + ap(Rt[:i], Rt[i].T @ (W[i] - O[i]))                                                    # la mano va dritta al punto d'incontro davanti al petto e la lama le arriva nel palmo (a inseguirla il gomito si stirava e scattava)
    if lascia is not None: j = int(round(lascia * M.fps)); W[j:] = O[j:] + ap(Rt[j:], Rt[j].T @ (W[j] - O[j])); Rm[j:] = Rt[j:] @ (Rt[j].T @ Rm[j])                 # poi la mano resta aperta davanti al petto: la lama se ne va da sola
    b = M.copia(); q = M.copia(); q._due_ossa('LeftArm', 'LeftForeArm', 'LeftHand', W, ap(Rt, np.broadcast_to(g3(gomito), W.shape)), Rm, np.ones(M.T)); q.torci()
    for n_ in ('LeftArm', 'LeftForeArm', 'LeftHand'): M.L[n_] = slerpR(b.L[n_], q.L[n_], w)
    return M.dita('S', dita, w)
def infilza(K, punto, peso):
    """nel tratto in cui peso=1 la lama passa sempre per un punto fisso rispetto alla radice (il nemico trafitto: x destra, y, z avanti): la mano si muove, la ferita no"""
    x, T = K.x, len(K.x); M = K._corpo(x, T); R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; C = P['Spine'] + ap(RP, OP - PB['Spine']) + ap(RP, punti(K.M, x, (.20, .14, 0)) * FL); d = ap(np.swapaxes(RP, -1, -2), nz(g3(punto) + M.radice - C)) * FL; w = num(peso, x); K.L = nz(sfera(K.L, x) * (1 - w) + d * w); return K
def in_aria(M, lato, t0, t1, ch, passo, ginocchio):
    """gamba in volo: ch [(t, (x destra, y alto, z avanti) della caviglia rispetto alla radice)], passo [(t, gradi: + punta giù)], ginocchio [(t, direzione)] assi del mondo; parte e arriva dove sta il piede in t0 e t1"""
    L_ = LATO[lato]; R, P = M.mondo(); i, j = [int(round(t * M.fps)) for t in (t0, t1)]; q = P[L_ + 'Foot'].copy(); m = np.arange(i, j + 1); x = M.t[m]; C = num([(t0, q[i] * FL)] + ch + [(t1, q[j] * FL)], x) * FL; F0 = R[L_ + 'Foot'].copy(); D = F0 @ RB[L_ + 'Foot'].T; e = lambda G: np.degrees([math.atan2(-G[0, 2], G[2, 2]), math.asin(np.clip(-G[1, 2], -1, 1))]); a0, a1 = e(D[i]), e(D[j])
    an = num([(t0, a0[1])] + passo + [(t1, a1[1])], x)[:, 0]; im = num([(t0, a0[0]), (t0 + .5 * (t1 - t0), 6.), (t1, a1[0])], x)[:, 0]; Rf = F0.copy(); Rf[m] = Ry(np.radians(-im)) @ Rx(np.radians(an)) @ RB[L_ + 'Foot']; q[m] = C; u_ = nz(P[L_ + 'Foot'] - P[L_ + 'UpLeg']); pol = P[L_ + 'Leg'] - P[L_ + 'UpLeg']; pol = nz(pol - u_ * (pol * u_).sum(1, keepdims=True)); g = sfera(ginocchio, x) * FL; s = np.clip(np.minimum((x - t0), (t1 - x)) / .07, 0, 1)[:, None]; pol[m] = nz(pol[m] * (1 - s) + g * s)
    v = {n: M.L[n].copy() for n in (L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot')}; M._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', q, pol, Rf, np.ones(M.T)); [v[n].__setitem__(m, M.L[n][m]) for n in v]; M.L.update(v); M.L[L_ + 'ToeBase'][m] = slerpR(M.L[L_ + 'ToeBase'][m], np.broadcast_to(LOC[L_ + 'ToeBase'], (len(m), 3, 3)), s[:, 0]); return M

# ------------------------------------------------------------------ H: la posa del cero
def H():
    st = [.61, .76]; D = 1.60; K = Chiavi(D); K.radice = strada(.75, st, D)
    K.B = [(0, G['B']), (.12, (28, 7, 2, -14)), (.34, (38, -3, 5, -13)), (.48, (41, -4, 6, -16)), (.56, (20, 6, 1, -14)), (.655, (-4, 16, -1, -21)), (.76, (-16, 22, -3, -29)), (.83, (-18, 23, -3, -31)), (.98, (-14, 20, -3, -28)), (1.10, (-2, 10, -1, -21)), (1.26, (14, 5, 1, -11)), (D, G['B'])]
    K.P = [(0, G['P']), (.14, (36, 8, 4)), (.36, (52, -8, 6)), (.48, (56, -9, 7)), (.575, (38, 4, 3)), (.665, (6, 27, 0)), (.765, (-16, 40, -5)), (.835, (-20, 43, -6)), (.98, (-16, 38, -5)), (1.12, (-2, 24, -2)), (1.28, (16, 12, 0)), (D, G['P'])]
    K.M = [(0, G['M']), (.14, (.22, -.14, .42)), (.36, (.29, .19, .27)), (.48, (.31, .22, .24)), (.57, (.24, .24, .34)), (.675, (.05, .02, .53)), (.765, (.06, -.26, .44)), (.835, (.06, -.30, .41)), (.98, (.07, -.30, .38)), (1.12, (.10, -.33, .30)), (1.28, (.18, -.34, .27)), (D, G['M'])]
    K.L = [(0, G['L']), (.14, (-.42, .45, .78)), (.25, (-.12, .90, .42)), (.36, (.05, .99, -.10)), (.48, (.10, .96, -.25)), (.57, (.10, .90, -.42)), (.625, (.06, .92, .38)), (.68, (.02, .16, .98)), (.765, (.06, .30, .95)), (.835, (.05, .37, .92)), (.98, (.04, .39, .92)), (1.12, (-.08, .22, .97)), (1.28, (-.10, .02, .99)), (D, G['L'])]
    K.S = [(0, G['S']), (.16, (-.30, -.24, .38)), (1.1, (-.14, -.32, .36)), (1.34, (-.36, -.28, .32)), (D, G['S'])]; K.mani2 = [(0, 0), (.05, 0), (.23, 1), (1.18, 1), (1.36, 0), (D, 0)]
    K.anca = [(0, (.01, 0)), (.36, (.06, -.12)), (.48, (.07, -.14)), (.65, (0, -.05)), (.78, (0, 0)), (.98, (0, -.02)), (1.12, (.03, -.14)), (1.28, (.03, -.08)), (D, (.01, 0))]
    K.piede('S', (0, .10, -.13, .24, -5), (.24, .48, -.12, .20, -8, 24), (.615, D, -.13, .99, -5)); K.piede('D', (0, .61, .15, -.24, 45), (.75, 1.18, .16, .20, 40, 18), (1.40, D, .15, .51, 45))
    rz = lambda t: float(np.interp(t, [a for a, _ in strada(.75, st, D)], [b[1] for _, b in strada(.75, st, D)])); M = K.costruisci(); in_aria(M, 'S', .47, .683, [(t, (x, y, z - rz(t))) for t, x, y, z in ((.51, -.135, .245, .42), (.55, -.133, .245, .62), (.583, -.13, .20, .785), (.617, -.13, .143, .905), (.65, -.13, .098, .970))], [(.52, 2), (.57, -14), (.617, -19), (.65, -12)], [(.47, (-.12, .1, 1)), (.683, (-.12, .1, 1))])      # il piede arriva a terra col ginocchio ancora piegato (il passo automatico lo allungava a gamba tesa)
    return fine(M, strike=st, cancel=1.04, carica=.42, passi=[[.617, 'S'], [.75, 'D'], [1.383, 'D']])

# ------------------------------------------------------------------ parata a mezza spada
BL = dict(B=(8, 8, 0, -16), P=(12, 14, 0), M=(.19, .085, .36), L=(-.975, .20, .06), filo=(.15, .87, .47), k=.50, anca=(.01, .03), S=(-.30, .12, .35))
def Parry():
    D = .62; K = Chiavi(D); K.B = [(0, G['B']), (.085, BL['B']), (.12, (0, 11, -1, -19)), (.20, (32, 3, 4, -9)), (.28, (35, 2, 4, -9)), (D, G['B'])]; K.P = [(0, G['P']), (.085, BL['P']), (.12, (2, 18, -2)), (.21, (48, 0, 7)), (.29, (53, 0, 7)), (D, G['P'])]
    K.M = [(0, G['M']), (.085, BL['M']), (.12, (.18, .10, .43)), (.20, (.46, .06, .28)), (.28, (.48, .03, .26)), (.42, (.38, -.20, .26)), (D, G['M'])]; K.L = [(0, G['L']), (.085, BL['L']), (.12, (-.95, .27, .17)), (.20, (-.22, .93, .30)), (.28, (-.12, .95, .26)), (.42, (.02, .40, .92)), (D, G['L'])]
    K.filo = [(0, (.2, .9, .2)), (.085, BL['filo']), (.12, BL['filo']), (.20, (.8, .2, .5)), (D, (.8, .1, .5))]; K.costo_filo = num([(0, 0), (.07, 1.5), (.13, 1.5), (.22, .3), (.4, 0), (D, 0)], K.x)[:, 0]; K.polo['D'] = (.85, -.5, -.15)
    K.S = [(0, G['S']), (.085, BL['S']), (.16, (-.24, .06, .42)), (.26, (-.44, -.08, .28)), (.40, (-.54, -.20, .22)), (D, G['S'])]; K.manoS = [(0, G['manoS']), (.06, .1), (.2, .1), (.4, .2), (D, G['manoS'])]
    K.anca = [(0, (.01, 0)), (.085, BL['anca']), (.12, (-.01, .08)), (.22, (.06, -.04)), (D, (.01, 0))]; K.piede('S', (0, D, *G['piedeS'])); K.piede('D', (0, D, *G['piedeD']))
    M = K.costruisci(); palmo(M, BL['k'], [(0, 0), (.075, 1), (.14, 1), (.27, 0), (D, 0)], fermo=.0833, lascia=.1333); return fine(M, .05, .12, finestra=[.06, .27], cancel=.40, tieni=.085)
_presa = None
def _fissa(M):
    """mano destra e gomito fermi rispetto alla lama e al petto (il risolutore a griglia di _risolvi fa tremare il polso di 1-2 gradi nelle pose tenute)"""
    global _presa
    R, P = M.mondo(); Rt = R['Spine'] @ RB['Spine'].T; Rp = R['PresaD']
    if _presa is None: _presa = (Rt[0].T @ Rp[0][:, 2], Rt[0].T @ (P['RightForeArm'][0] - P['RightArm'][0]))
    p, Rm = M.mano_da_presa('D', P['PresaD'], terna(Rp[..., 1], Rt @ _presa[0])); M._due_ossa('RightArm', 'RightForeArm', 'RightHand', p, Rt @ _presa[1], Rm, np.ones(M.T)); q = {n: M.L[n].copy() for n in ('LeftForeArm', 'LeftHand')}; M.torci(); M.L.update(q); return M
def _blocco(D, spinta=None):
    K = Chiavi(D); n = 49 if spinta is None else 25; x = np.linspace(0, D, n); on = 2 * np.pi / D
    if spinta is None:
        r = lambda t, r0=0.: .5 * (1 - math.cos(on * (t - r0))); s = lambda t, r0=0.: math.sin(on * (t - r0))
        b, p, m, l = BL['B'], BL['P'], BL['M'], BL['L']; K.B = [(t, (b[0] + .8 * s(t), b[1], 0, b[3] - .7 * r(t))) for t in x]; K.P = [(t, (p[0] + 1.2 * s(t, .05), p[1] - 1.8 * r(t, .05), .5 * s(t))) for t in x]; K.M = [(t, (m[0], m[1] + .010 * r(t, .2), m[2] + .006 * s(t, .2))) for t in x]; K.L = [(t, (l[0], l[1] + .022 * s(t, .3), l[2] + .015 * r(t, .35))) for t in x]; K.anca = [(t, (.01 + .008 * s(t), .03)) for t in x]
    else:
        q = num([(0, 0), (.045, 1), (.075, .92), (.19, -.10), (D, 0)], x)[:, 0]; q2 = num([(0, 0), (.065, 1), (.10, .85), (.22, -.08), (D, 0)], x)[:, 0]
        b_, p, m, l = BL['B'], BL['P'], BL['M'], BL['L']; K.B = [(t, (b_[0] + 6 * a, b_[1] - 7 * a, 3 * a, b_[3] - 7 * b)) for t, a, b in zip(x, q, q2)]; K.P = [(t, (p[0] + 8 * a, p[1] - 13 * b, 7 * a)) for t, a, b in zip(x, q, q2)]; K.M = [(t, (m[0] + .015 * a, m[1] - .035 * a, m[2] - .07 * a)) for t, a in zip(x, q)]; K.L = [(t, (l[0], l[1] - .20 * b, l[2] - .12 * a)) for t, a, b in zip(x, q, q2)]; K.anca = [(t, (.01, .03 - .055 * a)) for t, a in zip(x, q)]; K.testa = [(t, (0, 6 + 9 * b, 0)) for t, b in zip(x, q2)]
    K.filo = [(0, BL['filo'])]; K.costo_filo = 1.5; K.polo['D'] = (.85, -.5, -.15); K.S = [(0, BL['S'])]; K.testa = K.testa or [(0, (0, 6, 0))]; K.piede('S', (0, D, *G['piedeS'])); K.piede('D', (0, D, *G['piedeD'])); return palmo(_fissa(K.costruisci()), BL['k'], 1.)
def Block(): M = _blocco(2.); M.loop = True; M.ev.pop('avanza', None); return M
def BlockHit():
    _blk(); M = _blocco(.30, 1); raccorda(M, _blk().istante(0), .02, .05); M.ev.pop('avanza', None); M.ev.update(dist=0., cancel=.20); M.fps_uscita = 60; return M
_b = None
def _blk():
    global _b
    if _b is None: _b = Block()
    return _b

# ------------------------------------------------------------------ colpo di risposta (il nemico sta a 1,25 m e ci resta: la mossa non sposta la radice)
def Riposte():
    D = 1.95; K = Chiavi(D)
    K.B = [(0, G['B']), (.24, (44, 4, 3, -17)), (.32, (46, 4, 3, -18)), (.42, (4, 16, 0, -22)), (.50, (-4, 18, -1, -25)), (.64, (-2, 14, 0, -21)), (.70, (-6, 18, -1, -24)), (.87, (16, 6, 2, -24)), (.99, (-34, 24, 4, -15)), (1.05, (-38, 25, 4, -15)), (1.16, (16, 10, 3, -20)), (1.26, (44, 0, 5, -15)), (1.36, (47, -2, 5, -13)), (1.50, (45, 2, 4, -16)), (1.72, (26, 5, 1, -10)), (D, G['B'])]
    K.P = [(0, G['P']), (.24, (60, 10, 5)), (.32, (63, 11, 5)), (.42, (2, 26, -2)), (.50, (-8, 30, -4)), (.64, (-4, 26, -2)), (.70, (-12, 32, -4)), (.87, (24, 18, 4)), (.99, (-52, 38, 10)), (1.05, (-58, 38, 12)), (1.16, (18, 14, 6)), (1.27, (60, -2, 9)), (1.36, (67, -5, 9)), (1.50, (62, 5, 8)), (1.72, (36, 9, 2)), (D, G['P'])]
    K.M = [(0, G['M']), (.24, (.30, -.22, .10)), (.32, (.31, -.21, .08)), (.43, (.05, -.17, .49)), (.51, (.04, -.19, .50)), (.63, (.06, -.17, .44)), (.71, (.04, -.19, .50)), (.87, (.10, -.12, .47)), (.93, (.20, -.14, .36)), (.99, (.26, -.22, .28)), (1.05, (.28, -.24, .27)), (1.16, (.36, -.06, .46)), (1.26, (.56, .04, .32)), (1.34, (.59, .06, .27)), (1.50, (.54, -.06, .26)), (1.72, (.36, -.32, .20)), (D, G['M'])]
    K.L = [(0, G['L']), (.24, (-.84, .02, .54)), (.32, (-.85, .03, .52)), (.42, (-.04, .30, .95)), (.50, (.06, .36, .93)), (.64, (.02, .32, .95)), (.70, (.10, .38, .92)), (.86, (-.26, .36, .90)), (.99, (.66, .42, .62)), (1.05, (.70, .40, .59)), (1.16, (.42, .16, .89)), (1.26, (.72, .42, .55)), (1.34, (.66, .66, .36)), (1.50, (.56, .66, .50)), (1.72, (.02, .22, .97)), (D, G['L'])]
    K.S = [(0, G['S']), (.15, (-.34, -.24, .36)), (1.16, (-.20, -.10, .36)), (1.30, (-.40, -.08, .20)), (1.50, (-.52, -.18, .14)), (D, G['S'])]; K.mani2 = [(0, 0), (.03, 0), (.22, 1), (1.09, 1), (1.20, 0), (D, 0)]
    K.anca = [(0, (.01, 0)), (.24, (.05, -.10)), (.32, (.06, -.12)), (.42, (0, .32)), (.50, (0, .37)), (.64, (.01, .31)), (.70, (0, .39)), (.78, (.01, .26)), (.87, (.03, .13)), (.99, (-.02, .70)), (1.05, (-.02, .74)), (1.16, (.01, .48)), (1.26, (.04, .18)), (1.45, (.04, .12)), (1.72, (.03, .02)), (D, (.01, 0))]
    K.testa = [(0, (0, 0, 0)), (.87, (0, 0, 0)), (.99, (8, 14, 6)), (1.08, (8, 14, 6)), (1.22, (0, 0, 0)), (D, (0, 0, 0))]
    K.piede('S', (0, .08, -.13, .24, -5), (.20, .31, -.13, .20, -10, 20), (.405, 1.52, -.15, .56, -6), (1.74, D, -.13, .24, -5)); K.piede('D', (0, .42, .15, -.24, 45), (.60, .85, .16, .02, 36, 22), (.985, 1.07, .17, 1.04, 5), (1.27, D, .15, -.24, 45))
    infilza(K, (0, .74, 1.36), [(0, 0), (.36, 0), (.44, 1), (1.06, 1), (1.19, 0), (D, 0)])
    return fine(K.costruisci(), strike=[1.09, 1.24], cancel=1.46, affondo=[.36, .46], spinta=.68, spallata=.99, dist=0., distanza=1.25)

# ------------------------------------------------------------------ calcio di pianta
def Kick():
    st = [.29, .39]; D = .85; d = .22; K = Chiavi(D); K.radice = strada(d, st, D)
    K.B = [(0, G['B']), (.10, (14, 8, 0, -13)), (.20, (0, 0, -4, -9)), (.31, (-20, -20, -10, -3)), (.38, (-21, -21, -11, -5)), (.48, (-4, -4, -4, -8)), (.62, (14, 8, 1, -13)), (D, G['B'])]
    K.P = [(0, G['P']), (.10, (32, 14, 2)), (.20, (30, 10, 0)), (.31, (24, -12, -10)), (.38, (27, -14, -12)), (.48, (26, 8, -1)), (.62, (30, 14, 1)), (D, G['P'])]
    K.M = [(0, G['M']), (.12, (.36, -.30, .22)), (.24, (.50, -.14, .04)), (.31, (.54, -.10, -.04)), (.38, (.54, -.12, -.03)), (.56, (.40, -.30, .14)), (D, G['M'])]; K.L = [(0, G['L']), (.12, (-.05, .05, 1)), (.24, (.62, .30, .72)), (.31, (.80, .34, .50)), (.38, (.82, .30, .49)), (.56, (.20, .02, .98)), (D, G['L'])]
    K.S = [(0, G['S']), (.12, (-.44, -.16, .30)), (.22, (-.42, -.04, .34)), (.33, (-.56, -.06, .16)), (.39, (-.58, -.08, .14)), (.54, (-.56, -.18, .18)), (D, G['S'])]; K.anca = [(0, (.01, 0)), (.12, (-.03, .02)), (.22, (-.08, .14)), (.31, (-.08, .30)), (.38, (-.08, .31)), (.52, (-.06, .14)), (.66, (0, -.02)), (D, (.01, 0))]
    K.piede('S', (0, .04, -.13, .24, -5), (.17, D, -.13, .24 + d, -5)); K.piede('D', (0, .10, .15, -.24, 45), (.66, D, .15, -.24 + d, 45)); M = K.costruisci()
    in_aria(M, 'D', .10, .66, [(.21, (.13, .56, .20)), (.25, (.12, .70, .34)), (.31, (.06, .92, 1.09)), (.38, (.06, .90, 1.11)), (.46, (.12, .62, .42)), (.56, (.15, .24, .02))], [(.16, 40), (.23, -12), (.30, -76), (.38, -78), (.46, -20), (.58, 24)], [(.10, (.2, .1, 1)), (.23, (.15, .7, .7)), (.38, (.10, .9, .4)), (.48, (.2, .5, .85)), (.66, (.3, .1, 1))])
    return fine(M, strike=st, cancel=.52, colpisce='RightFoot', distanza=1.5)
TUTTE = dict(H=H, Riposte=Riposte, Kick=Kick, Parry=Parry, Block=Block, BlockHit=BlockHit)
def mosse(): return {n: f() for n, f in TUTTE.items()}
if __name__ == '__main__': salva('pesanti', mosse())
