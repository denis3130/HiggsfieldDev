# mosse_spento.py: «lo Spento», cavaliere morto in piedi. Pesante, storto, sinistra trascinata, spada strisciata a terra a destra; poi scatta.
# Assi delle chiavi come in chiavi.py (x destra, y su, z avanti). In più: Mm/Lm = mano (dalla spalla) e lama negli assi del CORPO dritto (non del petto), terra = quanto la punta striscia.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiavi import *
import chiavi as CH
PUNTA, SUOLO = 1.05, .022
QG = .095                                                                                 # quota del ginocchio quando la ginocchiera poggia a terra (come in Rest e Dead del cavaliere)
def Kp(P): """petto -> corpo, negli assi delle chiavi"""; F = np.diag(FL); return F @ Rang(np.asarray(P, float)) @ F
def nel_petto(P, v): """direzione detta negli assi del corpo dritto -> assi del petto girato di P"""; return tuple(np.round(Kp(P).T @ nz(np.asarray(v, float)), 4))
def mano_petto(P, v): """mano detta come vettore dalla spalla destra negli assi del corpo -> M"""; return tuple(np.round(Kp(P).T @ np.asarray(v, float) + np.array([.20, .14, 0]), 4))
class KS(Chiavi):
    def __init__(s, dur, fps=60): super().__init__(dur, fps); s.Mm = s.Lm = None; s.terra = [(0, 0)]; s.suolo = True; s.passi_sotto = True; s.manoS = [(0, .4)]; s.mira = (0, 1.35, 3.0); s.polo['D'] = (.55, -.80, -.30); s.ginocchia = None              # non i valori della guardia del cavaliere
    def _piede(s, l, x):
        """come chiavi._piede, ma il piede arriva quasi fermo (prima strisciava 3-9 cm sfiorando terra) e rolla secondo la direzione: in avanti tocca di tallone, all'indietro di punta, di lato piatto. `alto` anche a lista, un valore per volo"""
        A = s.piedi[l]; T = len(x); q = np.zeros((T, 3)); an, ta, on = np.zeros(T), np.zeros(T), np.zeros(T); sm = lambda u: (lambda v: v * v * (3 - 2 * v))(np.clip(u, 0, 1)); al = s.solleva.get(l); coda = 0.
        for i, (t0, t1, px, pz_, a, *r) in enumerate(A):
            m = (x >= t0 - 1e-6) & (x <= t1 + 1e-6); q[m] = (-px, 0, pz_); an[m] = a; ta[m] = (r[0] if r else 0) + coda * np.exp(-(np.maximum(0, x[m] - t0) / .045) ** 1.4); on[m] = 1; coda = 0.
            if i + 1 == len(A): break
            n0, n1, qx, qz, b, *r2 = A[i + 1]; m = (x > t1 + 1e-6) & (x < n0 - 1e-6); u = (x[m] - t1) / (n0 - t1); e = sm((u - .06) / .88); d = math.hypot(qx - px, qz - pz_); h = (al[i] if isinstance(al, (list, tuple)) else al) or np.clip(.035 + .10 * d, .03, .11)
            k0, k1 = (r[0] if r else 0), (r2[0] if r2 else 0); av = 0 if d < .02 else ((qx - px) * math.sin(math.radians(a)) + (qz - pz_) * math.cos(math.radians(a))) / d; g = min(1, d / .45) * (max(k0, k1) < 40); su, giu_ = g * (32 * max(av, 0) + 12 * (1 - abs(av)) - 8 * max(-av, 0)), g * (-15 * max(av, 0) + 20 * max(-av, 0)); coda = .7 * giu_
            q[m] = np.stack([-(px + (qx - px) * e), h * (1 - np.abs(2 * u - 1) ** (2 + 2 * np.clip((.06 - h) / .03, 0, 1))) * (1 - .1 * u), pz_ + (qz - pz_) * e], 1); an[m] = a + (b - a) * sm(u); ta[m] = k0 * (1 - u) + k1 * u + su * np.sin(np.pi * np.clip(u * 1.7, 0, 1)) + coda * sm((u - .5) / .4)
        return q, an, on, ta
    def _corpo(s, x, T):
        M = super()._corpo(x, T)
        if s.ginocchia:                                                                  # ginocchia che poggiano davvero: il bacino scende o sale finche' il ginocchio sta a terra (peso 0..1 per lato)
            w = {l: np.clip(num(k, x)[:, 0], 0, 1) for l, k in s.ginocchia.items()}; pf = {l: s._piede(l, x) for l in 'SD'}; y0 = None; W = sum(w.values()) + 1e-6
            for _ in range(6):
                P = M.mondo()[1]; y = {l: P[LATO[l] + 'Leg'][:, 1] for l in w}; y0 = y0 or {l: v.copy() for l, v in y.items()}; dy = sum(w[l] * (y0[l] * (1 - w[l]) + QG * w[l] - y[l]) for l in w) / W; M.p[:, 1] += gaussian_filter1d(dy, 1.2, mode='nearest')
                for l in 'SD': s._gamba(M, l, *pf[l])
        return M.liscia(['LeftToeBase', 'RightToeBase'], .035)
    def _braccia(s, M, x, T, posto):
        R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; O = P['Spine'] + ap(RP, OP - PB['Spine']); giu = lambda v: ap(np.swapaxes(RP, -1, -2), v) * FL; m0, l0 = s.M, s.L
        if s.Mm is not None: s.M = giu(punti([(k[0], np.array(k[1]) , *k[2:]) for k in s.Mm], x, (0, 0, 0)) * FL) + np.array([.20, .14, 0])
        elif not isinstance(s.M, np.ndarray): s.M = punti(s.M, x, (.20, .14, 0))
        C = O + ap(RP, s.M * FL); y = sfera(s.Lm, x) * FL if s.Lm is not None else nz(ap(RP, (s.L if isinstance(s.L, np.ndarray) else sfera(s.L, x)) * FL))
        if s.suolo:                                                                      # la punta non entra mai nel terreno; dove terra=1 ci striscia sopra
            w = num(s.terra, x)[:, 0]; mi = np.clip((SUOLO - C[:, 1]) / PUNTA, -.995, .3); q = np.maximum(y[:, 1], mi); q = q * (1 - w) + mi * w; q = np.maximum(gaussian_filter1d(q, 1.0, mode='nearest'), mi); h = y * [1, 0, 1]; h = nz(h) * np.sqrt(1 - q ** 2)[:, None]; y = h + q[:, None] * np.array([0, 1., 0])
        s.L = giu(y); M = super()._braccia(M, x, T, posto); s.M, s.L = m0, l0; return M
    def _braccio_spada(s, M, RP, C, y, filo):
        s._spalla(M, 'D', C); pu = C + y * .8; v = np.gradient(gaussian_filter1d(pu, 1.2, axis=0), 1 / s.fps, axis=0); v = v - y * (v * y).sum(1, keepdims=True); sp = np.linalg.norm(v, axis=1); fz = nz(v) if filo is None else nz(ap(RP, filo * FL)); pf = np.clip(sp / 5, 0, 1) ** 1.5 * 6 if filo is None else np.full(M.T, 3.)
        CH._risolvi, vecchio = lambda *a, **k: _risolvi_s(*a, **k), CH._risolvi
        try: CH._risolvi(M, 'D', C, y, fz, pf * s.costo_filo, RP, s.polo.get('D'))
        finally: CH._risolvi = vecchio
