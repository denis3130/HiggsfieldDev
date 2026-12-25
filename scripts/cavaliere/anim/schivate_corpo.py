# schivate_corpo.py: costruttore per le mosse in cui il corpo rotola, cade o sta a terra (capriola, caduta, rialzata). Estende Chiavi:
#  fk[lato]     chiavi (t,(flessione anca, apertura, piega ginocchio, giro della coscia, punta del piede)) nel riferimento del bacino, per quando il piede e' in aria
#  terra[lato]  (t,peso) 1 = piede piantato (IK sugli appoggi di piede()), 0 = gamba libera (fk)
#  contatto     (t,peso) 1 = altezza del bacino calcolata: il punto piu' basso del corpo (sfere) tocca terra
#  ancore       (t0,t1,t2,osso): in quel tratto l'osso resta fermo nel mondo (x,z); l'effetto sfuma tra t1 e t2
#  torB torP   giro in piu' di bacino e petto attorno al PROPRIO asse lungo (+ = verso destra): da sdraiati alza la spalla sinistra, cosa che imb/piega non possono fare
#  Mw Sw Lw     mano destra, mano sinistra, direzione della lama nel MONDO (x destra, y su, z avanti dalla partenza) con peso: ([(t,(x,y,z))], [(t,peso)])
from chiavi import *
from chiavi import _frazione, _yxz, _trasporta, _orient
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
def _risolvi(M, l, C, y, fz, pf, RP, polo=None, ns=24, ng=36, capi=None):
    """copia di chiavi._risolvi + capi = [(fotogramma, mano 3x3 e gomito negli assi del petto)]: pose della mano da cui si parte e a cui si arriva (la guardia), cosi' la soluzione non cambia ramo da una mossa all'altra; trova insieme gomito e giro della mano attorno all'impugnatura: polso comodo, filo nel verso del colpo, gomito fuori dal busto, niente scatti"""
    L_ = LATO[l]; sg = 1 if l == 'S' else -1; pr = 'PresaD' if l == 'D' else 'PresaS'; R, P = M.mondo(); A = P[L_ + 'Arm']; T = M.T; l1, l2 = np.linalg.norm(OFF[L_ + 'ForeArm']), np.linalg.norm(OFF[L_ + 'Hand']); gr = np.radians(np.arange(ng) * 360 / ng); sw = np.radians(np.arange(ns) * 360 / ns); z0 = _trasporta(y, fz[0]); x0 = np.cross(y, z0); Z = np.cos(gr)[None, :, None] * z0[:, None] + np.sin(gr)[None, :, None] * x0[:, None]; Y = np.broadcast_to(y[:, None], Z.shape); X = np.cross(Y, Z); Rp = np.stack([X, Y, Z], -1); Rm = Rp @ LOC[pr].T; W = C[:, None] - ap(Rm, OFF[pr]); d = W - A[:, None]; D = np.linalg.norm(d, axis=-1); Dm = np.clip(D, .17, (l1 + l2) * .995); u = d / D[..., None]; ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); sa = np.sqrt(1 - ca * ca)
    giu = ap(RP, np.array([sg * .55, -.80, -.30]) if polo is None else g3(polo)); e1 = nz(giu[:, None] - u * (giu[:, None] * u).sum(-1, keepdims=True)); e2 = np.cross(u, e1); co = np.full((T, ns, ng), 0.); Rt = np.swapaxes(RP, -1, -2); mis = np.degrees(np.arccos(np.clip(np.abs((Z * fz[:, None]).sum(-1)), 0, 1))) / 45; co += (pf[:, None] * mis ** 2)[:, None]; co += ((np.maximum(0, D - (l1 + l2) * .99) * 200) ** 2)[:, None] + ((np.maximum(0, .20 - D) * 60) ** 2)[:, None]
    for i, a in enumerate(sw):
        po = np.cos(a) * e1 + np.sin(a) * e2; El = A[:, None] + u * (l1 * ca)[..., None] + po * (l1 * sa)[..., None]; fo = nz(W - El); br = nz(El - A[:, None]); ax = nz(np.cross(br, fo) + 1e-9); RF = _orient(fo, ax, OFF[L_ + 'Hand']); rel = LOC[L_ + 'Hand'].T @ np.swapaxes(RF, -1, -2) @ Rm; q = glb.quat(rel); q = q * np.where(q[..., 3:] < 0, -1, 1); tw = np.degrees(2 * np.arctan2(q[..., 1], q[..., 3])); fx = np.degrees(np.arccos(np.clip(rel[..., 1, 1], -1, 1))); e = ap(Rt[:, None], El - A[:, None]); alto = np.maximum(0, e[..., 1] - .06) * 100; den = np.maximum(0, .02 - sg * e[..., 0] - np.clip(.10 - np.abs(e[..., 2] - .0), 0, .1) * 0) * 100; co[:, i] += (fx / 28) ** 2 + (np.maximum(0, np.abs(tw) - 55) / 16) ** 2 + (tw / 90) ** 2 * .4 + (alto / 10) ** 2 + (den / 9) ** 2 + (1 - np.cos(a)) * 1.1 + (np.maximum(0, fx - 55) / 6) ** 2
    for i, H, E in (capi or []):
        i = i % T; dm = np.degrees(np.arccos(np.clip((np.einsum('kl,gkl->g', H, Rt[i] @ Rm[i]) - 1) / 2, -1, 1))); po = np.cos(sw)[:, None, None] * e1[i][None] + np.sin(sw)[:, None, None] * e2[i][None]; El = A[i] + u[i][None] * (l1 * ca[i])[None, :, None] + po * (l1 * sa[i])[None, :, None]; de = np.linalg.norm(ap(Rt[i], El - A[i]) - E, axis=-1); co[i] += (dm / 6) ** 2 * 8 + (de / .02) ** 2 * 8
    J = co[0].copy(); B = []; V = [(a, b) for a in range(-2, 3) for b in range(-2, 3)]
    for t in range(1, T): c = np.stack([np.roll(J, (a, b), (0, 1)) + 1.6 * (a * a * (24 / ns) ** 2 * .8 + b * b * (36 / ng) ** 2) for a, b in V]); k = c.argmin(0); B.append(k); J = c.min(0) + co[t]
    st = np.unravel_index(J.argmin(), J.shape); se = [st]
    for k in B[::-1]: a, b = V[k[se[-1]]]; se.append(((se[-1][0] - a) % ns, (se[-1][1] - b) % ng))
    se = np.array(se[::-1]); li = lambda q, n: gaussian_filter1d(np.unwrap(q * 2 * np.pi / n), .035 * M.fps, mode='nearest'); a, g = li(se[:, 0], ns), li(se[:, 1], ng); z = np.cos(g)[:, None] * z0 + np.sin(g)[:, None] * x0; Rp = terna(y, z); W, Rm = M.mano_da_presa(l, C, Rp); d = nz(W - A); e1 = nz(giu - d * (giu * d).sum(1, keepdims=True)); po = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(d, e1); M._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', W, po, Rm, np.ones(T)); M.comodo = J.min() / T; return M
