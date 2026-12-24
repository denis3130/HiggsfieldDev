# mosse_fuoco.py: Accendi, Cura, RestIn, Rest, RestOut, Dead, VisieraGiu, VisieraSu. `python anim/mosse_fuoco.py` salva il gruppo «fuoco».
# Fuoco(Chiavi) aggiunge: piedi sull'avampiede con giunture (perno), ginocchia a terra vere, spada piantata nel mondo, mani che lasciano e riprendono la spada (anche rovescia), clavicole in piu', gomiti e gambe nel tempo.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiavi import *
from chiavi import _frazione, _trasporta, _yxz
TIP = .972                                                                                                             # punta della spada vera dal centro del pugno destro
L1, L2 = float(np.linalg.norm(OFF['RightLeg'])), float(np.linalg.norm(OFF['RightFoot'])); HK = .098                  # coscia, stinco, altezza del centro del ginocchio quando il ginocchiello poggia a terra
MANO = {l: [LATO[l] + k for k in ('Shoulder', 'Arm', 'ForeArm', 'Hand')] for l in 'SD'}
DITA = {l: [n for n in NOMI if n.startswith(LATO[l] + 'Hand') and n[-1] in '123'] for l in 'SD'}
sm = lambda u: (lambda x: x * x * (3 - 2 * x))(np.clip(u, 0, 1))
def _giro(H, L_):
    """rotazione locale della mano = piega * giro attorno all'avambraccio; giro in (-180,180]"""
    ax = np.array([0, 1., 0]); rel = LOC[L_].T @ H; q = glb.quat(rel); q = q * np.where(q[..., 3:] < 0, -1, 1); tw = 2 * np.arctan2(q[..., 1], q[..., 3]); return rel @ Ry(-tw), tw
def mischia(A, B, w, L_):
    """slerp della mano senza passare mai per il giro completo del polso"""
    a, ta = _giro(A, L_); b, tb = _giro(B, L_); return LOC[L_] @ slerpR(a, b, w) @ Ry(ta * (1 - w) + tb * w)
def torci(M, k=.5):
    """come chiavi._torci, ma col giro principale: la mano non parte mai a un giro di distanza dalla guardia"""
    for L_ in ('Left', 'Right'): h = L_ + 'Hand'; _, tw = _giro(M.L[h], h); G = attorno(np.broadcast_to(LOC[h][:, 1], (M.T, 3)), tw * k); M.L[L_ + 'ForeArm'] = M.L[L_ + 'ForeArm'] @ G; M.L[h] = np.swapaxes(G, -1, -2) @ M.L[h]; M.salto = max(getattr(M, 'salto', 0), float(np.degrees(np.abs(np.diff(tw))).max()))
    return M