def _torce(R): q = glb.quat(R); q = q * np.where(q[..., 3:] < 0, -1, 1); return np.degrees(2 * np.arctan2(q[..., 1], q[..., 3]))
def _risolvi_s(M, l, C, y, fz, pf, RP, polo=None, ns=24, ng=36):
    """come chiavi._risolvi, ma l'omero non si avvita nella spalla (con la spada strisciata indietro il gomito girava di mezzo giro)"""
    L_ = LATO[l]; sg = 1 if l == 'S' else -1; pr = 'PresaD' if l == 'D' else 'PresaS'; R, P = M.mondo(); A = P[L_ + 'Arm']; T = M.T; l1, l2 = np.linalg.norm(OFF[L_ + 'ForeArm']), np.linalg.norm(OFF[L_ + 'Hand']); gr = np.radians(np.arange(ng) * 360 / ng); sw = np.radians(np.arange(ns) * 360 / ns); z0 = CH._trasporta(y, fz[0]); x0 = np.cross(y, z0); Z = np.cos(gr)[None, :, None] * z0[:, None] + np.sin(gr)[None, :, None] * x0[:, None]; Y = np.broadcast_to(y[:, None], Z.shape); Rp = np.stack([np.cross(Y, Z), Y, Z], -1); Rm = Rp @ LOC[pr].T; W = C[:, None] - ap(Rm, OFF[pr]); d = W - A[:, None]; D = np.linalg.norm(d, axis=-1); Dm = np.clip(D, .17, (l1 + l2) * .995); u = d / D[..., None]; ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); sa = np.sqrt(1 - ca * ca)
    giu = ap(RP, np.array([sg * .55, -.80, -.30]) if polo is None else g3(polo)); e1 = nz(giu[:, None] - u * (giu[:, None] * u).sum(-1, keepdims=True)); e2 = np.cross(u, e1); co = np.zeros((T, ns, ng)); Rt = np.swapaxes(RP, -1, -2); mis = np.degrees(np.arccos(np.clip(np.abs((Z * fz[:, None]).sum(-1)), 0, 1))) / 45; co += (pf[:, None] * mis ** 2)[:, None]; co += ((np.maximum(0, D - (l1 + l2) * .99) * 200) ** 2)[:, None] + ((np.maximum(0, .20 - D) * 60) ** 2)[:, None]; Rc = np.swapaxes(R[L_ + 'Shoulder'] @ LOC[L_ + 'Arm'], -1, -2)
    for i, a in enumerate(sw):
        po = np.cos(a) * e1 + np.sin(a) * e2; El = A[:, None] + u * (l1 * ca)[..., None] + po * (l1 * sa)[..., None]; fo = nz(W - El); br = nz(El - A[:, None]); ax = nz(np.cross(br, fo) + 1e-9); RF = CH._orient(fo, ax, OFF[L_ + 'Hand']); rel = LOC[L_ + 'Hand'].T @ np.swapaxes(RF, -1, -2) @ Rm; tw = _torce(rel); fx = np.degrees(np.arccos(np.clip(rel[..., 1, 1], -1, 1))); to = np.abs(_torce(Rc[:, None] @ CH._orient(br, ax, OFF[L_ + 'ForeArm']))); e = ap(Rt[:, None], El - A[:, None]); alto = np.maximum(0, e[..., 1] - .06) * 100; den = np.maximum(0, .02 - sg * e[..., 0]) * 100
        co[:, i] += (fx / 28) ** 2 + (np.maximum(0, np.abs(tw) - 55) / 16) ** 2 + (tw / 90) ** 2 * .4 + (alto / 10) ** 2 + (den / 9) ** 2 + (1 - np.cos(a)) * 1.1 + (np.maximum(0, fx - 55) / 6) ** 2 + (np.maximum(0, to - 42) / 14) ** 2
    J = co[0].copy(); B = []; V = [(a, b) for a in range(-2, 3) for b in range(-2, 3)]
    for t in range(1, T): c = np.stack([np.roll(J, (a, b), (0, 1)) + .30 * (a * a * (24 / ns) ** 2 * .8 + b * b * (36 / ng) ** 2) for a, b in V]); k = c.argmin(0); B.append(k); J = c.min(0) + co[t]
    st = np.unravel_index(J.argmin(), J.shape); se = [st]
    for k in B[::-1]: a, b = V[k[se[-1]]]; se.append(((se[-1][0] - a) % ns, (se[-1][1] - b) % ng))
    se = np.array(se[::-1]); li = lambda q, n: gaussian_filter1d(np.unwrap(q * 2 * np.pi / n), .035 * M.fps, mode='nearest'); a, g = li(se[:, 0], ns), li(se[:, 1], ng); z = np.cos(g)[:, None] * z0 + np.sin(g)[:, None] * x0; Rp = terna(y, z); W, Rm = M.mano_da_presa(l, C, Rp); d = nz(W - A); e1 = nz(giu - d * (giu * d).sum(1, keepdims=True)); po = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(d, e1); M._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', W, po, Rm, np.ones(T)); M.comodo = J.min() / T; return M
def omero(M, l='D'): R, _ = M.mondo(); L_ = LATO[l]; return _torce(np.swapaxes(R[L_ + 'Shoulder'] @ LOC[L_ + 'Arm'], -1, -2) @ R[L_ + 'Arm'])
# ---------------------------------------------------------------- posa di casa: E_Guardia al tempo 0. Tutti i colpi partono e finiscono qui
H = dict(B=(-6, 8, 4, -10), P=(12, 23, 8), Mm=(.17, -.505, .02), Lm=(.50, -.6, -.62), S=(-.27, -.40, .20), sguardo=.80, testa=(0, 0, 13), pD=(.13, .18, 9), pS=(-.17, -.20, -38))
H['M'] = mano_petto(H['P'], H['Mm']); H['L'] = nel_petto(H['P'], H['Lm'])
def casa(K, t0=0., t1=None):
    """stato di casa come dizionario di chiavi"""; return H
def seno(f, n, dur, fase=0.): return lambda t: f * math.sin(2 * math.pi * n * t / dur + fase)
def anello(M):
    """ultimo fotogramma = primo, con la differenza spalmata"""
    M.cicla(.25); M.loop = True; return M