def capo(M, i=0):
    """come tiene la spada il braccio destro nel fotogramma i: (mano, gomito) negli assi del petto"""
    R, P = M.mondo(); Rt = (R['Spine'][i] @ RB['Spine'].T).T; return Rt @ R['RightHand'][i], Rt @ (P['RightForeArm'][i] - P['RightArm'][i])
_G = {}
def posa_guardia():
    if 'g' not in _G: _G['g'] = guardia(3.6).istante(0)
    return _G['g']
class Corpo(Chiavi):
    def _braccio_spada(s, M, RP, C, y, filo):
        s._spalla(M, 'D', C); pu = C + y * .8; v = np.gradient(gaussian_filter1d(pu, 1.2, axis=0), 1 / s.fps, axis=0); v = v - y * (v * y).sum(1, keepdims=True); sp = np.linalg.norm(v, axis=1); fz = nz(v) if filo is None else nz(ap(RP, filo * FL)); pf = np.clip(sp / 5, 0, 1) ** 1.5 * 6 if filo is None else np.full(M.T, 3.); q = capo(posa_guardia()); ca = [(i, *(q if z is None else z)) for i, z in s.capi]
        _risolvi(M, 'D', C, y, fz, pf * s.costo_filo, RP, s.polo.get('D'), capi=ca)
    def __init__(s, dur, fps=60): super().__init__(dur, fps); s.fk = {}; s.terra = {'S': [(0, 1)], 'D': [(0, 1)]}; s.contatto = [(0, 0)]; s.ancore = []; s.Mw = s.Sw = s.Lw = None; s.luce = [(0, .05)]; s.gin = {}; s.S_su = None; s.Fw = None; s.capi = [(0, None), (-1, None)]; s.torB = s.torP = [(0, 0)]; s.vera = None; s.nuca = None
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
            if s.vera is not None:                                             # punti veri del modello (terra_vera.py): tronco e gambe, la testa si posa dopo
                for n, pt in s.vera.items():
                    if n == 'Head' or 'Arm' in n or 'Hand' in n: continue
                    y = (P[n][:, 1:2] + np.einsum('tij,kj->tki', R[n] @ RB[n].T, pt - PB[n])[..., 1]).min(1) - M.p[:, 1]; l = 'S' if n.startswith('Left') else 'D'; h.append(-(y + (W[l] * .8 if any(z in n for z in ('Leg', 'Foot', 'Toe')) else 0)))
                return gaussian_filter1d(np.max(h, 0), .010 * s.fps, mode='nearest')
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
        e = _yxz(H); e[:, 0] = np.clip(e[:, 0], -58, 66); e[:, 1] = np.clip(e[:, 1], -28, 46)
        if s.nuca is not None and s.vera is not None:                          # la nuca (l'elmo) si posa a terra: per ogni istante l'inclinazione che la porta a quota 0. nuca = (t, peso)
            wn = np.clip(num(s.nuca, x)[:, 0], 0, 1); pt = s.vera['Head']; G_ = np.arange(-28., 34.1, 1.); qu = []
            for g_ in G_:
                f_ = e.copy(); f_[:, 1] = g_; H_ = Rang(f_); q_ = M.copia(); q_.da_mondo({'neck': RP @ _frazione(H_, .42) @ RB['neck'], 'Head': RP @ H_ @ RB['Head']}, ['neck', 'Head']); R_, P_ = q_.mondo(); qu.append((P_['Head'][:, 1:2] + np.einsum('tij,kj->tki', R_['Head'] @ RB['Head'].T, pt - PB['Head'])[..., 1]).min(1))
            qu = np.array(qu); i_ = np.abs(qu).argmin(0); fine = np.array([np.interp(0, np.sort(qu[max(0, i - 1):i + 2, t_]), G_[max(0, i - 1):i + 2][np.argsort(qu[max(0, i - 1):i + 2, t_])]) for t_, i in enumerate(i_)]); fine = gaussian_filter1d(fine, .015 * s.fps, mode='nearest'); e[:, 1] = e[:, 1] * (1 - wn) + fine * wn; s.nuca_gradi = fine
        H = Rang(e); M.da_mondo({'neck': RP @ _frazione(H, .42) @ RB['neck'], 'Head': RP @ H @ RB['Head']}, ['neck', 'Head'])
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