def mondoP(M): R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; return RP, P['Spine'] + ap(RP, OP - PB['Spine'])
class Fuoco(Chiavi):
    def __init__(s, dur, fps=60):
        super().__init__(dur, fps); s.palla = {}; s.ginoc = {}; s.clav = {}; s.poli = {}; s.pianta = None; s.modi = {}; s.lib = {}; s.palmi = {}; s.chiude = {}; s.sotto = {'D': 0., 'S': .105}; s.gambe_l = None; s.cad = None; s.dirmano = {}; s.pollici = {}
    c = lambda s, ch: num(ch, s.x)[:, 0]
    # --- piedi: perno sull'avampiede, chiavi (t,(x,z,angolo,tallone,alto))
    def _piede(s, l, x):
        if l not in s.palla: return super()._piede(l, x)
        k = num(s.palla[l], x); an, ta = k[:, 2], k[:, 3]; f0, t0 = PB[LATO[l] + 'Foot'], PB[LATO[l] + 'ToeBase']; an0 = math.degrees(math.atan2(-(t0 - f0)[0], (t0 - f0)[2])); Ry_ = Ry(np.radians(-(an - an0))); pun = np.array([(t0 - f0)[0], 0, (t0 - f0)[2] + .02]); q = np.stack([-k[:, 0], k[:, 4], k[:, 1]], 1) - ap(Ry_, pun); return q, an, (k[:, 4] < .004).astype(float), ta
    def _corpo(s, x, T):
        B0 = num(s.B, x); M = None
        for it in range(6 if s.ginoc else 1):
            s.B = [(t, tuple(b)) for t, b in zip(x, B0)]; M = super()._corpo(x, T)
            if not s.ginoc: break
            R, P = M.mondo(); d = np.zeros(T); w_ = np.zeros(T) + 1e-9
            for l, ch in s.ginoc.items(): w = num(ch, x)[:, 0]; e = HK - P[LATO[l] + 'Leg'][:, 1]; d += w * e; w_ += w
            d = d / np.maximum(w_, 1.); B0[:, 3] += 100 * d * .95
        s.B = [(t, tuple(b)) for t, b in zip(x, B0)]; s.giu = B0[:, 3]; return M
    giace = {}
    def _gamba(s, M, l, *a):
        """giace[l] = (da, sfuma, ginocchio [(t,(x,z))], alto [(t, y minima del ginocchio)], caviglia [(t,(x,y,z))], pianta [(t, gradi in punta)]): gamba abbandonata a terra. La coscia parte dall'anca e il ginocchio sta all'altezza voluta, verso il punto dato; la prima chiave si prende da dov'era"""
        super()._gamba(M, l, *a)
        if l not in s.giace: return
        da, sf, gi, al, cv, pl = s.giace[l]; L_ = LATO[l]; n = [L_ + k for k in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]; R, P = M.mondo(); i = int(round(da * s.fps)); H, B, C = P[n[0]], P[n[1]][i], P[n[2]][i]
        g = num([(da, (B[0], B[2]))] + [(t, (-v[0], v[1])) for t, v in gi], s.x); y = num([(da, B[1])] + al, s.x)[:, 0]; dy = np.clip(y - H[:, 1], -L1 * .9999, L1); h = np.stack([g[:, 0] - H[:, 0], 0 * y, g[:, 1] - H[:, 2]], 1); h[i] += 1e-6; K_ = H + nz(h) * np.sqrt(L1 ** 2 - dy ** 2)[:, None]; K_[:, 1] = H[:, 1] + dy; W = num([(da, tuple(C * FL))] + cv, s.x) * FL; W = K_ + nz(W - K_) * L2; W[:, 1] = np.maximum(W[:, 1], .06)
        q = M.copia(); q._due_ossa(n[0], n[1], n[2], W, K_ - (H + W) / 2, None, np.ones(M.T)); q.L[n[2]] = LOC[n[2]] @ Rx(np.radians(num(pl, s.x)[:, 0])); q.L[n[3]] = np.broadcast_to(LOC[n[3]], q.L[n[3]].shape).copy(); w = sm((s.x - da) / sf)
        for o in n: M.L[o] = slerpR(M.L[o], q.L[o], w if o in n[2:] else sm((s.x - da + .034) / .067))
    def _spalla(s, M, l, B, k=1.):
        super()._spalla(M, l, B, k)
        if l in s.clav: q = num(s.clav[l], s.x); sg = 1 if l == 'S' else -1; n = LATO[l] + 'Shoulder'; R, P = M.mondo(); Rt = R['Spine'] @ RB['Spine'].T; G = Ry(np.radians(-sg * q[:, 0])) @ Rz(np.radians(sg * q[:, 1])); M.da_mondo({n: Rt @ G @ np.swapaxes(Rt, -1, -2) @ R[n]}, [n])
    def _braccio_spada(s, M, RP, C, y, filo):
        s._spalla(M, 'D', C); pu = C + y * .8; v = np.gradient(gaussian_filter1d(pu, 1.2, axis=0), 1 / s.fps, axis=0); v = v - y * (v * y).sum(1, keepdims=True); sp = np.linalg.norm(v, axis=1); fz = nz(v) if filo is None else nz(ap(RP, filo * FL)); pf = np.clip(sp / 5, 0, 1) ** 1.5 * 6 if filo is None else np.full(M.T, 3.)
        g = _guardia1(); R, P = g.mondo(); c = []; off = M.radice[-1] if hasattr(M, 'radice') else 0
        for t, k in ((0, s.capi[0]), (M.T - 1, s.capi[1])):
            if k: c.append((t, P['RightForeArm'][0] + (off if t else 0), R['RightHand'][0], 6.))
        _risolvi2(M, 'D', C, y, fz, pf * s.costo_filo, RP, s.polo.get('D'), capi=c, kpolo=s.kpolo, kmoto=s.kmoto)
    capi = (True, True); kpolo = 1.1; kmoto = .30; kris = 4.; capir = (); tiene = (0, 99)                                          # tiene: da quando a quando la destra impugna davvero (fuori il braccio di base resta fermo)
    def pol(s, l): return None if l not in s.poli else sfera(s.poli[l], s.x)
    def _braccia(s, M, x, T, posto):
        RP, O = mondoP(M); Rt = np.swapaxes(RP, -1, -2); al = lambda V: ap(RP, V * FL) + O; giu = lambda W: ap(Rt, W - O) * FL; s.strada_w = M.radice
        # 1) dove sta la spada nel mondo: chiavi nel petto, mescolate con la spada piantata a terra
        Cw = al(punti(s.M, x, (.20, .14, 0))); yw = nz(ap(RP, sfera(s.L, x) * FL)); fz = None if getattr(s, 'filo', None) is None else sfera(s.filo, x)
        if s.S is not None: s._libero(M, 'S', RP, al(punti(s.S, x, (-.20, .14, 0))), None, x)
        if s.passa is not None: k_, w = num(s.passa[0], x)[:, 0], num(s.passa[1], x)[:, 0]; F = stoppino(M, s.passa[2] if len(s.passa) > 2 else 3) + np.array([0, .011, 0]); Cw = Cw * (1 - w)[:, None] + (F - yw * k_[:, None]) * w[:, None]; M.F = F; M.quanto = k_
        if s.pianta is not None:                                                                      # (peso, punta (x,z,sotto), direzione elsa->punta nel mondo in assi delle chiavi)
            w, tp, di = num(s.pianta[0], x)[:, 0], num(s.pianta[1], x), sfera(s.pianta[2], x) * FL; pt = np.stack([-tp[:, 0], -tp[:, 2], tp[:, 1]], 1); yw = nz(yw * (1 - w)[:, None] + di * w[:, None]); Cw = Cw * (1 - w)[:, None] + (pt - di * TIP) * w[:, None]
        if s.cad is not None: Cw, yw = s.cad(M, x, Cw, yw)
        # 2) mano destra sulla spada (presa normale)
        q = M.copia(); pD = s.pol('D'); s.polo['D'] = pD; ix = np.clip(np.arange(T), int(s.tiene[0] * s.fps), int(min(s.tiene[1], s.dur) * s.fps)); s._braccio_spada(q, RP, O + ap(RP, ap(Rt, Cw - O)[ix]), nz(ap(RP, ap(Rt, yw)[ix])), fz); R, P = q.mondo(); Rsp = terna(yw, R['PresaD'][..., 2])
        if getattr(s, 'filo_w', None) is not None: w, z = num(s.filo_w[0], x)[:, 0], sfera(s.filo_w[1], x) * FL; z0 = Rsp[..., 2]; z = nz(z - yw * (z * yw).sum(1, keepdims=True)); a = np.arctan2((np.cross(z0, z) * yw).sum(1), (z0 * z).sum(1)); Rsp = attorno(yw, a * w) @ Rsp
        sp = (Rsp, Cw); M.comodo = q.comodo; base = {l: {n: M.L[n].copy() for n in MANO[l]} for l in 'SD'}
        for n in MANO['D']: M.L[n] = q.L[n]
        # 3) modi delle mani: s.modi['D'/'S'] = [(nome, peso)], nome: 'libera', 'rovescio', 'presa'
        for l in s.ordine:
            for nome, pe in s.modi.get(l, []):
                w = num(pe, x)[:, 0]; k = M.copia(); K = LATO[l]
                if nome == 'libera': s.polo[l] = pD if l == 'D' and 'Dl' not in s.poli else s.pol(l + 'l') if l + 'l' in s.poli else s.pol(l); [k.L.__setitem__(n, base[l][n]) for n in MANO[l]]; s._libero(k, l, RP, s._misto(l, al, x, M, RP), s.palmi.get(l), x)
                elif nome == 'rovescio': s._spalla(k, l, Cw); kp = s.pol(l + 'r'); _ris(k, l, Cw - yw * num(s.offr[l], x)[:, 0][:, None], -yw, RP, kp, s.kris, [(t % T, P0[LATO[l] + 'ForeArm'][0], R0[LATO[l] + 'Hand'][0], 40.) for t, (R0, P0) in s.capir])
                elif nome == 'presa' and l == 'S': s._spalla(k, 'S', Cw - yw * s.sotto['S'], .8); _ris(k, 'S', Cw - yw * s.sotto['S'], yw, RP, s.pol('Sp'))
                for n in MANO[l]: M.L[n] = mischia(M.L[n], k.L[n], w, n) if n.endswith('Hand') else slerpR(M.L[n], k.L[n], w)
        # 4) dita e spada
        for l in 'DS':
            M.dita(l, 'rilassata'); g = s.chiude.get(l); g = (np.full(T, 1.) if l == 'D' else s.misto_g(x, G['manoS'], .42)[:, 0]) if g is None else num(g, x)[:, 0]
            for o in DITA[l]:
                gr = np.array(PRESA['dita'].get(o, (0, 0, 0)), float); i = 'TIMRP'.find(o[len(LATO[l]) + 4]); kd = g if (l, 'dita') not in s.chiude else num(s.chiude[(l, 'dita')][max(i, 0)], x)[:, 0]
                M.L[o] = LOC[o] @ euler(gr[None] * kd[:, None])
        torci(M)
        R, P = M.mondo(); Rt_ = np.swapaxes(R['PresaD'], -1, -2); M.L['Spada'] = Rt_ @ sp[0]; M.pos = {'Spada': ap(Rt_, sp[1] - P['PresaD'])}
        if posto: M.sul_posto_radice()
        return M
    ordine = 'DS'
    def _misto(s, l, al, x, M, RP):
        """bersaglio della mano libera: chiavi nel petto, mescolate con chiavi nel mondo (`Dw`: peso, (x destra, y, z)) o con uno stoppino (`Df`: peso, cero, scarto nel petto)"""
        C = al(punti(s.lib[l], x, (.20 if l == 'D' else -.20, .14, 0)))
        if l + 'w' in s.lib: w, W = s.lib[l + 'w']; w = num(w, x)[:, 0][:, None]; C = C * (1 - w) + num(W, x) * FL * w
        if l + 'f' in s.lib: w, n, sc = s.lib[l + 'f']; w = num(w, x)[:, 0][:, None]; M.F = stoppino(M, n); C = C * (1 - w) + (M.F + ap(RP, num(sc, x) * FL)) * w
        return C