def idle(dur=4.0):
    """in piedi, spento: ondeggia, la testa pende e ogni tanto ha uno scatto; la punta gratta terra"""
    K = KS(dur); x = np.linspace(-dur / 4, dur * 1.25, 49); a, b, c, d = seno(1, 1, dur), seno(1, 1, dur, -.7), seno(1, 2, dur, .4), seno(1, 1, dur, -1.3)
    K.B = [(t, (-6 + 1.5 * a(t), 7 + 1. * b(t), 4 + 1.8 * a(t), -8 - .6 * c(t))) for t in x]; K.P = [(t, (11 + 2.5 * b(t), 27 + 1.6 * d(t), 10 + 1.6 * b(t))) for t in x]; K.anca = [(t, (-.02 + .022 * a(t), -.02 + .012 * b(t))) for t in x]
    K.Mm = [(t, (.16 + .008 * d(t), -.525, .04 + .012 * d(t))) for t in x]; K.Lm = [(t, (.50 + .05 * d(t), -.6, -.62)) for t in x]; K.terra = [(0, 1)]; K.S = [(t, (-.25 + .006 * d(t), -.45, .24 + .012 * d(t))) for t in x]; K.manoS = [(0, .25)]
    K.sguardo = [(0, .14)]; T = [(0, (0, -3, 8)), (.9, (-3, 0, 11)), (1.9, (2, -2, 8)), (2.45, (3, 1, 9)), (2.55, (24, -12, -10)), (2.72, (20, -9, -5)), (3.3, (3, -3, 7)), (dur, (0, -3, 8))]; K.testa = [(t - dur, v) for t, v in T[-3:-1]] + T[:-1] + [(t + dur, v) for t, v in T[:2]]
    K.piede('S', (0, dur, *H['pS'])); K.piede('D', (0, dur, *H['pD'])); return anello(K.costruisci())
def guardia_e(dur=3.0):
    """ti ha visto: testa su e storta, ginocchia piegate, la spada pronta ma ancora a terra"""
    K = KS(dur); x = np.linspace(-dur / 4, dur * 1.25, 37); a, b, c = seno(1, 1, dur), seno(1, 1, dur, -.8), seno(1, 1, dur, -1.5); a0, b0, c0 = a(0), b(0), c(0); q = lambda f, f0: (lambda t: f(t) - f0); a, b, c = q(a, a0), q(b, b0), q(c, c0)
    K.B = [(t, (-6 + 1.2 * a(t), 8 + .8 * b(t), 4 + 1.2 * a(t), -10 - .7 * b(t))) for t in x]; K.P = [(t, (12 + 1.8 * b(t), 23 + 1.2 * c(t), 8 + 1. * b(t))) for t in x]; K.anca = [(t, (-.02 + .014 * a(t), -.01 + .008 * b(t))) for t in x]
    K.Mm = [(t, (.17 + .006 * c(t), -.505, .02 + .010 * c(t))) for t in x]; K.Lm = [(t, (.50 + .04 * c(t), -.6, -.62)) for t in x]; K.terra = [(0, 1)]; K.S = [(t, (-.27, -.40 + .006 * c(t), .20 + .008 * c(t))) for t in x]; K.manoS = [(0, .55)]; K.sguardo = [(0, .8)]; K.testa = [(t, (0, 0, 13 + 2 * b(t))) for t in x]
    K.piede('S', (0, dur, *H['pS'])); K.piede('D', (0, dur, *H['pD'])); return anello(K.costruisci())
_G0 = None
BRACCI = [n for n in NOMI if n.startswith(('Left', 'Right')) and any(k in n for k in ('Shoulder', 'Arm', 'Hand'))]
def a_casa(M, dentro=.10, fuori=.16):
    """braccia: primo e ultimo istante identici a E_Guardia(0) (il solutore può partire da un gomito diverso)"""
    global _G0
    if _G0 is None: _G0 = guardia_e().istante(0)
    return raccorda(M, _G0, dentro, fuori, BRACCI)
def colpo(dur):
    """una mossa che parte e finisce a casa: aggiungere le chiavi in mezzo con metti()"""
    K = KS(dur); K.anca = None; K.ch = {}; return K
def riempi(K, **ch):
    """chiavi intermedie per canale; inizio e fine li mette da solo"""
    z = {'B': H['B'], 'P': H['P'], 'M': H['M'], 'L': H['L'], 'S': H['S'], 'testa': H['testa'], 'sguardo': H['sguardo'], 'manoS': .55, 'terra': 1}
    for k, v in z.items(): setattr(K, k, [(0, v)] + list(ch.get(k, [])) + [(K.dur, v)])
    x, y = -.02, -.01; K.anca = [(0, (x, y))] + [(t, (x + p[0], y + p[1])) for t, p in ch.get('anca', [])] + [(K.dur, (x, y))]
    if 'mani2' in ch: K.mani2 = [(0, 0)] + ch['mani2'] + [(K.dur, 0)]
    return K
def atk1():
    """fendente largo da destra: 0,75 s di segnale con la spada spalancata di lato, poi falcia tutto a mezza altezza"""
    K = colpo(2.4); W = nel_petto; c = [(.34, (40, 15, 3)), (.56, (60, 11, -2)), (.72, (66, 13, -3)), (.80, (48, 17, 0)), (.88, (4, 20, 4)), (.97, (-42, 25, -4)), (1.08, (-60, 29, -8)), (1.36, (-52, 38, -8)), (1.72, (-14, 34, 4))]; Q = dict(c)
    riempi(K, B=[(.34, (14, 4, -2, -13)), (.56, (26, 2, -4, -12)), (.70, (29, 2, -4, -16)), (.79, (18, 7, -1, -18)), (.88, (-8, 12, 2, -19)), (.97, (-30, 15, -1, -21)), (1.08, (-38, 17, -3, -22)), (1.36, (-34, 20, -3, -19)), (1.75, (-14, 14, 2, -14))], P=c,
      M=[(.34, (.42, -.12, .05)), (.56, (.50, .10, .02)), (.72, (.50, .13, -.02)), (.80, (.47, .10, .16)), (.88, (.20, .04, .53)), (.97, (-.12, -.06, .44)), (1.08, (-.20, -.14, .30)), (1.36, (-.10, -.30, .36)), (1.62, (.30, -.26, .44)), (1.95, (.40, -.32, .26))],
      L=[(.20, W((26, 17, 5), (.85, -.35, -.45))), (.36, W(Q[.34], (.85, .10, -.45))), (.56, W(Q[.56], (.80, .40, -.42))), (.72, W(Q[.72], (.66, .42, -.62))), (.80, W(Q[.80], (.96, .22, -.05))), (.88, W(Q[.88], (.10, -.02, 1))), (.97, W(Q[.97], (-.92, -.16, .36))), (1.08, W(Q[1.08], (-.72, -.28, -.62))), (1.36, W(Q[1.36], (-.80, -.6, .45))), (1.62, W((-24, 35, 0), (.10, -.5, .95))), (1.95, W((0, 30, 6), (.80, -.6, .30)))],
      terra=[(.10, 1), (.30, 0), (1.14, 0), (1.36, 1), (1.46, 1), (1.62, .8), (1.80, 1)], S=[(.56, (-.22, -.16, .36)), (.72, (-.20, -.14, .37)), (.95, (-.38, -.20, -.02)), (1.10, (-.40, -.24, -.10)), (1.5, (-.28, -.40, .16))], testa=[(.5, (0, 0, 16)), (.7, (0, 4, 18)), (1.05, (0, 6, 4)), (1.45, (0, 14, 10))], sguardo=[(.6, .9), (1.05, .7), (1.5, .35)],
      anca=[(.35, (-.03, -.05)), (.62, (-.04, -.07)), (.80, (.0, .06)), (.90, (.02, .10)), (1.08, (.03, .12)), (1.6, (.0, .03))])
    K.radice = [(0, (0, 0)), (.55, (0, 0)), (.70, (0, .13)), (.86, (0, .48)), (1.02, (0, .64)), (1.3, (0, .70)), (2.4, (0, .70))]
    K.piede('D', (0, .60, *H['pD']), (.84, 2.4, .13, .88, 9)); K.piede('S', (0, .81, *H['pS']), (1.38, 2.4, -.17, .50, -38), alto=.03); M = a_casa(K.costruisci()); M.ev.update(strike=[.79, .98], cancel=1.90, dist=.70); return M
