# schivate_corpo.py: costruttore per le mosse in cui il corpo rotola, cade o sta a terra (capriola, caduta, rialzata). Estende Chiavi:
#  fk[lato]     chiavi (t,(flessione anca, apertura, piega ginocchio, giro della coscia, punta del piede)) nel riferimento del bacino, per quando il piede e' in aria
#  terra[lato]  (t,peso) 1 = piede piantato (IK sugli appoggi di piede()), 0 = gamba libera (fk)
#  contatto     (t,peso) 1 = altezza del bacino calcolata: il punto piu' basso del corpo (sfere) tocca terra
#  ancore       (t0,t1,t2,osso): in quel tratto l'osso resta fermo nel mondo (x,z); l'effetto sfuma tra t1 e t2
#  torB torP   giro in piu' di bacino e petto attorno al PROPRIO asse lungo (+ = verso destra): da sdraiati alza la spalla sinistra, cosa che imb/piega non possono fare
#  Mw Sw Lw     mano destra, mano sinistra, direzione della lama nel MONDO (x destra, y su, z avanti dalla partenza) con peso: ([(t,(x,y,z))], [(t,peso)])
from chiavi import *
from chiavi import _frazione, _yxz
def _due_ossa(s, a, b, c, B, polo, Rc, w):
    """come Mossa._due_ossa, ma con la gamba nel verso giusto (nel modulo comune coscia e stinco uscivano girati di 180 gradi attorno all'osso)"""
    R, P = s.mondo(); A = P[a]; l1, l2 = np.linalg.norm(OFF[b]), np.linalg.norm(OFF[c]); B = P[c] * (1 - w)[:, None] + B * w[:, None]; Rc = R[c] if Rc is None else slerpR(R[c], Rc, w); d = B - A; D = np.linalg.norm(d, axis=1); Dm = np.clip(D, abs(l1 - l2) + 1e-4, (l1 + l2) * .9985); u = d / D[:, None]; polo = nz(polo - u * (polo * u).sum(1, keepdims=True)); ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); M = A + u * (l1 * ca)[:, None] + polo * (l1 * np.sqrt(1 - ca * ca))[:, None]; C = A + u * Dm[:, None]; va, vb = nz(M - A), nz(C - M); x = -nz(np.cross(u, polo))
    def orient(v, x, n, f): y0 = nz(OFF[f]); x0 = np.array([1., 0, 0]); x0 = nz(x0 - y0 * (x0 @ y0)); K = np.stack([x0, y0, np.cross(x0, y0)], 1); X = nz(x - v * (x * v).sum(1, keepdims=True)); return np.stack([X, v, np.cross(X, v)], -1) @ K.T
    s.da_mondo({a: orient(va, x, a, b), b: orient(vb, x, b, c), c: Rc}, [a, b, c]); return s
Mossa._due_ossa = _due_ossa
SFERE = [('Hips', (.09, -.05, -.02), .145), ('Hips', (-.09, -.05, -.02), .145), ('Spine02', (0, .03, 0), .145), ('Spine01', (0, .06, 0), .155), ('Spine', (.08, .02, 0), .165), ('Spine', (-.08, .02, 0), .165), ('LeftArm', (0, 0, 0), .095), ('RightArm', (0, 0, 0), .095), ('Head', (0, .10, .005), .145),
         ('LeftLeg', (0, 0, 0), .075), ('RightLeg', (0, 0, 0), .075), ('LeftFoot', (0, 0, 0), .06), ('RightFoot', (0, 0, 0), .06), ('LeftToeBase', (0, 0, .02), .03), ('RightToeBase', (0, 0, .02), .03), ('LeftUpLeg', (0.02, -.22, 0), .108), ('RightUpLeg', (-.02, -.22, 0), .108)]