def _ris(M, l, C, y, RP, polo, kp=1.1, capi=None):
    z = np.cross(y, ap(RP, [1., 0, 0])); fz = nz(z); _risolvi2(M, l, C, y, fz, np.full(M.T, .02), RP, polo, kpolo=kp, capi=capi)
from chiavi import _orient
def _risolvi2(M, l, C, y, fz, pf, RP, polo=None, ns=24, ng=36, capi=None, kpolo=1.1, kmoto=.30):
    """copia di chiavi._risolvi con: kpolo (peso della direzione del gomito) e capi=[(fotogramma, gomito nel mondo, mano nel mondo, peso)] per partire e finire nella stessa piega della guardia. trova insieme gomito e giro della mano attorno all'impugnatura: polso comodo, filo nel verso del colpo, gomito fuori dal busto, niente scatti"""
    L_ = LATO[l]; sg = 1 if l == 'S' else -1; pr = 'PresaD' if l == 'D' else 'PresaS'; R, P = M.mondo(); A = P[L_ + 'Arm']; T = M.T; l1, l2 = np.linalg.norm(OFF[L_ + 'ForeArm']), np.linalg.norm(OFF[L_ + 'Hand']); gr = np.radians(np.arange(ng) * 360 / ng); sw = np.radians(np.arange(ns) * 360 / ns); z0 = _trasporta(y, fz[0]); x0 = np.cross(y, z0); Z = np.cos(gr)[None, :, None] * z0[:, None] + np.sin(gr)[None, :, None] * x0[:, None]; Y = np.broadcast_to(y[:, None], Z.shape); X = np.cross(Y, Z); Rp = np.stack([X, Y, Z], -1); Rm = Rp @ LOC[pr].T; W = C[:, None] - ap(Rm, OFF[pr]); d = W - A[:, None]; D = np.linalg.norm(d, axis=-1); Dm = np.clip(D, .17, (l1 + l2) * .995); u = d / D[..., None]; ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); sa = np.sqrt(1 - ca * ca)
    giu = ap(RP, np.array([sg * .55, -.80, -.30]) if polo is None else g3(polo)); e1 = nz(giu[:, None] - u * (giu[:, None] * u).sum(-1, keepdims=True)); e2 = np.cross(u, e1); co = np.full((T, ns, ng), 0.); Rt = np.swapaxes(RP, -1, -2); mis = np.degrees(np.arccos(np.clip(np.abs((Z * fz[:, None]).sum(-1)), 0, 1))) / 45; co += (pf[:, None] * mis ** 2)[:, None]; co += ((np.maximum(0, D - (l1 + l2) * .99) * 200) ** 2)[:, None] + ((np.maximum(0, .20 - D) * 60) ** 2)[:, None]
    for i, a in enumerate(sw):
        po = np.cos(a) * e1 + np.sin(a) * e2; El = A[:, None] + u * (l1 * ca)[..., None] + po * (l1 * sa)[..., None]; fo = nz(W - El); br = nz(El - A[:, None]); ax = nz(np.cross(br, fo) + 1e-9); RF = _orient(fo, ax, OFF[L_ + 'Hand']); rel = LOC[L_ + 'Hand'].T @ np.swapaxes(RF, -1, -2) @ Rm; q = glb.quat(rel); q = q * np.where(q[..., 3:] < 0, -1, 1); tw = np.degrees(2 * np.arctan2(q[..., 1], q[..., 3])); fx = np.degrees(np.arccos(np.clip(rel[..., 1, 1], -1, 1))); e = ap(Rt[:, None], El - A[:, None]); alto = np.maximum(0, e[..., 1] - .06) * 100; den = np.maximum(0, .02 - sg * e[..., 0] - np.clip(.10 - np.abs(e[..., 2] - .0), 0, .1) * 0) * 100; co[:, i] += (fx / 28) ** 2 + (np.maximum(0, np.abs(tw) - 55) / 16) ** 2 + (tw / 90) ** 2 * .4 + (alto / 10) ** 2 + (den / 9) ** 2 + (1 - np.cos(a)) * kpolo + (np.maximum(0, fx - 55) / 6) ** 2
    for (tt, e0, r0, w) in (capi or []):
        for i, a in enumerate(sw): po = np.cos(a) * e1[tt] + np.sin(a) * e2[tt]; El = A[tt] + u[tt] * (l1 * ca[tt])[:, None] + po * (l1 * sa[tt])[:, None]; dr = np.degrees(np.arccos(np.clip((np.einsum('gij,ij->g', Rm[tt], r0) - 1) / 2, -1, 1))); co[tt, i] += w * ((np.linalg.norm(El - e0, axis=1) / .04) ** 2 + (dr / 12) ** 2)
    J = co[0].copy(); B = []; V = [(a, b) for a in range(-2, 3) for b in range(-2, 3)]
    for t in range(1, T): c = np.stack([np.roll(J, (a, b), (0, 1)) + kmoto * (a * a * (24 / ns) ** 2 * .8 + b * b * (36 / ng) ** 2) for a, b in V]); k = c.argmin(0); B.append(k); J = c.min(0) + co[t]
    st = np.unravel_index(J.argmin(), J.shape); se = [st]
    for k in B[::-1]: a, b = V[k[se[-1]]]; se.append(((se[-1][0] - a) % ns, (se[-1][1] - b) % ng))
    se = np.array(se[::-1]); li = lambda q, n: gaussian_filter1d(np.unwrap(q * 2 * np.pi / n), .035 * M.fps, mode='nearest'); a, g = li(se[:, 0], ns), li(se[:, 1], ng); z = np.cos(g)[:, None] * z0 + np.sin(g)[:, None] * x0; Rp = terna(y, z); W, Rm = M.mano_da_presa(l, C, Rp); d = nz(W - A); e1 = nz(giu - d * (giu * d).sum(1, keepdims=True)); po = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(d, e1); M._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', W, po, Rm, np.ones(T)); M.comodo = J.min() / T; return M