def atk2():
    """due colpi svelti: giù da destra, poi rovescio che torna alto e largo"""
    K = colpo(2.4); W = nel_petto; c = [(.40, (44, 6, 6)), (.55, (49, 5, 6)), (.62, (38, 12, 4)), (.69, (4, 20, -2)), (.77, (-40, 23, -8)), (.95, (-58, 15, -5)), (1.02, (-38, 17, -1)), (1.09, (4, 18, 4)), (1.17, (46, 18, 8)), (1.28, (58, 22, 10)), (1.70, (34, 34, 14))]; Q = dict(c)
    riempi(K, B=[(.40, (22, 0, 3, -12)), (.55, (25, 0, 3, -16)), (.62, (16, 5, 1, -17)), (.69, (-4, 10, 0, -18)), (.77, (-26, 12, -4, -18)), (.95, (-36, 9, -2, -15)), (1.02, (-20, 9, 0, -17)), (1.09, (4, 9, 2, -18)), (1.17, (30, 9, 5, -17)), (1.33, (36, 12, 6, -18)), (1.70, (14, 12, 6, -15))], P=c,
      M=[(.22, (.42, -.20, .10)), (.40, (.44, .18, .04)), (.55, (.45, .24, -.02)), (.62, (.42, .22, .20)), (.69, (.16, .06, .54)), (.77, (-.12, -.16, .39)), (.95, (-.20, -.06, .30)), (1.02, (-.08, -.02, .44)), (1.09, (.16, .0, .55)), (1.17, (.50, .02, .28)), (1.28, (.56, -.06, .10)), (1.70, (.38, -.36, .16))],
      L=[(.22, W((27, 16, 7), (.90, .05, -.42))), (.40, W(Q[.40], (.50, .78, -.36))), (.55, W(Q[.55], (.36, .74, -.58))), (.62, W(Q[.62], (.50, .78, .12))), (.69, W(Q[.69], (.05, .12, .99))), (.77, W(Q[.77], (-.82, -.46, .30))), (.86, W((-52, 18, -6), (-.86, -.20, -.40))), (.95, W(Q[.95], (-.70, .16, -.68))), (1.02, W(Q[1.02], (-.92, .10, .34))), (1.09, W(Q[1.09], (.10, .06, 1))), (1.17, W(Q[1.17], (.96, .02, .20))), (1.28, W(Q[1.28], (.72, -.06, -.68))), (1.70, W(Q[1.70], (.75, -.6, -.45)))],
      terra=[(.06, 1), (.22, 0), (1.32, 0), (1.55, 1)], S=[(.40, (-.20, -.08, .36)), (.55, (-.18, -.06, .37)), (.77, (-.37, -.18, .0)), (.95, (-.32, -.22, .06)), (1.17, (-.32, -.10, .24)), (1.34, (-.34, -.16, .20)), (1.8, (-.26, -.42, .22))], testa=[(.5, (0, 0, 15)), (.95, (0, 0, 6)), (1.3, (0, 4, 12)), (1.7, (0, 14, 15))], sguardo=[(.95, .9), (1.3, .8), (1.7, .35)],
      anca=[(.45, (-.03, -.05)), (.70, (.02, .08)), (.92, (.0, .03)), (1.10, (-.02, .09)), (1.34, (.03, .08)), (1.7, (.02, .0))])
    K.radice = [(0, (0, 0)), (.42, (0, 0)), (.68, (0, .30)), (.86, (0, .38)), (1.08, (0, .62)), (1.3, (0, .70)), (2.4, (0, .70))]
    K.piede('D', (0, .42, *H['pD']), (.65, 1.42, .13, .60, 9), (1.66, 2.4, .13, .88, 9)); K.piede('S', (0, .80, *H['pS']), (1.05, 2.4, -.17, .50, -38), alto=.04); M = a_casa(K.costruisci()); M.ev.update(strike=[.61, .78], strike2=[1.01, 1.18], cancel=1.95, dist=.70); return M
def atk3():
    """colpo dall'alto a due mani: alza, finge, aspetta, salta"""
    K = colpo(3.2); W = nel_petto
    riempi(K, B=[(.45, (18, 2, 6, -13)), (.62, (18, 2, 6, -14)), (.74, (8, 9, 2, -19)), (.90, (22, -1, 7, -20)), (1.03, (24, -1, 8, -27)), (1.15, (8, 8, 1, 10)), (1.29, (-8, 18, 0, -15)), (1.40, (-12, 26, -1, -34)), (1.60, (-10, 24, -1, -31)), (1.95, (-8, 20, 1, -26)), (2.20, (2, 4, 3, -14)), (2.6, (0, 9, 4, -14))],
      P=[(.45, (32, 5, 10)), (.62, (33, 6, 11)), (.74, (18, 16, 3)), (.90, (38, 2, 12)), (1.06, (41, 1, 14)), (1.17, (22, 0, 3)), (1.30, (0, 30, 0)), (1.40, (-12, 47, -2)), (1.60, (-10, 45, -2)), (1.95, (-6, 42, 2)), (2.20, (14, 10, 6)), (2.6, (16, 30, 10))],
      M=[(.24, (.34, -.18, .28)), (.48, (.26, .24, .27)), (.62, (.26, .28, .27)), (.74, (.20, .24, .34)), (.90, (.28, .30, .22)), (1.06, (.28, .32, .20)), (1.17, (.20, .34, .30)), (1.30, (.02, .0, .52)), (1.40, (0, -.28, .40)), (1.60, (.0, -.29, .40)), (1.95, (.03, -.26, .40)), (2.16, (.17, -.22, .44)), (2.40, (.38, -.26, .32)), (2.75, (.34, -.34, .20))],
      L=[(.24, W((22, 10, 6), (.85, .10, .45))), (.48, (.02, .93, -.36)), (.62, (.0, .91, -.42)), (.74, (.0, .98, .10)), (.90, (.04, .82, -.57)), (.98, (.05, .80, -.60)), (1.06, (.04, .76, -.65)), (1.17, (.08, .97, -.24)), (1.30, (0, .06, 1)), (1.40, W((-12, 47, -2), (-.04, -.55, .84))), (1.95, W((-6, 42, 2), (.0, -.5, .86))), (2.16, W((10, 16, 5), (.26, -.34, .90))), (2.40, W((15, 20, 8), (.84, -.40, .38))), (2.75, W((16, 30, 10), (.90, -.6, -.15)))],
      terra=[(.08, 1), (.24, 0), (1.34, 0), (1.40, 1), (1.98, 1), (2.14, 0), (2.45, 0), (2.78, 1)], S=[(.3, (-.10, -.20, .36)), (2.3, (-.16, -.32, .30)), (2.6, (-.28, -.42, .20))], mani2=[(.24, 0), (.44, 1), (2.05, 1), (2.32, 0)], testa=[(.5, (0, 4, 14)), (.62, (0, 5, 17)), (.74, (0, 4, 4)), (.92, (0, 4, 15)), (1.03, (0, 6, 19)), (1.4, (0, 10, 4)), (2.0, (0, 14, 6)), (2.6, (0, 12, 15))], sguardo=[(1.0, .95), (1.4, .4), (2.2, .4)],
      anca=[(.45, (-.02, -.06)), (.74, (.0, .04)), (1.06, (-.03, -.09)), (1.20, (0, .10)), (1.40, (.0, .06)), (1.95, (.0, -.02)), (2.2, (-.02, -.10))])
    K.radice = [(0, (0, 0)), (1.0, (0, .02)), (1.10, (0, .32)), (1.27, (0, 1.10)), (1.42, (0, 1.30)), (2.0, (0, 1.32)), (2.3, (0, 1.22)), (3.2, (0, 1.22))]
    K.piede('D', (0, 1.04, *H['pD']), (1.27, 2.30, .15, 1.50, 6), (2.62, 3.2, .13, 1.40, 9), alto=(.22, .045)); K.piede('S', (0, 1.07, *H['pS'], 0), (1.32, 2.02, -.16, .88, -32), (2.28, 3.2, -.17, 1.02, -38), alto=(.20, .04)); M = a_casa(K.costruisci()); M.ev.update(strike=[1.21, 1.38], cancel=2.55, dist=1.22); return M