BRACCIA = [('LeftForeArm', (0, 0, 0), .06), ('RightForeArm', (0, 0, 0), .06), ('LeftHand', (0, -.03, .03), .045), ('RightHand', (0, -.03, .03), .045)]
def quote(M, sfere=SFERE + BRACCIA):
    """{osso: altezza (T) della superficie da terra}"""
    R, P = M.mondo(); o = {}
    for n, d, r in sfere: h = P[n][:, 1] + ap(R[n] @ RB[n].T, np.array(d, float))[:, 1] - r; o[n] = np.minimum(o[n], h) if n in o else h
    return o
class Corpo(Chiavi):
    def __init__(s, dur, fps=60): super().__init__(dur, fps); s.fk = {}; s.terra = {'S': [(0, 1)], 'D': [(0, 1)]}; s.contatto = [(0, 0)]; s.ancore = []; s.Mw = s.Sw = s.Lw = None; s.luce = [(0, .05)]; s.gin = {}; s.S_su = None; s.Fw = None; s.torB = s.torP = [(0, 0)]
    def _corpo(s, x, T):
        M = Mossa.ferma(s.dur, s.fps); rd = num(s.radice, x); rad3 = np.stack([-rd[:, 0], np.zeros(T), rd[:, 1]], 1); b = num(s.B, x); p = num(s.P, x); tw = lambda c: Ry(-np.radians(num(c, x)[:, 0])); RBa, RP = Rang(b[:, :3]) @ tw(s.torB), Rang(p) @ tw(s.torP); M.radice = rad3; pf = {l: s._piede(l, x) for l in ('S', 'D')}; W = {l: np.clip(num(s.terra[l], x)[:, 0], 0, 1) for l in pf}
        if s.anca is None: an = .25 * (pf['S'][0] + pf['D'][0]) - .5 * rad3
        else: q = num(s.anca, x); an = np.stack([-q[:, 0], np.zeros(T), q[:, 1]], 1)
        an[:, 1] = 0; M.p = rad3 + an; M.p[:, 1] = PB['Hips'][1] + b[:, 3] / 100; M.p[:, 2] += PB['Hips'][2]
        D = np.swapaxes(RBa, -1, -2) @ RP; Q = {'Hips': RBa, 'Spine02': RBa @ _frazione(D, .42), 'Spine01': RBa @ _frazione(D, .74), 'Spine': RP}; M.da_mondo({k: v @ RB[k] for k, v in Q.items()}, list(Q))
        # gambe libere
        for l in ('S', 'D'):
            if l not in s.fk: continue
            f, a, k, tw, cv = np.radians(num(s.fk[l], x)).T; sg = 1 if l == 'S' else -1; L_ = LATO[l]; Th = RBa @ Ry(sg * a) @ Rx(-f) @ Ry(sg * tw); Sh = Th @ Rx(k); Fo = Sh @ Rx(cv); M.da_mondo({L_ + 'UpLeg': Th @ RB[L_ + 'UpLeg'], L_ + 'Leg': Sh @ RB[L_ + 'Leg'], L_ + 'Foot': Fo @ RB[L_ + 'Foot'], L_ + 'ToeBase': Fo @ Rx(np.minimum(0, -cv * .3)) @ RB[L_ + 'ToeBase']}, [L_ + z for z in ('UpLeg', 'Leg', 'Foot', 'ToeBase')])
        # altezza dal contatto
        def alza():
            R, P = M.mondo(); h = []
            for n, d, r in SFERE:
                y = P[n][:, 1] + ap(R[n] @ RB[n].T, np.array(d, float))[:, 1] - M.p[:, 1] - r; l = 'S' if n.startswith('Left') else 'D'
                if any(z in n for z in ('Leg', 'Foot', 'Toe')): y = y + W[l] * .8
                h.append(-y)
            return gaussian_filter1d(np.max(h, 0), .010 * s.fps, mode='nearest')
        w = np.clip(num(s.contatto, x)[:, 0], 0, 1); c = alza(); M.p[:, 1] = np.maximum(M.p[:, 1] * (1 - w) + c * w, c); s.c = c
        for t0, t1, t2, n, *off in s.ancore:                                   # il punto n fermo a terra
            R, P = M.mondo(); q = (P[n] + (ap(R[n] @ RB[n].T, np.array(off[0], float)) if off else 0))[:, [0, 2]]; i, j = int(round(t0 * s.fps)), int(round(t1 * s.fps)); o = np.zeros((T, 2)); o[i:j + 1] = q[i] - q[i:j + 1]; o[j + 1:] = o[j]; u = np.clip((x - t1) / max(1e-3, t2 - t1), 0, 1); o *= (1 - u * u * (3 - 2 * u))[:, None] if t2 > t1 else 1; M.p[:, 0] += o[:, 0]; M.p[:, 2] += o[:, 1]
        # testa
        R, P = M.mondo(); k = num(s.sguardo, x)[:, 0]; mi = rad3 + g3(s.mira); d = nz(mi - (P['Head'] + ap(R['Head'], [0, .07, .06]))); vis = np.degrees(np.stack([np.arctan2(-d[:, 0], d[:, 2]), -np.arcsin(d[:, 1]), np.zeros(T)], 1)); H = _frazione(np.swapaxes(RP, -1, -2) @ Rang(vis), k)
        if s.testa is not None: H = H @ Rang(num(s.testa, x))
        e = _yxz(H); e[:, 0] = np.clip(e[:, 0], -58, 66); e[:, 1] = np.clip(e[:, 1], -28, 46); H = Rang(e); M.da_mondo({'neck': RP @ _frazione(H, .42) @ RB['neck'], 'Head': RP @ H @ RB['Head']}, ['neck', 'Head'])
        # piedi piantati
        q = M.copia()
        for l in ('S', 'D'):
            s._gamba(q, l, *pf[l]); L_ = LATO[l]
            if l in s.gin:                                                    # ginocchio verso una direzione del mondo (chiavi)
                R, P = q.mondo(); q._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', P[L_ + 'Foot'], num(s.gin[l], x) * FL, R[L_ + 'Foot'], np.ones(T))
            for n in ('UpLeg', 'Leg', 'Foot', 'ToeBase'): M.L[L_ + n] = slerpR(M.L[L_ + n], q.L[L_ + n], W[l]) if l in s.fk else q.L[L_ + n]
        # piedi mai nel suolo mentre la gamba passa da piantata a libera: si alza la caviglia
        for l in ('S', 'D'):
            L_ = LATO[l]; R, P = M.mondo(); f = lambda n, d, r: P[n][:, 1] + ap(R[n] @ RB[n].T, np.array(d, float))[:, 1] - r; h = np.minimum(np.minimum(*M._suola(L_, R, P)), np.minimum(f(L_ + 'Foot', (0, 0, 0), .055), f(L_ + 'ToeBase', (0, -.018, .085), .012))); g = np.maximum(0, .002 - h)
            if g.max() > .002: g = gaussian_filter1d(np.maximum(g, gaussian_filter1d(g, .02 * s.fps)), .008 * s.fps); M._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', P[L_ + 'Foot'] + np.array([0, 1., 0]) * g[:, None], _ginocchio(M, L_, R, P), R[L_ + 'Foot'], np.clip(g / .004, 0, 1))
        return M
    def _braccia(s, M, x, T, posto):
        R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; Rt = np.swapaxes(RP, -1, -2); O = P['Spine'] + ap(RP, OP - PB['Spine']); K = [getattr(s, k) for k in ('S', 'M', 'L', 'polo')]; s.polo = {l: num(v, x) if isinstance(v, list) else v for l, v in s.polo.items()}; num_ = lambda c, w0: np.clip(num(c, x)[:, 0], 0, 1)[:, None] if w0 is None else w0
        if s.S is not None and not isinstance(s.S, np.ndarray): s.S = punti(s.S, x, (-.20, .14, 0))
        if s.Sw is not None: w = num(s.Sw[1], x); q = ap(Rt, num(s.Sw[0], x) * FL - O) * FL; s.S = s.S * (1 - w) + q * w
        if s.S_su is not None: w = num(s.S_su[2], x); q = P[s.S_su[0]] + ap(R[s.S_su[0]] @ RB[s.S_su[0]].T, np.array(s.S_su[1], float) * FL); q = ap(Rt, q - O) * FL; s.S = s.S * (1 - w) + q * w      # mano sinistra appoggiata su un osso (ginocchio)
        if s.S is not None: a = np.array([-.20, .14, 0]); v = s.S - a; r = np.linalg.norm(v, axis=1, keepdims=True); s.S = a + v / r * (.555 - _sopra(.555 - r, 0, .03))      # gomito sinistro mai steso del tutto
        if s.M is not None:
            C = punti(s.M, x, (.20, .14, 0)) if not isinstance(s.M, np.ndarray) else s.M; y = sfera(s.L, x) if not isinstance(s.L, np.ndarray) else s.L
            if s.Mw is not None: w = num(s.Mw[1], x); q = ap(Rt, num(s.Mw[0], x) * FL - O) * FL; C = C * (1 - w) + q * w
            Cw = O + ap(RP, C * FL); yw = ap(RP, y * FL)
            if s.Lw is not None: w = num(s.Lw[1], x); yw = nz(yw * (1 - w) + nz(sfera(s.Lw[0], x) * FL) * w)
            # la mano e la lama non entrano mai nel suolo
            lu = num(s.luce, x)[:, 0]; Cw[:, 1] = _sopra(Cw[:, 1], lu + .012); e = np.arcsin(np.clip(yw[:, 1], -1, 1)); em = np.arcsin(np.clip((lu - Cw[:, 1]) / 1.0, -1, 1)); e2 = _sopra(e, em, .06); h = nz(yw * [1, 0, 1]); yw = nz(h * np.cos(e2)[:, None] + np.array([0, 1., 0]) * np.sin(e2)[:, None]); yw = nz(gaussian_filter1d(yw, .012 * s.fps, axis=0, mode='nearest')); s.M = ap(Rt, Cw - O) * FL; s.L = ap(Rt, yw) * FL
            # braccio corto: la mano non va oltre la portata della spalla
        if s.Fw is not None: s.filo = list(zip(x, ap(Rt, nz(sfera(s.Fw[0], x) * FL)) * FL)); s.costo_filo = np.maximum(num(s.Fw[1], x)[:, 0], .001)       # guardia di piatto quando la spada e' a terra
        r = super()._braccia(M, x, T, posto); s.S, s.M, s.L, s.polo = K; return r