FERMO = None
def _guardia1():
    global FERMO
    if FERMO is None: FERMO = guardia().istante(0)
    return FERMO
def rifinisci(M, dentro=True, fuori=True):
    """inizio e fine esattamente sulla guardia"""
    g = _guardia1()
    if os.environ.get('SCARTI'): print('scarti dalla guardia (gradi) inizio/fine:', {n: [round(float(np.degrees(np.arccos(np.clip((np.trace(M.L[n][i].T @ g.L[n][0]) - 1) / 2, -1, 1))))) for i in (0, -1)] for n in ('Hips', 'Spine', 'Head', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'RightUpLeg', 'RightFoot')})
    p = getattr(M, 'pos', None); raccorda(M, g, .07 if dentro else 0, .12 if fuori else 0)
    if p is not None:
        w = np.maximum(sm(1 - M.t / .07) if dentro else 0 * M.t, sm((M.t - M.dur + .12) / .12) if fuori else 0 * M.t); M.pos = {'Spada': p['Spada'] * (1 - w)[:, None] + OFF['Spada'] * w[:, None]}
    return M
piedi_g = lambda K, l: K.piede(l, (0, K.dur, *G['piede' + l]))
def palla_g(l):
    """avampiede della guardia in chiavi `palla`"""
    x, z, a = G['piede' + l]; f0, t0 = PB[LATO[l] + 'Foot'], PB[LATO[l] + 'ToeBase']; an0 = math.degrees(math.atan2(-(t0 - f0)[0], (t0 - f0)[2])); d = Ry(np.radians(-(a - an0))) @ np.array([(t0 - f0)[0], 0, (t0 - f0)[2] + .02]); return (x - d[0], z + d[2], a, 0, 0)

def _lato_gomito():
    """da che parte sta il gomito destro nella guardia (assi del petto), perpendicolare alla retta spalla-polso"""
    R, P = _guardia1().mondo(); Rt = (R['Spine'][0] @ RB['Spine'].T).T; a, e, w = [P['Right' + k][0] for k in ('Arm', 'ForeArm', 'Hand')]; u = nz(w - a); return tuple(float(v) for v in nz((Rt @ (e - a - u * ((e - a) @ u))) * FL))
GPD = _lato_gomito()
# ------------------------------------------------------------------ Accendi
def accendi():
    K = Fuoco(1.50)
    K.B = [(0, G['B']), (.18, (22, 3, 0, -9)), (.38, (18, 4, 1, -11)), (.46, (17, 4, 1, -12)), (.62, (32, 6, 1, -14)), (.76, (30, 9, 2, -15)), (.90, (21, 11, 2, -17)), (1.05, (22, 10, 2, -15)), (1.5, G['B'])]
    K.P = [(0, G['P']), (.18, (30, 4, 1)), (.38, (27, 5, 2)), (.46, (26, 6, 2)), (.68, (50, 4, 2)), (.76, (50, 7, 2)), (.88, (32, 17, 5)), (1.05, (33, 16, 5)), (1.5, G['P'])]
    K.M = [(0, G['M']), (.14, (.12, -.06, .44)), (.25, (-.10, .06, .42)), (.33, (-.15, .19, .24)), (.38, (-.16, .27, .08)), (.46, (-.16, .27, .08)), (.72, (.24, -.10, .53)), (.78, (.36, .02, .50)), (.86, (.46, -.20, .34)), (.94, (.46, -.33, .20)), (1.06, (.45, -.34, .20)), (1.5, G['M'])]
    K.L = [(0, G['L']), (.12, (-.45, .45, .78)), (.24, (-.35, .92, .10)), (.37, (-.20, .63, -.75)), (.46, (-.21, .63, -.75)), (.53, (-.27, .59, -.76)), (.60, (-.35, .60, -.72)), (.72, (-.41, .60, -.69)), (.775, (-.52, .83, .15)), (.82, (-.10, .55, .83)), (.87, (.42, -.12, .90)), (.94, (.63, -.46, .62)), (1.06, (.63, -.48, .61)), (1.5, G['L'])]
    K.passa = ([(0, .235), (.37, .235), (.46, .245), (.53, .29), (.62, .46), (.72, .86), (.78, 1.12), (1.5, 1.12)], [(0, 0), (.25, 0), (.37, 1), (.715, 1), (.765, 0), (1.5, 0)])
    K.S = [(0, G['S']), (.40, (-.48, -.20, .27)), (.68, (-.50, -.18, .25)), (.90, (-.56, -.17, .08)), (1.10, (-.56, -.20, .10)), (1.5, G['S'])]; K.clav = {'S': [(0, (0, 0)), (.36, (5, 0)), (.70, (6, 0)), (.90, (0, 0)), (1.5, (0, 0))]}; K.poli['D'] = [(0, GPD), (.18, (.75, -.6, .1)), (.33, (.9, -.25, .3)), (.55, (.9, -.25, .3)), (.68, (.7, -.65, .0)), (.90, (.7, -.65, -.3)), (1.12, GPD), (1.5, GPD)]; K.kpolo = 5.
    K.testa = [(0, (0, 0, 0)), (.17, (-32, 2, 4)), (.33, (-32, -20, 21)), (.50, (-34, -21, 22)), (.70, (-34, -18, 20)), (.86, (0, 0, 0)), (1.5, (0, 0, 0))]; K.sguardo = [(0, .85), (.17, .2), (.30, 0), (.70, 0), (.88, .85), (1.5, .85)]
    K.radice = [(0, (0, 0)), (.56, (0, .02)), (.80, (0, .28)), (1.5, (0, .28))]; K.piede('S', (0, .56, -.13, .24, -5), (.755, 1.5, -.13, .52, -5)); K.piede('D', (0, .98, .15, -.24, 45), (1.24, 1.5, .15, .04, 45))
    M = rifinisci(K.costruisci()); t0, t1 = .46, .72; q = lambda t: float(np.interp(t, M.t, M.quanto)); fr = [[round(t, 3), round(float(np.clip((q(t) - .09) / (TIP - .09), 0, 1)), 3)] for t in np.linspace(t0, t1, 14)]; fr[-1][1] = 1.
    M.ev.update(strike=[.77, .88], cancel=.94, catena=.90, effetto=.72, dist=.28, appoggio=[.37, .46], fuoco=fr); M.fps_uscita = 60; return M