def hit():
    K = colpo(.80); W = nel_petto
    riempi(K, B=[(.07, (2, -2, 0, -10)), (.20, (12, -7, 2, -16)), (.45, (2, 6, 4, -13))], P=[(.06, (30, 2, 1)), (.14, (44, -12, -5)), (.30, (32, 6, 4)), (.52, (16, 26, 9))], M=[(.10, (.38, -.26, .18)), (.24, (.44, -.28, .10)), (.50, (.34, -.36, .14))], L=[(.10, W((34, 0, 0), (.75, -.35, -.40))), (.24, W((34, 0, 2), (.85, -.30, -.42))), (.50, W((16, 26, 9), (.60, -.6, -.55)))],
      terra=[(.08, .3), (.24, 0), (.45, 1)], S=[(.10, (-.40, -.18, .14)), (.24, (-.42, -.14, .20)), (.5, (-.30, -.36, .22))], testa=[(.06, (-6, 6, 10)), (.13, (-14, -20, 22)), (.30, (-4, 8, 18)), (.5, (0, 10, 14))], sguardo=[(.1, .3), (.4, .3)], anca=[(.10, (-.01, -.06)), (.28, (-.01, -.05)), (.5, (0, .01))])
    K.radice = [(0, (0, 0)), (.12, (0, -.10)), (.34, (0, -.22)), (.8, (0, -.22))]; K.piede('S', (0, .06, *H['pS']), (.24, .8, -.17, -.42, -38), alto=.03); K.piede('D', (0, .30, *H['pD']), (.52, .8, .13, -.04, 9)); M = a_casa(K.costruisci()); M.ev.update(cancel=.50, dist=-.22); return M
AP = dict(B=(14, 6, 5, -43), P=(24, 9, 9), M=(.42, -.36, .16), S=(-.36, -.34, .10))                                   # posa «aperto»: ginocchio sinistro a terra, petto scoperto
AP['L'] = nel_petto(AP['P'], (.80, -.5, .20)); TP = dict(t=0.)
def stagger():
    """parata: la spada vola via, un passo indietro, il ginocchio cede e resta aperto"""
    K = colpo(2.2); W = nel_petto
    riempi(K, B=[(.10, (10, -6, 0, -8)), (.28, (20, -4, 4, -16)), (.50, AP['B']), (.62, (12, 9, 7, -47)), (.95, (15, 6, 4, -43)), (1.40, (12, 8, 6, -44)), (1.80, (2, 14, 5, -24))], P=[(.09, (44, -10, 4)), (.24, (54, -14, 6)), (.50, (28, 6, 8)), (.64, (22, 18, 12)), (.95, AP['P']), (1.40, (20, 13, 11)), (1.75, (10, 34, 8))],
      M=[(.08, (.42, .06, .22)), (.20, (.52, .16, .04)), (.42, (.50, -.10, .04)), (.62, (.42, -.36, .14)), (.95, AP['M']), (1.40, (.42, -.37, .15)), (1.8, (.36, -.40, .16))], L=[(.08, W((40, -8, 3), (.88, .15, .20))), (.20, W((52, -13, 6), (.75, .62, -.20))), (.42, W((36, -2, 8), (.95, .10, -.15))), (.62, W((22, 18, 12), (.85, -.5, .10))), (.95, AP['L']), (1.40, W((20, 13, 11), (.82, -.5, .12))), (1.8, W((10, 32, 8), (.70, -.6, -.35)))],
      terra=[(.04, 1), (.08, 0), (.44, 0), (.62, 1)], S=[(.10, (-.42, .0, .22)), (.24, (-.46, .04, .14)), (.50, (-.42, -.20, .10)), (.95, AP['S']), (1.40, (-.35, -.36, .12)), (1.8, (-.24, -.34, .28))], testa=[(.08, (0, 4, 10)), (.20, (6, -18, 12)), (.50, (2, 4, 14)), (.66, (0, 26, 18)), (.95, (-2, 16, 19)), (1.4, (2, 20, 17)), (1.8, (0, 6, 14))], sguardo=[(.1, .4), (.6, .15), (1.4, .2), (1.8, .6)], manoS=[(.1, .1), (.5, .2), (1.5, .3)],
      anca=[(.10, (.0, -.09)), (.30, (.0, -.06)), (.52, (.01, -.05)), (.95, (.03, -.04)), (1.4, (.0, -.04)), (1.8, (.0, .02))])
    K.radice = [(0, (0, 0)), (.10, (0, -.08)), (.34, (0, -.40)), (.55, (0, -.46)), (2.2, (0, -.46))]; K.piede('D', (0, .10, *H['pD']), (.32, 2.2, .15, -.28, 14)); K.piede('S', (0, .02, *H['pS']), (.20, .33, -.18, -.68, -34, 18), (.52, 1.52, -.12, -1.01, -6, 72), (1.88, 2.2, -.17, -.66, -38), alto=.04); K.ginocchia = dict(S=[(0, 0), (.46, 0), (.60, 1), (1.42, 1), (1.62, 0), (2.2, 0)]); M = a_casa(K.costruisci()); M.ev.update(cancel=1.95, dist=-.46, aperto=[.25, 1.50]); return M