def _ginocchio(M, L_, R, P):
    u = nz(P[L_ + 'Foot'] - P[L_ + 'UpLeg']); g = P[L_ + 'Leg'] - P[L_ + 'UpLeg']; return g - u * (g * u).sum(1, keepdims=True) - .001 * ap(R[L_ + 'UpLeg'], np.array([0, 0, 1.]))
def _sopra(a, m, r=.03):
    """massimo morbido tra a e m"""
    d = a - m; return m + .5 * (d + np.sqrt(d * d + r * r)) if r else np.maximum(a, m)
def rapporto(M, nome=''):
    q = quote(M); print(nome, 'piu basso (cm):', {k: (round(100 * float(v.min()), 1), round(float(v.argmin()) / M.fps, 2)) for k, v in q.items() if v.min() < .02}); c = np.min([stoppino(M, n)[:, 1] for n in (1, 2, 3)], 0); print('   ceri min cm', round(100 * c.min()), 'a', round(c.argmin() / M.fps, 2)); b, a, _ = M.lama('D', -.14, 1.07); print('   spada min', round(100 * min(a[:, 1].min(), b[:, 1].min()), 1), 'a', round(min(a[:, 1].argmin(), b[:, 1].argmin()) / M.fps, 2)); print('  ', difetti(M)); print('   picchi', profilo(M)['picchi'], 'comodo', round(getattr(M, 'comodo', -1), 1))