# ------------------------------------------------------------------ Cura
def cura():
    K = Fuoco(1.80)
    K.B = [(0, G['B']), (.34, (12, 4, 0, -8)), (.72, (10, 3, -1, -7)), (1.04, (10, 6, 0, -13)), (1.27, (11, 0, 0, -4.5)), (1.8, G['B'])]
    K.P = [(0, G['P']), (.16, (22, 9, 0)), (.40, (14, 9, 0)), (.70, (10, 9, 2)), (.80, (9, 10, 2)), (1.05, (11, 17, -1)), (1.28, (13, -5, 0)), (1.44, (18, 3, 0)), (1.8, G['P'])]
    K.M = [(0, G['M']), (.16, (.16, -.28, .32)), (.30, (-.02, -.24, .36)), (.60, (-.14, -.22, .30)), (1.22, (-.14, -.23, .30)), (1.46, (.04, -.25, .35)), (1.8, G['M'])]
    K.L = [(0, G['L']), (.30, (-.45, -.10, .88)), (.60, (-.30, -.62, .72)), (1.22, (-.30, -.62, .72)), (1.46, (-.45, -.05, .88)), (1.8, G['L'])]
    K.S = [(0, G['S']), (1.8, G['S'])]; K.modi['S'] = [('presa', [(0, 0), (.26, 1), (1.52, 1), (1.74, 0), (1.8, 0)])]; K.chiude['S'] = [(0, G['manoS']), (.16, .06), (.28, 1), (1.52, 1), (1.64, .22), (1.8, G['manoS'])]
    K.clav = {'S': [(0, (0, 0)), (.30, (4, 0)), (.62, (15, 2)), (.82, (15, 2)), (1.05, (4, 0)), (1.8, (0, 0))], 'D': [(0, (0, 0)), (.35, (4, 0)), (.64, (24, 4)), (.80, (24, 4)), (1.05, (8, 0)), (1.8, (0, 0))]}
    K.modi['D'] = [('libera', [(0, 0), (.31, 0), (.44, 1), (1.34, 1), (1.47, 0), (1.8, 0)])]; K.lib['D'] = [(0, (.05, -.2, .36)), (.34, (.0, -.20, .37)), (.52, (-.02, .12, .40)), (.68, (-.24, .33, .12)), (.80, (-.24, .33, .12)), (.90, (-.10, .20, .30)), (1.02, (-.03, .02, .222)), (1.24, (-.03, .03, .222)), (1.44, (.02, -.20, .37)), (1.8, (.05, -.2, .36))]
    K.ordine = 'SD'; K.lib['Df'] = ([(0, 0), (.48, 0), (.66, 1), (.80, 1), (.90, 0), (1.8, 0)], 1, [(0, (.03, .05, .06)), (.60, (.03, .05, .06)), (.72, (.0, .025, .012)), (1.8, (.0, .025, .012))])
    K.palmi['D'] = [(0, (-.5, 0, -.8)), (.34, (-.5, 0, -.8)), (.62, (-.4, -.5, -.7)), (.80, (-.4, -.5, -.7)), (1.05, (0, 0, -1)), (1.8, (-.5, 0, -.8))]; K.poli['Dl'] = [(0, (.60, -.72, -.30)), (.40, (.6, -.7, .1)), (.64, (.55, -.1, .8)), (.80, (.55, -.1, .8)), (1.06, (.7, -.6, .1)), (1.8, (.6, -.72, -.3))]
    K.chiude['D'] = [(0, 1), (.31, 1), (.42, .15), (.68, .12), (.78, 1.1), (1.26, 1.1), (1.36, .2), (1.47, 1), (1.8, 1)]
    K.testa = [(0, (0, 0, 0)), (.16, (-26, 4, 0)), (.44, (-32, -2, 8)), (.70, (-36, -6, 14)), (.84, (-32, 0, 10)), (1.04, (-4, 24, 2)), (1.28, (0, -12, 0)), (1.50, (0, 0, 0)), (1.8, (0, 0, 0))]; K.sguardo = [(0, .85), (.2, .2), (1.2, .3), (1.6, .85), (1.8, .85)]; piedi_g(K, 'S'); piedi_g(K, 'D'); 
    M = rifinisci(K.costruisci()); M.ev.update(effetto=1.08, prende=.78, cancel=1.24, dist=0.); M.fps_uscita = 60; return M

# ------------------------------------------------------------------ riposo alla lanterna
IND = -.20                                                                                                             # di quanto il corpo arretra (il centro resta dov'e' la guardia)
REST = dict(B=(8, 6, 0, -50), P=(7, 19, 0), anca=(.0, IND), punta=(.02, .59, .025), dirl=(-.01, -1, .29), pallaS=(-.135, .50, -8, 0, 0), pallaD=(.15, -.62, 2, 50, 0), testa=(0, 23, 0))
def rest(dur=5.6):
    K = Fuoco(dur); on = 2 * np.pi / dur; x = np.linspace(0, dur, 33); r = REST; c = lambda t, d=0.: .5 - .5 * math.cos(on * (t - d))
    K.B = [(t, (r['B'][0], r['B'][1] - .5 * c(t), 0, r['B'][3])) for t in x]; K.P = [(t, (r['P'][0] + .5 * math.sin(on * t), r['P'][1] - 2.6 * c(t), 0)) for t in x]; K.anca = [(0, r['anca'])]
    K.ginoc = {'D': [(0, 1)]}; K.palla = {'S': [(0, r['pallaS'])], 'D': [(0, r['pallaD'])]}
    K.testa = [(t, (r['testa'][0] + .8 * math.sin(on * (t - .9)), r['testa'][1] - 2.2 * c(t, .45), 0)) for t in x]; K.sguardo = [(0, 0)]
    K.M = [(0, (.05, .05, .35))]; K.L = [(0, (0, -1, .1))]; K.pianta = ([(0, 1)], [(0, r['punta'])], [(0, r['dirl'])]); K.filo_w = ([(0, 1)], [(0, (1, 0, 0))])
    K.offr = {'D': [(0, .015)], 'S': [(0, .105)]}; K.poli.update(Dr=[(0, (.45, -1, -.1))], Sr=[(0, (-.35, -1, -.1))]); K.modi = {'D': [('rovescio', [(0, 1)])], 'S': [('rovescio', [(0, 1)])]}; K.chiude = {'D': [(0, 1)], 'S': [(0, 1)]}
    K.clav = {l: [(t, (6, 1.2 * c(t))) for t in x] for l in 'SD'}
    K.capi = (False, False); M = K.costruisci(); M.loop = True; return M