G2 = dict(B=(2, 6, 4, -52), P=(8, 34, 8), M=(.34, -.42, .16), S=(-.27, -.44, .14)); G2['L'] = nel_petto(G2['P'], (.86, -.4, .30)); PG = dict(D=(.10, -.42, 6, 80), S=(-.11, -.46, -6, 82))    # tutti e due i ginocchi a terra
def fuori(M, peso):
    """disteso a pancia in giù le ginocchia si aprono di lato invece di sprofondare"""
    w = M.curva(peso)
    for l, sg in (('S', 1), ('D', -1)):
        L_ = LATO[l]; R, P = M.mondo(); u = nz(P[L_ + 'Foot'] - P[L_ + 'UpLeg']); g = P[L_ + 'Leg'] - P[L_ + 'UpLeg']; g = nz(g - u * (g * u).sum(1, keepdims=True)); o = np.array([sg * 1., .10, 0]); o = nz(o - u * (u @ o)[:, None]); M._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', P[L_ + 'Foot'], nz(g * (1 - w)[:, None] + o * w[:, None]), R[L_ + 'Foot'], np.ones(M.T))
    return M
def morte():
    """le ginocchia cedono una dopo l'altra, resta inginocchiato, poi si spegne in avanti"""
    K = KS(3.2); W = nel_petto; z = H
    K.B = [(0, z['B']), (.10, (2, 0, 2, -10)), (.34, (4, 6, 8, -30)), (.62, (2, 8, 2, -53)), (.72, (2, 9, 4, -50)), (1.20, G2['B']), (1.55, (0, 12, 5, -53)), (1.85, (-6, 40, 7, -52)), (1.96, (-8, 62, 8, -55)), (2.07, (-9, 82, 8, -85)), (2.17, (-9, 80, 8, -84)), (2.32, (-9, 84, 8, -87)), (3.2, (-9, 84, 8, -87))]
    K.P = [(0, z['P']), (.10, (22, -4, 2)), (.34, (16, 14, 12)), (.62, (10, 26, 6)), (.74, (8, 40, 6)), (1.20, G2['P']), (1.55, (6, 42, 10)), (1.85, (2, 68, 12)), (2.06, (-2, 86, 12)), (2.18, (-2, 84, 11)), (2.32, (-2, 87, 11)), (3.2, (-2, 87, 11))]
    K.M = [(0, z['M']), (.12, (.40, -.28, .16)), (.40, (.38, -.36, .16)), (.66, (.34, -.42, .18)), (1.2, G2['M']), (1.5, (.36, -.38, .22)), (1.72, (.46, -.24, .30)), (1.90, (.44, -.04, .34)), (2.08, (.44, .30, .17)), (3.2, (.44, .30, .17))]
    K.L = [(0, z['L']), (.12, W((22, -4, 2), (.80, -.3, -.40))), (.40, W((15, 16, 11), (.80, -.5, -.20))), (.66, W((10, 30, 6), (.90, -.4, .20))), (1.2, G2['L']), (1.5, W((6, 41, 10), (.95, -.4, .25))), (1.72, W((4, 56, 11), (.92, -.3, .50))), (1.90, W((1, 72, 12), (.70, -.3, .70))), (2.08, W((-2, 86, 12), (.62, -.08, .78))), (3.2, W((-2, 87, 11), (.62, -.08, .78)))]; K.terra = [(0, 1), (.12, .2), (.40, 1), (3.2, 1)]
    K.S = [(0, z['S']), (.12, (-.40, -.16, .18)), (.40, (-.34, -.28, .20)), (.66, (-.28, -.42, .18)), (1.2, G2['S']), (1.6, (-.26, -.44, .18)), (1.90, (-.30, -.34, .28)), (2.08, (-.38, -.42, .12)), (3.2, (-.38, -.42, .12))]; K.manoS = [(0, .55), (.2, .1), (1.2, .2), (3.2, .15)]
    K.testa = [(0, z['testa']), (.12, (-8, -18, 14)), (.40, (0, 8, 14)), (.70, (2, 30, 12)), (.90, (0, 24, 14)), (1.30, (-2, 28, 16)), (1.62, (-2, 34, 18)), (1.9, (4, 14, 12)), (2.08, (44, -12, 4)), (2.3, (52, -8, 6)), (3.2, (52, -8, 6))]; K.sguardo = [(0, .8), (.15, .3), (.6, 0), (3.2, 0)]
    K.anca = [(0, (-.02, -.01)), (.10, (-.01, -.06)), (.40, (.03, -.01)), (.64, (.0, .04)), (.80, (.0, .0)), (1.2, (.0, .01)), (1.6, (.0, .05)), (1.85, (.01, .19)), (1.96, (.01, .32)), (2.07, (.01, .45)), (2.32, (.01, .50)), (3.2, (.01, .50))]
    K.piede('S', (0, .16, *z['pS']), (.44, 1.80, *PG['S']), (2.14, 3.2, -.20, -.50, -46, 104), alto=.035); K.piede('D', (0, .24, *z['pD']), (.62, 1.80, *PG['D']), (2.18, 3.2, .14, -.585, 20, 106), alto=.035); K.ginocchia = dict(S=[(0, 0), (.36, 0), (.54, 1), (1.72, 1), (1.98, 0), (3.2, 0)], D=[(0, 0), (.46, 0), (.64, 1), (1.72, 1), (1.98, 0), (3.2, 0)]); M = a_casa(K.costruisci(), .10, 0); fuori(M, [(0, 0), (1.86, 0), (2.06, .62), (3.2, .62)]); M.dita('D', 'rilassata', [(0, 0), (2.25, 0), (2.6, 1), (3.2, 1)]); M.ev.update(ginocchio=.95, cancel=3.2, dist=0., passi=[]); return M    # niente rumore di passi: nel gioco ci sono gia' i tonfi