_R0 = None
def rest0():
    global _R0
    if _R0 is None: r = rest(); _R0 = r.istante(0); _R0.pos = {'Spada': r.pos['Spada'][:1]}
    return _R0
def su_rest(M, dentro=0, fuori=0):
    """attacco esatto alla prima posa di Rest"""
    g = rest0(); p, q = M.pos['Spada'], g.pos['Spada']; raccorda(M, g, dentro, fuori); w = np.maximum(sm(1 - M.t / dentro) if dentro else 0 * M.t, sm((M.t - M.dur + fuori) / fuori) if fuori else 0 * M.t)[:, None]; M.pos = {'Spada': p * (1 - w) + q * w}; return M
INCL = (-.24, -.82, .49)                                                                                                # la spada appena posata di punta, ancora con la presa normale: braccio basso e disteso
def rest_in(dur=1.45):
    r = REST; K = Fuoco(dur); d = dur; pS, pD = palla_g('S'), palla_g('D')
    K.B = [(0, G['B']), (.30, (14, 8, 0, -14)), (.62, (10, 10, 1, -30)), (.98, (8, 7, 1, -50)), (1.12, (8, 6, 0, -50)), (d, r['B'])]; K.P = [(0, G['P']), (.32, (18, 14, 0)), (.62, (12, 15, 0)), (.86, (9, 14, 0)), (1.12, (7, 20.5, 0)), (d, r['P'])]
    K.anca = [(0, (0, 0)), (.34, (.0, -.03)), (.66, (.0, -.13)), (.96, (0, IND - .005)), (d, r['anca'])]; K.ginoc = {'D': [(0, 0), (.80, 0), (.98, 1), (d, 1)]}
    K.palla = {'S': [(0, pS), (1.02, pS), (1.10, (-.135, .455, -7, 8, .015)), (1.20, r['pallaS']), (d, r['pallaS'])], 'D': [(0, pD), (.16, (pD[0], pD[1], 42, 14, 0)), (.40, (.20, -.38, 20, 30, .05)), (.58, (.15, -.62, 4, 24, 0)), (.98, (.15, -.62, 2, 50, 0)), (d, r['pallaD'])]}
    K.testa = [(0, (0, 0, 0)), (.5, (0, 8, 0)), (1.0, (0, 10, 0)), (d, r['testa'])]; K.sguardo = [(0, .85), (.5, .7), (.84, .7), (1.25, 0), (d, 0)]
    K.M = [(0, G['M']), (.24, (.23, -.39, .20)), (.46, (.20, -.40, .16)), (d, (.05, .05, .35))]; K.L = [(0, G['L']), (.24, (-.30, -.48, .82)), (.46, (-.46, -.74, .44)), (d, (0, -1, .1))]
    K.pianta = ([(0, 0), (.14, 0), (.46, 1), (d, 1)], [(0, r['punta'])], [(0, INCL), (.50, INCL), (.96, r['dirl']), (d, r['dirl'])]); K.filo_w = ([(0, 0), (.24, 0), (.52, 1), (d, 1)], [(0, (1, 0, 0))])
    K.offr = {'D': [(0, .015)], 'S': [(0, .105)]}; K.S = [(0, G['S']), (.20, (-.36, -.24, .33)), (.40, (-.07, -.27, .38)), (d, (-.05, 0, .36))]; K.modi = {'S': [('rovescio', [(0, 0), (.38, 0), (.58, 1), (d, 1)])], 'D': [('libera', [(0, 0), (.60, 0), (.80, 1), (d, 1)]), ('rovescio', [(0, 0), (.74, 0), (.98, 1), (d, 1)])]}
    K.lib['D'] = [(0, (.10, .02, .40))]; K.palmi['D'] = [(0, (-.7, -.2, .5))]; K.poli.update(Dr=[(0, (.45, -1, -.1))], Sr=[(0, (-.35, -1, -.1))], Dl=[(0, (.5, -.8, -.1))])
    K.chiude = {'S': [(0, G['manoS']), (.36, .1), (.50, .15), (.60, 1), (d, 1)], 'D': [(0, 1), (.62, 1), (.70, .1), (.90, .1), (.99, 1), (d, 1)]}; K.clav = {l: [(0, (0, 0)), (.9, (6, 0)), (d, (6, 0))] for l in 'SD'}
    K.tiene = (0, .64); K.kmoto = 4.; K.kpolo = 3.; K.poli['D'] = [(0, GPD), (d, GPD)]; K.capi = (True, False); K.capir = [(-1, rest0().mondo())]; M = K.costruisci(); return su_rest(rifinisci(M, True, False), fuori=.16)
def rest_out(dur=1.30):
    r = REST; K = Fuoco(dur); d = dur; pS, pD = palla_g('S'), palla_g('D')
    K.B = [(0, r['B']), (.12, (8, 8, 0, -50)), (.30, (8, 9, 0, -50)), (.62, (12, 9, 0, -20)), (.90, (18, 4, 0, -6)), (d, G['B'])]; K.P = [(0, r['P']), (.14, (7, 20, 0)), (.32, (8, 16, 0)), (.46, (10, 11, 0)), (.62, (13, 11, 0)), (.92, (26, 7, 0)), (d, G['P'])]
    K.anca = [(0, r['anca']), (.14, (0, IND + .01)), (.34, (-.01, IND + .03)), (.48, (-.01, IND + .07)), (.66, (-.01, -.02)), (.92, (0, .0)), (d, (0, 0))]; K.ginoc = {'D': [(0, 1), (.16, 1), (.34, 0), (d, 0)]}
    K.palla = {'S': [(0, r['pallaS']), (.86, r['pallaS']), (1.0, (-.135, .43, -7, 10, .04)), (1.12, pS), (d, pS)], 'D': [(0, r['pallaD']), (.40, (.15, -.62, 4, 46, 0)), (.50, (.17, -.58, 10, 46, .03)), (.68, (.22, -.32, 30, 20, .05)), (.86, pD), (d, pD)]}
    K.testa = [(0, r['testa']), (.24, (0, 8, 0)), (.60, (0, 0, 0)), (d, (0, 0, 0))]; K.sguardo = [(0, 0), (.36, .8), (.7, .85), (d, .85)]
    K.M = [(0, (.05, .05, .35)), (.66, (.20, -.40, .16)), (.90, (.25, -.38, .20)), (d, G['M'])]; K.L = [(0, (0, -1, .1)), (.66, (-.46, -.74, .44)), (.92, (-.24, -.36, .90)), (d, G['L'])]
    K.pianta = ([(0, 1), (.68, 1), (.94, 0), (d, 0)], [(0, r['punta'])], [(0, r['dirl']), (.40, r['dirl']), (.72, INCL), (d, INCL)]); K.filo_w = ([(0, 1), (.60, 1), (.86, 0), (d, 0)], [(0, (1, 0, 0))])
    K.offr = {'D': [(0, .015)], 'S': [(0, .105)]}; K.S = [(0, (-.05, 0, .36)), (.62, (-.08, -.30, .32)), (.88, (-.32, -.26, .32)), (d, G['S'])]; K.modi = {'S': [('rovescio', [(0, 1), (.56, 1), (.76, 0), (d, 0)])], 'D': [('libera', [(0, 0), (.02, 1), (.42, 1), (.63, 0), (d, 0)]), ('rovescio', [(0, 1), (.22, 1), (.45, 0), (d, 0)])]}; K.lib['D'] = [(0, (.16, -.06, .40))]; K.palmi['D'] = [(0, (-.7, -.2, .5))]; K.poli.update(Dr=[(0, (.45, -1, -.1))], Sr=[(0, (-.35, -1, -.1))], Dl=[(0, (.5, -.8, -.1))])
    K.chiude = {'S': [(0, 1), (.56, 1), (.66, .1), (d, G['manoS'])], 'D': [(0, 1), (.22, 1), (.31, .1), (.52, .1), (.62, 1), (d, 1)]}; K.clav = {l: [(0, (6, 0)), (.5, (3, 0)), (d, (0, 0))] for l in 'SD'}
    K.tiene = (.60, 99); K.kmoto = 4.; K.kpolo = 3.; K.poli['D'] = [(0, GPD)]; K.capi = (False, True); K.capir = [(0, rest0().mondo())]; M = K.costruisci(); return su_rest(rifinisci(M, False, True), dentro=.16)
def visiera(giu=True):
    """solo collo, testa e Visiera, da SOMMARE (rotazione locale rispetto al primo fotogramma del riposo): VisieraGiu 82 -> 0 gradi, VisieraSu 0 -> 82"""
    M = Mossa.ferma(.34 if giu else .80); t = M.t
    if giu: a = np.where(t < .07, 82., 82 * (1 - np.clip((t - .07) / .09, 0, 1) ** 2)); b = np.where((t > .16) & (t <= .21), 7 * np.sin(np.pi * (t - .16) / .05), 0) + np.where((t > .21) & (t <= .25), 2 * np.sin(np.pi * (t - .21) / .04), 0); a = a + b; h = num([(0, 0), (.06, -8), (.15, 18), (.22, 6), (.34, 0)], t)[:, 0]
    else: a = num([(0, 0), (.22, 0), (.50, 78), (.58, 85), (.68, 82), (.80, 82)], t)[:, 0]; h = num([(0, 0), (.16, 7), (.34, 5), (.58, -9), (.80, 0)], t)[:, 0]
    r = np.radians(h); M.L['neck'] = LOC['neck'] @ Rx(r * .35); M.L['Head'] = LOC['Head'] @ Rx(r * .65); M.L['Visiera'] = LOC['Visiera'] @ Rx(-np.radians(a)); M.fps_uscita = 60; M.solo = ('neck', 'Head', 'Visiera'); M.ev.update(effetto=.16 if giu else .26, additiva=True, ossa=list(M.solo)); return M