def riposte():
    """subisce la risposta: parte da «aperto» (E_Stagger), infilzato a 0,55, sollevato, sfilata la lama cade sulle ginocchia. Finisce nella posa di E_Dead a ev['morto_da'] e di E_Rialza a 0"""
    K = KS(1.9); W = nel_petto; A = AP
    K.B = [(0, A['B']), (.30, (15, 5, 4, -42)), (.50, (14, 5, 4, -42)), (.60, (6, 16, 2, -30)), (.74, (2, 4, 1, -5)), (1.02, (3, 7, 2, -9)), (1.12, (4, 0, 3, -20)), (1.42, (2, 10, 3, -54)), (1.52, (2, 9, 4, -50)), (1.9, G2['B'])]
    K.P = [(0, A['P']), (.30, (25, 6, 8)), (.50, (24, 5, 8)), (.58, (12, 24, 6)), (.72, (6, 36, 5)), (1.02, (7, 33, 7)), (1.10, (9, 16, 5)), (1.40, (8, 30, 6)), (1.54, (8, 42, 8)), (1.9, G2['P'])]
    K.M = [(0, A['M']), (.50, (.42, -.35, .17)), (.60, (.44, -.22, .22)), (.74, (.42, -.12, .30)), (1.02, (.40, -.26, .24)), (1.14, (.42, -.20, .20)), (1.42, (.36, -.40, .16)), (1.9, G2['M'])]; K.L = [(0, A['L']), (.50, W((24, 5, 8), (.82, -.5, .22))), (.60, W((10, 27, 6), (.88, -.25, .30))), (.74, W((6, 36, 5), (.90, .02, .42))), (1.02, W((7, 33, 7), (.86, -.45, .30))), (1.14, W((9, 16, 5), (.86, -.35, .25))), (1.42, W((8, 32, 6), (.88, -.4, .25))), (1.9, G2['L'])]; K.terra = [(0, 1), (.5, 1), (.60, 0), (1.18, 0), (1.42, 1), (1.9, 1)]
    K.S = [(0, A['S']), (.50, (-.36, -.32, .12)), (.62, (-.20, -.12, .36)), (.76, (-.06, -.12, .40)), (1.04, (-.06, -.16, .38)), (1.16, (-.20, -.10, .38)), (1.44, (-.28, -.40, .20)), (1.9, G2['S'])]; K.manoS = [(0, .2), (.5, .1), (.72, .8), (1.04, .8), (1.2, .2), (1.9, .2)]
    K.testa = [(0, (-2, 16, 19)), (.48, (0, 10, 17)), (.58, (0, 6, 12)), (.66, (4, -14, 10)), (.95, (2, 14, 14)), (1.12, (4, -16, 12)), (1.44, (0, 20, 12)), (1.56, (0, 32, 13)), (1.9, (-1, 26, 15))]; K.sguardo = [(0, .15), (.45, .4), (.62, .4), (1.1, .2), (1.5, 0), (1.9, 0)]
    K.anca = [(0, (.01, -.05)), (.50, (.01, -.04)), (.62, (.0, -.12)), (.76, (.0, -.05)), (1.04, (.0, -.04)), (1.18, (.0, -.06)), (1.42, (.0, .03)), (1.55, (.0, .0)), (1.9, (.0, .01))]; K.radice = [(0, (0, 0)), (.53, (0, 0)), (.66, (0, -.10)), (1.05, (0, -.10)), (1.35, (0, -.22)), (1.9, (0, -.22))]
    K.piede('D', (0, .56, .15, .18, 14, 0), (.73, 1.08, .15, .0, 12, 38), (1.42, 1.9, .10, -.64, 6, 80), alto=.04); K.piede('S', (0, .56, -.12, -.55, -6, 72), (.74, 1.06, -.16, -.26, -18, 52), (1.36, 1.9, -.11, -.68, -6, 82), alto=.03); K.ginocchia = dict(S=[(0, 1), (.50, 1), (.62, 0), (1.22, 0), (1.44, 1), (1.9, 1)], D=[(0, 0), (1.26, 0), (1.47, 1), (1.9, 1)]); M = K.costruisci(); M.ev.update(effetto=.55, sfila=1.06, cancel=1.9, dist=-.22); return M
def rialza():
    """si tira su dalle ginocchia puntandosi sulla spada"""
    K = KS(1.3); W = nel_petto; z = H
    K.B = [(0, G2['B']), (.22, (4, 18, 6, -52)), (.55, (8, 24, 7, -40)), (.90, (-2, 18, 5, -20)), (1.3, z['B'])]; K.P = [(0, G2['P']), (.22, (14, 42, 8)), (.55, (18, 48, 9)), (.90, (12, 36, 9)), (1.3, z['P'])]; K.M = [(0, G2['M']), (.25, (.34, -.30, .30)), (.55, (.34, -.32, .30)), (.9, (.32, -.38, .24)), (1.3, z['M'])]; K.L = [(0, G2['L']), (.25, W((14, 42, 8), (.62, -.7, .30))), (.55, W((18, 48, 9), (.60, -.7, .05))), (.9, W((12, 36, 9), (.60, -.6, -.40))), (1.3, z['L'])]; K.terra = [(0, 1)]
    K.S = [(0, G2['S']), (.35, (-.20, -.36, .34)), (.7, (-.20, -.42, .32)), (1.3, z['S'])]; K.manoS = [(0, .2), (1.3, .55)]; K.testa = [(0, (-1, 26, 15)), (.4, (0, 10, 16)), (1.3, z['testa'])]; K.sguardo = [(0, 0), (.5, .4), (1.3, .8)]; K.anca = [(0, (0, .01)), (.25, (.02, .05)), (.6, (.03, .04)), (1.3, (-.02, -.01))]; K.ginocchia = dict(S=[(0, 1), (.42, 1), (.64, 0), (1.3, 0)], D=[(0, 1), (.10, 1), (.30, 0), (1.3, 0)])
    K.radice = [(0, (0, 0))]; K.piede('D', (0, .14, *PG['D']), (.49, 1.3, *z['pD']), alto=.07); K.piede('S', (0, .70, *PG['S']), (1.02, 1.3, *z['pS']), alto=.03); M = a_casa(K.costruisci(), 0, .16); M.ev.update(cancel=1.1, dist=0.); return M
# ---------------------------------------------------------------- cicli da riprese vere
def rotola(M, g):
    """gira tutto di g gradi per fotogramma attorno alla verticale, rimettendo insieme la strada"""
    G = Ry(np.radians(np.broadcast_to(g, (M.T,)))); v = np.diff(M.p, axis=0); v = ap(G[1:], v); y = M.p[:, 1].copy(); M.p = np.concatenate([M.p[:1] * 0, np.cumsum(v, 0)]); M.p[:, 1] = y; M.L['Hips'] = G @ M.L['Hips']; return M
def ripeti(M, n=3):
    m = M.copia(); st = M.strada; pr = st[-1]; m.L = {k: np.concatenate([v[:-1]] * n + [v[-1:]]) for k, v in M.L.items()}; q = M.p + st; m.p = np.concatenate([q[:-1] + pr * i for i in range(n)] + [q[-1:] + pr * (n - 1)]); return m
def ciclo(voce, a, b, passo=1., tempo=1., corpo=None, giu=0., ritmo=None, sfuma=.3, liscia=.02):
    """un giro di passi pulito: dritto, richiuso, con la falcata allungata di `passo` e il corpo girato di `corpo` gradi rispetto alla strada. Ritorna tre giri di fila (in M.uno la lunghezza)"""
    M = Mossa.da(voce, a, b, gira=False); an = lambda u: math.degrees(math.atan2(u[0], u[2])); h = np.unwrap(np.radians([an(M.L['Hips'][0][:, 2]), an(M.L['Hips'][-1][:, 2])])); gg = math.degrees(h[1] - h[0]); M = rotola(M, -gg * np.linspace(-.5, .5, M.T)); M = rotola(M, -an(M.p[-1] - M.p[0]))
    if ritmo: M.tempi(ritmo)
    if tempo != 1: M.tempi([(0, 0), (M.dur, round(M.dur / tempo * 30) / 30)])
    M.liscia([n for n in NOMI if n in ('Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase')], liscia); M.sul_posto(); M.cicla(sfuma); R, P = M.mondo(); st = M.strada.copy()
    med = math.degrees(math.atan2(R['Hips'][:, 0, 2].mean(), R['Hips'][:, 2, 2].mean())); de = 0 if corpo is None else corpo - med; C = {l: P[LATO[l] + 'Foot'] * [1, 1, passo] for l in 'SD'}; RF = {l: R[LATO[l] + 'Foot'] for l in 'SD'}
    M.strada = st * passo; M.p[:, 1] -= giu; M.posa('Hips', (0, de, 0), mondo=True)
    for l in 'SD': M.gamba(l, C[l], Ry(np.radians(de * .5)) @ RF[l])
    M.corpo0 = med; uno = M.T; T = ripeti(M); T.uno = uno; T.giro = M.strada[-1]; return T
def chiudi(M, uno, vel=None):
    """dal terzetto tiene il giro di mezzo, sul posto"""
    a = uno - 1; v = (M.p[2 * a] - M.p[a]) * [1, 0, 1]; m = M.taglia(a / 60, 2 * a / 60); t = np.linspace(0, 1, m.T)[:, None]; m.p = m.p - v * t; m.p[:, [0, 2]] -= m.p[:, [0, 2]].mean(0) * [1, 1]; [delattr(m, k) for k in ('radice', 'strada') if hasattr(m, k)]
    for n in NOMI: m.L[n][-1] = m.L[n][0]
    m.p[-1] = m.p[0]; m.loop = True; m.ev = {}; m.ev['vel'] = round(float(np.linalg.norm(v)) / m.dur, 3); return m
def tronco(M, B=(0, 0, 0), P=(0, 0, 0), testa=(0, 0, 0)):
    """aggiunge la gobba: gradi in più (assi delle chiavi) su petto e testa"""; R, _ = M.mondo(); f = lambda a: Rang(np.asarray(a, float)); D = f(P); M.da_mondo({'Spine02': _mezzo(D, .4) @ R['Spine02'], 'Spine01': _mezzo(D, .7) @ R['Spine01'], 'Spine': D @ R['Spine'], 'neck': _mezzo(f(testa), .5) @ R['neck'], 'Head': f(testa) @ R['Head']}, ['Spine02', 'Spine01', 'Spine', 'neck', 'Head']); return M
from chiavi import _frazione
def _mezzo(D, k): return _frazione(np.asarray(D)[None], k)[0]
def onde(n, dur, f): """chiavi periodiche: f(fase 0..1) per n giri"""; return [(i * dur / 16, f((i % 16) / 16)) for i in range(16 * n + 1)]
def cammina():
    M = ciclo('stile:DragLeftLeg_FW', 6.43, 9.03, passo=1.35, tempo=1.2, corpo=16, giu=.045); M.piedi(alt=.035, vel=.40); tronco(M, P=(0, 13, 5), testa=(0, -8, 6)); M.strada = np.zeros((M.T, 3)); u = (M.uno - 1) / 60; K = KS(M.dur); s2 = lambda f, a=0: math.sin(4 * math.pi * f + a)
    K.Mm = onde(3, u, lambda f: (.17 + .02 * s2(f), -.51, .01 + .035 * s2(f, .8))); K.Lm = onde(3, u, lambda f: (.36 + .07 * s2(f, .3), -.6, -.75)); K.terra = [(0, 1)]; K.S = onde(3, u, lambda f: (-.25 + .02 * s2(f, 1), -.45, .20 + .05 * s2(f, 2.2))); K.manoS = [(0, .25)]; return chiudi(K.costruisci(M), M.uno)
def corri():
    M = ciclo('stile:Heavyset_FR', 3.37, 4.37, passo=1.45, tempo=1.42, corpo=10, giu=.09, ritmo=[(0, 0), (.25, .31), (.5, .58), (.75, .79), (1.0, 1.0)]); M.piedi(alt=.04, vel=.9, raccordo=.05); tronco(M, P=(4, 34, 7), testa=(0, 0, 10)); M.strada = np.zeros((M.T, 3)); u = (M.uno - 1) / 60; K = KS(M.dur); s1 = lambda f, a=0: math.sin(2 * math.pi * f + a)
    K.Mm = onde(3, u, lambda f: (.20 + .02 * s1(f), -.50, -.14 + .05 * s1(f, .8))); K.Lm = onde(3, u, lambda f: (.40 + .06 * s1(f, .3), -.35, -.80)); K.terra = [(0, 1)]; K.S = onde(3, u, lambda f: (-.27 + .05 * s1(f, 1), -.16 + .09 * s1(f, 2.6), .32 + .13 * s1(f, 2.2))); K.manoS = [(0, .5)]; return chiudi(K.costruisci(M), M.uno)
def _passetti(u, vx, vz, pD, pS, ond, n=5):
    """ciclo di passetti da casa: pD/pS = (stacca, tocca) in frazioni del giro; vx,vz = strada in un giro"""
    K = KS(u * n); T = K.dur; K.radice = [(i * T / 40, (vx * n * i / 40, vz * n * i / 40)) for i in range(41)]; q = lambda f: onde(n, u, f)
    for l, (a, b), h, al in (('D', pD, H['pD'], .055), ('S', pS, H['pS'], .022)): m = (a + b) / 2; K.piede(l, *[((i - 1 + b) * u, (i + a) * u, h[0] + (i - 1 + m + .5) * vx, h[1] + (i - 1 + m + .5) * vz, h[2]) for i in range(0, n + 2)], alto=al)
    s1 = lambda f, a=0, k=1: math.sin(2 * math.pi * k * f + a); K.B = q(lambda f: (H['B'][0] + ond[0] * s1(f, .5), H['B'][1] + 1.5 * s1(f, 1.2), H['B'][2] + ond[1] * s1(f, .2), H['B'][3] - 1.5 + 2. * s1(f, .6, 2))); K.P = q(lambda f: (H['P'][0] + ond[0] * s1(f, -.2), H['P'][1] + 2 + 2.2 * s1(f, .5), H['P'][2] + 1.3 * ond[1] * s1(f, -.4)))
    K.anca = q(lambda f: (-.02 + ond[2] * s1(f, .2), -.01 + .012 * s1(f, 1.))); K.Mm = q(lambda f: (.17 + .015 * s1(f, -.8), -.505, .02 + .02 * s1(f, -1.))); K.Lm = q(lambda f: (.50 - .9 * vx * .3 + .05 * s1(f, -1.2), -.6, -.62)); K.terra = [(0, 1)]; K.S = q(lambda f: (-.27 + .015 * s1(f, -1.), -.40, .20 + .03 * s1(f, -1.4))); K.sguardo = [(0, .8)]; K.testa = q(lambda f: (0, 0, 13 + 2.5 * s1(f, -.9)))
    M = K.costruisci(); M = M.taglia(2 * u, 3 * u); [delattr(M, k) for k in ('radice', 'strada') if hasattr(M, k)]
    for x in NOMI: M.L[x][-1] = M.L[x][0]
    M.p[-1] = M.p[0]; M.loop = True; M.ev = dict(vel=round((vx or vz) / u if vz else abs(vx) / u, 3)); return M
def destra(): return _passetti(1.0, .56, 0, (.06, .42), (.52, .94), (3, 3, .03))
def sinistra(): return _passetti(1.0, -.56, 0, (.52, .90), (.04, .46), (3, 3, .03))
def indietro(): return _passetti(1.1, 0, -.52, (.54, .92), (.04, .46), (4, 2.5, .025))
FARE = dict(E_Idle=idle, E_Guardia=guardia_e, E_Walk=cammina, E_Run=corri, E_Atk1=atk1, E_Atk2=atk2, E_Atk3=atk3, E_Hit=hit, E_Stagger=stagger, E_Dead=morte, E_Riposte=riposte, E_Rialza=rialza, E_StrafeL=sinistra, E_StrafeR=destra, E_WalkBack=indietro)
def mosse(solo=None): return {n: f() for n, f in FARE.items() if not solo or n in solo}
if __name__ == '__main__': salva('spento', mosse())