# ------------------------------------------------------------------ morte
def dead():
    r = REST; K = Fuoco(3.60); d = 3.6; pS, pD = palla_g('S'), palla_g('D'); kS, kD = (-.15, -.60, -3, 48, 0), (.16, -.62, 3, 48, 0)
    K.B = [(0, G['B']), (.09, (8, -7, -3, -5)), (.20, (6, -4, -3, -9)), (.42, (10, 9, 1, -24)), (.62, (10, 10, 2, -46)), (.74, (8, 7, 1, -47)), (.94, (4, 5, -1, -47)), (1.10, (4, 9, 0, -48)), (1.60, (4, 5, 0, -49)), (2.05, (4, 4, 0, -50)), (2.48, (4, 6, 1, -51)), (2.70, (3, 5, 9, -45.5)), (2.84, (0, 4, 34, -58)), (2.98, (-4, 6, 68, -76)), (3.04, (-5, 7, 78, -80.5)), (3.11, (-5, 7, 75.5, -79)), (3.20, (-5, 7, 78, -80.5)), (d, (-5, 7, 78, -80.5))]
    K.P = [(0, G['P']), (.08, (6, -13, -6)), (.18, (2, -12, -6)), (.42, (12, 16, 2)), (.64, (12, 26, 3)), (.78, (9, 19, 1)), (.96, (5, 27, -2)), (1.14, (5, 23, 0)), (1.62, (4, 29, 0)), (1.95, (4, 26, 0)), (2.15, (4, 30, 1)), (2.48, (5, 32, 4)), (2.68, (6, 32, 20)), (2.82, (6, 28, 48)), (2.97, (2, 19, 77)), (3.04, (0, 17, 83.5)), (3.12, (0, 17, 80.5)), (3.22, (0, 17, 82.5)), (d, (0, 17, 82.5))]
    K.anca = [(0, (0, 0)), (.12, (-.01, -.05)), (.42, (0, -.07)), (.62, (.0, IND + .02)), (.95, (0, IND + .01)), (1.60, (0, IND - .03)), (2.48, (.01, IND - .03)), (2.60, (.03, IND - .03)), (2.70, (.09, IND - .02)), (2.78, (.18, IND)), (2.88, (.28, IND + .02)), (3.0, (.34, IND + .02)), (3.08, (.35, IND + .02)), (d, (.35, IND + .02))]
    K.ginoc = {'D': [(0, 0), (.48, 0), (.62, 1), (2.46, 1), (2.60, 0), (d, 0)], 'S': [(0, 0), (.80, 0), (.94, 1), (2.46, 1), (2.60, 0), (d, 0)]}
    K.palla = {'D': [(0, pD), (.06, (pD[0], pD[1], 44, 8, 0)), (.18, (.18, -.44, 38, 22, .03)), (.30, (.17, -.60, 14, 26, 0)), (.62, kD), (d, kD)], 'S': [(0, pS), (.60, pS), (.70, (-.14, .16, -5, 24, .03)), (.86, (-.15, -.44, -3, 44, .025)), (.95, kS), (d, kS)]}
    K.testa = [(0, (0, 0, 0)), (.07, (6, 14, 4)), (.16, (4, -24, -4)), (.34, (0, -6, 0)), (.50, (0, 16, 2)), (.66, (0, 26, 3)), (.90, (-4, 8, -2)), (1.10, (0, 16, 0)), (1.62, (0, 22, 0)), (1.95, (2, 16, 1)), (2.20, (0, 23, 2)), (2.48, (0, 25, 5)), (2.70, (0, 26, -4)), (2.95, (0, 14, -6)), (3.05, (0, 10, 29)), (3.13, (0, 10, 22)), (3.24, (0, 11, 27)), (d, (0, 11, 27))]; K.sguardo = [(0, .85), (.16, .2), (.4, 0), (d, 0)]
    K.M = [(0, G['M']), (.10, (.33, -.30, .30)), (.22, (.32, -.32, .26)), (.44, (.22, -.40, .20)), (d, (.05, .05, .35))]; K.L = [(0, G['L']), (.12, (-.12, .06, .98)), (.28, (-.40, -.45, .80)), (.46, (-.46, -.74, .44)), (d, (0, -1, .1))]
    K.pianta = ([(0, 0), (.22, 0), (.54, 1), (d, 1)], [(0, (.02, .585, -.06)), (.34, (.02, .585, -.06)), (.56, (.02, .585, .025)), (2.60, (.02, .585, .025)), (3.05, (.08, .60, -.01)), (d, (.08, .60, -.01))], [(0, INCL), (.92, INCL), (1.30, r['dirl']), (1.60, (-.01, -1, .28)), (2.30, (-.01, -1, .28)), (2.56, (-.02, -1, .25)), (2.76, (.10, -1, .12)), (2.94, (.60, -1, -.22)), (3.10, (.95, -.028, -.30)), (d, (.95, -.028, -.30))]); K.filo_w = ([(0, 0), (.24, 0), (.56, 1), (d, 1)], [(0, (1, 0, 0)), (2.6, (1, 0, 0)), (3.08, (.3, 0, 1)), (d, (.3, 0, 1))])
    K.offr = {'D': [(0, .015)], 'S': [(0, .105)]}; K.S = [(0, G['S']), (.14, (-.38, -.20, .22)), (.26, (-.34, -.20, .26)), (.52, (-.10, -.30, .34)), (d, (-.05, 0, .36))]
    K.modi = {'S': [('rovescio', [(0, 0), (.50, 0), (.72, 1), (d, 1)]), ('libera', [(0, 0), (2.50, 0), (2.74, 1), (d, 1)])], 'D': [('libera', [(0, 0), (.96, 0), (1.14, 1), (d, 1)]), ('rovescio', [(0, 0), (1.10, 0), (1.32, 1), (2.58, 1), (2.82, 0), (d, 0)])]}
    K.lib = {'D': [(0, (.10, .02, .40))], 'S': [(0, (-.12, -.02, .34))], 'Dw': ([(0, 0), (2.60, 0), (2.90, 1), (d, 1)], [(0, (.30, .60, .30)), (2.70, (.30, .60, .30)), (3.02, (.70, .085, .36)), (3.10, (.74, .08, .38)), (d, (.74, .08, .38))]), 'Sw': ([(0, 0), (2.62, 0), (2.94, 1), (d, 1)], [(0, (.10, .70, .35)), (2.74, (.10, .70, .35)), (3.0, (.44, .20, .42)), (3.12, (.48, .10, .40)), (d, (.48, .10, .40))])}
    K.palmi = {'D': [(0, (-.7, -.2, .5)), (2.6, (-.7, -.2, .5)), (3.0, (-.9, 0, .4)), (d, (-.9, 0, .4))], 'S': [(0, (.6, -.4, -.6)), (2.6, (.6, -.4, -.6)), (3.0, (1, 0, .1)), (d, (1, 0, .1))]}
    K.poli.update(D=[(0, GPD)], Dr=[(0, (.45, -1, -.1))], Sr=[(0, (-.35, -1, -.1))], Dl=[(0, (.5, -.8, -.1)), (2.6, (.5, -.8, -.1)), (3.0, (-.1, -1, .5)), (d, (-.1, -1, .5))], Sl=[(0, (-.5, -.8, -.1)), (2.6, (-.5, -.8, -.1)), (3.0, (-.8, -.6, .3)), (d, (-.8, -.6, .3))])
    K.chiude = {'S': [(0, G['manoS']), (.12, .1), (.52, .15), (.72, 1), (2.44, 1), (2.60, .4), (d, .35)], 'D': [(0, 1), (.96, 1), (1.04, .1), (1.20, .1), (1.32, 1), (2.50, 1), (2.68, .4), (d, .32)]}; K.clav = {l: [(0, (0, 0)), (.9, (5, 0)), (1.6, (6, 5)), (2.5, (6, 6)), (3.0, (4, 0)), (d, (4, 0))] for l in 'SD'}
    K.giace = {'D': (2.60, .2, [(2.72, (.20, -.15)), (2.84, (.09, -.04)), (3.02, (-.02, .06)), (d, (-.02, .06))], [(2.7, .10), (d, .092)], [(2.69, (.17, .25, -.62)), (2.80, (.10, .16, -.60)), (2.90, (.0, .12, -.50)), (3.06, (-.32, .072, -.30)), (d, (-.32, .072, -.30))], [(0, 40), (2.9, 45), (3.1, 30), (d, 30)]),
               'S': (2.60, .2, [(2.72, (-.20, -.17)), (2.84, (-.18, -.06)), (3.02, (-.10, .02)), (d, (-.10, .02))], [(2.70, .14), (2.86, .27), (3.04, .20), (d, .20)], [(2.69, (-.18, .25, -.62)), (2.80, (-.24, .20, -.57)), (2.90, (-.34, .17, -.46)), (3.08, (-.52, .10, -.28)), (d, (-.52, .10, -.28))], [(0, 40), (2.9, 45), (3.1, 34), (d, 34)])}
    K.tiene = (0, .98); K.kmoto = 4.; K.kpolo = 3.; K.capi = (True, False); K.capir = [(int(1.7 * 60), rest0().mondo())]; M = K.costruisci(); M = rifinisci(M, True, False); M.ev.update(spegni=[1.05, 1.85, 2.48], effetto=3.04, dist=0.); M.fps_uscita = 30; return M

FAI = dict(Dead=dead, Accendi=accendi, Cura=cura, RestIn=rest_in, Rest=rest, RestOut=rest_out, VisieraGiu=lambda: visiera(True), VisieraSu=lambda: visiera(False))
def mosse():
    m = {n: f() for n, f in FAI.items()}
    if 'Dead' not in m: import fuoco_v0; m['Dead'] = fuoco_v0.tutte()['Dead']
    return m
if __name__ == '__main__': salva('fuoco', mosse())
